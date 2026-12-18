import type * as THREE from 'three';

export type ToolMode = 'orbit' | 'translate' | 'rotate' | 'scale' | 'paint' | 'weight-paint';
export type InteractionLock = 'none' | 'panel-drag' | 'joint-drag' | 'camera-orbit' | 'gizmo-drag';

export interface JointRotation {
  x: number;
  y: number;
  z: number;
}

export interface Keyframe {
  id: string;
  time: number;
  joints: Record<string, JointRotation>;
  props?: Record<string, PropTransform>;
  morph?: Record<string, number>; // morph target influences by target name
  easing?: 'linear' | 'easeInOut' | 'easeIn' | 'easeOut' | 'step' | 'bezier';
  bezier?: [number, number, number, number]; // cubic-bezier(x1,y1,x2,y2)
}

export interface MorphState {
  enabled: boolean;
  channels: Record<string, number>; // base influences, keyframes override when present
  visemeMap?: Record<string, string>; // viseme -> morph target name
}

export function defaultMorph(): MorphState {
  return { enabled: true, channels: {}, visemeMap: {} };
}

// ---- NLA (Non-Linear Animation) ----
export interface NlaClip {
  id: string;
  name: string;
  start: number;      // source start in clip-local time
  end: number;        // source end
  keyframes: Keyframe[];
}
export interface NlaStrip {
  id: string;
  clipId: string;
  trackId: string;
  start: number;      // placement on timeline
  length: number;
  offset: number;     // in-clip offset
  blendIn: number;
  blendOut: number;
  muted: boolean;
  speed?: number;     // timewarp
  repeat?: number;    // number of loops (1 = once)
}
export interface NlaTrack {
  id: string;
  name: string;
  muted: boolean;
  solo: boolean;
  order: number;
}
export interface NlaState {
  tracks: NlaTrack[];
  clips: NlaClip[];
  strips: NlaStrip[];
  activeClipId: string | null;
}

export interface PropTransform {
  position: [number, number, number];
  rotation: [number, number, number];
  scale: [number, number, number];
}

export interface PbrMaterial {
  color: string;
  metalness: number;
  roughness: number;
  emissive?: string;
  emissiveIntensity?: number;
  opacity?: number;
  transparent?: boolean;
  wireframe?: boolean;
  baseMap?: string;      // data URL
  normalMap?: string;
  roughnessMap?: string;
  metalnessMap?: string;
  emissiveMap?: string;
  aoMap?: string;
  uvScale?: [number, number];
  uvOffset?: [number, number];
  uvRotation?: number;
}

export interface PropInstance {
  id: string;
  position: [number, number, number];
  rotation: [number, number, number];
  scale: [number, number, number];
  color?: string;
  visible?: boolean;
}

export interface SceneProp {
  id: string;
  name: string;
  kind: 'box' | 'sphere' | 'cone' | 'model' | 'plane' | 'capsule';
  color: string;
  transform: PropTransform;
  modelData?: string; // data URL for imported GLB
  material?: PbrMaterial;
  physics?: PhysicsBodyConfig;
  lodDistance?: number; // when > 0, swap to a cheap proxy beyond this camera distance
  // instancing (Phase 2)
  instanced?: boolean;
  instances?: PropInstance[];
  // animation (Phase 6)
  clipName?: string;
  animationSpeed?: number;
  animationRemap?: Record<string, string>;
}

export interface ScenePath {
  id: string;
  name: string;
  points: [number, number, number][];
  closed: boolean;
  visible?: boolean;
}

export interface PaintStroke {
  points: [number, number][]; // uv coords 0..1
  color: string;
  size: number; // uv radius
}

export interface PaintSticker {
  id: string;
  text: string;
  x: number; // uv
  y: number; // uv
  size: number;
  rotation: number;
}

export interface PartPaint {
  strokes: PaintStroke[];
  stickers: PaintSticker[];
}

// ---- Skinning / Weight Paint ----
export interface SkinWeightVertex {
  // up to 4 bone influences per vertex
  joints: string[];
  weights: number[];
}
export interface SkinData {
  enabled: boolean;
  // per joint weight map as a flat array aligned to the skinned mesh vertices (stored sparsely by vertex index for compactness)
  weights: Record<string, number[]>; // jointName -> weight per vertex (0..1)
  selectedBone: string | null;
  brushSize: number;
  brushStrength: number;
  mode: 'paint' | 'smooth' | 'erase';
  autoNormalize: boolean;
  mirrorX: boolean;
  bindPose: Record<string, JointRotation>;
  boneMap?: Record<string, string>; // importedBone -> figureJoint
}

