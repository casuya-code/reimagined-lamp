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

async function tryMuxAudio(muxer: any, audio: { dataUrl: string; offset?: number; volume?: number; muted?: boolean }, startSec: number, durationSec: number) {
  if (!audio?.dataUrl || audio.muted) return false;
  if (typeof AudioEncoder === 'undefined' || typeof (window as any).AudioContext === 'undefined' && typeof (window as any).webkitAudioContext === 'undefined') return false;
  try {
    const res = await fetch(audio.dataUrl);
    const buf = await res.arrayBuffer();
    const Ctx: any = (window as any).AudioContext || (window as any).webkitAudioContext;
    const ctx = new Ctx();
    const decoded: AudioBuffer = await ctx.decodeAudioData(buf.slice(0));
    const sampleRate = decoded.sampleRate;
    const numberOfChannels = Math.min(2, decoded.numberOfChannels || 1);
    const offset = audio.offset || 0;
    const vol = Math.max(0, Math.min(1, audio.volume ?? 1));
    // extract segment
    const startSample = Math.max(0, Math.floor((startSec - offset) * sampleRate));
    const endSample = Math.min(decoded.length, Math.floor((startSec - offset + durationSec) * sampleRate));
    const frameCount = Math.max(0, endSample - startSample);
    if (frameCount <= 0) { await ctx.close(); return false; }

    const config: AudioEncoderConfig = { codec: 'mp4a.40.2', sampleRate, numberOfChannels, bitrate: 128000 };
    const support = await AudioEncoder.isConfigSupported(config).catch(() => null);
    if (!support?.supported) { await ctx.close(); return false; }

    let err: Error | null = null;
    const encoder = new AudioEncoder({
      output: (chunk: any, meta: any) => muxer.addAudioChunk(chunk, meta),
      error: (e: any) => { err = e instanceof Error ? e : new Error(String(e)); },
    });
    encoder.configure(config);

    const chunkFrames = 1024;
    const planar = new Float32Array(frameCount * numberOfChannels);
    for (let ch = 0; ch < numberOfChannels; ch++) {
      const data = decoded.getChannelData(Math.min(ch, decoded.numberOfChannels - 1));
      for (let i = 0; i < frameCount; i++) {
        planar[ch * frameCount + i] = (data[startSample + i] || 0) * vol;
      }
    }

    for (let i = 0; i < frameCount; i += chunkFrames) {
      const size = Math.min(chunkFrames, frameCount - i);
      const chunkData = new Float32Array(size * numberOfChannels);
      for (let ch = 0; ch < numberOfChannels; ch++) {
        chunkData.set(planar.subarray(ch * frameCount + i, ch * frameCount + i + size), ch * size);
      }
      const timestamp = Math.round(((startSample + i) / sampleRate) * 1_000_000);
      const audioData = new AudioData({ format: 'f32-planar', sampleRate, numberOfFrames: size, numberOfChannels, timestamp, data: chunkData });
      encoder.encode(audioData);
      audioData.close();
      if (err) throw err;
    }
    await encoder.flush();
    try { encoder.close(); } catch {}
    await ctx.close();
    return !err;
  } catch {
    return false;
  }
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
  audio?: { dataUrl: string; offset?: number; volume?: number; muted?: boolean } | null;
  startSec?: number;
}): Promise<{ cancelled: boolean; audioMuxed: boolean }> {
  const { canvas, fps, frameCount, width, height, name, renderFrame, onProgress, shouldCancel, audio, startSec = 0 } = opts;
  if (typeof VideoEncoder === 'undefined' || typeof VideoFrame === 'undefined') {
    throw new Error('WebCodecs VideoEncoder not available in this browser');
  }

  // Decode audio first so muxer can be configured with the real sample rate/channels.
  let decodedAudio: { buffer: AudioBuffer; sampleRate: number; numberOfChannels: number } | null = null;
  if (audio?.dataUrl && !audio.muted && typeof AudioEncoder !== 'undefined') {
    try {
      const res = await fetch(audio.dataUrl);
      const buf = await res.arrayBuffer();
      const Ctx: any = (window as any).AudioContext || (window as any).webkitAudioContext;
      if (Ctx) {
        const ctx = new Ctx();
        const decoded: AudioBuffer = await ctx.decodeAudioData(buf.slice(0));
        decodedAudio = { buffer: decoded, sampleRate: decoded.sampleRate, numberOfChannels: Math.min(2, decoded.numberOfChannels || 1) };
        await ctx.close();
      }
    } catch { decodedAudio = null; }
  }

  let muxAudio = false;
  if (decodedAudio) {
    const support = await AudioEncoder.isConfigSupported({ codec: 'mp4a.40.2', sampleRate: decodedAudio.sampleRate, numberOfChannels: decodedAudio.numberOfChannels, bitrate: 128000 }).catch(() => null);
    muxAudio = !!support?.supported;
  }

  let muxer: any;
  muxer = new Mp4Muxer.Muxer({
    target: new Mp4Muxer.ArrayBufferTarget(),
    video: { codec: 'avc', width, height },
    audio: muxAudio && decodedAudio ? { codec: 'aac', numberOfChannels: decodedAudio.numberOfChannels, sampleRate: decodedAudio.sampleRate } : undefined,
    fastStart: 'in-memory',
  });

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
    config.codec = 'avc1.4d001f';
    const support2 = await VideoEncoder.isConfigSupported(config).catch(() => null);
    if (!support2?.supported) throw new Error('H.264 MP4 encoding not supported by this browser');
  }
  encoder.configure(config);

  for (let i = 0; i < frameCount; i++) {
    if (shouldCancel?.()) {
      try { encoder.close(); } catch {}
      return { cancelled: true, audioMuxed: false };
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
    if (encoder.encodeQueueSize > 5) {
      await new Promise((r) => setTimeout(r, 10));
    }
  }

  await encoder.flush();
  if (encoderError) throw encoderError;
  let audioMuxed = false;
  if (muxAudio && decodedAudio) {
    try {
      const { buffer: decoded, sampleRate, numberOfChannels } = decodedAudio;
      const offset = audio?.offset || 0;
      const vol = Math.max(0, Math.min(1, audio?.volume ?? 1));
      const startSample = Math.max(0, Math.floor((startSec - offset) * sampleRate));
      const endSample = Math.min(decoded.length, Math.floor((startSec - offset + frameCount / fps) * sampleRate));
      const frameCountAudio = Math.max(0, endSample - startSample);
      if (frameCountAudio > 0) {
        let aerr: Error | null = null;
        const aenc = new AudioEncoder({
          output: (chunk: any, meta: any) => muxer.addAudioChunk(chunk, meta),
          error: (e: any) => { aerr = e instanceof Error ? e : new Error(String(e)); },
        });
        aenc.configure({ codec: 'mp4a.40.2', sampleRate, numberOfChannels, bitrate: 128000 });
        const chunkFrames = 1024;
        for (let i = 0; i < frameCountAudio; i += chunkFrames) {
          const size = Math.min(chunkFrames, frameCountAudio - i);
          const chunkData = new Float32Array(size * numberOfChannels);
          for (let ch = 0; ch < numberOfChannels; ch++) {
            const data = decoded.getChannelData(Math.min(ch, decoded.numberOfChannels - 1));
            for (let j = 0; j < size; j++) chunkData[ch * size + j] = (data[startSample + i + j] || 0) * vol;
          }
          const timestamp = Math.round(((startSample + i) / sampleRate) * 1_000_000);
          const audioData = new AudioData({ format: 'f32-planar', sampleRate, numberOfFrames: size, numberOfChannels, timestamp, data: chunkData });
          aenc.encode(audioData);
          audioData.close();
          if (aerr) throw aerr;
        }
        await aenc.flush();
        try { aenc.close(); } catch {}
        audioMuxed = !aerr;
      }
    } catch { audioMuxed = false; }
  }
  muxer.finalize();
  const bufferOut = muxer.target.buffer;
  downloadBlob(new Blob([bufferOut], { type: 'video/mp4' }), `${name}.mp4`);
  try { encoder.close(); } catch {}
  return { cancelled: false, audioMuxed };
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
