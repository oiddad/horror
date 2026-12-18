import * as THREE from 'three';

interface BloodDripColumn {
  x: number;
  width: number;
  speed: number;
  delay: number;
  tipRadius: number;
  highlightOffset: number;
}

/**
 * Classic 007-style Blood Dripping Death Screen!
 * Renders simultaneously to:
 *  - A full-screen 2D Canvas overlay on Desktop
 *  - A 3D visor plane attached to the camera inside Meta Quest VR!
 */
export class DeathScreen {
  public readonly vrOverlayMesh: THREE.Mesh;

  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly vrTexture: THREE.CanvasTexture;
  private readonly desktopEl: HTMLElement;

  private columns: BloodDripColumn[] = [];
  private active = false;
  private elapsed = 0;
  private readonly duration = 3.8;
  private onComplete: (() => void) | null = null;

  constructor(desktopCanvasEl: HTMLCanvasElement, desktopContainerEl: HTMLElement) {
    this.canvas = desktopCanvasEl;
    this.canvas.width = 1024;
    this.canvas.height = 640;
    this.ctx = this.canvas.getContext('2d')!;
    this.desktopEl = desktopContainerEl;

    this.vrTexture = new THREE.CanvasTexture(this.canvas);
    this.vrTexture.colorSpace = THREE.SRGBColorSpace;

    const vrMat = new THREE.MeshBasicMaterial({
      map: this.vrTexture,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    });
    // Placed at a comfortable 1.6m VR focus distance, sized wide enough so blood fills peripheral FOV
    this.vrOverlayMesh = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 2.15), vrMat);
    this.vrOverlayMesh.position.set(0, 0, -1.6);
    this.vrOverlayMesh.renderOrder = 999;
    this.vrOverlayMesh.visible = false;

    this.generateDripColumns();
  }

  public isActive(): boolean {
    return this.active;
  }

  public trigger(onComplete: () => void): void {
    if (this.active) return;
    this.active = true;
    this.elapsed = 0;
    this.onComplete = onComplete;
    this.generateDripColumns();
    this.desktopEl.classList.remove('hidden');
    this.vrOverlayMesh.visible = true;
    this.renderFrame(0);
  }

  public update(dt: number, inVR: boolean): void {
    if (!this.active) return;
    this.elapsed += dt;

    this.vrOverlayMesh.visible = inVR;
    this.desktopEl.classList.toggle('hidden', inVR);

    this.renderFrame(this.elapsed);

    if (this.elapsed >= this.duration) {
      this.active = false;
      this.vrOverlayMesh.visible = false;
      this.desktopEl.classList.add('hidden');
      const cb = this.onComplete;
      this.onComplete = null;
      if (cb) cb();
    }
  }

  private generateDripColumns(): void {
    this.columns = [];
    const W = this.canvas.width;
    const count = 34;
    const step = W / count;

    for (let i = 0; i < count; i++) {
      const width = step * (1.28 + Math.random() * 0.55);
      this.columns.push({
        x: i * step + (Math.random() - 0.5) * 10,
        width,
        speed: 360 + Math.random() * 340,
        delay: Math.random() * 0.45,
        tipRadius: width * 0.52,
        highlightOffset: (Math.random() - 0.5) * 6,
      });
    }
  }

  private renderFrame(t: number): void {
    const ctx = this.ctx;
    const W = this.canvas.width;
    const H = this.canvas.height;

    ctx.clearRect(0, 0, W, H);

    // 1. Subtle dark red tint wash behind the drips
    const washAlpha = Math.min(0.45, t * 0.45);
    ctx.fillStyle = `rgba(38, 0, 4, ${washAlpha})`;
    ctx.fillRect(0, 0, W, H);

    // 2. Classic 007 cascading crimson blood curtain columns
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#4a0408');
    grad.addColorStop(0.45, '#990814');
    grad.addColorStop(0.85, '#c81022');
    grad.addColorStop(1, '#7a0610');

    ctx.fillStyle = grad;
    for (const col of this.columns) {
      const localT = Math.max(0, t - col.delay);
      // Gravity-like acceleration downward
      const yLen = localT * col.speed + localT * localT * 180;
      if (yLen <= 0) continue;

      const clampedLen = Math.min(H + 80, yLen);
      ctx.beginPath();
      ctx.rect(col.x - col.width * 0.5, -10, col.width, clampedLen);
      ctx.arc(col.x, clampedLen - 10, col.tipRadius, 0, Math.PI * 2);
      ctx.fill();

      // Glossy specular highlight streak along each drip
      ctx.fillStyle = 'rgba(255, 110, 120, 0.16)';
      ctx.beginPath();
      ctx.ellipse(
        col.x - col.width * 0.18 + col.highlightOffset,
        Math.min(H, clampedLen - col.tipRadius * 0.8),
        col.width * 0.11,
        Math.min(28, clampedLen * 0.25),
        0,
        0,
        Math.PI * 2,
      );
      ctx.fill();
      ctx.fillStyle = grad;
    }

    // 3. Dramatic dark vignette once blood covers the screen
    if (t > 0.7) {
      const vig = ctx.createRadialGradient(W / 2, H / 2, W * 0.16, W / 2, H / 2, W * 0.62);
      vig.addColorStop(0, 'rgba(0,0,0,0)');
      vig.addColorStop(1, `rgba(10, 0, 2, ${Math.min(0.68, (t - 0.7) * 0.55)})`);
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, W, H);
    }

    // 4. Bold horror words fade in after the blood starts dripping down
    if (t > 0.85) {
      const textAlpha = Math.min(1, (t - 0.85) / 0.55);
      // Fade out gently right at the very end before restart
      const endFade = t > this.duration - 0.45 ? Math.max(0, (this.duration - t) / 0.45) : 1;
      const alpha = textAlpha * endFade;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      // Main title with eerie shadow
      ctx.shadowColor = 'rgba(0, 0, 0, 0.9)';
      ctx.shadowBlur = 18;
      ctx.shadowOffsetY = 6;

      ctx.font = '900 58px "Segoe UI", Impact, sans-serif';
      ctx.fillStyle = '#fff1f2';
      ctx.fillText('YOU WERE CAUGHT', W / 2, H * 0.45);

      ctx.font = '700 22px "Segoe UI", sans-serif';
      ctx.fillStyle = '#fecdd3';
      ctx.fillText('THE MONSTER GOT YOU...', W / 2, H * 0.54);

      const secsLeft = Math.max(1, Math.ceil(this.duration - t));
      ctx.font = '600 18px ui-monospace, Consolas, monospace';
      ctx.fillStyle = '#fde047';
      ctx.fillText(`RESTARTING IN ${secsLeft}...`, W / 2, H * 0.62);

      ctx.restore();
    }

    this.vrTexture.needsUpdate = true;
  }
}
