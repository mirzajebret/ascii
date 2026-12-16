import * as THREE from 'three';
import {
  BUTTERFLY_SPECS,
  LEAF_SPECS,
  LILY_SPECS,
  type BouquetGrowthState,
  type ButterflySpec,
  type LilyFlowerSpec,
} from './bouquetConfig';

export interface LilyRig {
  root: THREE.Group;
  flowers: FlowerInstance[];
  leaves: LeafInstance[];
  butterflies: ButterflyInstance[];
  dispose: () => void;
}

interface FlowerInstance {
  spec: LilyFlowerSpec;
  stemCurve: THREE.CatmullRomCurve3;
  stemMaterial: THREE.ShaderMaterial;
  headGroup: THREE.Group;
  baseHeadQuat: THREE.Quaternion;
  petalMaterials: THREE.ShaderMaterial[];
  stamenPivotGroups: THREE.Group[];
  pistilGroup: THREE.Group;
  antherMaterial: THREE.MeshStandardMaterial;
  filamentMaterial: THREE.MeshStandardMaterial;
}

interface LeafInstance {
  mesh: THREE.Mesh;
  pivot: THREE.Group;
  stemIndex: number;
  tAlongStem: number;
  basePitch: number;
  azimuth: number;
  material: THREE.ShaderMaterial;
}

interface ButterflyInstance {
  spec: ButterflySpec;
  group: THREE.Group;
  leftPivot: THREE.Group;
  rightPivot: THREE.Group;
  wingMaterial: THREE.ShaderMaterial;
}

const BUTTERFLY_WING_VERTEX_SHADER = /* glsl */ `
  uniform float uFlapBend;
  varying vec2 vWingUv;
  varying vec3 vNormalView;
  varying vec3 vViewPos;

  void main() {
    vWingUv = uv;
    vec3 pos = position;
    // Subtle flexible wingtip lag during flapping
    pos.y += uFlapBend * pow(uv.x, 1.6) * 0.14;

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    vViewPos = -mvPos.xyz;
    vNormalView = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const BUTTERFLY_WING_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uPrimary;
  uniform vec3 uSecondary;
  uniform vec3 uRim;
  uniform vec3 uVein;

  varying vec2 vWingUv;
  varying vec3 vNormalView;
  varying vec3 vViewPos;

  void main() {
    float u = vWingUv.x; // 0 (body hinge) -> 1 (outer wingtip)
    float v = vWingUv.y; // -1 (hindwing) -> +1 (forewing)

    vec3 n = normalize(vNormalView);
    if (!gl_FrontFacing) n = -n;
    vec3 viewDir = normalize(vViewPos);

    // Inner wing body -> vivid outer band -> crisp border margin
    vec3 col = mix(uPrimary, uSecondary, smoothstep(0.18, 0.72, u));
    float border = smoothstep(0.76, 0.96, u);
    col = mix(col, uRim, border * 0.55);

    // Delicate wing spots along the outer forewing/hindwing margin
    float spotWave = sin(v * 14.0) * 0.5 + 0.5;
    float spots = smoothstep(0.78, 0.92, spotWave) * smoothstep(0.68, 0.80, u) * (1.0 - smoothstep(0.88, 0.96, u));
    col = mix(col, uRim, spots * 0.85);

    // Fine radiating butterfly veins from thorax hinge
    float veinAngle = atan(v * 0.85, max(u, 0.04));
    float veins = pow(max(cos(veinAngle * 11.0), 0.0), 10.0) * smoothstep(0.10, 0.35, u) * (1.0 - smoothstep(0.82, 0.98, u));
    col = mix(col, uVein, veins * 0.65);

    // Crisp outer rim edge & studio lighting so dark/black butterflies stay clearly outlined in ASCII
    vec3 keyDir = normalize(vec3(0.4, 0.75, 0.65));
    float diff = max((dot(n, keyDir) + 0.4) / 1.4, 0.0);
    float facing = abs(dot(n, viewDir));
    float rimGlow = pow(1.0 - facing, 1.55);

    vec3 lit = col * (0.58 + 0.62 * diff) + uRim * rimGlow * 0.52;
    gl_FragColor = vec4(lit, 1.0);
  }
`;

