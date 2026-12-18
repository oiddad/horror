import * as THREE from 'three';
import { MONSTER_VARIANTS } from './config/horrorConfig.js';
import { FlashlightModel } from './models/flashlight.js';
import { MonsterAnimMode, ScaryMonsterModel } from './models/scaryMonster.js';
import { ManorWorld } from './world/manorWorld.js';

type InspectorSceneId = 'monster' | 'manor-cutaway' | 'manor-full' | 'flashlight';
type ModelGroupId = 'monster' | 'manor' | 'flashlight';

interface FeedbackPin {
  id: string;
  number: number;
  modelGroup: ModelGroupId;
  sceneId: InspectorSceneId;
  locationLabel: string;
  tag: string;
  note: string;
  position: [number, number, number];
  normal: [number, number, number];
  camera: {
    target: [number, number, number];
    yaw: number;
    pitch: number;
    distance: number;
  };
}

interface CameraPreset {
  label: string;
  target: [number, number, number];
  yaw: number;
  pitch: number;
  distance: number;
}

interface SceneEntry {
  id: InspectorSceneId;
  label: string;
  bgHex: number;
  gridSize: number;
  gridDivisions: number;
  gridY: number;
  specs: string;
  presets: CameraPreset[];
}

const STORAGE_KEY = 'horror-vr-inspector-pins-v1';

const SCENES: SceneEntry[] = [
  {
    id: 'monster',
    label: 'Scary Monster (Character Studio)',
    bgHex: 0x12101d,
    gridSize: 4,
    gridDivisions: 16,
    gridY: 0,
    specs: [
      'Height: ~2.65m (tall lanky purple horror!)',
      'Based on your daughter\'s drawing:',
      '- Purple triangular head & pointed ears',
      '- Hollow black eyes w/ red streaks & jagged grin',
      '- Blue overalls w/ straps & bib pocket',
      '- Giant black 4-prong pitchfork w/ red drips',
      'Grid Square = 25cm x 25cm',
    ].join('\n'),
    presets: [
      { label: 'Front 3/4 Hero', target: [-0.08, 1.38, 0], yaw: 0.38, pitch: 0.1, distance: 3.9 },
      { label: 'Face Close-Up', target: [0, 2.35, 0.1], yaw: 0.08, pitch: 0.04, distance: 1.35 },
      { label: 'Pitchfork Detail', target: [-0.45, 2.1, 0.1], yaw: 0.25, pitch: 0.08, distance: 1.8 },
      { label: 'Back & Overalls', target: [0, 1.35, 0], yaw: Math.PI - 0.35, pitch: 0.14, distance: 3.7 },
    ],
  },
  {
    id: 'manor-cutaway',
    label: 'Haunted Manor (Cutaway Floorplan)',
    bgHex: 0x111524,
    gridSize: 24,
    gridDivisions: 24,
    gridY: 0.01,
    specs: [
      'Footprint: 20m wide x 16m deep',
      '6 Rooms: Entry Foyer, Grand Hallway,',
      'Haunted Parlor, Dusty Library,',
      'Banquet Dining Room & Storage Cellar',
      '5 Glowing Spirit Keys + Monster Patrol',
      'Grid Square = 1m x 1m',
    ].join('\n'),
    presets: [
      { label: 'Top-Down Plan', target: [0, 0.5, 0], yaw: 0, pitch: 1.48, distance: 23 },
      { label: '3/4 Dollhouse', target: [0, 1.0, 0], yaw: 0.52, pitch: 0.62, distance: 22 },
      { label: 'Grand Hallway', target: [0, 1.2, -1.5], yaw: 0.18, pitch: 0.32, distance: 11 },
      { label: 'Parlor & Library', target: [-6.0, 1.0, 0.0], yaw: 0.65, pitch: 0.52, distance: 13 },
    ],
  },
  {
    id: 'manor-full',
    label: 'Haunted Manor (Full Ceiling)',
    bgHex: 0x0b0e18,
    gridSize: 26,
    gridDivisions: 26,
    gridY: 0.01,
    specs: [
      'Full enclosed Haunted Manor shell',
      'Ceiling Height: 3.6m with wood rafters',
      'Moonlit boarded windows & Exit Door',
      'Grid Square = 1m x 1m',
    ].join('\n'),
    presets: [
      { label: 'Exterior 3/4', target: [0, 1.8, 0], yaw: 0.55, pitch: 0.35, distance: 26 },
      { label: 'Inside Hall POV', target: [0, 1.6, -2.0], yaw: 0, pitch: 0.02, distance: 7.5 },
      { label: 'Back Exterior', target: [0, 1.8, 0], yaw: Math.PI - 0.5, pitch: 0.35, distance: 26 },
      { label: 'Top-Down Roof', target: [0, 1.8, 0], yaw: 0, pitch: 1.5, distance: 28 },
    ],
  },
  {
    id: 'flashlight',
    label: 'VR Handheld Flashlight',
    bgHex: 0x131726,
    gridSize: 1.0,
    gridDivisions: 10,
    gridY: -0.1,
    specs: [
      'Held in Right Meta Quest Controller',
      'Toggle with Trigger (VR) or F (Desktop)',
      'Flickers automatically when monster is near!',
      'Grid Square = 10cm x 10cm',
    ].join('\n'),
    presets: [
      { label: '3/4 Prop View', target: [0, 0, 0], yaw: 0.72, pitch: 0.28, distance: 0.52 },
      { label: 'Front Lens', target: [0, 0, -0.05], yaw: Math.PI - 0.15, pitch: 0.1, distance: 0.42 },
      { label: 'Side Profile', target: [0, 0, 0], yaw: Math.PI / 2, pitch: 0.08, distance: 0.48 },
      { label: 'Top View', target: [0, 0, 0], yaw: 0, pitch: 1.45, distance: 0.5 },
    ],
  },
];

