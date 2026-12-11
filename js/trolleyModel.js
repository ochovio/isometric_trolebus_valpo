import * as THREE from 'three';
import {
  PALETTES,
  createWatercolorMaterial,
  addInkOutlineHull,
  addArchitecturalEdges,
  createSolidTechnicalLine,
  applyPaletteToTrackedMaterials,
} from './shaders.js';

const LENGTH = 11.4; // x: -5.7 (rear) .. +5.7 (front)
const HALF_LEN = LENGTH / 2;
const WIDTH = 2.55; // z: -1.275 (street) .. +1.275 (curb/doors)
const HALF_W = WIDTH / 2;
const SKIRT_BOTTOM = 0.36;
const FLOOR_Y = 0.84;
const BELT_Y = 1.44;
const WINDOW_SILL_Y = 1.72;
const WINDOW_TOP_Y = 2.58;
const ROOF_EAVE_Y = 2.58;
const ROOF_CROWN_Y = 3.06;

const FRONT_AXLE_X = 2.85;
const REAR_AXLE_X = -2.95;
const WHEEL_RADIUS = 0.49;

function makeRoleMat(palette, role, overrides = {}) {
  return createWatercolorMaterial({
    color: palette[role],
    deepColor: palette[`${role}Deep`] || palette[role],
    lightColor: palette[`${role}Light`] || palette[role],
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
    ctx.fillText(text, width / 2, height * 0.38);
    ctx.font = '600 22px Georgia, serif';
    ctx.fillText(subtext, width / 2, height * 0.76);
  } else {
    ctx.fillText(text, width / 2, height / 2 + 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeBox(w, h, d, mat, { edges = true, edgeAngle = 22, edgeOpacity = 0.86, hull = false, hullThickness = 0.015 } = {}) {
  const geo = new THREE.BoxGeometry(w, h, d);
  const mesh = new THREE.Mesh(geo, mat);
  if (edges) {
    addArchitecturalEdges(mesh, edgeAngle, '#1e2420', edgeOpacity);
  }
  if (hull) {
    addInkOutlineHull(mesh, { thickness: hullThickness });
  }
  return mesh;
}

/**
 * Creates a wall panel with rounded rectangular wheel-well cutout using ExtrudeGeometry.
 */
function createSkirtPanelWithWheelArch({
  xStart,
  xEnd,
  yBottom,
  yTop,
  thickness,
  wheelCenterX,
  wheelArchRadius,
  mat,
  edges = true,
}) {
  const shape = new THREE.Shape();
  shape.moveTo(xStart, yBottom);

  const archLeft = wheelCenterX - wheelArchRadius;
  const archRight = wheelCenterX + wheelArchRadius;

  if (wheelCenterX !== null && archLeft > xStart && archRight < xEnd) {
    shape.lineTo(archLeft, yBottom);
    const straightRise = 0.22;
    shape.lineTo(archLeft, yBottom + straightRise);
    shape.absarc(wheelCenterX, yBottom + straightRise, wheelArchRadius, Math.PI, 0, true);
    shape.lineTo(archRight, yBottom);
  }

  shape.lineTo(xEnd, yBottom);
  shape.lineTo(xEnd, yTop);
  shape.lineTo(xStart, yTop);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: false,
    curveSegments: 22,
  });
  geo.translate(0, 0, -thickness / 2);

  const mesh = new THREE.Mesh(geo, mat);
  if (edges) {
    addArchitecturalEdges(mesh, 26, '#1e2420', 0.85);
  }
  return mesh;
}

/**
 * Builds a single window bay (total height 0.86 m: 1.72..2.58) with main lower window + upper standee window.
 */
function createDoubleTierWindowBay({
  width,
  depth = 0.06,
  frameMat,
  glassMat,
  includeStandee = true,
  isCutawayGhost = false,
}) {
  const group = new THREE.Group();
  const frameThick = 0.042;
  const totalH = WINDOW_TOP_Y - WINDOW_SILL_Y; // 0.86

  // Lower main window (0.04..0.55) + mullion (0.55..0.60) + standee (0.60..0.82) + top rail (0.82..0.86)
  const mainH = 0.51;
  const mainY = 0.295;
  const standeeH = 0.22;
  const standeeY = 0.71;

  // Mullion bar between main & standee
  const midBar = makeBox(width, 0.048, depth + 0.012, frameMat, { edgeOpacity: 0.78 });
  midBar.position.set(0, 0.575, 0);
  group.add(midBar);

  // Top & bottom window sash rails
  const botBar = makeBox(width, 0.042, depth + 0.008, frameMat, { edgeOpacity: 0.78 });
  botBar.position.set(0, 0.021, 0);
  group.add(botBar);

  const topBar = makeBox(width, 0.048, depth + 0.008, frameMat, { edgeOpacity: 0.78 });
  topBar.position.set(0, totalH - 0.024, 0);
  group.add(topBar);

  // Side vertical mullions
  const leftPost = makeBox(frameThick, totalH, depth + 0.01, frameMat, { edgeOpacity: 0.82 });
  leftPost.position.set(-width / 2 + frameThick / 2, totalH / 2, 0);
  group.add(leftPost);

  const rightPost = makeBox(frameThick, totalH, depth + 0.01, frameMat, { edgeOpacity: 0.82 });
  rightPost.position.set(width / 2 - frameThick / 2, totalH / 2, 0);
  group.add(rightPost);

  if (!isCutawayGhost) {
    const mainGlass = makeBox(width - frameThick * 2, mainH - 0.02, 0.016, glassMat, {
      edges: true,
      edgeOpacity: 0.55,
    });
    mainGlass.position.set(0, mainY, 0);
    group.add(mainGlass);

    if (includeStandee) {
      const standeeGlass = makeBox(width - frameThick * 2, standeeH - 0.015, 0.016, glassMat, {
        edges: true,
        edgeOpacity: 0.55,
      });
      standeeGlass.position.set(0, standeeY, 0);
      group.add(standeeGlass);
    }
  }

  return group;
}

/**
 * Builds an articulated 4-leaf folding door assembly matching the Valparaíso Pullman/Berliet blueprint.
 */
function createFoldingDoorAssembly({
  doorWidth = 1.24,
  doorHeight = 2.16,
  lowerRatio = 0.49,
  hasLowerGlass = false,
  lowerMat,
  upperMat,
  glassMat,
}) {
  const doorRoot = new THREE.Group();
  const leafW = doorWidth / 4;
  const leafDepth = 0.045;

  // Door frame surround
  const frameTop = makeBox(doorWidth + 0.06, 0.048, 0.09, upperMat, { edgeOpacity: 0.88 });
  frameTop.position.set(0, doorHeight + 0.024, 0);
  doorRoot.add(frameTop);

  // Left pair & Right pair folding hinges
  const leftOuterPivot = new THREE.Group();
  leftOuterPivot.position.set(-doorWidth / 2, 0, 0);
  doorRoot.add(leftOuterPivot);

  const leftInnerPivot = new THREE.Group();
  leftInnerPivot.position.set(leafW, 0, 0);
  leftOuterPivot.add(leftInnerPivot);

  const rightOuterPivot = new THREE.Group();
  rightOuterPivot.position.set(doorWidth / 2, 0, 0);
  doorRoot.add(rightOuterPivot);

  const rightInnerPivot = new THREE.Group();
  rightInnerPivot.position.set(-leafW, 0, 0);
  rightOuterPivot.add(rightInnerPivot);

  function buildLeaf(xOffset) {
    const leaf = new THREE.Group();
    const lowH = doorHeight * lowerRatio;
    const upH = doorHeight * (1 - lowerRatio);

    const lowPanel = makeBox(leafW - 0.012, lowH, leafDepth, lowerMat, { edgeOpacity: 0.86 });
    lowPanel.position.set(xOffset, lowH / 2, 0);
    leaf.add(lowPanel);

    const upPanel = makeBox(leafW - 0.012, upH, leafDepth, upperMat, { edgeOpacity: 0.86 });
    upPanel.position.set(xOffset, lowH + upH / 2, 0);
    leaf.add(upPanel);

    // Tall narrow upper glass pane (all doors)
    const upperPane = makeBox(leafW * 0.56, upH * 0.62, leafDepth + 0.008, glassMat, {
      edgeOpacity: 0.75,
    });
    upperPane.position.set(xOffset, lowH + upH * 0.58, 0);
    leaf.add(upperPane);

    // Lower tall glass pane on front entrance door so the two steps are visible (like Image 1)
    if (hasLowerGlass) {
      const lowerPane = makeBox(leafW * 0.56, lowH * 0.68, leafDepth + 0.008, glassMat, {
        edgeOpacity: 0.75,
      });
      lowerPane.position.set(xOffset, lowH * 0.50, 0);
      leaf.add(lowerPane);
    }

    return leaf;
  }

  leftOuterPivot.add(buildLeaf(leafW / 2));
  leftInnerPivot.add(buildLeaf(leafW / 2));
  rightOuterPivot.add(buildLeaf(-leafW / 2));
  rightInnerPivot.add(buildLeaf(-leafW / 2));

  return {
    group: doorRoot,
    setOpenAmount(t) {
      const angle = t * (Math.PI * 0.44);
      leftOuterPivot.rotation.y = angle;
      leftInnerPivot.rotation.y = -angle * 1.95;
      rightOuterPivot.rotation.y = -angle;
      rightInnerPivot.rotation.y = angle * 1.95;
    },
  };
}

/**
 * Builds a realistic vintage Pullman wheel assembly (single front or dual rear).
 */
function createWheelAssembly({
  isDual = false,
  sideSign = 1,
  tireMat,
  rimMat,
  trimMat,
}) {
  const wheelGroup = new THREE.Group();
  const spinGroup = new THREE.Group();
  wheelGroup.add(spinGroup);

  function buildSingleTire(zOffset) {
    const single = new THREE.Group();
    single.position.z = zOffset;

    const tireGeo = new THREE.CylinderGeometry(WHEEL_RADIUS, WHEEL_RADIUS, 0.27, 28);
    tireGeo.rotateX(Math.PI / 2);
    const tireMesh = new THREE.Mesh(tireGeo, tireMat);
    addInkOutlineHull(tireMesh, { thickness: 0.019, opacity: 0.94 });
    addArchitecturalEdges(tireMesh, 32, '#1e2420', 0.72);
    single.add(tireMesh);

    // Stamped steel rim disc
    const rimGeo = new THREE.CylinderGeometry(0.29, 0.29, 0.282, 22);
    rimGeo.rotateX(Math.PI / 2);
    const rimMesh = new THREE.Mesh(rimGeo, rimMat);
    addArchitecturalEdges(rimMesh, 26, '#1e2420', 0.85);
    single.add(rimMesh);

    // Deep dish wheel lug ring
    const dishGeo = new THREE.CylinderGeometry(0.18, 0.22, 0.295, 14);
    dishGeo.rotateX(Math.PI / 2);
    const dishMesh = new THREE.Mesh(dishGeo, trimMat);
    addArchitecturalEdges(dishMesh, 28, '#1e2420', 0.75);
    single.add(dishMesh);

    // Hubcap + lug bolts for visible wheel rotation
    const hubGeo = new THREE.CylinderGeometry(0.085, 0.095, 0.32, 12);
    hubGeo.rotateX(Math.PI / 2);
    const hubMesh = new THREE.Mesh(hubGeo, rimMat);
    addArchitecturalEdges(hubMesh, 24, '#1e2420', 0.9);
    single.add(hubMesh);

    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const lug = new THREE.Mesh(
        new THREE.CylinderGeometry(0.016, 0.016, 0.305, 6),
        tireMat
      );
      lug.rotation.x = Math.PI / 2;
      lug.position.set(Math.cos(a) * 0.14, Math.sin(a) * 0.14, 0);
      single.add(lug);
    }

    return single;
  }

  if (isDual) {
    spinGroup.add(buildSingleTire(0));
    spinGroup.add(buildSingleTire(-sideSign * 0.30));
  } else {
    spinGroup.add(buildSingleTire(0));
  }

  return { group: wheelGroup, spinGroup };
}

/**
 * Builds the architectural maquette driver figure sitting in the front cab (like ill.jpg).
 */
function createDriverFigure(palette) {
  const driver = new THREE.Group();

  const shirtMat = makeRoleMat(palette, 'driverShirt', { toneBias: 0.08 });
  const pantsMat = makeRoleMat(palette, 'driverPants', { toneBias: -0.04 });
  const skinMat = makeRoleMat(palette, 'driverSkin', { toneBias: 0.12 });
  const hairMat = makeRoleMat(palette, 'driverHair', { toneBias: -0.05 });
  const shoeMat = makeRoleMat(palette, 'tire', { toneBias: -0.05 });

  // Pelvis & thighs
  const pelvis = makeBox(0.32, 0.15, 0.36, pantsMat, { hull: true, hullThickness: 0.01 });
  pelvis.position.set(0, 0.56, 0);
  driver.add(pelvis);

  [-0.1, 0.1].forEach((zOff) => {
    const thigh = makeBox(0.42, 0.12, 0.14, pantsMat, { hull: true, hullThickness: 0.008 });
    thigh.position.set(0.18, 0.56, zOff);
    thigh.rotation.z = -0.08;
    driver.add(thigh);

    const shin = makeBox(0.11, 0.42, 0.12, pantsMat, { hull: true, hullThickness: 0.008 });
    shin.position.set(0.36, 0.34, zOff);
    shin.rotation.z = 0.12;
    driver.add(shin);

    const shoe = makeBox(0.20, 0.08, 0.11, shoeMat, { hull: true, hullThickness: 0.007 });
    shoe.position.set(0.42, 0.14, zOff);
    driver.add(shoe);
  });

  // Torso (collared shirt)
  const torso = makeBox(0.24, 0.52, 0.38, shirtMat, { hull: true, hullThickness: 0.011 });
  torso.position.set(-0.04, 0.88, 0);
  torso.rotation.z = -0.08;
  driver.add(torso);

  // Arms reaching forward toward the steering wheel
  [-0.21, 0.21].forEach((zOff) => {
    const upperArm = makeBox(0.11, 0.28, 0.11, shirtMat, { hull: true, hullThickness: 0.008 });
    upperArm.position.set(0.05, 0.98, zOff);
    upperArm.rotation.z = 0.72;
    driver.add(upperArm);

    const forearm = makeBox(0.28, 0.09, 0.09, skinMat, { hull: true, hullThickness: 0.007 });
    forearm.position.set(0.26, 0.94, zOff * 0.78);
    forearm.rotation.z = 0.18;
    driver.add(forearm);
  });

  // Head (faceless architectural illustration head matching ill.jpg)
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.08, 12), skinMat);
  neck.position.set(-0.02, 1.16, 0);
  driver.add(neck);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.115, 16, 14), skinMat);
  head.scale.set(1.0, 1.14, 0.92);
  head.position.set(0.0, 1.29, 0);
  addInkOutlineHull(head, { thickness: 0.012 });
  driver.add(head);

  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.12, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
    hairMat
  );
  hair.scale.set(1.02, 1.08, 0.95);
  hair.position.set(-0.01, 1.305, 0);
  hair.rotation.z = 0.22;
  addInkOutlineHull(hair, { thickness: 0.01 });
  driver.add(hair);

  return driver;
}

