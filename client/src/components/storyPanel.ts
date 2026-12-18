import {
  addStoryMarker,
  addSubtitleCue,
  addLipSyncCue,
  autoGenerateLipSyncFromCues,
  getState,
  removeStoryMarker,
  removeSubtitleCue,
  removeLipSyncCue,
  setSceneNotes,
  setShotNotes,
  setState,
  updateStoryMarker,
  updateSubtitleCue,
  updateLipSyncCue,
} from '../state/appStore';
import { makePanelDraggable } from '../interactions/panelDragger';

function gotoTime(time: number) {
  setState({ currentTime: Math.max(0, time), playing: false });
  window.dispatchEvent(new CustomEvent('studio:goto-shot', { detail: { time } }));
}

const VISEMES = ['rest', 'aa', 'ee', 'ih', 'oh', 'ou', 'm', 'fv', 'l'] as const;

export function mountStoryPanel(root: HTMLElement) {
  const panel = document.createElement('div');
  panel.className = 'panel story-panel';
  panel.style.cssText = 'top:72px;left:990px;width:340px;max-height:calc(100vh - 260px);overflow:auto;display:none;';
  panel.innerHTML = `
    <header data-handle><span>Story / Notes</span><span class="panel-sub">Markers & cues</span></header>
    <div class="body">
      <div class="muted small" style="margin-bottom:6px;">Scene notes</div>
      <textarea data-notes rows="4" placeholder="Beat outline, intent, continuity notes..." style="width:100%;box-sizing:border-box;margin-bottom:10px;"></textarea>
      <div class="muted small" style="margin-bottom:6px;">Shot notes</div>
      <div data-shot-notes style="display:flex;flex-direction:column;gap:4px;margin-bottom:10px;"></div>
      <div class="muted small" style="margin-bottom:6px;">Markers</div>
      <div class="axis-grid" style="margin-bottom:6px;">
        <label>Time / Label</label><input type="number" min="0" step="0.1" data-marker-time value="0" /><input type="text" data-marker-label placeholder="Beat" />
      </div>
      <div class="field" style="margin-bottom:6px;"><label>Note</label><input type="text" data-marker-note placeholder="Optional note" /></div>
      <div class="controls wrap" style="margin-bottom:8px;"><button class="ghost small" data-marker-add>+ Marker</button></div>
      <div data-marker-list style="display:flex;flex-direction:column;gap:4px;margin-bottom:10px;"></div>
      <div class="muted small" style="margin-bottom:6px;">Subtitle / caption cues</div>
      <div class="axis-grid" style="margin-bottom:6px;">
        <label>Start / End</label><input type="number" min="0" step="0.1" data-cue-start value="0" /><input type="number" min="0" step="0.1" data-cue-end value="1" />
      </div>
      <div class="field" style="margin-bottom:6px;"><label>Text</label><input type="text" data-cue-text placeholder="Line of dialogue" /></div>
      <div class="controls wrap" style="margin-bottom:8px;"><button class="ghost small" data-cue-add>+ Cue</button></div>
      <div data-cue-list style="display:flex;flex-direction:column;gap:4px;margin-bottom:10px;"></div>
      <div class="muted small" style="margin-bottom:6px;">Lip-sync markers (morph visemes)</div>
      <div class="axis-grid" style="margin-bottom:6px;">
        <label>Time / Viseme</label><input type="number" min="0" step="0.05" data-lip-time value="0" /><select data-lip-viseme>${VISEMES.map(v=>`<option value="${v}">${v}</option>`).join('')}</select>
      </div>
      <div class="axis-grid" style="margin-bottom:6px;">
        <label>Intensity/Hold</label><input type="number" min="0" max="1" step="0.05" data-lip-intensity value="1" /><input type="number" min="0.05" max="2" step="0.05" data-lip-hold value="0.18" />
      </div>
      <div class="controls wrap" style="margin-bottom:8px;"><button class="ghost small" data-lip-add>+ Lip Marker</button><button class="ghost small" data-lip-now>Use current time</button><button class="ghost small" data-lip-auto>Auto from Cues</button></div>
      <div data-lip-list style="display:flex;flex-direction:column;gap:4px;"></div>
    </div>`;
  root.appendChild(panel);
  makePanelDraggable(panel, panel.querySelector<HTMLElement>('[data-handle]')!);

  const notes = panel.querySelector<HTMLTextAreaElement>('[data-notes]')!;
  const shotNotes = panel.querySelector<HTMLElement>('[data-shot-notes]')!;
  const markerTime = panel.querySelector<HTMLInputElement>('[data-marker-time]')!;
  const markerLabel = panel.querySelector<HTMLInputElement>('[data-marker-label]')!;
  const markerNote = panel.querySelector<HTMLInputElement>('[data-marker-note]')!;
  const markerList = panel.querySelector<HTMLElement>('[data-marker-list]')!;
  const cueStart = panel.querySelector<HTMLInputElement>('[data-cue-start]')!;
  const cueEnd = panel.querySelector<HTMLInputElement>('[data-cue-end]')!;
  const cueText = panel.querySelector<HTMLInputElement>('[data-cue-text]')!;
  const cueList = panel.querySelector<HTMLElement>('[data-cue-list]')!;
  const lipTime = panel.querySelector<HTMLInputElement>('[data-lip-time]')!;
  const lipViseme = panel.querySelector<HTMLSelectElement>('[data-lip-viseme]')!;
  const lipIntensity = panel.querySelector<HTMLInputElement>('[data-lip-intensity]')!;
  const lipHold = panel.querySelector<HTMLInputElement>('[data-lip-hold]')!;
  const lipList = panel.querySelector<HTMLElement>('[data-lip-list]')!;

  notes.addEventListener('input', () => setSceneNotes(notes.value));
  panel.querySelector('[data-marker-add]')?.addEventListener('click', () => {
    const label = markerLabel.value.trim();
    if (!label) return;
    addStoryMarker({ time: Math.max(0, Number(markerTime.value) || 0), label, note: markerNote.value.trim() });
    markerLabel.value = '';
    markerNote.value = '';
  });
  panel.querySelector('[data-cue-add]')?.addEventListener('click', () => {
    const text = cueText.value.trim();
    const start = Math.max(0, Number(cueStart.value) || 0);
    const end = Math.max(start + 0.1, Number(cueEnd.value) || start + 1);
    if (!text) return;
    addSubtitleCue({ start, end, text });
    cueText.value = '';
  });
  panel.querySelector('[data-lip-now]')?.addEventListener('click', () => { lipTime.value = String(getState().currentTime.toFixed(2)); });
  panel.querySelector('[data-lip-add]')?.addEventListener('click', () => {
    addLipSyncCue({ time: Math.max(0, Number(lipTime.value) || 0), viseme: lipViseme.value as any, intensity: Math.max(0, Math.min(1, Number(lipIntensity.value) || 1)), hold: Math.max(0.05, Number(lipHold.value) || 0.18) });
  });
  panel.querySelector('[data-lip-auto]')?.addEventListener('click', () => {
    const n = autoGenerateLipSyncFromCues();
    if (!n) alert('No subtitle cues found. Add cues first.');
  });

  let markerSig = '';
  let cueSig = '';
  let shotSig = '';
  let lipSig = '';
  function render() {
    const s = getState();
    if (document.activeElement !== notes && notes.value !== s.story.sceneNotes) notes.value = s.story.sceneNotes;

    const nextShotSig = JSON.stringify(s.shots.map(sh => ({ id: sh.id, name: sh.name, cameraTime: sh.cameraTime, notes: sh.notes || '' })));
    if (nextShotSig !== shotSig) {
      shotSig = nextShotSig;
      shotNotes.innerHTML = '';
      if (!s.shots.length) shotNotes.innerHTML = '<div class="muted small">No shots yet</div>';
      s.shots.forEach((shot) => {
        const row = document.createElement('div');
        row.style.cssText = 'display:flex;flex-direction:column;gap:2px;';
        row.innerHTML = `<div class="muted small">${shot.name} @ ${shot.cameraTime.toFixed(2)}s</div><textarea rows="2" data-shot-note style="width:100%;box-sizing:border-box;" placeholder="Shot notes...">${(shot.notes || '').replace(/</g, '&lt;')}</textarea>`;
        row.querySelector<HTMLTextAreaElement>('[data-shot-note]')?.addEventListener('input', (e) => setShotNotes(shot.id, (e.target as HTMLTextAreaElement).value));
        shotNotes.appendChild(row);
      });
    }

    const nextMarkerSig = JSON.stringify(s.story.markers);
    if (nextMarkerSig !== markerSig) {
      markerSig = nextMarkerSig;
      markerList.innerHTML = '';
      if (!s.story.markers.length) markerList.innerHTML = '<div class="muted small">No markers</div>';
      s.story.markers.forEach((m) => {
        const row = document.createElement('div');
        row.style.cssText = 'display:flex;gap:4px;align-items:center;';
        row.innerHTML = `<button class="ghost small" data-go style="width:48px;">${m.time.toFixed(1)}s</button><input type="text" data-label value="${m.label.replace(/"/g, '&quot;')}" style="flex:1;" /><button class="ghost small" data-go2>Go</button><button class="ghost small danger-text" data-del>x</button>`;
        row.querySelector('[data-go]')?.addEventListener('click', () => gotoTime(m.time));
        row.querySelector('[data-go2]')?.addEventListener('click', () => gotoTime(m.time));
        row.querySelector<HTMLInputElement>('[data-label]')?.addEventListener('change', (e) => updateStoryMarker(m.id, { label: (e.target as HTMLInputElement).value }));
        row.querySelector('[data-del]')?.addEventListener('click', () => removeStoryMarker(m.id));
        markerList.appendChild(row);
      });
    }

    const nextCueSig = JSON.stringify(s.story.cues);
    if (nextCueSig !== cueSig) {
      cueSig = nextCueSig;
      cueList.innerHTML = '';
      if (!s.story.cues.length) cueList.innerHTML = '<div class="muted small">No cues</div>';
      s.story.cues.forEach((c) => {
        const row = document.createElement('div');
        row.style.cssText = 'display:flex;gap:4px;align-items:center;';
        row.innerHTML = `<button class="ghost small" data-go style="width:48px;">${c.start.toFixed(1)}s</button><input type="text" data-text value="${c.text.replace(/"/g, '&quot;')}" style="flex:1;" /><span class="muted small">${c.end.toFixed(1)}s</span><button class="ghost small danger-text" data-del>x</button>`;
        row.querySelector('[data-go]')?.addEventListener('click', () => gotoTime(c.start));
        row.querySelector<HTMLInputElement>('[data-text]')?.addEventListener('change', (e) => updateSubtitleCue(c.id, { text: (e.target as HTMLInputElement).value }));
        row.querySelector('[data-del]')?.addEventListener('click', () => removeSubtitleCue(c.id));
        cueList.appendChild(row);
      });
    }

    const nextLipSig = JSON.stringify(s.story.lipsync || []);
    if (nextLipSig !== lipSig) {
      lipSig = nextLipSig;
      lipList.innerHTML = '';
      const lips = s.story.lipsync || [];
      if (!lips.length) lipList.innerHTML = '<div class="muted small">No lip-sync markers</div>';
      lips.forEach((c) => {
        const row = document.createElement('div');
        row.style.cssText = 'display:flex;gap:4px;align-items:center;';
        row.innerHTML = `<button class="ghost small" data-go style="width:48px;">${c.time.toFixed(2)}s</button><span class="muted small" style="width:28px;">${c.viseme}</span><input type="number" min="0" max="1" step="0.05" data-int value="${c.intensity}" style="width:56px;" /><input type="number" min="0.05" max="2" step="0.05" data-hold value="${c.hold}" style="width:56px;" /><button class="ghost small danger-text" data-del>x</button>`;
        row.querySelector('[data-go]')?.addEventListener('click', () => gotoTime(c.time));
        row.querySelector<HTMLInputElement>('[data-int]')?.addEventListener('change', (e) => updateLipSyncCue(c.id, { intensity: Number((e.target as HTMLInputElement).value) }));
        row.querySelector<HTMLInputElement>('[data-hold]')?.addEventListener('change', (e) => updateLipSyncCue(c.id, { hold: Number((e.target as HTMLInputElement).value) }));
        row.querySelector('[data-del]')?.addEventListener('click', () => removeLipSyncCue(c.id));
        lipList.appendChild(row);
      });
    }
  }

  render();
  return { render, panel };
}

export function mountStoryCue(root: HTMLElement) {
  const cue = document.createElement('div');
  cue.className = 'story-cue';
  cue.style.cssText = 'position:absolute;left:50%;bottom:88px;transform:translateX(-50%);max-width:min(70%,760px);padding:8px 14px;border-radius:8px;background:rgba(5,8,14,.78);color:#fff;font-size:16px;text-align:center;pointer-events:none;display:none;z-index:12;';
  root.appendChild(cue);
  return (time: number) => {
    const active = getState().story.cues.find(c => time >= c.start && time <= c.end);
    if (!active) { cue.style.display = 'none'; cue.textContent = ''; return; }
    cue.style.display = '';
    cue.textContent = active.text;
  };
}
