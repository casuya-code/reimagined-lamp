import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';

export async function exportSceneGltf(scene: THREE.Object3D, name = 'scene') {
  const exporter = new GLTFExporter();
  const glb = await new Promise<ArrayBuffer>((resolve, reject) => {
    exporter.parse(
      scene,
      (result) => {
        if (result instanceof ArrayBuffer) resolve(result);
        else resolve(new TextEncoder().encode(JSON.stringify(result)).buffer);
      },
      (err) => reject(err),
      { binary: true }
    );
  });
  downloadBlob(new Blob([glb], { type: 'model/gltf-binary' }), `${name}.glb`);
}

export function exportCanvasPng(canvas: HTMLCanvasElement, name = 'frame') {
  canvas.toBlob((blob) => {
    if (!blob) return;
    downloadBlob(blob, `${name}.png`);
  }, 'image/png');
}

export async function recordCanvasWebm(canvas: HTMLCanvasElement, durationMs = 3000, fps = 30): Promise<void> {
  const stream = canvas.captureStream(fps);
  const chunks: BlobPart[] = [];
  const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
    ? 'video/webm;codecs=vp9'
    : 'video/webm';
  const recorder = new MediaRecorder(stream, { mimeType: mime });
  return new Promise((resolve, reject) => {
    recorder.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
    recorder.onerror = () => reject(new Error('Recording failed'));
    recorder.onstop = () => {
      downloadBlob(new Blob(chunks, { type: mime }), 'animation.webm');
      resolve();
    };
    recorder.start();
    setTimeout(() => {
      if (recorder.state !== 'inactive') recorder.stop();
    }, durationMs);
  });
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