/**
 * Builds the rear G.E. 43 CX traction motor & electrical compartment strictly inside the
 * rear tail overhang (x = -5.60..-4.65, y = 0.44..1.48, matching the yellow area in Image 2).
 */
function createRearMotorBay(palette) {
  const bay = new THREE.Group();
  const motorMat = makeRoleMat(palette, 'motor', { toneBias: -0.05 });
  const trimMat = makeRoleMat(palette, 'trim', { toneBias: 0.02 });
  const copperMat = makeRoleMat(palette, 'copper', { toneBias: 0.06 });

  // Cylindrical G.E. 43 CX traction motor body tucked inside the rear tail overhang
  const motorCore = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.23, 0.78, 20), motorMat);
  motorCore.rotation.z = Math.PI / 2;
  motorCore.position.set(-5.05, 0.72, 0);
  addInkOutlineHull(motorCore, { thickness: 0.013 });
  addArchitecturalEdges(motorCore, 28, palette.ink, 0.85);
  bay.add(motorCore);

  // Cooling fins / commutator ribs
  for (let i = 0; i < 4; i++) {
    const fin = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.036, 18), trimMat);
    fin.rotation.z = Math.PI / 2;
    fin.position.set(-5.32 + i * 0.18, 0.72, 0);
    addArchitecturalEdges(fin, 24, palette.ink, 0.8);
    bay.add(fin);
  }

  // Horizontal driveshaft running beneath raised floor (y = 0.84) to rear dual-axle differential (x = -2.95)
  const driveshaft = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 1.85, 12), motorMat);
  driveshaft.rotation.z = Math.PI / 2;
  driveshaft.position.set(-3.88, 0.58, 0);
  addArchitecturalEdges(driveshaft, 24, palette.ink, 0.8);
  bay.add(driveshaft);

  // Compact resistor & contactor enclosure directly above/behind motor, well below WINDOW_SILL_Y = 1.72
  const cabinet = makeBox(0.56, 0.46, 1.78, trimMat, { hull: true, hullThickness: 0.01 });
  cabinet.position.set(-5.24, 1.18, 0);
  bay.add(cabinet);

  // Copper contactor coils along front-lower face of rear compartment
  for (let i = 0; i < 5; i++) {
    const zPos = -0.6 + i * 0.3;
    const coil = makeBox(0.08, 0.14, 0.12, copperMat, { edgeOpacity: 0.85 });
    coil.position.set(-4.92, 1.08, zPos);
    bay.add(coil);
  }

  return bay;
}

