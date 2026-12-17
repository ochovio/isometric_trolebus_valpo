import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import {
  PALETTES,
  createWatercolorMaterial,
  addInkOutlineHull,
  addArchitecturalEdges,
  applyPaletteToTrackedMaterials,
  updateSketchUniforms,
} from './shaders.js';

// Scaled wheel radius matching RP 911® geometry inside pullman814.glb
const WHEEL_RADIUS = 0.5726;

// Exact contact shoe coordinates matching PoleTip_L / PoleTip_R in pullman814.glb
const POLE_TIPS = [
  new THREE.Vector3(-5.945, 4.846, -0.100),
  new THREE.Vector3(-5.948, 4.845, 0.187),
];

const ROLE_MAT_OVERRIDES = {
  lowerBody: { toneBias: 0.02, noiseScale: 0.9, side: THREE.DoubleSide },
  upperBody: { toneBias: 0.06, noiseScale: 0.9, side: THREE.DoubleSide },
  roof: { toneBias: 0.1, noiseScale: 0.75, side: THREE.DoubleSide },
  trim: { toneBias: 0.05, side: THREE.DoubleSide },
  glass: {
    opacity: 0.34,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    hatchMultiplier: 0.22,
    edgePoolStrength: 0.42,
  },
  tire: { toneBias: -0.08, hatchMultiplier: 1.25, side: THREE.DoubleSide },
  rim: { toneBias: 0.04, side: THREE.DoubleSide },
  interiorFloor: { toneBias: 0.04 },
  seat: { toneBias: 0.02 },
  motor: { toneBias: -0.04, hatchMultiplier: 1.1, side: THREE.DoubleSide },
  copper: { toneBias: 0.08, side: THREE.DoubleSide },
  headlightGlow: { toneBias: 0.25, hatchMultiplier: 0.1, side: THREE.DoubleSide },
  driverShirt: { toneBias: 0.04 },
  driverPants: { toneBias: 0.02 },
  driverSkin: { toneBias: 0.06 },
  driverHair: { toneBias: -0.04 },
};

function makeRoleMat(palette, role) {
  const overrides = ROLE_MAT_OVERRIDES[role] || {};
  return createWatercolorMaterial({
    color: palette[role] || '#cfd6cf',
    deepColor: palette[`${role}Deep`] || palette[role] || '#959e97',
    lightColor: palette[`${role}Light`] || palette[role] || '#eef2ee',
    inkColor: palette.ink,
    paletteRole: role,
    ...overrides,
  });
}

function createTextSignTexture({
  text,
  width = 512,
  height = 128,
  bg = '#f6f2e7',
  fg = '#1e2420',
  border = '#1e2420',
  font = '700 54px Georgia, serif',
  subtext = null,
  subtextColor = null,
}) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  if (border) {
    ctx.strokeStyle = border;
    ctx.lineWidth = Math.max(4, Math.round(height * 0.05));
    ctx.strokeRect(4, 4, width - 8, height - 8);
  }

  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = font;
  if (subtext) {
    ctx.fillText(text, width / 2, height * 0.34);
    ctx.fillStyle = subtextColor || fg;
    ctx.font = '700 22px Georgia, serif';
    ctx.fillText(subtext, width / 2, height * 0.72);
  } else {
    ctx.fillText(text, width / 2, height / 2 + 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createSignPlane(w, h, texOptions, pos, rotY = 0, rotX = 0) {
  const tex = createTextSignTexture(texOptions);
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    })
  );
  mesh.position.copy(pos);
  mesh.rotation.order = 'YXZ';
  mesh.rotation.y = rotY;
  mesh.rotation.x = rotX;
  mesh.renderOrder = 3;
  return mesh;
}