const PETAL_VERTEX_SHADER = /* glsl */ `
  attribute vec2 aPetalParam; // x: u in [-1, 1], y: v in [0, 1]
  uniform float uBloom;
  uniform float uCurl;
  uniform float uRuffle;
  uniform float uIsInner;

  varying vec2 vPetalUv;
  varying vec3 vNormalView;
  varying vec3 vViewPos;
  varying float vCrease;

  vec3 evalPetalPos(float u, float v, float bloom) {
    // Stagger outer vs inner tepal opening slightly for organic layering
    float localBloom = clamp((bloom - uIsInner * 0.08) / (1.0 - uIsInner * 0.08), 0.0, 1.0);
    float openEase = localBloom * localBloom * (3.0 - 2.0 * localBloom);

    // Botanical lily tepal width profile: narrow claw -> star-like belly -> sharp acuminate tip
    float widthBase = mix(0.27, 0.33, uIsInner);
    float widthProfile = sin(pow(v, 0.72) * 3.14159265) * (0.32 + 0.68 * (1.0 - v * 0.50));
    float widthScale = mix(0.58, 1.0, openEase);
    float halfWidth = widthBase * widthProfile * widthScale + 0.012 * (1.0 - v);

    // Closed bud envelope: plump spindle closing cleanly to pointed tip at axis
    float budRadius = sin(pow(v, 0.68) * 3.14159265) * 0.21 + (1.0 - v) * 0.03;
    budRadius += (1.0 - uIsInner) * 0.025;
    float budLength = 1.28;
    float budY = v * budLength;

    // Open bloom profile: trumpet throat -> outward flare -> graceful recurved tip
    float rOpen = (pow(v, 0.92) * 1.18 + sin(v * 2.2) * 0.16 + 0.03) * (1.0 - uIsInner * 0.05);
    float yOpen = (sin(v * 1.65) * 0.65 - pow(max(v - 0.52, 0.0), 2.0) * 0.92 * uCurl) * 1.24 * (1.0 + uIsInner * 0.10);

    float rCenter = mix(budRadius, rOpen, openEase);
    float yCenter = mix(budY, yOpen, openEase);

    // Transverse cupping + central midrib keel + subtle margin ruffle
    float cupDepth = mix(0.05, 0.10, openEase) * (1.0 - v * 0.45);
    float midrib = exp(-abs(u) * 6.5) * 0.045 * (1.0 - v * 0.35);
    float cup = (u * u) * cupDepth - midrib;

    // Marginal botanical wave/ruffle when bloomed
    float ruffle = sin(v * 20.0 + uIsInner * 2.1) * uRuffle * pow(abs(u), 1.5) * sin(v * 3.14159265) * openEase;

    // Spine tangent in (r, y) to orient transverse cup normal to petal blade
    vec2 spineT = normalize(mix(
      vec2(0.0, 1.0),
      normalize(vec2(1.15, 0.65 - max(v - 0.52, 0.0) * 1.5 * uCurl)),
      openEase
    ));
    vec2 spineN = vec2(-spineT.y, spineT.x); // points inward/upward toward flower center

    // Tangential width along X, radial along Z, height along Y
    float x = u * halfWidth;
    float budWrapAngle = u * halfWidth * 2.3 * (1.0 - openEase);
    float z = rCenter + spineN.x * (cup + ruffle) - (1.0 - cos(budWrapAngle)) * 0.10 * (1.0 - openEase);
    float y = yCenter + spineN.y * (cup + ruffle);

    return vec3(x, y, z);
  }

  void main() {
    float u = aPetalParam.x;
    float v = aPetalParam.y;
    vPetalUv = vec2(u, v);
    vCrease = exp(-abs(u) * 7.0);

    vec3 pos = evalPetalPos(u, v, uBloom);

    // Finite-difference surface normal so lighting updates smoothly as petals uncurl
    float eps = 0.025;
    vec3 pU = evalPetalPos(clamp(u + eps, -1.0, 1.0), v, uBloom) - evalPetalPos(clamp(u - eps, -1.0, 1.0), v, uBloom);
    vec3 pV = evalPetalPos(u, clamp(v + eps, 0.0, 1.0), uBloom) - evalPetalPos(u, clamp(v - eps, 0.0, 1.0), uBloom);
    vec3 objNormal = normalize(cross(pU, pV));
    if (length(objNormal) < 0.01) objNormal = vec3(0.0, 0.0, 1.0);

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    vViewPos = -mvPosition.xyz;
    vNormalView = normalize(normalMatrix * objNormal);

    gl_Position = projectionMatrix * mvPosition;
  }
`;