/**
 * Builds roof resistance shroud + twin articulated 520V trolley poles + retriever ropes.
 */
function createRoofPolesAssembly(palette) {
  const roofGear = new THREE.Group();
  const roofMat = makeRoleMat(palette, 'roof', { toneBias: 0.08 });
  const trimMat = makeRoleMat(palette, 'trim', { toneBias: 0.0 });
  const poleMat = makeRoleMat(palette, 'lowerBody', { toneBias: -0.08 });
  const copperMat = makeRoleMat(palette, 'copper', { toneBias: 0.05 });

  // Streamlined resistor / pole-base shroud ("base plumas")
  const shroudShape = new THREE.Shape();
  shroudShape.moveTo(-1.05, 0);
  shroudShape.lineTo(0.88, 0);
  shroudShape.quadraticCurveTo(1.06, 0.06, 0.94, 0.25);
  shroudShape.quadraticCurveTo(0.55, 0.36, -0.78, 0.34);
  shroudShape.quadraticCurveTo(-1.08, 0.28, -1.05, 0);

  const shroudGeo = new THREE.ExtrudeGeometry(shroudShape, {
    depth: 1.18,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.04,
    bevelSegments: 2,
    curveSegments: 16,
  });
  shroudGeo.translate(0, 0, -0.59);
  const shroud = new THREE.Mesh(shroudGeo, roofMat);
  shroud.position.set(-2.35, ROOF_CROWN_Y - 0.02, 0);
  addInkOutlineHull(shroud, { thickness: 0.015 });
  addArchitecturalEdges(shroud, 22, palette.ink, 0.84);
  roofGear.add(shroud);

  // Side ventilation louvers on shroud
  for (const zSide of [-0.635, 0.635]) {
    const louver = makeBox(0.32, 0.14, 0.02, trimMat, { edgeOpacity: 0.85 });
    louver.position.set(-2.45, ROOF_CROWN_Y + 0.15, zSide);
    roofGear.add(louver);
  }

  const poleTips = [];
  const retrieverAnchors = [
    new THREE.Vector3(-5.74, 1.54, -0.34),
    new THREE.Vector3(-5.74, 1.54, 0.34),
  ];

  // Twin spring bases, poles, contact shoes, and taut retriever ropes ("tensores")
  [-0.27, 0.27].forEach((zOff, idx) => {
    const basePivot = new THREE.Group();
    basePivot.position.set(-2.62, ROOF_CROWN_Y + 0.34, zOff);
    roofGear.add(basePivot);

    // Insulated saddle & coiled spring assembly
    const saddle = makeBox(0.46, 0.12, 0.18, trimMat, { hull: true, hullThickness: 0.01 });
    basePivot.add(saddle);

    for (let s = 0; s < 5; s++) {
      const coil = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.014, 8, 12), trimMat);
      coil.rotation.y = Math.PI / 2;
      coil.rotation.z = 0.38;
      coil.position.set(-0.22 - s * 0.065, 0.09 + s * 0.028, 0);
      addArchitecturalEdges(coil, 28, palette.ink, 0.72);
      basePivot.add(coil);
    }

    // Tapered ~5.35 m trolley pole angled up and rearward so shoe meets catenary at y ~ 5.68
    const poleLen = 5.38;
    const poleAngle = 0.445; // radians upward from -X
    const poleGroup = new THREE.Group();
    poleGroup.position.set(-0.18, 0.08, 0);
    poleGroup.rotation.z = -poleAngle;
    basePivot.add(poleGroup);

    const poleMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.016, 0.032, poleLen, 10),
      poleMat
    );
    poleMesh.rotation.z = Math.PI / 2;
    poleMesh.position.set(-poleLen / 2, 0, 0);
    addInkOutlineHull(poleMesh, { thickness: 0.012 });
    addArchitecturalEdges(poleMesh, 26, palette.ink, 0.85);
    poleGroup.add(poleMesh);

    // Harp & carbon contact shoe ("zapata") at tip
    const shoeHead = makeBox(0.16, 0.06, 0.07, copperMat, { hull: true, hullThickness: 0.008 });
    shoeHead.position.set(-poleLen - 0.04, 0.03, 0);
    shoeHead.rotation.z = poleAngle;
    poleGroup.add(shoeHead);

    // Compute exact world/model tip position for catenary & rope alignment
    const tipLocal = new THREE.Vector3(-poleLen - 0.02, 0.02, 0);
    tipLocal.applyAxisAngle(new THREE.Vector3(0, 0, 1), -poleAngle);
    tipLocal.add(new THREE.Vector3(-0.18, 0.08, 0));
    tipLocal.add(basePivot.position);
    poleTips.push(tipLocal);

    // Taut retriever rope ("tensor") connecting pole tip down to rear drum
    const ropeEnd = retrieverAnchors[idx];
    const midPt = tipLocal.clone().lerp(ropeEnd, 0.5);
    midPt.x -= 0.05; // tiny realistic catenary sag in rope
    const ropeLine = createSolidTechnicalLine([tipLocal, midPt, ropeEnd], palette.ink, 0.85);
    roofGear.add(ropeLine);
  });

  return { group: roofGear, poleTips };
}