// --- DOM ---
const viewportEl = document.getElementById('viewport')!;
const pinOverlayEl = document.getElementById('pin-overlay')!;
const pinModeBannerEl = document.getElementById('pin-mode-banner')!;
const pinEditorEl = document.getElementById('pin-editor')!;
const pinEditorTitleEl = document.getElementById('pin-editor-title')!;
const pinEditorMetaEl = document.getElementById('pin-editor-meta')!;
const pinTagRowEl = document.getElementById('pin-tag-row')!;
const pinNoteInput = document.getElementById('pin-note-input') as HTMLTextAreaElement;
const btnPinSave = document.getElementById('btn-pin-save') as HTMLButtonElement;
const btnPinCancel = document.getElementById('btn-pin-cancel') as HTMLButtonElement;
const btnPinMode = document.getElementById('btn-pin-mode') as HTMLButtonElement;
const btnCopyPins = document.getElementById('btn-copy-pins') as HTMLButtonElement;
const btnClearPins = document.getElementById('btn-clear-pins') as HTMLButtonElement;
const pinListEl = document.getElementById('pin-list')!;
const pinCountEl = document.getElementById('pin-count')!;
const pinSyncStatusEl = document.getElementById('pin-sync-status')!;
const chkShowPins = document.getElementById('chk-show-pins') as HTMLInputElement;

const sceneListEl = document.getElementById('scene-list')!;
const cameraPresetsEl = document.getElementById('camera-presets')!;
const modelOptionsSecEl = document.getElementById('model-options-section')!;
const modelOptionsEl = document.getElementById('model-options')!;
const specsEl = document.getElementById('scene-specs')!;
const camReadoutEl = document.getElementById('cam-readout')!;
const chkGrid = document.getElementById('chk-grid') as HTMLInputElement;
const chkWireframe = document.getElementById('chk-wireframe') as HTMLInputElement;
const chkAutoRotate = document.getElementById('chk-autorotate') as HTMLInputElement;
const chkAnimate = document.getElementById('chk-animate') as HTMLInputElement;

// --- Renderer & Studio Lighting (bright & clear so details are easy to see!) ---
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
viewportEl.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x12101d);
const camera = new THREE.PerspectiveCamera(54, 1, 0.02, 300);

const hemi = new THREE.HemisphereLight(0xeef2ff, 0x3b3554, 1.35);
const keyLight = new THREE.DirectionalLight(0xfff4e6, 1.6);
keyLight.position.set(10, 18, 12);
const rimLight = new THREE.DirectionalLight(0x7dd3fc, 0.85);
rimLight.position.set(-10, 8, -12);
scene.add(hemi, keyLight, rimLight);

const contentRoot = new THREE.Group();
const pins3DRoot = new THREE.Group();
scene.add(contentRoot, pins3DRoot);

