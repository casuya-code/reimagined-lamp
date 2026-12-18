import studioHtml from './studio.html?raw';
import * as THREE from 'three';
import { TransformControls } from 'three/examples/jsm/controls/TransformControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { BokehPass } from 'three/examples/jsm/postprocessing/BokehPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { setupRenderer } from '../../scene3d/rendererSetup';
import { setupCameraRig } from '../../scene3d/cameraRig';
import { setupLighting } from '../../scene3d/lightingRig';
import { buildEnvironment } from '../../scene3d/environment';
import { createTerrainSystem } from '../../scene3d/terrainSystem';
import { buildFoliageGroup, updateFoliageBillboards } from '../../scene3d/foliageSystem';
import { createWaterSystem } from '../../scene3d/waterSystem';
import { ParticleSystem } from '../../scene3d/particleSystem';
import { evaluateNodeGraph } from '../../scene3d/nodeGraph';
import { buildFigure } from '../../scene3d/figureBuilder';
import { startAnimationLoop, applyPropPoses, applyPose } from '../../scene3d/animationLoop';
import { disposeScene } from '../../scene3d/sceneDispose';
import { applyFigureMaterial } from '../../scene3d/materials';
import { attachJointDragger } from '../../interactions/jointDragger';
import { attachGlobalPointerRelease, pointerGuard } from '../../interactions/pointerGuard';
import { mountTimelineBar } from '../../components/timelineBar';
import { mountInspectorPanel } from '../../components/inspectorPanel';
import { mountProjectsPanel } from '../../components/projectsPanel';
import { mountHierarchyPanel } from '../../components/hierarchyPanel';
import { mountScenePanel } from '../../components/scenePanel';
import { mountGraphPanel } from '../../components/graphPanel';
import { mountNlaPanel } from '../../components/nlaPanel';
import { mountPhysicsPanel } from '../../components/physicsPanel';
import { mountPluginPanel, reloadPlugins, emitPluginEvent } from '../../components/pluginPanel';
import { mountCollabPanel } from '../../components/collabPanel';
import { mountNodeGraphPanel } from '../../components/nodeGraphPanel';
import { mountWeightPaintPanel } from '../../components/weightPaintPanel';
import { mountMaterialPanel } from '../../components/materialPanel';
import { mountCameraTimelinePanel } from '../../components/cameraTimelinePanel';
import { mountStoryCue, mountStoryPanel } from '../../components/storyPanel';
import { mountMorphPanel } from '../../components/morphPanel';
import { requireSessionOrRedirect } from '../../utils/authGuard';
import { logout } from '../../api/authApi';
import { downloadJson, readJsonFile } from '../../utils/download';
import { exportCanvasPng, exportSceneGltf, recordCanvasVideo, exportFrameAccurateMp4 } from '../../utils/exporters';
import { buildZipAsync } from '../../utils/zip';
import { ASSET_LIMITS, checkAssetSize } from '../../utils/assetLimits';
import { inlineAssetValue, putAssetFile, resolveAssetUrl } from '../../utils/assetStore';
import {
  clearDraft,
  getState,
  loadDraft,
  loadSceneData,
  markSaved,
  redo,
  resetStudio,
  samplePoseAt,
  sampleMorphAt,
  sampleCameraAt,
  samplePropertyTrackValue,
  addAssetRecord,
  saveDraft,
  setSelectedProp,
  setSelectedJoint,
  setState,
  subscribe,
  toSceneData,
  undo,
  updateProp,
  setPropTransform,
  pushHistory,
  addPaintStroke,
  addPaintSticker,
  clearPartPaint,
  undoLastPaintStroke,
  getPartPaint,
  stepPhysics,
  setSkinSettings,
  paintSkinWeight,
  paintSkinWeightFalloff,
  setJointRotation,
  upsertCameraKeyframe,
  removeCameraKeyframe,
  addShot,
  removeShot,
  setActiveShot,
  setAudio,
  setTerrainData,
  bakePoseKeyframe,
  setPropInstances,
} from '../../state/appStore';
import { toast } from '../../components/toast';
import { createProject, getProject, updateProject } from '../../api/projectsApi';
import type { SceneData, SceneProp } from '../../types/studio.types';
import { PaintSystem } from '../../scene3d/paintSystem';
import { makePanelDraggable } from '../../interactions/panelDragger';
import { buildSkinnedFigure, applySkinWeights, autoAssignWeights, applyWeightHeatmap, clearWeightHeatmap } from '../../scene3d/skinnedFigure';

const GradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    brightness: { value: 0 },
    contrast: { value: 1 },
    saturation: { value: 1 },
    temperature: { value: 1 },
    tint: { value: 1 },
    vignette: { value: 0 },
    vignetteSoftness: { value: 0.35 },
    lutTex: { value: null },
    lutEnabled: { value: 0 },
    lutKind: { value: 0 },
    lutSize: { value: 16 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform sampler2D lutTex;
    uniform float brightness;
    uniform float contrast;
    uniform float saturation;
    uniform float temperature;
    uniform float tint;
    uniform float vignette;
    uniform float vignetteSoftness;
    uniform float lutEnabled;
    uniform float lutKind;
    uniform float lutSize;
    varying vec2 vUv;

    vec3 apply1dLut(vec3 c) {
      return vec3(
        texture2D(lutTex, vec2(c.r, 0.5)).r,
        texture2D(lutTex, vec2(c.g, 0.5)).g,
        texture2D(lutTex, vec2(c.b, 0.5)).b
      );
    }

    vec3 apply3dLut(vec3 c, float n) {
      c = clamp(c, 0.0, 1.0) * (n - 1.0);
      float b = floor(c.z);
      float f = c.z - b;
      float w = n * n;
      float rr = c.x + 0.5;
      float gg = c.y + 0.5;
      vec3 c0 = texture2D(lutTex, vec2((b * n + rr) / w, gg / n)).rgb;
      float b1 = min(b + 1.0, n - 1.0);
      vec3 c1 = texture2D(lutTex, vec2((b1 * n + rr) / w, gg / n)).rgb;
      return mix(c0, c1, f);
    }

    void main() {
      vec4 src = texture2D(tDiffuse, vUv);
      vec3 c = src.rgb;
      c = (c - 0.5) * contrast + 0.5 + brightness;
      float luma = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = mix(vec3(luma), c, saturation);
      c.r *= temperature;
      c.g *= tint;
      c.b /= max(0.05, temperature);
      c = clamp(c, 0.0, 1.0);
      if (lutEnabled > 0.5) {
        if (lutKind > 1.5) c = apply1dLut(c);
        else if (lutKind > 0.5) c = apply3dLut(c, lutSize);
      }
      float d = distance(vUv, vec2(0.5));
      float edge = max(0.08, 0.72 - vignetteSoftness);
      float v = 1.0 - smoothstep(edge, 0.72, d);
      c *= mix(1.0, v, vignette);
      gl_FragColor = vec4(clamp(c, 0.0, 1.0), src.a);
    }`,
};

export async function mountStudio(root: HTMLElement) {
  const currentUser = await requireSessionOrRedirect();
  if (!currentUser) return;

  root.innerHTML = studioHtml;
  const container = root.querySelector<HTMLElement>('#scene')!;
  const overlay = root.querySelector<HTMLElement>('#overlay')!;

  const ctx = await setupRenderer(container);
  const rig = setupCameraRig(ctx.camera, ctx.renderer.domElement);
  const lighting = setupLighting(ctx.scene, getState().settings.lights);

  // Post-processing (WebGL only). Graceful fallback if composer fails.
  let composer: EffectComposer | null = null;
  let bloomPass: UnrealBloomPass | null = null;
  let bokehPass: BokehPass | null = null;
  let gradePass: ShaderPass | null = null;
  const canCompose = !ctx.isWebGPU;
  if (canCompose) {
    try {
      composer = new EffectComposer(ctx.renderer);
      composer.addPass(new RenderPass(ctx.scene, ctx.camera));
      bloomPass = new UnrealBloomPass(new THREE.Vector2(container.clientWidth || 1, container.clientHeight || 1), 0.35, 0.4, 0.85);
      bloomPass.enabled = !!getState().settings.post.bloomEnabled;
      composer.addPass(bloomPass);
      bokehPass = new BokehPass(ctx.scene, ctx.camera, { focus: 8, aperture: 0.00008, maxblur: 0.0035 });
      bokehPass.enabled = !!getState().settings.post.dofEnabled;
      composer.addPass(bokehPass);
      gradePass = new ShaderPass(GradeShader);
      gradePass.enabled = !!getState().settings.grade?.enabled;
      composer.addPass(gradePass);
    } catch {
      composer = null;
      bloomPass = null;
      bokehPass = null;
      gradePass = null;
    }
  }
  const waterDepthTarget = new THREE.WebGLRenderTarget(Math.max(1, container.clientWidth || 1), Math.max(1, container.clientHeight || 1), {
    minFilter: THREE.NearestFilter,
    magFilter: THREE.NearestFilter,
    format: THREE.RGBAFormat,
    depthBuffer: true,
  });
  waterDepthTarget.depthTexture = new THREE.DepthTexture(Math.max(1, container.clientWidth || 1), Math.max(1, container.clientHeight || 1));
  waterDepthTarget.depthTexture.format = THREE.DepthFormat as any;
  waterDepthTarget.depthTexture.type = THREE.UnsignedIntType as any;

  const syncComposerSize = () => {
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    composer?.setSize(w, h);
    bloomPass?.setSize(w, h);
    bokehPass?.setSize(w, h);
    waterDepthTarget.setSize(w, h);
  };
  window.addEventListener('resize', syncComposerSize);
  const environment = buildEnvironment();
  ctx.scene.add(environment.group);
  const grid = new THREE.GridHelper(12, 24, 0x33406a, 0x1f2742);
  (grid.material as THREE.Material).transparent = true;
  (grid.material as any).opacity = 0.35;
  grid.position.y = 0.001;
  ctx.scene.add(grid);

  const terrain = createTerrainSystem();
  ctx.scene.add(terrain.group);
  terrain.rebuild(getState().terrain);
  terrain.group.visible = !!getState().terrain.enabled;

  let foliageGroup = new THREE.Group();
  ctx.scene.add(foliageGroup);
  let lastFoliageSig = '';
  const water = createWaterSystem();
  ctx.scene.add(water.mesh);
  const particles = new ParticleSystem();
  ctx.scene.add(particles.group);
  // Shoreline foam overlay (terrain-height based blend; pragmatic shoreline approximation)
  const shorelineGeo = new THREE.PlaneGeometry(1, 1, 1, 1);
  shorelineGeo.rotateX(-Math.PI / 2);
  const shorelineTex = new THREE.CanvasTexture(document.createElement('canvas'));
  shorelineTex.wrapS = shorelineTex.wrapT = THREE.ClampToEdgeWrapping;
  const shorelineMat = new THREE.MeshBasicMaterial({ map: shorelineTex, transparent: true, opacity: 0.9, depthWrite: false });
  const shorelineMesh = new THREE.Mesh(shorelineGeo, shorelineMat);
  shorelineMesh.name = 'ShorelineFoam';
  shorelineMesh.position.y = 0.02;
  shorelineMesh.renderOrder = 4;
  shorelineMesh.visible = false;
  ctx.scene.add(shorelineMesh);
  let lastShoreSig = '';
  function syncShoreline() {
    const w = getState().water;
    const t = getState().terrain;
    if (!w.enabled || !t.enabled) { shorelineMesh.visible = false; return; }
    const foamAmount = Math.max(0, Math.min(1, (w as any).foam ?? 0.35));
    shorelineMesh.visible = foamAmount > 0.001;
    const size = Math.max(2, w.size || 24);
    shorelineMesh.scale.set(size, 1, size);
    shorelineMesh.position.y = (w.level ?? 0) + 0.015;
    const sig = `${size}|${w.level}|${t.resolution}|${t.width}|${t.depth}|${t.heightScale}|${(t.heights || []).length}|${foamAmount}|${(w as any).foamColor || ''}`;
    if (sig === lastShoreSig) return;
    lastShoreSig = sig;
    const res = 128;
    const canvas = shorelineTex.image as HTMLCanvasElement;
    canvas.width = res; canvas.height = res;
    const c = canvas.getContext('2d')!;
    const img = c.createImageData(res, res);
    const foamColor = new THREE.Color((w as any).foamColor || '#dff7ff');
    const fr = Math.round(foamColor.r * 255), fg = Math.round(foamColor.g * 255), fb = Math.round(foamColor.b * 255);
    const waterLevel = w.level ?? 0;
    for (let y = 0; y < res; y++) {
      for (let x = 0; x < res; x++) {
        const wx = ((x / (res - 1)) - 0.5) * size;
        const wz = ((y / (res - 1)) - 0.5) * size;
        const h = terrain.sampleHeight(wx, wz, t);
        const d = h - waterLevel; // positive above water
        const band = 0.45;
        const shore = Math.max(0, 1 - Math.abs(d) / band);
        const n = (Math.sin(x * 0.7) + Math.cos(y * 0.6) + Math.sin((x + y) * 0.23)) * 0.166 + 0.5;
        const a = Math.max(0, Math.min(1, shore * (0.55 + n * 0.75) * foamAmount));
        const i = (y * res + x) * 4;
        img.data[i] = fr; img.data[i + 1] = fg; img.data[i + 2] = fb; img.data[i + 3] = Math.round(a * 255);
      }
    }
    c.putImageData(img, 0, 0);
    shorelineTex.needsUpdate = true;
    shorelineMat.opacity = 0.35 + foamAmount * 0.65;
  }
  const figure = buildFigure(getState().settings.figure);
  ctx.scene.add(figure.root);
  const ghostPrev = buildFigure(getState().settings.figure);
  const ghostNext = buildFigure(getState().settings.figure);
  const tintGhost = (root: THREE.Group, color: number, opacity: number) => {
    root.traverse((obj: any) => {
      if (!obj.isMesh) return;
      obj.material = new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false });
      obj.castShadow = false;
      obj.receiveShadow = false;
    });
  };
  tintGhost(ghostPrev.root, 0x43d6c0, 0.18);
  tintGhost(ghostNext.root, 0xff7a59, 0.18);
  ghostPrev.root.visible = false;
  ghostNext.root.visible = false;
  ctx.scene.add(ghostPrev.root, ghostNext.root);
  const paintSystem = new PaintSystem(figure.meshesByJoint);
  paintSystem.setBaseColor(getState().settings.figure.color);
  paintSystem.syncAll(getState().paint);

  // Selection highlight ring (simple).
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.12, 0.16, 32),
    new THREE.MeshBasicMaterial({ color: 0x43d6c0, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
  );
  ring.rotation.x = Math.PI / 2;
  ring.visible = false;
  ctx.scene.add(ring);

  // Props group
  const propsGroup = new THREE.Group();
  propsGroup.name = 'props-group';
  ctx.scene.add(propsGroup);
  const propObjects = new Map<string, THREE.Mesh>();

  const gltfLoader = new GLTFLoader();
  const draco = new DRACOLoader();
  draco.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.7/');
  gltfLoader.setDRACOLoader(draco);
  const ktx2 = new KTX2Loader();
  ktx2.setTranscoderPath('https://unpkg.com/three@0.187.0/examples/jsm/libs/basis/');
  if (!ctx.isWebGPU) ktx2.detectSupport(ctx.renderer as any);
  gltfLoader.setKTX2Loader(ktx2);
  const modelMixers = new Map<string, THREE.AnimationMixer>();

  function makePropMesh(prop: SceneProp) {
    if (prop.kind === 'model' && prop.modelData) {
      const group = new THREE.Group();
      group.name = prop.id;
      group.userData.propId = prop.id;
      group.userData.lodDistance = prop.lodDistance || 0;
      group.position.set(...prop.transform.position);
      group.rotation.set(...prop.transform.rotation);
      group.scale.set(...prop.transform.scale);
      const proxy = new THREE.Mesh(
        new THREE.BoxGeometry(1, 1, 1),
        new THREE.MeshBasicMaterial({ color: prop.color || '#888888', wireframe: true, transparent: true, opacity: 0.35 })
      );
      proxy.name = '__lodProxy';
      proxy.visible = false;
      proxy.userData.isLodProxy = true;
      group.add(proxy);
      // async load; attach when ready (supports asset: refs)
      void resolveAssetUrl(prop.modelData).then((url) => {
      gltfLoader.load(url || prop.modelData!, (gltf) => {
        // clear previous children except proxy
        for (let i = group.children.length - 1; i >= 0; i--) {
          const child = group.children[i];
          if ((child as any).userData?.isLodProxy) continue;
          group.remove(child);
        }
        const model = gltf.scene;
        model.name = '__lodDetail';
        model.traverse((obj: any) => { if (obj.isMesh) { obj.castShadow = true; obj.receiveShadow = true; } });
        group.add(model);

        // Auto-generate simplified LOD meshes in a worker (pragmatic, non-destructive).
        void (async () => {
          try {
            const makeLod = async (ratio: number, name: string) => {
              const clone = model.clone(true);
              clone.name = name;
              clone.visible = false;
              const meshes: any[] = [];
              clone.traverse((obj: any) => {
                if (!obj.isMesh || !obj.geometry) return;
                if (obj.isSkinnedMesh) return;
                if (obj.morphTargetInfluences?.length) return;
                const geom = obj.geometry as THREE.BufferGeometry;
                const pos = geom.getAttribute('position');
                if (!pos || pos.count < 30) return;
                const remove = Math.max(0, pos.count - Math.max(12, Math.floor(pos.count * ratio)));
                if (remove <= 0) return;
                meshes.push({ obj, geom, remove });
              });
              if (!meshes.length) return clone;
              const req = {
                id: Math.floor(Math.random() * 1e9),
                geometries: meshes.map((m: any, i: number) => {
                  const g = m.geom as THREE.BufferGeometry;
                  const pos = g.getAttribute('position') as THREE.BufferAttribute;
                  const nor = g.getAttribute('normal') as THREE.BufferAttribute | undefined;
                  const uv = g.getAttribute('uv') as THREE.BufferAttribute | undefined;
                  const idx = g.getIndex() as THREE.BufferAttribute | null;
                  return {
                    key: String(i),
                    position: new Float32Array(pos.array as ArrayLike<number>),
                    normal: nor ? new Float32Array(nor.array as ArrayLike<number>) : undefined,
                    uv: uv ? new Float32Array(uv.array as ArrayLike<number>) : undefined,
                    index: idx ? new Uint32Array(idx.array as ArrayLike<number>) : undefined,
                    remove: m.remove,
                  };
                }),
              };
              const result = await runLodSimplifyWorker(req);
              const byKey = new Map(result.geometries.map((g: any) => [g.key, g]));
              meshes.forEach((m: any, i: number) => {
                const g = byKey.get(String(i));
                if (!g) return;
                const geom = new THREE.BufferGeometry();
                geom.setAttribute('position', new THREE.BufferAttribute(g.position, 3));
                if (g.normal) geom.setAttribute('normal', new THREE.BufferAttribute(g.normal, 3));
                if (g.uv) geom.setAttribute('uv', new THREE.BufferAttribute(g.uv, 2));
                if (g.index) geom.setIndex(new THREE.BufferAttribute(g.index, 1));
                geom.computeBoundingSphere();
                geom.computeBoundingBox();
                m.obj.geometry = geom;
              });
              return clone;
            };
            const mid = await makeLod(0.45, '__lodMid');
            const low = await makeLod(0.2, '__lodLow');
            if (group.children.includes(model)) {
              group.add(mid);
              group.add(low);
              (group.userData as any).autoLod = true;
            }
          } catch {
            // ignore simplification failures
          }
        })();
        // fit proxy to bounds
        const box = new THREE.Box3().setFromObject(model);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        if (!box.isEmpty()) {
          box.getSize(size);
          box.getCenter(center);
          proxy.position.copy(center);
          proxy.scale.set(Math.max(0.001, size.x), Math.max(0.001, size.y), Math.max(0.001, size.z));
        }
        const old = modelMixers.get(prop.id);
        if (old) { old.stopAllAction(); modelMixers.delete(prop.id); }
        if (gltf.animations?.length) {
          (group.userData as any).originalClips = gltf.animations;
          const boneNames = new Set<string>();
          gltf.animations.forEach((clip:any)=>clip.tracks.forEach((t:any)=>{ const n=String(t.name||''); const base=n.split(/[.\[]/)[0]; if(base) boneNames.add(base); }));
          (group.userData as any).animationBoneNames = Array.from(boneNames).slice(0,200);
          const mixer = new THREE.AnimationMixer(model);
          const applyClips = () => {
            const cur = getState().props.find((pp:any)=>pp.id===prop.id) as any;
            const remap = (cur?.animationRemap || {}) as Record<string,string>;
            const remapClip = (clip: THREE.AnimationClip) => {
              const entries = Object.entries(remap);
              if (!entries.length) return clip;
              const tracks = clip.tracks.map((t) => {
                let name = t.name;
                for (const [from,to] of entries) { if (name === from || name.startsWith(from+'.') || name.includes(from)) name = name.replace(from, to); }
                if (name === t.name) return t;
                const c:any = (t as any).clone();
                c.name = name;
                return c;
              });
              return new THREE.AnimationClip(clip.name, clip.duration, tracks);
            };
            const original: THREE.AnimationClip[] = ((group.userData as any).originalClips || []) as any;
            const clips = original.map(remapClip);
            mixer.stopAllAction();
            (group.userData as any).animationActions = {};
            const clipNames = clips.map((c) => c.name || 'clip');
            (group.userData as any).animationClips = clipNames;
            if (cur) {
              (cur as any).animationClips = clipNames;
              (cur as any).animationBones = (group.userData as any).animationBoneNames || (cur as any).animationBones || [];
            }
            const wanted = cur?.clipName;
            const pick = clips.find((c) => c.name === wanted) || clips[0];
            clips.forEach((clip) => {
              const action = mixer.clipAction(clip);
              (group.userData as any).animationActions[clip.name || 'clip'] = action;
              if (clip === pick) action.play();
            });
            mixer.timeScale = Number(cur?.animationSpeed ?? 1) || 1;
          };
          (group.userData as any).applyAnimationRemap = applyClips;
          applyClips();
          modelMixers.set(prop.id, mixer);
        }
      }, (evt) => {
        if (evt?.total) {
          const pct = Math.min(100, Math.round((evt.loaded / evt.total) * 100));
          if (pct === 100 || pct % 25 === 0) toast(`Loading model ${prop.name}: ${pct}%`, 'info', 900);
        }
      }, () => {
        // fallback marker
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.5,0.5,0.5), new THREE.MeshStandardMaterial({color:'#ff6666'}));
        group.add(mesh);
      });
      }).catch(() => {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.5,0.5,0.5), new THREE.MeshStandardMaterial({color:'#ff6666'}));
        group.add(mesh);
      });
      return group as unknown as THREE.Mesh;
    }
    const geo = prop.kind === 'sphere' ? new THREE.SphereGeometry(0.4, 24, 16)
      : prop.kind === 'cone' ? new THREE.ConeGeometry(0.35, 0.8, 20)
      : prop.kind === 'capsule' ? new THREE.CapsuleGeometry(0.28, 0.5, 8, 16)
      : prop.kind === 'plane' ? new THREE.PlaneGeometry(1, 1)
      : new THREE.BoxGeometry(0.7, 0.7, 0.7);
    const mat = new THREE.MeshStandardMaterial({ color: prop.color, roughness: 0.5, metalness: 0.2, side: prop.kind === 'plane' ? THREE.DoubleSide : THREE.FrontSide });
    const instances = (prop as any).instances as any[] | undefined;
    if ((prop as any).instanced && Array.isArray(instances) && instances.length > 0) {
      const mesh = new THREE.InstancedMesh(geo, mat, instances.length);
      mesh.name = prop.id;
      mesh.userData.propId = prop.id;
      mesh.position.set(...prop.transform.position);
      mesh.rotation.set(...prop.transform.rotation);
      mesh.scale.set(1, 1, 1);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      const dummy = new THREE.Object3D();
      for (let i = 0; i < instances.length; i++) {
        const inst = instances[i];
        dummy.position.set(inst.position?.[0] ?? 0, inst.position?.[1] ?? 0, inst.position?.[2] ?? 0);
        dummy.rotation.set(inst.rotation?.[0] ?? 0, inst.rotation?.[1] ?? 0, inst.rotation?.[2] ?? 0);
        const s = inst.scale || [1,1,1];
        dummy.scale.set(s[0] ?? 1, s[1] ?? 1, s[2] ?? 1);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
      return mesh as unknown as THREE.Mesh;
    }
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = prop.id;
    mesh.userData.propId = prop.id;
    mesh.position.set(...prop.transform.position);
    mesh.rotation.set(...prop.transform.rotation);
    mesh.scale.set(...prop.transform.scale);
    mesh.castShadow = true;
    return mesh;
  }

  function syncPropObjects() {
    const props = getState().props;
    const ids = new Set(props.map(p => p.id));
    for (const [id, obj] of propObjects) {
      if (!ids.has(id)) {
        propsGroup.remove(obj);
        const mix = modelMixers.get(id); if (mix) { mix.stopAllAction(); modelMixers.delete(id); }
        if ((obj as any).geometry) (obj as any).geometry.dispose?.(); const m=(obj as any).material; if (m) (Array.isArray(m)?m:[m]).forEach((x:any)=>x.dispose?.());
        propObjects.delete(id);
      }
    }
    for (const p of props) {
      let obj = propObjects.get(p.id);
      const wantInstanced = !!(p as any).instanced && Array.isArray((p as any).instances) && (p as any).instances.length > 0 && p.kind !== 'model';
      const isInstanced = !!(obj as any)?.isInstancedMesh;
      const wantCount = wantInstanced ? ((p as any).instances?.length || 1) : 0;
      const hasCount = isInstanced ? (obj as any).count : 0;
      if (obj && ((wantInstanced && !isInstanced) || (!wantInstanced && isInstanced) || (wantInstanced && isInstanced && hasCount !== wantCount))) {
        propsGroup.remove(obj);
        (obj as any).geometry?.dispose?.();
        const m = (obj as any).material; if (m) (Array.isArray(m) ? m : [m]).forEach((x:any)=>x.dispose?.());
        propObjects.delete(p.id);
        obj = undefined;
      }
      if (!obj) { obj = makePropMesh(p); propObjects.set(p.id, obj); propsGroup.add(obj); }
      // sync material/name (transform is driven by animation pose)
      if ((obj as any).material?.color) (obj as any).material.color.set(p.color);
      obj.name = p.id;
      obj.userData.propId = p.id;
      obj.userData.lodDistance = (p as any).lodDistance || 0;
    }
  }

  attachGlobalPointerRelease();
  attachJointDragger(ctx.renderer.domElement, ctx.camera, figure.handles, rig.controls);

  // Transform gizmo for selected prop (translate/rotate/scale)
  const gizmo = new TransformControls(ctx.camera, ctx.renderer.domElement);
  gizmo.setSize(0.9);
  (gizmo as any).visible = false;
  ctx.scene.add(gizmo.getHelper());
  gizmo.addEventListener('dragging-changed', (e: any) => { rig.controls.enabled = !e.value; });
  gizmo.addEventListener('mouseDown', () => { pushHistory(); });
  gizmo.addEventListener('objectChange', () => {
    const obj = gizmo.object as THREE.Object3D | null;
    const propId = obj?.userData?.propId as string | undefined;
    if (!propId) return;
    setPropTransform(propId, {
      position: [obj!.position.x, obj!.position.y, obj!.position.z],
      rotation: [obj!.rotation.x, obj!.rotation.y, obj!.rotation.z],
      scale: [obj!.scale.x, obj!.scale.y, obj!.scale.z],
    });
  });

  // Prop picking / paint interaction
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let painting = false;
  let activePaintJoint: string | null = null;
  let currentStroke: { points: [number,number][]; color: string; size: number } | null = null;
  let weightPainting = false;

  function getPointerUv(e: PointerEvent) {
    const rect = ctx.renderer.domElement.getBoundingClientRect();
    pointer.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(pointer, ctx.camera);
    const meshes = Object.values(figure.meshesByJoint);
    const hits = raycaster.intersectObjects(meshes, false);
    if (!hits.length || !hits[0].uv) return null;
    const hit = hits[0];
    const joint = (hit.object as any).userData?.jointName as string | undefined;
    if (!joint || !hit.uv) return null;
    return { joint, uv: hit.uv.clone() };
  }

  let terrainMode: 'off'|'raise'|'lower'|'smooth'|'flatten'|'paint-grass'|'paint-dirt'|'paint-rock' = 'off';
  let terrainBrush = { size: 1.5, strength: 0.35 };
  let terrainSculpting = false;
  let terrainStroke: { heights: number[]; paint: number[] } | null = null;
  let terrainFlattenTarget = 0;
  const onTerrainMode = (e: any) => { terrainMode = e.detail?.mode || 'off'; if (terrainMode === 'off') { terrainSculpting = false; rig.controls.enabled = true; } };
  const onTerrainBrush = (e: any) => { if (e.detail?.size != null) terrainBrush.size = Number(e.detail.size); if (e.detail?.strength != null) terrainBrush.strength = Number(e.detail.strength); };
  const onTerrainAutoTexture = () => {
    const t = getState().terrain;
    if (!t.enabled) return;
    pushHistory();
    const res = Math.max(8, Math.min(128, Math.floor(t.resolution || 64)));
    const heights = t.heights.length === (res+1)*(res+1) ? [...t.heights] : new Array((res+1)*(res+1)).fill(0);
    const paint = new Array((res+1)*(res+1)*3).fill(0);
    for (let z=0; z<=res; z++) {
      for (let x=0; x<=res; x++) {
        const i = z*(res+1)+x;
        const h = heights[i] || 0;
        const hx1 = heights[z*(res+1)+Math.min(res,x+1)] || 0;
        const hx0 = heights[z*(res+1)+Math.max(0,x-1)] || 0;
        const hz1 = heights[Math.min(res,z+1)*(res+1)+x] || 0;
        const hz0 = heights[Math.max(0,z-1)*(res+1)+x] || 0;
        const slope = Math.min(1, Math.abs(hx1-hx0) + Math.abs(hz1-hz0));
        let grass = 1, dirt = 0, rock = 0;
        if (slope > 0.35) { rock = Math.min(1, (slope-0.35)*2); grass = 1-rock; }
        if (h < 0.05) { dirt = Math.max(dirt, 0.6); grass = Math.max(0, 1-dirt-rock); }
        const sum = grass+dirt+rock || 1;
        paint[i*3]=grass/sum; paint[i*3+1]=dirt/sum; paint[i*3+2]=rock/sum;
      }
    }
    setTerrainData({ ...t, paint });
  };
  window.addEventListener('studio:terrain-mode', onTerrainMode);
  window.addEventListener('studio:terrain-brush', onTerrainBrush);
  window.addEventListener('studio:terrain-auto-texture', onTerrainAutoTexture);

  function sculptTerrainAt(clientX: number, clientY: number, commitToState: boolean) {
    const t = getState().terrain;
    if (!t.enabled) return;
    const rect = ctx.renderer.domElement.getBoundingClientRect();
    pointer.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(pointer, ctx.camera);
    const hits = raycaster.intersectObject(terrain.mesh, false);
    if (!hits.length) return;
    const local = terrain.mesh.worldToLocal(hits[0].point.clone());
    const res = Math.max(8, Math.min(128, Math.floor(t.resolution || 64)));
    const w = t.width || 20; const d = t.depth || 20;
    const gx = ((local.x + w/2) / w) * res;
    const gz = ((local.z + d/2) / d) * res;
    const radius = (terrainBrush.size / Math.max(w,d)) * res;
    const src = terrainStroke || t;
    const heights = src.heights.length === (res+1)*(res+1) ? [...src.heights] : new Array((res+1)*(res+1)).fill(0);
    const paint = src.paint.length === (res+1)*(res+1)*3 ? [...src.paint] : (() => { const a = new Array((res+1)*(res+1)*3).fill(0); for(let i=0;i<(res+1)*(res+1);i++) a[i*3]=1; return a; })();
    for (let z=0; z<=res; z++) {
      for (let x=0; x<=res; x++) {
        const dx = x-gx, dz = z-gz;
        const dist = Math.sqrt(dx*dx+dz*dz);
        if (dist > radius) continue;
        const fall = 1 - (dist / Math.max(radius, 0.0001));
        const wgt = fall*fall;
        const idx = z*(res+1)+x;
        if (terrainMode === 'raise') heights[idx] = (heights[idx]||0) + terrainBrush.strength * 0.08 * wgt;
        else if (terrainMode === 'lower') heights[idx] = (heights[idx]||0) - terrainBrush.strength * 0.08 * wgt;
        else if (terrainMode === 'smooth') {
          let sum=0,count=0;
          for (let oz=-1;oz<=1;oz++) for (let ox=-1;ox<=1;ox++) { const nx=x+ox,nz=z+oz; if(nx>=0&&nx<=res&&nz>=0&&nz<=res){ sum+=heights[nz*(res+1)+nx]||0; count++; } }
          const avg = sum/Math.max(1,count);
          heights[idx] = (heights[idx]||0) + (avg - (heights[idx]||0)) * terrainBrush.strength * 0.2 * wgt;
        } else if (terrainMode === 'flatten') {
          heights[idx] = (heights[idx]||0) + (terrainFlattenTarget - (heights[idx]||0)) * terrainBrush.strength * 0.25 * wgt;
        } else if (terrainMode.startsWith('paint-')) {
          const channel = terrainMode === 'paint-grass' ? 0 : terrainMode === 'paint-dirt' ? 1 : 2;
          for (let c=0;c<3;c++) paint[idx*3+c] = (paint[idx*3+c]||0) * (1 - terrainBrush.strength*0.15*wgt);
          paint[idx*3+channel] = (paint[idx*3+channel]||0) + terrainBrush.strength*0.25*wgt;
          const sum = (paint[idx*3]||0)+(paint[idx*3+1]||0)+(paint[idx*3+2]||0) || 1;
          paint[idx*3]/=sum; paint[idx*3+1]/=sum; paint[idx*3+2]/=sum;
        }
      }
    }
    terrainStroke = { heights, paint };
    // live preview without full state churn
    terrain.applyHeights({ ...t, heights });
    terrain.applyPaint({ ...t, paint });
    if (commitToState) setTerrainData({ ...t, heights, paint });
  }

  ctx.renderer.domElement.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    if ((gizmo as any).dragging) return;
    if (terrainMode !== 'off' && getState().terrain.enabled) {
      if (!pointerGuard.acquire('joint-drag', e.pointerId)) return;
      pushHistory();
      terrainSculpting = true;
      terrainStroke = { heights: [...getState().terrain.heights], paint: [...getState().terrain.paint] };
      if (terrainMode === 'flatten') {
        const t = getState().terrain;
        const rect = ctx.renderer.domElement.getBoundingClientRect();
        pointer.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
        raycaster.setFromCamera(pointer, ctx.camera);
        const hits = raycaster.intersectObject(terrain.mesh, false);
        if (hits.length) {
          const local = terrain.mesh.worldToLocal(hits[0].point.clone());
          const res = Math.max(8, Math.min(128, Math.floor(t.resolution || 64)));
          const w = t.width || 20; const d = t.depth || 20;
          const gx = Math.max(0, Math.min(res, Math.round(((local.x + w/2) / w) * res)));
          const gz = Math.max(0, Math.min(res, Math.round(((local.z + d/2) / d) * res)));
          const heights = t.heights.length === (res+1)*(res+1) ? t.heights : [];
          terrainFlattenTarget = heights[gz*(res+1)+gx] || 0;
        } else {
          terrainFlattenTarget = 0;
        }
      }
      rig.controls.enabled = false;
      ctx.renderer.domElement.setPointerCapture(e.pointerId);
      sculptTerrainAt(e.clientX, e.clientY, false);
      e.preventDefault();
      return;
    }

    const s = getState();
    if (s.tool === 'weight-paint' && s.skin.enabled) {
      if (!pointerGuard.acquire('joint-drag', e.pointerId)) return; // reuse lock to block orbit
      weightPainting = true;
      rig.controls.enabled = false;
      ctx.renderer.domElement.setPointerCapture(e.pointerId);
      const paintAt = (ev: PointerEvent) => {
        const ss = getState();
        if (!ss.skin.selectedBone) return;
        const rect = ctx.renderer.domElement.getBoundingClientRect();
        pointer.set(((ev.clientX - rect.left) / rect.width) * 2 - 1, -((ev.clientY - rect.top) / rect.height) * 2 + 1);
        raycaster.setFromCamera(pointer, ctx.camera);
        const hits = raycaster.intersectObject(activeSkinMesh, false);
        if (!hits.length) return;
        const hit = hits[0];
        const geo = activeSkinMesh.geometry;
        const pos = geo.getAttribute('position') as THREE.BufferAttribute;
        const localHit = activeSkinMesh.worldToLocal(hit.point.clone());
        const radius = ss.skin.brushSize;
        const entries: Array<{ index: number; falloff: number }> = [];
        const v = new THREE.Vector3();
        for (let i = 0; i < pos.count; i++) {
          v.set(pos.getX(i), pos.getY(i), pos.getZ(i));
          const d = v.distanceTo(localHit);
          if (d <= radius) {
            const t = 1 - (d / Math.max(radius, 0.0001));
            entries.push({ index: i, falloff: t * t }); // smooth falloff
          }
        }
        // mirror X: paint symmetric vertices by position
        if (ss.skin.mirrorX && entries.length) {
          const mirrorEntries: Array<{ index: number; falloff: number }> = [];
          for (const e0 of entries) {
            v.set(pos.getX(e0.index), pos.getY(e0.index), pos.getZ(e0.index));
            const targetX = -v.x;
            // find nearest vertex to mirrored position
            let best = -1; let bestD = 1e9;
            for (let j = 0; j < pos.count; j++) {
              const dx = pos.getX(j) - targetX;
              const dy = pos.getY(j) - v.y;
              const dz = pos.getZ(j) - v.z;
              const dd = dx*dx + dy*dy + dz*dz;
              if (dd < bestD) { bestD = dd; best = j; }
            }
            if (best >= 0 && bestD < 0.01) mirrorEntries.push({ index: best, falloff: e0.falloff });
          }
          for (const m of mirrorEntries) if (!entries.find(x => x.index === m.index)) entries.push(m);
        }
        if (entries.length) {
          paintSkinWeightFalloff(ss.skin.selectedBone, entries, ss.skin.brushStrength, ss.skin.mode);
          skinWeightsApplied = false;
          const st = getState();
          applyWeightHeatmap(activeSkinMesh, ss.skin.selectedBone, st.skin.weights);
          // report nearest vertex weights
          const nearest = entries.reduce((a,b)=> a.falloff>b.falloff?a:b).index;
          const weightsAt: string[] = [];
          for (const [bone, arr] of Object.entries(st.skin.weights || {})) {
            const w = (arr as number[])[nearest] || 0;
            if (w > 0.001) weightsAt.push(`${bone}:${w.toFixed(2)}`);
          }
          const weightsMap: Record<string, number> = {};
          for (const [bone, arr] of Object.entries(st.skin.weights || {})) { const w = (arr as number[])[nearest] || 0; if (w > 0.0001) weightsMap[bone] = w; }
          (window as any).__lastSkinVertex = { index: nearest, weights: weightsMap };
          window.dispatchEvent(new CustomEvent('studio:skin-vertex', { detail: { text: `Vertex ${nearest} weights: ${weightsAt.join(' ') || '(none)'}` } }));
        }
      };
      paintAt(e);
      (ctx.renderer.domElement as any).__weightPaintAt = paintAt;
      e.preventDefault();
      return;
    }
    if (s.tool === 'paint') {
      const hit = getPointerUv(e);
      if (!hit) return;
      // select the painted part for clarity
      if (getState().selectedJoint !== hit.joint) setSelectedJoint(hit.joint);
      if (pendingSticker) {
        addPaintSticker(hit.joint, { text: stickerText.value.trim() || '?', x: hit.uv.x, y: hit.uv.y, size: Number(stickerSize.value) / 512, rotation: 0 });
        pendingSticker = false;
        paintStatus.textContent = `Sticker placed on ${hit.joint}.`;
        return;
      }
      if (!pointerGuard.acquire('joint-drag', e.pointerId)) return; // reuse lock to block orbit
      painting = true;
      activePaintJoint = hit.joint;
      currentStroke = { points: [[hit.uv.x, hit.uv.y]], color: paintColor.value, size: Number(paintSize.value) / 512 };
      rig.controls.enabled = false;
      ctx.renderer.domElement.setPointerCapture(e.pointerId);
      paintStatus.textContent = `Painting ${hit.joint}...`;
      e.preventDefault();
      return;
    }

    const rect = ctx.renderer.domElement.getBoundingClientRect();
    pointer.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(pointer, ctx.camera);
    const propHits = raycaster.intersectObjects(Array.from(propObjects.values()), false);
    if (propHits.length) {
      const id = (propHits[0].object as any).userData?.propId;
      if (id) { setSelectedProp(id); e.stopPropagation(); }
    }
  });

  ctx.renderer.domElement.addEventListener('pointermove', (e) => {
    if (terrainSculpting && pointerGuard.activePointerId === e.pointerId) { sculptTerrainAt(e.clientX, e.clientY, false); return; }
    if (weightPainting && pointerGuard.activePointerId === e.pointerId) {
      const fn = (ctx.renderer.domElement as any).__weightPaintAt;
      if (fn) fn(e);
      return;
    }
    if (!painting || !currentStroke || !activePaintJoint) return;
    if (pointerGuard.activePointerId !== e.pointerId) return;
    const hit = getPointerUv(e);
    if (!hit || hit.joint !== activePaintJoint) return;
    const last = currentStroke.points[currentStroke.points.length - 1];
    const dx = hit.uv.x - last[0];
    const dy = hit.uv.y - last[1];
    if (dx*dx + dy*dy < 0.00001) return;
    currentStroke.points.push([hit.uv.x, hit.uv.y]);
    // live preview by repainting with temp stroke
    const part = getPartPaint(activePaintJoint);
    paintSystem.repaint(activePaintJoint, { strokes: [...(part.strokes||[]), currentStroke], stickers: part.stickers || [] });
  });

  const finishPaint = (e: PointerEvent) => {
    if (terrainSculpting && pointerGuard.activePointerId === e.pointerId) {
      terrainSculpting = false;
      if (terrainStroke) setTerrainData({ ...getState().terrain, heights: terrainStroke.heights, paint: terrainStroke.paint });
      terrainStroke = null;
      lastFoliageSig = ''; // allow foliage to re-sit if desired later
      lastShoreSig = '';
      syncFoliage();
      rig.controls.enabled = true;
      pointerGuard.release(e.pointerId);
      toast('Terrain updated');
      return;
    }
    if (weightPainting && pointerGuard.activePointerId === e.pointerId) {
      weightPainting = false;
      (ctx.renderer.domElement as any).__weightPaintAt = null;
      rig.controls.enabled = getState().tool !== 'paint';
      pointerGuard.release(e.pointerId);
      toast('Weight paint stroke applied');
      return;
    }
    if (!painting || pointerGuard.activePointerId !== e.pointerId) return;
    if (currentStroke && activePaintJoint && currentStroke.points.length > 0) {
      addPaintStroke(activePaintJoint, currentStroke);
      paintStatus.textContent = `Painted ${activePaintJoint}.`;
    }
    painting = false;
    currentStroke = null;
    activePaintJoint = null;
    rig.controls.enabled = true;
    pointerGuard.release(e.pointerId);
  };
  ctx.renderer.domElement.addEventListener('pointerup', finishPaint);
  ctx.renderer.domElement.addEventListener('pointercancel', finishPaint);
  pointerGuard.onChange((lock) => {
    if (lock !== 'joint-drag' && painting) {
      painting = false;
      currentStroke = null;
      activePaintJoint = null;
      rig.controls.enabled = getState().tool !== 'paint';
    }
    if (lock !== 'joint-drag' && weightPainting) {
      weightPainting = false;
      (ctx.renderer.domElement as any).__weightPaintAt = null;
      rig.controls.enabled = getState().tool !== 'paint';
    }
  });

  // Top bar
  const topbar = document.createElement('div');
  topbar.className = 'panel studio-topbar';
  topbar.innerHTML = `
    <div class="topbar-left">
      <a class="brand-link" href="/">3D STUDIO</a>
      <div class="topbar-project">
        <span class="muted small" data-top-project>Untitled Figure</span>
        <span class="pill" data-top-state></span>
      </div>
      <button class="ghost icon-btn" data-action="toggle-help" title="Info / help">i</button>
    </div>
    <div class="topbar-right">
      <div class="toolbar-group" aria-label="Project">
        <span class="toolbar-label">Project</span>
        <button class="ghost small" data-action="projects" title="Open projects">Projects</button>
        <button class="ghost small" data-action="undo" title="Undo (Ctrl+Z)">Undo</button>
        <button class="ghost small" data-action="redo" title="Redo (Ctrl+Y)">Redo</button>
        <button class="primary small" data-action="save" title="Save project">Save</button>
      </div>
      <div class="toolbar-group" aria-label="Tools">
        <span class="toolbar-label">Tools</span>
        <button class="ghost small" data-action="tool-translate" title="Move selected prop (G)">Move</button>
        <button class="ghost small" data-action="tool-rotate" title="Rotate selected prop (R)">Rotate</button>
        <button class="ghost small" data-action="tool-scale" title="Scale selected prop (S)">Scale</button>
        <button class="ghost small" data-action="tool-paint" title="Paint/sticker on body part">Paint</button>
        <button class="ghost small" data-action="reset-camera" title="Reset camera">Reset Cam</button>
        <button class="ghost small" data-action="fit" title="Frame selection/figure">Frame</button>
        <button class="ghost small" data-action="bake-pose" title="Bake current visual pose (including IK constraints) into a keyframe">Bake Pose</button>
      </div>
      <details class="toolbar-more">
        <summary class="btn ghost small">Panels</summary>
        <div class="toolbar-more-menu">
          <button class="ghost small" data-action="reset-layout" title="Reset panel layout">Reset Layout (Focus)</button>
          <button class="ghost small" data-action="layout-animate" title="Animation workspace layout">Layout: Animate</button>
          <button class="ghost small" data-action="layout-scene" title="Scene/world workspace layout">Layout: Scene</button>
          <button class="ghost small" data-action="toggle-safe-frames" title="Show/hide safe frame overlay (export aspect guides)">Safe Frames</button>
          <button class="ghost small" data-action="toggle-scene" title="Scene panel (environment, terrain, water, props, constraints)">Scene</button>
          <button class="ghost small" data-action="toggle-hierarchy" title="Hierarchy panel">Hierarchy</button>
          <button class="ghost small" data-action="toggle-inspector" title="Inspector panel">Inspector</button>
          <button class="ghost small" data-action="toggle-timeline" title="Timeline panel">Timeline</button>
          <button class="ghost small" data-action="toggle-graph" title="Graph/curve editor panel">Graph</button>
          <button class="ghost small" data-action="toggle-nla" title="NLA editor">NLA</button>
          <button class="ghost small" data-action="toggle-physics" title="Physics">Physics</button>
          <button class="ghost small" data-action="toggle-plugins" title="Plugins">Plugins</button>
          <button class="ghost small" data-action="toggle-collab" title="Collaboration">Collab</button>
          <button class="ghost small" data-action="toggle-skin" title="Skin/Weight paint">Skin</button>
          <button class="ghost small" data-action="toggle-mat" title="PBR material">Material</button>
          <button class="ghost small" data-action="toggle-cam" title="Camera/shots timeline">Cam Timeline</button>
          <button class="ghost small" data-action="toggle-story" title="Story notes, markers and subtitles">Story</button>
          <button class="ghost small" data-action="toggle-morph" title="Morph targets and facial presets">Morph</button>
        </div>
      </details>
      <details class="toolbar-more">
        <summary class="btn ghost small">Export</summary>
        <div class="toolbar-more-menu">
          <button class="ghost small" data-action="toggle-export-settings" title="Export settings">Export Settings</button>
          <button class="ghost small" data-action="cam-key" title="Add camera keyframe at current time">Cam Key</button>
          <button class="ghost small" data-action="add-shot" title="Save current camera/time as shot">Shot+</button>
          <button class="ghost small" data-action="export-png" title="Export PNG">PNG</button>
          <button class="ghost small" data-action="export-seq" title="Export PNG sequence (deterministic frames)">PNG Sequence</button>
          <button class="ghost small" data-action="export-glb" title="Export GLB">GLB</button>
          <button class="ghost small" data-action="export-webm" title="Export video (MP4 when supported, else WebM)">Video (Realtime)</button>
          <button class="ghost small" data-action="export-mp4" title="Frame-accurate MP4 export (WebCodecs)">MP4 (Frame-Accurate)</button>
          <button class="ghost small danger-text" data-action="export-cancel" title="Cancel active export" style="display:none;">Cancel Export</button>
          <label class="btn ghost small file-btn" title="Import GLB as prop">Import GLB<input type="file" accept=".glb,.gltf,model/gltf-binary,model/gltf+json" data-import-glb hidden /></label>
          <label class="btn ghost small file-btn" title="Import audio track">Import Audio<input type="file" accept="audio/*" data-import-audio hidden /></label>
        </div>
      </details>
      <div class="toolbar-group toolbar-account">
        <span class="muted small topbar-user" data-top-user title="${(currentUser?.email || '').replace(/"/g,'&quot;')}">${(currentUser?.fullName || currentUser?.email || 'Account').slice(0, 24)}</span>
        <button class="ghost small" data-action="toggle-profile" title="Profile / account">Profile</button>
      </div>
    </div>`;
  overlay.appendChild(topbar);
  topbar.querySelectorAll<HTMLDetailsElement>('details.toolbar-more').forEach((d) => {
    d.addEventListener('click', (e) => {
      const t = e.target as HTMLElement;
      if (t.closest('summary')) return;
      if (t.closest('[data-action]') || t.closest('label.file-btn')) d.open = false;
    });
  });
  const onDocumentClick = (e: MouseEvent) => {
    const t = e.target as Node;
    topbar.querySelectorAll<HTMLDetailsElement>('details.toolbar-more[open]').forEach((d) => { if (!d.contains(t)) d.open = false; });
  };
  document.addEventListener('click', onDocumentClick);

  // Compact info/help panel (reduces need for many labeled buttons)
  const helpPanel = document.createElement('div');
  helpPanel.className = 'panel help-panel';
  helpPanel.style.display = 'none';
  helpPanel.innerHTML = `
    <header data-handle><span>Quick Guide</span><span class="panel-sub">i</span></header>
    <div class="body">
      <ul class="help-list">
        <li><b>Move/Rot/Scale</b>: select a prop, then use gizmo (G/R/S).</li>
        <li><b>Paint</b>: paint/sticker on figure body parts.</li>
        <li><b>Hier/Insp/Time</b>: toggle core panels.</li>
        <li><b>NLA</b>: clips/strips/tracks, blend, bake.</li>
        <li><b>Phys</b>: rigid bodies, gravity, constraints, bake.</li>
        <li><b>Skin</b>: skinned mesh, weight paint, bind/retarget.</li>
        <li><b>Mat</b>: PBR maps, UV transform, presets.</li>
        <li><b>CamTL</b>: camera keys, shots, roll/shake.</li>
        <li><b>Story</b>: scene/shot notes, beat markers, subtitle cues.</li>
        <li><b>Morph</b>: morph channels, facial presets, keyed expressions.</li>
        <li><b>Scene</b>: render aspect, safe frames, color grade/LUT/vignette.</li>
        <li><b>Plug/Collab</b>: plugins and live scene sync.</li>
        <li><b>Shortcuts</b>: Ctrl+Z/Y undo/redo, Space play (timeline).</li>
      </ul>
    </div>`;
  overlay.appendChild(helpPanel);
  makePanelDraggable(helpPanel, helpPanel.querySelector<HTMLElement>('[data-handle]')!);
  topbar.querySelector('[data-action="toggle-help"]')?.addEventListener('click', () => {
    helpPanel.style.display = helpPanel.style.display === 'none' ? '' : 'none';
  });

  const profilePanel = document.createElement('div');
  profilePanel.className = 'panel profile-panel';
  profilePanel.style.cssText = 'top:68px;left:240px;width:280px;display:none;z-index:40;';
  profilePanel.innerHTML = `
    <header data-handle><span>Profile</span><span class="panel-sub">Account</span></header>
    <div class="body" style="display:flex;flex-direction:column;gap:8px;">
      <div class="muted small">Signed in as</div>
      <div style="font-size:13px;font-weight:600;" data-profile-name>${currentUser?.fullName || 'User'}</div>
      <div class="muted small" data-profile-email>${currentUser?.email || ''}</div>
      <hr class="sep" />
      <div class="controls wrap">
        <button class="ghost small" data-profile-logout>Logout</button>
      </div>
    </div>`;
  overlay.appendChild(profilePanel);
  makePanelDraggable(profilePanel, profilePanel.querySelector<HTMLElement>('[data-handle]')!);
  topbar.querySelector('[data-action="toggle-profile"]')?.addEventListener('click', () => {
    profilePanel.style.display = profilePanel.style.display === 'none' ? '' : 'none';
  });
  profilePanel.querySelector('[data-profile-logout]')?.addEventListener('click', async () => {
    try { await logout(); } catch { /* ignore */ }
    window.location.href = '/login.html';
  });

  // Paint panel (simple, toggled by paint mode)
  const paintPanel = document.createElement('div');
  paintPanel.className = 'panel paint-panel';
  paintPanel.style.cssText = 'top:72px;right:370px;width:240px;display:none;max-height:calc(100vh - 260px);overflow:auto;';
  paintPanel.innerHTML = `
    <header data-handle><span>Paint / Stickers</span><span class="panel-sub">Selected part</span></header>
    <div class="body">
      <div style="display:flex;align-items:center;gap:6px;margin-bottom:8px;"><span class="muted small">Paint</span><span class="tip" data-tip="Select a body part, then paint on it. Strokes and stickers stay editable.">i</span></div>
      <div class="field"><label>Brush color</label><input type="color" data-paint-color value="#ff4d6d" /></div>
      <div class="field"><label>Brush size</label><input type="range" min="1" max="40" value="8" data-paint-size /></div>
      <div class="controls wrap" style="margin-bottom:8px;">
        <button class="ghost small" data-paint-undo>Undo stroke</button>
        <button class="ghost small danger-text" data-paint-clear>Clear part</button>
      </div>
      <hr class="sep" />
      <div class="field"><label>Sticker text / emoji</label><input type="text" data-sticker-text placeholder="? or hello" maxlength="12" /></div>
      <div class="field"><label>Sticker size</label><input type="range" min="8" max="80" value="28" data-sticker-size /></div>
      <div class="controls wrap" style="margin-bottom:8px;">
        <button class="ghost small" data-sticker-place>Place at click</button>
      </div>
      <div class="muted small" data-paint-status></div>
      <div style="margin-top:8px;"><span class="tip" data-tip="Click mesh to paint. 'Place at click' arms one sticker placement on next click.">i</span></div>
    </div>`;
  overlay.appendChild(paintPanel);
  const paintColor = paintPanel.querySelector<HTMLInputElement>('[data-paint-color]')!;
  const paintSize = paintPanel.querySelector<HTMLInputElement>('[data-paint-size]')!;
  const stickerText = paintPanel.querySelector<HTMLInputElement>('[data-sticker-text]')!;
  const stickerSize = paintPanel.querySelector<HTMLInputElement>('[data-sticker-size]')!;
  const paintStatus = paintPanel.querySelector<HTMLElement>('[data-paint-status]')!;
  let pendingSticker = false;
  let exporting = false;
  let exportCancelRequested = false;
  let suppressLoop = false;
  const exportCancelBtn = topbar.querySelector<HTMLButtonElement>('[data-action="export-cancel"]');
  const setExportingUi = (on: boolean) => {
    exporting = on;
    if (exportCancelBtn) exportCancelBtn.style.display = on ? '' : 'none';
    if (!on) { exportCancelRequested = false; suppressLoop = false; }
  };
  exportCancelBtn?.addEventListener('click', () => {
    if (!exporting) return;
    exportCancelRequested = true;
    toast('Cancel requestedâ€¦', 'info');
  });
  paintPanel.querySelector('[data-paint-undo]')?.addEventListener('click', () => {
    const j = getState().selectedJoint; if (!j) return toast('Select a body part first');
    if (!undoLastPaintStroke(j)) toast('No stroke to undo');
  });
  paintPanel.querySelector('[data-paint-clear]')?.addEventListener('click', () => {
    const j = getState().selectedJoint; if (!j) return toast('Select a body part first');
    clearPartPaint(j); toast('Paint cleared for part');
  });
  paintPanel.querySelector('[data-sticker-place]')?.addEventListener('click', () => {
    if (!stickerText.value.trim()) return toast('Enter sticker text/emoji first', 'error');
    pendingSticker = true; paintStatus.textContent = 'Sticker armed: click on the selected part to place it.';
  });

  const exportPanel = document.createElement('div');
  exportPanel.className = 'panel export-panel';
  exportPanel.style.cssText = 'top:68px;right:350px;width:300px;display:none;z-index:35;';
  exportPanel.innerHTML = `
    <header data-handle><span>Export Settings</span><span class="panel-sub">Output</span></header>
    <div class="body">
      <div class="axis-grid" style="margin-bottom:8px;"><label>Aspect</label>
        <select data-exp-aspect><option value="free">Free (viewport)</option><option value="16:9">16:9</option><option value="4:3">4:3</option><option value="1:1">1:1</option><option value="2.39:1">2.39:1</option></select>
      </div>
      <div class="axis-grid" style="margin-bottom:8px;"><label>Size preset</label>
        <select data-exp-preset><option value="viewport">Viewport</option><option value="720p">720p</option><option value="1080p">1080p</option><option value="1440p">1440p</option><option value="custom">Custom</option></select>
      </div>
      <div class="axis-grid" style="margin-bottom:8px;"><label>W x H</label><input type="number" min="64" max="4096" step="1" data-exp-w /><input type="number" min="64" max="4096" step="1" data-exp-h /></div>
      <div class="axis-grid" style="margin-bottom:8px;"><label>FPS</label><input type="number" min="1" max="60" step="1" data-exp-fps /><span class="muted small">Seq/MP4</span></div>
      <label class="inline" style="margin-bottom:8px;"><input type="checkbox" data-exp-safe /> Safe frames overlay</label>
      <div style="margin-top:8px;border-top:1px solid #26304a;padding-top:8px;">
        <div class="muted small" style="margin-bottom:6px;">Motion blur (export only)</div>
        <label class="inline" style="margin-bottom:8px;"><input type="checkbox" data-exp-mb /> Enable motion blur</label>
        <div class="axis-grid" style="margin-bottom:8px;"><label>Samples</label><select data-exp-mb-samples><option value="4">4</option><option value="8">8</option><option value="16">16</option></select></div>
        <div class="axis-grid" style="margin-bottom:8px;"><label>Shutter</label><input type="number" min="1" max="360" step="1" data-exp-mb-shutter /><span class="muted small">deg</span></div>
      </div>
      <div class="muted small" style="margin-bottom:8px;" data-exp-estimate>Estimated time: --</div>
      <div class="muted small" style="margin-bottom:8px;">PNG Sequence + MP4 use the timeline range. MP4 audio mux is best-effort (browser codec support). Motion blur uses temporal accumulation (float/half-float fallback).</div>
      <div class="controls wrap">
        <button class="ghost small" data-exp-png>PNG</button>
        <button class="ghost small" data-exp-seq>Sequence</button>
        <button class="ghost small" data-exp-mp4>MP4</button>
      </div>
    </div>`;
  overlay.appendChild(exportPanel);
  makePanelDraggable(exportPanel, exportPanel.querySelector<HTMLElement>('[data-handle]')!);
  const expAspect = exportPanel.querySelector<HTMLSelectElement>('[data-exp-aspect]')!;
  const expPreset = exportPanel.querySelector<HTMLSelectElement>('[data-exp-preset]')!;
  const expW = exportPanel.querySelector<HTMLInputElement>('[data-exp-w]')!;
  const expH = exportPanel.querySelector<HTMLInputElement>('[data-exp-h]')!;
  const expFps = exportPanel.querySelector<HTMLInputElement>('[data-exp-fps]')!;
  const expSafe = exportPanel.querySelector<HTMLInputElement>('[data-exp-safe]')!;
  const expMb = exportPanel.querySelector<HTMLInputElement>('[data-exp-mb]')!;
  const expMbSamples = exportPanel.querySelector<HTMLSelectElement>('[data-exp-mb-samples]')!;
  const expMbShutter = exportPanel.querySelector<HTMLInputElement>('[data-exp-mb-shutter]')!;
  const expEstimate = exportPanel.querySelector<HTMLElement>('[data-exp-estimate]')!;
  const applyExpPreset = (preset: string) => {
    const aspect = getState().settings.renderAspect || '16:9';
    const ratio = aspect === '4:3' ? 4/3 : aspect === '1:1' ? 1 : aspect === '2.39:1' ? 2.39 : 16/9;
    const h = preset === '720p' ? 720 : preset === '1080p' ? 1080 : preset === '1440p' ? 1440 : (getState().settings.exportHeight ?? 1080);
    const w = Math.round(h * ratio);
    setState({ settings: { ...getState().settings, exportPreset: preset as any, exportWidth: preset === 'custom' ? (Number(expW.value)||1920) : w, exportHeight: preset === 'custom' ? (Number(expH.value)||1080) : h }, dirty: true });
  };
  expAspect.addEventListener('change', () => { setState({ settings: { ...getState().settings, renderAspect: expAspect.value as any }, dirty: true }); syncGuides(); });
  expPreset.addEventListener('change', () => applyExpPreset(expPreset.value));
  expW.addEventListener('input', () => setState({ settings: { ...getState().settings, exportPreset:'custom', exportWidth: Math.max(64, Math.min(4096, Number(expW.value)||1920)) }, dirty: true }));
  expH.addEventListener('input', () => setState({ settings: { ...getState().settings, exportPreset:'custom', exportHeight: Math.max(64, Math.min(4096, Number(expH.value)||1080)) }, dirty: true }));
  expFps.addEventListener('input', () => setState({ settings: { ...getState().settings, fps: Math.max(1, Math.min(60, Number(expFps.value)||30)) }, dirty: true }));
  expSafe.addEventListener('change', () => { setState({ settings: { ...getState().settings, safeFramesEnabled: expSafe.checked }, dirty: true }); syncGuides(); });
  expMb.addEventListener('change', () => { setState({ settings: { ...getState().settings, motionBlur: { ...getState().settings.motionBlur, enabled: expMb.checked } }, dirty: true }); });
  expMbSamples.addEventListener('change', () => { const v = Number(expMbSamples.value); const samples = (v === 4 || v === 16 ? v : 8) as 4|8|16; setState({ settings: { ...getState().settings, motionBlur: { ...getState().settings.motionBlur, samples } }, dirty: true }); });
  expMbShutter.addEventListener('change', () => { setState({ settings: { ...getState().settings, motionBlur: { ...getState().settings.motionBlur, shutter: Math.max(1, Math.min(360, Number(expMbShutter.value) || 180)) } }, dirty: true }); });
  exportPanel.querySelector('[data-exp-png]')?.addEventListener('click', () => (topbar.querySelector('[data-action="export-png"]') as HTMLButtonElement | null)?.click());
  exportPanel.querySelector('[data-exp-seq]')?.addEventListener('click', () => (topbar.querySelector('[data-action="export-seq"]') as HTMLButtonElement | null)?.click());
  exportPanel.querySelector('[data-exp-mp4]')?.addEventListener('click', () => (topbar.querySelector('[data-action="export-mp4"]') as HTMLButtonElement | null)?.click());
  function syncExportPanel() {
    const st = getState().settings;
    if (document.activeElement !== expAspect) expAspect.value = st.renderAspect || '16:9';
    if (document.activeElement !== expPreset) expPreset.value = st.exportPreset || 'viewport';
    if (document.activeElement !== expW) expW.value = String(st.exportWidth ?? 1920);
    if (document.activeElement !== expH) expH.value = String(st.exportHeight ?? 1080);
    if (document.activeElement !== expFps) expFps.value = String(st.fps ?? 30);
    expSafe.checked = !!st.safeFramesEnabled;
    expMb.checked = !!st.motionBlur?.enabled;
    if (document.activeElement !== expMbSamples) expMbSamples.value = String(st.motionBlur?.samples ?? 8);
    if (document.activeElement !== expMbShutter) expMbShutter.value = String(st.motionBlur?.shutter ?? 180);
    const rangeStart = Math.max(0, Math.min(getState().rangeStart ?? 0, getState().duration));
    const rangeEnd = Math.max(rangeStart, Math.min(getState().rangeEnd ?? getState().duration, getState().duration));
    const frames = Math.max(1, Math.round((rangeEnd - rangeStart) * Math.max(1, st.fps || 30)));
    const mbMul = st.motionBlur?.enabled ? (st.motionBlur.samples || 8) : 1;
    expEstimate.textContent = `Estimated time: render 1 frame to measure (~${frames} frames x ${mbMul} sample${mbMul === 1 ? '' : 's'})`;
  };

  const updateTimeline = mountTimelineBar(overlay, { getWaveform: () => audioWaveform });
  const updateInspector = mountInspectorPanel(overlay);
  const projectsPanel = mountProjectsPanel(overlay);
  const updateHierarchy = mountHierarchyPanel(overlay);
  const updateScenePanel = mountScenePanel(overlay);
  const updateGraph = mountGraphPanel(overlay);
  const nlaPanel = mountNlaPanel(overlay);
  const physicsPanel = mountPhysicsPanel(overlay);
  const pluginPanel = mountPluginPanel(overlay);
  const collabPanel = mountCollabPanel(overlay);
  const updateNodeGraph = mountNodeGraphPanel(overlay);
  const weightPaintPanel = mountWeightPaintPanel(overlay);
  const materialPanel = mountMaterialPanel(overlay);
  const cameraTimelinePanel = mountCameraTimelinePanel(overlay);
  const storyPanel = mountStoryPanel(overlay);
  const updateStoryCue = mountStoryCue(overlay);

  // Skinned figure (bound mesh) - optional overlay driven by skin.enabled
  const skinned = buildSkinnedFigure(getState().settings.figure.color);
  skinned.root.visible = false;
  ctx.scene.add(skinned.root);
  let skinWeightsApplied = false;
  let activeSkinMesh: THREE.SkinnedMesh = skinned.mesh;
  let activeSkinSource: 'figure' | 'model' = 'figure';

  function collectMorphMeshes(): THREE.Mesh[] {
    const meshes: THREE.Mesh[] = [];
    if ((activeSkinMesh as any)?.morphTargetDictionary) meshes.push(activeSkinMesh);
    const selectedId = getState().selectedPropId;
    propObjects.forEach((obj, id) => {
      if (selectedId && id !== selectedId) return;
      obj.traverse((node: any) => { if (node.isMesh && node.morphTargetDictionary) meshes.push(node as THREE.Mesh); });
    });
    return meshes;
  }
  function listMorphTargets(): string[] {
    const names = new Set<string>();
    collectMorphMeshes().forEach((mesh) => Object.keys((mesh as any).morphTargetDictionary || {}).forEach((name) => names.add(name)));
    return [...names];
  }
  const VISEME_TERMS: Record<string, string[]> = {
    rest: [],
    aa: ['aa','ah','jawopen','mouthopen','viseme_aa'],
    ee: ['ee','ih','smile','mouthsmile','viseme_e'],
    ih: ['ih','ee','viseme_i'],
    oh: ['oh','o','mouthfunnel','viseme_o'],
    ou: ['ou','u','oh','mouthpucker','viseme_u'],
    m: ['m','bmp','mouthclose','mouthpress','viseme_m'],
    fv: ['fv','mouthrolllower','mouthfunnel','viseme_f'],
    l: ['l','th','mouthstretch','viseme_l'],
  };
  function applyLipSyncOverlay(values: Record<string, number>, names: string[], time: number) {
    const stateNow = getState();
    const cues = (stateNow.story.lipsync || []).slice().sort((a,b)=>a.time-b.time);
    if (!cues.length) return;
    const cue = [...cues].reverse().find((c) => time >= c.time && time <= c.time + Math.max(0.05, c.hold || 0.15));
    if (!cue) return;
    const hold = Math.max(0.05, cue.hold || 0.15);
    const t = (time - cue.time) / hold;
    const env = t < 0.2 ? t / 0.2 : t > 0.8 ? (1 - t) / 0.2 : 1;
    const intensity = Math.max(0, Math.min(1, (cue.intensity ?? 1) * Math.max(0, Math.min(1, env))));
    const mapped = stateNow.morph?.visemeMap?.[cue.viseme];
    // dampen other mouth-ish targets slightly
    for (const n of names) {
      const lower = n.toLowerCase();
      if (lower.includes('jaw') || lower.includes('mouth') || lower.includes('viseme')) values[n] = (values[n] || 0) * (1 - intensity * 0.7);
    }
    if (mapped && names.includes(mapped)) {
      values[mapped] = Math.max(values[mapped] || 0, intensity);
      return;
    }
    const terms = VISEME_TERMS[cue.viseme] || [];
    for (const term of terms) {
      const match = names.find((n) => n.toLowerCase().includes(term));
      if (match) values[match] = Math.max(values[match] || 0, intensity);
    }
  }

  function syncMorphTargets() {
    const s = getState();
    const values = sampleMorphAt(s.currentTime);
    const allNames = listMorphTargets();
    if (s.morph.enabled) applyLipSyncOverlay(values, allNames, s.currentTime);
    collectMorphMeshes().forEach((mesh) => {
      const dict = (mesh as any).morphTargetDictionary as Record<string, number> | undefined;
      const influences = (mesh as any).morphTargetInfluences as number[] | undefined;
      if (!dict || !influences) return;
      Object.entries(dict).forEach(([name, index]) => {
        if (!s.morph.enabled) influences[index] = 0;
        else if (name in values) influences[index] = values[name];
      });
    });
  }
  const morphPanel = mountMorphPanel(overlay, listMorphTargets);
  makePanelDraggable(paintPanel, paintPanel.querySelector<HTMLElement>('[data-handle]')!);

  const timelinePanel = overlay.querySelector<HTMLElement>('.timeline');
  const inspectorPanel = overlay.querySelector<HTMLElement>('.inspector');
  const hierarchyPanel = overlay.querySelector<HTMLElement>('.hierarchy-panel');
  const scenePanel = overlay.querySelector<HTMLElement>('.scene-panel');

  // Render-aspect and title/action safe-frame guides (DOM overlay, not baked into exports).
  const ASPECT_RATIOS: Record<string, number | null> = { free: null, '16:9': 16 / 9, '4:3': 4 / 3, '1:1': 1, '2.39:1': 2.39 };
  const guides = document.createElement('div');
  guides.style.cssText = 'position:absolute;inset:0;pointer-events:none;z-index:4;display:none;';
  guides.innerHTML = `
    <div data-aspect-frame style="position:absolute;border:1px solid rgba(122,171,255,.75);box-shadow:0 0 0 9999px rgba(0,0,0,.42);display:none;"></div>
    <div data-safe-title style="position:absolute;border:1px dashed rgba(255,255,255,.45);display:none;"></div>
    <div data-safe-action style="position:absolute;border:1px dashed rgba(255,92,128,.6);display:none;"></div>
    <div data-guide-label style="position:absolute;left:50%;top:8px;transform:translateX(-50%);padding:3px 8px;border-radius:4px;background:rgba(5,8,14,.72);color:#dfe6ff;font:10px/1.4 ui-monospace,monospace;letter-spacing:.04em;white-space:nowrap;"></div>`;
  container.appendChild(guides);
  const aspectFrame = guides.querySelector<HTMLElement>('[data-aspect-frame]')!;
  const safeTitle = guides.querySelector<HTMLElement>('[data-safe-title]')!;
  const safeAction = guides.querySelector<HTMLElement>('[data-safe-action]')!;
  const guideLabel = guides.querySelector<HTMLElement>('[data-guide-label]')!;
  function placeGuide(el: HTMLElement, x: number, y: number, w: number, h: number, show: boolean) {
    el.style.display = show ? '' : 'none';
    el.style.left = `${Math.round(x)}px`;
    el.style.top = `${Math.round(y)}px`;
    el.style.width = `${Math.round(w)}px`;
    el.style.height = `${Math.round(h)}px`;
  }
  function syncGuides() {
    const s = getState().settings;
    const ratio = ASPECT_RATIOS[s.renderAspect || 'free'] ?? null;
    const safeOn = !!s.safeFramesEnabled;
    // Only show viewport frame overlay when explicitly enabled; renderAspect still applies to exports.
    if (!safeOn) { guides.style.display = 'none'; return; }
    guides.style.display = '';
    const vw = container.clientWidth || window.innerWidth;
    const vh = container.clientHeight || window.innerHeight;
    let x = 0, y = 0, w = vw, h = vh;
    if (ratio != null) {
      if (vw / vh > ratio) { h = vh; w = vh * ratio; x = (vw - w) / 2; }
      else { w = vw; h = vw / ratio; y = (vh - h) / 2; }
    }
    placeGuide(aspectFrame, x, y, w, h, ratio != null);
    const inner = (scale: number) => ({ x: x + w * (1 - scale) / 2, y: y + h * (1 - scale) / 2, w: w * scale, h: h * scale });
    const title = inner(0.9);
    const action = inner(0.8);
    placeGuide(safeTitle, title.x, title.y, title.w, title.h, safeOn);
    placeGuide(safeAction, action.x, action.y, action.w, action.h, safeOn);
    guideLabel.textContent = `${ratio == null ? 'Viewport' : s.renderAspect} - 90% title / 80% action`;
    guideLabel.style.top = `${Math.max(4, y + 6)}px`;
  }
  syncGuides();
  window.addEventListener('resize', syncGuides);

  const rgbeLoader = new RGBELoader();
  const pmrem = new THREE.PMREMGenerator(ctx.renderer);
  pmrem.compileEquirectangularShader();
  let hdriTex: THREE.Texture | null = null;
  let hdriSrc = '';
  let hdriLoading = false;
  async function syncHdri(s = getState().settings) {
    const env = s.environment;
    ctx.scene.environmentIntensity = (env?.hdriIntensity ?? 1);
    const src = (env?.hdriEnabled && env.hdriDataUrl) ? env.hdriDataUrl : '';
    if (src === hdriSrc) {
      if (!env?.hdriEnabled || !src) {
        ctx.scene.environment = null;
        if (hdriTex && !env?.hdriEnabled) { /* keep cached */ }
        if (!env?.hdriAsBackground) (ctx.scene.background as THREE.Color).set(s.background);
      } else {
        if (hdriTex) ctx.scene.environment = hdriTex;
        if (env.hdriAsBackground && hdriTex) ctx.scene.background = hdriTex;
        else (ctx.scene.background as THREE.Color).set(s.background);
      }
      return;
    }
    hdriSrc = src;
    if (!src) { ctx.scene.environment = null; (ctx.scene.background as THREE.Color).set(s.background); return; }
    if (hdriLoading) return;
    hdriLoading = true;
    try {
      const resolved = await resolveAssetUrl(src);
      if (!resolved) throw new Error('Missing HDRI asset');
      const hdr = await rgbeLoader.loadAsync(resolved);
      const nextTex = pmrem.fromEquirectangular(hdr).texture;
      hdr.dispose();
      if (hdriTex) { hdriTex.dispose(); }
      hdriTex = nextTex;
      const cur = getState().settings.environment;
      if (cur.hdriEnabled && cur.hdriDataUrl) {
        ctx.scene.environment = hdriTex;
        if (cur.hdriAsBackground) ctx.scene.background = hdriTex;
      }
    } catch (err) {
      console.warn('HDRI load failed', err);
      toast('HDRI load failed (use .hdr/.exr data URL or supported HDR).', 'error');
      ctx.scene.environment = null;
    } finally {
      hdriLoading = false;
    }
  }

  const lutLoader = new THREE.TextureLoader();
  let lutTex: THREE.Texture | null = null;
  let lutSrc = '';
  let lutLoading = false;
  let lutKind = 0; // 1 = 1D strip, 2 = 3D cube strip
  let lutSize = 16;
  function applyGradeUniforms(s = getState().settings) {
    if (!gradePass) return;
    const g = s.grade;
    const u = gradePass.uniforms;
    u.brightness.value = g?.brightness ?? 0;
    u.contrast.value = g?.contrast ?? 1;
    u.saturation.value = g?.saturation ?? 1;
    u.temperature.value = g?.temperature ?? 1;
    u.tint.value = g?.tint ?? 1;
    u.vignette.value = g?.vignette ?? 0;
    u.vignetteSoftness.value = g?.vignetteSoftness ?? 0.35;
    u.lutEnabled.value = g?.lutEnabled && lutTex ? 1 : 0;
    u.lutKind.value = lutKind;
    u.lutSize.value = lutSize;
    u.lutTex.value = lutTex;
  }
  async function syncGrade(s = getState().settings) {
    const g = s.grade;
    const src = g?.lutEnabled && g.lutDataUrl ? g.lutDataUrl : '';
    if (src === lutSrc) { applyGradeUniforms(s); return; }
    lutSrc = src;
    if (!src) {
      if (lutTex) lutTex.dispose();
      lutTex = null;
      lutKind = 0;
      applyGradeUniforms(s);
      return;
    }
    if (lutLoading) return;
    lutLoading = true;
    try {
      const resolved = await resolveAssetUrl(src);
      if (!resolved) throw new Error('Missing LUT asset');
      const tex = await lutLoader.loadAsync(resolved);
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.wrapS = THREE.ClampToEdgeWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.colorSpace = THREE.NoColorSpace;
      tex.flipY = false;
      tex.needsUpdate = true;
      const image = tex.image as { width?: number; height?: number } | undefined;
      const w = image?.width || 0;
      const h = image?.height || 0;
      let kind = 0;
      let size = 16;
      if (h <= 2 && w > 1) kind = 1;
      else if (h >= 2 && w >= h * h) { kind = 2; size = h; }
      if (!kind) {
        toast('LUT image must be a 1D strip (Nx1) or 3D cube strip (NÂ²xN).', 'error');
        tex.dispose();
        lutKind = 0;
      } else {
        if (lutTex) lutTex.dispose();
        lutTex = tex;
        lutKind = kind;
        lutSize = size;
      }
      applyGradeUniforms();
    } catch (err) {
      console.warn('LUT load failed', err);
      toast('LUT load failed (use a PNG/JPEG strip image).', 'error');
      lutKind = 0;
      applyGradeUniforms();
    } finally {
      lutLoading = false;
    }
  }

  let adaptiveScale = 1;
  let perfFrames = 0;
  let perfElapsed = 0;
  let perfCooldown = 0;
  let perfToastAt = 0;
  const basePixelRatio = (q: string) => q === 'low' ? 1 : q === 'medium' ? Math.min(window.devicePixelRatio, 1.5) : Math.min(window.devicePixelRatio, 2);
  const effectivePixelRatio = (q: string) => Math.max(0.55, basePixelRatio(q) * adaptiveScale);
  const perfFxDisabled = () => adaptiveScale < 0.7;
  function monitorPerformance(dt: number) {
    const s = getState().settings;
    if (!s.adaptiveQuality || exporting) { perfFrames = 0; perfElapsed = 0; adaptiveScale = 1; return; }
    perfFrames++;
    perfElapsed += Math.max(0, dt);
    if (perfElapsed < 1.5) return;
    const fps = perfFrames / perfElapsed;
    perfFrames = 0;
    perfElapsed = 0;
    perfCooldown = Math.max(0, perfCooldown - 1.5);
    let changed = false;
    if (fps < 42 && perfCooldown <= 0 && adaptiveScale > 0.55) {
      adaptiveScale = Math.max(0.55, adaptiveScale - 0.15);
      perfCooldown = 4.5;
      changed = true;
      const now = performance.now();
      if (now - perfToastAt > 8000) {
        perfToastAt = now;
        toast(`Adaptive quality lowered render scale to ${Math.round(adaptiveScale * 100)}% (${fps.toFixed(0)} FPS)`, 'info');
      }
    } else if (fps > 58 && adaptiveScale < 1) {
      adaptiveScale = Math.min(1, adaptiveScale + 0.05);
      changed = true;
    }
    if (changed) applySettingsToScene();
  }

  function applySettingsToScene() {
    const s = getState().settings;
    const env = s.environment;
    if (!(env?.hdriEnabled && env.hdriAsBackground && ctx.scene.environment)) {
      (ctx.scene.background as THREE.Color).set(s.background);
    }
    applyFigureMaterial(figure.root, s.figure);
    // apply figure PBR maps to block figure meshes
    figure.root.traverse((obj: any) => {
      if (!obj.isMesh || !obj.material) return;
      const mat = obj.material as THREE.MeshStandardMaterial;
      const f: any = s.figure;
      const base = f.baseMap ? getTex(f.baseMap) : null;
      const normal = f.normalMap ? getTex(f.normalMap) : null;
      const rough = f.roughnessMap ? getTex(f.roughnessMap) : null;
      const metal = f.metalnessMap ? getTex(f.metalnessMap) : null;
      const emissive = f.emissiveMap ? getTex(f.emissiveMap) : null;
      const ao = f.aoMap ? getTex(f.aoMap) : null;
      mat.map = base; if (base) base.colorSpace = THREE.SRGBColorSpace;
      mat.normalMap = normal;
      mat.roughnessMap = rough;
      mat.metalnessMap = metal;
      mat.emissiveMap = emissive; if (emissive) emissive.colorSpace = THREE.SRGBColorSpace;
      mat.aoMap = ao;
      mat.emissive.set(f.emissive || '#000000');
      mat.emissiveIntensity = f.emissiveIntensity ?? 0;
      mat.opacity = f.opacity ?? 1;
      mat.transparent = (f.opacity ?? 1) < 1;
      mat.wireframe = !!f.wireframe;
      const maps = [mat.map, mat.normalMap, mat.roughnessMap, mat.metalnessMap, mat.emissiveMap, mat.aoMap].filter(Boolean) as THREE.Texture[];
      const sx = f.uvScale?.[0] ?? 1, sy = f.uvScale?.[1] ?? 1;
      const ox = f.uvOffset?.[0] ?? 0, oy = f.uvOffset?.[1] ?? 0;
      const rot = f.uvRotation ?? 0;
      maps.forEach((t) => { t.repeat.set(sx, sy); t.offset.set(ox, oy); t.rotation = rot; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; });
      mat.needsUpdate = true;
    });
    // Simple weather wetness response (Phase 6) - non-destructive, cached originals
    const wth = s.environment?.weather || 'clear';
    const applyWetness = (root: THREE.Object3D, base?: {roughness?:number; metalness?:number; color?:THREE.Color}) => {
      root.traverse((obj: any) => {
        if (!obj.isMesh || !obj.material) return;
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const mat of mats) {
          if (!mat || !('roughness' in mat)) continue;
          if (!mat.userData) mat.userData = {};
          // capture baseline only when clear so we don't cache weather-modified values
          if (wth === 'clear' || mat.userData._origRoughness == null) mat.userData._origRoughness = base?.roughness ?? mat.roughness ?? 0.5;
          if (wth === 'clear' || mat.userData._origMetalness == null) mat.userData._origMetalness = base?.metalness ?? mat.metalness ?? 0.1;
          if (wth === 'clear' || mat.userData._origColor == null) { if (mat.color) mat.userData._origColor = (base?.color ?? mat.color).clone(); }
          const baseR = base?.roughness ?? mat.userData._origRoughness;
          const baseM = base?.metalness ?? mat.userData._origMetalness;
          if (mat.userData._origColor && mat.color) mat.color.copy(base?.color ?? mat.userData._origColor);
          if (wth === 'rain') {
            mat.roughness = Math.min(1, baseR * 0.35);
            mat.metalness = Math.min(1, baseM + 0.08);
            if (mat.color) mat.color.multiplyScalar(0.82);
          } else if (wth === 'snow') {
            mat.roughness = Math.min(1, baseR * 0.75);
            mat.metalness = Math.max(0, baseM * 0.5);
            if (mat.color) mat.color.lerp(new THREE.Color('#eef3ff'), 0.18);
          } else {
            mat.roughness = baseR;
            mat.metalness = baseM;
          }
          mat.needsUpdate = true;
        }
      });
    };
    const figBaseColor = new THREE.Color(s.figure?.color || '#b9bec8');
    const fig: any = s.figure || {};
    applyWetness(figure.root, { roughness: fig.roughness ?? 0.62, metalness: fig.metalness ?? 0.18, color: figBaseColor });
    propObjects.forEach((obj) => applyWetness(obj));
    paintSystem.setBaseColor(s.figure.color);
    lighting.apply(s.lights);
    // Phase 6: time-of-day sun/sky and weather presets (minimal but visible).
    const tod = Math.max(0, Math.min(24, Number(s.environment?.timeOfDay ?? 12)));
    const weather = s.environment?.weather || 'clear';
    const wind = Math.max(0, Math.min(3, Number(s.environment?.wind ?? 0.2)));
    const sunT = (tod / 24) * Math.PI * 2 - Math.PI / 2;
    const sunY = Math.sin(sunT);
    const sunX = Math.cos(sunT);
    const day = Math.max(0, Math.min(1, sunY * 1.15 + 0.15));
    const dusk = Math.max(0, 1 - Math.abs(tod - 18) / 2) * Math.max(0, Math.min(1, (sunY + 0.2) * 2));
    const dawn = Math.max(0, 1 - Math.abs(tod - 6) / 2) * Math.max(0, Math.min(1, (sunY + 0.2) * 2));
    const warm = Math.max(dawn, dusk);
    if ((lighting as any).key) {
      (lighting as any).key.position.set(sunX * 10, Math.max(0.5, sunY * 10), 4);
      (lighting as any).key.intensity = (s.lights.key.intensity ?? 2.1) * (0.15 + day * 1.0);
      (lighting as any).key.color.setHSL(0.08 + warm * 0.02, 0.25 + warm * 0.35, 0.55 + day * 0.35);
    }
    if ((lighting as any).fill) (lighting as any).fill.intensity = (s.lights.fill.intensity ?? 0.9) * (0.25 + day * 0.8);
    if ((lighting as any).rim) (lighting as any).rim.intensity = (s.lights.rim.intensity ?? 1.2) * (0.15 + (1-day) * 0.7 + day * 0.35);
    if ((lighting as any).ambient) (lighting as any).ambient.intensity = (s.lights.ambient.intensity ?? 0.35) * (0.35 + day * 0.9);
    const sky = new THREE.Color().setHSL(0.6 - warm * 0.08, weather === 'dust' ? 0.2 : 0.55, 0.05 + day * 0.52);
    if (weather === 'dust') sky.setHSL(0.08, 0.25, 0.35 + day * 0.2);
    if (weather === 'rain') sky.lerp(new THREE.Color('#6f7b8a'), 0.35);
    if (weather === 'snow') sky.lerp(new THREE.Color('#cfd8e6'), 0.35);
    if (weather === 'fog') sky.lerp(new THREE.Color('#9aa6b8'), 0.25);
    if (!(s.environment?.hdriEnabled && s.environment?.hdriAsBackground && ctx.scene.environment)) {
      ctx.scene.background = sky;
    }
    ctx.renderer.toneMappingExposure = (s.exposure ?? 1) * (0.45 + day * 0.7) * (weather === 'rain' ? 0.85 : weather === 'dust' ? 0.9 : 1);
    // Deterministic lightning flash for rain
    if (weather === 'rain') {
      const t = getState().currentTime;
      const flash = Math.max(0, Math.sin(t * 3.7) * Math.sin(t * 11.3 + 0.4));
      const strike = flash > 0.97 ? (flash - 0.97) / 0.03 : 0;
      if (strike > 0) {
        ctx.renderer.toneMappingExposure *= 1 + strike * 1.8;
        if ((lighting as any).key) (lighting as any).key.intensity *= 1 + strike * 2.5;
      }
    }
    ctx.scene.environmentIntensity = (s.environment?.hdriIntensity ?? 1) * (0.3 + day * 0.9);
    void syncHdri(s);
    void syncGrade(s);
    // fog (manual settings win; weather provides defaults)
    if (s.fog?.enabled) {
      if (s.fog.mode === 'exp2') ctx.scene.fog = new THREE.FogExp2(s.fog.color || s.background, s.fog.density ?? 0.02);
      else ctx.scene.fog = new THREE.Fog(s.fog.color || s.background, s.fog.near ?? 8, s.fog.far ?? 35);
    } else if (weather === 'rain') {
      ctx.scene.fog = new THREE.FogExp2('#6a7484', 0.03);
    } else if (weather === 'snow') {
      ctx.scene.fog = new THREE.FogExp2('#d7e2ef', 0.018);
    } else if (weather === 'dust') {
      ctx.scene.fog = new THREE.FogExp2('#9a8768', 0.025);
    } else if (weather === 'fog') {
      ctx.scene.fog = new THREE.FogExp2('#9aa6b8', 0.035);
    } else {
      ctx.scene.fog = null;
    }
    // quality preset
    const q = s.quality || 'high';
    if (s.adaptiveQuality === false) adaptiveScale = 1;
    if (!exporting) ctx.renderer.setPixelRatio(effectivePixelRatio(q));
    const shadowsOn = s.shadowsEnabled !== false && q !== 'low' && (!perfFxDisabled() || exporting);
    if (!exporting) grid.visible = s.gridVisible !== false;
    ctx.renderer.shadowMap.enabled = shadowsOn;
    lighting.applyShadows(shadowsOn, q === 'high' ? (s.shadowMapSize ?? 2048) : q === 'medium' ? Math.min(1024, s.shadowMapSize ?? 1024) : 512, s.shadowBias ?? -0.0005);
    // post
    const postFxAllowed = q !== 'low' && (!perfFxDisabled() || exporting);
    if (bloomPass) {
      bloomPass.enabled = !!s.post?.bloomEnabled && postFxAllowed;
      bloomPass.strength = s.post?.bloomStrength ?? 0.35;
      bloomPass.radius = s.post?.bloomRadius ?? 0.4;
      bloomPass.threshold = s.post?.bloomThreshold ?? 0.85;
    }
    if (bokehPass) {
      bokehPass.enabled = !!s.post?.dofEnabled && postFxAllowed;
      const u = (bokehPass as any).uniforms;
      if (u?.focus) u.focus.value = s.post?.dofFocus ?? 8;
      if (u?.aperture) u.aperture.value = s.post?.dofAperture ?? 0.00008;
      if (u?.maxblur) u.maxblur.value = s.post?.dofMaxBlur ?? 0.0035;
    }
    if (gradePass) gradePass.enabled = !!s.grade?.enabled && postFxAllowed;
    applyGradeUniforms(s);
  }

  function syncPanels() {
    const s = getState();
    if (timelinePanel) timelinePanel.style.display = s.timelineVisible ? '' : 'none';
    const graphPanel = overlay.querySelector<HTMLElement>('.graph-panel');
    if (graphPanel && graphPanel.dataset.userToggled !== '1') graphPanel.style.display = 'none';
    if (inspectorPanel) inspectorPanel.style.display = s.inspectorVisible ? '' : 'none';
    if (hierarchyPanel) hierarchyPanel.style.display = s.hierarchyVisible ? '' : 'none';
    if (scenePanel) scenePanel.style.display = s.scenePanelVisible ? '' : 'none';
    paintPanel.style.display = s.tool === 'paint' ? '' : 'none';
    rig.controls.enabled = s.tool !== 'paint' || pointerGuard.current !== 'none' ? (s.tool !== 'paint') : false;
    if (s.tool === 'paint' && !painting) rig.controls.enabled = false;
    const name = topbar.querySelector<HTMLElement>('[data-top-project]')!;
    const pill = topbar.querySelector<HTMLElement>('[data-top-state]')!;
    name.textContent = s.projectTitle;
    pill.textContent = s.dirty ? 'Unsaved changes' : (s.currentProjectId ? 'Saved' : 'Local draft');
    pill.className = 'pill ' + (s.dirty ? 'warn' : 'ok');
    if (!paintStatus.textContent) paintStatus.textContent = s.selectedJoint ? `Selected part: ${s.selectedJoint}` : 'Select a body part to paint.';

    const setActive = (action: string, on: boolean) => {
      const btn = topbar.querySelector<HTMLElement>(`[data-action="${action}"]`);
      if (btn) btn.classList.toggle('active', on);
    };
    setActive('toggle-scene', !!s.scenePanelVisible);
    setActive('toggle-hierarchy', !!s.hierarchyVisible);
    setActive('toggle-inspector', !!s.inspectorVisible);
    setActive('toggle-timeline', !!s.timelineVisible);
    setActive('toggle-graph', overlay.querySelector<HTMLElement>('.graph-panel')?.style.display !== 'none');
    setActive('toggle-nla', !!s.nlaPanelVisible);
    setActive('toggle-physics', !!s.physicsPanelVisible);
    setActive('toggle-plugins', !!s.pluginPanelVisible);
    setActive('toggle-collab', !!s.collabPanelVisible);
    setActive('toggle-skin', !!s.weightPaintVisible);
    setActive('toggle-mat', overlay.querySelector<HTMLElement>('.material-panel')?.style.display !== 'none');
    setActive('toggle-cam', overlay.querySelector<HTMLElement>('.camera-timeline-panel')?.style.display !== 'none');
    setActive('toggle-story', overlay.querySelector<HTMLElement>('.story-panel')?.style.display !== 'none');
    setActive('toggle-morph', overlay.querySelector<HTMLElement>('.morph-panel')?.style.display !== 'none');
    setActive('toggle-safe-frames', !!s.settings.safeFramesEnabled);
    setActive('toggle-export-settings', exportPanel.style.display !== 'none');
    setActive('tool-paint', s.tool === 'paint');
    setActive('tool-translate', s.tool === 'translate');
    setActive('tool-rotate', s.tool === 'rotate');
    setActive('tool-scale', s.tool === 'scale');
  }

  function syncSelectionRing() {
    const sel = getState().selectedJoint;
    const pivot = sel ? figure.pivots[sel] : null;
    if (!pivot) { ring.visible = false; return; }
    const pos = new THREE.Vector3();
    pivot.getWorldPosition(pos);
    ring.position.copy(pos);
    ring.position.y += 0.02;
    ring.visible = true;
  }

  function syncGizmo() {
    const s = getState();
    const propId = s.selectedPropId;
    const obj = propId ? propObjects.get(propId) : null;
    if (obj) {
      (gizmo as any).visible = true;
      gizmo.attach(obj);
      const mode = s.tool === 'scale' ? 'scale' : s.tool === 'rotate' ? 'rotate' : 'translate';
      gizmo.setMode(mode);
    } else {
      (gizmo as any).visible = false;
      gizmo.detach();
    }
  }

  function applyPoseToFigure(target: typeof figure, time: number) {
    // Minimal local pose application (mirrors animationLoop.applyPose behavior)
    const st = getState();
    if (!st.keyframes.length) {
      Object.values(target.pivots).forEach((p) => p.rotation.set(0, 0, 0));
      return;
    }
    // sample by temporarily using store's sample via importing? not imported; compute via keyframe scan using exported samplePoseAt
    // We'll import samplePoseAt below by referencing (added to imports).
    const pose = samplePoseAt(time);
    const names = new Set([...Object.keys(pose), ...Object.keys(target.pivots)]);
    names.forEach((name) => {
      const pivot = target.pivots[name];
      if (!pivot) return;
      const rot = (pose as any)[name] || { x: 0, y: 0, z: 0 };
      pivot.rotation.set(rot.x, rot.y, rot.z);
    });
  }

  function syncFigureTerrainPlacement() {
    const s = getState();
    if (!s.settings.snapFigureToTerrain || !s.terrain.enabled) {
      figure.root.position.y = 0;
      skinned.root.position.y = 0;
      return;
    }
    const y = terrain.sampleHeight(0, 0, s.terrain);
    figure.root.position.y = y;
    skinned.root.position.y = y;
  }

  function syncOnionSkins() {
    if (exporting) return;
    const s = getState();
    const enabled = s.settings.onionSkinEnabled && s.keyframes.length > 0;
    ghostPrev.root.visible = enabled;
    ghostNext.root.visible = enabled;
    if (!enabled) return;
    const times = s.keyframes.map((k) => k.time).sort((a,b)=>a-b);
    const prev = [...times].reverse().find((t) => t < s.currentTime - 0.001);
    const next = times.find((t) => t > s.currentTime + 0.001);
    if (prev === undefined) ghostPrev.root.visible = false; else applyPoseToFigure(ghostPrev, prev);
    if (next === undefined) ghostNext.root.visible = false; else applyPoseToFigure(ghostNext, next);
  }

  const texLoader = new THREE.TextureLoader();
  const texCache = new Map<string, THREE.Texture>();
  function getTex(url?: string) {
    if (!url) return null;
    const cached = texCache.get(url);
    if (cached) return cached;
    if (url.startsWith('asset:')) {
      const t = new THREE.Texture();
      t.colorSpace = THREE.SRGBColorSpace;
      texCache.set(url, t);
      void resolveAssetUrl(url).then((resolved) => {
        if (!resolved) return;
        const img = new Image();
        img.onload = () => { t.image = img; t.needsUpdate = true; };
        img.src = resolved;
      });
      return t;
    }
    const t = texLoader.load(url);
    t.colorSpace = THREE.SRGBColorSpace;
    texCache.set(url, t);
    return t;
  }

  function syncPropMaterials() {
    const props = getState().props;
    for (const p of props) {
      const obj = propObjects.get(p.id) as any;
      if (!obj || !obj.material) continue;
      const mat = obj.material as THREE.MeshStandardMaterial;
      const pm = p.material;
      if (pm) {
        mat.color.set(pm.color || p.color);
        mat.metalness = pm.metalness ?? 0.2;
        mat.roughness = pm.roughness ?? 0.5;
        mat.emissive.set(pm.emissive || '#000000');
        mat.emissiveIntensity = pm.emissiveIntensity ?? 0;
        mat.opacity = pm.opacity ?? 1;
        mat.transparent = (pm.opacity ?? 1) < 1 || !!pm.transparent;
        mat.wireframe = !!pm.wireframe;
        const base = pm.baseMap ? getTex(pm.baseMap) : null;
        const normal = pm.normalMap ? getTex(pm.normalMap) : null;
        const rough = pm.roughnessMap ? getTex(pm.roughnessMap) : null;
        const metal = pm.metalnessMap ? getTex(pm.metalnessMap) : null;
        const emissive = pm.emissiveMap ? getTex(pm.emissiveMap) : null;
        const ao = pm.aoMap ? getTex(pm.aoMap) : null;
        mat.map = base; if (base) base.colorSpace = THREE.SRGBColorSpace;
        mat.normalMap = normal;
        mat.roughnessMap = rough;
        mat.metalnessMap = metal;
        mat.emissiveMap = emissive; if (emissive) emissive.colorSpace = THREE.SRGBColorSpace;
        mat.aoMap = ao;
        const maps = [mat.map, mat.normalMap, mat.roughnessMap, mat.metalnessMap, mat.emissiveMap, mat.aoMap].filter(Boolean) as THREE.Texture[];
        const sx = pm.uvScale?.[0] ?? 1, sy = pm.uvScale?.[1] ?? 1;
        const ox = pm.uvOffset?.[0] ?? 0, oy = pm.uvOffset?.[1] ?? 0;
        const rot = pm.uvRotation ?? 0;
        maps.forEach((t) => { t.repeat.set(sx, sy); t.offset.set(ox, oy); t.rotation = rot; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; });
        mat.needsUpdate = true;
      } else {
        mat.color.set(p.color);
      }
    }
  }

  let lastTerrainSig = '';
  function syncTerrain() {
    const t = getState().terrain;
    terrain.group.visible = !!t.enabled;
    const sig = `${t.enabled}|${t.width}|${t.depth}|${t.resolution}|${t.heightScale}|${t.heights.length}|${t.paint.length}|${t.heights[0]||0}|${t.heights[1]||0}`;
    if (sig === lastTerrainSig) return;
    lastTerrainSig = sig;
    const pos = terrain.mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
    const expected = (Math.max(8, Math.min(128, Math.floor(t.resolution||64))) + 1) ** 2;
    if (pos.count !== expected) terrain.rebuild(t);
    else { terrain.applyHeights(t); terrain.applyPaint(t); }
  }

  function syncFoliage() {
    const f = getState().foliage;
    const t = getState().terrain;
    const q = getState().settings.quality;
    const sig = JSON.stringify(f) + '|' + t.enabled + '|' + t.heightScale + '|' + q;
    if (sig === lastFoliageSig) return;
    lastFoliageSig = sig;
    ctx.scene.remove(foliageGroup);
    foliageGroup.traverse((obj: any) => { if (obj.geometry) obj.geometry.dispose?.(); if (obj.material) (Array.isArray(obj.material)?obj.material:[obj.material]).forEach((m:any)=>m.dispose?.()); });
    foliageGroup = buildFoliageGroup(f, t, (x,z,tt) => terrain.sampleHeight(x,z,tt), q);
    ctx.scene.add(foliageGroup);
  }

  function syncWater() {
    water.sync(getState().water);
  }

  function applyAgents() {
    const agents = (((getState() as any).agents) || []) as any[];
    if (!agents.length) return;
    const paths = getState().paths || [];
    const positions = new Map<string, THREE.Vector3>();
    // first pass compute desired positions
    for (const a of agents) {
      if (a.enabled === false) continue;
      const obj = a.propId ? propObjects.get(a.propId) : null;
      if (!obj) continue;
      let desired = obj.position.clone();
      if (a.behavior === 'path' && a.pathId) {
        const path = paths.find((p:any)=>p.id===a.pathId);
        if (path && path.points.length >= 2) {
          const curve = new THREE.CatmullRomCurve3(path.points.map((pt:any)=>new THREE.Vector3(pt[0],pt[1],pt[2])), !!path.closed, 'catmullrom', 0.5);
          const speed = Number(a.speed ?? 1);
          const offset = Number((a as any).pathOffset ?? 0);
          const t = (((getState().currentTime * speed * 0.1) + offset) % 1 + 1) % 1;
          desired = curve.getPointAt(Math.max(0, Math.min(1, t)));
        }
      } else if (a.behavior === 'wander') {
        const seed = Number(a.seed ?? 1);
        const speed = Number(a.speed ?? 1) * 0.3;
        const t = getState().currentTime * speed + seed * 0.01;
        const r = 1.5 + (seed % 10) * 0.15;
        desired.set(Math.cos(t) * r, obj.position.y, Math.sin(t*1.2) * r);
        obj.rotation.y = -t * 1.2 + Math.PI/2;
      } else if (a.behavior === 'orbit') {
        const seed = Number(a.seed ?? 1);
        const speed = Number(a.speed ?? 1) * 0.5;
        const t = getState().currentTime * speed + (Number(a.pathOffset ?? 0) * Math.PI * 2) + seed * 0.001;
        const r = 2 + (seed % 5) * 0.3;
        desired.set(Math.cos(t) * r, obj.position.y, Math.sin(t) * r);
        obj.rotation.y = -t + Math.PI/2;
      } else if (a.behavior === 'crowd') {
        const seed = Number(a.seed ?? 1);
        const speed = Number(a.speed ?? 1) * 0.25;
        const t = getState().currentTime * speed + seed * 0.02;
        desired.set(Math.cos(t + seed)*2.5, obj.position.y, Math.sin(t*0.9 + seed)*2.5);
        obj.rotation.y = -t + Math.PI/2;
      }
      positions.set(a.id, desired);
    }
    // simple separation/avoidance
    const ids = Array.from(positions.keys());
    for (let i=0;i<ids.length;i++){
      for (let j=i+1;j<ids.length;j++){
        const A=positions.get(ids[i])!; const B=positions.get(ids[j])!;
        const dx=A.x-B.x, dz=A.z-B.z; const d=Math.hypot(dx,dz);
        if (d>0 && d < 0.8) { const push=(0.8-d)*0.25; const nx=dx/d, nz=dz/d; A.x+=nx*push; A.z+=nz*push; B.x-=nx*push; B.z-=nz*push; }
      }
    }
    for (const a of agents) {
      if (a.enabled === false) continue;
      const obj = a.propId ? propObjects.get(a.propId) : null;
      const p = positions.get(a.id);
      if (!obj || !p) continue;
      obj.position.copy(p);
      obj.updateMatrixWorld(true);
    }
  }

  function syncModelAnimations() {
    for (const prop of getState().props as any[]) {
      if (prop.kind !== 'model') continue;
      const obj: any = propObjects.get(prop.id);
      const mixer = modelMixers.get(prop.id);
      if (!obj || !mixer) continue;
      const actions = obj.userData?.animationActions || {};
      const names = Object.keys(actions);
      if (!names.length) continue;
      const wanted = prop.clipName && actions[prop.clipName] ? prop.clipName : names[0];
      for (const name of names) {
        const action = actions[name];
        const shouldPlay = name === wanted;
        if (shouldPlay) { if (!action.isRunning()) action.play(); }
        else { if (action.isRunning()) action.stop(); }
      }
      mixer.timeScale = Number(prop.animationSpeed ?? 1) || 1;
    }
  }

  function syncParticles() {
    const baseEmitters = (((getState() as any).particles || []) as any[]).filter(Boolean);
    const weather = getState().settings.environment?.weather || 'clear';
    const wind = getState().settings.environment?.wind ?? 0.2;
    const extra: any[] = [];
    if (weather === 'rain') {
      extra.push({ id:'__weather_rain', name:'Weather: Rain', enabled:true, preset:'pour', seed:101, rate:220, burst:0, lifetime:1.2, speed:8, spread:0.2, gravity:[-wind*0.8,-12,0], drag:0.02, size:0.03, color:'#a9c7ff', opacity:0.45, position:[0,8,0], direction:[-0.15,-1,0], parentPropId:null, worldSpace:true, startTime:0, endTime:Math.max(1,getState().duration) });
    } else if (weather === 'snow') {
      extra.push({ id:'__weather_snow', name:'Weather: Snow', enabled:true, preset:'dust', seed:102, rate:140, burst:0, lifetime:5, speed:0.8, spread:1.2, gravity:[wind*0.2,-0.6,0], drag:0.2, size:0.05, color:'#ffffff', opacity:0.75, position:[0,8,0], direction:[0,-1,0], parentPropId:null, worldSpace:true, startTime:0, endTime:Math.max(1,getState().duration) });
    } else if (weather === 'dust') {
      extra.push({ id:'__weather_dust', name:'Weather: Dust', enabled:true, preset:'dust', seed:103, rate:120, burst:0, lifetime:3.5, speed:1.8+wind, spread:0.8, gravity:[0,-0.15,0], drag:0.08, size:0.07, color:'#c8a97a', opacity:0.25, position:[-4,1.5,0], direction:[1,0.05,0], parentPropId:null, worldSpace:true, startTime:0, endTime:Math.max(1,getState().duration) });
    }
    const emitters = [...baseEmitters.filter((p:any)=>!String(p.id||'').startsWith('__weather_')), ...extra];
    const getParent = (propId: string) => { const obj = propObjects.get(propId); if (!obj) return null; const v = new THREE.Vector3(); obj.getWorldPosition(v); return v; };
    particles.sync(emitters, getParent);
    particles.update(getState().currentTime, emitters, getParent);
  }

  let pathGroup: THREE.Group | null = null;
  function syncPaths() {
    if (pathGroup) {
      ctx.scene.remove(pathGroup);
      pathGroup.traverse((obj: any) => { obj.geometry?.dispose?.(); if (Array.isArray(obj.material)) obj.material.forEach((m:any)=>m.dispose?.()); else obj.material?.dispose?.(); });
      pathGroup = null;
    }
    const paths = getState().paths || [];
    if (!paths.length) return;
    pathGroup = new THREE.Group();
    pathGroup.name = 'paths';
    for (const p of paths) {
      if (p.visible === false || p.points.length < 2) continue;
      const pts = p.points.map((pt) => new THREE.Vector3(pt[0], pt[1], pt[2]));
      const curve = new THREE.CatmullRomCurve3(pts, !!p.closed, 'catmullrom', 0.5);
      const samples = Math.max(32, pts.length * 24);
      const linePts = curve.getPoints(samples);
      const geo = new THREE.BufferGeometry().setFromPoints(linePts);
      const mat = new THREE.LineBasicMaterial({ color: 0xffcc66, transparent: true, opacity: 0.9 });
      const line = new THREE.Line(geo, mat);
      line.userData.pathId = p.id;
      pathGroup.add(line);
      for (let i = 0; i < p.points.length; i++) {
        const [x,y,z] = p.points[i];
        const m = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 10), new THREE.MeshBasicMaterial({ color: 0xffaa33 }));
        m.position.set(x,y,z);
        m.userData.pathId = p.id;
        m.userData.pathPointIndex = i;
        pathGroup.add(m);
      }
    }
    ctx.scene.add(pathGroup);
  }

  function syncPropLods() {
    const camPos = ctx.camera.position;
    for (const obj of propObjects.values()) {
      const proxy = obj.children.find((c: any) => c.userData?.isLodProxy) as THREE.Object3D | undefined;
      if (!proxy) continue;
      const detail = obj.children.find((c: any) => c.name === '__lodDetail') as THREE.Object3D | undefined;
      const mid = obj.children.find((c: any) => c.name === '__lodMid') as THREE.Object3D | undefined;
      const low = obj.children.find((c: any) => c.name === '__lodLow') as THREE.Object3D | undefined;
      const others = obj.children.filter((c: any) => !c.userData?.isLodProxy && !['__lodDetail','__lodMid','__lodLow'].includes(c.name));

      const manual = Number((obj as any).userData?.lodDistance || 0);
      const auto = !!(obj as any).userData?.autoLod && (mid || low);
      if (!manual && !auto) {
        proxy.visible = false;
        if (detail) detail.visible = true;
        if (mid) mid.visible = false;
        if (low) low.visible = false;
        others.forEach((c) => { c.visible = true; });
        continue;
      }

      // Base distance from object size; manual distance overrides base.
      const box = new THREE.Box3().setFromObject(obj);
      const size = new THREE.Vector3(); box.getSize(size);
      const radius = Math.max(0.5, size.length() * 0.35);
      const d1 = manual > 0 ? manual : radius * 8;
      const d2 = d1 * 1.8;
      const d3 = d1 * 3.0;

      const worldPos = new THREE.Vector3();
      obj.getWorldPosition(worldPos);
      const dist = camPos.distanceTo(worldPos);

      const useProxy = dist > d3;
      const useLow = !useProxy && dist > d2 && !!low;
      const useMid = !useProxy && !useLow && dist > d1 && !!mid;
      const useDetail = !useProxy && !useLow && !useMid;

      proxy.visible = useProxy;
      if (detail) detail.visible = useDetail;
      if (mid) mid.visible = useMid;
      if (low) low.visible = useLow;
      others.forEach((c) => { c.visible = useDetail; });
    }
  }

  const constraintOffsetCache = new Map<string, [number, number, number]>();
  function applySceneConstraints() {
    const constraints = getState().constraints || [];
    if (!constraints.length) return;
    for (const c of constraints) {
      if (!c.enabled) continue;
      if ((c.type === 'parent-prop-to-joint' || c.type === 'maintain-offset-prop') && c.propId && c.joint) {
        const obj = propObjects.get(c.propId);
        const pivot = figure.pivots[c.joint];
        if (!obj || !pivot) continue;
        const pos = new THREE.Vector3();
        pivot.getWorldPosition(pos);
        let off = c.offset;
        if (c.type === 'maintain-offset-prop') {
          const cached = constraintOffsetCache.get(c.id);
          if (cached) off = cached;
          else {
            const objPos = new THREE.Vector3();
            obj.getWorldPosition(objPos);
            off = [objPos.x - pos.x, objPos.y - pos.y, objPos.z - pos.z];
            constraintOffsetCache.set(c.id, off);
          }
        }
        const o = off || [0, 0, 0];
        obj.position.set(pos.x + o[0], pos.y + o[1], pos.z + o[2]);
        obj.updateMatrixWorld(true);
      }
      if (c.type === 'aim-joint-at-prop' && c.propId && c.joint) {
        const obj = propObjects.get(c.propId);
        const pivot = figure.pivots[c.joint];
        if (!obj || !pivot) continue;
        const target = new THREE.Vector3();
        obj.getWorldPosition(target);
        const src = new THREE.Vector3();
        pivot.getWorldPosition(src);
        const dir = target.sub(src);
        if (dir.lengthSq() < 0.0001) continue;
        const yaw = Math.atan2(dir.x, dir.z);
        const pitch = Math.atan2(-dir.y, Math.sqrt(dir.x * dir.x + dir.z * dir.z));
        const influence = Math.max(0, Math.min(1, c.influence ?? 1));
        pivot.rotation.y = pivot.rotation.y + (yaw - pivot.rotation.y) * 0.15 * influence;
        pivot.rotation.x = pivot.rotation.x + (pitch - pivot.rotation.x) * 0.15 * influence;
        pivot.updateMatrixWorld(true);
      }
      if (c.type === 'limit-joint-rotation' && c.joint) {
        const pivot = figure.pivots[c.joint];
        if (!pivot) continue;
        const min = c.min || [-Math.PI, -Math.PI, -Math.PI];
        const max = c.max || [Math.PI, Math.PI, Math.PI];
        const influence = Math.max(0, Math.min(1, c.influence ?? 1));
        const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
        const tx = clamp(pivot.rotation.x, min[0], max[0]);
        const ty = clamp(pivot.rotation.y, min[1], max[1]);
        const tz = clamp(pivot.rotation.z, min[2], max[2]);
        pivot.rotation.x += (tx - pivot.rotation.x) * influence;
        pivot.rotation.y += (ty - pivot.rotation.y) * influence;
        pivot.rotation.z += (tz - pivot.rotation.z) * influence;
        pivot.updateMatrixWorld(true);
      }
      if (c.type === 'ik-target-prop' && c.propId && c.joint) {
        const obj = propObjects.get(c.propId);
        if (!obj) continue;
        const chains: Record<string, string[]> = {
          handL: ['shoulderL', 'upperArmL', 'forearmL', 'handL'],
          handR: ['shoulderR', 'upperArmR', 'forearmR', 'handR'],
          footL: ['thighL', 'shinL', 'footL'],
          footR: ['thighR', 'shinR', 'footR'],
        };
        const chain = chains[c.joint];
        if (!chain) continue;
        const target = new THREE.Vector3();
        obj.getWorldPosition(target);
        const influence = Math.max(0, Math.min(1, c.influence ?? 1));
        // Capture FK rotations for FK/IK blending.
        const fk = new Map<string, THREE.Quaternion>();
        for (const name of chain) { const p = figure.pivots[name]; if (p) fk.set(name, p.quaternion.clone()); }

        // Simple CCD: rotate chain joints (excluding end effector) so end effector approaches target.
        for (let iter = 0; iter < 7; iter++) {
          for (let i = chain.length - 2; i >= 0; i--) {
            const jointPivot = figure.pivots[chain[i]];
            const endPivot = figure.pivots[chain[chain.length - 1]];
            if (!jointPivot || !endPivot) continue;
            const jointPos = new THREE.Vector3(); jointPivot.getWorldPosition(jointPos);
            const endPos = new THREE.Vector3(); endPivot.getWorldPosition(endPos);
            const toEnd = endPos.sub(jointPos).normalize();
            const toTarget = target.clone().sub(jointPos).normalize();
            if (toEnd.lengthSq() < 1e-6 || toTarget.lengthSq() < 1e-6) continue;
            const quat = new THREE.Quaternion().setFromUnitVectors(toEnd, toTarget);
            // damping for stability (influence applied as final FK/IK blend)
            const identity = new THREE.Quaternion();
            quat.slerp(identity, 0.35);
            const parentWorld = new THREE.Quaternion();
            jointPivot.parent?.getWorldQuaternion(parentWorld);
            const worldQ = new THREE.Quaternion();
            jointPivot.getWorldQuaternion(worldQ);
            const newWorld = quat.multiply(worldQ);
            const local = parentWorld.invert().multiply(newWorld);
            jointPivot.quaternion.copy(local);
            jointPivot.updateMatrixWorld(true);
          }
        }

        // Pole vector: rotate the base joint around root->end axis so the mid joint points toward pole prop.
        if (c.polePropId) {
          const poleObj = propObjects.get(c.polePropId);
          const rootPivot = figure.pivots[chain[0]];
          const midPivot = figure.pivots[chain[Math.min(1, chain.length - 2)]];
          const endPivot = figure.pivots[chain[chain.length - 1]];
          if (poleObj && rootPivot && midPivot && endPivot) {
            const rootPos = new THREE.Vector3(); rootPivot.getWorldPosition(rootPos);
            const midPos = new THREE.Vector3(); midPivot.getWorldPosition(midPos);
            const endPos = new THREE.Vector3(); endPivot.getWorldPosition(endPos);
            const polePos = new THREE.Vector3(); poleObj.getWorldPosition(polePos);
            const axis = endPos.clone().sub(rootPos);
            if (axis.lengthSq() > 1e-6) {
              axis.normalize();
              const proj = (v: THREE.Vector3) => v.clone().sub(axis.clone().multiplyScalar(v.dot(axis)));
              const cur = proj(midPos.clone().sub(rootPos));
              const desired = proj(polePos.clone().sub(rootPos));
              if (cur.lengthSq() > 1e-6 && desired.lengthSq() > 1e-6) {
                cur.normalize(); desired.normalize();
                const cross = new THREE.Vector3().crossVectors(cur, desired);
                const dot = THREE.MathUtils.clamp(cur.dot(desired), -1, 1);
                let angle = Math.atan2(cross.dot(axis), dot);
                angle = THREE.MathUtils.clamp(angle, -1.4, 1.4);
                const q = new THREE.Quaternion().setFromAxisAngle(axis, angle);
                const parentWorld = new THREE.Quaternion();
                rootPivot.parent?.getWorldQuaternion(parentWorld);
                const worldQ = new THREE.Quaternion();
                rootPivot.getWorldQuaternion(worldQ);
                const newWorld = q.multiply(worldQ);
                const local = parentWorld.invert().multiply(newWorld);
                rootPivot.quaternion.copy(local);
                rootPivot.updateMatrixWorld(true);
              }
            }
          }
        }

        // FK/IK blend: influence 0 = FK, 1 = IK.
        for (const name of chain) {
          const p = figure.pivots[name];
          const fkQ = fk.get(name);
          if (!p || !fkQ) continue;
          p.quaternion.slerpQuaternions(fkQ, p.quaternion, influence);
          p.updateMatrixWorld(true);
        }
      }

      if (c.type === 'follow-path' && c.propId && c.pathId) {
        const obj = propObjects.get(c.propId);
        const path = (getState().paths || []).find((p) => p.id === c.pathId);
        if (!obj || !path || path.points.length < 2) continue;
        const curve = new THREE.CatmullRomCurve3(path.points.map((pt) => new THREE.Vector3(pt[0], pt[1], pt[2])), !!path.closed, 'catmullrom', 0.5);
        const total = Math.max(0.0001, curve.getLength());
        const speed = Number(c.speed ?? 1);
        const t0 = (getState().currentTime + Number(c.pathOffset ?? 0)) * speed;
        let dist = t0;
        const mode = c.loopMode || 'loop';
        if (mode === 'once') dist = Math.max(0, Math.min(total, t0));
        else if (mode === 'loop') dist = ((t0 % total) + total) % total;
        else {
          const span = total * 2;
          let m = ((t0 % span) + span) % span;
          if (m > total) m = span - m;
          dist = Math.max(0, Math.min(total, m));
        }
        const u = Math.max(0, Math.min(1, dist / total));
        const pos = curve.getPointAt(u);
        const influence = Math.max(0, Math.min(1, c.influence ?? 1));
        obj.position.lerp(pos, influence);
        if (c.alignToTangent) {
          const tangent = curve.getTangentAt(Math.min(0.999, Math.max(0.001, u))).normalize();
          const up = new THREE.Vector3(...(c.upAxis || [0, 1, 0])).normalize();
          const m = new THREE.Matrix4().lookAt(new THREE.Vector3(0, 0, 0), tangent, up);
          const q = new THREE.Quaternion().setFromRotationMatrix(m);
          obj.quaternion.slerp(q, influence);
        }
        obj.updateMatrixWorld(true);
      }
    }
  }

  function syncSkinnedFigure() {
    const s = getState();
    const useFigureSkin = !!s.skin.enabled && activeSkinSource === 'figure';
    const useModelSkin = !!s.skin.enabled && activeSkinSource === 'model';
    skinned.root.visible = useFigureSkin;
    figure.root.visible = !s.skin.enabled; // hide block figure when any skinned mesh workflow is active
    // keep skeleton helper hidden unless weight paint mode on figure
    const helper = (skinned.root as any).userData.skeletonHelper as THREE.SkeletonHelper | undefined;
    if (helper) helper.visible = useFigureSkin && (s.tool === 'weight-paint' || s.weightPaintVisible);
    if (!s.skin.enabled) { clearWeightHeatmap(activeSkinMesh); return; }

    // apply current pose to figure bones (figure skin source)
    if (useFigureSkin) {
      const pose = samplePoseAt(s.currentTime);
      for (const name of Object.keys(skinned.bones)) {
        const bone = skinned.bones[name];
        const rot = (pose as any)[name] || { x: 0, y: 0, z: 0 };
        bone.rotation.set(rot.x, rot.y, rot.z);
      }
    }

    // apply weights if present
    const hasWeights = s.skin.weights && Object.keys(s.skin.weights).length > 0;
    if (hasWeights && useFigureSkin) {
      applySkinWeights(skinned.mesh, s.skin);
      skinWeightsApplied = true;
    } else if (hasWeights && useModelSkin && activeSkinMesh) {
      applySkinWeights(activeSkinMesh, s.skin);
      skinWeightsApplied = true;
    }

    // weight heatmap visualization
    if (s.tool === 'weight-paint' && s.skin.selectedBone) {
      applyWeightHeatmap(activeSkinMesh, s.skin.selectedBone, s.skin.weights || {});
    } else {
      clearWeightHeatmap(activeSkinMesh);
    }

    const sm = skinned.mesh.material as THREE.MeshStandardMaterial;
    sm.color.set(s.settings.figure.color);
    sm.metalness = s.settings.figure.metalness;
    sm.roughness = s.settings.figure.roughness;
    const f: any = s.settings.figure;
    const base = f.baseMap ? getTex(f.baseMap) : null;
    const normal = f.normalMap ? getTex(f.normalMap) : null;
    const rough = f.roughnessMap ? getTex(f.roughnessMap) : null;
    const metal = f.metalnessMap ? getTex(f.metalnessMap) : null;
    const emissive = f.emissiveMap ? getTex(f.emissiveMap) : null;
    const ao = f.aoMap ? getTex(f.aoMap) : null;
    sm.map = base; if (base) base.colorSpace = THREE.SRGBColorSpace;
    sm.normalMap = normal;
    sm.roughnessMap = rough;
    sm.metalnessMap = metal;
    sm.emissiveMap = emissive; if (emissive) emissive.colorSpace = THREE.SRGBColorSpace;
    sm.aoMap = ao;
    sm.emissive.set(f.emissive || '#000000');
    sm.emissiveIntensity = f.emissiveIntensity ?? 0;
    sm.opacity = f.opacity ?? 1;
    sm.transparent = (f.opacity ?? 1) < 1;
    sm.wireframe = !!f.wireframe;
    const maps = [sm.map, sm.normalMap, sm.roughnessMap, sm.metalnessMap, sm.emissiveMap, sm.aoMap].filter(Boolean) as THREE.Texture[];
    const sx = f.uvScale?.[0] ?? 1, sy = f.uvScale?.[1] ?? 1;
    const ox = f.uvOffset?.[0] ?? 0, oy = f.uvOffset?.[1] ?? 0;
    const rot = f.uvRotation ?? 0;
    maps.forEach((t) => { t.repeat.set(sx, sy); t.offset.set(ox, oy); t.rotation = rot; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; });
    sm.needsUpdate = true;
  }

  let lastSelSent = '';
  const unsubscribe = subscribe(() => {
    rig.controls.update();
    applySettingsToScene();
    syncPropObjects();
    syncPropMaterials();
    paintSystem.syncAll(getState().paint);
    updateTimeline();
    updateInspector();
    updateHierarchy();
    updateScenePanel();
    updateGraph();
    updateNodeGraph();
    nlaPanel.render();
    physicsPanel.render();
    pluginPanel.render();
    collabPanel.render();
    weightPaintPanel.render();
    materialPanel.render();
    cameraTimelinePanel.render();
    storyPanel.render();
    morphPanel.render();
    syncMorphTargets();
    updateStoryCue(getState().currentTime);
    syncGuides();
    syncPanels();
    syncExportPanel();
    syncSelectionRing();
    syncGizmo();
    syncOnionSkins();
    syncSkinnedFigure();
    syncTerrain();
    syncFigureTerrainPlacement();
    syncFoliage();
    syncWater();
    syncPaths();
    syncParticles();
    syncShoreline();
    syncPropLods();
    applySceneConstraints();
    // collab presence/selection broadcast (throttled by change)
    const s = getState();
    const selKey = `${s.selectedJoint || ''}|${s.selectedPropId || ''}|${s.currentTime.toFixed(2)}`;
    if (selKey !== lastSelSent) {
      lastSelSent = selKey;
      emitPluginEvent('selection', { selectedJoint: s.selectedJoint, selectedPropId: s.selectedPropId, time: s.currentTime });
      if (s.collab.connected) (window as any).__collabPost?.('selection', { selectedJoint: s.selectedJoint, selectedPropId: s.selectedPropId, time: s.currentTime });
    }
  });

  let physAcc = 0;
  const fixedDt = 1 / 60;
  const audioEl = new Audio();
  audioEl.preload = 'auto';
  audioEl.loop = false;
  let lastAudioSrc = '';
  let audioWaveform: { peaks: number[]; duration: number } | null = null;
  let audioWaveformKey = '';
  async function ensureAudioWaveform(dataUrl: string) {
    if (!dataUrl || audioWaveformKey === dataUrl) return;
    const key = dataUrl;
    audioWaveformKey = key;
    try {
      const res = await fetch(await resolveAssetUrl(dataUrl) || dataUrl);
      const buf = await res.arrayBuffer();
      const Ctx: any = (window as any).AudioContext || (window as any).webkitAudioContext;
      if (!Ctx) return;
      const ctxA = new Ctx();
      const decoded: AudioBuffer = await ctxA.decodeAudioData(buf.slice(0));
      const samples = decoded.length;
      const buckets = 600;
      const peaks: number[] = new Array(buckets).fill(0);
      const channels = decoded.numberOfChannels;
      for (let c = 0; c < channels; c++) {
        const data = decoded.getChannelData(c);
        for (let i = 0; i < buckets; i++) {
          const start = Math.floor((i / buckets) * samples);
          const end = Math.max(start + 1, Math.floor(((i + 1) / buckets) * samples));
          let peak = 0;
          const step = Math.max(1, Math.floor((end - start) / 200));
          for (let j = start; j < end; j += step) peak = Math.max(peak, Math.abs(data[j] || 0));
          peaks[i] = Math.max(peaks[i], peak);
        }
      }
      if (audioWaveformKey !== key) { try { await ctxA.close(); } catch {} return; }
      audioWaveform = { peaks, duration: decoded.duration };
      try { await ctxA.close(); } catch {}
    } catch {
      if (audioWaveformKey === key) audioWaveform = null;
    }
  }

  async function syncAudio(s = getState()) {
    const a = s.audio;
    if (!a || !a.dataUrl) {
      if (!audioEl.paused) audioEl.pause();
      audioWaveform = null;
      audioWaveformKey = '';
      return;
    }
    if (lastAudioSrc !== a.dataUrl) {
      const requested = a.dataUrl;
      lastAudioSrc = requested;
      void ensureAudioWaveform(requested);
      const resolved = await resolveAssetUrl(requested);
      if (lastAudioSrc !== requested) return; // changed while resolving
      audioEl.src = resolved || requested;
    }
    audioEl.volume = Math.max(0, Math.min(1, a.volume ?? 1));
    audioEl.muted = !!a.muted;
    const target = Math.max(0, s.currentTime - (a.offset || 0));
    if (s.playing && !exporting) {
      if (Math.abs(audioEl.currentTime - target) > 0.25) {
        try { audioEl.currentTime = target; } catch {}
      }
      if (audioEl.paused) void audioEl.play().catch(() => {});
    } else {
      if (!audioEl.paused) audioEl.pause();
      if (Math.abs(audioEl.currentTime - target) > 0.1) {
        try { audioEl.currentTime = target; } catch {}
      }
    }
  }

  type CameraSample = NonNullable<ReturnType<typeof sampleCameraAt>>;
  function applyCameraSample(cam: CameraSample, time: number) {
    ctx.camera.position.set(cam.position[0], cam.position[1], cam.position[2]);
    rig.controls.target.set(cam.target[0], cam.target[1], cam.target[2]);
    ctx.camera.fov = cam.fov || 45;
    ctx.camera.updateProjectionMatrix();
    // Let orbit controls resolve look-at first, then layer cinematic roll/shake.
    rig.controls.update();
    if (cam.roll) ctx.camera.rotateZ(cam.roll);
    const amp = Math.max(0, cam.shake || 0);
    if (amp > 0) {
      const phase = time * 42;
      const jitterX = (Math.sin(phase * 1.37) + Math.sin(phase * 3.11) * 0.5) / 1.5;
      const jitterY = (Math.cos(phase * 1.61) + Math.sin(phase * 2.73) * 0.5) / 1.5;
      ctx.camera.translateX(jitterX * amp);
      ctx.camera.translateY(jitterY * amp);
    }
  }
  function applyPropertyTracksAt(time: number) {
    const tracks = ((getState() as any).tracks || []) as Array<{ target: string; property: string }>;
    if (!tracks.length) return;
    for (const tr of tracks) {
      const v = samplePropertyTrackValue(tr.target, tr.property, time);
      if (v == null || !Number.isFinite(v)) continue;
      if (tr.target === 'light.key') {
        if (tr.property === 'intensity') lighting.key.intensity = v;
        if (tr.property === 'x') lighting.key.position.x = v;
        if (tr.property === 'y') lighting.key.position.y = v;
        if (tr.property === 'z') lighting.key.position.z = v;
      } else if (tr.target === 'light.fill') {
        if (tr.property === 'intensity') lighting.fill.intensity = v;
      } else if (tr.target === 'light.rim') {
        if (tr.property === 'intensity') lighting.rim.intensity = v;
      } else if (tr.target === 'material.figure') {
        const mats = Object.values(figure.meshesByJoint).map((m: any) => m.material).filter(Boolean);
        mats.forEach((mat: any) => {
          if (tr.property === 'metalness') mat.metalness = v;
          if (tr.property === 'roughness') mat.roughness = v;
          if (tr.property === 'emissiveIntensity') mat.emissiveIntensity = v;
          if (tr.property === 'opacity') { mat.opacity = v; mat.transparent = v < 1; }
        });
      } else if (tr.target === 'camera') {
        if (tr.property === 'fov') { ctx.camera.fov = v; ctx.camera.updateProjectionMatrix(); }
      } else if (tr.target === 'settings') {
        if (tr.property === 'exposure') ctx.renderer.toneMappingExposure = v;
      } else if (tr.target === 'fog') {
        const fog = ctx.scene.fog as any;
        if (fog && tr.property === 'density' && fog.density != null) fog.density = Math.max(0, v);
        if (fog && tr.property === 'near' && fog.near != null) fog.near = v;
        if (fog && tr.property === 'far' && fog.far != null) fog.far = v;
      } else if (tr.target === 'water') {
        const w: any = (getState() as any).water;
        if (w) {
          if (tr.property === 'level') w.level = v;
          if (tr.property === 'waveHeight') w.waveHeight = v;
          if (tr.property === 'opacity') w.opacity = v;
          if (tr.property === 'roughness') w.roughness = v;
        }
      } else if (tr.target === 'post') {
        // applied later via settings read; patch runtime values where possible
        const s:any = getState().settings;
        s.post = s.post || {};
        if (tr.property === 'bloomStrength') s.post.bloomStrength = v;
        if (tr.property === 'bloomThreshold') s.post.bloomThreshold = v;
        if (tr.property === 'dofFocus') s.post.dofFocus = v;
        if (tr.property === 'dofMaxBlur') s.post.dofMaxBlur = v;
      } else if (tr.target.startsWith('prop:')) {
        const propId = tr.target.slice(5);
        const obj = propObjects.get(propId);
        if (!obj) continue;
        const [group, axis] = tr.property.split('.');
        if (group === 'position' && (axis === 'x' || axis === 'y' || axis === 'z')) (obj.position as any)[axis] = v;
        if (group === 'rotation' && (axis === 'x' || axis === 'y' || axis === 'z')) (obj.rotation as any)[axis] = v;
        if (group === 'scale' && (axis === 'x' || axis === 'y' || axis === 'z')) (obj.scale as any)[axis] = v;
      }
    }
  }

  function applyCameraFromState(force = false) {
    const s = getState();
    const cam: CameraSample | null = (window as any).__studioSampleCameraAt ? (window as any).__studioSampleCameraAt(s.currentTime) : sampleCameraAt(s.currentTime);
    if (!cam) return;
    // Only drive camera automatically during playback or when forced (shot jump), to avoid fighting orbit controls.
    if (!force && !s.playing) return;
    applyCameraSample(cam, s.currentTime);
  }
  // expose for minimal coupling
  (window as any).__studioSampleCameraAt = sampleCameraAt;

  function renderWaterDepthPass() {
    const w = getState().water;
    if (!w.enabled || ctx.isWebGPU) {
      water.setDepthTexture(null, ctx.camera, new THREE.Vector2(container.clientWidth || 1, container.clientHeight || 1), false);
      return;
    }
    const size = new THREE.Vector2();
    ctx.renderer.getDrawingBufferSize(size);
    if (waterDepthTarget.width !== size.x || waterDepthTarget.height !== size.y) {
      waterDepthTarget.setSize(size.x, size.y);
      if (waterDepthTarget.depthTexture) {
        (waterDepthTarget.depthTexture as any).image = { width: size.x, height: size.y };
        waterDepthTarget.depthTexture.needsUpdate = true;
      }
    }
    const prevTarget = ctx.renderer.getRenderTarget();
    const prevVisible = water.mesh.visible;
    const prevShoreVisible = shorelineMesh.visible;
    water.mesh.visible = false;
    shorelineMesh.visible = false;
    ctx.renderer.setRenderTarget(waterDepthTarget);
    ctx.renderer.clear();
    ctx.renderer.render(ctx.scene, ctx.camera);
    ctx.renderer.setRenderTarget(prevTarget);
    water.mesh.visible = prevVisible;
    shorelineMesh.visible = prevShoreVisible;
    water.setDepthTexture(waterDepthTarget.depthTexture, ctx.camera, size, true);
  }

  const blitScene = new THREE.Scene();
  const blitCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const blitMat = new THREE.ShaderMaterial({
    uniforms: { tDiffuse: { value: null as THREE.Texture | null }, uScale: { value: 1 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.0,1.0); }`,
    fragmentShader: `uniform sampler2D tDiffuse; uniform float uScale; varying vec2 vUv; void main(){ gl_FragColor = texture2D(tDiffuse, vUv) * uScale; }`,
    depthTest: false, depthWrite: false, toneMapped: false,
  });
  blitScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), blitMat));
  const blitToTarget = (texture: THREE.Texture, target: THREE.WebGLRenderTarget | null, scale = 1, clear = true) => {
    blitMat.uniforms.tDiffuse.value = texture;
    blitMat.uniforms.uScale.value = scale;
    ctx.renderer.setRenderTarget(target);
    if (clear) ctx.renderer.clear();
    ctx.renderer.render(blitScene, blitCam);
  };

  let mbSampleTarget: THREE.WebGLRenderTarget | null = null;
  let mbAccumTarget: THREE.WebGLRenderTarget | null = null;
  let mbAccumMat: THREE.ShaderMaterial | null = null;
  let mbAccumScene: THREE.Scene | null = null;
  let mbAccumCam: THREE.OrthographicCamera | null = null;
  let mbType: string = 'none';
  const ensureMotionBlurTargets = (w: number, h: number) => {
    const sizeW = Math.max(1, Math.floor(w));
    const sizeH = Math.max(1, Math.floor(h));
    const gl = ctx.renderer.getContext?.();
    const isWebGL2 = typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext;
    const hasFloat = !!ctx.renderer.extensions.get('EXT_color_buffer_float') || isWebGL2;
    const hasHalf = isWebGL2 || !!ctx.renderer.extensions.get('EXT_color_buffer_half_float');
    let type: THREE.TextureDataType = THREE.UnsignedByteType;
    let typeName = 'uint8';
    if (hasFloat) { type = THREE.FloatType; typeName = 'float'; }
    else if (hasHalf) { type = (THREE as any).HalfFloatType || THREE.UnsignedByteType; typeName = (THREE as any).HalfFloatType ? 'half-float' : 'uint8'; }
    const mk = () => new THREE.WebGLRenderTarget(sizeW, sizeH, {
      minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, format: THREE.RGBAFormat, type, depthBuffer: true, stencilBuffer: false,
    });
    const needsNew = !mbSampleTarget || !mbAccumTarget || mbSampleTarget.width !== sizeW || mbSampleTarget.height !== sizeH || mbType !== typeName;
    if (needsNew) {
      mbSampleTarget?.dispose(); mbAccumTarget?.dispose();
      mbSampleTarget = mk(); mbAccumTarget = mk();
      mbType = typeName;
    }
    if (!mbAccumMat) {
      mbAccumMat = new THREE.ShaderMaterial({
        uniforms: { tDiffuse: { value: null as THREE.Texture | null }, uWeight: { value: 1 } },
        vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.0,1.0); }`,
        fragmentShader: `uniform sampler2D tDiffuse; uniform float uWeight; varying vec2 vUv; void main(){ vec4 c=texture2D(tDiffuse,vUv); gl_FragColor=vec4(c.rgb*uWeight,c.a*uWeight); }`,
        blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation,
        depthTest: false, depthWrite: false, transparent: false, toneMapped: false,
      });
      mbAccumScene = new THREE.Scene();
      mbAccumCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
      mbAccumScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mbAccumMat));
    }
    return { sample: mbSampleTarget!, accum: mbAccumTarget!, typeName };
  };

  const renderFrame = (target: THREE.WebGLRenderTarget | null = null) => {
    applyPropertyTracksAt(getState().currentTime);
    syncParticles();
    // Phase 5 node graph (minimal evaluator)
    const stGraph = (getState() as any).graph;
    if (stGraph && Array.isArray(stGraph.nodes) && stGraph.nodes.length) {
      evaluateNodeGraph(stGraph, {
        time: getState().currentTime,
        frame: Math.round(getState().currentTime * Math.max(1, getState().settings.fps || 30)),
        fps: Math.max(1, getState().settings.fps || 30),
        getPropPosition: (id: string) => { const o = propObjects.get(id); return o ? [o.position.x, o.position.y, o.position.z] : null; },
        setPropPosition: (id: string, pos: [number,number,number]) => { const o = propObjects.get(id); if (o) { o.position.set(pos[0], pos[1], pos[2]); o.updateMatrixWorld(true); } },
        getPropTransform: (id: string) => { const o = propObjects.get(id); return o ? { position:[o.position.x,o.position.y,o.position.z], rotation:[o.rotation.x,o.rotation.y,o.rotation.z], scale:[o.scale.x,o.scale.y,o.scale.z] } : null; },
        setPropTransform: (id: string, t: any) => { const o = propObjects.get(id); if (!o) return; if (t.position) o.position.set(t.position[0],t.position[1],t.position[2]); if (t.rotation) o.rotation.set(t.rotation[0],t.rotation[1],t.rotation[2]); if (t.scale) o.scale.set(t.scale[0],t.scale[1],t.scale[2]); o.updateMatrixWorld(true); },
        setLightIntensity: (name: 'key'|'fill'|'rim', v: number) => { const l: any = (lighting as any)[name]; if (l) l.intensity = v; },
        setMaterial: (patch: Record<string, number>) => {
          const fig: any = getState().settings.figure || {};
          const next = { ...fig, ...patch };
          // apply to figure meshes live
          figure.root.traverse((obj: any) => { if (!obj.isMesh || !obj.material) return; const m = obj.material; if (typeof next.metalness==='number') m.metalness = next.metalness; if (typeof next.roughness==='number') m.roughness = next.roughness; if (typeof next.emissiveIntensity==='number') m.emissiveIntensity = next.emissiveIntensity; m.needsUpdate = true; });
        },
        setPropVisible: (id: string, visible: boolean) => { const o = propObjects.get(id); if (o) o.visible = visible; },
        setExposure: (v: number) => { ctx.renderer.toneMappingExposure = v; },
        sampleTrack: (target: string, property: string, time: number) => samplePropertyTrackValue(target, property, time),
        samplePath: (pathId: string, t: number) => {
          const path = (getState().paths || []).find((p:any)=>p.id===pathId);
          if (!path || path.points.length < 2) return null;
          const curve = new THREE.CatmullRomCurve3(path.points.map((pt:any)=>new THREE.Vector3(pt[0],pt[1],pt[2])), !!path.closed, 'catmullrom', 0.5);
          const u = Math.max(0, Math.min(1, t));
          const p = curve.getPointAt(u);
          return [p.x,p.y,p.z];
        },
        setCameraFov: (v:number) => { ctx.camera.fov = v; ctx.camera.updateProjectionMatrix(); },
        scatterInstances: (propId: string, count: number, radius: number, seed: number) => {
          const key = `scatter:${propId}:${count}:${radius}:${seed}`;
          if ((window as any).__ngGeomKey === key) return; (window as any).__ngGeomKey = key;
          const rnd = (i:number) => { const x = Math.sin(i*12.9898 + seed*78.233) * 43758.5453; return x - Math.floor(x); };
          const instances: any[] = [];
          for (let i=0;i<count;i++) { const a=rnd(i)*Math.PI*2; const r=Math.sqrt(rnd(i+1000))*radius; instances.push({ id:`sg-${propId}-${i}`, position:[Math.cos(a)*r,0,Math.sin(a)*r], rotation:[0,rnd(i+2000)*Math.PI*2,0], scale:[1,1,1], visible:true }); }
          setPropInstances(propId, instances, true);
        },
        gridInstances: (propId: string, nx: number, ny: number, nz: number, spacing: number) => {
          const key = `grid:${propId}:${nx}:${ny}:${nz}:${spacing}`;
          if ((window as any).__ngGeomKey === key) return; (window as any).__ngGeomKey = key;
          const instances: any[] = [];
          for (let x=0;x<nx;x++) for (let y=0;y<ny;y++) for (let z=0;z<nz;z++) instances.push({ id:`gg-${propId}-${x}-${y}-${z}`, position:[x*spacing,y*spacing,z*spacing], rotation:[0,0,0], scale:[1,1,1], visible:true });
          setPropInstances(propId, instances, true);
        },
        distributeOnPath: (propId: string, pathId: string, count: number) => {
          const key = `path:${propId}:${pathId}:${count}`;
          if ((window as any).__ngGeomKey === key) return; (window as any).__ngGeomKey = key;
          const path = (getState().paths || []).find((p:any)=>p.id===pathId);
          if (!path || path.points.length < 2) return;
          const curve = new THREE.CatmullRomCurve3(path.points.map((pt:any)=>new THREE.Vector3(pt[0],pt[1],pt[2])), !!path.closed, 'catmullrom', 0.5);
          const instances: any[] = [];
          for (let i=0;i<count;i++){ const t=count<=1?0:i/(count-1); const p=curve.getPointAt(Math.max(0,Math.min(1,t))); instances.push({ id:`pg-${propId}-${i}`, position:[p.x,p.y,p.z], rotation:[0,0,0], scale:[1,1,1], visible:true }); }
          setPropInstances(propId, instances, true);
        },
        setInstances: (propId: string, instances: any[]) => {
          const key = `pts:${propId}:${instances.length}:${JSON.stringify(instances[0]?.position||[])}`;
          if ((window as any).__ngGeomKey2 === key) return; (window as any).__ngGeomKey2 = key;
          setPropInstances(propId, instances, true);
        },
      } as any);
    }
    applySceneConstraints();
    applyAgents();
    const settings = getState().settings;
    const post = settings.post;
    const grade = settings.grade;
    const postFxAllowed = settings.quality !== 'low' && (!perfFxDisabled() || exporting);
    const prevTarget = ctx.renderer.getRenderTarget();
    if (composer) {
      // Export parity: keep DOF/bloom/grade the same as viewport when enabled.
      if (bloomPass) bloomPass.enabled = !!post?.bloomEnabled && postFxAllowed;
      if (bokehPass) bokehPass.enabled = !!post?.dofEnabled && postFxAllowed;
      if (gradePass) gradePass.enabled = !!grade?.enabled && postFxAllowed;
    }
    // Depth prepass for water reads the active color/depth target; when rendering to an offscreen
    // accumulation target we render depth from the main scene directly.
    renderWaterDepthPass();
    const postOn = ((!!(post?.bloomEnabled || post?.dofEnabled) || !!grade?.enabled) && postFxAllowed && !!composer);
    if (postOn && composer) {
      if (target) {
        // Render composer to its internal buffer, then blit into requested target.
        composer.renderToScreen = false;
        composer.render();
        const outTex = (composer as any).writeBuffer?.texture || (composer as any).readBuffer?.texture;
        if (outTex) blitToTarget(outTex, target, 1, true);
        else {
          // Fallback: direct render if composer output unavailable.
          ctx.renderer.setRenderTarget(target);
          ctx.renderer.clear();
          ctx.renderer.render(ctx.scene, ctx.camera);
        }
        composer.renderToScreen = true;
      } else {
        composer.renderToScreen = true;
        composer.render();
      }
    } else {
      ctx.renderer.setRenderTarget(target);
      if (target) ctx.renderer.clear();
      ctx.renderer.render(ctx.scene, ctx.camera);
    }
    ctx.renderer.setRenderTarget(prevTarget);
  };

  async function renderExportFrameWithMotionBlur(
    baseTime: number,
    fps: number,
    applyAtTime: (t: number) => void | Promise<void>,
  ) {
    const s = getState().settings;
    const mb = s.motionBlur;
    const requested = !!mb?.enabled && (mb.samples ?? 8) > 1 && (mb.shutter ?? 180) > 0;
    const enabled = requested && !ctx.isWebGPU; // accumulation path is WebGL-only
    const samples = enabled ? (mb.samples === 4 || mb.samples === 16 ? mb.samples : 8) : 1;
    const shutter = Math.max(0, Math.min(360, Number(mb?.shutter ?? 180)));
    if (!enabled || samples <= 1 || shutter <= 0) {
      if (requested && ctx.isWebGPU) toast('Motion blur fallback: WebGPU accumulation not supported; exporting without blur', 'error');
      await applyAtTime(baseTime);
      renderFrame();
      return { samplesUsed: 1, typeName: requested && ctx.isWebGPU ? 'webgpu-fallback' : 'direct' as const };
    }
    const size = new THREE.Vector2();
    ctx.renderer.getDrawingBufferSize(size);
    const { sample, accum, typeName } = ensureMotionBlurTargets(size.x, size.y);
    const prevTarget = ctx.renderer.getRenderTarget();
    const prevAutoClear = ctx.renderer.autoClear;
    ctx.renderer.setRenderTarget(accum);
    ctx.renderer.setClearColor(0x000000, 0);
    ctx.renderer.clear(true, true, true);
    const shutterSec = (shutter / 360) * (1 / Math.max(1, fps));
    // Accumulate samples
    if (mbAccumMat && mbAccumScene && mbAccumCam) {
      mbAccumMat.blending = THREE.CustomBlending;
      mbAccumMat.blendSrc = THREE.OneFactor;
      mbAccumMat.blendDst = THREE.OneFactor;
      mbAccumMat.blendEquation = THREE.AddEquation;
      mbAccumMat.needsUpdate = true;
    }
    for (let i = 0; i < samples; i++) {
      const offset = ((i + 0.5) / samples - 0.5) * shutterSec;
      await applyAtTime(baseTime + offset);
      renderFrame(sample);
      if (mbAccumMat && mbAccumScene && mbAccumCam) {
        mbAccumMat.uniforms.tDiffuse.value = sample.texture;
        mbAccumMat.uniforms.uWeight.value = 1 / samples;
        ctx.renderer.setRenderTarget(accum);
        ctx.renderer.autoClear = false;
        ctx.renderer.render(mbAccumScene, mbAccumCam);
        ctx.renderer.autoClear = prevAutoClear;
      }
    }
    // Present accumulated result to screen/canvas for capture.
    ctx.renderer.setRenderTarget(null);
    ctx.renderer.autoClear = true;
    ctx.renderer.clear();
    blitMat.uniforms.tDiffuse.value = accum.texture;
    blitMat.uniforms.uScale.value = 1;
    blitMat.blending = THREE.NoBlending;
    blitMat.needsUpdate = true;
    ctx.renderer.render(blitScene, blitCam);
    ctx.renderer.setRenderTarget(prevTarget);
    ctx.renderer.autoClear = prevAutoClear;
    return { samplesUsed: samples, typeName };
  }

  function getExportSize() {
    const s = getState().settings;
    const preset = s.exportPreset || 'viewport';
    if (preset === 'viewport') {
      return { w: container.clientWidth || window.innerWidth, h: container.clientHeight || window.innerHeight, pixelRatio: ctx.renderer.getPixelRatio() };
    }
    const aspect = s.renderAspect || '16:9';
    const ratio = aspect === '4:3' ? 4 / 3 : aspect === '1:1' ? 1 : aspect === '2.39:1' ? 2.39 : aspect === 'free' ? ((container.clientWidth || 16) / (container.clientHeight || 9)) : 16 / 9;
    const h = Math.max(64, Math.min(4096, Math.floor(s.exportHeight || (preset === '720p' ? 720 : preset === '1440p' ? 1440 : 1080))));
    const w = Math.max(64, Math.min(4096, Math.floor(s.exportWidth || Math.round(h * ratio))));
    // if preset is fixed and aspect is fixed, trust height+ratio; custom uses explicit w/h
    const finalW = preset === 'custom' ? w : Math.round(h * ratio);
    const finalH = preset === 'custom' ? h : h;
    return { w: finalW, h: finalH, pixelRatio: 1 };
  }

  function beginExportRender() {
    const prev = {
      w: container.clientWidth || window.innerWidth,
      h: container.clientHeight || window.innerHeight,
      pixelRatio: ctx.renderer.getPixelRatio(),
      aspect: ctx.camera.aspect,
    };
    const size = getExportSize();
    ctx.renderer.setPixelRatio(size.pixelRatio);
    ctx.renderer.setSize(size.w, size.h, false);
    composer?.setSize(size.w, size.h);
    bloomPass?.setSize(size.w, size.h);
    bokehPass?.setSize(size.w, size.h);
    waterDepthTarget.setSize(size.w, size.h);
    ctx.camera.aspect = size.w / size.h;
    ctx.camera.updateProjectionMatrix();
    return () => {
      ctx.renderer.setPixelRatio(prev.pixelRatio);
      ctx.renderer.setSize(prev.w, prev.h, false);
      composer?.setSize(prev.w, prev.h);
      bloomPass?.setSize(prev.w, prev.h);
      bokehPass?.setSize(prev.w, prev.h);
      waterDepthTarget.setSize(prev.w, prev.h);
      ctx.camera.aspect = prev.aspect;
      ctx.camera.updateProjectionMatrix();
      applySettingsToScene();
      renderFrame();
    };
  }

  const stopLoop = startAnimationLoop(ctx.renderer, ctx.scene, ctx.camera, figure, (dt) => {
    if (suppressLoop) return;
    environment.update(dt);
    water.update(getState().water, dt);
    monitorPerformance(dt);
    if (!getState().playing) rig.controls.update();
    // Physics simulation step (fixed timestep accumulator)
    const s = getState();
    if (s.physics.enabled && s.playing) {
      physAcc += Math.min(dt, 0.05);
      let steps = 0;
      while (physAcc >= fixedDt && steps < 8) { stepPhysics(fixedDt); physAcc -= fixedDt; steps++; }
    } else {
      physAcc = 0;
    }
    applyPropPoses(propObjects, getState().currentTime);
    syncModelAnimations();
    modelMixers.forEach((mixer, id) => {
      const p = getState().props.find((pp:any)=>pp.id===id) as any;
      if (p && typeof p.animationSpeed === 'number') mixer.timeScale = p.animationSpeed;
      mixer.update(dt);
    });
    applyCameraFromState(false);
    updateFoliageBillboards(foliageGroup, ctx.camera.position, getState().currentTime, getState().settings.environment?.wind ?? 0.2);
    syncPropLods();
    applySceneConstraints();
    applyAgents();
    syncAudio(s);
    syncSelectionRing();
    syncSkinnedFigure();
    syncMorphTargets();
    syncFigureTerrainPlacement();
  }, () => { if (!suppressLoop) renderFrame(); });

  function getCameraSnapshot() {
    return {
      position: [ctx.camera.position.x, ctx.camera.position.y, ctx.camera.position.z] as [number, number, number],
      target: [rig.controls.target.x, rig.controls.target.y, rig.controls.target.z] as [number, number, number],
    };
  }
  function applyCameraSnapshot(camera?: { position: [number, number, number]; target: [number, number, number] } | null) {
    if (!camera) return;
    ctx.camera.position.set(...camera.position);
    rig.controls.target.set(...camera.target);
    rig.controls.update();
  }

  async function saveProject(forceNew = false) {
    const s = getState();
    const title = (s.projectTitle || '').trim() || `Figure ${new Date().toLocaleString()}`;
    setState({ projectTitle: title });
    const sceneData = await inlineAssetValue(toSceneData(getCameraSnapshot())) as SceneData;

    try {
      if (!forceNew && s.currentProjectId) {
        if (s.lastSavedServerUpdatedAt) {
          try {
            const remote = await getProject(s.currentProjectId);
            const remoteUpdated = (remote.project as any).updated_at as string | undefined;
            if (remoteUpdated && remoteUpdated !== s.lastSavedServerUpdatedAt) {
              const choice = confirm('Server version changed since your last save.\n\nOK = overwrite server with your version\nCancel = load server version');
              if (!choice) {
                const cam = loadSceneData(remote.project.scene_data, remote.project.id, remote.project.title, remoteUpdated);
                applyCameraSnapshot(cam);
                toast('Loaded server version');
                return;
              }
            }
          } catch { /* ignore conflict check failure and attempt save */ }
        }
        const { project } = await updateProject(s.currentProjectId, title, sceneData);
        markSaved(project.id, project.title, (project as any).updated_at ?? null);
        toast('Project saved');
      } else {
        const { project } = await createProject(title, sceneData);
        markSaved(project.id, project.title, (project as any).updated_at ?? null);
        toast(forceNew ? 'Project saved as new copy' : 'Project created');
      }
      void saveDraft(getCameraSnapshot());
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  }

  function resetCamera() { ctx.camera.position.set(4, 3, 7); rig.controls.target.set(0, 1.4, 0); rig.controls.update(); }
  function frameFigure() {
    const s = getState();
    if (s.selectedPropId) {
      const obj = propObjects.get(s.selectedPropId);
      if (obj) {
        const pos = new THREE.Vector3();
        obj.getWorldPosition(pos);
        rig.controls.target.copy(pos);
        ctx.camera.position.set(pos.x + 2.5, pos.y + 1.8, pos.z + 3);
        rig.controls.update();
        return;
      }
    }
    if (s.selectedJoint && figure.pivots[s.selectedJoint]) {
      const pos = new THREE.Vector3();
      figure.pivots[s.selectedJoint].getWorldPosition(pos);
      rig.controls.target.copy(pos);
      ctx.camera.position.set(pos.x + 2.2, pos.y + 1.5, pos.z + 2.8);
      rig.controls.update();
      return;
    }
    rig.controls.target.set(0, 1.1, 0); ctx.camera.position.set(3.6, 2.2, 5.2); rig.controls.update();
  }

  topbar.querySelector('[data-action="save"]')?.addEventListener('click', () => saveProject(false));
  topbar.querySelector('[data-action="projects"]')?.addEventListener('click', () => projectsPanel.toggle());
  topbar.querySelector('[data-action="undo"]')?.addEventListener('click', () => { if (!undo()) toast('Nothing to undo'); });
  topbar.querySelector('[data-action="redo"]')?.addEventListener('click', () => { if (!redo()) toast('Nothing to redo'); });
  topbar.querySelector('[data-action="tool-translate"]')?.addEventListener('click', () => { setState({ tool: 'translate' }); toast('Move tool (select a prop)'); });
  topbar.querySelector('[data-action="tool-rotate"]')?.addEventListener('click', () => { setState({ tool: 'rotate' }); toast('Rotate tool'); });
  topbar.querySelector('[data-action="tool-scale"]')?.addEventListener('click', () => { setState({ tool: 'scale' }); toast('Scale tool (select a prop)'); });
  topbar.querySelector('[data-action="tool-paint"]')?.addEventListener('click', () => { setState({ tool: getState().tool === 'paint' ? 'orbit' : 'paint' }); toast(getState().tool === 'paint' ? 'Paint mode: click a body part to paint/place sticker' : 'Paint mode off'); });
  topbar.querySelector('[data-action="reset-camera"]')?.addEventListener('click', resetCamera);
  topbar.querySelector('[data-action="fit"]')?.addEventListener('click', frameFigure);
  topbar.querySelector('[data-action="toggle-hierarchy"]')?.addEventListener('click', () => setState({ hierarchyVisible: !getState().hierarchyVisible }));
  topbar.querySelector('[data-action="toggle-inspector"]')?.addEventListener('click', () => setState({ inspectorVisible: !getState().inspectorVisible }));
  topbar.querySelector('[data-action="toggle-timeline"]')?.addEventListener('click', () => setState({ timelineVisible: !getState().timelineVisible }));
  topbar.querySelector('[data-action="toggle-graph"]')?.addEventListener('click', () => {
    const el = overlay.querySelector<HTMLElement>('.graph-panel');
    if (!el) return;
    el.dataset.userToggled = '1';
    const show = el.style.display === 'none';
    el.style.display = show ? '' : 'none';
    if (show) Object.assign(el.style, { top:'68px', right:'350px', left:'auto', bottom:'auto' });
  });
  const nodesBtn = document.createElement('button');
  nodesBtn.className = 'ghost small';
  nodesBtn.textContent = 'Nodes';
  nodesBtn.title = 'Node graph editor';
  nodesBtn.addEventListener('click', () => {
    const el = overlay.querySelector<HTMLElement>('.node-graph-panel');
    if (!el) return;
    const show = el.style.display === 'none';
    el.style.display = show ? '' : 'none';
  });
  topbar.querySelector('[data-action="toggle-graph"]')?.insertAdjacentElement('afterend', nodesBtn);
  topbar.querySelector('[data-action="toggle-nla"]')?.addEventListener('click', () => setState({ nlaPanelVisible: !getState().nlaPanelVisible }));
  topbar.querySelector('[data-action="toggle-physics"]')?.addEventListener('click', () => setState({ physicsPanelVisible: !getState().physicsPanelVisible }));
  topbar.querySelector('[data-action="toggle-plugins"]')?.addEventListener('click', () => setState({ pluginPanelVisible: !getState().pluginPanelVisible }));
  topbar.querySelector('[data-action="toggle-collab"]')?.addEventListener('click', () => setState({ collabPanelVisible: !getState().collabPanelVisible }));
  topbar.querySelector('[data-action="toggle-skin"]')?.addEventListener('click', () => setState({ weightPaintVisible: !getState().weightPaintVisible }));
  topbar.querySelector('[data-action="toggle-mat"]')?.addEventListener('click', () => {
    const el = overlay.querySelector<HTMLElement>('.material-panel');
    if (!el) return;
    const show = el.style.display === 'none';
    el.style.display = show ? '' : 'none';
    if (show) Object.assign(el.style, { top:'68px', right:'350px', left:'auto', bottom:'auto' });
  });
  topbar.querySelector('[data-action="toggle-cam"]')?.addEventListener('click', () => {
    const show = cameraTimelinePanel.panel.style.display === 'none';
    cameraTimelinePanel.panel.style.display = show ? '' : 'none';
    if (show) Object.assign(cameraTimelinePanel.panel.style, { top:'68px', left:'240px', right:'auto', bottom:'auto' });
  });
  topbar.querySelector('[data-action="toggle-story"]')?.addEventListener('click', () => {
    const show = storyPanel.panel.style.display === 'none';
    storyPanel.panel.style.display = show ? '' : 'none';
    if (show) Object.assign(storyPanel.panel.style, { top:'68px', left:'240px', right:'auto', bottom:'auto' });
  });
  topbar.querySelector('[data-action="toggle-morph"]')?.addEventListener('click', () => {
    const show = morphPanel.panel.style.display === 'none';
    morphPanel.panel.style.display = show ? '' : 'none';
    if (show) Object.assign(morphPanel.panel.style, { top:'68px', right:'350px', left:'auto', bottom:'auto' });
    morphPanel.render();
  });
  const placePanel = (selector: string, css: Partial<CSSStyleDeclaration>) => {
    const el = overlay.querySelector<HTMLElement>(selector);
    if (el) Object.assign(el.style, css);
  };
  const showPanel = (selector: string, show: boolean, preset?: Partial<CSSStyleDeclaration>) => {
    const el = overlay.querySelector<HTMLElement>(selector);
    if (!el) return;
    el.style.display = show ? '' : 'none';
    if (show && preset) Object.assign(el.style, preset);
  };
  const hideFloatingPanels = () => {
    ['.material-panel','.camera-timeline-panel','.story-panel','.morph-panel','.graph-panel','.paint-panel','.nla-panel','.physics-panel','.plugin-panel','.collab-panel','.weight-paint-panel','.export-panel']
      .forEach((sel) => showPanel(sel, false));
  };
  const applyLayout = (name: 'focus' | 'animate' | 'scene') => {
    hideFloatingPanels();
    if (name === 'focus') {
      setState({ hierarchyVisible:false, inspectorVisible:false, timelineVisible:true, scenePanelVisible:false, nlaPanelVisible:false, physicsPanelVisible:false, pluginPanelVisible:false, collabPanelVisible:false, weightPaintVisible:false } as any);
      placePanel('.hierarchy-panel', { top:'68px', left:'10px', right:'', bottom:'', display:'none' });
      placePanel('.scene-panel', { top:'68px', left:'10px', right:'', bottom:'', display:'none' });
      placePanel('.inspector', { top:'68px', right:'10px', left:'', bottom:'', display:'none' });
      placePanel('.timeline', { left:'10px', right:'10px', bottom:'10px', top:'', display:'' });
      toast('Layout: Focus (viewport clear)');
      return;
    }
    if (name === 'animate') {
      setState({ hierarchyVisible:true, inspectorVisible:true, timelineVisible:true, scenePanelVisible:false, nlaPanelVisible:false, physicsPanelVisible:false, pluginPanelVisible:false, collabPanelVisible:false, weightPaintVisible:false } as any);
      placePanel('.hierarchy-panel', { top:'68px', left:'10px', right:'', bottom:'', display:'' });
      placePanel('.scene-panel', { top:'68px', left:'10px', right:'', bottom:'', display:'none' });
      placePanel('.inspector', { top:'68px', right:'10px', left:'', bottom:'', display:'' });
      placePanel('.timeline', { left:'240px', right:'350px', bottom:'10px', top:'', display:'' });
      showPanel('.camera-timeline-panel', true, { top:'68px', left:'240px', right:'', bottom:'' });
      toast('Layout: Animate');
      return;
    }
    // scene
    setState({ hierarchyVisible:true, inspectorVisible:false, timelineVisible:false, scenePanelVisible:true, nlaPanelVisible:false, physicsPanelVisible:false, pluginPanelVisible:false, collabPanelVisible:false, weightPaintVisible:false } as any);
    placePanel('.hierarchy-panel', { top:'68px', left:'10px', right:'', bottom:'', display:'' });
    placePanel('.scene-panel', { top:'calc(68px + 39vh)', left:'10px', right:'', bottom:'', display:'' });
    placePanel('.inspector', { top:'68px', right:'10px', left:'', bottom:'', display:'none' });
    placePanel('.timeline', { left:'10px', right:'10px', bottom:'10px', top:'', display:'none' });
    showPanel('.material-panel', true, { top:'68px', right:'10px', left:'', bottom:'' });
    toast('Layout: Scene');
  };

  topbar.querySelector('[data-action="toggle-scene"]')?.addEventListener('click', () => {
    const next = !getState().scenePanelVisible;
    setState({ scenePanelVisible: next });
    showPanel('.scene-panel', next, { top:'68px', left:'10px', right:'', bottom:'' });
  });
  topbar.querySelector('[data-action="layout-animate"]')?.addEventListener('click', () => applyLayout('animate'));
  topbar.querySelector('[data-action="layout-scene"]')?.addEventListener('click', () => applyLayout('scene'));
  topbar.querySelector('[data-action="reset-layout"]')?.addEventListener('click', () => applyLayout('focus'));
  topbar.querySelector('[data-action="toggle-safe-frames"]')?.addEventListener('click', () => {
    const on = !getState().settings.safeFramesEnabled;
    setState({ settings: { ...getState().settings, safeFramesEnabled: on }, dirty: true });
    syncGuides();
    toast(on ? 'Safe frames on' : 'Safe frames off');
  });
  topbar.querySelector('[data-action="toggle-export-settings"]')?.addEventListener('click', () => {
    const show = exportPanel.style.display === 'none';
    exportPanel.style.display = show ? '' : 'none';
    if (show) Object.assign(exportPanel.style, { top:'68px', right:'350px', left:'auto', bottom:'auto' });
  });
  topbar.querySelector('[data-action="cam-key"]')?.addEventListener('click', () => {
    upsertCameraKeyframe(getState().currentTime, { ...getCameraSnapshot(), fov: ctx.camera.fov });
    toast('Camera keyframe added');
  });
  topbar.querySelector('[data-action="add-shot"]')?.addEventListener('click', () => {
    addShot(`Shot ${getState().shots.length + 1}`);
    toast('Shot saved (camera/time marker)');
  });
  topbar.querySelector('[data-action="bake-pose"]')?.addEventListener('click', () => {
    const joints: any = {};
    for (const [name, pivot] of Object.entries(figure.pivots)) {
      joints[name] = { x: pivot.rotation.x, y: pivot.rotation.y, z: pivot.rotation.z };
    }
    bakePoseKeyframe(joints, getState().currentTime);
    toast('Pose baked to keyframe (IK/constraints included)');
  });
  topbar.querySelector('[data-action="export-png"]')?.addEventListener('click', async () => {
    const prevVis = { p: ghostPrev.root.visible, n: ghostNext.root.visible, r: ring.visible, time: getState().currentTime, playing: getState().playing };
    setExportingUi(true);
    const endExportRender = beginExportRender();
    ghostPrev.root.visible = false; ghostNext.root.visible = false; ring.visible = false;
    setState({ playing: false });
    try {
      const fps = Math.max(1, getState().settings.fps || 30);
      const t = getState().currentTime;
      const res = await renderExportFrameWithMotionBlur(t, fps, async (tt) => {
        setState({ currentTime: tt });
        applyPose(figure, getState().currentTime);
        applyPropPoses(propObjects, getState().currentTime);
        applySceneConstraints();
        applyCameraFromState(true);
        syncMorphTargets();
        syncSkinnedFigure();
        syncSelectionRing();
      });
      exportCanvasPng(ctx.renderer.domElement, safeName(getState().projectTitle));
      toast(res.samplesUsed > 1 ? `PNG exported (motion blur ${res.samplesUsed} samples, ${res.typeName})` : 'PNG exported');
    } finally {
      endExportRender();
      setExportingUi(false);
      ghostPrev.root.visible = prevVis.p; ghostNext.root.visible = prevVis.n; ring.visible = prevVis.r;
      setState({ currentTime: prevVis.time, playing: false });
    }
  });
  topbar.querySelector('[data-action="export-seq"]')?.addEventListener('click', async () => {
    const s = getState();
    const fps = Math.max(1, s.settings.fps || 30);
    const start = Math.max(0, Math.min(s.rangeStart ?? 0, s.duration));
    const end = Math.max(start, Math.min(s.rangeEnd ?? s.duration, s.duration));
    const totalFrames = Math.max(1, Math.round((end - start) * fps));
    const maxFrames = 600; // safety cap
    const frames = Math.min(totalFrames, maxFrames);
    if (totalFrames > maxFrames && !confirm(`This will export ${totalFrames} frames. Cap to ${maxFrames} frames? Cancel to abort.`)) return;
    setExportingUi(true);
    exportCancelRequested = false;
    const endExportRender = beginExportRender();
    const prev = { p: ghostPrev.root.visible, n: ghostNext.root.visible, r: ring.visible, playing: s.playing, time: s.currentTime };
    ghostPrev.root.visible = false; ghostNext.root.visible = false; ring.visible = false; setState({ playing: false });
    toast(`Rendering ${frames} PNG frames...`);
    const entries: { name: string; data: Uint8Array }[] = [];
    let cancelled = false;
    let mbNoticeShown = false;
    const t0 = performance.now();
    for (let i = 0; i < frames; i++) {
      if (exportCancelRequested) { cancelled = true; break; }
      const t = start + (i / fps);
      // eslint-disable-next-line no-await-in-loop
      const mb = await renderExportFrameWithMotionBlur(t, fps, async (tt) => {
        setState({ currentTime: Math.min(end, tt) });
        applyPose(figure, getState().currentTime);
        applyPropPoses(propObjects, getState().currentTime);
        applySceneConstraints();
        applyCameraFromState(true);
        syncMorphTargets();
        syncSkinnedFigure();
        syncSelectionRing();
      });
      if (!mbNoticeShown && mb.samplesUsed > 1) {
        toast(`Motion blur: ${mb.samplesUsed} samples (${mb.typeName} accumulation)`);
        mbNoticeShown = true;
      }
      const name = `${safeName(getState().projectTitle)}_${String(i).padStart(4,'0')}.png`;
      // eslint-disable-next-line no-await-in-loop
      const blob = await new Promise<Blob | null>((resolve) => ctx.renderer.domElement.toBlob(resolve, 'image/png'));
      if (blob) {
        const buf = new Uint8Array(await blob.arrayBuffer());
        entries.push({ name, data: buf });
      }
      if (i === 0) {
        const estMs = (performance.now() - t0) * frames;
        const msg = `Estimated export time: ${(estMs / 1000).toFixed(1)}s (${frames} frames)`;
        expEstimate.textContent = msg;
        toast(msg);
      }
      if (i % 10 === 0 || i === frames - 1) toast(`Rendering frames ${i + 1}/${frames}...`);
    }
    if (!cancelled && exportCancelRequested) cancelled = true;
    if (!cancelled && entries.length > 0) {
      toast('Packaging ZIP in background worker...');
      const zip = await buildZipAsync(entries, (value, total) => {
        if (value % 20 === 0 || value === total) toast(`Packaging ZIP ${value}/${total}...`);
      });
      if (!exportCancelRequested) {
        const url = URL.createObjectURL(zip);
        const a = document.createElement('a');
        a.href = url; a.download = `${safeName(getState().projectTitle)}_sequence.zip`; a.click();
        URL.revokeObjectURL(url);
        toast(`PNG sequence ZIP exported (${entries.length} frames)`);
      } else {
        cancelled = true;
      }
    } else {
      cancelled = cancelled || exportCancelRequested || entries.length === 0;
    }
    endExportRender();
    setExportingUi(false);
    ghostPrev.root.visible = prev.p; ghostNext.root.visible = prev.n; ring.visible = prev.r;
    setState({ currentTime: prev.time, playing: false });
    if (cancelled) toast('PNG sequence export cancelled', 'info');
  });
  topbar.querySelector('[data-action="export-glb"]')?.addEventListener('click', async () => {
    const prevVis = { p: ghostPrev.root.visible, n: ghostNext.root.visible };
    setExportingUi(true);
    ghostPrev.root.visible = false; ghostNext.root.visible = false;
    const temp: THREE.Object3D[] = [];
    try {
      // Realize instanced props as meshes for GLB export.
      for (const [id, obj] of propObjects.entries()) {
        const mesh = obj as any;
        if (!mesh?.isInstancedMesh) continue;
        mesh.visible = false;
        const prop = getState().props.find(p => p.id === id) as any;
        const instances = Array.isArray(prop?.instances) ? prop.instances : [];
        const dummy = new THREE.Object3D();
        const base = new THREE.Group();
        base.position.copy(obj.position);
        base.rotation.copy(obj.rotation);
        base.scale.copy(obj.scale);
        for (let i = 0; i < Math.min(mesh.count, instances.length); i++) {
          const inst = instances[i];
          if (inst?.visible === false) continue;
          const m = new THREE.Mesh(mesh.geometry.clone(), (mesh.material as any)?.clone?.() || mesh.material);
          m.position.set(inst.position?.[0] ?? 0, inst.position?.[1] ?? 0, inst.position?.[2] ?? 0);
          m.rotation.set(inst.rotation?.[0] ?? 0, inst.rotation?.[1] ?? 0, inst.rotation?.[2] ?? 0);
          const s = inst.scale || [1,1,1];
          m.scale.set(s[0] ?? 1, s[1] ?? 1, s[2] ?? 1);
          m.castShadow = true; m.receiveShadow = true;
          base.add(m);
        }
        ctx.scene.add(base);
        temp.push(base);
      }
      await exportSceneGltf(ctx.scene, safeName(getState().projectTitle));
      toast(temp.length ? 'GLB exported (instanced props realized)' : 'GLB exported');
    }
    catch (e) { toast((e as Error).message, 'error'); }
    finally {
      for (const t of temp) { ctx.scene.remove(t); t.traverse((o:any)=>{ o.geometry?.dispose?.(); o.material?.dispose?.(); }); }
      for (const obj of propObjects.values()) { if ((obj as any).isInstancedMesh) obj.visible = true; }
      setExportingUi(false); ghostPrev.root.visible = prevVis.p; ghostNext.root.visible = prevVis.n;
    }
  });
  topbar.querySelector('[data-action="export-webm"]')?.addEventListener('click', async () => {
    if (exporting) { toast('Export already in progress', 'error'); return; }
    const s0 = getState();
    const start = Math.max(0, Math.min(s0.rangeStart ?? 0, s0.duration));
    const end = Math.max(start + 0.001, Math.min(s0.rangeEnd ?? s0.duration, s0.duration));
    const prev = { p: ghostPrev.root.visible, n: ghostNext.root.visible, r: ring.visible, playing: s0.playing, time: s0.currentTime };
    setExportingUi(true);
    const endExportRender = beginExportRender();
    ghostPrev.root.visible = false; ghostNext.root.visible = false; ring.visible = false;
    try {
      toast('Recording video (realtime)...');
      setState({ currentTime: start, playing: true });
      const target = Math.max(0, start - (s0.audio?.offset || 0));
      try { audioEl.currentTime = target; } catch {}
      if (s0.audio?.dataUrl && !s0.audio?.muted) { try { await audioEl.play(); } catch {} }
      const res = await recordCanvasVideo(ctx.renderer.domElement, Math.max(500, (end - start) * 1000), s0.settings.fps || 30, audioEl, safeName(s0.projectTitle));
      toast(`Video exported (${res.ext.toUpperCase()})`);
    }
    catch (e) { toast((e as Error).message, 'error'); }
    finally {
      try { audioEl.pause(); } catch {}
      setState({ currentTime: prev.time, playing: false });
      endExportRender();
      setExportingUi(false);
      ghostPrev.root.visible = prev.p; ghostNext.root.visible = prev.n; ring.visible = prev.r;
    }
  });
  topbar.querySelector('[data-action="export-mp4"]')?.addEventListener('click', async () => {
    if (exporting) { toast('Export already in progress', 'error'); return; }
    const s = getState();
    const fps = Math.max(1, s.settings.fps || 30);
    const start = Math.max(0, Math.min(s.rangeStart ?? 0, s.duration));
    const end = Math.max(start, Math.min(s.rangeEnd ?? s.duration, s.duration));
    const totalFrames = Math.max(1, Math.round((end - start) * fps));
    const frames = Math.min(totalFrames, 1800);
    const prev = { p: ghostPrev.root.visible, n: ghostNext.root.visible, r: ring.visible, playing: s.playing, time: s.currentTime };
    setExportingUi(true);
    exportCancelRequested = false;
    const endExportRender = beginExportRender();
    ghostPrev.root.visible = false; ghostNext.root.visible = false; ring.visible = false; setState({ playing: false });
    try {
      toast(`Encoding frame-accurate MP4 (${frames} frames)...`);
      const size = getExportSize();
      let mbNoticeShown = false;
      let firstFrameMs = 0;
      const t0 = performance.now();
      const result = await exportFrameAccurateMp4({
        canvas: ctx.renderer.domElement,
        fps,
        frameCount: frames,
        width: Math.round(size.w),
        height: Math.round(size.h),
        name: safeName(getState().projectTitle),
        onProgress: (i, total) => { if (i % 10 === 0 || i === total) toast(`Encoding MP4 ${i}/${total}...`); },
        shouldCancel: () => exportCancelRequested,
        audio: getState().audio,
        startSec: start,
        renderFrame: async (i) => {
          const t = start + (i / fps);
          const frameStart = performance.now();
          const mb = await renderExportFrameWithMotionBlur(t, fps, async (tt) => {
            setState({ currentTime: Math.min(end, tt) });
            applyPose(figure, getState().currentTime);
            applyPropPoses(propObjects, getState().currentTime);
            applySceneConstraints();
            applyCameraFromState(true);
            syncMorphTargets();
            syncSkinnedFigure();
            syncSelectionRing();
          });
          if (i === 0) {
            firstFrameMs = performance.now() - frameStart;
            const estMs = firstFrameMs * frames;
            const msg = `Estimated MP4 export: ${(estMs / 1000).toFixed(1)}s (${frames} frames${mb.samplesUsed > 1 ? `, ${mb.samplesUsed} MB samples` : ''})`;
            expEstimate.textContent = msg;
            toast(msg);
          }
          if (!mbNoticeShown && mb.samplesUsed > 1) {
            toast(`Motion blur: ${mb.samplesUsed} samples (${mb.typeName} accumulation)`);
            mbNoticeShown = true;
          }
        },
      });
      if (result.cancelled) toast('MP4 export cancelled', 'info');
      else toast(`Frame-accurate MP4 exported (${frames} frames)${result.audioMuxed ? ' + audio' : ''}`);
    } catch (e) {
      toast((e as Error).message || 'MP4 export failed', 'error');
    } finally {
      endExportRender();
      setExportingUi(false);
      ghostPrev.root.visible = prev.p; ghostNext.root.visible = prev.n; ring.visible = prev.r;
      setState({ currentTime: prev.time, playing: false });
    }
  });
  topbar.querySelector<HTMLInputElement>('[data-import-glb]')?.addEventListener('change', async (e) => {
    const file = (e.target as HTMLInputElement).files?.[0];
    if (!file) return;
    if (!checkAssetSize(file, ASSET_LIMITS.model, 'GLB/GLTF import')) { (e.target as HTMLInputElement).value = ''; return; }
    try {
      const modelData = await putAssetFile(file);
      // add as model prop
      const id = crypto.randomUUID();
      const prop = { id, name: file.name.replace(/\.(glb|gltf)$/i,'') || 'model', kind: 'model' as const, color: '#ffffff', transform: { position:[0,0.5,0] as [number,number,number], rotation:[0,0,0] as [number,number,number], scale:[1,1,1] as [number,number,number] }, modelData };
      addAssetRecord({ name: prop.name, kind: 'model', source: 'import', notes: file.name });
      // push via state directly through import action
      const s0 = getState();
      pushHistory();
      setState({ props: [...s0.props, prop], selectedPropId: id, selectedJoint: null, selectedJoints: [], dirty: true });
      toast('GLB imported as scene prop (movable with gizmo)');
    } catch (err) { toast((err as Error).message, 'error'); }
    (e.target as HTMLInputElement).value = '';
  });

  topbar.querySelector<HTMLInputElement>('[data-import-audio]')?.addEventListener('change', async (e) => {
    const file = (e.target as HTMLInputElement).files?.[0];
    if (!file) return;
    if (!checkAssetSize(file, ASSET_LIMITS.audio, 'Audio file')) { (e.target as HTMLInputElement).value = ''; return; }
    try {
      const dataUrl = await putAssetFile(file);
      setAudio({ name: file.name, dataUrl, volume: 1, offset: 0, muted: false });
      addAssetRecord({ name: file.name, kind: 'audio', source: 'import', notes: 'Audio track' });
      toast(`Audio loaded: ${file.name}`);
    } catch (err) { toast((err as Error).message, 'error'); }
    (e.target as HTMLInputElement).value = '';
  });

  const onSave = () => saveProject(false);
  const onSaveAs = () => saveProject(true);
  const onNew = () => { void clearDraft(); resetStudio(); resetCamera(); toast('New project'); };
  const onExport = async () => {
    const s = getState();
    const sceneData = await inlineAssetValue(toSceneData(getCameraSnapshot()));
    downloadJson(`${safeName(s.projectTitle)}.3d-studio.json`, { title: s.projectTitle, sceneData });
    toast('Exported JSON');
  };
  const onImport = async (e: Event) => {
    const file = (e as CustomEvent<{ file: File }>).detail?.file;
    if (!file) return;
    try {
      const parsed = await readJsonFile<{ sceneData?: SceneData; title?: string } | SceneData>(file);
      const sceneData = (parsed as any).sceneData || parsed;
      const title = (parsed as any).title || (sceneData as any)?.meta?.title || file.name.replace(/\.json$/i, '');
      if (!sceneData || !Array.isArray((sceneData as SceneData).keyframes)) throw new Error('Invalid scene JSON');
      if (getState().dirty && !confirm('Discard unsaved changes and import this file?')) return;
      const cam = loadSceneData(sceneData as SceneData, null, title);
      applyCameraSnapshot(cam);
      setState({ dirty: true, currentProjectId: null, projectTitle: title });
      toast('Imported scene (not saved yet)');
    } catch (err) { toast((err as Error).message || 'Import failed', 'error'); }
  };
  const onDetached = () => { setState({ currentProjectId: null, dirty: true, lastSavedAt: null, lastSavedServerUpdatedAt: null }); };

  const onAddCamKey = () => { upsertCameraKeyframe(getState().currentTime, { ...getCameraSnapshot(), fov: ctx.camera.fov }); toast('Camera keyframe added'); };
  const onClearCamKeys = () => { pushHistory(); setState({ cameraKeyframes: [], dirty: true }); toast('Camera keyframes cleared'); };
  const onGotoShot = (e: Event) => { const t = (e as CustomEvent).detail?.time; if (typeof t === 'number') { setState({ currentTime: Math.max(0, Math.min(getState().duration, t)), playing: false }); applyCameraFromState(true); } };
  const onAddShot = () => { addShot(`Shot ${getState().shots.length + 1}`); toast('Shot added'); };
  const onApplyAnimationRemap = (e: Event) => {
    const propId = (e as CustomEvent).detail?.propId;
    if (!propId) return;
    const obj: any = propObjects.get(propId);
    if (obj?.userData?.applyAnimationRemap) {
      obj.userData.applyAnimationRemap();
      toast('Animation remap applied');
    } else {
      toast('No loaded model animation on selected prop', 'error');
    }
  };
  window.addEventListener('studio:add-camera-key', onAddCamKey);
  window.addEventListener('studio:clear-camera-keys', onClearCamKeys);
  window.addEventListener('studio:goto-shot', onGotoShot as EventListener);
  window.addEventListener('studio:add-shot', onAddShot);
  window.addEventListener('studio:apply-animation-remap', onApplyAnimationRemap as EventListener);
  window.addEventListener('studio:save', onSave);
  window.addEventListener('studio:save-as', onSaveAs);
  window.addEventListener('studio:new', onNew);
  window.addEventListener('studio:export', onExport);
  const onAutoSkin = (() => {
    const mesh = activeSkinMesh;
    if (!mesh?.skeleton?.bones?.length) { toast('No active skinned mesh/bones. Bind a skinned model or use figure skeleton.', 'error'); return; }
    const weights = autoAssignWeights(mesh);
    const bones = mesh.skeleton.bones.map((b: any) => b.name);
    setSkinSettings({ enabled: true, weights, selectedBone: getState().skin.selectedBone && bones.includes(getState().skin.selectedBone) ? getState().skin.selectedBone : (bones[0] || 'hips') });
    window.dispatchEvent(new CustomEvent('studio:skin-bones', { detail: { bones } }));
    skinWeightsApplied = true;
    toast('Auto weights applied (distance-based).');
  }) as EventListener;
  window.addEventListener('studio:import', onImport as EventListener);
  window.addEventListener('studio:detached', onDetached);
  window.addEventListener('studio:auto-skin-weights', onAutoSkin);
  const onAutoSkinY = (() => {
    const mesh = activeSkinMesh;
    const geo = mesh.geometry;
    const pos = geo.getAttribute('position') as THREE.BufferAttribute;
    const bones = mesh.skeleton?.bones || [];
    if (!bones.length) { toast('No bones on active mesh', 'error'); return; }
    // simple Y-band assignment: map vertex Y to nearest bone by bone world Y
    mesh.updateMatrixWorld(true);
    const boneWorldY = bones.map((b: any) => { const v = new THREE.Vector3(); b.getWorldPosition(v); return { name: b.name, y: v.y }; });
    const weights: Record<string, number[]> = {};
    bones.forEach((b:any)=>weights[b.name]=new Array(pos.count).fill(0));
    const v = new THREE.Vector3();
    for (let i=0;i<pos.count;i++) {
      v.set(pos.getX(i), pos.getY(i), pos.getZ(i));
      v.applyMatrix4(mesh.matrixWorld);
      // find two nearest bones by Y
      const sorted = boneWorldY.map(b => ({ name: b.name, d: Math.abs(v.y - b.y) })).sort((a,b)=>a.d-b.d).slice(0,2);
      const sum = sorted.reduce((a,b)=>a + 1/(b.d+0.001), 0) || 1;
      sorted.forEach(s => { weights[s.name][i] = (1/(s.d+0.001))/sum; });
    }
    setSkinSettings({ enabled: true, weights, selectedBone: bones[0]?.name || getState().skin.selectedBone });
    window.dispatchEvent(new CustomEvent('studio:skin-bones', { detail: { bones: bones.map((b:any)=>b.name) } }));
    skinWeightsApplied = true;
  }) as EventListener;
  window.addEventListener('studio:auto-skin-weights-y', onAutoSkinY);
  const onBindModel = (() => {
    const s = getState();
    const propId = s.selectedPropId;
    if (!propId) { toast('Select an imported GLB prop first', 'error'); return; }
    const obj = propObjects.get(propId);
    if (!obj) { toast('Selected prop not found', 'error'); return; }
    let found: THREE.SkinnedMesh | null = null;
    obj.traverse((n: any) => { if (!found && n.isSkinnedMesh) found = n as THREE.SkinnedMesh; });
    if (!found) { toast('No skinned mesh found in selected model', 'error'); return; }
    const foundMesh = found as THREE.SkinnedMesh;
    activeSkinMesh = foundMesh;
    activeSkinSource = 'model';
    window.dispatchEvent(new CustomEvent('studio:morph-targets'));
    // populate bone names as info
    const bones = (foundMesh.skeleton?.bones || []).map((b: any) => b.name).filter(Boolean);
    if (bones.length) {
      window.dispatchEvent(new CustomEvent('studio:skin-bones', { detail: { bones } }));
      // set selected bone to first if current not in list
      if (!bones.includes(getState().skin.selectedBone || '')) setSkinSettings({ selectedBone: bones[0], enabled: true });
      else setSkinSettings({ enabled: true });
    } else {
      setSkinSettings({ enabled: true });
    }
    toast(`Bound imported skinned mesh (${bones.length} bones)`);
  }) as EventListener;
  const onBindFigure = (() => {
    activeSkinMesh = skinned.mesh;
    activeSkinSource = 'figure';
    window.dispatchEvent(new CustomEvent('studio:morph-targets'));
    const bones = skinned.mesh.skeleton?.bones?.map((b: any) => b.name) || [];
    if (bones.length) window.dispatchEvent(new CustomEvent('studio:skin-bones', { detail: { bones } }));
    setSkinSettings({ enabled: true, selectedBone: getState().skin.selectedBone || bones[0] || 'hips' });
    toast('Using figure skeleton');
  }) as EventListener;
  const onExtractWeights = (() => {
    const mesh = activeSkinMesh;
    const geo = mesh.geometry;
    const si = geo.getAttribute('skinIndex') as THREE.BufferAttribute | undefined;
    const sw = geo.getAttribute('skinWeight') as THREE.BufferAttribute | undefined;
    if (!si || !sw) { toast('No skin weights found on active mesh', 'error'); return; }
    const bones = mesh.skeleton?.bones?.map((b:any)=>b.name) || [];
    const weights: Record<string, number[]> = {};
    bones.forEach((b:string)=>weights[b]=new Array(sw.count).fill(0));
    for (let i=0;i<sw.count;i++) {
      for (let k=0;k<4;k++) {
        const bi = si.getComponent(i,k);
        const w = sw.getComponent(i,k);
        const name = bones[bi];
        if (name && weights[name]) weights[name][i] = (weights[name][i] || 0) + w;
      }
    }
    setSkinSettings({ weights, enabled: true, selectedBone: bones[0] || getState().skin.selectedBone });
    window.dispatchEvent(new CustomEvent('studio:skin-bones', { detail: { bones } }));
    toast(`Extracted weights from ${bones.length} bones`);
  }) as EventListener;
  const onResetSkeletonPose = (() => {
    activeSkinMesh.skeleton?.bones?.forEach((b: any) => { b.rotation.set(0,0,0); b.position.set(0,0,0); });
    activeSkinMesh.skeleton?.bones?.forEach((b: any) => b.updateMatrixWorld(true));
    toast('Skeleton pose reset (bind/reset)');
  }) as EventListener;
  const onRetargetPose = (() => {
    const s = getState();
    const map = s.skin.boneMap || {};
    const bones = activeSkinMesh.skeleton?.bones || [];
    if (!bones.length) { toast('No active skeleton bones', 'error'); return; }
    let applied = 0;
    for (const b of bones as any[]) {
      const joint = map[b.name];
      if (!joint) continue;
      // copy local rotation as approximation (retarget foundation)
      setJointRotation(joint, 'x', b.rotation.x);
      setJointRotation(joint, 'y', b.rotation.y);
      setJointRotation(joint, 'z', b.rotation.z);
      applied++;
    }
    if (!applied) toast('No mapped bones matched. Use Auto-Map Bones first.', 'error');
    else toast(`Retargeted pose for ${applied} mapped bones`);
  }) as EventListener;
  window.addEventListener('studio:bind-selected-model', onBindModel);
  window.addEventListener('studio:bind-figure', onBindFigure);
  window.addEventListener('studio:extract-skin-weights', onExtractWeights);
  window.addEventListener('studio:reset-skeleton-pose', onResetSkeletonPose);
  window.addEventListener('studio:retarget-skin-pose', onRetargetPose);

  const onKey = (e: KeyboardEvent) => {
    const tag = (e.target as HTMLElement | null)?.tagName?.toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey) redo(); else undo(); }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); }
    if (!e.ctrlKey && !e.metaKey) {
      if (e.key.toLowerCase() === 'g') setState({ tool: 'translate' });
      if (e.key.toLowerCase() === 'r') setState({ tool: 'rotate' });
      if (e.key.toLowerCase() === 's') setState({ tool: 'scale' });
    }
  };
  window.addEventListener('keydown', onKey);

  const draftTimer = window.setInterval(() => { if (getState().dirty) void saveDraft(getCameraSnapshot()); }, 5000);
  const serverAutosave = window.setInterval(async () => {
    const s = getState();
    if (!s.dirty || !s.currentProjectId) return;
    try {
      const title = (s.projectTitle || '').trim() || 'Untitled Figure';
      const sceneData = await inlineAssetValue(toSceneData(getCameraSnapshot())) as SceneData;
      const { project } = await updateProject(s.currentProjectId, title, sceneData);
      markSaved(project.id, project.title, (project as any).updated_at ?? null);
      void saveDraft(getCameraSnapshot());
    } catch { /* silent; local draft still exists */ }
  }, 30000);

  const params = new URLSearchParams(window.location.search);
  const projectId = params.get('project');
  if (projectId) {
    try {
      const { project } = await getProject(projectId);
      const cam = loadSceneData(project.scene_data, project.id, project.title, (project as any).updated_at ?? null);
      applyCameraSnapshot(cam);
      toast(`Loaded "${project.title}"`);
    } catch (err) { toast((err as Error).message, 'error'); }
  } else {
    const draft = await loadDraft();
    if (draft?.sceneData) {
      const cam = loadSceneData(draft.sceneData, draft.projectId ?? null, draft.title, draft.serverUpdatedAt ?? null);
      applyCameraSnapshot(cam);
      if (draft.projectId) setState({ dirty: true });
      toast('Recovered local draft');
    }
  }

  const beforeUnload = (e: BeforeUnloadEvent) => { if (!getState().dirty) return; e.preventDefault(); e.returnValue = ''; };
  window.addEventListener('beforeunload', beforeUnload);

  // Initial paint
  applySettingsToScene();
  syncPropObjects();
  syncPropMaterials();
  syncTerrain();
  syncFoliage();
  syncWater();
  syncPaths();
  syncParticles();
  syncShoreline();
  syncPropLods();
  applySceneConstraints();
  syncPanels();
  syncExportPanel();
  updateTimeline();
  updateInspector();
  updateHierarchy();
  updateScenePanel();
  updateGraph();
    updateNodeGraph();
  nlaPanel.render();
  physicsPanel.render();
  pluginPanel.render();
  collabPanel.render();
  weightPaintPanel.render();
  materialPanel.render();
  cameraTimelinePanel.render();
  storyPanel.render();
  morphPanel.render();
  syncMorphTargets();
  updateStoryCue(getState().currentTime);
  syncGuides();
  syncSelectionRing();
  syncGizmo();
  syncOnionSkins();
  syncSkinnedFigure();
  reloadPlugins().catch(() => {});

  const onSetTool = ((e: CustomEvent) => { const tool = e.detail?.tool; if (tool) setState({ tool }); }) as EventListener;
  window.addEventListener('studio:set-tool', onSetTool);

  return () => {
    window.removeEventListener('studio:add-camera-key', onAddCamKey);
    window.removeEventListener('studio:clear-camera-keys', onClearCamKeys);
    window.removeEventListener('studio:goto-shot', onGotoShot as EventListener);
    window.removeEventListener('studio:add-shot', onAddShot);
    window.removeEventListener('studio:save', onSave);
    window.removeEventListener('studio:save-as', onSaveAs);
    window.removeEventListener('studio:new', onNew);
    window.removeEventListener('studio:export', onExport);
    window.removeEventListener('studio:import', onImport as EventListener);
    window.removeEventListener('studio:detached', onDetached);
    window.removeEventListener('studio:set-tool', onSetTool);
    window.removeEventListener('studio:auto-skin-weights', onAutoSkin);
    window.removeEventListener('studio:auto-skin-weights-y', onAutoSkinY);
    window.removeEventListener('studio:bind-selected-model', onBindModel);
    window.removeEventListener('studio:bind-figure', onBindFigure);
    window.removeEventListener('studio:extract-skin-weights', onExtractWeights);
    window.removeEventListener('studio:reset-skeleton-pose', onResetSkeletonPose);
    window.removeEventListener('studio:retarget-skin-pose', onRetargetPose);
    window.removeEventListener('beforeunload', beforeUnload);
    window.removeEventListener('keydown', onKey);
    document.removeEventListener('click', onDocumentClick);
    window.removeEventListener('studio:terrain-mode', onTerrainMode as EventListener);
    window.removeEventListener('studio:terrain-brush', onTerrainBrush as EventListener);
    window.removeEventListener('studio:terrain-auto-texture', onTerrainAutoTexture as EventListener);
    window.clearInterval(draftTimer);
    window.clearInterval(serverAutosave);
    try { collabPanel.disconnect(); } catch {}
    (updateTimeline as any).dispose?.();
    stopLoop();
    unsubscribe();
    morphPanel.dispose();
    modelMixers.forEach((m) => m.stopAllAction());
    modelMixers.clear();
    audioEl.pause();
    audioEl.src = '';
    window.removeEventListener('resize', syncComposerSize);
    window.removeEventListener('resize', syncGuides);
    bokehPass?.dispose?.();
    gradePass?.dispose?.();
    (composer as any)?.dispose?.();
    if (lutTex) { try { lutTex.dispose(); } catch {} }
    if (hdriTex) { try { hdriTex.dispose(); } catch {} }
    pmrem.dispose();
    draco.dispose();
    ktx2.dispose();
    paintSystem.dispose();
    terrain.dispose();
    water.dispose();
    shorelineGeo.dispose();
    shorelineTex.dispose();
    shorelineMat.dispose();
    waterDepthTarget.depthTexture?.dispose();
    waterDepthTarget.dispose();
    foliageGroup.traverse((obj: any) => { if (obj.geometry) obj.geometry.dispose?.(); if (obj.material) (Array.isArray(obj.material)?obj.material:[obj.material]).forEach((m:any)=>m.dispose?.()); });
    gizmo.dispose();
    rig.controls.dispose();
    disposeScene(ctx.scene);
    ctx.dispose();
  };
}

type LodWorkerReq = { id:number; geometries:Array<{key:string; position:Float32Array; normal?:Float32Array; uv?:Float32Array; index?:Uint32Array; remove:number;}> };
type LodWorkerRes = { id:number; geometries:Array<{key:string; position:Float32Array; normal?:Float32Array; uv?:Float32Array; index?:Uint32Array;}>; error?:string };
function runLodSimplifyWorker(req: LodWorkerReq): Promise<LodWorkerRes> {
  return new Promise((resolve) => {
    try {
      const worker = new Worker(new URL('../../workers/lodSimplifyWorker.ts', import.meta.url), { type: 'module' });
      worker.onmessage = (e: MessageEvent<LodWorkerRes>) => { resolve(e.data); worker.terminate(); };
      worker.onerror = () => { resolve({ id: req.id, geometries: [], error: 'worker error' }); worker.terminate(); };
      worker.postMessage(req);
    } catch {
      resolve({ id: req.id, geometries: [], error: 'worker unavailable' });
    }
  });
}

function safeName(name: string) {
  return (name || 'figure').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'figure';
}



