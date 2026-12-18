# Cinematic Gaps Plan (3D Studio)

## Goal
Evolve the current Three.js studio from a **single-scene pose/animation sandbox** into a **web previs / lightweight cinematic scene director**.  
This plan lists what is missing for rich, story-driven scenes and cinematic clips, and what should be built in-app vs. handled in external DCC/video tools.

## Current baseline (already in code)
- **Rig/animation:** rigid pivot humanoid (`client/src/scene3d/figureBuilder.ts`), keyframe timeline with sampling, easing (`linear/easeIn/easeOut/easeInOut/step/bezier`) and quaternion slerp (`client/src/state/appStore.ts`), graph curve viewer (`client/src/components/graphPanel.ts`), simple IK approximation for hand/foot chains.
- **Skinning prototype:** built-in skinned mesh + skeleton helper, weight paint/auto-weights/normalize, bind imported skinned GLB, weight extraction, basic bone-map retarget pose, morph-target channels with facial presets/keying (`client/src/scene3d/skinnedFigure.ts`, studio skin/morph handlers).
- **Scene/look:** OrbitControls camera, basic lights (ambient/key/fill/rim), shadow toggle, grid/platform props, PBR-ish material fields + texture maps/UV transform (`lightingRig.ts`, `environment.ts`, `materials.ts`).
- **Assets:** GLB import as prop (data URL) with clip playback via `AnimationMixer`; GLB scene export (`GLTFLoader`/`GLTFExporter` usage in studio/exporters).
- **Motion systems:** NLA tracks/clips/strips (blend/speed/repeat/mute/solo, bake), simple prop physics (gravity/collision/constraints, bake), paint/stickers on figure parts.
- **Export:** PNG snapshot, WebM `MediaRecorder` capture, JSON scene import/export (`client/src/utils/exporters.ts`).

## Implementation status (2026-12-18)
Implemented in the web studio so far:
- HDRI environment lighting/background (`RGBELoader` + `PMREMGenerator`), linear/exp2 fog, ACES tone mapping/exposure, bloom, DOF (`BokehPass`), and color grade/vignette/LUT (`ShaderPass`) with quality/perf gating.
- Camera keyframes/target/FOV sampling with roll/shake, named shots with notes, camera timeline panel, editable graph keys with bezier handles.
- Audio import + playback/scrub sync, PNG snapshot/GLB/video export, frame-accurate MP4 export (WebCodecs + mp4-muxer, deterministic frame stepping/progress/cancel), realtime Video export (MediaRecorder MP4/WebM fallback with best-effort audio), deterministic PNG-sequence ZIP export, and export resolution presets (viewport/720p/1080p/1440p/custom) with aspect-aware framing.
- Draco and KTX2 loader setup, asset size guards, dispose paths for replaced/unmounted GPU resources.
- IndexedDB blob asset store for GLB/HDRI/audio/LUT/material textures (asset refs in local state/drafts, inlined on JSON export/server save for portability) + IndexedDB draft storage with localStorage fallback/migration.
- PNG sequence ZIP packaging moved to a Web Worker with progress toasts; GLB import shows load progress.
- Terrain heightmap mesh with raise/lower/smooth + grass/dirt/rock vertex painting, configurable W/D/resolution/height, flatten, and figure snapping to terrain.
- Instanced foliage (grass/trees/rocks) with seeded placement over terrain, quality-scaled density, and per-instance color variation.
- Low/Medium/High presets (pixel ratio/shadow/post/foliage gating) plus adaptive FPS guard that lowers render scale and disables heavy FX when needed.
- Shadow map size/bias controls, fog mode/density controls, render-aspect and title/action safe-frame guides, and expanded Scene panel controls for all new systems.
- Story panel: scene notes, per-shot notes, beat markers, subtitle/caption cues with on-preview cue display; story data persists in project JSON/drafts.
- Morph panel: imported GLB morph target list, sliders/number fields, facial presets, auto-key/keyed expression channels; morph data persists in project JSON/drafts.
- Lip-sync markers: timed viseme cues (intensity/hold) overlay morph targets during playback/scrub; viseme-to-morph auto-retarget map + auto-generate lip-sync from subtitle cues.
- Constraints (lite): parent-prop-to-joint, maintain-offset prop follow, aim-joint-at-prop, limit-joint-rotation, and IK target-prop (CCD limb solve + pole-vector control) constraints, stored in scene and applied at runtime/export frames.
- IK/FK workflow (pragmatic complete): FK posing remains default; IK mode toggle (Alt-drag) + IK target-prop constraints with pole prop support and FK/IK blend influence; multi-constraint stack order; "Bake Pose" captures current visual IK/constraint result into a keyframe.
- Water system (complete pass): animated normal-map waves, physical transmission/refraction, environment reflections, level/size/color/roughness/wave/foam controls, depth-buffer shoreline/contact foam (scene depth pass + shader soft-edge blend), plus terrain-height shoreline overlay fallback.
- LOD/billboards (pragmatic): camera-facing billboard mode for instanced foliage (grass/trees), automatic simplified-mesh LOD generation for imported models (workerized simplification, mid/low LODs; skinned/morph meshes preserved), and distance-based LOD switching with proxy fallback.

