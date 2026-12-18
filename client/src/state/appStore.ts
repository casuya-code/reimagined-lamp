import type { AppState, Keyframe, SceneData, SceneSettings, ToolMode, SceneProp, PropTransform, NlaTrack, NlaClip, NlaStrip, PluginManifest, CollabUser, CameraKeyframe, StoryMarker, SubtitleCue, LipSyncCue, MorphState, JointRotation } from '../types/studio.types';
import { defaultGrade, defaultMorph, defaultMotionBlur, defaultSettings, defaultNla, defaultPhysics, defaultSkin, defaultCollab, defaultTerrain, defaultWater, defaultStory } from '../types/studio.types';
import { deleteDraftRecord, loadDraftRecord, saveDraftRecord } from '../utils/assetStore';
import * as THREE from 'three';

type Listener = (state: Readonly<AppState>) => void;

const STORAGE_KEY = '3d-studio:draft:v4';
const HISTORY_LIMIT = 80;

function defaultState(): AppState {
  return {
    tool: 'orbit',
    selectedJoint: null,
    selectedJoints: [],
    selectedPropId: null,
    playing: false,
    loop: true,
    playbackSpeed: 1,
    currentTime: 0,
    duration: 10,
    rangeStart: 0,
    rangeEnd: 10,
    keyframes: [],
    props: [],
    paint: {},
    inspectorVisible: false,
    timelineVisible: true,
    hierarchyVisible: false,
    scenePanelVisible: false,
    inspectorPosition: { x: 0, y: 0 },
    currentProjectId: null,
    projectTitle: 'Untitled Figure',
    dirty: false,
    lastSavedAt: null,
    lastSavedServerUpdatedAt: null,
    snapEnabled: false,
    snapDegrees: 15,
    settings: defaultSettings(),
    lockedJoints: [],
    poseClipboard: null,
    nla: defaultNla(),
    nlaPanelVisible: false,
    physics: defaultPhysics(),
    physicsPanelVisible: false,
    skin: defaultSkin(),
    weightPaintVisible: false,
    plugins: [],
    pluginPanelVisible: false,
    collab: defaultCollab(),
    collabPanelVisible: false,
    cameraKeyframes: [],
    shots: [],
    activeShotId: null,
    story: defaultStory(),
    morph: defaultMorph(),
    audio: null,
    terrain: defaultTerrain(),
    foliage: [],
    water: defaultWater(),
    constraints: [],
    paths: [],
    tracks: [],
    particles: [],
    graph: { nodes: [], edges: [] },
    assets: [],
    agents: [],
  };
}

const state: AppState = defaultState();
const listeners = new Set<Listener>();

const history: { past: string[]; future: string[] } = { past: [], future: [] };
let suspendHistory = false;

function snapshotState() {
  const s = state;
  return JSON.stringify({
    tool: s.tool,
    selectedJoint: s.selectedJoint,
    selectedJoints: s.selectedJoints,
    selectedPropId: s.selectedPropId,
    playing: false,
    loop: s.loop,
    playbackSpeed: s.playbackSpeed,
    currentTime: s.currentTime,
    duration: s.duration,
    rangeStart: s.rangeStart,
    rangeEnd: s.rangeEnd,
    keyframes: s.keyframes,
    props: s.props,
    paint: s.paint,
    inspectorVisible: s.inspectorVisible,
    timelineVisible: s.timelineVisible,
    hierarchyVisible: s.hierarchyVisible,
    scenePanelVisible: s.scenePanelVisible,
    currentProjectId: s.currentProjectId,
    projectTitle: s.projectTitle,
    dirty: s.dirty,
    lastSavedAt: s.lastSavedAt,
    lastSavedServerUpdatedAt: s.lastSavedServerUpdatedAt,
    snapEnabled: s.snapEnabled,
    snapDegrees: s.snapDegrees,
    settings: s.settings,
    lockedJoints: s.lockedJoints,
    nla: s.nla,
    physics: s.physics,
    cameraKeyframes: s.cameraKeyframes,
    shots: s.shots,
    activeShotId: s.activeShotId,
    story: s.story,
    morph: s.morph,
    audio: s.audio,
    terrain: s.terrain,
    foliage: s.foliage,
    water: s.water,
    constraints: s.constraints,
    paths: s.paths,
    tracks: (s as any).tracks || [],
    particles: (s as any).particles || [],
    graph: (s as any).graph || { nodes: [], edges: [] },
    assets: (s as any).assets || [],
    agents: (s as any).agents || [],
    skin: s.skin,
    plugins: s.plugins,
  });
}

function restoreSnapshot(raw: string) {
  const data = JSON.parse(raw);
  suspendHistory = true;
  Object.assign(state, defaultState(), data, { playing: false });
  suspendHistory = false;
  listeners.forEach((fn) => fn(state));
}

export function pushHistory() {
  if (suspendHistory) return;
  history.past.push(snapshotState());
  if (history.past.length > HISTORY_LIMIT) history.past.shift();
  history.future = [];
}
export function snapshotForHistory() { pushHistory(); }

export function undo() {
  const prev = history.past.pop();
  if (!prev) return false;
  history.future.push(snapshotState());
  restoreSnapshot(prev);
  return true;
}
export function redo() {
  const next = history.future.pop();
  if (!next) return false;
  history.past.push(snapshotState());
  restoreSnapshot(next);
  return true;
}
export function canUndo() { return history.past.length > 0; }
export function canRedo() { return history.future.length > 0; }

export function getState(): Readonly<AppState> { return state; }
export function setState(patch: Partial<AppState>, opts: { history?: boolean } = {}) {
  if (opts.history) pushHistory();
  Object.assign(state, patch);
  listeners.forEach((fn) => fn(state));
}
export function subscribe(fn: Listener) { listeners.add(fn); return () => listeners.delete(fn); }

export function resetStudio() {
  pushHistory();
  Object.assign(state, defaultState(), { keyframes: [], props: [], paint: {} });
  listeners.forEach((fn) => fn(state));
}

export function markSaved(projectId: string, title: string, serverUpdatedAt: string | null = null) {
  state.currentProjectId = projectId;
  state.projectTitle = title;
  state.dirty = false;
  state.lastSavedAt = new Date().toISOString();
  state.lastSavedServerUpdatedAt = serverUpdatedAt;
  listeners.forEach((fn) => fn(state));
}

export function setSelectedJoint(joint: string | null, additive = false) {
  if (!joint) { setState({ selectedJoint: null, selectedJoints: [], selectedPropId: null }); return; }
  if (additive) {
    const set = new Set(state.selectedJoints);
    if (set.has(joint)) set.delete(joint); else set.add(joint);
    const arr = Array.from(set);
    setState({ selectedJoints: arr, selectedJoint: arr[arr.length - 1] ?? null, selectedPropId: null });
  } else {
    setState({ selectedJoint: joint, selectedJoints: [joint], selectedPropId: null });
  }
}

export function setSelectedProp(id: string | null) {
  setState({ selectedPropId: id, selectedJoint: null, selectedJoints: [] });
}

export function setTool(tool: ToolMode) { setState({ tool }); }

function cloneJoints(joints: Keyframe['joints']) {
  const out: Keyframe['joints'] = {};
  for (const [k, v] of Object.entries(joints || {})) out[k] = { ...v };
  return out;
}
function cloneProps(props?: Record<string, PropTransform>) {
  const out: Record<string, PropTransform> = {};
  for (const [k, v] of Object.entries(props || {})) out[k] = { position: [...v.position] as any, rotation: [...v.rotation] as any, scale: [...v.scale] as any };
  return out;
}
function lerp(a: number, b: number, t: number) { return a + (b - a) * t; }
function clampTime(time: number) { return Math.min(state.duration, Math.max(0, Number(time.toFixed(3)))); }
function clamp(v: number, min: number, max: number) { return Math.max(min, Math.min(max, v)); }
function cubicBezier(p1x: number, p1y: number, p2x: number, p2y: number, x: number) {
  // Clamp inputs
  const cx = 3 * p1x;
  const bx = 3 * (p2x - p1x) - cx;
  const ax = 1 - cx - bx;
  const cy = 3 * p1y;
  const by = 3 * (p2y - p1y) - cy;
  const ay = 1 - cy - by;
  const sampleX = (t: number) => ((ax * t + bx) * t + cx) * t;
  const sampleY = (t: number) => ((ay * t + by) * t + cy) * t;
  const sampleDX = (t: number) => (3 * ax * t + 2 * bx) * t + cx;
  // Newton-Raphson
  let t = x;
  for (let i = 0; i < 5; i++) {
    const dx = sampleX(t) - x;
    const d = sampleDX(t);
    if (Math.abs(dx) < 1e-4 || Math.abs(d) < 1e-5) break;
    t -= dx / d;
  }
  t = Math.max(0, Math.min(1, t));
  return sampleY(t);
}

function applyEasing(
  t: number,
  mode: 'linear' | 'easeInOut' | 'easeIn' | 'easeOut' | 'step' | 'bezier' = state.settings.interpolation,
  bezier?: [number, number, number, number]
) {
  if (mode === 'step') return 0;
  if (mode === 'easeInOut') return t * t * (3 - 2 * t);
  if (mode === 'easeIn') return t * t;
  if (mode === 'easeOut') return 1 - (1 - t) * (1 - t);
  if (mode === 'bezier' && bezier) return cubicBezier(bezier[0], bezier[1], bezier[2], bezier[3], t);
  return t; // linear
}

const _qA = new THREE.Quaternion();
const _qB = new THREE.Quaternion();
const _eA = new THREE.Euler();
const _eB = new THREE.Euler();
const _eOut = new THREE.Euler();

function slerpEuler(a: {x:number;y:number;z:number}, b: {x:number;y:number;z:number}, t: number, order: THREE.EulerOrder = 'YXZ') {
  _eA.set(a.x, a.y, a.z, order);
  _eB.set(b.x, b.y, b.z, order);
  _qA.setFromEuler(_eA);
  _qB.setFromEuler(_eB);
  _qA.slerp(_qB, t);
  _eOut.setFromQuaternion(_qA, order);
  return { x: _eOut.x, y: _eOut.y, z: _eOut.z };
}

export function getJointRotation(joint: string): { x: number; y: number; z: number } {
  const exact = state.keyframes.find((k) => Math.abs(k.time - state.currentTime) < 0.001);
  if (exact?.joints[joint]) return { ...exact.joints[joint] };
  return samplePoseAt(state.currentTime)[joint] || { x: 0, y: 0, z: 0 };
}

function samplePoseFromFrames(frames: Keyframe[], time: number): Record<string, { x: number; y: number; z: number }> {
  if (!frames.length) return {};
  const sorted = [...frames].sort((a,b)=>a.time-b.time);
  if (sorted.length === 1) return cloneJoints(sorted[0].joints);
  if (time <= sorted[0].time) return cloneJoints(sorted[0].joints);
  if (time >= sorted[sorted.length - 1].time) return cloneJoints(sorted[sorted.length - 1].joints);
  let a = sorted[0], b = sorted[sorted.length - 1];
  for (let i = 0; i < sorted.length - 1; i++) {
    if (time >= sorted[i].time && time <= sorted[i + 1].time) { a = sorted[i]; b = sorted[i + 1]; break; }
  }
  const span = b.time - a.time;
  const mode = (b.easing || a.easing || state.settings.interpolation) as any;
  const bezier = b.bezier || a.bezier;
  const t = applyEasing(span <= 0 ? 0 : Math.min(1, Math.max(0, (time - a.time) / span)), mode, bezier);
  const names = new Set([...Object.keys(a.joints), ...Object.keys(b.joints)]);
  const out: Record<string, { x: number; y: number; z: number }> = {};
  names.forEach((name) => {
    const from = a.joints[name] || { x: 0, y: 0, z: 0 };
    const to = b.joints[name] || from;
    out[name] = slerpEuler(from, to, t, 'YXZ');
  });
  return out;
}

function blendPoses(base: Record<string, any>, over: Record<string, any>, weight: number) {
  if (weight <= 0) return base;
  if (weight >= 1) return { ...base, ...cloneJoints(over) };
  const names = new Set([...Object.keys(base), ...Object.keys(over)]);
  const out: Record<string, any> = { ...base };
  names.forEach((name) => {
    const from = base[name] || { x:0,y:0,z:0 };
    const to = over[name] || from;
    out[name] = slerpEuler(from, to, weight, 'YXZ');
  });
  return out;
}

export function samplePoseAt(time: number): Record<string, { x: number; y: number; z: number }> {
  const base = samplePoseFromFrames(state.keyframes, time);
  const nla = state.nla;
  if (!nla || !nla.strips.length) return base;
  const hasSolo = nla.tracks.some(t => t.solo);
  const tracks = [...nla.tracks].sort((a,b)=>a.order-b.order).filter(t => !t.muted && (!hasSolo || t.solo));
  let out = base;
  for (const track of tracks) {
    const strips = nla.strips.filter(s => s.trackId === track.id && !s.muted);
    for (const strip of strips) {
      const clip = nla.clips.find(c => c.id === strip.clipId);
      if (!clip) continue;
      const start = strip.start;
      const end = strip.start + strip.length;
      if (time < start || time > end) continue;
      const speed = strip.speed && Number.isFinite(strip.speed) ? strip.speed : 1;
      const clipDur = Math.max(0.001, (clip.end - clip.start));
      let localRaw = (time - start) * speed + strip.offset;
      const repeats = Math.max(1, Math.floor(strip.repeat || 1));
      const maxLen = clipDur * repeats;
      if (localRaw > maxLen) localRaw = maxLen;
      const localT = clip.start + (repeats > 1 ? (localRaw % clipDur) : Math.min(clipDur, localRaw));
      const pose = samplePoseFromFrames(clip.keyframes, Math.min(clip.end, Math.max(clip.start, localT)));
      let w = 1;
      if (strip.blendIn > 0 && time < start + strip.blendIn) w = Math.min(w, (time - start) / strip.blendIn);
      if (strip.blendOut > 0 && time > end - strip.blendOut) w = Math.min(w, (end - time) / strip.blendOut);
      w = Math.max(0, Math.min(1, w));
      out = blendPoses(out, pose, w);
    }
  }
  return out;
}

export function samplePropsAt(time: number): Record<string, PropTransform> {
  const base: Record<string, PropTransform> = {};
  for (const p of state.props) base[p.id] = { position: [...p.transform.position] as any, rotation: [...p.transform.rotation] as any, scale: [...p.transform.scale] as any };
  const frames = state.keyframes;
  if (!frames.length) return base;
  const withProps = frames.filter((k) => k.props && Object.keys(k.props).length > 0);
  if (!withProps.length) return base;
  if (withProps.length === 1 || time <= withProps[0].time) return { ...base, ...cloneProps(withProps[0].props) };
  if (time >= withProps[withProps.length - 1].time) return { ...base, ...cloneProps(withProps[withProps.length - 1].props) };
  let a = withProps[0], b = withProps[withProps.length - 1];
  for (let i = 0; i < withProps.length - 1; i++) { if (time >= withProps[i].time && time <= withProps[i+1].time) { a = withProps[i]; b = withProps[i+1]; break; } }
  const span = b.time - a.time; const mode = (b.easing || a.easing || state.settings.interpolation) as any; const bezier = b.bezier || a.bezier; const t = applyEasing(span <= 0 ? 0 : (time - a.time) / span, mode, bezier);
  const ids = new Set([...Object.keys(a.props || {}), ...Object.keys(b.props || {})]);
  const out = { ...base };
  ids.forEach((id) => {
    const from = (a.props || {})[id] || base[id]; const to = (b.props || {})[id] || from; if (!from || !to) return;
    const rot = slerpEuler({x:from.rotation[0],y:from.rotation[1],z:from.rotation[2]}, {x:to.rotation[0],y:to.rotation[1],z:to.rotation[2]}, t, 'YXZ');
    out[id] = {
      position: [lerp(from.position[0],to.position[0],t), lerp(from.position[1],to.position[1],t), lerp(from.position[2],to.position[2],t)],
      rotation: [rot.x, rot.y, rot.z],
      scale: [lerp(from.scale[0],to.scale[0],t), lerp(from.scale[1],to.scale[1],t), lerp(from.scale[2],to.scale[2],t)],
    };
  });
  return out;
}

