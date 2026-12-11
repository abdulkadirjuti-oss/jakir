import { PDFDocument } from 'pdf-lib';
import type { Config as BgRemovalConfig } from '@imgly/background-removal';

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  const mb = kb / 1024;
  if (mb < 1024) return `${mb.toFixed(2)} MB`;
  return `${(mb / 1024).toFixed(2)} GB`;
}

export type BackdropMode = 'original' | 'transparent' | 'solid' | 'gradient';

export interface ImageHistogram {
  r: number[];
  g: number[];
  b: number[];
  l: number[];
}

export interface ImageProcessOptions {
  format: 'image/webp' | 'image/jpeg' | 'image/png';
  quality: number; // 0.1 to 1.0
  targetWidth?: number;
  targetHeight?: number;
  targetMaxKb?: number;
  fitMode?: 'cover' | 'contain';
  rotateDeg?: 0 | 90 | 180 | 270;
  fineAngle?: number; // -15 to +15 deg
  zoom?: number; // 0.6 to 2.8
  panX?: number; // -100 to +100
  panY?: number; // -100 to +100
  flipH?: boolean;
  flipV?: boolean;
  // Photoshop / Camera Raw tone & retouch controls
  brightness?: number; // 60..150, default 100
  contrast?: number; // 60..160, default 100
  highlights?: number; // -50..+50, default 0
  shadows?: number; // -50..+50, default 0
  saturation?: number; // 0..180, default 100
  vibrance?: number; // -50..+60, default 0
  warmth?: number; // -40..+40, default 0
  tint?: number; // -30..+30, default 0
  skinSmooth?: number; // 0..100, default 0
  sharpen?: number; // 0..100, default 0
  vignette?: number; // 0..60, default 0
  grayscale?: boolean;
  // Background / Cutout controls
  backdropMode?: BackdropMode;
  bgColor?: string | null;
  bgGradient?: { from: string; to: string } | null;
  cutoutMaskCanvas?: HTMLCanvasElement | null;
  maskFeather?: number; // 0..10
  maskShrink?: number; // -8..+8
  decontaminate?: number; // 0..100 edge color decontamination (anti-halo)
  bgTolerance?: number; // fallback flood fill tolerance when no AI mask
  bgFeather?: number;
  borderPx?: number;
  borderColor?: string;
}

export interface ProcessedImageOutput {
  blob: Blob;
  previewUrl: string;
  originalUrl: string;
  width: number;
  height: number;
  originalWidth: number;
  originalHeight: number;
  originalSize: number;
  compressedSize: number;
  ext: string;
  histogram: ImageHistogram;
}

export interface AiSegmentationResponse {
  subjectLabel: string;
  isPortrait?: boolean;
  backgroundType?: 'uniform' | 'gradient' | 'textured' | 'complex';
  boundingBox?: { ymin: number; xmin: number; ymax: number; xmax: number };
  backgroundColors?: string[];
  foregroundColors?: string[];
}

export type PrintPaperId = 'a4' | '4x6' | '5x7' | 'letter';

export interface PrintSheetItemInput {
  blob: Blob;
  copies: number;
}

export interface PrintSheetOptions {
  paper: PrintPaperId;
  photoWidthMm: number;
  photoHeightMm: number;
  gapMm: number;
  marginMm: number;
  cutGuides: boolean;
  photoBorder: boolean;
}

export interface PrintSheetOutput {
  imageBlob: Blob;
  previewUrl: string;
  widthPx: number;
  heightPx: number;
  paperWidthMm: number;
  paperHeightMm: number;
  cols: number;
  rows: number;
  placedCount: number;
  maxCapacity: number;
}

export const PAPER_DIMENSIONS_MM: Record<
  PrintPaperId,
  { w: number; h: number; labelEn: string; labelBn: string }
> = {
  a4: { w: 210, h: 297, labelEn: 'A4 Sheet (210×297 mm)', labelBn: 'A4 পেপার (২১০×২৯৭ মিমি)' },
  '4x6': { w: 152.4, h: 101.6, labelEn: '4×6" Lab Print (152×102 mm)', labelBn: '৪×৬" ল্যাব পেপার' },
  '5x7': { w: 127, h: 177.8, labelEn: '5×7" Portrait Sheet', labelBn: '৫×৭" স্টুডিও পেপার' },
  letter: { w: 215.9, h: 279.4, labelEn: 'US Letter (216×279 mm)', labelBn: 'US লেটার পেপার' },
};

export function loadImageElement(src: string): Promise<HTMLImageElement> {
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

function perceptualDist(
  r1: number,
  g1: number,
  b1: number,
  r2: number,
  g2: number,
  b2: number
): number {
  const rMean = (r1 + r2) * 0.5;
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return Math.sqrt(
    (2 + rMean / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rMean) / 256) * db * db
  );
}

let mpSegmenterPromise: Promise<{
  segment: (image: HTMLCanvasElement) => { confidenceMasks?: Array<{ getAsFloat32Array: () => Float32Array; width: number; height: number; close?: () => void }>; close?: () => void };
}> | null = null;

async function getMediaPipeSegmenter() {
  if (!mpSegmenterPromise) {
    mpSegmenterPromise = (async () => {
      const { FilesetResolver, ImageSegmenter } = await import('@mediapipe/tasks-vision');
      const vision = await FilesetResolver.forVisionTasks(
        'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.3.0/wasm'
      );
      return ImageSegmenter.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath:
            'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite',
          delegate: 'CPU',
        },
        runningMode: 'IMAGE',
        outputCategoryMask: false,
        outputConfidenceMasks: true,
      });
    })();
  }
  return mpSegmenterPromise;
}

