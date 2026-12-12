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

/** Normalized per-channel RGB distance on an intuitive 0..255 scale */
function channelRmsDist(
  r1: number,
  g1: number,
  b1: number,
  r2: number,
  g2: number,
  b2: number
): number {
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return Math.sqrt((dr * dr + dg * dg + db * db) / 3);
}

let tfliteNoiseGuardInstalled = false;

function ensureTfliteConsoleGuard(): void {
  if (tfliteNoiseGuardInstalled || typeof console === 'undefined') return;
  tfliteNoiseGuardInstalled = true;
  const origError = console.error.bind(console);
  console.error = (...args: unknown[]) => {
    const first = typeof args[0] === 'string' ? args[0] : '';
    if (
      first.includes('Created TensorFlow Lite XNNPACK delegate') ||
      first.startsWith('INFO: Created TensorFlow Lite') ||
      first.includes('WARNING: Logging before InitGoogleLogging')
    ) {
      return;
    }
    origError(...args);
  };
}

let mpSegmenterPromise: Promise<{
  segment: (image: HTMLCanvasElement) => {
    confidenceMasks?: Array<{
      getAsFloat32Array: () => Float32Array;
      width: number;
      height: number;
      close?: () => void;
    }>;
    close?: () => void;
  };
}> | null = null;

async function getMediaPipeSegmenter() {
  ensureTfliteConsoleGuard();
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
    })().catch((err) => {
      mpSegmenterPromise = null;
      throw err;
    });
  }
  return mpSegmenterPromise;
}

/**
 * Quietly warms the lightweight ~2MB portrait cutout engine in the background
 * right after the user selects an image so clicking "AI Remove Background" runs in ~0.3s.
 */
export function preloadCutoutEngine(): void {
  void getMediaPipeSegmenter().catch(() => {
    // Silent warm-up; errors handled on explicit user action if needed
  });
}

