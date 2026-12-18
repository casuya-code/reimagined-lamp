import { getState, setPhysicsSettings, ensurePropPhysics, updatePropPhysics, bakePhysicsToKeyframes, addPhysicsConstraint, removePhysicsConstraint, resetPhysicsVelocities, addProp, updateProp, setPropTransform, clearPhysicsConstraints, applyImpulseToProp, freezeAllDynamicProps, updatePhysicsConstraint } from '../state/appStore';
import { makePanelDraggable } from '../interactions/panelDragger';
import { toast } from './toast';

export function mountPhysicsPanel(root: HTMLElement) {
  const panel = document.createElement('div');
  panel.className = 'panel physics-panel';
  panel.style.cssText = 'right:16px;top:420px;width:320px;max-height:320px;overflow:auto;display:none;';
  panel.innerHTML = `
    <header data-handle><span>Physics</span><span class="panel-sub">Rigid body sim</span></header>
    <div class="body" style="padding:8px;display:flex;flex-direction:column;gap:8px;">
      <label class="row"><input type="checkbox" data-phys-enabled /> <span>Enable physics simulation</span></label>
      <div class="triple">
        <div class="field"><label>Gravity X</label><input type="number" step="0.1" data-gx /></div>
        <div class="field"><label>Gravity Y</label><input type="number" step="0.1" data-gy /></div>
        <div class="field"><label>Gravity Z</label><input type="number" step="0.1" data-gz /></div>
      </div>
      <div class="triple">
        <div class="field"><label>Substeps</label><input type="number" min="1" max="8" step="1" data-sub /></div>
        <div class="field"><label>Ground Y</label><input type="number" step="0.1" data-ground /></div>
        <div class="field"><label>Bake sec</label><input type="number" min="0.1" step="0.1" data-bake-sec value="2" /></div>
      </div>
      <label class="inline"><input type="checkbox" data-bake-reset checked /> Reset velocities before bake</label>
      <div class="muted small">Bake starts at current playhead and writes keyframes (no runtime velocities saved).</div>
      <div class="controls wrap">
        <button class="ghost small" data-bake>Bake to Keyframes</button>
        <button class="ghost small" data-make-dynamic>Make Selected Dynamic</button>
        <button class="ghost small" data-make-static>Make Selected Static</button>
        <button class="ghost small" data-make-kinematic>Make Kinematic</button>
        <button class="ghost small" data-reset-vel>Reset Velocities</button>
        <button class="ghost small" data-freeze>Freeze All</button>
      </div>
      <div class="controls wrap">
        <button class="ghost small" data-impulse-up>Impulse Up</button>
        <button class="ghost small" data-impulse-fwd>Impulse Forward</button>
      </div>
      <hr class="sep" />
      <div class="muted small" style="font-weight:600;">Selected Prop Body</div>
      <div class="triple">
        <div class="field"><label>Mass</label><input type="number" min="0.01" step="0.1" data-mass /></div>
        <div class="field"><label>Restitution</label><input type="number" min="0" max="1" step="0.05" data-rest /></div>
        <div class="field"><label>Friction</label><input type="number" min="0" max="1" step="0.05" data-fric /></div>
      </div>
      <div class="field"><label>Damping</label><input type="number" min="0" max="1" step="0.01" data-damp /></div>
      <div class="controls wrap">
        <button class="ghost small" data-add-constraint>Add Spring (selected + last prop)</button>
        <button class="ghost small" data-add-ground>Add Ground Plane</button>
        <button class="ghost small" data-snap-ground>Snap Selected to Ground</button>
        <button class="ghost small danger-text" data-clear-constraints>Clear Constraints</button>
      </div>
      <div><span class="tip" data-tip="Dynamic props fall under gravity and collide with ground. Constraints create distance springs between two props. Bake converts sim into keyframes.">i</span></div>
      <div data-phys-prop class="muted small"></div>
      <div class="muted small" style="font-weight:600;">Constraints</div>
      <div data-constraints></div>
    </div>`;
  root.appendChild(panel);
  makePanelDraggable(panel, panel.querySelector<HTMLElement>('[data-handle]')!);

  const enabled = panel.querySelector<HTMLInputElement>('[data-phys-enabled]')!;
  const gx = panel.querySelector<HTMLInputElement>('[data-gx]')!;
  const gy = panel.querySelector<HTMLInputElement>('[data-gy]')!;
  const gz = panel.querySelector<HTMLInputElement>('[data-gz]')!;
  const sub = panel.querySelector<HTMLInputElement>('[data-sub]')!;
  const ground = panel.querySelector<HTMLInputElement>('[data-ground]')!;
  const bakeSec = panel.querySelector<HTMLInputElement>('[data-bake-sec]')!;
  const propInfo = panel.querySelector<HTMLElement>('[data-phys-prop]')!;
  const constraintsEl = panel.querySelector<HTMLElement>('[data-constraints]')!;
  const mass = panel.querySelector<HTMLInputElement>('[data-mass]')!;
  const rest = panel.querySelector<HTMLInputElement>('[data-rest]')!;
  const fric = panel.querySelector<HTMLInputElement>('[data-fric]')!;
  const damp = panel.querySelector<HTMLInputElement>('[data-damp]')!;

  enabled.addEventListener('change', () => setPhysicsSettings({ enabled: enabled.checked }));
  gx.addEventListener('change', () => setPhysicsSettings({ gravity: [Number(gx.value), getState().physics.gravity[1], getState().physics.gravity[2]] }));
  gy.addEventListener('change', () => setPhysicsSettings({ gravity: [getState().physics.gravity[0], Number(gy.value), getState().physics.gravity[2]] }));
  gz.addEventListener('change', () => setPhysicsSettings({ gravity: [getState().physics.gravity[0], getState().physics.gravity[1], Number(gz.value)] }));
  sub.addEventListener('change', () => setPhysicsSettings({ substeps: Math.max(1, Math.min(8, Number(sub.value) | 0)) }));
  ground.addEventListener('change', () => setPhysicsSettings({ groundY: Number(ground.value) }));

  function updateSelectedBody(patch: any) {
    const id = getState().selectedPropId;
    if (!id) return toast('Select a prop first', 'error');
    ensurePropPhysics(id);
    updatePropPhysics(id, patch);
    render();
  }
  mass.addEventListener('change', () => updateSelectedBody({ mass: Math.max(0.01, Number(mass.value)) }));
  rest.addEventListener('change', () => updateSelectedBody({ restitution: Math.max(0, Math.min(1, Number(rest.value))) }));
  fric.addEventListener('change', () => updateSelectedBody({ friction: Math.max(0, Math.min(1, Number(fric.value))) }));
  damp.addEventListener('change', () => updateSelectedBody({ damping: Math.max(0, Math.min(1, Number(damp.value))) }));

  panel.querySelector('[data-bake]')?.addEventListener('click', () => {
    const reset = panel.querySelector<HTMLInputElement>('[data-bake-reset]')?.checked ?? true;
    if (reset) resetPhysicsVelocities();
    bakePhysicsToKeyframes(Number(bakeSec.value) || 2, getState().settings.fps || 30, { startTime: getState().currentTime, resetVelocities: reset });
    toast('Physics baked to keyframes (runtime velocities not saved)');
  });
  panel.querySelector('[data-make-dynamic]')?.addEventListener('click', () => {
    const id = getState().selectedPropId;
    if (!id) return toast('Select a prop first', 'error');
    ensurePropPhysics(id);
    updatePropPhysics(id, { enabled: true, type: 'dynamic' });
    toast('Selected prop is now dynamic');
    render();
  });
  panel.querySelector('[data-make-static]')?.addEventListener('click', () => {
    const id = getState().selectedPropId;
    if (!id) return toast('Select a prop first', 'error');
    ensurePropPhysics(id);
    updatePropPhysics(id, { enabled: true, type: 'static' });
    toast('Selected prop is now static');
    render();
  });
  panel.querySelector('[data-make-kinematic]')?.addEventListener('click', () => {
    const id = getState().selectedPropId;
    if (!id) return toast('Select a prop first', 'error');
    ensurePropPhysics(id);
    updatePropPhysics(id, { enabled: true, type: 'kinematic' });
    toast('Selected prop is now kinematic');
    render();
  });
  panel.querySelector('[data-add-constraint]')?.addEventListener('click', () => {
    const s = getState();
    const a = s.selectedPropId;
    const b = s.props.find(p => p.id !== a)?.id;
    if (!a || !b) return toast('Need at least two props (select one first)', 'error');
    addPhysicsConstraint(a, b);
    toast('Spring constraint added');
    render();
  });
  panel.querySelector('[data-reset-vel]')?.addEventListener('click', () => { resetPhysicsVelocities(); toast('Velocities reset'); });
  panel.querySelector('[data-clear-constraints]')?.addEventListener('click', () => { clearPhysicsConstraints(); toast('Constraints cleared'); render(); });
  panel.querySelector('[data-freeze]')?.addEventListener('click', () => { freezeAllDynamicProps(); toast('Dynamic props frozen'); });
  panel.querySelector('[data-impulse-up]')?.addEventListener('click', () => { const id = getState().selectedPropId; if (!id) return toast('Select a prop', 'error'); applyImpulseToProp(id, [0, 3, 0]); toast('Impulse applied'); });
  panel.querySelector('[data-impulse-fwd]')?.addEventListener('click', () => { const id = getState().selectedPropId; if (!id) return toast('Select a prop', 'error'); applyImpulseToProp(id, [0, 0, -3]); toast('Impulse applied'); });
  panel.querySelector('[data-add-ground]')?.addEventListener('click', () => {
    addProp('box');
    const s = getState();
    const id = s.selectedPropId;
    if (!id) return;
    updateProp(id, { name: 'Ground', color: '#3a3f52' });
    setPropTransform(id, { position: [0, -0.1, 0], rotation: [0,0,0], scale: [8, 0.2, 8] }, { recordHistory: false });
    ensurePropPhysics(id);
    updatePropPhysics(id, { enabled: true, type: 'static', mass: 1, restitution: 0.2, friction: 0.8, damping: 0 });
    toast('Ground plane added (static physics body)');
    render();
  });
  panel.querySelector('[data-snap-ground]')?.addEventListener('click', () => {
    const s = getState();
    const p = s.props.find(x => x.id === s.selectedPropId);
    if (!p) return toast('Select a prop first', 'error');
    const radius = (Math.max(p.transform.scale[0], p.transform.scale[1], p.transform.scale[2]) * 0.35);
    const y = s.physics.groundY + radius;
    setPropTransform(p.id, { position: [p.transform.position[0], y, p.transform.position[2]] });
    toast('Snapped to ground');
  });

  function render() {
    const s = getState();
    panel.style.display = s.physicsPanelVisible ? '' : 'none';
    enabled.checked = s.physics.enabled;
    gx.value = String(s.physics.gravity[0]);
    gy.value = String(s.physics.gravity[1]);
    gz.value = String(s.physics.gravity[2]);
    sub.value = String(s.physics.substeps);
    ground.value = String(s.physics.groundY);
    const p = s.props.find(x => x.id === s.selectedPropId);
    if (p) {
      const phys = p.physics;
      propInfo.innerHTML = phys ? `Selected: <b>${p.name}</b> · ${phys.type} · mass ${phys.mass} · rest ${phys.restitution} · fric ${phys.friction} · damp ${phys.damping}` : `Selected: <b>${p.name}</b> · no physics body`;
      mass.value = String(phys?.mass ?? 1);
      rest.value = String(phys?.restitution ?? 0.3);
      fric.value = String(phys?.friction ?? 0.5);
      damp.value = String(phys?.damping ?? 0.02);
    } else {
      propInfo.textContent = 'No prop selected.';
    }
    const constraints = s.physics.constraints || [];
    constraintsEl.innerHTML = constraints.length ? '' : '<div class="muted small">No constraints.</div>';
    constraints.forEach((c) => {
      const row = document.createElement('div');
      row.style.marginBottom = '6px';
      const an = s.props.find(p=>p.id===c.a)?.name || c.a.slice(0,6);
      const bn = s.props.find(p=>p.id===c.b)?.name || c.b.slice(0,6);
      row.innerHTML = `<div class="controls wrap"><span class="pill">${an} ↔ ${bn}</span><button class="ghost small danger-text" data-del>Remove</button></div>
        <div class="triple" style="margin-top:4px;">
          <label class="muted">Stiff<input type="number" step="0.05" min="0" max="1" data-stiff value="${c.stiffness.toFixed(2)}" style="width:100%"></label>
          <label class="muted">RestLen<input type="number" step="0.05" min="0.01" data-restlen value="${c.restLength.toFixed(2)}" style="width:100%"></label>
        </div>`;
      row.querySelector('[data-del]')?.addEventListener('click', () => { removePhysicsConstraint(c.id); render(); });
      row.querySelector<HTMLInputElement>('[data-stiff]')?.addEventListener('change', (e) => updatePhysicsConstraint(c.id, { stiffness: Math.max(0, Math.min(1, Number((e.target as HTMLInputElement).value))) }));
      row.querySelector<HTMLInputElement>('[data-restlen]')?.addEventListener('change', (e) => updatePhysicsConstraint(c.id, { restLength: Math.max(0.01, Number((e.target as HTMLInputElement).value)) }));
      constraintsEl.appendChild(row);
    });
  }
  return { render, panel };
}