Still intentionally external or future work: audio muxing for frame-accurate MP4 exports and external phoneme/retarget libraries beyond the built-in viseme map/heuristic generator.

## 1) Missing for rich, story-driven scenes

### A. Character / rigging / deformation (highest gap)
- [ ] Make a **skinned character rig the primary authored path** (not rigid box pivots).
- [ ] Import rigged GLB characters with skeleton/bone picker, bind pose, and clip playback.
- [ ] Real **IK/FK** system: IK solver (CCD/FABRIK), pole vectors, IK/FK blend, foot/hand locks, floor/contact constraints.
- [x] IK/FK + constraints (pragmatic complete): FK default posing, IK toggle/Alt-drag, IK target-prop CCD solver with pole-vector prop, per-constraint FK/IK blend influence, ordered constraint stack, limit/offset/aim/parent constraints, and Bake Pose to keyframe IK results.
- [x] **Morph targets / blendshapes**: imported GLB channels, facial presets, per-channel keyframes (visemes/correctives still future).
- [x] Facial controls: jaw/eyes/lids/brows/mouth preset buttons (fuzzy name match) + timed lip-sync viseme markers + viseme auto-retarget map + auto-generate from subtitle cues.
- [ ] Retargeting workflow: bone map UI, axis/scale conversion, bind-pose calibration, animation clip retarget/bake.
- [ ] Deformation quality: skinning fixes (weight normalization tools, mirror, smoothing), optional dual-quat skinning evaluation.
- [ ] Secondary motion: spring bones (hair/accessories), simple cloth proxy (or baked import).

### B. Environment & look
- [x] **HDRI/environment lighting** (PMREM) + background/sky controls.
- [x] **Fog** (linear/exp) and atmospheric depth controls.
- [x] Terrain system: heightmap/mesh terrain, painting/scatter placement hooks.
- [x] Water (complete): animated normals + physical transmission/refraction + env reflections + depth-buffer shoreline/contact foam (scene depth texture pass) + terrain-height shoreline overlay fallback.
- [x] Foliage/props scattering with **InstancedMesh** (grass/trees/rocks), per-instance transforms/colors.
- [x] Post-processing stack (`EffectComposer`): bloom, tone mapping/exposure, DOF, color grade/vignette, 1D/3D LUT image support (AA still future).
- [x] Shadow quality controls: resolution, bias (cascade/directional tuning still future).
- [ ] Volumetrics-lite: god-ray/fake volumetric sprite/shader options (performance-tiered).
- [x] Asset loaders: Draco + KTX2/Basis texture support, error handling (progress/cancel still future).

### C. Motion & movie tools
- [x] **Camera rig system:** animated camera transform/target/FOV plus roll and deterministic shake.
- [x] **Shot system / sequencer:** shot markers/cuts with timing metadata (per-shot render settings still future).
- [x] Editable curves/dopesheet: key edit and tangent handles for bezier (channel mute/lock still future).
- [x] Audio: import audio track and scrub/play sync (waveform/export mux still future).
- [x] Deterministic render export: frame-by-frame PNG sequence ZIP at fixed FPS, with render-aspect guide and export resolution presets.
- [x] Video export upgrade (pragmatic): MP4 when browser/MediaRecorder supports it, else WebM; best-effort audio track capture.
- [x] Export progress/cancel (pragmatic): PNG sequence shows per-frame/packaging progress and supports cancel; other exports show active-export guard/cancel control.
- [ ] Render passes/output: beauty pass baseline, optional alpha/background override, filename/template.
- [x] Story metadata: scene notes, shot notes, markers/subtitle cues.

## 2) Browser & performance limits (must address)

