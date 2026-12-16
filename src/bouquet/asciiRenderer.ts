import * as THREE from 'three';

export type RenderMode = 'ascii' | 'shaded3d';
export type AsciiDensity = 'fine' | 'medium' | 'bold';

const ASCII_GLYPHS = " .':-~=+*#%@";

export const DENSITY_CELL_HEIGHT_PX: Record<AsciiDensity, number> = {
  fine: 9,
  medium: 11.5,
  bold: 14.5,
};

function createFontAtlasTexture(): THREE.CanvasTexture {
  const count = ASCII_GLYPHS.length;
  const cellW = 16;
  const cellH = 24;
  const canvas = document.createElement('canvas');
  canvas.width = cellW * count;
  canvas.height = cellH;

  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = '#ffffff';
    ctx.font = '700 16px "Courier New", ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (let i = 0; i < count; i++) {
      const ch = ASCII_GLYPHS[i];
      const cx = i * cellW + cellW * 0.5;
      const cy = cellH * 0.54;
      ctx.fillText(ch, cx, cy);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;
  return texture;
}

const ASCII_QUAD_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const ASCII_QUAD_FRAGMENT = /* glsl */ `
  uniform sampler2D uSceneTex;
  uniform sampler2D uFontAtlas;
  uniform vec2 uGridSize;      // (cols, rows)
  uniform float uGlyphCount;
  uniform float uTime;

  varying vec2 vUv;

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  void main() {
    vec2 gridCoord = floor(vUv * uGridSize);
    vec2 cellUv = fract(vUv * uGridSize);
    vec2 paddedUv = mix(vec2(0.08, 0.06), vec2(0.92, 0.94), cellUv);
    vec2 cellCenter = (gridCoord + 0.5) / uGridSize;
    vec2 subStep = 0.24 / uGridSize;

    // 4-tap sample inside each ASCII cell so thin stems and stamens never vanish
    vec4 s0 = texture2D(uSceneTex, cellCenter + vec2(-subStep.x, -subStep.y));
    vec4 s1 = texture2D(uSceneTex, cellCenter + vec2( subStep.x, -subStep.y));
    vec4 s2 = texture2D(uSceneTex, cellCenter + vec2(-subStep.x,  subStep.y));
    vec4 s3 = texture2D(uSceneTex, cellCenter + vec2( subStep.x,  subStep.y));

    float totalAlpha = s0.a + s1.a + s2.a + s3.a;
    vec3 bg = vec3(0.010, 0.010, 0.018);

    // Background void: render sparse crisp twinkling ASCII stars matching screenshot
    if (totalAlpha < 0.2) {
      float starRand = hash12(gridCoord);
      if (starRand > 0.989) {
        float twinkle = 0.45 + 0.55 * sin(uTime * (1.2 + starRand * 2.5) + starRand * 62.8);
        float glyphChoice = hash12(gridCoord + 17.3);
        float starIdx = glyphChoice > 0.85 ? 8.0 : (glyphChoice > 0.45 ? 1.0 : 2.0);
        vec2 atlasUv = vec2((starIdx + paddedUv.x) / uGlyphCount, paddedUv.y);
        float mask = texture2D(uFontAtlas, atlasUv).r;
        vec3 starCol = mix(vec3(0.75, 0.82, 0.96), vec3(1.0, 0.96, 0.90), glyphChoice);
        gl_FragColor = vec4(bg + starCol * mask * twinkle * 0.95, 1.0);
        return;
      }
      gl_FragColor = vec4(bg, 1.0);
      return;
    }

    // Foreground bouquet cell: weighted average of covered subsamples
    vec3 sumCol = s0.rgb * s0.a + s1.rgb * s1.a + s2.rgb * s2.a + s3.rgb * s3.a;
    vec3 linearCol = sumCol / max(totalAlpha, 0.001);
    vec3 srgbCol = pow(clamp(linearCol, 0.0, 1.4), vec3(1.0 / 2.2));

    // Perceptual luminance drives ASCII glyph density
    float luma = dot(srgbCol, vec3(0.299, 0.587, 0.114));
    float tone = pow(clamp(luma * 1.24, 0.0, 1.0), 0.74);
    float coverage = clamp(totalAlpha * 0.25, 0.0, 1.0);
    float idx = floor(clamp(tone * (uGlyphCount - 1.0) + 1.0, 1.0, uGlyphCount - 1.0));

    // Soften very thin edge cells slightly
    if (coverage < 0.45) {
      idx = min(idx, max(2.0, floor(idx * 0.65)));
    }

    vec2 atlasUv = vec2((idx + paddedUv.x) / uGlyphCount, paddedUv.y);
    float glyphMask = texture2D(uFontAtlas, atlasUv).r;

    // Vivid glowing ASCII character color on deep black void
    vec3 boosted = clamp(srgbCol * 1.22, 0.0, 1.0);
    vec3 finalRgb = mix(bg, boosted, glyphMask);

    gl_FragColor = vec4(finalRgb, 1.0);
  }
`;

