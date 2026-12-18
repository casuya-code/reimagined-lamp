import { applyNamedPose, deleteNamedPose, getState, listNamedPoses, mirrorPoseAtCurrentTime, resetPoseAtCurrentTime, saveNamedPose, updateSettings, setAudio, removeShot, setActiveShot, addShot, setTerrain, addFoliageSystem, setFoliage, setWater, addConstraint, removeConstraint, updateConstraint, addPath, removePath, updatePath, addPathPoint, makePropInstancedGrid, distributePropAlongPath, setPropertyTrackKey, addParticleEmitter, clearParticleEmitters, updateParticleEmitter, removeParticleEmitter, addAgentInstance, removeAgentInstance, updateAgentInstance, addAssetRecord, removeAssetRecord, updateAssetRecord, updateProp, scatterPropRandom, duplicateProp, removePropertyTrack } from '../state/appStore';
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
      <div class="axis-grid" style="margin:8px 0 6px;">
        <label>Time of day</label><input type="range" min="0" max="24" step="0.1" data-tod /><input type="number" min="0" max="24" step="0.1" data-tod-n />
      </div>
      <div class="axis-grid" style="margin-bottom:8px;">
        <label>Weather</label><select data-weather><option value="clear">Clear</option><option value="rain">Rain</option><option value="snow">Snow</option><option value="dust">Dust</option><option value="fog">Foggy</option></select>
      </div>
      <div class="axis-grid" style="margin-bottom:8px;">
        <label>Wind</label><input type="range" min="0" max="3" step="0.05" data-wind /><input type="number" min="0" max="3" step="0.05" data-wind-n />
      </div>
      <div class="controls wrap" style="margin-bottom:8px;">
        <button class="ghost small" data-sky-preset="savanna">Savanna AM</button>
        <button class="ghost small" data-sky-preset="noon">City Noon</button>
        <button class="ghost small" data-sky-preset="rainy">Rainy Eve</button>
        <button class="ghost small" data-sky-preset="foggy">Foggy Dawn</button>
        <button class="ghost small" data-sky-preset="night">Clear Night</button>
      </div>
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
        <button class="ghost small" data-terrain-mode="flatten">Flatten</button>
        <button class="ghost small" data-terrain-mode="paint-grass">Grass</button>
        <button class="ghost small" data-terrain-mode="paint-dirt">Dirt</button>
        <button class="ghost small" data-terrain-mode="paint-rock">Rock</button>
        <button class="ghost small" data-terrain-mode="off">Off</button>
        <button class="ghost small" data-terrain-auto>Auto Texture</button>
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
        <button class="ghost small" data-water-preset="river">River</button>
        <button class="ghost small" data-water-preset="shore">Shore</button>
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
        <button class="ghost small" data-constraint-parent>Parent Prop ΓåÆ Joint</button>
        <button class="ghost small" data-constraint-aim>Aim Joint ΓåÆ Prop</button>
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
      <div class="muted small" style="margin-bottom:8px;">Model Animation (Phase 6)</div>
      <div class="muted small" data-model-anim-name style="margin-bottom:6px;">Select a model prop to configure clips/remap.</div>
      <div class="row" style="gap:6px;flex-wrap:wrap;margin-bottom:6px;">
        <label class="small">Clip <select data-model-clip style="max-width:180px;"><option value="">(auto)</option></select></label>
        <label class="small">Speed <input data-model-anim-speed type="number" step="0.1" value="1" style="width:72px"/></label>
      </div>
      <div class="row" style="gap:6px;flex-wrap:wrap;margin-bottom:8px;">
        <input data-remap-from placeholder="Remap from bone" style="width:45%"/>
        <input data-remap-to placeholder="to bone" style="width:35%"/>
        <button class="ghost small" data-remap-add>Map</button>
        <button class="ghost small" data-remap-auto>Auto Map</button>
        <button class="ghost small" data-remap-apply>Apply Remap</button>
        <button class="ghost small" data-remap-reset>Reset</button>
      </div>
      <div class="muted small" data-model-bones style="margin-bottom:6px;max-height:60px;overflow:auto;"></div>
      <div class="muted small" data-remap-status style="margin-bottom:6px;"></div>
      <div class="muted small" data-remap-list style="margin-bottom:8px;"></div>
      <hr class="sep" />
      <div class="muted small" style="margin-bottom:8px;">Assets / Agents (Phase 6)</div>
      <div class="controls wrap" style="margin-bottom:8px;"><button class="ghost small" data-asset-add>Add Asset Record</button><button class="ghost small" data-asset-from-prop>Asset from Selected Prop</button><button class="ghost small" data-add-agent>Add Agent (follow path)</button><button class="ghost small" data-spawn-agents>Spawn 5 Agents</button><button class="ghost small" data-spawn-crowd>Spawn Crowd</button><button class="ghost small" data-scatter-random>Scatter Random</button><button class="ghost small" data-grid-instances>Grid Instances</button><button class="ghost small" data-path-instances>Distribute on Path</button><button class="ghost small" data-agent-refresh>Refresh Lists</button></div>
      <div data-assets-list style="margin-bottom:8px;"></div>
      <div data-agents-list style="margin-bottom:8px;"></div>
      <hr class="sep" />
      <div class="muted small" style="margin-bottom:8px;">Particles (Phase 4)</div>
      <div class="controls wrap" style="margin-bottom:8px;">
        <button class="ghost small" data-particle-add="sparks">+Sparks</button>
        <button class="ghost small" data-particle-add="dust">+Dust</button>
        <button class="ghost small" data-particle-add="pour">+Pour</button>
        <button class="ghost small" data-particle-add="smoke">+Smoke</button>
        <button class="ghost small" data-particle-add="fire">+Fire</button>
        <button class="ghost small" data-particle-add="splash">+Splash</button>
        <button class="ghost small" data-particle-clear>Clear</button>
      </div>
      <div class="muted small" data-particle-count style="margin-bottom:8px;"></div>
      <div class="row" style="gap:6px;flex-wrap:wrap;margin-bottom:8px;">
        <label class="small">Emitter <select data-p-select style="max-width:160px;"></select></label>
        <label class="small">Name <input data-p-name type="text" style="width:110px"/></label>
        <label class="small">Rate <input data-p-rate type="number" step="1" style="width:64px"/></label>
        <label class="small">Life <input data-p-life type="number" step="0.1" style="width:64px"/></label>
        <label class="small">Speed <input data-p-speed type="number" step="0.1" style="width:64px"/></label>
        <label class="small">Size <input data-p-size type="number" step="0.01" style="width:64px"/></label>
        <label class="small">Burst <input data-p-burst type="number" step="1" style="width:64px"/></label>
        <label class="small">Spread <input data-p-spread type="number" step="0.05" style="width:64px"/></label>
        <label class="small">Seed <input data-p-seed type="number" step="1" style="width:72px"/></label>
        <label class="small">GX <input data-p-gx type="number" step="0.1" style="width:56px"/></label>
        <label class="small">GY <input data-p-gy type="number" step="0.1" style="width:56px"/></label>
        <label class="small">GZ <input data-p-gz type="number" step="0.1" style="width:56px"/></label>
        <label class="small">Drag <input data-p-drag type="number" step="0.01" style="width:64px"/></label>
        <label class="small">Opacity <input data-p-opacity type="number" step="0.05" style="width:64px"/></label>
        <label class="small">PX <input data-p-px type="number" step="0.1" style="width:56px"/></label>
        <label class="small">PY <input data-p-py type="number" step="0.1" style="width:56px"/></label>
        <label class="small">PZ <input data-p-pz type="number" step="0.1" style="width:56px"/></label>
        <label class="small">DX <input data-p-dx type="number" step="0.1" style="width:56px"/></label>
        <label class="small">DY <input data-p-dy type="number" step="0.1" style="width:56px"/></label>
        <label class="small">DZ <input data-p-dz type="number" step="0.1" style="width:56px"/></label>
        <label class="small">Start <input data-p-start type="number" step="0.1" style="width:64px"/></label>
        <label class="small">End <input data-p-end type="number" step="0.1" style="width:64px"/></label>
        <label class="inline small"><input type="checkbox" data-p-world checked/> World</label>
        <label class="small">Color <input data-p-color type="color" style="width:48px"/></label>
        <button class="ghost small" data-p-apply>Apply</button>
        <button class="ghost small" data-p-duplicate>Duplicate</button>
        <button class="ghost small danger-text" data-p-delete>Delete</button>
      </div>
      <div data-particles-list style="margin-bottom:8px;"></div>
      <hr class="sep" />
      <div class="muted small" style="margin-bottom:8px;">Property Tracks (Phase 3)</div>
      <div class="row" style="gap:6px;flex-wrap:wrap;margin-bottom:6px;">
        <label class="small">Target <select data-track-target style="max-width:150px;"><option value="settings">settings</option><option value="camera">camera</option><option value="fog">fog</option><option value="water">water</option><option value="post">post</option><option value="light.key">light.key</option><option value="light.fill">light.fill</option><option value="light.rim">light.rim</option><option value="material.figure">material.figure</option><option value="prop:selected">prop:selected</option></select></label>
        <label class="small">Property <select data-track-prop style="max-width:150px;"><option value="exposure">exposure</option><option value="fov">fov</option><option value="density">density</option><option value="near">near</option><option value="far">far</option><option value="level">level</option><option value="waveHeight">waveHeight</option><option value="opacity">opacity</option><option value="roughness">roughness</option><option value="intensity">intensity</option><option value="bloomStrength">bloomStrength</option><option value="bloomThreshold">bloomThreshold</option><option value="dofFocus">dofFocus</option><option value="dofMaxBlur">dofMaxBlur</option><option value="x">x</option><option value="y">y</option><option value="z">z</option></select></label>
        <label class="small">Value <input data-track-value type="number" step="0.1" style="width:80px" value="1"/></label>
      </div>
      <div class="controls wrap" style="margin-bottom:8px;">
        <button class="ghost small" data-track-key>Key at Time</button>
        <button class="ghost small" data-key-exposure>Key Exposure</button>
        <button class="ghost small" data-key-fog>Key Fog Density</button>
        <button class="ghost small" data-key-water>Key Water Level</button>
        <button class="ghost small" data-key-cam-fov>Key Cam FOV</button>
        <button class="ghost small" data-key-light>Key KeyLight</button>
        <button class="ghost small" data-key-prop>Key Prop Pos</button>
        <button class="ghost small" data-key-prop-rot>Key Prop Rot</button>
      </div>
      <div class="muted small" data-track-count style="margin-bottom:8px;"></div>
      <div data-track-list style="margin-bottom:8px;"></div>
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
    addAssetRecord({ name: file.name, kind: 'hdri', source: 'import', notes: 'HDRI environment' });
    (e.target as HTMLInputElement).value = '';
  });
  panel.querySelector('[data-hdri-clear]')?.addEventListener('click', () => updateSettings({ environment: { ...getState().settings.environment, hdriEnabled: false, hdriDataUrl: undefined } }));
  const hdriUrl = panel.querySelector<HTMLInputElement>('[data-hdri-url]')!;
  hdriUrl.addEventListener('change', () => {
    const v = hdriUrl.value.trim();
    updateSettings({ environment: { ...getState().settings.environment, hdriEnabled: !!v, hdriDataUrl: v || undefined } });
  });
  const tod = panel.querySelector<HTMLInputElement>('[data-tod]')!;
  const todN = panel.querySelector<HTMLInputElement>('[data-tod-n]')!;
  const weather = panel.querySelector<HTMLSelectElement>('[data-weather]')!;
  const wind = panel.querySelector<HTMLInputElement>('[data-wind]')!;
  const windN = panel.querySelector<HTMLInputElement>('[data-wind-n]')!;
  const syncTod = (v:number) => updateSettings({ environment: { ...getState().settings.environment, timeOfDay: Math.max(0, Math.min(24, v)) } });
  const syncWind = (v:number) => updateSettings({ environment: { ...getState().settings.environment, wind: Math.max(0, Math.min(3, v)) } });
  tod.addEventListener('input', () => syncTod(Number(tod.value)));
  todN.addEventListener('input', () => syncTod(Number(todN.value)));
  weather.addEventListener('change', () => updateSettings({ environment: { ...getState().settings.environment, weather: weather.value as any } }));
  wind.addEventListener('input', () => syncWind(Number(wind.value)));
  windN.addEventListener('input', () => syncWind(Number(windN.value)));
  panel.querySelectorAll<HTMLButtonElement>('[data-sky-preset]').forEach((btn) => btn.addEventListener('click', () => {
    const k = btn.dataset.skyPreset;
    if (k === 'savanna') updateSettings({ background:'#f2c37a', environment: { ...getState().settings.environment, timeOfDay: 6.2, weather:'clear', wind:0.4 }, fog: { ...getState().settings.fog, enabled:false } });
    if (k === 'noon') updateSettings({ background:'#87b7ff', environment: { ...getState().settings.environment, timeOfDay: 12, weather:'clear', wind:0.2 }, fog: { ...getState().settings.fog, enabled:false } });
    if (k === 'rainy') updateSettings({ background:'#6d7787', environment: { ...getState().settings.environment, timeOfDay: 18.5, weather:'rain', wind:0.8 }, fog: { ...getState().settings.fog, enabled:false } });
    if (k === 'foggy') updateSettings({ background:'#aab4c2', environment: { ...getState().settings.environment, timeOfDay: 5.8, weather:'fog', wind:0.15 }, fog: { ...getState().settings.fog, enabled:true, mode:'exp2', density:0.035, color:'#aab4c2' } });
    if (k === 'night') updateSettings({ background:'#0a1020', environment: { ...getState().settings.environment, timeOfDay: 23.5, weather:'clear', wind:0.1 }, fog: { ...getState().settings.fog, enabled:false } });
  }));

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
  panel.querySelector('[data-terrain-auto]')?.addEventListener('click', () => {
    window.dispatchEvent(new CustomEvent('studio:terrain-auto-texture'));
    terrainStatus.textContent = 'Terrain: auto-textured by height/slope';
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
      if (preset === 'river') setWater({ enabled: true, level: 0.15, size: 80, opacity: 0.78, roughness: 0.1, waveHeight: 0.02, waveSpeed: 1.8, envIntensity: 1.0, foam: 0.25, color: '#2f6f8f', foamColor: '#d8f3ff' });
      if (preset === 'shore') setWater({ enabled: true, level: 0.05, size: 120, opacity: 0.72, roughness: 0.14, waveHeight: 0.06, waveSpeed: 0.9, envIntensity: 1.2, foam: 0.7, color: '#3f8fa8', foamColor: '#f2fbff' });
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

  // Particles
  panel.querySelectorAll<HTMLButtonElement>('[data-particle-add]').forEach((btn) => btn.addEventListener('click', () => addParticleEmitter((btn.dataset.particleAdd as any) || 'sparks')));
  panel.querySelector('[data-particle-clear]')?.addEventListener('click', () => clearParticleEmitters());
  panel.querySelector('[data-p-apply]')?.addEventListener('click', () => {
    const list = (((getState() as any).particles)||[]) as any[];
    const sel = (panel.querySelector<HTMLSelectElement>('[data-p-select]')!)?.value;
    const p = list.find((x:any)=>x.id===sel) || list[list.length-1];
    if (!p) return;
    const gv = (s:string)=> (panel.querySelector<HTMLInputElement>(s) as HTMLInputElement | null)?.value ?? '';
    const num = (s:string)=> Number(gv(s));
    const patch:any = {};
    const name = gv('[data-p-name]'); if (name.trim()) patch.name = name.trim();
    const rate=num('[data-p-rate]'), life=num('[data-p-life]'), speed=num('[data-p-speed]'), size=num('[data-p-size]');
    const burst=num('[data-p-burst]'), spread=num('[data-p-spread]'), drag=num('[data-p-drag]'), opacity=num('[data-p-opacity]');
    const gx=num('[data-p-gx]'), gy=num('[data-p-gy]'), gz=num('[data-p-gz]');
    const px=num('[data-p-px]'), py=num('[data-p-py]'), pz=num('[data-p-pz]');
    const dx=num('[data-p-dx]'), dy=num('[data-p-dy]'), dz=num('[data-p-dz]');
    const start=num('[data-p-start]'), end=num('[data-p-end]'), seed=num('[data-p-seed]');
    if (Number.isFinite(rate) && rate>0) patch.rate = rate;
    if (Number.isFinite(life) && life>0) patch.lifetime = life;
    if (Number.isFinite(speed) && speed>0) patch.speed = speed;
    if (Number.isFinite(size) && size>0) patch.size = size;
    if (Number.isFinite(burst) && burst>=0) patch.burst = burst;
    if (Number.isFinite(spread) && spread>=0) patch.spread = spread;
    if (Number.isFinite(drag) && drag>=0) patch.drag = drag;
    if (Number.isFinite(opacity)) patch.opacity = Math.max(0, Math.min(1, opacity));
    if ([gx,gy,gz].every(Number.isFinite)) patch.gravity = [gx,gy,gz];
    if ([px,py,pz].every(Number.isFinite)) patch.position = [px,py,pz];
    if ([dx,dy,dz].every(Number.isFinite)) patch.direction = [dx,dy,dz];
    if (Number.isFinite(start)) patch.startTime = Math.max(0, start);
    if (Number.isFinite(end)) patch.endTime = Math.max(0, end);
    if (Number.isFinite(seed)) patch.seed = Math.floor(seed);
    patch.worldSpace = !!(panel.querySelector<HTMLInputElement>('[data-p-world]')?.checked);
    const color = (panel.querySelector<HTMLInputElement>('[data-p-color]')!)?.value; if (color) patch.color = color;
    updateParticleEmitter(p.id, patch);
  });
  panel.querySelector('[data-p-duplicate]')?.addEventListener('click', () => {
    const list = (((getState() as any).particles)||[]) as any[];
    const sel = (panel.querySelector<HTMLSelectElement>('[data-p-select]')!)?.value;
    const p = list.find((x:any)=>x.id===sel) || list[list.length-1];
    if (!p) return;
    const id = addParticleEmitter((p.preset as any) || 'custom');
    updateParticleEmitter(id, { ...p, id, name: (p.name||'Emitter') + ' Copy', position: [ (p.position?.[0]||0)+0.3, p.position?.[1]||0, p.position?.[2]||0 ] });
  });
  panel.querySelector('[data-p-delete]')?.addEventListener('click', () => {
    const list = (((getState() as any).particles)||[]) as any[];
    const sel = (panel.querySelector<HTMLSelectElement>('[data-p-select]')!)?.value;
    const p = list.find((x:any)=>x.id===sel) || list[list.length-1];
    if (p) removeParticleEmitter(p.id);
  });
  // Assets / Agents
  panel.querySelector('[data-asset-add]')?.addEventListener('click', () => {
    const name = prompt('Asset name', 'New Asset') || 'New Asset';
    const kind = (prompt('Kind (model/hdri/texture/audio/other)', 'model') || 'other') as any;
    const url = prompt('URL (optional)', '') || undefined;
    const license = prompt('License/source note (optional)', '') || undefined;
    addAssetRecord({ name, kind, url, license });
  });
  panel.querySelector('[data-asset-from-prop]')?.addEventListener('click', () => {
    const s:any = getState(); const p = s.props.find((x:any)=>x.id===s.selectedPropId);
    if (!p) { alert('Select a prop first.'); return; }
    addAssetRecord({ name: p.name || 'Prop Asset', kind: p.kind==='model' ? 'model' : 'other', source: p.kind==='model' ? 'glb' : 'scene', url: p.modelUrl, notes: `From scene prop ${p.id}` });
  });
  panel.querySelector('[data-add-agent]')?.addEventListener('click', () => {
    const s = getState();
    const propId = s.selectedPropId || s.props[0]?.id;
    const pathId = s.paths?.[0]?.id;
    if (!propId || !pathId) { alert('Need a prop and a path first.'); return; }
    addAgentInstance({ name: 'Agent', propId, pathId, behavior: 'path', speed: 1, enabled: true });
  });
  panel.querySelector('[data-spawn-agents]')?.addEventListener('click', () => {
    const s = getState();
    const propId = s.selectedPropId || s.props[0]?.id;
    const pathId = s.paths?.[0]?.id;
    if (!propId || !pathId) { alert('Need a prop and a path first.'); return; }
    for (let i=0;i<5;i++) addAgentInstance({ name: `Agent ${i+1}`, propId, pathId, behavior: 'path', speed: 0.8 + i*0.1, pathOffset: i/5, seed: i*1000, enabled: true });
  });
  panel.querySelector('[data-spawn-crowd]')?.addEventListener('click', () => {
    const s = getState();
    const src = s.props.find((p:any)=>p.id===s.selectedPropId) || s.props[0];
    if (!src) { alert('Select a prop first.'); return; }
    for (let i=0;i<8;i++) {
      duplicateProp(src.id);
      const id = getState().selectedPropId;
      if (!id) continue;
      const a = (i/8) * Math.PI*2;
      const r = 2 + (i%3)*0.7;
      updateProp(id, { name: `${src.name || 'Crowd'} ${i+1}`, color: (src as any).color, transform: { position: [Math.cos(a)*r, src.transform.position[1]||0, Math.sin(a)*r], rotation: [0, -a, 0], scale: [...src.transform.scale] as any } as any, clipName: (src as any).clipName, animationSpeed: (src as any).animationSpeed, animationRemap: (src as any).animationRemap } as any);
      addAgentInstance({ name: `Crowd ${i+1}`, propId: id, behavior: 'crowd', speed: 0.6 + (i%4)*0.15, pathOffset: i/8, seed: i*917, enabled: true });
    }
  });
  panel.querySelector('[data-scatter-random]')?.addEventListener('click', () => {
    const s = getState();
    const propId = s.selectedPropId || s.props[0]?.id;
    if (!propId) { alert('Select a prop first.'); return; }
    scatterPropRandom(propId, 20, 6, Math.floor(Math.random()*10000));
  });
  panel.querySelector('[data-grid-instances]')?.addEventListener('click', () => {
    const s = getState();
    const propId = s.selectedPropId || s.props[0]?.id;
    if (!propId) { alert('Select a prop first.'); return; }
    makePropInstancedGrid(propId, 8, 1, 8, 1.5);
  });
  panel.querySelector('[data-track-key]')?.addEventListener('click', () => {
    const s = getState();
    let target = (panel.querySelector<HTMLSelectElement>('[data-track-target]')?.value || 'settings').trim();
    const property = (panel.querySelector<HTMLSelectElement>('[data-track-prop]')?.value || 'exposure').trim();
    const value = Number((panel.querySelector<HTMLInputElement>('[data-track-value]') as HTMLInputElement)?.value ?? 1);
    if (target === 'prop:selected') {
      const p = s.props.find((x:any)=>x.id===s.selectedPropId);
      if (!p) { alert('Select a prop first.'); return; }
      target = `prop:${p.id}`;
    }
    setPropertyTrackKey(target, property, s.currentTime, value);
  });
  panel.querySelector('[data-key-exposure]')?.addEventListener('click', () => { const s=getState(); setPropertyTrackKey('settings','exposure', s.currentTime, Number(s.settings.exposure ?? 1)); });
  panel.querySelector('[data-key-fog]')?.addEventListener('click', () => { const s=getState(); setPropertyTrackKey('fog','density', s.currentTime, Number(s.settings.fog?.density ?? 0.02)); });
  panel.querySelector('[data-key-water]')?.addEventListener('click', () => { const s=getState(); setPropertyTrackKey('water','level', s.currentTime, Number((s as any).water?.level ?? 0)); });
  panel.querySelector('[data-key-cam-fov]')?.addEventListener('click', () => { const s=getState(); setPropertyTrackKey('camera','fov', s.currentTime, Number((s as any).camera?.fov ?? 50)); });
  panel.querySelector('[data-key-light]')?.addEventListener('click', () => { const s=getState(); setPropertyTrackKey('light.key','intensity', s.currentTime, Number(s.settings.lights?.key?.intensity ?? 2.1)); });
  panel.querySelector('[data-key-prop]')?.addEventListener('click', () => {
    const s=getState(); const p = s.props.find((x:any)=>x.id===s.selectedPropId); if(!p) { alert('Select a prop first.'); return; }
    setPropertyTrackKey(`prop:${p.id}`, 'position.x', s.currentTime, p.transform.position[0]);
    setPropertyTrackKey(`prop:${p.id}`, 'position.y', s.currentTime, p.transform.position[1]);
    setPropertyTrackKey(`prop:${p.id}`, 'position.z', s.currentTime, p.transform.position[2]);
  });
  panel.querySelector('[data-key-prop-rot]')?.addEventListener('click', () => {
    const s=getState(); const p = s.props.find((x:any)=>x.id===s.selectedPropId); if(!p) { alert('Select a prop first.'); return; }
    setPropertyTrackKey(`prop:${p.id}`, 'rotation.x', s.currentTime, p.transform.rotation[0]);
    setPropertyTrackKey(`prop:${p.id}`, 'rotation.y', s.currentTime, p.transform.rotation[1]);
    setPropertyTrackKey(`prop:${p.id}`, 'rotation.z', s.currentTime, p.transform.rotation[2]);
  });
  panel.querySelector('[data-path-instances]')?.addEventListener('click', () => {
    const s = getState();
    const propId = s.selectedPropId || s.props[0]?.id;
    const pathId = s.paths?.[0]?.id;
    if (!propId || !pathId) { alert('Need a prop and a path first.'); return; }
    distributePropAlongPath(propId, pathId, 20);
  });
  panel.querySelector('[data-agent-refresh]')?.addEventListener('click', () => { /* rerender on next update */ });

  const assetsList = panel.querySelector<HTMLElement>('[data-assets-list]')!;
  const agentsList = panel.querySelector<HTMLElement>('[data-agents-list]')!;
  function renderLists() {
    const s:any = getState();
    const assets = (s.assets || []) as any[];
    const agents = (s.agents || []) as any[];
    const props = (s.props || []) as any[];
    const paths = (s.paths || []) as any[];
    assetsList.innerHTML = '<div class="muted small">Assets: ' + assets.length + '</div>' + assets.map((a:any)=>'<div style="border:1px solid #2a3144;border-radius:6px;padding:6px;margin:4px 0;"><div style="display:flex;gap:6px;align-items:center;"><strong style="flex:1;">'+(a.name||'Asset')+'</strong><span class="muted small">'+(a.kind||'other')+'</span><button class="ghost small" data-asset-del="'+a.id+'">x</button></div><div class="row" style="gap:6px;margin-top:4px;"><input data-asset-name="'+a.id+'" value="'+String(a.name||'').replace(/"/g,'&quot;')+'" placeholder="Name" style="width:45%"/><input data-asset-license="'+a.id+'" value="'+String(a.license||'').replace(/"/g,'&quot;')+'" placeholder="License/source" style="width:55%"/></div><div class="muted small" style="margin-top:2px;overflow:hidden;text-overflow:ellipsis;">'+(a.url || a.notes || '')+'</div></div>').join('');
    agentsList.innerHTML = '<div class="muted small">Agents: ' + agents.length + '</div>' + agents.map((a:any)=>'<div style="border:1px solid #2a3144;border-radius:6px;padding:6px;margin:4px 0;"><div style="display:flex;gap:6px;align-items:center;"><label class="inline small" style="flex:1;"><input type="checkbox" data-agent-enabled="'+a.id+'" '+(a.enabled!==false?'checked':'')+'/> '+(a.name||'Agent')+'</label><button class="ghost small" data-agent-del="'+a.id+'">x</button></div><div class="row" style="gap:6px;margin-top:4px;flex-wrap:wrap;"><label class="small">Speed <input data-agent-speed="'+a.id+'" type="number" step="0.1" value="'+Number(a.speed ?? 1)+'" style="width:60px"/></label><label class="small">Offset <input data-agent-offset="'+a.id+'" type="number" step="0.05" value="'+Number((a as any).pathOffset ?? 0)+'" style="width:60px"/></label><label class="small">Mode <select data-agent-behavior="'+a.id+'" style="max-width:90px;"><option value="idle" '+(a.behavior==='idle'?'selected':'')+'>idle</option><option value="path" '+(a.behavior==='path'?'selected':'')+'>path</option><option value="wander" '+(a.behavior==='wander'?'selected':'')+'>wander</option><option value="orbit" '+(a.behavior==='orbit'?'selected':'')+'>orbit</option><option value="crowd" '+(a.behavior==='crowd'?'selected':'')+'>crowd</option></select></label><label class="small">Seed <input data-agent-seed="'+a.id+'" type="number" step="1" value="'+Number(a.seed ?? 0)+'" style="width:60px"/></label><label class="small">Path <select data-agent-path="'+a.id+'" style="max-width:140px;"><option value="">(none)</option>'+paths.map((p:any)=>'<option value="'+p.id+'" '+(a.pathId===p.id?'selected':'')+'>'+(p.name||p.id.slice(0,6))+'</option>').join('')+'</select></label><label class="small">Prop <select data-agent-prop="'+a.id+'" style="max-width:140px;"><option value="">(none)</option>'+props.map((p:any)=>'<option value="'+p.id+'" '+(a.propId===p.id?'selected':'')+'>'+(p.name||p.kind||p.id.slice(0,6))+'</option>').join('')+'</select></label></div></div>').join('');
    assetsList.querySelectorAll<HTMLButtonElement>('[data-asset-del]').forEach(btn=>btn.addEventListener('click', ()=>{ removeAssetRecord(btn.dataset.assetDel!); }));
    assetsList.querySelectorAll<HTMLInputElement>('[data-asset-name]').forEach(inp=>inp.addEventListener('change', ()=>{ updateAssetRecord(inp.dataset.assetName!, { name: inp.value }); }));
    assetsList.querySelectorAll<HTMLInputElement>('[data-asset-license]').forEach(inp=>inp.addEventListener('change', ()=>{ updateAssetRecord(inp.dataset.assetLicense!, { license: inp.value }); }));
    agentsList.querySelectorAll<HTMLButtonElement>('[data-agent-del]').forEach(btn=>btn.addEventListener('click', ()=>{ removeAgentInstance(btn.dataset.agentDel!); }));
    agentsList.querySelectorAll<HTMLInputElement>('[data-agent-enabled]').forEach(cb=>cb.addEventListener('change', ()=>{ updateAgentInstance(cb.dataset.agentEnabled!, { enabled: cb.checked }); }));
    agentsList.querySelectorAll<HTMLInputElement>('[data-agent-speed]').forEach(inp=>inp.addEventListener('change', ()=>{ updateAgentInstance(inp.dataset.agentSpeed!, { speed: Number(inp.value) }); }));
    agentsList.querySelectorAll<HTMLInputElement>('[data-agent-offset]').forEach(inp=>inp.addEventListener('change', ()=>{ updateAgentInstance(inp.dataset.agentOffset!, { pathOffset: Number(inp.value) } as any); }));
    agentsList.querySelectorAll<HTMLSelectElement>('[data-agent-behavior]').forEach(sel=>sel.addEventListener('change', ()=>{ updateAgentInstance(sel.dataset.agentBehavior!, { behavior: sel.value as any }); }));
    agentsList.querySelectorAll<HTMLInputElement>('[data-agent-seed]').forEach(inp=>inp.addEventListener('change', ()=>{ updateAgentInstance(inp.dataset.agentSeed!, { seed: Number(inp.value) }); }));
    agentsList.querySelectorAll<HTMLSelectElement>('[data-agent-path]').forEach(sel=>sel.addEventListener('change', ()=>{ updateAgentInstance(sel.dataset.agentPath!, { pathId: sel.value || undefined }); }));
    agentsList.querySelectorAll<HTMLSelectElement>('[data-agent-prop]').forEach(sel=>sel.addEventListener('change', ()=>{ updateAgentInstance(sel.dataset.agentProp!, { propId: sel.value || undefined }); }));
  }

  // Model animation
  const modelAnimName = panel.querySelector<HTMLElement>('[data-model-anim-name]')!;
  const modelClip = panel.querySelector<HTMLSelectElement>('[data-model-clip]')!;
  const modelAnimSpeed = panel.querySelector<HTMLInputElement>('[data-model-anim-speed]')!;
  const remapFrom = panel.querySelector<HTMLInputElement>('[data-remap-from]')!;
  const remapTo = panel.querySelector<HTMLInputElement>('[data-remap-to]')!;
  const remapList = panel.querySelector<HTMLElement>('[data-remap-list]')!;
  const modelBones = panel.querySelector<HTMLElement>('[data-model-bones]')!;
  modelClip.addEventListener('change', () => { const p = getState().props.find((x:any)=>x.id===getState().selectedPropId) as any; if (p) updateProp(p.id, { clipName: modelClip.value || undefined }); });
  modelAnimSpeed.addEventListener('change', () => { const p = getState().props.find((x:any)=>x.id===getState().selectedPropId) as any; if (p) updateProp(p.id, { animationSpeed: Number(modelAnimSpeed.value) || 1 }); });
  panel.querySelector('[data-remap-add]')?.addEventListener('click', () => {
    const p = getState().props.find((x:any)=>x.id===getState().selectedPropId) as any;
    if (!p || !remapFrom.value.trim() || !remapTo.value.trim()) return;
    const map = { ...(p.animationRemap||{}) , [remapFrom.value.trim()]: remapTo.value.trim() };
    updateProp(p.id, { animationRemap: map });
    remapFrom.value=''; remapTo.value='';
  });
  panel.querySelector('[data-remap-apply]')?.addEventListener('click', () => {
    const p = getState().props.find((x:any)=>x.id===getState().selectedPropId) as any;
    if (!p) return;
    window.dispatchEvent(new CustomEvent('studio:apply-animation-remap', { detail: { propId: p.id } }));
    const st = panel.querySelector<HTMLElement>('[data-remap-status]'); if (st) st.textContent = 'Remap applied (reloads clip actions from original clips).';
  });
  panel.querySelector('[data-remap-reset]')?.addEventListener('click', () => {
    const p = getState().props.find((x:any)=>x.id===getState().selectedPropId) as any;
    if (!p) return;
    updateProp(p.id, { animationRemap: {} });
    window.dispatchEvent(new CustomEvent('studio:apply-animation-remap', { detail: { propId: p.id } }));
    const st = panel.querySelector<HTMLElement>('[data-remap-status]'); if (st) st.textContent = 'Remap reset and reapplied.';
  });
  panel.querySelector('[data-remap-auto]')?.addEventListener('click', () => {
    const p = getState().props.find((x:any)=>x.id===getState().selectedPropId) as any;
    if (!p) return;
    const bones: string[] = Array.isArray((p as any).animationBones) ? (p as any).animationBones : [];
    const map: Record<string,string> = { ...(p.animationRemap||{}) };
    const pairs: [RegExp,string][] = [[/mixamorig:?Hips/i,'hips'],[/mixamorig:?Spine/i,'spine'],[/mixamorig:?Head/i,'head'],[/mixamorig:?LeftArm/i,'upperArmL'],[/mixamorig:?RightArm/i,'upperArmR'],[/mixamorig:?LeftForeArm/i,'lowerArmL'],[/mixamorig:?RightForeArm/i,'lowerArmR'],[/mixamorig:?LeftUpLeg/i,'upperLegL'],[/mixamorig:?RightUpLeg/i,'upperLegR'],[/mixamorig:?LeftLeg/i,'lowerLegL'],[/mixamorig:?RightLeg/i,'lowerLegR']];
    for (const b of bones) { for (const [re,to] of pairs) { if (re.test(b)) map[b] = to; } }
    updateProp(p.id, { animationRemap: map });
  });
  function renderModelAnim() {
    const p = getState().props.find((x:any)=>x.id===getState().selectedPropId) as any;
    if (!p || p.kind !== 'model') { modelAnimName.textContent = 'Select a model prop to configure clips/remap.'; modelClip.innerHTML = '<option value="">(auto)</option>'; remapList.textContent=''; modelBones.textContent=''; return; }
    modelAnimName.textContent = 'Model: ' + p.name;
    const clips = Array.isArray((p as any).animationClips) ? (p as any).animationClips : [];
    modelClip.innerHTML = '<option value="">(auto)</option>' + clips.map((c:string)=>'<option value="'+c+'" '+(p.clipName===c?'selected':'')+'>'+c+'</option>').join('');
    if (document.activeElement !== modelAnimSpeed) modelAnimSpeed.value = String(p.animationSpeed ?? 1);
    const bones = Array.isArray((p as any).animationBones) ? (p as any).animationBones : [];
    modelBones.textContent = bones.length ? ('Bones: ' + bones.slice(0,30).join(', ') + (bones.length>30?' ...':'')) : 'Bones: (load model to detect)';
    const remap = p.animationRemap || {};
    remapList.innerHTML = Object.keys(remap).length ? Object.entries(remap).map(([k,v])=>'<div>'+k+' -> '+String(v)+'</div>').join('') : '<span class="muted">No remap entries.</span>';
  }

  return () => {
    renderLists();
    renderModelAnim();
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
    if (document.activeElement !== tod) tod.value = String(st.environment?.timeOfDay ?? 12);
    if (document.activeElement !== todN) todN.value = String(st.environment?.timeOfDay ?? 12);
    if (document.activeElement !== weather) weather.value = (st.environment?.weather || 'clear');
    if (document.activeElement !== wind) wind.value = String(st.environment?.wind ?? 0.2);
    if (document.activeElement !== windN) windN.value = String(st.environment?.wind ?? 0.2);
    const particleCount = panel.querySelector<HTMLElement>('[data-particle-count]');
    const pList = (((getState() as any).particles)||[]) as any[];
    if (particleCount) particleCount.textContent = `Emitters: ${pList.length}`;
    const pSel = panel.querySelector<HTMLSelectElement>('[data-p-select]');
    if (pSel && document.activeElement !== pSel) {
      const cur = pSel.value;
      pSel.innerHTML = pList.map((p:any)=>`<option value="${p.id}">${p.name||p.preset||p.id.slice(0,6)}</option>`).join('') || '<option value="">(none)</option>';
      if (cur && pList.some((p:any)=>p.id===cur)) pSel.value = cur;
    }
    const selP = pList.find((p:any)=>p.id===pSel?.value) || pList[pList.length-1];
    if (selP) {
      const set = (sel:string, v:any) => { const el = panel.querySelector<HTMLInputElement>(sel); if (el && document.activeElement !== el) el.value = String(v ?? ''); };
      set('[data-p-name]', selP.name || '');
      set('[data-p-rate]', selP.rate); set('[data-p-life]', selP.lifetime); set('[data-p-speed]', selP.speed); set('[data-p-size]', selP.size);
      set('[data-p-burst]', selP.burst ?? 0); set('[data-p-spread]', selP.spread ?? 0.5); set('[data-p-seed]', selP.seed ?? 0);
      set('[data-p-gx]', selP.gravity?.[0] ?? 0); set('[data-p-gy]', selP.gravity?.[1] ?? -4.5); set('[data-p-gz]', selP.gravity?.[2] ?? 0);
      set('[data-p-drag]', selP.drag ?? 0); set('[data-p-opacity]', selP.opacity ?? 1);
      set('[data-p-px]', selP.position?.[0] ?? 0); set('[data-p-py]', selP.position?.[1] ?? 0); set('[data-p-pz]', selP.position?.[2] ?? 0);
      set('[data-p-dx]', selP.direction?.[0] ?? 0); set('[data-p-dy]', selP.direction?.[1] ?? 1); set('[data-p-dz]', selP.direction?.[2] ?? 0);
      set('[data-p-start]', selP.startTime ?? 0); set('[data-p-end]', selP.endTime ?? 1);
      const pw = panel.querySelector<HTMLInputElement>('[data-p-world]'); if (pw && document.activeElement !== pw) pw.checked = selP.worldSpace !== false;
      const pc = panel.querySelector<HTMLInputElement>('[data-p-color]'); if (pc && document.activeElement !== pc) pc.value = selP.color || '#ffffff';
    }
    const trackCount = panel.querySelector<HTMLElement>('[data-track-count]');
    const tracks = (((getState() as any).tracks)||[]) as any[];
    if (trackCount) trackCount.textContent = `Tracks: ${tracks.length}`;
    const tListEl = panel.querySelector<HTMLElement>('[data-track-list]');
    if (tListEl) {
      tListEl.innerHTML = tracks.map((t:any)=>`<div style="display:flex;gap:6px;align-items:center;margin:2px 0;"><span class="muted small" style="flex:1;overflow:hidden;text-overflow:ellipsis;">${t.target}.${t.property} (${(t.keys||[]).length})</span><button class="ghost small danger-text" data-track-del="${t.id}">x</button></div>`).join('') || '<div class="muted small">No tracks.</div>';
      tListEl.querySelectorAll<HTMLButtonElement>('[data-track-del]').forEach(btn=>btn.addEventListener('click', ()=> removePropertyTrack(btn.dataset.trackDel!)));
    }
    const pListEl = panel.querySelector<HTMLElement>('[data-particles-list]');
    if (pListEl) {
      pListEl.innerHTML = pList.map((p:any)=>`<div style="display:flex;gap:6px;align-items:center;margin:2px 0;"><label class="inline small" style="flex:1;"><input type="checkbox" data-p-enabled="${p.id}" ${p.enabled!==false?'checked':''}/> ${p.name||p.preset||p.id.slice(0,6)}</label><button class="ghost small" data-p-pick="${p.id}">Edit</button><button class="ghost small danger-text" data-p-del="${p.id}">x</button></div>`).join('') || '<div class="muted small">No emitters.</div>';
      pListEl.querySelectorAll<HTMLInputElement>('[data-p-enabled]').forEach(cb=>cb.addEventListener('change', ()=>{ updateParticleEmitter(cb.dataset.pEnabled!, { enabled: cb.checked }); }));
      pListEl.querySelectorAll<HTMLButtonElement>('[data-p-del]').forEach(btn=>btn.addEventListener('click', ()=>{ removeParticleEmitter(btn.dataset.pDel!); }));
      pListEl.querySelectorAll<HTMLButtonElement>('[data-p-pick]').forEach(btn=>btn.addEventListener('click', ()=>{ const sel = panel.querySelector<HTMLSelectElement>('[data-p-select]'); if (sel) { sel.value = btn.dataset.pPick!; sel.dispatchEvent(new Event('change')); } }));
    }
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