function refinePortraitMatteHighRes(
  workCanvas: HTMLCanvasElement,
  rawFloats: Float32Array,
  sw: number,
  sh: number,
  mw: number,
  mh: number
): HTMLCanvasElement {
  const pixelCount = mw * mh;
  const confBuf = new Float32Array(pixelCount);

  // Bilinear upscale of float confidence map to exact full working resolution
  if (sw === mw && sh === mh) {
    confBuf.set(rawFloats.subarray(0, pixelCount));
  } else {
    const scaleX = sw / mw;
    const scaleY = sh / mh;
    for (let y = 0; y < mh; y++) {
      const gy = Math.max(0, Math.min(sh - 1, (y + 0.5) * scaleY - 0.5));
      const y0 = Math.floor(gy);
      const y1 = Math.min(sh - 1, y0 + 1);
      const wy = gy - y0;
      const row0 = y0 * sw;
      const row1 = y1 * sw;
      for (let x = 0; x < mw; x++) {
        const gx = Math.max(0, Math.min(sw - 1, (x + 0.5) * scaleX - 0.5));
        const x0 = Math.floor(gx);
        const x1 = Math.min(sw - 1, x0 + 1);
        const wx = gx - x0;
        const c00 = rawFloats[row0 + x0] ?? 0;
        const c10 = rawFloats[row0 + x1] ?? 0;
        const c01 = rawFloats[row1 + x0] ?? 0;
        const c11 = rawFloats[row1 + x1] ?? 0;
        const top = c00 + (c10 - c00) * wx;
        const bot = c01 + (c11 - c01) * wx;
        confBuf[y * mw + x] = top + (bot - top) * wy;
      }
    }
  }

  const wCtx = workCanvas.getContext('2d', { willReadFrequently: true });
  if (!wCtx) throw new Error('Canvas unavailable.');
  const photo = wCtx.getImageData(0, 0, mw, mh).data;

  // Detect studio/uniform backdrop shades across perimeter (handles softbox gradients & subtle vignettes)
  const rawWallSamples: Array<[number, number, number]> = [];
  const pStep = Math.max(2, Math.floor(Math.min(mw, mh) / 48));
  const topRows = [2, Math.min(mh - 2, Math.round(mh * 0.06))];
  for (const ry of topRows) {
    for (let x = 2; x < mw - 2; x += pStep) {
      const pTop = ry * mw + x;
      if (confBuf[pTop] <= 0.28) {
        const idx = pTop * 4;
        rawWallSamples.push([photo[idx], photo[idx + 1], photo[idx + 2]]);
      }
    }
  }
  const sideCols = [2, Math.min(mw - 2, Math.round(mw * 0.05)), Math.max(1, mw - 3), Math.max(1, mw - 1 - Math.round(mw * 0.05))];
  for (let y = 2; y < Math.floor(mh * 0.82); y += pStep) {
    for (const cx of sideCols) {
      const pSide = y * mw + cx;
      if (confBuf[pSide] <= 0.28) {
        const idx = pSide * 4;
        rawWallSamples.push([photo[idx], photo[idx + 1], photo[idx + 2]]);
      }
    }
  }

  let hasStudioWall = false;
  let wallR = 255;
  let wallG = 255;
  let wallB = 255;
  const wallPalette: Array<[number, number, number]> = [];

  if (rawWallSamples.length >= 10) {
    let rSum = 0;
    let gSum = 0;
    let bSum = 0;
    for (let k = 0; k < rawWallSamples.length; k++) {
      rSum += rawWallSamples[k][0];
      gSum += rawWallSamples[k][1];
      bSum += rawWallSamples[k][2];
    }
    wallR = rSum / rawWallSamples.length;
    wallG = gSum / rawWallSamples.length;
    wallB = bSum / rawWallSamples.length;

    let closeCount = 0;
    let devSum = 0;
    for (let k = 0; k < rawWallSamples.length; k++) {
      const d = channelRmsDist(
        rawWallSamples[k][0],
        rawWallSamples[k][1],
        rawWallSamples[k][2],
        wallR,
        wallG,
        wallB
      );
      devSum += d;
      if (d <= 32) closeCount++;
    }
    const avgDev = devSum / rawWallSamples.length;
    hasStudioWall = avgDev <= 28 || closeCount / rawWallSamples.length >= 0.72;

    // Keep compact diverse palette of up to 40 backdrop shades (captures wall gradients cleanly)
    const stride = Math.max(1, Math.floor(rawWallSamples.length / 40));
    for (let k = 0; k < rawWallSamples.length && wallPalette.length < 40; k += stride) {
      const s = rawWallSamples[k];
      if (!hasStudioWall || channelRmsDist(s[0], s[1], s[2], wallR, wallG, wallB) <= 42) {
        wallPalette.push(s);
      }
    }
    if (wallPalette.length === 0) wallPalette.push([wallR, wallG, wallB]);
  }

  const nearestWallSample = (
    r: number,
    g: number,
    b: number
  ): { dist: number; rgb: [number, number, number] } => {
    if (wallPalette.length === 0) {
      return { dist: 999, rgb: [wallR, wallG, wallB] };
    }
    let bestD = 999;
    let bestRgb: [number, number, number] = wallPalette[0];
    for (let k = 0; k < wallPalette.length; k++) {
      const w = wallPalette[k];
      const d = channelRmsDist(r, g, b, w[0], w[1], w[2]);
      if (d < bestD) {
        bestD = d;
        bestRgb = w;
      }
    }
    return { dist: bestD, rgb: bestRgb };
  };

  // Detect whether center torso clothing actually matches the backdrop color (protects white shirts on white walls)
  let shirtMatchesWall = false;
  if (hasStudioWall) {
    let torsoSampleCount = 0;
    let torsoMatchCount = 0;
    const tStep = Math.max(3, Math.floor(Math.min(mw, mh) / 40));
    for (let y = Math.floor(mh * 0.58); y < Math.floor(mh * 0.92); y += tStep) {
      for (let x = Math.floor(mw * 0.36); x < Math.floor(mw * 0.64); x += tStep) {
        const p = y * mw + x;
        if (confBuf[p] >= 0.85) {
          torsoSampleCount++;
          const idx = p * 4;
          if (nearestWallSample(photo[idx], photo[idx + 1], photo[idx + 2]).dist <= 26) {
            torsoMatchCount++;
          }
        }
      }
    }
    if (torsoSampleCount >= 8 && torsoMatchCount / torsoSampleCount >= 0.45) {
      shirtMatchesWall = true;
    }
  }

  const isProtectedCore = (x: number, y: number, conf: number): boolean => {
    // Protect eyes, nose, teeth, and forehead highlights inside face center
    if (
      y >= mh * 0.12 &&
      y <= mh * 0.44 &&
      x >= mw * 0.33 &&
      x <= mw * 0.67 &&
      conf >= 0.82
    ) {
      return true;
    }
    // Protect torso center (especially if wearing white/light shirt against light studio backdrop)
    if (
      shirtMatchesWall &&
      y >= mh * 0.54 &&
      x >= mw * 0.25 &&
      x <= mw * 0.75 &&
      conf >= 0.82
    ) {
      return true;
    }
    if (
      !shirtMatchesWall &&
      y >= mh * 0.54 &&
      x >= mw * 0.38 &&
      x <= mw * 0.62 &&
      conf >= 0.985
    ) {
      return true;
    }
    return false;
  };

  // Pass 1: Edge-stopped exterior wall flood from low-confidence outer backdrop
  const connBg = new Uint8Array(pixelCount);
  const visited = new Uint8Array(pixelCount);
  const queue = new Int32Array(pixelCount);
  let head = 0;
  let tail = 0;

  for (let p = 0; p < pixelCount; p++) {
    if (confBuf[p] <= 0.16) {
      connBg[p] = 1;
      visited[p] = 1;
      queue[tail++] = p;
    }
  }

  const maxStepJump = hasStudioWall ? 16 : 12;
  while (head < tail) {
    const p = queue[head++];
    const x = p % mw;
    const y = (p - x) / mw;
    const pIdx = p * 4;
    const pr = photo[pIdx];
    const pg = photo[pIdx + 1];
    const pb = photo[pIdx + 2];

    const tryNeighbor = (nx: number, ny: number) => {
      const np = ny * mw + nx;
      if (visited[np]) return;
      const nc = confBuf[np];
      if (nc >= 0.992 || isProtectedCore(nx, ny, nc)) return;
      const nIdx = np * 4;
      const nr = photo[nIdx];
      const ng = photo[nIdx + 1];
      const nb = photo[nIdx + 2];

      const stepDist = channelRmsDist(pr, pg, pb, nr, ng, nb);
      if (stepDist > maxStepJump) return;

      if (hasStudioWall) {
        const dWall = nearestWallSample(nr, ng, nb).dist;
        const allowed = nc > 0.75 ? 20 : 28;
        if (dWall <= allowed) {
          visited[np] = 1;
          connBg[np] = 1;
          queue[tail++] = np;
        }
      } else if (nc < 0.62) {
        visited[np] = 1;
        connBg[np] = 1;
        queue[tail++] = np;
      }
    };

    if (x > 0) tryNeighbor(x - 1, y);
    if (x < mw - 1) tryNeighbor(x + 1, y);
    if (y > 0) tryNeighbor(x, y - 1);
    if (y < mh - 1) tryNeighbor(x, y + 1);
  }

  // Fast 2-pass Chamfer Distance Transform: exact pixel distance from exterior BG (conf <= 0.30 || connBg)
  const bgDistPx = new Int16Array(pixelCount);
  for (let p = 0; p < pixelCount; p++) {
    bgDistPx[p] = confBuf[p] <= 0.3 || connBg[p] === 1 ? 0 : 9999;
  }
  for (let y = 0; y < mh; y++) {
    const row = y * mw;
    for (let x = 0; x < mw; x++) {
      const p = row + x;
      let d = bgDistPx[p];
      if (d === 0) continue;
      if (x > 0 && bgDistPx[p - 1] + 1 < d) d = bgDistPx[p - 1] + 1;
      if (y > 0 && bgDistPx[p - mw] + 1 < d) d = bgDistPx[p - mw] + 1;
      bgDistPx[p] = d;
    }
  }
  for (let y = mh - 1; y >= 0; y--) {
    const row = y * mw;
    for (let x = mw - 1; x >= 0; x--) {
      const p = row + x;
      let d = bgDistPx[p];
      if (d === 0) continue;
      if (x < mw - 1 && bgDistPx[p + 1] + 1 < d) d = bgDistPx[p + 1] + 1;
      if (y < mh - 1 && bgDistPx[p + mw] + 1 < d) d = bgDistPx[p + mw] + 1;
      bgDistPx[p] = d;
    }
  }
  const pocketReachPx = Math.max(48, Math.round(Math.min(mw, mh) * 0.13));

  // Pass 2: Detect enclosed background pockets trapped behind curly hair loops (never poison tileFg with these!)
  const suspectedPocket = new Uint8Array(pixelCount);
  const wallChroma = Math.max(wallR, wallG, wallB) - Math.min(wallR, wallG, wallB);
  const isNeutralStudioWall = hasStudioWall && wallChroma <= 22;
  const matchesWallOrShadow = (r: number, g: number, b: number, maxDist: number, maxShadowDist: number): boolean => {
    const dw = nearestWallSample(r, g, b).dist;
    if (dw <= maxDist) return true;
    if (isNeutralStudioWall) {
      const chroma = Math.max(r, g, b) - Math.min(r, g, b);
      const avgL = (r + g + b) / 3;
      const wallL = (wallR + wallG + wallB) / 3;
      if (chroma <= 18 && avgL >= wallL - maxShadowDist && dw <= maxShadowDist) {
        return true;
      }
    }
    return false;
  };

  if (hasStudioWall) {
    let pHead = 0;
    let pTail = 0;
    for (let y = 0; y < mh; y++) {
      const row = y * mw;
      for (let x = 0; x < mw; x++) {
        const p = row + x;
        if (connBg[p] === 1) continue;
        if (bgDistPx[p] > pocketReachPx) continue;
        if (isProtectedCore(x, y, confBuf[p])) continue;
        const idx = p * 4;
        if (matchesWallOrShadow(photo[idx], photo[idx + 1], photo[idx + 2], 22, 38)) {
          suspectedPocket[p] = 1;
          connBg[p] = 1;
          queue[pTail++] = p;
        }
      }
    }

    // Grow connected enclosed pockets smoothly up to outer curl strands
    while (pHead < pTail) {
      const p = queue[pHead++];
      const x = p % mw;
      const y = (p - x) / mw;
      const pIdx = p * 4;
      const pr = photo[pIdx];
      const pg = photo[pIdx + 1];
      const pb = photo[pIdx + 2];

      const tryGrowPocket = (nx: number, ny: number) => {
        const np = ny * mw + nx;
        if (connBg[np] === 1 || suspectedPocket[np] === 1) return;
        if (bgDistPx[np] > pocketReachPx + 16) return;
        if (isProtectedCore(nx, ny, confBuf[np])) return;
        const nIdx = np * 4;
        const nr = photo[nIdx];
        const ng = photo[nIdx + 1];
        const nb = photo[nIdx + 2];
        if (channelRmsDist(pr, pg, pb, nr, ng, nb) > 14) return;
        if (matchesWallOrShadow(nr, ng, nb, 24, 42)) {
          suspectedPocket[np] = 1;
          connBg[np] = 1;
          queue[pTail++] = np;
        }
      };

      if (x > 0) tryGrowPocket(x - 1, y);
      if (x < mw - 1) tryGrowPocket(x + 1, y);
      if (y > 0) tryGrowPocket(x, y - 1);
      if (y < mh - 1) tryGrowPocket(x, y + 1);
    }
  }

  // Build 16x16 Spatial Local FG & BG Palettes (STRICTLY excluding suspected pockets from FG!)
  const GRID = 16;
  const tileFg: Array<Array<[number, number, number]>> = Array.from(
    { length: GRID * GRID },
    () => []
  );
  const tileBg: Array<Array<[number, number, number]>> = Array.from(
    { length: GRID * GRID },
    () => []
  );

  const step = Math.max(2, Math.floor(Math.min(mw, mh) / 88));
  for (let y = 1; y < mh - 1; y += step) {
    const ty = Math.min(GRID - 1, Math.floor((y / mh) * GRID));
    for (let x = 1; x < mw - 1; x += step) {
      const tx = Math.min(GRID - 1, Math.floor((x / mw) * GRID));
      const p = y * mw + x;
      const c = confBuf[p];
      const idx = p * 4;
      const r = photo[idx];
      const g = photo[idx + 1];
      const b = photo[idx + 2];
      const tIdx = ty * GRID + tx;

      if (
        c >= 0.92 &&
        connBg[p] === 0 &&
        suspectedPocket[p] === 0 &&
        (!hasStudioWall || !matchesWallOrShadow(r, g, b, 25, 36) || isProtectedCore(x, y, c))
      ) {
        if (tileFg[tIdx].length < 22) tileFg[tIdx].push([r, g, b]);
      } else if (c <= 0.1 || connBg[p] === 1 || suspectedPocket[p] === 1) {
        if (tileBg[tIdx].length < 22) tileBg[tIdx].push([r, g, b]);
      }
    }
  }

  const poolFg: Array<Array<[number, number, number]>> = new Array(GRID * GRID);
  const poolBg: Array<Array<[number, number, number]>> = new Array(GRID * GRID);
  for (let ty = 0; ty < GRID; ty++) {
    for (let tx = 0; tx < GRID; tx++) {
      const fList: Array<[number, number, number]> = [];
      const bList: Array<[number, number, number]> = [];
      for (let dy = -1; dy <= 1; dy++) {
        const ny = ty + dy;
        if (ny < 0 || ny >= GRID) continue;
        for (let dx = -1; dx <= 1; dx++) {
          const nx = tx + dx;
          if (nx < 0 || nx >= GRID) continue;
          fList.push(...tileFg[ny * GRID + nx]);
          bList.push(...tileBg[ny * GRID + nx]);
        }
      }
      if (bList.length === 0 && wallPalette.length > 0) {
        bList.push(...wallPalette.slice(0, 8));
      }
      poolFg[ty * GRID + tx] = fList.slice(0, 36);
      poolBg[ty * GRID + tx] = bList.slice(0, 36);
    }
  }

  const alphaBuf = new Float32Array(pixelCount);

  for (let y = 0; y < mh; y++) {
    const ty = Math.min(GRID - 1, Math.floor((y / mh) * GRID));
    for (let x = 0; x < mw; x++) {
      const p = y * mw + x;
      const conf = confBuf[p];

      if (conf <= 0.05 || connBg[p] === 1 || suspectedPocket[p] === 1) {
        alphaBuf[p] = 0;
        continue;
      }

      const tx = Math.min(GRID - 1, Math.floor((x / mw) * GRID));
      const tIdx = ty * GRID + tx;
      const fPal = poolFg[tIdx];
      const bPal = poolBg[tIdx];
      const idx = p * 4;
      const pr = photo[idx];
      const pg = photo[idx + 1];
      const pb = photo[idx + 2];

      const protectedCore = isProtectedCore(x, y, conf);
      const nearHairOrContour = bgDistPx[p] <= pocketReachPx && !protectedCore;

      if (conf >= 0.992 && !nearHairOrContour) {
        alphaBuf[p] = 1;
        continue;
      }

      let a = conf >= 0.985 ? 1 : conf;
      let minBg = 9999;
      let minFg = 9999;
      let bestF: [number, number, number] | null = null;
      let bestB: [number, number, number] | null = null;

      if (fPal.length > 0) {
        bestF = fPal[0];
        for (let k = 0; k < fPal.length; k++) {
          const c = fPal[k];
          const d = channelRmsDist(pr, pg, pb, c[0], c[1], c[2]);
          if (d < minFg) {
            minFg = d;
            bestF = c;
          }
        }
      }

      if (bPal.length > 0) {
        bestB = bPal[0];
        for (let k = 0; k < bPal.length; k++) {
          const c = bPal[k];
          const d = channelRmsDist(pr, pg, pb, c[0], c[1], c[2]);
          if (d < minBg) {
            minBg = d;
            bestB = c;
          }
        }
      }

      if (conf < 0.985 && bestF && bestB) {
        const fgProb = minBg / (minBg + minFg + 1e-4);
        const fbR = bestF[0] - bestB[0];
        const fbG = bestF[1] - bestB[1];
        const fbB = bestF[2] - bestB[2];
        const fbMag2 = fbR * fbR + fbG * fbG + fbB * fbB;
        let unmixAlpha = fgProb;
        if (fbMag2 > 250) {
          const dot = (pr - bestB[0]) * fbR + (pg - bestB[1]) * fbG + (pb - bestB[2]) * fbB;
          unmixAlpha = Math.max(0, Math.min(1, dot / fbMag2));
        }

        const colorSignal = fgProb * 0.55 + unmixAlpha * 0.45;
        const sep = Math.abs(minBg - minFg);
        const colorWeight = sep > 8 ? 0.72 : 0.35;
        const combined = colorSignal * colorWeight + conf * (1 - colorWeight);
        a = Math.max(0, Math.min(1, (combined - 0.42) / 0.28));
      } else if (conf < 0.985) {
        a = Math.max(0, Math.min(1, (conf - 0.42) / 0.28));
      }

      // Linear Backdrop-Subtractive Hair Strand Unmixing (wipes remaining bright edge halo & pockets cleanly)
      if (hasStudioWall && nearHairOrContour) {
        const wallMatch = nearestWallSample(pr, pg, pb);
        const dw = wallMatch.dist;
        if (dw <= 19 && minFg >= dw + 8) {
          a = 0;
        } else if (dw <= 50 && bestF && minFg >= 12) {
          const bw = wallMatch.rgb;
          const fbR = bestF[0] - bw[0];
          const fbG = bestF[1] - bw[1];
          const fbB = bestF[2] - bw[2];
          const fbMag2 = fbR * fbR + fbG * fbG + fbB * fbB;
          if (fbMag2 > 900) {
            const dot = (pr - bw[0]) * fbR + (pg - bw[1]) * fbG + (pb - bw[2]) * fbB;
            const tUnmix = Math.max(0, Math.min(1, dot / fbMag2));
            const ramp = Math.max(0, Math.min(1, (tUnmix - 0.08) / 0.74));
            a = Math.min(a, ramp);
          }
        }
      }

      alphaBuf[p] = a;
    }
  }

  // Final 3x3 cross anti-aliasing & mask write
  const outCanvas = document.createElement('canvas');
  outCanvas.width = mw;
  outCanvas.height = mh;
  const oCtx = outCanvas.getContext('2d', { willReadFrequently: true });
  if (!oCtx) throw new Error('Canvas unavailable.');

  const outImg = oCtx.createImageData(mw, mh);
  const out = outImg.data;
  for (let y = 0; y < mh; y++) {
    for (let x = 0; x < mw; x++) {
      const p = y * mw + x;
      let a = alphaBuf[p];
      if (a > 0.03 && a < 0.97 && x > 0 && x < mw - 1 && y > 0 && y < mh - 1) {
        a =
          (alphaBuf[p] * 4 +
            alphaBuf[p - 1] +
            alphaBuf[p + 1] +
            alphaBuf[p - mw] +
            alphaBuf[p + mw]) /
          8;
      }
      if (a <= 0.04) a = 0;
      else if (a >= 0.95) a = 1;

      const idx = p * 4;
      out[idx] = 255;
      out[idx + 1] = 255;
      out[idx + 2] = 255;
      out[idx + 3] = Math.round(a * 255);
    }
  }
  oCtx.putImageData(outImg, 0, 0);
  return outCanvas;
}

