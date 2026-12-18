import * as THREE from 'three';
import { HorrorAudio } from './audio/horrorAudio.js';
import { MONSTER_VARIANTS, PLAYER_EYE_HEIGHT } from './config/horrorConfig.js';
import { ExplorerController } from './engine/explorerController.js';
import { MonsterAI } from './engine/monsterAI.js';
import { FlashlightModel } from './models/flashlight.js';
import { ScaryMonsterModel } from './models/scaryMonster.js';
import { DeathScreen } from './ui/deathScreen.js';
import { ManorWorld } from './world/manorWorld.js';

// --- DOM ---
const appEl = document.getElementById('app')!;
const dangerVignetteEl = document.getElementById('danger-vignette')!;
const deathScreenEl = document.getElementById('death-screen')!;
const deathCanvasEl = document.getElementById('death-canvas') as HTMLCanvasElement;
const launchPanel = document.getElementById('launch-panel')!;
const playHint = document.getElementById('play-hint')!;
const btnEnterVR = document.getElementById('btn-enter-vr') as HTMLButtonElement;
const btnPlayDesktop = document.getElementById('btn-play-desktop') as HTMLButtonElement;
const chkObserveMode = document.getElementById('chk-observe-mode') as HTMLInputElement;
const variantButtonsEl = document.getElementById('monster-variant-buttons')!;
const roomLabelEl = document.getElementById('room-label')!;
const keysValEl = document.getElementById('keys-val')!;
const lightValEl = document.getElementById('light-val')!;
const monsterValEl = document.getElementById('monster-val')!;
const toastBannerEl = document.getElementById('toast-banner')!;
const toastTitleEl = document.getElementById('toast-title')!;
const toastDescEl = document.getElementById('toast-desc')!;

// --- Renderer & Spooky Night Scene ---
const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.xr.enabled = true;
renderer.xr.setReferenceSpaceType('local-floor');
appEl.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x06050a);
scene.fog = new THREE.FogExp2(0x07060d, 0.056);

const camera = new THREE.PerspectiveCamera(74, window.innerWidth / window.innerHeight, 0.05, 80);

// Dim eerie moonlight ambient so hallways are spooky but still readable
const hemiLight = new THREE.HemisphereLight(0x475569, 0x16121f, 0.42);
scene.add(hemiLight);

// --- Core Game Objects ---
const audio = new HorrorAudio();
const world = new ManorWorld();
scene.add(world.root);

let selectedVariantIdx = 0;
const monsterModel = new ScaryMonsterModel(MONSTER_VARIANTS[selectedVariantIdx]);
scene.add(monsterModel.root);

const monsterAI = new MonsterAI(monsterModel);
monsterAI.resetToPatrolStart(world);

const controller = new ExplorerController();
scene.add(controller.rig);
controller.rig.add(camera);
camera.position.set(0, PLAYER_EYE_HEIGHT, 0);
controller.resetToSpawn(world.spawnPosition, world.spawnYaw);

// Classic 007-style blood dripping death screen (works on both Desktop & Meta Quest VR!)
const deathScreen = new DeathScreen(deathCanvasEl, deathScreenEl);
camera.add(deathScreen.vrOverlayMesh);

// Flashlight: attaches to desktop camera by default, or right Quest VR controller in VR!
const flashlight = new FlashlightModel();
const desktopHandMount = new THREE.Group();
desktopHandMount.position.set(0.24, -0.22, -0.35);
desktopHandMount.add(flashlight.root);
camera.add(desktopHandMount);

// VR Controllers (0 & 1) — snap flashlight to whichever controller connects as 'right'
const xrCtrl0 = renderer.xr.getController(0);
const xrCtrl1 = renderer.xr.getController(1);
controller.rig.add(xrCtrl0, xrCtrl1);

let rightHandController: THREE.Group | null = null;
const attachFlashlightToVRHand = (ctrl: THREE.Group) => {
  rightHandController = ctrl;
  flashlight.root.position.set(0, -0.02, -0.04);
  flashlight.root.rotation.set(0, 0, 0);
  ctrl.add(flashlight.root);
};
const attachFlashlightToDesktop = () => {
  rightHandController = null;
  flashlight.root.position.set(0, 0, 0);
  flashlight.root.rotation.set(0, 0, 0);
  desktopHandMount.add(flashlight.root);
};

for (const ctrl of [xrCtrl0, xrCtrl1]) {
  ctrl.addEventListener('connected', (event) => {
    const data = (event as unknown as { data?: XRInputSource }).data;
    if (data?.handedness === 'right' || !rightHandController) {
      attachFlashlightToVRHand(ctrl);
    }
  });
}

let isDesktopPlaying = false;
let isEnteringVR = false;
let toastTimer = 0;
let scareFlashTimer = 0;
let escapedManor = false;

function showToast(title: string, desc: string, duration = 3.2): void {
  toastTitleEl.textContent = title;
  toastDescEl.textContent = desc;
  toastBannerEl.classList.remove('hidden');
  toastTimer = duration;
}