// ---- Physics ----
export type PhysicsBodyType = 'static' | 'dynamic' | 'kinematic';
export interface PhysicsBodyConfig {
  enabled: boolean;
  type: PhysicsBodyType;
  mass: number;
  restitution: number;
  friction: number;
  damping: number;
}
export interface PhysicsConstraint {
  id: string;
  a: string; // prop id
  b: string; // prop id
  restLength: number;
  stiffness: number;
}
export interface PhysicsWorldSettings {
  enabled: boolean;
  gravity: [number, number, number];
  substeps: number;
  groundY: number;
  constraints?: PhysicsConstraint[];
}
export interface PhysicsState {
  world: PhysicsWorldSettings;
  // runtime bodies tracked by prop id (config stored on prop.physics too)
}

// ---- Plugins ----
export interface PluginManifest {
  id: string;
  name: string;
  version: string;
  description?: string;
  author?: string;
  entry: string; // JS source (inline) or data URL
  enabled: boolean;
}
export interface PluginRuntime {
  id: string;
  status: 'loaded' | 'error' | 'disabled';
  error?: string;
  commands?: { id: string; label: string; run: () => void }[];
}

// ---- Collaboration ----
export interface CollabUser {
  id: string;
  name: string;
  color: string;
  selectedJoint?: string | null;
  selectedPropId?: string | null;
  cursor?: { x: number; y: number } | null;
  lastSeen: number;
}
export interface CollabState {
  enabled: boolean;
  room: string;
  connected: boolean;
  userId: string;
  userName: string;
  users: Record<string, CollabUser>;
  status: string;
}

export type QualityPreset = 'low' | 'medium' | 'high';
export type RenderAspect = 'free' | '16:9' | '4:3' | '1:1' | '2.39:1';

export interface FogSettings {
  enabled: boolean;
  color: string;
  near: number;
  far: number;
  mode: 'linear' | 'exp2';
  density: number;
}

export interface PostSettings {
  bloomEnabled: boolean;
  bloomStrength: number;
  bloomRadius: number;
  bloomThreshold: number;
  dofEnabled: boolean;
  dofFocus: number;
  dofAperture: number;
  dofMaxBlur: number;
}

export interface MotionBlurSettings {
  enabled: boolean;
  samples: 4 | 8 | 16;
  shutter: number; // degrees, 180 = one frame interval
}

export interface EnvironmentSettings {
  hdriDataUrl?: string;
  hdriEnabled: boolean;
  hdriAsBackground: boolean;
  hdriIntensity: number;
  timeOfDay?: number; // 0..24
  weather?: 'clear' | 'rain' | 'snow' | 'dust' | 'fog';
  wind?: number;
}

export interface GradeSettings {
  enabled: boolean;
  brightness: number; // additive, -1..1
  contrast: number; // multiplier around mid grey
  saturation: number; // 0..2
  temperature: number; // red/blue multiplier, 0.5..1.5
  tint: number; // green multiplier, 0.5..1.5
  vignette: number; // 0..1
  vignetteSoftness: number; // 0..0.5
  lutEnabled: boolean;
  lutDataUrl?: string; // embedded image data URL or external LUT image URL
}

export function defaultGrade(): GradeSettings {
  return {
    enabled: false,
    brightness: 0,
    contrast: 1,
    saturation: 1,
    temperature: 1,
    tint: 1,
    vignette: 0,
    vignetteSoftness: 0.35,
    lutEnabled: false,
  };
}

export interface TerrainSettings {
  enabled: boolean;
  width: number;
  depth: number;
  resolution: number;
  heightScale: number;
  heights: number[]; // flattened (resolution+1)^2
  paint: number[]; // per-vertex rgba? packed as [grass,dirt,rock,...] flattened by 3 channels
}

export interface FoliageSystem {
  id: string;
  kind: 'grass' | 'tree' | 'rock';
  count: number;
  radius: number;
  seed: number;
  scaleMin: number;
  scaleMax: number;
  billboard?: boolean; // camera-facing quads (useful for grass/trees)
}

export interface WaterSettings {
  enabled: boolean;
  level: number;
  size: number;
  color: string;
  opacity: number;
  roughness: number;
  waveSpeed: number;
  waveHeight: number;
  envIntensity: number;
  foam: number; // 0..1
  foamColor: string;
}

