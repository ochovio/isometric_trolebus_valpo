import * as THREE from 'three';

export const PALETTES = {
  classicGreen: {
    name: 'Verde 1953',
    lowerBody: '#6b9c74',
    lowerBodyDeep: '#3c6646',
    lowerBodyLight: '#8fb896',
    upperBody: '#e6dec3',
    upperBodyDeep: '#c5b58b',
    upperBodyLight: '#f5f0e2',
    roof: '#f6f4ed',
    roofDeep: '#d7dbd6',
    roofLight: '#fcfbf7',
    trim: '#cfd6cf',
    trimDeep: '#959e97',
    trimLight: '#eef2ee',
    glass: '#dbe4e3',
    glassDeep: '#b2c4c2',
    glassLight: '#f0f5f4',
    tire: '#2a2f2c',
    tireDeep: '#151816',
    tireLight: '#49514c',
    rim: '#b8c0b8',
    rimDeep: '#7c847e',
    rimLight: '#dde2dd',
    ink: '#1e2420',
    interiorFloor: '#c8b490',
    interiorFloorDeep: '#99835f',
    interiorFloorLight: '#ded0b4',
    seat: '#6d9174',
    seatDeep: '#47654d',
    seatLight: '#92b298',
    motor: '#4f5954',
    motorDeep: '#2e3531',
    motorLight: '#77827c',
    copper: '#a8764c',
    copperDeep: '#744b2b',
    copperLight: '#cda079',
    driverShirt: '#bdd2d9',
    driverShirtDeep: '#89a3ad',
    driverShirtLight: '#dfecf0',
    driverPants: '#597184',
    driverPantsDeep: '#364857',
    driverPantsLight: '#7b93a6',
    driverSkin: '#e8d0ba',
    driverSkinDeep: '#bfa086',
    driverSkinLight: '#f6e6d6',
    driverHair: '#3b332c',
    driverHairDeep: '#211c18',
    driverHairLight: '#594e44',
    headlightGlow: '#f6ebc4',
    paperBg: '#f9f7f2',
  },
  valpoBlue: {
    name: 'Azul 715',
    lowerBody: '#2e5c78',
    lowerBodyDeep: '#1c3e54',
    lowerBodyLight: '#52829e',
    upperBody: '#ebe6d6',
    upperBodyDeep: '#c7bea8',
    upperBodyLight: '#f7f4eb',
    roof: '#e6e8e8',
    roofDeep: '#c2c8c9',
    roofLight: '#f5f6f6',
    trim: '#cfd6d8',
    trimDeep: '#939da1',
    trimLight: '#eef2f3',
    glass: '#d3dfe3',
    glassDeep: '#a6bac2',
    glassLight: '#edf3f5',
    tire: '#2a2f2c',
    tireDeep: '#151816',
    tireLight: '#49514c',
    rim: '#b6bfc2',
    rimDeep: '#798487',
    rimLight: '#dce2e4',
    ink: '#1a2228',
    interiorFloor: '#c5b496',
    interiorFloorDeep: '#948264',
    interiorFloorLight: '#dbd0ba',
    seat: '#446d85',
    seatDeep: '#2a4a5e',
    seatLight: '#6b94ab',
    motor: '#4c575c',
    motorDeep: '#2b3336',
    motorLight: '#748085',
    copper: '#a8764c',
    copperDeep: '#744b2b',
    copperLight: '#cda079',
    driverShirt: '#c4d4de',
    driverShirtDeep: '#8ea2b0',
    driverShirtLight: '#e4eef4',
    driverPants: '#445869',
    driverPantsDeep: '#2a3742',
    driverPantsLight: '#64798c',
    driverSkin: '#e8d0ba',
    driverSkinDeep: '#bfa086',
    driverSkinLight: '#f6e6d6',
    driverHair: '#3b332c',
    driverHairDeep: '#211c18',
    driverHairLight: '#594e44',
    headlightGlow: '#f6ebc4',
    paperBg: '#f7f6f1',
  },
  inkMono: {
    name: 'Tinta',
    lowerBody: '#dcd8cc',
    lowerBodyDeep: '#a9a292',
    lowerBodyLight: '#efece3',
    upperBody: '#ece9df',
    upperBodyDeep: '#c9c3b4',
    upperBodyLight: '#f7f5ee',
    roof: '#f7f5ee',
    roofDeep: '#d9d5c9',
    roofLight: '#fcfbf7',
    trim: '#d6d2c7',
    trimDeep: '#a29d91',
    trimLight: '#efece4',
    glass: '#e6e4dc',
    glassDeep: '#c4c0b4',
    glassLight: '#f5f4ef',
    tire: '#33322f',
    tireDeep: '#181715',
    tireLight: '#575550',
    rim: '#cbc7bc',
    rimDeep: '#8f8b80',
    rimLight: '#e8e5dc',
    ink: '#1b1d1c',
    interiorFloor: '#d7d1c3',
    interiorFloorDeep: '#a7a08f',
    interiorFloorLight: '#ebe7dc',
    seat: '#c2bdb0',
    seatDeep: '#918c7f',
    seatLight: '#dedad0',
    motor: '#6e6c66',
    motorDeep: '#45433f',
    motorLight: '#96938b',
    copper: '#a89f8d',
    copperDeep: '#787061',
    copperLight: '#ccc4b2',
    driverShirt: '#e2dfd6',
    driverShirtDeep: '#b5b1a6',
    driverShirtLight: '#f3f1eb',
    driverPants: '#8c887e',
    driverPantsDeep: '#5d5a52',
    driverPantsLight: '#b3afa4',
    driverSkin: '#ebe6dc',
    driverSkinDeep: '#c4bdb0',
    driverSkinLight: '#f6f3ec',
    driverHair: '#3b3934',
    driverHairDeep: '#1f1e1b',
    driverHairLight: '#5c5952',
    headlightGlow: '#f5f2e8',
    paperBg: '#f9f7f2',
  },
};

