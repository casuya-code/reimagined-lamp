# 3D Studio File Format Changelog

## Rules (compatibility)
- Additive changes only.
- Bump `sceneData.version` on structural changes.
- Keep loading older versions (default/merge missing fields).
- Never remove or rename existing fields.
- Never regenerate IDs on load.
- Never persist runtime-only fields (e.g. physics `_vel`).
- Keep unknown data when possible.

## v7 (existing baseline)
- Core scene: joints/keyframes/timeline/camera/props/paint/settings.
- NLA, physics, skin, plugins, cinematic/story/morph/audio, terrain/foliage/water, constraints.

## v8 (current)
- Added `settings.motionBlur`:
  - `{ enabled: boolean; samples: 4|8|16; shutter: number }`
  - default: `{ enabled:false, samples:8, shutter:180 }`

## Additive fields added during Phase 2-6 work (backward-compatible)
- `sceneData.paths?: ScenePath[]` (default `[]`)
- `SceneProp.instanced?: boolean`
- `SceneProp.instances?: PropInstance[]`
- `SceneConstraint.type` includes `"follow-path"` plus optional `pathId/speed/pathOffset/loopMode/alignToTangent/upAxis`
- `sceneData.tracks?: PropertyTrack[]` (default `[]`)
- `sceneData.particles?: ParticleEmitter[]` (default `[]`)
- `sceneData.graph?: { nodes: GraphNode[]; edges: GraphEdge[] }` (default empty graph)
- `settings.environment.timeOfDay?: number` (default `12`)
- `settings.environment.weather?: 'clear'|'rain'|'snow'|'dust'|'fog'` (default `clear`)
- `settings.environment.wind?: number` (default `0.2`)

## Runtime-only (never saved)
- Physics transient velocity `_vel` on props (stripped on save/export/load normalization).

## Additive fields (Phase 6 follow-up)
- `SceneProp.clipName?: string`
- `SceneProp.animationSpeed?: number`
- `SceneProp.animationRemap?: Record<string,string>`
- `sceneData.assets?: AssetRecord[]` (default `[]`)
- `sceneData.agents?: AgentInstance[]` (default `[]`)
- `AgentInstance.pathOffset?: number` (default `0`)

## Additive graph node types (data-compatible)
- Graph node `type` is a string; unknown node types are preserved in data and ignored by evaluator.
- Added node types used by current editor/evaluator include: `ScatterInstances`, `GridInstances`, `DistributeOnPathInstances`, `GridPoints`, `ScatterPoints`, `DistributePointsOnPath`, `TransformPoints`, `JitterPoints`, `RandomScalePoints`, `RandomRotatePoints`, `LinePoints`, `CirclePoints`, `CurveCirclePoints`, `MeshCubePoints`, `MergePoints`, `ResamplePoints`, `InstanceOnPoints`, `AlignPointsToDirection`, `SetPointAttribute`, `OffsetByAttribute`, `SetPropRotation`, `SetPropScale`, `FollowPath`, `Negate`, `Clamp01`, `MultiplyAdd`, `Mix`, `Saw`, `AbsSine`, `Noise1D`, `EaseInOut`, `PingPong`, `Group`, `GroupInput`, `GroupOutput`, `BooleanUnion`, `ExtrudeMesh`, `BevelMesh` (plus existing Phase 5 nodes).
- Mesh/geometry pipeline now includes real in-memory mesh evaluation (`MeshCube`, `MeshPlane`, `MeshToPoints`, `PointsToMesh`, `TransformMesh`, `MeshMerge`, `CurveToMesh`) and mesh ops (`BooleanUnion/Difference/Intersect`, `ExtrudeMesh`, `BevelMesh`) producing mesh + point outputs for instancing.
- Boolean ops use a BSP triangle-clipping solver baseline (union/difference/intersect) with mesh cleanup/dedupe fallback safety.
- Extrude/Bevel support selection modes (`all/index/normal`) via node props; mesh attribute nodes support point/face domains (`SetMeshAttribute/GetMeshAttribute`).
- `Group` nodes evaluate encapsulated subgraphs from additive `graph.groups` definitions (`GroupInput`/`GroupOutput` boundary). Node editor supports Make/Open/Save Group flows (nested group editing) and validation. Unknown node types remain preserved/ignored.