export function defaultWater(): WaterSettings {
  return { enabled: false, level: 0, size: 24, color: '#2c7f9e', opacity: 0.82, roughness: 0.12, waveSpeed: 1, waveHeight: 0.08, envIntensity: 1, foam: 0.35, foamColor: '#dff7ff' };
}

export interface CameraKeyframe {
  id: string;
  time: number;
  position: [number, number, number];
  target: [number, number, number];
  fov?: number;
  roll?: number; // radians, applied after look-at
  shake?: number; // positional jitter amplitude in world units
  easing?: 'linear' | 'easeInOut' | 'easeIn' | 'easeOut' | 'step' | 'bezier';
  bezier?: [number, number, number, number];
}

export interface CameraShot {
  id: string;
  name: string;
  cameraTime: number;
  duration: number;
  notes?: string;
}

export interface StoryMarker {
  id: string;
  time: number;
  label: string;
  note?: string;
}

export interface SubtitleCue {
  id: string;
  start: number;
  end: number;
  text: string;
}

export interface LipSyncCue {
  id: string;
  time: number;
  viseme: 'rest' | 'aa' | 'ee' | 'ih' | 'oh' | 'ou' | 'm' | 'fv' | 'l';
  intensity: number;
  hold: number;
}

export type SceneConstraintType = 'aim-joint-at-prop' | 'parent-prop-to-joint' | 'maintain-offset-prop' | 'limit-joint-rotation' | 'ik-target-prop' | 'follow-path';
export interface SceneConstraint {
  id: string;
  type: SceneConstraintType;
  enabled: boolean;
  joint?: string;
  propId?: string;
  polePropId?: string; // for ik-target-prop pole vector
  pathId?: string; // for follow-path
  speed?: number; // units/sec along path (arc length)
  pathOffset?: number; // seconds offset
  loopMode?: 'once' | 'loop' | 'pingPong';
  alignToTangent?: boolean;
  upAxis?: [number, number, number];
  offset?: [number, number, number]; // world/local offset
  min?: [number, number, number]; // radians for limit-joint-rotation
  max?: [number, number, number]; // radians for limit-joint-rotation
  influence: number;
}

export interface StoryData {
  sceneNotes: string;
  markers: StoryMarker[];
  cues: SubtitleCue[];
  lipsync: LipSyncCue[];
}

export function defaultStory(): StoryData {
  return { sceneNotes: '', markers: [], cues: [], lipsync: [] };
}

export interface AudioTrack {
  name: string;
  dataUrl: string;
  volume: number;
  offset: number; // seconds, positive shifts audio later
  muted: boolean;
}

export type ExportPreset = 'viewport' | '720p' | '1080p' | '1440p' | 'custom';

export interface SceneSettings {
  background: string;
  enforceJointLimits: boolean;
  interpolation: 'linear' | 'easeInOut' | 'easeIn' | 'easeOut' | 'step';
  figure: { color: string; metalness: number; roughness: number; emissive?: string; emissiveIntensity?: number; opacity?: number; wireframe?: boolean; baseMap?: string; normalMap?: string; roughnessMap?: string; metalnessMap?: string; emissiveMap?: string; aoMap?: string; uvScale?: [number, number]; uvOffset?: [number, number]; uvRotation?: number };
  lights: {
    ambient: { color: string; intensity: number };
    key: { color: string; intensity: number };
    fill: { color: string; intensity: number };
    rim: { color: string; intensity: number };
  };
  exposure: number;
  gridVisible: boolean;
  shadowsEnabled: boolean;
  shadowMapSize: number;
  shadowBias: number;
  onionSkinEnabled: boolean;
  ikEnabled: boolean;
  autoKeyEnabled: boolean;
  snapFigureToTerrain: boolean;
  adaptiveQuality: boolean;
  safeFramesEnabled: boolean;
  renderAspect: RenderAspect;
  exportPreset: ExportPreset;
  exportWidth: number;
  exportHeight: number;
  fps: number;
  quality: QualityPreset;
  fog: FogSettings;
  post: PostSettings;
  grade: GradeSettings;
  environment: EnvironmentSettings;
  motionBlur: MotionBlurSettings;
}

export interface PropertyTrackKey {
  id: string;
  time: number;
  value: number;
  easing?: 'linear' | 'easeInOut' | 'easeIn' | 'easeOut' | 'step' | 'bezier';
  bezier?: [number, number, number, number];
}