export interface AsciiPipeline {
  render: (
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.Camera,
    viewportWidth: number,
    viewportHeight: number,
    density: AsciiDensity,
    mode: RenderMode,
    elapsedTime: number,
  ) => void;
  dispose: () => void;
}

export function createAsciiPipeline(): AsciiPipeline {
  const fontAtlas = createFontAtlasTexture();

  let targetCols = 140;
  let targetRows = 90;
  const renderTarget = new THREE.WebGLRenderTarget(targetCols * 2, targetRows * 2, {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    format: THREE.RGBAFormat,
    type: THREE.UnsignedByteType,
    depthBuffer: true,
  });

  const postScene = new THREE.Scene();
  const postCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  const quadGeo = new THREE.PlaneGeometry(2, 2);
  const quadMat = new THREE.ShaderMaterial({
    uniforms: {
      uSceneTex: { value: renderTarget.texture },
      uFontAtlas: { value: fontAtlas },
      uGridSize: { value: new THREE.Vector2(targetCols, targetRows) },
      uGlyphCount: { value: ASCII_GLYPHS.length },
      uTime: { value: 0 },
    },
    vertexShader: ASCII_QUAD_VERTEX,
    fragmentShader: ASCII_QUAD_FRAGMENT,
    depthTest: false,
    depthWrite: false,
  });

  const quadMesh = new THREE.Mesh(quadGeo, quadMat);
  postScene.add(quadMesh);

  const render = (
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.Camera,
    viewportWidth: number,
    viewportHeight: number,
    density: AsciiDensity,
    mode: RenderMode,
    elapsedTime: number,
  ) => {
    if (mode === 'shaded3d') {
      renderer.setRenderTarget(null);
      renderer.setClearColor(0x030306, 1);
      renderer.render(scene, camera);
      return;
    }

    const cellH = DENSITY_CELL_HEIGHT_PX[density];
    const cellW = cellH * 0.62; // Classic monospace glyph aspect ratio
    const cols = Math.max(40, Math.round(viewportWidth / cellW));
    const rows = Math.max(30, Math.round(viewportHeight / cellH));

    // Supersample 2x for clean sub-cell coverage of thin stems & stamens
    const rtW = cols * 2;
    const rtH = rows * 2;
    if (rtW !== renderTarget.width || rtH !== renderTarget.height) {
      targetCols = cols;
      targetRows = rows;
      renderTarget.setSize(rtW, rtH);
    }

    // 1. Render 3D bouquet with transparent alpha background into compact offscreen target
    renderer.setRenderTarget(renderTarget);
    renderer.setClearColor(0x000000, 0);
    renderer.clear();
    renderer.render(scene, camera);

    // 2. Composite crisp multi-colored ASCII characters + starry night void to screen
    quadMat.uniforms.uGridSize.value.set(cols, rows);
    quadMat.uniforms.uTime.value = elapsedTime;

    renderer.setRenderTarget(null);
    renderer.render(postScene, postCamera);
  };

  const dispose = () => {
    renderTarget.dispose();
    fontAtlas.dispose();
    quadGeo.dispose();
    quadMat.dispose();
  };

  return { render, dispose };
}