async function runMediaPipeFallbackMask(
  workCanvas: HTMLCanvasElement,
  mw: number,
  mh: number
): Promise<HTMLCanvasElement> {
  const segmenter = await getMediaPipeSegmenter();
  const result = segmenter.segment(workCanvas);
  const conf = result.confidenceMasks?.[0];
  if (!conf) {
    result.close?.();
    throw new Error('Portrait segmentation mask was empty.');
  }

  const rawFloats = conf.getAsFloat32Array();
  const sw = conf.width || mw;
  const sh = conf.height || mh;

  const srcMask = document.createElement('canvas');
  srcMask.width = sw;
  srcMask.height = sh;
  const sCtx = srcMask.getContext('2d', { willReadFrequently: true });
  if (!sCtx) {
    conf.close?.();
    result.close?.();
    throw new Error('Canvas unavailable.');
  }

  const sImg = sCtx.createImageData(sw, sh);
  const sOut = sImg.data;
  for (let i = 0; i < sw * sh; i++) {
    const a = Math.max(0, Math.min(255, Math.round((rawFloats[i] ?? 0) * 255)));
    const idx = i * 4;
    sOut[idx] = 255;
    sOut[idx + 1] = 255;
    sOut[idx + 2] = 255;
    sOut[idx + 3] = a;
  }
  sCtx.putImageData(sImg, 0, 0);
  conf.close?.();
  result.close?.();

  const scaled = document.createElement('canvas');
  scaled.width = mw;
  scaled.height = mh;
  const mCtx = scaled.getContext('2d', { willReadFrequently: true });
  if (mCtx) {
    mCtx.imageSmoothingEnabled = true;
    mCtx.imageSmoothingQuality = 'high';
    mCtx.drawImage(srcMask, 0, 0, mw, mh);
  }
  return scaled;
}

async function runIsnetForegroundMask(
  workBlob: Blob,
  mw: number,
  mh: number,
  onProgress?: (pct: number) => void
): Promise<HTMLCanvasElement> {
  const { segmentForeground } = await import('@imgly/background-removal');
  const seenKeys = new Map<string, { current: number; total: number }>();

  const config: BgRemovalConfig = {
    model: 'isnet_quint8',
    device: 'cpu',
    proxyToWorker: false,
    rescale: true,
    output: {
      format: 'image/png',
      quality: 1,
    },
    progress: (key, current, total) => {
      if (!onProgress) return;
      if (key.startsWith('fetch:')) {
        seenKeys.set(key, { current, total: Math.max(1, total) });
        let loaded = 0;
        let sumTotal = 0;
        seenKeys.forEach((v) => {
          loaded += v.current;
          sumTotal += v.total;
        });
        const pct = sumTotal > 0 ? Math.min(82, 12 + Math.round((loaded / sumTotal) * 70)) : 20;
        onProgress(pct);
      } else if (key.startsWith('compute:')) {
        const pct = total > 0 ? Math.min(95, 82 + Math.round((current / total) * 13)) : 88;
        onProgress(pct);
      }
    },
  };

  const alphaBlob = await segmentForeground(workBlob, config);
  const alphaUrl = URL.createObjectURL(alphaBlob);
  try {
    const maskImg = await loadImageElement(alphaUrl);
    const outCanvas = document.createElement('canvas');
    outCanvas.width = mw;
    outCanvas.height = mh;
    const oCtx = outCanvas.getContext('2d', { willReadFrequently: true });
    if (!oCtx) throw new Error('Canvas unavailable.');
    oCtx.imageSmoothingEnabled = true;
    oCtx.imageSmoothingQuality = 'high';
    oCtx.drawImage(maskImg, 0, 0, mw, mh);
    return outCanvas;
  } finally {
    URL.revokeObjectURL(alphaUrl);
  }
}

/**
 * Combines server-side Gemini semantic classification (/api/remove-bg via free-tier gemini-4-hydrogen)
 * with pixel-accurate ISNet neural foreground matting (+ MediaPipe selfie_segmenter fallback)
 * to produce crisp studio cutouts for hair, ears, collars, and products.
 */
