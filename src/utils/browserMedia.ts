import { PDFDocument } from 'pdf-lib';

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
  boundingBox: { ymin: number; xmin: number; ymax: number; xmax: number };
  contourPolygons: Array<Array<{ x: number; y: number }>>;
  innerHoles?: Array<Array<{ x: number; y: number }>>;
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

function parseHexRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    return [
      parseInt(clean[0] + clean[0], 16) || 255,
      parseInt(clean[1] + clean[1], 16) || 255,
      parseInt(clean[2] + clean[2], 16) || 255,
    ];
  }
  if (clean.length >= 6) {
    return [
      parseInt(clean.slice(0, 2), 16) || 255,
      parseInt(clean.slice(2, 4), 16) || 255,
      parseInt(clean.slice(4, 6), 16) || 255,
    ];
  }
  return [255, 255, 255];
}

function colorDist(r1: number, g1: number, b1: number, r2: number, g2: number, b2: number): number {
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

/**
 * Calls server-side /api/remove-bg (powered by free-tier gemini-4-hydrogen)
 * and builds an editable high-resolution RGBA alpha mask canvas aligned with the original image.
 */
export async function generateAiCutoutMask(file: File): Promise<{
  maskCanvas: HTMLCanvasElement;
  subjectLabel: string;
}> {
  const srcUrl = URL.createObjectURL(file);
  try {
    const img = await loadImageElement(srcUrl);

    // Prepare compact <= 768px payload for low-latency Gemini segmentation
    const maxAnalysisSide = 768;
    const scale = Math.min(1, maxAnalysisSide / Math.max(img.naturalWidth, img.naturalHeight));
    const aw = Math.max(64, Math.round(img.naturalWidth * scale));
    const ah = Math.max(64, Math.round(img.naturalHeight * scale));
    const prepCanvas = document.createElement('canvas');
    prepCanvas.width = aw;
    prepCanvas.height = ah;
    const pCtx = prepCanvas.getContext('2d');
    if (!pCtx) throw new Error('Canvas unavailable.');
    pCtx.drawImage(img, 0, 0, aw, ah);

    const dataUrl = prepCanvas.toDataURL('image/jpeg', 0.86);
    const base64 = dataUrl.split(',')[1] || '';

    const resp = await fetch('/api/remove-bg', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ imageBase64: base64, mimeType: 'image/jpeg' }),
    });

    const payload = (await resp.json().catch(() => ({}))) as Partial<AiSegmentationResponse> & {
      error?: string;
    };

    if (!resp.ok || !Array.isArray(payload.contourPolygons) || payload.contourPolygons.length === 0) {
      throw new Error(
        payload.error || 'AI background analysis returned an error. Check server GEMINI_API_KEY.'
      );
    }

    // Build refined working mask canvas up to 1400px max side
    const maxMaskSide = 1400;
    const mScale = Math.min(1, maxMaskSide / Math.max(img.naturalWidth, img.naturalHeight));
    const mw = Math.max(64, Math.round(img.naturalWidth * mScale));
    const mh = Math.max(64, Math.round(img.naturalHeight * mScale));

    // Render photo at mask resolution to run color-likelihood edge refinement
    const workCanvas = document.createElement('canvas');
    workCanvas.width = mw;
    workCanvas.height = mh;
    const wCtx = workCanvas.getContext('2d', { willReadFrequently: true });
    if (!wCtx) throw new Error('Canvas unavailable.');
    wCtx.drawImage(img, 0, 0, mw, mh);
    const photoData = wCtx.getImageData(0, 0, mw, mh).data;

    // Step 1: Rasterize Gemini outer contour polygons (white) and inner holes (black)
    const rawMaskCanvas = document.createElement('canvas');
    rawMaskCanvas.width = mw;
    rawMaskCanvas.height = mh;
    const rCtx = rawMaskCanvas.getContext('2d', { willReadFrequently: true });
    if (!rCtx) throw new Error('Canvas unavailable.');

    rCtx.fillStyle = '#000000';
    rCtx.fillRect(0, 0, mw, mh);

    rCtx.fillStyle = '#FFFFFF';
    for (const poly of payload.contourPolygons) {
      if (!Array.isArray(poly) || poly.length < 3) continue;
      rCtx.beginPath();
      poly.forEach((pt, i) => {
        const px = Math.max(0, Math.min(mw, (pt.x / 1000) * mw));
        const py = Math.max(0, Math.min(mh, (pt.y / 1000) * mh));
        if (i === 0) rCtx.moveTo(px, py);
        else rCtx.lineTo(px, py);
      });
      rCtx.closePath();
      rCtx.fill();
    }

    if (Array.isArray(payload.innerHoles)) {
      rCtx.fillStyle = '#000000';
      for (const hole of payload.innerHoles) {
        if (!Array.isArray(hole) || hole.length < 3) continue;
        rCtx.beginPath();
        hole.forEach((pt, i) => {
          const px = Math.max(0, Math.min(mw, (pt.x / 1000) * mw));
          const py = Math.max(0, Math.min(mh, (pt.y / 1000) * mh));
          if (i === 0) rCtx.moveTo(px, py);
          else rCtx.lineTo(px, py);
        });
        rCtx.closePath();
        rCtx.fill();
      }
    }

    // Step 2: Create blurred soft boundary strip (~14px) to separate Definite BG, Transition Band, Definite FG
    const bandRadius = Math.max(6, Math.round(Math.min(mw, mh) * 0.018));
    const bandCanvas = document.createElement('canvas');
    bandCanvas.width = mw;
    bandCanvas.height = mh;
    const bCtx = bandCanvas.getContext('2d', { willReadFrequently: true });
    if (!bCtx) return { maskCanvas: rawMaskCanvas, subjectLabel: payload.subjectLabel || 'subject' };
    bCtx.filter = `blur(${bandRadius}px)`;
    bCtx.drawImage(rawMaskCanvas, 0, 0);

    const rawData = rCtx.getImageData(0, 0, mw, mh).data;
    const bandData = bCtx.getImageData(0, 0, mw, mh).data;

    // Collect local RGB samples from Definite BG and Definite FG + AI-reported swatches
    const bgPalette: Array<[number, number, number]> = (payload.backgroundColors || [])
      .filter((c) => typeof c === 'string' && c.startsWith('#'))
      .map((c) => parseHexRgb(c));
    const fgPalette: Array<[number, number, number]> = (payload.foregroundColors || [])
      .filter((c) => typeof c === 'string' && c.startsWith('#'))
      .map((c) => parseHexRgb(c));

    const sampleStep = Math.max(8, Math.floor(Math.min(mw, mh) / 28));
    for (let y = 2; y < mh - 2; y += sampleStep) {
      for (let x = 2; x < mw - 2; x += sampleStep) {
        const idx = (y * mw + x) * 4;
        const bVal = bandData[idx];
        const rgb: [number, number, number] = [photoData[idx], photoData[idx + 1], photoData[idx + 2]];
        if (bVal < 14 && bgPalette.length < 48) {
          bgPalette.push(rgb);
        } else if (bVal > 240 && fgPalette.length < 48) {
          fgPalette.push(rgb);
        }
      }
    }

    // Step 3: Refine alpha in the contour boundary band using Foreground vs Background color likelihood
    const finalMaskCanvas = document.createElement('canvas');
    finalMaskCanvas.width = mw;
    finalMaskCanvas.height = mh;
    const fCtx = finalMaskCanvas.getContext('2d', { willReadFrequently: true });
    if (!fCtx) return { maskCanvas: rawMaskCanvas, subjectLabel: payload.subjectLabel || 'subject' };

    const outImg = fCtx.createImageData(mw, mh);
    const out = outImg.data;

    for (let p = 0; p < mw * mh; p++) {
      const idx = p * 4;
      const bVal = bandData[idx] / 255; // 0 = outside, 1 = inside
      let alpha = rawData[idx] / 255;

      if (bVal <= 0.06) {
        alpha = 0;
      } else if (bVal >= 0.94) {
        alpha = 1;
      } else if (bgPalette.length > 0 && fgPalette.length > 0) {
        const pr = photoData[idx];
        const pg = photoData[idx + 1];
        const pb = photoData[idx + 2];

        let minBg = 999;
        for (let k = 0; k < bgPalette.length; k++) {
          const d = colorDist(pr, pg, pb, bgPalette[k][0], bgPalette[k][1], bgPalette[k][2]);
          if (d < minBg) minBg = d;
        }
        let minFg = 999;
        for (let k = 0; k < fgPalette.length; k++) {
          const d = colorDist(pr, pg, pb, fgPalette[k][0], fgPalette[k][1], fgPalette[k][2]);
          if (d < minFg) minFg = d;
        }

        const total = minBg + minFg + 1e-4;
        const fgProb = minBg / total; // closer to 1 means much closer to FG than BG
        // Combine spatial polygon weight with color likelihood
        const combined = fgProb * 0.62 + bVal * 0.38;
        alpha = Math.max(0, Math.min(1, (combined - 0.36) / 0.28));
      } else {
        alpha = bVal;
      }

      const aByte = Math.round(alpha * 255);
      // Store as white-with-alpha AND grayscale RGB so Canvas destination-in works cleanly
      out[idx] = 255;
      out[idx + 1] = 255;
      out[idx + 2] = 255;
      out[idx + 3] = aByte;
    }

    fCtx.putImageData(outImg, 0, 0);
    return {
      maskCanvas: finalMaskCanvas,
      subjectLabel: payload.subjectLabel || 'subject',
    };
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
    const dist = colorDist(data[idx], data[idx + 1], data[idx + 2], bgR, bgG, bgB);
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

    // Apply Cutout Alpha Mask (either Gemini AI + Brush refined mask, or fallback perimeter matte)
    if (backdropMode !== 'original') {
      if (opts.cutoutMaskCanvas) {
        const feather = Math.max(0, opts.maskFeather ?? 1.5);
        const shrink = opts.maskShrink ?? 0;

        // Apply optional mask feather / subtle edge shrink cleanly before masking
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
