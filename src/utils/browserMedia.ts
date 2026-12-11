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
  backgroundType?: 'uniform' | 'gradient' | 'textured' | 'complex';
  boundingBox: { ymin: number; xmin: number; ymax: number; xmax: number };
  contourPolygons: Array<Array<{ x: number; y: number }>>;
  innerHoles?: Array<Array<{ x: number; y: number }>>;
  softEdgeRegions?: Array<{ ymin: number; xmin: number; ymax: number; xmax: number }>;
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

function traceSmoothPolygon(
  ctx: CanvasRenderingContext2D,
  poly: Array<{ x: number; y: number }>,
  mw: number,
  mh: number
): void {
  if (poly.length < 3) return;
  const pts = poly.map((p) => ({
    x: Math.max(0, Math.min(mw, (p.x / 1000) * mw)),
    y: Math.max(0, Math.min(mh, (p.y / 1000) * mh)),
    onEdge: p.x <= 4 || p.x >= 996 || p.y <= 4 || p.y >= 996,
  }));

  const n = pts.length;
  const firstMidX = (pts[n - 1].x + pts[0].x) * 0.5;
  const firstMidY = (pts[n - 1].y + pts[0].y) * 0.5;
  ctx.beginPath();
  ctx.moveTo(firstMidX, firstMidY);
  for (let i = 0; i < n; i++) {
    const curr = pts[i];
    const next = pts[(i + 1) % n];
    const midX = (curr.x + next.x) * 0.5;
    const midY = (curr.y + next.y) * 0.5;
    if (curr.onEdge) {
      ctx.lineTo(curr.x, curr.y);
      ctx.lineTo(midX, midY);
    } else {
      ctx.quadraticCurveTo(curr.x, curr.y, midX, midY);
    }
  }
  ctx.closePath();
  ctx.fill();
}

/**
 * Calls server-side /api/remove-bg (powered by free-tier gemini-4-hydrogen)
 * and runs Photoshop-style 5-stage local spatial-color trimap alpha matting:
 * 1) Smooth Bezier rasterization of dense AI contour & inner holes
 * 2) Adaptive trimap + softEdgeRegions boost around hair/fur
 * 3) Edge-stopped connected background flood inside boundary & pockets
 * 4) 12x12 spatially-tiled local FG/BG color modeling + alpha unmixing
 * 5) Boundary ribbon guided smoothing & isolated island cleanup
 */
