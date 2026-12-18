import type { NodeGraph } from '../types/studio.types';

type Vec3 = [number, number, number];
type Mesh = { kind:'mesh'; vertices: Vec3[]; faces: number[][]; attrs?: Record<string, any> };
const makeMesh = (vertices: Vec3[] = [], faces: number[][] = [], attrs: Record<string, any> = {}): Mesh => ({ kind:'mesh', vertices, faces, attrs });
const cloneMesh = (m: Mesh): Mesh => ({ kind:'mesh', vertices: m.vertices.map(v=>[v[0],v[1],v[2]] as Vec3), faces: m.faces.map(f=>[...f]), attrs: JSON.parse(JSON.stringify(m.attrs||{})) });
const meshToPoints = (m: any): any[] => {
  if (!m) return [];
  if (Array.isArray(m)) return m;
  if (m.kind === 'mesh' && Array.isArray(m.vertices)) return m.vertices.map((v:Vec3)=>({ position:[v[0],v[1],v[2]], rotation:[0,0,0], scale:[1,1,1] }));
  return [];
};
const pointsToMesh = (pts: any[]): Mesh => makeMesh((pts||[]).map((p:any)=>[(p.position?.[0]??0),(p.position?.[1]??0),(p.position?.[2]??0)] as Vec3), (pts||[]).length>=3 ? [pts.map((_:any,i:number)=>i)] : []);
const transformMesh = (m: Mesh, dx=0,dy=0,dz=0,sx=1,sy=1,sz=1, ry=0): Mesh => {
  const c=Math.cos(ry), s=Math.sin(ry);
  return makeMesh(m.vertices.map(v=>{ const x=v[0]*sx, y=v[1]*sy, z=v[2]*sz; const rx=x*c+z*s; const rz=-x*s+z*c; return [rx+dx, y+dy, rz+dz] as Vec3; }), m.faces.map(f=>[...f]), JSON.parse(JSON.stringify(m.attrs||{})));
};
const cleanMesh = (m: Mesh, eps=1e-5): Mesh => {
  const out = makeMesh([], [], JSON.parse(JSON.stringify(m.attrs||{})));
  const map = new Map<string, number>();
  const remap:number[] = [];
  m.vertices.forEach((v, i) => {
    const key = `${Math.round(v[0]/eps)}:${Math.round(v[1]/eps)}:${Math.round(v[2]/eps)}`;
    if (map.has(key)) remap[i] = map.get(key)!;
    else { const idx = out.vertices.length; out.vertices.push([v[0],v[1],v[2]]); map.set(key, idx); remap[i]=idx; }
  });
  for (const f of m.faces) {
    const nf = Array.from(new Set(f.map(i=>remap[i]).filter((i)=>i!==undefined)));
    if (nf.length >= 3) out.faces.push(nf);
  }
  const attrs = (m.attrs||{});
  out.attrs = { ...(out.attrs||{}) };
  for (const [k,val] of Object.entries(attrs)) {
    if (Array.isArray(val) && val.length === m.vertices.length) {
      const arr:any[] = new Array(out.vertices.length).fill(undefined);
      val.forEach((vv:any,i:number)=>{ const ni=remap[i]; if (ni!==undefined && arr[ni]===undefined) arr[ni]=vv; });
      // interpolate missing from neighbors by averaging incident originals
      for (let i=0;i<arr.length;i++){ if(arr[i]===undefined){ const srcs:number[]=[]; remap.forEach((ni,oi)=>{ if(ni===i && typeof (val as any)[oi]==='number') srcs.push(Number((val as any)[oi])); }); arr[i]=srcs.length?srcs.reduce((a,b)=>a+b,0)/srcs.length:0; } }
      out.attrs![k]=arr;
    } else out.attrs![k]=val;
  }
  return out;
};
const triangulateMesh = (m: Mesh): Mesh => {
  const out = makeMesh(m.vertices.map(v=>[v[0],v[1],v[2]] as Vec3), [], JSON.parse(JSON.stringify(m.attrs||{})));
  for (const f of m.faces) { if (f.length < 3) continue; for (let i=1;i<f.length-1;i++) out.faces.push([f[0], f[i], f[i+1]]); }
  return out;
};
type Tri = { v:[Vec3,Vec3,Vec3]; n:Vec3 };
const triNormal = (a:Vec3,b:Vec3,c:Vec3):Vec3 => { const ab=[b[0]-a[0],b[1]-a[1],b[2]-a[2]], ac=[c[0]-a[0],c[1]-a[1],c[2]-a[2]]; const n=[ab[1]*ac[2]-ab[2]*ac[1], ab[2]*ac[0]-ab[0]*ac[2], ab[0]*ac[1]-ab[1]*ac[0]] as Vec3; const l=Math.hypot(n[0],n[1],n[2])||1; return [n[0]/l,n[1]/l,n[2]/l]; };
const meshTris = (m: Mesh): Tri[] => { const tm=triangulateMesh(cleanMesh(m)); return tm.faces.map(f=>({ v:[tm.vertices[f[0]],tm.vertices[f[1]],tm.vertices[f[2]]] as [Vec3,Vec3,Vec3], n:triNormal(tm.vertices[f[0]],tm.vertices[f[1]],tm.vertices[f[2]]) })); };
const splitTri = (tri:Tri, plane:Tri): Tri[] => {
  const EPS=1e-5; const d=(p:Vec3)=> (p[0]-plane.v[0][0])*plane.n[0] + (p[1]-plane.v[0][1])*plane.n[1] + (p[2]-plane.v[0][2])*plane.n[2];
  const ds=tri.v.map(d); const cls=ds.map(x=>x>EPS?1:x<-EPS?-1:0);
  const front:number[]=[], back:number[]=[]; cls.forEach((c,i)=>{ (c>=0?front:back).push(i); (c<=0? (front.includes(i)?null:back.push(i)) : null); });
  const F:number[]=[], B:number[]=[]; tri.v.forEach((_,i)=>{ if(cls[i]>=0) F.push(i); if(cls[i]<=0) B.push(i); });
  if (F.length===3) return [tri];
  if (B.length===3) return [tri];
  const out:Tri[]=[]; const interp=(a:Vec3,b:Vec3,da:number,db:number):Vec3=>{ const t=da/(da-db||1e-9); return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t]; };
  const make=(pts:Vec3[])=>{ if(pts.length<3) return; for(let i=1;i<pts.length-1;i++){ const t:Tri={v:[pts[0],pts[i],pts[i+1]], n:triNormal(pts[0],pts[i],pts[i+1])}; out.push(t);} };
  // general split: build front/back polygon
  const fpts:Vec3[]=[], bpts:Vec3[]=[];
  for(let i=0;i<3;i++){ const j=(i+1)%3; const a=tri.v[i], b=tri.v[j]; const ca=cls[i], cb=cls[j]; const da=ds[i], db=ds[j];
    if(ca>=0) fpts.push(a); if(ca<=0) bpts.push(a);
    if((ca>0&&cb<0)||(ca<0&&cb>0)){ const ip=interp(a,b,da,db); fpts.push(ip); bpts.push(ip); }
  }
  if(fpts.length>=3) make(fpts); if(bpts.length>=3) make(bpts);
  return out.length?out:[tri];
};
class BSPNode {
  plane:Tri|null=null; front:BSPNode|null=null; back:BSPNode|null=null; tris:Tri[]=[];
  constructor(tris?:Tri[]){ if(tris?.length) this.build(tris); }
  build(tris:Tri[]){ if(!tris.length) return; if(!this.plane) { this.plane=tris[0]; this.tris.push(tris[0]); }
  const front:Tri[]=[], back:Tri[]=[];
  for(let i=1;i<tris.length;i++){ const t=tris[i]; const EPS=1e-5; const d=(p:Vec3)=> (p[0]-this.plane!.v[0][0])*this.plane!.n[0] + (p[1]-this.plane!.v[0][1])*this.plane!.n[1] + (p[2]-this.plane!.v[0][2])*this.plane!.n[2];
    const ds=t.v.map(d); const fc=ds.filter(x=>x>EPS).length; const bc=ds.filter(x=>x<-EPS).length;
    if(!fc && !bc){ this.tris.push(t); continue; }
    if(fc && !bc){ front.push(t); continue; }
    if(!fc && bc){ back.push(t); continue; }
    // spanning: split
    const parts = splitTri(t, this.plane);
    for(const p of parts){ const ds2=p.v.map(d); const f2=ds2.filter(x=>x>EPS).length; const b2=ds2.filter(x=>x<-EPS).length; if(f2 && !b2) front.push(p); else if(b2 && !f2) back.push(p); else this.tris.push(p); }
  }
  if(front.length){ this.front=this.front||new BSPNode(); this.front.build(front); }
  if(back.length){ this.back=this.back||new BSPNode(); this.back.build(back); }
  }
  clipTriangles(tris:Tri[]):Tri[]{ if(!this.plane) return tris.slice(); let front:Tri[]=[], back:Tri[]=[]; for(const t of tris){ const EPS=1e-5; const d=(p:Vec3)=> (p[0]-this.plane!.v[0][0])*this.plane!.n[0] + (p[1]-this.plane!.v[0][1])*this.plane!.n[1] + (p[2]-this.plane!.v[0][2])*this.plane!.n[2]; const ds=t.v.map(d); const fc=ds.filter(x=>x>EPS).length; const bc=ds.filter(x=>x<-EPS).length; if(fc && !bc) front.push(t); else if(!fc && bc) back.push(t); else if(!fc && !bc) { front.push(t); } else { for(const p of splitTri(t,this.plane)){ const ds2=p.v.map(d); const f2=ds2.filter(x=>x>EPS).length; const b2=ds2.filter(x=>x<-EPS).length; if(b2 && !f2) back.push(p); else front.push(p); } } }
    if(this.front) front=this.front.clipTriangles(front); if(this.back) back=this.back.clipTriangles(back); else back=[]; return front.concat(back); }
  allTriangles():Tri[]{ let out=this.tris.slice(); if(this.front) out=out.concat(this.front.allTriangles()); if(this.back) out=out.concat(this.back.allTriangles()); return out; }
  invert(){ for(const t of this.tris){ const tmp=t.v[1]; t.v[1]=t.v[2]; t.v[2]=tmp; t.n=[-t.n[0],-t.n[1],-t.n[2]]; } const tmp=this.front; this.front=this.back; this.back=tmp; if(this.front) this.front.invert(); if(this.back) this.back.invert(); }
}
const trisToMesh = (tris:Tri[]): Mesh => { const out=makeMesh([],[],{}); for(const t of tris){ const base=out.vertices.length; out.vertices.push([t.v[0][0],t.v[0][1],t.v[0][2]],[t.v[1][0],t.v[1][1],t.v[1][2]],[t.v[2][0],t.v[2][1],t.v[2][2]]); out.faces.push([base,base+1,base+2]); } return cleanMesh(out); };
const cloneTris = (tris:Tri[]) => tris.map(t=>({ v:[[...t.v[0]],[...t.v[1]],[...t.v[2]]] as [Vec3,Vec3,Vec3], n:[...t.n] as Vec3 }));
const booleanMesh = (a:Mesh,b:Mesh,op:'union'|'difference'|'intersect'): Mesh => {
  const A=meshTris(a), B=meshTris(b); if(!A.length) return cleanMesh(b); if(!B.length) return cleanMesh(a);
  const aBsp=new BSPNode(cloneTris(A));
  const bBsp=new BSPNode(cloneTris(B));
  let out:Tri[]=[];
  if (op==='union') {
    out = bBsp.clipTriangles(cloneTris(A)).concat(aBsp.clipTriangles(cloneTris(B)));
  } else if (op==='difference') {
    const b2 = new BSPNode(cloneTris(B)); b2.invert();
    const aOutsideB = b2.clipTriangles(cloneTris(A));
    const bInsideA = aBsp.clipTriangles(cloneTris(B)).map(t=>({ v:[t.v[0],t.v[2],t.v[1]] as [Vec3,Vec3,Vec3], n:[-t.n[0],-t.n[1],-t.n[2]] as Vec3 }));
    out = aOutsideB.concat(bInsideA);
  } else {
    const a2 = new BSPNode(cloneTris(A)); a2.invert();
    const b2 = new BSPNode(cloneTris(B)); b2.invert();
    const aInB = b2.clipTriangles(cloneTris(A));
    const bInA = a2.clipTriangles(cloneTris(B));
    out = aInB.concat(bInA);
  }
  return trisToMesh(out);
};
const mergeMeshes = (a?: Mesh|null, b?: Mesh|null, op:'union'|'difference'|'intersect'='union'): Mesh => {
  const A=a?cleanMesh(cloneMesh(a)):makeMesh(); const B=b?cleanMesh(cloneMesh(b)):makeMesh();
  if (op !== 'union' || (A.faces.length && B.faces.length)) {
    try { return booleanMesh(A,B,op); } catch { /* fall back below */ }
  }
  const off=A.vertices.length;
  A.vertices.push(...B.vertices);
  A.faces.push(...B.faces.map(f=>f.map(i=>i+off)));
  A.attrs = { ...(A.attrs||{}) };
  for (const [k,val] of Object.entries(B.attrs||{})) {
    if (Array.isArray(val) && Array.isArray((A.attrs||{})[k]) && (A.attrs||{})[k].length===off && val.length===B.vertices.length) (A.attrs as any)[k]=[...(A.attrs as any)[k], ...val];
    else if (!(A.attrs as any)[k]) (A.attrs as any)[k]=val;
  }
  return cleanMesh(A);
};
const faceNormal = (m:Mesh, f:number[]):Vec3 => {
  const a=m.vertices[f[0]], b=m.vertices[f[1]], c=m.vertices[f[2]]; if(!a||!b||!c) return [0,1,0];
  const ab=[b[0]-a[0],b[1]-a[1],b[2]-a[2]], ac=[c[0]-a[0],c[1]-a[1],c[2]-a[2]];
  const n=[ab[1]*ac[2]-ab[2]*ac[1], ab[2]*ac[0]-ab[0]*ac[2], ab[0]*ac[1]-ab[1]*ac[0]];
  const l=Math.hypot(n[0],n[1],n[2])||1; return [n[0]/l,n[1]/l,n[2]/l];
};
const selectFaces = (m:Mesh, sel:any): Set<number> => {
  const out = new Set<number>();
  const mode = String(sel?.mode || 'all');
  if (mode === 'index') { String(sel?.indices||'').split(',').map(s=>Number(s.trim())).filter(n=>Number.isFinite(n)).forEach(n=>{ if(n>=0&&n<m.faces.length) out.add(n); }); return out; }
  if (mode === 'normal') {
    const axis = String(sel?.axis||'y'); const dir = Number(sel?.dir ?? 1);
    const idx = axis==='x'?0:axis==='z'?2:1;
    m.faces.forEach((f,i)=>{ const n=faceNormal(m,f); if (n[idx]*dir > Number(sel?.threshold ?? 0.5)) out.add(i); });
    return out;
  }
  m.faces.forEach((_,i)=>out.add(i)); return out;
};
const extrudeMesh = (m: Mesh, amount=0.5, selection?:any): Mesh => {
  const base = cleanMesh(cloneMesh(m));
  if (!base.faces.length || !base.vertices.length) {
    const top = base.vertices.map(v=>[v[0], v[1]+amount, v[2]] as Vec3);
    return makeMesh([...base.vertices, ...top], base.vertices.map((_,i)=>[i, i+base.vertices.length]), base.attrs||{});
  }
  const sel = selectFaces(base, selection);
  const out = makeMesh(base.vertices.map(v=>[v[0],v[1],v[2]] as Vec3), [], {});
  // preserve non-point attrs
  for (const [k,v] of Object.entries(base.attrs||{})) { if (!(Array.isArray(v) && (v as any[]).length===base.vertices.length)) (out.attrs as any)[k]=v; }
  const addV = (v:Vec3)=>{ out.vertices.push(v); return out.vertices.length-1; };
  for (let fi=0; fi<base.faces.length; fi++) {
    const f = base.faces[fi];
    if (!sel.has(fi)) { out.faces.push([...f]); continue; }
    const n = faceNormal(base,f);
    const top = f.map(i=> addV([base.vertices[i][0]+n[0]*amount, base.vertices[i][1]+n[1]*amount, base.vertices[i][2]+n[2]*amount]));
    out.faces.push([...top]); // cap
    for (let i=0;i<f.length;i++) { const a=f[i], b=f[(i+1)%f.length], b2=top[(i+1)%f.length], a2=top[i]; out.faces.push([a,b,b2,a2]); }
  }
  return cleanMesh(out);
};
const bevelMesh = (m: Mesh, amount=0.1, selection?:any): Mesh => {
  const base = cleanMesh(cloneMesh(m));
  const out = makeMesh([], [], {});
  for (const [k,v] of Object.entries(base.attrs||{})) { if (!(Array.isArray(v) && (v as any[]).length===base.vertices.length)) (out.attrs as any)[k]=v; }
  const addV = (v:Vec3)=>{ out.vertices.push(v); return out.vertices.length-1; };
  const sel = selectFaces(base, selection);
  for (let fi=0; fi<base.faces.length; fi++) {
    const f = base.faces[fi];
    if (f.length < 3) continue;
    const pts = f.map(i=>base.vertices[i]).filter(Boolean) as Vec3[];
    const c = pts.reduce((acc,v)=>[acc[0]+v[0]/pts.length,acc[1]+v[1]/pts.length,acc[2]+v[2]/pts.length] as Vec3, [0,0,0] as Vec3);
    if (!sel.has(fi)) { out.faces.push(pts.map(v=>addV([v[0],v[1],v[2]]))); continue; }
    const inset = pts.map(v=> addV([v[0]+(c[0]-v[0])*amount, v[1]+(c[1]-v[1])*amount, v[2]+(c[2]-v[2])*amount] as Vec3));
    // side strips + inset cap (simple chamfer)
    const outer = pts.map(v=>addV([v[0],v[1],v[2]]));
    for (let i=0;i<outer.length;i++){ const j=(i+1)%outer.length; out.faces.push([outer[i],outer[j],inset[j],inset[i]]); }
    out.faces.push(inset);
  }
  if (!base.faces.length) out.vertices = base.vertices.map(v=>[v[0]*(1-amount), v[1]*(1-amount), v[2]*(1-amount)] as Vec3);
  return cleanMesh(out);
};
const curveToMesh = (curvePts: any[], profilePts: any[], radius=0.2): Mesh => {
  const curve = (curvePts||[]).map((p:any)=>p.position || [0,0,0]);
  const profile = (profilePts&&profilePts.length?profilePts:[{position:[radius,0,0]},{position:[0,0,radius]},{position:[-radius,0,0]},{position:[0,0,-radius]}]).map((p:any)=>p.position||[0,0,0]);
  const verts: Vec3[] = [];
  const faces: number[][] = [];
  for (let i=0;i<curve.length;i++) {
    const p = curve[i]; const n = curve[Math.min(curve.length-1,i+1)] || p; const t = [n[0]-p[0], n[1]-p[1], n[2]-p[2]];
    const len = Math.hypot(t[0],t[1],t[2]) || 1;
    const yaw = Math.atan2(t[0], t[2]||0.0001);
    const cy=Math.cos(yaw), sy=Math.sin(yaw);
    for (const pr of profile) {
      const x=pr[0]*cy + pr[2]*sy; const z=-pr[0]*sy + pr[2]*cy;
      verts.push([p[0]+x, p[1]+(pr[1]||0), p[2]+z]);
    }
    if (i>0) {
      const a0=(i-1)*profile.length, b0=i*profile.length;
      for (let j=0;j<profile.length;j++){
        const j2=(j+1)%profile.length;
        faces.push([a0+j, b0+j, b0+j2, a0+j2]);
      }
    }
  }
  return makeMesh(verts, faces);
};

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
        out.points = pts; out.curve = pts; out.value = pts.length; break;
      }
      case 'MeshCube': {
        const size = Number(ins.size ?? p.size ?? 1);
        const s=size/2;
        const v:Vec3[]=[[-s,-s,-s],[s,-s,-s],[s,s,-s],[-s,s,-s],[-s,-s,s],[s,-s,s],[s,s,s],[-s,s,s]];
        const f=[[0,1,2,3],[4,5,6,7],[0,1,5,4],[2,3,7,6],[1,2,6,5],[0,3,7,4]];
        out.mesh = makeMesh(v,f,{type:'cube'});
        out.points = meshToPoints(out.mesh);
        out.value = out.mesh.vertices.length; break;
      }
      case 'MeshPlane': {
        const size=Number(ins.size ?? p.size ?? 2), s=size/2;
        const v:Vec3[]=[[-s,0,-s],[s,0,-s],[s,0,s],[-s,0,s]];
        out.mesh = makeMesh(v,[[0,1,2,3]],{type:'plane'});
        out.points = meshToPoints(out.mesh);
        out.value = 4; break;
      }
      case 'MeshToPoints': {
        const m = ins.mesh ?? ins.a ?? ins.value;
        const pts = meshToPoints(m);
        out.points = pts; out.value = pts.length; break;
      }
      case 'PointsToMesh': {
        const pts = Array.isArray(ins.points) ? ins.points : (Array.isArray(ins.a)?ins.a:[]);
        const m = pointsToMesh(pts);
        out.mesh = m; out.points = meshToPoints(m); out.value = m.vertices.length; break;
      }
      case 'TransformMesh': {
        const m = (ins.mesh?.kind==='mesh') ? ins.mesh : (ins.points ? pointsToMesh(ins.points) : null);
        if (m) {
          out.mesh = transformMesh(m, Number(ins.dx ?? p.dx ?? 0), Number(ins.dy ?? p.dy ?? 0), Number(ins.dz ?? p.dz ?? 0), Number(ins.sx ?? p.sx ?? 1), Number(ins.sy ?? p.sy ?? 1), Number(ins.sz ?? p.sz ?? 1), Number(ins.ry ?? p.ry ?? 0));
          out.points = meshToPoints(out.mesh);
          out.value = out.mesh.vertices.length;
        } else { out.points=[]; out.value=0; }
        break;
      }
      case 'MeshMerge': {
        const a = (ins.a?.kind==='mesh') ? ins.a : (Array.isArray(ins.a) ? pointsToMesh(ins.a) : (ins.mesh?.kind==='mesh'?ins.mesh:null));
        const b = (ins.b?.kind==='mesh') ? ins.b : (Array.isArray(ins.b) ? pointsToMesh(ins.b) : null);
        out.mesh = mergeMeshes(a,b); out.points = meshToPoints(out.mesh); out.value = out.mesh.vertices.length; break;
      }
      case 'CurveToMesh': {
        const curve = Array.isArray(ins.curve) ? ins.curve : (Array.isArray(ins.points) ? ins.points : []);
        const profile = Array.isArray(ins.profile) ? ins.profile : [];
        const radius = Number(ins.radius ?? p.radius ?? 0.2);
        out.mesh = curveToMesh(curve, profile, radius);
        out.points = meshToPoints(out.mesh);
        out.value = out.mesh.vertices.length; break;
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
      case 'BooleanUnion':
      case 'BooleanDifference':
      case 'BooleanIntersect': {
        const op = node.type === 'BooleanDifference' ? 'difference' : (node.type === 'BooleanIntersect' ? 'intersect' : 'union');
        const a = (ins.a?.kind==='mesh') ? ins.a : (Array.isArray(ins.a) ? pointsToMesh(ins.a) : (Array.isArray(ins.points)?pointsToMesh(ins.points):makeMesh()));
        const b = (ins.b?.kind==='mesh') ? ins.b : (Array.isArray(ins.b) ? pointsToMesh(ins.b) : makeMesh());
        out.mesh = mergeMeshes(a,b,op as any); out.points = meshToPoints(out.mesh); out.value = out.mesh.vertices.length; break;
      }
      case 'ExtrudeMesh': {
        const m = (ins.mesh?.kind==='mesh') ? ins.mesh : (Array.isArray(ins.points) ? pointsToMesh(ins.points) : makeMesh());
        const amount = Number(ins.value ?? ins.amount ?? p.amount ?? 0.5);
        const selection = { mode: p.selectMode || 'all', indices: p.indices || '', axis: p.axis || 'y', dir: Number(p.dir ?? 1), threshold: Number(p.threshold ?? 0.5) };
        out.mesh = extrudeMesh(m, amount, selection); out.points = meshToPoints(out.mesh); out.value = out.mesh.vertices.length; break;
      }
      case 'BevelMesh': {
        const m = (ins.mesh?.kind==='mesh') ? ins.mesh : (Array.isArray(ins.points) ? pointsToMesh(ins.points) : makeMesh());
        const amount = Number(ins.value ?? ins.amount ?? p.amount ?? 0.15);
        const selection = { mode: p.selectMode || 'all', indices: p.indices || '', axis: p.axis || 'y', dir: Number(p.dir ?? 1), threshold: Number(p.threshold ?? 0.5) };
        out.mesh = bevelMesh(m, amount, selection); out.points = meshToPoints(out.mesh); out.value = out.mesh.vertices.length; break;
      }
      case 'SetMeshAttribute': {
        const m = (ins.mesh?.kind==='mesh') ? cloneMesh(ins.mesh) : (Array.isArray(ins.points)?pointsToMesh(ins.points):makeMesh());
        const name = String(p.name || 'attr'); const domain = String(p.domain || 'point');
        const val = Number(ins.value ?? p.value ?? 0);
        if (domain === 'face') m.attrs = { ...(m.attrs||{}), [name]: m.faces.map(()=>val), [`${name}__domain`]: domain };
        else m.attrs = { ...(m.attrs||{}), [name]: m.vertices.map(()=>val), [`${name}__domain`]: 'point' };
        out.mesh = m; out.points = meshToPoints(m); out.value = val; break;
      }
      case 'GetMeshAttribute': {
        const m = (ins.mesh?.kind==='mesh') ? ins.mesh : (Array.isArray(ins.points)?pointsToMesh(ins.points):null);
        const name = String(p.name || 'attr');
        const arr = (m?.attrs||{})[name];
        out.value = Array.isArray(arr) ? Number(arr[0] ?? 0) : 0; out.mesh = m || undefined; out.points = m ? meshToPoints(m) : []; break;
      }
      case 'GroupInput': {
        // inside a group, values are injected into props.__groupInputs
        const gi = (p.__groupInputs || {}) as Record<string, any>;
        out.value = gi.value; out.points = gi.points; out.mesh = gi.mesh; out.a = gi.a; out.b = gi.b; break;
      }
      case 'GroupOutput': {
        out.value = ins.value; out.points = ins.points ?? meshToPoints(ins.mesh); out.mesh = ins.mesh; out.a = ins.a; out.b = ins.b; break;
      }
      case 'Group': {
        // Encapsulated subgraph: graph.groups[groupId] = { nodes, edges, inputs:[...], outputs:[...] }
        const groupId = String(p.groupId || '');
        const groups = (((graph as any).groups) || ((ctx as any).groups) || (p.__groups || {})) as Record<string, any>;
        const def = groups[groupId];
        if (def && Array.isArray(def.nodes)) {
          const subGraph:any = { nodes: JSON.parse(JSON.stringify(def.nodes)), edges: JSON.parse(JSON.stringify(def.edges||[])) };
          // inject group inputs into GroupInput nodes
          for (const n of subGraph.nodes) {
            if (n.type === 'GroupInput') n.props = { ...(n.props||{}), __groupInputs: { value: ins.value, points: ins.points, mesh: ins.mesh, a: ins.a, b: ins.b } };
          }
          // evaluate subgraph with a nested evaluator
          const innerCache = new Map<string, Record<string,any>>();
          // minimal nested eval: reuse same logic by calling evaluateNodeGraph-like path is complex; do inline small eval
          const byId2 = new Map(subGraph.nodes.map((n:any)=>[n.id,n]));
          const incoming2 = new Map<string, Map<string, {fromNode:string;fromPort:string}>>();
          for (const e of (subGraph.edges||[])) { if(!incoming2.has(e.toNode)) incoming2.set(e.toNode,new Map()); incoming2.get(e.toNode)!.set(e.toPort,{fromNode:e.fromNode,fromPort:e.fromPort}); }
          const eval2 = (id:string): Record<string,any> => {
            if (innerCache.has(id)) return innerCache.get(id)!;
            const node2:any = byId2.get(id); if(!node2) return {};
            const ins2:any = {}; const inM=incoming2.get(id);
            if (inM) for (const [port,src] of inM.entries()) { const o=eval2(src.fromNode); ins2[port]=o[src.fromPort]; }
            let o:any = {};
            if (node2.type==='GroupInput') { const gi=(node2.props?.__groupInputs||{}); o={ value:gi.value, points:gi.points, mesh:gi.mesh, a:gi.a, b:gi.b }; }
            else if (node2.type==='GroupOutput') { o={ value:ins2.value, points:ins2.points ?? meshToPoints(ins2.mesh), mesh:ins2.mesh }; }
            else {
              const p2:any = node2.props||{};
              switch(node2.type){
                case 'Constant': o.value=Number(p2.value??0); break;
                case 'Add': o.value=Number(ins2.a??p2.a??0)+Number(ins2.b??p2.b??0); break;
                case 'Multiply': o.value=Number(ins2.a??p2.a??0)*Number(ins2.b??p2.b??1); break;
                case 'TransformPoints': { const pts=Array.isArray(ins2.points)?ins2.points:[]; const dx=Number(ins2.dx??p2.dx??0),dy=Number(ins2.dy??p2.dy??0),dz=Number(ins2.dz??p2.dz??0); o.points=pts.map((pt:any)=>{ const pos=pt.position||[0,0,0]; return { ...pt, position:[pos[0]+dx,pos[1]+dy,pos[2]+dz], rotation:pt.rotation||[0,0,0], scale:pt.scale||[1,1,1] }; }); o.value=o.points.length; break; }
                case 'MeshToPoints': o.points = meshToPoints(ins2.mesh ?? ins2.a); o.value=o.points.length; break;
                case 'PointsToMesh': { const mm=pointsToMesh(Array.isArray(ins2.points)?ins2.points:[]); o.mesh=mm; o.points=meshToPoints(mm); o.value=mm.vertices.length; break; }
                case 'ExtrudeMesh': { const mm=(ins2.mesh?.kind==='mesh')?ins2.mesh:pointsToMesh(Array.isArray(ins2.points)?ins2.points:[]); o.mesh=extrudeMesh(mm, Number(ins2.amount??p2.amount??0.5)); o.points=meshToPoints(o.mesh); o.value=o.mesh.vertices.length; break; }
                case 'BevelMesh': { const mm=(ins2.mesh?.kind==='mesh')?ins2.mesh:pointsToMesh(Array.isArray(ins2.points)?ins2.points:[]); o.mesh=bevelMesh(mm, Number(ins2.amount??p2.amount??0.15)); o.points=meshToPoints(o.mesh); o.value=o.mesh.vertices.length; break; }
                case 'BooleanUnion': { const ma=(ins2.a?.kind==='mesh')?ins2.a:pointsToMesh(Array.isArray(ins2.a)?ins2.a:[]); const mb=(ins2.b?.kind==='mesh')?ins2.b:pointsToMesh(Array.isArray(ins2.b)?ins2.b:[]); o.mesh=mergeMeshes(ma,mb); o.points=meshToPoints(o.mesh); o.value=o.mesh.vertices.length; break; }
                default: o.value = ins2.value ?? p2.value ?? 0; o.points = ins2.points; o.mesh = ins2.mesh; break;
              }
            }
            innerCache.set(id,o); return o;
          };
          // find GroupOutput
          const outNode = subGraph.nodes.find((n:any)=>n.type==='GroupOutput') || subGraph.nodes[subGraph.nodes.length-1];
          const res = outNode ? eval2(outNode.id) : {};
          out.value = res.value; out.points = res.points ?? meshToPoints(res.mesh); out.mesh = res.mesh;
        } else {
          out.value = ins.value ?? 0; out.points = ins.points ?? []; out.mesh = ins.mesh;
        }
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
        const pts = Array.isArray(ins.points) ? ins.points : meshToPoints(ins.mesh);
        if (propId && pts.length) {
          const instances = pts.map((pt:any,i:number)=>({ id:`np-${propId}-${i}`, position:pt.position||[0,0,0], rotation:pt.rotation||[0,0,0], scale:pt.scale||[1,1,1], visible:true }));
          (ctx as any).setInstances?.(propId, instances);
        }
        out.points = pts; out.value = pts.length; break;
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
