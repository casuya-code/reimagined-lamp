import { getState, removeCameraKeyframe, removeShot, setActiveShot, setState, updateCameraKeyframe } from '../state/appStore';
import { makePanelDraggable } from '../interactions/panelDragger';

export function mountCameraTimelinePanel(root: HTMLElement) {
  const panel = document.createElement('div');
  panel.className = 'panel camera-timeline-panel';
  panel.style.cssText = 'top:72px;left:660px;width:340px;max-height:calc(100vh - 260px);overflow:auto;display:none;';
  panel.innerHTML = `
    <header data-handle><span>Camera / Shots</span><span class="panel-sub">Timeline</span></header>
    <div class="body">
      <div class="controls wrap" style="margin-bottom:8px;">
        <button class="ghost small" data-cam-add>Add Cam Key</button>
        <button class="ghost small" data-cam-clear>Clear Keys</button>
        <button class="ghost small" data-shot-add>Add Shot</button>
      </div>
      <div class="muted small" style="margin-bottom:6px;">Camera keyframes (click E to edit)</div>
      <div data-cam-list style="display:flex;flex-direction:column;gap:4px;margin-bottom:8px;"></div>
      <div data-cam-editor style="margin-bottom:10px;"></div>
      <div class="muted small" style="margin-bottom:6px;">Shots</div>
      <div data-shot-list style="display:flex;flex-direction:column;gap:4px;"></div>
    </div>`;
  root.appendChild(panel);
  makePanelDraggable(panel, panel.querySelector<HTMLElement>('[data-handle]')!);

  const camList = panel.querySelector<HTMLElement>('[data-cam-list]')!;
  const camEditor = panel.querySelector<HTMLElement>('[data-cam-editor]')!;
  const shotList = panel.querySelector<HTMLElement>('[data-shot-list]')!;
  let selectedCamId: string | null = null;
  let editorSig = '';

  panel.querySelector('[data-cam-add]')?.addEventListener('click', () => window.dispatchEvent(new CustomEvent('studio:add-camera-key')));
  panel.querySelector('[data-cam-clear]')?.addEventListener('click', () => {
    selectedCamId = null;
    window.dispatchEvent(new CustomEvent('studio:clear-camera-keys'));
  });
  panel.querySelector('[data-shot-add]')?.addEventListener('click', () => window.dispatchEvent(new CustomEvent('studio:add-shot')));

  function renderEditor() {
    const key = getState().cameraKeyframes.find(k => k.id === selectedCamId);
    if (!key) {
      editorSig = '';
      camEditor.innerHTML = '';
      return;
    }
    const sig = JSON.stringify(key);
    if (sig === editorSig && camEditor.childElementCount) return;
    editorSig = sig;
    camEditor.innerHTML = `
      <div class="muted small" style="margin-bottom:4px;">Edit key @ ${key.time.toFixed(2)}s</div>
      <div class="axis-grid" style="margin-bottom:4px;">
        <label>Time / FOV</label>
        <input type="number" min="0" step="0.01" data-k="time" value="${key.time}" />
        <input type="number" min="10" max="120" step="1" data-k="fov" value="${key.fov ?? 45}" />
      </div>
      <div class="axis-grid" style="margin-bottom:4px;">
        <label>Roll° / Shake</label>
        <input type="number" min="-180" max="180" step="0.5" data-k="roll" value="${((key.roll ?? 0) * 180 / Math.PI).toFixed(1)}" />
        <input type="number" min="0" max="2" step="0.01" data-k="shake" value="${key.shake ?? 0}" />
      </div>
      <div class="field"><label>Easing</label><select data-k="easing">
        <option value="linear">Linear</option>
        <option value="easeInOut">Ease In-Out</option>
        <option value="easeIn">Ease In</option>
        <option value="easeOut">Ease Out</option>
        <option value="step">Step</option>
        <option value="bezier">Bezier</option>
      </select></div>`;
    const easing = camEditor.querySelector<HTMLSelectElement>('[data-k="easing"]')!;
    easing.value = key.easing || 'easeInOut';
    camEditor.querySelectorAll<HTMLInputElement | HTMLSelectElement>('[data-k]').forEach((el) => {
      el.addEventListener('change', () => {
        const k = el.dataset.k!;
        if (k === 'roll') updateCameraKeyframe(key.id, { roll: Number(el.value) * Math.PI / 180 });
        else if (k === 'time') updateCameraKeyframe(key.id, { time: Number(el.value) });
        else if (k === 'fov') updateCameraKeyframe(key.id, { fov: Number(el.value) });
        else if (k === 'shake') updateCameraKeyframe(key.id, { shake: Math.max(0, Number(el.value)) });
        else updateCameraKeyframe(key.id, { easing: el.value as any });
      });
    });
  }

  function render() {
    const s = getState();
    camList.innerHTML = '';
    const cams = [...s.cameraKeyframes].sort((a,b)=>a.time-b.time);
    if (!cams.length) camList.innerHTML = '<div class="muted small">No camera keyframes</div>';
    cams.forEach((k) => {
      const row = document.createElement('div');
      row.style.cssText = 'display:flex;gap:4px;align-items:center;';
      const roll = Math.round((k.roll ?? 0) * 180 / Math.PI);
      const shake = k.shake ? ` shake=${k.shake.toFixed(2)}` : '';
      row.innerHTML = `<button class="ghost small" data-go style="flex:1;text-align:left;">t=${k.time.toFixed(2)}s fov=${(k.fov??45).toFixed(0)} roll=${roll}°${shake}</button><button class="ghost small ${selectedCamId===k.id?'active':''}" data-edit>E</button><button class="ghost small danger-text" data-del>x</button>`;
      row.querySelector('[data-go]')?.addEventListener('click', () => { setState({ currentTime: k.time, playing: false }); window.dispatchEvent(new CustomEvent('studio:goto-shot', { detail: { time: k.time } })); });
      row.querySelector('[data-edit]')?.addEventListener('click', () => { selectedCamId = selectedCamId === k.id ? null : k.id; editorSig = ''; renderEditor(); render(); });
      row.querySelector('[data-del]')?.addEventListener('click', () => { if (selectedCamId === k.id) { selectedCamId = null; editorSig = ''; } removeCameraKeyframe(k.id); });
      camList.appendChild(row);
    });
    if (selectedCamId && !cams.some(k => k.id === selectedCamId)) { selectedCamId = null; editorSig = ''; }
    renderEditor();

    shotList.innerHTML = '';
    if (!s.shots.length) shotList.innerHTML = '<div class="muted small">No shots</div>';
    s.shots.forEach((shot) => {
      const row = document.createElement('div');
      row.style.cssText = 'display:flex;gap:6px;align-items:center;';
      const active = s.activeShotId === shot.id;
      row.innerHTML = `<button class="ghost small ${active?'active':''}" data-go style="flex:1;text-align:left;">${shot.name} @ ${shot.cameraTime.toFixed(2)}s</button><button class="ghost small danger-text" data-del>x</button>`;
      row.querySelector('[data-go]')?.addEventListener('click', () => { setActiveShot(shot.id); window.dispatchEvent(new CustomEvent('studio:goto-shot', { detail: { time: shot.cameraTime } })); });
      row.querySelector('[data-del]')?.addEventListener('click', () => removeShot(shot.id));
      shotList.appendChild(row);
    });
  }

  render();
  return { render, panel };
}