const trackedWatercolorMaterials = [];
const trackedOutlineMaterials = [];
const trackedLineMaterials = [];

const sharedState = {
  watercolorStrength: 1.0,
  inkStrength: 1.0,
  hatchStrength: 0.75,
  lightDir: new THREE.Vector3(0.55, 0.85, 0.42).normalize(),
};

const WATERCOLOR_VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec3 vViewDir;
  varying vec2 vUv;

  void main() {
    vUv = uv;
    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPosition.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    vViewDir = normalize(cameraPosition - worldPosition.xyz);
    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`;

const WATERCOLOR_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uColor;
  uniform vec3 uDeepColor;
  uniform vec3 uLightColor;
  uniform vec3 uInkColor;
  uniform vec3 uLightDir;
  uniform float uWatercolorStrength;
  uniform float uHatchStrength;
  uniform float uOpacity;
  uniform float uToneBias;
  uniform float uNoiseScale;
  uniform float uEdgePoolStrength;

  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec3 vViewDir;
  varying vec2 vUv;

  float hash31(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.yzx + 33.33);
    return fract((p.x + p.y) * p.z);
  }

  float noise3D(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);

    float n000 = hash31(i + vec3(0.0, 0.0, 0.0));
    float n100 = hash31(i + vec3(1.0, 0.0, 0.0));
    float n010 = hash31(i + vec3(0.0, 1.0, 0.0));
    float n110 = hash31(i + vec3(1.0, 1.0, 0.0));
    float n001 = hash31(i + vec3(0.0, 0.0, 1.0));
    float n101 = hash31(i + vec3(1.0, 0.0, 1.0));
    float n011 = hash31(i + vec3(0.0, 1.0, 1.0));
    float n111 = hash31(i + vec3(1.0, 1.0, 1.0));

    float nx00 = mix(n000, n100, f.x);
    float nx10 = mix(n010, n110, f.x);
    float nx01 = mix(n001, n101, f.x);
    float nx11 = mix(n011, n111, f.x);

    float nxy0 = mix(nx00, nx10, f.y);
    float nxy1 = mix(nx01, nx11, f.y);

    return mix(nxy0, nxy1, f.z);
  }

  float fbm3D(vec3 p) {
    float val = 0.0;
    float amp = 0.55;
    val += amp * noise3D(p);
    p = p * 2.07 + vec3(13.1, 7.7, 5.3);
    amp *= 0.5;
    val += amp * noise3D(p);
    p = p * 2.11 + vec3(3.7, 19.3, 11.9);
    amp *= 0.5;
    val += amp * noise3D(p);
    return val;
  }

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  void main() {
    vec3 N = normalize(vWorldNormal);
    if (!gl_FrontFacing) {
      N = -N;
    }
    vec3 V = normalize(vViewDir);
    vec3 L = normalize(uLightDir);

    // Soft daylight wrap lighting suitable for architectural watercolor
    float ndl = dot(N, L);
    float wrapLight = clamp(ndl * 0.55 + 0.58 + uToneBias, 0.0, 1.0);

    // Multi-scale organic watercolor bloom & granulation in world space
    float washMacro = fbm3D(vWorldPos * (1.35 * uNoiseScale) + vec3(1.2, 0.4, 2.8));
    float washMicro = noise3D(vWorldPos * (8.5 * uNoiseScale) + vec3(4.1, 9.2, 3.3));
    float paperGrain = hash21(floor(gl_FragCoord.xy * 0.85)) * 0.06 - 0.03;

    // Pigment concentrates along grazing wet edges and lower overhangs
    float fresnel = pow(1.0 - clamp(abs(dot(N, V)), 0.0, 1.0), 1.85);
    float edgePool = fresnel * uEdgePoolStrength;

    // Subtle upward-facing wash lift & underside pooling
    float verticalWash = clamp(0.5 + N.y * 0.25, 0.0, 1.0);

    float washFactor = (washMacro - 0.5) * 0.42 + (washMicro - 0.5) * 0.16;
    float shade = clamp(wrapLight + washFactor * uWatercolorStrength + verticalWash * 0.08 - edgePool * 0.24, 0.0, 1.0);

    // Blend between deep shadow wash, primary pigment, and sunlit highlight wash
    vec3 baseWash = mix(uDeepColor, uColor, smoothstep(0.14, 0.62, shade));
    baseWash = mix(baseWash, uLightColor, smoothstep(0.64, 0.96, shade));

    // Edge pigment pooling ring (subtle darker watercolor tide mark)
    float tideMark = smoothstep(0.35, 0.88, fresnel) * uWatercolorStrength * uEdgePoolStrength;
    baseWash = mix(baseWash, uDeepColor * 0.92, tideMark * 0.45);

    // Subtle warm paper bleed in lightest zones + granulation
    baseWash += paperGrain * uWatercolorStrength * 0.55;

    // Screen-space pen-and-ink crosshatching & fine stippling in shaded zones
    vec2 sc = gl_FragCoord.xy;
    float hatchShadow = 1.0 - smoothstep(0.18, 0.62, shade);
    float diagA = abs(sin((sc.x + sc.y * 0.78) * 0.62));
    float diagB = abs(sin((sc.x - sc.y * 0.82) * 0.62));
    float lineA = 1.0 - smoothstep(0.0, 0.22, diagA);
    float lineB = 1.0 - smoothstep(0.0, 0.22, diagB);

    // Fine ink stipple dots like the bottom skirt & tires of ill.jpg
    float stippleCell = hash21(floor(sc * 0.65));
    float stipple = step(0.84 - hatchShadow * 0.26, stippleCell) * smoothstep(0.28, 0.85, hatchShadow);

    float hatchMask = lineA * smoothstep(0.22, 0.68, hatchShadow) * 0.45
                    + lineB * smoothstep(0.48, 0.88, hatchShadow) * 0.35
                    + stipple * 0.55;

    // Modulate hatching with wash noise so it feels hand-drawn rather than uniform
    hatchMask *= (0.65 + 0.55 * washMicro) * uHatchStrength;
    vec3 finalColor = mix(baseWash, uInkColor, clamp(hatchMask * 0.52, 0.0, 0.55));

    gl_FragColor = vec4(finalColor, uOpacity);
  }
`;

const OUTLINE_VERTEX_SHADER = /* glsl */ `
  uniform float uThickness;
  varying vec3 vWorldPos;

  void main() {
    vec4 worldBase = modelMatrix * vec4(position, 1.0);
    // Subtle world-space organic wobble so ink outlines feel hand-drawn
    float wobble = sin(worldBase.x * 9.0 + worldBase.y * 7.0 + worldBase.z * 8.0) * 0.14;
    vec3 extruded = position + normalize(normal) * (uThickness * (1.0 + wobble));
    vec4 worldPosition = modelMatrix * vec4(extruded, 1.0);
    vWorldPos = worldPosition.xyz;
    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`;

const OUTLINE_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uInkColor;
  uniform float uOpacity;
  uniform float uInkStrength;

  void main() {
    if (uInkStrength <= 0.02 || uOpacity <= 0.02) discard;
    gl_FragColor = vec4(uInkColor, uOpacity * clamp(uInkStrength, 0.0, 1.0));
  }
`;

export function createWatercolorMaterial({
  color = '#6b9c74',
  deepColor = '#3c6646',
  lightColor = '#8fb896',
  inkColor = '#1e2420',
  opacity = 1.0,
  transparent = false,
  side = THREE.FrontSide,
  depthWrite = true,
  toneBias = 0.0,
  noiseScale = 1.0,
  edgePoolStrength = 0.75,
  hatchMultiplier = 1.0,
  polygonOffset = false,
  polygonOffsetFactor = 0,
  polygonOffsetUnits = 0,
  paletteRole = null,
} = {}) {
  const mat = new THREE.ShaderMaterial({
    vertexShader: WATERCOLOR_VERTEX_SHADER,
    fragmentShader: WATERCOLOR_FRAGMENT_SHADER,
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uDeepColor: { value: new THREE.Color(deepColor) },
      uLightColor: { value: new THREE.Color(lightColor) },
      uInkColor: { value: new THREE.Color(inkColor) },
      uLightDir: { value: sharedState.lightDir },
      uWatercolorStrength: { value: sharedState.watercolorStrength },
      uHatchStrength: { value: sharedState.hatchStrength * hatchMultiplier },
      uOpacity: { value: opacity },
      uToneBias: { value: toneBias },
      uNoiseScale: { value: noiseScale },
      uEdgePoolStrength: { value: edgePoolStrength },
    },
    transparent: transparent || opacity < 1.0,
    side,
    depthWrite,
    polygonOffset,
    polygonOffsetFactor,
    polygonOffsetUnits,
  });

  mat.userData.baseOpacity = opacity;
  mat.userData.hatchMultiplier = hatchMultiplier;
  mat.userData.paletteRole = paletteRole;
  trackedWatercolorMaterials.push(mat);
  return mat;
}

export function createInkOutlineMaterial({
  inkColor = '#1e2420',
  thickness = 0.016,
  opacity = 0.92,
} = {}) {
  const mat = new THREE.ShaderMaterial({
    vertexShader: OUTLINE_VERTEX_SHADER,
    fragmentShader: OUTLINE_FRAGMENT_SHADER,
    uniforms: {
      uInkColor: { value: new THREE.Color(inkColor) },
      uThickness: { value: thickness },
      uOpacity: { value: opacity },
      uInkStrength: { value: sharedState.inkStrength },
    },
    side: THREE.BackSide,
    transparent: true,
    depthWrite: true,
  });
  mat.userData.baseOpacity = opacity;
  mat.userData.baseThickness = thickness;
  trackedOutlineMaterials.push(mat);
  return mat;
}

export function addInkOutlineHull(mesh, options = {}) {
  const outlineMat = createInkOutlineMaterial(options);
  const hull = new THREE.Mesh(mesh.geometry, outlineMat);
  hull.name = `${mesh.name || 'mesh'}_inkHull`;
  hull.renderOrder = mesh.renderOrder;
  mesh.add(hull);
  return hull;
}

export function addArchitecturalEdges(
  mesh,
  thresholdAngle = 22,
  color = '#1e2420',
  opacity = 0.88,
  { scale = 1.0008, renderOrder = 2 } = {}
) {
  const edgesGeo = new THREE.EdgesGeometry(mesh.geometry, thresholdAngle);
  const lineMat = new THREE.LineBasicMaterial({
    color: new THREE.Color(color),
    transparent: true,
    opacity: opacity * sharedState.inkStrength,
    depthWrite: false,
  });
  lineMat.userData.baseOpacity = opacity;
  trackedLineMaterials.push(lineMat);

  const lines = new THREE.LineSegments(edgesGeo, lineMat);
  lines.scale.setScalar(scale);
  lines.renderOrder = renderOrder;
  mesh.add(lines);
  return lines;
}

export function createDashedTechnicalLine(
  points,
  color = '#1e2420',
  opacity = 0.62,
  { dashSize = 0.14, gapSize = 0.09 } = {}
) {
  const geo = new THREE.BufferGeometry().setFromPoints(points);
  const mat = new THREE.LineDashedMaterial({
    color: new THREE.Color(color),
    dashSize,
    gapSize,
    transparent: true,
    opacity: opacity * sharedState.inkStrength,
    depthWrite: false,
  });
  mat.userData.baseOpacity = opacity;
  trackedLineMaterials.push(mat);

  const line = new THREE.Line(geo, mat);
  line.computeLineDistances();
  line.renderOrder = 4;
  return line;
}

export function createSolidTechnicalLine(points, color = '#1e2420', opacity = 0.85) {
  const geo = new THREE.BufferGeometry().setFromPoints(points);
  const mat = new THREE.LineBasicMaterial({
    color: new THREE.Color(color),
    transparent: true,
    opacity: opacity * sharedState.inkStrength,
    depthWrite: false,
  });
  mat.userData.baseOpacity = opacity;
  trackedLineMaterials.push(mat);

  const line = new THREE.Line(geo, mat);
  line.renderOrder = 3;
  return line;
}

export function updateSketchUniforms({ watercolorStrength, inkStrength, hatchStrength } = {}) {
  if (typeof watercolorStrength === 'number') {
    sharedState.watercolorStrength = watercolorStrength;
  }
  if (typeof inkStrength === 'number') {
    sharedState.inkStrength = inkStrength;
  }
  if (typeof hatchStrength === 'number') {
    sharedState.hatchStrength = hatchStrength;
  }

  for (const mat of trackedWatercolorMaterials) {
    mat.uniforms.uWatercolorStrength.value = sharedState.watercolorStrength;
    mat.uniforms.uHatchStrength.value =
      sharedState.hatchStrength * (mat.userData.hatchMultiplier ?? 1.0);
  }

  for (const mat of trackedOutlineMaterials) {
    mat.uniforms.uInkStrength.value = sharedState.inkStrength;
    mat.uniforms.uThickness.value =
      (mat.userData.baseThickness ?? 0.016) * (0.4 + 0.6 * sharedState.inkStrength);
  }

  for (const mat of trackedLineMaterials) {
    const baseOp = mat.userData.baseOpacity ?? 0.85;
    mat.opacity = baseOp * sharedState.inkStrength;
    mat.visible = sharedState.inkStrength > 0.02;
  }
}

export function applyPaletteToTrackedMaterials(palette) {
  for (const mat of trackedWatercolorMaterials) {
    mat.uniforms.uInkColor.value.set(palette.ink);
    const role = mat.userData.paletteRole;
    if (!role) continue;
    if (palette[role]) {
      mat.uniforms.uColor.value.set(palette[role]);
    }
    if (palette[`${role}Deep`]) {
      mat.uniforms.uDeepColor.value.set(palette[`${role}Deep`]);
    }
    if (palette[`${role}Light`]) {
      mat.uniforms.uLightColor.value.set(palette[`${role}Light`]);
    }
  }

  for (const mat of trackedOutlineMaterials) {
    mat.uniforms.uInkColor.value.set(palette.ink);
  }

  for (const mat of trackedLineMaterials) {
    if (!mat.userData.fixedColor) {
      mat.color.set(palette.ink);
    }
  }
}