export function sampleMorphAt(time: number): Record<string, number> {
  const out: Record<string, number> = { ...state.morph.channels };
  const frames = state.keyframes.filter((k) => k.morph && Object.keys(k.morph).length > 0);
  if (!frames.length) return out;
  const apply = (morph: Record<string, number>) => {
    Object.entries(morph).forEach(([name, value]) => { out[name] = clamp(Number(value) || 0, 0, 1); });
  };
  if (frames.length === 1 || time <= frames[0].time) { apply(frames[0].morph || {}); return out; }
  if (time >= frames[frames.length - 1].time) { apply(frames[frames.length - 1].morph || {}); return out; }
  let a = frames[0], b = frames[frames.length - 1];
  for (let i = 0; i < frames.length - 1; i++) { if (time >= frames[i].time && time <= frames[i + 1].time) { a = frames[i]; b = frames[i + 1]; break; } }
  const span = b.time - a.time;
  const mode = (b.easing || a.easing || state.settings.interpolation) as any;
  const t = applyEasing(span <= 0 ? 0 : (time - a.time) / span, mode, b.bezier || a.bezier);
  const names = new Set([...Object.keys(a.morph || {}), ...Object.keys(b.morph || {})]);
  names.forEach((name) => {
    const from = (a.morph || {})[name] ?? out[name] ?? 0;
    const to = (b.morph || {})[name] ?? from;
    out[name] = mode === 'step' ? from : lerp(from, to, t);
  });
  return out;
}

function ensureKeyframeAt(time: number, next: Keyframe[]) {
  let keyframe = next.find((k) => Math.abs(k.time - time) < 0.001);
  if (!keyframe) {
    keyframe = { id: crypto.randomUUID(), time, joints: { ...samplePoseAt(time) }, props: samplePropsAt(time), morph: { ...sampleMorphAt(time) } };
    next.push(keyframe);
  }
  if (!keyframe.props) keyframe.props = samplePropsAt(time);
  if (!keyframe.morph) keyframe.morph = { ...sampleMorphAt(time) };
  return keyframe;
}

export function setMorphEnabled(enabled: boolean) {
  setState({ morph: { ...state.morph, enabled }, dirty: true });
}
export function setMorphChannel(name: string, value: number, autoKey = false) {
  const v = clamp(Number(value) || 0, 0, 1);
  setState({ morph: { ...state.morph, enabled: true, channels: { ...state.morph.channels, [name]: v } }, dirty: true });
  if (!autoKey) return;
  pushHistory();
  const time = clampTime(state.currentTime);
  const next = state.keyframes.map((k) => ({ ...k, joints: cloneJoints(k.joints), props: cloneProps(k.props), morph: k.morph ? { ...k.morph } : undefined }));
  const keyframe = ensureKeyframeAt(time, next);
  keyframe.morph = { ...(keyframe.morph || {}), [name]: v };
  next.sort((a, b) => a.time - b.time);
  setState({ keyframes: next, dirty: true });
}
export function applyMorphValues(values: Record<string, number>, autoKey = false) {
  const channels = { ...state.morph.channels };
  Object.entries(values).forEach(([name, value]) => { channels[name] = clamp(Number(value) || 0, 0, 1); });
  setState({ morph: { ...state.morph, enabled: true, channels }, dirty: true });
  if (!autoKey) return;
  pushHistory();
  const time = clampTime(state.currentTime);
  const next = state.keyframes.map((k) => ({ ...k, joints: cloneJoints(k.joints), props: cloneProps(k.props), morph: k.morph ? { ...k.morph } : undefined }));
  const keyframe = ensureKeyframeAt(time, next);
  keyframe.morph = { ...(keyframe.morph || {}), ...channels };
  next.sort((a, b) => a.time - b.time);
  setState({ keyframes: next, dirty: true });
}
export function clearMorphChannels() {
  setState({ morph: { ...state.morph, channels: {} }, dirty: true });
}

export function setVisemeMap(viseme: string, target: string) {
  const visemeMap = { ...(state.morph.visemeMap || {}) };
  if (!target) delete visemeMap[viseme]; else visemeMap[viseme] = target;
  setState({ morph: { ...state.morph, visemeMap }, dirty: true });
}

export function clampJointValue(joint: string, axis: 'x' | 'y' | 'z', value: number) {
  if (!state.settings.enforceJointLimits) return clamp(value, -Math.PI, Math.PI);
  const limits = getJointLimits(joint)[axis];
  return clamp(value, limits[0], limits[1]);
}

export function setJointRotation(joint: string, axis: 'x' | 'y' | 'z', value: number, opts: { recordHistory?: boolean; touchDirty?: boolean } = {}) {
  if (opts.recordHistory) pushHistory();
  const time = clampTime(state.currentTime);
  const next = state.keyframes.map((k) => ({ ...k, joints: cloneJoints(k.joints), props: cloneProps(k.props) }));
  let keyframe = next.find((k) => Math.abs(k.time - time) < 0.001);
  if (!keyframe) {
    if (!state.settings.autoKeyEnabled) {
      // No keyframe at current time and auto-key is off: create an implicit keyframe only when none exist at all.
      // Otherwise, require explicit keyframing to avoid accidental edits.
      if (next.length > 0) return;
    }
    keyframe = { id: crypto.randomUUID(), time, joints: { ...samplePoseAt(time) }, props: samplePropsAt(time) };
    next.push(keyframe);
  }
  if (!keyframe.props) keyframe.props = samplePropsAt(time);
  const targets = (state.selectedJoints.length > 1 && state.selectedJoints.includes(joint) ? state.selectedJoints : [joint]).filter((n) => !state.lockedJoints.includes(n));
  if (!targets.length) return;
  for (const name of targets) {
    const existing = keyframe.joints[name] || samplePoseAt(time)[name] || { x: 0, y: 0, z: 0 };
    keyframe.joints[name] = { ...existing, [axis]: clampJointValue(name, axis, value) };
  }
  setState({ keyframes: next.sort((a, b) => a.time - b.time), selectedJoint: joint, selectedJoints: state.selectedJoints.length ? state.selectedJoints : [joint], dirty: opts.touchDirty ?? true });
}

export function setJointRotationAtKeyframe(keyframeId: string, joint: string, axis: 'x' | 'y' | 'z', value: number, opts: { recordHistory?: boolean } = {}) {
  const next = state.keyframes.map((k) => ({ ...k, joints: cloneJoints(k.joints), props: cloneProps(k.props) }));
  const keyframe = next.find((k) => k.id === keyframeId);
  if (!keyframe) return;
  if (opts.recordHistory !== false) pushHistory();
  const existing = keyframe.joints[joint] || samplePoseAt(keyframe.time)[joint] || { x: 0, y: 0, z: 0 };
  keyframe.joints[joint] = { ...existing, [axis]: clampJointValue(joint, axis, value) };
  setState({ keyframes: next.sort((a,b)=>a.time-b.time), dirty: true, currentTime: keyframe.time });
}

export function setKeyframeEasing(keyframeId: string, easing: 'linear' | 'easeInOut' | 'easeIn' | 'easeOut' | 'step' | 'bezier' | '', bezier?: [number,number,number,number]) {
  const next = state.keyframes.map((k) => ({ ...k, joints: cloneJoints(k.joints), props: cloneProps(k.props) }));
  const keyframe = next.find((k) => k.id === keyframeId);
  if (!keyframe) return;
  pushHistory();
  if (!easing) { delete keyframe.easing; delete keyframe.bezier; }
  else { keyframe.easing = easing; if (easing === 'bezier') keyframe.bezier = bezier || keyframe.bezier || [0.25,0.1,0.25,1]; else delete keyframe.bezier; }
  setState({ keyframes: next.sort((a,b)=>a.time-b.time), dirty: true });
}

export function moveKeyframe(keyframeId: string, newTime: number, opts: { recordHistory?: boolean } = {}) {
  const next = state.keyframes.map((k) => ({ ...k, joints: cloneJoints(k.joints), props: cloneProps(k.props) }));
  const kf = next.find((k) => k.id === keyframeId);
  if (!kf) return;
  if (opts.recordHistory !== false) pushHistory();
  kf.time = clampTime(newTime);
  setState({ keyframes: next.sort((a,b)=>a.time-b.time), dirty: true, currentTime: kf.time });
}

export function setKeyframeJointValue(keyframeId: string, joint: string, axis: 'x'|'y'|'z', value: number, opts: { recordHistory?: boolean } = {}) {
  const next = state.keyframes.map((k) => ({ ...k, joints: cloneJoints(k.joints), props: cloneProps(k.props) }));
  const kf = next.find((k) => k.id === keyframeId);
  if (!kf) return;
  if (opts.recordHistory !== false) pushHistory();
  if (!kf.joints[joint]) kf.joints[joint] = { x: 0, y: 0, z: 0 };
  kf.joints[joint][axis] = value;
  setState({ keyframes: next.sort((a,b)=>a.time-b.time), dirty: true });
}



export function captureKeyframe(time = state.currentTime) {
  pushHistory();
  const t = clampTime(time);
  const next = state.keyframes.map((k) => ({ ...k, joints: cloneJoints(k.joints), props: cloneProps(k.props) }));
  const pose = samplePoseAt(t);
  const props = samplePropsAt(t);
  const existing = next.find((k) => Math.abs(k.time - t) < 0.001);
  if (existing) { existing.joints = pose; existing.props = props; existing.time = t; }
  else next.push({ id: crypto.randomUUID(), time: t, joints: pose, props });
  setState({ keyframes: next.sort((a, b) => a.time - b.time), dirty: true, currentTime: t });
}

export function bakePoseKeyframe(joints: Record<string, JointRotation>, time = state.currentTime) {
  pushHistory();
  const t = clampTime(time);
  const next = state.keyframes.map((k) => ({ ...k, joints: cloneJoints(k.joints), props: cloneProps(k.props), morph: k.morph ? { ...k.morph } : undefined }));
  const props = samplePropsAt(t);
  const morph = sampleMorphAt(t);
  const existing = next.find((k) => Math.abs(k.time - t) < 0.001);
  if (existing) { existing.joints = cloneJoints(joints); existing.props = props; existing.morph = morph; existing.time = t; }
  else next.push({ id: crypto.randomUUID(), time: t, joints: cloneJoints(joints), props, morph });
  setState({ keyframes: next.sort((a, b) => a.time - b.time), dirty: true, currentTime: t });
}

export function resetPoseAtCurrentTime() {
  pushHistory();
  const t = clampTime(state.currentTime);
  const next = state.keyframes.map((k) => ({ ...k, joints: cloneJoints(k.joints), props: cloneProps(k.props) }));
  const existing = next.find((k) => Math.abs(k.time - t) < 0.001);
  if (existing) { existing.joints = {}; }
  else next.push({ id: crypto.randomUUID(), time: t, joints: {}, props: samplePropsAt(t) });
  setState({ keyframes: next.sort((a,b)=>a.time-b.time), dirty: true });
}

export function copyPose() {
  setState({ poseClipboard: cloneJoints(samplePoseAt(state.currentTime)) });
}

export function pastePose() {
  if (!state.poseClipboard) return false;
  pushHistory();
  const t = clampTime(state.currentTime);
  const next = state.keyframes.map((k) => ({ ...k, joints: cloneJoints(k.joints), props: cloneProps(k.props) }));
  const existing = next.find((k) => Math.abs(k.time - t) < 0.001);
  if (existing) existing.joints = cloneJoints(state.poseClipboard);
  else next.push({ id: crypto.randomUUID(), time: t, joints: cloneJoints(state.poseClipboard), props: samplePropsAt(t) });
  setState({ keyframes: next.sort((a,b)=>a.time-b.time), dirty: true });
  return true;
}

export function toggleJointLock(joint: string) {
  const set = new Set(state.lockedJoints);
  if (set.has(joint)) set.delete(joint); else set.add(joint);
  setState({ lockedJoints: Array.from(set) });
}

export function mirrorPoseAtCurrentTime() {
  pushHistory();
  const t = clampTime(state.currentTime);
  const pose = samplePoseAt(t);
  const mirrorMap: Record<string, string> = {
    shoulderL: 'shoulderR', upperArmL: 'upperArmR', forearmL: 'forearmR', handL: 'handR',
    shoulderR: 'shoulderL', upperArmR: 'upperArmL', forearmR: 'forearmL', handR: 'handL',
    thighL: 'thighR', shinL: 'shinR', footL: 'footR',
    thighR: 'thighL', shinR: 'shinL', footR: 'footL',
  };
  const mirrored: Record<string, { x: number; y: number; z: number }> = {};
  for (const [name, rot] of Object.entries(pose)) {
    const target = mirrorMap[name] || name;
    const sign = mirrorMap[name] ? -1 : 1;
    mirrored[target] = { x: rot.x, y: rot.y * sign, z: rot.z * sign };
  }
  const next = state.keyframes.map((k) => ({ ...k, joints: cloneJoints(k.joints), props: cloneProps(k.props) }));
  const existing = next.find((k) => Math.abs(k.time - t) < 0.001);
  if (existing) existing.joints = mirrored;
  else next.push({ id: crypto.randomUUID(), time: t, joints: mirrored, props: samplePropsAt(t) });
  setState({ keyframes: next.sort((a,b)=>a.time-b.time), dirty: true });
}

export function deleteKeyframeAt(time: number) { pushHistory(); setState({ keyframes: state.keyframes.filter((k) => Math.abs(k.time - time) > 0.001), dirty: true }); }
export function deleteKeyframeById(id: string) { pushHistory(); setState({ keyframes: state.keyframes.filter((k) => k.id !== id), dirty: true }); }
export function clearAllKeyframes() { pushHistory(); setState({ keyframes: [], dirty: true, currentTime: 0 }); }

export function duplicateCurrentKeyframe(offset = 0.25) {
  const s = state;
  const src = s.keyframes.find((k) => Math.abs(k.time - s.currentTime) < 0.01);
  if (!src) return false;
  pushHistory();
  const t = clampTime(src.time + offset);
  const next = s.keyframes.filter((k) => Math.abs(k.time - t) > 0.001).map((k) => ({ ...k, joints: cloneJoints(k.joints), props: cloneProps(k.props) }));
  next.push({ ...src, id: crypto.randomUUID(), time: t, joints: cloneJoints(src.joints), props: cloneProps(src.props), easing: src.easing, bezier: src.bezier ? [...src.bezier] as any : undefined });
  setState({ keyframes: next.sort((a,b)=>a.time-b.time), currentTime: t, dirty: true });
  return true;
}

