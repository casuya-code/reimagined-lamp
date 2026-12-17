import { getState, setState, nlaAddTrack, nlaRemoveTrack, nlaToggleTrackMute, nlaToggleTrackSolo, nlaCreateClipFromRange, nlaDeleteClip, nlaAddStrip, nlaDeleteStrip, nlaUpdateStrip, nlaDuplicateStrip, nlaRenameClip, bakeNlaToBase, nlaMoveTrack, nlaRenameTrack, nlaDuplicateClip, nlaSnapStrip, nlaBakeStripToBase, nlaClear, nlaMuteAllTracks, nlaSoloClear, nlaSplitStrip, nlaDuplicateTrack, nlaTrimClipToKeyframes } from '../state/appStore';
import { makePanelDraggable } from '../interactions/panelDragger';

export function mountNlaPanel(root: HTMLElement) {
  const panel = document.createElement('div');
  panel.className = 'panel nla-panel';
  panel.style.cssText = 'left:16px;bottom:220px;width:380px;max-height:260px;overflow:auto;display:none;';
  panel.innerHTML = `
    <header data-handle>
      <span>NLA (Non-Linear Animation)</span>
      <span class="panel-sub">Tracks / Clips / Strips</span>
    </header>
    <div class="body" style="padding:8px;display:flex;flex-direction:column;gap:8px;">
      <div class="controls wrap">
        <button class="ghost small" data-nla-add-track>Add Track</button>
        <button class="ghost small" data-nla-clip-range>Clip from Range</button>
        <button class="ghost small" data-nla-bake>Bake NLA to Base</button>
        <button class="ghost small" data-nla-mute-all>Mute All</button>
        <button class="ghost small" data-nla-solo-clear>Clear Solo</button>
        <button class="ghost small danger-text" data-nla-clear>Clear NLA</button>
      </div>
      <div class="field"><label style="display:flex;align-items:center;gap:6px;">Clip name <span class="tip" data-tip="Create a clip from the playback range (start/end). Then add it as a strip on a track.">i</span></label><input data-nla-clip-name value="Clip" /></div>
      <canvas data-nla-view width="390" height="70" style="width:100%;height:70px;display:block;border-radius:8px;background:#0f1320;border:1px solid #26304a;"></canvas>
      <div data-nla-tracks></div>
      <div class="muted small" style="font-weight:600;">Clips</div>
      <div data-nla-clips></div>
      <div class="muted small" style="font-weight:600;">Strips</div>
      <div data-nla-strips></div>
    </div>`;
  root.appendChild(panel);
  makePanelDraggable(panel, panel.querySelector<HTMLElement>('[data-handle]')!);

  const tracksEl = panel.querySelector<HTMLElement>('[data-nla-tracks]')!;
  const clipsEl = panel.querySelector<HTMLElement>('[data-nla-clips]')!;
  const stripsEl = panel.querySelector<HTMLElement>('[data-nla-strips]')!;
  const nameInput = panel.querySelector<HTMLInputElement>('[data-nla-clip-name]')!;
  const view = panel.querySelector<HTMLCanvasElement>('[data-nla-view]')!;
  const vctx = view.getContext('2d')!;

  view.addEventListener('pointerdown', (e) => {
    const rect = view.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    setState({ currentTime: ratio * getState().duration, playing: false });
  });
  panel.querySelector('[data-nla-add-track]')?.addEventListener('click', () => { nlaAddTrack('Track'); render(); });
  panel.querySelector('[data-nla-clip-range]')?.addEventListener('click', () => {
    const s = getState();
    nlaCreateClipFromRange(nameInput.value.trim() || 'Clip', s.rangeStart, s.rangeEnd);
    render();
  });
  panel.querySelector('[data-nla-bake]')?.addEventListener('click', () => { bakeNlaToBase(); render(); });
  panel.querySelector('[data-nla-mute-all]')?.addEventListener('click', () => { nlaMuteAllTracks(true); render(); });
  panel.querySelector('[data-nla-solo-clear]')?.addEventListener('click', () => { nlaSoloClear(); render(); });
  panel.querySelector('[data-nla-clear]')?.addEventListener('click', () => { if (confirm('Clear all NLA tracks/clips/strips?')) { nlaClear(); render(); } });

  function render() {
    const s = getState();
    panel.style.display = s.nlaPanelVisible ? '' : 'none';
    // tracks
    tracksEl.innerHTML = '';
    s.nla.tracks.forEach((t) => {
      const row = document.createElement('div');
      row.className = 'controls wrap';
      row.style.marginBottom = '4px';
      row.innerHTML = `<span class="pill">${t.name}</span>
        <button class="ghost small" data-up>Up</button>
        <button class="ghost small" data-down>Down</button>
        <button class="ghost small" data-rename>Rename</button>
        <button class="ghost small" data-dup-track>Dup</button>
        <button class="ghost small" data-mute>${t.muted ? 'Unmute' : 'Mute'}</button>
        <button class="ghost small" data-solo>${t.solo ? 'Unsolo' : 'Solo'}</button>
        <button class="ghost small danger-text" data-del>Delete</button>`;
      row.querySelector('[data-up]')?.addEventListener('click', () => { nlaMoveTrack(t.id, -1); render(); });
      row.querySelector('[data-down]')?.addEventListener('click', () => { nlaMoveTrack(t.id, 1); render(); });
      row.querySelector('[data-rename]')?.addEventListener('click', () => { const n = prompt('Track name', t.name); if (n) { nlaRenameTrack(t.id, n); render(); } });
      row.querySelector('[data-dup-track]')?.addEventListener('click', () => { nlaDuplicateTrack(t.id); render(); });
      row.querySelector('[data-mute]')?.addEventListener('click', () => { nlaToggleTrackMute(t.id); render(); });
      row.querySelector('[data-solo]')?.addEventListener('click', () => { nlaToggleTrackSolo(t.id); render(); });
      row.querySelector('[data-del]')?.addEventListener('click', () => { nlaRemoveTrack(t.id); render(); });
      tracksEl.appendChild(row);
    });
    // clips
    clipsEl.innerHTML = '';
    if (!s.nla.clips.length) clipsEl.innerHTML = '<div class="muted small">No clips yet.</div>';
    s.nla.clips.forEach((c) => {
      const row = document.createElement('div');
      row.className = 'controls wrap';
      row.style.marginBottom = '4px';
      const opts = s.nla.tracks.map(tr => `<option value="${tr.id}">${tr.name}</option>`).join('');
      row.innerHTML = `<span class="pill ok">${c.name} (${c.start.toFixed(2)}-${c.end.toFixed(2)}s)</span>
        <select data-track style="width:120px;">${opts}</select>
        <button class="ghost small" data-add-strip>Add Strip</button>
        <button class="ghost small" data-dup>Duplicate</button>
        <button class="ghost small" data-trim>Trim</button>
        <button class="ghost small" data-rename>Rename</button>
        <button class="ghost small danger-text" data-del>Delete</button>`;
      row.querySelector('[data-add-strip]')?.addEventListener('click', () => {
        const trackId = (row.querySelector('[data-track]') as HTMLSelectElement).value;
        nlaAddStrip(c.id, trackId, s.currentTime); render();
      });
      row.querySelector('[data-dup]')?.addEventListener('click', () => { nlaDuplicateClip(c.id); render(); });
      row.querySelector('[data-trim]')?.addEventListener('click', () => { nlaTrimClipToKeyframes(c.id); render(); });
      row.querySelector('[data-rename]')?.addEventListener('click', () => { const n = prompt('Clip name', c.name); if (n) { nlaRenameClip(c.id, n); render(); } });
      row.querySelector('[data-del]')?.addEventListener('click', () => { nlaDeleteClip(c.id); render(); });
      clipsEl.appendChild(row);
    });
    // strips
    stripsEl.innerHTML = '';
    if (!s.nla.strips.length) stripsEl.innerHTML = '<div class="muted small">No strips. Add a clip to a track.</div>';
    s.nla.strips.forEach((st) => {
      const clip = s.nla.clips.find(c => c.id === st.clipId);
      const track = s.nla.tracks.find(t => t.id === st.trackId);
      const row = document.createElement('div');
      row.style.cssText = 'border:1px solid #26304a;border-radius:8px;padding:6px;margin-bottom:4px;font-size:11px;';
      row.innerHTML = `<div style="display:flex;justify-content:space-between;gap:6px;align-items:center;">
          <span>${clip?.name || 'clip'} → ${track?.name || 'track'}</span>
          <div class="controls">
            <button class="ghost small" data-dup>Dup</button>
            <button class="ghost small" data-split>Split</button>
            <button class="ghost small" data-snap-start>Snap Start</button>
            <button class="ghost small" data-snap-end>Snap End</button>
            <button class="ghost small" data-bake>Bake</button>
            <button class="ghost small" data-mute>${st.muted ? 'Unmute' : 'Mute'}</button>
            <button class="ghost small danger-text" data-del>x</button>
          </div>
        </div>
        <div class="triple" style="margin-top:4px;">
          <label class="muted">Start<input type="number" step="0.05" data-start value="${st.start.toFixed(2)}" style="width:100%;"></label>
          <label class="muted">Len<input type="number" step="0.05" data-len value="${st.length.toFixed(2)}" style="width:100%;"></label>
          <label class="muted">Offset<input type="number" step="0.05" data-off value="${st.offset.toFixed(2)}" style="width:100%;"></label>
        </div>
        <div class="triple" style="margin-top:4px;">
          <label class="muted">BlendIn<input type="number" step="0.05" data-bi value="${st.blendIn.toFixed(2)}" style="width:100%;"></label>
          <label class="muted">BlendOut<input type="number" step="0.05" data-bo value="${st.blendOut.toFixed(2)}" style="width:100%;"></label>
          <label class="muted">Speed<input type="number" step="0.05" data-speed value="${(st.speed ?? 1).toFixed(2)}" style="width:100%;"></label>
        </div>
        <div style="margin-top:4px;"><label class="muted">Repeat<input type="number" min="1" step="1" data-repeat value="${st.repeat ?? 1}" style="width:100%;"></label></div>`;
      row.querySelector('[data-dup]')?.addEventListener('click', () => { nlaDuplicateStrip(st.id); render(); });
      row.querySelector('[data-split]')?.addEventListener('click', () => { nlaSplitStrip(st.id); render(); });
      row.querySelector('[data-snap-start]')?.addEventListener('click', () => { nlaSnapStrip(st.id, 'start'); render(); });
      row.querySelector('[data-snap-end]')?.addEventListener('click', () => { nlaSnapStrip(st.id, 'end'); render(); });
      row.querySelector('[data-bake]')?.addEventListener('click', () => { nlaBakeStripToBase(st.id); render(); });
      row.querySelector('[data-mute]')?.addEventListener('click', () => { nlaUpdateStrip(st.id, { muted: !st.muted }); render(); });
      row.querySelector('[data-del]')?.addEventListener('click', () => { nlaDeleteStrip(st.id); render(); });
      row.querySelector<HTMLInputElement>('[data-start]')?.addEventListener('change', (e) => { nlaUpdateStrip(st.id, { start: Number((e.target as HTMLInputElement).value) }); render(); });
      row.querySelector<HTMLInputElement>('[data-len]')?.addEventListener('change', (e) => { nlaUpdateStrip(st.id, { length: Math.max(0.05, Number((e.target as HTMLInputElement).value)) }); render(); });
      row.querySelector<HTMLInputElement>('[data-off]')?.addEventListener('change', (e) => { nlaUpdateStrip(st.id, { offset: Number((e.target as HTMLInputElement).value) }); render(); });
      row.querySelector<HTMLInputElement>('[data-bi]')?.addEventListener('change', (e) => { nlaUpdateStrip(st.id, { blendIn: Math.max(0, Number((e.target as HTMLInputElement).value)) }); render(); });
      row.querySelector<HTMLInputElement>('[data-bo]')?.addEventListener('change', (e) => { nlaUpdateStrip(st.id, { blendOut: Math.max(0, Number((e.target as HTMLInputElement).value)) }); render(); });
      row.querySelector<HTMLInputElement>('[data-speed]')?.addEventListener('change', (e) => { nlaUpdateStrip(st.id, { speed: Math.max(0.01, Number((e.target as HTMLInputElement).value)) }); render(); });
      row.querySelector<HTMLInputElement>('[data-repeat]')?.addEventListener('change', (e) => { nlaUpdateStrip(st.id, { repeat: Math.max(1, Math.floor(Number((e.target as HTMLInputElement).value) || 1)) }); render(); });
      stripsEl.appendChild(row);
    });

    // mini timeline view
    vctx.clearRect(0,0,view.width,view.height);
    vctx.fillStyle = '#0f1320'; vctx.fillRect(0,0,view.width,view.height);
    const dur = Math.max(0.001, s.duration);
    const toX = (t:number) => (t/dur) * view.width;
    // time grid
    vctx.strokeStyle = '#223055'; vctx.lineWidth = 1;
    for (let i=0;i<=10;i++){ const x=toX((i/10)*dur); vctx.beginPath(); vctx.moveTo(x,0); vctx.lineTo(x,view.height); vctx.stroke(); }
    // strips
    const trackOrder = [...s.nla.tracks].sort((a,b)=>a.order-b.order);
    trackOrder.forEach((t, ti) => {
      const y = 6 + ti * 14;
      vctx.fillStyle = '#8a93ad'; vctx.font = '9px sans-serif'; vctx.fillText(t.name, 2, y+9);
      const strips = s.nla.strips.filter(st => st.trackId === t.id);
      strips.forEach((st) => {
        const clip = s.nla.clips.find(c=>c.id===st.clipId);
        const x = toX(st.start); const w = Math.max(2, toX(st.length));
        vctx.fillStyle = st.muted ? '#555b72' : (t.muted ? '#666' : '#43d6c0');
        vctx.globalAlpha = 0.7;
        vctx.fillRect(x, y, w, 10);
        vctx.globalAlpha = 1;
        vctx.strokeStyle = '#ffffff33'; vctx.strokeRect(x,y,w,10);
        vctx.fillStyle = '#0b0d12'; vctx.fillText((clip?.name||'clip').slice(0,8), x+2, y+8);
      });
    });
    // playhead
    const px = toX(s.currentTime);
    vctx.strokeStyle = '#fff'; vctx.beginPath(); vctx.moveTo(px,0); vctx.lineTo(px,view.height); vctx.stroke();
  }

  return { render, panel };
}
