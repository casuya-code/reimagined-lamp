import { getState, removeCameraKeyframe, removeShot, setActiveShot, setState } from '../state/appStore';
import { makePanelDraggable } from '../interactions/panelDragger';

export function mountCameraTimelinePanel(root: HTMLElement) {
  const panel = document.createElement('div');
  panel.className = 'panel camera-timeline-panel';
  panel.style.cssText = 'top:72px;left:660px;width:320px;max-height:calc(100vh - 260px);overflow:auto;display:none;';
  panel.innerHTML = `
    <header data-handle><span>Camera / Shots</span><span class="panel-sub">Timeline</span></header>
    <div class="body">
      <div class="controls wrap" style="margin-bottom:8px;">
        <button class="ghost small" data-cam-add>Add Cam Key</button>
        <button class="ghost small" data-cam-clear>Clear Keys</button>
        <button class="ghost small" data-shot-add>Add Shot</button>
      </div>
      <div class="muted small" style="margin-bottom:6px;">Camera keyframes</div>
      <div data-cam-list style="display:flex;flex-direction:column;gap:4px;margin-bottom:10px;"></div>
      <div class="muted small" style="margin-bottom:6px;">Shots</div>
      <div data-shot-list style="display:flex;flex-direction:column;gap:4px;"></div>
    </div>`;
  root.appendChild(panel);
  makePanelDraggable(panel, panel.querySelector<HTMLElement>('[data-handle]')!);

  const camList = panel.querySelector<HTMLElement>('[data-cam-list]')!;
  const shotList = panel.querySelector<HTMLElement>('[data-shot-list]')!;

  panel.querySelector('[data-cam-add]')?.addEventListener('click', () => window.dispatchEvent(new CustomEvent('studio:add-camera-key')));
  panel.querySelector('[data-cam-clear]')?.addEventListener('click', () => window.dispatchEvent(new CustomEvent('studio:clear-camera-keys')));
  panel.querySelector('[data-shot-add]')?.addEventListener('click', () => window.dispatchEvent(new CustomEvent('studio:add-shot')));

  function render() {
    const s = getState();
    camList.innerHTML = '';
    const cams = [...s.cameraKeyframes].sort((a,b)=>a.time-b.time);
    if (!cams.length) camList.innerHTML = '<div class="muted small">No camera keyframes</div>';
    cams.forEach((k) => {
      const row = document.createElement('div');
      row.style.cssText = 'display:flex;gap:6px;align-items:center;';
      row.innerHTML = `<button class="ghost small" data-go style="flex:1;text-align:left;">t=${k.time.toFixed(2)}s fov=${(k.fov??45).toFixed(0)}</button><button class="ghost small danger-text" data-del>x</button>`;
      row.querySelector('[data-go]')?.addEventListener('click', () => { setState({ currentTime: k.time, playing: false }); window.dispatchEvent(new CustomEvent('studio:goto-shot', { detail: { time: k.time } })); });
      row.querySelector('[data-del]')?.addEventListener('click', () => removeCameraKeyframe(k.id));
      camList.appendChild(row);
    });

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

  return { render, panel };
}