export async function generateAiCutoutMask(
  file: File,
  onProgress?: (pct: number) => void
): Promise<{
  maskCanvas: HTMLCanvasElement;
  subjectLabel: string;
}> {
  const srcUrl = URL.createObjectURL(file);
  try {
    onProgress?.(4);
    const img = await loadImageElement(srcUrl);

    // Compact <= 640px preview for ultra-fast Gemini scene & background classification
    const maxGeminiSide = 640;
    const gScale = Math.min(1, maxGeminiSide / Math.max(img.naturalWidth, img.naturalHeight));
    const gw = Math.max(64, Math.round(img.naturalWidth * gScale));
    const gh = Math.max(64, Math.round(img.naturalHeight * gScale));
    const prepCanvas = document.createElement('canvas');
    prepCanvas.width = gw;
    prepCanvas.height = gh;
    const pCtx = prepCanvas.getContext('2d');
    if (!pCtx) throw new Error('Canvas unavailable.');
    pCtx.drawImage(img, 0, 0, gw, gh);

    const dataUrl = prepCanvas.toDataURL('image/jpeg', 0.86);
    const base64 = dataUrl.split(',')[1] || '';

    // High-resolution <= 1400px working stage for pixel-exact neural matting
    const maxMaskSide = 1400;
    const mScale = Math.min(1, maxMaskSide / Math.max(img.naturalWidth, img.naturalHeight));
    const mw = Math.max(64, Math.round(img.naturalWidth * mScale));
    const mh = Math.max(64, Math.round(img.naturalHeight * mScale));

    const workCanvas = document.createElement('canvas');
    workCanvas.width = mw;
    workCanvas.height = mh;
    const wCtx = workCanvas.getContext('2d');
    if (!wCtx) throw new Error('Canvas unavailable.');
    wCtx.drawImage(img, 0, 0, mw, mh);
    const workBlob = await canvasToBlob(workCanvas, 'image/png', 1);

    onProgress?.(10);

    // Run Gemini scene classification (/api/remove-bg) concurrently with neural matting
    const geminiController = new AbortController();
    const geminiTimer = globalThis.setTimeout(() => geminiController.abort(), 6500);

    const geminiPromise = fetch('/api/remove-bg', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: geminiController.signal,
      body: JSON.stringify({ imageBase64: base64, mimeType: 'image/jpeg' }),
    })
      .then(async (resp) => {
        const data = (await resp.json().catch(() => ({}))) as Partial<AiSegmentationResponse> & {
          error?: string;
          code?: string;
        };
        if (!resp.ok) {
          const err = new Error(
            data.error || 'AI background analysis returned an error. Check server GEMINI_API_KEY.'
          ) as Error & { code?: string };
          err.code = data.code;
          throw err;
        }
        return data;
      })
      .finally(() => {
        globalThis.clearTimeout(geminiTimer);
      });

    const neuralPromise = (async () => {
      try {
        return await runIsnetForegroundMask(workBlob, mw, mh, onProgress);
      } catch (isnetErr) {
        try {
          return await runMediaPipeFallbackMask(workCanvas, mw, mh);
        } catch {
          throw isnetErr;
        }
      }
    })();

    const [neuralRes, geminiRes] = await Promise.allSettled([neuralPromise, geminiPromise]);

    if (geminiRes.status === 'rejected') {
      const gErr = geminiRes.reason as (Error & { code?: string }) | undefined;
      if (gErr?.code === 'MISSING_API_KEY') {
        throw gErr;
      }
    }

    if (neuralRes.status === 'rejected') {
      throw neuralRes.reason instanceof Error
        ? neuralRes.reason
        : new Error('Neural background cutout failed.');
    }

    const payload =
      geminiRes.status === 'fulfilled'
        ? geminiRes.value
        : { subjectLabel: 'subject', backgroundType: 'complex' as const };

    const maskCanvas = neuralRes.value;
    const mCtx = maskCanvas.getContext('2d', { willReadFrequently: true });
    if (mCtx) {
      const imgData = mCtx.getImageData(0, 0, mw, mh);
      const px = imgData.data;
      const isCleanBg =
        payload.backgroundType === 'uniform' || payload.backgroundType === 'gradient';
      const lowCut = isCleanBg ? 14 : 10;
      const highSnap = isCleanBg ? 242 : 246;

      for (let i = 0; i < px.length; i += 4) {
        let a = px[i + 3];
        if (a <= lowCut) a = 0;
        else if (a >= highSnap) a = 255;
        px[i] = 255;
        px[i + 1] = 255;
        px[i + 2] = 255;
        px[i + 3] = a;
      }
      mCtx.putImageData(imgData, 0, 0);
    }

    onProgress?.(100);
    return {
      maskCanvas,
      subjectLabel: payload.subjectLabel || 'subject',
    };
  } finally {
    URL.revokeObjectURL(srcUrl);
  }
}

/**
 * Contiguous color-aware Magic Eraser / Magic Restore click tool for 1-click pocket cleanup.
 */
export async function magicWandMaskEdit(
  file: File,
  maskCanvas: HTMLCanvasElement,
  normX: number,
  normY: number,
  tolerance: number,
  mode: 'erase' | 'restore'
): Promise<void> {
  const srcUrl = URL.createObjectURL(file);
  try {
    const img = await loadImageElement(srcUrl);
    const mw = maskCanvas.width;
    const mh = maskCanvas.height;

    const photoCanvas = document.createElement('canvas');
    photoCanvas.width = mw;
    photoCanvas.height = mh;
    const pCtx = photoCanvas.getContext('2d', { willReadFrequently: true });
    const mCtx = maskCanvas.getContext('2d', { willReadFrequently: true });
    if (!pCtx || !mCtx) return;

    pCtx.drawImage(img, 0, 0, mw, mh);
    const photo = pCtx.getImageData(0, 0, mw, mh).data;
    const maskImg = mCtx.getImageData(0, 0, mw, mh);
    const maskData = maskImg.data;

    const sx = Math.max(0, Math.min(mw - 1, Math.round(normX * mw)));
    const sy = Math.max(0, Math.min(mh - 1, Math.round(normY * mh)));
    const sIdx = (sy * mw + sx) * 4;
    const sr = photo[sIdx];
    const sg = photo[sIdx + 1];
    const sb = photo[sIdx + 2];

    const tolDist = Math.max(8, tolerance) * 2.1;
    const softDist = tolDist + 18;

    const visited = new Uint8Array(mw * mh);
    const queue = new Int32Array(mw * mh);
    let head = 0;
    let tail = 0;

    const startP = sy * mw + sx;
    visited[startP] = 1;
    queue[tail++] = startP;

    while (head < tail) {
      const p = queue[head++];
      const x = p % mw;
      const y = (p - x) / mw;
      const idx = p * 4;
      const d = perceptualDist(photo[idx], photo[idx + 1], photo[idx + 2], sr, sg, sb);

      if (d <= softDist) {
        const strength =
          d <= tolDist ? 1 : Math.max(0, Math.min(1, 1 - (d - tolDist) / (softDist - tolDist)));
        if (mode === 'erase') {
          maskData[idx + 3] = Math.min(maskData[idx + 3], Math.round(255 * (1 - strength)));
        } else {
          maskData[idx] = 255;
          maskData[idx + 1] = 255;
          maskData[idx + 2] = 255;
          maskData[idx + 3] = Math.max(maskData[idx + 3], Math.round(255 * strength));
        }

        if (strength > 0.12) {
          const enqueue = (nx: number, ny: number) => {
            const np = ny * mw + nx;
            if (!visited[np]) {
              visited[np] = 1;
              queue[tail++] = np;
            }
          };
          if (x > 0) enqueue(x - 1, y);
          if (x < mw - 1) enqueue(x + 1, y);
          if (y > 0) enqueue(x, y - 1);
          if (y < mh - 1) enqueue(x, y + 1);
        }
      }
    }

    mCtx.putImageData(maskImg, 0, 0);
  } finally {
    URL.revokeObjectURL(srcUrl);
  }
}