export function offsetAllKeyframes(delta: number) {
  if (!state.keyframes.length || !Number.isFinite(delta) || delta === 0) return;
  pushHistory();
  const duration = state.duration;
  const keyframes = state.keyframes
    .map((k) => ({ ...k, time: clampTime(Math.min(duration, Math.max(0, k.time + delta))), joints: cloneJoints(k.joints), props: cloneProps(k.props) }))
    .sort((a,b)=>a.time-b.time);
  // merge collisions by keeping last
  const merged: Keyframe[] = [];
  for (const k of keyframes) {
    const last = merged[merged.length - 1];
    if (last && Math.abs(last.time - k.time) < 0.001) merged[merged.length - 1] = k; else merged.push(k);
  }
  setState({ keyframes: merged, dirty: true, currentTime: clampTime(state.currentTime + delta) });
}
export function moveKeyframeById(id: string, toTime: number) {
  const next = state.keyframes.map((k) => ({ ...k, joints: cloneJoints(k.joints), props: cloneProps(k.props) }));
  const idx = next.findIndex((k) => k.id === id);
  if (idx < 0) return;
  pushHistory();
  const target = clampTime(toTime);
  const movingId = next[idx].id;
  const filtered = next.filter((k, i) => i === idx || Math.abs(k.time - target) > 0.001);
  const moving = filtered.find((k) => k.id === movingId);
  if (!moving) return;
  moving.time = target;
  setState({ keyframes: filtered.sort((a, b) => a.time - b.time), dirty: true, currentTime: target });
}

export function nudgeCurrentTime(delta: number) { setState({ currentTime: clampTime(state.currentTime + delta) }); }

export function nudgeJointRotation(joint: string, axis: 'x' | 'y' | 'z', delta: number, opts: { recordHistory?: boolean } = {}) {
  if (opts.recordHistory) pushHistory();
  const time = clampTime(state.currentTime);
  const next = state.keyframes.map((k) => ({ ...k, joints: cloneJoints(k.joints), props: cloneProps(k.props) }));
  let keyframe = next.find((k) => Math.abs(k.time - time) < 0.001);
  if (!keyframe) {
    if (!state.settings.autoKeyEnabled && next.length > 0) { setState({ keyframes: next.sort((a,b)=>a.time-b.time), dirty: true, currentTime: clampTime(state.currentTime) }); return; }
    keyframe = { id: crypto.randomUUID(), time, joints: { ...samplePoseAt(time) }, props: samplePropsAt(time) };
    next.push(keyframe);
  }
  const targets = state.selectedJoints.length > 0 ? state.selectedJoints.filter((n) => n === joint) : [joint].filter((n) => !state.lockedJoints.includes(n));
  if (!targets.length) return;
  const snap = state.snapEnabled ? (state.snapDegrees * Math.PI) / 180 : 0;
  for (const name of targets) {
    const existing = keyframe.joints[name] || samplePoseAt(time)[name] || { x: 0, y: 0, z: 0 };
    const current = existing[axis] || 0;
    keyframe.joints[name] = { ...existing, [axis]: Math.round((current + delta) / snap) * snap };
  }
  setState({ keyframes: next.sort((a,b)=>a.time-b.time), dirty: true, currentTime: clampTime(state.currentTime), selectedJoint: joint, selectedJoints: state.selectedJoints.length ? state.selectedJoints : [joint] });
}

export function ikSolve(joint: string, target: [number, number, number], steps: number = 8) {
  // Cyclic Coordinate Descent inverse kinematics for limb chains
  const chains: Record<string, string[]> = {
    handL: ['shoulderL', 'upperArmL', 'forearmL'],
    handR: ['shoulderR', 'upperArmR', 'forearmR'],
    footL: ['thighL', 'shinL'],
    footR: ['thighR', 'shinR'],
  };
  const chain = chains[joint];
  if (!chain) return false;

  const time = clampTime(state.currentTime);
  let keyframe = state.keyframes.find((k) => Math.abs(k.time - time) < 0.01);
  if (!keyframe) {
    if (!state.settings.autoKeyEnabled && state.keyframes.length > 0) return false;
    keyframe = { id: crypto.randomUUID(), time, joints: { ...samplePoseAt(time) }, props: samplePropsAt(time) };
    state.keyframes.push(keyframe);
    setState({ keyframes: [...state.keyframes], dirty: true, currentTime: time });
  }
  pushHistory();

  // get current poses
  const poses: Record<string, { x: number; y: number; z: number }> = {};
  chain.forEach((j) => { poses[j] = keyframe.joints[j] || { x: 0, y: 0, z: 0 }; });

  // end effector is the last joint in chain; we want to move it toward target
  const endEffector = chain[chain.length - 1];

  // iterative CCD: for each segment from tip to root, rotate to face target
  for (let iter = 0; iter < steps; iter++) {
    for (let i = chain.length - 1; i >= 0; i--) {
      const currentJoint = chain[i];
      // compute vector from current joint to target
      const tx = target[0] - poses[currentJoint].x;
      const ty = target[1] - poses[currentJoint].y;
      const tz = target[2] - poses[currentJoint].z;
      // compute current joint's rotation
      const currentRot = poses[currentJoint];
      // compute angle needed
      const distance = Math.sqrt(tx * tx + ty * ty + tz * tz);
      if (distance < 0.001) continue;

      // rotate in XZ plane for y-axis, YZ plane for x-axis, XY plane for z-axis
      // simple approach: aim the joint at the target
      let newX = currentRot.x;
      let newY = currentRot.y;
      let newZ = currentRot.z;

      // For simplicity, aim the joint at the target point
      // Compute angle in the plane perpendicular to the joint axis
      const angle = Math.atan2(tx, tz); // angle in XZ plane from current joint to target
      newY = angle;
      // Also adjust X and Z based on the target position
      const dist = Math.sqrt(tx * tx + ty * ty + tz * tz);
      if (dist > 0.001) {
        newX += Math.cos(angle) * (dist / 2);
        newZ += Math.sin(angle) * (dist / 2);
      }

      poses[currentJoint] = { x: newX, y: newY, z: newZ };
    }
  }

  // write back to keyframe
  chain.forEach((j) => { keyframe.joints[j] = poses[j]; });
  setState({ keyframes: [...state.keyframes], dirty: true, currentTime: time });
  return true;
}
export function setDuration(duration: number) {
  pushHistory();
  const next = Math.max(1, Math.min(120, duration));
  const keyframes = state.keyframes.map((k) => ({ ...k, time: Math.min(next, k.time), joints: cloneJoints(k.joints), props: cloneProps(k.props) })).sort((a, b) => a.time - b.time);
  setState({ duration: next, currentTime: Math.min(state.currentTime, next), keyframes, dirty: true, rangeStart: Math.min(state.rangeStart, next), rangeEnd: Math.min(next, state.rangeEnd || next) });
}

export function updateSettings(patch: Partial<SceneSettings>) {
  const next: SceneSettings = {
    ...state.settings, ...patch,
    figure: { ...state.settings.figure, ...(patch.figure || {}) },
    lights: {
      ambient: { ...state.settings.lights.ambient, ...(patch.lights?.ambient || {}) },
      key: { ...state.settings.lights.key, ...(patch.lights?.key || {}) },
      fill: { ...state.settings.lights.fill, ...(patch.lights?.fill || {}) },
      rim: { ...state.settings.lights.rim, ...(patch.lights?.rim || {}) },
    },
    fog: { ...state.settings.fog, ...(patch.fog || {}) },
    post: { ...state.settings.post, ...(patch.post || {}) },
    environment: { ...state.settings.environment, ...(patch.environment || {}) },
  };
  setState({ settings: next, dirty: true });
}

// ---------- Props / scene objects ----------
export function addProp(kind: SceneProp['kind'] = 'box') {
  pushHistory();
  const id = crypto.randomUUID();
  const n = state.props.filter((p) => p.kind === kind).length + 1;
  const prop: SceneProp = {
    id,
    name: `${kind}-${n}`,
    kind,
    color: '#7c6cff',
    transform: { position: [n * 0.6, 0.5, 0], rotation: [0, 0, 0], scale: [1, 1, 1] },
  };
  setState({ props: [...state.props, prop], selectedPropId: id, selectedJoint: null, selectedJoints: [], dirty: true });
}
export function removeProp(id: string) {
  pushHistory();
  setState({ props: state.props.filter((p) => p.id !== id), selectedPropId: state.selectedPropId === id ? null : state.selectedPropId, dirty: true });
}
export function duplicateProp(id: string) {
  const src = state.props.find((p) => p.id === id);
  if (!src) return;
  pushHistory();
  const copy: SceneProp = { ...src, id: crypto.randomUUID(), name: `${src.name}-copy`, transform: { position: [src.transform.position[0] + 0.4, src.transform.position[1], src.transform.position[2] + 0.4], rotation: [...src.transform.rotation] as any, scale: [...src.transform.scale] as any } };
  setState({ props: [...state.props, copy], selectedPropId: copy.id, selectedJoint: null, selectedJoints: [], dirty: true });
}
export function updateProp(id: string, patch: Partial<Pick<SceneProp, 'name' | 'color' | 'transform' | 'clipName' | 'animationSpeed' | 'animationRemap'>>) {
  const props = state.props.map((p) => p.id === id ? { ...p, ...patch, transform: patch.transform ? { ...p.transform, ...patch.transform } : p.transform } : p);
  setState({ props, dirty: true });
}
export function setPropTransform(id: string, transform: Partial<PropTransform>, opts: { recordHistory?: boolean } = {}) {
  if (opts.recordHistory) pushHistory();
  const prop = state.props.find((p) => p.id === id);
  if (!prop) return;
  const merged: PropTransform = {
    position: transform.position ?? prop.transform.position,
    rotation: transform.rotation ?? prop.transform.rotation,
    scale: transform.scale ?? prop.transform.scale,
  };
  const props = state.props.map((p) => p.id === id ? { ...p, transform: merged } : p);
  const next = state.keyframes.map((k) => ({ ...k, joints: cloneJoints(k.joints), props: cloneProps(k.props) }));
  const t = clampTime(state.currentTime);
  let keyframe = next.find((k) => Math.abs(k.time - t) < 0.001);
  if (!keyframe) {
    if (!state.settings.autoKeyEnabled && next.length > 0) { setState({ props, dirty: true, selectedPropId: id, selectedJoint: null, selectedJoints: [] }); return; }
    keyframe = { id: crypto.randomUUID(), time: t, joints: { ...samplePoseAt(t) }, props: samplePropsAt(t) };
    next.push(keyframe);
  }
  if (!keyframe.props) keyframe.props = samplePropsAt(t);
  keyframe.props![id] = { position: [...merged.position] as any, rotation: [...merged.rotation] as any, scale: [...merged.scale] as any };
  setState({ props, keyframes: next.sort((a,b)=>a.time-b.time), dirty: true, selectedPropId: id, selectedJoint: null, selectedJoints: [] });
}

export function getJointLimits(joint: string): { x: [number,number]; y:[number,number]; z:[number,number] } {
  const limits: Record<string, any> = {
    hips: { x:[-0.6,0.6], y:[-1.2,1.2], z:[-0.6,0.6] },
    spine: { x:[-0.8,0.8], y:[-0.8,0.8], z:[-0.6,0.6] },
    neck: { x:[-0.7,0.7], y:[-1.0,1.0], z:[-0.5,0.5] },
    head: { x:[-0.8,0.8], y:[-1.2,1.2], z:[-0.6,0.6] },
    upperArmL: { x:[-2.2,2.2], y:[-2.2,2.2], z:[-2.2,1.0] },
    upperArmR: { x:[-2.2,2.2], y:[-2.2,2.2], z:[-1.0,2.2] },
    forearmL: { x:[-2.2,0.2], y:[-1.5,1.5], z:[-0.5,0.5] },
    forearmR: { x:[-2.2,0.2], y:[-1.5,1.5], z:[-0.5,0.5] },
    thighL: { x:[-1.8,1.2], y:[-1.0,1.0], z:[-1.0,0.5] },
    thighR: { x:[-1.8,1.2], y:[-1.0,1.0], z:[-0.5,1.0] },
    shinL: { x:[-0.1,2.2], y:[-0.4,0.4], z:[-0.2,0.2] },
    shinR: { x:[-0.1,2.2], y:[-0.4,0.4], z:[-0.2,0.2] },
  };
  return limits[joint] || { x:[-Math.PI,Math.PI], y:[-Math.PI,Math.PI], z:[-Math.PI,Math.PI] };
}

// Simple IK approximation for limb end effectors.
export function applyIkDrag(joint: string, dx: number, dy: number) {
  const chains: Record<string, string[]> = {
    handL: ['shoulderL', 'upperArmL', 'forearmL'],
    handR: ['shoulderR', 'upperArmR', 'forearmR'],
    footL: ['thighL', 'shinL'],
    footR: ['thighR', 'shinR'],
  };
  const chain = chains[joint];
  if (!chain) return false;
  const time = clampTime(state.currentTime);
  const next = state.keyframes.map((k) => ({ ...k, joints: cloneJoints(k.joints), props: cloneProps(k.props) }));
  let keyframe = next.find((k) => Math.abs(k.time - time) < 0.001);
  if (!keyframe) {
    if (!state.settings.autoKeyEnabled && next.length > 0) return false;
    keyframe = { id: crypto.randomUUID(), time, joints: { ...samplePoseAt(time) }, props: samplePropsAt(time) };
    next.push(keyframe);
  }
  for (let i = 0; i < chain.length; i++) {
    const j = chain[i];
    const w = (i + 1) / chain.length;
    const existing = keyframe.joints[j] || samplePoseAt(time)[j] || { x: 0, y: 0, z: 0 };
    keyframe.joints[j] = {
      ...existing,
      x: clampJointValue(j, 'x', existing.x + dy * 0.008 * w),
      y: clampJointValue(j, 'y', existing.y + dx * 0.008 * w),
    };
  }
  setState({ keyframes: next.sort((a,b)=>a.time-b.time), dirty: true, selectedJoint: joint, selectedJoints: [joint], selectedPropId: null });
  return true;
}


function clonePaint(paint: Record<string, { strokes: any[]; stickers: any[] }>) {
  const out: typeof paint = {};
  for (const [k, v] of Object.entries(paint || {})) {
    out[k] = { strokes: (v.strokes || []).map((s:any) => ({ ...s, points: (s.points||[]).map((pt:any)=>[pt[0],pt[1]]) })), stickers: (v.stickers||[]).map((st:any)=>({ ...st })) };
  }
  return out;
}

export function getPartPaint(joint: string) {
  return state.paint[joint] || { strokes: [], stickers: [] };
}

export function addPaintStroke(joint: string, stroke: { points: [number,number][]; color: string; size: number }) {
  const paint = clonePaint(state.paint);
  const part = paint[joint] || { strokes: [], stickers: [] };
  part.strokes = [...part.strokes, stroke];
  paint[joint] = part;
  setState({ paint, dirty: true });
}

