import { PDFDocument } from 'pdf-lib';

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
  fitMode?: 'cover' | 'contain';
  rotateDeg?: 0 | 90 | 180 | 270;
  fineAngle?: number; // -15 to +15 deg
  zoom?: number; // 1.0 to 2.5
  panX?: number; // -100 to +100
  panY?: number; // -100 to +100
  flipH?: boolean;
  brightness?: number; // 60..150, default 100
  contrast?: number; // 60..160, default 100
  saturation?: number; // 0..180, default 100
  warmth?: number; // -40..+40, default 0
  skinSmooth?: number; // 0..100, default 0
  sharpen?: number; // 0..100, default 0
  vignette?: number; // 0..60, default 0
  grayscale?: boolean;
  bgColor?: string | null;
  bgTolerance?: number; // 10..85, default 36
  bgFeather?: number; // 0..30, default 12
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

export const PAPER_DIMENSIONS_MM: Record<PrintPaperId, { w: number; h: number; labelEn: string; labelBn: string }> = {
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

/**
 * Edge-connected smart backdrop replacement on the intermediate canvas.
 * Samples top/side borders to estimate wall/backdrop color and runs a connected flood-fill
 * from image perimeters so enclosed clothing/eyes are never punched out.
 */
function applyStudioBackgroundReplace(
  canvas: HTMLCanvasElement,
  targetHex: string,
  tolerance: number,
  feather: number
): void {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  const imgData = ctx.getImageData(0, 0, w, h);
  const data = imgData.data;

  // Sample perimeter border pixels (top row + upper left/right columns) to detect background color
  const sampleCoords: Array<[number, number]> = [];
  const stepX = Math.max(1, Math.floor(w / 16));
  const stepY = Math.max(1, Math.floor(h / 16));
  for (let x = 2; x < w - 2; x += stepX) {
    sampleCoords.push([x, 2]);
  }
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
  const nSamples = Math.max(1, sampleCoords.length);
  const bgR = rSum / nSamples;
  const bgG = gSum / nSamples;
  const bgB = bSum / nSamples;

  const [dstR, dstG, dstB] = parseHexRgb(targetHex);
  const tolDist = Math.max(10, tolerance) * 2.2;
  const softDist = tolDist + Math.max(4, feather) * 2.2;

  const visited = new Uint8Array(w * h);
  const matte = new Float32Array(w * h); // 0 = foreground, 1 = full background
  const queue = new Int32Array(w * h);
  let head = 0;
  let tail = 0;

  const enqueueIfBg = (x: number, y: number) => {
    const p = y * w + x;
    if (visited[p]) return;
    visited[p] = 1;
    const idx = p * 4;
    const dr = data[idx] - bgR;
    const dg = data[idx + 1] - bgG;
    const db = data[idx + 2] - bgB;
    const dist = Math.sqrt(dr * dr + dg * dg + db * db);
    if (dist <= softDist) {
      const m =
        dist <= tolDist ? 1 : Math.max(0, Math.min(1, 1 - (dist - tolDist) / (softDist - tolDist)));
      matte[p] = m;
      if (m > 0.15) {
        queue[tail++] = p;
      }
    }
  };

  // Seed flood fill from all 4 edges
  for (let x = 0; x < w; x++) {
    enqueueIfBg(x, 0);
    enqueueIfBg(x, h - 1);
  }
  for (let y = 1; y < h - 1; y++) {
    enqueueIfBg(0, y);
    enqueueIfBg(w - 1, y);
  }

  while (head < tail) {
    const p = queue[head++];
    const x = p % w;
    const y = (p - x) / w;
    if (x > 0) enqueueIfBg(x - 1, y);
    if (x < w - 1) enqueueIfBg(x + 1, y);
    if (y > 0) enqueueIfBg(x, y - 1);
    if (y < h - 1) enqueueIfBg(x, y + 1);
  }

  for (let p = 0; p < w * h; p++) {
    const m = matte[p];
    if (m <= 0) continue;
    const idx = p * 4;
    const keep = 1 - m;
    data[idx] = Math.round(data[idx] * keep + dstR * m);
    data[idx + 1] = Math.round(data[idx + 1] * keep + dstG * m);
    data[idx + 2] = Math.round(data[idx + 2] * keep + dstB * m);
  }

  ctx.putImageData(imgData, 0, 0);
}

/**
 * Applies pixel-accurate Warmth, Edge-Preserving Skin Smooth, and Unsharp Clarity
 * on an intermediate stage canvas (capped comfortably for 60fps interactivity).
 */
function applyPixelRetouchAndColor(
  canvas: HTMLCanvasElement,
  warmth: number,
  skinSmooth: number,
  sharpen: number
): void {
  if (warmth === 0 && skinSmooth <= 0 && sharpen <= 0) return;

  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  const srcImg = ctx.getImageData(0, 0, w, h);
  const src = srcImg.data;

  // Create blurred copy when skinSmooth or sharpen is active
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

  const smoothStrength = Math.max(0, Math.min(1, skinSmooth / 100)) * 0.68;
  const sharpStrength = Math.max(0, Math.min(1, sharpen / 100)) * 0.85;
  const rShift = warmth * 0.72;
  const gShift = warmth * 0.14;
  const bShift = -warmth * 0.78;

  for (let i = 0; i < src.length; i += 4) {
    let r = src[i];
    let g = src[i + 1];
    let b = src[i + 2];

    if (blurData) {
      const br = blurData[i];
      const bg = blurData[i + 1];
      const bb = blurData[i + 2];
      const edgeDiff = (Math.abs(r - br) + Math.abs(g - bg) + Math.abs(b - bb)) / 3;

      // Edge-preserving skin smoothing: blends only low-contrast skin texture, leaves eyes/hair sharp
      if (smoothStrength > 0 && edgeDiff < 26) {
        const wSmooth = smoothStrength * (1 - edgeDiff / 26);
        r = r * (1 - wSmooth) + br * wSmooth;
        g = g * (1 - wSmooth) + bg * wSmooth;
        b = b * (1 - wSmooth) + bb * wSmooth;
      }

      // Unsharp mask clarity boost
      if (sharpStrength > 0) {
        r += (r - br) * sharpStrength;
        g += (g - bg) * sharpStrength;
        b += (b - bb) * sharpStrength;
      }
    }

    if (warmth !== 0) {
      r += rShift;
      g += gShift;
      b += bShift;
    }

    src[i] = r < 0 ? 0 : r > 255 ? 255 : Math.round(r);
    src[i + 1] = g < 0 ? 0 : g > 255 ? 255 : Math.round(g);
    src[i + 2] = b < 0 ? 0 : b > 255 ? 255 : Math.round(b);
  }

  ctx.putImageData(srcImg, 0, 0);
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

    // Cap working retouch canvas safely to 1800px max side so retouching & backdrop matting stay instant
    const rawStageW = isQuarterTurn ? img.naturalHeight : img.naturalWidth;
    const rawStageH = isQuarterTurn ? img.naturalWidth : img.naturalHeight;
    const needsPixelPass =
      Boolean(opts.bgColor) ||
      (opts.warmth ?? 0) !== 0 ||
      (opts.skinSmooth ?? 0) > 0 ||
      (opts.sharpen ?? 0) > 0;
    const workScale =
      needsPixelPass && Math.max(rawStageW, rawStageH) > 1600
        ? 1600 / Math.max(rawStageW, rawStageH)
        : 1;

    const stageW = Math.max(1, Math.round(rawStageW * workScale));
    const stageH = Math.max(1, Math.round(rawStageH * workScale));
    const stageCanvas = document.createElement('canvas');
    stageCanvas.width = stageW;
    stageCanvas.height = stageH;
    const sCtx = stageCanvas.getContext('2d');
    if (!sCtx) throw new Error('Canvas 2D context is unavailable.');

    const bright = opts.brightness ?? 100;
    const cont = opts.contrast ?? 100;
    const sat = opts.saturation ?? 100;
    const gray = opts.grayscale ? 'grayscale(100%) ' : '';
    sCtx.filter = `${gray}brightness(${bright}%) contrast(${cont}%) saturate(${sat}%)`;

    sCtx.save();
    sCtx.translate(stageW / 2, stageH / 2);
    const totalAngleRad = ((rotate + (opts.fineAngle ?? 0)) * Math.PI) / 180;
    if (totalAngleRad !== 0) sCtx.rotate(totalAngleRad);
    if (opts.flipH) sCtx.scale(-1, 1);
    const drawBaseW = img.naturalWidth * workScale;
    const drawBaseH = img.naturalHeight * workScale;
    sCtx.drawImage(img, -drawBaseW / 2, -drawBaseH / 2, drawBaseW, drawBaseH);
    sCtx.restore();
    sCtx.filter = 'none';

    if (opts.bgColor) {
      applyStudioBackgroundReplace(
        stageCanvas,
        opts.bgColor,
        opts.bgTolerance ?? 36,
        opts.bgFeather ?? 12
      );
    }

    applyPixelRetouchAndColor(
      stageCanvas,
      opts.warmth ?? 0,
      opts.skinSmooth ?? 0,
      opts.sharpen ?? 0
    );

    // Step 2: Resize / crop / pan / zoom / border into final output canvas
    let outW = rawStageW;
    let outH = rawStageH;
    if (opts.targetWidth && opts.targetHeight) {
      outW = opts.targetWidth;
      outH = opts.targetHeight;
    } else if (opts.targetWidth) {
      outW = opts.targetWidth;
      outH = Math.round((rawStageH / rawStageW) * opts.targetWidth);
    }

    const canvas = document.createElement('canvas');
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context is unavailable.');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    if (opts.format === 'image/jpeg' || opts.fitMode === 'contain') {
      ctx.fillStyle = opts.bgColor || '#ffffff';
      ctx.fillRect(0, 0, outW, outH);
    }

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
      if (opts.format !== 'image/jpeg') {
        ctx.clearRect(innerX, innerY, innerW, innerH);
        if (opts.fitMode === 'contain') {
          ctx.fillStyle = opts.bgColor || '#ffffff';
          ctx.fillRect(innerX, innerY, innerW, innerH);
        }
      } else {
        ctx.fillStyle = opts.bgColor || '#ffffff';
        ctx.fillRect(innerX, innerY, innerW, innerH);
      }
    }

    const zoom = Math.max(1, Math.min(2.5, opts.zoom ?? 1));
    const panX = Math.max(-100, Math.min(100, opts.panX ?? 0)) / 100;
    const panY = Math.max(-100, Math.min(100, opts.panY ?? 0)) / 100;

    ctx.save();
    ctx.beginPath();
    ctx.rect(innerX, innerY, innerW, innerH);
    ctx.clip();

    if (opts.targetWidth && opts.targetHeight && opts.fitMode === 'contain') {
      const scale = Math.min(innerW / stageW, innerH / stageH) * zoom;
      const drawW = stageW * scale;
      const drawH = stageH * scale;
      const dx = innerX + (innerW - drawW) / 2 + panX * innerW * 0.35;
      const dy = innerY + (innerH - drawH) / 2 + panY * innerH * 0.35;
      ctx.drawImage(stageCanvas, 0, 0, stageW, stageH, dx, dy, drawW, drawH);
    } else {
      const scale = Math.max(innerW / stageW, innerH / stageH) * zoom;
      const drawW = stageW * scale;
      const drawH = stageH * scale;
      const maxShiftX = Math.max(innerW * 0.25, (drawW - innerW) / 2);
      const maxShiftY = Math.max(innerH * 0.25, (drawH - innerH) / 2);
      const dx = innerX + (innerW - drawW) / 2 + panX * maxShiftX;
      const dy = innerY + (innerH - drawH) / 2 + panY * maxShiftY;
      ctx.drawImage(stageCanvas, 0, 0, stageW, stageH, dx, dy, drawW, drawH);
    }

    // Subtle studio vignette overlay if requested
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
  const pxPerMm = 300 / 25.4; // Crisp 300 DPI print density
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

  // Center the grid horizontally and place cleanly from top margin
  const totalGridW = cols * cellW + (cols - 1) * gapPx;
  const startX = Math.floor((W - totalGridW) / 2);
  const startY = marginPx;

  // Load images cleanly and build expanded queue up to maxCapacity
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

      // Cover-crop cleanly into exact physical mm cell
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
