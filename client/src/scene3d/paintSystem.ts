import * as THREE from 'three';
import type { PartPaint } from '../types/studio.types';

const TEX_SIZE = 512;

export interface PaintSurface {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  texture: THREE.CanvasTexture;
  mesh: THREE.Mesh;
  baseColor: string;
}

export class PaintSystem {
  private surfaces = new Map<string, PaintSurface>();
  private baseColor = '#c8cbe0';

  constructor(private meshesByJoint: Record<string, THREE.Mesh>) {}

  setBaseColor(color: string) {
    if (this.baseColor === color) return;
    this.baseColor = color;
    // repaint all surfaces with new base
    for (const [joint, surface] of this.surfaces) {
      this.repaint(joint, this._lastPaint[joint] || { strokes: [], stickers: [] });
    }
  }

  private _lastPaint: Record<string, PartPaint> = {};

  ensureSurface(joint: string): PaintSurface | null {
    const mesh = this.meshesByJoint[joint];
    if (!mesh) return null;
    let s = this.surfaces.get(joint);
    if (s) return s;
    const canvas = document.createElement('canvas');
    canvas.width = TEX_SIZE; canvas.height = TEX_SIZE;
    const ctx = canvas.getContext('2d')!;
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.flipY = false;
    texture.needsUpdate = true;
    // apply as map while preserving material settings
    const mat = mesh.material as THREE.MeshStandardMaterial;
    mat.map = texture;
    mat.needsUpdate = true;
    s = { canvas, ctx, texture, mesh, baseColor: this.baseColor };
    this.surfaces.set(joint, s);
    this.drawBase(s);
    texture.needsUpdate = true;
    return s;
  }

  private drawBase(s: PaintSurface) {
    const { ctx, canvas } = s;
    ctx.save();
    ctx.fillStyle = this.baseColor;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    // subtle seam/grid guide to make UV mapping visible (very light)
    ctx.strokeStyle = 'rgba(0,0,0,0.06)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
      const p = (i / 4) * canvas.width;
      ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, canvas.height); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(canvas.width, p); ctx.stroke();
    }
    ctx.restore();
  }

  repaint(joint: string, part: PartPaint) {
    this._lastPaint[joint] = part;
    const s = this.ensureSurface(joint);
    if (!s) return;
    this.drawBase(s);
    const { ctx, canvas } = s;

    // strokes
    for (const stroke of part.strokes || []) {
      if (!stroke.points?.length) continue;
      ctx.save();
      ctx.strokeStyle = stroke.color;
      ctx.lineWidth = Math.max(1, stroke.size * canvas.width);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      stroke.points.forEach((pt, i) => {
        const x = pt[0] * canvas.width;
        const y = pt[1] * canvas.height;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      });
      ctx.stroke();
      ctx.restore();
    }

    // stickers (drawn on top, editable as objects in state)
    for (const sticker of part.stickers || []) {
      ctx.save();
      const x = sticker.x * canvas.width;
      const y = sticker.y * canvas.height;
      ctx.translate(x, y);
      ctx.rotate(sticker.rotation || 0);
      ctx.font = `${Math.max(10, sticker.size * canvas.width)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(sticker.text, 0, 0);
      ctx.restore();
    }

    s.texture.needsUpdate = true;
  }

  syncAll(paint: Record<string, PartPaint>) {
    // repaint known painted parts; ensure painted ones exist
    const keys = new Set([...Object.keys(this._lastPaint), ...Object.keys(paint || {})]);
    for (const k of keys) {
      const part = paint?.[k] || { strokes: [], stickers: [] };
      // only repaint if changed reference or first time
      if (this._lastPaint[k] !== part) this.repaint(k, part);
    }
  }

  dispose() {
    for (const s of this.surfaces.values()) {
      s.texture.dispose();
      const mat = s.mesh.material as THREE.MeshStandardMaterial;
      if (mat.map === s.texture) { mat.map = null; mat.needsUpdate = true; }
    }
    this.surfaces.clear();
  }
}