export function addPaintSticker(joint: string, sticker: { text: string; x: number; y: number; size: number; rotation: number }) {
  pushHistory();
  const paint = clonePaint(state.paint);
  const part = paint[joint] || { strokes: [], stickers: [] };
  part.stickers = [...part.stickers, { id: crypto.randomUUID(), ...sticker }];
  paint[joint] = part;
  setState({ paint, dirty: true });
}

export function removePaintSticker(joint: string, stickerId: string) {
  pushHistory();
  const paint = clonePaint(state.paint);
  const part = paint[joint] || { strokes: [], stickers: [] };
  part.stickers = part.stickers.filter((s:any) => s.id !== stickerId);
  paint[joint] = part;
  setState({ paint, dirty: true });
}

export function clearPartPaint(joint: string) {
  pushHistory();
  const paint = clonePaint(state.paint);
  paint[joint] = { strokes: [], stickers: [] };
  setState({ paint, dirty: true });
}

export function undoLastPaintStroke(joint: string) {
  const paint = clonePaint(state.paint);
  const part = paint[joint];
  if (!part || part.strokes.length === 0) return false;
  pushHistory();
  part.strokes = part.strokes.slice(0, -1);
  paint[joint] = part;
  setState({ paint, dirty: true });
  return true;
}

export function toSceneData(camera?: { position: [number, number, number]; target: [number, number, number] }): SceneData {
  return {
    version: 8,
    joints: {},
    keyframes: state.keyframes,
    timeline: { duration: state.duration, currentTime: state.currentTime, playing: state.playing, loop: state.loop, playbackSpeed: state.playbackSpeed },
    meta: { title: state.projectTitle, exportedAt: new Date().toISOString() },
    camera,
    cameraKeyframes: state.cameraKeyframes,
    shots: state.shots,
    story: state.story,
    morph: state.morph,
    audio: state.audio,
    terrain: state.terrain,
    foliage: state.foliage,
    water: state.water,
    constraints: state.constraints,
    paths: state.paths,
    tracks: (state as any).tracks || [],
    particles: (state as any).particles || [],
    graph: (state as any).graph || { nodes: [], edges: [] },
    assets: (state as any).assets || [],
    agents: (state as any).agents || [],
    settings: state.settings,
    selectedJoint: state.selectedJoint,
    props: state.props.map((p: any) => { const c = { ...p }; delete c._vel; return c; }),
    selectedPropId: state.selectedPropId,
    paint: state.paint,
    nla: state.nla,
    physics: state.physics,
    skin: state.skin,
    plugins: state.plugins,
  };
}

export function loadSceneData(data: SceneData, projectId: string | null = null, title?: string, serverUpdatedAt: string | null = null) {
  const keyframes = Array.isArray(data.keyframes)
    ? data.keyframes.map((k) => ({ ...k, joints: cloneJoints(k.joints || {}), props: cloneProps(k.props || {}), morph: k.morph ? { ...k.morph } : undefined })).sort((a, b) => a.time - b.time)
    : [];
  suspendHistory = true;
  Object.assign(state, defaultState(), {
    keyframes,
    duration: data.timeline?.duration || 10,
    currentTime: Math.min(data.timeline?.currentTime || 0, data.timeline?.duration || 10),
    rangeStart: 0,
    rangeEnd: data.timeline?.duration || 10,
    playing: false,
    loop: data.timeline?.loop ?? true,
    playbackSpeed: data.timeline?.playbackSpeed ?? 1,
    selectedJoint: data.selectedJoint ?? null,
    selectedJoints: data.selectedJoint ? [data.selectedJoint] : [],
    selectedPropId: data.selectedPropId ?? null,
    props: Array.isArray(data.props) ? data.props.map((p: any) => { const c = { ...(p || {}) }; delete c._vel; return c; }) : [],
    paint: data.paint && typeof data.paint === 'object' ? data.paint : {},
    currentProjectId: projectId,
    projectTitle: title || data.meta?.title || 'Untitled Figure',
    dirty: false,
    lastSavedAt: projectId ? new Date().toISOString() : null,
    lastSavedServerUpdatedAt: serverUpdatedAt,
    settings: data.settings ? {
      ...defaultSettings(),
      ...data.settings,
      figure: { ...defaultSettings().figure, ...(data.settings.figure || {}) },
      lights: { ...defaultSettings().lights, ...(data.settings.lights || {}) },
      fog: { ...defaultSettings().fog, ...((data.settings as any).fog || {}) },
      post: { ...defaultSettings().post, ...((data.settings as any).post || {}) },
      grade: { ...defaultGrade(), ...((data.settings as any).grade || {}) },
      environment: { ...defaultSettings().environment, ...((data.settings as any).environment || {}) },
      motionBlur: { ...defaultMotionBlur(), ...((data.settings as any).motionBlur || {}) },
      shadowMapSize: (data.settings as any).shadowMapSize ?? defaultSettings().shadowMapSize,
      shadowBias: (data.settings as any).shadowBias ?? defaultSettings().shadowBias,
      snapFigureToTerrain: (data.settings as any).snapFigureToTerrain ?? defaultSettings().snapFigureToTerrain,
      safeFramesEnabled: (data.settings as any).safeFramesEnabled ?? defaultSettings().safeFramesEnabled,
      renderAspect: (data.settings as any).renderAspect ?? defaultSettings().renderAspect,
      exportPreset: (data.settings as any).exportPreset ?? defaultSettings().exportPreset,
      exportWidth: (data.settings as any).exportWidth ?? defaultSettings().exportWidth,
      exportHeight: (data.settings as any).exportHeight ?? defaultSettings().exportHeight,
    } : defaultSettings(),
    nla: data.nla ? { ...defaultNla(), ...data.nla } : defaultNla(),
    physics: data.physics ? { ...defaultPhysics(), ...data.physics } : defaultPhysics(),
    skin: data.skin ? { ...defaultSkin(), ...data.skin } : defaultSkin(),
    plugins: Array.isArray(data.plugins) ? data.plugins : [],
    cameraKeyframes: Array.isArray((data as any).cameraKeyframes) ? (data as any).cameraKeyframes : [],
    shots: Array.isArray((data as any).shots) ? (data as any).shots : [],
    activeShotId: null,
    story: (data as any).story ? {
      sceneNotes: String((data as any).story.sceneNotes || ''),
      markers: Array.isArray((data as any).story.markers) ? (data as any).story.markers : [],
      cues: Array.isArray((data as any).story.cues) ? (data as any).story.cues : [],
      lipsync: Array.isArray((data as any).story.lipsync) ? (data as any).story.lipsync : [],
    } : defaultStory(),
    morph: (data as any).morph ? {
      enabled: (data as any).morph.enabled !== false,
      channels: (data as any).morph.channels && typeof (data as any).morph.channels === 'object' ? { ...(data as any).morph.channels } : {},
      visemeMap: (data as any).morph.visemeMap && typeof (data as any).morph.visemeMap === 'object' ? { ...(data as any).morph.visemeMap } : {},
    } : defaultMorph(),
    audio: (data as any).audio || null,
    terrain: (data as any).terrain ? { ...defaultTerrain(), ...(data as any).terrain } : defaultTerrain(),
    foliage: Array.isArray((data as any).foliage) ? (data as any).foliage : [],
    water: (data as any).water ? { ...defaultWater(), ...(data as any).water } : defaultWater(),
    constraints: Array.isArray((data as any).constraints) ? (data as any).constraints : [],
    paths: Array.isArray((data as any).paths) ? (data as any).paths : [],
    tracks: Array.isArray((data as any).tracks) ? (data as any).tracks : [],
    particles: Array.isArray((data as any).particles) ? (data as any).particles : [],
    graph: (data as any).graph && typeof (data as any).graph === 'object' ? { nodes: Array.isArray((data as any).graph.nodes)?(data as any).graph.nodes:[], edges: Array.isArray((data as any).graph.edges)?(data as any).graph.edges:[] } : { nodes: [], edges: [] },
    assets: Array.isArray((data as any).assets) ? (data as any).assets : [],
    agents: Array.isArray((data as any).agents) ? (data as any).agents : [],
  });
  suspendHistory = false;
  history.past = [];
  history.future = [];
  listeners.forEach((fn) => fn(state));
  return data.camera;
}

// ---------- Generic property tracks (Phase 3 foundation) ----------
export function listPropertyTracks() { return (state as any).tracks || []; }
export function upsertPropertyTrack(target: string, property: string) {
  const tracks = ((state as any).tracks || []) as any[];
  let t = tracks.find((x) => x.target === target && x.property === property);
  if (!t) {
    t = { id: crypto.randomUUID(), target, property, keys: [] };
    setState({ ...( { tracks: [...tracks, t] } as any), dirty: true });
  }
  return t;
}
export function setPropertyTrackKey(target: string, property: string, time = state.currentTime, value = 0) {
  pushHistory();
  const tracks = (((state as any).tracks || []) as any[]).map((t) => ({ ...t, keys: [...(t.keys||[])] }));
  let track = tracks.find((t) => t.target === target && t.property === property);
  if (!track) { track = { id: crypto.randomUUID(), target, property, keys: [] }; tracks.push(track); }
  const tt = clampTime(time);
  const existing = track.keys.find((k: any) => Math.abs(k.time - tt) < 0.001);
  if (existing) { existing.time = tt; existing.value = value; }
  else track.keys.push({ id: crypto.randomUUID(), time: tt, value });
  track.keys.sort((a:any,b:any)=>a.time-b.time);
  setState({ ...( { tracks } as any), dirty: true });
}
export function removePropertyTrackKey(trackId: string, keyId: string) {
  pushHistory();
  const tracks = (((state as any).tracks || []) as any[]).map((t) => ({ ...t, keys: [...(t.keys||[])] }));
  const track = tracks.find((t) => t.id === trackId);
  if (!track) return;
  track.keys = track.keys.filter((k:any) => k.id !== keyId);
  setState({ ...( { tracks } as any), dirty: true });
}
export function movePropertyTrackKey(trackId: string, keyId: string, time: number, value?: number) {
  pushHistory();
  const tracks = (((state as any).tracks || []) as any[]).map((t) => ({ ...t, keys: [...(t.keys||[]).map((k:any)=>({ ...k }))] }));
  const track = tracks.find((t) => t.id === trackId);
  if (!track) return;
  const key = track.keys.find((k:any) => k.id === keyId);
  if (!key) return;
  key.time = clampTime(time);
  if (value != null && Number.isFinite(value)) key.value = value;
  track.keys.sort((a:any,b:any)=>a.time-b.time);
  setState({ ...( { tracks } as any), dirty: true });
}
export function removePropertyTrack(trackId: string) {
  pushHistory();
  const tracks = (((state as any).tracks || []) as any[]).filter((t:any)=>t.id !== trackId);
  setState({ ...( { tracks } as any), dirty: true });
}
export function setPropertyTrackKeyEasing(trackId: string, keyId: string, easing: any, bezier?: [number,number,number,number]) {
  pushHistory();
  const tracks = (((state as any).tracks || []) as any[]).map((t) => ({ ...t, keys: [...(t.keys||[]).map((k:any)=>({ ...k }))] }));
  const track = tracks.find((t) => t.id === trackId);
  const key = track?.keys.find((k:any) => k.id === keyId);
  if (!track || !key) return;
  if (!easing) { delete key.easing; delete key.bezier; }
  else { key.easing = easing; if (easing === 'bezier') key.bezier = bezier || key.bezier || [0.25,0.1,0.25,1]; else delete key.bezier; }
  setState({ ...( { tracks } as any), dirty: true });
}
export function samplePropertyTrackValue(target: string, property: string, time = state.currentTime): number | null {
  const track = (((state as any).tracks || []) as any[]).find((t) => t.target === target && t.property === property);
  if (!track || !track.keys?.length) return null;
  const keys = [...track.keys].sort((a:any,b:any)=>a.time-b.time);
  if (time <= keys[0].time) return Number(keys[0].value);
  if (time >= keys[keys.length-1].time) return Number(keys[keys.length-1].value);
  let a = keys[0], b = keys[keys.length-1];
  for (let i=0;i<keys.length-1;i++){ if (time>=keys[i].time && time<=keys[i+1].time){ a=keys[i]; b=keys[i+1]; break; } }
  const span = b.time-a.time;
  const t = span<=0 ? 0 : (time-a.time)/span;
  const tt = applyEasing(t, (b.easing || a.easing || state.settings.interpolation) as any, b.bezier || a.bezier);
  if ((b.easing || a.easing) === 'step') return Number(a.value);
  return lerp(Number(a.value), Number(b.value), tt);
}
export function addParticleEmitter(preset: 'sparks'|'dust'|'pour'|'smoke'|'fire'|'splash' = 'sparks') {
  pushHistory();
  const selectedProp = state.selectedPropId;
  const base = {
    id: crypto.randomUUID(),
    name: preset[0].toUpperCase() + preset.slice(1),
    enabled: true,
    preset,
    seed: Math.floor(Math.random()*100000),
    rate: preset === 'sparks' ? 120 : preset === 'dust' ? 40 : preset === 'pour' ? 90 : preset === 'smoke' ? 35 : preset === 'fire' ? 80 : 140,
    burst: preset === 'splash' ? 40 : 0,
    lifetime: preset === 'sparks' ? 0.7 : preset === 'dust' ? 2.5 : preset === 'pour' ? 1.4 : preset === 'smoke' ? 3.2 : preset === 'fire' ? 0.9 : 1.1,
    speed: preset === 'sparks' ? 3 : preset === 'dust' ? 0.6 : preset === 'pour' ? 1.8 : preset === 'smoke' ? 0.7 : preset === 'fire' ? 1.6 : 2.4,
    spread: preset === 'sparks' ? 0.5 : preset === 'dust' ? 1.2 : preset === 'pour' ? 0.35 : preset === 'smoke' ? 0.8 : preset === 'fire' ? 0.45 : 0.9,
    gravity: (preset === 'dust' ? [0,-0.2,0] : preset === 'smoke' ? [0,0.35,0] : preset === 'fire' ? [0,0.8,0] : [0,-4.5,0]) as [number,number,number],
    drag: preset === 'dust' ? 0.15 : preset === 'smoke' ? 0.25 : 0.05,
    size: preset === 'sparks' ? 0.04 : preset === 'dust' ? 0.08 : preset === 'pour' ? 0.05 : preset === 'smoke' ? 0.18 : preset === 'fire' ? 0.09 : 0.05,
    color: preset === 'sparks' ? '#ffcc66' : preset === 'dust' ? '#cbb89a' : preset === 'pour' ? '#7ec8ff' : preset === 'smoke' ? '#9a9a9a' : preset === 'fire' ? '#ff7a2f' : '#8fd3ff',
    opacity: preset === 'dust' ? 0.35 : preset === 'smoke' ? 0.28 : preset === 'fire' ? 0.75 : 0.9,
    position: [0,1,0] as [number,number,number],
    direction: [0,1,0] as [number,number,number],
    parentPropId: selectedProp || null,
    worldSpace: true,
    startTime: 0,
    endTime: Math.max(1, state.duration),
  };
  setState({ ...( { particles: [ ...(((state as any).particles)||[]), base ] } as any), dirty: true });
  return base.id;
}
export function updateParticleEmitter(id: string, patch: any) {
  const list = (((state as any).particles)||[]) as any[];
  setState({ ...( { particles: list.map(p => p.id === id ? { ...p, ...patch } : p) } as any), dirty: true });
}
export function removeParticleEmitter(id: string) {
  pushHistory();
  const list = (((state as any).particles)||[]) as any[];
  setState({ ...( { particles: list.filter(p => p.id !== id) } as any), dirty: true });
}
export function clearParticleEmitters() {
  pushHistory();
  setState({ ...( { particles: [] } as any), dirty: true });
}

