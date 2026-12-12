import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Brush,
  Check,
  Columns2,
  Download,
  Eraser,
  Eye,
  FileText,
  FlipHorizontal,
  FlipVertical,
  Grid,
  Image as ImageIcon,
  Layers,
  Loader2,
  Move,
  Palette,
  Plus,
  Printer,
  Redo2,
  RotateCcw,
  RotateCw,
  Scissors,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Undo2,
  Upload,
  Wand2,
  ZoomIn,
} from 'lucide-react';
import type { Language } from '../../types';
import {
  formatBytes,
  generateAiCutoutMask,
  generateCustomPrintSheet,
  generatePrintSheetPdfBlob,
  magicWandMaskEdit,
  PAPER_DIMENSIONS_MM,
  preloadCutoutEngine,
  processImageFile,
  type BackdropMode,
  type ImageHistogram,
  type PrintPaperId,
  type PrintSheetOutput,
  type ProcessedImageOutput,
} from '../../utils/browserMedia';

interface ImageCompressorToolProps {
  lang: Language;
  onRequestDownload: (blob: Blob, filename: string, label: string) => void;
}

interface BatchItem {
  id: string;
  file: File;
  output?: ProcessedImageOutput;
  error?: string;
}

type StudioWorkspaceMode = 'editor' | 'print-sheet';
type EditorDockTab = 'adjust' | 'cutout' | 'passport' | 'batch';
type CanvasTool = 'move' | 'magic-erase' | 'erase-brush' | 'restore-brush';

type SizePresetId =
  | 'original'
  | 'passport_eu'
  | 'stamp_20_25'
  | 'studio_40_50'
  | 'visa_us'
  | 'job_300'
  | 'sig_300_80'
  | 'square_1080'
  | 'hd_16_9'
  | 'custom';

interface SizePresetConfig {
  labelEn: string;
  labelBn: string;
  w?: number;
  h?: number;
  mmW?: number;
  mmH?: number;
}

const PRESETS: Record<Exclude<SizePresetId, 'custom'>, SizePresetConfig> = {
  original: { labelEn: 'Original Dimensions', labelBn: 'আসল মাপ (Original)' },
  passport_eu: {
    labelEn: 'Passport 35×45 mm (413×531 px)',
    labelBn: 'পাসপোর্ট ৩৫×৪৫ মিমি (413×531 px)',
    w: 413,
    h: 531,
    mmW: 35,
    mmH: 45,
  },
  stamp_20_25: {
    labelEn: 'Stamp Size 20×25 mm (236×295 px)',
    labelBn: 'স্ট্যাম্প সাইজ ২০×২৫ মিমি (236×295 px)',
    w: 236,
    h: 295,
    mmW: 20,
    mmH: 25,
  },
  studio_40_50: {
    labelEn: 'Studio Portrait 40×50 mm (472×591 px)',
    labelBn: 'স্টুডিও পোর্ট্রেট ৪০×৫০ মিমি (472×591 px)',
    w: 472,
    h: 591,
    mmW: 40,
    mmH: 50,
  },
  visa_us: {
    labelEn: 'US Visa 2×2" (600×600 px)',
    labelBn: 'ভিসা ২×২" (600×600 px)',
    w: 600,
    h: 600,
    mmW: 50.8,
    mmH: 50.8,
  },
  job_300: {
    labelEn: 'BD Govt / Job Photo (300×300 px)',
    labelBn: 'সরকারি / চাকরির ছবি (300×300 px)',
    w: 300,
    h: 300,
    mmW: 35,
    mmH: 35,
  },
  sig_300_80: {
    labelEn: 'Signature Strip (300×80 px)',
    labelBn: 'স্বাক্ষর / সিগনেচার (300×80 px)',
    w: 300,
    h: 80,
    mmW: 45,
    mmH: 12,
  },
  square_1080: {
    labelEn: 'Social / Profile HD (1080×1080 px)',
    labelBn: 'প্রোফাইল / সোশ্যাল HD (1080×1080 px)',
    w: 1080,
    h: 1080,
    mmW: 40,
    mmH: 40,
  },
  hd_16_9: {
    labelEn: 'Widescreen HD (1280×720 px)',
    labelBn: 'ওয়াইডস্ক্রিন HD (1280×720 px)',
    w: 1280,
    h: 720,
    mmW: 60,
    mmH: 34,
  },
};

type ColorLookId =
  | 'natural'
  | 'studio_glow'
  | 'crisp_id'
  | 'fair_soft'
  | 'warm_film'
  | 'vibrant_pop'
  | 'cinema'
  | 'formal_bw';

interface ColorLookPreset {
  id: ColorLookId;
  labelEn: string;
  labelBn: string;
  swatchClass: string;
  brightness: number;
  contrast: number;
  highlights: number;
  shadows: number;
  saturation: number;
  vibrance: number;
  warmth: number;
  tint: number;
  skinSmooth: number;
  sharpen: number;
  vignette: number;
  grayscale: boolean;
}

const COLOR_LOOKS: ColorLookPreset[] = [
  {
    id: 'natural',
    labelEn: 'Natural',
    labelBn: 'আসল রূপ',
    swatchClass: 'from-slate-200 to-slate-400',
    brightness: 100,
    contrast: 100,
    highlights: 0,
    shadows: 0,
    saturation: 100,
    vibrance: 0,
    warmth: 0,
    tint: 0,
    skinSmooth: 0,
    sharpen: 0,
    vignette: 0,
    grayscale: false,
  },
  {
    id: 'studio_glow',
    labelEn: 'Studio Glow',
    labelBn: 'স্টুডিও গ্লো',
    swatchClass: 'from-amber-200 via-rose-200 to-indigo-200',
    brightness: 106,
    contrast: 106,
    highlights: -8,
    shadows: 16,
    saturation: 104,
    vibrance: 18,
    warmth: 6,
    tint: 2,
    skinSmooth: 38,
    sharpen: 24,
    vignette: 8,
    grayscale: false,
  },
  {
    id: 'crisp_id',
    labelEn: 'Crisp ID Pro',
    labelBn: 'নিখুঁত ID লুক',
    swatchClass: 'from-sky-200 to-blue-400',
    brightness: 105,
    contrast: 112,
    highlights: -10,
    shadows: 14,
    saturation: 102,
    vibrance: 12,
    warmth: -3,
    tint: 0,
    skinSmooth: 22,
    sharpen: 40,
    vignette: 0,
    grayscale: false,
  },
  {
    id: 'fair_soft',
    labelEn: 'Fair & Soft',
    labelBn: 'উজ্জ্বল ও মসৃণ',
    swatchClass: 'from-rose-100 via-pink-200 to-amber-100',
    brightness: 110,
    contrast: 104,
    highlights: -6,
    shadows: 20,
    saturation: 100,
    vibrance: 10,
    warmth: 4,
    tint: 4,
    skinSmooth: 56,
    sharpen: 16,
    vignette: 6,
    grayscale: false,
  },
  {
    id: 'warm_film',
    labelEn: 'Warm Portrait',
    labelBn: 'সোনালী পোর্ট্রেট',
    swatchClass: 'from-amber-300 to-orange-400',
    brightness: 104,
    contrast: 108,
    highlights: -12,
    shadows: 12,
    saturation: 108,
    vibrance: 22,
    warmth: 16,
    tint: 4,
    skinSmooth: 26,
    sharpen: 20,
    vignette: 14,
    grayscale: false,
  },
  {
    id: 'vibrant_pop',
    labelEn: 'Vibrant Pop',
    labelBn: 'উজ্জ্বল কালার',
    swatchClass: 'from-emerald-300 via-cyan-300 to-blue-400',
    brightness: 103,
    contrast: 114,
    highlights: -6,
    shadows: 10,
    saturation: 118,
    vibrance: 36,
    warmth: 2,
    tint: 0,
    skinSmooth: 12,
    sharpen: 32,
    vignette: 0,
    grayscale: false,
  },
  {
    id: 'cinema',
    labelEn: 'Cinema Tone',
    labelBn: 'সিনেমা টোন',
    swatchClass: 'from-cyan-700 via-slate-700 to-amber-500',
    brightness: 98,
    contrast: 120,
    highlights: -18,
    shadows: 8,
    saturation: 96,
    vibrance: 24,
    warmth: -8,
    tint: -4,
    skinSmooth: 14,
    sharpen: 28,
    vignette: 24,
    grayscale: false,
  },
  {
    id: 'formal_bw',
    labelEn: 'Classic B&W',
    labelBn: 'সাদা-কালো প্রো',
    swatchClass: 'from-slate-500 to-slate-900',
    brightness: 104,
    contrast: 120,
    highlights: -8,
    shadows: 14,
    saturation: 100,
    vibrance: 0,
    warmth: 0,
    tint: 0,
    skinSmooth: 20,
    sharpen: 30,
    vignette: 12,
    grayscale: true,
  },
];

const SOLID_BACKDROPS: Array<{
  hex: string;
  labelEn: string;
  labelBn: string;
}> = [
  { hex: '#2563EB', labelEn: 'Passport Blue', labelBn: 'পাসপোর্ট নীল' },
  { hex: '#BAE6FD', labelEn: 'Sky Studio', labelBn: 'হালকা আকাশী' },
  { hex: '#FFFFFF', labelEn: 'Pure White', labelBn: 'ধবধবে সাদা' },
  { hex: '#E2E8F0', labelEn: 'Soft Gray', labelBn: 'হালকা ধূসর' },
  { hex: '#DC2626', labelEn: 'Official Red', labelBn: 'অফিসিয়াল লাল' },
  { hex: '#0F172A', labelEn: 'Midnight Navy', labelBn: 'নেভি ব্লু' },
];

const GRADIENT_BACKDROPS: Array<{
  id: string;
  labelEn: string;
  labelBn: string;
  from: string;
  to: string;
}> = [
  {
    id: 'classic_blue',
    labelEn: 'Studio Royal Blue',
    labelBn: 'রয়্যাল ব্লু স্টুডিও',
    from: '#60A5FA',
    to: '#1E3A8A',
  },
  {
    id: 'sky_glow',
    labelEn: 'Soft Sky Halo',
    labelBn: 'সফট আকাশী হ্যালো',
    from: '#F0F9FF',
    to: '#7DD3FC',
  },
  {
    id: 'warm_ivory',
    labelEn: 'Warm Ivory Backdrop',
    labelBn: 'উষ্ণ আইভরি স্টুডিও',
    from: '#FFFBEB',
    to: '#CBD5E1',
  },
  {
    id: 'charcoal_pro',
    labelEn: 'Executive Charcoal',
    labelBn: 'এক্সিকিউটিভ চারকোল',
    from: '#475569',
    to: '#0F172A',
  },
];

type PrintPhotoMmId = 'passport_35_45' | 'stamp_20_25' | 'studio_40_50' | 'visa_51_51' | 'custom_mm';

const PRINT_PHOTO_PRESETS: Record<
  Exclude<PrintPhotoMmId, 'custom_mm'>,
  { labelEn: string; labelBn: string; w: number; h: number }
> = {
  passport_35_45: {
    labelEn: 'Passport (35×45 mm)',
    labelBn: 'পাসপোর্ট (৩৫×৪৫ মিমি)',
    w: 35,
    h: 45,
  },
  stamp_20_25: {
    labelEn: 'Stamp Size (20×25 mm)',
    labelBn: 'স্ট্যাম্প (২০×২৫ মিমি)',
    w: 20,
    h: 25,
  },
  studio_40_50: {
    labelEn: 'Studio Large (40×50 mm)',
    labelBn: 'স্টুডিও বড় (৪০×৫০ মিমি)',
    w: 40,
    h: 50,
  },
  visa_51_51: {
    labelEn: 'US Visa 2×2" (50.8×50.8 mm)',
    labelBn: 'ভিসা ২×২" (৫১×৫১ মিমি)',
    w: 50.8,
    h: 50.8,
  },
};

interface EditorSnapshot {
  format: 'image/jpeg' | 'image/webp' | 'image/png';
  quality: number;
  preset: SizePresetId;
  fitMode: 'cover' | 'contain';
  customW: string;
  customH: string;
  targetKb: string;
  rotateDeg: 0 | 90 | 180 | 270;
  fineAngle: number;
  zoom: number;
  panX: number;
  panY: number;
  flipH: boolean;
  flipV: boolean;
  activeLook: ColorLookId;
  grayscale: boolean;
  brightness: number;
  contrast: number;
  highlights: number;
  shadows: number;
  saturation: number;
  vibrance: number;
  warmth: number;
  tint: number;
  skinSmooth: number;
  sharpen: number;
  vignette: number;
  borderPx: number;
  borderColor: string;
  backdropMode: BackdropMode;
  bgColor: string;
  bgGradient: { from: string; to: string };
  maskFeather: number;
  maskShrink: number;
  decontaminate: number;
}

const HistogramWidget: React.FC<{ histogram?: ImageHistogram; lang: Language }> = ({
  histogram,
  lang,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !histogram) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = 260;
    const h = 62;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, w, h);

    // Grid lines
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
    ctx.lineWidth = 1;
    for (let x = 1; x < 4; x++) {
      const gx = (w / 4) * x;
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, h);
      ctx.stroke();
    }

    const drawCurve = (vals: number[], stroke: string, fill: string) => {
      if (vals.length === 0) return;
      ctx.beginPath();
      ctx.moveTo(0, h);
      vals.forEach((v, idx) => {
        const x = (idx / Math.max(1, vals.length - 1)) * w;
        const y = h - Math.max(0, Math.min(1, v)) * (h - 6);
        ctx.lineTo(x, y);
      });
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1.25;
      ctx.stroke();
    };

    ctx.globalCompositeOperation = 'screen';
    drawCurve(histogram.r, 'rgba(248, 113, 113, 0.85)', 'rgba(239, 68, 68, 0.22)');
    drawCurve(histogram.g, 'rgba(74, 222, 128, 0.85)', 'rgba(34, 197, 94, 0.22)');
    drawCurve(histogram.b, 'rgba(96, 165, 250, 0.85)', 'rgba(59, 130, 246, 0.22)');
    ctx.globalCompositeOperation = 'source-over';
    drawCurve(histogram.l, 'rgba(248, 250, 252, 0.65)', 'rgba(248, 250, 252, 0.08)');
  }, [histogram]);

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-900 p-2.5 dark:border-slate-800">
      <div className="mb-1.5 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-slate-400">
        <span>{lang === 'bn' ? 'লাইভ RGB হিস্টোগ্রাম' : 'Live RGB Histogram'}</span>
        <span className="font-mono text-slate-300">8-BIT</span>
      </div>
      <canvas ref={canvasRef} className="h-[56px] w-full rounded bg-slate-950/90" />
    </div>
  );
};

