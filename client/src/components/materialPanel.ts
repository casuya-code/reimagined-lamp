import { getState, updateProp, updateSettings } from '../state/appStore';
import { makePanelDraggable } from '../interactions/panelDragger';
import { toast } from './toast';
import { ASSET_LIMITS, checkAssetSize } from '../utils/assetLimits';
import { putAssetFile } from '../utils/assetStore';
import type { PbrMaterial } from '../types/studio.types';

export function mountMaterialPanel(root: HTMLElement) {
  const panel = document.createElement('div');
  panel.className = 'panel material-panel';
  panel.style.cssText = 'left:16px;top:420px;width:320px;max-height:340px;overflow:auto;display:none;';
  panel.innerHTML = `
    <header data-handle><span>PBR / UV Material</span><span class="panel-sub">Selected prop</span></header>
    <div class="body" style="padding:8px;display:flex;flex-direction:column;gap:8px;">
      <div class="muted small" data-mat-target>No prop selected.</div>
      <div class="triple">
        <div class="field"><label>Color</label><input type="color" data-mat-color value="#7c6cff" /></div>
        <div class="field"><label>Metal</label><input type="range" min="0" max="1" step="0.01" data-mat-metal value="0.2" /></div>
        <div class="field"><label>Rough</label><input type="range" min="0" max="1" step="0.01" data-mat-rough value="0.5" /></div>
      </div>
      <div class="triple">
        <div class="field"><label>Emissive</label><input type="color" data-mat-emissive value="#000000" /></div>
        <div class="field"><label>Emissive Int</label><input type="range" min="0" max="5" step="0.05" data-mat-emissive-int value="0" /></div>
        <div class="field"><label>Opacity</label><input type="range" min="0" max="1" step="0.01" data-mat-opacity value="1" /></div>
      </div>
      <div class="controls wrap">
        <label class="ghost small btn file-btn">Base Map<input type="file" accept="image/*" data-map-base hidden /></label>
        <label class="ghost small btn file-btn">Normal<input type="file" accept="image/*" data-map-normal hidden /></label>
        <label class="ghost small btn file-btn">Roughness<input type="file" accept="image/*" data-map-rough hidden /></label>
      </div>
      <div class="controls wrap">
        <label class="ghost small btn file-btn">Metalness<input type="file" accept="image/*" data-map-metal hidden /></label>
        <label class="ghost small btn file-btn">Emissive Map<input type="file" accept="image/*" data-map-emissive hidden /></label>
        <label class="ghost small btn file-btn">AO Map<input type="file" accept="image/*" data-map-ao hidden /></label>
      </div>
      <div class="triple">
        <div class="field"><label>UV Scale X</label><input type="number" step="0.1" data-uv-sx value="1" /></div>
        <div class="field"><label>UV Scale Y</label><input type="number" step="0.1" data-uv-sy value="1" /></div>
        <div class="field"><label>UV Rot</label><input type="number" step="0.1" data-uv-rot value="0" /></div>
      </div>
      <div class="triple">
        <div class="field"><label>UV Off X</label><input type="number" step="0.01" data-uv-ox value="0" /></div>
        <div class="field"><label>UV Off Y</label><input type="number" step="0.01" data-uv-oy value="0" /></div>
        <div class="field"><label>Wireframe</label><select data-mat-wire><option value="off">Off</option><option value="on">On</option></select></div>
      </div>
      <div class="field"><label>LOD distance (0=off, model props)</label><input type="number" min="0" max="500" step="0.5" data-prop-lod value="0" /></div>
      <div class="controls wrap">
        <button class="ghost small" data-mat-clear>Clear Maps</button>
        <button class="ghost small" data-mat-preset="plastic">Plastic</button>
        <button class="ghost small" data-mat-preset="metal">Metal</button>
        <button class="ghost small" data-mat-preset="glass">Glass</button>
        <button class="ghost small" data-mat-apply-figure>Apply to Figure</button>
      </div>
      <div class="controls wrap">
        <button class="ghost small" data-mat-copy>Copy Material</button>
        <button class="ghost small" data-mat-paste>Paste Material</button>
        <button class="ghost small" data-mat-apply-all>Apply to All Props</button>
      </div>
      <div class="muted small" style="font-weight:600;">UV Preview (base map)</div>
      <canvas data-uv-preview width="280" height="160" style="width:100%;height:160px;background:#0f1320;border-radius:8px;border:1px solid #26304a;"></canvas>
    </div>`;
  root.appendChild(panel);
  makePanelDraggable(panel, panel.querySelector<HTMLElement>('[data-handle]')!);

  const targetEl = panel.querySelector<HTMLElement>('[data-mat-target]')!;
  const color = panel.querySelector<HTMLInputElement>('[data-mat-color]')!;
  const metal = panel.querySelector<HTMLInputElement>('[data-mat-metal]')!;
  const rough = panel.querySelector<HTMLInputElement>('[data-mat-rough]')!;
  const emissive = panel.querySelector<HTMLInputElement>('[data-mat-emissive]')!;
  const emissiveInt = panel.querySelector<HTMLInputElement>('[data-mat-emissive-int]')!;
  const opacity = panel.querySelector<HTMLInputElement>('[data-mat-opacity]')!;
  const uvSx = panel.querySelector<HTMLInputElement>('[data-uv-sx]')!;
  const uvSy = panel.querySelector<HTMLInputElement>('[data-uv-sy]')!;
  const uvRot = panel.querySelector<HTMLInputElement>('[data-uv-rot]')!;
  const uvOx = panel.querySelector<HTMLInputElement>('[data-uv-ox]')!;
  const uvOy = panel.querySelector<HTMLInputElement>('[data-uv-oy]')!;
  const wire = panel.querySelector<HTMLSelectElement>('[data-mat-wire]')!;
  const uvCanvas = panel.querySelector<HTMLCanvasElement>('[data-uv-preview]')!;
  const uvCtx = uvCanvas.getContext('2d')!;

  function getMat(): PbrMaterial {
    const s = getState();
    const p = s.props.find(x => x.id === s.selectedPropId);
    return { color: p?.color || '#7c6cff', metalness: 0.2, roughness: 0.5, ...(p?.material || {}) };
  }
  function patchMat(patch: Partial<PbrMaterial>) {
    const s = getState();
    const p = s.props.find(x => x.id === s.selectedPropId);
    if (!p) return;
    const mat = { ...getMat(), ...patch };
    updateProp(p.id, { color: mat.color, material: mat } as any);
    render();
  }

  function bindFile(sel: string, key: keyof PbrMaterial) {
    panel.querySelector<HTMLInputElement>(sel)?.addEventListener('change', async (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;
      if (!checkAssetSize(file, ASSET_LIMITS.texture, 'Texture map')) { (e.target as HTMLInputElement).value = ''; return; }
      try {
        const url = await putAssetFile(file);
        patchMat({ [key]: url } as any);
        toast(`${String(key)} loaded`);
      } catch (err) { toast((err as Error).message, 'error'); }
      (e.target as HTMLInputElement).value = '';
    });
  }
  bindFile('[data-map-base]', 'baseMap');
  bindFile('[data-map-normal]', 'normalMap');
  bindFile('[data-map-rough]', 'roughnessMap');
  bindFile('[data-map-metal]', 'metalnessMap');
  bindFile('[data-map-emissive]', 'emissiveMap');
  bindFile('[data-map-ao]', 'aoMap');

  color.addEventListener('input', () => patchMat({ color: color.value }));
  metal.addEventListener('input', () => patchMat({ metalness: Number(metal.value) }));
  rough.addEventListener('input', () => patchMat({ roughness: Number(rough.value) }));
  emissive.addEventListener('input', () => patchMat({ emissive: emissive.value }));
  emissiveInt.addEventListener('input', () => patchMat({ emissiveIntensity: Number(emissiveInt.value) }));
  opacity.addEventListener('input', () => patchMat({ opacity: Number(opacity.value), transparent: Number(opacity.value) < 1 }));
  uvSx.addEventListener('change', () => { const m = getMat(); patchMat({ uvScale: [Number(uvSx.value), m.uvScale?.[1] ?? 1] }); });
  uvSy.addEventListener('change', () => { const m = getMat(); patchMat({ uvScale: [m.uvScale?.[0] ?? 1, Number(uvSy.value)] }); });
  uvRot.addEventListener('change', () => patchMat({ uvRotation: Number(uvRot.value) }));
  uvOx.addEventListener('change', () => { const m = getMat(); patchMat({ uvOffset: [Number(uvOx.value), m.uvOffset?.[1] ?? 0] }); });
  uvOy.addEventListener('change', () => { const m = getMat(); patchMat({ uvOffset: [m.uvOffset?.[0] ?? 0, Number(uvOy.value)] }); });
  wire.addEventListener('change', () => patchMat({ wireframe: wire.value === 'on' }));
  const lodInput = panel.querySelector<HTMLInputElement>('[data-prop-lod]')!;
  lodInput.addEventListener('change', () => {
    const s = getState();
    const p = s.props.find(x => x.id === s.selectedPropId);
    if (!p) return;
    updateProp(p.id, { lodDistance: Math.max(0, Number(lodInput.value) || 0) } as any);
  });
  panel.querySelector('[data-mat-clear]')?.addEventListener('click', () => {
    patchMat({ baseMap: undefined, normalMap: undefined, roughnessMap: undefined, metalnessMap: undefined, emissiveMap: undefined, aoMap: undefined });
    toast('Maps cleared');
  });
  panel.querySelectorAll<HTMLButtonElement>('[data-mat-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const p = btn.dataset.matPreset;
      if (p === 'plastic') patchMat({ metalness: 0.05, roughness: 0.35, opacity: 1, transparent: false, emissive: '#000000', emissiveIntensity: 0, wireframe: false });
      if (p === 'metal') patchMat({ metalness: 1, roughness: 0.2, opacity: 1, transparent: false, emissive: '#000000', emissiveIntensity: 0, wireframe: false });
      if (p === 'glass') patchMat({ metalness: 0.1, roughness: 0.05, opacity: 0.35, transparent: true, emissive: '#88ccff', emissiveIntensity: 0.1, wireframe: false });
    });
  });
  panel.querySelector('[data-mat-apply-figure]')?.addEventListener('click', () => {
    const m = getMat();
    updateSettings({
      figure: {
        color: m.color,
        metalness: m.metalness ?? 0.2,
        roughness: m.roughness ?? 0.5,
        emissive: m.emissive,
        emissiveIntensity: m.emissiveIntensity,
        opacity: m.opacity,
        wireframe: m.wireframe,
        baseMap: m.baseMap,
        normalMap: m.normalMap,
        roughnessMap: m.roughnessMap,
        metalnessMap: m.metalnessMap,
        emissiveMap: m.emissiveMap,
        aoMap: m.aoMap,
        uvScale: m.uvScale,
        uvOffset: m.uvOffset,
        uvRotation: m.uvRotation,
      },
    });
    toast('Applied material to figure');
  });
  let matClipboard: PbrMaterial | null = null;
  panel.querySelector('[data-mat-copy]')?.addEventListener('click', () => { matClipboard = { ...getMat() }; toast('Material copied'); });
  panel.querySelector('[data-mat-paste]')?.addEventListener('click', () => { if (!matClipboard) return toast('No material copied', 'error'); patchMat({ ...matClipboard }); toast('Material pasted'); });
  panel.querySelector('[data-mat-apply-all]')?.addEventListener('click', () => {
    const s = getState(); const m = getMat();
    for (const p of s.props) updateProp(p.id, { color: m.color, material: { ...m } } as any);
    toast('Material applied to all props'); render();
  });

  function drawUvPreview(mat: PbrMaterial, kind?: string) {
    uvCtx.clearRect(0,0,uvCanvas.width,uvCanvas.height);
    uvCtx.fillStyle = '#0f1320';
    uvCtx.fillRect(0,0,uvCanvas.width,uvCanvas.height);
    // grid
    uvCtx.strokeStyle = '#233055';
    uvCtx.lineWidth = 1;
    for (let i=0;i<=4;i++){ const y=(i/4)*uvCanvas.height; uvCtx.beginPath(); uvCtx.moveTo(0,y); uvCtx.lineTo(uvCanvas.width,y); uvCtx.stroke(); }
    for (let i=0;i<=4;i++){ const x=(i/4)*uvCanvas.width; uvCtx.beginPath(); uvCtx.moveTo(x,0); uvCtx.lineTo(x,uvCanvas.height); uvCtx.stroke(); }
    const drawUvOverlay = () => {
      // draw simple UV islands by primitive type
      uvCtx.strokeStyle = '#43d6c0';
      uvCtx.lineWidth = 1;
      const pad = 10; const w = uvCanvas.width - pad*2; const h = uvCanvas.height - pad*2;
      const rect = (x:number,y:number,rw:number,rh:number)=>{ uvCtx.strokeRect(pad+x*w, pad+y*h, rw*w, rh*h); };
      if (kind === 'sphere') {
        // sphere UV is a single full-space island
        uvCtx.strokeRect(pad,pad,w,h);
        uvCtx.beginPath(); uvCtx.moveTo(pad,pad+h/2); uvCtx.lineTo(pad+w,pad+h/2); uvCtx.stroke();
      } else if (kind === 'cone') {
        rect(0,0,1,0.7); rect(0.25,0.72,0.5,0.26);
      } else if (kind === 'plane') {
        uvCtx.strokeRect(pad,pad,w,h);
      } else {
        // box: 6 faces laid out
        const cols=4, rows=3; const cw=w/cols, rh=h/rows;
        const faces = [[1,0],[0,1],[1,1],[2,1],[3,1],[1,2]];
        faces.forEach(([c,r])=>{ uvCtx.strokeRect(pad+c*cw, pad+r*rh, cw, rh); });
      }
      uvCtx.fillStyle = '#c8d2f0';
      uvCtx.font = '11px sans-serif';
      uvCtx.fillText(`UV 0..1 (${kind||'box'})`, 14, 24);
    };
    if (mat.baseMap) {
      const img = new Image();
      img.onload = () => { uvCtx.drawImage(img, 0, 0, uvCanvas.width, uvCanvas.height); drawUvOverlay(); };
      img.src = mat.baseMap;
    } else {
      uvCtx.fillStyle = mat.color || '#7c6cff';
      uvCtx.globalAlpha = 0.25;
      uvCtx.fillRect(0,0,uvCanvas.width,uvCanvas.height);
      uvCtx.globalAlpha = 1;
      drawUvOverlay();
    }
  }

  let manualVisible = false;
  // expose toggle via custom event/button
  (panel as any).__toggle = () => { manualVisible = !manualVisible; render(); };
  panel.querySelector('[data-handle]')?.addEventListener('dblclick', () => { manualVisible = false; panel.style.display = 'none'; });

  function render() {
    const s = getState();
    const p = s.props.find(x => x.id === s.selectedPropId);
    // visibility controlled by toggle button; keep visible if manually shown
    // but don't force-hide here (toggle button handles it)
    if (!p) { targetEl.textContent = 'No prop selected. Select a prop to edit PBR/UV.'; drawUvPreview({ color: '#7c6cff', metalness: 0.2, roughness: 0.5 }, 'box'); return; }
    const m = getMat();
    targetEl.textContent = `Editing: ${p.name} (${p.kind})`;
    color.value = m.color || p.color || '#7c6cff';
    metal.value = String(m.metalness ?? 0.2);
    rough.value = String(m.roughness ?? 0.5);
    emissive.value = m.emissive || '#000000';
    emissiveInt.value = String(m.emissiveIntensity ?? 0);
    opacity.value = String(m.opacity ?? 1);
    uvSx.value = String(m.uvScale?.[0] ?? 1);
    uvSy.value = String(m.uvScale?.[1] ?? 1);
    uvRot.value = String(m.uvRotation ?? 0);
    uvOx.value = String(m.uvOffset?.[0] ?? 0);
    uvOy.value = String(m.uvOffset?.[1] ?? 0);
    wire.value = m.wireframe ? 'on' : 'off';
    if (document.activeElement !== lodInput) lodInput.value = String((p as any).lodDistance ?? 0);
    drawUvPreview(m, p.kind);
  }
  return { render, panel };
}