/**
 * Fallback edge-connected wall replacement when AI mask has not been generated yet.
 */
function applyFallbackFloodBackground(
  canvas: HTMLCanvasElement,
  tolerance: number,
  feather: number
): void {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  const imgData = ctx.getImageData(0, 0, w, h);
  const data = imgData.data;

  const sampleCoords: Array<[number, number]> = [];
  const stepX = Math.max(1, Math.floor(w / 16));
  const stepY = Math.max(1, Math.floor(h / 16));
  for (let x = 2; x < w - 2; x += stepX) sampleCoords.push([x, 2]);
  for (let y = 2; y < Math.floor(h * 0.45); y += stepY) {
    sampleCoords.push([2, y], [w - 3, y]);
  }

  let rSum = 0;
  let gSum = 0;
  let bSum = 0;
  for (const [sx, sy] of sampleCoords) {
    const idx = (sy * w + sx) * 4;
    rSum += data[idx];
    gSum += data[idx + 1];
    bSum += data[idx + 2];
  }
  const n = Math.max(1, sampleCoords.length);
  const bgR = rSum / n;
  const bgG = gSum / n;
  const bgB = bSum / n;

  const tolDist = Math.max(10, tolerance) * 2.2;
  const softDist = tolDist + Math.max(4, feather) * 2.2;
  const visited = new Uint8Array(w * h);
  const matte = new Float32Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0;
  let tail = 0;

  const enqueue = (x: number, y: number) => {
    const p = y * w + x;
    if (visited[p]) return;
    visited[p] = 1;
    const idx = p * 4;
    const dist = perceptualDist(data[idx], data[idx + 1], data[idx + 2], bgR, bgG, bgB);
    if (dist <= softDist) {
      const m =
        dist <= tolDist ? 1 : Math.max(0, Math.min(1, 1 - (dist - tolDist) / (softDist - tolDist)));
      matte[p] = m;
      if (m > 0.15) queue[tail++] = p;
    }
  };

  for (let x = 0; x < w; x++) {
    enqueue(x, 0);
    enqueue(x, h - 1);
  }
  for (let y = 1; y < h - 1; y++) {
    enqueue(0, y);
    enqueue(w - 1, y);
  }

  while (head < tail) {
    const p = queue[head++];
    const x = p % w;
    const y = (p - x) / w;
    if (x > 0) enqueue(x - 1, y);
    if (x < w - 1) enqueue(x + 1, y);
    if (y > 0) enqueue(x, y - 1);
    if (y < h - 1) enqueue(x, y + 1);
  }

  for (let p = 0; p < w * h; p++) {
    if (matte[p] > 0) {
      const idx = p * 4;
      data[idx + 3] = Math.round(data[idx + 3] * (1 - matte[p]));
    }
  }
  ctx.putImageData(imgData, 0, 0);
}

/**
 * Photoshop Camera Raw style pixel tone, color, highlights/shadows, vibrance, tint,
 * edge-preserving skin smooth, and unsharp clarity pass.
 */
function applyPhotoshopToneAndRetouch(
  canvas: HTMLCanvasElement,
  opts: {
    warmth: number;
    tint: number;
    highlights: number;
    shadows: number;
    vibrance: number;
    skinSmooth: number;
    sharpen: number;
  }
): void {
  const { warmth, tint, highlights, shadows, vibrance, skinSmooth, sharpen } = opts;
  if (
    warmth === 0 &&
    tint === 0 &&
    highlights === 0 &&
    shadows === 0 &&
    vibrance === 0 &&
    skinSmooth <= 0 &&
    sharpen <= 0
  ) {
    return;
  }

  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  const srcImg = ctx.getImageData(0, 0, w, h);
  const src = srcImg.data;

  let blurData: Uint8ClampedArray | null = null;
  if (skinSmooth > 0 || sharpen > 0) {
    const blurCanvas = document.createElement('canvas');
    blurCanvas.width = w;
    blurCanvas.height = h;
    const bCtx = blurCanvas.getContext('2d', { willReadFrequently: true });
    if (bCtx) {
      bCtx.filter = `blur(${skinSmooth > 0 ? 3.2 : 1.3}px)`;
      bCtx.drawImage(canvas, 0, 0);
      blurData = bCtx.getImageData(0, 0, w, h).data;
    }
  }

  const smoothStrength = Math.max(0, Math.min(1, skinSmooth / 100)) * 0.72;
  const sharpStrength = Math.max(0, Math.min(1, sharpen / 100)) * 0.9;
  const rTemp = warmth * 0.72 + tint * 0.35;
  const gTemp = warmth * 0.12 - tint * 0.52;
  const bTemp = -warmth * 0.78 + tint * 0.35;
  const vibFactor = vibrance / 100;

  for (let i = 0; i < src.length; i += 4) {
    if (src[i + 3] === 0) continue;
    let r = src[i];
    let g = src[i + 1];
    let b = src[i + 2];

    if (blurData) {
      const br = blurData[i];
      const bg = blurData[i + 1];
      const bb = blurData[i + 2];
      const edgeDiff = (Math.abs(r - br) + Math.abs(g - bg) + Math.abs(b - bb)) / 3;

      if (smoothStrength > 0 && edgeDiff < 28) {
        const wSmooth = smoothStrength * (1 - edgeDiff / 28);
        r = r * (1 - wSmooth) + br * wSmooth;
        g = g * (1 - wSmooth) + bg * wSmooth;
        b = b * (1 - wSmooth) + bb * wSmooth;
      }

      if (sharpStrength > 0) {
        r += (r - br) * sharpStrength;
        g += (g - bg) * sharpStrength;
        b += (b - bb) * sharpStrength;
      }
    }

    // Highlights & Shadows recovery
    if (highlights !== 0 || shadows !== 0) {
      const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      let delta = 0;
      if (shadows !== 0) {
        const shadowWeight = Math.pow(1 - lum, 2);
        delta += shadows * 1.15 * shadowWeight;
      }
      if (highlights !== 0) {
        const highWeight = Math.pow(lum, 2);
        delta += highlights * 1.05 * highWeight;
      }
      r += delta;
      g += delta;
      b += delta;
    }

    // Vibrance (protects saturated skin tones while boosting muted hues)
    if (vibFactor !== 0) {
      const maxC = Math.max(r, g, b);
      const minC = Math.min(r, g, b);
      const curSat = maxC > 0 ? (maxC - minC) / maxC : 0;
      const amt = vibFactor * (1 - curSat) * 0.9;
      const avg = (r + g + b) / 3;
      r += (r - avg) * amt;
      g += (g - avg) * amt;
      b += (b - avg) * amt;
    }

    if (warmth !== 0 || tint !== 0) {
      r += rTemp;
      g += gTemp;
      b += bTemp;
    }

    src[i] = r < 0 ? 0 : r > 255 ? 255 : Math.round(r);
    src[i + 1] = g < 0 ? 0 : g > 255 ? 255 : Math.round(g);
    src[i + 2] = b < 0 ? 0 : b > 255 ? 255 : Math.round(b);
  }

  ctx.putImageData(srcImg, 0, 0);
}

