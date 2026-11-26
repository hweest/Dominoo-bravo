import * as THREE from 'three';

const PIP_LAYOUTS: Record<number, [number, number][]> = {
  0: [],
  1: [[0.5, 0.5]],
  2: [
    [0.26, 0.26],
    [0.74, 0.74],
  ],
  3: [
    [0.26, 0.26],
    [0.5, 0.5],
    [0.74, 0.74],
  ],
  4: [
    [0.26, 0.26],
    [0.74, 0.26],
    [0.26, 0.74],
    [0.74, 0.74],
  ],
  5: [
    [0.25, 0.25],
    [0.75, 0.25],
    [0.5, 0.5],
    [0.25, 0.75],
    [0.75, 0.75],
  ],
  6: [
    [0.26, 0.22],
    [0.74, 0.22],
    [0.26, 0.5],
    [0.74, 0.5],
    [0.26, 0.78],
    [0.74, 0.78],
  ],
};

const PIP_COLORS: Record<number, string> = {
  0: '#1c1917',
  1: '#18181b',
  2: '#0f766e',
  3: '#b91c1c',
  4: '#1d4ed8',
  5: '#b45309',
  6: '#881337',
};

export class TextureLibrary {
  private dominoCache = new Map<string, THREE.CanvasTexture>();
  private maxAnisotropy = 4;

  public setMaxAnisotropy(val: number) {
    this.maxAnisotropy = Math.min(val, 16);
  }

  private configureColorTex(tex: THREE.CanvasTexture): THREE.CanvasTexture {
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = this.maxAnisotropy;
    tex.needsUpdate = true;
    return tex;
  }

  public getDominoFaceTexture(a: number, b: number): THREE.CanvasTexture {
    const key = `${a}-${b}`;
    const existing = this.dominoCache.get(key);
    if (existing) return existing;

    const w = 256;
    const h = 512;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d')!;

    // Warm ivory resin base
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#faf4e8');
    grad.addColorStop(0.5, '#f4ebd9');
    grad.addColorStop(1, '#eae0cc');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Subtle ivory grain
    for (let i = 0; i < 650; i++) {
      const x = Math.random() * w;
      const y = Math.random() * h;
      ctx.fillStyle =
        i % 2 === 0 ? 'rgba(180, 155, 115, 0.045)' : 'rgba(255, 255, 255, 0.08)';
      ctx.fillRect(x, y, 2, 2);
    }

    // Subtle inset edge line
    ctx.strokeStyle = 'rgba(135, 108, 74, 0.22)';
    ctx.lineWidth = 5;
    ctx.strokeRect(12, 12, w - 24, h - 24);

    // Brass / dark-gold center divider line
    ctx.fillStyle = '#3f2e1d';
    ctx.fillRect(26, h / 2 - 4, w - 52, 8);
    ctx.fillStyle = '#d4a24c';
    ctx.fillRect(28, h / 2 - 2, w - 56, 4);

    // Draw top half ('a' -> corresponds to -Z in Three.js PlaneGeometry rotated -PI/2 X)
    // Wait: let's verify PlaneGeometry UV orientation!
    // In Three.js PlaneGeometry rotated -PI/2 on X:
    // v=1 (canvas y=0) maps to -Z! v=0 (canvas y=h) maps to +Z!
    // So top of canvas (y: 0..256) maps to -Z ('a'), and bottom (y: 256..512) maps to +Z ('b').
    const drawHalf = (val: number, offsetY: number) => {
      const coords = PIP_LAYOUTS[val] ?? [];
      const radius = val === 1 ? 26 : 19.5;
      const pipColor = PIP_COLORS[val] ?? '#1c1917';
      const padX = 28;
      const padY = 26;
      const areaW = w - padX * 2;
      const areaH = h / 2 - padY * 2;

      for (const [nx, ny] of coords) {
        const px = padX + nx * areaW;
        const py = offsetY + padY + ny * areaH;

        // Recessed shadow rim
        ctx.beginPath();
        ctx.arc(px, py + 2, radius + 1.5, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
        ctx.fill();

        // Main painted pip
        const pGrad = ctx.createRadialGradient(
          px - radius * 0.2,
          py - radius * 0.2,
          radius * 0.1,
          px,
          py,
          radius
        );
        pGrad.addColorStop(0, pipColor);
        pGrad.addColorStop(0.85, pipColor);
        pGrad.addColorStop(1, '#09090b');

        ctx.beginPath();
        ctx.arc(px, py, radius, 0, Math.PI * 2);
        ctx.fillStyle = pGrad;
        ctx.fill();

        // Inner concave highlight
        ctx.beginPath();
        ctx.arc(px - radius * 0.25, py - radius * 0.25, radius * 0.28, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
        ctx.fill();
      }
    };

    drawHalf(a, 0);
    drawHalf(b, h / 2);

    const tex = this.configureColorTex(new THREE.CanvasTexture(canvas));
    this.dominoCache.set(key, tex);
    return tex;
  }

  public createFeltTexture(): THREE.CanvasTexture {
    const size = 1024;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;

    // Deep cantina emerald baize
    const grad = ctx.createRadialGradient(
      size / 2,
      size / 2,
      60,
      size / 2,
      size / 2,
      size * 0.65
    );
    grad.addColorStop(0, '#164e38');
    grad.addColorStop(0.7, '#0f3b2a');
    grad.addColorStop(1, '#09261b');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Woven felt fibers
    for (let i = 0; i < 16000; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      ctx.fillStyle =
        i % 2 === 0 ? 'rgba(255, 255, 255, 0.025)' : 'rgba(0, 0, 0, 0.06)';
      ctx.fillRect(x, y, 2, 1);
    }

    // Gold pinstripe border on felt
    ctx.strokeStyle = 'rgba(217, 168, 72, 0.38)';
    ctx.lineWidth = 4;
    ctx.strokeRect(42, 42, size - 84, size - 84);
    ctx.strokeStyle = 'rgba(217, 168, 72, 0.18)';
    ctx.lineWidth = 2;
    ctx.strokeRect(56, 56, size - 112, size - 112);

    // Subtle center emblem medallion
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, 110, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(217, 168, 72, 0.12)';
    ctx.lineWidth = 3;
    ctx.stroke();

    return this.configureColorTex(new THREE.CanvasTexture(canvas));
  }

  public createMahoganyTexture(): THREE.CanvasTexture {
    const size = 512;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = '#3b1c11';
    ctx.fillRect(0, 0, size, size);

    for (let y = 0; y < size; y += 2) {
      const wave = Math.sin(y * 0.04) * 14 + Math.cos(y * 0.015) * 8;
      const alpha = 0.06 + Math.random() * 0.08;
      ctx.fillStyle = y % 4 === 0 ? `rgba(22, 8, 4, ${alpha})` : `rgba(110, 52, 28, ${alpha})`;
      ctx.fillRect(0, y + wave * 0.1, size, 2);
    }

    const tex = this.configureColorTex(new THREE.CanvasTexture(canvas));
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 2);
    return tex;
  }

  public createFloorTexture(): THREE.CanvasTexture {
    const size = 512;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = '#1b110d';
    ctx.fillRect(0, 0, size, size);

    const tile = 128;
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        const shade = (r + c) % 2 === 0 ? '#271711' : '#20130e';
        ctx.fillStyle = shade;
        ctx.fillRect(c * tile + 3, r * tile + 3, tile - 6, tile - 6);
      }
    }

