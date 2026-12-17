import * as THREE from 'three';

export interface RendererContext {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  isWebGPU: boolean;
  resize: () => void;
  dispose: () => void;
}

export async function setupRenderer(container: HTMLElement): Promise<RendererContext> {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#0b0d12');

  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 200);
  camera.position.set(4, 3, 7);

  let renderer: THREE.WebGLRenderer;
  let isWebGPU = false;
  try {
    // WebGPURenderer when available via dynamic import; WebGL2 fallback otherwise.
    const modulePath = 'three/webgpu';
    const webgpuModule: any = await import(/* @vite-ignore */ modulePath).catch(() => null);
    if (webgpuModule?.WebGPURenderer) {
      const r = new webgpuModule.WebGPURenderer({ antialias: true });
      await r.init();
      container.appendChild(r.domElement);
      renderer = r as THREE.WebGLRenderer;
      isWebGPU = true;
    } else {
      throw new Error('WebGPU unavailable');
    }
  } catch {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, preserveDrawingBuffer: true });
    container.appendChild(renderer.domElement);
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const resize = () => {
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  };
  resize();
  const observer = new ResizeObserver(resize);
  observer.observe(container);

  return {
    renderer,
    scene,
    camera,
    isWebGPU,
    resize,
    dispose: () => {
      observer.disconnect();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