export interface PropertyTrack {
  id: string;
  target: string;   // e.g. prop:<id>, light:key, material:figure, camera
  property: string; // e.g. position.x, intensity, roughness, fov
  keys: PropertyTrackKey[];
}

export interface ParticleEmitter {
  id: string;
  name: string;
  enabled: boolean;
  preset: 'sparks' | 'dust' | 'pour' | 'smoke' | 'fire' | 'splash' | 'custom';
  seed: number;
  rate: number; // particles/sec
  burst: number;
  lifetime: number;
  speed: number;
  spread: number; // radians
  gravity: [number, number, number];
  drag: number;
  size: number;
  color: string;
  opacity: number;
  position: [number, number, number];
  direction: [number, number, number];
  parentPropId?: string | null;
  worldSpace: boolean;
  startTime: number;
  endTime: number;
}

export type NodePortType = 'float'|'int'|'bool'|'vec2'|'vec3'|'color'|'string'|'transform'|'event'|'any';
export interface GraphNode {
  id: string;
  type: string;
  label?: string;
  x?: number;
  y?: number;
  props?: Record<string, any>;
}
export interface GraphEdge {
  id: string;
  fromNode: string;
  fromPort: string;
  toNode: string;
  toPort: string;
}
export interface NodeGraph {
  nodes: GraphNode[];
  edges: GraphEdge[];
}

export interface AssetRecord {
  id: string;
  name: string;
  kind: 'model' | 'hdri' | 'texture' | 'audio' | 'other';
  url?: string;
  license?: string;
  source?: string;
  notes?: string;
}

export interface AgentInstance {
  id: string;
  name: string;
  propId?: string; // visual representation (prop/model)
  behavior: 'idle' | 'path' | 'wander' | 'orbit' | 'crowd';
  pathId?: string;
  speed?: number;
  seed?: number;
  pathOffset?: number;
  enabled?: boolean;
}

export interface SceneData {
  version: number;
  joints: Record<string, JointRotation>;
  keyframes: Keyframe[];
  timeline: { duration: number; currentTime: number; playing: boolean; loop?: boolean; playbackSpeed?: number };
  meta?: { title?: string; exportedAt?: string; updatedAt?: string };
  camera?: { position: [number, number, number]; target: [number, number, number] };
  cameraKeyframes?: CameraKeyframe[];
  shots?: CameraShot[];
  story?: StoryData;
  morph?: MorphState;
  audio?: AudioTrack | null;
  terrain?: TerrainSettings;
  foliage?: FoliageSystem[];
  water?: WaterSettings;
  constraints?: SceneConstraint[];
  paths?: ScenePath[];
  tracks?: PropertyTrack[];
  particles?: ParticleEmitter[];
  graph?: NodeGraph;
  assets?: AssetRecord[];
  agents?: AgentInstance[];
  settings?: SceneSettings;
  selectedJoint?: string | null;
  props?: SceneProp[];
  selectedPropId?: string | null;
  paint?: Record<string, PartPaint>;
  nla?: NlaState;
  physics?: PhysicsWorldSettings;
  skin?: SkinData;
  plugins?: PluginManifest[];
}

export interface AppState {
  tool: ToolMode;
  selectedJoint: string | null;
  selectedJoints: string[];
  selectedPropId: string | null;
  playing: boolean;
  loop: boolean;
  playbackSpeed: number;
  currentTime: number;
  duration: number;
  rangeStart: number;
  rangeEnd: number;
  keyframes: Keyframe[];
  props: SceneProp[];
  paint: Record<string, PartPaint>;
  inspectorVisible: boolean;
  timelineVisible: true | false;
  hierarchyVisible: boolean;
  scenePanelVisible: boolean;
  inspectorPosition: { x: number; y: number };
  currentProjectId: string | null;
  projectTitle: string;
  dirty: boolean;
  lastSavedAt: string | null;
  lastSavedServerUpdatedAt: string | null;
  snapEnabled: boolean;
  snapDegrees: number;
  settings: SceneSettings;
  lockedJoints: string[];
  poseClipboard: Record<string, JointRotation> | null;
  // new systems
  nla: NlaState;
  nlaPanelVisible: boolean;
  physics: PhysicsWorldSettings;
  physicsPanelVisible: boolean;
  skin: SkinData;
  weightPaintVisible: boolean;
  plugins: PluginManifest[];
  pluginPanelVisible: boolean;
  collab: CollabState;
  collabPanelVisible: boolean;
  // cinematic
  cameraKeyframes: CameraKeyframe[];
  shots: CameraShot[];
  activeShotId: string | null;
  story: StoryData;
  morph: MorphState;
  audio: AudioTrack | null;
  terrain: TerrainSettings;
  foliage: FoliageSystem[];
  water: WaterSettings;
  constraints: SceneConstraint[];
  paths: ScenePath[];
  tracks: PropertyTrack[];
  particles: ParticleEmitter[];
  graph: NodeGraph;
  assets: AssetRecord[];
  agents: AgentInstance[];
}