export function addGraphNode(type: string, props: Record<string, any> = {}) {
  pushHistory();
  const graph = ((state as any).graph || { nodes: [], edges: [] });
  const node = { id: crypto.randomUUID(), type, props, x: 40 + graph.nodes.length * 30, y: 40 + graph.nodes.length * 20 };
  setState({ ...( { graph: { ...graph, nodes: [...graph.nodes, node] } } as any), dirty: true });
  return node.id;
}
export function removeGraphNode(id: string) {
  pushHistory();
  const graph = ((state as any).graph || { nodes: [], edges: [] });
  setState({ ...( { graph: { nodes: graph.nodes.filter((n:any)=>n.id!==id), edges: graph.edges.filter((e:any)=>e.fromNode!==id && e.toNode!==id) } } as any), dirty: true });
}
export function addGraphEdge(fromNode: string, fromPort: string, toNode: string, toPort: string) {
  pushHistory();
  const graph = ((state as any).graph || { nodes: [], edges: [] });
  if (graph.edges.some((e:any)=>e.fromNode===fromNode && e.fromPort===fromPort && e.toNode===toNode && e.toPort===toPort)) return;
  const edge = { id: crypto.randomUUID(), fromNode, fromPort, toNode, toPort };
  setState({ ...( { graph: { ...graph, edges: [...graph.edges, edge] } } as any), dirty: true });
}
export function removeGraphEdge(id: string) {
  pushHistory();
  const graph = ((state as any).graph || { nodes: [], edges: [] });
  setState({ ...( { graph: { ...graph, edges: (graph.edges||[]).filter((e:any)=>e.id!==id) } } as any), dirty: true });
}
export function updateGraphNode(id: string, patch: any, opts: { history?: boolean } = {}) {
  if (opts.history) pushHistory();
  const graph = ((state as any).graph || { nodes: [], edges: [] });
  setState({ ...( { graph: { ...graph, nodes: graph.nodes.map((n:any)=> n.id===id ? { ...n, ...patch, props: { ...(n.props||{}), ...(patch.props||{}) } } : n) } } as any), dirty: true });
}
export function clearGraph() { pushHistory(); setState({ ...( { graph: { nodes: [], edges: [] } } as any), dirty: true }); }

export function addAssetRecord(record: any) {
  pushHistory();
  const assets = (((state as any).assets)||[]) as any[];
  setState({ ...( { assets: [...assets, { id: crypto.randomUUID(), ...record }] } as any), dirty: true });
}
export function removeAssetRecord(id: string) {
  pushHistory();
  const assets = (((state as any).assets)||[]) as any[];
  setState({ ...( { assets: assets.filter((a:any)=>a.id!==id) } as any), dirty: true });
}
export function updateAssetRecord(id: string, patch: any) {
  const assets = (((state as any).assets)||[]) as any[];
  setState({ ...( { assets: assets.map((a:any)=>a.id===id?{...a,...patch}:a) } as any), dirty: true });
}
export function addAgentInstance(agent: any) {
  pushHistory();
  const agents = (((state as any).agents)||[]) as any[];
  const next = { id: crypto.randomUUID(), name: agent.name || 'Agent', behavior: agent.behavior || 'idle', enabled: true, speed: 1, seed: Math.floor(Math.random()*100000), ...agent };
  setState({ ...( { agents: [...agents, next] } as any), dirty: true });
  return next.id;
}
export function updateAgentInstance(id: string, patch: any) {
  const agents = (((state as any).agents)||[]) as any[];
  setState({ ...( { agents: agents.map((a:any)=>a.id===id?{...a,...patch}:a) } as any), dirty: true });
}
export function removeAgentInstance(id: string) {
  pushHistory();
  const agents = (((state as any).agents)||[]) as any[];
  setState({ ...( { agents: agents.filter((a:any)=>a.id!==id) } as any), dirty: true });
}

export function listTrackTargets() {
  const targets: { id: string; label: string }[] = [
    { id: 'light.key', label: 'Key Light' },
    { id: 'light.fill', label: 'Fill Light' },
    { id: 'light.rim', label: 'Rim Light' },
    { id: 'material.figure', label: 'Figure Material' },
    { id: 'camera', label: 'Camera' },
  ];
  for (const p of state.props) targets.push({ id: `prop:${p.id}`, label: `Prop: ${p.name}` });
  return targets;
}

// ---------- Camera keyframes / shots / audio ----------
export function upsertCameraKeyframe(time = state.currentTime, camera?: { position: [number,number,number]; target: [number,number,number]; fov?: number; roll?: number; shake?: number }) {
  pushHistory();
  const t = clampTime(time);
  const next = state.cameraKeyframes.map(k => ({ ...k, position: [...k.position] as [number,number,number], target: [...k.target] as [number,number,number] }));
  const existing = next.find(k => Math.abs(k.time - t) < 0.001);
  const base = camera || sampleCameraAt(t) || { position: [4,3,7] as [number,number,number], target: [0,1.4,0] as [number,number,number], fov: 45 };
  if (existing) {
    existing.position = [...base.position] as [number,number,number];
    existing.target = [...base.target] as [number,number,number];
    existing.fov = base.fov ?? existing.fov;
    existing.roll = base.roll ?? existing.roll;
    existing.shake = base.shake ?? existing.shake;
  } else {
    next.push({ id: crypto.randomUUID(), time: t, position: [...base.position] as [number,number,number], target: [...base.target] as [number,number,number], fov: base.fov ?? 45, roll: base.roll, shake: base.shake });
  }
  next.sort((a,b)=>a.time-b.time);
  setState({ cameraKeyframes: next, dirty: true });
}

export function updateCameraKeyframe(id: string, patch: Partial<Pick<CameraKeyframe, 'time'|'fov'|'roll'|'shake'|'easing'|'bezier'>>) {
  pushHistory();
  const next = state.cameraKeyframes.map(k => k.id === id ? { ...k, ...patch, time: patch.time != null ? clampTime(patch.time) : k.time } : k);
  next.sort((a,b)=>a.time-b.time);
  setState({ cameraKeyframes: next, dirty: true });
}
export function removeCameraKeyframe(id: string) {
  pushHistory();
  setState({ cameraKeyframes: state.cameraKeyframes.filter(k => k.id !== id), dirty: true });
}
export function sampleCameraAt(time: number): { position: [number,number,number]; target: [number,number,number]; fov: number; roll: number; shake: number } | null {
  const frames = [...state.cameraKeyframes].sort((a,b)=>a.time-b.time);
  const pick = (f: CameraKeyframe) => ({ position: [...f.position] as [number,number,number], target: [...f.target] as [number,number,number], fov: f.fov ?? 45, roll: f.roll ?? 0, shake: f.shake ?? 0 });
  if (!frames.length) return null;
  if (frames.length === 1 || time <= frames[0].time) return pick(frames[0]);
  if (time >= frames[frames.length-1].time) return pick(frames[frames.length-1]);
  let a = frames[0], b = frames[frames.length-1];
  for (let i=0;i<frames.length-1;i++){ if (time>=frames[i].time && time<=frames[i+1].time){ a=frames[i]; b=frames[i+1]; break; } }
  const span = b.time-a.time;
  const t = applyEasing(span<=0?0:(time-a.time)/span, (b.easing||a.easing||state.settings.interpolation) as any, b.bezier||a.bezier);
  const lerp3 = (A:number[],B:number[]) => [lerp(A[0],B[0],t), lerp(A[1],B[1],t), lerp(A[2],B[2],t)] as [number,number,number];
  return { position: lerp3(a.position,b.position), target: lerp3(a.target,b.target), fov: lerp(a.fov ?? 45, b.fov ?? 45, t), roll: lerp(a.roll ?? 0, b.roll ?? 0, t), shake: lerp(a.shake ?? 0, b.shake ?? 0, t) };
}
export function addShot(name?: string) {
  pushHistory();
  const shot = { id: crypto.randomUUID(), name: name || `Shot ${state.shots.length + 1}`, cameraTime: state.currentTime, duration: Math.max(1, state.duration - state.currentTime) };
  setState({ shots: [...state.shots, shot], activeShotId: shot.id, dirty: true });
}
export function removeShot(id: string) {
  pushHistory();
  const shots = state.shots.filter(s => s.id !== id);
  setState({ shots, activeShotId: state.activeShotId === id ? (shots[0]?.id ?? null) : state.activeShotId, dirty: true });
}
export function setActiveShot(id: string | null) { setState({ activeShotId: id }); }
export function setShotNotes(id: string, notes: string) {
  setState({ shots: state.shots.map(s => s.id === id ? { ...s, notes } : s), dirty: true });
}

export function setSceneNotes(notes: string) { setState({ story: { ...state.story, sceneNotes: notes }, dirty: true }); }
export function addStoryMarker(marker: Omit<StoryMarker, 'id'>) {
  setState({ story: { ...state.story, markers: [...state.story.markers, { id: crypto.randomUUID(), ...marker }].sort((a,b)=>a.time-b.time) }, dirty: true });
}
export function updateStoryMarker(id: string, patch: Partial<Omit<StoryMarker, 'id'>>) {
  const markers = state.story.markers.map(m => m.id === id ? { ...m, ...patch } : m).sort((a,b)=>a.time-b.time);
  setState({ story: { ...state.story, markers }, dirty: true });
}
export function removeStoryMarker(id: string) {
  setState({ story: { ...state.story, markers: state.story.markers.filter(m => m.id !== id) }, dirty: true });
}
export function addSubtitleCue(cue: Omit<SubtitleCue, 'id'>) {
  setState({ story: { ...state.story, cues: [...state.story.cues, { id: crypto.randomUUID(), ...cue }].sort((a,b)=>a.start-b.start) }, dirty: true });
}
export function updateSubtitleCue(id: string, patch: Partial<Omit<SubtitleCue, 'id'>>) {
  const cues = state.story.cues.map(c => c.id === id ? { ...c, ...patch } : c).sort((a,b)=>a.start-b.start);
  setState({ story: { ...state.story, cues }, dirty: true });
}
export function removeSubtitleCue(id: string) {
  setState({ story: { ...state.story, cues: state.story.cues.filter(c => c.id !== id) }, dirty: true });
}

export function addLipSyncCue(cue: Omit<LipSyncCue, 'id'>) {
  setState({ story: { ...state.story, lipsync: [...(state.story.lipsync || []), { id: crypto.randomUUID(), ...cue }].sort((a,b)=>a.time-b.time) }, dirty: true });
}
export function updateLipSyncCue(id: string, patch: Partial<Omit<LipSyncCue, 'id'>>) {
  const lipsync = (state.story.lipsync || []).map(c => c.id === id ? { ...c, ...patch } : c).sort((a,b)=>a.time-b.time);
  setState({ story: { ...state.story, lipsync }, dirty: true });
}
export function removeLipSyncCue(id: string) {
  setState({ story: { ...state.story, lipsync: (state.story.lipsync || []).filter(c => c.id !== id) }, dirty: true });
}

