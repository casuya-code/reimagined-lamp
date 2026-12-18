import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import * as Mp4Muxer from 'mp4-muxer';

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

export async function exportFrameAccurateMp4(opts: {
  canvas: HTMLCanvasElement;
  fps: number;
  frameCount: number;
  width: number;
  height: number;
  name: string;
  renderFrame: (index: number) => Promise<void> | void;
  onProgress?: (i: number, total: number) => void;
  shouldCancel?: () => boolean;
}): Promise<{ cancelled: boolean }> {
  const { canvas, fps, frameCount, width, height, name, renderFrame, onProgress, shouldCancel } = opts;
  if (typeof VideoEncoder === 'undefined' || typeof VideoFrame === 'undefined') {
    throw new Error('WebCodecs VideoEncoder not available in this browser');
  }

  let muxer: any;
  try {
    muxer = new Mp4Muxer.Muxer({
      target: new Mp4Muxer.ArrayBufferTarget(),
      video: { codec: 'avc', width, height },
      fastStart: 'in-memory',
    });
  } catch (e) {
    throw new Error('MP4 muxer init failed: ' + (e as Error).message);
  }

  let encoderError: Error | null = null;
  const encoder = new VideoEncoder({
    output: (chunk: any, meta: any) => muxer.addVideoChunk(chunk, meta),
    error: (e: any) => { encoderError = e instanceof Error ? e : new Error(String(e)); },
  });

  const config: VideoEncoderConfig = {
    codec: 'avc1.42001f',
    width,
    height,
    framerate: fps,
    bitrate: Math.min(12_000_000, Math.max(2_000_000, width * height * fps * 0.07)),
  };
  const support = await VideoEncoder.isConfigSupported(config).catch(() => null);
  if (!support?.supported) {
    // try higher profile
    config.codec = 'avc1.4d001f';
    const support2 = await VideoEncoder.isConfigSupported(config).catch(() => null);
    if (!support2?.supported) throw new Error('H.264 MP4 encoding not supported by this browser');
  }
  encoder.configure(config);

  for (let i = 0; i < frameCount; i++) {
    if (shouldCancel?.()) {
      try { encoder.close(); } catch {}
      return { cancelled: true };
    }
    await renderFrame(i);
    const bitmap = await createImageBitmap(canvas);
    const timestamp = Math.round((i * 1_000_000) / fps);
    const duration = Math.round(1_000_000 / fps);
    const frame = new VideoFrame(bitmap, { timestamp, duration });
    encoder.encode(frame, { keyFrame: i % Math.max(1, fps * 2) === 0 });
    frame.close();
    bitmap.close();
    onProgress?.(i + 1, frameCount);
    if (encoderError) throw encoderError;
    // let encoder drain a bit
    if (encoder.encodeQueueSize > 5) {
      await new Promise((r) => setTimeout(r, 10));
    }
  }

  await encoder.flush();
  if (encoderError) throw encoderError;
  muxer.finalize();
  const buffer = muxer.target.buffer;
  downloadBlob(new Blob([buffer], { type: 'video/mp4' }), `${name}.mp4`);
  try { encoder.close(); } catch {}
  return { cancelled: false };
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
