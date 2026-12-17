# Cinematic Gaps Plan (3D Studio)

## Goal
Evolve the current Three.js studio from a **single-scene pose/animation sandbox** into a **web previs / lightweight cinematic scene director**.  
This plan lists what is missing for rich, story-driven scenes and cinematic clips, and what should be built in-app vs. handled in external DCC/video tools.

## Current baseline (already in code)
- **Rig/animation:** rigid pivot humanoid (`client/src/scene3d/figureBuilder.ts`), keyframe timeline with sampling, easing (`linear/easeIn/easeOut/easeInOut/step/bezier`) and quaternion slerp (`client/src/state/appStore.ts`), graph curve viewer (`client/src/components/graphPanel.ts`), simple IK approximation for hand/foot chains.
- **Skinning prototype:** built-in skinned mesh + skeleton helper, weight paint/auto-weights/normalize, bind imported skinned GLB, weight extraction, basic bone-map retarget pose (`client/src/scene3d/skinnedFigure.ts`, studio skin handlers).
- **Scene/look:** OrbitControls camera, basic lights (ambient/key/fill/rim), shadow toggle, grid/platform props, PBR-ish material fields + texture maps/UV transform (`lightingRig.ts`, `environment.ts`, `materials.ts`).
- **Assets:** GLB import as prop (data URL) with clip playback via `AnimationMixer`; GLB scene export (`GLTFLoader`/`GLTFExporter` usage in studio/exporters).
- **Motion systems:** NLA tracks/clips/strips (blend/speed/repeat/mute/solo, bake), simple prop physics (gravity/collision/constraints, bake), paint/stickers on figure parts.
- **Export:** PNG snapshot, WebM `MediaRecorder` capture, JSON scene import/export (`client/src/utils/exporters.ts`).

## 1) Missing for rich, story-driven scenes

### A. Character / rigging / deformation (highest gap)
- [ ] Make a **skinned character rig the primary authored path** (not rigid box pivots).
- [ ] Import rigged GLB characters with skeleton/bone picker, bind pose, and clip playback.
- [ ] Real **IK/FK** system: IK solver (CCD/FABRIK), pole vectors, IK/FK blend, foot/hand locks, floor/contact constraints.
- [ ] Constraint system: parent/aim/look-at/limit/maintain-offset constraints.
- [ ] **Morph targets / blendshapes**: facial expressions, visemes, corrective shapes, per-channel keyframes.
- [ ] Facial controls: jaw/eyes/lids/brows/mouth presets and lip-sync markers.
- [ ] Retargeting workflow: bone map UI, axis/scale conversion, bind-pose calibration, animation clip retarget/bake.
- [ ] Deformation quality: skinning fixes (weight normalization tools, mirror, smoothing), optional dual-quat skinning evaluation.
- [ ] Secondary motion: spring bones (hair/accessories), simple cloth proxy (or baked import).

### B. Environment & look
- [ ] **HDRI/environment lighting** (PMREM) + background/sky controls.
- [ ] **Fog** (linear/exp) and atmospheric depth controls.
- [ ] Terrain system: heightmap/mesh terrain, painting/scatter placement hooks.
- [ ] Water: shader-based water plane (normals/reflection/refraction), shoreline params (not just decorative ribbons).
- [ ] Foliage/props scattering with **InstancedMesh** (grass/trees/rocks), per-instance transforms/colors.
- [ ] Post-processing stack (`EffectComposer`/equivalent): bloom, tone mapping control, color grading/LUT, vignette, FXAA/SMAA/TAA option, optional DOF.
- [ ] Shadow quality controls: resolution, bias, cascade/directional tuning, soft/contact shadow option.
- [ ] Volumetrics-lite: god-ray/fake volumetric sprite/shader options (performance-tiered).
- [ ] Asset loaders: Draco + KTX2/Basis texture support, progress/cancel, error handling.