function computeCanvasHistogram(canvas: HTMLCanvasElement): ImageHistogram {
  const bins = 32;
  const r = new Array<number>(bins).fill(0);
  const g = new Array<number>(bins).fill(0);
  const b = new Array<number>(bins).fill(0);
  const l = new Array<number>(bins).fill(0);

  const sampleCanvas = document.createElement('canvas');
  sampleCanvas.width = 128;
  sampleCanvas.height = 128;
  const sCtx = sampleCanvas.getContext('2d', { willReadFrequently: true });
  if (!sCtx) return { r, g, b, l };

  sCtx.drawImage(canvas, 0, 0, 128, 128);
  const data = sCtx.getImageData(0, 0, 128, 128).data;

  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 20) continue;
    const rv = data[i];
    const gv = data[i + 1];
    const bv = data[i + 2];
    const lv = Math.round(0.299 * rv + 0.587 * gv + 0.114 * bv);
    r[Math.min(bins - 1, rv >> 3)]++;
    g[Math.min(bins - 1, gv >> 3)]++;
    b[Math.min(bins - 1, bv >> 3)]++;
    l[Math.min(bins - 1, lv >> 3)]++;
  }

  const maxPeak = Math.max(1, ...r, ...g, ...b, ...l);
  for (let i = 0; i < bins; i++) {
    r[i] = r[i] / maxPeak;
    g[i] = g[i] / maxPeak;
    b[i] = b[i] / maxPeak;
    l[i] = l[i] / maxPeak;
  }
  return { r, g, b, l };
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

    // Step 1: Prepare unrotated source stage (cap cleanly if heavy retouch or cutout is active)
    const rawW = img.naturalWidth;
    const rawH = img.naturalHeight;
    const backdropMode: BackdropMode =
      opts.backdropMode ?? (opts.bgColor ? 'solid' : 'original');

    const needsPixelPass =
      backdropMode !== 'original' ||
      (opts.warmth ?? 0) !== 0 ||
      (opts.tint ?? 0) !== 0 ||
      (opts.highlights ?? 0) !== 0 ||
      (opts.shadows ?? 0) !== 0 ||
      (opts.vibrance ?? 0) !== 0 ||
      (opts.skinSmooth ?? 0) > 0 ||
      (opts.sharpen ?? 0) > 0;

    const workScale =
      needsPixelPass && Math.max(rawW, rawH) > 1600
        ? 1600 / Math.max(rawW, rawH)
        : 1;

    const srcW = Math.max(1, Math.round(rawW * workScale));
    const srcH = Math.max(1, Math.round(rawH * workScale));
    const retouchCanvas = document.createElement('canvas');
    retouchCanvas.width = srcW;
    retouchCanvas.height = srcH;
    const rCtx = retouchCanvas.getContext('2d');
    if (!rCtx) throw new Error('Canvas 2D context is unavailable.');

    const bright = opts.brightness ?? 100;
    const cont = opts.contrast ?? 100;
    const sat = opts.saturation ?? 100;
    const gray = opts.grayscale ? 'grayscale(100%) ' : '';
    rCtx.filter = `${gray}brightness(${bright}%) contrast(${cont}%) saturate(${sat}%)`;
    rCtx.drawImage(img, 0, 0, srcW, srcH);
    rCtx.filter = 'none';

    applyPhotoshopToneAndRetouch(retouchCanvas, {
      warmth: opts.warmth ?? 0,
      tint: opts.tint ?? 0,
      highlights: opts.highlights ?? 0,
      shadows: opts.shadows ?? 0,
      vibrance: opts.vibrance ?? 0,
      skinSmooth: opts.skinSmooth ?? 0,
      sharpen: opts.sharpen ?? 0,
    });

    // Apply Cutout Alpha Mask + Photoshop Edge Color Decontamination (Anti-Halo)
    if (backdropMode !== 'original') {
      if (opts.cutoutMaskCanvas) {
        const feather = Math.max(0, opts.maskFeather ?? 1.5);
        const shrink = opts.maskShrink ?? 0;
        const decontamStrength = Math.max(0, Math.min(1, (opts.decontaminate ?? 55) / 100));

        const adjMask = document.createElement('canvas');
        adjMask.width = srcW;
        adjMask.height = srcH;
        const aCtx = adjMask.getContext('2d', { willReadFrequently: true });
        if (aCtx) {
          if (feather > 0) aCtx.filter = `blur(${feather}px)`;
          aCtx.drawImage(opts.cutoutMaskCanvas, 0, 0, srcW, srcH);
          aCtx.filter = 'none';

          if (shrink !== 0) {
            const mData = aCtx.getImageData(0, 0, srcW, srcH);
            const px = mData.data;
            const thresholdShift = shrink * 18;
            for (let i = 3; i < px.length; i += 4) {
              const a = px[i];
              if (a > 0 && a < 255) {
                px[i] = Math.max(0, Math.min(255, Math.round(a - thresholdShift)));
              }
            }
            aCtx.putImageData(mData, 0, 0);
          }

          rCtx.save();
          rCtx.globalCompositeOperation = 'destination-in';
          rCtx.drawImage(adjMask, 0, 0, srcW, srcH);
          rCtx.restore();

          // Edge color decontamination removes white/wall color halo from semi-transparent edge pixels
          if (decontamStrength > 0.02) {
            const retouchCtxRead = retouchCanvas.getContext('2d', { willReadFrequently: true });
            if (retouchCtxRead) {
              const imgData = retouchCtxRead.getImageData(0, 0, srcW, srcH);
              const px = imgData.data;
              const copy = new Uint8ClampedArray(px);
              for (let y = 2; y < srcH - 2; y++) {
                for (let x = 2; x < srcW - 2; x++) {
                  const idx = (y * srcW + x) * 4;
                  const a = copy[idx + 3];
                  if (a > 8 && a < 245) {
                    let sumR = 0;
                    let sumG = 0;
                    let sumB = 0;
                    let count = 0;
                    for (let dy = -2; dy <= 2; dy++) {
                      for (let dx = -2; dx <= 2; dx++) {
                        const nIdx = ((y + dy) * srcW + (x + dx)) * 4;
                        if (copy[nIdx + 3] >= 242) {
                          sumR += copy[nIdx];
                          sumG += copy[nIdx + 1];
                          sumB += copy[nIdx + 2];
                          count++;
                        }
                      }
                    }
                    if (count > 0) {
                      const fgR = sumR / count;
                      const fgG = sumG / count;
                      const fgB = sumB / count;
                      const w = (1 - a / 255) * decontamStrength * 0.92;
                      px[idx] = Math.round(copy[idx] * (1 - w) + fgR * w);
                      px[idx + 1] = Math.round(copy[idx + 1] * (1 - w) + fgG * w);
                      px[idx + 2] = Math.round(copy[idx + 2] * (1 - w) + fgB * w);
                    }
                  }
                }
              }
              retouchCtxRead.putImageData(imgData, 0, 0);
            }
          }
        }
      } else {
        applyFallbackFloodBackground(
          retouchCanvas,
          opts.bgTolerance ?? 36,
          opts.bgFeather ?? 12
        );
      }
    }

    // Step 2: Rotate & Flip subject onto oriented stage
    const stageW = isQuarterTurn ? srcH : srcW;
    const stageH = isQuarterTurn ? srcW : srcH;
    const orientedCanvas = document.createElement('canvas');
    orientedCanvas.width = stageW;
    orientedCanvas.height = stageH;
    const oCtx = orientedCanvas.getContext('2d');
    if (!oCtx) throw new Error('Canvas unavailable.');

    oCtx.save();
    oCtx.translate(stageW / 2, stageH / 2);
    const totalAngleRad = ((rotate + (opts.fineAngle ?? 0)) * Math.PI) / 180;
    if (totalAngleRad !== 0) oCtx.rotate(totalAngleRad);
    oCtx.scale(opts.flipH ? -1 : 1, opts.flipV ? -1 : 1);
    oCtx.drawImage(retouchCanvas, -srcW / 2, -srcH / 2, srcW, srcH);
    oCtx.restore();

    // Step 3: Final Dimensions + Backdrop Layer + Crop/Pan/Zoom + Vignette + Border
    const rawOutW = isQuarterTurn ? rawH : rawW;
    const rawOutH = isQuarterTurn ? rawW : rawH;
    let outW = rawOutW;
    let outH = rawOutH;
    if (opts.targetWidth && opts.targetHeight) {
      outW = opts.targetWidth;
      outH = opts.targetHeight;
    } else if (opts.targetWidth) {
      outW = opts.targetWidth;
      outH = Math.round((rawOutH / rawOutW) * opts.targetWidth);
    }

    const canvas = document.createElement('canvas');
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context is unavailable.');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    const border = Math.max(
      0,
      Math.min(Math.floor(Math.min(outW, outH) * 0.15), opts.borderPx ?? 0)
    );
    const innerX = border;
    const innerY = border;
    const innerW = Math.max(1, outW - border * 2);
    const innerH = Math.max(1, outH - border * 2);

    if (border > 0) {
      ctx.fillStyle = opts.borderColor || '#ffffff';
      ctx.fillRect(0, 0, outW, outH);
      ctx.clearRect(innerX, innerY, innerW, innerH);
    }

    ctx.save();
    ctx.beginPath();
    ctx.rect(innerX, innerY, innerW, innerH);
    ctx.clip();

    // Paint Studio Backdrop inside inner frame (remains perfectly centered regardless of pan/zoom!)
    const wantsTransparent = backdropMode === 'transparent' && opts.format !== 'image/jpeg';
    if (!wantsTransparent) {
      if (backdropMode === 'gradient' && opts.bgGradient) {
        const cx = innerX + innerW * 0.5;
        const cy = innerY + innerH * 0.42;
        const rad = Math.max(innerW, innerH) * 0.72;
        const grad = ctx.createRadialGradient(cx, cy, rad * 0.08, cx, cy, rad);
        grad.addColorStop(0, opts.bgGradient.from);
        grad.addColorStop(1, opts.bgGradient.to);
        ctx.fillStyle = grad;
        ctx.fillRect(innerX, innerY, innerW, innerH);
      } else if (backdropMode === 'solid' && opts.bgColor) {
        ctx.fillStyle = opts.bgColor;
        ctx.fillRect(innerX, innerY, innerW, innerH);
      } else if (opts.format === 'image/jpeg' || opts.fitMode === 'contain' || backdropMode === 'transparent') {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(innerX, innerY, innerW, innerH);
      }
    }

    const zoom = Math.max(0.5, Math.min(3.0, opts.zoom ?? 1));
    const panX = Math.max(-100, Math.min(100, opts.panX ?? 0)) / 100;
    const panY = Math.max(-100, Math.min(100, opts.panY ?? 0)) / 100;

    if (opts.targetWidth && opts.targetHeight && opts.fitMode === 'contain') {
      const scale = Math.min(innerW / stageW, innerH / stageH) * zoom;
      const drawW = stageW * scale;
      const drawH = stageH * scale;
      const dx = innerX + (innerW - drawW) / 2 + panX * innerW * 0.4;
      const dy = innerY + (innerH - drawH) / 2 + panY * innerH * 0.4;
      ctx.drawImage(orientedCanvas, 0, 0, stageW, stageH, dx, dy, drawW, drawH);
    } else {
      const scale = Math.max(innerW / stageW, innerH / stageH) * zoom;
      const drawW = stageW * scale;
      const drawH = stageH * scale;
      const maxShiftX = Math.max(innerW * 0.3, (drawW - innerW) / 2);
      const maxShiftY = Math.max(innerH * 0.3, (drawH - innerH) / 2);
      const dx = innerX + (innerW - drawW) / 2 + panX * maxShiftX;
      const dy = innerY + (innerH - drawH) / 2 + panY * maxShiftY;
      ctx.drawImage(orientedCanvas, 0, 0, stageW, stageH, dx, dy, drawW, drawH);
    }

    if ((opts.vignette ?? 0) > 0) {
      const vigAlpha = Math.min(0.75, ((opts.vignette ?? 0) / 100) * 1.1);
      const cx = innerX + innerW / 2;
      const cy = innerY + innerH / 2;
      const rad = Math.hypot(innerW, innerH) * 0.55;
      const grad = ctx.createRadialGradient(cx, cy, rad * 0.42, cx, cy, rad);
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(1, `rgba(15,23,42,${vigAlpha})`);
      ctx.fillStyle = grad;
      ctx.fillRect(innerX, innerY, innerW, innerH);
    }

    ctx.restore();

    const histogram = computeCanvasHistogram(canvas);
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
      originalUrl: URL.createObjectURL(file),
      width: outW,
      height: outH,
      originalWidth: img.naturalWidth,
      originalHeight: img.naturalHeight,
      originalSize: file.size,
      compressedSize: finalBlob.size,
      ext,
      histogram,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function generateCustomPrintSheet(
  inputs: PrintSheetItemInput[],
  opts: PrintSheetOptions
): Promise<PrintSheetOutput> {
  const paperDim = PAPER_DIMENSIONS_MM[opts.paper];
  const pxPerMm = 300 / 25.4;
  const W = Math.round(paperDim.w * pxPerMm);
  const H = Math.round(paperDim.h * pxPerMm);

  const marginPx = Math.round(Math.max(3, opts.marginMm) * pxPerMm);
  const gapPx = Math.round(Math.max(1, opts.gapMm) * pxPerMm);
  const cellW = Math.max(40, Math.round(opts.photoWidthMm * pxPerMm));
  const cellH = Math.max(40, Math.round(opts.photoHeightMm * pxPerMm));

  const usableW = Math.max(cellW, W - marginPx * 2);
  const usableH = Math.max(cellH, H - marginPx * 2);
  const cols = Math.max(1, Math.floor((usableW + gapPx) / (cellW + gapPx)));
  const rows = Math.max(1, Math.floor((usableH + gapPx) / (cellH + gapPx)));
  const maxCapacity = cols * rows;

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, W, H);

  const totalGridW = cols * cellW + (cols - 1) * gapPx;
  const startX = Math.floor((W - totalGridW) / 2);
  const startY = marginPx;

  const loadedEntries: Array<{ img: HTMLImageElement; srcUrl: string; copies: number }> = [];
  try {
    for (const item of inputs) {
      if (item.copies <= 0) continue;
      const srcUrl = URL.createObjectURL(item.blob);
      const img = await loadImageElement(srcUrl);
      loadedEntries.push({ img, srcUrl, copies: item.copies });
    }

    const queue: HTMLImageElement[] = [];
    for (const entry of loadedEntries) {
      for (let i = 0; i < entry.copies && queue.length < maxCapacity; i++) {
        queue.push(entry.img);
      }
    }

    for (let idx = 0; idx < queue.length; idx++) {
      const img = queue[idx];
      const r = Math.floor(idx / cols);
      const c = idx % cols;
      const x = startX + c * (cellW + gapPx);
      const y = startY + r * (cellH + gapPx);

      const srcRatio = img.naturalWidth / img.naturalHeight;
      const dstRatio = cellW / cellH;
      let sx = 0;
      let sy = 0;
      let sw = img.naturalWidth;
      let sh = img.naturalHeight;
      if (srcRatio > dstRatio) {
        sw = Math.round(img.naturalHeight * dstRatio);
        sx = Math.round((img.naturalWidth - sw) / 2);
      } else if (srcRatio < dstRatio) {
        sh = Math.round(img.naturalWidth / dstRatio);
        sy = Math.round((img.naturalHeight - sh) / 2);
      }

      if (opts.photoBorder) {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(x, y, cellW, cellH);
        const pad = 8;
        ctx.drawImage(img, sx, sy, sw, sh, x + pad, y + pad, cellW - pad * 2, cellH - pad * 2);
      } else {
        ctx.drawImage(img, sx, sy, sw, sh, x, y, cellW, cellH);
      }

      if (opts.cutGuides) {
        ctx.save();
        ctx.strokeStyle = '#94A3B8';
        ctx.lineWidth = 2;
        ctx.setLineDash([8, 6]);
        ctx.strokeRect(x - 1, y - 1, cellW + 2, cellH + 2);
        ctx.restore();
      }
    }

    const imageBlob = await canvasToBlob(canvas, 'image/jpeg', 0.96);
    return {
      imageBlob,
      previewUrl: URL.createObjectURL(imageBlob),
      widthPx: W,
      heightPx: H,
      paperWidthMm: paperDim.w,
      paperHeightMm: paperDim.h,
      cols,
      rows,
      placedCount: queue.length,
      maxCapacity,
    };
  } finally {
    for (const entry of loadedEntries) {
      URL.revokeObjectURL(entry.srcUrl);
    }
  }
}

