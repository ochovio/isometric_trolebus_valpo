import * as THREE from 'three';
import {
  createWatercolorMaterial,
  createDashedTechnicalLine,
  createSolidTechnicalLine,
  addArchitecturalEdges,
} from './shaders.js';

function createSoftShadowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.clearRect(0, 0, 512, 256);

  // Soft watercolor wash shadow beneath chassis
  const grad = ctx.createRadialGradient(256, 128, 30, 256, 128, 225);
  grad.addColorStop(0, 'rgba(30, 36, 32, 0.26)');
  grad.addColorStop(0.55, 'rgba(42, 48, 43, 0.15)');
  grad.addColorStop(0.85, 'rgba(60, 68, 62, 0.05)');
  grad.addColorStop(1, 'rgba(60, 68, 62, 0.0)');

  ctx.save();
  ctx.scale(1.0, 0.45);
  ctx.translate(0, 155);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);
  ctx.restore();

  // Subtle architectural pen hatch marks under tires
  ctx.strokeStyle = 'rgba(30, 36, 32, 0.20)';
  ctx.lineWidth = 1.2;
  for (let i = 64; i < 448; i += 9) {
    ctx.beginPath();
    ctx.moveTo(i, 140);
    ctx.lineTo(i - 18, 162);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates an organic, non-uniform architectural pen-and-ink cobblestone texture
 * on a transparent canvas so the archival paper shows through cleanly.
 */
function createCobblestoneTexture() {
  const W = 1024;
  const H = 512;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  ctx.clearRect(0, 0, W, H);

  // Deterministic PRNG for reproducible architectural inkwork
  let seed = 185307;
  function rand() {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  }

  const curbH = 26;
  const streetTop = curbH + 2;
  const streetH = H - (curbH + 2) * 2;

  // Generate 13 rows with organic ±20% variable row heights normalized to streetH
  const rowCount = 13;
  const rawHeights = Array.from({ length: rowCount }, () => 0.8 + rand() * 0.4);
  const sumH = rawHeights.reduce((a, b) => a + b, 0);
  const rowHeights = rawHeights.map((h) => (h / sumH) * streetH);

  // Pre-build stone geometry spec so stones straddling x=0/W render identically on both sides
  function makeStoneSpec(x, y, w, h, isCurb = false) {
    const padX = (isCurb ? 2.5 : 2.2) + rand() * 2.6;
    const padY = (isCurb ? 2.0 : 1.8) + rand() * 2.2;
    const rw = Math.max(10, w - padX * 2);
    const rh = Math.max(9, h - padY * 2);
    const offsetY = isCurb ? (rand() - 0.5) * 1.2 : (rand() - 0.5) * 3.8;
    const tilt = isCurb ? (rand() - 0.5) * 0.015 : (rand() - 0.5) * 0.075;

    // Asymmetric hand-drawn polygon corner offsets (8 control points around perimeter)
    const jitter = () => (rand() - 0.5) * (isCurb ? 2.2 : 3.8);
    const pts = [
      { x: -rw * 0.44 + jitter(), y: -rh * 0.46 + jitter() },
      { x: 0 + jitter() * 0.6, y: -rh * 0.48 + jitter() * 0.5 },
      { x: rw * 0.45 + jitter(), y: -rh * 0.45 + jitter() },
      { x: rw * 0.48 + jitter() * 0.5, y: 0 + jitter() * 0.6 },
      { x: rw * 0.44 + jitter(), y: rh * 0.46 + jitter() },
      { x: 0 + jitter() * 0.6, y: rh * 0.48 + jitter() * 0.5 },
      { x: -rw * 0.45 + jitter(), y: rh * 0.45 + jitter() },
      { x: -rw * 0.48 + jitter() * 0.5, y: 0 + jitter() * 0.6 },
    ];

    const hasWash = rand() > 0.55;
    const washAlpha = 0.09 + rand() * 0.13;
    const inkAlpha = 0.48 + rand() * 0.30;
    const lineWidth = 0.95 + rand() * 0.85;
    const openEdge = !isCurb && rand() > 0.72 ? Math.floor(rand() * 4) : -1;
    const hasMortarShade = rand() > 0.30;
    const hasCrack = rand() > 0.62;
    const crack = hasCrack
      ? {
          x1: (rand() - 0.5) * rw * 0.45,
          y1: (rand() - 0.5) * rh * 0.4,
          x2: (rand() - 0.5) * rw * 0.45,
          y2: (rand() - 0.5) * rh * 0.4,
        }
      : null;

    const dots = [];
    const dotCount = Math.floor(rand() * 3);
    for (let d = 0; d < dotCount; d++) {
      dots.push({
        x: (rand() - 0.5) * rw * 0.65,
        y: (rand() - 0.5) * rh * 0.6,
      });
    }

    return {
      cx: x + w * 0.5,
      cy: y + h * 0.5 + offsetY,
      rw,
      rh,
      tilt,
      pts,
      hasWash,
      washAlpha,
      inkAlpha,
      lineWidth,
      openEdge,
      hasMortarShade,
      crack,
      dots,
    };
  }

  function drawStoneSpec(spec, shiftX = 0) {
    ctx.save();
    ctx.translate(spec.cx + shiftX, spec.cy);
    ctx.rotate(spec.tilt);

    function tracePerimeter(ox = 0, oy = 0) {
      const p = spec.pts;
      ctx.beginPath();
      const mid0 = { x: (p[7].x + p[0].x) * 0.5 + ox, y: (p[7].y + p[0].y) * 0.5 + oy };
      ctx.moveTo(mid0.x, mid0.y);
      for (let i = 0; i < p.length; i++) {
        const next = p[(i + 1) % p.length];
        const mx = (p[i].x + next.x) * 0.5 + ox;
        const my = (p[i].y + next.y) * 0.5 + oy;
        ctx.quadraticCurveTo(p[i].x + ox, p[i].y + oy, mx, my);
      }
      ctx.closePath();
    }

    // Subtle mortar shadow accent under lower-left edge
    if (spec.hasMortarShade) {
      tracePerimeter(-1.5, 1.8);
      ctx.fillStyle = 'rgba(54, 60, 55, 0.16)';
      ctx.fill();
    }

    // Light watercolor wash only on a subset of stones; others remain transparent paper-white
    if (spec.hasWash) {
      tracePerimeter(0, 0);
      ctx.fillStyle = `rgba(205, 200, 190, ${spec.washAlpha.toFixed(3)})`;
      ctx.fill();
    }

    // Soft graphite-sepia hand-drawn outline (with occasional broken sketchy edge)
    ctx.lineWidth = spec.lineWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = `rgba(54, 60, 55, ${spec.inkAlpha.toFixed(3)})`;

    if (spec.openEdge === -1) {
      tracePerimeter(0, 0);
      ctx.stroke();
    } else {
      const p = spec.pts;
      for (let seg = 0; seg < 4; seg++) {
        if (seg === spec.openEdge) continue;
        const i0 = seg * 2;
        const i1 = i0 + 1;
        const i2 = (i0 + 2) % p.length;
        const prev = p[(i0 + p.length - 1) % p.length];
        const next = p[(i2 + 1) % p.length];
        ctx.beginPath();
        ctx.moveTo((prev.x + p[i0].x) * 0.5, (prev.y + p[i0].y) * 0.5);
        ctx.quadraticCurveTo(p[i0].x, p[i0].y, (p[i0].x + p[i1].x) * 0.5, (p[i0].y + p[i1].y) * 0.5);
        ctx.quadraticCurveTo(p[i1].x, p[i1].y, (p[i1].x + p[i2].x) * 0.5, (p[i1].y + p[i2].y) * 0.5);
        ctx.quadraticCurveTo(p[i2].x, p[i2].y, (p[i2].x + next.x) * 0.5, (p[i2].y + next.y) * 0.5);
        ctx.stroke();
      }
    }

    // Subtle interior crack & stipple dots
    if (spec.crack) {
      ctx.beginPath();
      ctx.moveTo(spec.crack.x1, spec.crack.y1);
      ctx.lineTo(spec.crack.x2, spec.crack.y2);
      ctx.lineWidth = 0.7;
      ctx.strokeStyle = 'rgba(54, 60, 55, 0.34)';
      ctx.stroke();
    }

    if (spec.dots.length > 0) {
      ctx.fillStyle = 'rgba(54, 60, 55, 0.35)';
      for (const dot of spec.dots) {
        ctx.fillRect(dot.x, dot.y, 1.2, 1.2);
      }
    }

    ctx.restore();
  }

  function partitionRowWidths(minW, maxW) {
    const widths = [];
    let rem = W;
    while (rem > maxW * 1.45) {
      const w = minW + rand() * (maxW - minW);
      widths.push(w);
      rem -= w;
    }
    if (rem > maxW) {
      const half = rem * (0.42 + rand() * 0.16);
      widths.push(half, rem - half);
    } else {
      widths.push(rem);
    }
    return widths;
  }

  function drawWrappedRow(y, h, minW, maxW, isCurb = false) {
    const widths = partitionRowWidths(minW, maxW);
    const phase = rand() * W;
    let x = phase;
    for (const w of widths) {
      const wrappedX = x % W;
      const spec = makeStoneSpec(wrappedX, y, w, h, isCurb);
      drawStoneSpec(spec, 0);
      if (wrappedX + w > W) {
        drawStoneSpec(spec, -W);
      }
      if (wrappedX < 14) {
        drawStoneSpec(spec, W);
      }
      x += w;
    }
  }

  // Draw irregular cobblestone rows
  let curY = streetTop;
  for (let r = 0; r < rowCount; r++) {
    drawWrappedRow(curY, rowHeights[r], 42, 94, false);
    curY += rowHeights[r];
  }

  // Variable-length curbstones ("soleras") along top and bottom borders + faint ink curb lines
  drawWrappedRow(2, curbH - 2, 90, 175, true);
  drawWrappedRow(H - curbH, curbH - 2, 90, 175, true);

  for (const lineY of [curbH + 1, H - curbH - 1]) {
    ctx.beginPath();
    ctx.moveTo(0, lineY);
    ctx.lineTo(W, lineY);
    ctx.lineWidth = 1.1;
    ctx.strokeStyle = 'rgba(54, 60, 55, 0.32)';
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

const COBBLESTONE_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const COBBLESTONE_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uRepeatX;
  uniform float uScroll;
  uniform float uOpacity;
  varying vec2 vUv;

  void main() {
    vec2 uv = vec2(vUv.x * uRepeatX + uScroll, vUv.y);
    vec4 tex = texture2D(uMap, uv);

    // Graceful architectural vignette fade into paper at both street ends & subtle curb softness
    float fadeX = smoothstep(0.0, 0.22, vUv.x) * smoothstep(1.0, 0.78, vUv.x);
    float fadeY = smoothstep(0.0, 0.025, vUv.y) * smoothstep(1.0, 0.975, vUv.y);
    float alpha = tex.a * fadeX * fadeY * uOpacity;

    gl_FragColor = vec4(tex.rgb, alpha);
  }
`;

export function buildEnvironment(poleTips = [], initialInk = '#1e2420') {
  const root = new THREE.Group();
  root.name = 'DraftingEnvironment';

  const LOOP_SPAN = 44.0;
  const LOOP_MIN_X = -22.0;
  const LOOP_MAX_X = 22.0;
  const TRAVEL_SPEED = 3.2;

  // =========================================================================
  // 1. ARCHITECTURAL COBBLESTONE STREET (width = 5.10 m = 2 x trolley width)
  // =========================================================================
  const ROAD_LENGTH = 30.0;
  const ROAD_WIDTH = 5.10; // Double the 2.55 m vehicle width
  const TILE_METERS = 6.0;
  const REPEAT_X = ROAD_LENGTH / TILE_METERS; // 5.0

  const cobbleTex = createCobblestoneTexture();
  const cobbleMaterial = new THREE.ShaderMaterial({
    vertexShader: COBBLESTONE_VERTEX_SHADER,
    fragmentShader: COBBLESTONE_FRAGMENT_SHADER,
    uniforms: {
      uMap: { value: cobbleTex },
      uRepeatX: { value: REPEAT_X },
      uScroll: { value: 0.0 },
      uOpacity: { value: 0.65 }, // 35% transparency for delicate sketch integration
    },
    transparent: true,
    depthWrite: false,
  });

  const roadMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(ROAD_LENGTH, ROAD_WIDTH),
    cobbleMaterial
  );
  roadMesh.rotation.x = -Math.PI / 2;
  roadMesh.position.set(0, 0.002, 0);
  roadMesh.renderOrder = 0;
  root.add(roadMesh);

  // =========================================================================
  // 2. PAPER WATERCOLOR CONTACT SHADOW OVER COBBLESTONES
  // =========================================================================
  const shadowTex = createSoftShadowTexture();
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(13.6, 5.2),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.92,
    })
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.set(0, 0.012, 0.15);
  shadowPlane.renderOrder = 1;
  root.add(shadowPlane);

  // =========================================================================
  // 3. OVERHEAD 520V DC CATENARY SYSTEM (DOUBLED POLE & SPACER INTERVALS)
  // =========================================================================
  const catenaryGroup = new THREE.Group();
  root.add(catenaryGroup);

  const wireY = poleTips.length > 0 ? poleTips[0].y + 0.03 : 5.66;
  const wireZPositions = poleTips.length >= 2 ? [poleTips[0].z, poleTips[1].z] : [-0.27, 0.27];

  // Twin parallel overhead contact wires (520V + and -) spanning full 44 m loop
  for (const wz of wireZPositions) {
    catenaryGroup.add(
      createSolidTechnicalLine(
        [new THREE.Vector3(LOOP_MIN_X, wireY, wz), new THREE.Vector3(LOOP_MAX_X, wireY, wz)],
        initialInk,
        0.74
      )
    );
  }

  // Span suspension cross-wires & heritage Valparaíso utility poles (movable groups)
  const poleMat = createWatercolorMaterial({
    color: '#6e7670',
    deepColor: '#3f4641',
    lightColor: '#98a19a',
    inkColor: initialInk,
    opacity: 0.85,
    transparent: true,
    paletteRole: 'motor',
  });

  function createCatenaryPostGroup(baseX) {
    const postGroup = new THREE.Group();
    postGroup.position.x = baseX;

    // Slender street-side mast just outside the -2.55 m curbstone edge
    const mast = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.085, wireY + 0.85, 8),
      poleMat
    );
    mast.position.set(0, (wireY + 0.85) / 2, -3.05);
    addArchitecturalEdges(mast, 28, initialInk, 0.65);
    postGroup.add(mast);

    // Overhead span cable with slight natural catenary sag
    const spanPts = [
      new THREE.Vector3(0, wireY + 0.55, -3.05),
      new THREE.Vector3(0, wireY + 0.22, -1.5),
      new THREE.Vector3(0, wireY + 0.14, 0),
      new THREE.Vector3(0, wireY + 0.35, 3.05),
    ];
    postGroup.add(
      createDashedTechnicalLine(spanPts, initialInk, 0.42, { dashSize: 0.18, gapSize: 0.08 })
    );

    // Insulated dropper hangers clipping onto twin contact wires
    for (const wz of wireZPositions) {
      postGroup.add(
        createSolidTechnicalLine(
          [new THREE.Vector3(0, wireY + 0.16, wz), new THREE.Vector3(0, wireY, wz)],
          initialInk,
          0.75
        )
      );
    }

    // Cross-insulator bar resting on the contact wires
    const crossBar = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.06, 0.66), poleMat);
    crossBar.position.set(0, wireY + 0.03, 0);
    addArchitecturalEdges(crossBar, 24, initialInk, 0.72);
    postGroup.add(crossBar);

    catenaryGroup.add(postGroup);
    return { group: postGroup, baseX };
  }

  // Doubled pole spacing: 22.0 m between poles (2 posts across 44.0 m loop)
  const postAssemblies = [-16.0, 6.0].map((px) => createCatenaryPostGroup(px));

  // Doubled spacer-bar spacing: 5.5 m between intermediate separators (was 2.75 m)
  const movingWireMarkers = [];
  for (let i = 0; i < 8; i++) {
    // Skip positions occupied by the two pole cross-bars (i = 0 -> -16.0, i = 4 -> +6.0)
    if (i === 0 || i === 4) continue;
    const baseX = -16.0 + i * 5.5;
    const marker = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.05, 0.64), poleMat);
    marker.position.set(baseX, wireY + 0.025, 0);
    addArchitecturalEdges(marker, 24, initialInk, 0.68);
    catenaryGroup.add(marker);
    movingWireMarkers.push({ mesh: marker, baseX });
  }

  // Delicate electric contact spark sprites at the two trolley shoe tips
  const sparkGroup = new THREE.Group();
  catenaryGroup.add(sparkGroup);
  const sparkMat = new THREE.MeshBasicMaterial({
    color: '#6fb6e8',
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
  });
  const sparks = wireZPositions.map((wz, idx) => {
    const tipX = poleTips[idx] ? poleTips[idx].x : -7.4;
    const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 0), sparkMat);
    s.position.set(tipX, wireY - 0.02, wz);
    sparkGroup.add(s);
    return s;
  });

  let motionOffset = 0;

  function wrapInLoop(x) {
    let nx = (x - motionOffset - LOOP_MIN_X) % LOOP_SPAN;
    if (nx < 0) nx += LOOP_SPAN;
    return nx + LOOP_MIN_X;
  }

  return {
    group: root,
    postAssemblies,
    cobbleMaterial,
    setCatenaryVisible(visible) {
      catenaryGroup.visible = visible;
    },
    update(dt, { isMoving = false } = {}) {
      if (!isMoving) {
        sparkMat.opacity = 0.0;
        return;
      }

      motionOffset = (motionOffset + dt * TRAVEL_SPEED) % LOOP_SPAN;

      // Scroll cobblestone road rearward (-X) at exact vehicle speed (3.2 m/s)
      cobbleMaterial.uniforms.uScroll.value =
        (cobbleMaterial.uniforms.uScroll.value + (dt * TRAVEL_SPEED) / TILE_METERS) % 1.0;

      // Move catenary utility poles + span cables + hangers continuously in lockstep
      for (const p of postAssemblies) {
        p.group.position.x = wrapInLoop(p.baseX);
      }

      // Scroll intermediate overhead insulator bars rearward
      for (const m of movingWireMarkers) {
        m.mesh.position.x = wrapInLoop(m.baseX);
      }

      // Occasional delicate electric contact flicker at trolley shoe tips
      const flicker = Math.sin(performance.now() * 0.037) * Math.cos(performance.now() * 0.071);
      if (flicker > 0.72) {
        sparkMat.opacity = (flicker - 0.72) * 2.6;
        for (const s of sparks) {
          s.rotation.z += dt * 18;
          s.scale.setScalar(0.8 + flicker * 0.55);
        }
      } else {
        sparkMat.opacity = 0.0;
      }
    },
  };
}