const PETAL_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uThroatColor;
  uniform vec3 uBodyColor;
  uniform vec3 uTipColor;
  uniform vec3 uSpotColor;
  uniform vec3 uBudTint;
  uniform float uBloom;
  uniform float uIsInner;

  varying vec2 vPetalUv;
  varying vec3 vNormalView;
  varying vec3 vViewPos;
  varying float vCrease;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float spotField(vec2 uv) {
    // Cluster botanical tiger/oriental lily spots in the lower throat
    vec2 scaled = vec2(uv.x * 11.0, uv.y * 22.0);
    vec2 cell = floor(scaled);
    vec2 f = fract(scaled) - 0.5;
    float rnd = hash21(cell + vec2(uIsInner * 13.0, 7.0));
    float mask = step(0.60, rnd);
    vec2 jitter = vec2(hash21(cell + 1.3) - 0.5, hash21(cell + 5.7) - 0.5) * 0.42;
    float d = length(f - jitter);
    float spot = smoothstep(0.30, 0.11, d) * mask;
    float zone = smoothstep(0.06, 0.14, uv.y) * (1.0 - smoothstep(0.34, 0.56, uv.y)) * (1.0 - smoothstep(0.35, 0.72, abs(uv.x)));
    return spot * zone;
  }

  void main() {
    float u = vPetalUv.x;
    float v = vPetalUv.y;

    vec3 n = normalize(vNormalView);
    if (!gl_FrontFacing) n = -n;

    vec3 viewDir = normalize(vViewPos);

    // Base throat -> luminous body -> tip highlight color ramp
    vec3 col = mix(uThroatColor, uBodyColor, smoothstep(0.04, 0.30, v));
    col = mix(col, uTipColor, smoothstep(0.68, 0.98, v));

    // Crisp lighter margin & central midrib line
    float margin = smoothstep(0.76, 0.99, abs(u)) * smoothstep(0.12, 0.40, v);
    col = mix(col, uTipColor, margin * 0.42);
    col += uTipColor * vCrease * 0.14 * smoothstep(0.10, 0.45, v);

    // Subtle longitudinal botanical veins
    float veins = sin(u * 24.0) * 0.5 + 0.5;
    col *= 1.0 - veins * 0.05 * (1.0 - v * 0.5);

    // Throat nectar speckles / papillae
    float spots = spotField(vPetalUv);
    col = mix(col, uSpotColor, spots * 0.82 * smoothstep(0.08, 0.55, uBloom + 0.25));

    // Outer sepal bud green-tinted exterior when closed
    float budMask = (1.0 - smoothstep(0.05, 0.65, uBloom)) * (1.0 - uIsInner * 0.55);
    if (!gl_FrontFacing) {
      col = mix(col, mix(uBudTint, uBodyColor, 0.45), budMask * 0.85);
    } else {
      col = mix(col, uBudTint, budMask * 0.28 * (1.0 - v * 0.4));
    }

    // Balanced studio lighting + translucent botanical glow so petal blades stay luminous
    vec3 keyDir = normalize(vec3(0.35, 0.65, 0.78));
    vec3 fillDir = normalize(vec3(-0.55, 0.30, 0.65));
    vec3 rimDir = normalize(vec3(0.0, 0.4, -0.9));

    float diffKey = max(dot(n, keyDir), 0.0);
    float diffFill = max(dot(n, fillDir), 0.0);
    float facing = abs(dot(n, viewDir));
    float rim = pow(1.0 - facing, 2.2) * (0.45 + 0.55 * max(dot(n, rimDir), 0.0));

    vec3 halfVec = normalize(keyDir + viewDir);
    float spec = pow(max(dot(n, halfVec), 0.0), 24.0) * 0.24;
    float sss = pow(max(dot(viewDir, -keyDir), 0.0), 2.0) * 0.20 + 0.18;

    // Gentle throat depth AO without turning flower centers muddy
    float cupAo = mix(0.68, 1.0, smoothstep(0.0, 0.26, v));
    cupAo *= mix(0.90, 1.0, abs(u));

    vec3 lit = col * (0.58 + 0.56 * diffKey + 0.28 * diffFill + sss) * cupAo;
    lit += col * rim * 0.38 + vec3(1.0, 0.97, 0.93) * spec * cupAo;

    gl_FragColor = vec4(lit, 1.0);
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

  varying vec2 vUv;
  varying vec3 vNormalView;
  varying vec3 vViewPos;

  void main() {
    if (vUv.x > uGrowth) discard;

    vec3 n = normalize(vNormalView);
    if (!gl_FrontFacing) n = -n;
    vec3 viewDir = normalize(vViewPos);

    vec3 keyDir = normalize(vec3(0.4, 0.75, 0.6));
    float diff = max(dot(n, keyDir), 0.0);
    float rim = pow(1.0 - max(dot(n, viewDir), 0.0), 2.2);

    // Brighter lush green toward upper stem and sunlit ridges
    vec3 col = mix(uBaseColor, uHighlightColor, smoothstep(0.15, 0.9, vUv.x) * 0.55 + diff * 0.35);
    vec3 lit = col * (0.42 + 0.75 * diff) + uHighlightColor * rim * 0.35;

    gl_FragColor = vec4(lit, 1.0);
  }
`;

const LEAF_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uColor;
  uniform float uGrowth;

  varying vec2 vUv;
  varying vec3 vNormalView;
  varying vec3 vViewPos;

  void main() {
    if (vUv.y > uGrowth) discard;

    vec3 n = normalize(vNormalView);
    if (!gl_FrontFacing) n = -n;
    vec3 viewDir = normalize(vViewPos);
    vec3 keyDir = normalize(vec3(0.45, 0.75, 0.6));
    float diff = max(dot(n, keyDir), 0.0);
    float rim = pow(1.0 - max(dot(n, viewDir), 0.0), 2.5);

    // Central leaf vein highlight
    float midVein = exp(-abs(vUv.x - 0.5) * 14.0);
    vec3 col = uColor * (0.65 + 0.45 * vUv.y) + vec3(0.22, 0.35, 0.08) * midVein;
    vec3 lit = col * (0.38 + 0.78 * diff) + vec3(0.45, 0.82, 0.25) * rim * 0.32;

    gl_FragColor = vec4(lit, 1.0);
  }
`;

function createPetalGeometry(): THREE.BufferGeometry {
  const uSegs = 14;
  const vSegs = 24;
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

      // Placeholder rest positions (vertex shader computes exact morphed positions)
      positions[idx * 3] = u * 0.25;
      positions[idx * 3 + 1] = v * 1.4;
      positions[idx * 3 + 2] = 0;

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
  geo.setAttribute('aPetalParam', new THREE.BufferAttribute(params, 2));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  // Generous bounding sphere so frustum culling never clips morphed petals
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.7, 0.5), 2.2);
  return geo;
}

