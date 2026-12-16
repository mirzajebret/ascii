import * as THREE from 'three';
import {
  SAGITTARIUS_EDGES,
  SAGITTARIUS_STARS,
  type SagittariusGrowthState,
  type SagittariusStarSpec,
} from './sagittariusConfig';

export interface SagittariusRig {
  root: THREE.Group;
  stars: StarInstance[];
  edges: EdgeInstance[];
  dustInstanced: THREE.InstancedMesh;
  dustSeeds: DustSeed[];
  dispose: () => void;
}

interface StarInstance {
  spec: SagittariusStarSpec;
  group: THREE.Group;
  coreMaterial: THREE.ShaderMaterial;
  haloMaterial: THREE.ShaderMaterial;
  flareGroup: THREE.Group | null;
  flareMaterial: THREE.ShaderMaterial | null;
}

interface EdgeInstance {
  material: THREE.ShaderMaterial;
}

interface DustSeed {
  x: number;
  y: number;
  z: number;
  speed: number;
  phase: number;
  baseScale: number;
}

const STAR_CORE_VERTEX = /* glsl */ `
  varying vec3 vNormalView;
  varying vec3 vViewPos;

  void main() {
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vViewPos = -mvPos.xyz;
    vNormalView = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const STAR_CORE_FRAGMENT = /* glsl */ `
  uniform vec3 uCoreColor;
  uniform vec3 uGlowColor;
  uniform float uIntensity;

  varying vec3 vNormalView;
  varying vec3 vViewPos;

  void main() {
    vec3 n = normalize(vNormalView);
    vec3 viewDir = normalize(vViewPos);
    float facing = max(dot(n, viewDir), 0.0);

    vec3 col = mix(uGlowColor, vec3(1.0), pow(facing, 1.6));
    col = mix(col, uCoreColor, 0.35);
    gl_FragColor = vec4(col * (0.85 + 0.55 * facing) * uIntensity, 1.0);
  }
`;

const STAR_HALO_FRAGMENT = /* glsl */ `
  uniform vec3 uGlowColor;
  uniform float uIntensity;

  varying vec3 vNormalView;
  varying vec3 vViewPos;

  void main() {
    vec3 n = normalize(vNormalView);
    vec3 viewDir = normalize(vViewPos);
    float facing = max(dot(n, viewDir), 0.0);

    // Soft radial falloff toward sphere rim for glowing ASCII aura
    float aura = pow(facing, 2.2) * 0.72;
    gl_FragColor = vec4(uGlowColor * aura * uIntensity, aura * uIntensity);
  }
`;

const FLARE_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const FLARE_FRAGMENT = /* glsl */ `
  uniform vec3 uCoreColor;
  uniform vec3 uGlowColor;
  uniform float uIntensity;

  varying vec2 vUv;

  void main() {
    // Diamond spike taper along length (vUv.y) and width (vUv.x)
    float radial = 1.0 - abs(vUv.y * 2.0 - 1.0);
    float cross = 1.0 - abs(vUv.x * 2.0 - 1.0);
    float beam = pow(max(radial, 0.0), 1.7) * pow(max(cross, 0.0), 1.4);
    if (beam < 0.03) discard;

    vec3 col = mix(uGlowColor, uCoreColor, radial * 0.75);
    gl_FragColor = vec4(col * beam * 1.15 * uIntensity, beam * uIntensity);
  }
`;

const EDGE_VERTEX = /* glsl */ `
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

const EDGE_FRAGMENT = /* glsl */ `
  uniform float uTrace;
  uniform float uTime;
  uniform vec3 uStartColor;
  uniform vec3 uEndColor;

  varying vec2 vUv;
  varying vec3 vNormalView;
  varying vec3 vViewPos;

  void main() {
    if (vUv.x > uTrace || uTrace < 0.005) discard;

    // Bright comet spark right at the advancing trace tip
    float tipDist = abs(vUv.x - uTrace);
    float tipSpark = exp(-tipDist * 28.0) * (1.0 - smoothstep(0.95, 1.0, uTrace));

    // Gentle traveling starlight shimmer along traced filaments
    float shimmer = 0.78 + 0.22 * sin(vUv.x * 12.0 - uTime * 2.1);
    vec3 col = mix(uStartColor, uEndColor, vUv.x) * shimmer;
    col += vec3(0.95, 0.98, 1.0) * tipSpark * 0.85;

    gl_FragColor = vec4(col, 0.92);
  }
`;