export async function generatePrintSheetPdfBlob(
  sheetImageBlob: Blob,
  paper: PrintPaperId
): Promise<Blob> {
  const dim = PAPER_DIMENSIONS_MM[paper];
  const mmToPt = 72 / 25.4;
  const pageW = dim.w * mmToPt;
  const pageH = dim.h * mmToPt;

  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([pageW, pageH]);
  const bytes = new Uint8Array(await sheetImageBlob.arrayBuffer());
  const jpgImage = await pdfDoc.embedJpg(bytes);
  page.drawImage(jpgImage, {
    x: 0,
    y: 0,
    width: pageW,
    height: pageH,
  });

  const outBytes = await pdfDoc.save();
  return new Blob([new Uint8Array(outBytes)], { type: 'application/pdf' });
}

export async function generatePassportPrintSheet(
  sourceBlob: Blob,
  sheetType: '4x6' | 'a4'
): Promise<Blob> {
  const out = await generateCustomPrintSheet(
    [{ blob: sourceBlob, copies: sheetType === '4x6' ? 8 : 20 }],
    {
      paper: sheetType,
      photoWidthMm: 35,
      photoHeightMm: 45,
      gapMm: 4,
      marginMm: sheetType === '4x6' ? 5 : 10,
      cutGuides: true,
      photoBorder: false,
    }
  );
  URL.revokeObjectURL(out.previewUrl);
  return out.imageBlob;
}