export const ImageCompressorTool: React.FC<ImageCompressorToolProps> = ({
  lang,
  onRequestDownload,
}) => {
  const [workspaceMode, setWorkspaceMode] = useState<StudioWorkspaceMode>('editor');
  const [dockTab, setDockTab] = useState<EditorDockTab>('adjust');
  const [activeTool, setActiveTool] = useState<CanvasTool>('move');

  const [items, setItems] = useState<BatchItem[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [splitCompare, setSplitCompare] = useState<boolean>(false);
  const [splitPos, setSplitPos] = useState<number>(50);
  const [showHeadGuide, setShowHeadGuide] = useState<boolean>(false);
  const [checkerBg, setCheckerBg] = useState<boolean>(true);

  // Format & Size controls
  const [format, setFormat] = useState<'image/jpeg' | 'image/webp' | 'image/png'>('image/jpeg');
  const [quality, setQuality] = useState<number>(90);
  const [preset, setPreset] = useState<SizePresetId>('passport_eu');
  const [fitMode, setFitMode] = useState<'cover' | 'contain'>('cover');
  const [customW, setCustomW] = useState<string>('413');
  const [customH, setCustomH] = useState<string>('531');
  const [targetKb, setTargetKb] = useState<string>('');

  // Crop / Framing controls
  const [rotateDeg, setRotateDeg] = useState<0 | 90 | 180 | 270>(0);
  const [fineAngle, setFineAngle] = useState<number>(0);
  const [zoom, setZoom] = useState<number>(1);
  const [panX, setPanX] = useState<number>(0);
  const [panY, setPanY] = useState<number>(0);
  const [flipH, setFlipH] = useState<boolean>(false);
  const [flipV, setFlipV] = useState<boolean>(false);

  // Photoshop Tone, Color & Retouch controls
  const [activeLook, setActiveLook] = useState<ColorLookId>('natural');
  const [grayscale, setGrayscale] = useState<boolean>(false);
  const [brightness, setBrightness] = useState<number>(100);
  const [contrast, setContrast] = useState<number>(100);
  const [highlights, setHighlights] = useState<number>(0);
  const [shadows, setShadows] = useState<number>(0);
  const [saturation, setSaturation] = useState<number>(100);
  const [vibrance, setVibrance] = useState<number>(0);
  const [warmth, setWarmth] = useState<number>(0);
  const [tint, setTint] = useState<number>(0);
  const [skinSmooth, setSkinSmooth] = useState<number>(0);
  const [sharpen, setSharpen] = useState<number>(0);
  const [vignette, setVignette] = useState<number>(0);
  const [borderPx, setBorderPx] = useState<number>(0);
  const [borderColor, setBorderColor] = useState<string>('#ffffff');

  // AI Cutout & Backdrop controls
  const [backdropMode, setBackdropMode] = useState<BackdropMode>('original');
  const [bgColor, setBgColor] = useState<string>('#2563EB');
  const [bgGradient, setBgGradient] = useState<{ from: string; to: string }>({
    from: '#60A5FA',
    to: '#1E3A8A',
  });
  const [maskFeather, setMaskFeather] = useState<number>(0.5);
  const [maskShrink, setMaskShrink] = useState<number>(0);
  const [decontaminate, setDecontaminate] = useState<number>(90);
  const [magicTolerance, setMagicTolerance] = useState<number>(24);
  const [brushSize, setBrushSize] = useState<number>(28);
  const [aiBusy, setAiBusy] = useState<boolean>(false);
  const [aiProgress, setAiProgress] = useState<number>(0);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiLabels, setAiLabels] = useState<Record<string, string>>({});
  const [maskVersion, setMaskVersion] = useState<number>(0);

  // Edit Undo/Redo stacks
  const [historyPast, setHistoryPast] = useState<EditorSnapshot[]>([]);
  const [historyFuture, setHistoryFuture] = useState<EditorSnapshot[]>([]);

  const [processing, setProcessing] = useState<boolean>(false);

  // A4 / Print Sheet Designer state
  const [printPaper, setPrintPaper] = useState<PrintPaperId>('a4');
  const [printPhotoMmId, setPrintPhotoMmId] = useState<PrintPhotoMmId>('passport_35_45');
  const [customMmW, setCustomMmW] = useState<number>(35);
  const [customMmH, setCustomMmH] = useState<number>(45);
  const [sheetGapMm, setSheetGapMm] = useState<number>(4);
  const [sheetMarginMm, setSheetMarginMm] = useState<number>(10);
  const [cutGuides, setCutGuides] = useState<boolean>(true);
  const [photoBorderOnSheet, setPhotoBorderOnSheet] = useState<boolean>(false);
  const [mixBatchOnSheet, setMixBatchOnSheet] = useState<boolean>(false);
  const [copiesPerItem, setCopiesPerItem] = useState<Record<string, number>>({});
  const [singleCopies, setSingleCopies] = useState<number>(20);
  const [sheetOutput, setSheetOutput] = useState<PrintSheetOutput | null>(null);
  const [sheetBusy, setSheetBusy] = useState<boolean>(false);
  const [printFeedback, setPrintFeedback] = useState<string | null>(null);

  // Refs
  const masksRef = useRef<Record<string, HTMLCanvasElement>>({});
  const maskUndoRef = useRef<Record<string, ImageData[]>>({});
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const brushActiveRef = useRef<boolean>(false);
  const lastMaskPtRef = useRef<{ x: number; y: number } | null>(null);
  const dragStateRef = useRef<{
    dragging: boolean;
    startX: number;
    startY: number;
    initPanX: number;
    initPanY: number;
  }>({ dragging: false, startX: 0, startY: 0, initPanX: 0, initPanY: 0 });
  const debounceTimerRef = useRef<number | null>(null);
  const latestItemsRef = useRef<BatchItem[]>([]);
  latestItemsRef.current = items;

  useEffect(() => {
    return () => {
      latestItemsRef.current.forEach((it) => {
        if (it.output?.previewUrl) URL.revokeObjectURL(it.output.previewUrl);
        if (it.output?.originalUrl) URL.revokeObjectURL(it.output.originalUrl);
      });
    };
  }, []);

  useEffect(() => {
    return () => {
      if (sheetOutput?.previewUrl) URL.revokeObjectURL(sheetOutput.previewUrl);
    };
  }, [sheetOutput]);

  const currentSnapshot = useCallback(
    (): EditorSnapshot => ({
      format,
      quality,
      preset,
      fitMode,
      customW,
      customH,
      targetKb,
      rotateDeg,
      fineAngle,
      zoom,
      panX,
      panY,
      flipH,
      flipV,
      activeLook,
      grayscale,
      brightness,
      contrast,
      highlights,
      shadows,
      saturation,
      vibrance,
      warmth,
      tint,
      skinSmooth,
      sharpen,
      vignette,
      borderPx,
      borderColor,
      backdropMode,
      bgColor,
      bgGradient,
      maskFeather,
      maskShrink,
      decontaminate,
    }),
    [
      activeLook,
      backdropMode,
      bgColor,
      bgGradient,
      borderColor,
      borderPx,
      brightness,
      contrast,
      customH,
      customW,
      decontaminate,
      fineAngle,
      fitMode,
      flipH,
      flipV,
      format,
      grayscale,
      highlights,
      maskFeather,
      maskShrink,
      panX,
      panY,
      preset,
      quality,
      rotateDeg,
      saturation,
      shadows,
      sharpen,
      skinSmooth,
      targetKb,
      tint,
      vibrance,
      vignette,
      warmth,
      zoom,
    ]
  );

  const pushHistory = useCallback(() => {
    const snap = currentSnapshot();
    setHistoryPast((prev) => [...prev.slice(-34), snap]);
    setHistoryFuture([]);
  }, [currentSnapshot]);

  const runCompression = useCallback(
    async (targetItems: BatchItem[], overrides?: Partial<EditorSnapshot>) => {
      if (targetItems.length === 0) return;
      setProcessing(true);

      const cfg: EditorSnapshot = {
        ...currentSnapshot(),
        ...overrides,
      };

      let targetWidth: number | undefined;
      let targetHeight: number | undefined;

      if (cfg.preset === 'custom') {
        const cw = Number(cfg.customW);
        const ch = Number(cfg.customH);
        if (cw > 0) targetWidth = cw;
        if (ch > 0) targetHeight = ch;
      } else {
        const p = PRESETS[cfg.preset];
        targetWidth = p.w;
        targetHeight = p.h;
      }

      const maxKbNum = Number(cfg.targetKb) > 0 ? Number(cfg.targetKb) : undefined;

      const updated: BatchItem[] = [];
      for (const item of targetItems) {
        if (item.output?.previewUrl) URL.revokeObjectURL(item.output.previewUrl);
        if (item.output?.originalUrl) URL.revokeObjectURL(item.output.originalUrl);
        try {
          const output = await processImageFile(item.file, {
            format: cfg.format,
            quality: cfg.quality / 100,
            targetWidth,
            targetHeight,
            targetMaxKb: maxKbNum,
            fitMode: cfg.fitMode,
            rotateDeg: cfg.rotateDeg,
            fineAngle: cfg.fineAngle,
            zoom: cfg.zoom,
            panX: cfg.panX,
            panY: cfg.panY,
            flipH: cfg.flipH,
            flipV: cfg.flipV,
            brightness: cfg.brightness,
            contrast: cfg.contrast,
            highlights: cfg.highlights,
            shadows: cfg.shadows,
            saturation: cfg.saturation,
            vibrance: cfg.vibrance,
            warmth: cfg.warmth,
            tint: cfg.tint,
            skinSmooth: cfg.skinSmooth,
            sharpen: cfg.sharpen,
            vignette: cfg.vignette,
            grayscale: cfg.grayscale,
            backdropMode: cfg.backdropMode,
            bgColor: cfg.bgColor,
            bgGradient: cfg.bgGradient,
            cutoutMaskCanvas: masksRef.current[item.id] ?? null,
            maskFeather: cfg.maskFeather,
            maskShrink: cfg.maskShrink,
            decontaminate: cfg.decontaminate,
            borderPx: cfg.borderPx,
            borderColor: cfg.borderColor,
          });
          updated.push({ id: item.id, file: item.file, output });
        } catch (err) {
          updated.push({
            id: item.id,
            file: item.file,
            error: err instanceof Error ? err.message : 'Failed to process image',
          });
        }
      }
      setItems(updated);
      if (updated.length > 0 && (!selectedId || !updated.some((u) => u.id === selectedId))) {
        setSelectedId(updated[0].id);
      }
      setProcessing(false);
    },
    [currentSnapshot, selectedId]
  );

  const applySnapshotState = useCallback(
    (snap: EditorSnapshot) => {
      setFormat(snap.format);
      setQuality(snap.quality);
      setPreset(snap.preset);
      setFitMode(snap.fitMode);
      setCustomW(snap.customW);
      setCustomH(snap.customH);
      setTargetKb(snap.targetKb);
      setRotateDeg(snap.rotateDeg);
      setFineAngle(snap.fineAngle);
      setZoom(snap.zoom);
      setPanX(snap.panX);
      setPanY(snap.panY);
      setFlipH(snap.flipH);
      setFlipV(snap.flipV);
      setActiveLook(snap.activeLook);
      setGrayscale(snap.grayscale);
      setBrightness(snap.brightness);
      setContrast(snap.contrast);
      setHighlights(snap.highlights);
      setShadows(snap.shadows);
      setSaturation(snap.saturation);
      setVibrance(snap.vibrance);
      setWarmth(snap.warmth);
      setTint(snap.tint);
      setSkinSmooth(snap.skinSmooth);
      setSharpen(snap.sharpen);
      setVignette(snap.vignette);
      setBorderPx(snap.borderPx);
      setBorderColor(snap.borderColor);
      setBackdropMode(snap.backdropMode);
      setBgColor(snap.bgColor);
      setBgGradient(snap.bgGradient);
      setMaskFeather(snap.maskFeather);
      setMaskShrink(snap.maskShrink);
      setDecontaminate(snap.decontaminate);
      runCompression(items, snap);
    },
    [items, runCompression]
  );

  const handleUndo = useCallback(() => {
    if (historyPast.length === 0) return;
    const prevSnap = historyPast[historyPast.length - 1];
    const currSnap = currentSnapshot();
    setHistoryPast((p) => p.slice(0, -1));
    setHistoryFuture((f) => [currSnap, ...f]);
    applySnapshotState(prevSnap);
  }, [applySnapshotState, currentSnapshot, historyPast]);

  const handleRedo = useCallback(() => {
    if (historyFuture.length === 0) return;
    const nextSnap = historyFuture[0];
    const currSnap = currentSnapshot();
    setHistoryFuture((f) => f.slice(1));
    setHistoryPast((p) => [...p, currSnap]);
    applySnapshotState(nextSnap);
  }, [applySnapshotState, currentSnapshot, historyFuture]);

  // Keyboard Undo/Redo shortcuts when editing
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (workspaceMode !== 'editor' || items.length === 0) return;
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleRedo, handleUndo, items.length, workspaceMode]);

  const scheduleReprocess = (overrides: Partial<EditorSnapshot>) => {
    if (items.length === 0) return;
    if (debounceTimerRef.current) window.clearTimeout(debounceTimerRef.current);
    debounceTimerRef.current = window.setTimeout(() => {
      runCompression(items, overrides);
    }, 90);
  };

  const handleFilesSelected = (files: FileList | null, append = false) => {
    if (!files || files.length === 0) return;
    const valid = Array.from(files).filter((f) => f.type.startsWith('image/'));
    if (valid.length === 0) return;
    const added: BatchItem[] = valid.slice(0, 15).map((file, idx) => ({
      id: `${Date.now()}-${idx}-${file.name}`,
      file,
    }));
    const nextList = append ? [...items, ...added].slice(0, 15) : added;
    if (!append) {
      masksRef.current = {};
      maskUndoRef.current = {};
      setAiLabels({});
      setAiError(null);
      setHistoryPast([]);
      setHistoryFuture([]);
      setSelectedId(added[0].id);
    } else if (!selectedId) {
      setSelectedId(added[0].id);
    }

    setCopiesPerItem((prev) => {
      const next = { ...prev };
      added.forEach((a) => {
        if (!next[a.id]) next[a.id] = 6;
      });
      return next;
    });

    preloadCutoutEngine();
    runCompression(nextList);
  };

  const removeItem = (id: string) => {
    const target = items.find((i) => i.id === id);
    if (target?.output?.previewUrl) URL.revokeObjectURL(target.output.previewUrl);
    if (target?.output?.originalUrl) URL.revokeObjectURL(target.output.originalUrl);
    delete masksRef.current[id];
    delete maskUndoRef.current[id];
    const remaining = items.filter((i) => i.id !== id);
    setItems(remaining);
    if (selectedId === id) {
      setSelectedId(remaining[0]?.id ?? null);
    }
  };

  const clearAll = () => {
    items.forEach((it) => {
      if (it.output?.previewUrl) URL.revokeObjectURL(it.output.previewUrl);
      if (it.output?.originalUrl) URL.revokeObjectURL(it.output.originalUrl);
    });
    masksRef.current = {};
    maskUndoRef.current = {};
    setAiLabels({});
    setAiError(null);
    setHistoryPast([]);
    setHistoryFuture([]);
    setItems([]);
    setSelectedId(null);
    setSheetOutput(null);
  };

  const activeItem = items.find((i) => i.id === selectedId) || items[0] || null;
  const readyItems = useMemo(() => items.filter((i) => Boolean(i.output)), [items]);

  const applyColorLook = (look: ColorLookPreset) => {
    pushHistory();
    setActiveLook(look.id);
    setBrightness(look.brightness);
    setContrast(look.contrast);
    setHighlights(look.highlights);
    setShadows(look.shadows);
    setSaturation(look.saturation);
    setVibrance(look.vibrance);
    setWarmth(look.warmth);
    setTint(look.tint);
    setSkinSmooth(look.skinSmooth);
    setSharpen(look.sharpen);
    setVignette(look.vignette);
    setGrayscale(look.grayscale);
    runCompression(items, {
      activeLook: look.id,
      brightness: look.brightness,
      contrast: look.contrast,
      highlights: look.highlights,
      shadows: look.shadows,
      saturation: look.saturation,
      vibrance: look.vibrance,
      warmth: look.warmth,
      tint: look.tint,
      skinSmooth: look.skinSmooth,
      sharpen: look.sharpen,
      vignette: look.vignette,
      grayscale: look.grayscale,
    });
  };

  const resetAllEdits = () => {
    pushHistory();
    setActiveLook('natural');
    setRotateDeg(0);
    setFineAngle(0);
    setZoom(1);
    setPanX(0);
    setPanY(0);
    setFlipH(false);
    setFlipV(false);
    setGrayscale(false);
    setBrightness(100);
    setContrast(100);
    setHighlights(0);
    setShadows(0);
    setSaturation(100);
    setVibrance(0);
    setWarmth(0);
    setTint(0);
    setSkinSmooth(0);
    setSharpen(0);
    setVignette(0);
    setBorderPx(0);
    setMaskFeather(0.5);
    setMaskShrink(0);
    setDecontaminate(80);
    setBackdropMode('original');
    setAiError(null);
    runCompression(items, {
      rotateDeg: 0,
      fineAngle: 0,
      zoom: 1,
      panX: 0,
      panY: 0,
      flipH: false,
      flipV: false,
      activeLook: 'natural',
      grayscale: false,
      brightness: 100,
      contrast: 100,
      highlights: 0,
      shadows: 0,
      saturation: 100,
      vibrance: 0,
      warmth: 0,
      tint: 0,
      skinSmooth: 0,
      sharpen: 0,
      vignette: 0,
      borderPx: 0,
      maskFeather: 0.5,
      maskShrink: 0,
      decontaminate: 90,
      backdropMode: 'original',
    });
  };

  // Gemini + ISNet Neural AI Background Cutout handler
  const handleRunAiCutout = async (
    desiredMode?: BackdropMode,
    cutoutMode: 'fast' | 'ultra-hd' = 'fast'
  ) => {
    if (!activeItem) return;
    setAiBusy(true);
    setAiProgress(2);
    setAiError(null);
    const targetId = activeItem.id;
    try {
      const { maskCanvas, subjectLabel } = await generateAiCutoutMask(
        activeItem.file,
        (pct) => {
          setAiProgress(pct);
        },
        (label) => {
          setAiLabels((prev) => ({ ...prev, [targetId]: label }));
        },
        cutoutMode
      );
      masksRef.current[targetId] = maskCanvas;
      maskUndoRef.current[targetId] = [];
      setAiLabels((prev) => ({ ...prev, [targetId]: subjectLabel }));
      setMaskVersion((v) => v + 1);

      pushHistory();
      const targetMode: BackdropMode =
        desiredMode ?? (backdropMode === 'original' ? 'transparent' : backdropMode);
      const nextFormat = targetMode === 'transparent' ? 'image/png' : format;
      setBackdropMode(targetMode);
      if (nextFormat !== format) setFormat(nextFormat);
      setSplitCompare(false);
      await runCompression(items, { backdropMode: targetMode, format: nextFormat });
    } catch (err) {
      setAiError(
        err instanceof Error
          ? err.message
          : lang === 'bn'
          ? 'AI ব্যাকগ্রাউন্ড রিমুভ সম্পন্ন করা যায়নি।'
          : 'AI background removal failed.'
      );
    } finally {
      setAiBusy(false);
      setAiProgress(0);
    }
  };

  const handleClearMask = () => {
    if (!activeItem) return;
    pushHistory();
    delete masksRef.current[activeItem.id];
    delete maskUndoRef.current[activeItem.id];
    setMaskVersion((v) => v + 1);
    setBackdropMode('original');
    runCompression(items, { backdropMode: 'original' });
  };

  const handleUndoMaskStroke = () => {
    if (!activeItem) return;
    const stack = maskUndoRef.current[activeItem.id];
    const maskCanvas = masksRef.current[activeItem.id];
    if (!stack || stack.length === 0 || !maskCanvas) return;
    const lastData = stack.pop()!;
    const ctx = maskCanvas.getContext('2d');
    if (!ctx) return;
    ctx.putImageData(lastData, 0, 0);
    setMaskVersion((v) => v + 1);
    runCompression(items);
  };

  // Ensure editable mask canvas exists when user begins painting with Erase/Restore brush
  const ensureEditableMask = useCallback((item: BatchItem): HTMLCanvasElement | null => {
    const existing = masksRef.current[item.id];
    if (existing) return existing;
    const rawW = item.output?.originalWidth || 800;
    const rawH = item.output?.originalHeight || 800;
    const scale = Math.min(1, 1400 / Math.max(rawW, rawH));
    const mw = Math.max(64, Math.round(rawW * scale));
    const mh = Math.max(64, Math.round(rawH * scale));
    const canvas = document.createElement('canvas');
    canvas.width = mw;
    canvas.height = mh;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, mw, mh);
    masksRef.current[item.id] = canvas;
    maskUndoRef.current[item.id] = [];
    setMaskVersion((v) => v + 1);
    return canvas;
  }, []);

  // Inverse-transform viewport pointer (clientX, clientY) -> Mask Canvas (mx, my, maskRadius)
  const mapPointerToMask = useCallback(
    (clientX: number, clientY: number) => {
      const vp = viewportRef.current;
      if (!vp || !activeItem?.output) return null;
      const maskCanvas = masksRef.current[activeItem.id];
      if (!maskCanvas) return null;

      const rect = vp.getBoundingClientRect();
      const vx = clientX - rect.left;
      const vy = clientY - rect.top;

      const outW = activeItem.output.width;
      const outH = activeItem.output.height;
      const dispScale = Math.min(rect.width / outW, rect.height / outH);
      const dispW = outW * dispScale;
      const dispH = outH * dispScale;
      const offsetX = (rect.width - dispW) / 2;
      const offsetY = (rect.height - dispH) / 2;

      const ox = (vx - offsetX) / dispScale;
      const oy = (vy - offsetY) / dispScale;

      const rawW = activeItem.output.originalWidth;
      const rawH = activeItem.output.originalHeight;
      const isQuarterTurn = rotateDeg === 90 || rotateDeg === 270;
      const stageW = isQuarterTurn ? rawH : rawW;
      const stageH = isQuarterTurn ? rawW : rawH;

      const border = Math.max(0, Math.min(Math.floor(Math.min(outW, outH) * 0.15), borderPx));
      const innerX = border;
      const innerY = border;
      const innerW = Math.max(1, outW - border * 2);
      const innerH = Math.max(1, outH - border * 2);

      let targetW: number | undefined;
      let targetH: number | undefined;
      if (preset === 'custom') {
        targetW = Number(customW) > 0 ? Number(customW) : undefined;
        targetH = Number(customH) > 0 ? Number(customH) : undefined;
      } else {
        targetW = PRESETS[preset].w;
        targetH = PRESETS[preset].h;
      }

      let scale = 1;
      let dx = 0;
      let dy = 0;
      const pX = Math.max(-100, Math.min(100, panX)) / 100;
      const pY = Math.max(-100, Math.min(100, panY)) / 100;

      if (targetW && targetH && fitMode === 'contain') {
        scale = Math.min(innerW / stageW, innerH / stageH) * zoom;
        const drawW = stageW * scale;
        const drawH = stageH * scale;
        dx = innerX + (innerW - drawW) / 2 + pX * innerW * 0.4;
        dy = innerY + (innerH - drawH) / 2 + pY * innerH * 0.4;
      } else {
        scale = Math.max(innerW / stageW, innerH / stageH) * zoom;
        const drawW = stageW * scale;
        const drawH = stageH * scale;
        const maxShiftX = Math.max(innerW * 0.3, (drawW - innerW) / 2);
        const maxShiftY = Math.max(innerH * 0.3, (drawH - innerH) / 2);
        dx = innerX + (innerW - drawW) / 2 + pX * maxShiftX;
        dy = innerY + (innerH - drawH) / 2 + pY * maxShiftY;
      }

      const sxStage = (ox - dx) / scale - stageW / 2;
      const syStage = (oy - dy) / scale - stageH / 2;

      const theta = ((rotateDeg + fineAngle) * Math.PI) / 180;
      const cos = Math.cos(-theta);
      const sin = Math.sin(-theta);
      const rx = sxStage * cos - syStage * sin;
      const ry = sxStage * sin + syStage * cos;

      const ux = flipH ? -rx : rx;
      const uy = flipV ? -ry : ry;

      const imgX = ux + rawW / 2;
      const imgY = uy + rawH / 2;

      const mx = (imgX / rawW) * maskCanvas.width;
      const my = (imgY / rawH) * maskCanvas.height;
      const maskRadius = Math.max(
        2,
        ((brushSize / 2) / Math.max(0.05, dispScale * scale)) * (maskCanvas.width / rawW)
      );

      return { vx, vy, mx, my, maskRadius, maskCanvas };
    },
    [
      activeItem,
      borderPx,
      brushSize,
      customH,
      customW,
      fineAngle,
      fitMode,
      flipH,
      flipV,
      panX,
      panY,
      preset,
      rotateDeg,
      zoom,
    ]
  );

  const paintMaskSegment = (
    maskCanvas: HTMLCanvasElement,
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    radius: number,
    mode: 'erase' | 'restore'
  ) => {
    const ctx = maskCanvas.getContext('2d');
    if (!ctx) return;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = radius * 2;
    if (mode === 'erase') {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.strokeStyle = 'rgba(0,0,0,1)';
    } else {
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = 'rgba(255,255,255,1)';
    }
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
    ctx.restore();
  };

  const paintOverlayPreviewSegment = (vx0: number, vy0: number, vx1: number, vy1: number) => {
    const vp = viewportRef.current;
    const ov = overlayCanvasRef.current;
    if (!vp || !ov) return;
    if (ov.width !== vp.clientWidth || ov.height !== vp.clientHeight) {
      ov.width = vp.clientWidth;
      ov.height = vp.clientHeight;
    }
    const ctx = ov.getContext('2d');
    if (!ctx) return;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = brushSize;
    ctx.strokeStyle =
      activeTool === 'erase-brush' ? 'rgba(239, 68, 68, 0.45)' : 'rgba(34, 197, 94, 0.45)';
    ctx.beginPath();
    ctx.moveTo(vx0, vy0);
    ctx.lineTo(vx1, vy1);
    ctx.stroke();
    ctx.restore();
  };

  const clearOverlayCanvas = () => {
    const ov = overlayCanvasRef.current;
    if (!ov) return;
    const ctx = ov.getContext('2d');
    if (ctx) ctx.clearRect(0, 0, ov.width, ov.height);
  };

  const handleViewportPointerDown = async (e: React.PointerEvent<HTMLDivElement>) => {
    if (!activeItem?.output) return;
    if (activeTool === 'move') {
      dragStateRef.current = {
        dragging: true,
        startX: e.clientX,
        startY: e.clientY,
        initPanX: panX,
        initPanY: panY,
      };
      return;
    }

    const maskCanvas = ensureEditableMask(activeItem);
    if (!maskCanvas) return;

    // Save stroke undo state
    const mCtx = maskCanvas.getContext('2d', { willReadFrequently: true });
    if (mCtx) {
      const snap = mCtx.getImageData(0, 0, maskCanvas.width, maskCanvas.height);
      const stack = maskUndoRef.current[activeItem.id] || [];
      stack.push(snap);
      if (stack.length > 12) stack.shift();
      maskUndoRef.current[activeItem.id] = stack;
    }

    const mapped = mapPointerToMask(e.clientX, e.clientY);
    if (!mapped) return;

    if (activeTool === 'magic-erase') {
      const normX = mapped.mx / mapped.maskCanvas.width;
      const normY = mapped.my / mapped.maskCanvas.height;
      setProcessing(true);
      try {
        await magicWandMaskEdit(
          activeItem.file,
          mapped.maskCanvas,
          normX,
          normY,
          magicTolerance,
          'erase'
        );
        let nextMode = backdropMode;
        let nextFmt = format;
        if (backdropMode === 'original') {
          nextMode = 'transparent';
          setBackdropMode('transparent');
          if (format === 'image/jpeg') {
            nextFmt = 'image/png';
            setFormat('image/png');
          }
        }
        setSplitCompare(false);
        setMaskVersion((v) => v + 1);
        await runCompression(items, { backdropMode: nextMode, format: nextFmt });
      } finally {
        setProcessing(false);
      }
      return;
    }

    brushActiveRef.current = true;
    lastMaskPtRef.current = { x: mapped.vx, y: mapped.vy };

    const mode = activeTool === 'erase-brush' ? 'erase' : 'restore';
    paintMaskSegment(
      mapped.maskCanvas,
      mapped.mx,
      mapped.my,
      mapped.mx + 0.01,
      mapped.my + 0.01,
      mapped.maskRadius,
      mode
    );
    paintOverlayPreviewSegment(mapped.vx, mapped.vy, mapped.vx + 0.01, mapped.vy + 0.01);
  };

  const handleViewportPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activeTool === 'move') {
      if (!dragStateRef.current.dragging) return;
      const dx = e.clientX - dragStateRef.current.startX;
      const dy = e.clientY - dragStateRef.current.startY;
      const nextX = Math.max(-100, Math.min(100, Math.round(dragStateRef.current.initPanX + dx * 0.45)));
      const nextY = Math.max(-100, Math.min(100, Math.round(dragStateRef.current.initPanY + dy * 0.45)));
      setPanX(nextX);
      setPanY(nextY);
      return;
    }

    if (!brushActiveRef.current || !activeItem) return;
    const mapped = mapPointerToMask(e.clientX, e.clientY);
    if (!mapped) return;
    const prevVp = lastMaskPtRef.current || { x: mapped.vx, y: mapped.vy };
    const rect = viewportRef.current!.getBoundingClientRect();
    const prevMapped = mapPointerToMask(rect.left + prevVp.x, rect.top + prevVp.y);
    const mode = activeTool === 'erase-brush' ? 'erase' : 'restore';

    if (prevMapped) {
      paintMaskSegment(
        mapped.maskCanvas,
        prevMapped.mx,
        prevMapped.my,
        mapped.mx,
        mapped.my,
        mapped.maskRadius,
        mode
      );
      paintOverlayPreviewSegment(prevVp.x, prevVp.y, mapped.vx, mapped.vy);
    }
    lastMaskPtRef.current = { x: mapped.vx, y: mapped.vy };
  };

  const finishViewportPointerAction = () => {
    if (dragStateRef.current.dragging) {
      dragStateRef.current.dragging = false;
      pushHistory();
      runCompression(items, { panX, panY });
    }
    if (brushActiveRef.current) {
      brushActiveRef.current = false;
      lastMaskPtRef.current = null;
      clearOverlayCanvas();
      let nextMode = backdropMode;
      let nextFmt = format;
      if (backdropMode === 'original') {
        nextMode = 'transparent';
        setBackdropMode('transparent');
        if (format === 'image/jpeg') {
          nextFmt = 'image/png';
          setFormat('image/png');
        }
      }
      setSplitCompare(false);
      setMaskVersion((v) => v + 1);
      runCompression(items, { backdropMode: nextMode, format: nextFmt });
    }
  };

  const handleSelectDimensionPreset = (next: SizePresetId) => {
    pushHistory();
    setPreset(next);
    if (next === 'passport_eu') setPrintPhotoMmId('passport_35_45');
    else if (next === 'stamp_20_25') setPrintPhotoMmId('stamp_20_25');
    else if (next === 'studio_40_50') setPrintPhotoMmId('studio_40_50');
    else if (next === 'visa_us') setPrintPhotoMmId('visa_51_51');
    runCompression(items, { preset: next });
  };

  // Auto-build Live A4 / Lab Print Sheet Preview
  const rebuildPrintSheet = useCallback(async () => {
    if (readyItems.length === 0) {
      setSheetOutput(null);
      return;
    }
    setSheetBusy(true);
    try {
      const mmDim =
        printPhotoMmId === 'custom_mm'
          ? { w: Math.max(10, customMmW), h: Math.max(10, customMmH) }
          : PRINT_PHOTO_PRESETS[printPhotoMmId];

      const sheetInputs =
        mixBatchOnSheet && readyItems.length > 1
          ? readyItems.map((it) => ({
              blob: it.output!.blob,
              copies: Math.max(0, copiesPerItem[it.id] ?? 6),
            }))
          : [
              {
                blob: (activeItem?.output || readyItems[0].output!).blob,
                copies: singleCopies,
              },
            ];

      const result = await generateCustomPrintSheet(sheetInputs, {
        paper: printPaper,
        photoWidthMm: mmDim.w,
        photoHeightMm: mmDim.h,
        gapMm: sheetGapMm,
        marginMm: sheetMarginMm,
        cutGuides,
        photoBorder: photoBorderOnSheet,
      });

      setSheetOutput((prev) => {
        if (prev?.previewUrl) URL.revokeObjectURL(prev.previewUrl);
        return result;
      });
    } finally {
      setSheetBusy(false);
    }
  }, [
    activeItem,
    copiesPerItem,
    customMmH,
    customMmW,
    cutGuides,
    mixBatchOnSheet,
    photoBorderOnSheet,
    printPaper,
    printPhotoMmId,
    readyItems,
    sheetGapMm,
    sheetMarginMm,
    singleCopies,
  ]);

  useEffect(() => {
    if (workspaceMode === 'print-sheet' && readyItems.length > 0) {
      rebuildPrintSheet();
    }
  }, [workspaceMode, rebuildPrintSheet, readyItems.length]);

  const handleDirectPrintOut = () => {
    if (!sheetOutput) return;
    setPrintFeedback(null);
    const dim = PAPER_DIMENSIONS_MM[printPaper];

    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    iframe.setAttribute('aria-hidden', 'true');
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow?.document;
    if (!doc || !iframe.contentWindow) {
      document.body.removeChild(iframe);
      setPrintFeedback(
        lang === 'bn'
          ? 'সরাসরি প্রিন্ট চালু করা যায়নি; নিচের Print PDF বা JPG ডাউনলোড করে প্রিন্ট দিন।'
          : 'Direct print blocked by browser frame; use Save Print PDF below.'
      );
      return;
    }

    doc.open();
    doc.write(`<!doctype html><html><head><title>KitFlow Print Sheet</title><style>
      @page { size: ${dim.w}mm ${dim.h}mm; margin: 0; }
      html, body { margin: 0; padding: 0; width: ${dim.w}mm; height: ${dim.h}mm; background: #fff; }
      img { display: block; width: ${dim.w}mm; height: ${dim.h}mm; object-fit: contain; }
    </style></head><body><img id="sheet-img" src="${sheetOutput.previewUrl}" /></body></html>`);
    doc.close();

    const triggerPrint = () => {
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      } catch {
        setPrintFeedback(
          lang === 'bn'
            ? 'সরাসরি প্রিন্ট সাপোর্ট করছে না; Save Print PDF ব্যবহার করুন।'
            : 'Use Save Print PDF if your browser blocks print dialogs.'
        );
      }
      window.setTimeout(() => {
        if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
      }, 2500);
    };

    const imgEl = doc.getElementById('sheet-img') as HTMLImageElement | null;
    if (imgEl && !imgEl.complete) imgEl.onload = triggerPrint;
    else window.setTimeout(triggerPrint, 120);
  };

  const handleDownloadSheetPdf = async () => {
    if (!sheetOutput) return;
    setSheetBusy(true);
    try {
      const pdfBlob = await generatePrintSheetPdfBlob(sheetOutput.imageBlob, printPaper);
      onRequestDownload(
        pdfBlob,
        `KitFlow-${printPaper}-print-sheet-${sheetOutput.placedCount}pcs.pdf`,
        `${PAPER_DIMENSIONS_MM[printPaper].labelEn} · ${sheetOutput.placedCount} Photos PDF`
      );
    } finally {
      setSheetBusy(false);
    }
  };

  const handleDownloadSheetJpg = () => {
    if (!sheetOutput) return;
    onRequestDownload(
      sheetOutput.imageBlob,
      `KitFlow-${printPaper}-300dpi-${sheetOutput.placedCount}pcs.jpg`,
      `${PAPER_DIMENSIONS_MM[printPaper].labelEn} · 300 DPI JPG (${formatBytes(sheetOutput.imageBlob.size)})`
    );
  };

  const activeMaskExists = activeItem ? Boolean(masksRef.current[activeItem.id]) : false;
  const activeMaskUndoCount = activeItem ? (maskUndoRef.current[activeItem.id]?.length ?? 0) : 0;
  const totalOriginal = items.reduce((sum, i) => sum + i.file.size, 0);
  const totalCompressed = items.reduce((sum, i) => sum + (i.output?.compressedSize || i.file.size), 0);
  const savedPct =
    totalOriginal > 0
      ? Math.max(0, Math.round(((totalOriginal - totalCompressed) / totalOriginal) * 100))
      : 0;

  return (
    <div className="space-y-5" data-mask-ver={maskVersion}>
      {/* Top Studio Header & Primary Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
            {lang === 'bn'
              ? 'প্রো ফটো রিটাচ, AI ব্যাকগ্রাউন্ড ও পাসপোর্ট স্টুডিও'
              : 'Pro Photo Retouch, AI Cutout & Passport Studio'}
          </h2>
          <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
            {lang === 'bn'
              ? 'AI দিয়ে নিখুঁত ব্যাকগ্রাউন্ড রিমুভ, ব্রাশ মাস্কিং, ক্যামেরা-র কালার গ্রেডিং, পাসপোর্ট মাপ ও A4 সরাসরি প্রিন্ট।'
              : 'AI background cutout, erase/restore mask brush, RGB histogram color grading, passport sizing & A4 direct print.'}
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100/80 p-1 dark:border-slate-800 dark:bg-slate-950">
          <button
            type="button"
            onClick={() => setWorkspaceMode('editor')}
            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              workspaceMode === 'editor'
                ? 'bg-indigo-600 text-white shadow-2xs'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            <Wand2 className="h-3.5 w-3.5" />
            <span>{lang === 'bn' ? '১. ফটোশপ স্টুডিও' : '1. Studio Editor'}</span>
          </button>
          <button
            type="button"
            onClick={() => setWorkspaceMode('print-sheet')}
            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              workspaceMode === 'print-sheet'
                ? 'bg-indigo-600 text-white shadow-2xs'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            <Printer className="h-3.5 w-3.5" />
            <span>{lang === 'bn' ? '২. A4 পেজ ও প্রিন্ট' : '2. A4 Layout & Print'}</span>
          </button>
        </div>
      </div>

      {/* Empty State Dropzone */}
      {items.length === 0 && (
        <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-indigo-200 bg-indigo-50/30 px-6 py-14 text-center transition-colors hover:border-indigo-500 hover:bg-indigo-50/60 dark:border-slate-700 dark:bg-slate-950/50 dark:hover:border-indigo-500">
          <Upload className="h-10 w-10 text-indigo-600 dark:text-indigo-400" />
          <p className="mt-3 text-base font-bold text-slate-900 dark:text-white">
            {lang === 'bn'
              ? 'ফটোশপ স্টুডিওতে ছবি আপলোড করুন'
              : 'Drop or select photo(s) to open in Studio Editor'}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {lang === 'bn'
              ? 'JPG, PNG বা WebP (একসাথে ১৫টি পর্যন্ত) · AI ব্যাকগ্রাউন্ড রিমুভ ও A4 পাসপোর্ট প্রিন্ট'
              : 'JPG, PNG, WebP (up to 15 images) · AI cutout, retouching, passport resize & A4 print'}
          </p>
          <input
            type="file"
            accept="image/*"
            multiple
            onChange={(e) => {
              handleFilesSelected(e.target.files, false);
              e.target.value = '';
            }}
            className="hidden"
          />
        </label>
      )}

      {/* Loaded Photo Strip */}
      {items.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/80 px-3 py-2 dark:border-slate-800 dark:bg-slate-950/60">
          <div className="flex flex-wrap items-center gap-2">
            {items.map((item) => {
              const isSel = item.id === activeItem?.id;
              return (
                <div
                  key={item.id}
                  onClick={() => setSelectedId(item.id)}
                  className={`group relative flex cursor-pointer items-center gap-2 rounded-lg border px-2 py-1 text-xs font-medium transition-colors ${
                    isSel
                      ? 'border-indigo-500 bg-white text-indigo-900 shadow-2xs dark:border-indigo-500 dark:bg-slate-900 dark:text-indigo-200'
                      : 'border-slate-200 bg-white/70 text-slate-700 hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-300'
                  }`}
                >
                  {item.output ? (
                    <img
                      src={item.output.previewUrl}
                      alt={item.file.name}
                      className="h-7 w-7 rounded object-cover"
                    />
                  ) : (
                    <ImageIcon className="h-5 w-5 text-slate-400" />
                  )}
                  <span className="max-w-[95px] truncate">{item.file.name}</span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      removeItem(item.id);
                    }}
                    aria-label="Remove image"
                    className="rounded p-0.5 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/50"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              );
            })}

            <label className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-lg border border-dashed border-indigo-300 bg-indigo-50/60 px-2.5 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 dark:border-indigo-800 dark:bg-indigo-950/40 dark:text-indigo-300">
              <Plus className="h-3.5 w-3.5" />
              <span>{lang === 'bn' ? 'আরও ছবি' : 'Add'}</span>
              <input
                type="file"
                accept="image/*"
                multiple
                onChange={(e) => {
                  handleFilesSelected(e.target.files, true);
                  e.target.value = '';
                }}
                className="hidden"
              />
            </label>
          </div>

          <div className="flex items-center gap-3 text-xs">
            <span className="font-mono tabular-nums text-slate-600 dark:text-slate-400">
              {formatBytes(totalOriginal)} →{' '}
              <strong className="text-emerald-700 dark:text-emerald-400">
                {formatBytes(totalCompressed)}
              </strong>{' '}
              ({savedPct}%)
            </span>
            <button
              type="button"
              onClick={clearAll}
              className="text-xs font-semibold text-slate-500 hover:text-red-600 dark:text-slate-400"
            >
              {lang === 'bn' ? 'সব মুছুন' : 'Clear'}
            </button>
          </div>
        </div>
      )}

      {/* MODE 1: PHOTOSHOP-GRADE WORKSPACE */}
      {items.length > 0 && workspaceMode === 'editor' && (
        <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-12">
          {/* Left + Center: Studio Tool Bar + Vertical Tool Rail + Interactive Canvas */}
          <div className="space-y-3.5 xl:col-span-7">
            {/* Top Canvas Action Bar: Undo / Redo / Split / Guide / Checker / Reset */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/90 px-2.5 py-2 dark:border-slate-800 dark:bg-slate-950/80">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleUndo}
                  disabled={historyPast.length === 0}
                  title="Undo (Ctrl+Z)"
                  className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                >
                  <Undo2 className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{lang === 'bn' ? 'পিছনে' : 'Undo'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleRedo}
                  disabled={historyFuture.length === 0}
                  title="Redo (Ctrl+Shift+Z)"
                  className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                >
                  <Redo2 className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{lang === 'bn' ? 'সামনে' : 'Redo'}</span>
                </button>

                <span className="mx-0.5 h-4 w-px bg-slate-300 dark:bg-slate-700" />

                <button
                  type="button"
                  onClick={() => setSplitCompare((s) => !s)}
                  className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors ${
                    splitCompare
                      ? 'border-indigo-500 bg-indigo-50 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300'
                      : 'border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                  }`}
                >
                  <Columns2 className="h-3.5 w-3.5" />
                  <span>{lang === 'bn' ? 'আসল/এডিট' : 'Split'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowHeadGuide((g) => !g)}
                  className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors ${
                    showHeadGuide
                      ? 'border-indigo-500 bg-indigo-50 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300'
                      : 'border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                  }`}
                >
                  <Eye className="h-3.5 w-3.5" />
                  <span>{lang === 'bn' ? 'মুখের গাইড' : 'Guide'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCheckerBg((c) => !c)}
                  className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors ${
                    checkerBg
                      ? 'border-indigo-500 bg-indigo-50 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300'
                      : 'border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                  }`}
                >
                  <Grid className="h-3.5 w-3.5" />
                  <span>{lang === 'bn' ? 'ট্রান্সপারেন্ট' : 'Alpha Grid'}</span>
                </button>
              </div>

              <button
                type="button"
                onClick={resetAllEdits}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-slate-500 hover:bg-slate-200/70 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>{lang === 'bn' ? 'রিসেট' : 'Reset'}</span>
              </button>
            </div>

            {/* Photoshop Rail + Darkroom Canvas Viewport */}
            <div className="flex flex-col gap-3 sm:flex-row">
              {/* Vertical Photoshop Tool Rail */}
              <div className="flex flex-row items-center justify-between gap-1.5 rounded-xl border border-slate-200 bg-slate-900 p-1.5 sm:w-14 sm:flex-col sm:justify-start dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setActiveTool('move')}
                  title={lang === 'bn' ? 'মুভ ও ক্রপ (Drag Pan)' : 'Move / Pan Tool'}
                  className={`flex h-10 w-10 items-center justify-center rounded-lg transition-colors ${
                    activeTool === 'move'
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'text-slate-400 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  <Move className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  disabled={aiBusy}
                  onClick={() => {
                    setDockTab('cutout');
                    handleRunAiCutout();
                  }}
                  title={lang === 'bn' ? 'AI দিয়ে ব্যাকগ্রাউন্ড রিমুভ' : 'AI Magic Cutout (Gemini)'}
                  className="flex h-10 w-10 items-center justify-center rounded-lg bg-gradient-to-br from-violet-600/80 to-indigo-600/80 text-white transition-all hover:from-violet-500 hover:to-indigo-500 disabled:opacity-50"
                >
                  {aiBusy ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Sparkles className="h-4 w-4" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveTool('magic-erase');
                    setDockTab('cutout');
                    setSplitCompare(false);
                  }}
                  title={lang === 'bn' ? 'ম্যাজিক ওয়ান্ড (১ ক্লিকে পকেট মুছুন)' : 'Magic Wand Click Eraser'}
                  className={`flex h-10 w-10 items-center justify-center rounded-lg transition-colors ${
                    activeTool === 'magic-erase'
                      ? 'bg-amber-600 text-white shadow-sm'
                      : 'text-slate-400 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  <Wand2 className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveTool('erase-brush');
                    setDockTab('cutout');
                    setSplitCompare(false);
                  }}
                  title={lang === 'bn' ? 'মুছার ব্রাশ (Erase Mask)' : 'Erase Background Brush'}
                  className={`flex h-10 w-10 items-center justify-center rounded-lg transition-colors ${
                    activeTool === 'erase-brush'
                      ? 'bg-rose-600 text-white shadow-sm'
                      : 'text-slate-400 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  <Eraser className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveTool('restore-brush');
                    setDockTab('cutout');
                    setSplitCompare(false);
                  }}
                  title={lang === 'bn' ? 'ফেরানোর ব্রাশ (Restore Mask)' : 'Restore Subject Brush'}
                  className={`flex h-10 w-10 items-center justify-center rounded-lg transition-colors ${
                    activeTool === 'restore-brush'
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'text-slate-400 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  <Brush className="h-4 w-4" />
                </button>

                <span className="hidden h-px w-7 bg-slate-700 sm:my-1 sm:block" />

                <button
                  type="button"
                  onClick={() => {
                    pushHistory();
                    const next = ((rotateDeg + 90) % 360) as 0 | 90 | 180 | 270;
                    setRotateDeg(next);
                    runCompression(items, { rotateDeg: next });
                  }}
                  title={lang === 'bn' ? '৯০° ঘোরান' : 'Rotate 90°'}
                  className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white"
                >
                  <RotateCw className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    pushHistory();
                    const next = !flipH;
                    setFlipH(next);
                    runCompression(items, { flipH: next });
                  }}
                  title={lang === 'bn' ? 'পাশাপাশি উল্টান' : 'Flip Horizontal'}
                  className={`flex h-10 w-10 items-center justify-center rounded-lg transition-colors ${
                    flipH
                      ? 'bg-slate-700 text-white'
                      : 'text-slate-400 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  <FlipHorizontal className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    pushHistory();
                    const next = !flipV;
                    setFlipV(next);
                    runCompression(items, { flipV: next });
                  }}
                  title={lang === 'bn' ? 'উপর-নিচ উল্টান' : 'Flip Vertical'}
                  className={`flex h-10 w-10 items-center justify-center rounded-lg transition-colors ${
                    flipV
                      ? 'bg-slate-700 text-white'
                      : 'text-slate-400 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  <FlipVertical className="h-4 w-4" />
                </button>
              </div>

              {/* Main Darkroom Canvas Stage */}
              <div className="flex-1 space-y-2.5">
                {activeTool !== 'move' && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-200 bg-indigo-50/70 px-3 py-1.5 text-xs dark:border-indigo-900/50 dark:bg-indigo-950/40">
                    <span className="font-semibold text-indigo-900 dark:text-indigo-200">
                      {activeTool === 'magic-erase'
                        ? lang === 'bn'
                          ? 'ম্যাজিক ওয়ান্ড সক্রিয়: যে অংশ বাদ দিতে চান সেখানে ১ ক্লিক করুন'
                          : 'Magic Eraser active: click any leftover background spot to remove cleanly'
                        : activeTool === 'erase-brush'
                        ? lang === 'bn'
                          ? 'মুছার ব্রাশ সক্রিয়: যে অংশ বাদ দিতে চান সেখানে ঘষুন'
                          : 'Erase Brush active: paint over areas to remove'
                        : lang === 'bn'
                        ? 'ফেরানোর ব্রাশ সক্রিয়: ছবির যে অংশ ফিরিয়ে আনতে চান সেখানে ঘষুন'
                        : 'Restore Brush active: paint over subject areas to keep'}
                    </span>
                    <div className="flex items-center gap-2">
                      {activeMaskUndoCount > 0 && (
                        <button
                          type="button"
                          onClick={handleUndoMaskStroke}
                          className="rounded-md bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-700 shadow-2xs hover:bg-slate-100 dark:bg-slate-800 dark:text-slate-200"
                        >
                          {lang === 'bn' ? 'আনডু ক্লিক/ব্রাশ' : 'Undo Step'}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setActiveTool('move')}
                        className="rounded-md bg-indigo-600 px-2 py-0.5 text-[11px] font-semibold text-white"
                      >
                        {lang === 'bn' ? 'সম্পন্ন' : 'Done'}
                      </button>
                    </div>
                  </div>
                )}

                <div
                  ref={viewportRef}
                  onPointerDown={handleViewportPointerDown}
                  onPointerMove={handleViewportPointerMove}
                  onPointerUp={finishViewportPointerAction}
                  onPointerLeave={finishViewportPointerAction}
                  className={`relative h-[360px] w-full touch-none select-none overflow-hidden rounded-2xl border border-slate-200 sm:h-[430px] dark:border-slate-800 ${
                    activeTool === 'move' ? 'cursor-grab active:cursor-grabbing' : 'cursor-crosshair'
                  } ${
                    checkerBg && backdropMode === 'transparent'
                      ? 'bg-[linear-gradient(45deg,#cbd5e1_25%,transparent_25%,transparent_75%,#cbd5e1_75%,#cbd5e1),linear-gradient(45deg,#cbd5e1_25%,transparent_25%,transparent_75%,#cbd5e1_75%,#cbd5e1)] [background-position:0_0,8px_8px] [background-size:16px_16px] bg-white dark:bg-slate-900 dark:bg-[linear-gradient(45deg,#1e293b_25%,transparent_25%,transparent_75%,#1e293b_75%,#1e293b),linear-gradient(45deg,#1e293b_25%,transparent_25%,transparent_75%,#1e293b_75%,#1e293b)]'
                      : 'bg-slate-200/80 dark:bg-slate-950'
                  }`}
                >
                  {activeItem?.output && (
                    <>
                      <img
                        src={activeItem.output.previewUrl}
                        alt="Photoshop studio canvas preview"
                        draggable={false}
                        className="h-full w-full object-contain"
                      />

                      {splitCompare && (
                        <div
                          className="pointer-events-none absolute inset-0 overflow-hidden"
                          style={{ clipPath: `inset(0 ${100 - splitPos}% 0 0)` }}
                        >
                          <img
                            src={activeItem.output.originalUrl}
                            alt="Original photo comparison"
                            draggable={false}
                            className="h-full w-full object-contain"
                          />
                        </div>
                      )}

                      {splitCompare && (
                        <div
                          className="pointer-events-none absolute inset-y-0 w-0.5 bg-indigo-500 shadow-sm"
                          style={{ left: `${splitPos}%` }}
                        />
                      )}

                      {/* Live Brush Feedback Canvas */}
                      <canvas
                        ref={overlayCanvasRef}
                        className="pointer-events-none absolute inset-0 h-full w-full"
                      />

                      {/* Passport Alignment Guide */}
                      {showHeadGuide && preset !== 'original' && preset !== 'sig_300_80' && (
                        <svg
                          viewBox="0 0 200 240"
                          className="pointer-events-none absolute inset-0 m-auto h-[82%] w-auto opacity-70"
                          aria-hidden="true"
                        >
                          <ellipse
                            cx="100"
                            cy="98"
                            rx="48"
                            ry="62"
                            fill="none"
                            stroke="#4F46E5"
                            strokeWidth="1.4"
                            strokeDasharray="4 3"
                          />
                          <line
                            x1="28"
                            y1="88"
                            x2="172"
                            y2="88"
                            stroke="#4F46E5"
                            strokeWidth="0.9"
                            strokeDasharray="3 3"
                          />
                          <path
                            d="M 35 235 C 45 182, 155 182, 165 235"
                            fill="none"
                            stroke="#4F46E5"
                            strokeWidth="1.2"
                            strokeDasharray="4 3"
                          />
                        </svg>
                      )}

                      <span className="pointer-events-none absolute left-3 top-3 rounded-md bg-slate-950/75 px-2 py-0.5 font-mono text-[10px] font-semibold text-white">
                        {splitCompare
                          ? `${lang === 'bn' ? 'আসল' : 'BEFORE'} · ${formatBytes(activeItem.output.originalSize)}`
                          : `${activeItem.output.originalWidth}×${activeItem.output.originalHeight}`}
                        {activeItem && aiLabels[activeItem.id] ? ` · AI: ${aiLabels[activeItem.id]}` : ''}
                      </span>
                      <span className="pointer-events-none absolute right-3 top-3 rounded-md bg-indigo-600/90 px-2 py-0.5 font-mono text-[10px] font-semibold text-white">
                        {activeItem.output.width}×{activeItem.output.height} ·{' '}
                        {formatBytes(activeItem.output.compressedSize)}
                      </span>

                      {(processing || aiBusy) && (
                        <span className="pointer-events-none absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-md bg-slate-950/85 px-2.5 py-1 text-[11px] font-semibold text-white">
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          <span>
                            {aiBusy
                              ? lang === 'bn'
                                ? `AI নিখুঁত কাটআউট করছে (${aiProgress}%)...`
                                : `AI Cutout (${aiProgress}%)...`
                              : lang === 'bn'
                              ? 'রেন্ডার হচ্ছে...'
                              : 'Rendering...'}
                          </span>
                        </span>
                      )}
                    </>
                  )}
                </div>

                {splitCompare && (
                  <div className="flex items-center gap-3 px-1">
                    <span className="text-[11px] font-semibold text-slate-500">
                      {lang === 'bn' ? 'আসল' : 'Before'}
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={splitPos}
                      onChange={(e) => setSplitPos(Number(e.target.value))}
                      aria-label="Before and after split slider"
                      className="flex-1 accent-indigo-600"
                    />
                    <span className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400">
                      {lang === 'bn' ? 'এডিটেড' : 'After'}
                    </span>
                  </div>
                )}

                {/* Framing Bar: Zoom & Straighten */}
                <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3 sm:grid-cols-2 dark:border-slate-800 dark:bg-slate-950/60">
                  <div>
                    <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
                      <span className="inline-flex items-center gap-1">
                        <ZoomIn className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
                        <span>{lang === 'bn' ? 'জুম (Scale)' : 'Canvas Zoom'}</span>
                      </span>
                      <span className="font-mono tabular-nums">{zoom.toFixed(2)}×</span>
                    </div>
                    <input
                      type="range"
                      min={0.6}
                      max={2.6}
                      step={0.05}
                      value={zoom}
                      onChange={(e) => {
                        const next = Number(e.target.value);
                        setZoom(next);
                        scheduleReprocess({ zoom: next });
                      }}
                      onMouseUp={() => {
                        pushHistory();
                        runCompression(items, { zoom });
                      }}
                      className="mt-1.5 w-full accent-indigo-600"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
                      <span>{lang === 'bn' ? 'সোজা করুন (Straighten)' : 'Straighten Angle'}</span>
                      <span className="font-mono tabular-nums">
                        {fineAngle > 0 ? `+${fineAngle}°` : `${fineAngle}°`}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={-15}
                      max={15}
                      step={0.5}
                      value={fineAngle}
                      onChange={(e) => {
                        const next = Number(e.target.value);
                        setFineAngle(next);
                        scheduleReprocess({ fineAngle: next });
                      }}
                      onMouseUp={() => {
                        pushHistory();
                        runCompression(items, { fineAngle });
                      }}
                      className="mt-1.5 w-full accent-indigo-600"
                    />
                  </div>
                </div>

                {/* Primary Export & Next Step CTAs */}
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {activeItem?.output && (
                    <button
                      type="button"
                      onClick={() => {
                        const out = activeItem.output!;
                        const base = activeItem.file.name.replace(/\.[^.]+$/, '');
                        onRequestDownload(
                          out.blob,
                          `${base}-studio.${out.ext}`,
                          `${out.width}×${out.height} · ${formatBytes(out.compressedSize)}`
                        );
                      }}
                      className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:from-indigo-700 hover:to-blue-700"
                    >
                      <Download className="h-4 w-4" />
                      <span>
                        {lang === 'bn'
                          ? `ডাউনলোড করুন (${activeItem.output.ext.toUpperCase()})`
                          : `Export Photo (${activeItem.output.ext.toUpperCase()})`}
                      </span>
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={readyItems.length === 0}
                    onClick={() => setWorkspaceMode('print-sheet')}
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2 text-xs font-semibold text-indigo-900 hover:bg-indigo-100 disabled:opacity-50 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-200"
                  >
                    <Printer className="h-4 w-4" />
                    <span>{lang === 'bn' ? 'A4 পেজে সাজিয়ে প্রিন্ট →' : 'Arrange on A4 & Print →'}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Right: Photoshop Inspector Dock */}
          <div className="space-y-3.5 rounded-2xl border border-slate-200 bg-slate-50/85 p-3.5 xl:col-span-5 dark:border-slate-800 dark:bg-slate-950/70">
            {/* Live Histogram at top of Inspector */}
            <HistogramWidget histogram={activeItem?.output?.histogram} lang={lang} />

            {/* 4 Photoshop Inspector Tabs */}
            <div className="grid grid-cols-4 gap-1 rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900">
              {(
                [
                  {
                    id: 'adjust',
                    icon: SlidersHorizontal,
                    en: 'Adjust',
                    bn: 'কালার',
                  },
                  {
                    id: 'cutout',
                    icon: Scissors,
                    en: 'Cutout BG',
                    bn: 'AI রিমুভ',
                  },
                  {
                    id: 'passport',
                    icon: Layers,
                    en: 'Size / ID',
                    bn: 'মাপ/সেভ',
                  },
                  {
                    id: 'batch',
                    icon: Palette,
                    en: 'Batch',
                    bn: 'ব্যাচ',
                  },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const active = dockTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setDockTab(tab.id)}
                    className={`flex min-h-[36px] items-center justify-center gap-1 rounded-lg px-1.5 text-[11px] font-semibold transition-colors ${
                      active
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{lang === 'bn' ? tab.bn : tab.en}</span>
                  </button>
                );
              })}
            </div>

            {/* TAB 1: CAMERA RAW / PHOTOSHOP ADJUSTMENTS & LOOKS */}
            {dockTab === 'adjust' && (
              <div className="space-y-4">
                <div>
                  <p className="text-xs font-bold text-slate-900 dark:text-white">
                    {lang === 'bn' ? 'ওয়ান-ক্লিক স্টুডিও কালার লুক' : 'Studio Color Looks'}
                  </p>
                  <div className="mt-2 grid grid-cols-4 gap-1.5">
                    {COLOR_LOOKS.map((look) => {
                      const active = activeLook === look.id;
                      return (
                        <button
                          key={look.id}
                          type="button"
                          onClick={() => applyColorLook(look)}
                          className={`flex flex-col items-center gap-1 rounded-lg border p-1.5 text-center transition-colors ${
                            active
                              ? 'border-indigo-600 bg-indigo-50 text-indigo-900 dark:border-indigo-500 dark:bg-indigo-950/60 dark:text-indigo-200'
                              : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
                          }`}
                        >
                          <span
                            className={`h-4 w-full rounded bg-gradient-to-r ${look.swatchClass}`}
                          />
                          <span className="w-full truncate text-[10px] font-semibold">
                            {lang === 'bn' ? look.labelBn : look.labelEn}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Light & Tone Sliders */}
                <div className="grid grid-cols-2 gap-x-3 gap-y-2.5 border-t border-slate-200 pt-3 dark:border-slate-800">
                  {[
                    {
                      labelEn: 'Exposure',
                      labelBn: 'আলো (Exposure)',
                      val: brightness,
                      display: `${brightness}%`,
                      min: 60,
                      max: 150,
                      key: 'brightness' as const,
                      setter: setBrightness,
                    },
                    {
                      labelEn: 'Contrast',
                      labelBn: 'কনট্রাস্ট',
                      val: contrast,
                      display: `${contrast}%`,
                      min: 60,
                      max: 160,
                      key: 'contrast' as const,
                      setter: setContrast,
                    },
                    {
                      labelEn: 'Highlights',
                      labelBn: 'হাইলাইটস',
                      val: highlights,
                      display: `${highlights > 0 ? `+${highlights}` : highlights}`,
                      min: -50,
                      max: 50,
                      key: 'highlights' as const,
                      setter: setHighlights,
                    },
                    {
                      labelEn: 'Shadows',
                      labelBn: 'শ্যাডোস (Shadows)',
                      val: shadows,
                      display: `${shadows > 0 ? `+${shadows}` : shadows}`,
                      min: -50,
                      max: 50,
                      key: 'shadows' as const,
                      setter: setShadows,
                    },
                    {
                      labelEn: 'Temp (Warmth)',
                      labelBn: 'রঙের উষ্ণতা (Temp)',
                      val: warmth,
                      display: `${warmth > 0 ? `+${warmth}` : warmth}`,
                      min: -40,
                      max: 40,
                      key: 'warmth' as const,
                      setter: setWarmth,
                    },
                    {
                      labelEn: 'Tint (Green/Mag)',
                      labelBn: 'টিন্ট (Tint)',
                      val: tint,
                      display: `${tint > 0 ? `+${tint}` : tint}`,
                      min: -30,
                      max: 30,
                      key: 'tint' as const,
                      setter: setTint,
                    },
                    {
                      labelEn: 'Vibrance',
                      labelBn: 'ভাইব্রেন্স (Vibrance)',
                      val: vibrance,
                      display: `${vibrance > 0 ? `+${vibrance}` : vibrance}`,
                      min: -50,
                      max: 60,
                      key: 'vibrance' as const,
                      setter: setVibrance,
                    },
                    {
                      labelEn: 'Saturation',
                      labelBn: 'স্যাচুরেশন',
                      val: saturation,
                      display: `${saturation}%`,
                      min: 0,
                      max: 180,
                      key: 'saturation' as const,
                      setter: setSaturation,
                    },
                    {
                      labelEn: 'Skin Smooth',
                      labelBn: 'ত্বক মসৃণ (Smooth)',
                      val: skinSmooth,
                      display: `${skinSmooth}%`,
                      min: 0,
                      max: 100,
                      key: 'skinSmooth' as const,
                      setter: setSkinSmooth,
                    },
                    {
                      labelEn: 'Clarity / Sharp',
                      labelBn: 'ক্ল্যারিটি / শার্প',
                      val: sharpen,
                      display: `${sharpen}%`,
                      min: 0,
                      max: 100,
                      key: 'sharpen' as const,
                      setter: setSharpen,
                    },
                  ].map((s) => (
                    <div key={s.key}>
                      <div className="flex justify-between text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                        <span>{lang === 'bn' ? s.labelBn : s.labelEn}</span>
                        <span className="font-mono tabular-nums">{s.display}</span>
                      </div>
                      <input
                        type="range"
                        min={s.min}
                        max={s.max}
                        value={s.val}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          s.setter(v);
                          scheduleReprocess({ [s.key]: v });
                        }}
                        onMouseUp={() => {
                          pushHistory();
                          runCompression(items, { [s.key]: s.val });
                        }}
                        className="mt-1 w-full accent-indigo-600"
                      />
                    </div>
                  ))}
                </div>

                {/* Vignette + Grayscale */}
                <div className="flex items-center justify-between gap-3 border-t border-slate-200 pt-2.5 dark:border-slate-800">
                  <div className="flex-1">
                    <div className="flex justify-between text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                      <span>{lang === 'bn' ? 'ভিগনেট (Vignette)' : 'Studio Vignette'}</span>
                      <span className="font-mono tabular-nums">{vignette}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={60}
                      value={vignette}
                      onChange={(e) => {
                        const v = Number(e.target.value);
                        setVignette(v);
                        scheduleReprocess({ vignette: v });
                      }}
                      onMouseUp={() => {
                        pushHistory();
                        runCompression(items, { vignette });
                      }}
                      className="mt-1 w-full accent-indigo-600"
                    />
                  </div>
                  <label className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
                    <input
                      type="checkbox"
                      checked={grayscale}
                      onChange={(e) => {
                        pushHistory();
                        setGrayscale(e.target.checked);
                        runCompression(items, { grayscale: e.target.checked });
                      }}
                      className="h-3.5 w-3.5 accent-indigo-600"
                    />
                    <span>{lang === 'bn' ? 'B&W' : 'B&W'}</span>
                  </label>
                </div>
              </div>
            )}

            {/* TAB 2: GEMINI AI CUTOUT, MASK BRUSHES & STUDIO BACKDROPS */}
            {dockTab === 'cutout' && (
              <div className="space-y-3.5">
                {/* Primary AI Cutout Action */}
                <div className="rounded-xl border border-indigo-200 bg-gradient-to-br from-indigo-50 via-white to-violet-50 p-3 dark:border-indigo-900/50 dark:from-indigo-950/50 dark:via-slate-900 dark:to-violet-950/40">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold text-slate-900 dark:text-white">
                        {lang === 'bn'
                          ? 'AI স্মার্ট ব্যাকগ্রাউন্ড রিমুভার (Gemini)'
                          : 'AI Subject Cutout (Gemini Vision)'}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-400">
                        {lang === 'bn'
                          ? 'এক ক্লিকে নিখুঁতভাবে মানুষ বা অবজেক্ট আলাদা করে স্বচ্ছ PNG বা স্টুডিও ব্যাকগ্রাউন্ড বসান।'
                          : 'Accurately segments subjects from complex walls/outdoors for clean PNG or studio backdrops.'}
                      </p>
                    </div>
                  </div>

                  <div className="mt-2.5 flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={aiBusy || !activeItem}
                      onClick={() => handleRunAiCutout(undefined, 'fast')}
                      className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-3 py-2 text-xs font-semibold text-white shadow-xs hover:from-indigo-700 hover:to-violet-700 disabled:opacity-60"
                    >
                      {aiBusy ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Sparkles className="h-4 w-4" />
                      )}
                      <span>
                        {aiBusy
                          ? lang === 'bn'
                            ? `AI প্রসেস করছে (${aiProgress}%)...`
                            : `Processing Cutout (${aiProgress}%)...`
                          : activeMaskExists
                          ? lang === 'bn'
                            ? 'আবার AI কাটআউট করুন'
                            : 'Re-run AI Cutout'
                          : lang === 'bn'
                          ? 'AI দিয়ে ব্যাকগ্রাউন্ড রিমুভ'
                          : 'AI Remove Background'}
                      </span>
                    </button>

                    <button
                      type="button"
                      disabled={aiBusy || !activeItem}
                      onClick={() => handleRunAiCutout(undefined, 'ultra-hd')}
                      title={
                        lang === 'bn'
                          ? 'জটিল কোঁকড়ানো চুল বা আউটডোর ছবির জন্য গভীর নিউরাল আল্ট্রা এইচডি মোড'
                          : 'Deep neural Ultra HD matting for complex curly hair or busy scenes'
                      }
                      className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-indigo-300 bg-white px-3 text-xs font-semibold text-indigo-700 hover:bg-indigo-50 disabled:opacity-60 dark:border-indigo-700 dark:bg-slate-900 dark:text-indigo-300 dark:hover:bg-indigo-950/60"
                    >
                      <span>{lang === 'bn' ? 'HD হেয়ার মোড' : 'Ultra HD'}</span>
                    </button>

                    {activeMaskExists && (
                      <button
                        type="button"
                        onClick={handleClearMask}
                        className="inline-flex min-h-[40px] items-center rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                      >
                        {lang === 'bn' ? 'মাস্ক মুছুন' : 'Clear Mask'}
                      </button>
                    )}
                  </div>

                  {aiError && (
                    <p className="mt-2.5 rounded-lg border border-red-200 bg-red-50 px-2.5 py-2 text-[11px] font-medium text-red-800 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
                      {aiError}
                    </p>
                  )}
                </div>

                {/* Mask Refine Brush, Magic Wand Click Eraser & Anti-Halo Controls */}
                <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-900 dark:text-white">
                      {lang === 'bn' ? 'মাস্ক রিফাইন ও অ্যান্টি-হ্যালো' : 'Refine Cutout & Anti-Halo'}
                    </span>
                    <span className="font-mono text-[11px] font-semibold text-slate-500">
                      {activeTool === 'magic-erase' ? `Tol ${magicTolerance}` : `${brushSize}px`}
                    </span>
                  </div>

                  <div className="mt-2 grid grid-cols-3 gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTool((t) => (t === 'magic-erase' ? 'move' : 'magic-erase'));
                        setSplitCompare(false);
                      }}
                      className={`flex min-h-[36px] items-center justify-center gap-1 rounded-lg border text-[11px] font-semibold transition-colors ${
                        activeTool === 'magic-erase'
                          ? 'border-amber-600 bg-amber-600 text-white'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200'
                      }`}
                    >
                      <Wand2 className="h-3.5 w-3.5" />
                      <span>{lang === 'bn' ? 'ম্যাজিক ক্লিক' : 'Magic Erase'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTool((t) => (t === 'erase-brush' ? 'move' : 'erase-brush'));
                        setSplitCompare(false);
                      }}
                      className={`flex min-h-[36px] items-center justify-center gap-1 rounded-lg border text-[11px] font-semibold transition-colors ${
                        activeTool === 'erase-brush'
                          ? 'border-rose-600 bg-rose-600 text-white'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200'
                      }`}
                    >
                      <Eraser className="h-3.5 w-3.5" />
                      <span>{lang === 'bn' ? 'মুছার ব্রাশ' : 'Erase'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTool((t) => (t === 'restore-brush' ? 'move' : 'restore-brush'));
                        setSplitCompare(false);
                      }}
                      className={`flex min-h-[36px] items-center justify-center gap-1 rounded-lg border text-[11px] font-semibold transition-colors ${
                        activeTool === 'restore-brush'
                          ? 'border-emerald-600 bg-emerald-600 text-white'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200'
                      }`}
                    >
                      <Brush className="h-3.5 w-3.5" />
                      <span>{lang === 'bn' ? 'ফেরানোর ব্রাশ' : 'Restore'}</span>
                    </button>
                  </div>

                  <div className="mt-2.5 grid grid-cols-2 gap-2.5">
                    <div>
                      <div className="flex justify-between text-[10px] font-semibold text-slate-600 dark:text-slate-400">
                        <span>{lang === 'bn' ? 'ব্রাশ সাইজ' : 'Brush Size'}</span>
                        <span className="font-mono">{brushSize}px</span>
                      </div>
                      <input
                        type="range"
                        min={8}
                        max={70}
                        value={brushSize}
                        onChange={(e) => setBrushSize(Number(e.target.value))}
                        className="mt-1 w-full accent-indigo-600"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between text-[10px] font-semibold text-slate-600 dark:text-slate-400">
                        <span>{lang === 'bn' ? 'ম্যাজিক রেঞ্জ' : 'Magic Tolerance'}</span>
                        <span className="font-mono">{magicTolerance}</span>
                      </div>
                      <input
                        type="range"
                        min={8}
                        max={65}
                        value={magicTolerance}
                        onChange={(e) => setMagicTolerance(Number(e.target.value))}
                        className="mt-1 w-full accent-amber-600"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between text-[10px] font-semibold text-slate-600 dark:text-slate-400">
                        <span>{lang === 'bn' ? 'ফিদার' : 'Edge Feather'}</span>
                        <span className="font-mono">{maskFeather.toFixed(1)}px</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={8}
                        step={0.5}
                        value={maskFeather}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          setMaskFeather(v);
                          scheduleReprocess({ maskFeather: v });
                        }}
                        onMouseUp={() => runCompression(items, { maskFeather })}
                        className="mt-1 w-full accent-indigo-600"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between text-[10px] font-semibold text-slate-600 dark:text-slate-400">
                        <span>{lang === 'bn' ? 'এজ ট্রিম' : 'Edge Trim'}</span>
                        <span className="font-mono">{maskShrink}</span>
                      </div>
                      <input
                        type="range"
                        min={-5}
                        max={5}
                        step={1}
                        value={maskShrink}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          setMaskShrink(v);
                          scheduleReprocess({ maskShrink: v });
                        }}
                        onMouseUp={() => runCompression(items, { maskShrink })}
                        className="mt-1 w-full accent-indigo-600"
                      />
                    </div>
                  </div>

                  <div className="mt-2.5 border-t border-slate-100 pt-2 dark:border-slate-800">
                    <div className="flex justify-between text-[10px] font-semibold text-slate-600 dark:text-slate-400">
                      <span>
                        {lang === 'bn' ? 'অ্যান্টি-হ্যালো (সাদা বর্ডার রিমুভ)' : 'Anti-Halo Color Decontaminate'}
                      </span>
                      <span className="font-mono">{decontaminate}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={decontaminate}
                      onChange={(e) => {
                        const v = Number(e.target.value);
                        setDecontaminate(v);
                        scheduleReprocess({ decontaminate: v });
                      }}
                      onMouseUp={() => {
                        pushHistory();
                        runCompression(items, { decontaminate });
                      }}
                      className="mt-1 w-full accent-indigo-600"
                    />
                  </div>
                </div>

                {/* Backdrop Mode Selection: Original / Transparent / Solid / Studio Gradient */}
                <div className="space-y-2.5">
                  <p className="text-xs font-bold text-slate-900 dark:text-white">
                    {lang === 'bn' ? 'ব্যাকগ্রাউন্ড ধরন' : 'Backdrop Replacement'}
                  </p>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        pushHistory();
                        setBackdropMode('original');
                        runCompression(items, { backdropMode: 'original' });
                      }}
                      className={`min-h-[38px] rounded-lg border px-2.5 text-xs font-semibold ${
                        backdropMode === 'original'
                          ? 'border-indigo-600 bg-indigo-50 text-indigo-900 dark:border-indigo-500 dark:bg-indigo-950/60 dark:text-indigo-200'
                          : 'border-slate-200 bg-white text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
                      }`}
                    >
                      {lang === 'bn' ? 'আসল ব্যাকগ্রাউন্ড' : 'Original BG'}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        pushHistory();
                        const nextFmt = 'image/png';
                        setBackdropMode('transparent');
                        setFormat(nextFmt);
                        setCheckerBg(true);
                        runCompression(items, { backdropMode: 'transparent', format: nextFmt });
                      }}
                      className={`min-h-[38px] rounded-lg border px-2.5 text-xs font-semibold ${
                        backdropMode === 'transparent'
                          ? 'border-indigo-600 bg-indigo-50 text-indigo-900 dark:border-indigo-500 dark:bg-indigo-950/60 dark:text-indigo-200'
                          : 'border-slate-200 bg-white text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
                      }`}
                    >
                      {lang === 'bn' ? 'স্বচ্ছ (Transparent PNG)' : 'Transparent PNG'}
                    </button>
                  </div>

                  {/* Solid Swatches + Custom Color */}
                  <div className="grid grid-cols-3 gap-1.5">
                    {SOLID_BACKDROPS.map((sw) => {
                      const active = backdropMode === 'solid' && bgColor === sw.hex;
                      return (
                        <button
                          key={sw.hex}
                          type="button"
                          onClick={() => {
                            pushHistory();
                            setBackdropMode('solid');
                            setBgColor(sw.hex);
                            runCompression(items, { backdropMode: 'solid', bgColor: sw.hex });
                          }}
                          className={`flex min-h-[36px] items-center gap-1.5 rounded-lg border px-2 text-[11px] font-semibold ${
                            active
                              ? 'border-indigo-600 bg-indigo-50 text-indigo-900 dark:border-indigo-500 dark:bg-indigo-950/60 dark:text-indigo-200'
                              : 'border-slate-200 bg-white text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
                          }`}
                        >
                          <span
                            className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded border border-slate-300"
                            style={{ backgroundColor: sw.hex }}
                          >
                            {active && (
                              <Check
                                className={`h-2.5 w-2.5 ${
                                  sw.hex === '#FFFFFF' || sw.hex === '#E2E8F0' || sw.hex === '#BAE6FD'
                                    ? 'text-slate-900'
                                    : 'text-white'
                                }`}
                              />
                            )}
                          </span>
                          <span className="truncate">{lang === 'bn' ? sw.labelBn : sw.labelEn}</span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-1.5 dark:border-slate-800 dark:bg-slate-900">
                    <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                      {lang === 'bn' ? 'কাস্টম সলিড রঙ' : 'Custom Solid Color'}
                    </span>
                    <input
                      type="color"
                      value={bgColor}
                      onChange={(e) => {
                        setBackdropMode('solid');
                        setBgColor(e.target.value);
                        scheduleReprocess({ backdropMode: 'solid', bgColor: e.target.value });
                      }}
                      className="h-7 w-9 cursor-pointer rounded border border-slate-300 bg-white p-0.5"
                    />
                  </div>

                  {/* Studio Radial Gradients */}
                  <div>
                    <p className="mb-1.5 text-[11px] font-bold text-slate-700 dark:text-slate-300">
                      {lang === 'bn' ? 'স্টুডিও গ্রেডিয়েন্ট ব্যাকগ্রাউন্ড' : 'Studio Portrait Gradients'}
                    </p>
                    <div className="grid grid-cols-2 gap-1.5">
                      {GRADIENT_BACKDROPS.map((gr) => {
                        const active =
                          backdropMode === 'gradient' &&
                          bgGradient.from === gr.from &&
                          bgGradient.to === gr.to;
                        return (
                          <button
                            key={gr.id}
                            type="button"
                            onClick={() => {
                              pushHistory();
                              const nextG = { from: gr.from, to: gr.to };
                              setBackdropMode('gradient');
                              setBgGradient(nextG);
                              runCompression(items, {
                                backdropMode: 'gradient',
                                bgGradient: nextG,
                              });
                            }}
                            className={`flex min-h-[36px] items-center gap-2 rounded-lg border px-2 text-left text-[11px] font-semibold ${
                              active
                                ? 'border-indigo-600 bg-indigo-50 text-indigo-900 dark:border-indigo-500 dark:bg-indigo-950/60 dark:text-indigo-200'
                                : 'border-slate-200 bg-white text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
                            }`}
                          >
                            <span
                              className="h-4 w-4 shrink-0 rounded-full border border-slate-300"
                              style={{
                                background: `radial-gradient(circle, ${gr.from} 10%, ${gr.to} 95%)`,
                              }}
                            />
                            <span className="truncate">{lang === 'bn' ? gr.labelBn : gr.labelEn}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: PASSPORT PRESETS, BORDER, FORMAT & KB TARGET */}
            {dockTab === 'passport' && (
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-800 dark:text-slate-200">
                    {lang === 'bn' ? 'পাসপোর্ট / চাকরির মাপ (Preset)' : 'Passport & ID Size Preset'}
                  </label>
                  <select
                    value={preset}
                    onChange={(e) => handleSelectDimensionPreset(e.target.value as SizePresetId)}
                    className="mt-1.5 h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-xs font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  >
                    {(Object.keys(PRESETS) as Array<Exclude<SizePresetId, 'custom'>>).map((k) => (
                      <option key={k} value={k}>
                        {lang === 'bn' ? PRESETS[k].labelBn : PRESETS[k].labelEn}
                      </option>
                    ))}
                    <option value="custom">
                      {lang === 'bn' ? 'কাস্টম মাপ (Width × Height px)' : 'Custom Dimensions (px)'}
                    </option>
                  </select>
                </div>

                {preset === 'custom' && (
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                        Width (px)
                      </label>
                      <input
                        type="number"
                        min={16}
                        max={6000}
                        value={customW}
                        onChange={(e) => setCustomW(e.target.value)}
                        className="mt-1 h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                        Height (px)
                      </label>
                      <input
                        type="number"
                        min={16}
                        max={6000}
                        value={customH}
                        onChange={(e) => setCustomH(e.target.value)}
                        className="mt-1 h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                      />
                    </div>
                    <div className="flex items-end">
                      <button
                        type="button"
                        onClick={() => {
                          pushHistory();
                          runCompression(items, { customW, customH });
                        }}
                        className="h-9 w-full rounded-lg bg-indigo-600 text-xs font-semibold text-white hover:bg-indigo-700"
                      >
                        {lang === 'bn' ? 'প্রয়োগ' : 'Apply'}
                      </button>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      {lang === 'bn' ? 'ফিট মোড' : 'Crop / Fit Mode'}
                    </label>
                    <div className="mt-1.5 grid h-9 grid-cols-2 rounded-lg border border-slate-300 bg-white p-0.5 dark:border-slate-700 dark:bg-slate-900">
                      <button
                        type="button"
                        onClick={() => {
                          pushHistory();
                          setFitMode('cover');
                          runCompression(items, { fitMode: 'cover' });
                        }}
                        className={`rounded-md text-xs font-semibold ${
                          fitMode === 'cover'
                            ? 'bg-indigo-600 text-white'
                            : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {lang === 'bn' ? 'ক্রপ' : 'Cover'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          pushHistory();
                          setFitMode('contain');
                          runCompression(items, { fitMode: 'contain' });
                        }}
                        className={`rounded-md text-xs font-semibold ${
                          fitMode === 'contain'
                            ? 'bg-indigo-600 text-white'
                            : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {lang === 'bn' ? 'ফিট' : 'Contain'}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      {lang === 'bn' ? 'ফাইল ফরম্যাট' : 'Export Format'}
                    </label>
                    <select
                      value={format}
                      onChange={(e) => {
                        pushHistory();
                        const next = e.target.value as 'image/jpeg' | 'image/webp' | 'image/png';
                        setFormat(next);
                        runCompression(items, { format: next });
                      }}
                      className="mt-1.5 h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                    >
                      <option value="image/jpeg">JPG / JPEG</option>
                      <option value="image/webp">WebP (Small + Alpha)</option>
                      <option value="image/png">PNG (Transparent)</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
                      <span>{lang === 'bn' ? 'কোয়ালিটি' : 'Quality'}</span>
                      <span className="font-mono tabular-nums">{quality}%</span>
                    </div>
                    <input
                      type="range"
                      min={15}
                      max={100}
                      value={quality}
                      onChange={(e) => setQuality(Number(e.target.value))}
                      onMouseUp={() => {
                        pushHistory();
                        runCompression(items, { quality });
                      }}
                      className="mt-2 w-full accent-indigo-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      {lang === 'bn' ? 'সর্বোচ্চ KB টার্গেট' : 'Max Target KB'}
                    </label>
                    <div className="mt-1 flex gap-1.5">
                      <input
                        type="number"
                        min={10}
                        max={5000}
                        placeholder="e.g. 100"
                        value={targetKb}
                        onChange={(e) => setTargetKb(e.target.value)}
                        className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          pushHistory();
                          runCompression(items, { targetKb });
                        }}
                        className="h-9 shrink-0 rounded-lg bg-indigo-600 px-3 text-xs font-semibold text-white hover:bg-indigo-700"
                      >
                        {lang === 'bn' ? 'সেট' : 'Set'}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Border Frame Controls */}
                <div className="flex items-center gap-3 border-t border-slate-200 pt-3 dark:border-slate-800">
                  <div className="flex-1">
                    <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
                      <span>{lang === 'bn' ? 'ছবির বর্ডার ফ্রেম' : 'Photo Border Frame'}</span>
                      <span className="font-mono tabular-nums">{borderPx}px</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={36}
                      step={2}
                      value={borderPx}
                      onChange={(e) => {
                        const v = Number(e.target.value);
                        setBorderPx(v);
                        scheduleReprocess({ borderPx: v });
                      }}
                      onMouseUp={() => {
                        pushHistory();
                        runCompression(items, { borderPx });
                      }}
                      className="mt-1.5 w-full accent-indigo-600"
                    />
                  </div>
                  <input
                    type="color"
                    value={borderColor}
                    onChange={(e) => {
                      setBorderColor(e.target.value);
                      runCompression(items, { borderColor: e.target.value });
                    }}
                    aria-label="Border frame color"
                    className="h-9 w-9 shrink-0 cursor-pointer rounded-lg border border-slate-300 bg-white p-0.5"
                  />
                </div>
              </div>
            )}

            {/* TAB 4: BATCH QUEUE & LAYER OVERVIEW */}
            {dockTab === 'batch' && (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold text-slate-900 dark:text-white">
                    {lang === 'bn'
                      ? `লোড করা ছবি (${items.length})`
                      : `Loaded Batch Layers (${items.length})`}
                  </p>
                  <button
                    type="button"
                    onClick={() => runCompression(items)}
                    className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                  >
                    {lang === 'bn' ? 'সবগুলো আপডেট করুন' : 'Sync All Photos'}
                  </button>
                </div>

                <div className="max-h-[290px] space-y-2 overflow-y-auto pr-1">
                  {items.map((item) => {
                    const isSel = item.id === activeItem?.id;
                    const hasMask = Boolean(masksRef.current[item.id]);
                    return (
                      <div
                        key={item.id}
                        onClick={() => setSelectedId(item.id)}
                        className={`flex cursor-pointer items-center justify-between gap-2 rounded-xl border p-2 transition-colors ${
                          isSel
                            ? 'border-indigo-500 bg-indigo-50/70 dark:border-indigo-500 dark:bg-indigo-950/50'
                            : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          {item.output ? (
                            <img
                              src={item.output.previewUrl}
                              alt={item.file.name}
                              className="h-10 w-10 rounded-lg object-cover"
                            />
                          ) : (
                            <ImageIcon className="h-8 w-8 text-slate-400" />
                          )}
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                              {item.file.name}
                            </p>
                            <p className="font-mono text-[10px] text-slate-500">
                              {item.output
                                ? `${item.output.width}×${item.output.height} · ${formatBytes(
                                    item.output.compressedSize
                                  )}`
                                : formatBytes(item.file.size)}
                              {hasMask ? ' · AI Mask' : ''}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1">
                          {item.output && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                const out = item.output!;
                                const base = item.file.name.replace(/\.[^.]+$/, '');
                                onRequestDownload(
                                  out.blob,
                                  `${base}-studio.${out.ext}`,
                                  `${out.width}×${out.height} · ${formatBytes(out.compressedSize)}`
                                );
                              }}
                              title="Download this photo"
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-indigo-100 hover:text-indigo-700 dark:hover:bg-slate-800"
                            >
                              <Download className="h-3.5 w-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              removeItem(item.id);
                            }}
                            title="Remove"
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODE 2: INTERACTIVE A4 & LAB PRINT SHEET DESIGNER + DIRECT PRINT */}
      {items.length > 0 && workspaceMode === 'print-sheet' && (
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          {/* Left: Sheet Configuration */}
          <div className="space-y-5 rounded-2xl border border-slate-200 bg-slate-50/80 p-4 lg:col-span-5 dark:border-slate-800 dark:bg-slate-950/50">
            <div>
              <label className="block text-xs font-bold text-slate-800 dark:text-slate-200">
                {lang === 'bn' ? 'প্রিন্ট পেপার সাইজ (Paper Format)' : 'Print Paper Size'}
              </label>
              <select
                value={printPaper}
                onChange={(e) => setPrintPaper(e.target.value as PrintPaperId)}
                className="mt-1.5 h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              >
                {(Object.keys(PAPER_DIMENSIONS_MM) as PrintPaperId[]).map((pid) => (
                  <option key={pid} value={pid}>
                    {lang === 'bn'
                      ? PAPER_DIMENSIONS_MM[pid].labelBn
                      : PAPER_DIMENSIONS_MM[pid].labelEn}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-800 dark:text-slate-200">
                {lang === 'bn' ? 'প্রতি ছবির আসল মাপ (mm)' : 'Photo Cut Size on Paper (mm)'}
              </label>
              <select
                value={printPhotoMmId}
                onChange={(e) => setPrintPhotoMmId(e.target.value as PrintPhotoMmId)}
                className="mt-1.5 h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              >
                {(Object.keys(PRINT_PHOTO_PRESETS) as Array<Exclude<PrintPhotoMmId, 'custom_mm'>>).map(
                  (pid) => (
                    <option key={pid} value={pid}>
                      {lang === 'bn'
                        ? PRINT_PHOTO_PRESETS[pid].labelBn
                        : PRINT_PHOTO_PRESETS[pid].labelEn}
                    </option>
                  )
                )}
                <option value="custom_mm">
                  {lang === 'bn' ? 'কাস্টম মিলিমিটার (mm)' : 'Custom Print Dimensions (mm)'}
                </option>
              </select>

              {printPhotoMmId === 'custom_mm' && (
                <div className="mt-2.5 grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                      Width (mm)
                    </label>
                    <input
                      type="number"
                      min={12}
                      max={180}
                      value={customMmW}
                      onChange={(e) => setCustomMmW(Number(e.target.value) || 35)}
                      className="mt-1 h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                      Height (mm)
                    </label>
                    <input
                      type="number"
                      min={12}
                      max={240}
                      value={customMmH}
                      onChange={(e) => setCustomMmH(Number(e.target.value) || 45)}
                      className="mt-1 h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                    />
                  </div>
                </div>
              )}
            </div>

            {readyItems.length > 1 && (
              <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-800 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200">
                <span>
                  {lang === 'bn'
                    ? `সবগুলো ছবি একসাথে A4 পেজে সাজান (${readyItems.length}টি)`
                    : `Mix all ${readyItems.length} uploaded photos on sheet`}
                </span>
                <input
                  type="checkbox"
                  checked={mixBatchOnSheet}
                  onChange={(e) => setMixBatchOnSheet(e.target.checked)}
                  className="h-4 w-4 accent-indigo-600"
                />
              </label>
            )}

            {!mixBatchOnSheet || readyItems.length <= 1 ? (
              <div>
                <div className="flex items-center justify-between text-xs font-bold text-slate-800 dark:text-slate-200">
                  <span>{lang === 'bn' ? 'ছবির কপি সংখ্যা' : 'Number of Copies on Sheet'}</span>
                  <span className="font-mono tabular-nums text-indigo-700 dark:text-indigo-400">
                    {singleCopies} {lang === 'bn' ? 'কপি' : 'copies'}
                  </span>
                </div>
                <div className="mt-2 grid grid-cols-4 gap-1.5">
                  {[4, 6, 8, 12, 16, 20, 24, sheetOutput?.maxCapacity || 30].map((cnt, idx) => (
                    <button
                      key={`${cnt}-${idx}`}
                      type="button"
                      onClick={() => setSingleCopies(cnt)}
                      className={`min-h-[36px] rounded-lg border text-xs font-mono font-semibold transition-colors ${
                        singleCopies === cnt
                          ? 'border-indigo-600 bg-indigo-600 text-white'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                      }`}
                    >
                      {idx === 7 ? `Max (${cnt})` : cnt}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
                  {lang === 'bn' ? 'প্রতি ছবির কপি সংখ্যা নির্ধারণ করুন' : 'Copies per Photo'}
                </p>
                {readyItems.map((it) => (
                  <div
                    key={it.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-2 dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <img
                        src={it.output!.previewUrl}
                        alt={it.file.name}
                        className="h-8 w-8 rounded object-cover"
                      />
                      <span className="truncate text-xs font-medium text-slate-700 dark:text-slate-300">
                        {it.file.name}
                      </span>
                    </div>
                    <input
                      type="number"
                      min={0}
                      max={40}
                      value={copiesPerItem[it.id] ?? 6}
                      onChange={(e) =>
                        setCopiesPerItem((prev) => ({
                          ...prev,
                          [it.id]: Math.max(0, Number(e.target.value) || 0),
                        }))
                      }
                      className="h-8 w-16 rounded-lg border border-slate-300 bg-slate-50 px-2 text-center font-mono text-xs font-bold text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                  </div>
                ))}
              </div>
            )}

            {/* Spacing, Margin & Guides */}
            <div className="grid grid-cols-2 gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
              <div>
                <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
                  <span>{lang === 'bn' ? 'মাঝের ফাঁকা (Gap)' : 'Spacing Gap'}</span>
                  <span className="font-mono tabular-nums">{sheetGapMm}mm</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={12}
                  step={1}
                  value={sheetGapMm}
                  onChange={(e) => setSheetGapMm(Number(e.target.value))}
                  className="mt-1.5 w-full accent-indigo-600"
                />
              </div>
              <div>
                <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
                  <span>{lang === 'bn' ? 'পেজ মার্জিন' : 'Sheet Margin'}</span>
                  <span className="font-mono tabular-nums">{sheetMarginMm}mm</span>
                </div>
                <input
                  type="range"
                  min={4}
                  max={20}
                  step={1}
                  value={sheetMarginMm}
                  onChange={(e) => setSheetMarginMm(Number(e.target.value))}
                  className="mt-1.5 w-full accent-indigo-600"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={cutGuides}
                  onChange={(e) => setCutGuides(e.target.checked)}
                  className="h-4 w-4 accent-indigo-600"
                />
                <span>{lang === 'bn' ? 'কাটিং গাইড লাইন' : 'Cut Lines'}</span>
              </label>
              <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={photoBorderOnSheet}
                  onChange={(e) => setPhotoBorderOnSheet(e.target.checked)}
                  className="h-4 w-4 accent-indigo-600"
                />
                <span>{lang === 'bn' ? 'সাদা বর্ডার' : 'White Frame'}</span>
              </label>
            </div>
          </div>

          {/* Right: Real-Time A4 Print Sheet Preview & Direct Print Controls */}
          <div className="space-y-4 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="font-semibold text-slate-700 dark:text-slate-300">
                {sheetOutput ? (
                  <span className="font-mono tabular-nums">
                    {sheetOutput.cols}×{sheetOutput.rows}{' '}
                    {lang === 'bn' ? 'গ্রিড' : 'Grid'} ·{' '}
                    <strong className="text-indigo-700 dark:text-indigo-400">
                      {sheetOutput.placedCount} / {sheetOutput.maxCapacity}{' '}
                      {lang === 'bn' ? 'ছবি সেট হয়েছে' : 'Photos Placed'}
                    </strong>{' '}
                    · 300 DPI
                  </span>
                ) : (
                  <span>{lang === 'bn' ? 'প্রিন্ট শিট তৈরি হচ্ছে...' : 'Building sheet...'}</span>
                )}
              </div>

              <button
                type="button"
                onClick={() => setWorkspaceMode('editor')}
                className="text-xs font-semibold text-indigo-700 hover:underline dark:text-indigo-400"
              >
                ← {lang === 'bn' ? 'এডিটরে ফিরে যান' : 'Back to Photo Editor'}
              </button>
            </div>

            <div className="relative flex min-h-[380px] items-center justify-center rounded-2xl border border-slate-200 bg-slate-100 p-4 dark:border-slate-800 dark:bg-slate-950">
              {sheetOutput ? (
                <img
                  src={sheetOutput.previewUrl}
                  alt="Printable A4 passport sheet preview"
                  className="max-h-[440px] w-auto rounded border border-slate-300 bg-white shadow-md dark:border-slate-700"
                />
              ) : (
                <Loader2 className="h-7 w-7 animate-spin text-indigo-600" />
              )}
              {sheetBusy && (
                <span className="absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-md bg-slate-950/80 px-2.5 py-1 text-[11px] font-semibold text-white">
                  <Loader2 className="h-3 w-3 animate-spin" />
                  <span>{lang === 'bn' ? 'আপডেট হচ্ছে...' : 'Updating...'}</span>
                </span>
              )}
            </div>

            {printFeedback && (
              <p className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs font-medium text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-300">
                {printFeedback}
              </p>
            )}

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <button
                type="button"
                disabled={!sheetOutput || sheetBusy}
                onClick={handleDirectPrintOut}
                className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:from-indigo-700 hover:to-blue-700 disabled:opacity-50"
              >
                <Printer className="h-4 w-4" />
                <span>{lang === 'bn' ? 'সরাসরি প্রিন্ট আউট' : 'Direct Print Out'}</span>
              </button>

              <button
                type="button"
                disabled={!sheetOutput || sheetBusy}
                onClick={handleDownloadSheetPdf}
                className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2 text-xs font-semibold text-indigo-900 hover:bg-indigo-100 disabled:opacity-50 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-200"
              >
                <FileText className="h-4 w-4" />
                <span>{lang === 'bn' ? 'প্রিন্ট PDF সেভ' : 'Save Print PDF'}</span>
              </button>

              <button
                type="button"
                disabled={!sheetOutput || sheetBusy}
                onClick={handleDownloadSheetJpg}
                className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:hover:bg-slate-800"
              >
                <Download className="h-4 w-4" />
                <span>{lang === 'bn' ? '300 DPI JPG সেভ' : 'Save 300 DPI JPG'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
