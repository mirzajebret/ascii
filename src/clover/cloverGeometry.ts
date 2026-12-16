import * as THREE from 'three';
import {
  CLOVER_SPECS,
  SPROUT_SHOOTS,
  type CloverGrowthState,
  type CloverSpec,
} from './cloverConfig';

export interface CloverRig {
  root: THREE.Group;
  clovers: CloverInstance[];
  sprouts: SproutInstance[];
  moteInstanced: THREE.InstancedMesh;
  moteSeeds: MoteSeed[];
  dispose: () => void;
}

interface MoteSeed {
  x: number;
  y: number;
  z: number;
  speed: number;
  phase: number;
  scale: number;
}

interface CloverInstance {
  spec: CloverSpec;
  stemCurve: THREE.CatmullRomCurve3;
  stemMaterial: THREE.ShaderMaterial;
  stemFuzzMaterial: THREE.ShaderMaterial;
  headGroup: THREE.Group;
  baseHeadQuat: THREE.Quaternion;
  leafletMaterials: THREE.ShaderMaterial[];
  fuzzMaterials: THREE.ShaderMaterial[];
  pulvinusMesh: THREE.Mesh;
}

interface SproutInstance {
  material: THREE.ShaderMaterial;
}

const LEAFLET_EVAL_GLSL = /* glsl */ `
  vec3 evalLeafletPos(
    float u,
    float v,
    float unfold,
    float puffiness,
    float time,
    float phase
  ) {
    float openEase = unfold * unfold * (3.0 - 2.0 * unfold);
    float a = abs(u);

    // Botanical obcordate (heart-shaped) clover leaflet contour
    float rMax = 0.28
      + 0.74 * pow(max(1.0 - a * a, 0.0), 0.62)
      + 0.14 * sin(a * 3.14159265)
      - 0.25 * exp(-a * a * 16.0);

    float r = v * rMax;
    float theta = u * mix(0.60, 1.24, pow(max(v, 0.0001), 0.52));

    float flatX = r * sin(theta);
    float flatZ = r * cos(theta);

    // Central V-fold along midrib: folded closed in bud -> gentle botanical crease when open
    float foldAngle = mix(1.24, 0.19, openEase);
    float foldedX = sign(u) * abs(flatX) * cos(foldAngle);
    float foldLiftY = abs(flatX) * sin(foldAngle);

    // Pillowy 3D cushion dome over each lobe + soft rolled rim droop for plush volume
    float lobeArch = sin(pow(v, 0.72) * 3.14159265) * (1.0 - exp(-a * a * 7.0));
    float puffDome = lobeArch * 0.155 * puffiness * openEase;
    float rimDroop = -pow(max(v - 0.56, 0.0) / 0.44, 2.1) * 0.095 * openEase;

    // Subtle organic breathing flutter when unfurled
    float breeze = sin(time * 1.65 + phase + v * 2.2 + u * 1.4) * 0.022 * v * openEase;

    vec3 localPos = vec3(
      foldedX,
      foldLiftY + puffDome + rimDroop + breeze,
      flatZ
    );

    // Pitch downward from upright nascent bud (~78 deg) into lush open clover rosette
    float budPitch = mix(-1.34, 0.06 + 0.10 * v * v, openEase);
    float cp = cos(budPitch);
    float sp = sin(budPitch);

    // Small basal lift so the 4 leaflets nestle naturally into the pulvinus crown
    float yShifted = localPos.y * cp - localPos.z * sp + 0.02;
    float zShifted = localPos.y * sp + localPos.z * cp + 0.03 * openEase;

    return vec3(localPos.x, yShifted, zShifted);
  }
`;