// Instantiate models
let selectedVariantIdx = 0;
let selectedAnimMode: MonsterAnimMode = 'idle';
const monsterModel = new ScaryMonsterModel(MONSTER_VARIANTS[selectedVariantIdx]);
const manorWorld = new ManorWorld();
const flashlightModel = new FlashlightModel();

// Put a preview monster inside the manor floorplan so you can see scale in-level too!
const manorMonsterPreview = new ScaryMonsterModel(MONSTER_VARIANTS[selectedVariantIdx]);
manorMonsterPreview.root.position.set(0, 0, -4.2);

let currentGrid: THREE.GridHelper | null = null;
let activeSceneId: InspectorSceneId = 'monster';

// --- Feedback Annotation State ---
let pins: FeedbackPin[] = [];
let pinModeActive = false;
let selectedPinId: string | null = null;
let editingPinId: string | null = null;
let draftPin: Omit<FeedbackPin, 'id' | 'number' | 'note' | 'tag'> | null = null;
let activeTag = 'Change';

const pinBadgeElements = new Map<string, HTMLButtonElement>();
const raycaster = new THREE.Raycaster();
const pointerNDC = new THREE.Vector2();
const tmpProj = new THREE.Vector3();

function getModelGroup(sceneId: InspectorSceneId): ModelGroupId {
  if (sceneId === 'monster') return 'monster';
  if (sceneId === 'flashlight') return 'flashlight';
  return 'manor';
}

function renumberPins(): void {
  pins.forEach((p, idx) => {
    p.number = idx + 1;
  });
}

async function savePinsToStorage(): Promise<void> {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(pins));
  } catch {
    // ignore quota errors
  }
  try {
    pinSyncStatusEl.textContent = 'saving...';
    const res = await fetch('/api/annotations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(pins),
    });
    pinSyncStatusEl.textContent = res.ok ? 'saved to annotations.json' : 'saved locally';
  } catch {
    pinSyncStatusEl.textContent = 'saved locally';
  }
}

async function loadPinsFromStorage(): Promise<void> {
  try {
    const res = await fetch('/api/annotations');
    if (res.ok) {
      const serverPins = (await res.json()) as FeedbackPin[];
      if (Array.isArray(serverPins) && serverPins.length > 0) {
        pins = serverPins;
        renumberPins();
        rebuildPinsUIAnd3D();
        pinSyncStatusEl.textContent = 'loaded annotations.json';
        return;
      }
    }
  } catch {
    // fallback to localStorage
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as FeedbackPin[];
      if (Array.isArray(parsed)) {
        pins = parsed;
        renumberPins();
      }
    }
  } catch {
    pins = [];
  }
  rebuildPinsUIAnd3D();
}

function setPinMode(active: boolean): void {
  pinModeActive = active;
  btnPinMode.classList.toggle('active', active);
  btnPinMode.textContent = active ? 'Pin Mode: ON (Esc)' : '+ Drop Pin (P)';
  pinModeBannerEl.classList.toggle('hidden', !active);
  viewportEl.classList.toggle('pin-cursor', active);
}

function openPinEditor(title: string, meta: string, initialTag: string, initialNote: string): void {
  pinEditorTitleEl.textContent = title;
  pinEditorMetaEl.textContent = meta;
  activeTag = initialTag;
  pinTagRowEl.querySelectorAll('.tag-chip').forEach((el) => {
    el.classList.toggle('active', el.getAttribute('data-tag') === activeTag);
  });
  pinNoteInput.value = initialNote;
  pinEditorEl.classList.remove('hidden');
  setTimeout(() => pinNoteInput.focus(), 20);
}

function closePinEditor(): void {
  pinEditorEl.classList.add('hidden');
  draftPin = null;
  editingPinId = null;
}