function createFlareSpikeGeometry(): THREE.BufferGeometry {
  // Elongated diamond blade centered at origin spanning [-1, 1] along Y
  const positions = new Float32Array([
    0, 1, 0,
    -0.06, 0, 0,
    0.06, 0, 0,
    0, -1, 0,
  ]);
  const uvs = new Float32Array([
    0.5, 1,
    0, 0.5,
    1, 0.5,
    0.5, 0,
  ]);
  const indices = [0, 1, 2, 1, 3, 2];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

export function buildSagittariusRig(): SagittariusRig {
  const root = new THREE.Group();
  const disposableGeometries: THREE.BufferGeometry[] = [];
  const disposableMaterials: THREE.Material[] = [];

  const sharedCoreGeo = new THREE.IcosahedronGeometry(1, 2);
  const sharedHaloGeo = new THREE.SphereGeometry(1, 16, 14);
  const sharedFlareGeo = createFlareSpikeGeometry();
  const sharedDustGeo = new THREE.SphereGeometry(0.036, 8, 8);
  disposableGeometries.push(
    sharedCoreGeo,
    sharedHaloGeo,
    sharedFlareGeo,
    sharedDustGeo,
  );

  const starById = new Map<string, SagittariusStarSpec>();
  const stars: StarInstance[] = [];

  // 1. Build radiant 3D stars + diffraction flares
  for (const spec of SAGITTARIUS_STARS) {
    starById.set(spec.id, spec);

    const group = new THREE.Group();
    group.position.set(...spec.pos);
    root.add(group);

    const coreRadius = 0.068 + spec.magnitude * 0.088;
    const coreMat = new THREE.ShaderMaterial({
      uniforms: {
        uCoreColor: { value: new THREE.Color(spec.color) },
        uGlowColor: { value: new THREE.Color(spec.glowColor) },
        uIntensity: { value: 1.0 },
      },
      vertexShader: STAR_CORE_VERTEX,
      fragmentShader: STAR_CORE_FRAGMENT,
    });
    disposableMaterials.push(coreMat);

    const coreMesh = new THREE.Mesh(sharedCoreGeo, coreMat);
    coreMesh.scale.setScalar(coreRadius);
    group.add(coreMesh);

    const haloMat = new THREE.ShaderMaterial({
      uniforms: {
        uGlowColor: { value: new THREE.Color(spec.glowColor) },
        uIntensity: { value: 1.0 },
      },
      vertexShader: STAR_CORE_VERTEX,
      fragmentShader: STAR_HALO_FRAGMENT,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    disposableMaterials.push(haloMat);

    const haloMesh = new THREE.Mesh(sharedHaloGeo, haloMat);
    haloMesh.scale.setScalar(coreRadius * 2.75);
    group.add(haloMesh);

    let flareGroup: THREE.Group | null = null;
    let flareMat: THREE.ShaderMaterial | null = null;

    if (spec.hasFlare) {
      flareGroup = new THREE.Group();
      flareMat = new THREE.ShaderMaterial({
        uniforms: {
          uCoreColor: { value: new THREE.Color(spec.color) },
          uGlowColor: { value: new THREE.Color(spec.glowColor) },
          uIntensity: { value: 1.0 },
        },
        vertexShader: FLARE_VERTEX,
        fragmentShader: FLARE_FRAGMENT,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      });
      disposableMaterials.push(flareMat);

      const spikeLen = 0.24 + spec.magnitude * 0.34;
      const orientations: [number, number, number, number][] = [
        [0, 0, 0, 1.0],
        [0, 0, Math.PI * 0.5, 0.92],
        [Math.PI * 0.5, 0, 0, 0.65],
        [0, Math.PI * 0.5, 0, 0.65],
      ];

      for (const [rx, ry, rz, relScale] of orientations) {
        const spike = new THREE.Mesh(sharedFlareGeo, flareMat);
        spike.rotation.set(rx, ry, rz);
        spike.scale.set(spikeLen * 0.85, spikeLen * relScale, 1);
        flareGroup.add(spike);
      }

      group.add(flareGroup);
    }

    stars.push({
      spec,
      group,
      coreMaterial: coreMat,
      haloMaterial: haloMat,
      flareGroup,
      flareMaterial: flareMat,
    });
  }

  // 2. Build glowing constellation filaments between stars
  const edges: EdgeInstance[] = [];
  for (let ei = 0; ei < SAGITTARIUS_EDGES.length; ei++) {
    const edge = SAGITTARIUS_EDGES[ei];
    const fromStar = starById.get(edge.from);
    const toStar = starById.get(edge.to);
    if (!fromStar || !toStar) continue;

    const pStart = new THREE.Vector3(...fromStar.pos);
    const pEnd = new THREE.Vector3(...toStar.pos);
    const mid = pStart.clone().lerp(pEnd, 0.5);
    // Subtle celestial arc curvature in Z so lines catch parallax organically
    mid.z += 0.04 * Math.sin(ei * 1.9);

    const curve = new THREE.CatmullRomCurve3([pStart, mid, pEnd]);
    const tubeGeo = new THREE.TubeGeometry(curve, 20, 0.022, 6, false);
    disposableGeometries.push(tubeGeo);

    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uTrace: { value: 1.0 },
        uTime: { value: 0 },
        uStartColor: { value: new THREE.Color('#8ec8ff') },
        uEndColor: { value: new THREE.Color('#ffdca8') },
      },
      vertexShader: EDGE_VERTEX,
      fragmentShader: EDGE_FRAGMENT,
      transparent: true,
      depthWrite: false,
    });
    disposableMaterials.push(mat);

    const mesh = new THREE.Mesh(tubeGeo, mat);
    root.add(mesh);
    edges.push({ material: mat });
  }

  // 3. Build Milky Way galactic core stardust band sweeping behind Sagittarius
  const dustCount = 150;
  const dustMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.55,
  });
  disposableMaterials.push(dustMat);

  const dustInstanced = new THREE.InstancedMesh(
    sharedDustGeo,
    dustMat,
    dustCount,
  );
  dustInstanced.frustumCulled = false;

  const dustColors = [
    new THREE.Color('#6f9cff'),
    new THREE.Color('#9ab8ff'),
    new THREE.Color('#ffe0ad'),
    new THREE.Color('#b6a8ff'),
  ];
  const dustSeeds: DustSeed[] = [];

  for (let i = 0; i < dustCount; i++) {
    // Diagonal galactic band running from bottom-left/center up toward upper-right near Polis/Kaus
    const along = ((i / dustCount) - 0.5) * 6.8;
    const spread = Math.sin(i * 12.9898) * 1.15;
    const x = along * 0.78 + spread * 0.55 + 0.15;
    const y = along * 0.54 - spread * 0.42 - 0.1;
    const z = -1.15 + Math.cos(i * 7.23) * 0.95;

    dustSeeds.push({
      x,
      y,
      z,
      speed: 0.22 + (i % 6) * 0.08,
      phase: i * 1.41,
      baseScale: 0.35 + (i % 5) * 0.22,
    });
    dustInstanced.setColorAt(i, dustColors[i % dustColors.length]);
  }
  if (dustInstanced.instanceColor) {
    dustInstanced.instanceColor.needsUpdate = true;
  }
  root.add(dustInstanced);

  const dispose = () => {
    for (const g of disposableGeometries) g.dispose();
    for (const m of disposableMaterials) m.dispose();
  };

  return {
    root,
    stars,
    edges,
    dustInstanced,
    dustSeeds,
    dispose,
  };
}

