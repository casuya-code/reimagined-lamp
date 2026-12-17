import { getState, setSelectedJoint, setSelectedProp, addProp, removeProp, duplicateProp } from '../state/appStore';
import { makePanelDraggable } from '../interactions/panelDragger';
import { JOINT_NAMES } from '../types/studio.types';

const LABELS: Record<string, string> = {
  hips: 'Hips', spine: 'Spine', neck: 'Neck', head: 'Head',
  shoulderL: 'Shoulder L', upperArmL: 'Upper Arm L', forearmL: 'Forearm L', handL: 'Hand L',
  shoulderR: 'Shoulder R', upperArmR: 'Upper Arm R', forearmR: 'Forearm R', handR: 'Hand R',
  thighL: 'Thigh L', shinL: 'Shin L', footL: 'Foot L',
  thighR: 'Thigh R', shinR: 'Shin R', footR: 'Foot R',
};

export function mountHierarchyPanel(root: HTMLElement) {
  const panel = document.createElement('div');
  panel.className = 'panel hierarchy-panel';
  panel.innerHTML = `
    <header data-handle>
      <span>Hierarchy</span>
      <span class="panel-sub">Scene objects</span>
    </header>
    <div class="body">
      <div class="muted small" style="margin-bottom:8px;">Click to select. Shift-click multi-select joints.</div>
      <div class="controls wrap" style="margin-bottom:8px;">
        <button class="ghost small" data-add="box">+ Box</button>
        <button class="ghost small" data-add="sphere">+ Sphere</button>
        <button class="ghost small" data-add="cone">+ Cone</button>
      </div>
      <div class="hierarchy-list" data-list></div>
      <div class="muted small" style="margin:10px 0 6px;">Props</div>
      <div class="hierarchy-list" data-props></div>
    </div>`;
  root.appendChild(panel);
  const list = panel.querySelector<HTMLElement>('[data-list]')!;
  const propsList = panel.querySelector<HTMLElement>('[data-props]')!;

  panel.querySelectorAll<HTMLButtonElement>('[data-add]').forEach((btn) => {
    btn.addEventListener('click', () => addProp(btn.dataset.add as any));
  });

  function render() {
    const s = getState();
    list.innerHTML = '';
    const order = [...JOINT_NAMES];
    order.forEach((name) => {
      const btn = document.createElement('button');
      btn.className = 'hierarchy-item' + (s.selectedJoints.includes(name) ? ' active' : '');
      btn.style.paddingLeft = `${8 + depth(name) * 14}px`;
      btn.textContent = LABELS[name] || name;
      btn.addEventListener('click', (e) => setSelectedJoint(name, e.shiftKey));
      list.appendChild(btn);
    });

    propsList.innerHTML = '';
    if (!s.props.length) {
      const empty = document.createElement('div');
      empty.className = 'muted small';
      empty.textContent = 'No props. Add one above.';
      propsList.appendChild(empty);
    }
    s.props.forEach((p) => {
      const row = document.createElement('div');
      row.className = 'project-row';
      row.innerHTML = `
        <button class="hierarchy-item ${s.selectedPropId === p.id ? 'active' : ''}" style="flex:1;text-align:left">${escapeHtml(p.name)}</button>
        <button class="ghost small" data-dup title="Duplicate">Dup</button>
        <button class="ghost small danger-text" data-del title="Delete">X</button>`;
      row.querySelector('.hierarchy-item')?.addEventListener('click', () => setSelectedProp(p.id));
      row.querySelector('[data-dup]')?.addEventListener('click', () => duplicateProp(p.id));
      row.querySelector('[data-del]')?.addEventListener('click', () => removeProp(p.id));
      propsList.appendChild(row);
    });
  }

  makePanelDraggable(panel, panel.querySelector<HTMLElement>('[data-handle]')!);
  render();
  return render;
}

function depth(name: string): number {
  const map: Record<string, number> = {
    hips: 0, spine: 1, neck: 2, head: 3,
    shoulderL: 2, upperArmL: 3, forearmL: 4, handL: 5,
    shoulderR: 2, upperArmR: 3, forearmR: 4, handR: 5,
    thighL: 1, shinL: 2, footL: 3,
    thighR: 1, shinR: 2, footR: 3,
  };
  return map[name] ?? 0;
}
function escapeHtml(s: string) { return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!)); }