export function autoGenerateLipSyncFromCues() {
  const cues = [...(state.story.cues || [])].sort((a,b)=>a.start-b.start);
  if (!cues.length) return 0;
  const mapChar = (ch: string): LipSyncCue['viseme'] => {
    if ('bmp'.includes(ch)) return 'm';
    if ('fv'.includes(ch)) return 'fv';
    if ('o'.includes(ch)) return 'oh';
    if ('uwq'.includes(ch)) return 'ou';
    if ('aei'.includes(ch)) return 'aa';
    if ('yj'.includes(ch)) return 'ee';
    if ('ltnrdszcxkg'.includes(ch)) return 'l';
    return 'rest';
  };
  const isVowel = (ch: string) => 'aeiouy'.includes(ch);
  const out: LipSyncCue[] = [];
  for (const cue of cues) {
    const words = (cue.text || '').toLowerCase().replace(/[^a-z\s']/g, '').trim().split(/\s+/).filter(Boolean);
    const duration = Math.max(0.2, (cue.end - cue.start));
    if (!words.length) continue;
    // Weight by word length for more natural pacing.
    const weights = words.map((w) => Math.max(1, w.replace(/[^a-z]/g, '').length));
    const total = weights.reduce((a,b)=>a+b,0) || 1;
    let cursor = cue.start;
    words.forEach((word, wi) => {
      const letters = word.replace(/[^a-z]/g, '').split('');
      const wordDur = duration * (weights[wi] / total);
      const step = wordDur / Math.max(1, letters.length);
      letters.forEach((ch, i) => {
        const viseme = mapChar(ch);
        const t = cursor + i * step;
        if (viseme === 'rest') return;
        // Emphasize vowels and word starts slightly.
        const intensity = Math.min(1, (isVowel(ch) ? 0.9 : 0.65) + (i === 0 ? 0.08 : 0));
        const hold = Math.max(0.06, step * (isVowel(ch) ? 0.95 : 0.75));
        out.push({ id: crypto.randomUUID(), time: +t.toFixed(3), viseme, intensity: +intensity.toFixed(2), hold: +hold.toFixed(3) });
      });
      cursor += wordDur;
      // small rest between words (only if there is space)
      if (wi < words.length - 1) {
        const restT = Math.min(cue.end - 0.04, cursor - Math.min(0.04, step * 0.3));
        out.push({ id: crypto.randomUUID(), time: +Math.max(cue.start, restT).toFixed(3), viseme: 'rest', intensity: 0, hold: 0.05 });
      }
    });
  }
  pushHistory();
  setState({ story: { ...state.story, lipsync: out.sort((a,b)=>a.time-b.time) }, dirty: true });
  return out.length;
}

export function setAudio(audio: AppState['audio']) { pushHistory(); setState({ audio, dirty: true }); }

export function setTerrain(patch: Partial<AppState['terrain']>) { setState({ terrain: { ...state.terrain, ...patch }, dirty: true }); }
export function setTerrainData(terrain: AppState['terrain']) { setState({ terrain, dirty: true }); }
export function setFoliage(foliage: AppState['foliage']) { setState({ foliage, dirty: true }); }
export function setWater(patch: Partial<AppState['water']>) { setState({ water: { ...state.water, ...patch }, dirty: true }); }

export function addConstraint(constraint: Omit<import('../types/studio.types').SceneConstraint, 'id'>) {
  pushHistory();
  setState({ constraints: [...(state.constraints || []), { id: crypto.randomUUID(), ...constraint }], dirty: true });
}
export function removeConstraint(id: string) {
  pushHistory();
  setState({ constraints: (state.constraints || []).filter((c) => c.id !== id), dirty: true });
}
export function updateConstraint(id: string, patch: Partial<import('../types/studio.types').SceneConstraint>) {
  setState({ constraints: (state.constraints || []).map((c) => c.id === id ? { ...c, ...patch } : c), dirty: true });
}

export function addPath(name = 'Path') {
  pushHistory();
  const id = crypto.randomUUID();
  const path = { id, name, closed: false, visible: true, points: [[-2, 0.5, 0], [0, 0.5, 2], [2, 0.5, 0], [0, 0.5, -2]] as [number,number,number][] };
  setState({ paths: [...(state.paths || []), path], dirty: true });
  return id;
}
export function updatePath(id: string, patch: Partial<import('../types/studio.types').ScenePath>) {
  setState({ paths: (state.paths || []).map((p) => p.id === id ? { ...p, ...patch } : p), dirty: true });
}
export function removePath(id: string) {
  pushHistory();
  setState({ paths: (state.paths || []).filter((p) => p.id !== id), constraints: (state.constraints || []).filter((c) => c.pathId !== id), dirty: true });
}
export function addPathPoint(pathId: string, point: [number,number,number]) {
  const p = (state.paths || []).find(x => x.id === pathId);
  if (!p) return;
  pushHistory();
  updatePath(pathId, { points: [...p.points, point] });
}
export function updatePathPoint(pathId: string, index: number, point: [number,number,number]) {
  const p = (state.paths || []).find(x => x.id === pathId);
  if (!p || !p.points[index]) return;
  const points = p.points.map((pt, i) => i === index ? point : pt) as [number,number,number][];
  setState({ paths: (state.paths || []).map((x) => x.id === pathId ? { ...x, points } : x), dirty: true });
}
export function removePathPoint(pathId: string, index: number) {
  const p = (state.paths || []).find(x => x.id === pathId);
  if (!p || p.points.length <= 2) return;
  pushHistory();
  setState({ paths: (state.paths || []).map((x) => x.id === pathId ? { ...x, points: x.points.filter((_,i)=>i!==index) as [number,number,number][] } : x), dirty: true });
}

export function setPropInstances(propId: string, instances: any[], instanced = true) {
  const prop = state.props.find(p => p.id === propId);
  if (!prop) return;
  setState({ props: state.props.map(p => p.id === propId ? ({ ...p, instanced, instances } as any) : p), dirty: true });
}

export function makePropInstancedGrid(propId: string, nx = 10, ny = 1, nz = 1, spacing = 1.2) {
  const prop = state.props.find(p => p.id === propId);
  if (!prop) return;
  pushHistory();
  const instances: any[] = [];
  for (let x = 0; x < nx; x++) for (let y = 0; y < ny; y++) for (let z = 0; z < nz; z++) {
    instances.push({
      id: crypto.randomUUID(),
      position: [x * spacing, y * spacing, z * spacing],
      rotation: [0,0,0],
      scale: [1,1,1],
      visible: true,
    });
  }
  setState({ props: state.props.map(p => p.id === propId ? ({ ...p, instanced: true, instances } as any) : p), dirty: true });
}
export function scatterPropRandom(propId: string, count = 20, radius = 6, seed = 1) {
  const prop = state.props.find(p => p.id === propId);
  if (!prop) return;
  pushHistory();
  const rnd = (i:number) => { const x = Math.sin(i*12.9898 + seed*78.233) * 43758.5453; return x - Math.floor(x); };
  const instances: any[] = [];
  for (let i=0;i<count;i++) {
    const a = rnd(i)*Math.PI*2; const r = Math.sqrt(rnd(i+1000))*radius;
    instances.push({ id: crypto.randomUUID(), position:[Math.cos(a)*r, 0, Math.sin(a)*r], rotation:[0, rnd(i+2000)*Math.PI*2, 0], scale:[1,1,1], visible:true });
  }
  setState({ props: state.props.map(p => p.id === propId ? ({ ...p, instanced: true, instances } as any) : p), dirty: true });
}

export function distributePropAlongPath(propId: string, pathId: string, count = 20) {
  const prop = state.props.find(p => p.id === propId);
  const path = (state.paths || []).find(p => p.id === pathId);
  if (!prop || !path || path.points.length < 2) return;
  pushHistory();
  const instances: any[] = [];
  for (let i = 0; i < count; i++) {
    const t = count <= 1 ? 0 : i / (count - 1);
    instances.push({ id: crypto.randomUUID(), position: [0,0,0], rotation: [0,0,0], scale: [1,1,1], visible: true, pathT: t });
  }
  // store as normal grid positions for now; runtime path-follow distributes via constraint. Use static placement along path here.
  // compute points on the curve
  // simple linear-ish sample based on index
  const pts = path.points;
  const total = Math.max(1, count - 1);
  for (let i = 0; i < count; i++) {
    const u = i / total;
    const idx = u * (pts.length - 1);
    const i0 = Math.floor(idx); const i1 = Math.min(pts.length - 1, i0 + 1); const f = idx - i0;
    const a = pts[i0], b = pts[i1];
    instances[i].position = [a[0]+(b[0]-a[0])*f, a[1]+(b[1]-a[1])*f, a[2]+(b[2]-a[2])*f];
  }
  setState({ props: state.props.map(p => p.id === propId ? ({ ...p, instanced: true, instances } as any) : p), dirty: true });
}
export function addFoliageSystem(kind: 'grass'|'tree'|'rock', billboard = false) {
  pushHistory();
  const id = crypto.randomUUID();
  const preset = kind === 'grass'
    ? { count: 300, radius: 8, scaleMin: 0.6, scaleMax: 1.2 }
    : kind === 'tree'
    ? { count: 40, radius: 9, scaleMin: 0.7, scaleMax: 1.4 }
    : { count: 80, radius: 8, scaleMin: 0.4, scaleMax: 1.1 };
  setState({ foliage: [...state.foliage, { id, kind, seed: Math.floor(Math.random()*100000), billboard: billboard && kind !== 'rock', ...preset }], dirty: true });
}
export function removeFoliageSystem(id: string) { pushHistory(); setState({ foliage: state.foliage.filter(f => f.id !== id), dirty: true }); }

export async function saveDraft(camera?: { position: [number, number, number]; target: [number, number, number] }) {
  const payload = { projectId: state.currentProjectId, title: state.projectTitle, sceneData: toSceneData(camera), savedAt: new Date().toISOString(), serverUpdatedAt: state.lastSavedServerUpdatedAt };
  try {
    await saveDraftRecord(STORAGE_KEY, payload);
    try { localStorage.removeItem(STORAGE_KEY); } catch {}
  } catch {
    // Fallback for environments where IndexedDB is unavailable.
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(payload)); } catch {}
  }
}
export async function loadDraft(): Promise<{ projectId: string | null; title: string; sceneData: SceneData; serverUpdatedAt?: string | null } | null> {
  try {
    const idb = await loadDraftRecord<{ projectId: string | null; title: string; sceneData: SceneData; serverUpdatedAt?: string | null }>(STORAGE_KEY);
    if (idb) return idb;
  } catch {}
  try { const raw = localStorage.getItem(STORAGE_KEY); return raw ? JSON.parse(raw) : null; } catch { return null; }
}
export async function clearDraft() {
  try { await deleteDraftRecord(STORAGE_KEY); } catch {}
  try { localStorage.removeItem(STORAGE_KEY); } catch {}
}

const POSES_KEY = '3d-studio:poses:v1';
export type NamedPose = { name: string; joints: Record<string, { x: number; y: number; z: number }>; savedAt: string };
export function listNamedPoses(): NamedPose[] {
  try { return JSON.parse(localStorage.getItem(POSES_KEY) || '[]'); } catch { return []; }
}
export function saveNamedPose(name: string) {
  const trimmed = name.trim(); if (!trimmed) return;
  const poses = listNamedPoses().filter((p) => p.name !== trimmed);
  poses.unshift({ name: trimmed, joints: cloneJoints(samplePoseAt(state.currentTime)), savedAt: new Date().toISOString() });
  localStorage.setItem(POSES_KEY, JSON.stringify(poses.slice(0, 30)));
}
export function applyNamedPose(name: string) {
  const pose = listNamedPoses().find((p) => p.name === name);
  if (!pose) return false;
  pushHistory();
  const t = clampTime(state.currentTime);
  const next = state.keyframes.map((k) => ({ ...k, joints: cloneJoints(k.joints), props: cloneProps(k.props) }));
  const existing = next.find((k) => Math.abs(k.time - t) < 0.001);
  if (existing) existing.joints = cloneJoints(pose.joints);
  else next.push({ id: crypto.randomUUID(), time: t, joints: cloneJoints(pose.joints), props: samplePropsAt(t) });
  setState({ keyframes: next.sort((a,b)=>a.time-b.time), dirty: true });
  return true;
}
export function deleteNamedPose(name: string) {
  const poses = listNamedPoses().filter((p) => p.name !== name);
  localStorage.setItem(POSES_KEY, JSON.stringify(poses));
}

// ---------- NLA ----------
export function nlaAddTrack(name = 'Track') {
  pushHistory();
  const track: NlaTrack = { id: crypto.randomUUID(), name: name + ' ' + (state.nla.tracks.length + 1), muted: false, solo: false, order: state.nla.tracks.length };
  setState({ nla: { ...state.nla, tracks: [...state.nla.tracks, track] }, dirty: true });
}
export function nlaRemoveTrack(trackId: string) {
  pushHistory();
  setState({ nla: { ...state.nla, tracks: state.nla.tracks.filter(t => t.id !== trackId), strips: state.nla.strips.filter(s => s.trackId !== trackId) }, dirty: true });
}
export function nlaToggleTrackMute(trackId: string) {
  setState({ nla: { ...state.nla, tracks: state.nla.tracks.map(t => t.id === trackId ? { ...t, muted: !t.muted } : t) }, dirty: true });
}
export function nlaToggleTrackSolo(trackId: string) {
  setState({ nla: { ...state.nla, tracks: state.nla.tracks.map(t => t.id === trackId ? { ...t, solo: !t.solo } : t) }, dirty: true });
}
export function nlaMoveTrack(trackId: string, dir: -1 | 1) {
  const tracks = [...state.nla.tracks].sort((a,b)=>a.order-b.order);
  const idx = tracks.findIndex(t=>t.id===trackId);
  const j = idx + dir;
  if (idx < 0 || j < 0 || j >= tracks.length) return;
  const tmp = tracks[idx].order; tracks[idx].order = tracks[j].order; tracks[j].order = tmp;
  pushHistory();
  setState({ nla: { ...state.nla, tracks: [...tracks].sort((a,b)=>a.order-b.order) }, dirty: true });
}
export function nlaCreateClipFromRange(name: string, start: number, end: number) {
  pushHistory();
  const s = Math.max(0, Math.min(start, end));
  const e = Math.max(s + 0.001, Math.max(start, end));
  const kfs = state.keyframes.filter(k => k.time >= s - 0.001 && k.time <= e + 0.001).map(k => ({ ...k, id: crypto.randomUUID(), time: +(k.time - s).toFixed(3), joints: cloneJoints(k.joints), props: cloneProps(k.props) }));
  const clip: NlaClip = { id: crypto.randomUUID(), name: name || ('Clip ' + (state.nla.clips.length + 1)), start: 0, end: +(e - s).toFixed(3), keyframes: kfs.length ? kfs : [{ id: crypto.randomUUID(), time: 0, joints: cloneJoints(samplePoseAt(s)), props: samplePropsAt(s) }] };
  setState({ nla: { ...state.nla, clips: [...state.nla.clips, clip], activeClipId: clip.id }, dirty: true });
  return clip.id;
}
export function nlaDeleteClip(clipId: string) {
  pushHistory();
  setState({ nla: { ...state.nla, clips: state.nla.clips.filter(c => c.id !== clipId), strips: state.nla.strips.filter(s => s.clipId !== clipId), activeClipId: state.nla.activeClipId === clipId ? null : state.nla.activeClipId }, dirty: true });
}
export function nlaAddStrip(clipId: string, trackId?: string, startAt?: number) {
  const clip = state.nla.clips.find(c => c.id === clipId);
  if (!clip) return;
  pushHistory();
  const track = trackId || state.nla.tracks[0]?.id;
  if (!track) return;
  const strip: NlaStrip = { id: crypto.randomUUID(), clipId, trackId: track, start: startAt ?? state.currentTime, length: Math.max(0.1, clip.end - clip.start), offset: 0, blendIn: 0.1, blendOut: 0.1, muted: false, speed: 1 };
  setState({ nla: { ...state.nla, strips: [...state.nla.strips, strip] }, dirty: true });
}
export function nlaUpdateStrip(stripId: string, patch: Partial<NlaStrip>) {
  pushHistory();
  setState({ nla: { ...state.nla, strips: state.nla.strips.map(s => s.id === stripId ? { ...s, ...patch } : s) }, dirty: true });
}
export function nlaRenameClip(clipId: string, name: string) {
  pushHistory();
  setState({ nla: { ...state.nla, clips: state.nla.clips.map(c => c.id === clipId ? { ...c, name } : c) }, dirty: true });
}
export function nlaDuplicateStrip(stripId: string) {
  const src = state.nla.strips.find(s => s.id === stripId);
  if (!src) return;
  pushHistory();
  const copy = { ...src, id: crypto.randomUUID(), start: src.start + 0.1 };
  setState({ nla: { ...state.nla, strips: [...state.nla.strips, copy] }, dirty: true });
}
export function nlaDeleteStrip(stripId: string) {
  pushHistory();
  setState({ nla: { ...state.nla, strips: state.nla.strips.filter(s => s.id !== stripId) }, dirty: true });
}

// ---------- Physics ----------
export function setPhysicsSettings(patch: Partial<import('../types/studio.types').PhysicsWorldSettings>) {
  setState({ physics: { ...state.physics, ...patch }, dirty: true });
}
export function ensurePropPhysics(propId: string) {
  const props = state.props.map(p => p.id === propId ? { ...p, physics: p.physics || { enabled: true, type: 'dynamic' as const, mass: 1, restitution: 0.3, friction: 0.5, damping: 0.02 } } : p);
  setState({ props, dirty: true });
}
export function updatePropPhysics(propId: string, patch: Partial<NonNullable<SceneProp['physics']>>) {
  const props = state.props.map(p => p.id === propId ? { ...p, physics: { ...(p.physics || { enabled: true, type: 'dynamic' as const, mass: 1, restitution: 0.3, friction: 0.5, damping: 0.02 }), ...patch } } : p);
  setState({ props, dirty: true });
}