function updateStatsHud(): void {
  const collected = world.keys.filter((k) => k.collected).length;
  keysValEl.textContent = `${collected} / ${world.keys.length}`;
  lightValEl.textContent = flashlight.getIsOn() ? 'ON' : 'OFF';
}

function rebuildVariantPicker(): void {
  variantButtonsEl.innerHTML = '';
  MONSTER_VARIANTS.forEach((variant, idx) => {
    const btn = document.createElement('button');
    btn.className = `pill-btn${idx === selectedVariantIdx ? ' active' : ''}`;
    btn.innerHTML = `<span class="swatch" style="background:${variant.accentHex}"></span>${variant.name}`;
    btn.addEventListener('click', () => {
      selectedVariantIdx = idx;
      monsterModel.setVariant(variant);
      audio.unlock();
      audio.playFlashlightClick();
      rebuildVariantPicker();
    });
    variantButtonsEl.appendChild(btn);
  });
}

rebuildVariantPicker();
updateStatsHud();

chkObserveMode.addEventListener('change', () => {
  monsterAI.observeMode = chkObserveMode.checked;
});

// --- WebXR Launch Setup ---
async function setupWebXRButton(): Promise<void> {
  if (!('xr' in navigator) || !navigator.xr) {
    btnEnterVR.disabled = true;
    btnEnterVR.textContent = 'OPEN ON META QUEST FOR VR';
    return;
  }

  try {
    const supported = await navigator.xr.isSessionSupported('immersive-vr');
    if (!supported) {
      btnEnterVR.disabled = true;
      btnEnterVR.textContent = 'OPEN ON META QUEST FOR VR';
      return;
    }

    btnEnterVR.disabled = false;
    btnEnterVR.textContent = 'ENTER VR (QUEST)';
    btnEnterVR.addEventListener('click', async () => {
      isEnteringVR = true;
      audio.unlock();
      try {
        const session = await navigator.xr!.requestSession('immersive-vr', {
          optionalFeatures: ['local-floor', 'local'],
        });
        await renderer.xr.setSession(session);
        isEnteringVR = false;
        launchPanel.classList.add('hidden');
        playHint.classList.add('hidden');
        controller.setDesktopActive(false);
        isDesktopPlaying = false;
        camera.position.set(0, 0, 0);
        controller.resetToSpawn(world.spawnPosition, world.spawnYaw);
        monsterAI.resetToPatrolStart(world);

        audio.unlock();
        audio.setActive(true);
        audio.playFlashlightClick();

        session.addEventListener('visibilitychange', () => {
          if (session.visibilityState === 'visible') {
            audio.unlock();
            audio.setActive(true);
          } else {
            audio.suspend();
          }
        });

        session.addEventListener('end', () => {
          audio.suspend();
          attachFlashlightToDesktop();
          camera.position.set(0, PLAYER_EYE_HEIGHT, 0);
          launchPanel.classList.remove('hidden');
        });
      } catch (err) {
        isEnteringVR = false;
        console.error('Failed to start WebXR session:', err);
        btnEnterVR.textContent = 'VR LAUNCH FAILED — TRY AGAIN';
      }
    });
  } catch {
    btnEnterVR.disabled = true;
    btnEnterVR.textContent = 'OPEN ON META QUEST FOR VR';
  }
}

void setupWebXRButton();

function setDesktopPlayMode(active: boolean): void {
  isDesktopPlaying = active;
  controller.setDesktopActive(active);
  launchPanel.classList.toggle('hidden', active);
  playHint.classList.toggle('hidden', !active);
  if (active) {
    // Make sure the monster starts far away when beginning a desktop run
    monsterAI.resetToPatrolStart(world);
    audio.unlock();
    audio.setActive(true);
    audio.playFlashlightClick();
  } else {
    audio.suspend();
  }
}

btnPlayDesktop.addEventListener('click', () => setDesktopPlayMode(true));