export async function generateAiCutoutMask(file: File): Promise<{
  maskCanvas: HTMLCanvasElement;
  subjectLabel: string;
}> {
  const srcUrl = URL.createObjectURL(file);
  try {
    const img = await loadImageElement(srcUrl);

    // Send sharp <= 1024px analysis image so Gemini sees hair, collars, fingers, and inner gaps
    const maxAnalysisSide = 1024;
    const scale = Math.min(1, maxAnalysisSide / Math.max(img.naturalWidth, img.naturalHeight));
    const aw = Math.max(64, Math.round(img.naturalWidth * scale));
    const ah = Math.max(64, Math.round(img.naturalHeight * scale));
    const prepCanvas = document.createElement('canvas');
    prepCanvas.width = aw;
    prepCanvas.height = ah;
    const pCtx = prepCanvas.getContext('2d');
    if (!pCtx) throw new Error('Canvas unavailable.');
    pCtx.drawImage(img, 0, 0, aw, ah);

    const dataUrl = prepCanvas.toDataURL('image/jpeg', 0.9);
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

    const maxMaskSide = 1400;
    const mScale = Math.min(1, maxMaskSide / Math.max(img.naturalWidth, img.naturalHeight));
    const mw = Math.max(64, Math.round(img.naturalWidth * mScale));
    const mh = Math.max(64, Math.round(img.naturalHeight * mScale));

    const workCanvas = document.createElement('canvas');
    workCanvas.width = mw;
    workCanvas.height = mh;
    const wCtx = workCanvas.getContext('2d', { willReadFrequently: true });
    if (!wCtx) throw new Error('Canvas unavailable.');
    wCtx.drawImage(img, 0, 0, mw, mh);
    const photoData = wCtx.getImageData(0, 0, mw, mh).data;

    // Stage 1: Smooth Bezier contour + inner holes rasterization
    const rawMaskCanvas = document.createElement('canvas');
    rawMaskCanvas.width = mw;
    rawMaskCanvas.height = mh;
    const rCtx = rawMaskCanvas.getContext('2d', { willReadFrequently: true });
    if (!rCtx) throw new Error('Canvas unavailable.');

    rCtx.fillStyle = '#000000';
    rCtx.fillRect(0, 0, mw, mh);

    rCtx.fillStyle = '#FFFFFF';
    for (const poly of payload.contourPolygons) {
      traceSmoothPolygon(rCtx, poly, mw, mh);
    }

    if (Array.isArray(payload.innerHoles)) {
      rCtx.fillStyle = '#000000';
      for (const hole of payload.innerHoles) {
        traceSmoothPolygon(rCtx, hole, mw, mh);
      }
    }

    // Stage 2: Build adaptive Trimap band + wide hair/fur band
    const bgType = payload.backgroundType || 'complex';
    const isCleanBg = bgType === 'uniform' || bgType === 'gradient';
    const baseBandFrac = isCleanBg ? 0.036 : 0.028;
    const bandRadius = Math.max(8, Math.round(Math.min(mw, mh) * baseBandFrac));
    const wideBandRadius = Math.max(14, Math.round(bandRadius * 1.65));

    const bandCanvas = document.createElement('canvas');
    bandCanvas.width = mw;
    bandCanvas.height = mh;
    const bCtx = bandCanvas.getContext('2d', { willReadFrequently: true });
    if (!bCtx) return { maskCanvas: rawMaskCanvas, subjectLabel: payload.subjectLabel || 'subject' };
    bCtx.filter = `blur(${bandRadius}px)`;
    bCtx.drawImage(rawMaskCanvas, 0, 0);

    const wideBandCanvas = document.createElement('canvas');
    wideBandCanvas.width = mw;
    wideBandCanvas.height = mh;
    const wbCtx = wideBandCanvas.getContext('2d', { willReadFrequently: true });
    if (wbCtx) {
      wbCtx.filter = `blur(${wideBandRadius}px)`;
      wbCtx.drawImage(rawMaskCanvas, 0, 0);
    }

    const rawData = rCtx.getImageData(0, 0, mw, mh).data;
    const bandData = bCtx.getImageData(0, 0, mw, mh).data;
    const wideBandData = wbCtx ? wbCtx.getImageData(0, 0, mw, mh).data : bandData;

    // Precompute soft-edge mask pixels (hair/fur/flyaway regions from Gemini)
    const softRegions = (payload.softEdgeRegions || []).map((b) => ({
      x0: (b.xmin / 1000) * mw,
      y0: (b.ymin / 1000) * mh,
      x1: (b.xmax / 1000) * mw,
      y1: (b.ymax / 1000) * mh,
    }));

    const pixelCount = mw * mh;
    const bValArr = new Float32Array(pixelCount);
    const inSoftRegion = new Uint8Array(pixelCount);

    for (let y = 0; y < mh; y++) {
      for (let x = 0; x < mw; x++) {
        const p = y * mw + x;
        let isSoft = 0;
        for (let s = 0; s < softRegions.length; s++) {
          const sr = softRegions[s];
          if (x >= sr.x0 && x <= sr.x1 && y >= sr.y0 && y <= sr.y1) {
            isSoft = 1;
            break;
          }
        }
        inSoftRegion[p] = isSoft;
        bValArr[p] = (isSoft ? wideBandData[p * 4] : bandData[p * 4]) / 255;
      }
    }

    // Stage 3: Edge-stopped connected BG flood from Definite BG into Unknown Band & pockets
    const connBg = new Uint8Array(pixelCount);
    const visited = new Uint8Array(pixelCount);
    const queue = new Int32Array(pixelCount);
    let head = 0;
    let tail = 0;

    for (let p = 0; p < pixelCount; p++) {
      if (bValArr[p] <= 0.08) {
        connBg[p] = 1;
        visited[p] = 1;
        queue[tail++] = p;
      }
    }

    const maxFloodDist = isCleanBg ? 68 : 44;
    const maxEdgeJump = isCleanBg ? 34 : 24;
    const minAllowBVal = isCleanBg ? 0.91 : 0.84;

    while (head < tail) {
      const p = queue[head++];
      const x = p % mw;
      const y = (p - x) / mw;
      const pIdx = p * 4;
      const pr = photoData[pIdx];
      const pg = photoData[pIdx + 1];
      const pb = photoData[pIdx + 2];

      const tryNeighbor = (np: number) => {
        if (visited[np]) return;
        const bv = bValArr[np];
        if (bv >= minAllowBVal) return; // Never flood into Definite FG core
        const nIdx = np * 4;
        const nr = photoData[nIdx];
        const ng = photoData[nIdx + 1];
        const nb = photoData[nIdx + 2];
        const diff = perceptualDist(pr, pg, pb, nr, ng, nb);
        const lumDiff = Math.abs(
          0.299 * (pr - nr) + 0.587 * (pg - ng) + 0.114 * (pb - nb)
        );
        // Stronger guard when moving deeper inside polygon (bv > 0.55)
        const limit = bv > 0.55 ? maxFloodDist * 0.68 : maxFloodDist;
        if (diff <= limit && lumDiff <= maxEdgeJump) {
          visited[np] = 1;
          connBg[np] = 1;
          queue[tail++] = np;
        }
      };

      if (x > 0) tryNeighbor(p - 1);
      if (x < mw - 1) tryNeighbor(p + 1);
      if (y > 0) tryNeighbor(p - mw);
      if (y < mh - 1) tryNeighbor(p + mw);
    }

    // Stage 4: 12x12 Spatially-Tiled Local FG & BG Color Palettes
    const GRID = 12;
    const tileFg: Array<Array<[number, number, number]>> = Array.from(
      { length: GRID * GRID },
      () => []
    );
    const tileBg: Array<Array<[number, number, number]>> = Array.from(
      { length: GRID * GRID },
      () => []
    );

    const globalBg: Array<[number, number, number]> = (payload.backgroundColors || [])
      .filter((c) => typeof c === 'string' && c.startsWith('#'))
      .map((c) => parseHexRgb(c));
    const globalFg: Array<[number, number, number]> = (payload.foregroundColors || [])
      .filter((c) => typeof c === 'string' && c.startsWith('#'))
      .map((c) => parseHexRgb(c));

    const step = Math.max(4, Math.floor(Math.min(mw, mh) / 72));
    for (let y = 1; y < mh - 1; y += step) {
      const ty = Math.min(GRID - 1, Math.floor((y / mh) * GRID));
      for (let x = 1; x < mw - 1; x += step) {
        const tx = Math.min(GRID - 1, Math.floor((x / mw) * GRID));
        const p = y * mw + x;
        const idx = p * 4;
        const rgb: [number, number, number] = [
          photoData[idx],
          photoData[idx + 1],
          photoData[idx + 2],
        ];
        const tIdx = ty * GRID + tx;
        if (bValArr[p] <= 0.1 || connBg[p] === 1) {
          if (tileBg[tIdx].length < 24) tileBg[tIdx].push(rgb);
        } else if (bValArr[p] >= 0.91 && connBg[p] === 0) {
          if (tileFg[tIdx].length < 24) tileFg[tIdx].push(rgb);
        }
      }
    }

    // Precompute 3x3 neighborhood pooled palettes per tile
    const poolFg: Array<Array<[number, number, number]>> = new Array(GRID * GRID);
    const poolBg: Array<Array<[number, number, number]>> = new Array(GRID * GRID);
    for (let ty = 0; ty < GRID; ty++) {
      for (let tx = 0; tx < GRID; tx++) {
        const fgList: Array<[number, number, number]> = [];
        const bgList: Array<[number, number, number]> = [];
        for (let dy = -1; dy <= 1; dy++) {
          const ny = ty + dy;
          if (ny < 0 || ny >= GRID) continue;
          for (let dx = -1; dx <= 1; dx++) {
            const nx = tx + dx;
            if (nx < 0 || nx >= GRID) continue;
            fgList.push(...tileFg[ny * GRID + nx]);
            bgList.push(...tileBg[ny * GRID + nx]);
          }
        }
        // Fallback if a tile edge had sparse neighbors
        if (fgList.length === 0) fgList.push(...globalFg);
        if (bgList.length === 0) bgList.push(...globalBg);
        poolFg[ty * GRID + tx] = fgList.slice(0, 64);
        poolBg[ty * GRID + tx] = bgList.slice(0, 64);
      }
    }

    // Solve local likelihood + alpha unmixing in the Transition Band
    const alphaBuf = new Float32Array(pixelCount);

    for (let y = 0; y < mh; y++) {
      const ty = Math.min(GRID - 1, Math.floor((y / mh) * GRID));
      for (let x = 0; x < mw; x++) {
        const p = y * mw + x;
        const bv = bValArr[p];

        if (bv <= 0.06) {
          alphaBuf[p] = 0;
          continue;
        }
        if (bv >= 0.94 && connBg[p] === 0) {
          alphaBuf[p] = 1;
          continue;
        }

        const tx = Math.min(GRID - 1, Math.floor((x / mw) * GRID));
        const tIdx = ty * GRID + tx;
        const fPal = poolFg[tIdx];
        const bPal = poolBg[tIdx];
        const idx = p * 4;
        const pr = photoData[idx];
        const pg = photoData[idx + 1];
        const pb = photoData[idx + 2];

        let alpha = rawData[idx] / 255;

        if (fPal.length > 0 && bPal.length > 0) {
          let minBg = 9999;
          let bestB = bPal[0];
          for (let k = 0; k < bPal.length; k++) {
            const c = bPal[k];
            const d = perceptualDist(pr, pg, pb, c[0], c[1], c[2]);
            if (d < minBg) {
              minBg = d;
              bestB = c;
            }
          }

          let minFg = 9999;
          let bestF = fPal[0];
          for (let k = 0; k < fPal.length; k++) {
            const c = fPal[k];
            const d = perceptualDist(pr, pg, pb, c[0], c[1], c[2]);
            if (d < minFg) {
              minFg = d;
              bestF = c;
            }
          }

          const fgProb = minBg / (minBg + minFg + 1e-4);

          // Linear unmixing alpha along B -> F vector for semi-transparent hair/anti-aliased pixels
          const fbR = bestF[0] - bestB[0];
          const fbG = bestF[1] - bestB[1];
          const fbB = bestF[2] - bestB[2];
          const fbMag2 = fbR * fbR + fbG * fbG + fbB * fbB;
          let unmixAlpha = fgProb;
          if (fbMag2 > 650) {
            const dot =
              (pr - bestB[0]) * fbR + (pg - bestB[1]) * fbG + (pb - bestB[2]) * fbB;
            unmixAlpha = Math.max(0, Math.min(1, dot / fbMag2));
          }

          const rawInside = rawData[idx] > 128 ? 1 : 0;
          const spatialPrior = bv * 0.65 + rawInside * 0.35;
          const colorScore = fgProb * 0.65 + unmixAlpha * 0.35;

          // If contiguous flood reached this pixel and color clearly favors BG, suppress strongly
          const floodPenalty = connBg[p] === 1 ? -0.24 : 0;
          const combined = colorScore * 0.66 + spatialPrior * 0.34 + floodPenalty;

          // Crisp S-curve transition (softer in hair regions, crisper on clothing/skin)
          if (inSoftRegion[p]) {
            alpha = Math.max(0, Math.min(1, (combined - 0.33) / 0.36));
          } else {
            alpha = Math.max(0, Math.min(1, (combined - 0.39) / 0.22));
          }
        } else {
          alpha = connBg[p] === 1 ? Math.max(0, bv * 0.35) : bv;
        }

        alphaBuf[p] = alpha;
      }
    }

    // Stage 5: Guided 3x3 smoothing in transition zone + speck/island removal
    const finalMaskCanvas = document.createElement('canvas');
    finalMaskCanvas.width = mw;
    finalMaskCanvas.height = mh;
    const fCtx = finalMaskCanvas.getContext('2d', { willReadFrequently: true });
    if (!fCtx) return { maskCanvas: rawMaskCanvas, subjectLabel: payload.subjectLabel || 'subject' };

    const outImg = fCtx.createImageData(mw, mh);
    const out = outImg.data;

    for (let y = 0; y < mh; y++) {
      for (let x = 0; x < mw; x++) {
        const p = y * mw + x;
        let a = alphaBuf[p];

        if (x > 0 && x < mw - 1 && y > 0 && y < mh - 1) {
          if (a > 0.02 && a < 0.98) {
            // Smooth edge alpha with 3x3 cross kernel
            const avg =
              (alphaBuf[p] * 4 +
                alphaBuf[p - 1] +
                alphaBuf[p + 1] +
                alphaBuf[p - mw] +
                alphaBuf[p + mw]) /
              8;
            a = avg;
          } else if (bValArr[p] < 0.35 && a > 0.2) {
            // Suppress stray tiny specks outside subject contour
            const nSum =
              alphaBuf[p - 1] +
              alphaBuf[p + 1] +
              alphaBuf[p - mw] +
              alphaBuf[p + mw];
            if (nSum < 1.2) a = 0;
          } else if (bValArr[p] > 0.82 && a < 0.8 && connBg[p] === 0) {
            // Heal tiny 1px pinholes deep inside solid subject
            const nSum =
              alphaBuf[p - 1] +
              alphaBuf[p + 1] +
              alphaBuf[p - mw] +
              alphaBuf[p + mw];
            if (nSum > 3.2) a = 1;
          }
        }

        const idx = p * 4;
        out[idx] = 255;
        out[idx + 1] = 255;
        out[idx + 2] = 255;
        out[idx + 3] = Math.round(Math.max(0, Math.min(1, a)) * 255);
      }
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
