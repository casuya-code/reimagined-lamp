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