function createButterflyWingGeometry(): THREE.BufferGeometry {
  const uSegs = 12;
  const vSegs = 18;
  const cols = uSegs + 1;
  const rows = vSegs + 1;
  const vertCount = cols * rows;

  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const indices: number[] = [];

  for (let iv = 0; iv <= vSegs; iv++) {
    const vNorm = iv / vSegs; // 0..1
    const v = vNorm * 2 - 1;  // -1 (hindwing) .. +1 (forewing)

    let spanMax = 0.72;
    let zEdge = 0.0;
    if (v >= 0) {
      // Forewing: sweeps outward & forward to a graceful rounded apex
      spanMax = 0.66 + 0.36 * Math.sin(Math.pow(v, 0.72) * Math.PI * 0.86);
      zEdge = 0.12 + 0.56 * Math.sin(v * Math.PI * 0.55);
    } else {
      // Hindwing: dips inward slightly at cleft then swells into rounded lobe with tail accent
      const av = -v;
      spanMax = 0.64 + 0.18 * Math.sin(av * Math.PI * 0.88) - 0.16 * Math.pow(av, 2.2);
      zEdge = -0.10 - 0.58 * Math.pow(av, 0.82);
    }

    for (let iu = 0; iu <= uSegs; iu++) {
      const u = iu / uSegs; // 0 (thorax hinge) -> 1 (outer tip)
      const idx = iv * cols + iu;

      const x = u * spanMax;
      const zHinge = v * 0.22;
      const z = zHinge + (zEdge - zHinge) * Math.pow(u, 0.82);
      const y = Math.sin(u * Math.PI) * 0.045;

      positions[idx * 3] = x;
      positions[idx * 3 + 1] = y;
      positions[idx * 3 + 2] = z;

      uvs[idx * 2] = u;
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
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createLeafGeometry(length: number, width: number, droop: number): THREE.BufferGeometry {
  const uSegs = 8;
  const vSegs = 16;
  const cols = uSegs + 1;
  const vertCount = cols * (vSegs + 1);
  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const indices: number[] = [];

  for (let iv = 0; iv <= vSegs; iv++) {
    const v = iv / vSegs;
    const halfW = Math.sin(Math.pow(v, 0.65) * Math.PI) * width * (1 - v * 0.25);
    const y = v * length - Math.pow(v, 2.1) * droop * length;
    const zCurve = Math.sin(v * Math.PI * 0.75) * 0.14;

    for (let iu = 0; iu <= uSegs; iu++) {
      const u = (iu / uSegs) * 2 - 1;
      const idx = iv * cols + iu;
      // V-shaped botanical crease across leaf blade
      const creaseZ = Math.abs(u) * 0.045 * (1 - v * 0.5);

      positions[idx * 3] = u * halfW;
      positions[idx * 3 + 1] = y;
      positions[idx * 3 + 2] = zCurve + creaseZ;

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
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createFilamentGeometry(): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0.35, 0.05),
    new THREE.Vector3(0, 0.72, 0.12),
    new THREE.Vector3(0, 0.96, 0.06),
  ]);
  return new THREE.TubeGeometry(curve, 14, 0.017, 6, false);
}

function createPistilGeometry(): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0.42, 0.02),
    new THREE.Vector3(0, 0.85, 0.06),
    new THREE.Vector3(0, 1.12, 0.03),
  ]);
  return new THREE.TubeGeometry(curve, 14, 0.026, 7, false);
}