async function runPortraitSegmenterMask(
  workCanvas: HTMLCanvasElement,
  mw: number,
  mh: number,
  onProgress?: (pct: number) => void
): Promise<{ maskCanvas: HTMLCanvasElement; isValidPortrait: boolean }> {
  onProgress?.(24);
  const segmenter = await getMediaPipeSegmenter();
  onProgress?.(55);

  const result = segmenter.segment(workCanvas);
  const conf = result.confidenceMasks?.[0];
  if (!conf) {
    result.close?.();
    return { maskCanvas: workCanvas, isValidPortrait: false };
  }

  const rawFloats = new Float32Array(conf.getAsFloat32Array());
  const sw = conf.width || mw;
  const sh = conf.height || mh;
  conf.close?.();
  result.close?.();

  // Check if a real human subject was confidently detected
  let maxConf = 0;
  let fgCount = 0;
  const total = Math.max(1, sw * sh);
  for (let i = 0; i < total; i++) {
    const v = rawFloats[i] ?? 0;
    if (v > maxConf) maxConf = v;
    if (v >= 0.5) fgCount++;
  }
  const fgRatio = fgCount / total;
  if (maxConf < 0.6 || fgRatio < 0.035 || fgRatio > 0.97) {
    return { maskCanvas: workCanvas, isValidPortrait: false };
  }

  onProgress?.(78);
  const refined = refinePortraitMatteHighRes(workCanvas, rawFloats, sw, sh, mw, mh);
  onProgress?.(96);
  return { maskCanvas: refined, isValidPortrait: true };
}