function createOverlaysGroup() {
  const overlays = new THREE.Group();
  overlays.name = 'HeritageSignage';

  // Front destination visor ("VALPARAÍSO") aligned flush with RP 911® sloped roof brow
  overlays.add(
    createSignPlane(
      1.22,
      0.172,
      {
        text: 'VALPARAÍSO',
        width: 512,
        height: 112,
        bg: '#f7f4ea',
        fg: '#1e2420',
        font: '700 56px Georgia, serif',
      },
      new THREE.Vector3(5.572, 2.637, 0.0),
      Math.PI / 2,
      -0.335
    )
  );

  // Unit number "814" on front cream fascia (replacing original 837 relief) & rear below arched windows
  overlays.add(
    createSignPlane(
      0.34,
      0.13,
      {
        text: '814',
        width: 256,
        height: 96,
        bg: 'rgba(230,222,195,0)',
        fg: '#1e2420',
        border: null,
        font: '700 66px Georgia, serif',
      },
      new THREE.Vector3(5.688, 1.464, 0.011),
      Math.PI / 2
    )
  );

  overlays.add(
    createSignPlane(
      0.30,
      0.11,
      {
        text: '814',
        width: 256,
        height: 96,
        bg: 'rgba(230,222,195,0)',
        fg: '#1e2420',
        border: null,
        font: '700 60px Georgia, serif',
      },
      new THREE.Vector3(-5.565, 1.62, 0.0),
      -Math.PI / 2
    )
  );

  // Heritage fleet lettering along both cream belt bands
  overlays.add(
    createSignPlane(
      3.15,
      0.18,
      {
        text: 'TRANSPORTES COLECTIVOS del ESTADO',
        width: 1024,
        height: 84,
        bg: 'rgba(230,222,195,0)',
        fg: '#1e2420',
        border: null,
        font: '700 34px Georgia, serif',
      },
      new THREE.Vector3(1.858, 1.502, 1.212),
      0
    )
  );

  overlays.add(
    createSignPlane(
      3.15,
      0.18,
      {
        text: 'TRANSPORTES COLECTIVOS del ESTADO',
        width: 1024,
        height: 84,
        bg: 'rgba(230,222,195,0)',
        fg: '#1e2420',
        border: null,
        font: '700 34px Georgia, serif',
      },
      new THREE.Vector3(1.626, 1.48, -1.212),
      Math.PI
    )
  );

  // Route sign "814 / COLÓN · ADUANA" in first window bay behind front door
  overlays.add(
    createSignPlane(
      0.42,
      0.32,
      {
        text: '814',
        subtext: 'COLÓN · ADUANA',
        width: 320,
        height: 240,
        bg: '#f7f4eb',
        fg: '#1e2420',
        subtextColor: '#a62626',
        border: '#1e2420',
        font: '700 64px Georgia, serif',
      },
      new THREE.Vector3(3.52, 1.97, 1.135),
      0
    )
  );

  // Historic Valparaíso plates "CX · 2349" on front & rear plate mounts
  overlays.add(
    createSignPlane(
      0.36,
      0.125,
      {
        text: 'CX · 2349',
        width: 256,
        height: 84,
        bg: '#f5f3ec',
        fg: '#1e2420',
        border: '#1e2420',
        font: '700 40px monospace',
      },
      new THREE.Vector3(5.688, 0.946, -0.545),
      Math.PI / 2
    )
  );

  overlays.add(
    createSignPlane(
      0.36,
      0.125,
      {
        text: 'CX · 2349',
        width: 256,
        height: 84,
        bg: '#f5f3ec',
        fg: '#1e2420',
        border: '#1e2420',
        font: '700 40px monospace',
      },
      new THREE.Vector3(-5.652, 0.92, 0.417),
      -Math.PI / 2
    )
  );

  return overlays;
}

function getEdgeStyle(meshName, role) {
  if (role === 'glass') {
    return { angle: 26, opacity: 0.45 };
  }
  if (
    meshName.startsWith('EXT_Body') ||
    meshName === 'EXT_Roof' ||
    meshName.includes('_Tire')
  ) {
    return { angle: 32, opacity: 0.78 };
  }
  return { angle: 26, opacity: 0.80 };
}

