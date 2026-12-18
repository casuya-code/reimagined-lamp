import type { NodeGraph } from '../types/studio.types';

type EvalContext = {
  time: number;
  frame: number;
  fps: number;
  getPropPosition: (id: string) => [number,number,number] | null;
  setPropPosition: (id: string, pos: [number,number,number]) => void;
  getPropTransform?: (id: string) => { position:[number,number,number]; rotation:[number,number,number]; scale:[number,number,number] } | null;
  setPropTransform?: (id: string, t: { position?:[number,number,number]; rotation?:[number,number,number]; scale?:[number,number,number] }) => void;
  setPropVisible?: (id: string, visible: boolean) => void;
  setLightIntensity?: (name: 'key'|'fill'|'rim', v: number) => void;
  setMaterial?: (patch: Record<string, number>) => void;
  setExposure?: (v: number) => void;
  sampleTrack?: (target: string, property: string, time: number) => number | null;
  samplePath?: (pathId: string, t: number) => [number,number,number] | null;
  setCameraFov?: (v: number) => void;
  scatterInstances?: (propId: string, count: number, radius: number, seed: number) => void;
  gridInstances?: (propId: string, nx: number, ny: number, nz: number, spacing: number) => void;
  distributeOnPath?: (propId: string, pathId: string, count: number) => void;
  setInstances?: (propId: string, instances: any[]) => void;
};

const _graphCache = new WeakMap<object, { frame: number; time: number }>();

