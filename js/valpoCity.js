import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const CITY_PALETTES = {
  classicGreen: {
    farLight: '#f4efe4',
    farDeep: '#d4cab6',
    nearLight: '#f1ecdf',
    nearDeep: '#ded5c2',
    sidewalkLight: '#eee8da',
    sidewalkDeep: '#d7cfbe',
    parkLight: '#e0ead8',
    parkDeep: '#bfd1b4',
    foliageLight: '#cfdec7',
    foliageDeep: '#95b38d',
    stoneLight: '#ebe5d7',
    stoneDeep: '#c8bfb0',
    lampLight: '#4e5851',
    lampDeep: '#2c332e',
    accentWarm: '#e6d0be',
    accentOchre: '#e8dcbe',
    accentSage: '#d4dfd1',
    ink: '#2d342e',
  },
  valpoBlue: {
    farLight: '#f2efe8',
    farDeep: '#cfd4d8',
    nearLight: '#efece4',
    nearDeep: '#d8dcdf',
    sidewalkLight: '#edeae2',
    sidewalkDeep: '#d6d7d4',
    parkLight: '#dce6de',
    parkDeep: '#b8cdc0',
    foliageLight: '#c7d9ce',
    foliageDeep: '#89a898',
    stoneLight: '#eae7e0',
    stoneDeep: '#c5c7c4',
    lampLight: '#465259',
    lampDeep: '#262f36',
    accentWarm: '#e2d8d0',
    accentOchre: '#e6dfc9',
    accentSage: '#cedad6',
    ink: '#232d35',
  },
  inkMono: {
    farLight: '#f7f4ec',
    farDeep: '#dbd5c9',
    nearLight: '#f4f1e8',
    nearDeep: '#e2ddd1',
    sidewalkLight: '#f2eee5',
    sidewalkDeep: '#ddd8cc',
    parkLight: '#eeebe0',
    parkDeep: '#d7d1c3',
    foliageLight: '#e5e1d6',
    foliageDeep: '#c4beb0',
    stoneLight: '#f0ece3',
    stoneDeep: '#d1cbc0',
    lampLight: '#5c5a54',
    lampDeep: '#2b2a27',
    accentWarm: '#eee9df',
    accentOchre: '#eae5da',
    accentSage: '#e4dfd4',
    ink: '#262725',
  },
};

