import { getJointRotation, getState, setJointRotation, setJointRotationAtKeyframe, setKeyframeEasing, setSelectedJoint, resetStudio, setState, undo, redo, getJointLimits, updateProp, setPropTransform, removeProp, duplicateProp, toggleJointLock, nudgeJointRotation, ikSolve } from '../state/appStore';
import { makePanelDraggable } from '../interactions/panelDragger';

export function mountInspectorPanel(root: HTMLElement) {
  const panel = document.createElement('div');
  panel.className = 'panel inspector';
  panel.innerHTML = `
    <header data-handle>
      <span>Inspector</span>
      <span class="panel-sub" data-dirty></span>
    </header>
    <div class="body">
      <div class="field">
        <label>Project</label>
        <input type="text" data-project-name placeholder="Project name" />
      </div>

      <div class="row space-between" style="margin-bottom:8px;">
        <div>Selected: <strong data-selected>none</strong></div>
        <div class="controls">
          <button class="ghost small" data-reset-joint>Reset</button>
          <button class="ghost small" data-lock-joint>Lock</button>
          <button class="ghost small" data-clear-sel>Clear</button>
        </div>
      </div>
      <div class="muted small" data-multi style="margin-bottom:8px;"></div>

      <div data-joint-controls>
        <div class="axis-grid">
          <label>Rotate X</label>
          <input type="range" min="-3.1416" max="3.1416" step="0.01" value="0" data-axis="x" />
          <input type="number" min="-3.1416" max="3.1416" step="0.01" value="0" data-axis-num="x" />
          <label>Rotate Y</label>
          <input type="range" min="-3.1416" max="3.1416" step="0.01" value="0" data-axis="y" />
          <input type="number" min="-3.1416" max="3.1416" step="0.01" value="0" data-axis-num="y" />
          <label>Rotate Z</label>
          <input type="range" min="-3.1416" max="3.1416" step="0.01" value="0" data-axis="z" />
          <input type="number" min="-3.1416" max="3.1416" step="0.01" value="0" data-axis-num="z" />
        </div>
        <div class="controls wrap" style="margin-bottom:8px;">
          <label class="inline"><input type="checkbox" data-snap /> Snap</label>
          <label class="inline">Step
            <select data-snap-deg>
              <option value="5">5°</option>
              <option value="10">10°</option>
              <option value="15" selected>15°</option>
              <option value="30">30°</option>
              <option value="45">45°</option>
            </select>
          </label>
        </div>
        <div class="muted small" style="margin-bottom:8px;">Tip: Alt-drag a hand/foot for simple IK. Limits are enforced by default.</div>
        <hr class="sep" />
        <div class="muted small" style="margin-bottom:6px;">IK Solve (move end effector)</div>
        <div class="controls wrap" style="margin-bottom:6px;">
          <button class="ghost small" data-ik-handL>Solve Hand L</button>
          <button class="ghost small" data-ik-handR>Solve Hand R</button>
          <button class="ghost small" data-ik-footL>Solve Foot L</button>
          <button class="ghost small" data-ik-footR>Solve Foot R</button>
        </div>
        <div class="controls wrap" style="margin-bottom:6px;">
          <button class="ghost small" data-nudge-x>X</button>
          <button class="ghost small" data-nudge-y>Y</button>
          <button class="ghost small" data-nudge-z>Z</button>
        </div>
        <hr class="sep" />
        <div class="muted small" style="margin-bottom:6px;">Keyframe Editor (selected joint)</div>
        <div class="controls wrap" style="margin-bottom:8px;">
          <select data-kf-select style="min-width:140px;"></select>
          <button class="ghost small" data-kf-jump>Jump</button>
          <select data-kf-easing>
            <option value="">Easing: (global)</option>
            <option value="linear">Linear</option>
            <option value="easeInOut">Ease In-Out</option>
            <option value="easeIn">Ease In</option>
            <option value="easeOut">Ease Out</option>
            <option value="step">Step</option>
            <option value="bezier">Bezier</option>
          </select>
          <input data-kf-bezier placeholder="0.25,0.1,0.25,1" style="width:130px" title="Bezier x1,y1,x2,y2" />
        </div>
        <div class="axis-grid" style="margin-bottom:8px;">
          <label>KF X</label><input type="number" step="0.01" data-kf-axis="x" /><span></span>
          <label>KF Y</label><input type="number" step="0.01" data-kf-axis="y" /><span></span>
          <label>KF Z</label><input type="number" step="0.01" data-kf-axis="z" /><span></span>
        </div>
      </div>

      <div data-prop-controls style="display:none">
        <div class="field"><label>Prop Name</label><input type="text" data-prop-name /></div>
        <div class="field"><label>Prop Color</label><input type="color" data-prop-color /></div>
        <div class="muted small" style="margin-bottom:6px;">Position</div>
        <div class="axis-grid">
          <label>X</label><input type="number" step="0.1" data-prop-pos="0" /><span></span>
          <label>Y</label><input type="number" step="0.1" data-prop-pos="1" /><span></span>
          <label>Z</label><input type="number" step="0.1" data-prop-pos="2" /><span></span>
        </div>
        <div class="muted small" style="margin-bottom:6px;">Scale (uniform)</div>
        <div class="axis-grid">
          <label>S</label><input type="number" step="0.1" min="0.1" data-prop-scale /><span></span>
        </div>
        <div class="controls wrap" style="margin-bottom:8px;">
          <button class="ghost small" data-prop-dup>Duplicate</button>
          <button class="ghost small danger-text" data-prop-del>Delete</button>
        </div>
        <div class="muted small">Use Move/Rotate/Scale toolbar buttons or G/R/S keys for gizmo.</div>
      </div>

      <hr class="sep" />
      <div class="controls wrap">
        <button data-save>Save</button>
        <button class="ghost" data-save-as>Save As</button>
        <button class="ghost" data-new>New</button>
      </div>
      <div class="controls wrap">
        <button class="ghost" data-undo>Undo</button>
        <button class="ghost" data-redo>Redo</button>
        <button class="ghost" data-export>Export JSON</button>
        <label class="btn ghost file-btn">Import JSON<input type="file" accept="application/json" data-import hidden /></label>
      </div>
      <div class="muted small" data-meta></div>
      <div class="muted small" style="margin-top:8px;">Shortcuts: Space play/pause, K keyframe, Ctrl+Z/Y undo/redo, G/R/S gizmo mode, Shift-click multi-select joints.</div>
    </div>`;
  root.appendChild(panel);

  const nameInput = panel.querySelector<HTMLInputElement>('[data-project-name]')!;
  nameInput.addEventListener('input', () => { const v = nameInput.value.trim(); if (v) setState({ projectTitle: v, dirty: true }); });
  nameInput.addEventListener('change', () => { if (!nameInput.value.trim()) nameInput.value = getState().projectTitle; });

  panel.querySelector('[data-clear-sel]')?.addEventListener('click', () => setSelectedJoint(null));
  panel.querySelector('[data-reset-joint]')?.addEventListener('click', () => {
    const joint = getState().selectedJoint;
    if (!joint) return;
    setJointRotation(joint, 'x', 0, { recordHistory: true });
    setJointRotation(joint, 'y', 0);
    setJointRotation(joint, 'z', 0);
  });

  const nudgeX = panel.querySelector<HTMLButtonElement>('[data-nudge-x]')!;
  const nudgeY = panel.querySelector<HTMLButtonElement>('[data-nudge-y]')!;
  const nudgeZ = panel.querySelector<HTMLButtonElement>('[data-nudge-z]')!;
  const nudgeDelta = 0.1;
  nudgeX.addEventListener('click', () => { const joint = getState().selectedJoint; if (!joint) return; nudgeJointRotation(joint, 'x', nudgeDelta, { recordHistory: true }); });
  nudgeY.addEventListener('click', () => { const joint = getState().selectedJoint; if (!joint) return; nudgeJointRotation(joint, 'y', nudgeDelta, { recordHistory: true }); });
  nudgeZ.addEventListener('click', () => { const joint = getState().selectedJoint; if (!joint) return; nudgeJointRotation(joint, 'z', nudgeDelta, { recordHistory: true }); });
  const ikHandL = panel.querySelector<HTMLButtonElement>('[data-ik-handL]')!;
  const ikHandR = panel.querySelector<HTMLButtonElement>('[data-ik-handR]')!;
  const ikFootL = panel.querySelector<HTMLButtonElement>('[data-ik-footL]')!;
  const ikFootR = panel.querySelector<HTMLButtonElement>('[data-ik-footR]')!;
  ikHandL.addEventListener('click', () => { const joint = getState().selectedJoint; if (!joint) return; ikSolve(joint, [-1, 0, 0]); });
  ikHandR.addEventListener('click', () => { const joint = getState().selectedJoint; if (!joint) return; ikSolve(joint, [1, 0, 0]); });
  ikFootL.addEventListener('click', () => { const joint = getState().selectedJoint; if (!joint) return; ikSolve(joint, [0, -1, 0]); });
  ikFootR.addEventListener('click', () => { const joint = getState().selectedJoint; if (!joint) return; ikSolve(joint, [0, 1, 0]); });
  panel.querySelector('[data-lock-joint]')?.addEventListener('click', () => {
    const joint = getState().selectedJoint;
    if (!joint) return;
    toggleJointLock(joint);
  });

  const bindAxis = (axis: 'x' | 'y' | 'z') => {
    const range = panel.querySelector<HTMLInputElement>(`[data-axis="${axis}"]`)!;
    const num = panel.querySelector<HTMLInputElement>(`[data-axis-num="${axis}"]`)!;
    const handler = (value: number) => {
      const s = getState();
      const joint = s.selectedJoint;
      if (!joint) return;
      const limits = getJointLimits(joint)[axis];
      const useLimits = s.settings.enforceJointLimits;
      const v = useLimits ? Math.max(limits[0], Math.min(limits[1], value)) : Math.max(-Math.PI, Math.min(Math.PI, value));
      setJointRotation(joint, axis, v);
    };
    range.addEventListener('input', () => { num.value = range.value; handler(Number(range.value)); });
    num.addEventListener('input', () => { range.value = num.value; handler(Number(num.value)); });
  };
  (['x', 'y', 'z'] as const).forEach(bindAxis);

  const snap = panel.querySelector<HTMLInputElement>('[data-snap]')!;
  const snapDeg = panel.querySelector<HTMLSelectElement>('[data-snap-deg]')!;
  snap.addEventListener('change', () => setState({ snapEnabled: snap.checked }));
  snapDeg.addEventListener('change', () => setState({ snapDegrees: Number(snapDeg.value) }));

  const kfSelect = panel.querySelector<HTMLSelectElement>('[data-kf-select]')!;
  panel.querySelector('[data-kf-jump]')?.addEventListener('click', () => {
    const id = kfSelect.value; const kf = getState().keyframes.find(k=>k.id===id); if (kf) setState({ currentTime: kf.time, playing: false });
  });
  (['x','y','z'] as const).forEach((axis) => {
    const input = panel.querySelector<HTMLInputElement>(`[data-kf-axis="${axis}"]`)!;
    input.addEventListener('change', () => {
      const joint = getState().selectedJoint; const id = kfSelect.value;
      if (!joint || !id) return;
      setJointRotationAtKeyframe(id, joint, axis, Number(input.value));
    });
  });
  const kfEasing = panel.querySelector<HTMLSelectElement>('[data-kf-easing]')!;
  const kfBezier = panel.querySelector<HTMLInputElement>('[data-kf-bezier]')!;
  const parseBezier = (): [number,number,number,number] | undefined => {
    const parts = kfBezier.value.split(',').map((n) => Number(n.trim()));
    if (parts.length !== 4 || parts.some((n) => !Number.isFinite(n))) return undefined;
    return [parts[0], parts[1], parts[2], parts[3]];
  };
  kfEasing.addEventListener('change', () => { const id = kfSelect.value; if (id) setKeyframeEasing(id, kfEasing.value as any, parseBezier()); });
  kfBezier.addEventListener('change', () => { const id = kfSelect.value; if (id && kfEasing.value === 'bezier') setKeyframeEasing(id, 'bezier', parseBezier()); });

  // Prop controls
  const propName = panel.querySelector<HTMLInputElement>('[data-prop-name]')!;
  const propColor = panel.querySelector<HTMLInputElement>('[data-prop-color]')!;
  propName.addEventListener('input', () => { const id = getState().selectedPropId; if (id && propName.value.trim()) updateProp(id, { name: propName.value.trim() }); });
  propColor.addEventListener('input', () => { const id = getState().selectedPropId; if (id) updateProp(id, { color: propColor.value }); });
  panel.querySelectorAll<HTMLInputElement>('[data-prop-pos]').forEach((el) => {
    el.addEventListener('change', () => {
      const id = getState().selectedPropId; if (!id) return;
      const p = getState().props.find(x => x.id === id); if (!p) return;
      const idx = Number(el.dataset.propPos);
      const pos = [...p.transform.position] as [number,number,number];
      pos[idx] = Number(el.value);
      setPropTransform(id, { position: pos }, { recordHistory: true });
    });
  });
  panel.querySelector<HTMLInputElement>('[data-prop-scale]')?.addEventListener('change', (e) => {
    const id = getState().selectedPropId; if (!id) return;
    const v = Math.max(0.1, Number((e.target as HTMLInputElement).value) || 1);
    setPropTransform(id, { scale: [v, v, v] }, { recordHistory: true });
  });
  panel.querySelector('[data-prop-dup]')?.addEventListener('click', () => { const id = getState().selectedPropId; if (id) duplicateProp(id); });
  panel.querySelector('[data-prop-del]')?.addEventListener('click', () => { const id = getState().selectedPropId; if (id) removeProp(id); });

  panel.querySelector('[data-save]')?.addEventListener('click', () => window.dispatchEvent(new CustomEvent('studio:save')));
  panel.querySelector('[data-save-as]')?.addEventListener('click', () => window.dispatchEvent(new CustomEvent('studio:save-as')));
  panel.querySelector('[data-new]')?.addEventListener('click', () => { if (getState().dirty && !confirm('Discard unsaved changes and start a new project?')) return; resetStudio(); window.dispatchEvent(new CustomEvent('studio:new')); });
  panel.querySelector('[data-undo]')?.addEventListener('click', () => undo());
  panel.querySelector('[data-redo]')?.addEventListener('click', () => redo());
  panel.querySelector('[data-export]')?.addEventListener('click', () => window.dispatchEvent(new CustomEvent('studio:export')));
  panel.querySelector<HTMLInputElement>('[data-import]')?.addEventListener('change', (e) => {
    const file = (e.target as HTMLInputElement).files?.[0];
    if (!file) return;
    window.dispatchEvent(new CustomEvent('studio:import', { detail: { file } }));
    (e.target as HTMLInputElement).value = '';
  });

  makePanelDraggable(panel, panel.querySelector<HTMLElement>('[data-handle]')!);

  return () => {
    const s = getState();
    const prop = s.selectedPropId ? s.props.find(p => p.id === s.selectedPropId) : null;
    panel.querySelector<HTMLElement>('[data-selected]')!.textContent = s.selectedJoint || (prop ? prop.name : 'none');
    const lockBtn = panel.querySelector<HTMLButtonElement>('[data-lock-joint]');
    if (lockBtn) {
      const locked = s.selectedJoint ? s.lockedJoints.includes(s.selectedJoint) : false;
      lockBtn.textContent = locked ? 'Unlock' : 'Lock';
      lockBtn.disabled = !s.selectedJoint;
    }
    const multi = s.selectedJoints.length > 1 ? `Multi-select: ${s.selectedJoints.join(', ')}` : (prop ? 'Prop selected (gizmo active)' : '');
    const lockNote = s.selectedJoint && s.lockedJoints.includes(s.selectedJoint) ? ' (locked)' : '';
    panel.querySelector<HTMLElement>('[data-multi]')!.textContent = multi + lockNote;
    panel.querySelector<HTMLElement>('[data-dirty]')!.textContent = s.dirty ? 'Unsaved' : (s.lastSavedAt ? 'Saved' : '');
    panel.querySelector<HTMLElement>('[data-meta]')!.textContent = s.lastSavedAt ? `Last saved: ${new Date(s.lastSavedAt).toLocaleTimeString()}${s.lastSavedServerUpdatedAt ? ' (synced)' : ''}` : 'Not saved yet';
    if (document.activeElement !== nameInput) nameInput.value = s.projectTitle;
    snap.checked = s.snapEnabled;
    snapDeg.value = String(s.snapDegrees);

    const jointControls = panel.querySelector<HTMLElement>('[data-joint-controls]')!;
    const propControls = panel.querySelector<HTMLElement>('[data-prop-controls]')!;
    jointControls.style.display = prop ? 'none' : '';
    propControls.style.display = prop ? '' : 'none';

    const joint = s.selectedJoint;
    const rot = joint ? getJointRotation(joint) : { x: 0, y: 0, z: 0 };
    (['x', 'y', 'z'] as const).forEach((axis) => {
      const range = panel.querySelector<HTMLInputElement>(`[data-axis="${axis}"]`)!;
      const num = panel.querySelector<HTMLInputElement>(`[data-axis-num="${axis}"]`)!;
      const limits = joint ? getJointLimits(joint)[axis] : [-Math.PI, Math.PI];
      const useLimits = s.settings.enforceJointLimits;
      const min = useLimits && joint ? limits[0] : -Math.PI;
      const max = useLimits && joint ? limits[1] : Math.PI;
      range.min = String(min); range.max = String(max);
      num.min = String(min); num.max = String(max);
      const v = rot[axis] || 0;
      range.disabled = !joint;
      num.disabled = !joint;
      if (document.activeElement !== range) range.value = String(v);
      if (document.activeElement !== num) num.value = v.toFixed(2);
    });

    // Keyframe editor
    const kfSelect = panel.querySelector<HTMLSelectElement>('[data-kf-select]')!;
    if (kfSelect) {
      const prev = kfSelect.value;
      const options = s.keyframes.map((k) => ({ id: k.id, label: `${k.time.toFixed(2)}s` }));
      if (kfSelect.options.length !== options.length || options.some((o, i) => kfSelect.options[i]?.value !== o.id)) {
        kfSelect.innerHTML = '';
        if (!options.length) {
          const opt = document.createElement('option'); opt.value = ''; opt.textContent = '(no keyframes)'; kfSelect.appendChild(opt);
        } else {
          options.forEach((o) => { const opt = document.createElement('option'); opt.value = o.id; opt.textContent = o.label; kfSelect.appendChild(opt); });
        }
      }
      const currentKf = s.keyframes.find((k) => Math.abs(k.time - s.currentTime) < 0.01);
      if (currentKf) kfSelect.value = currentKf.id;
      else if (options.some(o => o.id === prev)) kfSelect.value = prev;
      const selectedKf = s.keyframes.find((k) => k.id === kfSelect.value);
      const kfEasing = panel.querySelector<HTMLSelectElement>('[data-kf-easing]');
      const kfBezier = panel.querySelector<HTMLInputElement>('[data-kf-bezier]');
      if (kfEasing && document.activeElement !== kfEasing) kfEasing.value = selectedKf?.easing || '';
      if (kfBezier && document.activeElement !== kfBezier) kfBezier.value = selectedKf?.bezier ? selectedKf.bezier.join(',') : '0.25,0.1,0.25,1';
      (['x','y','z'] as const).forEach((axis) => {
        const input = panel.querySelector<HTMLInputElement>(`[data-kf-axis="${axis}"]`)!;
        if (!input) return;
        const v = selectedKf && joint ? (selectedKf.joints[joint]?.[axis] ?? (getJointRotation(joint)[axis] || 0)) : 0;
        input.disabled = !joint || !selectedKf;
        if (document.activeElement !== input) input.value = v.toFixed(2);
      });
    }

    if (prop) {
      if (document.activeElement !== propName) propName.value = prop.name;
      if (document.activeElement !== propColor) propColor.value = prop.color;
      panel.querySelectorAll<HTMLInputElement>('[data-prop-pos]').forEach((el) => {
        const idx = Number(el.dataset.propPos);
        if (document.activeElement !== el) el.value = String(prop.transform.position[idx].toFixed(2));
      });
      const scaleEl = panel.querySelector<HTMLInputElement>('[data-prop-scale]');
      if (scaleEl && document.activeElement !== scaleEl) scaleEl.value = String(prop.transform.scale[0].toFixed(2));
    }
  };
}