### Current risks (evidence)
- **Main-thread load:** animation sampling, NLA blend, physics, weight painting, and full-scene sync run on UI thread (`animationLoop.ts`, `appStore.ts`, studio paint/physics handlers).
- **Memory/payload bloat:** imported GLB/model and textures can be stored as data URLs in state/project JSON; drafts autosave to localStorage (`appStore.ts`, studio import/material handling).
- [x] **No LOD/instancing:** foliage uses instanced rendering (true LOD/billboards still future).
- **Renderer inconsistency:** WebGPU path does not apply same pixel-ratio/shadow defaults as WebGL fallback (`rendererSetup.ts`).
- **No quality tiers:** no dynamic resolution/pixel ratio, no feature gating by device.
- **Export limits:** realtime "Video" export uses `MediaRecorder` (codec-dependent, not frame-accurate). "MP4" uses deterministic frame stepping + WebCodecs muxing when supported (no audio mux in that path yet).

### Performance/robustness work
- [ ] Asset budget system: max texture size, poly/mesh count warnings, file size limits.
- [x] Replace data-URL asset storage with **binary asset store** (IndexedDB/blob refs) + project manifest references (local refs; export/server save inlined for portability).
- [ ] Add **Draco/KTX2** loaders and compressed textures; generate/use mipmaps appropriately.
- [x] Instanced rendering for repeated foliage/props (static mesh merge still future).
- [x] LOD support (pragmatic): auto simplified-mesh generation + distance-based LOD switching for imported model props, proxy fallback, and camera-facing billboard foliage mode.
- [x] Quality presets: Low/Medium/High (pixel ratio cap, shadows on/off/res, post FX, foliage density).
- [x] Dynamic performance guard: FPS monitor, auto-lower pixel ratio / disable heavy FX.
- [ ] On-demand rendering when scene idle (no continuous render if nothing changes).
- [x] Worker/off-main-thread: ZIP packaging worker + GLB import progress + workerized LOD simplification (DRACO/KTX2 decode workers used by loaders).
- [x] Disposal audit: dispose GPU textures/materials/geometries on replace/unmount (ongoing verification).
- [x] Cap physics/paint cost: fixed timestep budget (brush spatial index still future).

## 3) Practical roadmap (phased)

### Phase 1 — Foundations (web-studio must-have)
- [ ] Asset pipeline: blob/IndexedDB assets, GLB loader hardening (Draco/KTX2), size limits, dispose audit.
- [x] Export reliability: PNG sequence frame-stepper, render-aspect guide, resolution presets, consistent render-state hiding.
- [x] Camera shots: named shots + camera keyframes + cut markers with roll/shake (single scene).
- [ ] Quality tiers: pixel ratio/shadow/post-FX presets + FPS fallback.
- [ ] UX/data safety: project schema versioning/migrations for new features.

### Phase 2 — Cinematic look & animation usability
- [x] HDRI + fog + tone mapping/exposure + bloom/DOF + grade/vignette/LUT (tiered).
- [x] Editable graph/dopesheet (bezier tangents, key edit).
- [ ] Better rig controls: constraint-lite + improved IK.
- [ ] Instanced foliage/scatter tool + terrain/water shader blocks.
- [x] Audio track import/scrub (preview sync).

### Phase 3 — Character/story production bridge
- [ ] Skinned GLB character workflow as first-class (bind/retarget/import clips/morph channels).
- [x] Facial/morph animation UI (channels, presets, keying).
- [ ] Shot sequencer (multi-shot in project) + batch export.
- [ ] Optional server/desktop helper for MP4/audio mux and heavy renders.

## 4) Do in external tools (do NOT build as core web features)
- **Blender/Maya/ZBrush/etc.:** sculpting, retopo, UV unwrapping, texture baking, hair/fur authoring, cloth simulation authoring, complex rig creation, facial rig authoring.
- **Simulation baking:** high-quality cloth/hair/fluids/destruction/physics sims; export baked caches/animations to GLB.
- **Final edit/master:** multi-track video editing, sound design/dialogue mix, advanced color grade, subtitles/captions packaging, final codec delivery (DaVinci Resolve/Premiere/FFmpeg pipeline).
- **Photoreal offline rendering:** path-traced/denoised final shots when web real-time quality is insufficient.

## 5) Recommended "build vs import" rule
- Build in web studio: **block, pose, animate, light, frame shots, preview, quick exports**.
- Import from DCC: **hero characters, high-detail environments, groom/cloth sims, baked VFX**.
- Finish in video editor: **sound, cut, pacing, titles, final delivery**.

## 6) Definition of done for "cinematic-ready (web)"
- [ ] Skinned character + morph/facial playback works on imported GLB.
- [x] Camera shots/cuts are timeline-driven and exportable in deterministic frame-accurate MP4/PNG-sequence paths.
- [ ] HDRI/fog/post-FX produce stable visual style with quality tiers.
- [ ] 60s scene exports as PNG sequence without timing drift.
- [ ] Large scene (realistic target set) runs within defined FPS/memory budgets on Low/Medium/High presets.