const _dustDummy = new THREE.Object3D();

export function applySagittariusAnimation(
  rig: SagittariusRig,
  growth: SagittariusGrowthState,
  elapsedTime: number,
): void {
  const { stars, edges, dustInstanced, dustSeeds } = rig;

  for (let i = 0; i < stars.length; i++) {
    const s = stars[i];
    const anim = growth.stars[i];
    const twinkle = 0.86 + 0.18 * Math.sin(elapsedTime * 2.1 + anim.twinklePhase);

    s.group.visible = anim.scale > 0.01;
    s.group.scale.setScalar(Math.max(0.001, anim.scale) * (0.94 + 0.08 * twinkle));
    s.coreMaterial.uniforms.uIntensity.value = twinkle;
    s.haloMaterial.uniforms.uIntensity.value = twinkle * 0.95;

    if (s.flareGroup && s.flareMaterial) {
      s.flareGroup.visible = anim.flareScale > 0.01;
      s.flareGroup.scale.setScalar(Math.max(0.001, anim.flareScale));
      s.flareGroup.rotation.z = Math.sin(elapsedTime * 0.6 + anim.twinklePhase) * 0.08;
      s.flareMaterial.uniforms.uIntensity.value = twinkle;
    }
  }

  for (let i = 0; i < edges.length; i++) {
    const e = edges[i];
    e.material.uniforms.uTrace.value = growth.edges[i] ?? 1;
    e.material.uniforms.uTime.value = elapsedTime;
  }

  // Gentle cosmic drift on the Milky Way dust band
  const dustVis = Math.max(0.15, growth.nebulaIntensity);
  for (let i = 0; i < dustSeeds.length; i++) {
    const d = dustSeeds[i];
    const t = elapsedTime * d.speed + d.phase;
    _dustDummy.position.set(
      d.x + Math.sin(t * 0.7) * 0.09,
      d.y + Math.cos(t * 0.6) * 0.09,
      d.z + Math.sin(t * 0.5) * 0.06,
    );
    const pulse = 0.55 + 0.45 * Math.sin(elapsedTime * 1.9 + d.phase);
    _dustDummy.scale.setScalar(d.baseScale * dustVis * pulse);
    _dustDummy.updateMatrix();
    dustInstanced.setMatrixAt(i, _dustDummy.matrix);
  }
  dustInstanced.instanceMatrix.needsUpdate = true;

  // Subtle slow celestial floating sway on the whole constellation
  rig.root.rotation.y = Math.sin(elapsedTime * 0.35) * 0.035;
  rig.root.rotation.x = Math.cos(elapsedTime * 0.28) * 0.02;
}