export function evaluateNodeGraph(graph: NodeGraph | undefined, ctx: EvalContext) {
  if (!graph || !graph.nodes?.length) return;
  const prev = _graphCache.get(graph as any);
  if (prev && prev.frame === ctx.frame && prev.time === ctx.time) return; // same graph object+frame כבר evaluated
  const nodes = graph.nodes;
  const edges = graph.edges || [];
  const byId = new Map(nodes.map(n => [n.id, n]));
  const incoming = new Map<string, Map<string, { fromNode: string; fromPort: string }>>();
  for (const e of edges) {
    if (!incoming.has(e.toNode)) incoming.set(e.toNode, new Map());
    incoming.get(e.toNode)!.set(e.toPort, { fromNode: e.fromNode, fromPort: e.fromPort });
  }

  // cycle detection (simple DFS)
  const visiting = new Set<string>();
  const visited = new Set<string>();
  const hasCycle = (id: string): boolean => {
    if (visiting.has(id)) return true;
    if (visited.has(id)) return false;
    visiting.add(id);
    for (const e of edges) {
      if (e.fromNode === id && hasCycle(e.toNode)) return true;
    }
    visiting.delete(id); visited.add(id); return false;
  };
  for (const n of nodes) { if (hasCycle(n.id)) { console.warn('Node graph cycle detected; evaluation skipped.'); return; } }

  const cache = new Map<string, Record<string, any>>();
  const evalNode = (id: string): Record<string, any> => {
    if (cache.has(id)) return cache.get(id)!;
    const node = byId.get(id);
    if (!node) return {};
    const ins: Record<string, any> = {};
    const inMap = incoming.get(id);
    if (inMap) {
      for (const [port, src] of inMap.entries()) {
        const out = evalNode(src.fromNode);
        ins[port] = out[src.fromPort];
      }
    }
    const p = node.props || {};
    let out: Record<string, any> = {};
    switch (node.type) {
      case 'Time': out.value = ctx.time; break;
      case 'Frame': out.value = ctx.frame; break;
      case 'Constant': out.value = Number(p.value ?? 0); break;
      case 'Add': out.value = Number(ins.a ?? p.a ?? 0) + Number(ins.b ?? p.b ?? 0); break;
      case 'Multiply': out.value = Number(ins.a ?? p.a ?? 0) * Number(ins.b ?? p.b ?? 1); break;
      case 'Sin': out.value = Math.sin(Number(ins.value ?? p.value ?? 0)); break;
      case 'Clamp': out.value = Math.max(Number(p.min ?? 0), Math.min(Number(p.max ?? 1), Number(ins.value ?? 0))); break;
      case 'Lerp': { const t = Number(ins.t ?? p.t ?? 0); out.value = Number(ins.a ?? p.a ?? 0) + (Number(ins.b ?? p.b ?? 1) - Number(ins.a ?? p.a ?? 0)) * t; break; }
      case 'Noise': {
        const x = Number(ins.value ?? ctx.time);
        const seed = Number(p.seed ?? 1);
        // deterministic hash noise
        const s = Math.sin(x * 12.9898 + seed * 78.233) * 43758.5453;
        out.value = s - Math.floor(s);
        break;
      }
      case 'Abs': out.value = Math.abs(Number(ins.value ?? p.value ?? 0)); break;
      case 'Negate': out.value = -Number(ins.value ?? p.value ?? 0); break;
      case 'Clamp01': out.value = Math.max(0, Math.min(1, Number(ins.value ?? p.value ?? 0))); break;
      case 'MultiplyAdd': out.value = Number(ins.value ?? p.a ?? 0) * Number(ins.factor ?? p.factor ?? 1) + Number(ins.b ?? p.b ?? 0); break;
      case 'Mix': { const a=Number(ins.a ?? p.a ?? 0), b=Number(ins.b ?? p.b ?? 1), t=Number(ins.t ?? p.t ?? 0.5); out.value = a + (b-a)*t; break; }
      case 'Saw': { const t=Number(ins.value ?? p.value ?? ctx.time); const period=Math.max(0.0001, Number(p.period ?? 1)); const x=t/period; out.value = x - Math.floor(x); break; }
      case 'AbsSine': { out.value = Math.abs(Math.sin(Number(ins.value ?? p.value ?? ctx.time) * Number(p.frequency ?? 1))); break; }
      case 'PingPong': { const t=Number(ins.value ?? p.value ?? ctx.time); const len=Math.max(0.0001, Number(p.length ?? 1)); const m=(t/len)%2; out.value = m<=1?m:2-m; break; }
      case 'Noise1D': { const t=Number(ins.value ?? p.value ?? ctx.time); const seed=Number(p.seed ?? 1); const x=Math.sin(t*12.9898 + seed*78.233)*43758.5453; out.value = (x-Math.floor(x))*2-1; break; }
      case 'EaseInOut': { const t=Math.max(0,Math.min(1,Number(ins.value ?? p.value ?? 0))); out.value = t*t*(3-2*t); break; }
      case 'Min': out.value = Math.min(Number(ins.a ?? p.a ?? 0), Number(ins.b ?? p.b ?? 0)); break;
      case 'Max': out.value = Math.max(Number(ins.a ?? p.a ?? 0), Number(ins.b ?? p.b ?? 0)); break;
      case 'Remap': {
        const v = Number(ins.value ?? p.value ?? 0);
        const inMin = Number(p.inMin ?? 0), inMax = Number(p.inMax ?? 1);
        const outMin = Number(p.outMin ?? 0), outMax = Number(p.outMax ?? 1);
        const t = inMax === inMin ? 0 : (v - inMin) / (inMax - inMin);
        out.value = outMin + (outMax - outMin) * t;
        break;
      }
      case 'Oscillator': {
        const amp = Number(ins.amplitude ?? p.amplitude ?? 1);
        const freq = Number(ins.frequency ?? p.frequency ?? 1);
        const phase = Number(p.phase ?? 0);
        out.value = amp * Math.sin(ctx.time * freq * Math.PI * 2 + phase);
        break;
      }
      case 'Random': {
        const seed = Number(p.seed ?? 1);
        const t = Math.floor(Number(ins.value ?? ctx.time) * 1000);
        const s = Math.sin(t * 12.9898 + seed * 78.233) * 43758.5453;
        out.value = s - Math.floor(s);
        break;
      }
      case 'Subtract': out.value = Number(ins.a ?? p.a ?? 0) - Number(ins.b ?? p.b ?? 0); break;
      case 'Divide': { const b = Number(ins.b ?? p.b ?? 1); out.value = b === 0 ? 0 : Number(ins.a ?? p.a ?? 0) / b; break; }
      case 'Power': out.value = Math.pow(Number(ins.a ?? p.a ?? 0), Number(ins.b ?? p.b ?? 1)); break;
      case 'Mod': { const b = Number(ins.b ?? p.b ?? 1); out.value = b === 0 ? 0 : Number(ins.a ?? p.a ?? 0) % b; break; }
      case 'Floor': out.value = Math.floor(Number(ins.value ?? p.value ?? 0)); break;
      case 'Ceil': out.value = Math.ceil(Number(ins.value ?? p.value ?? 0)); break;
      case 'PingPong': { const t = Number(ins.value ?? ctx.time); const len = Math.max(0.0001, Number(p.length ?? 1)); const m = t % (len*2); out.value = m > len ? (len*2-m) : m; break; }
      case 'Step': out.value = Number(ins.value ?? 0) >= Number(p.edge ?? 0.5) ? 1 : 0; break;
      case 'Smoothstep': { const e0=Number(p.edge0??0), e1=Number(p.edge1??1), x=Number(ins.value??0); const t=Math.max(0,Math.min(1,(x-e0)/((e1-e0)||1))); out.value = t*t*(3-2*t); break; }
      case 'Compare': { const a=Number(ins.a??p.a??0), b=Number(ins.b??p.b??0); const op=String(p.op||'>'); out.value = (op==='>'?a>b:op==='<'?a<b:op==='>='?a>=b:op==='<='?a<=b:op==='=='?a===b:a!==b)?1:0; break; }
      case 'Switch': out.value = (Number(ins.condition ?? p.condition ?? 0) >= 0.5) ? Number(ins.a ?? p.a ?? 0) : Number(ins.b ?? p.b ?? 0); break;
      case 'Reroute': out.value = ins.value ?? p.value; out.x = ins.x; out.y = ins.y; out.z = ins.z; break;
      case 'Comment': case 'Backdrop': /* visual only */ break;
      case 'GetPropPosition': {
        const pos = ctx.getPropPosition(String(p.propId || ''));
        out.x = pos?.[0] ?? 0; out.y = pos?.[1] ?? 0; out.z = pos?.[2] ?? 0; out.value = pos?.[1] ?? 0;
        break;
      }
      case 'Vector3': {
        out.x = Number(ins.x ?? p.x ?? 0); out.y = Number(ins.y ?? p.y ?? 0); out.z = Number(ins.z ?? p.z ?? 0);
        out.value = out.y;
        break;
      }
      case 'SampleTrack': {
        const v = ctx.sampleTrack?.(String(p.target||''), String(p.property||''), ctx.time);
        out.value = v ?? Number(p.fallback ?? 0);
        break;
      }
      case 'PathSample': {
        const pt = ctx.samplePath?.(String(p.pathId||''), Number(ins.t ?? p.t ?? 0));
        out.x = pt?.[0] ?? 0; out.y = pt?.[1] ?? 0; out.z = pt?.[2] ?? 0;
        break;
      }
      case 'SetLightIntensity': {
        const name = (String(p.light || 'key') as any);
        ctx.setLightIntensity?.(name, Number(ins.value ?? p.value ?? 1));
        out.value = Number(ins.value ?? p.value ?? 1);
        break;
      }
      case 'SetCameraFov': {
        const v = Number(ins.value ?? p.value ?? 45);
        (ctx as any).setCameraFov?.(v);
        out.value = v;
        break;
      }
      case 'SetPropPosition': {
        const propId = String(p.propId || '');
        const base = ctx.getPropPosition(propId);
        if (propId && base) {
          ctx.setPropPosition(propId, [
            Number(ins.x ?? p.x ?? base[0]),
            Number(ins.y ?? p.y ?? base[1]),
            Number(ins.z ?? p.z ?? base[2]),
          ]);
        }
        out.value = 1;
        break;
      }
      case 'SetPropPositionY': {
        const propId = String(p.propId || '');
        const base = ctx.getPropPosition(propId);
        if (propId && base) {
          const y = Number(ins.value ?? p.value ?? base[1]);
          ctx.setPropPosition(propId, [base[0], y, base[2]]);
        }
        out.value = Number(ins.value ?? p.value ?? 0);
        break;
      }
      case 'SetPropRotationY': {
        const propId = String(p.propId || '');
        const t = ctx.getPropTransform?.(propId);
        if (propId && t) ctx.setPropTransform?.(propId, { rotation: [t.rotation[0], Number(ins.value ?? p.value ?? t.rotation[1]), t.rotation[2]] });
        out.value = Number(ins.value ?? p.value ?? 0);
        break;
      }
      case 'SetPropScaleUniform': {
        const propId = String(p.propId || '');
        const t = ctx.getPropTransform?.(propId);
        const s = Number(ins.value ?? p.value ?? 1);
        if (propId && t) ctx.setPropTransform?.(propId, { scale: [s, s, s] });
        out.value = s;
        break;
      }
      case 'SetPropRotation': {
        const propId = String(p.propId || '');
        const t = ctx.getPropTransform?.(propId);
        if (propId && t) ctx.setPropTransform?.(propId, { rotation: [Number(ins.x ?? p.x ?? t.rotation[0]), Number(ins.y ?? p.y ?? t.rotation[1]), Number(ins.z ?? p.z ?? t.rotation[2])] });
        out.value = 1; break;
      }
      case 'SetPropScale': {
        const propId = String(p.propId || '');
        const t = ctx.getPropTransform?.(propId);
        if (propId && t) ctx.setPropTransform?.(propId, { scale: [Number(ins.x ?? p.x ?? t.scale[0]), Number(ins.y ?? p.y ?? t.scale[1]), Number(ins.z ?? p.z ?? t.scale[2])] });
        out.value = 1; break;
      }
      case 'FollowPath': {
        const propId = String(p.propId || ''); const pathId = String(p.pathId || '');
        const tt = Math.max(0, Math.min(1, Number(ins.t ?? p.t ?? 0)));
        const pt = ctx.samplePath?.(pathId, tt);
        if (propId && pt) ctx.setPropPosition(propId, pt);
        out.value = tt; break;
      }
      case 'SetMaterialRoughness': {
        const v = Number(ins.value ?? p.value ?? 0.5);
        ctx.setMaterial?.({ roughness: v });
        out.value = v; break;
      }
      case 'SetMaterialMetalness': {
        const v = Number(ins.value ?? p.value ?? 0.1);
        ctx.setMaterial?.({ metalness: v });
        out.value = v; break;
      }
      case 'SetPropVisible': {
        const propId = String(p.propId || '');
        const v = Number(ins.value ?? p.value ?? 1);
        ctx.setPropVisible?.(propId, v >= 0.5);
        out.value = v; break;
      }
      case 'SetExposure': {
        const v = Number(ins.value ?? p.value ?? 1);
        ctx.setExposure?.(v);
        out.value = v; break;
      }
      case 'ScatterInstances': {
        const propId = String(p.propId || '');
        if (propId) ctx.scatterInstances?.(propId, Math.max(1, Math.floor(Number(ins.count ?? p.count ?? 20))), Number(ins.radius ?? p.radius ?? 6), Number(ins.seed ?? p.seed ?? 1));
        out.value = 1; break;
      }
      case 'GridInstances': {
        const propId = String(p.propId || '');
        if (propId) ctx.gridInstances?.(propId, Math.max(1,Math.floor(Number(ins.nx ?? p.nx ?? 10))), Math.max(1,Math.floor(Number(ins.ny ?? p.ny ?? 1))), Math.max(1,Math.floor(Number(ins.nz ?? p.nz ?? 1))), Number(ins.spacing ?? p.spacing ?? 1.2));
        out.value = 1; break;
      }
      case 'DistributeOnPathInstances': {
        const propId = String(p.propId || ''); const pathId = String(p.pathId || '');
        if (propId && pathId) ctx.distributeOnPath?.(propId, pathId, Math.max(2, Math.floor(Number(ins.count ?? p.count ?? 20))));
        out.value = 1; break;
      }
      case 'GridPoints': {
        const nx=Math.max(1,Math.floor(Number(ins.nx ?? p.nx ?? 8))), ny=Math.max(1,Math.floor(Number(ins.ny ?? p.ny ?? 1))), nz=Math.max(1,Math.floor(Number(ins.nz ?? p.nz ?? 8)));
        const spacing=Number(ins.spacing ?? p.spacing ?? 1.5);
        const pts:any[]=[]; for(let x=0;x<nx;x++) for(let y=0;y<ny;y++) for(let z=0;z<nz;z++) pts.push({ position:[x*spacing,y*spacing,z*spacing], rotation:[0,0,0], scale:[1,1,1] });
        out.points = pts; out.value = pts.length; break;
      }
      case 'ScatterPoints': {
        const count=Math.max(1,Math.floor(Number(ins.count ?? p.count ?? 20))); const radius=Number(ins.radius ?? p.radius ?? 6); const seed=Number(ins.seed ?? p.seed ?? 1);
        const rnd=(i:number)=>{ const x=Math.sin(i*12.9898 + seed*78.233)*43758.5453; return x-Math.floor(x); };
        const pts:any[]=[]; for(let i=0;i<count;i++){ const a=rnd(i)*Math.PI*2; const r=Math.sqrt(rnd(i+1000))*radius; pts.push({ position:[Math.cos(a)*r,0,Math.sin(a)*r], rotation:[0,rnd(i+2000)*Math.PI*2,0], scale:[1,1,1] }); }
        out.points = pts; out.value = pts.length; break;
      }
      case 'LinePoints': {
        const count=Math.max(2,Math.floor(Number(ins.count ?? p.count ?? 10)));
        const ax=Number(p.ax ?? 0), ay=Number(p.ay ?? 0), az=Number(p.az ?? 0);
        const bx=Number(p.bx ?? 5), by=Number(p.by ?? 0), bz=Number(p.bz ?? 0);
        const pts:any[]=[]; for(let i=0;i<count;i++){ const t=count<=1?0:i/(count-1); pts.push({ position:[ax+(bx-ax)*t, ay+(by-ay)*t, az+(bz-az)*t], rotation:[0,0,0], scale:[1,1,1] }); }
        out.points = pts; out.value = pts.length; break;
      }
      case 'CirclePoints': {
        const count=Math.max(3,Math.floor(Number(ins.count ?? p.count ?? 12)));
        const radius=Number(ins.radius ?? p.radius ?? 3);
        const pts:any[]=[]; for(let i=0;i<count;i++){ const a=(i/count)*Math.PI*2; pts.push({ position:[Math.cos(a)*radius, 0, Math.sin(a)*radius], rotation:[0,-a,0], scale:[1,1,1] }); }
        out.points = pts; out.value = pts.length; break;
      }
      case 'MergePoints': {
        const a = Array.isArray(ins.a) ? ins.a : (Array.isArray(ins.points) ? ins.points : []);
        const b = Array.isArray(ins.b) ? ins.b : [];
        out.points = [...a, ...b]; out.value = out.points.length; break;
      }
      case 'MeshCubePoints': {
        const n = Math.max(2, Math.floor(Number(ins.count ?? p.count ?? 4))); const s = Number(ins.size ?? p.size ?? 1);
        const pts:any[]=[]; for(let x=0;x<n;x++) for(let y=0;y<n;y++) for(let z=0;z<n;z++) pts.push({ position:[(x/(n-1)-0.5)*s,(y/(n-1)-0.5)*s,(z/(n-1)-0.5)*s], rotation:[0,0,0], scale:[1,1,1] });
        out.points = pts; out.value = pts.length; break;
      }
      case 'CurveCirclePoints': {
        const count=Math.max(3,Math.floor(Number(ins.count ?? p.count ?? 16))); const radius=Number(ins.radius ?? p.radius ?? 2);
        const pts:any[]=[]; for(let i=0;i<count;i++){ const a=(i/count)*Math.PI*2; pts.push({ position:[Math.cos(a)*radius,0,Math.sin(a)*radius], rotation:[0,-a,0], scale:[1,1,1] }); }
        out.points = pts; out.value = pts.length; break;
      }
      case 'ResamplePoints': {
        const pts = Array.isArray(ins.points) ? ins.points : [];
        const step = Math.max(1, Math.floor(Number(ins.step ?? p.step ?? 1)));
        out.points = pts.filter((_:any,i:number)=>i%step===0);
        out.value = out.points.length; break;
      }
      case 'SetPointAttribute': {
        const pts = Array.isArray(ins.points) ? ins.points : [];
        const name = String(p.name || 'attr');
        const value = Number(ins.value ?? p.value ?? 0);
        out.points = pts.map((pt:any)=> ({ ...pt, attrs: { ...(pt.attrs||{}), [name]: value } }));
        out.value = out.points.length; break;
      }
      case 'OffsetByAttribute': {
        const pts = Array.isArray(ins.points) ? ins.points : [];
        const name = String(p.name || 'attr');
        const axis = String(p.axis || 'y');
        const scale = Number(ins.scale ?? p.scale ?? 1);
        out.points = pts.map((pt:any)=>{ const v=Number(pt?.attrs?.[name] ?? 0)*scale; const pos=[...(pt.position||[0,0,0])]; const idx=axis==='x'?0:axis==='z'?2:1; pos[idx]=Number(pos[idx])+v; return { ...pt, position:pos }; });
        out.value = out.points.length; break;
      }
      case 'Group':
      case 'GroupInput':
      case 'GroupOutput':
      case 'BooleanUnion':
      case 'ExtrudeMesh':
      case 'BevelMesh': {
        // Structural/mesh-op placeholders: preserve pass-through data for compatibility.
        out.points = Array.isArray(ins.points) ? ins.points : (Array.isArray(ins.a) ? ins.a : []);
        out.value = ins.value ?? 0;
        out.a = ins.a; out.b = ins.b;
        break;
      }
      case 'DistributePointsOnPath': {
        const pathId = String(p.pathId || ''); const count=Math.max(2,Math.floor(Number(ins.count ?? p.count ?? 20)));
        const pts:any[]=[];
        for(let i=0;i<count;i++){
          const t=count<=1?0:i/(count-1);
          const pt=ctx.samplePath?.(pathId, t);
          const pt2=ctx.samplePath?.(pathId, Math.min(1, t+0.01));
          let ry=0;
          if (pt && pt2) ry = Math.atan2((pt2[0]-pt[0]), (pt2[2]-pt[2]));
          if(pt) pts.push({ position:pt, rotation:[0,ry,0], scale:[1,1,1] });
        }
        out.points = pts; out.value = pts.length; break;
      }
      case 'TransformPoints': {
        const pts = Array.isArray(ins.points) ? ins.points : (Array.isArray(p.points) ? p.points : []);
        const dx=Number(ins.dx ?? p.dx ?? 0), dy=Number(ins.dy ?? p.dy ?? 0), dz=Number(ins.dz ?? p.dz ?? 0);
        const sx=Number(ins.sx ?? p.sx ?? 1), sy=Number(ins.sy ?? p.sy ?? 1), sz=Number(ins.sz ?? p.sz ?? 1);
        const ry=Number(ins.ry ?? p.ry ?? 0);
        out.points = pts.map((pt:any)=>({ position:[(pt.position?.[0]??0)+dx,(pt.position?.[1]??0)+dy,(pt.position?.[2]??0)+dz], rotation:[pt.rotation?.[0]??0,(pt.rotation?.[1]??0)+ry,pt.rotation?.[2]??0], scale:[(pt.scale?.[0]??1)*sx,(pt.scale?.[1]??1)*sy,(pt.scale?.[2]??1)*sz] }));
        out.value = out.points.length; break;
      }
      case 'JitterPoints': {
        const pts = Array.isArray(ins.points) ? ins.points : [];
        const amt=Number(ins.amount ?? p.amount ?? 0.2); const seed=Number(ins.seed ?? p.seed ?? 1);
        const rnd=(i:number)=>{ const x=Math.sin(i*12.9898 + seed*78.233)*43758.5453; return x-Math.floor(x); };
        out.points = pts.map((pt:any,i:number)=>({ position:[(pt.position?.[0]??0)+(rnd(i)-0.5)*amt,(pt.position?.[1]??0),(pt.position?.[2]??0)+(rnd(i+999)-0.5)*amt], rotation:pt.rotation||[0,0,0], scale:pt.scale||[1,1,1] }));
        out.value = out.points.length; break;
      }
      case 'RandomScalePoints': {
        const pts = Array.isArray(ins.points) ? ins.points : [];
        const min=Number(ins.min ?? p.min ?? 0.7), max=Number(ins.max ?? p.max ?? 1.3), seed=Number(ins.seed ?? p.seed ?? 1);
        const rnd=(i:number)=>{ const x=Math.sin(i*33.13 + seed*11.7)*43758.5453; return x-Math.floor(x); };
        out.points = pts.map((pt:any,i:number)=>{ const s=min + (max-min)*rnd(i); return { position:pt.position||[0,0,0], rotation:pt.rotation||[0,0,0], scale:[(pt.scale?.[0]??1)*s,(pt.scale?.[1]??1)*s,(pt.scale?.[2]??1)*s] }; });
        out.value = out.points.length; break;
      }
      case 'RandomRotatePoints': {
        const pts = Array.isArray(ins.points) ? ins.points : [];
        const amt=Number(ins.amount ?? p.amount ?? Math.PI*2), seed=Number(ins.seed ?? p.seed ?? 1);
        const rnd=(i:number)=>{ const x=Math.sin(i*91.7 + seed*13.3)*43758.5453; return x-Math.floor(x); };
        out.points = pts.map((pt:any,i:number)=>({ position:pt.position||[0,0,0], rotation:[pt.rotation?.[0]??0,(pt.rotation?.[1]??0)+ (rnd(i)-0.5)*amt,pt.rotation?.[2]??0], scale:pt.scale||[1,1,1] }));
        out.value = out.points.length; break;
      }
      case 'AlignPointsToDirection': {
        const pts = Array.isArray(ins.points) ? ins.points : [];
        const dx=Number(ins.dx ?? p.dx ?? 0), dy=Number(ins.dy ?? p.dy ?? 0), dz=Number(ins.dz ?? p.dz ?? 1);
        const ry=Math.atan2(dx, dz);
        const rx=Math.atan2(-dy, Math.hypot(dx,dz));
        out.points = pts.map((pt:any)=>({ position:pt.position||[0,0,0], rotation:[rx,ry,pt.rotation?.[2]??0], scale:pt.scale||[1,1,1] }));
        out.value = out.points.length; break;
      }
      case 'InstanceOnPoints': {
        const propId = String(p.propId || '');
        const pts = Array.isArray(ins.points) ? ins.points : [];
        if (propId && pts.length) {
          const instances = pts.map((pt:any,i:number)=>({ id:`np-${propId}-${i}`, position:pt.position||[0,0,0], rotation:pt.rotation||[0,0,0], scale:pt.scale||[1,1,1], visible:true }));
          // use gridInstances API shape via ctx.scatterInstances-like? call through custom
          (ctx as any).setInstances?.(propId, instances);
        }
        out.value = pts.length; break;
      }
      default:
        // Unknown node types are ignored (placeholder behavior in data model).
        out = {};
    }
    cache.set(id, out);
    return out;
  };

  // Evaluate output-like nodes and any terminal nodes.
  for (const n of nodes) {
    if (n.type.startsWith('Set') || !edges.some(e => e.fromNode === n.id)) evalNode(n.id);
  }
  _graphCache.set(graph as any, { frame: ctx.frame, time: ctx.time });
}
