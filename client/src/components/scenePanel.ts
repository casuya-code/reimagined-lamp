import { applyNamedPose, deleteNamedPose, getState, listNamedPoses, mirrorPoseAtCurrentTime, resetPoseAtCurrentTime, saveNamedPose, updateSettings, setAudio, removeShot, setActiveShot, addShot } from '../state/appStore';
import { makePanelDraggable } from '../interactions/panelDragger';

export function mountScenePanel(root: HTMLElement) {
  const panel = document.createElement('div');
  panel.className = 'panel scene-panel';
  panel.innerHTML = `
    <header data-handle>
      <span>Scene</span>
      <span class="panel-sub">Environment & materials</span>
    </header>
    <div class="body">
      <div class="field"><label>Background</label><input type="color" data-bg /></div>
      <div class="axis-grid" style="margin-bottom:8px;">
        <label>Exposure</label><input type="range" min="0.2" max="2.5" step="0.01" data-exposure /><input type="number" min="0.2" max="2.5" step="0.01" data-exposure-n />
      </div>
      <div class="field"><label>Quality</label>
        <select data-quality>
          <option value="low">Low (perf)</option>
          <option value="medium">Medium</option>
          <option value="high">High</option>
        </select>
      </div>
      <label class="inline" style="margin-bottom:6px;"><input type="checkbox" data-limits /> Enforce joint limits</label>
      <label class="inline" style="margin-bottom:6px;"><input type="checkbox" data-grid /> Show grid</label>
      <label class="inline" style="margin-bottom:6px;"><input type="checkbox" data-shadows /> Shadows</label>
      <label class="inline" style="margin-bottom:6px;"><input type="checkbox" data-fog /> Fog</label>
      <div class="axis-grid" style="margin-bottom:8px;">
        <label>Fog near/far</label><input type="number" min="0" step="0.5" data-fog-near /><input type="number" min="1" step="0.5" data-fog-far />
      </div>
      <label class="inline" style="margin-bottom:6px;"><input type="checkbox" data-bloom /> Bloom (WebGL)</label>
      <div class="axis-grid" style="margin-bottom:8px;">
        <label>Bloom str/thr</label><input type="number" min="0" max="3" step="0.05" data-bloom-strength /><input type="number" min="0" max="1" step="0.01" data-bloom-threshold />
      </div>
      <div class="muted small" style="margin:8px 0 6px;">HDRI Environment</div>
      <label class="inline" style="margin-bottom:6px;"><input type="checkbox" data-hdri-enabled /> Enable HDRI</label>
      <label class="inline" style="margin-bottom:6px;"><input type="checkbox" data-hdri-bg /> HDRI as background</label>
      <div class="axis-grid" style="margin-bottom:8px;">
        <label>Env intensity</label><input type="range" min="0" max="3" step="0.05" data-hdri-intensity /><input type="number" min="0" max="3" step="0.05" data-hdri-intensity-n />
      </div>
      <div class="controls wrap" style="margin-bottom:8px;">
        <label class="btn ghost small file-btn">Load HDR<input type="file" accept=".hdr,.exr,image/*" data-hdri-file hidden /></label>
        <button class="ghost small" data-hdri-clear>Clear HDRI</button>
      </div>
      <div class="field"><label>HDRI URL</label><input type="text" data-hdri-url placeholder="https://.../studio.hdr" /></div>
      <label class="inline" style="margin-bottom:6px;"><input type="checkbox" data-onion /> Onion skin (prev/next)</label>
      <label class="inline" style="margin-bottom:6px;"><input type="checkbox" data-ik /> IK mode (drag end effectors)</label>
      <label class="inline" style="margin-bottom:8px;"><input type="checkbox" data-autokey /> Auto-key on pose change</label>
      <div class="field"><label>Interpolation</label>
        <select data-interp>
          <option value="linear">Linear (slerp)</option>
          <option value="easeInOut">Ease In-Out</option>
          <option value="easeIn">Ease In</option>
          <option value="easeOut">Ease Out</option>
          <option value="step">Step (hold)</option>
        </select>
      </div>
      <div class="field"><label>Figure Color</label><input type="color" data-fig-color /></div>
      <div class="axis-grid">
        <label>Metalness</label><input type="range" min="0" max="1" step="0.01" data-fig-metal /><input type="number" min="0" max="1" step="0.01" data-fig-metal-n />
        <label>Roughness</label><input type="range" min="0" max="1" step="0.01" data-fig-rough /><input type="number" min="0" max="1" step="0.01" data-fig-rough-n />
      </div>
      <hr class="sep" />
      <div class="muted small" style="margin-bottom:8px;">Lights</div>
      <div class="axis-grid">
        <label>Ambient</label><input type="color" data-light="ambient" data-k="color" /><input type="number" min="0" max="5" step="0.05" data-light="ambient" data-k="intensity" />
        <label>Key</label><input type="color" data-light="key" data-k="color" /><input type="number" min="0" max="5" step="0.05" data-light="key" data-k="intensity" />
        <label>Fill</label><input type="color" data-light="fill" data-k="color" /><input type="number" min="0" max="5" step="0.05" data-light="fill" data-k="intensity" />
        <label>Rim</label><input type="color" data-light="rim" data-k="color" /><input type="number" min="0" max="5" step="0.05" data-light="rim" data-k="intensity" />
      </div>
      <div class="controls wrap" style="margin-top:10px;">
        <button class="ghost" data-reset-pose>Reset Pose (Keyframe)</button>
        <button class="ghost" data-mirror-pose>Mirror Pose</button>
      </div>
      <hr class="sep" />
      <div class="muted small" style="margin-bottom:8px;">Camera / Shots / Audio</div>
      <div class="controls wrap" style="margin-bottom:8px;">
        <button class="ghost small" data-cam-key>Add Cam Key</button>
        <button class="ghost small" data-cam-clear>Clear Cam Keys</button>
        <button class="ghost small" data-shot-add>Add Shot</button>
      </div>
      <div class="controls wrap" style="margin-bottom:8px;">
        <select data-shot-list style="min-width:140px;"></select>
        <button class="ghost small" data-shot-go>Go</button>
        <button class="ghost small danger-text" data-shot-del>Delete</button>
      </div>
      <div class="controls wrap" style="margin-bottom:8px;">
        <label class="inline small"><input type="checkbox" data-audio-mute /> Mute audio</label>
        <label class="small">Vol <input type="number" min="0" max="1" step="0.05" data-audio-vol style="width:64px;" /></label>
      </div>
      <div class="muted small" data-audio-name style="margin-bottom:8px;">No audio loaded</div>
      <hr class="sep" />
      <div class="muted small" style="margin-bottom:8px;">Pose Library (local)</div>
      <div class="controls wrap" style="margin-bottom:8px;">
        <input type="text" data-pose-name placeholder="Pose name" style="width:140px;" />
        <button class="ghost small" data-pose-save>Save</button>
      </div>
      <div class="controls wrap" style="margin-bottom:8px;">
        <select data-pose-list style="min-width:140px;"></select>
        <button class="ghost small" data-pose-apply>Apply</button>
        <button class="ghost small danger-text" data-pose-delete>Delete</button>
      </div>
      <div class="muted small" style="margin-top:8px;">Tip: Alt-drag a hand/foot for IK. Use Paint mode to paint/sticker the selected body part.</div>
    </div>`;
  root.appendChild(panel);

  const bg = panel.querySelector<HTMLInputElement>('[data-bg]')!;
  bg.addEventListener('input', () => updateSettings({ background: bg.value }));
  const exposure = panel.querySelector<HTMLInputElement>('[data-exposure]')!;
  const exposureN = panel.querySelector<HTMLInputElement>('[data-exposure-n]')!;
  const bindExposure = (v: number) => { exposure.value = String(v); exposureN.value = String(v); updateSettings({ exposure: v }); };
  exposure.addEventListener('input', () => bindExposure(Number(exposure.value)));
  exposureN.addEventListener('input', () => bindExposure(Number(exposureN.value)));

  const limits = panel.querySelector<HTMLInputElement>('[data-limits]')!;
  limits.addEventListener('change', () => updateSettings({ enforceJointLimits: limits.checked }));
  const grid = panel.querySelector<HTMLInputElement>('[data-grid]')!;
  grid.addEventListener('change', () => updateSettings({ gridVisible: grid.checked }));
  const shadows = panel.querySelector<HTMLInputElement>('[data-shadows]')!;
  shadows.addEventListener('change', () => updateSettings({ shadowsEnabled: shadows.checked }));
  const fog = panel.querySelector<HTMLInputElement>('[data-fog]')!;
  fog.addEventListener('change', () => updateSettings({ fog: { ...getState().settings.fog, enabled: fog.checked } }));
  const fogNear = panel.querySelector<HTMLInputElement>('[data-fog-near]')!;
  const fogFar = panel.querySelector<HTMLInputElement>('[data-fog-far]')!;
  fogNear.addEventListener('input', () => updateSettings({ fog: { ...getState().settings.fog, near: Number(fogNear.value) } }));
  fogFar.addEventListener('input', () => updateSettings({ fog: { ...getState().settings.fog, far: Number(fogFar.value) } }));
  const bloom = panel.querySelector<HTMLInputElement>('[data-bloom]')!;
  bloom.addEventListener('change', () => updateSettings({ post: { ...getState().settings.post, bloomEnabled: bloom.checked } }));
  const bloomStrength = panel.querySelector<HTMLInputElement>('[data-bloom-strength]')!;
  const bloomThreshold = panel.querySelector<HTMLInputElement>('[data-bloom-threshold]')!;
  bloomStrength.addEventListener('input', () => updateSettings({ post: { ...getState().settings.post, bloomStrength: Number(bloomStrength.value) } }));
  bloomThreshold.addEventListener('input', () => updateSettings({ post: { ...getState().settings.post, bloomThreshold: Number(bloomThreshold.value) } }));
  const quality = panel.querySelector<HTMLSelectElement>('[data-quality]')!;
  quality.addEventListener('change', () => updateSettings({ quality: quality.value as any }));
  const hdriEnabled = panel.querySelector<HTMLInputElement>('[data-hdri-enabled]')!;
  const hdriBg = panel.querySelector<HTMLInputElement>('[data-hdri-bg]')!;
  const hdriIntensity = panel.querySelector<HTMLInputElement>('[data-hdri-intensity]')!;
  const hdriIntensityN = panel.querySelector<HTMLInputElement>('[data-hdri-intensity-n]')!;
  hdriEnabled.addEventListener('change', () => updateSettings({ environment: { ...getState().settings.environment, hdriEnabled: hdriEnabled.checked } }));
  hdriBg.addEventListener('change', () => updateSettings({ environment: { ...getState().settings.environment, hdriAsBackground: hdriBg.checked } }));
  const bindHdriI = (v:number) => { hdriIntensity.value=String(v); hdriIntensityN.value=String(v); updateSettings({ environment: { ...getState().settings.environment, hdriIntensity: v } }); };
  hdriIntensity.addEventListener('input', () => bindHdriI(Number(hdriIntensity.value)));
  hdriIntensityN.addEventListener('input', () => bindHdriI(Number(hdriIntensityN.value)));
  panel.querySelector<HTMLInputElement>('[data-hdri-file]')?.addEventListener('change', async (e) => {
    const file = (e.target as HTMLInputElement).files?.[0];
    if (!file) return;
    const dataUrl = await new Promise<string>((resolve, reject) => { const r = new FileReader(); r.onload = () => resolve(String(r.result)); r.onerror = () => reject(new Error('read failed')); r.readAsDataURL(file); });
    updateSettings({ environment: { ...getState().settings.environment, hdriEnabled: true, hdriDataUrl: dataUrl } });
    (e.target as HTMLInputElement).value = '';
  });
  panel.querySelector('[data-hdri-clear]')?.addEventListener('click', () => updateSettings({ environment: { ...getState().settings.environment, hdriEnabled: false, hdriDataUrl: undefined } }));
  const hdriUrl = panel.querySelector<HTMLInputElement>('[data-hdri-url]')!;
  hdriUrl.addEventListener('change', () => {
    const v = hdriUrl.value.trim();
    updateSettings({ environment: { ...getState().settings.environment, hdriEnabled: !!v, hdriDataUrl: v || undefined } });
  });
  const onion = panel.querySelector<HTMLInputElement>('[data-onion]')!;
  onion.addEventListener('change', () => updateSettings({ onionSkinEnabled: onion.checked }));
  const ik = panel.querySelector<HTMLInputElement>('[data-ik]')!;
  ik.addEventListener('change', () => updateSettings({ ikEnabled: ik.checked }));
  const autokey = panel.querySelector<HTMLInputElement>('[data-autokey]')!;
  autokey.addEventListener('change', () => updateSettings({ autoKeyEnabled: autokey.checked }));
  const interp = panel.querySelector<HTMLSelectElement>('[data-interp]')!;
  interp.addEventListener('change', () => updateSettings({ interpolation: interp.value as any }));

  const figColor = panel.querySelector<HTMLInputElement>('[data-fig-color]')!;
  figColor.addEventListener('input', () => updateSettings({ figure: { ...getState().settings.figure, color: figColor.value } }));

  const metal = panel.querySelector<HTMLInputElement>('[data-fig-metal]')!;
  const metalN = panel.querySelector<HTMLInputElement>('[data-fig-metal-n]')!;
  const rough = panel.querySelector<HTMLInputElement>('[data-fig-rough]')!;
  const roughN = panel.querySelector<HTMLInputElement>('[data-fig-rough-n]')!;
  const bindPair = (range: HTMLInputElement, num: HTMLInputElement, key: 'metalness' | 'roughness') => {
    const h = (v: number) => { range.value = String(v); num.value = String(v); updateSettings({ figure: { ...getState().settings.figure, [key]: v } as any }); };
    range.addEventListener('input', () => h(Number(range.value)));
    num.addEventListener('input', () => h(Number(num.value)));
  };
  bindPair(metal, metalN, 'metalness');
  bindPair(rough, roughN, 'roughness');

  panel.querySelectorAll<HTMLInputElement>('[data-light]').forEach((el) => {
    el.addEventListener('input', () => {
      const light = el.dataset.light as 'ambient' | 'key' | 'fill' | 'rim';
      const k = el.dataset.k as 'color' | 'intensity';
      const st = getState().settings;
      const next = { ...st.lights[light], [k]: k === 'intensity' ? Number(el.value) : el.value };
      updateSettings({ lights: { ...st.lights, [light]: next } as any });
    });
  });

  panel.querySelector('[data-reset-pose]')?.addEventListener('click', () => {
    resetPoseAtCurrentTime();
  });
  panel.querySelector('[data-mirror-pose]')?.addEventListener('click', () => {
    mirrorPoseAtCurrentTime();
  });

  const poseName = panel.querySelector<HTMLInputElement>('[data-pose-name]')!;
  const poseList = panel.querySelector<HTMLSelectElement>('[data-pose-list]')!;
  const refreshPoses = () => {
    const poses = listNamedPoses();
    const current = poseList.value;
    poseList.innerHTML = '';
    if (!poses.length) {
      const opt = document.createElement('option');
      opt.value = '';
      opt.textContent = '(no saved poses)';
      poseList.appendChild(opt);
      return;
    }
    poses.forEach((p) => {
      const opt = document.createElement('option');
      opt.value = p.name;
      opt.textContent = p.name;
      poseList.appendChild(opt);
    });
    if (poses.some((p) => p.name === current)) poseList.value = current;
  };
  refreshPoses();
  panel.querySelector('[data-pose-save]')?.addEventListener('click', () => {
    const name = poseName.value.trim(); if (!name) return;
    saveNamedPose(name); poseName.value = ''; refreshPoses(); poseList.value = name;
  });
  panel.querySelector('[data-pose-apply]')?.addEventListener('click', () => { if (poseList.value) applyNamedPose(poseList.value); });
  panel.querySelector('[data-pose-delete]')?.addEventListener('click', () => { if (poseList.value) { deleteNamedPose(poseList.value); refreshPoses(); } });

  const shotList = panel.querySelector<HTMLSelectElement>('[data-shot-list]')!;
  const refreshShots = () => {
    const s = getState();
    const cur = shotList.value;
    shotList.innerHTML = '';
    if (!s.shots.length) { const o=document.createElement('option'); o.value=''; o.textContent='(no shots)'; shotList.appendChild(o); return; }
    s.shots.forEach(sh => { const o=document.createElement('option'); o.value=sh.id; o.textContent=`${sh.name} @ ${sh.cameraTime.toFixed(2)}s`; shotList.appendChild(o); });
    if (s.shots.some(sh=>sh.id===cur)) shotList.value = cur;
  };
  panel.querySelector('[data-cam-key]')?.addEventListener('click', () => window.dispatchEvent(new CustomEvent('studio:add-camera-key')));
  panel.querySelector('[data-cam-clear]')?.addEventListener('click', () => window.dispatchEvent(new CustomEvent('studio:clear-camera-keys')));
  panel.querySelector('[data-shot-add]')?.addEventListener('click', () => { addShot(); refreshShots(); });
  panel.querySelector('[data-shot-go]')?.addEventListener('click', () => {
    const s = getState(); const shot = s.shots.find(x=>x.id===shotList.value); if (!shot) return;
    setActiveShot(shot.id);
    window.dispatchEvent(new CustomEvent('studio:goto-shot', { detail: { time: shot.cameraTime } }));
  });
  panel.querySelector('[data-shot-del]')?.addEventListener('click', () => { if (shotList.value) { removeShot(shotList.value); refreshShots(); } });
  const audioMute = panel.querySelector<HTMLInputElement>('[data-audio-mute]')!;
  const audioVol = panel.querySelector<HTMLInputElement>('[data-audio-vol]')!;
  const audioName = panel.querySelector<HTMLElement>('[data-audio-name]')!;
  audioMute.addEventListener('change', () => { const a=getState().audio; if (a) setAudio({ ...a, muted: audioMute.checked }); });
  audioVol.addEventListener('input', () => { const a=getState().audio; if (a) setAudio({ ...a, volume: Number(audioVol.value) }); });

  return () => {
    const st = getState().settings;
    if (document.activeElement !== bg) bg.value = st.background;
    if (document.activeElement !== exposure) exposure.value = String(st.exposure);
    if (document.activeElement !== exposureN) exposureN.value = String(st.exposure);
    if (document.activeElement !== quality) quality.value = st.quality || 'high';
    limits.checked = st.enforceJointLimits;
    grid.checked = st.gridVisible;
    shadows.checked = st.shadowsEnabled;
    fog.checked = !!st.fog?.enabled;
    if (document.activeElement !== fogNear) fogNear.value = String(st.fog?.near ?? 8);
    if (document.activeElement !== fogFar) fogFar.value = String(st.fog?.far ?? 35);
    bloom.checked = !!st.post?.bloomEnabled;
    if (document.activeElement !== bloomStrength) bloomStrength.value = String(st.post?.bloomStrength ?? 0.35);
    if (document.activeElement !== bloomThreshold) bloomThreshold.value = String(st.post?.bloomThreshold ?? 0.85);
    hdriEnabled.checked = !!st.environment?.hdriEnabled;
    hdriBg.checked = !!st.environment?.hdriAsBackground;
    if (document.activeElement !== hdriIntensity) hdriIntensity.value = String(st.environment?.hdriIntensity ?? 1);
    if (document.activeElement !== hdriIntensityN) hdriIntensityN.value = String(st.environment?.hdriIntensity ?? 1);
    if (document.activeElement !== hdriUrl) hdriUrl.value = (st.environment?.hdriDataUrl && !st.environment.hdriDataUrl.startsWith('data:')) ? st.environment.hdriDataUrl : '';
    onion.checked = st.onionSkinEnabled;
    ik.checked = st.ikEnabled;
    autokey.checked = st.autoKeyEnabled;
    if (document.activeElement !== interp) interp.value = st.interpolation;
    if (document.activeElement !== figColor) figColor.value = st.figure.color;
    if (document.activeElement !== metal) metal.value = String(st.figure.metalness);
    if (document.activeElement !== metalN) metalN.value = String(st.figure.metalness);
    if (document.activeElement !== rough) rough.value = String(st.figure.roughness);
    if (document.activeElement !== roughN) roughN.value = String(st.figure.roughness);
    panel.querySelectorAll<HTMLInputElement>('[data-light]').forEach((el) => {
      const light = el.dataset.light as 'ambient' | 'key' | 'fill' | 'rim';
      const k = el.dataset.k as 'color' | 'intensity';
      if (document.activeElement === el) return;
      el.value = String((st.lights as any)[light][k]);
    });
    refreshShots();
    const a = getState().audio;
    audioName.textContent = a ? `Audio: ${a.name}` : 'No audio loaded';
    audioMute.checked = !!a?.muted;
    if (document.activeElement !== audioVol) audioVol.value = String(a?.volume ?? 1);
  };
}
