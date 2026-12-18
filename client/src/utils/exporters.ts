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

export async function recordCanvasVideo(canvas: HTMLCanvasElement, durationMs = 3000, fps = 30, audioEl?: HTMLAudioElement | null, name = 'animation'): Promise<{ ext: string; mime: string }> {
  const canvasStream = canvas.captureStream(fps);
  const tracks: MediaStreamTrack[] = [...canvasStream.getVideoTracks()];
  // best-effort: include audio if same-origin/media element supports capture
  try {
    const a: any = audioEl as any;
    const audioStream: MediaStream | undefined = a?.captureStream?.() || a?.mozCaptureStream?.();
    if (audioStream) tracks.push(...audioStream.getAudioTracks());
  } catch { /* ignore */ }
  const stream = new MediaStream(tracks);

  const candidates = [
    'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
    'video/mp4;codecs=h264',
    'video/mp4',
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8,opus',
    'video/webm',
  ];
  const mime = candidates.find((m) => (window as any).MediaRecorder?.isTypeSupported?.(m)) || 'video/webm';
  const ext = mime.startsWith('video/mp4') ? 'mp4' : 'webm';
  const chunks: BlobPart[] = [];
  const recorder = new MediaRecorder(stream, { mimeType: mime });
  return new Promise((resolve, reject) => {
    recorder.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
    recorder.onerror = () => reject(new Error('Recording failed'));
    recorder.onstop = () => {
      downloadBlob(new Blob(chunks, { type: mime }), `${name}.${ext}`);
      stream.getTracks().forEach((t) => { if (!canvasStream.getTracks().includes(t)) t.stop(); });
      resolve({ ext, mime });
    };
    recorder.start();
    setTimeout(() => {
      if (recorder.state !== 'inactive') recorder.stop();
    }, durationMs);
  });
}

export async function recordCanvasWebm(canvas: HTMLCanvasElement, durationMs = 3000, fps = 30): Promise<void> {
  await recordCanvasVideo(canvas, durationMs, fps, null, 'animation');
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
