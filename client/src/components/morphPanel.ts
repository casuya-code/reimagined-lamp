import { applyMorphValues, clearMorphChannels, getState, sampleMorphAt, setMorphChannel, setMorphEnabled, setVisemeMap } from '../state/appStore';
import { makePanelDraggable } from '../interactions/panelDragger';

type MorphRow = { row: HTMLElement; range: HTMLInputElement; num: HTMLInputElement };

const FACIAL_PRESETS: { label: string; terms: Record<string, string[]> }[] = [
  { label: 'Neutral', terms: {} },
  { label: 'Smile', terms: { smile: ['smile'], mouthSmile: ['smile'] } },
  { label: 'Blink', terms: { blink: ['blink'], blinkL: ['blinkleft', 'blink_l'], blinkR: ['blinkright', 'blink_r'] } },
  { label: 'Surprise', terms: { surprise: ['surprise'], jawOpen: ['jawopen', 'jaw_open'], browInnerUp: ['browinnerup'] } },
  { label: 'Angry', terms: { angry: ['angry'], browDown: ['browdown'] } },
  { label: 'Jaw Open', terms: { jawOpen: ['jawopen', 'jaw_open'], mouthOpen: ['mouthopen'] } },
];

export function mountMorphPanel(root: HTMLElement, listTargets: () => string[]) {
  const panel = document.createElement('div');
  panel.className = 'panel morph-panel';
  panel.style.cssText = 'top:72px;right:340px;width:310px;max-height:calc(100vh - 260px);overflow:auto;z-index:13;display:none;';
  panel.innerHTML = `
    <header data-handle><span>Morph / Face</span><span class="panel-sub">Targets</span></header>
    <div class="body">
      <label class="inline" style="margin-bottom:6px;"><input type="checkbox" data-morph-enabled /> Enable morph targets</label>
      <div class="controls wrap" style="margin-bottom:8px;">
        <button class="ghost small" data-morph-refresh>Refresh targets</button>
        <button class="ghost small danger-text" data-morph-clear>Clear all</button>
      </div>
      <div class="muted small" data-morph-status style="margin-bottom:8px;">No morph targets detected</div>
      <div class="muted small" style="margin-bottom:6px;">Facial presets (fuzzy name match)</div>
      <div class="controls wrap" style="margin-bottom:10px;">
        ${FACIAL_PRESETS.map((p, i) => `<button class="ghost small" data-preset="${i}">${p.label}</button>`).join('')}
      </div>
      <div class="muted small" style="margin-bottom:6px;">Viseme map (auto-retarget)</div>
      <div class="controls wrap" style="margin-bottom:6px;"><button class="ghost small" data-viseme-automap>Auto-map visemes</button><button class="ghost small" data-viseme-clear>Clear map</button></div>
      <div data-viseme-map style="display:flex;flex-direction:column;gap:4px;margin-bottom:10px;"></div>
      <div class="muted small" style="margin-bottom:6px;">Channels (slider edits auto-key when enabled)</div>
      <div data-morph-list style="display:flex;flex-direction:column;gap:5px;"></div>
    </div>`;
  root.appendChild(panel);
  makePanelDraggable(panel, panel.querySelector<HTMLElement>('[data-handle]')!);

  const enabled = panel.querySelector<HTMLInputElement>('[data-morph-enabled]')!;
  const status = panel.querySelector<HTMLElement>('[data-morph-status]')!;
  const list = panel.querySelector<HTMLElement>('[data-morph-list]')!;
  const visemeMapEl = panel.querySelector<HTMLElement>('[data-viseme-map]')!;
  enabled.addEventListener('change', () => setMorphEnabled(enabled.checked));
  panel.querySelector('[data-morph-refresh]')?.addEventListener('click', render);
  panel.querySelector('[data-morph-clear]')?.addEventListener('click', () => clearMorphChannels());
  panel.querySelector('[data-viseme-automap]')?.addEventListener('click', () => {
    const names = listTargets();
    const terms: Record<string,string[]> = {
      rest: [], aa:['aa','ah','jawopen','mouthopen','viseme_aa'], ee:['ee','smile','mouthsmile','viseme_e'], ih:['ih','ee','viseme_i'],
      oh:['oh','o','mouthfunnel','viseme_o'], ou:['ou','u','mouthpucker','viseme_u'], m:['m','bmp','mouthclose','mouthpress','viseme_m'],
      fv:['fv','mouthrolllower','viseme_f'], l:['l','th','mouthstretch','viseme_l']
    };
    for (const [viseme, t] of Object.entries(terms)) {
      const match = names.find((n) => t.some((term) => n.toLowerCase().includes(term)));
      if (match) setVisemeMap(viseme, match);
      else if (viseme === 'rest') setVisemeMap(viseme, '');
    }
    render();
  });
  panel.querySelector('[data-viseme-clear]')?.addEventListener('click', () => {
    ['aa','ee','ih','oh','ou','m','fv','l','rest'].forEach((v) => setVisemeMap(v, ''));
    render();
  });

  panel.querySelectorAll<HTMLButtonElement>('[data-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const preset = FACIAL_PRESETS[Number(btn.dataset.preset)];
      if (!preset) return;
      const names = listTargets();
      const values: Record<string, number> = {};
      if (preset.label === 'Neutral') {
        names.forEach((n) => { values[n] = 0; });
      } else {
        Object.entries(preset.terms).forEach(([canonical, terms]) => {
          const match = names.find((n) => {
            const lower = n.toLowerCase();
            return terms.some((t) => lower.includes(t.toLowerCase()));
          });
          if (match) values[match] = 1;
        });
      }
      if (!Object.keys(values).length) return;
      applyMorphValues(values, !!getState().settings.autoKeyEnabled);
    });
  });

  let targetSig = '';
  const rows = new Map<string, MorphRow>();

  let visemeSig = '';
  function render() {
    const s = getState();
    enabled.checked = s.morph.enabled !== false;
    const names = listTargets().slice().sort((a, b) => a.localeCompare(b));
    const sig = JSON.stringify(names);
    status.textContent = names.length ? `Active mesh: ${names.length} morph target${names.length === 1 ? '' : 's'}` : 'No morph targets on active mesh (import a GLB with morph targets)';

    const visemes = ['aa','ee','ih','oh','ou','m','fv','l','rest'];
    const nextVisemeSig = JSON.stringify([names, s.morph.visemeMap || {}]);
    if (nextVisemeSig !== visemeSig) {
      visemeSig = nextVisemeSig;
      visemeMapEl.innerHTML = '';
      visemes.forEach((v) => {
        const row = document.createElement('div');
        row.style.cssText = 'display:flex;gap:6px;align-items:center;';
        const sel = document.createElement('select');
        sel.style.flex = '1';
        const empty = document.createElement('option'); empty.value=''; empty.textContent='(auto)'; sel.appendChild(empty);
        names.forEach((n) => { const o=document.createElement('option'); o.value=n; o.textContent=n; sel.appendChild(o); });
        sel.value = (s.morph.visemeMap || {})[v] || '';
        sel.addEventListener('change', () => setVisemeMap(v, sel.value));
        const label = document.createElement('span'); label.className='muted small'; label.style.width='28px'; label.textContent=v;
        row.appendChild(label); row.appendChild(sel);
        visemeMapEl.appendChild(row);
      });
    }

    if (sig !== targetSig) {
      targetSig = sig;
      rows.clear();
      list.innerHTML = '';
      if (!names.length) list.innerHTML = '<div class="muted small">Nothing to edit yet.</div>';
      names.forEach((name) => {
        const row = document.createElement('div');
        row.className = 'axis-grid';
        row.style.margin = '0';
        row.innerHTML = `<label title="${name.replace(/"/g, '&quot;')}">${name.slice(0, 16)}</label><input type="range" min="0" max="1" step="0.01" data-range /><input type="number" min="0" max="1" step="0.01" data-num />`;
        const range = row.querySelector<HTMLInputElement>('[data-range]')!;
        const num = row.querySelector<HTMLInputElement>('[data-num]')!;
        const update = (value: number) => {
          range.value = String(value);
          num.value = String(value);
          setMorphChannel(name, value, !!getState().settings.autoKeyEnabled);
        };
        range.addEventListener('input', () => update(Number(range.value)));
        num.addEventListener('input', () => update(Number(num.value)));
        list.appendChild(row);
        rows.set(name, { row, range, num });
      });
    }

    const values = sampleMorphAt(s.currentTime);
    rows.forEach((entry, name) => {
      const value = String(values[name] ?? 0);
      if (document.activeElement !== entry.range) entry.range.value = value;
      if (document.activeElement !== entry.num) entry.num.value = value;
    });
  }

  const onTargetsChanged = () => render();
  window.addEventListener('studio:morph-targets', onTargetsChanged);
  render();
  return { render, panel, dispose: () => window.removeEventListener('studio:morph-targets', onTargetsChanged) };
}
