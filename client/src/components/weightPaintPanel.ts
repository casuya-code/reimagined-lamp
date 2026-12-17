import { getState, setSkinSettings, normalizeSkinWeights, mirrorSkinWeightsLR, clearSkinWeights, clearSkinWeightsForBone, setBindPoseFromCurrent, resetPoseToBindPose, limitSkinInfluences, copyBoneWeights, smoothSkinWeights, pruneSkinWeights, setSkinWeight, smoothAllSkinWeights, invertSkinWeights, autoMapBones } from '../state/appStore';
import { makePanelDraggable } from '../interactions/panelDragger';
import { toast } from './toast';
import { getBoneNames } from '../scene3d/skinnedFigure';

export function mountWeightPaintPanel(root: HTMLElement) {
  const panel = document.createElement('div');
  panel.className = 'panel weight-paint-panel';
  panel.style.cssText = 'right:16px;top:420px;width:320px;max-height:340px;overflow:auto;display:none;';
  const bones = getBoneNames();
  panel.innerHTML = `
    <header data-handle><span>Skinning / Weight Paint</span><span class="panel-sub">Bone weights</span></header>
    <div class="body" style="padding:8px;display:flex;flex-direction:column;gap:8px;">
      <label class="row"><input type="checkbox" data-skin-enabled /> <span>Enable skinned mesh</span></label>
      <div class="field"><label>Active bone</label>
        <select data-skin-bone>${bones.map(b => `<option value="${b}">${b}</option>`).join('')}</select>
      </div>
      <div class="field"><label>Mode</label>
        <select data-skin-mode>
          <option value="paint">Paint (add)</option>
          <option value="erase">Erase</option>
          <option value="smooth">Smooth</option>
        </select>
      </div>
      <div class="field"><label>Brush size</label><input type="range" min="0.02" max="0.8" step="0.01" data-skin-size /></div>
      <div class="field"><label>Strength</label><input type="range" min="0.01" max="1" step="0.01" data-skin-strength /></div>
      <label class="row"><input type="checkbox" data-skin-autonorm /> <span>Auto-normalize</span></label>
      <label class="row"><input type="checkbox" data-skin-mirrorx /> <span>Mirror X brush</span></label>
      <div class="controls wrap">
        <button class="ghost small" data-skin-auto>Auto Weights</button>
        <button class="ghost small" data-skin-auto-y>Auto Weights (Y-Bands)</button>
        <button class="ghost small" data-skin-normalize>Normalize</button>
        <button class="ghost small" data-skin-mirror>Mirror L->R</button>
        <button class="ghost small" data-skin-mode-toggle>Toggle Weight Paint Tool</button>
      </div>
      <div class="controls wrap">
        <button class="ghost small" data-bind-set>Set Bind Pose</button>
        <button class="ghost small" data-bind-reset>Reset to Bind Pose</button>
      </div>
      <div class="controls wrap">
        <button class="ghost small" data-skin-export>Export Weights</button>
        <label class="btn ghost small file-btn">Import Weights<input type="file" accept="application/json" data-skin-import hidden /></label>
        <button class="ghost small danger-text" data-skin-clear>Clear Weights</button>
        <button class="ghost small danger-text" data-skin-clear-bone>Clear Bone</button>
      </div>
      <div class="controls wrap">
        <button class="ghost small" data-bind-model>Bind Selected GLB Skinned Mesh</button>
        <button class="ghost small" data-bind-figure>Use Figure Skeleton</button>
        <button class="ghost small" data-skin-extract>Extract Mesh Weights</button>
        <button class="ghost small" data-skin-reset-skel>Reset Skeleton Pose</button>
        <button class="ghost small" data-skin-automap>Auto-Map Bones</button>
        <button class="ghost small" data-skin-retarget>Retarget Pose (Mapped)</button>
      </div>
      <div class="controls wrap">
        <button class="ghost small" data-skin-limit4>Limit 4 Influences</button>
        <button class="ghost small" data-skin-copy-lr>Copy L->R (bone)</button>
        <button class="ghost small" data-skin-smooth>Smooth Bone</button>
        <button class="ghost small" data-skin-prune>Prune Small</button>
        <button class="ghost small" data-skin-pick>Pick Dominant Bone</button>
        <button class="ghost small" data-skin-smooth-all>Smooth All</button>
        <button class="ghost small" data-skin-invert>Invert Bone</button>
      </div>
      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;"><span class="tip" data-tip="Enable skinned mesh to see a bound deforming body. Use Weight Paint tool and click/drag on the skinned mesh to paint bone influence. Auto Weights assigns by nearest bone.">i</span><span class="muted small">Heatmap: <span style="color:#5b7cff">low</span> → <span style="color:#7dff9a">mid</span> → <span style="color:#ff6b6b">high</span></span></div>
      <div class="muted small" data-skin-status></div>
      <div class="muted small" data-skin-vertex style="margin-top:4px;white-space:pre-wrap;"></div>
      <div class="controls wrap" style="margin-top:4px;">
        <label class="inline">Vertex weight <input type="number" min="0" max="1" step="0.01" data-skin-vert-weight style="width:80px" value="1" /></label>
        <button class="ghost small" data-skin-apply-vert>Apply to Last Vertex</button>
      </div>
    </div>`;
  root.appendChild(panel);
  makePanelDraggable(panel, panel.querySelector<HTMLElement>('[data-handle]')!);

  const enabled = panel.querySelector<HTMLInputElement>('[data-skin-enabled]')!;
  const boneSel = panel.querySelector<HTMLSelectElement>('[data-skin-bone]')!;
  const modeSel = panel.querySelector<HTMLSelectElement>('[data-skin-mode]')!;
  const sizeEl = panel.querySelector<HTMLInputElement>('[data-skin-size]')!;
  const strEl = panel.querySelector<HTMLInputElement>('[data-skin-strength]')!;
  const autoNorm = panel.querySelector<HTMLInputElement>('[data-skin-autonorm]')!;
  const mirrorX = panel.querySelector<HTMLInputElement>('[data-skin-mirrorx]')!;
  const status = panel.querySelector<HTMLElement>('[data-skin-status]')!;
  const vertexInfo = panel.querySelector<HTMLElement>('[data-skin-vertex]')!;

  enabled.addEventListener('change', () => { setSkinSettings({ enabled: enabled.checked }); render(); });
  boneSel.addEventListener('change', () => setSkinSettings({ selectedBone: boneSel.value }));
  modeSel.addEventListener('change', () => setSkinSettings({ mode: modeSel.value as any }));
  sizeEl.addEventListener('input', () => setSkinSettings({ brushSize: Number(sizeEl.value) }));
  strEl.addEventListener('input', () => setSkinSettings({ brushStrength: Number(strEl.value) }));
  autoNorm.addEventListener('change', () => setSkinSettings({ autoNormalize: autoNorm.checked }));
  mirrorX.addEventListener('change', () => setSkinSettings({ mirrorX: mirrorX.checked }));
  panel.querySelector('[data-skin-auto]')?.addEventListener('click', () => {
    window.dispatchEvent(new CustomEvent('studio:auto-skin-weights'));
    toast('Auto weights applied (distance-based). Paint to refine.');
  });
  panel.querySelector('[data-skin-auto-y]')?.addEventListener('click', () => {
    window.dispatchEvent(new CustomEvent('studio:auto-skin-weights-y'));
    toast('Auto weights applied (Y-bands).');
  });
  panel.querySelector('[data-skin-normalize]')?.addEventListener('click', () => { normalizeSkinWeights(); toast('Weights normalized'); render(); });
  panel.querySelector('[data-skin-mirror]')?.addEventListener('click', () => { mirrorSkinWeightsLR(); toast('Weights mirrored L→R'); render(); });
  panel.querySelector('[data-skin-clear]')?.addEventListener('click', () => { clearSkinWeights(); toast('Skin weights cleared'); render(); });
  panel.querySelector('[data-skin-clear-bone]')?.addEventListener('click', () => { const b = getState().skin.selectedBone; if (!b) return; clearSkinWeightsForBone(b); toast(`Cleared weights for ${b}`); render(); });
  panel.querySelector('[data-bind-set]')?.addEventListener('click', () => { setBindPoseFromCurrent(); toast('Bind pose saved'); });
  panel.querySelector('[data-bind-reset]')?.addEventListener('click', () => { if (!resetPoseToBindPose()) toast('No bind pose saved', 'error'); else toast('Reset to bind pose'); });
  panel.querySelector('[data-bind-model]')?.addEventListener('click', () => window.dispatchEvent(new CustomEvent('studio:bind-selected-model')));
  panel.querySelector('[data-bind-figure]')?.addEventListener('click', () => window.dispatchEvent(new CustomEvent('studio:bind-figure')));
  panel.querySelector('[data-skin-extract]')?.addEventListener('click', () => window.dispatchEvent(new CustomEvent('studio:extract-skin-weights')));
  panel.querySelector('[data-skin-reset-skel]')?.addEventListener('click', () => window.dispatchEvent(new CustomEvent('studio:reset-skeleton-pose')));
  panel.querySelector('[data-skin-automap]')?.addEventListener('click', () => {
    const bones = Array.from(panel.querySelectorAll('select[data-skin-bone] option')).map(o => (o as HTMLOptionElement).value);
    if (!bones.length) return toast('No bound bones to map', 'error');
    const map = autoMapBones(bones);
    const count = Object.keys(map).length;
    toast(`Auto-mapped ${count} bones (see skin.boneMap in state)`);
  });
  panel.querySelector('[data-skin-retarget]')?.addEventListener('click', () => window.dispatchEvent(new CustomEvent('studio:retarget-skin-pose')));
  panel.querySelector('[data-skin-limit4]')?.addEventListener('click', () => { limitSkinInfluences(4); toast('Limited to 4 influences per vertex'); });
  panel.querySelector('[data-skin-copy-lr]')?.addEventListener('click', () => {
    const b = getState().skin.selectedBone; if (!b) return;
    const map: Record<string,string> = { shoulderL:'shoulderR', upperArmL:'upperArmR', forearmL:'forearmR', handL:'handR', thighL:'thighR', shinL:'shinR', footL:'footR' };
    const to = map[b]; if (!to) return toast('Select a left-side bone first', 'error');
    copyBoneWeights(b, to); toast(`Copied weights ${b} → ${to}`);
  });
  panel.querySelector('[data-skin-smooth]')?.addEventListener('click', () => { const b = getState().skin.selectedBone; if (!b) return; smoothSkinWeights(b, 2); toast(`Smoothed ${b}`); });
  panel.querySelector('[data-skin-prune]')?.addEventListener('click', () => { pruneSkinWeights(0.01); toast('Pruned small weights'); });
  panel.querySelector('[data-skin-smooth-all]')?.addEventListener('click', () => { smoothAllSkinWeights(1); toast('Smoothed all bone weights'); });
  panel.querySelector('[data-skin-invert]')?.addEventListener('click', () => { const b = getState().skin.selectedBone; if (!b) return; invertSkinWeights(b); toast(`Inverted ${b}`); });
  panel.querySelector('[data-skin-pick]')?.addEventListener('click', () => {
    const d = (window as any).__lastSkinVertex as { index: number; weights: Record<string, number> } | undefined;
    if (!d) return toast('Paint/select a vertex first', 'error');
    let bestBone = ''; let bestW = -1;
    for (const [b,w] of Object.entries(d.weights || {})) { if (w > bestW) { bestW = w; bestBone = b; } }
    if (bestBone) { setSkinSettings({ selectedBone: bestBone }); toast(`Selected bone: ${bestBone}`); render(); }
  });
  panel.querySelector('[data-skin-apply-vert]')?.addEventListener('click', () => {
    const d = (window as any).__lastSkinVertex as { index: number; weights: Record<string, number> } | undefined;
    const bone = getState().skin.selectedBone;
    if (!d || !bone) return toast('Pick a vertex and bone first', 'error');
    const v = Number((panel.querySelector('[data-skin-vert-weight]') as HTMLInputElement).value);
    setSkinWeight(bone, d.index, v);
    toast(`Set ${bone} weight=${v} on vertex ${d.index}`);
  });
  panel.querySelector('[data-skin-export]')?.addEventListener('click', () => {
    const s = getState().skin;
    const blob = new Blob([JSON.stringify({ version: 1, weights: s.weights, selectedBone: s.selectedBone, bindPose: s.bindPose, boneMap: s.boneMap }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'skin-rig.json'; a.click(); URL.revokeObjectURL(a.href);
  });
  panel.querySelector<HTMLInputElement>('[data-skin-import]')?.addEventListener('change', async (e) => {
    const file = (e.target as HTMLInputElement).files?.[0]; if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (data && data.weights && typeof data.weights === 'object') {
        setSkinSettings({ weights: data.weights, enabled: true, bindPose: data.bindPose || getState().skin.bindPose, boneMap: data.boneMap || getState().skin.boneMap });
        toast('Skin rig imported'); render();
      }
      else toast('Invalid skin rig file', 'error');
    } catch (err) { toast((err as Error).message, 'error'); }
    (e.target as HTMLInputElement).value = '';
  });
  panel.querySelector('[data-skin-mode-toggle]')?.addEventListener('click', () => {
    const s = getState();
    const next = s.tool === 'weight-paint' ? 'orbit' : 'weight-paint';
    // import lazily via window event to avoid circular dep
    window.dispatchEvent(new CustomEvent('studio:set-tool', { detail: { tool: next } }));
    toast(next === 'weight-paint' ? 'Weight paint tool active' : 'Weight paint tool off');
  });

  function render() {
    const s = getState();
    panel.style.display = s.weightPaintVisible ? '' : 'none';
    enabled.checked = s.skin.enabled;
    boneSel.value = s.skin.selectedBone || 'hips';
    modeSel.value = s.skin.mode;
    sizeEl.value = String(s.skin.brushSize);
    strEl.value = String(s.skin.brushStrength);
    autoNorm.checked = !!s.skin.autoNormalize;
    mirrorX.checked = !!s.skin.mirrorX;
    const painted = Object.keys(s.skin.weights).length;
    const mapped = Object.keys(s.skin.boneMap || {}).length;
    status.textContent = `Bone: ${s.skin.selectedBone || '-'} � painted: ${painted} � mapped: ${mapped} � tool: ${s.tool} � bindPose: ${Object.keys(s.skin.bindPose||{}).length ? 'set' : 'none'}`;
  }

  window.addEventListener('studio:skin-vertex', ((e: CustomEvent) => {
    const d = e.detail || {};
    vertexInfo.textContent = d.text || '';
  }) as EventListener);
  window.addEventListener('studio:skin-bones', ((e: CustomEvent) => {
    const bones = (e.detail?.bones || []) as string[];
    if (!bones.length) return;
    const current = boneSel.value;
    boneSel.innerHTML = bones.map(b => `<option value="${b}">${b}</option>`).join('');
    if (bones.includes(current)) boneSel.value = current;
  }) as EventListener);
  return { render, panel };
  return { render, panel };
}
