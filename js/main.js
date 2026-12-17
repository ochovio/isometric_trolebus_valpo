import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { PALETTES, updateSketchUniforms } from './shaders.js';
import { buildTrolleyModel } from './trolleyModel.js';
import { buildEnvironment } from './environment.js';
import { buildValpoCity } from './valpoCity.js';
import { TRANSLATIONS, SUPPORTED_LANGS } from './i18n.js';

const CAMERA_PRESETS = {
  isometric: {
    pos: new THREE.Vector3(19.0, 14.5, 18.5),
    target: new THREE.Vector3(-2.65, 3.15, 0.0),
    zoom: 0.78,
  },
  side: {
    pos: new THREE.Vector3(-0.6, 2.5, 24.0),
    target: new THREE.Vector3(-0.6, 2.3, 0.0),
    zoom: 0.96,
  },
  cab: {
    pos: new THREE.Vector3(13.5, 7.6, 10.8),
    target: new THREE.Vector3(4.35, 1.45, -0.1),
    zoom: 2.05,
  },
  motor: {
    pos: new THREE.Vector3(-12.8, 8.2, 11.4),
    target: new THREE.Vector3(-4.55, 1.4, -0.05),
    zoom: 2.0,
  },
};

function init() {
  const canvas = document.getElementById('scene-canvas');
  const paperStage = document.getElementById('paper-stage');
  const calloutsLayer = document.getElementById('callouts-layer');
  const calloutCard = document.getElementById('callout-card');
  const calloutCardNum = document.getElementById('callout-card-num');
  const calloutCardTitle = document.getElementById('callout-card-title');
  const calloutCardBody = document.getElementById('callout-card-body');
  const calloutCardClose = document.getElementById('callout-card-close');

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    preserveDrawingBuffer: true,
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();

  const frustumSize = 10.6;
  const aspect = window.innerWidth / window.innerHeight;
  const camera = new THREE.OrthographicCamera(
    (-frustumSize * aspect) / 2,
    (frustumSize * aspect) / 2,
    frustumSize / 2,
    -frustumSize / 2,
    0.1,
    260
  );

  camera.position.copy(CAMERA_PRESETS.side.pos);
  camera.zoom = CAMERA_PRESETS.side.zoom;
  camera.updateProjectionMatrix();

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.copy(CAMERA_PRESETS.side.target);
  controls.enableDamping = true;
  controls.dampingFactor = 0.075;
  controls.minZoom = 0.42;
  controls.maxZoom = 3.1;
  controls.maxPolarAngle = Math.PI * 0.485;
  controls.minPolarAngle = 0.05;
  controls.update();

  // Build model & architectural drafting environment
  const trolley = buildTrolleyModel('classicGreen', { initialDoorsOpen: true });
  scene.add(trolley.group);

  const env = buildEnvironment(trolley.poleTips, PALETTES.classicGreen.ink);
  scene.add(env.group);

  const cityLocationBadge = document.getElementById('city-location-badge');
  const cityLocationText = document.getElementById('city-location-text');
  const valpoCity = buildValpoCity('classicGreen', {
    onLocationChange: (label) => {
      if (cityLocationText) cityLocationText.textContent = label;
    },
  });
  scene.add(valpoCity.group);

  // State
  const state = {
    lang: 'es',
    plateCollapsed: true,
    isMoving: false,
    pendingMotion: false,
    doorsOpen: true,
    catenaryVisible: true,
    cityVisible: true,
    notesVisible: false,
    activeHotspotId: null,
    activePreset: 'side',
  };

  // Smooth camera transition controller
  let transition = null;
  let zoomTransition = null;
  const zoomReadout = document.getElementById('zoom-readout');
  let lastZoomPercent = -1;

  function syncZoomReadout() {
    const pct = Math.round((camera.zoom / CAMERA_PRESETS.isometric.zoom) * 100);
    if (pct !== lastZoomPercent) {
      lastZoomPercent = pct;
      zoomReadout.textContent = `${pct}%`;
    }
  }
  syncZoomReadout();

  function flyTo(pos, target, zoom, presetName = null) {
    zoomTransition = null;
    transition = {
      targetPos: pos.clone(),
      targetLook: target.clone(),
      targetZoom: zoom,
    };
    if (presetName) {
      state.activePreset = presetName;
      document.querySelectorAll('[data-camera]').forEach((btn) => {
        btn.classList.toggle('is-active', btn.dataset.camera === presetName);
      });
    }
  }

  function flyToPreset(presetName) {
    const preset = CAMERA_PRESETS[presetName];
    if (!preset) return;
    flyTo(preset.pos, preset.target, preset.zoom, presetName);
  }

  function stepZoom(factor) {
    const base = zoomTransition ?? (transition ? transition.targetZoom : camera.zoom);
    const clamped = Math.min(controls.maxZoom, Math.max(controls.minZoom, base * factor));
    if (transition) {
      transition.targetZoom = clamped;
    } else {
      zoomTransition = clamped;
    }
  }

  // Cancel scripted camera transitions as soon as user interacts directly
  controls.addEventListener('start', () => {
    transition = null;
    zoomTransition = null;
  });

  // =========================================================================
  // CALLOUT PINS & DETAIL CARD
  // =========================================================================
  const pinElements = new Map();

  function getLocalizedHotspot(hotspot) {
    const dict = TRANSLATIONS[state.lang] || TRANSLATIONS.es;
    const entry = dict.hotspots?.[hotspot.id];
    return {
      title: entry?.title || hotspot.title,
      summary: entry?.summary || hotspot.summary,
    };
  }

  function openHotspot(hotspot) {
    const loc = getLocalizedHotspot(hotspot);
    state.activeHotspotId = hotspot.id;
    calloutCardNum.textContent = String(hotspot.id);
    calloutCardTitle.textContent = loc.title;
    calloutCardBody.textContent = loc.summary;
    calloutCard.hidden = false;

    pinElements.forEach((el, id) => {
      el.classList.toggle('is-active', id === hotspot.id);
    });

    if (hotspot.cameraPreset) {
      flyToPreset(hotspot.cameraPreset);
    }
  }

  function closeHotspot() {
    state.activeHotspotId = null;
    calloutCard.hidden = true;
    pinElements.forEach((el) => el.classList.remove('is-active'));
  }

  calloutCardClose.addEventListener('click', closeHotspot);

  for (const hotspot of trolley.hotspots) {
    const pin = document.createElement('button');
    pin.type = 'button';
    pin.className = 'callout-pin';
    pin.textContent = String(hotspot.id);
    pin.title = hotspot.title;
    pin.setAttribute('aria-label', `${hotspot.id}. ${hotspot.title}`);
    pin.addEventListener('click', (e) => {
      e.stopPropagation();
      if (state.activeHotspotId === hotspot.id) {
        closeHotspot();
      } else {
        openHotspot(hotspot);
      }
    });
    calloutsLayer.appendChild(pin);
    pinElements.set(hotspot.id, pin);
  }

  const projVec = new THREE.Vector3();
  function updateCalloutPositions() {
    calloutsLayer.style.display = state.notesVisible ? 'block' : 'none';
    if (!state.notesVisible) return;

    const w = window.innerWidth;
    const h = window.innerHeight;
    for (const hotspot of trolley.hotspots) {
      const pin = pinElements.get(hotspot.id);
      if (!pin) continue;
      projVec.copy(hotspot.anchor);
      projVec.y += trolley.group.position.y;
      projVec.project(camera);

      const x = (projVec.x * 0.5 + 0.5) * w;
      const y = (-projVec.y * 0.5 + 0.5) * h;
      const onScreen = x > 24 && x < w - 24 && y > 24 && y < h - 80 && projVec.z >= -1 && projVec.z <= 1;
      pin.style.display = onScreen ? 'grid' : 'none';
      pin.style.left = `${x.toFixed(1)}px`;
      pin.style.top = `${y.toFixed(1)}px`;
    }
  }

  // =========================================================================
  // UI TOOLBAR WIRING
  // =========================================================================
  document.querySelectorAll('[data-camera]').forEach((btn) => {
    btn.addEventListener('click', () => {
      flyToPreset(btn.dataset.camera);
    });
  });

  const titlePlate = document.getElementById('title-plate');
  const btnPlateToggle = document.getElementById('btn-plate-toggle');
  const plateHistory = document.getElementById('plate-history');
  const plateCredits = document.getElementById('plate-credits');
  const btnZoomIn = document.getElementById('btn-zoom-in');
  const btnZoomOut = document.getElementById('btn-zoom-out');
  const langSwitcher = document.querySelector('.lang-switcher');

  function syncPlateToggleAria() {
    const dict = TRANSLATIONS[state.lang] || TRANSLATIONS.es;
    const label = state.plateCollapsed ? dict.expandLabel : dict.collapseLabel;
    btnPlateToggle.setAttribute('aria-expanded', String(!state.plateCollapsed));
    btnPlateToggle.setAttribute('aria-label', label);
    btnPlateToggle.title = label;
  }

  function setPlateCollapsed(collapsed) {
    state.plateCollapsed = Boolean(collapsed);
    titlePlate.classList.toggle('is-collapsed', state.plateCollapsed);
    syncPlateToggleAria();
  }

  btnPlateToggle.addEventListener('click', () => {
    setPlateCollapsed(!state.plateCollapsed);
  });

  function resolveKey(obj, path) {
    return path.split('.').reduce((acc, k) => (acc && acc[k] !== undefined ? acc[k] : null), obj);
  }

  function applyLanguage(lang) {
    const nextLang = SUPPORTED_LANGS.includes(lang) ? lang : 'es';
    state.lang = nextLang;
    try {
      localStorage.setItem('trolley_lang', nextLang);
    } catch {
      // Ignore storage failures in restricted contexts
    }

    const dict = TRANSLATIONS[nextLang];
    document.documentElement.lang = dict.htmlLang;
    document.title = dict.pageTitle;

    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const val = resolveKey(dict, el.dataset.i18n);
      if (typeof val === 'string') {
        el.textContent = val;
      }
    });

    plateHistory.innerHTML = dict.historyHtml;
    plateCredits.innerHTML = dict.creditsHtml;
    langSwitcher.setAttribute('aria-label', dict.langGroupLabel);
    btnZoomOut.title = dict.zoom.out;
    btnZoomOut.setAttribute('aria-label', dict.zoom.out);
    btnZoomIn.title = dict.zoom.in;
    btnZoomIn.setAttribute('aria-label', dict.zoom.in);
    calloutCardClose.setAttribute('aria-label', dict.closeNote);
    syncPlateToggleAria();

    for (const hotspot of trolley.hotspots) {
      const pin = pinElements.get(hotspot.id);
      if (!pin) continue;
      const loc = getLocalizedHotspot(hotspot);
      pin.title = loc.title;
      pin.setAttribute('aria-label', `${hotspot.id}. ${loc.title}`);
    }

    if (state.activeHotspotId !== null) {
      const active = trolley.hotspots.find((h) => h.id === state.activeHotspotId);
      if (active) {
        const loc = getLocalizedHotspot(active);
        calloutCardTitle.textContent = loc.title;
        calloutCardBody.textContent = loc.summary;
      }
    }

    document.querySelectorAll('.lang-btn[data-lang]').forEach((btn) => {
      const active = btn.dataset.lang === nextLang;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
  }

  document.querySelectorAll('.lang-btn[data-lang]').forEach((btn) => {
    btn.addEventListener('click', () => {
      applyLanguage(btn.dataset.lang);
    });
  });

  // Default collapsed on initial visit (both desktop and mobile)
  setPlateCollapsed(true);
  let savedLang = 'es';
  try {
    savedLang = localStorage.getItem('trolley_lang') || 'es';
  } catch {
    savedLang = 'es';
  }
  applyLanguage(savedLang);

  btnZoomIn.addEventListener('click', () => {
    stepZoom(1.22);
  });

  btnZoomOut.addEventListener('click', () => {
    stepZoom(1 / 1.22);
  });

  document.querySelectorAll('[data-palette]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.palette;
      trolley.setPalette(key);
      valpoCity.setPalette(key);
      const pal = PALETTES[key];
      if (pal) {
        paperStage.style.background = `radial-gradient(circle at 50% 45%, #fcfbf7 0%, ${pal.paperBg} 64%, #efeae0 100%)`;
      }
      document.querySelectorAll('[data-palette]').forEach((b) => {
        b.classList.toggle('is-active', b === btn);
      });
    });
  });

  const btnDoors = document.getElementById('btn-doors');
  const btnMotion = document.getElementById('btn-motion');

  btnDoors.addEventListener('click', () => {
    state.doorsOpen = !state.doorsOpen;
    if (state.doorsOpen && (state.isMoving || state.pendingMotion)) {
      state.isMoving = false;
      state.pendingMotion = false;
      btnMotion.classList.remove('is-active');
      btnMotion.setAttribute('aria-pressed', 'false');
    }
    trolley.setDoorsOpen(state.doorsOpen);
    btnDoors.classList.toggle('is-active', state.doorsOpen);
    btnDoors.setAttribute('aria-pressed', String(state.doorsOpen));
  });

  btnMotion.addEventListener('click', () => {
    if (state.isMoving || state.pendingMotion) {
      state.isMoving = false;
      state.pendingMotion = false;
      btnMotion.classList.remove('is-active');
      btnMotion.setAttribute('aria-pressed', 'false');
      return;
    }

    btnMotion.classList.add('is-active');
    btnMotion.setAttribute('aria-pressed', 'true');

    // Safety interlock: always close doors completely before moving
    if (state.doorsOpen || trolley.getDoorOpenAmount() > 0.01) {
      state.doorsOpen = false;
      trolley.setDoorsOpen(false);
      btnDoors.classList.remove('is-active');
      btnDoors.setAttribute('aria-pressed', 'false');
      state.pendingMotion = true;
      state.isMoving = false;
    } else {
      state.pendingMotion = false;
      state.isMoving = true;
    }
  });

  const btnCatenary = document.getElementById('btn-catenary');
  btnCatenary.addEventListener('click', () => {
    state.catenaryVisible = !state.catenaryVisible;
    env.setCatenaryVisible(state.catenaryVisible);
    btnCatenary.classList.toggle('is-active', state.catenaryVisible);
    btnCatenary.setAttribute('aria-pressed', String(state.catenaryVisible));
  });

  const btnCity = document.getElementById('btn-city');
  btnCity.addEventListener('click', () => {
    state.cityVisible = !state.cityVisible;
    valpoCity.setVisible(state.cityVisible);
    if (cityLocationBadge) cityLocationBadge.hidden = !state.cityVisible;
    btnCity.classList.toggle('is-active', state.cityVisible);
    btnCity.setAttribute('aria-pressed', String(state.cityVisible));
  });

  const btnNotes = document.getElementById('btn-notes');
  btnNotes.addEventListener('click', () => {
    state.notesVisible = !state.notesVisible;
    if (!state.notesVisible) closeHotspot();
    btnNotes.classList.toggle('is-active', state.notesVisible);
    btnNotes.setAttribute('aria-pressed', String(state.notesVisible));
  });

  // Settings popover
  const btnSettings = document.getElementById('btn-settings');
  const settingsPopover = document.getElementById('settings-popover');
  btnSettings.addEventListener('click', (e) => {
    e.stopPropagation();
    const open = settingsPopover.hidden;
    settingsPopover.hidden = !open;
    btnSettings.classList.toggle('is-active', open);
    btnSettings.setAttribute('aria-expanded', String(open));
  });

  document.addEventListener('click', (e) => {
    if (!settingsPopover.hidden && !settingsPopover.contains(e.target) && e.target !== btnSettings) {
      settingsPopover.hidden = true;
      btnSettings.classList.remove('is-active');
      btnSettings.setAttribute('aria-expanded', 'false');
    }
  });

  document.getElementById('slider-watercolor').addEventListener('input', (e) => {
    const val = parseFloat(e.target.value);
    updateSketchUniforms({ watercolorStrength: val });
    valpoCity.updateUniforms({ watercolorStrength: val });
  });

  document.getElementById('slider-ink').addEventListener('input', (e) => {
    const val = parseFloat(e.target.value);
    updateSketchUniforms({ inkStrength: val });
    valpoCity.updateUniforms({ inkStrength: val });
  });

  document.getElementById('slider-hatch').addEventListener('input', (e) => {
    const val = parseFloat(e.target.value);
    updateSketchUniforms({ hatchStrength: val });
    valpoCity.updateUniforms({ hatchStrength: val });
  });

  // Export PNG composited on archival paper background
  document.getElementById('btn-export').addEventListener('click', () => {
    renderer.render(scene, camera);
    const outCanvas = document.createElement('canvas');
    outCanvas.width = canvas.width;
    outCanvas.height = canvas.height;
    const ctx = outCanvas.getContext('2d');
    const pal = PALETTES[trolley.getPalette()] || PALETTES.classicGreen;
    ctx.fillStyle = pal.paperBg;
    ctx.fillRect(0, 0, outCanvas.width, outCanvas.height);
    ctx.drawImage(canvas, 0, 0);

    const link = document.createElement('a');
    link.download = `trolebus-valparaiso-814-${trolley.getPalette()}.png`;
    link.href = outCanvas.toDataURL('image/png');
    link.click();
  });

  // Keyboard shortcuts
  window.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT') return;
    if (e.key === '+' || e.key === '=') stepZoom(1.22);
    if (e.key === '-' || e.key === '_') stepZoom(1 / 1.22);
    if (e.key.toLowerCase() === 'd') btnDoors.click();
    if (e.key.toLowerCase() === 'r') flyToPreset('isometric');
    if (e.code === 'Space') {
      e.preventDefault();
      btnMotion.click();
    }
    if (e.key === 'Escape') {
      closeHotspot();
      settingsPopover.hidden = true;
    }
  });

  // Resize handling
  function onResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const asp = w / h;
    camera.left = (-frustumSize * asp) / 2;
    camera.right = (frustumSize * asp) / 2;
    camera.top = frustumSize / 2;
    camera.bottom = -frustumSize / 2;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  }
  window.addEventListener('resize', onResize);
  onResize();

  // Render loop
  let prevTime = performance.now();
  function animate(now) {
    requestAnimationFrame(animate);
    const dt = Math.min((now - prevTime) / 1000, 0.05);
    prevTime = now;

    if (transition) {
      const k = Math.min(1, dt * 6.0);
      camera.position.lerp(transition.targetPos, k);
      controls.target.lerp(transition.targetLook, k);
      camera.zoom += (transition.targetZoom - camera.zoom) * k;
      camera.updateProjectionMatrix();

      if (
        camera.position.distanceTo(transition.targetPos) < 0.02 &&
        controls.target.distanceTo(transition.targetLook) < 0.02 &&
        Math.abs(camera.zoom - transition.targetZoom) < 0.005
      ) {
        camera.position.copy(transition.targetPos);
        controls.target.copy(transition.targetLook);
        camera.zoom = transition.targetZoom;
        camera.updateProjectionMatrix();
        transition = null;
      }
    } else if (zoomTransition !== null) {
      const k = Math.min(1, dt * 8.0);
      camera.zoom += (zoomTransition - camera.zoom) * k;
      camera.updateProjectionMatrix();
      if (Math.abs(camera.zoom - zoomTransition) < 0.004) {
        camera.zoom = zoomTransition;
        camera.updateProjectionMatrix();
        zoomTransition = null;
      }
    }

    controls.update();
    syncZoomReadout();
    trolley.update(dt, { isMoving: state.isMoving });
    if (state.pendingMotion && trolley.getDoorOpenAmount() <= 0.01) {
      state.pendingMotion = false;
      state.isMoving = true;
    }
    env.update(dt, { isMoving: state.isMoving });
    valpoCity.update(dt, { isMoving: state.isMoving, travelSpeed: 3.2 });
    updateCalloutPositions();
    renderer.render(scene, camera);
  }
  requestAnimationFrame(animate);

  // Expose debug handle for automated verification
  window.__trolleyApp = {
    state,
    trolley,
    valpoCity,
    camera,
    controls,
    flyToPreset,
    openHotspotById: (id) => {
      const h = trolley.hotspots.find((item) => item.id === id);
      if (h) openHotspot(h);
    },
  };
}

init();
