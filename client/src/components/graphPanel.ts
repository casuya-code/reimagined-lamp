import { getState, samplePoseAt, setState, setJointRotationAtKeyframe, moveKeyframe, deleteKeyframeById, captureKeyframe, pushHistory, setKeyframeEasing, samplePropertyTrackValue, movePropertyTrackKey, removePropertyTrackKey } from '../state/appStore';
import { makePanelDraggable } from '../interactions/panelDragger';

export function mountGraphPanel(root: HTMLElement) {
  const panel = document.createElement('div');
  panel.className = 'panel graph-panel';
  panel.style.cssText = 'right:16px;bottom:220px;width:420px;';
  panel.innerHTML = `
    <header data-handle>
      <span>Curve Graph</span>
      <span class="panel-sub" data-graph-label>Selected joint</span>
    </header>
    <div class="body" style="padding:8px;">
      <div class="row" style="gap:8px;margin-bottom:8px;align-items:center;">
        <label class="small">Source
          <select data-graph-source><option value="joint">Joint rotation</option><option value="track">Property track</option></select>
        </label>
        <select data-graph-track style="max-width:220px;"></select>
      </div>
      <canvas data-graph width="520" height="220" style="width:100%;height:220px;display:block;border-radius:8px;background:#0f1320;cursor:crosshair;"></canvas>
      <div style="margin-top:6px;display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
        <span class="tip" data-tip="Red=X Green=Y Blue=Z. Click key to select/drag. Double-click add key. Delete removes selected key. Select a key then set easing/bezier below.">i</span>
        <span class="muted small" data-graph-sel>Editable keyframes</span>
      </div>
      <div style="margin-top:8px;display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
        <label class="small">Key easing
          <select data-kf-easing>
            <option value="">(default)</option>
            <option value="linear">linear</option>
            <option value="easeIn">easeIn</option>
            <option value="easeOut">easeOut</option>
            <option value="easeInOut">easeInOut</option>
            <option value="step">step</option>
            <option value="bezier">bezier</option>
          </select>
        </label>
        <button class="ghost small" data-add-key>Add Key</button>
        <button class="ghost small danger-text" data-del-key>Delete Key</button>
        <button class="ghost small" data-ease-smooth>Smooth</button>
        <button class="ghost small" data-ease-linear>Linear</button>
      </div>
      <div data-bezier-wrap style="margin-top:8px;display:none;">
        <div class="muted small" style="margin-bottom:4px;">Bezier handles (drag points)</div>
        <canvas data-bezier width="180" height="180" style="width:180px;height:180px;border-radius:8px;background:#0f1320;cursor:crosshair;display:block;"></canvas>
        <div class="muted small" data-bezier-val style="margin-top:4px;"></div>
      </div>
    </div>`;
  root.appendChild(panel);
  makePanelDraggable(panel, panel.querySelector<HTMLElement>('[data-handle]')!);
  const canvas = panel.querySelector<HTMLCanvasElement>('[data-graph]')!;
  const label = panel.querySelector<HTMLElement>('[data-graph-label]')!;
  const selLabel = panel.querySelector<HTMLElement>('[data-graph-sel]')!;
  const easingSel = panel.querySelector<HTMLSelectElement>('[data-kf-easing]')!;
  const bezierWrap = panel.querySelector<HTMLElement>('[data-bezier-wrap]')!;
  const bezierCanvas = panel.querySelector<HTMLCanvasElement>('[data-bezier]')!;
  const bezierVal = panel.querySelector<HTMLElement>('[data-bezier-val]')!;
  const sourceSel = panel.querySelector<HTMLSelectElement>('[data-graph-source]')!;
  const trackSel = panel.querySelector<HTMLSelectElement>('[data-graph-track]')!;
  const bctx = bezierCanvas.getContext('2d')!;
  const ctx = canvas.getContext('2d')!;

  type Sel = { keyframeId: string; axis: 'x'|'y'|'z' } | null;
  let selected: Sel = null;
  let dragging: Sel = null;
  let selectedTrackKey: { trackId: string; keyId: string } | null = null;
  let draggingTrackKey: { trackId: string; keyId: string } | null = null;

  const colors: Array<{ key: 'x'|'y'|'z'; color: string }> = [
    { key: 'x', color: '#ff6b7a' },
    { key: 'y', color: '#7dff9a' },
    { key: 'z', color: '#6aa8ff' },
  ];

  function getPlot(joint: string) {
    const s = getState();
    const duration = Math.max(0.001, s.duration);
    const samples = 200;
    let min = -1, max = 1;
    for (let i = 0; i <= samples; i++) {
      const t = (i / samples) * duration;
      const pose = samplePoseAt(t)[joint] || { x: 0, y: 0, z: 0 };
      min = Math.min(min, pose.x, pose.y, pose.z);
      max = Math.max(max, pose.x, pose.y, pose.z);
    }
    const pad = Math.max(0.2, (max - min) * 0.15);
    min -= pad; max += pad;
    const mapY = (v: number) => canvas.height - ((v - min) / (max - min || 1)) * canvas.height;
    const unmapY = (py: number) => min + ((canvas.height - py) / canvas.height) * (max - min || 1);
    const mapX = (t: number) => (t / duration) * canvas.width;
    const unmapX = (px: number) => (px / canvas.width) * duration;
    return { duration, mapX, mapY, unmapX, unmapY, min, max };
  }

  function hitTest(e: PointerEvent) {
    const s = getState();
    const joint = s.selectedJoint;
    if (!joint) return null;
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) * (canvas.width / rect.width);
    const y = (e.clientY - rect.top) * (canvas.height / rect.height);
    const { mapX, mapY } = getPlot(joint);
    const keyframes = s.keyframes.filter((k) => k.joints && k.joints[joint]);
    let best: { keyframeId: string; axis: 'x'|'y'|'z'; d: number } | null = null;
    for (const kf of keyframes) {
      const pose = kf.joints[joint];
      for (const ch of colors) {
        const px = mapX(kf.time);
        const py = mapY(pose[ch.key]);
        const d = Math.hypot(px - x, py - y);
        if (d <= 8 && (!best || d < best.d)) best = { keyframeId: kf.id, axis: ch.key, d };
      }
    }
    return best;
  }

  panel.addEventListener('pointerdown', () => { (window as any).__studioLastPanel = 'graph'; });
  canvas.addEventListener('pointerdown', (e) => {
    const s = getState();
    if (sourceSel.value === 'track') {
      const tracks = ((s as any).tracks || []) as any[];
      const track = tracks.find((t:any)=>t.id===trackSel.value) || tracks[0];
      if (!track) return;
      const rect = canvas.getBoundingClientRect();
      const x = (e.clientX - rect.left) * (canvas.width / rect.width);
      const y = (e.clientY - rect.top) * (canvas.height / rect.height);
      const duration = Math.max(0.001, s.duration);
      let min = Infinity, max = -Infinity;
      for (const k of (track.keys||[])) { min = Math.min(min, Number(k.value)); max = Math.max(max, Number(k.value)); }
      if (!Number.isFinite(min) || !Number.isFinite(max)) { min = -1; max = 1; }
      if (Math.abs(max-min) < 0.001) { min -= 1; max += 1; }
      const pad = (max-min) * 0.15; min -= pad; max += pad;
      const mapX = (t:number)=> (t/duration)*canvas.width;
      const mapY = (v:number)=> canvas.height - ((v-min)/(max-min||1))*canvas.height;
      let best:any=null;
      for (const k of (track.keys||[])) {
        const d = Math.hypot(mapX(k.time)-x, mapY(Number(k.value))-y);
        if (d <= 8 && (!best || d < best.d)) best = { keyId:k.id, d };
      }
      if (best) {
        selectedTrackKey = { trackId: track.id, keyId: best.keyId };
        draggingTrackKey = selectedTrackKey;
        canvas.setPointerCapture(e.pointerId);
        selLabel.textContent = 'Selected track key (drag to edit, Del to remove)';
        return;
      }
      const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
      setState({ currentTime: ratio * getState().duration, playing: false });
      return;
    }

    const joint = s.selectedJoint;
    if (!joint) return;
    const hit = hitTest(e);
    if (hit) {
      selected = { keyframeId: hit.keyframeId, axis: hit.axis };
      dragging = selected;
      pushHistory();
      canvas.setPointerCapture(e.pointerId);
      selLabel.textContent = `Selected ${hit.axis.toUpperCase()} key`;
      return;
    }
    const rect = canvas.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    setState({ currentTime: ratio * getState().duration, playing: false });
  });

  canvas.addEventListener('pointermove', (e) => {
    if (draggingTrackKey && sourceSel.value === 'track') {
      const s = getState();
      const tracks = ((s as any).tracks || []) as any[];
      const track = tracks.find((t:any)=>t.id===draggingTrackKey!.trackId);
      if (!track) return;
      const rect = canvas.getBoundingClientRect();
      const x = (e.clientX - rect.left) * (canvas.width / rect.width);
      const y = (e.clientY - rect.top) * (canvas.height / rect.height);
      const duration = Math.max(0.001, s.duration);
      let min = Infinity, max = -Infinity;
      for (const k of (track.keys||[])) { min = Math.min(min, Number(k.value)); max = Math.max(max, Number(k.value)); }
      if (!Number.isFinite(min) || !Number.isFinite(max)) { min = -1; max = 1; }
      if (Math.abs(max-min) < 0.001) { min -= 1; max += 1; }
      const pad = (max-min) * 0.15; min -= pad; max += pad;
      const t = Math.max(0, Math.min(duration, (x / canvas.width) * duration));
      const v = min + ((canvas.height - y) / canvas.height) * (max - min || 1);
      const nextTracks = tracks.map((tr:any)=> tr.id!==track.id ? tr : ({ ...tr, keys: (tr.keys||[]).map((k:any)=> k.id===draggingTrackKey!.keyId ? { ...k, time: t, value: v } : k).sort((a:any,b:any)=>a.time-b.time) }));
      setState({ ...( { tracks: nextTracks } as any), dirty: true });
      return;
    }
    if (!dragging) return;
    const s = getState();
    const joint = s.selectedJoint;
    if (!joint) return;
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) * (canvas.width / rect.width);
    const y = (e.clientY - rect.top) * (canvas.height / rect.height);
    const { unmapX, unmapY } = getPlot(joint);
    const t = Math.max(0, Math.min(s.duration, unmapX(x)));
    const v = unmapY(y);
    // apply value then time without spamming history
    setJointRotationAtKeyframe(dragging.keyframeId, joint, dragging.axis, v, { recordHistory: false });
    moveKeyframe(dragging.keyframeId, t, { recordHistory: false });
  });

  const endDrag = (e: PointerEvent) => { if (dragging) { dragging = null; canvas.releasePointerCapture?.(e.pointerId); } if (draggingTrackKey) { draggingTrackKey = null; canvas.releasePointerCapture?.(e.pointerId); } };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  canvas.addEventListener('dblclick', (e) => {
    const s = getState();
    const joint = s.selectedJoint;
    if (!joint) return;
    const rect = canvas.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    const t = ratio * s.duration;
    setState({ currentTime: t, playing: false });
    captureKeyframe(t); // creates key with sampled pose at time
    // If user double-clicked near a curve, nudge that axis to clicked value.
    const { unmapY } = getPlot(joint);
    const y = (e.clientY - rect.top) * (canvas.height / rect.height);
    const val = unmapY(y);
    const hit = hitTest(e as unknown as PointerEvent);
    // find keyframe at t
    const kf = getState().keyframes.find(k => Math.abs(k.time - Math.max(0,Math.min(getState().duration,t))) < 0.001);
    if (kf && hit) {
      setJointRotationAtKeyframe(kf.id, joint, hit.axis, val);
    }
  });

  window.addEventListener('keydown', (e) => {
    const tag = (e.target as HTMLElement | null)?.tagName?.toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select' || (e.target as HTMLElement | null)?.isContentEditable) return;
    if (panel.style.display === 'none') return;
    if ((window as any).__studioLastPanel === 'nodes') return;
    if (e.key === 'Delete' || e.key === 'Backspace') {
      if (sourceSel.value === 'track' && selectedTrackKey) {
        removePropertyTrackKey(selectedTrackKey.trackId, selectedTrackKey.keyId);
        selectedTrackKey = null;
        selLabel.textContent = 'Selected track key deleted';
        e.preventDefault();
        return;
      }
      if (!selected) return;
      deleteKeyframeById(selected.keyframeId);
      selected = null;
      selLabel.textContent = 'Selected key deleted';
      e.preventDefault();
    }
  });

  easingSel.addEventListener('change', () => {
    if (!selected) return;
    const kf = getState().keyframes.find(k => k.id === selected!.keyframeId);
    if (!kf) return;
    const v = easingSel.value as any;
    setKeyframeEasing(kf.id, v, v === 'bezier' ? (kf.bezier || [0.25,0.1,0.25,1]) : undefined);
  });
  panel.querySelector('[data-add-key]')?.addEventListener('click', () => {
    if (sourceSel.value === 'track') { selLabel.textContent = 'Track key: use Scene panel Key at Time / property track tools.'; return; }
    captureKeyframe(getState().currentTime);
    selLabel.textContent = `Added key at ${getState().currentTime.toFixed(2)}s`;
  });
  panel.querySelector('[data-del-key]')?.addEventListener('click', () => {
    if (sourceSel.value === 'track' && selectedTrackKey) {
      removePropertyTrackKey(selectedTrackKey.trackId, selectedTrackKey.keyId);
      selectedTrackKey = null; selLabel.textContent = 'Selected track key deleted'; return;
    }
    if (!selected) return;
    deleteKeyframeById(selected.keyframeId);
    selected = null;
    selLabel.textContent = 'Selected key deleted';
  });
  panel.querySelector('[data-ease-smooth]')?.addEventListener('click', () => { if (!selected) return; setKeyframeEasing(selected.keyframeId, 'bezier', [0.25,0.1,0.25,1]); });
  panel.querySelector('[data-ease-linear]')?.addEventListener('click', () => { if (!selected) return; setKeyframeEasing(selected.keyframeId, 'linear'); });

  function getSelectedKeyframe() {
    if (!selected) return null;
    return getState().keyframes.find(k => k.id === selected!.keyframeId) || null;
  }

  function drawBezierEditor() {
    const kf = getSelectedKeyframe();
    const isBezier = !!kf && kf.easing === 'bezier';
    bezierWrap.style.display = isBezier ? '' : 'none';
    if (!isBezier || !kf) return;
    const b = kf.bezier || [0.25,0.1,0.25,1];
    const w = bezierCanvas.width, h = bezierCanvas.height, pad = 18;
    const map = (x:number,y:number) => [pad + x*(w-pad*2), h - (pad + y*(h-pad*2))] as const;
    const unmap = (px:number,py:number) => [Math.min(1,Math.max(0,(px-pad)/(w-pad*2))), Math.min(1,Math.max(0,((h-py)-pad)/(h-pad*2)))] as const;
    bctx.clearRect(0,0,w,h); bctx.fillStyle='#0f1320'; bctx.fillRect(0,0,w,h);
    bctx.strokeStyle='#2a3358'; bctx.strokeRect(pad,pad,w-pad*2,h-pad*2);
    // grid
    bctx.strokeStyle='#1f2740'; for(let i=1;i<4;i++){ const t=i/4; const [x]=map(t,0); const [,y]=map(0,t); bctx.beginPath(); bctx.moveTo(x,pad); bctx.lineTo(x,h-pad); bctx.stroke(); bctx.beginPath(); bctx.moveTo(pad,y); bctx.lineTo(w-pad,y); bctx.stroke(); }
    const p0 = map(0,0), p1 = map(b[0],b[1]), p2 = map(b[2],b[3]), p3 = map(1,1);
    bctx.strokeStyle='#888'; bctx.beginPath(); bctx.moveTo(p0[0],p0[1]); bctx.lineTo(p1[0],p1[1]); bctx.lineTo(p2[0],p2[1]); bctx.lineTo(p3[0],p3[1]); bctx.stroke();
    bctx.strokeStyle='#43d6c0'; bctx.lineWidth=2; bctx.beginPath(); bctx.moveTo(p0[0],p0[1]); bctx.bezierCurveTo(p1[0],p1[1],p2[0],p2[1],p3[0],p3[1]); bctx.stroke(); bctx.lineWidth=1;
    for (const [p,col] of [[p1,'#ffb86b'],[p2,'#7c6cff']] as const) { bctx.fillStyle=col; bctx.beginPath(); bctx.arc(p[0],p[1],6,0,Math.PI*2); bctx.fill(); bctx.strokeStyle='#fff'; bctx.stroke(); }
    bctx.fillStyle='#fff'; bctx.fillRect(p0[0]-3,p0[1]-3,6,6); bctx.fillRect(p3[0]-3,p3[1]-3,6,6);
    bezierVal.textContent = `cubic-bezier(${b.map(n=>Number(n.toFixed(2))).join(', ')})`;
    (bezierCanvas as any).__bezierMap = { map, unmap, b: [...b] as [number,number,number,number] };
  }

  let bezierDrag: 0|1|null = null;
  bezierCanvas.addEventListener('pointerdown', (e) => {
    const kf = getSelectedKeyframe();
    if (!kf || kf.easing !== 'bezier') return;
    const m = (bezierCanvas as any).__bezierMap; if (!m) return;
    const rect = bezierCanvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) * (bezierCanvas.width / rect.width);
    const y = (e.clientY - rect.top) * (bezierCanvas.height / rect.height);
    const p1 = m.map(m.b[0], m.b[1]); const p2 = m.map(m.b[2], m.b[3]);
    const d1 = Math.hypot(p1[0]-x,p1[1]-y); const d2 = Math.hypot(p2[0]-x,p2[1]-y);
    if (d1 < 10 || d2 < 10) { bezierDrag = d1 <= d2 ? 0 : 1; pushHistory(); bezierCanvas.setPointerCapture(e.pointerId); }
  });
  bezierCanvas.addEventListener('pointermove', (e) => {
    if (bezierDrag === null) return;
    const kf = getSelectedKeyframe();
    if (!kf || kf.easing !== 'bezier') return;
    const m = (bezierCanvas as any).__bezierMap; if (!m) return;
    const rect = bezierCanvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) * (bezierCanvas.width / rect.width);
    const y = (e.clientY - rect.top) * (bezierCanvas.height / rect.height);
    const [nx, ny] = m.unmap(x,y);
    const b = [...(kf.bezier || [0.25,0.1,0.25,1])] as [number,number,number,number];
    if (bezierDrag === 0) { b[0]=nx; b[1]=ny; } else { b[2]=nx; b[3]=ny; }
    // no history spam: direct state mutation via setKeyframeEasing pushes history, so do manual update
    const next = getState().keyframes.map(k => ({...k, joints: { ...k.joints }, props: k.props ? { ...k.props } : undefined }));
    const nk = next.find(k => k.id === kf.id);
    if (nk) { nk.easing = 'bezier'; nk.bezier = b; setState({ keyframes: next, dirty: true }); }
  });
  const endBezier = () => { bezierDrag = null; };
  bezierCanvas.addEventListener('pointerup', endBezier);
  bezierCanvas.addEventListener('pointercancel', endBezier);

  return () => {
    const s = getState();
    const tracks = ((s as any).tracks || []) as Array<{ id:string; target:string; property:string; keys:any[] }>;
    // refresh track selector
    const prevTrack = trackSel.value;
    const options = tracks.map(t => ({ id: t.id, label: `${t.target} Â· ${t.property} (${t.keys?.length||0})` }));
    if (trackSel.options.length !== options.length || [...trackSel.options].some((o,i)=>o.value !== options[i]?.id)) {
      trackSel.innerHTML = options.map(o => `<option value="${o.id}">${o.label}</option>`).join('') || '<option value="">(no property tracks)</option>';
      if (prevTrack && options.some(o=>o.id===prevTrack)) trackSel.value = prevTrack;
    }

    const mode = sourceSel.value === 'track' ? 'track' : 'joint';
    const joint = s.selectedJoint;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#0f1320';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // grid
    ctx.strokeStyle = '#1f2740';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
      const y = (i / 4) * canvas.height;
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(canvas.width, y); ctx.stroke();
    }
    for (let i = 0; i <= 10; i++) {
      const x = (i / 10) * canvas.width;
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, canvas.height); ctx.stroke();
    }

    if (mode === 'track') {
      const track = tracks.find(t => t.id === trackSel.value) || tracks[0];
      if (!track) {
        label.textContent = 'Property tracks';
        ctx.fillStyle = '#8a93ad'; ctx.font = '12px sans-serif';
        ctx.fillText('No property tracks yet. Use Scene panel > Property Tracks to add keys.', 12, 20);
        return;
      }
      label.textContent = `Track: ${track.target}.${track.property}`;
      const duration = Math.max(0.001, s.duration);
      // compute range
      let min = Infinity, max = -Infinity;
      for (const k of (track.keys||[])) { min = Math.min(min, Number(k.value)); max = Math.max(max, Number(k.value)); }
      if (!Number.isFinite(min) || !Number.isFinite(max)) { min = -1; max = 1; }
      if (Math.abs(max-min) < 0.001) { min -= 1; max += 1; }
      const pad = (max-min) * 0.15; min -= pad; max += pad;
      const mapX = (t: number) => (t / duration) * canvas.width;
      const mapY = (v: number) => canvas.height - ((v - min) / (max - min || 1)) * canvas.height;
      // zero line
      ctx.strokeStyle = '#3a4466'; ctx.beginPath(); ctx.moveTo(0, mapY(0)); ctx.lineTo(canvas.width, mapY(0)); ctx.stroke();
      // curve
      ctx.strokeStyle = '#6aa8ff'; ctx.lineWidth = 1.5; ctx.beginPath();
      for (let i=0;i<=200;i++){ const t=(i/200)*duration; const v = samplePropertyTrackValue(track.target, track.property, t) ?? 0; const x=mapX(t); const y=mapY(v); if(i===0) ctx.moveTo(x,y); else ctx.lineTo(x,y); }
      ctx.stroke();
      // keys
      for (const k of (track.keys||[])) {
        const x = mapX(k.time), y = mapY(Number(k.value));
        const isSel = selectedTrackKey?.trackId === track.id && selectedTrackKey?.keyId === k.id;
        ctx.fillStyle = isSel ? '#ffd166' : '#ffffff';
        ctx.beginPath(); ctx.arc(x,y,isSel?6:4,0,Math.PI*2); ctx.fill();
      }
      // playhead
      const cx = mapX(s.currentTime); ctx.strokeStyle='#ffffff'; ctx.beginPath(); ctx.moveTo(cx,0); ctx.lineTo(cx,canvas.height); ctx.stroke();
      selLabel.textContent = `Track keys: ${(track.keys||[]).length} (track editing is keyframe-button driven in this slice)`;
      bezierWrap.style.display = 'none';
      return;
    }

    label.textContent = joint ? `Joint: ${joint} (${s.settings.interpolation})` : 'No joint selected';

    if (!joint) {
      ctx.fillStyle = '#8a93ad';
      ctx.font = '12px sans-serif';
      ctx.fillText('Select a joint to view/edit curves', 12, 20);
      return;
    }

    const { duration, mapX, mapY } = getPlot(joint);

    // zero line
    ctx.strokeStyle = '#3a4466';
    ctx.beginPath(); ctx.moveTo(0, mapY(0)); ctx.lineTo(canvas.width, mapY(0)); ctx.stroke();

    // draw sampled curves for each channel
    for (const ch of colors) {
      ctx.strokeStyle = ch.color;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let i = 0; i <= 200; i++) {
        const t = (i / 200) * duration;
        const pose = samplePoseAt(t)[joint] || { x: 0, y: 0, z: 0 };
        const x = mapX(t);
        const y = mapY(pose[ch.key]);
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    // draw keyframe points
    const keyframes = s.keyframes.filter((k) => k.joints && k.joints[joint]);
    for (const kf of keyframes) {
      const pose = kf.joints[joint];
      if (!pose) continue;
      const kfX = mapX(kf.time);
      for (const ch of colors) {
        const kfY = mapY(pose[ch.key]);
        const isSel = selected && selected.keyframeId === kf.id && selected.axis === ch.key;
        ctx.fillStyle = isSel ? '#ffffff' : ch.color;
        ctx.beginPath();
        ctx.arc(kfX, kfY, isSel ? 6 : 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = isSel ? ch.color : '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }

    // current time
    const cx = mapX(s.currentTime);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(cx, 0); ctx.lineTo(cx, canvas.height); ctx.stroke();

    if (selected) selLabel.textContent = `Selected ${selected.axis.toUpperCase()} key (drag to edit, Del to remove)`;
    const sk = getSelectedKeyframe();
    if (document.activeElement !== easingSel) easingSel.value = sk?.easing || '';
    drawBezierEditor();
  };
}