window.addEventListener('keydown', (e) => {
  if (e.code === 'Escape' && isDesktopPlaying) {
    setDesktopPlayMode(false);
  } else if (e.code === 'KeyM' && !e.repeat) {
    monsterAI.observeMode = !monsterAI.observeMode;
    chkObserveMode.checked = monsterAI.observeMode;
    showToast(
      monsterAI.observeMode ? 'SAFE OBSERVE MODE ON' : 'MONSTER HUNT MODE ON',
      monsterAI.observeMode
        ? 'The monster will stay still and watch you.'
        : 'The monster is prowling the halls again!',
      2.4,
    );
  } else if (e.code === 'KeyR' && !e.repeat && isDesktopPlaying) {
    controller.resetToSpawn(world.spawnPosition, world.spawnYaw);
    monsterAI.resetToPatrolStart(world);
    showToast('BACK IN ENTRY FOYER', 'Keep your flashlight ready...', 2.0);
  }
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

window.addEventListener('pagehide', () => audio.dispose());
window.addEventListener('beforeunload', () => audio.dispose());
window.addEventListener('blur', () => {
  if (!renderer.xr.isPresenting && !isEnteringVR) {
    audio.suspend();
  }
});

// --- Main Loop ---
let prevTime = performance.now();

renderer.setAnimationLoop((now) => {
  const dt = Math.min(0.05, (now - prevTime) / 1000);
  prevTime = now;
  const elapsed = now * 0.001;
  const inVR = renderer.xr.isPresenting;

  // World flicker & key bobbing
  world.update(elapsed);

  // If the 007 blood-drip death screen is playing, freeze movement & animate blood + monster lunge
  if (deathScreen.isActive()) {
    deathScreen.update(dt, inVR);
    monsterModel.update(dt, 'lunge', 0);
    flashlight.update(dt, 0.85);
    renderer.render(scene, camera);
    return;
  }

  // Player controls & movement
  const input = controller.readInputs(renderer);
  if (input.toggleFlashlightPressed) {
    flashlight.toggle();
    audio.playFlashlightClick();
    updateStatsHud();
  }

  const speed = controller.updateMovement(dt, input, world, camera, inVR);

  if (!inVR) {
    // Gentle walking head bob + desktop pitch
    const bob = speed > 0.2 ? Math.sin(elapsed * (speed > 3.2 ? 12 : 8)) * 0.032 : 0;
    camera.position.set(0, PLAYER_EYE_HEIGHT + bob, 0);
    camera.rotation.set(controller.getDesktopPitch(), 0, 0);
  }

  // Pause monster movement while sitting on the launch menu so it can't creep up before you start!
  const isPlaying = inVR || isDesktopPlaying;
  const monsterState = isPlaying
    ? monsterAI.update(dt, controller.rig.position, world)
    : (() => {
        monsterModel.update(dt, 'idle', 0);
        return { distanceToPlayer: 99, proximity01: 0, isStalking: false, caughtPlayer: false };
      })();

  if (monsterState.caughtPlayer) {
    scareFlashTimer = 0;
    dangerVignetteEl.style.opacity = '0';
    audio.playScareSting();
    controller.pulseHaptics(renderer, 'both', 1.0, 420);
    deathScreen.trigger(() => {
      // Full restart after the blood-drip death screen finishes!
      world.resetKeys();
      escapedManor = false;
      updateStatsHud();
      controller.resetToSpawn(world.spawnPosition, world.spawnYaw);
      monsterAI.resetToPatrolStart(world);
      showToast('GAME RESTARTED', 'Find all 5 Spirit Keys and watch out for the monster!', 2.6);
    });
  }

  // Flashlight proximity flicker & audio heartbeat
  flashlight.update(dt, monsterState.proximity01);
  audio.update(dt, speed, monsterState.proximity01);

  // Check Spirit Key pickups
  let collectedCount = 0;
  for (const key of world.keys) {
    if (key.collected) {
      collectedCount++;
      continue;
    }
    const dx = controller.rig.position.x - key.position.x;
    const dz = controller.rig.position.z - key.position.z;
    if (dx * dx + dz * dz < 1.85 * 1.85) {
      key.collected = true;
      key.mesh.visible = false;
      collectedCount++;
      audio.playKeyChime();
      controller.pulseHaptics(renderer, 'right', 0.45, 110);
      updateStatsHud();

      if (collectedCount === world.keys.length) {
        world.setExitUnlocked(true);
        showToast('ALL 5 SPIRIT KEYS FOUND!', 'Head back to the glowing green Front Exit Door!', 4.2);
      } else {
        showToast(
          `SPIRIT KEY FOUND (${collectedCount}/${world.keys.length})`,
          `Found in the ${key.roomName}!`,
          2.6,
        );
      }
    }
  }

  // Check Exit Door escape once all 5 keys are found
  if (!escapedManor && collectedCount === world.keys.length) {
    const dx = controller.rig.position.x - world.exitDoorPosition.x;
    const dz = controller.rig.position.z - world.exitDoorPosition.z;
    if (dx * dx + dz * dz < 1.55 * 1.55) {
      escapedManor = true;
      audio.playKeyChime();
      showToast('YOU ESCAPED SHADOW MANOR!', 'All keys reset if you want to play again!', 4.5);
      setTimeout(() => {
        world.resetKeys();
        escapedManor = false;
        updateStatsHud();
      }, 4500);
    }
  }

  // Update HUD text & danger vignette
  roomLabelEl.textContent = world.getRoomNameAt(controller.rig.position).toUpperCase();
  if (monsterAI.observeMode) {
    monsterValEl.textContent = 'OBSERVE';
  } else if (monsterState.isStalking) {
    monsterValEl.textContent = 'STALKING!';
  } else if (monsterState.proximity01 > 0.3) {
    monsterValEl.textContent = 'NEARBY';
  } else {
    monsterValEl.textContent = 'PROWLING';
  }

  if (scareFlashTimer > 0) {
    scareFlashTimer = Math.max(0, scareFlashTimer - dt);
    dangerVignetteEl.style.opacity = String(Math.min(1, scareFlashTimer * 0.9));
  } else {
    dangerVignetteEl.style.opacity = String(monsterState.proximity01 * 0.55);
  }

  if (toastTimer > 0) {
    toastTimer -= dt;
    if (toastTimer <= 0) {
      toastBannerEl.classList.add('hidden');
    }
  }

  renderer.render(scene, camera);
});