    const tex = this.configureColorTex(new THREE.CanvasTexture(canvas));
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(6, 6);
    return tex;
  }

  public createBeerLabelTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = '#f3e4c3';
    ctx.fillRect(0, 0, 512, 256);

    ctx.strokeStyle = '#9a3412';
    ctx.lineWidth = 10;
    ctx.strokeRect(12, 12, 488, 232);

    ctx.fillStyle = '#b45309';
    ctx.fillRect(28, 32, 456, 36);

    ctx.fillStyle = '#fef3c7';
    ctx.font = 'bold 22px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('CANTINA BRAVA', 256, 58);

    ctx.fillStyle = '#29150b';
    ctx.font = 'bold 54px Georgia, serif';
    ctx.fillText('LA DURA', 256, 134);

    ctx.fillStyle = '#9a3412';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText('CERVEZA ARTESANAL · +AURA', 256, 184);

    return this.configureColorTex(new THREE.CanvasTexture(canvas));
  }

  public createChipTexture(
    primaryHex: string,
    stripeHex: string,
    valueText: string
  ): THREE.CanvasTexture {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = primaryHex;
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size / 2 - 2, 0, Math.PI * 2);
    ctx.fill();

    // Edge stripes
    ctx.save();
    ctx.translate(size / 2, size / 2);
    for (let i = 0; i < 8; i++) {
      ctx.rotate((Math.PI * 2) / 8);
      ctx.fillStyle = stripeHex;
      ctx.fillRect(-14, -size / 2 + 2, 28, 26);
    }
    ctx.restore();

    // Inner medallion
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, 76, 0, Math.PI * 2);
    ctx.fillStyle = '#f8f0dc';
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = stripeHex;
    ctx.stroke();

    ctx.fillStyle = '#1c1917';
    ctx.font = 'bold 42px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(valueText, size / 2, size / 2 + 2);

    return this.configureColorTex(new THREE.CanvasTexture(canvas));
  }

  public createContactShadowTexture(): THREE.CanvasTexture {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const grad = ctx.createRadialGradient(
      size / 2,
      size / 2,
      10,
      size / 2,
      size / 2,
      size / 2
    );
    grad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
    grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.3)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
    const tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    return tex;
  }

  public createSparkTexture(): THREE.CanvasTexture {
    const size = 64;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    grad.addColorStop(0, 'rgba(255, 250, 220, 1)');
    grad.addColorStop(0.4, 'rgba(251, 191, 36, 0.7)');
    grad.addColorStop(1, 'rgba(251, 191, 36, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }

  public dispose() {
    this.dominoCache.forEach((t) => t.dispose());
    this.dominoCache.clear();
  }
}