const CLOVER_LEAFLET_VERTEX_SHADER = /* glsl */ `
  attribute vec2 aLeafParam; // u in [-1, 1], v in [0, 1]
  uniform float uUnfold;
  uniform float uPuffiness;
  uniform float uTime;
  uniform float uPhase;

  varying vec2 vLeafUv;
  varying vec3 vNormalView;
  varying vec3 vViewPos;

  ${LEAFLET_EVAL_GLSL}

  void main() {
    float u = aLeafParam.x;
    float v = aLeafParam.y;
    vLeafUv = vec2(u, v);

    vec3 pos = evalLeafletPos(u, v, uUnfold, uPuffiness, uTime, uPhase);

    float eps = 0.024;
    vec3 pU = evalLeafletPos(clamp(u + eps, -1.0, 1.0), v, uUnfold, uPuffiness, uTime, uPhase)
            - evalLeafletPos(clamp(u - eps, -1.0, 1.0), v, uUnfold, uPuffiness, uTime, uPhase);
    vec3 pV = evalLeafletPos(u, clamp(v + eps, 0.0, 1.0), uUnfold, uPuffiness, uTime, uPhase)
            - evalLeafletPos(u, clamp(v - eps, 0.0, 1.0), uUnfold, uPuffiness, uTime, uPhase);

    vec3 objNormal = normalize(cross(pV, pU));
    if (length(objNormal) < 0.01) objNormal = vec3(0.0, 1.0, 0.0);

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    vViewPos = -mvPos.xyz;
    vNormalView = normalize(normalMatrix * objNormal);

    gl_Position = projectionMatrix * mvPos;
  }
`;

const CLOVER_LEAFLET_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uBaseColor;
  uniform vec3 uBodyColor;
  uniform vec3 uTipColor;
  uniform vec3 uChevronColor;
  uniform vec3 uVeinColor;
  uniform vec3 uFuzzColor;
  uniform float uUnfold;
  uniform float uFluff;

  varying vec2 vLeafUv;
  varying vec3 vNormalView;
  varying vec3 vViewPos;

  float hash21(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 41.9);
    return fract(p.x * p.y);
  }

  void main() {
    float u = vLeafUv.x;
    float v = vLeafUv.y;
    float a = abs(u);

    vec3 n = normalize(vNormalView);
    if (!gl_FrontFacing) n = -n;
    vec3 viewDir = normalize(vViewPos);

    // Base -> lush emerald body -> sunlit rounded lobe tips
    vec3 col = mix(uBaseColor, uBodyColor, smoothstep(0.06, 0.42, v));
    col = mix(col, uTipColor, smoothstep(0.68, 0.98, v) * (0.45 + 0.55 * a));

    // Authentic pale silvery-mint V-chevron watermark curving across each clover leaflet
    float chevronCenter = 0.48 + 0.07 * sin(a * 3.14159265) - 0.05 * a * a;
    float chevronDist = abs(v - chevronCenter);
    float chevronBand = exp(-pow(chevronDist / 0.065, 2.0))
      * smoothstep(0.04, 0.22, a)
      * (1.0 - smoothstep(0.84, 0.99, a));
    col = mix(col, uChevronColor, chevronBand * 0.68 * smoothstep(0.1, 0.75, uUnfold));

    // Delicate central midrib & radiating pinnate veins
    float midrib = exp(-a * 16.0) * (1.0 - v * 0.35);
    float sideVeins = pow(max(sin((v * 18.0 - a * 5.2) * 3.14159265), 0.0), 6.0)
      * smoothstep(0.12, 0.38, v)
      * (1.0 - smoothstep(0.75, 0.98, v));
    col = mix(col, uVeinColor, clamp(midrib * 0.45 + sideVeins * 0.22, 0.0, 0.6));

    // Micro-velvet downy texture so ASCII glyphs carry plush organic variation
    float velvetNoise = hash21(floor(vec2(u * 48.0, v * 48.0)));
    col *= 0.93 + 0.14 * velvetNoise;

    // Soft studio + wrap-around velvet sheen lighting (fluffy, cushioned appearance)
    vec3 keyDir = normalize(vec3(0.38, 0.72, 0.68));
    vec3 fillDir = normalize(vec3(-0.55, 0.35, 0.60));
    vec3 rimDir = normalize(vec3(0.0, 0.55, -0.85));

    float wrapKey = max((dot(n, keyDir) + 0.45) / 1.45, 0.0);
    float wrapFill = max((dot(n, fillDir) + 0.35) / 1.35, 0.0);
    float facing = abs(dot(n, viewDir));

    // Strong grazing-angle velvety fuzz halo
    float velvetRim = pow(1.0 - facing, 1.65) * (0.55 + 0.45 * max(dot(n, rimDir), 0.0));
    float sss = pow(max(dot(viewDir, -keyDir), 0.0), 2.0) * 0.22 + 0.20;

    // Soft base pocket AO where the 4 leaflets cluster
    float pocketAo = mix(0.72, 1.0, smoothstep(0.0, 0.25, v));

    vec3 lit = col * (0.48 + 0.58 * wrapKey + 0.26 * wrapFill + sss) * pocketAo;
    lit += uFuzzColor * velvetRim * (0.42 + 0.32 * uFluff);

    gl_FragColor = vec4(lit, 1.0);
  }
