import * as THREE from "three";
import { SimplifyModifier } from "three/examples/jsm/modifiers/SimplifyModifier.js";

type Req = {
  id: number;
  geometries: Array<{
    key: string;
    position: Float32Array;
    normal?: Float32Array;
    uv?: Float32Array;
    index?: Uint32Array;
    remove: number;
  }>;
};

type Res = { id: number; geometries: Array<{ key: string; position: Float32Array; normal?: Float32Array; uv?: Float32Array; index?: Uint32Array }>; error?: string };

self.onmessage = async (e: MessageEvent<Req>) => {
  const { id, geometries } = e.data;
  try {
    const mod = new SimplifyModifier();
    const out: Res["geometries"] = [];
    for (const g of geometries) {
      try {
        const geom = new THREE.BufferGeometry();
        geom.setAttribute("position", new THREE.BufferAttribute(g.position, 3));
        if (g.normal) geom.setAttribute("normal", new THREE.BufferAttribute(g.normal, 3));
        if (g.uv) geom.setAttribute("uv", new THREE.BufferAttribute(g.uv, 2));
        if (g.index) geom.setIndex(new THREE.BufferAttribute(g.index, 1));
        const simplified = await mod.modify(geom, g.remove);
        const pos = simplified.getAttribute("position") as THREE.BufferAttribute;
        const nor = simplified.getAttribute("normal") as THREE.BufferAttribute | undefined;
        const uv = simplified.getAttribute("uv") as THREE.BufferAttribute | undefined;
        const idx = simplified.getIndex() as THREE.BufferAttribute | null;
        out.push({
          key: g.key,
          position: new Float32Array(pos.array as ArrayLike<number>),
          normal: nor ? new Float32Array(nor.array as ArrayLike<number>) : undefined,
          uv: uv ? new Float32Array(uv.array as ArrayLike<number>) : undefined,
          index: idx ? new Uint32Array(idx.array as ArrayLike<number>) : undefined,
        });
        geom.dispose();
        simplified.dispose();
      } catch {
        // skip failed geom
      }
    }
    const transfer: Transferable[] = [];
    out.forEach(g => { transfer.push(g.position.buffer); if (g.normal) transfer.push(g.normal.buffer); if (g.uv) transfer.push(g.uv.buffer); if (g.index) transfer.push(g.index.buffer); });
    (self as any).postMessage({ id, geometries: out } satisfies Res, transfer);
  } catch (err: any) {
    (self as any).postMessage({ id, geometries: [], error: String(err?.message || err) } satisfies Res);
  }
};