export function buildLilyBouquetRig(): LilyRig {
  const root = new THREE.Group();
  const disposableGeometries: THREE.BufferGeometry[] = [];
  const disposableMaterials: THREE.Material[] = [];

  const sharedPetalGeo = createPetalGeometry();
  const sharedFilamentGeo = createFilamentGeometry();
  const sharedPistilGeo = createPistilGeometry();
  const sharedAntherGeo = new THREE.CapsuleGeometry(0.032, 0.11, 5, 8);
  const sharedStigmaGeo = new THREE.SphereGeometry(0.052, 8, 8);
  const sharedReceptacleGeo = new THREE.SphereGeometry(0.085, 10, 10);

  disposableGeometries.push(
    sharedPetalGeo,
    sharedFilamentGeo,
    sharedPistilGeo,
    sharedAntherGeo,
    sharedStigmaGeo,
    sharedReceptacleGeo,
  );

  const receptacleMaterial = new THREE.MeshStandardMaterial({
    color: '#4e9c38',
    roughness: 0.65,
  });
  disposableMaterials.push(receptacleMaterial);

  const flowers: FlowerInstance[] = [];

  for (const spec of LILY_SPECS) {
    // 1. Build curved 3D stem from bouquet base -> waist -> flower receptacle
    const p0 = new THREE.Vector3(...spec.stemBase);
    const pMid = new THREE.Vector3(...spec.stemMidOffset);
    // Pinch stems slightly near bouquet tie zone (-2.15) for natural hand-tied silhouette
    const pTie = new THREE.Vector3(
      spec.stemBase[0] * 0.42,
      -2.12,
      spec.stemBase[2] * 0.42,
    );
    const pHead = new THREE.Vector3(...spec.headPos);

    const stemCurve = new THREE.CatmullRomCurve3([p0, pTie, pMid, pHead]);
    const stemGeo = new THREE.TubeGeometry(stemCurve, 34, 0.044, 8, false);
    disposableGeometries.push(stemGeo);

    const stemMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uGrowth: { value: 1.0 },
        uBaseColor: { value: new THREE.Color('#1d6a24') },
        uHighlightColor: { value: new THREE.Color('#7be856') },
      },
      vertexShader: STEM_VERTEX_SHADER,
      fragmentShader: STEM_FRAGMENT_SHADER,
      side: THREE.DoubleSide,
    });
    disposableMaterials.push(stemMaterial);

    const stemMesh = new THREE.Mesh(stemGeo, stemMaterial);
    root.add(stemMesh);

    // 2. Flower head group (orient local +Y along flower aim direction!)
    const headGroup = new THREE.Group();
    headGroup.position.copy(pHead);
    headGroup.scale.setScalar(spec.scale);

    const aimVec = new THREE.Vector3(...spec.aimDir).normalize();
    const baseHeadQuat = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      aimVec,
    );
    const rollQuat = new THREE.Quaternion().setFromAxisAngle(
      new THREE.Vector3(0, 1, 0),
      spec.roll,
    );
    baseHeadQuat.multiply(rollQuat);
    headGroup.quaternion.copy(baseHeadQuat);
    root.add(headGroup);

    // Green floral receptacle base
    const receptacle = new THREE.Mesh(sharedReceptacleGeo, receptacleMaterial);
    receptacle.scale.set(1, 1.35, 1);
    headGroup.add(receptacle);

    // 3. Six 3D petals (3 outer sepals + 3 inner tepals alternating every 60 deg)
    const petalMaterials: THREE.ShaderMaterial[] = [];
    for (let i = 0; i < 6; i++) {
      const isInner = i % 2 === 1 ? 1.0 : 0.0;
      const angle = (i / 6) * Math.PI * 2;
      const petalHolder = new THREE.Group();
      petalHolder.rotation.y = angle;
      headGroup.add(petalHolder);

      const petalMat = new THREE.ShaderMaterial({
        uniforms: {
          uBloom: { value: 1.0 },
          uCurl: { value: spec.petalCurl },
          uRuffle: { value: spec.petalRuffle },
          uIsInner: { value: isInner },
          uThroatColor: { value: new THREE.Color(spec.colors.throat) },
          uBodyColor: { value: new THREE.Color(spec.colors.body) },
          uTipColor: { value: new THREE.Color(spec.colors.tip) },
          uSpotColor: { value: new THREE.Color(spec.colors.spot) },
          uBudTint: { value: new THREE.Color(spec.colors.budTint) },
        },
        vertexShader: PETAL_VERTEX_SHADER,
        fragmentShader: PETAL_FRAGMENT_SHADER,
        side: THREE.DoubleSide,
      });
      disposableMaterials.push(petalMat);
      petalMaterials.push(petalMat);

      const petalMesh = new THREE.Mesh(sharedPetalGeo, petalMat);
      petalMesh.frustumCulled = false;
      petalHolder.add(petalMesh);
    }

    // 4. Six arched 3D stamens + pollen-dusted anthers
    const filamentMaterial = new THREE.MeshStandardMaterial({
      color: spec.colors.filament,
      roughness: 0.55,
    });
    const antherMaterial = new THREE.MeshStandardMaterial({
      color: spec.colors.anther,
      emissive: spec.colors.anther,
      emissiveIntensity: 0.25,
      roughness: 0.75,
    });
    disposableMaterials.push(filamentMaterial, antherMaterial);

    const stamenPivotGroups: THREE.Group[] = [];
    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2 + Math.PI / 6;
      const radialGroup = new THREE.Group();
      radialGroup.rotation.y = angle;

      const tiltGroup = new THREE.Group();
      radialGroup.add(tiltGroup);

      const filament = new THREE.Mesh(sharedFilamentGeo, filamentMaterial);
      tiltGroup.add(filament);

      const anther = new THREE.Mesh(sharedAntherGeo, antherMaterial);
      anther.position.set(0, 0.98, 0.06);
      anther.rotation.x = Math.PI * 0.42;
      anther.rotation.z = 0.22;
      tiltGroup.add(anther);

      headGroup.add(radialGroup);
      stamenPivotGroups.push(tiltGroup);
    }

    // 5. Central pistil with 3-lobed stigma
    const pistilGroup = new THREE.Group();
    const pistilStem = new THREE.Mesh(sharedPistilGeo, filamentMaterial);
    pistilGroup.add(pistilStem);

    const stigma = new THREE.Mesh(sharedStigmaGeo, antherMaterial);
    stigma.position.set(0, 1.13, 0.03);
    stigma.scale.set(1.25, 0.8, 1.25);
    pistilGroup.add(stigma);
    headGroup.add(pistilGroup);

    flowers.push({
      spec,
      stemCurve,
      stemMaterial,
      headGroup,
      baseHeadQuat,
      petalMaterials,
      stamenPivotGroups,
      pistilGroup,
      antherMaterial,
      filamentMaterial,
    });
  }

  // 6. Build crisscrossing 3D green lily leaves along lower stems
  const leaves: LeafInstance[] = [];
  for (const leafSpec of LEAF_SPECS) {
    const parentFlower = flowers[leafSpec.stemIndex];
    const point = parentFlower.stemCurve.getPointAt(leafSpec.tAlongStem);

    const leafGeo = createLeafGeometry(
      leafSpec.length,
      leafSpec.width,
      leafSpec.droop,
    );
    disposableGeometries.push(leafGeo);

    const leafMat = new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(leafSpec.colorHex) },
        uGrowth: { value: 1.0 },
      },
      vertexShader: STEM_VERTEX_SHADER,
      fragmentShader: LEAF_FRAGMENT_SHADER,
      side: THREE.DoubleSide,
    });
    disposableMaterials.push(leafMat);

    const pivot = new THREE.Group();
    pivot.position.copy(point);
    pivot.rotation.y = leafSpec.azimuth;

    const leafMesh = new THREE.Mesh(leafGeo, leafMat);
    leafMesh.rotation.x = leafSpec.pitch;
    pivot.add(leafMesh);
    root.add(pivot);

    leaves.push({
      mesh: leafMesh,
      pivot,
      stemIndex: leafSpec.stemIndex,
      tAlongStem: leafSpec.tAlongStem,
      basePitch: leafSpec.pitch,
      azimuth: leafSpec.azimuth,
      material: leafMat,
    });
  }

  // 7. Build 3 small 3D butterflies (red, pink, black) that circle around the lilies
  const sharedWingGeo = createButterflyWingGeometry();
  const sharedBodyGeo = new THREE.CapsuleGeometry(0.055, 0.34, 4, 8);
  const sharedHeadGeo = new THREE.SphereGeometry(0.068, 10, 8);
  const antennaCurveL = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.02, 0.02, 0.24),
    new THREE.Vector3(-0.09, 0.14, 0.38),
    new THREE.Vector3(-0.15, 0.20, 0.48),
  ]);
  const antennaCurveR = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.02, 0.02, 0.24),
    new THREE.Vector3(0.09, 0.14, 0.38),
    new THREE.Vector3(0.15, 0.20, 0.48),
  ]);
  const sharedAntennaLGeo = new THREE.TubeGeometry(antennaCurveL, 8, 0.012, 5, false);
  const sharedAntennaRGeo = new THREE.TubeGeometry(antennaCurveR, 8, 0.012, 5, false);
  disposableGeometries.push(
    sharedWingGeo,
    sharedBodyGeo,
    sharedHeadGeo,
    sharedAntennaLGeo,
    sharedAntennaRGeo,
  );

  const butterflies: ButterflyInstance[] = [];
  for (const bSpec of BUTTERFLY_SPECS) {
    const group = new THREE.Group();
    group.scale.setScalar(bSpec.scale);
    root.add(group);

    const bodyMat = new THREE.MeshStandardMaterial({
      color: bSpec.colors.body,
      emissive: bSpec.colors.rim,
      emissiveIntensity: 0.14,
      roughness: 0.6,
    });
    disposableMaterials.push(bodyMat);

    const bodyMesh = new THREE.Mesh(sharedBodyGeo, bodyMat);
    bodyMesh.rotation.x = Math.PI * 0.5;
    group.add(bodyMesh);

    const headMesh = new THREE.Mesh(sharedHeadGeo, bodyMat);
    headMesh.position.set(0, 0.02, 0.23);
    group.add(headMesh);

    group.add(new THREE.Mesh(sharedAntennaLGeo, bodyMat));
    group.add(new THREE.Mesh(sharedAntennaRGeo, bodyMat));

    const wingMat = new THREE.ShaderMaterial({
      uniforms: {
        uFlapBend: { value: 0 },
        uPrimary: { value: new THREE.Color(bSpec.colors.primary) },
        uSecondary: { value: new THREE.Color(bSpec.colors.secondary) },
        uRim: { value: new THREE.Color(bSpec.colors.rim) },
        uVein: { value: new THREE.Color(bSpec.colors.vein) },
      },
      vertexShader: BUTTERFLY_WING_VERTEX_SHADER,
      fragmentShader: BUTTERFLY_WING_FRAGMENT_SHADER,
      side: THREE.DoubleSide,
    });
    disposableMaterials.push(wingMat);

    const rightPivot = new THREE.Group();
    rightPivot.position.set(0.03, 0.03, 0);
    rightPivot.add(new THREE.Mesh(sharedWingGeo, wingMat));
    group.add(rightPivot);

    const leftPivot = new THREE.Group();
    leftPivot.position.set(-0.03, 0.03, 0);
    const leftWing = new THREE.Mesh(sharedWingGeo, wingMat);
    leftWing.scale.x = -1;
    leftPivot.add(leftWing);
    group.add(leftPivot);

    butterflies.push({
      spec: bSpec,
      group,
      leftPivot,
      rightPivot,
      wingMaterial: wingMat,
    });
  }

  const dispose = () => {
    for (const g of disposableGeometries) g.dispose();
    for (const m of disposableMaterials) m.dispose();
  };

  return { root, flowers, leaves, butterflies, dispose };
}