`;

// Vertex shader for dynamic 3D downy hairs anchored directly onto unfurling leaflet margins & lobes
const MARGIN_FUZZ_VERTEX_SHADER = /* glsl */ `
  attribute vec2 aLeafParam; // u, v on leaflet surface
  attribute vec3 aHairDir;   // local hair direction (tangentOut, normalUp, tAlongHair in [0,1])
  uniform float uUnfold;
  uniform float uPuffiness;
  uniform float uTime;
  uniform float uPhase;
  uniform float uFluff;

  varying float vHairT;
  varying float vRimFactor;

  ${LEAFLET_EVAL_GLSL}

  void main() {
    float u = aLeafParam.x;
    float v = aLeafParam.y;
    float hairT = aHairDir.z;
    vHairT = hairT;

    vec3 basePos = evalLeafletPos(u, v, uUnfold, uPuffiness, uTime, uPhase);

    float eps = 0.024;
    vec3 pU = evalLeafletPos(clamp(u + eps, -1.0, 1.0), v, uUnfold, uPuffiness, uTime, uPhase)
            - evalLeafletPos(clamp(u - eps, -1.0, 1.0), v, uUnfold, uPuffiness, uTime, uPhase);
    vec3 pV = evalLeafletPos(u, clamp(v + eps, 0.0, 1.0), uUnfold, uPuffiness, uTime, uPhase)
            - evalLeafletPos(u, clamp(v - eps, 0.0, 1.0), uUnfold, uPuffiness, uTime, uPhase);

    vec3 tU = normalize(pU);
    vec3 tV = normalize(pV);
    vec3 surfN = normalize(cross(tV, tU));

    // Outward radial edge direction + plush upward trichome curl
    vec3 outDir = normalize(tU * sign(u + 0.0001) * aHairDir.x + tV * aHairDir.y + surfN * 0.72);
    float hairLen = mix(0.025, 0.095, uFluff) * (0.65 + 0.35 * sin(u * 13.0 + v * 9.0));
    float curl = sin(hairT * 1.8) * 0.018;

    // Slight strand width offset stored in position.x so each hair reads as soft 3D volume
    vec3 refAxis = abs(outDir.z) < 0.85 ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0);
    vec3 widthSide = normalize(cross(outDir, refAxis));
    float halfW = (1.0 - hairT) * 0.011 * uFluff;

    vec3 pos = basePos
      + outDir * (hairLen * hairT)
      + surfN * (curl * hairT)
      + widthSide * (position.x * halfW);

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    vec3 viewDir = normalize(-mvPos.xyz);
    vec3 normalView = normalize(normalMatrix * surfN);
    vRimFactor = 0.55 + 0.45 * pow(1.0 - abs(dot(normalView, viewDir)), 1.4);

    gl_Position = projectionMatrix * mvPos;
  }
`;

const FUZZ_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uBaseColor;
  uniform vec3 uFuzzColor;
  uniform float uFluff;

  varying float vHairT;
  varying float vRimFactor;

  void main() {
    if (uFluff < 0.05) discard;
    vec3 col = mix(uBaseColor, uFuzzColor, smoothstep(0.15, 0.95, vHairT));
    float glow = (0.72 + 0.48 * vHairT) * vRimFactor;
    gl_FragColor = vec4(col * glow, 1.0);
  }
`;

