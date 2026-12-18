import { addGraphEdge, addGraphNode, clearGraph, getState, removeGraphEdge, removeGraphNode, setState, updateGraphNode } from '../state/appStore';
import { makePanelDraggable } from '../interactions/panelDragger';

type PortType = 'float'|'vec3'|'any';
const NODE_PORTS: Record<string, { ins: Record<string,PortType>; outs: Record<string,PortType> }> = {
  Time: { ins: {}, outs: { value:'float' } },
  Frame: { ins: {}, outs: { value:'float' } },
  Constant: { ins: {}, outs: { value:'float' } },
  Sin: { ins: { value:'float' }, outs: { value:'float' } },
  Add: { ins: { a:'float', b:'float' }, outs: { value:'float' } },
  Subtract: { ins: { a:'float', b:'float' }, outs: { value:'float' } },
  Multiply: { ins: { a:'float', b:'float' }, outs: { value:'float' } },
  Divide: { ins: { a:'float', b:'float' }, outs: { value:'float' } },
  Power: { ins: { a:'float', b:'float' }, outs: { value:'float' } },
  Mod: { ins: { a:'float', b:'float' }, outs: { value:'float' } },
  Abs: { ins: { value:'float' }, outs: { value:'float' } },
  Negate: { ins: { value:'float' }, outs: { value:'float' } },
  Clamp01: { ins: { value:'float' }, outs: { value:'float' } },
  MultiplyAdd: { ins: { value:'float', factor:'float', b:'float' }, outs: { value:'float' } },
  Mix: { ins: { a:'float', b:'float', t:'float' }, outs: { value:'float' } },
  Saw: { ins: { value:'float' }, outs: { value:'float' } },
  AbsSine: { ins: { value:'float' }, outs: { value:'float' } },
  Noise1D: { ins: { value:'float' }, outs: { value:'float' } },
  EaseInOut: { ins: { value:'float' }, outs: { value:'float' } },
  Floor: { ins: { value:'float' }, outs: { value:'float' } },
  Ceil: { ins: { value:'float' }, outs: { value:'float' } },
  Min: { ins: { a:'float', b:'float' }, outs: { value:'float' } },
  Max: { ins: { a:'float', b:'float' }, outs: { value:'float' } },
  Clamp: { ins: { value:'float' }, outs: { value:'float' } },
  Lerp: { ins: { a:'float', b:'float', t:'float' }, outs: { value:'float' } },
  Remap: { ins: { value:'float' }, outs: { value:'float' } },
  Smoothstep: { ins: { value:'float' }, outs: { value:'float' } },
  Step: { ins: { value:'float' }, outs: { value:'float' } },
  Compare: { ins: { a:'float', b:'float' }, outs: { value:'float' } },
  Switch: { ins: { condition:'float', a:'float', b:'float' }, outs: { value:'float' } },
  Noise: { ins: { value:'float' }, outs: { value:'float' } },
  Random: { ins: { value:'float' }, outs: { value:'float' } },
  Oscillator: { ins: { amplitude:'float', frequency:'float' }, outs: { value:'float' } },
  PingPong: { ins: { value:'float' }, outs: { value:'float' } },
  SampleTrack: { ins: {}, outs: { value:'float' } },
  PathSample: { ins: { t:'float' }, outs: { x:'float', y:'float', z:'float' } },
  GetPropPosition: { ins: {}, outs: { x:'float', y:'float', z:'float', value:'float' } },
  Vector3: { ins: { x:'float', y:'float', z:'float' }, outs: { x:'float', y:'float', z:'float', value:'float' } },
  Reroute: { ins: { value:'any' }, outs: { value:'any' } },
  Comment: { ins: {}, outs: {} },
  Backdrop: { ins: {}, outs: {} },
  SetLightIntensity: { ins: { value:'float' }, outs: { value:'float' } },
  SetCameraFov: { ins: { value:'float' }, outs: { value:'float' } },
  SetPropPosition: { ins: { x:'float', y:'float', z:'float' }, outs: { value:'float' } },
  SetPropPositionY: { ins: { value:'float' }, outs: { value:'float' } },
  SetPropRotationY: { ins: { value:'float' }, outs: { value:'float' } },
  SetPropScaleUniform: { ins: { value:'float' }, outs: { value:'float' } },
  SetPropRotation: { ins: { x:'float', y:'float', z:'float' }, outs: { value:'float' } },
  SetPropScale: { ins: { x:'float', y:'float', z:'float' }, outs: { value:'float' } },
  FollowPath: { ins: { t:'float' }, outs: { value:'float' } },
  SetPropVisible: { ins: { value:'float' }, outs: { value:'float' } },
  SetMaterialRoughness: { ins: { value:'float' }, outs: { value:'float' } },
  SetMaterialMetalness: { ins: { value:'float' }, outs: { value:'float' } },
  SetExposure: { ins: { value:'float' }, outs: { value:'float' } },
  ScatterInstances: { ins: { count:'float', radius:'float', seed:'float' }, outs: { value:'float' } },
  GridInstances: { ins: { nx:'float', ny:'float', nz:'float', spacing:'float' }, outs: { value:'float' } },
  DistributeOnPathInstances: { ins: { count:'float' }, outs: { value:'float' } },
  GridPoints: { ins: { nx:'float', ny:'float', nz:'float', spacing:'float' }, outs: { points:'any', value:'float' } },
  ScatterPoints: { ins: { count:'float', radius:'float', seed:'float' }, outs: { points:'any', value:'float' } },
  LinePoints: { ins: { count:'float' }, outs: { points:'any', value:'float' } },
  CirclePoints: { ins: { count:'float', radius:'float' }, outs: { points:'any', value:'float' } },
  CurveCirclePoints: { ins: { count:'float', radius:'float' }, outs: { points:'any', value:'float' } },
  MeshCubePoints: { ins: { count:'float', size:'float' }, outs: { points:'any', value:'float' } },
  MeshCube: { ins: { size:'float' }, outs: { mesh:'any', points:'any', value:'float' } },
  MeshPlane: { ins: { size:'float' }, outs: { mesh:'any', points:'any', value:'float' } },
  MeshToPoints: { ins: { mesh:'any' }, outs: { points:'any', value:'float' } },
  PointsToMesh: { ins: { points:'any' }, outs: { mesh:'any', points:'any', value:'float' } },
  TransformMesh: { ins: { mesh:'any', dx:'float', dy:'float', dz:'float' }, outs: { mesh:'any', points:'any', value:'float' } },
  MeshMerge: { ins: { a:'any', b:'any' }, outs: { mesh:'any', points:'any', value:'float' } },
  CurveToMesh: { ins: { curve:'any', profile:'any', radius:'float' }, outs: { mesh:'any', points:'any', value:'float' } },
  MergePoints: { ins: { a:'any', b:'any' }, outs: { points:'any', value:'float' } },
  AlignPointsToDirection: { ins: { points:'any', dx:'float', dy:'float', dz:'float' }, outs: { points:'any', value:'float' } },
  ResamplePoints: { ins: { points:'any', step:'float' }, outs: { points:'any', value:'float' } },
  SetPointAttribute: { ins: { points:'any', value:'float' }, outs: { points:'any', value:'float' } },
  OffsetByAttribute: { ins: { points:'any', scale:'float' }, outs: { points:'any', value:'float' } },
  Group: { ins: { value:'any' }, outs: { value:'any' } },
  GroupInput: { ins: {}, outs: { value:'any', points:'any' } },
  GroupOutput: { ins: { value:'any', points:'any' }, outs: { value:'any', points:'any' } },
  BooleanUnion: { ins: { a:'any', b:'any' }, outs: { mesh:'any', points:'any', value:'any' } },
  BooleanDifference: { ins: { a:'any', b:'any' }, outs: { mesh:'any', points:'any', value:'any' } },
  BooleanIntersect: { ins: { a:'any', b:'any' }, outs: { mesh:'any', points:'any', value:'any' } },
  ExtrudeMesh: { ins: { mesh:'any', amount:'float' }, outs: { mesh:'any', points:'any', value:'any' } },
  BevelMesh: { ins: { mesh:'any', amount:'float' }, outs: { mesh:'any', points:'any', value:'any' } },
  SetMeshAttribute: { ins: { mesh:'any', value:'float' }, outs: { mesh:'any', points:'any', value:'float' } },
  GetMeshAttribute: { ins: { mesh:'any' }, outs: { value:'float', mesh:'any', points:'any' } },
  DistributePointsOnPath: { ins: { count:'float' }, outs: { points:'any', value:'float' } },
  TransformPoints: { ins: { points:'any', dx:'float', dy:'float', dz:'float', ry:'float', sx:'float', sy:'float', sz:'float' }, outs: { points:'any', value:'float' } },
  JitterPoints: { ins: { points:'any', amount:'float', seed:'float' }, outs: { points:'any', value:'float' } },
  RandomScalePoints: { ins: { points:'any', min:'float', max:'float', seed:'float' }, outs: { points:'any', value:'float' } },
  RandomRotatePoints: { ins: { points:'any', amount:'float', seed:'float' }, outs: { points:'any', value:'float' } },
  InstanceOnPoints: { ins: { points:'any' }, outs: { value:'float' } },
};
function portType(nodeType:string, port:string, dir:'in'|'out'): PortType {
  const def = NODE_PORTS[nodeType] || { ins:{in:'any'}, outs:{out:'any'} };
  return (dir==='in' ? def.ins[port] : def.outs[port]) || 'any';
}
function canConnect(fromType:PortType, toType:PortType){ return fromType==='any' || toType==='any' || fromType===toType; }