const _tipPos = new THREE.Vector3();
const _swayQuat = new THREE.Quaternion();
const _swayEuler = new THREE.Euler();
const _bfPos = new THREE.Vector3();
const _bfNextPos = new THREE.Vector3();
const _bfForward = new THREE.Vector3();
const _bfForwardZ = new THREE.Vector3(0, 0, 1);
const _bfTiltEuler = new THREE.Euler();
const _bfOrbitTilt = new THREE.Quaternion();

function evalButterflyOrbit(
  spec: ButterflySpec,
  theta: number,
  elapsedTime: number,
  out: THREE.Vector3,
): void {
  const x0 = Math.cos(theta) * spec.orbitRadius;
  const z0 = Math.sin(theta) * spec.orbitRadius * 0.85;
  const y0 =
    Math.sin(theta * 2.0 + spec.orbitPhase) * spec.verticalAmp +
    Math.sin(elapsedTime * 3.6 + spec.orbitPhase) * 0.06;

  out.set(x0, y0, z0);
  _bfTiltEuler.set(spec.tiltX, 0, spec.tiltZ);
  _bfOrbitTilt.setFromEuler(_bfTiltEuler);
  out.applyQuaternion(_bfOrbitTilt);
  out.y += spec.orbitCenterY;
}

export function applyBouquetAnimation(
  rig: LilyRig,
  growth: BouquetGrowthState,
  elapsedTime: number,
): void {
  for (let i = 0; i < rig.flowers.length; i++) {
    const f = rig.flowers[i];
    const anim = growth.flowers[i];

    // 1. Stem growth clipping along TubeGeometry U (0 -> 1)
    f.stemMaterial.uniforms.uGrowth.value = anim.stemGrowth;

    // 2. Flower head rides at the growing stem tip during stem stage, then settles at headPos
    const stemTipT = Math.max(0.02, anim.stemGrowth);
    f.stemCurve.getPointAt(stemTipT, _tipPos);
    f.headGroup.position.copy(_tipPos);

    // 3. Bud swelling scale (0 -> spec.scale)
    const activeScale = f.spec.scale * anim.budScale;
    f.headGroup.visible = anim.budScale > 0.01;
    f.headGroup.scale.setScalar(Math.max(0.001, activeScale));

    // Gentle living breeze sway once buds/flowers appear
    const swayAmt = 0.032 * anim.budScale;
    const phase = elapsedTime * 1.15 + i * 0.72;
    _swayEuler.set(
      Math.sin(phase) * swayAmt,
      Math.cos(phase * 0.8) * swayAmt * 0.6,
      Math.cos(phase * 1.1) * swayAmt,
    );
    _swayQuat.setFromEuler(_swayEuler);
    f.headGroup.quaternion.copy(f.baseHeadQuat).multiply(_swayQuat);

    // 4. Petal uncurling (0 = tight closed bud -> 1 = recurved bloomed lily)
    for (const mat of f.petalMaterials) {
      mat.uniforms.uBloom.value = anim.bloomOpen;
    }

    // 5. Stamens and pistil emerge and splay as petals open
    const stamenScale = Math.max(0.001, anim.stamenSpread);
    f.pistilGroup.visible = anim.stamenSpread > 0.04;
    f.pistilGroup.scale.setScalar(stamenScale);

    for (let s = 0; s < f.stamenPivotGroups.length; s++) {
      const tiltGroup = f.stamenPivotGroups[s];
      tiltGroup.visible = anim.stamenSpread > 0.04;
      tiltGroup.scale.setScalar(stamenScale);
      // Splay stamens gracefully outward when blooming
      tiltGroup.rotation.x = 0.14 + anim.stamenSpread * 0.36;
    }
  }

  for (let i = 0; i < rig.leaves.length; i++) {
    const leaf = rig.leaves[i];
    const leafGrow = growth.leaves[i];
    leaf.mesh.visible = leafGrow > 0.02;
    leaf.material.uniforms.uGrowth.value = leafGrow;
    // Unfurl leaf slightly outward as it grows
    leaf.mesh.rotation.x = leaf.basePitch * (0.45 + 0.55 * leafGrow);
  }

  // Circling 3D butterflies (red, pink, black) around the lilies
  for (let i = 0; i < rig.butterflies.length; i++) {
    const bf = rig.butterflies[i];
    const appear = growth.butterflies[i] ?? 1;
    bf.group.visible = appear > 0.02;
    if (!bf.group.visible) continue;

    const theta = elapsedTime * bf.spec.orbitSpeed + bf.spec.orbitPhase;
    const stepDir = bf.spec.orbitSpeed >= 0 ? 0.04 : -0.04;
    evalButterflyOrbit(bf.spec, theta, elapsedTime, _bfPos);
    evalButterflyOrbit(bf.spec, theta + stepDir, elapsedTime + 0.05, _bfNextPos);

    bf.group.position.copy(_bfPos);
    bf.group.scale.setScalar(bf.spec.scale * appear);

    _bfForward.subVectors(_bfNextPos, _bfPos).normalize();
    bf.group.quaternion.setFromUnitVectors(_bfForwardZ, _bfForward);
    // Gentle upward flight pitch and slight inward banking into turns
    bf.group.rotateX(-0.22);
    bf.group.rotateZ(bf.spec.orbitSpeed >= 0 ? 0.24 : -0.24);

    const flapAngle =
      Math.sin(elapsedTime * bf.spec.flapSpeed + bf.spec.orbitPhase * 2.3) * 0.82 + 0.08;
    bf.rightPivot.rotation.z = flapAngle;
    bf.leftPivot.rotation.z = -flapAngle;

    const flapVel = Math.cos(elapsedTime * bf.spec.flapSpeed + bf.spec.orbitPhase * 2.3);
    bf.wingMaterial.uniforms.uFlapBend.value = -flapVel;
  }
}