async function runIsnetForegroundMask(
  workCanvas: HTMLCanvasElement,
  mw: number,
  mh: number,
  onProgress?: (pct: number) => void
): Promise<HTMLCanvasElement> {
  // Inference at 768px max side keeps ISNet crisp while cutting CPU time in half
  const maxInferSide = 768;
  const iScale = Math.min(1, maxInferSide / Math.max(mw, mh));
  const iw = Math.max(64, Math.round(mw * iScale));
  const ih = Math.max(64, Math.round(mh * iScale));
  const inferCanvas = document.createElement('canvas');
  inferCanvas.width = iw;
  inferCanvas.height = ih;
  const iCtx = inferCanvas.getContext('2d');
  if (!iCtx) throw new Error('Canvas unavailable.');
  iCtx.drawImage(workCanvas, 0, 0, iw, ih);
  const inferBlob = await canvasToBlob(inferCanvas, 'image/png', 1);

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
        const pct = sumTotal > 0 ? Math.min(82, 20 + Math.round((loaded / sumTotal) * 62)) : 28;
        onProgress(pct);
      } else if (key.startsWith('compute:')) {
        const pct = total > 0 ? Math.min(96, 82 + Math.round((current / total) * 14)) : 90;
        onProgress(pct);
      }
    },
  };

  const alphaBlob = await segmentForeground(inferBlob, config);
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

    const imgData = oCtx.getImageData(0, 0, mw, mh);
    const px = imgData.data;
    for (let i = 0; i < px.length; i += 4) {
      let a = px[i + 3];
      if (a <= 12) a = 0;
      else if (a >= 244) a = 255;
      px[i] = 255;
      px[i + 1] = 255;
      px[i + 2] = 255;
      px[i + 3] = a;
    }
    oCtx.putImageData(imgData, 0, 0);
    return outCanvas;
  } finally {
    URL.revokeObjectURL(alphaUrl);
  }
}

