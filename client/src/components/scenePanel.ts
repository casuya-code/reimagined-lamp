import { applyNamedPose, deleteNamedPose, getState, listNamedPoses, mirrorPoseAtCurrentTime, resetPoseAtCurrentTime, saveNamedPose, updateSettings, setAudio, removeShot, setActiveShot, addShot, setTerrain, addFoliageSystem, setFoliage, setWater, addConstraint, removeConstraint, updateConstraint } from '../state/appStore';
import { makePanelDraggable } from '../interactions/panelDragger';
import { ASSET_LIMITS, checkAssetSize } from '../utils/assetLimits';
import { putAssetFile } from '../utils/assetStore';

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
      <label class="inline" style="margin-bottom:6px;"><input type="checkbox" data-adaptive-quality /> Adaptive quality (auto FPS guard)</label>
      <label class="inline" style="margin-bottom:6px;"><input type="checkbox" data-safe-frames /> Safe frames (title/action guides)</label>
      <div class="axis-grid" style="margin-bottom:8px;">
        <label>Render aspect</label>
        <select data-render-aspect>
          <option value="free">Free (viewport)</option>
          <option value="16:9">16:9</option>
          <option value="4:3">4:3</option>
          <option value="1:1">1:1</option>
          <option value="2.39:1">2.39:1</option>
        </select>
      </div>
      <div class="axis-grid" style="margin-bottom:8px;">
        <label>Export size</label>
        <select data-export-preset>
          <option value="viewport">Viewport</option>
          <option value="720p">720p (HD)</option>
          <option value="1080p">1080p (FHD)</option>
          <option value="1440p">1440p (QHD)</option>
          <option value="custom">Custom</option>
        </select>
      </div>
            <div class="axis-grid" style="margin-bottom:8px;">
        <label>W x H</label><input type="number" min="64" max="4096" step="1" data-export-w /><input type="number" min="64" max="4096" step="1" data-export-h />
      </div>
      <div class="axis-grid" style="margin-bottom:8px;">
        <label>Export FPS</label><input type="number" min="1" max="60" step="1" data-export-fps /><span class="muted small">MP4/Seq</span>
      </div>
      <label class="inline" style="margin-bottom:6px;"><input type="checkbox" data-limits /> Enforce joint limits</label>
      <label class="inline" style="margin-bottom:6px;"><input type="checkbox" data-grid /> Show grid</label>
      <label class="inline" style="margin-bottom:6px;"><input type="checkbox" data-shadows /> Shadows</label>
      <label class="inline" style="margin-bottom:6px;"><input type="checkbox" data-snap-terrain /> Snap figure to terrain</label>
      <div class="axis-grid" style="margin-bottom:8px;">
        <label>Shadow size/bias</label>
        <select data-shadow-size><option value="512">512</option><option value="1024">1024</option><option value="2048">2048</option></select>
        <input type="number" min="-0.01" max="0.01" step="0.0001" data-shadow-bias />
      </div>
      <label class="inline" style="margin-bottom:6px;"><input type="checkbox" data-fog /> Fog</label>
      <div class="axis-grid" style="margin-bottom:8px;">
        <label>Fog mode</label>
        <select data-fog-mode><option value="linear">Linear</option><option value="exp2">Exp2</option></select>
        <input type="number" min="0" step="0.001" data-fog-density placeholder="density" />
      </div>
      <div class="axis-grid" style="margin-bottom:8px;">
        <label>Fog near/far</label><input type="number" min="0" step="0.5" data-fog-near /><input type="number" min="1" step="0.5" data-fog-far />
      </div>
      <label class="inline" style="margin-bottom:6px;"><input type="checkbox" data-bloom /> Bloom (WebGL)</label>
      <div class="axis-grid" style="margin-bottom:8px;">
        <label>Bloom str/thr</label><input type="number" min="0" max="3" step="0.05" data-bloom-strength /><input type="number" min="0" max="1" step="0.01" data-bloom-threshold />
      </div>
      <label class="inline" style="margin-bottom:6px;"><input type="checkbox" data-dof /> Depth of Field (WebGL)</label>
      <div class="axis-grid" style="margin-bottom:8px;">
        <label>DOF focus/blur</label><input type="number" min="0.1" max="100" step="0.1" data-dof-focus /><input type="number" min="0" max="0.02" step="0.0005" data-dof-blur />
      </div>
      <hr class="sep" />
      <div class="muted small" style="margin-bottom:6px;">Color Grade / LUT / Vignette</div>
      <label class="inline" style="margin-bottom:6px;"><input type="checkbox" data-grade-enabled /> Enable color grade</label>
      <div class="axis-grid" style="margin-bottom:6px;">
        <label>Bright / Contrast</label>
        <input type="range" min="-0.3" max="0.3" step="0.01" data-grade="brightness" /><input type="number" min="-0.3" max="0.3" step="0.01" data-grade-n="brightness" />
        <input type="range" min="0.3" max="2" step="0.01" data-grade="contrast" /><input type="number" min="0.3" max="2" step="0.01" data-grade-n="contrast" />
      </div>
      <div class="axis-grid" style="margin-bottom:6px;">
        <label>Sat / Temp</label>
        <input type="range" min="0" max="2" step="0.01" data-grade="saturation" /><input type="number" min="0" max="2" step="0.01" data-grade-n="saturation" />
        <input type="range" min="0.5" max="1.5" step="0.01" data-grade="temperature" /><input type="number" min="0.5" max="1.5" step="0.01" data-grade-n="temperature" />
      </div>
      <div class="axis-grid" style="margin-bottom:6px;">
        <label>Tint / Vignette</label>
        <input type="range" min="0.5" max="1.5" step="0.01" data-grade="tint" /><input type="number" min="0.5" max="1.5" step="0.01" data-grade-n="tint" />
        <input type="range" min="0" max="1" step="0.01" data-grade="vignette" /><input type="number" min="0" max="1" step="0.01" data-grade-n="vignette" />
      </div>
      <div class="axis-grid" style="margin-bottom:6px;">
        <label>Vignette soft</label>
        <input type="range" min="0.05" max="0.5" step="0.01" data-grade="vignetteSoftness" /><input type="number" min="0.05" max="0.5" step="0.01" data-grade-n="vignetteSoftness" />
      </div>
      <label class="inline" style="margin-bottom:6px;"><input type="checkbox" data-grade-lut-enabled /> Apply LUT image</label>
      <div class="controls wrap" style="margin-bottom:6px;">
        <label class="btn ghost small file-btn">Load LUT<input type="file" accept="image/*" data-grade-lut-file hidden /></label>
        <button class="ghost small" data-grade-lut-clear>Clear LUT</button>
      </div>
      <div class="field"><label>LUT URL (1D strip or 3D cube strip)</label><input type="text" data-grade-lut-url placeholder="https://.../lut.png" /></div>
      <div class="muted small" style="margin:6px 0 8px;">LUT: 1D = 256x1 image; 3D = cube-strip (e.g. 32 slices of 32x32).</div>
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
      <div class="muted small" style="margin-bottom:8px;">Terrain (sculpt & paint)</div>
      <label class="inline" style="margin-bottom:6px;"><input type="checkbox" data-terrain-enabled /> Enable terrain</label>
      <div class="controls wrap" style="margin-bottom:8px;">
        <button class="ghost small" data-terrain-mode="raise">Raise</button>
        <button class="ghost small" data-terrain-mode="lower">Lower</button>
        <button class="ghost small" data-terrain-mode="smooth">Smooth</button>
        <button class="ghost small" data-terrain-mode="paint-grass">Grass</button>
        <button class="ghost small" data-terrain-mode="paint-dirt">Dirt</button>
        <button class="ghost small" data-terrain-mode="paint-rock">Rock</button>
        <button class="ghost small" data-terrain-mode="off">Off</button>
      </div>
      <div class="axis-grid" style="margin-bottom:8px;">
        <label>Brush size</label><input type="range" min="0.2" max="6" step="0.1" data-terrain-brush /><input type="number" min="0.2" max="6" step="0.1" data-terrain-brush-n />
        <label>Strength</label><input type="range" min="0.01" max="1" step="0.01" data-terrain-strength /><input type="number" min="0.01" max="1" step="0.01" data-terrain-strength-n />
      </div>
      <div class="axis-grid" style="margin-bottom:8px;">
        <label>Terrain W/D</label><input type="number" min="4" max="80" step="1" data-terrain-width /><input type="number" min="4" max="80" step="1" data-terrain-depth />
        <label>Res/Height</label><input type="number" min="16" max="128" step="8" data-terrain-res /><input type="number" min="0.1" max="10" step="0.1" data-terrain-hscale />
      </div>
      <div class="controls wrap" style="margin-bottom:8px;">
        <button class="ghost small" data-terrain-apply-size>Apply Size/Res</button>
        <button class="ghost small" data-terrain-flatten>Flatten</button>
      </div>
      <div class="muted small" data-terrain-status style="margin-bottom:8px;">Terrain tool: off</div>
      <div class="muted small" style="margin-bottom:8px;">Foliage (instanced)</div>
      <div class="controls wrap" style="margin-bottom:8px;">
        <button class="ghost small" data-foliage-add="grass">+Grass</button>
        <button class="ghost small" data-foliage-add="tree">+Trees</button>
        <button class="ghost small" data-foliage-add="rock">+Rocks</button>
        <button class="ghost small danger-text" data-foliage-clear>Clear</button>
      </div>
      <label class="inline" style="margin-bottom:6px;"><input type="checkbox" data-foliage-billboard /> Billboard grass/trees (camera-facing, cheap LOD)</label>
      <div class="muted small" data-foliage-count style="margin-bottom:8px;"></div>
      <hr class="sep" />
      <div class="muted small" style="margin-bottom:8px;">Water (shader-lite)</div>
      <label class="inline" style="margin-bottom:6px;"><input type="checkbox" data-water-enabled /> Enable water plane</label>
      <div class="controls wrap" style="margin:6px 0 8px;">
        <button class="ghost small" data-water-preset="calm">Calm</button>
        <button class="ghost small" data-water-preset="ocean">Ocean</button>
        <button class="ghost small" data-water-preset="storm">Storm</button>
      </div>
      <div class="field"><label>Water color</label><input type="color" data-water-color /></div>
      <div class="axis-grid" style="margin-bottom:8px;">
        <label>Level / Size</label><input type="number" min="-10" max="10" step="0.05" data-water-level /><input type="number" min="2" max="200" step="1" data-water-size />
        <label>Opacity / Rough</label><input type="number" min="0.05" max="1" step="0.01" data-water-opacity /><input type="number" min="0" max="1" step="0.01" data-water-roughness />
        <label>Wave H / Speed</label><input type="number" min="0" max="1" step="0.01" data-water-wave-h /><input type="number" min="0" max="5" step="0.05" data-water-wave-speed />
        <label>Env reflect</label><input type="number" min="0" max="3" step="0.05" data-water-env /><span class="muted small">HDRI/reflections</span>
        <label>Foam / Color</label><input type="number" min="0" max="1" step="0.01" data-water-foam /><input type="color" data-water-foam-color />
      </div>
      <hr class="sep" />
      <div class="muted small" style="margin-bottom:8px;">Constraints (lite)</div>
      <div class="controls wrap" style="margin-bottom:8px;">
        <button class="ghost small" data-constraint-parent>Parent Prop → Joint</button>
        <button class="ghost small" data-constraint-aim>Aim Joint → Prop</button>
        <button class="ghost small" data-constraint-offset>Maintain Offset</button>
        <button class="ghost small" data-constraint-limit>Limit Joint Rot</button>
        <button class="ghost small" data-constraint-ik>IK Target (Limb)</button>
        <button class="ghost small" data-constraint-ik-pole>Set IK Pole</button>
      </div>
      <div data-constraint-list style="display:flex;flex-direction:column;gap:4px;margin-bottom:8px;"></div>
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
  const snapTerrain = panel.querySelector<HTMLInputElement>('[data-snap-terrain]')!;
  snapTerrain.addEventListener('change', () => updateSettings({ snapFigureToTerrain: snapTerrain.checked }));
  const shadowSize = panel.querySelector<HTMLSelectElement>('[data-shadow-size]')!;
  const shadowBias = panel.querySelector<HTMLInputElement>('[data-shadow-bias]')!;
  shadowSize.addEventListener('change', () => updateSettings({ shadowMapSize: Number(shadowSize.value) }));
  shadowBias.addEventListener('input', () => updateSettings({ shadowBias: Number(shadowBias.value) }));
  const fog = panel.querySelector<HTMLInputElement>('[data-fog]')!;
  fog.addEventListener('change', () => updateSettings({ fog: { ...getState().settings.fog, enabled: fog.checked } }));
  const fogMode = panel.querySelector<HTMLSelectElement>('[data-fog-mode]')!;
  const fogDensity = panel.querySelector<HTMLInputElement>('[data-fog-density]')!;
  fogMode.addEventListener('change', () => updateSettings({ fog: { ...getState().settings.fog, mode: fogMode.value as any } }));
  fogDensity.addEventListener('input', () => updateSettings({ fog: { ...getState().settings.fog, density: Number(fogDensity.value) } }));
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
  const dof = panel.querySelector<HTMLInputElement>('[data-dof]')!;
  const dofFocus = panel.querySelector<HTMLInputElement>('[data-dof-focus]')!;
  const dofBlur = panel.querySelector<HTMLInputElement>('[data-dof-blur]')!;
  dof.addEventListener('change', () => updateSettings({ post: { ...getState().settings.post, dofEnabled: dof.checked } }));
  dofFocus.addEventListener('input', () => updateSettings({ post: { ...getState().settings.post, dofFocus: Number(dofFocus.value) } }));
  dofBlur.addEventListener('input', () => updateSettings({ post: { ...getState().settings.post, dofMaxBlur: Number(dofBlur.value) } }));

  const gradeEnabled = panel.querySelector<HTMLInputElement>('[data-grade-enabled]')!;
  gradeEnabled.addEventListener('change', () => updateSettings({ grade: { ...getState().settings.grade, enabled: gradeEnabled.checked } }));
  type GradeKey = 'brightness'|'contrast'|'saturation'|'temperature'|'tint'|'vignette'|'vignetteSoftness';
  panel.querySelectorAll<HTMLInputElement>('[data-grade]').forEach((range) => {
    const key = range.dataset.grade as GradeKey;
    const num = panel.querySelector<HTMLInputElement>(`[data-grade-n="${key}"]`)!;
    const apply = (value: number) => {
      range.value = String(value);
      num.value = String(value);
      updateSettings({ grade: { ...getState().settings.grade, [key]: value } as any });
    };
    range.addEventListener('input', () => apply(Number(range.value)));
    num.addEventListener('input', () => apply(Number(num.value)));
  });
  const gradeLutEnabled = panel.querySelector<HTMLInputElement>('[data-grade-lut-enabled]')!;
  gradeLutEnabled.addEventListener('change', () => updateSettings({ grade: { ...getState().settings.grade, lutEnabled: gradeLutEnabled.checked } }));
  panel.querySelector<HTMLInputElement>('[data-grade-lut-file]')?.addEventListener('change', async (e) => {
    const file = (e.target as HTMLInputElement).files?.[0];
    if (!file) return;
    if (!checkAssetSize(file, ASSET_LIMITS.texture, 'LUT image')) { (e.target as HTMLInputElement).value = ''; return; }
    const dataUrl = await putAssetFile(file);
    updateSettings({ grade: { ...getState().settings.grade, lutEnabled: true, lutDataUrl: dataUrl } });
    (e.target as HTMLInputElement).value = '';
  });
  const gradeLutUrl = panel.querySelector<HTMLInputElement>('[data-grade-lut-url]')!;
  gradeLutUrl.addEventListener('change', () => {
    const v = gradeLutUrl.value.trim();
    updateSettings({ grade: { ...getState().settings.grade, lutEnabled: !!v, lutDataUrl: v || undefined } });
  });
  panel.querySelector('[data-grade-lut-clear]')?.addEventListener('click', () => {
    updateSettings({ grade: { ...getState().settings.grade, lutEnabled: false, lutDataUrl: undefined } });
  });

  const quality = panel.querySelector<HTMLSelectElement>('[data-quality]')!;
  quality.addEventListener('change', () => updateSettings({ quality: quality.value as any }));
  const adaptiveQuality = panel.querySelector<HTMLInputElement>('[data-adaptive-quality]')!;
  adaptiveQuality.addEventListener('change', () => updateSettings({ adaptiveQuality: adaptiveQuality.checked }));
  const safeFrames = panel.querySelector<HTMLInputElement>('[data-safe-frames]')!;
  safeFrames.addEventListener('change', () => updateSettings({ safeFramesEnabled: safeFrames.checked }));
  const renderAspect = panel.querySelector<HTMLSelectElement>('[data-render-aspect]')!;
  renderAspect.addEventListener('change', () => updateSettings({ renderAspect: renderAspect.value as any }));
  const exportPreset = panel.querySelector<HTMLSelectElement>('[data-export-preset]')!;
  const exportW = panel.querySelector<HTMLInputElement>('[data-export-w]')!;
  const exportH = panel.querySelector<HTMLInputElement>('[data-export-h]')!;
  const exportFps = panel.querySelector<HTMLInputElement>('[data-export-fps]')!;
  function applyExportPreset(preset: string) {
    const aspect = getState().settings.renderAspect || '16:9';
    const ratio = aspect === '4:3' ? 4/3 : aspect === '1:1' ? 1 : aspect === '2.39:1' ? 2.39 : 16/9;
    const h = preset === '720p' ? 720 : preset === '1080p' ? 1080 : preset === '1440p' ? 1440 : getState().settings.exportHeight || 1080;
    const w = Math.round(h * (aspect === 'free' ? ((containerSize()?.w || 16) / (containerSize()?.h || 9)) : ratio));
    updateSettings({ exportPreset: preset as any, exportWidth: preset === 'custom' ? (Number(exportW.value) || 1920) : w, exportHeight: preset === 'custom' ? (Number(exportH.value) || 1080) : h });
  }
  function containerSize() { const el = document.getElementById('scene'); return el ? { w: el.clientWidth || 1280, h: el.clientHeight || 720 } : null; }
  exportPreset.addEventListener('change', () => applyExportPreset(exportPreset.value));
  exportW.addEventListener('input', () => updateSettings({ exportPreset: 'custom', exportWidth: Math.max(64, Math.min(4096, Number(exportW.value) || 1920)) }));
  exportH.addEventListener('input', () => updateSettings({ exportPreset: 'custom', exportHeight: Math.max(64, Math.min(4096, Number(exportH.value) || 1080)) }));
  exportFps.addEventListener('input', () => updateSettings({ fps: Math.max(1, Math.min(60, Number(exportFps.value) || 30)) }));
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
    if (!checkAssetSize(file, ASSET_LIMITS.hdri, 'HDRI file')) { (e.target as HTMLInputElement).value = ''; return; }
    const dataUrl = await putAssetFile(file);
    updateSettings({ environment: { ...getState().settings.environment, hdriEnabled: true, hdriDataUrl: dataUrl } });
    (e.target as HTMLInputElement).value = '';
  });
  panel.querySelector('[data-hdri-clear]')?.addEventListener('click', () => updateSettings({ environment: { ...getState().settings.environment, hdriEnabled: false, hdriDataUrl: undefined } }));
  const hdriUrl = panel.querySelector<HTMLInputElement>('[data-hdri-url]')!;
  hdriUrl.addEventListener('change', () => {
    const v = hdriUrl.value.trim();
    updateSettings({ environment: { ...getState().settings.environment, hdriEnabled: !!v, hdriDataUrl: v || undefined } });
  });

  const terrainEnabled = panel.querySelector<HTMLInputElement>('[data-terrain-enabled]')!;
  const terrainBrush = panel.querySelector<HTMLInputElement>('[data-terrain-brush]')!;
  const terrainBrushN = panel.querySelector<HTMLInputElement>('[data-terrain-brush-n]')!;
  const terrainStrength = panel.querySelector<HTMLInputElement>('[data-terrain-strength]')!;
  const terrainStrengthN = panel.querySelector<HTMLInputElement>('[data-terrain-strength-n]')!;
  const terrainStatus = panel.querySelector<HTMLElement>('[data-terrain-status]')!;
  const terrainWidth = panel.querySelector<HTMLInputElement>('[data-terrain-width]')!;
  const terrainDepth = panel.querySelector<HTMLInputElement>('[data-terrain-depth]')!;
  const terrainRes = panel.querySelector<HTMLInputElement>('[data-terrain-res]')!;
  const terrainHScale = panel.querySelector<HTMLInputElement>('[data-terrain-hscale]')!;
  terrainEnabled.addEventListener('change', () => setTerrain({ enabled: terrainEnabled.checked }));
  const bindTerrain = (r: HTMLInputElement, n: HTMLInputElement, key: 'size'|'strength') => {
    const h = (v: number) => { r.value = String(v); n.value = String(v); window.dispatchEvent(new CustomEvent('studio:terrain-brush', { detail: { [key]: v } })); };
    r.addEventListener('input', ()=>h(Number(r.value))); n.addEventListener('input', ()=>h(Number(n.value)));
  };
  bindTerrain(terrainBrush, terrainBrushN, 'size');
  bindTerrain(terrainStrength, terrainStrengthN, 'strength');
  panel.querySelectorAll<HTMLButtonElement>('[data-terrain-mode]').forEach(btn => {
    btn.addEventListener('click', () => {
      const mode = btn.dataset.terrainMode || 'off';
      window.dispatchEvent(new CustomEvent('studio:terrain-mode', { detail: { mode } }));
      terrainStatus.textContent = `Terrain tool: ${mode}`;
    });
  });
  panel.querySelector('[data-terrain-apply-size]')?.addEventListener('click', () => {
    const t = getState().terrain;
    const resolution = Math.max(16, Math.min(128, Math.floor(Number(terrainRes.value) || t.resolution)));
    const width = Math.max(4, Math.min(80, Number(terrainWidth.value) || t.width));
    const depth = Math.max(4, Math.min(80, Number(terrainDepth.value) || t.depth));
    const heightScale = Math.max(0.1, Math.min(10, Number(terrainHScale.value) || t.heightScale));
    const size = (resolution + 1) * (resolution + 1);
    const heights = t.heights.length === size ? t.heights : new Array(size).fill(0);
    const paint = t.paint.length === size * 3 ? t.paint : (() => { const a = new Array(size*3).fill(0); for(let i=0;i<size;i++) a[i*3]=1; return a; })();
    setTerrain({ width, depth, resolution, heightScale, heights, paint });
  });
  panel.querySelector('[data-terrain-flatten]')?.addEventListener('click', () => {
    const t = getState().terrain;
    const size = (Math.max(8, Math.min(128, Math.floor(t.resolution||64))) + 1) ** 2;
    const paint = new Array(size*3).fill(0); for(let i=0;i<size;i++) paint[i*3]=1;
    setTerrain({ heights: new Array(size).fill(0), paint });
  });
  const foliageBillboard = panel.querySelector<HTMLInputElement>('[data-foliage-billboard]')!;
  panel.querySelectorAll<HTMLButtonElement>('[data-foliage-add]').forEach(btn => {
    btn.addEventListener('click', () => addFoliageSystem((btn.dataset.foliageAdd as any) || 'grass', !!foliageBillboard?.checked));
  });
  panel.querySelector('[data-foliage-clear]')?.addEventListener('click', () => setFoliage([]));
  const constraintList = panel.querySelector<HTMLElement>('[data-constraint-list]')!;
  let constraintSig = '';
  panel.querySelector('[data-constraint-parent]')?.addEventListener('click', () => {
    const s = getState();
    if (!s.selectedPropId || !s.selectedJoint) { alert('Select a prop and a joint first.'); return; }
    addConstraint({ type: 'parent-prop-to-joint', enabled: true, propId: s.selectedPropId, joint: s.selectedJoint, offset: [0,0,0], influence: 1 });
  });
  panel.querySelector('[data-constraint-aim]')?.addEventListener('click', () => {
    const s = getState();
    if (!s.selectedPropId || !s.selectedJoint) { alert('Select a joint and a target prop first.'); return; }
    addConstraint({ type: 'aim-joint-at-prop', enabled: true, propId: s.selectedPropId, joint: s.selectedJoint, influence: 1 });
  });
  panel.querySelector('[data-constraint-offset]')?.addEventListener('click', () => {
    const s = getState();
    if (!s.selectedPropId || !s.selectedJoint) { alert('Select a prop and a joint first.'); return; }
    addConstraint({ type: 'maintain-offset-prop', enabled: true, propId: s.selectedPropId, joint: s.selectedJoint, influence: 1 }); // offset captured at runtime
  });
  panel.querySelector('[data-constraint-limit]')?.addEventListener('click', () => {
    const s = getState();
    if (!s.selectedJoint) { alert('Select a joint first.'); return; }
    const lim = (Math.PI / 4);
    addConstraint({ type: 'limit-joint-rotation', enabled: true, joint: s.selectedJoint, min: [-lim, -lim, -lim], max: [lim, lim, lim], influence: 1 });
  });
  panel.querySelector('[data-constraint-ik]')?.addEventListener('click', () => {
    const s = getState();
    const supported = ['handL','handR','footL','footR'];
    if (!s.selectedPropId || !s.selectedJoint || !supported.includes(s.selectedJoint)) { alert('Select an end-effector joint (handL/handR/footL/footR) and a target prop.'); return; }
    addConstraint({ type: 'ik-target-prop', enabled: true, propId: s.selectedPropId, joint: s.selectedJoint, influence: 1 });
  });
  panel.querySelector('[data-constraint-ik-pole]')?.addEventListener('click', () => {
    const s = getState();
    const supported = ['handL','handR','footL','footR'];
    if (!s.selectedPropId || !s.selectedJoint || !supported.includes(s.selectedJoint)) { alert('Select an end-effector joint (handL/handR/footL/footR) and a pole prop.'); return; }
    const existing = [...(s.constraints || [])].reverse().find((c) => c.type === 'ik-target-prop' && c.joint === s.selectedJoint);
    if (!existing) { alert('Add an IK Target constraint for this joint first.'); return; }
    updateConstraint(existing.id, { polePropId: s.selectedPropId });
  });
  const waterEnabled = panel.querySelector<HTMLInputElement>('[data-water-enabled]')!;
  const waterColor = panel.querySelector<HTMLInputElement>('[data-water-color]')!;
  const waterLevel = panel.querySelector<HTMLInputElement>('[data-water-level]')!;
  const waterSize = panel.querySelector<HTMLInputElement>('[data-water-size]')!;
  const waterOpacity = panel.querySelector<HTMLInputElement>('[data-water-opacity]')!;
  const waterRoughness = panel.querySelector<HTMLInputElement>('[data-water-roughness]')!;
  const waterWaveH = panel.querySelector<HTMLInputElement>('[data-water-wave-h]')!;
  const waterWaveSpeed = panel.querySelector<HTMLInputElement>('[data-water-wave-speed]')!;
  const waterEnv = panel.querySelector<HTMLInputElement>('[data-water-env]')!;
  const waterFoam = panel.querySelector<HTMLInputElement>('[data-water-foam]')!;
  const waterFoamColor = panel.querySelector<HTMLInputElement>('[data-water-foam-color]')!;
  waterEnabled.addEventListener('change', () => setWater({ enabled: waterEnabled.checked }));
  waterColor.addEventListener('input', () => setWater({ color: waterColor.value }));
  waterLevel.addEventListener('input', () => setWater({ level: Number(waterLevel.value) }));
  waterSize.addEventListener('input', () => setWater({ size: Number(waterSize.value) }));
  waterOpacity.addEventListener('input', () => setWater({ opacity: Number(waterOpacity.value) }));
  waterRoughness.addEventListener('input', () => setWater({ roughness: Number(waterRoughness.value) }));
  waterWaveH.addEventListener('input', () => setWater({ waveHeight: Number(waterWaveH.value) }));
  waterWaveSpeed.addEventListener('input', () => setWater({ waveSpeed: Number(waterWaveSpeed.value) }));
  waterEnv.addEventListener('input', () => setWater({ envIntensity: Number(waterEnv.value) }));
  waterFoam.addEventListener('input', () => setWater({ foam: Number(waterFoam.value) }));
  waterFoamColor.addEventListener('input', () => setWater({ foamColor: waterFoamColor.value }));
  panel.querySelectorAll('[data-water-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const preset = (btn as HTMLButtonElement).dataset.waterPreset;
      if (preset === 'calm') setWater({ enabled: true, level: 0, opacity: 0.72, roughness: 0.08, waveHeight: 0.03, waveSpeed: 0.35, envIntensity: 1.1, foam: 0.15 });
      if (preset === 'ocean') setWater({ enabled: true, level: 0, opacity: 0.82, roughness: 0.12, waveHeight: 0.12, waveSpeed: 0.9, envIntensity: 1.4, foam: 0.45 });
      if (preset === 'storm') setWater({ enabled: true, level: 0, opacity: 0.9, roughness: 0.22, waveHeight: 0.22, waveSpeed: 1.4, envIntensity: 0.9, foam: 0.8 });
    });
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
    adaptiveQuality.checked = st.adaptiveQuality !== false;
    safeFrames.checked = !!st.safeFramesEnabled;
    if (document.activeElement !== renderAspect) renderAspect.value = st.renderAspect || '16:9';
    if (document.activeElement !== exportPreset) exportPreset.value = st.exportPreset || 'viewport';
    if (document.activeElement !== exportW) exportW.value = String(st.exportWidth ?? 1920);
    if (document.activeElement !== exportH) exportH.value = String(st.exportHeight ?? 1080);
    if (document.activeElement !== exportFps) exportFps.value = String(st.fps ?? 30);
    limits.checked = st.enforceJointLimits;
    grid.checked = st.gridVisible;
    shadows.checked = st.shadowsEnabled;
    snapTerrain.checked = !!st.snapFigureToTerrain;
    if (document.activeElement !== shadowSize) shadowSize.value = String(st.shadowMapSize ?? 1024);
    if (document.activeElement !== shadowBias) shadowBias.value = String(st.shadowBias ?? -0.0005);
    fog.checked = !!st.fog?.enabled;
    if (document.activeElement !== fogMode) fogMode.value = st.fog?.mode || 'linear';
    if (document.activeElement !== fogDensity) fogDensity.value = String(st.fog?.density ?? 0.02);
    if (document.activeElement !== fogNear) fogNear.value = String(st.fog?.near ?? 8);
    if (document.activeElement !== fogFar) fogFar.value = String(st.fog?.far ?? 35);
    bloom.checked = !!st.post?.bloomEnabled;
    if (document.activeElement !== bloomStrength) bloomStrength.value = String(st.post?.bloomStrength ?? 0.35);
    if (document.activeElement !== bloomThreshold) bloomThreshold.value = String(st.post?.bloomThreshold ?? 0.85);
    dof.checked = !!st.post?.dofEnabled;
    if (document.activeElement !== dofFocus) dofFocus.value = String(st.post?.dofFocus ?? 8);
    if (document.activeElement !== dofBlur) dofBlur.value = String(st.post?.dofMaxBlur ?? 0.0035);
    const grade = st.grade;
    gradeEnabled.checked = !!grade?.enabled;
    gradeLutEnabled.checked = !!grade?.lutEnabled;
    (['brightness','contrast','saturation','temperature','tint','vignette','vignetteSoftness'] as GradeKey[]).forEach((key) => {
      const range = panel.querySelector<HTMLInputElement>(`[data-grade="${key}"]`)!;
      const num = panel.querySelector<HTMLInputElement>(`[data-grade-n="${key}"]`)!;
      const value = String((grade as any)?.[key] ?? (key === 'contrast' || key === 'saturation' || key === 'temperature' || key === 'tint' ? 1 : key === 'vignetteSoftness' ? 0.35 : 0));
      if (document.activeElement !== range) range.value = value;
      if (document.activeElement !== num) num.value = value;
    });
    if (document.activeElement !== gradeLutUrl) gradeLutUrl.value = (grade?.lutDataUrl && !grade.lutDataUrl.startsWith('data:')) ? grade.lutDataUrl : '';
    hdriEnabled.checked = !!st.environment?.hdriEnabled;
    hdriBg.checked = !!st.environment?.hdriAsBackground;
    if (document.activeElement !== hdriIntensity) hdriIntensity.value = String(st.environment?.hdriIntensity ?? 1);
    if (document.activeElement !== hdriIntensityN) hdriIntensityN.value = String(st.environment?.hdriIntensity ?? 1);
    if (document.activeElement !== hdriUrl) hdriUrl.value = (st.environment?.hdriDataUrl && !st.environment.hdriDataUrl.startsWith('data:')) ? st.environment.hdriDataUrl : '';
    const t = getState().terrain;
    terrainEnabled.checked = !!t.enabled;
    if (document.activeElement !== terrainWidth) terrainWidth.value = String(t.width);
    if (document.activeElement !== terrainDepth) terrainDepth.value = String(t.depth);
    if (document.activeElement !== terrainRes) terrainRes.value = String(t.resolution);
    if (document.activeElement !== terrainHScale) terrainHScale.value = String(t.heightScale);
    const f = getState().foliage;
    const total = f.reduce((n,s)=>n+(s.count||0),0);
    const foliageCount = panel.querySelector<HTMLElement>('[data-foliage-count]');
    if (foliageCount) foliageCount.textContent = `Foliage systems: ${f.length} (${total} instances)`;
    if (foliageBillboard && document.activeElement !== foliageBillboard) foliageBillboard.checked = f.some((s) => s.billboard);
    const w = getState().water;
    waterEnabled.checked = !!w.enabled;
    if (document.activeElement !== waterColor) waterColor.value = w.color || '#2c7f9e';
    if (document.activeElement !== waterLevel) waterLevel.value = String(w.level ?? 0);
    if (document.activeElement !== waterSize) waterSize.value = String(w.size ?? 24);
    if (document.activeElement !== waterOpacity) waterOpacity.value = String(w.opacity ?? 0.82);
    if (document.activeElement !== waterRoughness) waterRoughness.value = String(w.roughness ?? 0.12);
    if (document.activeElement !== waterWaveH) waterWaveH.value = String(w.waveHeight ?? 0.08);
    if (document.activeElement !== waterWaveSpeed) waterWaveSpeed.value = String(w.waveSpeed ?? 1);
    if (document.activeElement !== waterEnv) waterEnv.value = String(w.envIntensity ?? 1);
    if (document.activeElement !== waterFoam) waterFoam.value = String(w.foam ?? 0.35);
    if (document.activeElement !== waterFoamColor) waterFoamColor.value = w.foamColor || '#dff7ff';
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
    const constraints = getState().constraints || [];
    const nextConstraintSig = JSON.stringify(constraints);
    if (nextConstraintSig !== constraintSig) {
      constraintSig = nextConstraintSig;
      constraintList.innerHTML = constraints.length ? '' : '<div class="muted small">No constraints. Select a joint + prop, then add.</div>';
      constraints.forEach((c) => {
        const row = document.createElement('div');
        row.style.cssText = 'display:flex;gap:6px;align-items:center;';
        const label =
          c.type === 'parent-prop-to-joint' ? `Parent prop -> ${c.joint || '?'}` :
          c.type === 'aim-joint-at-prop' ? `Aim ${c.joint || '?'} -> prop` :
          c.type === 'maintain-offset-prop' ? `Offset prop -> ${c.joint || '?'}` :
          c.type === 'ik-target-prop' ? `IK ${c.joint || '?'} -> prop${c.polePropId ? ' (pole)' : ''}` :
          `Limit ${c.joint || '?'} rot`;
        row.innerHTML = `<span class="muted small" style="flex:1;overflow:hidden;text-overflow:ellipsis;" title="${label}">${label}</span><input data-inf type="number" min="0" max="1" step="0.05" value="${c.influence ?? 1}" style="width:52px;" title="Influence / FK-IK blend" /><button class="ghost small" data-del>x</button>`;
        row.querySelector('[data-del]')?.addEventListener('click', () => removeConstraint(c.id));
        row.querySelector<HTMLInputElement>('[data-inf]')?.addEventListener('change', (e) => updateConstraint(c.id, { influence: Math.max(0, Math.min(1, Number((e.target as HTMLInputElement).value))) }));
        constraintList.appendChild(row);
      });
    }
    const a = getState().audio;
    audioName.textContent = a ? `Audio: ${a.name}` : 'No audio loaded';
    audioMute.checked = !!a?.muted;
    if (document.activeElement !== audioVol) audioVol.value = String(a?.volume ?? 1);
  };
}