### C. Motion & movie tools
- [ ] **Camera rig system:** animated camera transform/target, named cameras, camera shake, focal length/FOV, roll.
- [ ] **Shot system / sequencer:** multi-shot timeline, camera cuts, shot markers, per-shot duration/render settings.
- [ ] Editable curves/dopesheet: key selection, move/scale keys, tangent handles for bezier, channel mute/lock.
- [ ] Audio: import audio track, waveform, scrub/play sync, markers; optional basic audio export mux (external ffmpeg step acceptable).
- [ ] Deterministic render export: frame-by-frame capture (PNG sequence) at fixed timestep/FPS, resolution/aspect presets, safe frame guides.
- [ ] Video export upgrade: WebM robust path + optional MP4 via browser encoder when available; progress/cancel.
- [ ] Render passes/output: beauty pass baseline, optional alpha/background override, filename/template.
- [ ] Story metadata: scene notes, shot notes, markers/subtitle cues.

## 2) Browser & performance limits (must address)

### Current risks (evidence)
- **Main-thread load:** animation sampling, NLA blend, physics, weight painting, and full-scene sync run on UI thread (`animationLoop.ts`, `appStore.ts`, studio paint/physics handlers).
- **Memory/payload bloat:** imported GLB/model and textures can be stored as data URLs in state/project JSON; drafts autosave to localStorage (`appStore.ts`, studio import/material handling).
- [ ] **No LOD/instancing:** many meshes/foliage will increase draw calls and CPU overhead.
- **Renderer inconsistency:** WebGPU path does not apply same pixel-ratio/shadow defaults as WebGL fallback (`rendererSetup.ts`).
- **No quality tiers:** no dynamic resolution/pixel ratio, no feature gating by device.
- **Export limits:** WebM recording is real-time (`MediaRecorder`) and codec-dependent; not frame-accurate.

### Performance/robustness work
- [ ] Asset budget system: max texture size, poly/mesh count warnings, file size limits.
- [ ] Replace data-URL asset storage with **binary asset store** (IndexedDB/blob refs) + project manifest references.
- [ ] Add **Draco/KTX2** loaders and compressed textures; generate/use mipmaps appropriately.
- [ ] Instanced rendering for repeated foliage/props; merge static meshes where safe.
- [ ] LOD support (manual LOD levels or distance-based swap) for heavy imported assets.
- [ ] Quality presets: Low/Medium/High (pixel ratio cap, shadows on/off/res, post FX, texture scale, foliage density).
- [ ] Dynamic performance guard: FPS monitor, auto-lower pixel ratio / disable heavy FX.
- [ ] On-demand rendering when scene idle (no continuous render if nothing changes).
- [ ] Worker/off-main-thread: asset decode/parse where possible; move heavy non-render computations to workers.
- [ ] Disposal audit: dispose GPU textures/materials/geometries on replace/unmount; clear image/bitmap refs; verify no leaks.
- [ ] Cap physics/paint cost: fixed timestep budget, max bodies/constraints, brush vertex spatial index.

## 3) Practical roadmap (phased)

### Phase 1 — Foundations (web-studio must-have)
- [ ] Asset pipeline: blob/IndexedDB assets, GLB loader hardening (Draco/KTX2), size limits, dispose audit.
- [ ] Export reliability: PNG sequence frame-stepper, resolution/aspect presets, consistent render-state hiding.
- [ ] Camera shots: named cameras + camera keyframes + cut markers (single scene).
- [ ] Quality tiers: pixel ratio/shadow/post-FX presets + FPS fallback.
- [ ] UX/data safety: project schema versioning/migrations for new features.

### Phase 2 — Cinematic look & animation usability
- [ ] HDRI + fog + tone mapping/color grading + bloom (tiered).
- [ ] Editable graph/dopesheet (bezier tangents, key edit).
- [ ] Better rig controls: constraint-lite + improved IK.
- [ ] Instanced foliage/scatter tool + terrain/water shader blocks.
- [ ] Audio track import/scrub (preview sync).

### Phase 3 — Character/story production bridge
- [ ] Skinned GLB character workflow as first-class (bind/retarget/import clips/morph channels).
- [ ] Facial/morph animation UI.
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
- [ ] Camera shots/cuts are timeline-driven and exportable frame-accurately.
- [ ] HDRI/fog/post-FX produce stable visual style with quality tiers.
- [ ] 60s scene exports as PNG sequence without timing drift.
- [ ] Large scene (realistic target set) runs within defined FPS/memory budgets on Low/Medium/High presets.
