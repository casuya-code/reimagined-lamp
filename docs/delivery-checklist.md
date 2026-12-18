# 3D Studio Delivery Checklist (Practical)

## Automated checks (this environment)
- [x] `npm --prefix client run typecheck` passes
- [x] `npm run build` passes

## Included in repo
- [x] Demo baseline project: `docs/demo-baseline.3d-studio.json`
- [x] File format changelog: `docs/file-format-changelog.md`
- [x] Additive schema/load defaults preserved (`sceneData.version` remains 8)

## Manual / environment-dependent (not completed here)
- [ ] Record demo videos (30-60s) for required feature areas
- [ ] Frame-accurate export proof on 3 machines (same project/seed/frame settings)
- [ ] Create tagged release commit (`git tag ...`) after final validation
- [ ] Collect/confirm new dependency licenses for packaging note
- [ ] Final visual QA pass (WebGL/WebGPU fallback, motion blur, particles, node graph, agents)

## Notes
- Motion blur is export-only (WebGL accumulation path) with fallback notice for unsupported/WebGPU cases.
- Node graph evaluation is deterministic for same frame/time/inputs; unknown node types are preserved/ignored.
- Runtime-only fields (e.g. physics `_vel`) are not persisted.