// simple physics step (applied to dynamic props). Mutates prop transforms and keyframes current pose.
export function stepPhysics(dt: number) {
  if (!state.physics.enabled) return;
  const g = state.physics.gravity;
  const groundY = state.physics.groundY;
  const sub = Math.max(1, state.physics.substeps | 0);
  const stepDt = dt / sub;
  let changed = false;
  let props = state.props.map((p) => ({ ...p, transform: { ...p.transform, position: [...p.transform.position] as [number,number,number] } }));
  for (let s = 0; s < sub; s++) {
    props = props.map((p) => {
      const phys = p.physics;
      if (!phys || !phys.enabled || phys.type !== 'dynamic') return p;
      const vel = ((p as any)._vel || [0,0,0]).slice();
      vel[0] += g[0] * stepDt;
      vel[1] += g[1] * stepDt;
      vel[2] += g[2] * stepDt;
      vel[0] *= (1 - phys.damping); vel[1] *= (1 - phys.damping); vel[2] *= (1 - phys.damping);
      let nx = p.transform.position[0] + vel[0] * stepDt;
      let ny = p.transform.position[1] + vel[1] * stepDt;
      let nz = p.transform.position[2] + vel[2] * stepDt;
      const radius = (Math.max(p.transform.scale[0], p.transform.scale[1], p.transform.scale[2]) * 0.35);
      const minY = groundY + radius;
      if (ny < minY) { ny = minY; vel[1] = -vel[1] * phys.restitution; vel[0] *= (1-phys.friction*0.2); vel[2] *= (1-phys.friction*0.2); }
      // sleep threshold
      if (Math.abs(vel[0]) < 0.001) vel[0] = 0;
      if (Math.abs(vel[1]) < 0.001) vel[1] = 0;
      if (Math.abs(vel[2]) < 0.001) vel[2] = 0;
      (p as any)._vel = vel;
      changed = true;
      return { ...p, transform: { ...p.transform, position: [nx, ny, nz] as [number,number,number] } };
    });
    // constraints (simple distance springs)
    const constraints = state.physics.constraints || [];
    for (const c of constraints) {
      const a = props.find(p => p.id === c.a);
      const b = props.find(p => p.id === c.b);
      if (!a || !b) continue;
      const dx = b.transform.position[0]-a.transform.position[0];
      const dy = b.transform.position[1]-a.transform.position[1];
      const dz = b.transform.position[2]-a.transform.position[2];
      const dist = Math.sqrt(dx*dx+dy*dy+dz*dz) || 0.0001;
      const diff = (dist - c.restLength) / dist;
      const k = Math.max(0, Math.min(1, c.stiffness)) * 0.5;
      const ax = a.physics?.type === 'dynamic' ? 1 : 0;
      const bx = b.physics?.type === 'dynamic' ? 1 : 0;
      const sum = ax+bx || 1;
      if (ax) { a.transform.position = [a.transform.position[0] + dx*diff*k*(ax/sum), a.transform.position[1] + dy*diff*k*(ax/sum), a.transform.position[2] + dz*diff*k*(ax/sum)]; }
      if (bx) { b.transform.position = [b.transform.position[0] - dx*diff*k*(bx/sum), b.transform.position[1] - dy*diff*k*(bx/sum), b.transform.position[2] - dz*diff*k*(bx/sum)]; }
    }
    // simple sphere-sphere collision for dynamic props
    for (let i = 0; i < props.length; i++) {
      for (let j = i + 1; j < props.length; j++) {
        const A = props[i] as any; const B = props[j] as any;
        const pa = A.physics; const pb = B.physics;
        if (!pa?.enabled || !pb?.enabled) continue;
        if (pa.type !== 'dynamic' && pb.type !== 'dynamic') continue;
        const ra = Math.max(A.transform.scale[0], A.transform.scale[1], A.transform.scale[2]) * 0.35;
        const rb = Math.max(B.transform.scale[0], B.transform.scale[1], B.transform.scale[2]) * 0.35;
        const dx = B.transform.position[0]-A.transform.position[0];
        const dy = B.transform.position[1]-A.transform.position[1];
        const dz = B.transform.position[2]-A.transform.position[2];
        const dist = Math.sqrt(dx*dx+dy*dy+dz*dz) || 0.0001;
        const minDist = ra + rb;
        if (dist < minDist) {
          const overlap = (minDist - dist) / dist;
          const aDyn = pa.type === 'dynamic' ? 1 : 0;
          const bDyn = pb.type === 'dynamic' ? 1 : 0;
          const sum = aDyn + bDyn || 1;
          if (aDyn) { A.transform.position = [A.transform.position[0] - dx*overlap*(aDyn/sum)*0.5, A.transform.position[1] - dy*overlap*(aDyn/sum)*0.5, A.transform.position[2] - dz*overlap*(aDyn/sum)*0.5]; if (A._vel) { A._vel[0] -= dx*0.01; A._vel[1] -= dy*0.01; A._vel[2] -= dz*0.01; } }
          if (bDyn) { B.transform.position = [B.transform.position[0] + dx*overlap*(bDyn/sum)*0.5, B.transform.position[1] + dy*overlap*(bDyn/sum)*0.5, B.transform.position[2] + dz*overlap*(bDyn/sum)*0.5]; if (B._vel) { B._vel[0] += dx*0.01; B._vel[1] += dy*0.01; B._vel[2] += dz*0.01; } }
        }
      }
    }
  }
  if (changed) setState({ props });
}

export function bakePhysicsToKeyframes(durationSec = 2, fps = 30, opts?: { startTime?: number; resetVelocities?: boolean }) {
  pushHistory();
  const startTime = Math.max(0, Math.min(state.duration, opts?.startTime ?? state.currentTime));
  const safeFps = Math.max(1, Math.floor(fps || 30));
  const steps = Math.max(1, Math.floor(durationSec * safeFps));
  const dt = 1 / safeFps;
  const frames: Keyframe[] = state.keyframes.map(k => ({...k, joints: cloneJoints(k.joints), props: cloneProps(k.props), morph: k.morph ? { ...k.morph } : undefined }));

  // work on a copy of props with velocities; runtime velocities are never persisted
  let simProps = state.props.map((p:any) => ({
    ...p,
    transform: {
      ...p.transform,
      position: [...p.transform.position] as [number,number,number],
      rotation:[...p.transform.rotation] as [number,number,number],
      scale:[...p.transform.scale] as [number,number,number],
    },
    _vel: (opts?.resetVelocities === false && Array.isArray(p._vel)) ? [...p._vel] : [0,0,0],
  }));
  const g = state.physics.gravity; const groundY = state.physics.groundY;

  for (let i=0;i<=steps;i++){
    const t = clampTime(startTime + i*dt);
    if (i>0) {
      simProps = simProps.map((p:any) => {
        const phys = p.physics; if(!phys||!phys.enabled||phys.type!=='dynamic') return p;
        const vel = p._vel || [0,0,0];
        vel[0] += g[0]*dt; vel[1] += g[1]*dt; vel[2] += g[2]*dt;
        vel[0] *= (1-phys.damping); vel[1] *= (1-phys.damping); vel[2] *= (1-phys.damping);
        let nx=p.transform.position[0]+vel[0]*dt, ny=p.transform.position[1]+vel[1]*dt, nz=p.transform.position[2]+vel[2]*dt;
        const radius=(Math.max(p.transform.scale[0],p.transform.scale[1],p.transform.scale[2])*0.35); const minY=groundY+radius;
        if(ny<minY){ ny=minY; vel[1]=-vel[1]*phys.restitution; vel[0]*=(1-phys.friction*0.2); vel[2]*=(1-phys.friction*0.2); }
        if (Math.abs(vel[0]) < 0.0005) vel[0] = 0;
        if (Math.abs(vel[1]) < 0.0005) vel[1] = 0;
        if (Math.abs(vel[2]) < 0.0005) vel[2] = 0;
        return { ...p, _vel: vel, transform: { ...p.transform, position:[nx,ny,nz] } };
      });
      // simple distance constraints during bake
      const constraints = state.physics.constraints || [];
      for (const c of constraints) {
        const a: any = simProps.find((p:any)=>p.id===c.a);
        const b: any = simProps.find((p:any)=>p.id===c.b);
        if (!a || !b) continue;
        const dx = b.transform.position[0]-a.transform.position[0];
        const dy = b.transform.position[1]-a.transform.position[1];
        const dz = b.transform.position[2]-a.transform.position[2];
        const dist = Math.sqrt(dx*dx+dy*dy+dz*dz) || 0.0001;
        const diff = (dist - c.restLength) / dist;
        const k = Math.max(0, Math.min(1, c.stiffness)) * 0.5;
        const ax = a.physics?.type === 'dynamic' ? 1 : 0;
        const bx = b.physics?.type === 'dynamic' ? 1 : 0;
        const sum = ax+bx || 1;
        if (ax) { a.transform.position = [a.transform.position[0] + dx*diff*k*(ax/sum), a.transform.position[1] + dy*diff*k*(ax/sum), a.transform.position[2] + dz*diff*k*(ax/sum)]; }
        if (bx) { b.transform.position = [b.transform.position[0] - dx*diff*k*(bx/sum), b.transform.position[1] - dy*diff*k*(bx/sum), b.transform.position[2] - dz*diff*k*(bx/sum)]; }
      }
    }
    const propsSnap: Record<string, PropTransform> = {};
    simProps.forEach((p:any)=>{ propsSnap[p.id] = { position:[...p.transform.position], rotation:[...p.transform.rotation], scale:[...p.transform.scale] } as any; });
    const existing = frames.find(k=>Math.abs(k.time-t)<0.001);
    if (existing) { existing.props = { ...(existing.props||{}), ...propsSnap }; }
    else frames.push({ id: crypto.randomUUID(), time:t, joints: cloneJoints(samplePoseAt(t)), props: propsSnap, morph: { ...sampleMorphAt(t) } });
  }
  // strip _vel by mapping props (never persist runtime velocities)
  const cleanProps = state.props.map((p:any) => { const c = { ...p }; delete c._vel; return c; });
  setState({ keyframes: frames.sort((a,b)=>a.time-b.time), props: cleanProps, dirty: true });
}

// ---------- Skinning / weight paint ----------
export function setSkinSettings(patch: Partial<import('../types/studio.types').SkinData>) {
  setState({ skin: { ...state.skin, ...patch }, dirty: true });
}
export function setSkinWeight(joint: string, vertexIndex: number, value: number) {
  const weights = { ...state.skin.weights };
  const arr = [...(weights[joint] || [])];
  arr[vertexIndex] = Math.max(0, Math.min(1, value));
  weights[joint] = arr;
  setState({ skin: { ...state.skin, weights }, dirty: true });
}
export function paintSkinWeight(joint: string, vertexIndices: number[], strength: number, mode: 'paint'|'smooth'|'erase') {
  const weights = { ...state.skin.weights };
  const arr = [...(weights[joint] || [])];
  for (const vi of vertexIndices) {
    const cur = arr[vi] || 0;
    let next = cur;
    if (mode === 'paint') next = cur + strength * (1 - cur);
    else if (mode === 'erase') next = cur * (1 - strength);
    else if (mode === 'smooth') next = cur + (strength * 0.5 * ((arr[vi-1]||cur) + (arr[vi+1]||cur))/2 - cur);
    arr[vi] = Math.max(0, Math.min(1, next));
  }
  weights[joint] = arr;
  setState({ skin: { ...state.skin, weights }, dirty: true });
}
export function autoSkinWeights() {
  // Simple automatic weights: assign vertices by nearest joint based on y bands for the demo mesh.
  // Real weights are stored per-joint; the renderer will normalize.
  pushHistory();
  const joints = ['hips','spine','neck','head','upperArmL','forearmL','handL','upperArmR','forearmR','handR','thighL','shinL','footL','thighR','shinR','footR'];
  const weights: Record<string, number[]> = {};
  joints.forEach(j=>weights[j]=[]);
  // We'll fill lazily in the renderer based on vertex Y; mark enabled.
  setState({ skin: { ...state.skin, enabled: true, weights, selectedBone: state.skin.selectedBone || 'spine' }, dirty: true });
}

export function normalizeSkinWeights() {
  const weights = { ...state.skin.weights };
  const joints = Object.keys(weights);
  const len = Math.max(0, ...joints.map(j => (weights[j] || []).length));
  for (let i = 0; i < len; i++) {
    let sum = 0;
    for (const j of joints) sum += weights[j]?.[i] || 0;
    if (sum > 0.0001) for (const j of joints) { if (weights[j]) weights[j] = [...weights[j]]; if (weights[j] && weights[j][i] != null) weights[j][i] = weights[j][i] / sum; }
  }
  pushHistory();
  setState({ skin: { ...state.skin, weights }, dirty: true });
}

export function mirrorSkinWeightsLR() {
  const pairs: [string,string][] = [['upperArmL','upperArmR'],['forearmL','forearmR'],['handL','handR'],['thighL','thighR'],['shinL','shinR'],['footL','footR'],['shoulderL','shoulderR']];
  const weights = { ...state.skin.weights };
  for (const [l,r] of pairs) {
    if (weights[l]) weights[r] = [...weights[l]];
  }
  pushHistory();
  setState({ skin: { ...state.skin, weights }, dirty: true });
}

export function bakeNlaToBase() {
  pushHistory();
  const duration = state.duration;
  const fps = state.settings.fps || 30;
  const steps = Math.max(1, Math.floor(duration * fps));
  const frames: Keyframe[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = Math.min(duration, +(i / fps).toFixed(3));
    frames.push({ id: crypto.randomUUID(), time: t, joints: cloneJoints(samplePoseAt(t)), props: samplePropsAt(t) });
  }
  // dedupe consecutive identical-ish frames lightly by keeping all (simple/bake-safe)
  setState({ keyframes: frames, nla: { ...state.nla, strips: [] }, dirty: true, currentTime: 0 });
}

// ---------- Plugins ----------
const PLUGINS_KEY = '3d-studio:plugins:v1';
export function loadPluginRegistry(): PluginManifest[] {
  try { return JSON.parse(localStorage.getItem(PLUGINS_KEY) || '[]'); } catch { return []; }
}
export function savePluginRegistry(list: PluginManifest[]) {
  try { localStorage.setItem(PLUGINS_KEY, JSON.stringify(list)); } catch {}
}
export function installPlugin(manifest: PluginManifest) {
  const list = loadPluginRegistry().filter(p => p.id !== manifest.id);
  list.push(manifest);
  savePluginRegistry(list);
  setState({ plugins: list, dirty: true });
}
export function removePlugin(id: string) {
  const list = loadPluginRegistry().filter(p => p.id !== id);
  savePluginRegistry(list);
  setState({ plugins: list, dirty: true });
}
export function togglePlugin(id: string, enabled: boolean) {
  const list = loadPluginRegistry().map(p => p.id === id ? { ...p, enabled } : p);
  savePluginRegistry(list);
  setState({ plugins: list, dirty: true });
}

// ---------- Collaboration ----------
export function setCollab(patch: Partial<import('../types/studio.types').CollabState>) {
  setState({ collab: { ...state.collab, ...patch } });
}
export function upsertCollabUser(user: CollabUser) {
  setState({ collab: { ...state.collab, users: { ...state.collab.users, [user.id]: user } } });
}
export function removeCollabUser(id: string) {
  const users = { ...state.collab.users }; delete users[id];
  setState({ collab: { ...state.collab, users } });
}
export function addPhysicsConstraint(a: string, b: string) {
  if (!a || !b || a === b) return;
  const pa = state.props.find(p=>p.id===a); const pb = state.props.find(p=>p.id===b);
  if (!pa || !pb) return;
  const dx = pa.transform.position[0]-pb.transform.position[0];
  const dy = pa.transform.position[1]-pb.transform.position[1];
  const dz = pa.transform.position[2]-pb.transform.position[2];
  const rest = Math.sqrt(dx*dx+dy*dy+dz*dz) || 1;
  const c = { id: crypto.randomUUID(), a, b, restLength: rest, stiffness: 0.5 };
  pushHistory();
  setState({ physics: { ...state.physics, constraints: [...(state.physics.constraints||[]), c] }, dirty: true });
}
export function removePhysicsConstraint(id: string) {
  pushHistory();
  setState({ physics: { ...state.physics, constraints: (state.physics.constraints||[]).filter(c=>c.id!==id) }, dirty: true });
}
export function clearPhysicsConstraints() {
  pushHistory();
  setState({ physics: { ...state.physics, constraints: [] }, dirty: true });
}
export function resetPhysicsVelocities() {
  const props = state.props.map((p:any) => { const c = { ...p }; c._vel = [0,0,0]; return c; });
  setState({ props });
}