export function mountNodeGraphPanel(root: HTMLElement) {
  const panel = document.createElement('div');
  panel.className = 'panel node-graph-panel';
  panel.style.cssText = 'top:72px;left:330px;width:760px;height:420px;display:none;resize:both;overflow:hidden;';
  panel.innerHTML = `
    <header data-handle><span>Node Graph</span><span class="panel-sub">Phase 5 editor (minimal)</span></header>
    <div class="body" style="padding:8px;display:flex;flex-direction:column;gap:8px;height:calc(100% - 42px);">
      <div class="row" style="gap:6px;flex-wrap:wrap;align-items:center;">
        <input data-node-search placeholder="Search node..." style="width:140px" />
        <select data-node-type style="width:170px"></select>
        <button class="ghost small" data-add-selected>Add</button>
        <button class="ghost small" data-dup>Duplicate</button>
        <button class="ghost small" data-copy>Copy</button>
        <button class="ghost small" data-paste>Paste</button>
        <button class="ghost small" data-template-geom>Geom Template</button>
        <button class="ghost small" data-template-geoanim>Geo+Anim</button>
        <button class="ghost small" data-template-attrgeo>Attr Geo</button>
        <button class="ghost small" data-template-mesh>Mesh Ops</button>
        <button class="ghost small" data-layout>Auto Layout</button>
        <button class="ghost small" data-validate>Validate</button>
        <button class="ghost small" data-make-group>Make Group</button>
        <button class="ghost small" data-add-group>Add Group Node</button>
        <button class="ghost small" data-open-group>Open Group</button>
        <button class="ghost small" data-save-group>Save Group</button>
        <button class="ghost small danger-text" data-clear>Clear</button>
        <span class="muted small" data-status></span>
      </div>
      <div style="display:flex;gap:8px;min-height:0;flex:1;">
        <div data-canvas style="position:relative;flex:1;min-width:0;min-height:260px;background:#0c101a;border:1px solid #26304a;border-radius:8px;overflow:hidden;cursor:grab;">
          <div data-viewport style="position:absolute;inset:0;transform-origin:0 0;">
            <svg data-edges style="position:absolute;left:0;top:0;width:4000px;height:4000px;pointer-events:none;overflow:visible;"></svg>
            <div data-nodes style="position:absolute;left:0;top:0;width:4000px;height:4000px;"></div>
          </div>
          <div style="position:absolute;right:8px;bottom:8px;display:flex;gap:4px;">
            <button class="ghost small" data-zoom-in>+</button>
            <button class="ghost small" data-zoom-out>-</button>
            <button class="ghost small" data-zoom-fit>Fit</button>
          </div>
          <canvas data-minimap width="160" height="100" style="position:absolute;right:8px;top:8px;width:160px;height:100px;background:rgba(10,14,24,0.85);border:1px solid #334; border-radius:6px;"></canvas>
        </div>
        <div style="width:220px;display:flex;flex-direction:column;gap:6px;min-height:0;">
          <div class="muted small">Selected node</div>
          <div data-props class="muted small" style="white-space:pre-wrap;"></div>
          <label class="small">Prop ID<input data-prop-id style="width:100%" /></label>
          <label class="small">Value / A<input data-const-val type="number" step="0.1" style="width:100%" /></label>
          <label class="small">B / Min / Freq<input data-b-val type="number" step="0.1" style="width:100%" /></label>
          <label class="small">Target / Path / Light<input data-target-val style="width:100%" /></label>
          <label class="small">Property / Spacing<input data-propname-val style="width:100%" /></label>
          <label class="small">Count / NX<input data-count-val type="number" step="1" style="width:100%" /></label>
          <label class="small">Radius / NY<input data-radius-val type="number" step="0.1" style="width:100%" /></label>
          <label class="small">Seed / NZ<input data-seed-val type="number" step="1" style="width:100%" /></label>
          <button class="ghost small" data-apply-props>Apply</button>
          <button class="ghost small danger-text" data-delete>Delete Node</button>
          <div class="muted small" style="margin-top:4px;">Edges (click to delete)</div>
          <div data-edges-list style="overflow:auto;max-height:120px;font-size:11px;"></div>
        </div>
      </div>
      <div class="muted small">Drag nodes. Click an output dot then an input dot to connect. Unknown nodes stay in data but are not editable here.</div>
    </div>`;
  root.appendChild(panel);
  makePanelDraggable(panel, panel.querySelector<HTMLElement>('[data-handle]')!);

  const canvas = panel.querySelector<HTMLElement>('[data-canvas]')!;
  const viewport = panel.querySelector<HTMLElement>('[data-viewport]')!;
  const nodesLayer = panel.querySelector<HTMLElement>('[data-nodes]')!;
  const edgesSvg = panel.querySelector<SVGSVGElement>('[data-edges]')!;
  const previewPath = document.createElementNS('http://www.w3.org/2000/svg','path');
  previewPath.setAttribute('stroke','#ffd166'); previewPath.setAttribute('fill','none'); previewPath.setAttribute('stroke-width','2'); previewPath.setAttribute('stroke-dasharray','5 4');
  edgesSvg.appendChild(previewPath);
  const status = panel.querySelector<HTMLElement>('[data-status]')!;
  const propsBox = panel.querySelector<HTMLElement>('[data-props]')!;
  const propIdInput = panel.querySelector<HTMLInputElement>('[data-prop-id]')!;
  const constValInput = panel.querySelector<HTMLInputElement>('[data-const-val]')!;
  const bValInput = panel.querySelector<HTMLInputElement>('[data-b-val]')!;
  const targetInput = panel.querySelector<HTMLInputElement>('[data-target-val]')!;
  const propNameInput = panel.querySelector<HTMLInputElement>('[data-propname-val]')!;
  const countValInput = panel.querySelector<HTMLInputElement>('[data-count-val]')!;
  const radiusValInput = panel.querySelector<HTMLInputElement>('[data-radius-val]')!;
  const seedValInput = panel.querySelector<HTMLInputElement>('[data-seed-val]')!;
  const edgesList = panel.querySelector<HTMLElement>('[data-edges-list]')!;
  const minimap = panel.querySelector<HTMLCanvasElement>('[data-minimap]')!;

  let selectedNodeId: string | null = null;
  let pendingOut: { nodeId: string; port: string } | null = null;
  let editingGroupId: string | null = null;
  let drag: { nodeId: string; ox: number; oy: number; startX: number; startY: number } | null = null;
  let pan: { startX:number; startY:number; ox:number; oy:number } | null = null;
  let view = { x: 0, y: 0, scale: 1 };
  let mouseScene = { x: 0, y: 0 };
  const applyView = () => { viewport.style.transform = `translate(${view.x}px, ${view.y}px) scale(${view.scale})`; };
  applyView();

  const nodeTypes = Object.keys(NODE_PORTS);
  const typeSel = panel.querySelector<HTMLSelectElement>('[data-node-type]')!;
  const searchInput = panel.querySelector<HTMLInputElement>('[data-node-search]')!;
  const refreshTypeOptions = () => {
    const q = searchInput.value.trim().toLowerCase();
    const items = nodeTypes.filter(t => !q || t.toLowerCase().includes(q));
    typeSel.innerHTML = items.map(t => `<option value="${t}">${t}</option>`).join('') || '<option value="Constant">Constant</option>';
  };
  refreshTypeOptions();
  searchInput.addEventListener('input', refreshTypeOptions);
  const addNodeOfType = (type: string) => {
    const props: any = {};
    if (type === 'Constant') props.value = 1;
    if (type === 'SetPropPositionY' || type === 'SetPropPosition' || type === 'SetPropRotationY' || type === 'SetPropScaleUniform' || type === 'SetPropVisible' || type === 'SetPropRotation' || type === 'SetPropScale' || type === 'FollowPath') props.propId = getState().selectedPropId || '';
    if (type === 'FollowPath') { props.pathId = (getState().paths?.[0]?.id || ''); props.t = 0; }
    if (type === 'SetLightIntensity') { props.light = 'key'; props.value = 1; }
    if (type === 'SampleTrack') { props.target = 'light.key'; props.property = 'intensity'; }
    if (type === 'PathSample') { props.pathId = (getState().paths?.[0]?.id || ''); props.t = 0; }
    if (type === 'Remap') { props.inMin = 0; props.inMax = 1; props.outMin = 0; props.outMax = 1; }
    if (type === 'Oscillator') { props.amplitude = 1; props.frequency = 1; props.phase = 0; }
    if (type === 'MultiplyAdd') { props.a = 0; props.factor = 1; props.b = 0; }
    if (type === 'ScatterInstances') { props.propId = getState().selectedPropId || ''; props.count = 20; props.radius = 6; props.seed = 1; }
    if (type === 'GridInstances') { props.propId = getState().selectedPropId || ''; props.nx = 8; props.ny = 1; props.nz = 8; props.spacing = 1.5; }
    if (type === 'DistributeOnPathInstances') { props.propId = getState().selectedPropId || ''; props.pathId = (getState().paths?.[0]?.id || ''); props.count = 20; }
    if (type === 'GridPoints') { props.nx = 8; props.ny = 1; props.nz = 8; props.spacing = 1.5; }
    if (type === 'ScatterPoints') { props.count = 20; props.radius = 6; props.seed = 1; }
    if (type === 'LinePoints') { props.count = 10; props.ax=0; props.ay=0; props.az=0; props.bx=5; props.by=0; props.bz=0; }
    if (type === 'CirclePoints') { props.count = 12; props.radius = 3; }
    if (type === 'RandomRotatePoints') { props.amount = 6.283; props.seed = 1; }
    if (type === 'CurveCirclePoints') { props.count = 16; props.radius = 2; }
    if (type === 'MeshCubePoints') { props.count = 4; props.size = 1; }
    if (type === 'MeshCube') { props.size = 1; }
    if (type === 'MeshPlane') { props.size = 2; }
    if (type === 'TransformMesh') { props.dx=0; props.dy=0; props.dz=0; props.sx=1; props.sy=1; props.sz=1; props.ry=0; }
    if (type === 'CurveToMesh') { props.radius = 0.2; }
    if (type === 'ExtrudeMesh') { props.amount = 0.5; props.selectMode = 'all'; props.indices=''; props.axis='y'; props.dir=1; props.threshold=0.5; }
    if (type === 'BevelMesh') { props.amount = 0.15; props.selectMode = 'all'; props.indices=''; props.axis='y'; props.dir=1; props.threshold=0.5; }
    if (type === 'SetMeshAttribute') { props.name='attr'; props.domain='point'; props.value=1; }
    if (type === 'GetMeshAttribute') { props.name='attr'; }
    if (type === 'Group') { props.groupId = ''; }
    if (type === 'AlignPointsToDirection') { props.dx = 0; props.dy = 0; props.dz = 1; }
    if (type === 'ResamplePoints') { props.step = 2; }
    if (type === 'SetPointAttribute') { props.name = 'attr'; props.value = 1; }
    if (type === 'OffsetByAttribute') { props.name = 'attr'; props.axis = 'y'; props.scale = 1; }
    if (type === 'Saw') { props.period = 1; }
    if (type === 'AbsSine' || type === 'Noise1D') { props.frequency = 1; props.seed = 1; }
    if (type === 'PingPong') { props.length = 1; }
    if (type === 'Mix') { props.t = 0.5; }
    if (type === 'MergePoints') { }
    if (type === 'DistributePointsOnPath') { props.pathId = (getState().paths?.[0]?.id || ''); props.count = 20; }
    if (type === 'TransformPoints') { props.dx=0; props.dy=0; props.dz=0; props.ry=0; props.sx=1; props.sy=1; props.sz=1; }
    if (type === 'JitterPoints') { props.amount = 0.2; props.seed = 1; }
    if (type === 'RandomScalePoints') { props.min = 0.7; props.max = 1.3; props.seed = 1; }
    if (type === 'InstanceOnPoints') { props.propId = getState().selectedPropId || ''; }
    addGraphNode(type, props);
  };
  panel.querySelector('[data-add-selected]')?.addEventListener('click', () => addNodeOfType(typeSel.value || 'Constant'));
  panel.querySelector('[data-dup]')?.addEventListener('click', () => {
    const g = (getState() as any).graph;
    const n = g?.nodes?.find((x:any)=>x.id===selectedNodeId);
    if (!n) return;
    const id = addGraphNode(n.type, { ...(n.props||{}) });
    // place near original
    updateGraphNode(id, { x: (n.x||0) + 40, y: (n.y||0) + 40 });
  });
  let clipboardNode: any = null;
  panel.querySelector('[data-copy]')?.addEventListener('click', () => {
    const g = (getState() as any).graph;
    const n = g?.nodes?.find((x:any)=>x.id===selectedNodeId);
    if (n) clipboardNode = JSON.parse(JSON.stringify(n));
  });
  panel.querySelector('[data-paste]')?.addEventListener('click', () => {
    if (!clipboardNode) return;
    const id = addGraphNode(clipboardNode.type, { ...(clipboardNode.props||{}) });
    updateGraphNode(id, { x: (clipboardNode.x||0) + 40, y: (clipboardNode.y||0) + 40 });
  });
  panel.querySelector('[data-template-geom]')?.addEventListener('click', () => {
    const propId = getState().selectedPropId || '';
    const pathId = (getState().paths?.[0]?.id || '');
    const a = addGraphNode('GridPoints', { nx: 6, ny: 1, nz: 6, spacing: 1.2 });
    const b = addGraphNode('JitterPoints', { amount: 0.25, seed: 1 });
    const c = addGraphNode('InstanceOnPoints', { propId });
    addGraphEdge(a, 'points', b, 'points');
    addGraphEdge(b, 'points', c, 'points');
    // also add a path-based action example
    addGraphNode('DistributeOnPathInstances', { propId, pathId, count: 20 });
    status.textContent = 'Geometry template added (GridPoints->Jitter->InstanceOnPoints + DistributeOnPathInstances). Set prop/path then Apply.';
  });
  panel.querySelector('[data-template-geoanim]')?.addEventListener('click', () => {
    const propId = getState().selectedPropId || '';
    const t = addGraphNode('Time', {});
    const s = addGraphNode('Sin', {});
    const m = addGraphNode('Multiply', { b: 0.5 });
    const gp = addGraphNode('GridPoints', { nx: 5, ny: 1, nz: 5, spacing: 1.4 });
    const tp = addGraphNode('TransformPoints', { dx:0, dy:0, dz:0, ry:0, sx:1, sy:1, sz:1 });
    const out = addGraphNode('InstanceOnPoints', { propId });
    addGraphEdge(t,'value',s,'value');
    addGraphEdge(s,'value',m,'a');
    addGraphEdge(m,'value',tp,'dy');
    addGraphEdge(gp,'points',tp,'points');
    addGraphEdge(tp,'points',out,'points');
    status.textContent = 'Geo+Anim template added (Time->Sin->TransformPoints.dy -> InstanceOnPoints). Set prop and Apply.';
  });
  panel.querySelector('[data-template-attrgeo]')?.addEventListener('click', () => {
    const propId = getState().selectedPropId || '';
    const c = addGraphNode('CurveCirclePoints', { count: 24, radius: 4 });
    const attr = addGraphNode('SetPointAttribute', { name: 'offset', value: 1 });
    const off = addGraphNode('OffsetByAttribute', { name: 'offset', axis: 'y', scale: 0.5 });
    const rr = addGraphNode('RandomRotatePoints', { amount: 1.2, seed: 2 });
    const out = addGraphNode('InstanceOnPoints', { propId });
    addGraphEdge(c,'points',attr,'points');
    addGraphEdge(attr,'points',off,'points');
    addGraphEdge(off,'points',rr,'points');
    addGraphEdge(rr,'points',out,'points');
    status.textContent = 'Attr Geo template added (CurveCircle->Attribute->Offset->Rotate->Instance). Set prop and Apply.';
  });
  panel.querySelector('[data-template-mesh]')?.addEventListener('click', () => {
    const propId = getState().selectedPropId || '';
    const a = addGraphNode('MeshCube', { size: 1.2 });
    const b = addGraphNode('MeshCube', { size: 0.8 });
    const t = addGraphNode('TransformMesh', { dx: 0.6, dy: 0.4, dz: 0, ry: 0.5, sx:1, sy:1, sz:1 });
    const u = addGraphNode('BooleanUnion', {});
    const ex = addGraphNode('ExtrudeMesh', { amount: 0.4 });
    const bv = addGraphNode('BevelMesh', { amount: 0.08 });
    const tp = addGraphNode('MeshToPoints', {});
    const out = addGraphNode('InstanceOnPoints', { propId });
    addGraphEdge(b,'mesh',t,'mesh');
    addGraphEdge(a,'mesh',u,'a');
    addGraphEdge(t,'mesh',u,'b');
    addGraphEdge(u,'mesh',ex,'mesh');
    addGraphEdge(ex,'mesh',bv,'mesh');
    addGraphEdge(bv,'mesh',tp,'mesh');
    addGraphEdge(tp,'points',out,'points');
    status.textContent = 'Mesh Ops template added (Cube+Cube->Union->Extrude->Bevel->Points->Instances).';
  });
  panel.querySelector('[data-validate]')?.addEventListener('click', () => {
    const g:any = (getState() as any).graph; if (!g) { status.textContent='No graph.'; return; }
    const issues:string[] = [];
    const known = new Set(Object.keys(NODE_PORTS));
    const ids = new Set((g.nodes||[]).map((n:any)=>n.id));
    for (const n of (g.nodes||[])) {
      if (!known.has(n.type)) issues.push('Unknown node type: ' + n.type);
      if ((n.type==='InstanceOnPoints' || n.type==='SetPropPosition' || n.type==='SetPropRotationY') && !n.props?.propId) issues.push(n.type + ' missing propId');
      if ((n.type==='PathSample' || n.type==='DistributeOnPathInstances' || n.type==='DistributePointsOnPath' || n.type==='FollowPath') && !n.props?.pathId) issues.push(n.type + ' missing pathId');
    }
    for (const e of (g.edges||[])) { if (!ids.has(e.fromNode) || !ids.has(e.toNode)) issues.push('Dangling edge'); }
    const visiting = new Set<string>(); const visited = new Set<string>();
    const hasCycle = (id:string):boolean => { if(visiting.has(id)) return true; if(visited.has(id)) return false; visiting.add(id); for(const e of (g.edges||[])) if(e.fromNode===id && hasCycle(e.toNode)) return true; visiting.delete(id); visited.add(id); return false; };
    for (const n of (g.nodes||[])) if (hasCycle(n.id)) { issues.push('Cycle detected'); break; }
    status.textContent = issues.length ? ('Validation: ' + issues.slice(0,4).join(' | ') + (issues.length>4 ? (' (+' + (issues.length-4) + ')') : '')) : ('Validation OK (' + (g.nodes||[]).length + ' nodes, ' + (g.edges||[]).length + ' edges)');
  });
  panel.querySelector('[data-layout]')?.addEventListener('click', () => {
    const g:any = (getState() as any).graph; if (!g?.nodes?.length) return;
    const cols = Math.max(1, Math.ceil(Math.sqrt(g.nodes.length)));
    g.nodes.forEach((n:any, i:number) => { updateGraphNode(n.id, { x: 40 + (i % cols) * 220, y: 40 + Math.floor(i / cols) * 140 }); });
    status.textContent = 'Auto layout applied';
  });
  panel.querySelector('[data-clear]')?.addEventListener('click', () => { selectedNodeId = null; pendingOut = null; clearGraph(); });
  panel.querySelector('[data-make-group]')?.addEventListener('click', () => {
    const g:any = (getState() as any).graph; if (!g) return;
    const groupId = 'grp_' + Math.random().toString(36).slice(2,8);
    const groups = { ...(g.groups || {}) };
    // publish sockets: use GroupInput/GroupOutput nodes if present, else wrap whole graph
    groups[groupId] = { id: groupId, name: groupId, nodes: JSON.parse(JSON.stringify(g.nodes||[])), edges: JSON.parse(JSON.stringify(g.edges||[])), inputs:['value','points','mesh'], outputs:['value','points','mesh'] };
    setState({ graph: { ...g, groups } as any, dirty: true } as any);
    status.textContent = `Group saved: ${groupId} (published sockets: value/points/mesh). Use Add Group Node and set groupId.`;
  });
  panel.querySelector('[data-add-group]')?.addEventListener('click', () => {
    const g:any = (getState() as any).graph; const ids = Object.keys((g?.groups)||{});
    const groupId = ids[ids.length-1] || '';
    const id = addGraphNode('Group', { groupId });
    selectedNodeId = id;
    status.textContent = groupId ? `Group node added (${groupId})` : 'Group node added (set groupId in Target field).';
  });
  panel.querySelector('[data-open-group]')?.addEventListener('click', () => {
    const g:any = (getState() as any).graph; if(!g) return;
    const sel = (g.nodes||[]).find((n:any)=>n.id===selectedNodeId);
    const groupId = sel?.props?.groupId || Object.keys(g.groups||{}).slice(-1)[0];
    const def = groupId ? (g.groups||{})[groupId] : null;
    if (!groupId || !def) { status.textContent = 'Select a Group node (or create one) with a valid groupId.'; return; }
    // save current root graph as __root before opening
    const groups = { ...(g.groups||{}) };
    if (!editingGroupId) groups.__root = { id:'__root', name:'Root', nodes: JSON.parse(JSON.stringify(g.nodes||[])), edges: JSON.parse(JSON.stringify(g.edges||[])), inputs:[], outputs:[] };
    editingGroupId = groupId;
    setState({ graph: { ...(g||{}), nodes: JSON.parse(JSON.stringify(def.nodes||[])), edges: JSON.parse(JSON.stringify(def.edges||[])), groups } as any, dirty:true } as any);
    status.textContent = `Editing group: ${groupId}. Use Save Group to publish back.`;
  });
  panel.querySelector('[data-save-group]')?.addEventListener('click', () => {
    const g:any = (getState() as any).graph; if(!g) return;
    const groups = { ...(g.groups||{}) };
    if (editingGroupId) {
      const inputs = (g.nodes||[]).filter((n:any)=>n.type==='GroupInput').map((_:any,i:number)=>`in${i+1}`);
      const outputs = (g.nodes||[]).filter((n:any)=>n.type==='GroupOutput').map((_:any,i:number)=>`out${i+1}`);
      groups[editingGroupId] = { id: editingGroupId, name: editingGroupId, nodes: JSON.parse(JSON.stringify(g.nodes||[])), edges: JSON.parse(JSON.stringify(g.edges||[])), inputs: inputs.length?inputs:['value','points','mesh'], outputs: outputs.length?outputs:['value','points','mesh'] };
      const root = groups.__root;
      editingGroupId = null;
      if (root) {
        setState({ graph: { ...(g||{}), nodes: JSON.parse(JSON.stringify(root.nodes||[])), edges: JSON.parse(JSON.stringify(root.edges||[])), groups } as any, dirty:true } as any);
        status.textContent = 'Group saved and root graph restored.';
      } else {
        setState({ graph: { ...(g||{}), groups } as any, dirty:true } as any);
        status.textContent = 'Group saved.';
      }
    } else {
      // publish sockets for selected group def
      const sel = (g.nodes||[]).find((n:any)=>n.id===selectedNodeId);
      const gid = sel?.props?.groupId || Object.keys(groups).slice(-1)[0];
      if (gid && groups[gid]) { groups[gid] = { ...groups[gid], inputs:['value','points','mesh'], outputs:['value','points','mesh'] }; setState({ graph: { ...g, groups } as any, dirty:true } as any); status.textContent = `Published sockets for ${gid}.`; }
      else status.textContent = 'No group selected to save/publish.';
    }
  });
  panel.querySelector('[data-delete]')?.addEventListener('click', () => { if (selectedNodeId) { removeGraphNode(selectedNodeId); selectedNodeId = null; } });
  panel.querySelector('[data-apply-props]')?.addEventListener('click', () => {
    if (!selectedNodeId) return;
    const g = (getState() as any).graph;
    const n = g?.nodes?.find((x:any)=>x.id===selectedNodeId);
    if (!n) return;
    const p: any = { ...(n.props||{}) };
    if (propIdInput.value) p.propId = propIdInput.value;
    if (constValInput.value !== '') {
      if (n.type === 'Oscillator') p.amplitude = Number(constValInput.value);
      else if (n.type === 'Remap') p.inMin = Number(constValInput.value);
      else if (n.type === 'MultiplyAdd') p.a = Number(constValInput.value);
      else p.value = Number(constValInput.value);
    }
    if (bValInput.value !== '') {
      if (n.type === 'Oscillator') p.frequency = Number(bValInput.value);
      else if (n.type === 'Remap') p.inMax = Number(bValInput.value);
      else if (n.type === 'Clamp') p.min = Number(bValInput.value);
      else p.b = Number(bValInput.value);
    }
    if (targetInput.value !== '') {
      if (n.type === 'SampleTrack') p.target = targetInput.value;
      else if (n.type === 'PathSample' || n.type === 'FollowPath') p.pathId = targetInput.value;
      else if (n.type === 'SetLightIntensity') p.light = targetInput.value;
    }
    if (propNameInput.value !== '') {
      if (n.type === 'SampleTrack') p.property = propNameInput.value;
      if (n.type === 'GridInstances' || n.type === 'GridPoints') p.spacing = Number(propNameInput.value);
      if (n.type === 'MultiplyAdd') p.factor = Number(propNameInput.value);
      if (n.type === 'Backdrop' && propNameInput.value.includes(',')) { const [w,h]=propNameInput.value.split(',').map(Number); if(Number.isFinite(w)) p.w=w; if(Number.isFinite(h)) p.h=h; }
    }
    if (n.type === 'Comment' && targetInput.value !== '') p.text = targetInput.value;
    if (n.type === 'Backdrop' && targetInput.value !== '') p.title = targetInput.value;
    // Remap outputs via property field as "outMin,outMax" convenience
    if (n.type === 'Remap' && propNameInput.value.includes(',')) {
      const [om, ox] = propNameInput.value.split(',').map(Number);
      if (Number.isFinite(om)) p.outMin = om;
      if (Number.isFinite(ox)) p.outMax = ox;
    }
    if (['ScatterInstances','DistributeOnPathInstances','GridInstances','GridPoints','ScatterPoints','DistributePointsOnPath','JitterPoints','InstanceOnPoints','TransformPoints','RandomScalePoints','RandomRotatePoints','CirclePoints','LinePoints','CurveCirclePoints','MeshCubePoints','ResamplePoints','AlignPointsToDirection','SetPointAttribute','OffsetByAttribute'].includes(n.type)) {
      if (targetInput.value !== '') p.pathId = targetInput.value;
      if (countValInput.value !== '') {
        if (n.type === 'GridInstances' || n.type === 'GridPoints') p.nx = Number(countValInput.value);
        else if (n.type === 'JitterPoints') p.amount = Number(countValInput.value);
        else if (n.type === 'RandomRotatePoints') p.amount = Number(countValInput.value);
        else if (n.type === 'ResamplePoints') p.step = Math.max(1, Math.floor(Number(countValInput.value)));
        else if (n.type === 'MeshCubePoints') p.count = Math.max(2, Math.floor(Number(countValInput.value)));
        else p.count = Number(countValInput.value);
      }
      if (radiusValInput.value !== '') { if (n.type === 'GridInstances' || n.type === 'GridPoints') p.ny = Number(radiusValInput.value); else if (n.type === 'MeshCubePoints') p.size = Number(radiusValInput.value); else p.radius = Number(radiusValInput.value); }
      if (seedValInput.value !== '') { if (n.type === 'GridInstances' || n.type === 'GridPoints') p.nz = Number(seedValInput.value); else p.seed = Number(seedValInput.value); }
      if (propIdInput.value) p.propId = propIdInput.value;
      if (n.type === 'TransformPoints') { if (constValInput.value!=='') p.dx = Number(constValInput.value); if (bValInput.value!=='') p.dy = Number(bValInput.value); if (radiusValInput.value!=='') p.ry = Number(radiusValInput.value); if (seedValInput.value!=='') p.dz = Number(seedValInput.value); }
      if (n.type === 'RandomScalePoints') { if (constValInput.value!=='') p.min = Number(constValInput.value); if (bValInput.value!=='') p.max = Number(bValInput.value); if (seedValInput.value!=='') p.seed = Number(seedValInput.value); }
      if (n.type === 'AlignPointsToDirection') { if (constValInput.value!=='') p.dx = Number(constValInput.value); if (bValInput.value!=='') p.dy = Number(bValInput.value); if (seedValInput.value!=='') p.dz = Number(seedValInput.value); }
      if (n.type === 'SetPointAttribute') { if (propNameInput.value!=='') p.name = propNameInput.value; if (constValInput.value!=='') p.value = Number(constValInput.value); }
      if (n.type === 'OffsetByAttribute') { if (propNameInput.value!=='') p.name = propNameInput.value; if (targetInput.value!=='') p.axis = targetInput.value; if (constValInput.value!=='') p.scale = Number(constValInput.value); }
    }
    if (n.type === 'Saw' && propNameInput.value!=='') p.period = Number(propNameInput.value);
    if ((n.type === 'Noise1D' || n.type === 'AbsSine') && propNameInput.value!=='') p.frequency = Number(propNameInput.value);
    if ((n.type === 'Noise1D') && seedValInput.value!=='') p.seed = Number(seedValInput.value);
    if (n.type === 'PingPong' && propNameInput.value!=='') p.length = Number(propNameInput.value);
    if (n.type === 'Mix' && constValInput.value!=='') p.t = Number(constValInput.value);
    if ((n.type === 'MeshCube' || n.type === 'MeshPlane' || n.type === 'CurveToMesh') && radiusValInput.value!=='') { if (n.type==='CurveToMesh') p.radius = Number(radiusValInput.value); else p.size = Number(radiusValInput.value); }
    if ((n.type === 'ExtrudeMesh' || n.type === 'BevelMesh') && constValInput.value!=='') p.amount = Number(constValInput.value);
    if ((n.type === 'ExtrudeMesh' || n.type === 'BevelMesh')) { if (targetInput.value!=='') p.selectMode = targetInput.value; if (propNameInput.value!=='') p.indices = propNameInput.value; }
    if (n.type === 'TransformMesh') { if (constValInput.value!=='') p.dx = Number(constValInput.value); if (bValInput.value!=='') p.dy = Number(bValInput.value); if (seedValInput.value!=='') p.dz = Number(seedValInput.value); if (radiusValInput.value!=='') p.ry = Number(radiusValInput.value); }
    if (n.type === 'Group' && targetInput.value!=='') p.groupId = targetInput.value;
    if (n.type === 'SetMeshAttribute') { if (propNameInput.value!=='') p.name = propNameInput.value; if (targetInput.value!=='') p.domain = targetInput.value; if (constValInput.value!=='') p.value = Number(constValInput.value); }
    if (n.type === 'GetMeshAttribute') { if (propNameInput.value!=='') p.name = propNameInput.value; }
    updateGraphNode(selectedNodeId, { props: p }, { history: true });
  });

  panel.addEventListener('pointerdown', () => { (window as any).__studioLastPanel = 'nodes'; });
  minimap.addEventListener('click', (e) => {
    const g:any = (getState() as any).graph; const nodes = (g?.nodes||[]) as any[]; if (!nodes.length) return;
    let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
    for (const n of nodes) { minX=Math.min(minX,n.x||0); minY=Math.min(minY,n.y||0); maxX=Math.max(maxX,(n.x||0)+140); maxY=Math.max(maxY,(n.y||0)+60); }
    const pad=40; minX-=pad; minY-=pad; maxX+=pad; maxY+=pad;
    const s = Math.min(minimap.width / Math.max(1,(maxX-minX)), minimap.height / Math.max(1,(maxY-minY)));
    const r = minimap.getBoundingClientRect();
    const mx = (e.clientX - r.left) * (minimap.width / r.width);
    const my = (e.clientY - r.top) * (minimap.height / r.height);
    const worldX = minX + mx / s; const worldY = minY + my / s;
    view.x = canvas.clientWidth/2 - worldX * view.scale;
    view.y = canvas.clientHeight/2 - worldY * view.scale;
    applyView();
  });
  canvas.addEventListener('pointerdown', (e) => {
    if ((e.target as HTMLElement).closest('[data-node-card],[data-zoom-in],[data-zoom-out],[data-zoom-fit],[data-in],[data-out]')) return;
    pan = { startX: e.clientX, startY: e.clientY, ox: view.x, oy: view.y };
    canvas.style.cursor = 'grabbing';
  });
  canvas.addEventListener('pointermove', (e) => {
    const rect = canvas.getBoundingClientRect();
    mouseScene = { x: (e.clientX - rect.left - view.x) / view.scale, y: (e.clientY - rect.top - view.y) / view.scale };
    if (drag) {
      const x = drag.ox + (e.clientX - drag.startX) / view.scale;
      const y = drag.oy + (e.clientY - drag.startY) / view.scale;
      updateGraphNode(drag.nodeId, { x: Math.max(0, x), y: Math.max(0, y) });
      return;
    }
    if (pan) {
      view.x = pan.ox + (e.clientX - pan.startX);
      view.y = pan.oy + (e.clientY - pan.startY);
      applyView();
    }
    // preview
    if (pendingOut) {
      const g = (getState() as any).graph || { nodes: [] };
      const a = (g.nodes||[]).find((n:any)=>n.id===pendingOut!.nodeId);
      if (a) {
        const aPorts = NODE_PORTS[a.type] || { ins:{in:'any' as PortType}, outs:{out:'any' as PortType} };
        const aOuts = Object.keys(aPorts.outs);
        const ax = (a.x||20) + 132; const ay = (a.y||20) + 30 + Math.max(0, aOuts.indexOf(pendingOut.port)) * 16;
        const dx = Math.max(30, Math.abs(mouseScene.x-ax)*0.5);
        previewPath.setAttribute('d', `M ${ax} ${ay} C ${ax+dx} ${ay}, ${mouseScene.x-dx} ${mouseScene.y}, ${mouseScene.x} ${mouseScene.y}`);
        previewPath.style.display = '';
      }
    } else {
      previewPath.style.display = 'none';
    }
  });
  window.addEventListener('pointerup', () => { drag = null; pan = null; canvas.style.cursor = 'grab'; });
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.1 : 0.9;
    const next = Math.max(0.3, Math.min(2.5, view.scale * factor));
    const rect = canvas.getBoundingClientRect();
    const cx = e.clientX - rect.left;
    const cy = e.clientY - rect.top;
    const wx = (cx - view.x) / view.scale;
    const wy = (cy - view.y) / view.scale;
    view.scale = next;
    view.x = cx - wx * view.scale;
    view.y = cy - wy * view.scale;
    applyView();
  }, { passive: false });
  panel.querySelector('[data-zoom-in]')?.addEventListener('click', () => { view.scale = Math.min(2.5, view.scale * 1.1); applyView(); });
  panel.querySelector('[data-zoom-out]')?.addEventListener('click', () => { view.scale = Math.max(0.3, view.scale * 0.9); applyView(); });
  panel.querySelector('[data-zoom-fit]')?.addEventListener('click', () => {
    const g:any = (getState() as any).graph;
    const nodes = (g?.nodes||[]) as any[];
    if (!nodes.length) { view = { x: 10, y: 10, scale: 1 }; applyView(); return; }
    let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
    for (const n of nodes) { minX=Math.min(minX,n.x||0); minY=Math.min(minY,n.y||0); maxX=Math.max(maxX,(n.x||0)+180); maxY=Math.max(maxY,(n.y||0)+100); }
    const pad=40; const w = Math.max(1, canvas.clientWidth - 20); const h = Math.max(1, canvas.clientHeight - 20);
    const s = Math.max(0.3, Math.min(1.5, Math.min(w/(maxX-minX+pad*2), h/(maxY-minY+pad*2))));
    view.scale = s; view.x = 10 - (minX-pad)*s; view.y = 10 - (minY-pad)*s; applyView();
  });
  minimap.addEventListener('pointerdown', (e) => {
    const mm = (minimap as any)._mm; if (!mm) return;
    const rect = minimap.getBoundingClientRect();
    const mx = (e.clientX - rect.left) * (minimap.width / rect.width);
    const my = (e.clientY - rect.top) * (minimap.height / rect.height);
    const wx = mx / mm.s + mm.minX;
    const wy = my / mm.s + mm.minY;
    view.x = canvas.clientWidth/2 - wx * view.scale;
    view.y = canvas.clientHeight/2 - wy * view.scale;
    applyView();
  });

  function render() {
    const g = (getState() as any).graph || { nodes: [], edges: [] };
    nodesLayer.innerHTML = '';
    edgesSvg.innerHTML = '';
    edgesSvg.appendChild(previewPath);

    // edges
    for (const e of g.edges as any[]) {
      const fromEl = nodesLayer.querySelector(`[data-node-id="${e.fromNode}"][data-port-out="${e.fromPort}"]`) as HTMLElement | null;
      const toEl = nodesLayer.querySelector(`[data-node-id="${e.toNode}"][data-port-in="${e.toPort}"]`) as HTMLElement | null;
      // will draw after nodes exist; so compute using node positions/ports
    }

    for (const n of g.nodes as any[]) {
      const known = !!NODE_PORTS[n.type];
      const ports = NODE_PORTS[n.type] || { ins: { in:'any' as PortType }, outs: { out:'any' as PortType } };
      const ins = Object.keys(ports.ins);
      const outs = Object.keys(ports.outs);
      const isFrame = n.type === 'Backdrop';
      const isComment = n.type === 'Comment';
      const el = document.createElement('div');
      el.dataset.nodeCard = '1';
      const baseBg = !known ? '#3a3a3a' : isFrame ? 'rgba(90,120,180,0.18)' : isComment ? 'rgba(255,240,150,0.12)' : '#161c2d';
      const border = selectedNodeId===n.id ? '#6aa8ff' : (!known ? '#888' : '#2f395a');
      const w = isFrame ? Math.max(220, Number(n.props?.w||260)) : 130;
      const h = isFrame ? Math.max(120, Number(n.props?.h||140)) : undefined;
      el.style.cssText = `position:absolute;left:${n.x||20}px;top:${n.y||20}px;min-width:${w}px;${h?`min-height:${h}px;`:''}background:${baseBg};border:1px solid ${border};border-radius:8px;padding:6px;font-size:11px;color:${!known?'#eee':'#dbe3ff'};user-select:none;${isFrame?'z-index:0;':''}`;
      const summary = n.type==='Constant' ? `v=${n.props?.value ?? 0}`
        : (n.type==='SetPropPositionY' || n.type==='SetPropPosition' || n.type==='SetPropRotationY' || n.type==='SetPropScaleUniform' || n.type==='SetPropVisible') ? `prop=${(n.props?.propId||'').slice(0,6)}`
        : n.type==='SampleTrack' ? `${n.props?.target||''}.${n.props?.property||''}`
        : n.type==='PathSample' ? `path=${(n.props?.pathId||'').slice(0,6)}`
        : n.type==='SetLightIntensity' ? `${n.props?.light||'key'}`
        : n.type==='Comment' ? String(n.props?.text || 'Comment')
        : n.type==='Backdrop' ? String(n.props?.title || 'Frame')
        : !known ? 'Unknown node (preserved)' : '';
      const collapsed = !!n.props?.collapsed;
      el.innerHTML = `<div data-drag-handle style="font-weight:600;margin-bottom:4px;cursor:move;display:flex;justify-content:space-between;gap:6px;"><span>${!known ? 'âš  ' : ''}${n.type}</span><button data-collapse style="background:none;border:none;color:#9fb2de;cursor:pointer;padding:0 2px;">${collapsed?'â–¸':'â–¾'}</button></div>
        ${collapsed ? '' : `<div style="display:flex;justify-content:space-between;gap:8px;">
          <div>${ins.map(p=>`<div data-in="${p}" style="cursor:pointer;color:#9fb2de;">â— ${p}</div>`).join('')}</div>
          <div>${outs.map(p=>`<div data-out="${p}" style="cursor:pointer;color:#ffd166;text-align:right;">${p} â—</div>`).join('')}</div>
        </div>
        <div style="margin-top:4px;color:#8ea0c8;min-height:14px;white-space:pre-wrap;">${summary}</div>`}`;
      el.addEventListener('pointerdown', (ev) => {
        if ((ev.target as HTMLElement).closest('[data-in],[data-out],[data-collapse]')) return;
        selectedNodeId = n.id;
        drag = { nodeId: n.id, ox: n.x||20, oy: n.y||20, startX: ev.clientX, startY: ev.clientY };
        (ev.currentTarget as HTMLElement).setPointerCapture?.((ev as PointerEvent).pointerId);
      });
      el.querySelector('[data-collapse]')?.addEventListener('click', (ev) => { ev.stopPropagation(); updateGraphNode(n.id, { props: { ...(n.props||{}), collapsed: !n.props?.collapsed } }); });
      el.querySelectorAll<HTMLElement>('[data-out]').forEach(pEl => pEl.addEventListener('click', (ev) => {
        ev.stopPropagation();
        pendingOut = { nodeId: n.id, port: pEl.dataset.out! };
        status.textContent = `Connecting from ${n.type}.${pEl.dataset.out}...`;
      }));
      el.querySelectorAll<HTMLElement>('[data-in]').forEach(pEl => pEl.addEventListener('click', (ev) => {
        ev.stopPropagation();
        if (!pendingOut) return;
        const fromNode = (g.nodes as any[]).find((x:any)=>x.id===pendingOut!.nodeId);
        const fromT = fromNode ? portType(fromNode.type, pendingOut.port, 'out') : 'any';
        const toT = portType(n.type, pEl.dataset.in!, 'in');
        if (!canConnect(fromT, toT)) {
          status.textContent = `Type mismatch: ${fromT} -> ${toT}`;
          pendingOut = null;
          return;
        }
        addGraphEdge(pendingOut.nodeId, pendingOut.port, n.id, pEl.dataset.in!);
        status.textContent = 'Connected';
        pendingOut = null;
      }));
      nodesLayer.appendChild(el);
    }

    // draw edges after nodes rendered
    const nodePos = new Map<string, any>();
    for (const n of g.nodes as any[]) nodePos.set(n.id, n);
    for (const e of g.edges as any[]) {
      const a = nodePos.get(e.fromNode); const b = nodePos.get(e.toNode); if (!a || !b) continue;
      const aPorts = NODE_PORTS[a.type] || { ins: { in:'any' as PortType }, outs: { out:'any' as PortType } };
      const bPorts = NODE_PORTS[b.type] || { ins: { in:'any' as PortType }, outs: { out:'any' as PortType } };
      const aOuts = Object.keys(aPorts.outs); const bIns = Object.keys(bPorts.ins);
      const ax = (a.x||20) + 132; const ay = (a.y||20) + 30 + Math.max(0, aOuts.indexOf(e.fromPort)) * 16;
      const bx = (b.x||20) + 2; const by = (b.y||20) + 30 + Math.max(0, bIns.indexOf(e.toPort)) * 16;
      const path = document.createElementNS('http://www.w3.org/2000/svg','path');
      const dx = Math.max(30, Math.abs(bx-ax)*0.5);
      path.setAttribute('d', `M ${ax} ${ay} C ${ax+dx} ${ay}, ${bx-dx} ${by}, ${bx} ${by}`);
      path.setAttribute('stroke', '#7c9cff'); path.setAttribute('fill','none'); path.setAttribute('stroke-width','2');
      path.style.pointerEvents = 'stroke';
      path.style.cursor = 'pointer';
      path.addEventListener('click', (ev) => { ev.stopPropagation(); removeGraphEdge(e.id); status.textContent = 'Edge deleted'; });
      edgesSvg.appendChild(path);
    }

    const sel = (g.nodes as any[]).find((n:any)=>n.id===selectedNodeId);
    const hint = !sel ? '' :
      sel.type==='MultiplyAdd' ? 'A*factor+B (use A, B, Property=factor)' :
      sel.type==='ScatterInstances' ? 'Uses Prop ID, Count/NX, Radius/NY, Seed/NZ' :
      sel.type==='GridInstances' ? 'Uses Prop ID, Count/NX, Radius/NY, Seed/NZ, Property/Spacing' :
      sel.type==='DistributeOnPathInstances' ? 'Uses Prop ID, Target/Path, Count/NX' :
      sel.type==='GridPoints' ? 'Count/NX,Radius/NY,Seed/NZ, Property=spacing' :
      sel.type==='ScatterPoints' ? 'Count, Radius, Seed (Count/NX,Radius/NY,Seed/NZ fields)' :
      sel.type==='DistributePointsOnPath' ? 'Target/Path, Count/NX' :
      sel.type==='TransformPoints' ? 'Uses A=dx,B=dy,Value=dz, Property=ry,sx,sy,sz (manual via props)' :
      sel.type==='JitterPoints' ? 'Count/NX=amount, Seed/NZ' :
      sel.type==='RandomScalePoints' ? 'A=min, B=max, Seed/NZ' :
      sel.type==='RandomRotatePoints' ? 'Count/NX=amount, Seed/NZ' :
      sel.type==='CirclePoints' || sel.type==='CurveCirclePoints' ? 'Count/NX, Radius/NY' :
      sel.type==='MeshCubePoints' ? 'Count/NX (per axis), Radius/NY=size' :
      sel.type==='AlignPointsToDirection' ? 'A=dx, B=dy, Seed/NZ=dz' :
      sel.type==='ResamplePoints' ? 'Count/NX=step' :
      sel.type==='SetPointAttribute' ? 'Property=name, A=value' :
      sel.type==='OffsetByAttribute' ? 'Property=name, Target/axis, A=scale' :
      sel.type==='Saw' || sel.type==='PingPong' ? 'Property=period/length' :
      sel.type==='Noise1D' || sel.type==='AbsSine' ? 'Property=frequency, Seed' :
      sel.type==='Mix' ? 'A=t (mix amount)' :
      sel.type==='InstanceOnPoints' ? 'Uses Prop ID (points from input)' :
      sel.type==='Comment' ? 'Use Target for text' :
      sel.type==='Backdrop' ? 'Use Target=title, Property=w,h' : '';
    propsBox.textContent = sel ? `id: ${sel.id.slice(0,8)}\ntype: ${sel.type}${hint ? `\n${hint}` : ''}\n${JSON.stringify(sel.props||{})}` : '(none)';
    if (sel && document.activeElement !== propIdInput) propIdInput.value = sel.props?.propId || '';
    if (sel && document.activeElement !== constValInput) {
      let v: any = sel.props?.value;
      if (sel.type === 'Oscillator') v = sel.props?.amplitude;
      else if (sel.type === 'Remap') v = sel.props?.inMin;
      else if (sel.type === 'MultiplyAdd') v = sel.props?.a;
      else if (sel.type === 'TransformPoints' || sel.type === 'AlignPointsToDirection' || sel.type === 'TransformMesh') v = sel.props?.dx;
      else if (sel.type === 'ExtrudeMesh' || sel.type === 'BevelMesh') v = sel.props?.amount ?? 0.2;
      else if (sel.type === 'SetPointAttribute') v = sel.props?.value ?? 1;
      else if (sel.type === 'OffsetByAttribute') v = sel.props?.scale ?? 1;
      else if (sel.type === 'Mix') v = sel.props?.t ?? 0.5;
      constValInput.value = String(v ?? (sel.type === 'Constant' ? 1 : 0));
    }
    if (sel && document.activeElement !== bValInput) {
      let v: any = sel.props?.b ?? sel.props?.min ?? 0;
      if (sel.type === 'Oscillator') v = sel.props?.frequency;
      else if (sel.type === 'Remap') v = sel.props?.inMax;
      else if (sel.type === 'TransformPoints' || sel.type === 'AlignPointsToDirection' || sel.type === 'TransformMesh') v = sel.props?.dy;
      bValInput.value = String(v ?? 0);
    }
    if (sel && document.activeElement !== targetInput) targetInput.value = sel.props?.target || sel.props?.pathId || sel.props?.light || sel.props?.title || sel.props?.text || sel.props?.axis || sel.props?.groupId || sel.props?.selectMode || sel.props?.domain || '';
    if (sel && document.activeElement !== propNameInput) propNameInput.value = sel.props?.property || sel.props?.name || sel.props?.indices || (sel.type === 'Remap' ? `${sel.props?.outMin ?? 0},${sel.props?.outMax ?? 1}` : ((sel?.type==='GridInstances'||sel?.type==='GridPoints') ? String(sel.props?.spacing ?? 1.5) : (sel?.type==='Backdrop' ? `${sel.props?.w ?? 260},${sel.props?.h ?? 140}` : (sel?.type==='MultiplyAdd' ? String(sel.props?.factor ?? 1) : (sel?.type==='Saw' ? String(sel.props?.period ?? 1) : (sel?.type==='Noise1D'||sel?.type==='AbsSine' ? String(sel.props?.frequency ?? 1) : (sel?.type==='PingPong' ? String(sel.props?.length ?? 1) : '')))))));
    if (sel && document.activeElement !== countValInput) countValInput.value = String(sel.props?.count ?? sel.props?.nx ?? sel.props?.step ?? (sel.type==='RandomRotatePoints' ? (sel.props?.amount ?? '') : ''));
    if (sel && document.activeElement !== radiusValInput) radiusValInput.value = String(sel.props?.radius ?? sel.props?.ny ?? sel.props?.ry ?? sel.props?.size ?? '');
    if (sel && document.activeElement !== seedValInput) seedValInput.value = String(sel.props?.seed ?? sel.props?.nz ?? sel.props?.dz ?? '');
    edgesList.innerHTML = '';
    for (const e of g.edges as any[]) {
      const row = document.createElement('div');
      row.style.cssText = 'display:flex;justify-content:space-between;gap:4px;margin:2px 0;';
      const a = (g.nodes||[]).find((n:any)=>n.id===e.fromNode);
      const b = (g.nodes||[]).find((n:any)=>n.id===e.toNode);
      row.innerHTML = `<span style="overflow:hidden;text-overflow:ellipsis;">${a?.type||'?'}â†’${b?.type||'?'}:${e.toPort}</span>`;
      const del = document.createElement('button');
      del.className = 'ghost small danger-text'; del.textContent = 'x';
      del.addEventListener('click', () => removeGraphEdge(e.id));
      row.appendChild(del);
      edgesList.appendChild(row);
    }
    if (!pendingOut) { status.textContent = `${g.nodes.length} nodes, ${g.edges.length} edges`; previewPath.style.display='none'; }

    // minimap
    const mm = minimap.getContext('2d');
    if (mm) {
      mm.clearRect(0,0,minimap.width,minimap.height);
      mm.fillStyle = 'rgba(255,255,255,0.04)';
      mm.fillRect(0,0,minimap.width,minimap.height);
      const nodes = (g.nodes as any[]);
      if (nodes.length) {
        let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
        for (const n of nodes) { minX=Math.min(minX,n.x||0); minY=Math.min(minY,n.y||0); maxX=Math.max(maxX,(n.x||0)+140); maxY=Math.max(maxY,(n.y||0)+60); }
        const pad=40; minX-=pad; minY-=pad; maxX+=pad; maxY+=pad;
        const sx = minimap.width / Math.max(1,(maxX-minX));
        const sy = minimap.height / Math.max(1,(maxY-minY));
        const s = Math.min(sx, sy);
        for (const n of nodes) {
          mm.fillStyle = n.id===selectedNodeId ? '#6aa8ff' : '#6f7f9f';
          mm.fillRect(( (n.x||0)-minX)*s, ((n.y||0)-minY)*s, 10, 6);
        }
        // viewport rect
        const vw = canvas.clientWidth / view.scale;
        const vh = canvas.clientHeight / view.scale;
        const vx = (-view.x) / view.scale;
        const vy = (-view.y) / view.scale;
        mm.strokeStyle = '#ffd166';
        mm.lineWidth = 1;
        mm.strokeRect((vx-minX)*s, (vy-minY)*s, vw*s, vh*s);
        (minimap as any)._mm = { minX, minY, s };
      }
    }
  }

  window.addEventListener('keydown', (e) => {
    const tag = (e.target as HTMLElement | null)?.tagName?.toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select' || (e.target as HTMLElement | null)?.isContentEditable) return;
    if (panel.style.display === 'none') return;
    if ((window as any).__studioLastPanel && (window as any).__studioLastPanel !== 'nodes') return;
    if (e.key === 'Escape') { pendingOut = null; selectedNodeId = null; previewPath.style.display='none'; status.textContent = 'Selection cleared'; return; }
    if ((e.key === 'Delete' || e.key === 'Backspace') && selectedNodeId) {
      removeGraphNode(selectedNodeId);
      selectedNodeId = null;
      status.textContent = 'Node deleted';
      e.preventDefault();
    }
  });

  return render;
}
