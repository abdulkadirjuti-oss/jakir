export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  const mb = kb / 1024;
  if (mb < 1024) return `${mb.toFixed(2)} MB`;
  return `${(mb / 1024).toFixed(2)} GB`;
}

export interface ImageProcessOptions {
  format: 'image/webp' | 'image/jpeg' | 'image/png';
  quality: number; // 0.1 to 1.0
  targetWidth?: number;
  targetHeight?: number;
  targetMaxKb?: number;
  rotateDeg?: 0 | 90 | 180 | 270;
  flipH?: boolean;
  brightness?: number; // 50..150, default 100
  contrast?: number; // 50..150, default 100
  grayscale?: boolean;
}

export interface ProcessedImageOutput {
  blob: Blob;
  previewUrl: string;
  width: number;
  height: number;
  originalSize: number;
  compressedSize: number;
  ext: string;
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not decode image file.'));
    img.src = src;
  });
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mime: string,
  quality: number
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Failed to encode image.'));
      },
      mime,
      quality
    );
  });
}

export async function processImageFile(
  file: File,
  opts: ImageProcessOptions
): Promise<ProcessedImageOutput> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImageElement(objectUrl);
    const rotate = opts.rotateDeg ?? 0;
    const isQuarterTurn = rotate === 90 || rotate === 270;

    // Step 1: Apply rotation, flip, and color filters on an intermediate canvas
    const stageW = isQuarterTurn ? img.naturalHeight : img.naturalWidth;
    const stageH = isQuarterTurn ? img.naturalWidth : img.naturalHeight;
    const stageCanvas = document.createElement('canvas');
    stageCanvas.width = stageW;
    stageCanvas.height = stageH;
    const sCtx = stageCanvas.getContext('2d');
    if (!sCtx) throw new Error('Canvas 2D context is unavailable.');

    const bright = opts.brightness ?? 100;
    const cont = opts.contrast ?? 100;
    const gray = opts.grayscale ? 'grayscale(100%) ' : '';
    sCtx.filter = `${gray}brightness(${bright}%) contrast(${cont}%)`;

    sCtx.translate(stageW / 2, stageH / 2);
    if (rotate !== 0) sCtx.rotate((rotate * Math.PI) / 180);
    if (opts.flipH) sCtx.scale(-1, 1);
    sCtx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);

    // Step 2: Resize / crop to target dimensions
    let outW = stageW;
    let outH = stageH;
    if (opts.targetWidth && opts.targetHeight) {
      outW = opts.targetWidth;
      outH = opts.targetHeight;
    } else if (opts.targetWidth) {
      outW = opts.targetWidth;
      outH = Math.round((stageH / stageW) * opts.targetWidth);
    }

    const canvas = document.createElement('canvas');
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context is unavailable.');

    if (opts.format === 'image/jpeg') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, outW, outH);
    }

    if (opts.targetWidth && opts.targetHeight) {
      const srcRatio = stageW / stageH;
      const dstRatio = outW / outH;
      let sx = 0;
      let sy = 0;
      let sw = stageW;
      let sh = stageH;
      if (srcRatio > dstRatio) {
        sw = Math.round(stageH * dstRatio);
        sx = Math.round((stageW - sw) / 2);
      } else if (srcRatio < dstRatio) {
        sh = Math.round(stageW / dstRatio);
        sy = Math.round((stageH - sh) / 2);
      }
      ctx.drawImage(stageCanvas, sx, sy, sw, sh, 0, 0, outW, outH);
    } else {
      ctx.drawImage(stageCanvas, 0, 0, outW, outH);
    }

    let finalBlob = await canvasToBlob(canvas, opts.format, opts.quality);

    if (
      opts.targetMaxKb &&
      opts.targetMaxKb > 0 &&
      opts.format !== 'image/png' &&
      finalBlob.size > opts.targetMaxKb * 1024
    ) {
      let low = 0.08;
      let high = opts.quality;
      for (let i = 0; i < 8; i++) {
        const mid = (low + high) / 2;
        const candidate = await canvasToBlob(canvas, opts.format, mid);
        if (candidate.size <= opts.targetMaxKb * 1024) {
          finalBlob = candidate;
          low = mid;
        } else {
          high = mid;
          finalBlob = candidate;
        }
      }
    }

    const ext =
      opts.format === 'image/png' ? 'png' : opts.format === 'image/webp' ? 'webp' : 'jpg';

    return {
      blob: finalBlob,
      previewUrl: URL.createObjectURL(finalBlob),
      width: outW,
      height: outH,
      originalSize: file.size,
      compressedSize: finalBlob.size,
      ext,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export interface WavExportOptions {
  startSec?: number;
  endSec?: number;
  normalize?: boolean;
}

export function audioBufferToWavBlob(buffer: AudioBuffer, opts: WavExportOptions = {}): Blob {
  const numChannels = Math.min(2, buffer.numberOfChannels);
  const sampleRate = buffer.sampleRate;
  const startSample = Math.max(0, Math.floor((opts.startSec ?? 0) * sampleRate));
  const rawEndSample =
    opts.endSec && opts.endSec > (opts.startSec ?? 0)
      ? Math.min(buffer.length, Math.floor(opts.endSec * sampleRate))
      : buffer.length;
  const length = Math.max(1, rawEndSample - startSample);

  const channels: Float32Array[] = [];
  let peak = 0;
  for (let c = 0; c < numChannels; c++) {
    const slice = buffer.getChannelData(c).subarray(startSample, startSample + length);
    channels.push(slice);
    if (opts.normalize) {
      for (let i = 0; i < slice.length; i++) {
        const abs = Math.abs(slice[i]);
        if (abs > peak) peak = abs;
      }
    }
  }

  const gain = opts.normalize && peak > 0.01 ? 0.96 / peak : 1;
  const bytesPerSample = 2;
  const blockAlign = numChannels * bytesPerSample;
  const dataByteLength = length * blockAlign;
  const wavBuffer = new ArrayBuffer(44 + dataByteLength);
  const view = new DataView(wavBuffer);

  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeString(0, 'RIFF');
  view.setUint32(4, 36 + dataByteLength, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true);
  writeString(36, 'data');
  view.setUint32(40, dataByteLength, true);

  let offset = 44;
  for (let i = 0; i < length; i++) {
    for (let c = 0; c < numChannels; c++) {
      const sample = Math.max(-1, Math.min(1, channels[c][i] * gain));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }

  return new Blob([wavBuffer], { type: 'audio/wav' });
}

export function extractYouTubeVideoId(urlStr: string): string | null {
  try {
    const url = new URL(urlStr.trim());
    const host = url.hostname.toLowerCase();
    if (host === 'youtu.be') {
      const seg = url.pathname.split('/').filter(Boolean)[0];
      return seg && /^[a-zA-Z0-9_-]{11}$/.test(seg) ? seg : null;
    }
    if (host.includes('youtube.com') || host.includes('youtube-nocookie.com')) {
      const v = url.searchParams.get('v');
      if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v;
      const parts = url.pathname.split('/').filter(Boolean);
      if (parts.length >= 2 && ['shorts', 'live', 'embed', 'v'].includes(parts[0])) {
        const id = parts[1];
        if (/^[a-zA-Z0-9_-]{11}$/.test(id)) return id;
      }
    }
  } catch {
    // ignore
  }
  return null;
}