const STEM_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormalView;
  varying vec3 vViewPos;

  void main() {
    vUv = uv;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vViewPos = -mvPos.xyz;
    vNormalView = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const STEM_FRAGMENT_SHADER = /* glsl */ `
  uniform float uGrowth;
  uniform vec3 uBaseColor;
  uniform vec3 uHighlightColor;
  uniform vec3 uFuzzColor;

  varying vec2 vUv;
  varying vec3 vNormalView;
  varying vec3 vViewPos;

  void main() {
    if (vUv.x > uGrowth) discard;

    vec3 n = normalize(vNormalView);
    if (!gl_FrontFacing) n = -n;
    vec3 viewDir = normalize(vViewPos);

    vec3 keyDir = normalize(vec3(0.4, 0.75, 0.6));
    float diff = max((dot(n, keyDir) + 0.35) / 1.35, 0.0);
    float rim = pow(1.0 - max(dot(n, viewDir), 0.0), 1.85);

    vec3 col = mix(uBaseColor, uHighlightColor, smoothstep(0.12, 0.92, vUv.x) * 0.65 + diff * 0.3);
    vec3 lit = col * (0.45 + 0.70 * diff) + uFuzzColor * rim * 0.45;

    gl_FragColor = vec4(lit, 1.0);
  }
`;

const STEM_FUZZ_VERTEX_SHADER = /* glsl */ `
  attribute float aStemT;
  uniform float uGrowth;
  varying float vHairT;
  varying float vStemT;

  void main() {
    vHairT = uv.y;
    vStemT = aStemT;

    vec4 worldBase = instanceMatrix * vec4(position, 1.0);
    vec4 mvPos = modelViewMatrix * worldBase;
    gl_Position = projectionMatrix * mvPos;
  }
`;

const STEM_FUZZ_FRAGMENT_SHADER = /* glsl */ `
  uniform float uGrowth;
  uniform vec3 uBaseColor;
  uniform vec3 uFuzzColor;
  varying float vHairT;
  varying float vStemT;

  void main() {
    if (vStemT > uGrowth) discard;
    vec3 col = mix(uBaseColor, uFuzzColor, smoothstep(0.1, 0.9, vHairT));
    gl_FragColor = vec4(col * (0.75 + 0.35 * vHairT), 1.0);
  }
`;

function createCloverLeafletGeometry(): THREE.BufferGeometry {
  const uSegs = 20;
  const vSegs = 20;
  const cols = uSegs + 1;
  const rows = vSegs + 1;
  const vertCount = cols * rows;

  const positions = new Float32Array(vertCount * 3);
  const params = new Float32Array(vertCount * 2);
  const uvs = new Float32Array(vertCount * 2);
  const indices: number[] = [];

  for (let iv = 0; iv <= vSegs; iv++) {
    const v = iv / vSegs;
    for (let iu = 0; iu <= uSegs; iu++) {
      const u = (iu / uSegs) * 2 - 1;
      const idx = iv * cols + iu;

      positions[idx * 3] = u * 0.5;
      positions[idx * 3 + 1] = 0;
      positions[idx * 3 + 2] = v;

      params[idx * 2] = u;
      params[idx * 2 + 1] = v;

      uvs[idx * 2] = iu / uSegs;
      uvs[idx * 2 + 1] = v;
    }
  }

  for (let iv = 0; iv < vSegs; iv++) {
    for (let iu = 0; iu < uSegs; iu++) {
      const a = iv * cols + iu;
      const b = a + 1;
      const c = (iv + 1) * cols + iu;
      const d = c + 1;
      indices.push(a, b, d, a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aLeafParam', new THREE.BufferAttribute(params, 2));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

function createMarginFuzzGeometry(): THREE.BufferGeometry {
  // Place delicate downy trichomes along the outer margin, heart lobes, and upper plush dome
  const anchors: { u: number; v: number; outX: number; outY: number }[] = [];

  // Outer lobe & notch rim hairs
  const rimCount = 26;
  for (let i = 0; i < rimCount; i++) {
    const t = i / (rimCount - 1);
    const u = -0.94 + t * 1.88;
    anchors.push({ u, v: 0.97, outX: 0.35, outY: 0.95 });
  }

  // Left & right basal side hairs
  for (let i = 0; i < 8; i++) {
    const v = 0.25 + (i / 7) * 0.68;
    anchors.push({ u: -0.98, v, outX: 1.0, outY: 0.25 });
    anchors.push({ u: 0.98, v, outX: 1.0, outY: 0.25 });
  }

  // Plush surface downy tufts on the two domes
  for (let i = 0; i < 14; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const u = side * (0.25 + ((i * 0.37) % 0.55));
    const v = 0.42 + ((i * 0.29) % 0.46);
    anchors.push({ u, v, outX: 0.2, outY: 0.2 });
  }

  const segs = 3;
  const vertsPerHair = (segs + 1) * 2;
  const totalVerts = anchors.length * vertsPerHair;
  const positions = new Float32Array(totalVerts * 3);
  const leafParams = new Float32Array(totalVerts * 2);
  const hairDirs = new Float32Array(totalVerts * 3);
  const indices: number[] = [];

  for (let h = 0; h < anchors.length; h++) {
    const a = anchors[h];
    const vBase = h * vertsPerHair;
    for (let s = 0; s <= segs; s++) {
      const t = s / segs;
      for (let side = 0; side < 2; side++) {
        const vi = vBase + s * 2 + side;
        positions[vi * 3] = side === 0 ? -1 : 1;
        positions[vi * 3 + 1] = 0;
        positions[vi * 3 + 2] = 0;

        leafParams[vi * 2] = a.u;
        leafParams[vi * 2 + 1] = a.v;

        hairDirs[vi * 3] = a.outX;
        hairDirs[vi * 3 + 1] = a.outY;
        hairDirs[vi * 3 + 2] = t;
      }
    }

    for (let s = 0; s < segs; s++) {
      const i0 = vBase + s * 2;
      const i1 = i0 + 1;
      const i2 = i0 + 2;
      const i3 = i0 + 3;
      indices.push(i0, i1, i3, i0, i3, i2);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aLeafParam', new THREE.BufferAttribute(leafParams, 2));
  geo.setAttribute('aHairDir', new THREE.BufferAttribute(hairDirs, 3));
  geo.setIndex(indices);
  return geo;
}

function createSingleStemHairGeometry(): THREE.BufferGeometry {
  // Fine tapered 3D curved ribbon for stem trichomes
  const segs = 3;
  const positions = new Float32Array((segs + 1) * 2 * 3);
  const uvs = new Float32Array((segs + 1) * 2 * 2);
  const indices: number[] = [];

  for (let s = 0; s <= segs; s++) {
    const t = s / segs;
    const halfW = (1 - t) * 0.008;
    const y = t * 0.11;
    const bend = t * t * 0.03;

    for (let side = 0; side < 2; side++) {
      const idx = s * 2 + side;
      positions[idx * 3] = (side === 0 ? -1 : 1) * halfW;
      positions[idx * 3 + 1] = y;
      positions[idx * 3 + 2] = bend;
      uvs[idx * 2] = side;
      uvs[idx * 2 + 1] = t;
    }
  }

  for (let s = 0; s < segs; s++) {
    const a = s * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    indices.push(a, b, d, a, d, c);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

export function buildCloverRig(): CloverRig {
  const root = new THREE.Group();
  const disposableGeometries: THREE.BufferGeometry[] = [];
  const disposableMaterials: THREE.Material[] = [];

  const sharedLeafletGeo = createCloverLeafletGeometry();
  const sharedMarginFuzzGeo = createMarginFuzzGeometry();
  const sharedStemHairGeo = createSingleStemHairGeometry();
  const sharedPulvinusGeo = new THREE.SphereGeometry(0.085, 14, 12);
  const sharedMoteGeo = new THREE.SphereGeometry(0.032, 8, 8);
  disposableGeometries.push(
    sharedLeafletGeo,
    sharedMarginFuzzGeo,
    sharedStemHairGeo,
    sharedPulvinusGeo,
    sharedMoteGeo,
  );

  const clovers: CloverInstance[] = [];
  const upAxis = new THREE.Vector3(0, 1, 0);

  for (let ci = 0; ci < CLOVER_SPECS.length; ci++) {
    const spec = CLOVER_SPECS[ci];

    // 1. Curved slender stem (petiole)
    const p0 = new THREE.Vector3(...spec.stemBase);
    const p1 = new THREE.Vector3(...spec.stemMidOffset);
    const p2 = new THREE.Vector3(...spec.headPos);
    const midLift = p1.clone().lerp(p2, 0.56).add(new THREE.Vector3(0, 0.28, 0.14));
    const stemCurve = new THREE.CatmullRomCurve3([p0, p1, midLift, p2]);

    const stemGeo = new THREE.TubeGeometry(stemCurve, 48, 0.048 * spec.scale, 10, false);
    disposableGeometries.push(stemGeo);

    const stemMat = new THREE.ShaderMaterial({
      uniforms: {
        uGrowth: { value: 1.0 },
        uBaseColor: { value: new THREE.Color(spec.colors.stemBase) },
        uHighlightColor: { value: new THREE.Color(spec.colors.stemTip) },
        uFuzzColor: { value: new THREE.Color(spec.colors.fuzz) },
      },
      vertexShader: STEM_VERTEX_SHADER,
      fragmentShader: STEM_FRAGMENT_SHADER,
      side: THREE.DoubleSide,
    });
    disposableMaterials.push(stemMat);

    const stemMesh = new THREE.Mesh(stemGeo, stemMat);
    root.add(stemMesh);

    // 2. Downy stem trichomes (InstancedMesh along the petiole)
    const stemHairCount = 72;
    const stemFuzzMat = new THREE.ShaderMaterial({
      uniforms: {
        uGrowth: { value: 1.0 },
        uBaseColor: { value: new THREE.Color(spec.colors.stemTip) },
        uFuzzColor: { value: new THREE.Color(spec.colors.fuzz) },
      },
      vertexShader: STEM_FUZZ_VERTEX_SHADER,
      fragmentShader: STEM_FUZZ_FRAGMENT_SHADER,
      side: THREE.DoubleSide,
    });
    disposableMaterials.push(stemFuzzMat);

    const stemFuzzMesh = new THREE.InstancedMesh(
      sharedStemHairGeo,
      stemFuzzMat,
      stemHairCount,
    );
    stemFuzzMesh.frustumCulled = false;

    const stemTArray = new Float32Array(stemHairCount);
    const dummy = new THREE.Object3D();
    const pt = new THREE.Vector3();
    const tan = new THREE.Vector3();
    const radial = new THREE.Vector3();
    const refVec = new THREE.Vector3(0, 0, 1);

    for (let h = 0; h < stemHairCount; h++) {
      const t = 0.08 + (h / (stemHairCount - 1)) * 0.89;
      stemTArray[h] = t;
      stemCurve.getPointAt(t, pt);
      stemCurve.getTangentAt(t, tan);

      radial.crossVectors(tan, refVec).normalize();
      if (radial.lengthSq() < 0.01) radial.set(1, 0, 0);

      const angle = h * 2.39996; // golden angle spiral around stem
      const dir = radial
        .clone()
        .applyAxisAngle(tan, angle)
        .addScaledVector(tan, 0.48)
        .normalize();

      dummy.position.copy(pt).addScaledVector(dir, 0.036 * spec.scale);
      dummy.quaternion.setFromUnitVectors(upAxis, dir);
      dummy.scale.setScalar((0.85 + (h % 3) * 0.22) * spec.scale);
      dummy.updateMatrix();
      stemFuzzMesh.setMatrixAt(h, dummy.matrix);
    }
    stemFuzzMesh.instanceMatrix.needsUpdate = true;
    const perStemHairGeo = sharedStemHairGeo.clone();
    perStemHairGeo.setAttribute(
      'aStemT',
      new THREE.InstancedBufferAttribute(stemTArray, 1),
    );
    stemFuzzMesh.geometry = perStemHairGeo;
    disposableGeometries.push(perStemHairGeo);
    root.add(stemFuzzMesh);

    // 3. Clover Head Group (Pulvinus + 4 Fluffy Heart Leaflets + Margin Fuzz)
    const headGroup = new THREE.Group();
    headGroup.position.copy(p2);
    const aim = new THREE.Vector3(...spec.aimDir).normalize();
    const baseHeadQuat = new THREE.Quaternion().setFromUnitVectors(upAxis, aim);
    const rollQuat = new THREE.Quaternion().setFromAxisAngle(aim, spec.roll);
    baseHeadQuat.premultiply(rollQuat);
    headGroup.quaternion.copy(baseHeadQuat);
    headGroup.scale.setScalar(spec.scale);
    root.add(headGroup);

    const pulvinusMat = new THREE.MeshStandardMaterial({
      color: spec.colors.stemTip,
      roughness: 0.72,
    });
    disposableMaterials.push(pulvinusMat);
    const pulvinusMesh = new THREE.Mesh(sharedPulvinusGeo, pulvinusMat);
    pulvinusMesh.scale.set(1.15, 0.85, 1.15);
    headGroup.add(pulvinusMesh);

    const leafletMaterials: THREE.ShaderMaterial[] = [];
    const fuzzMaterials: THREE.ShaderMaterial[] = [];

    for (let li = 0; li < 4; li++) {
      const lv = spec.leaflets[li];
      const holder = new THREE.Group();
      holder.rotation.y = lv.angleOffset;
      holder.rotation.x = lv.pitchTilt;
      holder.rotation.z = lv.rollTilt;
      holder.scale.setScalar(lv.scale);
      headGroup.add(holder);

      const phase = ci * 3.1 + li * 1.57;

      const leafMat = new THREE.ShaderMaterial({
        uniforms: {
          uUnfold: { value: 1.0 },
          uPuffiness: { value: lv.puffiness },
          uTime: { value: 0 },
          uPhase: { value: phase },
          uFluff: { value: 1.0 },
          uBaseColor: { value: new THREE.Color(spec.colors.base) },
          uBodyColor: { value: new THREE.Color(spec.colors.body) },
          uTipColor: { value: new THREE.Color(spec.colors.tip) },
          uChevronColor: { value: new THREE.Color(spec.colors.chevron) },
          uVeinColor: { value: new THREE.Color(spec.colors.vein) },
          uFuzzColor: { value: new THREE.Color(spec.colors.fuzz) },
        },
        vertexShader: CLOVER_LEAFLET_VERTEX_SHADER,
        fragmentShader: CLOVER_LEAFLET_FRAGMENT_SHADER,
        side: THREE.DoubleSide,
      });
      disposableMaterials.push(leafMat);
      leafletMaterials.push(leafMat);

      const leafMesh = new THREE.Mesh(sharedLeafletGeo, leafMat);
      leafMesh.frustumCulled = false;
      holder.add(leafMesh);

      const fuzzMat = new THREE.ShaderMaterial({
        uniforms: {
          uUnfold: { value: 1.0 },
          uPuffiness: { value: lv.puffiness },
          uTime: { value: 0 },
          uPhase: { value: phase },
          uFluff: { value: 1.0 },
          uBaseColor: { value: new THREE.Color(spec.colors.tip) },
          uFuzzColor: { value: new THREE.Color(spec.colors.fuzz) },
        },
        vertexShader: MARGIN_FUZZ_VERTEX_SHADER,
        fragmentShader: FUZZ_FRAGMENT_SHADER,
        side: THREE.DoubleSide,
      });
      disposableMaterials.push(fuzzMat);
      fuzzMaterials.push(fuzzMat);

      const fuzzMesh = new THREE.Mesh(sharedMarginFuzzGeo, fuzzMat);
      fuzzMesh.frustumCulled = false;
      holder.add(fuzzMesh);
    }

    clovers.push({
      spec,
      stemCurve,
      stemMaterial: stemMat,
      stemFuzzMaterial: stemFuzzMat,
      headGroup,
      baseHeadQuat,
      leafletMaterials,
      fuzzMaterials,
      pulvinusMesh,
    });
  }

  // 4. Basal sprout shoots at the bottom to anchor the twin stems naturally
  const sprouts: SproutInstance[] = [];
  for (const sp of SPROUT_SHOOTS) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(...sp.base),
      new THREE.Vector3(...sp.mid),
      new THREE.Vector3(...sp.tip),
    ]);
    const geo = new THREE.TubeGeometry(curve, 24, sp.radius, 8, false);
    disposableGeometries.push(geo);

    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uGrowth: { value: 1.0 },
        uBaseColor: { value: new THREE.Color(sp.colorBase) },
        uHighlightColor: { value: new THREE.Color(sp.colorTip) },
        uFuzzColor: { value: new THREE.Color('#dcffc2') },
      },
      vertexShader: STEM_VERTEX_SHADER,
      fragmentShader: STEM_FRAGMENT_SHADER,
      side: THREE.DoubleSide,
    });
    disposableMaterials.push(mat);

    const mesh = new THREE.Mesh(geo, mat);
    root.add(mesh);
    sprouts.push({ material: mat });
  }

  // 5. Soft floating luminescent dew/pollen motes around the 2 clovers
  const moteCount = 34;
  const moteMat = new THREE.MeshBasicMaterial({
    color: 0xd9ffbe,
    transparent: true,
    opacity: 0.78,
  });
  disposableMaterials.push(moteMat);
  const moteInstanced = new THREE.InstancedMesh(sharedMoteGeo, moteMat, moteCount);
  moteInstanced.frustumCulled = false;
  root.add(moteInstanced);

  const moteSeeds = Array.from({ length: moteCount }, (_, i) => ({
    x: Math.sin(i * 2.13) * 2.4,
    y: -1.4 + ((i * 0.43) % 3.6),
    z: Math.cos(i * 1.67) * 1.4,
    speed: 0.35 + (i % 5) * 0.14,
    phase: i * 1.19,
    scale: 0.55 + (i % 4) * 0.28,
  }));

  const dispose = () => {
    for (const g of disposableGeometries) g.dispose();
    for (const m of disposableMaterials) m.dispose();
  };

  return {
    root,
    clovers,
    sprouts,
    moteInstanced,
    moteSeeds,
    dispose,
  };
}

const _tipPos = new THREE.Vector3();
const _swayQuat = new THREE.Quaternion();
const _swayEuler = new THREE.Euler();
const _moteDummy = new THREE.Object3D();

export function applyCloverAnimation(
  rig: CloverRig,
  growth: CloverGrowthState,
  elapsedTime: number,
): void {
  const { clovers, sprouts, moteInstanced, moteSeeds } = rig;

  for (let i = 0; i < clovers.length; i++) {
    const c = clovers[i];
    const anim = growth.clovers[i];

    c.stemMaterial.uniforms.uGrowth.value = anim.stemGrowth;
    c.stemFuzzMaterial.uniforms.uGrowth.value = anim.stemGrowth;

    const tipT = Math.max(0.02, anim.stemGrowth);
    c.stemCurve.getPointAt(tipT, _tipPos);
    c.headGroup.position.copy(_tipPos);

    const headScale = c.spec.scale * (0.12 + 0.88 * anim.budScale);
    c.headGroup.scale.setScalar(headScale);
    c.headGroup.visible = anim.stemGrowth > 0.03;

    // Gentle breeze sway on the clover crown
    const swayAmp = 0.032 * (0.3 + 0.7 * anim.budScale);
    _swayEuler.set(
      Math.sin(elapsedTime * 1.15 + i * 2.1) * swayAmp,
      Math.cos(elapsedTime * 0.85 + i * 1.4) * swayAmp * 0.7,
      Math.sin(elapsedTime * 0.98 + i * 1.7) * swayAmp,
    );
    _swayQuat.setFromEuler(_swayEuler);
    c.headGroup.quaternion.copy(c.baseHeadQuat).multiply(_swayQuat);

    for (let li = 0; li < 4; li++) {
      const unfold = anim.leafletUnfold[li];
      const leafMat = c.leafletMaterials[li];
      leafMat.uniforms.uUnfold.value = unfold;
      leafMat.uniforms.uTime.value = elapsedTime;
      leafMat.uniforms.uFluff.value = anim.fluffAmount;

      const fuzzMat = c.fuzzMaterials[li];
      fuzzMat.uniforms.uUnfold.value = unfold;
      fuzzMat.uniforms.uTime.value = elapsedTime;
      fuzzMat.uniforms.uFluff.value = anim.fluffAmount;
    }
  }

  for (let i = 0; i < sprouts.length; i++) {
    sprouts[i].material.uniforms.uGrowth.value = growth.sprouts[i] ?? 1;
  }

  // Drifting dew/pollen motes fade in gently as the clovers unfurl
  const moteVis = Math.max(0, (growth.progress - 0.35) / 0.65);
  moteInstanced.visible = moteVis > 0.02;
  if (moteInstanced.visible) {
    for (let i = 0; i < moteSeeds.length; i++) {
      const m = moteSeeds[i];
      const t = elapsedTime * m.speed + m.phase;
      _moteDummy.position.set(
        m.x + Math.sin(t * 0.9) * 0.25,
        m.y + Math.cos(t * 0.7) * 0.22,
        m.z + Math.sin(t * 0.6 + 1.1) * 0.2,
      );
      const pulse = 0.65 + 0.35 * Math.sin(elapsedTime * 2.2 + m.phase);
      _moteDummy.scale.setScalar(m.scale * moteVis * pulse);
      _moteDummy.updateMatrix();
      moteInstanced.setMatrixAt(i, _moteDummy.matrix);
    }
    moteInstanced.instanceMatrix.needsUpdate = true;
  }
}