const CITY_WATERCOLOR_VS = /* glsl */ `
  attribute float aTint;
  attribute float aHeight;

  varying vec3 vWorldPos;
  varying vec3 vLocalPos;
  varying vec3 vWorldNormal;
  varying vec3 vViewDir;
  varying float vTint;
  varying float vHeight;

  void main() {
    vTint = aTint;
    vHeight = aHeight;
    vLocalPos = position;
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPos.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    vViewDir = normalize(cameraPosition - worldPos.xyz);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const CITY_WATERCOLOR_FS = /* glsl */ `
  uniform vec3 uLightColor;
  uniform vec3 uDeepColor;
  uniform vec3 uAccentWarm;
  uniform vec3 uAccentOchre;
  uniform vec3 uAccentSage;
  uniform vec3 uInkColor;
  uniform vec3 uLightDir;
  uniform float uWatercolorStrength;
  uniform float uInkStrength;
  uniform float uHatchStrength;
  uniform float uOpacity;
  uniform float uMode; // 0=wash/ground, 1=porteño facade, 2=near cutaway plinth, 3=foliage

  varying vec3 vWorldPos;
  varying vec3 vLocalPos;
  varying vec3 vWorldNormal;
  varying vec3 vViewDir;
  varying float vTint;
  varying float vHeight;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float noise2(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  void main() {
    // Elliptical archival vignette centered on the trolleybus at world origin
    float d = length(vec2(vWorldPos.x / 54.0, vWorldPos.z / 50.0));
    float paperFade = 1.0 - smoothstep(0.42, 1.0, d);
    if (paperFade <= 0.006) discard;

    vec3 N = normalize(vWorldNormal);
    if (!gl_FrontFacing) N = -N;
    vec3 L = normalize(uLightDir);
    vec3 V = normalize(vViewDir);

    float ndl = dot(N, L) * 0.5 + 0.5;
    float roofMask = smoothstep(0.65, 0.95, N.y);

    // Subtle Valparaíso heritage wash palette per building
    vec3 pastel = uLightColor;
    if (uMode > 0.5 && uMode < 1.5) {
      if (vTint < 0.30) {
        pastel = mix(uLightColor, uAccentOchre, 0.45);
      } else if (vTint < 0.58) {
        pastel = mix(uLightColor, uAccentWarm, 0.40);
      } else if (vTint < 0.80) {
        pastel = mix(uLightColor, uAccentSage, 0.42);
      }
    }

    vec3 baseWash = mix(pastel, uDeepColor, clamp(vTint * 0.42 + (1.0 - ndl) * 0.34, 0.0, 1.0));
    float grain = noise2(vLocalPos.xz * 0.48 + vLocalPos.y * 0.28);
    baseWash *= mix(0.95, 1.04, grain * clamp(uWatercolorStrength, 0.0, 1.6));

    // MODE 1: Detailed Porteño Facades (windows, ground-floor storefronts, balconies, cornices)
    if (uMode > 0.5 && uMode < 1.5) {
      if (roofMask > 0.5) {
        // Rooftop terrace wash + subtle architectural seam grid
        baseWash = mix(baseWash, uLightColor, 0.45);
        float tile = max(
          1.0 - smoothstep(0.0, 0.08, abs(fract(vLocalPos.x * 0.32) - 0.5) * 2.0),
          1.0 - smoothstep(0.0, 0.08, abs(fract(vLocalPos.z * 0.32) - 0.5) * 2.0)
        );
        baseWash = mix(baseWash, uInkColor, tile * 0.04 * uInkStrength);
      } else {
        // Local tangent along facade wall (locked to building geometry!)
        vec3 rawT = cross(vec3(0.0, 1.0, 0.0), N);
        vec3 T = length(rawT) > 0.01 ? normalize(rawT) : vec3(1.0, 0.0, 0.0);
        float wallU = dot(vLocalPos, T);
        float wallY = vLocalPos.y;
        float topH = max(4.2, vHeight);

        float floorH = 3.35;
        float bayW = mix(2.25, 2.95, fract(vTint * 7.3));
        float bu = fract(wallU / bayW); // 0..1 inside bay
        float yGround = floorH * 1.18;

        // Horizontal cornice / string-courses & top parapet frieze
        float topParapet = smoothstep(topH - 0.55, topH - 0.38, wallY);
        float parapetLine = 1.0 - smoothstep(0.0, 0.09, abs(wallY - (topH - 0.52)));
        float groundCornice = 1.0 - smoothstep(0.0, 0.08, abs(wallY - yGround));
        float floorMod = fract((wallY - yGround) / floorH);
        float stringCourse = step(yGround, wallY) * (1.0 - smoothstep(0.0, 0.055, min(floorMod, 1.0 - floorMod)));

        baseWash = mix(baseWash, uDeepColor, topParapet * 0.22);
        baseWash = mix(baseWash, uInkColor, (parapetLine * 0.22 + groundCornice * 0.24 + stringCourse * 0.14) * clamp(uInkStrength, 0.0, 1.5));

        if (wallY < yGround - 0.14) {
          // Ground floor storefront / recessed doorway bays
          float shopU = smoothstep(0.16, 0.20, bu) * (1.0 - smoothstep(0.80, 0.84, bu));
          float shopY = smoothstep(0.18, 0.24, wallY) * (1.0 - smoothstep(yGround - 0.58, yGround - 0.48, wallY));
          float shopMask = shopU * shopY;
          float shopFrame = abs(bu - 0.5) < 0.34 && wallY > 0.16 && wallY < yGround - 0.44 ? 1.0 : 0.0;
          float mullion = 1.0 - smoothstep(0.0, 0.035, abs(bu - 0.5));
          baseWash = mix(baseWash, mix(uDeepColor, uInkColor, 0.36), shopMask * 0.38);
          baseWash = mix(baseWash, uInkColor, shopMask * mullion * 0.24 * uInkStrength);
          if (shopFrame > 0.5 && shopMask < 0.5) {
            baseWash = mix(baseWash, uInkColor, 0.16 * uInkStrength);
          }
        } else if (wallY < topH - 0.58) {
          // Upper stories: Valparaíso tall windows (with slight arched tops on heritage buildings)
          float fy = floorMod;
          float winHalfW = 0.25;
          float winBot = 0.20;
          float winTop = 0.82;
          float dx = abs(bu - 0.5) / winHalfW;
          float inArch = (vTint > 0.35 && fy > 0.66)
            ? smoothstep(1.06, 0.90, length(vec2(dx, (fy - 0.66) / 0.16)))
            : (1.0 - smoothstep(0.92, 1.04, dx)) * (1.0 - smoothstep(winTop - 0.03, winTop + 0.02, fy));
          float winMask = smoothstep(winBot - 0.02, winBot + 0.03, fy) * (1.0 - smoothstep(0.92, 1.04, dx)) * inArch;

          // Window pane shading + center vertical & transom cross-bars + delicate iron balcony rail
          float frameRim = smoothstep(0.76, 0.96, dx) * smoothstep(winBot - 0.04, winBot, fy) * (1.0 - smoothstep(winTop, winTop + 0.05, fy));
          float centerBar = (1.0 - smoothstep(0.0, 0.032, abs(bu - 0.5))) + (1.0 - smoothstep(0.0, 0.028, abs(fy - 0.55)));
          float sillRail = (1.0 - smoothstep(0.0, 0.038, abs(fy - winBot))) * step(0.14, bu) * step(bu, 0.86);

          baseWash = mix(baseWash, mix(uDeepColor, uInkColor, 0.34), winMask * 0.42);
          baseWash = mix(baseWash, uInkColor, (winMask * clamp(centerBar, 0.0, 1.0) * 0.24 + frameRim * 0.18 + sillRail * 0.26) * clamp(uInkStrength, 0.0, 1.5));
        }

        // Delicate diagonal pen hatching on shaded facades
        float shadowMask = smoothstep(0.56, 0.26, ndl);
        float hatch = smoothstep(0.58, 0.85, sin((wallU + wallY) * 6.4));
        baseWash = mix(baseWash, uInkColor, shadowMask * hatch * 0.09 * uHatchStrength);
      }
    }
    // MODE 2: Near-side cutaway site-plan plinths (45° architectural section hatch on top plane)
    else if (uMode > 1.5 && uMode < 2.5) {
      if (roofMask > 0.5) {
        float cutHatch = smoothstep(0.68, 0.90, sin((vLocalPos.x + vLocalPos.z) * 4.8));
        baseWash = mix(baseWash, uInkColor, cutHatch * 0.12 * clamp(uInkStrength, 0.0, 1.5));
      }
    }
    // MODE 3: Airy watercolor foliage (soft canopy edge pooling + top sunlight)
    else if (uMode > 2.5) {
      float edgePool = pow(1.0 - abs(dot(N, V)), 1.6);
      baseWash = mix(baseWash, uLightColor, smoothstep(0.25, 0.85, N.y) * 0.32);
      baseWash = mix(baseWash, uInkColor, edgePool * 0.14 * clamp(uInkStrength, 0.0, 1.5));
    }

    gl_FragColor = vec4(baseWash, uOpacity * paperFade);
  }
`;

const CITY_INK_VS = /* glsl */ `
  varying vec3 vWorldPos;
  void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPos.xyz;
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const CITY_INK_FS = /* glsl */ `
  uniform vec3 uInkColor;
  uniform float uInkStrength;
  uniform float uOpacity;
  varying vec3 vWorldPos;

  void main() {
    float d = length(vec2(vWorldPos.x / 52.0, vWorldPos.z / 48.0));
    float paperFade = 1.0 - smoothstep(0.38, 0.98, d);
    float alpha = uOpacity * clamp(uInkStrength, 0.0, 1.5) * paperFade;
    if (alpha <= 0.006) discard;
    gl_FragColor = vec4(uInkColor, alpha);
  }
`;

function normalizeForMerge(geom, tintValue = 0.4, heightValue = 0.0) {
  const g = geom.index ? geom.toNonIndexed() : geom;
  if (g.attributes.uv) {
    g.deleteAttribute('uv');
  }
  if (!g.attributes.normal) {
    g.computeVertexNormals();
  }
  const count = g.attributes.position.count;
  const tints = new Float32Array(count);
  tints.fill(tintValue);
  g.setAttribute('aTint', new THREE.BufferAttribute(tints, 1));

  const heights = new Float32Array(count);
  heights.fill(heightValue);
  g.setAttribute('aHeight', new THREE.BufferAttribute(heights, 1));
  return g;
}

function scalePolyAroundCenter(poly, cx, cz, factor) {
  return poly.map(([x, z]) => [cx + (x - cx) * factor, cz + (z - cz) * factor]);
}

function makeShapeFromPoly(poly) {
  const shape = new THREE.Shape();
  // Convert world (x, z) -> shape (x, -z) so rotateX(-PI/2) restores (x, y_up, +z)
  shape.moveTo(poly[0][0], -poly[0][1]);
  for (let i = 1; i < poly.length; i++) {
    shape.lineTo(poly[i][0], -poly[i][1]);
  }
  shape.closePath();
  return shape;
}

function deterministicTint(id) {
  const n = Math.abs((id * 2654435761) >>> 0) % 1000;
  return n / 1000.0;
}

function pushLineSegment(arr, x1, y1, z1, x2, y2, z2) {
  arr.push(x1, y1, z1, x2, y2, z2);
}

function pushCylinderEdges(edgeArr, cx, y0, y1, cz, radius, segs = 12) {
  for (let i = 0; i < segs; i++) {
    const a0 = (i / segs) * Math.PI * 2;
    const a1 = ((i + 1) / segs) * Math.PI * 2;
    const x0 = cx + Math.cos(a0) * radius;
    const z0 = cz + Math.sin(a0) * radius;
    const x1 = cx + Math.cos(a1) * radius;
    const z1 = cz + Math.sin(a1) * radius;
    pushLineSegment(edgeArr, x0, y1, z0, x1, y1, z1);
    if (y0 !== null) pushLineSegment(edgeArr, x0, y0, z0, x1, y0, z1);
  }
}

export function buildValpoCity(initialPaletteKey = 'classicGreen', { onLocationChange } = {}) {
  const outerGroup = new THREE.Group();
  outerGroup.name = 'ValparaisoOSMCorridor';

  const cityRoot = new THREE.Group();
  outerGroup.add(cityRoot);

  const trackedMats = [];
  const trackedInkMats = [];
  let currentPaletteKey = CITY_PALETTES[initialPaletteKey] ? initialPaletteKey : 'classicGreen';
  const sharedUniforms = {
    lightDir: new THREE.Vector3(0.55, 0.85, 0.42).normalize(),
    watercolorStrength: 1.0,
    inkStrength: 1.0,
    hatchStrength: 0.75,
  };

  function makeCityWatercolorMat(roleKey, opacity, mode = 0.0, depthWrite = false) {
    const p = CITY_PALETTES[currentPaletteKey];
    const mat = new THREE.ShaderMaterial({
      vertexShader: CITY_WATERCOLOR_VS,
      fragmentShader: CITY_WATERCOLOR_FS,
      uniforms: {
        uLightColor: { value: new THREE.Color(p[`${roleKey}Light`]) },
        uDeepColor: { value: new THREE.Color(p[`${roleKey}Deep`]) },
        uAccentWarm: { value: new THREE.Color(p.accentWarm) },
        uAccentOchre: { value: new THREE.Color(p.accentOchre) },
        uAccentSage: { value: new THREE.Color(p.accentSage) },
        uInkColor: { value: new THREE.Color(p.ink) },
        uLightDir: { value: sharedUniforms.lightDir },
        uWatercolorStrength: { value: sharedUniforms.watercolorStrength },
        uInkStrength: { value: sharedUniforms.inkStrength },
        uHatchStrength: { value: sharedUniforms.hatchStrength },
        uOpacity: { value: opacity },
        uMode: { value: mode },
      },
      transparent: true,
      depthWrite,
      side: THREE.DoubleSide,
    });
    mat.userData.roleKey = roleKey;
    trackedMats.push(mat);
    return mat;
  }

  function makeCityInkMat(opacity) {
    const p = CITY_PALETTES[currentPaletteKey];
    const mat = new THREE.ShaderMaterial({
      vertexShader: CITY_INK_VS,
      fragmentShader: CITY_INK_FS,
      uniforms: {
        uInkColor: { value: new THREE.Color(p.ink) },
        uInkStrength: { value: sharedUniforms.inkStrength },
        uOpacity: { value: opacity },
      },
      transparent: true,
      depthWrite: false,
    });
    trackedInkMats.push(mat);
    return mat;
  }

  let corridorData = null;
  let corridorOffset = 68.3;
  let lastLocationLabel = '';

  function computeLocationLabel(x) {
    if (!corridorData) return 'Av. Pedro Montt · Valparaíso';
    const parks = (corridorData.parks || []).filter((pk) => Math.abs(pk.cz) <= 78 && pk.name);
    for (const pk of parks) {
      if (Math.abs(pk.cx - x) < 42) {
        return `Av. Pedro Montt · ${pk.name}`;
      }
    }
    const streets = corridorData.crossStreets || [];
    let best = null;
    let bestDist = Infinity;
    for (const st of streets) {
      const d = Math.abs(st.x - x);
      if (d < bestDist) {
        bestDist = d;
        best = st;
      }
    }
    if (best && bestDist < 85) {
      return `Av. Pedro Montt · ${best.name}`;
    }
    return 'Av. Pedro Montt · Valparaíso';
  }

  function emitLocation(force = false) {
    const label = computeLocationLabel(corridorOffset);
    if (force || label !== lastLocationLabel) {
      lastLocationLabel = label;
      if (typeof onLocationChange === 'function') {
        onLocationChange(label);
      }
    }
    return label;
  }

  function buildFromData(data) {
    corridorData = data;
    corridorOffset = typeof data.startX === 'number' ? data.startX : 68.3;
    cityRoot.position.x = -corridorOffset;

    const farGeoms = [];
    const farEdgeGeoms = [];
    const nearGeoms = [];
    const nearOutlinePts = [];
    const stoneGeoms = [];
    const stoneLinePts = [];

    for (const b of data.buildings || []) {
      if (!b.p || b.p.length < 3) continue;
      try {
        const shape = makeShapeFromPoly(b.p);
        const tint = deterministicTint(b.id || 1);
        const h = b.h || 9.0;

        if (b.side === 'far') {
          const ext = new THREE.ExtrudeGeometry(shape, {
            depth: h,
            bevelEnabled: false,
            steps: 1,
          });
          ext.rotateX(-Math.PI / 2);
          farGeoms.push(normalizeForMerge(ext, tint, h));
          farEdgeGeoms.push(new THREE.EdgesGeometry(ext, 24));

          // 3D Porteño cornice parapet ring
          const parapetPoly = scalePolyAroundCenter(b.p, b.cx, b.cz, 1.018);
          const parapetExt = new THREE.ExtrudeGeometry(makeShapeFromPoly(parapetPoly), {
            depth: 0.36,
            bevelEnabled: false,
            steps: 1,
          });
          parapetExt.rotateX(-Math.PI / 2);
          parapetExt.translate(0, h, 0);
          stoneGeoms.push(normalizeForMerge(parapetExt, tint, h + 0.36));
          farEdgeGeoms.push(new THREE.EdgesGeometry(parapetExt, 26));

          // Inset rooftop skylight/mansard lantern or mechanical penthouse
          const capPoly = scalePolyAroundCenter(b.p, b.cx, b.cz, 0.54);
          const capH = h < 13.0 ? 1.15 : 1.75;
          const capExt = new THREE.ExtrudeGeometry(makeShapeFromPoly(capPoly), {
            depth: capH,
            bevelEnabled: false,
            steps: 1,
          });
          capExt.rotateX(-Math.PI / 2);
          capExt.translate(0, h + 0.36, 0);
          stoneGeoms.push(normalizeForMerge(capExt, tint * 0.7, h + 0.36 + capH));
          farEdgeGeoms.push(new THREE.EdgesGeometry(capExt, 26));
        } else {
          // Camera-side buildings rendered as cutaway site-plan plinths with 45-degree hatch
          const plinth = new THREE.ExtrudeGeometry(shape, {
            depth: 0.22,
            bevelEnabled: false,
            steps: 1,
          });
          plinth.rotateX(-Math.PI / 2);
          nearGeoms.push(normalizeForMerge(plinth, tint, 0.22));
          for (let i = 0; i < b.p.length; i++) {
            const a = b.p[i];
            const c = b.p[(i + 1) % b.p.length];
            pushLineSegment(nearOutlinePts, a[0], 0.23, a[1], c[0], 0.23, c[1]);
          }
        }
      } catch {
        // Skip degenerate OSM polygons gracefully
      }
    }

    if (farGeoms.length > 0) {
      const farMesh = new THREE.Mesh(
        mergeGeometries(farGeoms, false),
        makeCityWatercolorMat('far', 0.80, 1.0, true)
      );
      farMesh.renderOrder = -2;
      cityRoot.add(farMesh);
    }

    if (farEdgeGeoms.length > 0) {
      const farLines = new THREE.LineSegments(
        mergeGeometries(farEdgeGeoms, false),
        makeCityInkMat(0.46)
      );
      farLines.renderOrder = -1;
      cityRoot.add(farLines);
    }

    if (nearGeoms.length > 0) {
      const nearMesh = new THREE.Mesh(
        mergeGeometries(nearGeoms, false),
        makeCityWatercolorMat('near', 0.48, 2.0, false)
      );
      nearMesh.renderOrder = -3;
      cityRoot.add(nearMesh);
    }

    if (nearOutlinePts.length > 0) {
      const nearLineGeom = new THREE.BufferGeometry();
      nearLineGeom.setAttribute('position', new THREE.Float32BufferAttribute(nearOutlinePts, 3));
      const nearLines = new THREE.LineSegments(nearLineGeom, makeCityInkMat(0.36));
      nearLines.renderOrder = -2;
      cityRoot.add(nearLines);
    }

    // Sidewalks with raised curb step & architectural flagstone joints
    const len = data.lengthM || 1040.0;
    const sidewalkGeoms = [];
    const curbLinePts = [];
    for (const zCenter of [-5.45, 5.45]) {
      const sw = new THREE.BoxGeometry(len + 40, 0.12, 5.5);
      sw.translate(len * 0.5, 0.06, zCenter);
      sidewalkGeoms.push(normalizeForMerge(sw, 0.35, 0.12));
    }
    cityRoot.add(
      Object.assign(
        new THREE.Mesh(mergeGeometries(sidewalkGeoms, false), makeCityWatercolorMat('sidewalk', 0.48, 0.0, false)),
        { renderOrder: -4 }
      )
    );

    // Continuous curb ink edges + sidewalk paving stone joints every 2.6 m
    for (const cz of [-2.70, -8.20, 2.70, 8.20]) {
      pushLineSegment(curbLinePts, -20.0, 0.125, cz, len + 20.0, 0.125, cz);
    }
    for (let sx = -10.0; sx <= len + 10.0; sx += 2.6) {
      pushLineSegment(curbLinePts, sx, 0.124, -8.15, sx, 0.124, -2.75);
      pushLineSegment(curbLinePts, sx, 0.124, 2.75, sx, 0.124, 8.15);
    }

    // Cross-street ink curb lines + painted crosswalk zebra bars at real OSM intersections
    const crosswalkGeoms = [];
    for (const st of data.crossStreets || []) {
      for (const sx of [st.x - 4.4, st.x + 4.4]) {
        pushLineSegment(curbLinePts, sx, 0.015, -48.0, sx, 0.015, -2.75);
        pushLineSegment(curbLinePts, sx, 0.015, 2.75, sx, 0.015, 48.0);
      }
      // Two pedestrian crosswalk bands flanking each cross-street intersection
      for (const cx of [st.x - 5.1, st.x + 5.1]) {
        for (let bz = -2.0; bz <= 2.05; bz += 0.68) {
          const bar = new THREE.PlaneGeometry(1.45, 0.30);
          bar.rotateX(-Math.PI / 2);
          bar.translate(cx, 0.011, bz);
          crosswalkGeoms.push(normalizeForMerge(bar, 0.1, 0.01));
          pushLineSegment(curbLinePts, cx - 0.725, 0.014, bz - 0.15, cx + 0.725, 0.014, bz - 0.15);
          pushLineSegment(curbLinePts, cx - 0.725, 0.014, bz + 0.15, cx + 0.725, 0.014, bz + 0.15);
          pushLineSegment(curbLinePts, cx - 0.725, 0.014, bz - 0.15, cx - 0.725, 0.014, bz + 0.15);
          pushLineSegment(curbLinePts, cx + 0.725, 0.014, bz - 0.15, cx + 0.725, 0.014, bz + 0.15);
        }
      }
    }
    if (crosswalkGeoms.length > 0) {
      const cwMesh = new THREE.Mesh(
        mergeGeometries(crosswalkGeoms, false),
        makeCityWatercolorMat('stone', 0.42, 0.0, false)
      );
      cwMesh.renderOrder = -3;
      cityRoot.add(cwMesh);
    }

    const curbGeom = new THREE.BufferGeometry();
    curbGeom.setAttribute('position', new THREE.Float32BufferAttribute(curbLinePts, 3));
    const curbLines = new THREE.LineSegments(curbGeom, makeCityInkMat(0.24));
    curbLines.renderOrder = -2;
    cityRoot.add(curbLines);

    // Parks & plazas (Plaza de la Victoria, Parque Italia) + walkways & Fuente de los Leones silhouette
    const parkGeoms = [];
    const parkOutlinePts = [];
    for (const pk of data.parks || []) {
      if (!pk.p || pk.p.length < 3 || Math.abs(pk.cz) > 78) continue;
      try {
        const sg = new THREE.ShapeGeometry(makeShapeFromPoly(pk.p));
        sg.rotateX(-Math.PI / 2);
        sg.translate(0, 0.008, 0);
        parkGeoms.push(normalizeForMerge(sg, 0.45, 0.0));
        for (let i = 0; i < pk.p.length; i++) {
          const a = pk.p[i];
          const c = pk.p[(i + 1) % pk.p.length];
          pushLineSegment(parkOutlinePts, a[0], 0.02, a[1], c[0], 0.02, c[1]);
        }

        // Diagonal stone walkways & central esplanade ring
        const xs = pk.p.map((pt) => pt[0]);
        const zs = pk.p.map((pt) => pt[1]);
        const spanX = Math.max(...xs) - Math.min(...xs);
        const spanZ = Math.max(...zs) - Math.min(...zs);
        const esplanadeR = Math.min(7.4, Math.min(spanX, spanZ) * 0.18);
        const ring = new THREE.CircleGeometry(esplanadeR, 20);
        ring.rotateX(-Math.PI / 2);
        ring.translate(pk.cx, 0.024, pk.cz);
        stoneGeoms.push(normalizeForMerge(ring, 0.25, 0.02));
        pushCylinderEdges(stoneLinePts, pk.cx, 0.028, 0.028, pk.cz, esplanadeR, 20);

        for (let i = 0; i < pk.p.length; i++) {
          const vx = pk.p[i][0];
          const vz = pk.p[i][1];
          const dx = vx - pk.cx;
          const dz = vz - pk.cz;
          const dist = Math.hypot(dx, dz);
          if (dist < 10) continue;
          const ang = Math.atan2(dz, dx);
          const pathMesh = new THREE.PlaneGeometry(dist * 0.88, 2.3);
          pathMesh.rotateX(-Math.PI / 2);
          pathMesh.rotateY(-ang);
          pathMesh.translate(pk.cx + dx * 0.44, 0.022, pk.cz + dz * 0.44);
          stoneGeoms.push(normalizeForMerge(pathMesh, 0.3, 0.02));
          const perpX = (-dz / dist) * 1.15;
          const perpZ = (dx / dist) * 1.15;
          const endX = pk.cx + dx * 0.88;
          const endZ = pk.cz + dz * 0.88;
          pushLineSegment(stoneLinePts, pk.cx + perpX, 0.026, pk.cz + perpZ, endX + perpX, 0.026, endZ + perpZ);
          pushLineSegment(stoneLinePts, pk.cx - perpX, 0.026, pk.cz - perpZ, endX - perpX, 0.026, endZ - perpZ);
        }

        // Plaza de la Victoria central tiered fountain (Fuente de los Leones silhouette)
        if ((pk.name || '').toLowerCase().includes('victoria')) {
          const basin = new THREE.CylinderGeometry(3.0, 3.2, 0.55, 8);
          basin.translate(pk.cx, 0.28, pk.cz);
          stoneGeoms.push(normalizeForMerge(basin, 0.45, 0.55));
          pushCylinderEdges(stoneLinePts, pk.cx, 0.05, 0.56, pk.cz, 3.05, 8);

          const ped = new THREE.CylinderGeometry(0.65, 0.85, 1.85, 8);
          ped.translate(pk.cx, 1.35, pk.cz);
          stoneGeoms.push(normalizeForMerge(ped, 0.55, 2.25));

          const bowl1 = new THREE.CylinderGeometry(1.55, 0.72, 0.32, 10);
          bowl1.translate(pk.cx, 1.92, pk.cz);
          stoneGeoms.push(normalizeForMerge(bowl1, 0.35, 2.1));
          pushCylinderEdges(stoneLinePts, pk.cx, null, 2.08, pk.cz, 1.55, 10);

          const bowl2 = new THREE.CylinderGeometry(0.95, 0.42, 0.28, 10);
          bowl2.translate(pk.cx, 2.72, pk.cz);
          stoneGeoms.push(normalizeForMerge(bowl2, 0.25, 2.85));
          pushCylinderEdges(stoneLinePts, pk.cx, null, 2.86, pk.cz, 0.95, 10);

          // Park benches along Plaza de la Victoria promenade
          for (let bx = pk.cx - 22; bx <= pk.cx + 22; bx += 11) {
            const bz = Math.min(...zs) > -50 ? Math.max(...zs) - 2.6 : pk.cz + 18;
            const seat = new THREE.BoxGeometry(2.1, 0.14, 0.56);
            seat.translate(bx, 0.48, bz);
            stoneGeoms.push(normalizeForMerge(seat, 0.6, 0.55));
            const back = new THREE.BoxGeometry(2.1, 0.44, 0.10);
            back.translate(bx, 0.74, bz + 0.24);
            stoneGeoms.push(normalizeForMerge(back, 0.65, 0.96));
            pushLineSegment(stoneLinePts, bx - 1.05, 0.56, bz - 0.28, bx + 1.05, 0.56, bz - 0.28);
            pushLineSegment(stoneLinePts, bx - 1.05, 0.96, bz + 0.24, bx + 1.05, 0.96, bz + 0.24);
          }
        }
      } catch {
        // Ignore invalid park shape
      }
    }

    if (parkGeoms.length > 0) {
      const pkMesh = new THREE.Mesh(mergeGeometries(parkGeoms, false), makeCityWatercolorMat('park', 0.62, 0.0, false));
      pkMesh.renderOrder = -3;
      cityRoot.add(pkMesh);
    }
    if (parkOutlinePts.length > 0) {
      const pkLineGeom = new THREE.BufferGeometry();
      pkLineGeom.setAttribute('position', new THREE.Float32BufferAttribute(parkOutlinePts, 3));
      const pkLines = new THREE.LineSegments(pkLineGeom, makeCityInkMat(0.32));
      pkLines.renderOrder = -2;
      cityRoot.add(pkLines);
    }
    if (stoneGeoms.length > 0) {
      const stoneMesh = new THREE.Mesh(mergeGeometries(stoneGeoms, false), makeCityWatercolorMat('stone', 0.72, 0.0, true));
      stoneMesh.renderOrder = -2;
      cityRoot.add(stoneMesh);
    }
    if (stoneLinePts.length > 0) {
      const slGeom = new THREE.BufferGeometry();
      slGeom.setAttribute('position', new THREE.Float32BufferAttribute(stoneLinePts, 3));
      const slLines = new THREE.LineSegments(slGeom, makeCityInkMat(0.36));
      slLines.renderOrder = -1;
      cityRoot.add(slLines);
    }

    // Airy multi-puff watercolor-and-ink trees + soft ground wash shadow
    const treeCrownGeoms = [];
    const treeTrunkGeoms = [];
    const treeShadowGeoms = [];
    const treeEdgeGeoms = [];

    for (let i = 0; i < (data.trees || []).length; i++) {
      const [tx, tz] = data.trees[i];
      if (Math.abs(tz) > 76) continue;
      // Keep foreground (+Z) camera corridor completely clear
      if (tz > 0 && tz < 24) continue;

      const scale = 0.88 + ((i * 37) % 10) * 0.038;
      const trunk = new THREE.CylinderGeometry(0.08 * scale, 0.13 * scale, 2.35 * scale, 6);
      trunk.translate(tx, 1.18 * scale, tz);
      treeTrunkGeoms.push(normalizeForMerge(trunk, 0.6, 2.35));

      const shadowDisc = new THREE.CircleGeometry(1.7 * scale, 12);
      shadowDisc.rotateX(-Math.PI / 2);
      shadowDisc.translate(tx - 0.35, 0.015, tz + 0.25);
      treeShadowGeoms.push(normalizeForMerge(shadowDisc, 0.85, 0.0));

      const ang0 = (i * 1.7) % (Math.PI * 2);
      const puffSpecs = [
        [0.0, 3.45, 0.0, 1.45, 0.82],
        [Math.cos(ang0) * 0.82, 3.05, Math.sin(ang0) * 0.82, 1.12, 0.86],
        [Math.cos(ang0 + 2.3) * 0.74, 3.15, Math.sin(ang0 + 2.3) * 0.74, 1.05, 0.84],
      ];
      for (let pIdx = 0; pIdx < puffSpecs.length; pIdx++) {
        const [ox, oy, oz, rad, sy] = puffSpecs[pIdx];
        const puff = new THREE.IcosahedronGeometry(rad * scale, 1);
        puff.scale(1.0, sy, 1.0);
        puff.translate(tx + ox * scale, oy * scale, tz + oz * scale);
        treeCrownGeoms.push(normalizeForMerge(puff, ((i * 19 + pIdx * 3) % 10) / 10, 4.5));
        treeEdgeGeoms.push(new THREE.EdgesGeometry(puff, 34));
      }
    }

    if (treeShadowGeoms.length > 0) {
      const shMesh = new THREE.Mesh(mergeGeometries(treeShadowGeoms, false), makeCityWatercolorMat('park', 0.22, 0.0, false));
      shMesh.renderOrder = -3;
      cityRoot.add(shMesh);
    }
    if (treeTrunkGeoms.length > 0) {
      cityRoot.add(new THREE.Mesh(mergeGeometries(treeTrunkGeoms, false), makeCityWatercolorMat('stone', 0.72, 0.0, true)));
    }
    if (treeCrownGeoms.length > 0) {
      cityRoot.add(new THREE.Mesh(mergeGeometries(treeCrownGeoms, false), makeCityWatercolorMat('foliage', 0.62, 3.0, false)));
      cityRoot.add(new THREE.LineSegments(mergeGeometries(treeEdgeGeoms, false), makeCityInkMat(0.24)));
    }

    // Heritage Valparaíso wrought-iron streetlamps ("faroles") along far sidewalk (Z = -3.75 m)
    const lampGeoms = [];
    const lampLinePts = [];
    for (let lx = 14.0; lx <= len - 14.0; lx += 26.0) {
      const lz = -3.75;
      const base = new THREE.CylinderGeometry(0.11, 0.16, 0.65, 8);
      base.translate(lx, 0.44, lz);
      lampGeoms.push(normalizeForMerge(base, 0.7, 0.8));

      const shaft = new THREE.CylinderGeometry(0.038, 0.065, 3.45, 7);
      shaft.translate(lx, 2.45, lz);
      lampGeoms.push(normalizeForMerge(shaft, 0.5, 4.1));

      const lantern = new THREE.CylinderGeometry(0.16, 0.11, 0.34, 6);
      lantern.translate(lx, 4.18, lz + 0.56);
      lampGeoms.push(normalizeForMerge(lantern, 0.15, 4.35));

      // Swan-neck bracket & lantern silhouette in crisp ink
      pushLineSegment(lampLinePts, lx, 0.12, lz, lx, 4.18, lz);
      pushLineSegment(lampLinePts, lx, 4.18, lz, lx, 4.46, lz + 0.28);
      pushLineSegment(lampLinePts, lx, 4.46, lz + 0.28, lx, 4.35, lz + 0.56);
      pushLineSegment(lampLinePts, lx, 4.35, lz + 0.56, lx, 4.01, lz + 0.56);
    }
    if (lampGeoms.length > 0) {
      cityRoot.add(new THREE.Mesh(mergeGeometries(lampGeoms, false), makeCityWatercolorMat('lamp', 0.82, 0.0, true)));
      const lampLineGeom = new THREE.BufferGeometry();
      lampLineGeom.setAttribute('position', new THREE.Float32BufferAttribute(lampLinePts, 3));
      cityRoot.add(new THREE.LineSegments(lampLineGeom, makeCityInkMat(0.62)));
    }

    emitLocation(true);
  }

  fetch('./data/valparaiso_pedro_montt.json')
    .then((res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.json();
    })
    .then((json) => buildFromData(json))
    .catch((err) => {
      console.warn('No se pudo cargar el corredor urbano de Valparaíso:', err);
    });

  return {
    group: outerGroup,
    getLocationLabel: () => lastLocationLabel || 'Av. Pedro Montt · Valparaíso',
    setVisible(visible) {
      outerGroup.visible = Boolean(visible);
    },
    setPalette(paletteKey) {
      if (!CITY_PALETTES[paletteKey]) return;
      currentPaletteKey = paletteKey;
      const p = CITY_PALETTES[paletteKey];
      for (const m of trackedMats) {
        const rk = m.userData.roleKey;
        m.uniforms.uLightColor.value.set(p[`${rk}Light`]);
        m.uniforms.uDeepColor.value.set(p[`${rk}Deep`]);
        m.uniforms.uAccentWarm.value.set(p.accentWarm);
        m.uniforms.uAccentOchre.value.set(p.accentOchre);
        m.uniforms.uAccentSage.value.set(p.accentSage);
        m.uniforms.uInkColor.value.set(p.ink);
      }
      for (const im of trackedInkMats) {
        im.uniforms.uInkColor.value.set(p.ink);
      }
    },
    updateUniforms({ watercolorStrength, inkStrength, hatchStrength } = {}) {
      if (watercolorStrength !== undefined) sharedUniforms.watercolorStrength = watercolorStrength;
      if (inkStrength !== undefined) sharedUniforms.inkStrength = inkStrength;
      if (hatchStrength !== undefined) sharedUniforms.hatchStrength = hatchStrength;
      for (const m of trackedMats) {
        m.uniforms.uWatercolorStrength.value = sharedUniforms.watercolorStrength;
        m.uniforms.uInkStrength.value = sharedUniforms.inkStrength;
        m.uniforms.uHatchStrength.value = sharedUniforms.hatchStrength;
      }
      for (const im of trackedInkMats) {
        im.uniforms.uInkStrength.value = sharedUniforms.inkStrength;
      }
    },
    update(dt, { isMoving = false, travelSpeed = 3.2 } = {}) {
      if (!isMoving || !corridorData) return;
      corridorOffset += dt * travelSpeed;
      const maxSpan = (corridorData.lengthM || 1040.0) - 65.0;
      if (corridorOffset > maxSpan) {
        corridorOffset = typeof corridorData.startX === 'number' ? corridorData.startX : 68.3;
      }
      cityRoot.position.x = -corridorOffset;
      emitLocation(false);
    },
  };
}