/**
 * Ultra-fast pixel cutout pipeline:
 * 1) Fires non-blocking /api/remove-bg Gemini metadata analysis & key verification
 * 2) Runs lightweight ~2MB MediaPipe portrait neural segmentation + full-res color-guided edge refiner (~0.3s warm)
 * 3) Automatically engages ISNet deep neural matting only if the photo contains a non-human product/object.
 */
export async function generateAiCutoutMask(
  file: File,
  onProgress?: (pct: number) => void,
  onMetaReady?: (subjectLabel: string) => void,
  mode: 'fast' | 'ultra-hd' = 'fast'
): Promise<{
  maskCanvas: HTMLCanvasElement;
  subjectLabel: string;
}> {
  const srcUrl = URL.createObjectURL(file);
  try {
    onProgress?.(6);
    const img = await loadImageElement(srcUrl);

    // Tiny <= 256px preview for fast non-blocking Gemini metadata tagging
    const maxGeminiSide = 256;
    const gScale = Math.min(1, maxGeminiSide / Math.max(img.naturalWidth, img.naturalHeight));
    const gw = Math.max(48, Math.round(img.naturalWidth * gScale));
    const gh = Math.max(48, Math.round(img.naturalHeight * gScale));
    const prepCanvas = document.createElement('canvas');
    prepCanvas.width = gw;
    prepCanvas.height = gh;
    const pCtx = prepCanvas.getContext('2d');
    if (!pCtx) throw new Error('Canvas unavailable.');
    pCtx.drawImage(img, 0, 0, gw, gh);

    const dataUrl = prepCanvas.toDataURL('image/jpeg', 0.8);
    const base64 = dataUrl.split(',')[1] || '';

    // Sharp <= 1000px working canvas (2x+ above passport/ID dimensions, ultra fast)
    const maxMaskSide = 1000;
    const mScale = Math.min(1, maxMaskSide / Math.max(img.naturalWidth, img.naturalHeight));
    const mw = Math.max(64, Math.round(img.naturalWidth * mScale));
    const mh = Math.max(64, Math.round(img.naturalHeight * mScale));

    const workCanvas = document.createElement('canvas');
    workCanvas.width = mw;
    workCanvas.height = mh;
    const wCtx = workCanvas.getContext('2d', { willReadFrequently: true });
    if (!wCtx) throw new Error('Canvas unavailable.');
    wCtx.drawImage(img, 0, 0, mw, mh);

    onProgress?.(12);

    // Non-blocking Gemini classification (never stalls cutout when Gemini API is busy)
    let missingKeyErr: Error | null = null;
    let resolvedLabel = 'portrait';

    const geminiBgTask = fetch('/api/remove-bg', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ imageBase64: base64, mimeType: 'image/jpeg' }),
    })
      .then(async (resp) => {
        const data = (await resp.json().catch(() => ({}))) as Partial<AiSegmentationResponse> & {
          error?: string;
          code?: string;
        };
        if (!resp.ok) {
          if (data.code === 'MISSING_API_KEY') {
            missingKeyErr = new Error(
              data.error || 'GEMINI_API_KEY is not configured on the server.'
            );
          }
          return;
        }
        if (data.subjectLabel) {
          resolvedLabel = data.subjectLabel;
          onMetaReady?.(data.subjectLabel);
        }
      })
      .catch(() => {
        // Ignore transient network errors for optional label metadata
      });

    // Primary fast track: MediaPipe portrait segmenter + Chamfer Pocket Killer + Full-Res Edge Refiner
    let finalMask: HTMLCanvasElement | null = null;
    if (mode !== 'ultra-hd') {
      try {
        const portraitRes = await runPortraitSegmenterMask(workCanvas, mw, mh, onProgress);
        if (portraitRes.isValidPortrait) {
          finalMask = portraitRes.maskCanvas;
        }
      } catch {
        // Fall through cleanly to ISNet if MediaPipe fails
      }
    }

    // Object/Product track or explicit Ultra-HD hair mode: ISNet neural foreground matting
    if (!finalMask) {
      if (mode !== 'ultra-hd') resolvedLabel = 'subject';
      finalMask = await runIsnetForegroundMask(workCanvas, mw, mh, onProgress);
    }

    // Give instant check ~10ms if /api/remove-bg already returned MISSING_API_KEY locally
    await Promise.race([geminiBgTask, new Promise((r) => globalThis.setTimeout(r, 10))]);
    if (missingKeyErr) {
      throw missingKeyErr;
    }

    onProgress?.(100);
    return {
      maskCanvas: finalMask,
      subjectLabel: resolvedLabel,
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

          // Sample uniform/studio wall palette BEFORE destination-in wipes outer background pixels
          let wallR = 255;
          let wallG = 255;
          let wallB = 255;
          let hasUniformBg = false;
          const wallPal: Array<[number, number, number]> = [];
          if (decontamStrength > 0.02) {
            const retouchReadPre = retouchCanvas.getContext('2d', { willReadFrequently: true });
            const maskPxPre = aCtx.getImageData(0, 0, srcW, srcH).data;
            if (retouchReadPre) {
              const photoPre = retouchReadPre.getImageData(0, 0, srcW, srcH).data;
              const samples: Array<[number, number, number]> = [];
              const sxStep = Math.max(2, Math.floor(srcW / 32));
              const syStep = Math.max(2, Math.floor(srcH / 32));
              for (let x = 2; x < srcW - 2; x += sxStep) {
                const pTop = 2 * srcW + x;
                if (maskPxPre[pTop * 4 + 3] <= 8) {
                  samples.push([photoPre[pTop * 4], photoPre[pTop * 4 + 1], photoPre[pTop * 4 + 2]]);
                }
              }
              for (let y = 2; y < Math.floor(srcH * 0.78); y += syStep) {
                const pL = y * srcW + 2;
                const pR = y * srcW + (srcW - 3);
                if (maskPxPre[pL * 4 + 3] <= 8) {
                  samples.push([photoPre[pL * 4], photoPre[pL * 4 + 1], photoPre[pL * 4 + 2]]);
                }
                if (maskPxPre[pR * 4 + 3] <= 8) {
                  samples.push([photoPre[pR * 4], photoPre[pR * 4 + 1], photoPre[pR * 4 + 2]]);
                }
              }
              if (samples.length >= 10) {
                let rS = 0;
                let gS = 0;
                let bS = 0;
                for (let k = 0; k < samples.length; k++) {
                  rS += samples[k][0];
                  gS += samples[k][1];
                  bS += samples[k][2];
                }
                wallR = rS / samples.length;
                wallG = gS / samples.length;
                wallB = bS / samples.length;
                let dev = 0;
                for (let k = 0; k < samples.length; k++) {
                  dev += channelRmsDist(samples[k][0], samples[k][1], samples[k][2], wallR, wallG, wallB);
                }
                hasUniformBg = dev / samples.length <= 28;
                const pStride = Math.max(1, Math.floor(samples.length / 28));
                for (let k = 0; k < samples.length && wallPal.length < 28; k += pStride) {
                  wallPal.push(samples[k]);
                }
              }
            }
          }

          const minWallDist = (r: number, g: number, b: number): number => {
            if (wallPal.length === 0) return channelRmsDist(r, g, b, wallR, wallG, wallB);
            let minD = 999;
            for (let k = 0; k < wallPal.length; k++) {
              const d = channelRmsDist(r, g, b, wallPal[k][0], wallPal[k][1], wallPal[k][2]);
              if (d < minD) minD = d;
            }
            return minD;
          };

          rCtx.save();
          rCtx.globalCompositeOperation = 'destination-in';
          rCtx.drawImage(adjMask, 0, 0, srcW, srcH);
          rCtx.restore();

          // True foreground-guided edge color decontamination (replaces bright white wall spill on hair strands)
          if (decontamStrength > 0.02) {
            const retouchCtxRead = retouchCanvas.getContext('2d', { willReadFrequently: true });
            if (retouchCtxRead) {
              const imgData = retouchCtxRead.getImageData(0, 0, srcW, srcH);
              const px = imgData.data;
              const copy = new Uint8ClampedArray(px);
              for (let y = 0; y < srcH; y++) {
                for (let x = 0; x < srcW; x++) {
                  const idx = (y * srcW + x) * 4;
                  const a = copy[idx + 3];
                  if (a <= 4) continue;

                  let nearTransparent = a < 252;
                  if (!nearTransparent && hasUniformBg) {
                    outerCheck: for (let dy = -2; dy <= 2; dy++) {
                      const ny = y + dy;
                      if (ny < 0 || ny >= srcH) continue;
                      for (let dx = -2; dx <= 2; dx++) {
                        const nx = x + dx;
                        if (nx < 0 || nx >= srcW) continue;
                        if (copy[(ny * srcW + nx) * 4 + 3] <= 48) {
                          nearTransparent = true;
                          break outerCheck;
                        }
                      }
                    }
                  }

                  if (nearTransparent) {
                    let sumR = 0;
                    let sumG = 0;
                    let sumB = 0;
                    let count = 0;
                    for (let dy = -3; dy <= 3; dy++) {
                      const ny = y + dy;
                      if (ny < 0 || ny >= srcH) continue;
                      for (let dx = -3; dx <= 3; dx++) {
                        const nx = x + dx;
                        if (nx < 0 || nx >= srcW) continue;
                        const nIdx = (ny * srcW + nx) * 4;
                        if (copy[nIdx + 3] >= 250) {
                          if (!hasUniformBg || minWallDist(copy[nIdx], copy[nIdx + 1], copy[nIdx + 2]) > 22) {
                            sumR += copy[nIdx];
                            sumG += copy[nIdx + 1];
                            sumB += copy[nIdx + 2];
                            count++;
                          }
                        }
                      }
                    }
                    if (count < 2) {
                      for (let dy = -6; dy <= 6; dy += 2) {
                        const ny = y + dy;
                        if (ny < 0 || ny >= srcH) continue;
                        for (let dx = -6; dx <= 6; dx += 2) {
                          const nx = x + dx;
                          if (nx < 0 || nx >= srcW) continue;
                          const nIdx = (ny * srcW + nx) * 4;
                          if (copy[nIdx + 3] >= 248) {
                            if (!hasUniformBg || minWallDist(copy[nIdx], copy[nIdx + 1], copy[nIdx + 2]) > 18) {
                              sumR += copy[nIdx];
                              sumG += copy[nIdx + 1];
                              sumB += copy[nIdx + 2];
                              count++;
                            }
                          }
                        }
                      }
                    }

                    if (count > 0) {
                      const fgR = sumR / count;
                      const fgG = sumG / count;
                      const fgB = sumB / count;
                      const aNorm = a / 255;
                      const curWallDist = hasUniformBg ? minWallDist(copy[idx], copy[idx + 1], copy[idx + 2]) : 999;
                      const fgDiff = channelRmsDist(copy[idx], copy[idx + 1], copy[idx + 2], fgR, fgG, fgB);

                      // Pull contaminated hair/edge pixels strongly toward real interior hair/cloth color
                      const basePull =
                        a < 252
                          ? Math.pow(1 - aNorm, 0.44) * decontamStrength * 1.45
                          : hasUniformBg && curWallDist < fgDiff + 8
                          ? 0.78 * decontamStrength
                          : 0;
                      const spillBoost =
                        a < 252 && hasUniformBg && curWallDist < fgDiff + 14
                          ? 0.35 * decontamStrength
                          : 0;
                      const w = Math.min(1, basePull + spillBoost);
                      if (w > 0) {
                        px[idx] = Math.round(copy[idx] * (1 - w) + fgR * w);
                        px[idx + 1] = Math.round(copy[idx + 1] * (1 - w) + fgG * w);
                        px[idx + 2] = Math.round(copy[idx + 2] * (1 - w) + fgB * w);
                      }

                      if (hasUniformBg && a < 115 && curWallDist <= 22 && fgDiff > 24) {
                        px[idx + 3] = Math.round(a * 0.42);
                      }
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