function buildPinMarker3D(pin: FeedbackPin): THREE.Group {
  const g = new THREE.Group();
  const scale = pin.modelGroup === 'flashlight' ? 0.12 : pin.modelGroup === 'monster' ? 0.42 : 1.0;

  const isSelected = pin.id === selectedPinId;
  const headColor = isSelected ? 0xfde047 : 0xff2a4b;

  const stem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.024 * scale, 0.012 * scale, 0.42 * scale, 8),
    new THREE.MeshBasicMaterial({ color: 0xffffff }),
  );
  stem.position.y = 0.21 * scale;

  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.11 * scale, 12, 10),
    new THREE.MeshBasicMaterial({ color: headColor }),
  );
  head.position.y = 0.44 * scale;

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.08 * scale, 0.13 * scale, 14),
    new THREE.MeshBasicMaterial({ color: headColor, side: THREE.DoubleSide }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.015 * scale;

  g.add(stem, head, ring);
  g.position.set(pin.position[0], pin.position[1], pin.position[2]);

  const n = new THREE.Vector3(pin.normal[0], pin.normal[1], pin.normal[2]).normalize();
  if (n.lengthSq() > 0.1) {
    const blended = n.clone().lerp(new THREE.Vector3(0, 1, 0), 0.35).normalize();
    g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), blended);
  }

  return g;
}

