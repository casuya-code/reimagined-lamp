import {
  captureKeyframe,
  clearAllKeyframes,
  copyPose,
  deleteKeyframeAt,
  deleteKeyframeById,
  duplicateCurrentKeyframe,
  getState,
  mirrorPoseAtCurrentTime,
  moveKeyframeById,
  nudgeCurrentTime,
  offsetAllKeyframes,
  pastePose,
  setDuration,
  setState,
  updateSettings,
  snapKeyframesToFps,
} from '../state/appStore';
import { makePanelDraggable } from '../interactions/panelDragger';

export function mountTimelineBar(root: HTMLElement, opts?: { getWaveform?: () => { peaks: number[]; duration: number } | null }) {
  const panel = document.createElement('div');
  panel.className = 'panel timeline';
  panel.innerHTML = `
    <header data-handle>
      <span>Timeline</span>
      <span class="panel-sub" data-status></span>
    </header>
    <div class="body timeline-body">
      <div class="tl-row tl-transport">
        <div class="tl-group">
          <button class="ghost small" data-prev-kf title="Previous keyframe">|&lt;</button>
          <button class="ghost small" data-step="-0.05" title="Step back 0.05s">-</button>
          <button data-play class="primary small tl-play" title="Play/Pause (Space)">Play</button>
          <button class="ghost small" data-step="0.05" title="Step forward 0.05s">+</button>
          <button class="ghost small" data-next-kf title="Next keyframe">&gt;|</button>
        </div>
        <div class="tl-time" data-label>0.00s / 10.00s</div>
        <div class="tl-group">
          <button data-key class="small" title="Capture keyframe at current time (K)">+ Key</button>
          <button data-dup-key class="ghost small" title="Duplicate current keyframe">Dup</button>
          <button data-del-key class="ghost small danger-text" title="Delete keyframe at current time">Del</button>
        </div>
      </div>

      <div class="tl-track-scroll" data-track-scroll>
        <div class="tl-track-inner" data-track-inner>
          <div class="tl-ruler" data-ruler></div>
          <div class="timeline-track-wrap tl-track">
            <canvas class="tl-wave" data-wave></canvas>
            <div class="tl-range" data-range-bg></div>
            <input type="range" min="0" max="10" step="0.01" value="0" data-time />
            <div class="keyframe-markers" data-markers></div>
          </div>
        </div>
      </div>

      <div class="tl-row tl-meta">
        <div class="tl-group tl-compact">
          <label class="inline">Dur <input type="number" min="1" max="120" step="1" value="10" data-duration style="width:62px" /></label>
          <label class="inline">FPS <input type="number" min="1" max="120" step="1" value="30" data-fps style="width:54px" /></label>
          <label class="inline">Speed
            <select data-speed>
              <option value="0.25">0.25x</option>
              <option value="0.5">0.5x</option>
              <option value="1" selected>1x</option>
              <option value="1.5">1.5x</option>
              <option value="2">2x</option>
            </select>
          </label>
          <label class="inline"><input type="checkbox" data-loop checked /> Loop</label>
          <label class="inline">Zoom <input type="range" min="40" max="240" step="10" value="100" data-zoom style="width:90px" /></label>
          <button class="ghost small" data-fit-range title="Fit view to range">Fit</button>
        </div>
        <div class="tl-group tl-compact">
          <label class="inline">Range <input type="number" min="0" step="0.1" value="0" data-range-start style="width:58px" />–<input type="number" min="0" step="0.1" value="10" data-range-end style="width:58px" /></label>
          <label class="inline">Key <input type="number" min="0" step="0.01" data-kf-time style="width:68px" /></label>
          <button class="ghost small" data-kf-move>Move</button>
          <button class="ghost small" data-snap-fps>Snap</button>
        </div>
        <details class="tl-more">
          <summary class="ghost small btn">More</summary>
          <div class="tl-more-menu">
            <button data-copy class="ghost small" title="Copy pose">Copy Pose</button>
            <button data-paste class="ghost small" title="Paste pose">Paste Pose</button>
            <button data-mirror class="ghost small" title="Mirror pose">Mirror</button>
            <label class="inline">Offset <input type="number" step="0.05" value="0" data-offset style="width:64px" /></label>
            <button class="ghost small" data-offset-apply>Offset All</button>
            <button data-clear-all class="ghost small danger-text" title="Clear all keyframes">Clear All Keys</button>
          </div>
        </details>
      </div>
      <div class="tl-keys muted small">Keys: <span data-kf-list></span></div>
    </div>`;
  root.appendChild(panel);

  const range = panel.querySelector<HTMLInputElement>('[data-time]')!;
  const label = panel.querySelector<HTMLElement>('[data-label]')!;
  const play = panel.querySelector<HTMLButtonElement>('[data-play]')!;
  const markers = panel.querySelector<HTMLElement>('[data-markers]')!;
  const status = panel.querySelector<HTMLElement>('[data-status]')!;
  const loop = panel.querySelector<HTMLInputElement>('[data-loop]')!;
  const speed = panel.querySelector<HTMLSelectElement>('[data-speed]')!;
  const duration = panel.querySelector<HTMLInputElement>('[data-duration]')!;
  const rangeStart = panel.querySelector<HTMLInputElement>('[data-range-start]')!;
  const rangeEnd = panel.querySelector<HTMLInputElement>('[data-range-end]')!;
  const fps = panel.querySelector<HTMLInputElement>('[data-fps]')!;
  const zoom = panel.querySelector<HTMLInputElement>('[data-zoom]')!;
  const trackInner = panel.querySelector<HTMLElement>('[data-track-inner]')!;
  const ruler = panel.querySelector<HTMLElement>('[data-ruler]')!;
  const rangeBg = panel.querySelector<HTMLElement>('[data-range-bg]')!;
  const trackScroll = panel.querySelector<HTMLElement>('[data-track-scroll]')!;
  const wave = panel.querySelector<HTMLCanvasElement>('[data-wave]')!;

  range.addEventListener('input', () => {
    setState({ currentTime: Number(range.value), playing: false });
  });

  play.addEventListener('click', () => setState({ playing: !getState().playing }));
  panel.querySelector('[data-key]')?.addEventListener('click', () => captureKeyframe());
  panel.querySelector('[data-del-key]')?.addEventListener('click', () => deleteKeyframeAt(getState().currentTime));
  panel.querySelector('[data-dup-key]')?.addEventListener('click', () => duplicateCurrentKeyframe(0.25));
  panel.querySelector('[data-copy]')?.addEventListener('click', () => copyPose());
  panel.querySelector('[data-paste]')?.addEventListener('click', () => { if (!pastePose()) { /* no-op */ } });
  panel.querySelector('[data-mirror]')?.addEventListener('click', () => mirrorPoseAtCurrentTime());
  panel.querySelector('[data-clear-all]')?.addEventListener('click', () => { if (confirm('Clear all keyframes?')) clearAllKeyframes(); });

  loop.addEventListener('change', () => setState({ loop: loop.checked }));
  speed.addEventListener('change', () => setState({ playbackSpeed: Number(speed.value) }));
  duration.addEventListener('change', () => setDuration(Number(duration.value || 10)));
  fps.addEventListener('change', () => updateSettings({ fps: Math.max(1, Math.min(120, Number(fps.value) || 30)) }));
  rangeStart.addEventListener('change', () => { const s = getState(); setState({ rangeStart: Math.max(0, Math.min(Number(rangeStart.value), s.rangeEnd)) }); });
  rangeEnd.addEventListener('change', () => { const s = getState(); setState({ rangeEnd: Math.max(s.rangeStart, Math.min(Number(rangeEnd.value), s.duration)) }); });

  panel.querySelectorAll<HTMLButtonElement>('[data-step]').forEach((btn) => {
    btn.addEventListener('click', () => {
      nudgeCurrentTime(Number(btn.dataset.step));
      setState({ playing: false });
    });
  });
  panel.querySelector('[data-prev-kf]')?.addEventListener('click', () => {
    const s = getState(); const prev = [...s.keyframes].map(k=>k.time).sort((a,b)=>b-a).find(t => t < s.currentTime - 0.001);
    if (prev !== undefined) setState({ currentTime: prev, playing: false });
  });
  panel.querySelector('[data-next-kf]')?.addEventListener('click', () => {
    const s = getState(); const next = [...s.keyframes].map(k=>k.time).sort((a,b)=>a-b).find(t => t > s.currentTime + 0.001);
    if (next !== undefined) setState({ currentTime: next, playing: false });
  });

  const kfTimeInput = panel.querySelector<HTMLInputElement>('[data-kf-time]')!;
  panel.querySelector('[data-kf-move]')?.addEventListener('click', () => {
    const s = getState();
    const current = s.keyframes.find((k) => Math.abs(k.time - s.currentTime) < 0.01);
    if (!current) return;
    const t = Math.max(0, Math.min(s.duration, Number(kfTimeInput.value)));
    moveKeyframeById(current.id, t);
  });
  const offsetInput = panel.querySelector<HTMLInputElement>('[data-offset]')!;
  panel.querySelector('[data-snap-fps]')?.addEventListener('click', () => { snapKeyframesToFps(); });
  panel.querySelector('[data-offset-apply]')?.addEventListener('click', () => {
    offsetAllKeyframes(Number(offsetInput.value));
  });
  const applyZoom = () => {
    const z = Math.max(40, Math.min(240, Number(zoom.value) || 100));
    const dur = Math.max(1, getState().duration);
    trackInner.style.width = `${Math.max(100, (z / 100) * 100)}%`;
    trackInner.style.minWidth = `${Math.max(600, dur * z)}px`;
  };
  zoom.addEventListener('input', applyZoom);
  panel.querySelector('[data-fit-range]')?.addEventListener('click', () => {
    const s = getState();
    const start = Math.max(0, Math.min(s.rangeStart ?? 0, s.duration));
    const end = Math.max(start + 0.001, Math.min(s.rangeEnd ?? s.duration, s.duration));
    const span = Math.max(0.5, end - start);
    const targetPxPerSec = Math.max(40, Math.min(240, (trackScroll.clientWidth - 20) / span));
    zoom.value = String(Math.round(targetPxPerSec));
    applyZoom();
    trackScroll.scrollLeft = Math.max(0, start * targetPxPerSec - 20);
  });

  const onKey = (e: KeyboardEvent) => {
    const tag = (e.target as HTMLElement | null)?.tagName?.toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
    if (e.code === 'Space') {
      e.preventDefault();
      setState({ playing: !getState().playing });
    } else if (e.key.toLowerCase() === 'k') {
      captureKeyframe();
    }
  };
  window.addEventListener('keydown', onKey);

  makePanelDraggable(panel, panel.querySelector<HTMLElement>('[data-handle]')!);
  const more = panel.querySelector<HTMLDetailsElement>('.tl-more');
  const onMoreClick = (e: MouseEvent) => {
    const t = e.target as HTMLElement;
    if (t.closest('summary')) return;
    if (t.closest('button')) more!.open = false;
  };
  const onDocClick = (e: MouseEvent) => {
    if (!more?.open) return;
    const t = e.target as Node;
    if (!more.contains(t)) more.open = false;
  };
  more?.addEventListener('click', onMoreClick);
  document.addEventListener('click', onDocClick);

  function renderMarkers() {
    const s = getState();
    markers.innerHTML = '';
    const list = panel.querySelector<HTMLElement>('[data-kf-list]')!;
    list.innerHTML = '';
    s.keyframes.forEach((kf) => {
      const btn = document.createElement('button');
      btn.className = 'kf-marker';
      btn.style.left = `${(kf.time / Math.max(s.duration, 0.001)) * 100}%`;
      btn.title = `Keyframe @ ${kf.time.toFixed(2)}s (drag to move, double-click delete)`;
      if (Math.abs(kf.time - s.currentTime) < 0.01) btn.classList.add('active');
      btn.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        btn.setPointerCapture(e.pointerId);
        const onMove = (ev: PointerEvent) => {
          const rect = markers.getBoundingClientRect();
          const ratio = Math.min(1, Math.max(0, (ev.clientX - rect.left) / rect.width));
          moveKeyframeById(kf.id, ratio * getState().duration);
        };
        const onUp = (ev: PointerEvent) => {
          btn.releasePointerCapture(ev.pointerId);
          btn.removeEventListener('pointermove', onMove);
          btn.removeEventListener('pointerup', onUp);
          btn.removeEventListener('pointercancel', onUp);
        };
        btn.addEventListener('pointermove', onMove);
        btn.addEventListener('pointerup', onUp);
        btn.addEventListener('pointercancel', onUp);
      });
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        setState({ currentTime: kf.time, playing: false });
      });
      btn.addEventListener('dblclick', (e) => {
        e.stopPropagation();
        deleteKeyframeById(kf.id);
      });
      markers.appendChild(btn);

      const chip = document.createElement('button');
      chip.className = 'ghost small';
      chip.style.marginRight = '4px';
      chip.style.marginTop = '4px';
      chip.textContent = `${kf.time.toFixed(2)}s`;
      chip.title = 'Jump to keyframe (double-click to delete)';
      chip.addEventListener('click', () => setState({ currentTime: kf.time, playing: false }));
      chip.addEventListener('dblclick', () => deleteKeyframeById(kf.id));
      list.appendChild(chip);
    });
    if (!s.keyframes.length) list.textContent = 'none';
  }

  function renderWave() {
    const wf = opts?.getWaveform?.() || null;
    const rect = trackInner.getBoundingClientRect();
    const w = Math.max(300, Math.floor(rect.width || 600));
    const h = 44;
    if (wave.width !== w || wave.height !== h) { wave.width = w; wave.height = h; }
    const ctx = wave.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, w, h);
    if (!wf || !wf.peaks.length) {
      ctx.fillStyle = 'rgba(255,255,255,0.03)';
      ctx.fillRect(0, 0, w, h);
      return;
    }
    const mid = h / 2;
    ctx.fillStyle = 'rgba(106,166,255,0.10)';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(122,190,255,0.75)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    const peaks = wf.peaks;
    for (let x = 0; x < w; x++) {
      const i = Math.min(peaks.length - 1, Math.floor((x / w) * peaks.length));
      const amp = Math.max(0.02, peaks[i] || 0) * (mid - 3);
      ctx.moveTo(x + 0.5, mid - amp);
      ctx.lineTo(x + 0.5, mid + amp);
    }
    ctx.stroke();
    // playhead
    const s = getState();
    const x = (Math.max(0, Math.min(s.duration, s.currentTime)) / Math.max(0.001, s.duration)) * w;
    ctx.strokeStyle = 'rgba(255,220,120,0.9)';
    ctx.beginPath(); ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, h); ctx.stroke();
  }

  function renderRuler() {
    const s = getState();
    const dur = Math.max(1, s.duration);
    const step = dur > 20 ? 2 : dur > 10 ? 1 : 0.5;
    ruler.innerHTML = '';
    for (let t = 0; t <= dur + 0.0001; t += step) {
      const tick = document.createElement('span');
      tick.className = 'tl-tick';
      tick.style.left = `${(Math.min(t, dur) / dur) * 100}%`;
      tick.textContent = `${t % 1 === 0 ? t.toFixed(0) : t.toFixed(1)}s`;
      ruler.appendChild(tick);
    }
    const start = Math.max(0, Math.min(s.rangeStart ?? 0, dur));
    const end = Math.max(start, Math.min(s.rangeEnd ?? dur, dur));
    rangeBg.style.left = `${(start / dur) * 100}%`;
    rangeBg.style.width = `${((end - start) / dur) * 100}%`;
  }

  const update = () => {
    const s = getState();
    range.max = String(s.duration);
    range.value = String(s.currentTime);
    label.textContent = `${s.currentTime.toFixed(2)}s / ${s.duration.toFixed(2)}s  •  ${s.keyframes.length} keys`;
    play.textContent = s.playing ? 'Pause' : 'Play';
    loop.checked = s.loop;
    speed.value = String(s.playbackSpeed);
    duration.value = String(s.duration);
    if (document.activeElement !== fps) fps.value = String(s.settings.fps ?? 30);
    if (document.activeElement !== rangeStart) rangeStart.value = String((s.rangeStart ?? 0).toFixed(2));
    if (document.activeElement !== rangeEnd) rangeEnd.value = String((s.rangeEnd ?? s.duration).toFixed(2));
    status.textContent = s.playing ? 'Playing' : 'Paused';
    const currentKf = s.keyframes.find((k) => Math.abs(k.time - s.currentTime) < 0.01);
    if (document.activeElement !== kfTimeInput) kfTimeInput.value = (currentKf?.time ?? s.currentTime).toFixed(2);
    applyZoom();
    renderRuler();
    renderWave();
    renderMarkers();
  };
  (update as any).dispose = () => {
    window.removeEventListener('keydown', onKey);
    document.removeEventListener('click', onDocClick);
    more?.removeEventListener('click', onMoreClick);
  };
  return update;
}