export interface ProjectSummary {
  id: string;
  title: string;
  created_at: string;
  updated_at: string;
}

export interface Project extends ProjectSummary {
  scene_data: SceneData;
}

export const JOINT_NAMES = [
  'hips','spine','neck','head',
  'shoulderL','upperArmL','forearmL','handL',
  'shoulderR','upperArmR','forearmR','handR',
  'thighL','shinL','footL',
  'thighR','shinR','footR',
] as const;

export type JointName = (typeof JOINT_NAMES)[number];

export function defaultMotionBlur(): MotionBlurSettings {
  return { enabled: false, samples: 8, shutter: 180 };
}

export function defaultSettings(): SceneSettings {
  return {
    background: '#0b0d12',
    enforceJointLimits: true,
    interpolation: 'easeInOut',
    figure: { color: '#c8cbe0', metalness: 0.15, roughness: 0.45 },
    lights: {
      ambient: { color: '#ffffff', intensity: 0.35 },
      key: { color: '#fff1e0', intensity: 2.1 },
      fill: { color: '#7c6cff', intensity: 0.9 },
      rim: { color: '#43d6c0', intensity: 1.2 },
    },
    exposure: 1,
    gridVisible: true,
    shadowsEnabled: true,
    shadowMapSize: 1024,
    shadowBias: -0.0005,
    onionSkinEnabled: false,
    ikEnabled: false,
    autoKeyEnabled: true,
    snapFigureToTerrain: false,
    adaptiveQuality: true,
    safeFramesEnabled: false,
    renderAspect: '16:9',
    exportPreset: 'viewport',
    exportWidth: 1920,
    exportHeight: 1080,
    fps: 30,
    quality: 'high',
    fog: { enabled: false, color: '#0b0d12', near: 8, far: 35, mode: 'linear', density: 0.02 },
    post: { bloomEnabled: false, bloomStrength: 0.35, bloomRadius: 0.4, bloomThreshold: 0.85, dofEnabled: false, dofFocus: 8, dofAperture: 0.00008, dofMaxBlur: 0.0035 },
    grade: defaultGrade(),
    environment: { hdriEnabled: false, hdriAsBackground: true, hdriIntensity: 1, timeOfDay: 12, weather: 'clear', wind: 0.2 },
    motionBlur: defaultMotionBlur(),
  };
}

export function defaultTerrain(): TerrainSettings {
  const resolution = 64;
  const size = (resolution + 1) * (resolution + 1);
  const paint: number[] = new Array(size * 3).fill(0);
  for (let i = 0; i < size; i++) { paint[i * 3] = 1; paint[i * 3 + 1] = 0; paint[i * 3 + 2] = 0; } // grass default
  return { enabled: false, width: 20, depth: 20, resolution, heightScale: 2, heights: new Array(size).fill(0), paint };
}

export function defaultNla(): NlaState {
  return { tracks: [{ id: 'track-base', name: 'Base', muted: false, solo: false, order: 0 }], clips: [], strips: [], activeClipId: null };
}
export function defaultPhysics(): PhysicsWorldSettings {
  return { enabled: false, gravity: [0, -9.81, 0], substeps: 2, groundY: 0 };
}
export function defaultSkin(): SkinData {
  return { enabled: false, weights: {}, selectedBone: 'hips', brushSize: 0.2, brushStrength: 0.35, mode: 'paint', autoNormalize: true, mirrorX: false, bindPose: {}, boneMap: {} };
}
export function defaultCollab(userName = 'Artist'): CollabState {
  const id = (typeof crypto !== 'undefined' && crypto.randomUUID) ? crypto.randomUUID() : Math.random().toString(36).slice(2);
  return { enabled: false, room: 'default', connected: false, userId: id, userName, users: {}, status: 'offline' };
}