export function snapKeyframesToFps() {
  const fps = Math.max(1, state.settings.fps || 30);
  pushHistory();
  const keyframes = state.keyframes.map(k => ({ ...k, time: clampTime(Math.round(k.time * fps) / fps), joints: cloneJoints(k.joints), props: cloneProps(k.props) }))
    .sort((a,b)=>a.time-b.time);
  // merge duplicates
  const merged: Keyframe[] = [];
  for (const k of keyframes) {
    const last = merged[merged.length-1];
    if (last && Math.abs(last.time - k.time) < 0.0001) merged[merged.length-1] = k; else merged.push(k);
  }
  setState({ keyframes: merged, dirty: true });
}

export function clearSkinWeights() {
  pushHistory();
  setState({ skin: { ...state.skin, weights: {} }, dirty: true });
}

export function clearSkinWeightsForBone(joint: string) {
  const weights = { ...state.skin.weights };
  delete weights[joint];
  pushHistory();
  setState({ skin: { ...state.skin, weights }, dirty: true });
}

export function setBindPoseFromCurrent() {
  pushHistory();
  setState({ skin: { ...state.skin, bindPose: cloneJoints(samplePoseAt(state.currentTime)) }, dirty: true });
}
export function resetPoseToBindPose() {
  const bp = state.skin.bindPose;
  if (!bp || Object.keys(bp).length === 0) return false;
  pushHistory();
  const t = clampTime(state.currentTime);
  const next = state.keyframes.map((k) => ({ ...k, joints: cloneJoints(k.joints), props: cloneProps(k.props) }));
  let existing = next.find((k) => Math.abs(k.time - t) < 0.001);
  if (!existing) { existing = { id: crypto.randomUUID(), time: t, joints: cloneJoints(bp), props: samplePropsAt(t) }; next.push(existing); }
  else existing.joints = cloneJoints(bp);
  setState({ keyframes: next.sort((a,b)=>a.time-b.time), dirty: true });
  return true;
}
export function normalizeSkinWeightsAuto() {
  if (!state.skin.autoNormalize) return;
  const weights = { ...state.skin.weights };
  const joints = Object.keys(weights);
  const len = Math.max(0, ...joints.map(j => (weights[j] || []).length));
  for (let i = 0; i < len; i++) {
    let sum = 0;
    for (const j of joints) sum += weights[j]?.[i] || 0;
    if (sum > 0.0001) for (const j of joints) { if (weights[j] && weights[j][i] != null) { if (!Array.isArray(weights[j])) weights[j] = [...(weights[j] as any)]; weights[j][i] = weights[j][i] / sum; } }
  }
  setState({ skin: { ...state.skin, weights } });
}
export function paintSkinWeightFalloff(joint: string, entries: Array<{ index: number; falloff: number }>, strength: number, mode: 'paint'|'smooth'|'erase') {
  const weights = { ...state.skin.weights };
  const arr = [...(weights[joint] || [])];
  for (const { index: vi, falloff } of entries) {
    const cur = arr[vi] || 0;
    let next = cur;
    const s = strength * Math.max(0, Math.min(1, falloff));
    if (mode === 'paint') next = cur + s * (1 - cur);
    else if (mode === 'erase') next = cur * (1 - s);
    else if (mode === 'smooth') next = cur + (s * 0.5 * (((arr[vi-1]||cur) + (arr[vi+1]||cur))/2 - cur));
    arr[vi] = Math.max(0, Math.min(1, next));
  }
  weights[joint] = arr;
  // auto-normalize across bones for touched vertices
  if (state.skin.autoNormalize) {
    const joints = Object.keys(weights);
    for (const { index: i } of entries) {
      let sum = 0;
      for (const j of joints) sum += weights[j]?.[i] || 0;
      if (sum > 0.0001) for (const j of joints) { if (weights[j] && weights[j][i] != null) weights[j][i] = weights[j][i] / sum; }
    }
  }
  setState({ skin: { ...state.skin, weights }, dirty: true });
}
export function limitSkinInfluences(maxInfluences = 4) {
  const weights = { ...state.skin.weights };
  const joints = Object.keys(weights);
  const len = Math.max(0, ...joints.map(j => (weights[j] || []).length));
  for (let i = 0; i < len; i++) {
    const entries = joints.map(j => ({ j, w: weights[j]?.[i] || 0 })).filter(x => x.w > 0.0001).sort((a,b)=>b.w-a.w);
    const keep = new Set(entries.slice(0, maxInfluences).map(x => x.j));
    for (const j of joints) { if (weights[j] && weights[j][i] != null && !keep.has(j)) weights[j][i] = 0; }
    let sum = 0; for (const j of joints) sum += weights[j]?.[i] || 0;
    if (sum > 0.0001) for (const j of joints) if (weights[j] && weights[j][i] != null) weights[j][i] = weights[j][i] / sum;
  }
  pushHistory();
  setState({ skin: { ...state.skin, weights }, dirty: true });
}
export function copyBoneWeights(from: string, to: string) {
  if (!from || !to || from === to) return;
  const weights = { ...state.skin.weights };
  weights[to] = [...(weights[from] || [])];
  pushHistory();
  setState({ skin: { ...state.skin, weights }, dirty: true });
}
export function smoothSkinWeights(joint: string, iterations = 1) {
  const weights = { ...state.skin.weights };
  let arr = [...(weights[joint] || [])];
  for (let it=0; it<iterations; it++) {
    const next = arr.slice();
    for (let i=0;i<arr.length;i++) {
      const a = arr[i-1] ?? arr[i] ?? 0;
      const b = arr[i] ?? 0;
      const c = arr[i+1] ?? arr[i] ?? 0;
      next[i] = (a + b*2 + c) / 4;
    }
    arr = next;
  }
  weights[joint] = arr;
  pushHistory();
  setState({ skin: { ...state.skin, weights }, dirty: true });
}
export function pruneSkinWeights(threshold = 0.01) {
  const weights = { ...state.skin.weights };
  for (const j of Object.keys(weights)) {
    weights[j] = (weights[j] || []).map(v => (v < threshold ? 0 : v));
  }
  pushHistory();
  setState({ skin: { ...state.skin, weights }, dirty: true });
}
export function smoothAllSkinWeights(iterations = 1) {
  const weights = { ...state.skin.weights };
  for (const joint of Object.keys(weights)) {
    let arr = [...(weights[joint] || [])];
    for (let it=0; it<iterations; it++) {
      const next = arr.slice();
      for (let i=0;i<arr.length;i++) {
        const a = arr[i-1] ?? arr[i] ?? 0; const b = arr[i] ?? 0; const c = arr[i+1] ?? arr[i] ?? 0;
        next[i] = (a + b*2 + c) / 4;
      }
      arr = next;
    }
    weights[joint] = arr;
  }
  pushHistory();
  setState({ skin: { ...state.skin, weights }, dirty: true });
}
export function invertSkinWeights(joint: string) {
  const weights = { ...state.skin.weights };
  const arr = [...(weights[joint] || [])].map(v => 1 - (v || 0));
  weights[joint] = arr;
  pushHistory();
  setState({ skin: { ...state.skin, weights }, dirty: true });
}
export function autoMapBones(boneNames: string[]) {
  const map: Record<string,string> = { ...(state.skin.boneMap || {}) };
  const rules: Array<[RegExp,string]> = [
    [/hip|pelvis/i,'hips'], [/spine|chest/i,'spine'], [/neck/i,'neck'], [/head/i,'head'],
    [/left.*upper.*arm|upper.*arm.*l|l.*upperarm|arm_l/i,'upperArmL'], [/right.*upper.*arm|upper.*arm.*r|r.*upperarm|arm_r/i,'upperArmR'],
    [/left.*fore|lower.*arm.*l|l.*forearm|forearm_l/i,'forearmL'], [/right.*fore|lower.*arm.*r|r.*forearm|forearm_r/i,'forearmR'],
    [/left.*hand|hand.*l|hand_l/i,'handL'], [/right.*hand|hand.*r|hand_r/i,'handR'],
    [/left.*thigh|upleg.*l|thigh_l|leg_l/i,'thighL'], [/right.*thigh|upleg.*r|thigh_r|leg_r/i,'thighR'],
    [/left.*shin|calf.*l|lowerleg.*l|shin_l/i,'shinL'], [/right.*shin|calf.*r|lowerleg.*r|shin_r/i,'shinR'],
    [/left.*foot|foot.*l|foot_l/i,'footL'], [/right.*foot|foot.*r|foot_r/i,'footR'],
    [/left.*shoulder|clavicle.*l|shoulder_l/i,'shoulderL'], [/right.*shoulder|clavicle.*r|shoulder_r/i,'shoulderR'],
  ];
  for (const name of boneNames) {
    if (map[name]) continue;
    for (const [re, joint] of rules) { if (re.test(name)) { map[name] = joint; break; } }
  }
  pushHistory();
  setState({ skin: { ...state.skin, boneMap: map }, dirty: true });
  return map;
}
export function nlaRenameTrack(trackId: string, name: string) {
  pushHistory();
  setState({ nla: { ...state.nla, tracks: state.nla.tracks.map(t => t.id === trackId ? { ...t, name } : t) }, dirty: true });
}
export function nlaDuplicateClip(clipId: string) {
  const c = state.nla.clips.find(x => x.id === clipId);
  if (!c) return;
  pushHistory();
  const copy = { ...c, id: crypto.randomUUID(), name: c.name + ' Copy', keyframes: c.keyframes.map(k => ({ ...k, id: crypto.randomUUID(), joints: cloneJoints(k.joints), props: cloneProps(k.props) })) };
  setState({ nla: { ...state.nla, clips: [...state.nla.clips, copy] }, dirty: true });
}
export function nlaSnapStrip(stripId: string, which: 'start'|'end') {
  const s = state.nla.strips.find(x=>x.id===stripId);
  if (!s) return;
  pushHistory();
  const t = clampTime(state.currentTime);
  if (which === 'start') {
    const end = s.start + s.length;
    setState({ nla: { ...state.nla, strips: state.nla.strips.map(x=>x.id===stripId?{...x,start:t,length:Math.max(0.05,end-t)}:x) }, dirty:true });
  } else {
    setState({ nla: { ...state.nla, strips: state.nla.strips.map(x=>x.id===stripId?{...x,length:Math.max(0.05,t-x.start)}:x) }, dirty:true });
  }
}
export function nlaBakeStripToBase(stripId: string) {
  const strip = state.nla.strips.find(s=>s.id===stripId);
  const clip = strip ? state.nla.clips.find(c=>c.id===strip.clipId) : null;
  if (!strip || !clip) return;
  pushHistory();
  const fps = state.settings.fps || 30;
  const start = strip.start;
  const end = strip.start + strip.length;
  const frames: Keyframe[] = state.keyframes.map(k => ({...k, joints: cloneJoints(k.joints), props: cloneProps(k.props)}));
  const steps = Math.max(1, Math.floor((end-start)*fps));
  for (let i=0;i<=steps;i++){
    const t = clampTime(start + i/fps);
    const pose = samplePoseAt(t); // includes NLA
    const existing = frames.find(k=>Math.abs(k.time-t)<0.001);
    if (existing) existing.joints = cloneJoints(pose);
    else frames.push({ id: crypto.randomUUID(), time: t, joints: cloneJoints(pose), props: samplePropsAt(t) });
  }
  // remove the baked strip
  const strips = state.nla.strips.filter(s=>s.id!==stripId);
  setState({ keyframes: frames.sort((a,b)=>a.time-b.time), nla: { ...state.nla, strips }, dirty: true });
}
export function nlaClear() { pushHistory(); setState({ nla: defaultNla(), dirty: true }); }
export function nlaMuteAllTracks(muted: boolean) { setState({ nla: { ...state.nla, tracks: state.nla.tracks.map(t=>({ ...t, muted })) }, dirty: true }); }
export function nlaSoloClear() { setState({ nla: { ...state.nla, tracks: state.nla.tracks.map(t=>({ ...t, solo:false })) }, dirty: true }); }
export function nlaSplitStrip(stripId: string, atTime?: number) {
  const strip = state.nla.strips.find(s=>s.id===stripId);
  if (!strip) return;
  const t = clampTime(atTime ?? state.currentTime);
  const start = strip.start;
  const end = strip.start + strip.length;
  if (t <= start + 0.01 || t >= end - 0.01) return;
  pushHistory();
  const leftLen = t - start;
  const rightLen = end - t;
  const left: NlaStrip = { ...strip, length: leftLen };
  const right: NlaStrip = { ...strip, id: crypto.randomUUID(), start: t, length: rightLen, offset: strip.offset + leftLen * (strip.speed || 1), blendIn: 0, blendOut: strip.blendOut };
  left.blendOut = 0;
  setState({ nla: { ...state.nla, strips: state.nla.strips.flatMap(s => s.id===stripId ? [left, right] : [s]) }, dirty: true });
}
export function nlaDuplicateTrack(trackId: string) {
  const t = state.nla.tracks.find(x=>x.id===trackId); if (!t) return;
  pushHistory();
  const newTrack = { ...t, id: crypto.randomUUID(), name: t.name + ' Copy', order: state.nla.tracks.length };
  const strips = state.nla.strips.filter(s=>s.trackId===trackId).map(s=>({ ...s, id: crypto.randomUUID(), trackId: newTrack.id }));
  setState({ nla: { ...state.nla, tracks: [...state.nla.tracks, newTrack], strips: [...state.nla.strips, ...strips] }, dirty: true });
}
export function nlaTrimClipToKeyframes(clipId: string) {
  const clip = state.nla.clips.find(c=>c.id===clipId); if (!clip || !clip.keyframes.length) return;
  pushHistory();
  const times = clip.keyframes.map(k=>k.time);
  const min = Math.min(...times); const max = Math.max(...times);
  const kfs = clip.keyframes.map(k=>({ ...k, time: +(k.time - min).toFixed(3), joints: cloneJoints(k.joints), props: cloneProps(k.props) }));
  setState({ nla: { ...state.nla, clips: state.nla.clips.map(c=>c.id===clipId?{ ...c, start:0, end:+(max-min).toFixed(3), keyframes:kfs }:c) }, dirty: true });
}
export function applyImpulseToProp(id: string, impulse: [number,number,number]) {
  const props = state.props.map((p:any) => {
    if (p.id !== id) return p;
    const vel = p._vel || [0,0,0];
    return { ...p, _vel: [vel[0]+impulse[0], vel[1]+impulse[1], vel[2]+impulse[2]] };
  });
  setState({ props });
}
export function freezeAllDynamicProps() {
  const props = state.props.map((p:any) => p.physics?.type === 'dynamic' ? { ...p, _vel: [0,0,0] } : p);
  setState({ props });
}
export function updatePhysicsConstraint(id: string, patch: Partial<{ stiffness: number; restLength: number }>) {
  pushHistory();
  setState({ physics: { ...state.physics, constraints: (state.physics.constraints||[]).map(c => c.id===id ? { ...c, ...patch } : c) }, dirty: true });
}