export interface WavExportOptions {
  startSec?: number;
  endSec?: number;
  normalize?: boolean;
  fadeSec?: number;
  gainDb?: number;
  mono?: boolean;
}

export function audioBufferToWavBlob(buffer: AudioBuffer, opts: WavExportOptions = {}): Blob {
  const numChannels = opts.mono ? 1 : Math.min(2, buffer.numberOfChannels);
  const sampleRate = buffer.sampleRate;
  const startSample = Math.max(0, Math.floor((opts.startSec ?? 0) * sampleRate));
  const rawEndSample =
    opts.endSec && opts.endSec > (opts.startSec ?? 0)
      ? Math.min(buffer.length, Math.floor(opts.endSec * sampleRate))
      : buffer.length;
  const length = Math.max(1, rawEndSample - startSample);

  const channels: Float32Array[] = [];
  if (opts.mono && buffer.numberOfChannels > 1) {
    const ch0 = buffer.getChannelData(0).subarray(startSample, startSample + length);
    const ch1 = buffer.getChannelData(1).subarray(startSample, startSample + length);
    const mixed = new Float32Array(length);
    for (let i = 0; i < length; i++) {
      mixed[i] = (ch0[i] + ch1[i]) * 0.5;
    }
    channels.push(mixed);
  } else {
    for (let c = 0; c < numChannels; c++) {
      channels.push(buffer.getChannelData(c).subarray(startSample, startSample + length));
    }
  }

  let peak = 0;
  if (opts.normalize) {
    for (const ch of channels) {
      for (let i = 0; i < ch.length; i++) {
        const abs = Math.abs(ch[i]);
        if (abs > peak) peak = abs;
      }
    }
  }

  const gainMultiplier = Math.pow(10, (opts.gainDb ?? 0) / 20);
  const normGain = opts.normalize && peak > 0.01 ? 0.95 / peak : 1;
  const totalGain = normGain * gainMultiplier;
  const fadeSamples = Math.min(
    Math.floor(length / 3),
    Math.max(0, Math.floor((opts.fadeSec ?? 0) * sampleRate))
  );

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
    let env = 1;
    if (fadeSamples > 0) {
      if (i < fadeSamples) env = i / fadeSamples;
      else if (i > length - fadeSamples) env = Math.max(0, (length - i) / fadeSamples);
    }
    for (let c = 0; c < numChannels; c++) {
      const sample = Math.max(-1, Math.min(1, channels[c][i] * totalGain * env));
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