export function buildTrolleyModel(initialPaletteKey = 'classicGreen') {
  const palette = PALETTES[initialPaletteKey] || PALETTES.classicGreen;
  const root = new THREE.Group();
  root.name = 'PullmanStandard814';

  // Shared tracked materials for live palette & viewMode updates
  const mats = {
    lowerBody: makeRoleMat(palette, 'lowerBody', { toneBias: 0.02, noiseScale: 0.9 }),
    upperBody: makeRoleMat(palette, 'upperBody', { toneBias: 0.06, noiseScale: 0.9 }),
    roof: makeRoleMat(palette, 'roof', { toneBias: 0.1, noiseScale: 0.75 }),
    trim: makeRoleMat(palette, 'trim', { toneBias: 0.05 }),
    glass: makeRoleMat(palette, 'glass', {
      opacity: 0.34,
      transparent: true,
      depthWrite: false,
      hatchMultiplier: 0.22,
      edgePoolStrength: 0.42,
    }),
    tire: makeRoleMat(palette, 'tire', { toneBias: -0.08, hatchMultiplier: 1.25 }),
    rim: makeRoleMat(palette, 'rim', { toneBias: 0.04 }),
    floor: makeRoleMat(palette, 'interiorFloor', { toneBias: 0.04 }),
    seat: makeRoleMat(palette, 'seat', { toneBias: 0.02 }),
    headlight: makeRoleMat(palette, 'headlightGlow', { toneBias: 0.25, hatchMultiplier: 0.1 }),
  };

  const permanentExterior = new THREE.Group();
  const interiorGroup = new THREE.Group();
  const chassisGroup = new THREE.Group();

  root.add(chassisGroup);
  root.add(interiorGroup);
  root.add(permanentExterior);

  // =========================================================================
  // 1. CHASSIS, UNDERFRAME, RAISED FLOOR & TWO-STEP STAIRWELLS
  // =========================================================================
  // Raised cabin floor at FLOOR_Y = 0.84, segmented around the two curb-side step-wells
  function addFloorSegment(xStart, xEnd, zStart, zEnd) {
    const seg = makeBox(xEnd - xStart, 0.08, zEnd - zStart, mats.floor, { edgeOpacity: 0.78 });
    seg.position.set((xStart + xEnd) / 2, FLOOR_Y - 0.04, (zStart + zEnd) / 2);
    chassisGroup.add(seg);
  }

  // Full-width floor sections
  addFloorSegment(-5.60, -2.11, -HALF_W + 0.06, HALF_W - 0.06);
  addFloorSegment(-0.99, 3.69, -HALF_W + 0.06, HALF_W - 0.06);
  addFloorSegment(4.93, 5.60, -HALF_W + 0.06, HALF_W - 0.06);

  // Street-side + aisle floor strips next to the two recessed curb-side door step-wells
  addFloorSegment(-2.11, -0.99, -HALF_W + 0.06, 0.64);
  addFloorSegment(3.69, 4.93, -HALF_W + 0.06, 0.64);

  // Two-step recessed stairwells (dos peldaños) at front entrance & rear exit
  function createStepWell(centerX, width) {
    const well = new THREE.Group();
    // Step 1 (peldaño inferior): y = 0.38, z = 0.92..1.20
    const step1 = makeBox(width, 0.04, 0.28, mats.floor, { edgeOpacity: 0.88 });
    step1.position.set(centerX, 0.38, 1.06);
    well.add(step1);

    const lip1 = makeBox(width, 0.02, 0.03, mats.trim, { edgeOpacity: 0.85 });
    lip1.position.set(centerX, 0.395, 1.185);
    well.add(lip1);

    // Riser 1 -> 2
    const riser12 = makeBox(width, 0.23, 0.03, mats.floor, { edgeOpacity: 0.85 });
    riser12.position.set(centerX, 0.495, 0.92);
    well.add(riser12);

    // Step 2 (peldaño superior): y = 0.61, z = 0.64..0.92
    const step2 = makeBox(width, 0.04, 0.28, mats.floor, { edgeOpacity: 0.88 });
    step2.position.set(centerX, 0.61, 0.78);
    well.add(step2);

    const lip2 = makeBox(width, 0.02, 0.03, mats.trim, { edgeOpacity: 0.85 });
    lip2.position.set(centerX, 0.625, 0.905);
    well.add(lip2);

    // Upper riser 2 -> FLOOR_Y (0.84)
    const riser2Floor = makeBox(width, 0.23, 0.03, mats.floor, { edgeOpacity: 0.85 });
    riser2Floor.position.set(centerX, 0.725, 0.64);
    well.add(riser2Floor);

    // Side stairwell cheek walls enclosing the recessed step pocket
    for (const dx of [-width / 2 + 0.015, width / 2 - 0.015]) {
      const cheek = makeBox(0.03, FLOOR_Y - 0.36, 0.56, mats.floor, { edgeOpacity: 0.82 });
      cheek.position.set(centerX + dx, (FLOOR_Y + 0.36) / 2, 0.92);
      well.add(cheek);
    }

    chassisGroup.add(well);
  }

  createStepWell(4.31, 1.24); // Front entrance 2-step well
  createStepWell(-1.55, 1.12); // Rear exit 2-step well

  // Steel I-beam frame rails underneath
  for (const zRail of [-0.52, 0.52]) {
    const rail = makeBox(LENGTH - 0.4, 0.16, 0.1, mats.tire, { edgeOpacity: 0.75 });
    rail.position.set(0, SKIRT_BOTTOM + 0.08, zRail);
    chassisGroup.add(rail);
  }

  // Front & rear axle beams
  const frontAxleBeam = makeBox(0.14, 0.12, WIDTH - 0.45, mats.tire, { edgeOpacity: 0.7 });
  frontAxleBeam.position.set(FRONT_AXLE_X, WHEEL_RADIUS, 0);
  chassisGroup.add(frontAxleBeam);

  const rearAxleBeam = makeBox(0.24, 0.22, WIDTH - 0.55, mats.tire, { edgeOpacity: 0.75 });
  rearAxleBeam.position.set(REAR_AXLE_X, WHEEL_RADIUS, 0);
  chassisGroup.add(rearAxleBeam);

  // Four wheel assemblies (front single, rear dual)
  const wheelAssemblies = [];
  const wheelConfigs = [
    { x: FRONT_AXLE_X, z: HALF_W - 0.16, isDual: false, sideSign: 1 },
    { x: FRONT_AXLE_X, z: -HALF_W + 0.16, isDual: false, sideSign: -1 },
    { x: REAR_AXLE_X, z: HALF_W - 0.15, isDual: true, sideSign: 1 },
    { x: REAR_AXLE_X, z: -HALF_W + 0.15, isDual: true, sideSign: -1 },
  ];
  for (const cfg of wheelConfigs) {
    const wa = createWheelAssembly({
      isDual: cfg.isDual,
      sideSign: cfg.sideSign,
      tireMat: mats.tire,
      rimMat: mats.rim,
      trimMat: mats.trim,
    });
    wa.group.position.set(cfg.x, WHEEL_RADIUS, cfg.z);
    chassisGroup.add(wa.group);
    wheelAssemblies.push(wa);
  }

  // =========================================================================
  // 2. INTERIOR CABIN, DRIVER & REAR G.E. 43 CX MOTOR (FLOOR_Y = 0.84)
  // =========================================================================
  // Driver's seat, steering column, pedals & dashboard (+X cab on raised 0.84 floor)
  const dashConsole = makeBox(0.36, 0.72, 0.85, mats.trim, { edgeOpacity: 0.85 });
  dashConsole.position.set(5.32, 1.24, -0.52);
  interiorGroup.add(dashConsole);

  // Tilted steering column & vintage 3-spoke steering wheel
  const steeringCol = new THREE.Mesh(
    new THREE.CylinderGeometry(0.028, 0.032, 0.82, 10),
    mats.tire
  );
  steeringCol.position.set(5.16, 1.50, -0.52);
  steeringCol.rotation.z = 0.42;
  addArchitecturalEdges(steeringCol, 24, palette.ink, 0.85);
  interiorGroup.add(steeringCol);

  const steeringWheel = new THREE.Mesh(
    new THREE.TorusGeometry(0.22, 0.018, 8, 22),
    mats.tire
  );
  steeringWheel.position.set(4.98, 1.84, -0.52);
  steeringWheel.rotation.y = Math.PI / 2;
  steeringWheel.rotation.x = 0.55;
  addArchitecturalEdges(steeringWheel, 28, palette.ink, 0.9);
  interiorGroup.add(steeringWheel);

  // Driver seat pedestal, cushion & backrest
  const driverPedestal = makeBox(0.32, 0.40, 0.32, mats.trim, { edgeOpacity: 0.75 });
  driverPedestal.position.set(4.56, 1.04, -0.52);
  interiorGroup.add(driverPedestal);

  const driverSeatBase = makeBox(0.46, 0.1, 0.46, mats.seat, { edgeOpacity: 0.85 });
  driverSeatBase.position.set(4.56, 1.28, -0.52);
  interiorGroup.add(driverSeatBase);

  const driverSeatBack = makeBox(0.1, 0.56, 0.44, mats.seat, { edgeOpacity: 0.85 });
  driverSeatBack.position.set(4.36, 1.56, -0.52);
  driverSeatBack.rotation.z = 0.1;
  interiorGroup.add(driverSeatBack);

  // Driver figure seated at steering wheel on raised floor (FLOOR_Y = 0.84)
  const driverFigure = createDriverFigure(palette);
  driverFigure.position.set(4.58, FLOOR_Y, -0.52);
  interiorGroup.add(driverFigure);

  // Modesty partition behind driver & fare box
  const cabPartition = makeBox(0.05, 1.05, 0.92, mats.upperBody, { edgeOpacity: 0.85 });
  cabPartition.position.set(3.96, 1.38, -0.58);
  interiorGroup.add(cabPartition);

  const fareBox = makeBox(0.22, 0.74, 0.22, mats.trim, { edgeOpacity: 0.85 });
  fareBox.position.set(4.82, 1.21, 0.14);
  interiorGroup.add(fareBox);

  // =========================================================================
  // 3. EXTERIOR BODY SHELL & PASSENGER SEATING
  // =========================================================================
  const wallT = 0.075;

  // Passenger cabin seating layout on FLOOR_Y = 0.84:
  // - Longitudinal benches over front & rear wheel arches (backs against side windows)
  // - Forward-facing twin seats in the mid-cabin bays
  // - Single continuous full-width rear bench across the back wall
  function addForwardTwinSeat(x, z) {
    const pedestal = makeBox(0.24, 0.36, 0.50, mats.trim, { edgeOpacity: 0.7 });
    pedestal.position.set(x, 1.02, z);
    interiorGroup.add(pedestal);

    const seatCushion = makeBox(0.44, 0.10, 0.72, mats.seat, { edgeOpacity: 0.78 });
    seatCushion.position.set(x, 1.24, z);
    interiorGroup.add(seatCushion);

    const seatBack = makeBox(0.09, 0.42, 0.72, mats.seat, { edgeOpacity: 0.78 });
    seatBack.position.set(x - 0.18, 1.49, z);
    interiorGroup.add(seatBack);

    const grabRail = makeBox(0.03, 0.03, 0.68, mats.trim, { edgeOpacity: 0.7 });
    grabRail.position.set(x - 0.18, 1.73, z);
    interiorGroup.add(grabRail);
  }

  function addWheelArchLongitudinalBench(centerX, length, sideSign) {
    // Low interior wheel-well box (pasa-rueda) rising modestly above FLOOR_Y = 0.84
    const wheelBox = makeBox(length, 0.28, 0.56, mats.floor, { edgeOpacity: 0.75 });
    wheelBox.position.set(centerX, 0.98, sideSign * (HALF_W - wallT - 0.28));
    interiorGroup.add(wheelBox);

    // Longitudinal bench cushion facing center aisle
    const cushion = makeBox(length, 0.10, 0.44, mats.seat, { edgeOpacity: 0.78 });
    cushion.position.set(centerX, 1.22, sideSign * (HALF_W - wallT - 0.30));
    interiorGroup.add(cushion);

    // Longitudinal backrest flush against the side window wall (top near WINDOW_SILL_Y = 1.72)
    const backrest = makeBox(length, 0.42, 0.09, mats.seat, { edgeOpacity: 0.78 });
    backrest.position.set(centerX, 1.48, sideSign * (HALF_W - wallT - 0.06));
    interiorGroup.add(backrest);

    const grabRail = makeBox(length - 0.04, 0.028, 0.028, mats.trim, { edgeOpacity: 0.7 });
    grabRail.position.set(centerX, 1.71, sideSign * (HALF_W - wallT - 0.06));
    interiorGroup.add(grabRail);
  }

  // Longitudinal benches over front wheels (x = 2.85) and rear wheels (x = -2.95) on both sides
  for (const sideSign of [-1, 1]) {
    addWheelArchLongitudinalBench(FRONT_AXLE_X, 1.34, sideSign);
    addWheelArchLongitudinalBench(REAR_AXLE_X, 1.40, sideSign);
  }

  // Forward-facing twin seats between the wheel arches (avoiding curb-side rear exit door)
  for (const sx of [1.62, 0.80, -0.02, -0.84, -1.66]) {
    addForwardTwinSeat(sx, -0.78);
  }
  for (const sx of [1.62, 0.80, -0.02]) {
    addForwardTwinSeat(sx, 0.78);
  }

  // Single continuous full-width rear bench seat placed cleanly in front of the rear motor compartment
  const rearBenchW = WIDTH - wallT * 2 - 0.08;
  const rearBenchRiser = makeBox(0.06, 0.38, rearBenchW, mats.floor, { edgeOpacity: 0.75 });
  rearBenchRiser.position.set(-4.34, 1.03, 0);
  interiorGroup.add(rearBenchRiser);

  const rearBenchCushion = makeBox(0.50, 0.10, rearBenchW, mats.seat, { edgeOpacity: 0.78 });
  rearBenchCushion.position.set(-4.58, 1.26, 0);
  interiorGroup.add(rearBenchCushion);

  const rearBenchBack = makeBox(0.10, 0.42, rearBenchW, mats.seat, { edgeOpacity: 0.78 });
  rearBenchBack.position.set(-4.84, 1.48, 0);
  interiorGroup.add(rearBenchBack);

  const rearBenchRail = makeBox(0.03, 0.03, rearBenchW - 0.06, mats.trim, { edgeOpacity: 0.7 });
  rearBenchRail.position.set(-4.84, 1.71, 0);
  interiorGroup.add(rearBenchRail);

  // Rear parcel shelf / motor housing top deck cleanly below the rear window sill (WINDOW_SILL_Y = 1.72)
  const rearParcelShelf = makeBox(0.74, 0.05, rearBenchW, mats.floor, { edgeOpacity: 0.75 });
  rearParcelShelf.position.set(-5.21, 1.66, 0);
  interiorGroup.add(rearParcelShelf);

  // Vertical chrome stanchion poles rising from FLOOR_Y = 0.84 to ceiling 2.86
  for (const px of [3.4, 1.4, -0.6, -2.5]) {
    for (const pz of [-0.36, 0.36]) {
      const stanchion = new THREE.Mesh(
        new THREE.CylinderGeometry(0.018, 0.018, 2.02, 8),
        mats.trim
      );
      stanchion.position.set(px, 1.85, pz);
      addArchitecturalEdges(stanchion, 28, palette.ink, 0.65);
      interiorGroup.add(stanchion);
    }
  }

  // Rear G.E. 43 CX traction motor & electrical compartment in rear tail overhang
  const rearMotorBay = createRearMotorBay(palette);
  interiorGroup.add(rearMotorBay);

  // --- STREET SIDE (-Z): Intact full-length side wall ---
  // Cut second rear arch manually by splitting street skirt into front+mid and rear segments
  const streetSkirtFront = createSkirtPanelWithWheelArch({
    xStart: -0.5,
    xEnd: HALF_LEN - 0.14,
    yBottom: SKIRT_BOTTOM,
    yTop: BELT_Y,
    thickness: wallT,
    wheelCenterX: FRONT_AXLE_X,
    wheelArchRadius: 0.62,
    mat: mats.lowerBody,
  });
  streetSkirtFront.position.z = -HALF_W + wallT / 2;
  permanentExterior.add(streetSkirtFront);

  const streetSkirtRear = createSkirtPanelWithWheelArch({
    xStart: -HALF_LEN + 0.14,
    xEnd: -0.5,
    yBottom: SKIRT_BOTTOM,
    yTop: BELT_Y,
    thickness: wallT,
    wheelCenterX: REAR_AXLE_X,
    wheelArchRadius: 0.66,
    mat: mats.lowerBody,
  });
  streetSkirtRear.position.z = -HALF_W + wallT / 2;
  permanentExterior.add(streetSkirtRear);

  // Street-side cream lower-window fascia band (y = BELT_Y..WINDOW_SILL_Y) & 10 double-tier windows
  const streetCreamBand = makeBox(LENGTH - 0.28, WINDOW_SILL_Y - BELT_Y, wallT, mats.upperBody, {
    edgeOpacity: 0.84,
  });
  streetCreamBand.position.set(0, (BELT_Y + WINDOW_SILL_Y) / 2, -HALF_W + wallT / 2);
  permanentExterior.add(streetCreamBand);

  const streetUpperRear = makeBox(1.12, WINDOW_TOP_Y - WINDOW_SILL_Y, wallT, mats.upperBody, {
    edgeOpacity: 0.85,
  });
  streetUpperRear.position.set(-HALF_LEN + 0.66, (WINDOW_SILL_Y + WINDOW_TOP_Y) / 2, -HALF_W + wallT / 2);
  permanentExterior.add(streetUpperRear);

  const bayW = 0.86;
  for (let i = 0; i < 10; i++) {
    const bay = createDoubleTierWindowBay({
      width: bayW,
      depth: wallT,
      frameMat: mats.upperBody,
      glassMat: mats.glass,
    });
    bay.position.set(4.15 - i * bayW, WINDOW_SILL_Y, -HALF_W + wallT / 2);
    permanentExterior.add(bay);
  }

  // Street-side driver window pillar at front
  const streetCabWall = makeBox(0.95, WINDOW_TOP_Y - WINDOW_SILL_Y, wallT, mats.upperBody, {
    edgeOpacity: 0.85,
  });
  streetCabWall.position.set(5.06, (WINDOW_SILL_Y + WINDOW_TOP_Y) / 2, -HALF_W + wallT / 2);
  permanentExterior.add(streetCabWall);

  // --- CURB SIDE (+Z): Doors, cream lower-window fascia, double-tier windows ---
  // Curb rear skirt behind exit door (-5.56 to -2.11)
  const curbRearSkirt = createSkirtPanelWithWheelArch({
    xStart: -HALF_LEN + 0.14,
    xEnd: -2.11,
    yBottom: SKIRT_BOTTOM,
    yTop: BELT_Y,
    thickness: wallT,
    wheelCenterX: REAR_AXLE_X,
    wheelArchRadius: 0.66,
    mat: mats.lowerBody,
  });
  curbRearSkirt.position.z = HALF_W - wallT / 2;
  permanentExterior.add(curbRearSkirt);

  // Curb middle skirt between doors (-0.99 to +3.69)
  const curbMidSkirtFull = createSkirtPanelWithWheelArch({
    xStart: -0.99,
    xEnd: 3.69,
    yBottom: SKIRT_BOTTOM,
    yTop: BELT_Y,
    thickness: wallT,
    wheelCenterX: FRONT_AXLE_X,
    wheelArchRadius: 0.62,
    mat: mats.lowerBody,
  });
  curbMidSkirtFull.position.z = HALF_W - wallT / 2;
  permanentExterior.add(curbMidSkirtFull);

  // Curb front skirt corner ahead of front door (+4.93 to +5.56)
  const curbFrontCornerSkirt = makeBox(0.63, BELT_Y - SKIRT_BOTTOM, wallT, mats.lowerBody, {
    edgeOpacity: 0.85,
  });
  curbFrontCornerSkirt.position.set(5.245, (SKIRT_BOTTOM + BELT_Y) / 2, HALF_W - wallT / 2);
  permanentExterior.add(curbFrontCornerSkirt);

  // Curb-side cream lower-window fascia band (split cleanly around the two doorways)
  const curbCreamRear = makeBox(3.45, WINDOW_SILL_Y - BELT_Y, wallT, mats.upperBody, {
    edgeOpacity: 0.84,
  });
  curbCreamRear.position.set(-3.835, (BELT_Y + WINDOW_SILL_Y) / 2, HALF_W - wallT / 2);
  permanentExterior.add(curbCreamRear);

  const curbCreamMid = makeBox(4.68, WINDOW_SILL_Y - BELT_Y, wallT, mats.upperBody, {
    edgeOpacity: 0.84,
  });
  curbCreamMid.position.set(1.35, (BELT_Y + WINDOW_SILL_Y) / 2, HALF_W - wallT / 2);
  permanentExterior.add(curbCreamMid);

  const curbCreamFront = makeBox(0.63, WINDOW_SILL_Y - BELT_Y, wallT, mats.upperBody, {
    edgeOpacity: 0.84,
  });
  curbCreamFront.position.set(5.245, (BELT_Y + WINDOW_SILL_Y) / 2, HALF_W - wallT / 2);
  permanentExterior.add(curbCreamFront);

  // Front & Rear 4-leaf folding doors on curb side (+Z)
  const frontDoor = createFoldingDoorAssembly({
    doorWidth: 1.24,
    doorHeight: 2.16,
    lowerRatio: 0.49,
    hasLowerGlass: true,
    lowerMat: mats.lowerBody,
    upperMat: mats.upperBody,
    glassMat: mats.glass,
  });
  frontDoor.group.position.set(4.31, 0.38, HALF_W - wallT / 2);
  permanentExterior.add(frontDoor.group);

  const rearDoor = createFoldingDoorAssembly({
    doorWidth: 1.12,
    doorHeight: 2.16,
    lowerRatio: 0.49,
    hasLowerGlass: false,
    lowerMat: mats.lowerBody,
    upperMat: mats.upperBody,
    glassMat: mats.glass,
  });
  rearDoor.group.position.set(-1.55, 0.38, HALF_W - wallT / 2);
  permanentExterior.add(rearDoor.group);

  // 5 double-tier window bays between front and rear doors on curb side (-0.99 to +3.69)
  const midBayW = 0.936;
  for (let i = 0; i < 5; i++) {
    const bay = createDoubleTierWindowBay({
      width: midBayW,
      depth: wallT,
      frameMat: mats.upperBody,
      glassMat: mats.glass,
    });
    bay.position.set(3.222 - i * midBayW, WINDOW_SILL_Y, HALF_W - wallT / 2);
    permanentExterior.add(bay);
  }

  // Curb side rear windows behind rear door (-4.1 to -2.11)
  for (let i = 0; i < 2; i++) {
    const bay = createDoubleTierWindowBay({
      width: 0.96,
      depth: wallT,
      frameMat: mats.upperBody,
      glassMat: mats.glass,
    });
    bay.position.set(-2.59 - i * 0.96, WINDOW_SILL_Y, HALF_W - wallT / 2);
    permanentExterior.add(bay);
  }

  // Rear-right corner upper panel & window
  const rearCutBay = createDoubleTierWindowBay({
    width: 1.48,
    depth: wallT,
    frameMat: mats.upperBody,
    glassMat: mats.glass,
  });
  rearCutBay.position.set(-4.81, WINDOW_SILL_Y, HALF_W - wallT / 2);
  permanentExterior.add(rearCutBay);

  // Front-right cab upper pillar ahead of front door
  const frontCutPillar = makeBox(0.63, WINDOW_TOP_Y - WINDOW_SILL_Y, wallT, mats.upperBody, {
    edgeOpacity: 0.85,
  });
  frontCutPillar.position.set(5.245, (WINDOW_SILL_Y + WINDOW_TOP_Y) / 2, HALF_W - wallT / 2);
  permanentExterior.add(frontCutPillar);

  // Side decorative beltline moldings (BELT_Y) & white/silver lower skirt rub-rail stripe (y = 0.78)
  for (const zSide of [-HALF_W - 0.008, HALF_W + 0.008]) {
    if (zSide > 0) {
      // Split beltline around doors on curb side
      const midTrim = makeBox(4.68, 0.045, 0.025, mats.trim, { edgeOpacity: 0.85 });
      midTrim.position.set(1.35, BELT_Y, zSide);
      permanentExterior.add(midTrim);

      const rearTrim = makeBox(3.45, 0.045, 0.025, mats.trim, { edgeOpacity: 0.85 });
      rearTrim.position.set(-3.835, BELT_Y, zSide);
      permanentExterior.add(rearTrim);

      const frontTrim = makeBox(0.63, 0.045, 0.025, mats.trim, { edgeOpacity: 0.85 });
      frontTrim.position.set(5.245, BELT_Y, zSide);
      permanentExterior.add(frontTrim);

      // Lower white/silver rub-rail stripe on green skirt (broken at wheels and doors)
      for (const [sx, ex] of [[-5.54, -3.65], [-2.26, -2.12], [-0.98, 2.20], [3.50, 3.68], [4.94, 5.54]]) {
        const stripe = makeBox(ex - sx, 0.045, 0.024, mats.roof, { edgeOpacity: 0.8 });
        stripe.position.set((sx + ex) / 2, 0.78, zSide);
        permanentExterior.add(stripe);
      }
    } else {
      const beltMolding = makeBox(LENGTH - 0.25, 0.05, 0.025, mats.trim, { edgeOpacity: 0.85 });
      beltMolding.position.set(0, BELT_Y, zSide);
      permanentExterior.add(beltMolding);

      for (const [sx, ex] of [[-5.54, -3.65], [-2.26, 2.20], [3.50, 5.54]]) {
        const stripe = makeBox(ex - sx, 0.045, 0.024, mats.roof, { edgeOpacity: 0.8 });
        stripe.position.set((sx + ex) / 2, 0.78, zSide);
        permanentExterior.add(stripe);
      }
    }
  }

  // =========================================================================
  // 4. FRONT FASCIA (+X) & DRIVER CAB CUTAWAY
  // =========================================================================
  // Front lower green apron (permanent across front)
  const frontLowerApron = makeBox(0.14, BELT_Y - SKIRT_BOTTOM, WIDTH - 0.06, mats.lowerBody, {
    hull: true,
    hullThickness: 0.015,
  });
  frontLowerApron.position.set(HALF_LEN - 0.07, (SKIRT_BOTTOM + BELT_Y) / 2, 0);
  permanentExterior.add(frontLowerApron);

  // Triple-ribbed chrome front bumper
  for (let r = 0; r < 3; r++) {
    const rib = makeBox(0.16, 0.045, WIDTH + 0.08, mats.trim, { edgeOpacity: 0.88 });
    rib.position.set(HALF_LEN + 0.04, SKIRT_BOTTOM + 0.04 + r * 0.052, 0);
    permanentExterior.add(rib);
  }

  // Front twin round headlights at the green/cream junction (y = BELT_Y) + winged chrome badge
  for (const hz of [-0.94, 0.94]) {
    const bezel = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.125, 0.08, 16), mats.trim);
    bezel.rotation.z = Math.PI / 2;
    bezel.position.set(HALF_LEN + 0.01, BELT_Y, hz);
    addInkOutlineHull(bezel, { thickness: 0.012 });
    addArchitecturalEdges(bezel, 24, palette.ink, 0.85);
    permanentExterior.add(bezel);

    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.088, 0.09, 14), mats.headlight);
    lens.rotation.z = Math.PI / 2;
    lens.position.set(HALF_LEN + 0.02, BELT_Y, hz);
    addArchitecturalEdges(lens, 26, palette.ink, 0.78);
    permanentExterior.add(lens);

    const marker = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.07, 12), mats.headlight);
    marker.rotation.z = Math.PI / 2;
    marker.position.set(HALF_LEN + 0.01, 0.92, hz * 0.95);
    addArchitecturalEdges(marker, 26, palette.ink, 0.78);
    permanentExterior.add(marker);
  }

  // Vintage winged front emblem below unit plaque
  const badgeCenter = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.04, 12), mats.trim);
  badgeCenter.rotation.z = Math.PI / 2;
  badgeCenter.position.set(HALF_LEN + 0.01, 1.18, 0);
  addArchitecturalEdges(badgeCenter, 24, palette.ink, 0.85);
  permanentExterior.add(badgeCenter);

  for (const wz of [-0.20, 0.20]) {
    const wing = makeBox(0.03, 0.04, 0.28, mats.trim, { edgeOpacity: 0.85 });
    wing.position.set(HALF_LEN + 0.01, 1.20, wz);
    wing.rotation.x = wz > 0 ? 0.16 : -0.16;
    permanentExterior.add(wing);
  }

  // Front license plate & unit number "814" plaque
  const plateTex = createTextSignTexture({
    text: 'GX·2356',
    width: 256,
    height: 96,
    bg: '#f2eee3',
    fg: '#1e2420',
    font: '700 42px monospace',
  });
  const plateMat = new THREE.MeshBasicMaterial({ map: plateTex });
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.12, 0.32), plateMat);
  plate.position.set(HALF_LEN + 0.015, 0.84, 0.56);
  addArchitecturalEdges(plate, 20, palette.ink, 0.85);
  permanentExterior.add(plate);

  // Front upper cream fascia (BELT_Y..WINDOW_SILL_Y = 1.44..1.72)
  const frontUpperLeft = makeBox(0.14, WINDOW_SILL_Y - BELT_Y, WIDTH - 0.06, mats.upperBody, {
    edgeOpacity: 0.86,
  });
  frontUpperLeft.position.set(HALF_LEN - 0.07, (BELT_Y + WINDOW_SILL_Y) / 2, 0);
  permanentExterior.add(frontUpperLeft);

  // Split windshield pillars & glass (WINDOW_SILL_Y..WINDOW_TOP_Y = 1.72..2.58)
  const wsH = WINDOW_TOP_Y - WINDOW_SILL_Y;
  const wsCenterY = (WINDOW_SILL_Y + WINDOW_TOP_Y) / 2;

  const wsLeftPillar = makeBox(0.14, wsH, 0.12, mats.upperBody, { edgeOpacity: 0.88 });
  wsLeftPillar.position.set(HALF_LEN - 0.07, wsCenterY, -HALF_W + 0.08);
  permanentExterior.add(wsLeftPillar);

  const wsCenterMullion = makeBox(0.12, wsH, 0.09, mats.upperBody, { edgeOpacity: 0.88 });
  wsCenterMullion.position.set(HALF_LEN - 0.07, wsCenterY, 0);
  permanentExterior.add(wsCenterMullion);

  const wsLeftGlass = makeBox(0.02, wsH - 0.08, 1.08, mats.glass, { edgeOpacity: 0.65 });
  wsLeftGlass.position.set(HALF_LEN - 0.07, wsCenterY, -0.60);
  permanentExterior.add(wsLeftGlass);

  const wsRightPillar = makeBox(0.14, wsH, 0.12, mats.upperBody, { edgeOpacity: 0.88 });
  wsRightPillar.position.set(HALF_LEN - 0.07, wsCenterY, HALF_W - 0.08);
  permanentExterior.add(wsRightPillar);

  const wsRightGlass = makeBox(0.02, wsH - 0.08, 1.08, mats.glass, { edgeOpacity: 0.65 });
  wsRightGlass.position.set(HALF_LEN - 0.07, wsCenterY, 0.60);
  permanentExterior.add(wsRightGlass);

  // Destination sign box ("VALPARAÍSO") integrated into front header brow
  const destTex = createTextSignTexture({
    text: 'VALPARAÍSO',
    width: 512,
    height: 112,
    bg: '#f7f4ea',
    fg: '#1e2420',
    font: '700 56px Georgia, serif',
  });
  const destBox = makeBox(0.16, 0.24, 1.48, mats.roof, { edgeOpacity: 0.86 });
  destBox.position.set(HALF_LEN - 0.08, WINDOW_TOP_Y + 0.16, 0);
  permanentExterior.add(destBox);

  const destFace = new THREE.Mesh(
    new THREE.PlaneGeometry(1.32, 0.18),
    new THREE.MeshBasicMaterial({ map: destTex })
  );
  destFace.rotation.y = Math.PI / 2;
  destFace.position.set(HALF_LEN + 0.005, WINDOW_TOP_Y + 0.16, 0);
  permanentExterior.add(destFace);

  // Front side mirror on street side (-Z) and curb side (+Z)
  for (const zSign of [-1, 1]) {
    const mirrorArm = makeBox(0.18, 0.025, 0.22, mats.trim, { edgeOpacity: 0.8 });
    mirrorArm.position.set(HALF_LEN - 0.05, 2.22, zSign * (HALF_W + 0.08));
    permanentExterior.add(mirrorArm);

    const mirrorHead = makeBox(0.06, 0.26, 0.14, mats.trim, { hull: true, hullThickness: 0.009 });
    mirrorHead.position.set(HALF_LEN + 0.02, 2.11, zSign * (HALF_W + 0.18));
    permanentExterior.add(mirrorHead);
  }

  // Heritage lettering placed cleanly on the cream lower-window fascia band (matching Image 1!)
  const sideTextTex = createTextSignTexture({
    text: 'TRANSPORTES COLECTIVOS del ESTADO',
    width: 1024,
    height: 84,
    bg: 'rgba(230, 222, 195, 0)',
    fg: '#1e2420',
    border: null,
    font: '700 34px Georgia, serif',
  });
  for (const zSide of [-HALF_W - 0.006, HALF_W + 0.006]) {
    const sideLabel = new THREE.Mesh(
      new THREE.PlaneGeometry(3.55, 0.24),
      new THREE.MeshBasicMaterial({ map: sideTextTex, transparent: true, depthWrite: false })
    );
    sideLabel.position.set(1.35, (BELT_Y + WINDOW_SILL_Y) / 2, zSide);
    sideLabel.rotation.y = zSide > 0 ? 0 : Math.PI;
    permanentExterior.add(sideLabel);
  }

  // =========================================================================
  // 5. REAR BULKHEAD (-X), SERVICE DOORS, RECUPERADORES & CURVED ROOF
  // =========================================================================
  const rearLower = makeBox(0.14, BELT_Y - SKIRT_BOTTOM, WIDTH - 0.06, mats.lowerBody, {
    hull: true,
    hullThickness: 0.015,
  });
  rearLower.position.set(-HALF_LEN + 0.07, (SKIRT_BOTTOM + BELT_Y) / 2, 0);
  permanentExterior.add(rearLower);

  // Subtle vertical rear motor service-door seam lines on outer lower green panel (matching Image 1)
  for (const sz of [-0.42, 0, 0.42]) {
    permanentExterior.add(
      createSolidTechnicalLine(
        [
          new THREE.Vector3(-HALF_LEN - 0.005, SKIRT_BOTTOM + 0.22, sz),
          new THREE.Vector3(-HALF_LEN - 0.005, BELT_Y - 0.04, sz),
        ],
        palette.ink,
        0.55
      )
    );
  }

  // Rear triple-ribbed bumper
  for (let r = 0; r < 3; r++) {
    const rib = makeBox(0.16, 0.042, WIDTH + 0.08, mats.trim, { edgeOpacity: 0.88 });
    rib.position.set(-HALF_LEN - 0.04, SKIRT_BOTTOM + 0.04 + r * 0.05, 0);
    permanentExterior.add(rib);
  }

  // Twin rear cable retriever drums ("recuperadores") mounted on rear face
  for (const rz of [-0.34, 0.34]) {
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.13, 18), mats.trim);
    drum.rotation.z = Math.PI / 2;
    drum.position.set(-HALF_LEN - 0.04, 1.54, rz);
    addInkOutlineHull(drum, { thickness: 0.011 });
    addArchitecturalEdges(drum, 24, palette.ink, 0.86);
    permanentExterior.add(drum);
  }

  // Rear upper wall framed with twin transparent rear windows (showing full-width rear bench)
  const rearUpperSill = makeBox(0.14, WINDOW_SILL_Y - BELT_Y + 0.16, WIDTH - 0.06, mats.upperBody, {
    edgeOpacity: 0.86,
  });
  rearUpperSill.position.set(-HALF_LEN + 0.07, BELT_Y + (WINDOW_SILL_Y - BELT_Y + 0.16) / 2, 0);
  permanentExterior.add(rearUpperSill);

  const rearUpperHeader = makeBox(0.14, 0.22, WIDTH - 0.06, mats.upperBody, { edgeOpacity: 0.86 });
  rearUpperHeader.position.set(-HALF_LEN + 0.07, WINDOW_TOP_Y - 0.06, 0);
  permanentExterior.add(rearUpperHeader);

  for (const pz of [-HALF_W + 0.11, 0, HALF_W - 0.11]) {
    const pillar = makeBox(0.14, 0.62, pz === 0 ? 0.14 : 0.16, mats.upperBody, { edgeOpacity: 0.86 });
    pillar.position.set(-HALF_LEN + 0.07, WINDOW_SILL_Y + 0.43, pz);
    permanentExterior.add(pillar);
  }

  for (const gz of [-0.58, 0.58]) {
    const rearGlass = makeBox(0.025, 0.54, 0.96, mats.glass, { edgeOpacity: 0.65 });
    rearGlass.position.set(-HALF_LEN + 0.07, WINDOW_SILL_Y + 0.43, gz);
    permanentExterior.add(rearGlass);
  }

  // =========================================================================
  // 6. SMOOTH CURVED DOMED ROOF & ROUNDED REAR TAIL PROFILE
  // =========================================================================
  function createCurvedRoofShell(xStart, xEnd, rearTaperStart = -4.95) {
    const len = xEnd - xStart;
    const shape = new THREE.Shape();
    shape.moveTo(-HALF_W, ROOF_EAVE_Y);
    shape.lineTo(HALF_W, ROOF_EAVE_Y);
    shape.lineTo(HALF_W, ROOF_EAVE_Y + 0.12);
    shape.quadraticCurveTo(HALF_W * 0.65, ROOF_CROWN_Y + 0.02, 0, ROOF_CROWN_Y);
    shape.quadraticCurveTo(-HALF_W * 0.65, ROOF_CROWN_Y + 0.02, -HALF_W, ROOF_EAVE_Y + 0.12);
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: len,
      steps: 28,
      bevelEnabled: false,
      curveSegments: 18,
    });
    // ExtrudeGeometry extrudes along +Z; rotate Y by +PI/2 so extrusion runs along +X
    geo.rotateY(Math.PI / 2);
    geo.translate(xStart, 0, 0);

    // Smoothly taper the rear tail roofline downward from rearTaperStart to xStart
    const pos = geo.attributes.position;
    const taperSpan = Math.max(0.01, rearTaperStart - xStart);
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      if (vx < rearTaperStart && vy > ROOF_EAVE_Y) {
        const t = Math.min(1, (rearTaperStart - vx) / taperSpan);
        const dropFactor = 1.0 - 0.72 * (t * t);
        pos.setY(i, ROOF_EAVE_Y + (vy - ROOF_EAVE_Y) * dropFactor);
      }
    }
    geo.computeVertexNormals();

    const mesh = new THREE.Mesh(geo, mats.roof);
    addInkOutlineHull(mesh, { thickness: 0.013 });
    addArchitecturalEdges(mesh, 26, palette.ink, 0.78);
    return mesh;
  }

  // Single seamless curved domed roof with smooth rounded rear tail (-5.68 to +5.58)
  permanentExterior.add(createCurvedRoofShell(-HALF_LEN + 0.02, HALF_LEN - 0.12, -4.90));

  // =========================================================================
  // 7. ROOF POLES ("TROLES / PLUMAS") & RETRIEVERS
  // =========================================================================
  const { group: roofGear, poleTips } = createRoofPolesAssembly(palette);
  permanentExterior.add(roofGear);

  // =========================================================================
  // 8. STATE & INTERACTIVE CONTROLS
  // =========================================================================
  let currentPaletteKey = initialPaletteKey;
  let targetDoorOpen = 0;
  let currentDoorOpen = 0;
  let wheelAngle = 0;

  function setPalette(key) {
    if (!PALETTES[key]) return;
    currentPaletteKey = key;
    applyPaletteToTrackedMaterials(PALETTES[key]);
  }

  function setDoorsOpen(open) {
    targetDoorOpen = open ? 1 : 0;
  }

  function update(dt, { isMoving = false } = {}) {
    // Smooth door hinge animation with clean snap at target
    if (Math.abs(targetDoorOpen - currentDoorOpen) > 0.008) {
      currentDoorOpen += (targetDoorOpen - currentDoorOpen) * Math.min(1, dt * 6.5);
      frontDoor.setOpenAmount(currentDoorOpen);
      rearDoor.setOpenAmount(currentDoorOpen);
    } else if (currentDoorOpen !== targetDoorOpen) {
      currentDoorOpen = targetDoorOpen;
      frontDoor.setOpenAmount(currentDoorOpen);
      rearDoor.setOpenAmount(currentDoorOpen);
    }

    if (isMoving) {
      // ~28 km/h scaled gracefully for architectural inspection
      const speedMetersPerSec = 3.2;
      wheelAngle -= (speedMetersPerSec / WHEEL_RADIUS) * dt;
      for (const wa of wheelAssemblies) {
        wa.spinGroup.rotation.z = wheelAngle;
      }
      // Subtle suspension & pole micro-vibration
      root.position.y = Math.sin(performance.now() * 0.011) * 0.006;
    } else {
      root.position.y += (0 - root.position.y) * Math.min(1, dt * 8);
    }
  }

  // Interactive architectural annotation hotspots (3D anchor points + Valparaíso historical data)
  const hotspots = [
    {
      id: 1,
      title: 'Troles / Plumas (520V CC)',
      anchor: new THREE.Vector3(-3.25, 3.62, 0.27),
      cameraPreset: 'isometric',
      summary:
        'Dos varillas metálicas aisladas sobre la base de resortes captan 520 V de corriente continua desde la catenaria aérea: una conduce la entrada de energía y la otra el retorno.',
    },
    {
      id: 2,
      title: 'Cabina del Chofer',
      anchor: new THREE.Vector3(4.95, 2.05, 0.45),
      cameraPreset: 'cab',
      summary:
        'Puesto frontal sobre piso elevado con volante de gran diámetro, acelerador conectado al sistema de contactores trasero y freno neumático de aire comprimido.',
    },
    {
      id: 3,
      title: 'Motor Eléctrico G.E. 43 CX',
      anchor: new THREE.Vector3(-5.25, 1.05, 0.35),
      cameraPreset: 'motor',
      summary:
        'Motor de tracción General Electric 43 CX y banco de contactores alojados en el voladizo trasero bajo la línea de ventanas, detrás de la banqueta corrida del fondo.',
    },
    {
      id: 4,
      title: 'Puertas Plegables y Peldaños',
      anchor: new THREE.Vector3(4.31, 1.32, 1.32),
      cameraPreset: 'side',
      summary:
        'Puertas plegables de cuatro hojas con doble peldaño empotrado para subir y bajar al piso elevado de la cabina, más ventanas superiores "standee" para pasajeros de pie.',
    },
    {
      id: 5,
      title: 'Tensores y Recuperadores',
      anchor: new THREE.Vector3(-5.78, 1.55, 0.34),
      cameraPreset: 'motor',
      summary:
        'Carretes rebobinadores traseros que mantienen tensas las cuerdas aisladas de las plumas y las recogen automáticamente si las zapatas pierden contacto con la catenaria.',
    },
  ];

  return {
    group: root,
    poleTips,
    hotspots,
    getPalette: () => currentPaletteKey,
    getDoorOpenAmount: () => currentDoorOpen,
    setPalette,
    setDoorsOpen,
    update,
  };
}