function getHullThickness(meshName, role) {
  // Apply BackSide ink hulls strictly on closed solid volumes (tires & poles)
  // so single-sided SketchUp shells render cleanly without backface artifacts.
  if (role === 'glass') return 0;
  if (meshName.includes('_Tire')) return 0.015;
  if (meshName === 'EXT_Roof_Poles') return 0.008;
  return 0;
}

export function buildTrolleyModel(initialPaletteKey = 'classicGreen', { initialDoorsOpen = false } = {}) {
  const palette = PALETTES[initialPaletteKey] || PALETTES.classicGreen;
  const root = new THREE.Group();
  root.name = 'PullmanStandard814';
  root.userData.loaded = false;

  const mats = {};
  for (const role of Object.keys(ROLE_MAT_OVERRIDES)) {
    mats[role] = makeRoleMat(palette, role);
  }

  const overlaysGroup = createOverlaysGroup();
  root.add(overlaysGroup);

  const animRefs = {
    wheels: [],
    doors: {
      frontLO: null,
      frontLI: null,
      frontRO: null,
      frontRI: null,
      rearLO: null,
      rearLI: null,
      rearRO: null,
      rearRI: null,
    },
  };

  let currentPaletteKey = initialPaletteKey;
  let targetDoorOpen = initialDoorsOpen ? 1 : 0;
  let currentDoorOpen = initialDoorsOpen ? 1 : 0;
  let wheelAngle = 0;

  function applyDoorsTransform(t) {
    const angle = t * (Math.PI * 0.42);
    const d = animRefs.doors;
    if (d.frontLO) d.frontLO.rotation.y = angle;
    if (d.frontLI) d.frontLI.rotation.y = -angle * 1.95;
    if (d.frontRO) d.frontRO.rotation.y = -angle;
    if (d.frontRI) d.frontRI.rotation.y = angle * 1.95;
    if (d.rearLO) d.rearLO.rotation.y = angle;
    if (d.rearLI) d.rearLI.rotation.y = -angle * 1.95;
    if (d.rearRO) d.rearRO.rotation.y = -angle;
    if (d.rearRI) d.rearRI.rotation.y = angle * 1.95;
  }

  const loader = new GLTFLoader();
  loader.load(
    './models/pullman814.glb',
    (gltf) => {
      const modelRoot = gltf.scene;
      modelRoot.name = 'BlenderPullman814';

      const meshes = [];
      modelRoot.traverse((obj) => {
        if (obj.isMesh) {
          meshes.push(obj);
        }
        switch (obj.name) {
          case 'Wheel_FL':
          case 'Wheel_FR':
          case 'Wheel_RL':
          case 'Wheel_RR':
            animRefs.wheels.push(obj);
            break;
          case 'Door_Front_LO':
            animRefs.doors.frontLO = obj;
            break;
          case 'Door_Front_LI':
            animRefs.doors.frontLI = obj;
            break;
          case 'Door_Front_RO':
            animRefs.doors.frontRO = obj;
            break;
          case 'Door_Front_RI':
            animRefs.doors.frontRI = obj;
            break;
          case 'Door_Rear_LO':
            animRefs.doors.rearLO = obj;
            break;
          case 'Door_Rear_LI':
            animRefs.doors.rearLI = obj;
            break;
          case 'Door_Rear_RO':
            animRefs.doors.rearRO = obj;
            break;
          case 'Door_Rear_RI':
            animRefs.doors.rearRI = obj;
            break;
          default:
            break;
        }
      });

      const activePalette = PALETTES[currentPaletteKey] || PALETTES.classicGreen;

      for (const mesh of meshes) {
        const rawMatName = mesh.material?.name || '';
        const cleanRole = rawMatName.replace(/^MAT_/, '').replace(/\.\d+$/, '');
        const role = mats[cleanRole] ? cleanRole : 'trim';

        mesh.material = mats[role];
        if (role === 'glass') {
          mesh.renderOrder = 1;
        }

        const edgeCfg = getEdgeStyle(mesh.name, role);
        addArchitecturalEdges(mesh, edgeCfg.angle, activePalette.ink, edgeCfg.opacity);

        const hullThick = getHullThickness(mesh.name, role);
        if (hullThick > 0) {
          addInkOutlineHull(mesh, { thickness: hullThick, opacity: 0.92 });
        }
      }

      root.add(modelRoot);
      root.userData.loaded = true;

      applyPaletteToTrackedMaterials(activePalette);
      updateSketchUniforms();
      applyDoorsTransform(currentDoorOpen);
    },
    undefined,
    (err) => {
      console.error('Error al cargar models/pullman814.glb:', err);
    }
  );

  function setPalette(key) {
    if (!PALETTES[key]) return;
    currentPaletteKey = key;
    applyPaletteToTrackedMaterials(PALETTES[key]);
  }

  function setDoorsOpen(open) {
    targetDoorOpen = open ? 1 : 0;
  }

  function update(dt, { isMoving = false } = {}) {
    if (Math.abs(targetDoorOpen - currentDoorOpen) > 0.008) {
      currentDoorOpen += (targetDoorOpen - currentDoorOpen) * Math.min(1, dt * 6.5);
      applyDoorsTransform(currentDoorOpen);
    } else if (currentDoorOpen !== targetDoorOpen) {
      currentDoorOpen = targetDoorOpen;
      applyDoorsTransform(currentDoorOpen);
    }

    if (isMoving) {
      const speedMetersPerSec = 3.2;
      wheelAngle -= (speedMetersPerSec / WHEEL_RADIUS) * dt;
      for (const wheel of animRefs.wheels) {
        wheel.rotation.z = wheelAngle;
      }
      root.position.y = Math.sin(performance.now() * 0.011) * 0.006;
    } else {
      root.position.y += (0 - root.position.y) * Math.min(1, dt * 8);
    }
  }

  const hotspots = [
    {
      id: 1,
      title: 'Troles / Plumas (520V CC)',
      anchor: new THREE.Vector3(-1.60, 3.65, 0.05),
      cameraPreset: 'isometric',
      summary:
        'Dos varillas metálicas aisladas sobre la base de resortes captan 520 V de corriente continua desde la catenaria aérea: una conduce la entrada de energía y la otra el retorno.',
    },
    {
      id: 2,
      title: 'Cabina del Chofer',
      anchor: new THREE.Vector3(4.85, 1.95, 0.45),
      cameraPreset: 'cab',
      summary:
        'Puesto frontal sobre piso elevado con volante de gran diámetro, acelerador conectado al sistema de contactores trasero y freno neumático de aire comprimido.',
    },
    {
      id: 3,
      title: 'Motor Eléctrico G.E. 43 CX',
      anchor: new THREE.Vector3(-4.95, 1.00, 0.30),
      cameraPreset: 'motor',
      summary:
        'Motor de tracción General Electric 43 CX y banco de contactores alojados en el voladizo trasero bajo la línea de ventanas, detrás de la banqueta corrida del fondo.',
    },
    {
      id: 4,
      title: 'Puertas Plegables y Peldaños',
      anchor: new THREE.Vector3(4.80, 1.30, 1.10),
      cameraPreset: 'side',
      summary:
        'Puertas plegables de cuatro hojas con doble peldaño empotrado para subir y bajar al piso elevado de la cabina, más ventanas superiores "standee" para pasajeros de pie.',
    },
    {
      id: 5,
      title: 'Tensores y Recuperadores',
      anchor: new THREE.Vector3(-5.68, 1.54, 0.15),
      cameraPreset: 'motor',
      summary:
        'Carretes rebobinadores traseros que mantienen tensas las cuerdas aisladas de las plumas y las recogen automáticamente si las zapatas pierden contacto con la catenaria.',
    },
  ];

  return {
    group: root,
    poleTips: POLE_TIPS,
    hotspots,
    getPalette: () => currentPaletteKey,
    getDoorOpenAmount: () => currentDoorOpen,
    setPalette,
    setDoorsOpen,
    update,
  };
}