function focusOnPin(pin: FeedbackPin): void {
  selectedPinId = pin.id;
  if (activeSceneId !== pin.sceneId) {
    loadScene(pin.sceneId);
  }
  applyCameraPreset({
    label: `Pin #${pin.number}`,
    target: pin.camera.target,
    yaw: pin.camera.yaw,
    pitch: pin.camera.pitch,
    distance: pin.camera.distance,
  });
  rebuildPinsUIAnd3D();
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function rebuildPinsUIAnd3D(): void {
  const currentGroup = getModelGroup(activeSceneId);
  pinCountEl.textContent = String(pins.length);

  pins3DRoot.clear();
  pinOverlayEl.innerHTML = '';
  pinBadgeElements.clear();

  const showPins = chkShowPins.checked;
  pins3DRoot.visible = showPins;
  pinOverlayEl.style.display = showPins ? 'block' : 'none';

  for (const pin of pins) {
    if (pin.modelGroup !== currentGroup) continue;
    pins3DRoot.add(buildPinMarker3D(pin));

    const badge = document.createElement('button');
    badge.className = `pin-badge${pin.id === selectedPinId ? ' selected' : ''}`;
    badge.title = `#${pin.number} [${pin.tag}] ${pin.locationLabel}: ${pin.note}`;
    const shortNote = pin.note.length > 22 ? `${pin.note.slice(0, 22)}...` : pin.note;
    badge.innerHTML = `<span>#${pin.number}</span><span class="pin-badge-text">${escapeHtml(shortNote)}</span>`;
    badge.addEventListener('click', (e) => {
      e.stopPropagation();
      focusOnPin(pin);
    });
    pinOverlayEl.appendChild(badge);
    pinBadgeElements.set(pin.id, badge);
  }

  pinListEl.innerHTML = '';
  if (pins.length === 0) {
    pinListEl.innerHTML =
      '<div class="pin-empty">No pins yet! Click <strong>+ Drop Pin</strong> (or <strong>Alt+Click</strong>) anywhere on the monster or haunted manor to leave design notes.</div>';
    return;
  }

  for (const pin of pins) {
    const item = document.createElement('div');
    item.className = `pin-item${pin.id === selectedPinId ? ' selected' : ''}`;
    const [x, y, z] = pin.position;
    item.innerHTML = `
      <div class="pin-item-top">
        <span class="pin-item-title">#${pin.number} [${escapeHtml(pin.tag)}] ${escapeHtml(pin.locationLabel)}</span>
        <div class="pin-item-actions">
          <button class="pin-mini-btn edit">Edit</button>
          <button class="pin-mini-btn del">Del</button>
        </div>
      </div>
      <div class="pin-item-note">${escapeHtml(pin.note)}</div>
      <div class="pin-item-coords">(${x.toFixed(2)}, ${y.toFixed(2)}, ${z.toFixed(2)}) &bull; ${pin.sceneId}</div>
    `;

    item.addEventListener('click', () => focusOnPin(pin));
    item.querySelector('.edit')!.addEventListener('click', (e) => {
      e.stopPropagation();
      editingPinId = pin.id;
      draftPin = null;
      openPinEditor(
        `EDIT PIN #${pin.number}`,
        `${pin.locationLabel} • (${x.toFixed(2)}, ${y.toFixed(2)}, ${z.toFixed(2)})`,
        pin.tag,
        pin.note,
      );
    });
    item.querySelector('.del')!.addEventListener('click', (e) => {
      e.stopPropagation();
      pins = pins.filter((p) => p.id !== pin.id);
      if (selectedPinId === pin.id) selectedPinId = null;
      renumberPins();
      rebuildPinsUIAnd3D();
      void savePinsToStorage();
    });

    pinListEl.appendChild(item);
  }
}

function formatPinsForAI(): string {
  if (pins.length === 0) {
    return 'No 3D inspector feedback pins have been placed yet.';
  }
  const lines: string[] = ['### 3D Inspector Feedback — Shadow Manor VR', ''];
  for (const pin of pins) {
    const [x, y, z] = pin.position;
    lines.push(
      `${pin.number}. **[${pin.tag}] ${pin.locationLabel}** — coords \`(x: ${x.toFixed(2)}, y: ${y.toFixed(2)}, z: ${z.toFixed(2)})\` (view: \`${pin.sceneId}\`)`,
    );
    lines.push(`   - ${pin.note}`);
  }
  return lines.join('\n');
}

function findPartLabel(obj: THREE.Object3D | null): string | null {
  let cur = obj;
  while (cur) {
    if (typeof cur.userData?.partName === 'string' && cur.userData.partName.length > 0) {
      return cur.userData.partName;
    }
    cur = cur.parent;
  }
  return null;
}

function tryDropPinAtClientPos(clientX: number, clientY: number): void {
  const rect = renderer.domElement.getBoundingClientRect();
  pointerNDC.x = ((clientX - rect.left) / rect.width) * 2 - 1;
  pointerNDC.y = -((clientY - rect.top) / rect.height) * 2 + 1;

  raycaster.setFromCamera(pointerNDC, camera);
  const hits = raycaster.intersectObjects(contentRoot.children, true);

  let hit: THREE.Intersection | null = null;
  for (const h of hits) {
    let visible = true;
    let cur: THREE.Object3D | null = h.object;
    while (cur) {
      if (!cur.visible) {
        visible = false;
        break;
      }
      cur = cur.parent;
    }
    if (visible) {
      hit = h;
      break;
    }
  }

  if (!hit) return;

  const pt = hit.point;
  const worldNormal = new THREE.Vector3(0, 1, 0);
  if (hit.face) {
    worldNormal.copy(hit.face.normal).transformDirection(hit.object.matrixWorld).normalize();
  }

  const modelGroup = getModelGroup(activeSceneId);
  const partName = findPartLabel(hit.object);
  let locationLabel = 'Scene';
  if (modelGroup === 'monster') {
    locationLabel = partName ? `Monster: ${partName}` : 'Scary Monster';
  } else if (modelGroup === 'flashlight') {
    locationLabel = partName ?? 'Flashlight';
  } else {
    const room = manorWorld.getRoomNameAt(pt);
    locationLabel = partName ? `${room} (${partName})` : room;
  }

  const maxDist = modelGroup === 'flashlight' ? 0.65 : modelGroup === 'monster' ? 2.6 : 10;
  draftPin = {
    modelGroup,
    sceneId: activeSceneId,
    locationLabel,
    position: [Number(pt.x.toFixed(2)), Number(pt.y.toFixed(2)), Number(pt.z.toFixed(2))],
    normal: [Number(worldNormal.x.toFixed(2)), Number(worldNormal.y.toFixed(2)), Number(worldNormal.z.toFixed(2))],
    camera: {
      target: [Number(pt.x.toFixed(2)), Number(pt.y.toFixed(2)), Number(pt.z.toFixed(2))],
      yaw: Number(orbit.yaw.toFixed(3)),
      pitch: Number(orbit.pitch.toFixed(3)),
      distance: Number(Math.min(orbit.distance, maxDist).toFixed(2)),
    },
  };
  editingPinId = null;

  openPinEditor(
    `NEW FEEDBACK PIN #${pins.length + 1}`,
    `${locationLabel} • (${pt.x.toFixed(2)}, ${pt.y.toFixed(2)}, ${pt.z.toFixed(2)})`,
    activeTag,
    '',
  );
}

function commitPinEditor(): void {
  const note = pinNoteInput.value.trim();
  if (!note) {
    pinNoteInput.focus();
    return;
  }

  if (editingPinId) {
    const existing = pins.find((p) => p.id === editingPinId);
    if (existing) {
      existing.note = note;
      existing.tag = activeTag;
      selectedPinId = existing.id;
    }
  } else if (draftPin) {
    const newPin: FeedbackPin = {
      ...draftPin,
      id: `pin-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      number: pins.length + 1,
      tag: activeTag,
      note,
    };
    pins.push(newPin);
    selectedPinId = newPin.id;
  }

  renumberPins();
  closePinEditor();
  setPinMode(false);
  rebuildPinsUIAnd3D();
  void savePinsToStorage();
}

// --- Smooth Spherical Orbit / Pan / Zoom Controller ---
const orbit = {
  target: new THREE.Vector3(0, 1.35, 0),
  desiredTarget: new THREE.Vector3(0, 1.35, 0),
  yaw: 0.48,
  desiredYaw: 0.48,
  pitch: 0.14,
  desiredPitch: 0.14,
  distance: 3.6,
  desiredDistance: 3.6,
};

let draggingMode: 'none' | 'orbit' | 'pan' = 'none';
let prevMouseX = 0;
let prevMouseY = 0;
const keys = new Set<string>();

function applyCameraPreset(p: CameraPreset): void {
  orbit.desiredTarget.set(p.target[0], p.target[1], p.target[2]);
  orbit.desiredYaw = p.yaw;
  orbit.desiredPitch = p.pitch;
  orbit.desiredDistance = p.distance;
}

function setWireframe(root: THREE.Object3D, enabled: boolean): void {
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if ('wireframe' in m) {
          (m as THREE.MeshStandardMaterial).wireframe = enabled;
        }
      }
    }
  });
}

function rebuildModelOptions(): void {
  if (activeSceneId !== 'monster') {
    modelOptionsSecEl.style.display = 'none';
    return;
  }
  modelOptionsSecEl.style.display = 'block';
  modelOptionsEl.innerHTML = '';

  const poses: Array<{ id: MonsterAnimMode; label: string }> = [
    { id: 'idle', label: 'Pose: Idle' },
    { id: 'stalk', label: 'Pose: Stalk' },
    { id: 'lunge', label: 'Pose: Lunge' },
  ];

  for (const pose of poses) {
    const btn = document.createElement('button');
    btn.className = `ui-btn${selectedAnimMode === pose.id ? ' active' : ''}`;
    btn.textContent = pose.label;
    btn.addEventListener('click', () => {
      selectedAnimMode = pose.id;
      rebuildModelOptions();
    });
    modelOptionsEl.appendChild(btn);
  }

  MONSTER_VARIANTS.forEach((v, idx) => {
    const btn = document.createElement('button');
    btn.className = `ui-btn${selectedVariantIdx === idx ? ' active' : ''}`;
    btn.textContent = v.name;
    btn.addEventListener('click', () => {
      selectedVariantIdx = idx;
      monsterModel.setVariant(v);
      manorMonsterPreview.setVariant(v);
      rebuildModelOptions();
    });
    modelOptionsEl.appendChild(btn);
  });
}

function loadScene(sceneId: InspectorSceneId): void {
  activeSceneId = sceneId;
  const entry = SCENES.find((s) => s.id === sceneId) ?? SCENES[0];

  scene.background = new THREE.Color(entry.bgHex);
  contentRoot.clear();

  if (currentGrid) {
    scene.remove(currentGrid);
    currentGrid.dispose();
  }
  currentGrid = new THREE.GridHelper(entry.gridSize, entry.gridDivisions, 0xfb7185, 0x334155);
  currentGrid.position.y = entry.gridY;
  currentGrid.visible = chkGrid.checked;
  scene.add(currentGrid);

  if (sceneId === 'monster') {
    contentRoot.add(monsterModel.root);
  } else if (sceneId === 'flashlight') {
    contentRoot.add(flashlightModel.root);
  } else {
    manorWorld.setViewMode(sceneId === 'manor-cutaway' ? 'cutaway' : 'full');
    contentRoot.add(manorWorld.root, manorMonsterPreview.root);
  }

  setWireframe(contentRoot, chkWireframe.checked);
  specsEl.textContent = entry.specs;

  // Rebuild Scene buttons
  sceneListEl.innerHTML = '';
  for (const s of SCENES) {
    const btn = document.createElement('button');
    btn.className = `ui-btn${s.id === activeSceneId ? ' active' : ''}`;
    btn.textContent = s.label;
    btn.addEventListener('click', () => loadScene(s.id));
    sceneListEl.appendChild(btn);
  }

  // Rebuild Camera Presets
  cameraPresetsEl.innerHTML = '';
  for (const p of entry.presets) {
    const btn = document.createElement('button');
    btn.className = 'ui-btn preset-btn';
    btn.textContent = p.label;
    btn.addEventListener('click', () => applyCameraPreset(p));
    cameraPresetsEl.appendChild(btn);
  }

  rebuildModelOptions();
  applyCameraPreset(entry.presets[0]);
  rebuildPinsUIAnd3D();
}

// --- Pin & UI Events ---
btnPinMode.addEventListener('click', () => setPinMode(!pinModeActive));
btnPinCancel.addEventListener('click', () => closePinEditor());
btnPinSave.addEventListener('click', () => commitPinEditor());
chkShowPins.addEventListener('change', () => rebuildPinsUIAnd3D());

pinTagRowEl.querySelectorAll('.tag-chip').forEach((btn) => {
  btn.addEventListener('click', () => {
    activeTag = btn.getAttribute('data-tag') || 'Change';
    pinTagRowEl.querySelectorAll('.tag-chip').forEach((el) => {
      el.classList.toggle('active', el === btn);
    });
  });
});

pinNoteInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
    e.preventDefault();
    commitPinEditor();
  } else if (e.key === 'Escape') {
    e.preventDefault();
    closePinEditor();
  }
});

btnCopyPins.addEventListener('click', async () => {
  const text = formatPinsForAI();
  try {
    await navigator.clipboard.writeText(text);
    const orig = btnCopyPins.textContent;
    btnCopyPins.textContent = 'Copied!';
    setTimeout(() => {
      btnCopyPins.textContent = orig;
    }, 1500);
  } catch {
    prompt('Copy feedback for AI:', text);
  }
});

btnClearPins.addEventListener('click', () => {
  if (pins.length === 0) return;
  if (!confirm('Clear all feedback pins?')) return;
  pins = [];
  selectedPinId = null;
  rebuildPinsUIAnd3D();
  void savePinsToStorage();
});

chkGrid.addEventListener('change', () => {
  if (currentGrid) currentGrid.visible = chkGrid.checked;
});
chkWireframe.addEventListener('change', () => {
  setWireframe(contentRoot, chkWireframe.checked);
});

// --- Mouse & Keyboard Orbit Controls ---
renderer.domElement.addEventListener('contextmenu', (e) => e.preventDefault());
renderer.domElement.addEventListener('mousedown', (e) => {
  if (pinModeActive || e.altKey) {
    if (e.button === 0) {
      tryDropPinAtClientPos(e.clientX, e.clientY);
    }
    return;
  }
  draggingMode = e.button === 2 || e.shiftKey ? 'pan' : 'orbit';
  prevMouseX = e.clientX;
  prevMouseY = e.clientY;
});

window.addEventListener('mousemove', (e) => {
  if (draggingMode === 'none') return;
  const dx = e.clientX - prevMouseX;
  const dy = e.clientY - prevMouseY;
  prevMouseX = e.clientX;
  prevMouseY = e.clientY;

  if (draggingMode === 'orbit') {
    orbit.desiredYaw -= dx * 0.007;
    orbit.desiredPitch = THREE.MathUtils.clamp(orbit.desiredPitch + dy * 0.007, -1.2, 1.52);
  } else if (draggingMode === 'pan') {
    const panScale = orbit.distance * 0.0016;
    const right = new THREE.Vector3(Math.cos(orbit.yaw), 0, -Math.sin(orbit.yaw));
    const forward = new THREE.Vector3(-Math.sin(orbit.yaw), 0, -Math.cos(orbit.yaw));
    orbit.desiredTarget.addScaledVector(right, -dx * panScale);
    orbit.desiredTarget.addScaledVector(forward, dy * panScale);
  }
});

window.addEventListener('mouseup', () => {
  draggingMode = 'none';
});

renderer.domElement.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    const factor = 1 + Math.sign(e.deltaY) * 0.12;
    orbit.desiredDistance = THREE.MathUtils.clamp(orbit.desiredDistance * factor, 0.25, 55);
  },
  { passive: false },
);

window.addEventListener('keydown', (e) => {
  if (document.activeElement === pinNoteInput) return;
  keys.add(e.code);
  if (e.code === 'KeyP' && !e.repeat) {
    setPinMode(!pinModeActive);
  } else if (e.code === 'Escape') {
    setPinMode(false);
    closePinEditor();
  }
});

window.addEventListener('keyup', (e) => {
  keys.delete(e.code);
});

function resize(): void {
  const w = viewportEl.clientWidth;
  const h = viewportEl.clientHeight;
  camera.aspect = Math.max(0.1, w / Math.max(1, h));
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
}
window.addEventListener('resize', resize);

// --- Startup ---
resize();
loadScene('monster');
void loadPinsFromStorage();

let prevTime = performance.now();
function animate(now: number): void {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, (now - prevTime) / 1000);
  prevTime = now;

  // WASD / QE focus pan
  const moveSpeed = orbit.distance * 0.75 * dt;
  const forward = new THREE.Vector3(-Math.sin(orbit.yaw), 0, -Math.cos(orbit.yaw));
  const right = new THREE.Vector3(Math.cos(orbit.yaw), 0, -Math.sin(orbit.yaw));
  if (keys.has('KeyW')) orbit.desiredTarget.addScaledVector(forward, moveSpeed);
  if (keys.has('KeyS')) orbit.desiredTarget.addScaledVector(forward, -moveSpeed);
  if (keys.has('KeyD')) orbit.desiredTarget.addScaledVector(right, moveSpeed);
  if (keys.has('KeyA')) orbit.desiredTarget.addScaledVector(right, -moveSpeed);
  if (keys.has('KeyE')) orbit.desiredTarget.y += moveSpeed * 0.7;
  if (keys.has('KeyQ')) orbit.desiredTarget.y -= moveSpeed * 0.7;

  if (chkAutoRotate.checked) {
    orbit.desiredYaw += dt * 0.45;
  }

  // Smooth camera damping
  const damp = Math.min(1, dt * 11);
  orbit.target.lerp(orbit.desiredTarget, damp);
  orbit.yaw = THREE.MathUtils.lerp(orbit.yaw, orbit.desiredYaw, damp);
  orbit.pitch = THREE.MathUtils.lerp(orbit.pitch, orbit.desiredPitch, damp);
  orbit.distance = THREE.MathUtils.lerp(orbit.distance, orbit.desiredDistance, damp);

  const cosP = Math.cos(orbit.pitch);
  camera.position.set(
    orbit.target.x + Math.sin(orbit.yaw) * cosP * orbit.distance,
    orbit.target.y + Math.sin(orbit.pitch) * orbit.distance,
    orbit.target.z + Math.cos(orbit.yaw) * cosP * orbit.distance,
  );
  camera.lookAt(orbit.target);

  // Animate active models
  if (chkAnimate.checked) {
    if (activeSceneId === 'monster') {
      monsterModel.update(dt, selectedAnimMode, selectedAnimMode === 'stalk' ? 1.6 : 0);
    } else if (activeSceneId === 'manor-cutaway' || activeSceneId === 'manor-full') {
      manorWorld.update(now * 0.001);
      manorMonsterPreview.update(dt, 'idle', 0);
    }
  }

  // Project 3D pins to 2D overlay badges
  if (chkShowPins.checked) {
    const w = viewportEl.clientWidth;
    const h = viewportEl.clientHeight;
    const currentGroup = getModelGroup(activeSceneId);
    const yOff = currentGroup === 'flashlight' ? 0.08 : currentGroup === 'monster' ? 0.24 : 0.52;

    for (const pin of pins) {
      const badge = pinBadgeElements.get(pin.id);
      if (!badge) continue;
      tmpProj.set(pin.position[0], pin.position[1] + yOff, pin.position[2]);
      tmpProj.project(camera);
      if (tmpProj.z > 1) {
        badge.style.display = 'none';
      } else {
        badge.style.display = 'inline-flex';
        badge.style.left = `${(tmpProj.x * 0.5 + 0.5) * w}px`;
        badge.style.top = `${(-tmpProj.y * 0.5 + 0.5) * h}px`;
      }
    }
  }

  camReadoutEl.textContent = `Target (${orbit.target.x.toFixed(1)}, ${orbit.target.y.toFixed(1)}, ${orbit.target.z.toFixed(1)}) • Dist ${orbit.distance.toFixed(1)}m`;

  renderer.render(scene, camera);
}

requestAnimationFrame(animate);
