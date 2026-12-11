import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Columns2,
  Download,
  Eye,
  FileText,
  FlipHorizontal,
  Grid,
  Image as ImageIcon,
  Layers,
  Loader2,
  Move,
  Palette,
  Plus,
  Printer,
  RotateCcw,
  RotateCw,
  Scissors,
  SlidersHorizontal,
  Trash2,
  Upload,
  Wand2,
  ZoomIn,
} from 'lucide-react';
import type { Language } from '../../types';
import {
  formatBytes,
  generateCustomPrintSheet,
  generatePrintSheetPdfBlob,
  PAPER_DIMENSIONS_MM,
  processImageFile,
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
type EditorDockTab = 'looks' | 'backdrop' | 'passport';

type SizePresetId =
  | 'original'
  | 'passport_eu'
  | 'stamp_20_25'
  | 'studio_40_50'
  | 'visa_us'
  | 'job_300'
  | 'sig_300_80'
  | 'square_1080'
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
};

type ColorLookId =
  | 'natural'
  | 'studio_glow'
  | 'crisp_id'
  | 'fair_soft'
  | 'warm_film'
  | 'vibrant_pop'
  | 'formal_bw';

interface ColorLookPreset {
  id: ColorLookId;
  labelEn: string;
  labelBn: string;
  swatchClass: string;
  brightness: number;
  contrast: number;
  saturation: number;
  warmth: number;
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
    saturation: 100,
    warmth: 0,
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
    brightness: 107,
    contrast: 106,
    saturation: 108,
    warmth: 7,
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
    saturation: 104,
    warmth: -3,
    skinSmooth: 20,
    sharpen: 40,
    vignette: 0,
    grayscale: false,
  },
  {
    id: 'fair_soft',
    labelEn: 'Fair & Soft',
    labelBn: 'উজ্জ্বল ও মসৃণ',
    swatchClass: 'from-rose-100 via-pink-200 to-amber-100',
    brightness: 112,
    contrast: 103,
    saturation: 102,
    warmth: 5,
    skinSmooth: 58,
    sharpen: 15,
    vignette: 6,
    grayscale: false,
  },
  {
    id: 'warm_film',
    labelEn: 'Warm Portrait',
    labelBn: 'সোনালী পোর্ট্রেট',
    swatchClass: 'from-amber-300 to-orange-400',
    brightness: 104,
    contrast: 109,
    saturation: 114,
    warmth: 18,
    skinSmooth: 28,
    sharpen: 18,
    vignette: 14,
    grayscale: false,
  },
  {
    id: 'vibrant_pop',
    labelEn: 'Vibrant Pop',
    labelBn: 'উজ্জ্বল কালার',
    swatchClass: 'from-emerald-300 via-cyan-300 to-blue-400',
    brightness: 103,
    contrast: 115,
    saturation: 132,
    warmth: 3,
    skinSmooth: 12,
    sharpen: 32,
    vignette: 0,
    grayscale: false,
  },
  {
    id: 'formal_bw',
    labelEn: 'Classic B&W',
    labelBn: 'সাদা-কালো প্রো',
    swatchClass: 'from-slate-500 to-slate-900',
    brightness: 104,
    contrast: 118,
    saturation: 100,
    warmth: 0,
    skinSmooth: 22,
    sharpen: 30,
    vignette: 12,
    grayscale: true,
  },
];

const BACKDROP_SWATCHES: Array<{
  hex: string | null;
  labelEn: string;
  labelBn: string;
}> = [
  { hex: null, labelEn: 'Keep Original', labelBn: 'আসল রাখুন' },
  { hex: '#2563EB', labelEn: 'Passport Blue', labelBn: 'পাসপোর্ট নীল' },
  { hex: '#BAE6FD', labelEn: 'Sky Studio', labelBn: 'হালকা আকাশী' },
  { hex: '#FFFFFF', labelEn: 'Pure White', labelBn: 'ধবধবে সাদা' },
  { hex: '#E2E8F0', labelEn: 'Soft Gray', labelBn: 'হালকা ধূসর' },
  { hex: '#DC2626', labelEn: 'Official Red', labelBn: 'অফিসিয়াল লাল' },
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

export const ImageCompressorTool: React.FC<ImageCompressorToolProps> = ({
  lang,
  onRequestDownload,
}) => {
  const [workspaceMode, setWorkspaceMode] = useState<StudioWorkspaceMode>('editor');
  const [dockTab, setDockTab] = useState<EditorDockTab>('looks');

  const [items, setItems] = useState<BatchItem[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [splitCompare, setSplitCompare] = useState<boolean>(true);
  const [splitPos, setSplitPos] = useState<number>(50);
  const [showHeadGuide, setShowHeadGuide] = useState<boolean>(true);
  const [checkerBg, setCheckerBg] = useState<boolean>(false);

  // Format & Size controls
  const [format, setFormat] = useState<'image/jpeg' | 'image/webp' | 'image/png'>('image/jpeg');
  const [quality, setQuality] = useState<number>(88);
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

  // Beauty, Color Grading & Borders
  const [activeLook, setActiveLook] = useState<ColorLookId>('natural');
  const [grayscale, setGrayscale] = useState<boolean>(false);
  const [brightness, setBrightness] = useState<number>(100);
  const [contrast, setContrast] = useState<number>(100);
  const [saturation, setSaturation] = useState<number>(100);
  const [warmth, setWarmth] = useState<number>(0);
  const [skinSmooth, setSkinSmooth] = useState<number>(0);
  const [sharpen, setSharpen] = useState<number>(0);
  const [vignette, setVignette] = useState<number>(0);
  const [borderPx, setBorderPx] = useState<number>(0);
  const [borderColor, setBorderColor] = useState<string>('#ffffff');

  // Backdrop replacement controls
  const [bgColor, setBgColor] = useState<string | null>(null);
  const [bgTolerance, setBgTolerance] = useState<number>(36);
  const [bgFeather, setBgFeather] = useState<number>(12);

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

  type ConfigOverrides = Partial<{
    format: 'image/jpeg' | 'image/webp' | 'image/png';
    quality: number;
    preset: SizePresetId;
    fitMode: 'cover' | 'contain';
    targetKb: string;
    customW: string;
    customH: string;
    rotateDeg: 0 | 90 | 180 | 270;
    fineAngle: number;
    zoom: number;
    panX: number;
    panY: number;
    flipH: boolean;
    grayscale: boolean;
    brightness: number;
    contrast: number;
    saturation: number;
    warmth: number;
    skinSmooth: number;
    sharpen: number;
    vignette: number;
    bgColor: string | null;
    bgTolerance: number;
    bgFeather: number;
    borderPx: number;
    borderColor: string;
  }>;

  const runCompression = useCallback(
    async (targetItems: BatchItem[], overrides?: ConfigOverrides) => {
      if (targetItems.length === 0) return;
      setProcessing(true);

      const cfg = {
        format: overrides?.format ?? format,
        quality: overrides?.quality ?? quality,
        preset: overrides?.preset ?? preset,
        fitMode: overrides?.fitMode ?? fitMode,
        targetKb: overrides?.targetKb ?? targetKb,
        customW: overrides?.customW ?? customW,
        customH: overrides?.customH ?? customH,
        rotateDeg: overrides?.rotateDeg ?? rotateDeg,
        fineAngle: overrides?.fineAngle ?? fineAngle,
        zoom: overrides?.zoom ?? zoom,
        panX: overrides?.panX ?? panX,
        panY: overrides?.panY ?? panY,
        flipH: overrides?.flipH ?? flipH,
        grayscale: overrides?.grayscale ?? grayscale,
        brightness: overrides?.brightness ?? brightness,
        contrast: overrides?.contrast ?? contrast,
        saturation: overrides?.saturation ?? saturation,
        warmth: overrides?.warmth ?? warmth,
        skinSmooth: overrides?.skinSmooth ?? skinSmooth,
        sharpen: overrides?.sharpen ?? sharpen,
        vignette: overrides?.vignette ?? vignette,
        bgColor: overrides && 'bgColor' in overrides ? overrides.bgColor : bgColor,
        bgTolerance: overrides?.bgTolerance ?? bgTolerance,
        bgFeather: overrides?.bgFeather ?? bgFeather,
        borderPx: overrides?.borderPx ?? borderPx,
        borderColor: overrides?.borderColor ?? borderColor,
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
            brightness: cfg.brightness,
            contrast: cfg.contrast,
            saturation: cfg.saturation,
            warmth: cfg.warmth,
            skinSmooth: cfg.skinSmooth,
            sharpen: cfg.sharpen,
            vignette: cfg.vignette,
            grayscale: cfg.grayscale,
            bgColor: cfg.bgColor,
            bgTolerance: cfg.bgTolerance,
            bgFeather: cfg.bgFeather,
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
    [
      bgColor,
      bgFeather,
      bgTolerance,
      borderColor,
      borderPx,
      brightness,
      contrast,
      customH,
      customW,
      fineAngle,
      fitMode,
      flipH,
      format,
      grayscale,
      panX,
      panY,
      preset,
      quality,
      rotateDeg,
      saturation,
      selectedId,
      sharpen,
      skinSmooth,
      targetKb,
      vignette,
      warmth,
      zoom,
    ]
  );

  const scheduleReprocess = (overrides: ConfigOverrides) => {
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
    if (!append) setSelectedId(added[0].id);
    else if (!selectedId) setSelectedId(added[0].id);

    setCopiesPerItem((prev) => {
      const next = { ...prev };
      added.forEach((a) => {
        if (!next[a.id]) next[a.id] = 6;
      });
      return next;
    });

    runCompression(nextList);
  };

  const removeItem = (id: string) => {
    const target = items.find((i) => i.id === id);
    if (target?.output?.previewUrl) URL.revokeObjectURL(target.output.previewUrl);
    if (target?.output?.originalUrl) URL.revokeObjectURL(target.output.originalUrl);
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
    setItems([]);
    setSelectedId(null);
    setSheetOutput(null);
  };

  const applyColorLook = (look: ColorLookPreset) => {
    setActiveLook(look.id);
    setBrightness(look.brightness);
    setContrast(look.contrast);
    setSaturation(look.saturation);
    setWarmth(look.warmth);
    setSkinSmooth(look.skinSmooth);
    setSharpen(look.sharpen);
    setVignette(look.vignette);
    setGrayscale(look.grayscale);
    runCompression(items, {
      brightness: look.brightness,
      contrast: look.contrast,
      saturation: look.saturation,
      warmth: look.warmth,
      skinSmooth: look.skinSmooth,
      sharpen: look.sharpen,
      vignette: look.vignette,
      grayscale: look.grayscale,
    });
  };

  const resetAllEdits = () => {
    setActiveLook('natural');
    setRotateDeg(0);
    setFineAngle(0);
    setZoom(1);
    setPanX(0);
    setPanY(0);
    setFlipH(false);
    setGrayscale(false);
    setBrightness(100);
    setContrast(100);
    setSaturation(100);
    setWarmth(0);
    setSkinSmooth(0);
    setSharpen(0);
    setVignette(0);
    setBorderPx(0);
    setBgColor(null);
    runCompression(items, {
      rotateDeg: 0,
      fineAngle: 0,
      zoom: 1,
      panX: 0,
      panY: 0,
      flipH: false,
      grayscale: false,
      brightness: 100,
      contrast: 100,
      saturation: 100,
      warmth: 0,
      skinSmooth: 0,
      sharpen: 0,
      vignette: 0,
      borderPx: 0,
      bgColor: null,
    });
  };

  const activeItem = items.find((i) => i.id === selectedId) || items[0] || null;
  const readyItems = useMemo(() => items.filter((i) => Boolean(i.output)), [items]);

  // Sync print photo physical size preset when passport dimension changes
  const handleSelectDimensionPreset = (next: SizePresetId) => {
    setPreset(next);
    if (next === 'passport_eu') setPrintPhotoMmId('passport_35_45');
    else if (next === 'stamp_20_25') setPrintPhotoMmId('stamp_20_25');
    else if (next === 'studio_40_50') setPrintPhotoMmId('studio_40_50');
    else if (next === 'visa_us') setPrintPhotoMmId('visa_51_51');
    runCompression(items, { preset: next });
  };

  // Auto-build Live A4 / Lab Print Sheet Preview whenever Print Sheet settings or edited photos update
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
          : 'Direct print blocked by browser frame; use Save Print PDF below to print cleanly.'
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
            : 'Use Save Print PDF if your browser blocks direct print dialogs.'
        );
      }
      window.setTimeout(() => {
        if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
      }, 2500);
    };

    const imgEl = doc.getElementById('sheet-img') as HTMLImageElement | null;
    if (imgEl && !imgEl.complete) {
      imgEl.onload = triggerPrint;
    } else {
      window.setTimeout(triggerPrint, 120);
    }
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

  const totalOriginal = items.reduce((sum, i) => sum + i.file.size, 0);
  const totalCompressed = items.reduce(
    (sum, i) => sum + (i.output?.compressedSize || i.file.size),
    0
  );
  const savedPct =
    totalOriginal > 0
      ? Math.max(0, Math.round(((totalOriginal - totalCompressed) / totalOriginal) * 100))
      : 0;

  return (
    <div className="space-y-6">
      {/* Studio Header + Primary Workspace Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5 dark:border-slate-800">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
            {lang === 'bn'
              ? 'প্রো ফটো রিটাচ, পাসপোর্ট ও A4 প্রিন্ট স্টুডিও'
              : 'Pro Photo Retouch, Passport & A4 Print Studio'}
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {lang === 'bn'
              ? 'ছবি সুন্দর ও কালারিং করুন, পাসপোর্ট ব্যাকগ্রাউন্ড বদলান, মাপ ঠিক করে A4 পেজে সাজান ও সরাসরি প্রিন্ট করুন।'
              : 'Retouch portraits, grade colors, swap studio backdrops, size passport IDs, arrange on A4 & print directly.'}
          </p>
        </div>

        {/* 2 Primary Studio Views */}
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
            <span>{lang === 'bn' ? '১. ফটো এডিট ও পাসপোর্ট' : '1. Edit & Passport'}</span>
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
            <span>{lang === 'bn' ? '২. A4 পেজ সাজানো ও প্রিন্ট' : '2. A4 Layout & Print'}</span>
          </button>
        </div>
      </div>

      {/* Empty Upload Zone (when no photos loaded yet) */}
      {items.length === 0 && (
        <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-indigo-200 bg-indigo-50/30 px-6 py-12 text-center transition-colors hover:border-indigo-500 hover:bg-indigo-50/60 dark:border-slate-700 dark:bg-slate-950/50 dark:hover:border-indigo-500">
          <Upload className="h-9 w-9 text-indigo-600 dark:text-indigo-400" />
          <p className="mt-3 text-base font-bold text-slate-900 dark:text-white">
            {lang === 'bn'
              ? 'এডিট ও পাসপোর্ট বানাতে ছবি নির্বাচন করুন'
              : 'Select photo(s) to edit, retouch, or prepare A4 passport sheet'}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {lang === 'bn'
              ? 'JPG, PNG বা WebP (একসাথে ১৫টি পর্যন্ত) · সম্পূর্ণ কাজ আপনার ডিভাইসেই সম্পন্ন হয়'
              : 'Supports JPG, PNG, WebP (up to 15 photos) · 100% private local studio engine'}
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

      {/* Loaded Batch Switcher Strip */}
      {items.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/80 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-950/60">
          <div className="flex flex-wrap items-center gap-2">
            {items.map((item) => {
              const isSel = item.id === activeItem?.id;
              return (
                <div
                  key={item.id}
                  onClick={() => setSelectedId(item.id)}
                  className={`group relative flex cursor-pointer items-center gap-2 rounded-lg border px-2 py-1.5 text-xs font-medium transition-colors ${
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
                  <span className="max-w-[100px] truncate">{item.file.name}</span>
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

            <label className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg border border-dashed border-indigo-300 bg-indigo-50/60 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 dark:border-indigo-800 dark:bg-indigo-950/40 dark:text-indigo-300">
              <Plus className="h-3.5 w-3.5" />
              <span>{lang === 'bn' ? 'আরও ছবি যোগ' : 'Add Photo'}</span>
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

      {/* MODE 1: PRO EDITOR, RETOUCH & PASSPORT RESIZER */}
      {items.length > 0 && workspaceMode === 'editor' && (
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          {/* Left: Live Interactive Canvas & Framing Inspector */}
          <div className="space-y-4 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setSplitCompare((s) => !s)}
                  className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors ${
                    splitCompare
                      ? 'border-indigo-500 bg-indigo-50 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300'
                      : 'border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                  }`}
                >
                  <Columns2 className="h-3.5 w-3.5" />
                  <span>{lang === 'bn' ? 'Before / After তুলনা' : 'Before / After'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowHeadGuide((g) => !g)}
                  className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors ${
                    showHeadGuide
                      ? 'border-indigo-500 bg-indigo-50 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300'
                      : 'border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                  }`}
                >
                  <Eye className="h-3.5 w-3.5" />
                  <span>{lang === 'bn' ? 'পাসপোর্ট গাইড' : 'Face Guide'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCheckerBg((c) => !c)}
                  className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors ${
                    checkerBg
                      ? 'border-indigo-500 bg-indigo-50 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300'
                      : 'border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                  }`}
                >
                  <Grid className="h-3.5 w-3.5" />
                  <span>{lang === 'bn' ? 'গ্রিড' : 'Grid'}</span>
                </button>
              </div>

              <button
                type="button"
                onClick={resetAllEdits}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>{lang === 'bn' ? 'রিসেট এডিট' : 'Reset All'}</span>
              </button>
            </div>

            {/* Interactive Canvas Viewport */}
            <div
              onPointerDown={(e) => {
                dragStateRef.current = {
                  dragging: true,
                  startX: e.clientX,
                  startY: e.clientY,
                  initPanX: panX,
                  initPanY: panY,
                };
              }}
              onPointerMove={(e) => {
                if (!dragStateRef.current.dragging) return;
                const dx = e.clientX - dragStateRef.current.startX;
                const dy = e.clientY - dragStateRef.current.startY;
                const nextX = Math.max(
                  -100,
                  Math.min(100, Math.round(dragStateRef.current.initPanX + dx * 0.45))
                );
                const nextY = Math.max(
                  -100,
                  Math.min(100, Math.round(dragStateRef.current.initPanY + dy * 0.45))
                );
                setPanX(nextX);
                setPanY(nextY);
              }}
              onPointerUp={() => {
                if (dragStateRef.current.dragging) {
                  dragStateRef.current.dragging = false;
                  runCompression(items, { panX, panY });
                }
              }}
              onPointerLeave={() => {
                if (dragStateRef.current.dragging) {
                  dragStateRef.current.dragging = false;
                  runCompression(items, { panX, panY });
                }
              }}
              className={`relative h-[340px] w-full cursor-grab select-none overflow-hidden rounded-2xl border border-slate-200 active:cursor-grabbing sm:h-[400px] dark:border-slate-800 ${
                checkerBg
                  ? 'bg-[radial-gradient(#cbd5e1_1px,transparent_1px)] [background-size:14px_14px] bg-white dark:bg-slate-900'
                  : 'bg-slate-100 dark:bg-slate-950'
              }`}
            >
              {activeItem?.output && (
                <>
                  <img
                    src={activeItem.output.previewUrl}
                    alt="Edited studio preview"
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
                      className="pointer-events-none absolute inset-y-0 w-0.5 bg-indigo-600 shadow-sm"
                      style={{ left: `${splitPos}%` }}
                    />
                  )}

                  {/* Non-exported Passport Face Alignment Overlay */}
                  {showHeadGuide && preset !== 'original' && preset !== 'sig_300_80' && (
                    <svg
                      viewBox="0 0 200 240"
                      className="pointer-events-none absolute inset-0 m-auto h-[82%] w-auto opacity-65"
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
                  </span>
                  <span className="pointer-events-none absolute right-3 top-3 rounded-md bg-indigo-600/90 px-2 py-0.5 font-mono text-[10px] font-semibold text-white">
                    {activeItem.output.width}×{activeItem.output.height} ·{' '}
                    {formatBytes(activeItem.output.compressedSize)}
                  </span>

                  {processing && (
                    <span className="pointer-events-none absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-md bg-slate-950/80 px-2.5 py-1 text-[11px] font-semibold text-white">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>{lang === 'bn' ? 'প্রসেস হচ্ছে...' : 'Rendering...'}</span>
                    </span>
                  )}
                </>
              )}
            </div>

            {/* Split Slider + Framing Quick Controls */}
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

            {/* Quick Framing Toolbar: Zoom, Straighten, Rotate, Flip, Pan Center */}
            <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 sm:grid-cols-2 dark:border-slate-800 dark:bg-slate-950/60">
              <div>
                <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
                  <span className="inline-flex items-center gap-1">
                    <ZoomIn className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
                    <span>{lang === 'bn' ? 'জুম (Zoom)' : 'Zoom'}</span>
                  </span>
                  <span className="font-mono tabular-nums">{zoom.toFixed(2)}×</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={2.4}
                  step={0.05}
                  value={zoom}
                  onChange={(e) => {
                    const next = Number(e.target.value);
                    setZoom(next);
                    scheduleReprocess({ zoom: next });
                  }}
                  onMouseUp={() => runCompression(items, { zoom })}
                  className="mt-2 w-full accent-indigo-600"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
                  <span className="inline-flex items-center gap-1">
                    <Move className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
                    <span>{lang === 'bn' ? 'সোজা করুন (Angle)' : 'Straighten'}</span>
                  </span>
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
                  onMouseUp={() => runCompression(items, { fineAngle })}
                  className="mt-2 w-full accent-indigo-600"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2 sm:col-span-2">
                <button
                  type="button"
                  onClick={() => {
                    const next = ((rotateDeg + 90) % 360) as 0 | 90 | 180 | 270;
                    setRotateDeg(next);
                    runCompression(items, { rotateDeg: next });
                  }}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                >
                  <RotateCw className="h-3.5 w-3.5" />
                  <span>{lang === 'bn' ? `রোটেট ${rotateDeg}°` : `Rotate ${rotateDeg}°`}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const next = !flipH;
                    setFlipH(next);
                    runCompression(items, { flipH: next });
                  }}
                  className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold ${
                    flipH
                      ? 'border-indigo-500 bg-indigo-50 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300'
                      : 'border-slate-200 bg-white text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-white'
                  }`}
                >
                  <FlipHorizontal className="h-3.5 w-3.5" />
                  <span>{lang === 'bn' ? 'মিরর ফ্লিপ' : 'Flip H'}</span>
                </button>
                {(panX !== 0 || panY !== 0 || zoom !== 1 || fineAngle !== 0) && (
                  <button
                    type="button"
                    onClick={() => {
                      setZoom(1);
                      setPanX(0);
                      setPanY(0);
                      setFineAngle(0);
                      runCompression(items, { zoom: 1, panX: 0, panY: 0, fineAngle: 0 });
                    }}
                    className="inline-flex min-h-[38px] items-center rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-indigo-700 hover:bg-indigo-50 dark:border-slate-700 dark:bg-slate-900 dark:text-indigo-300"
                  >
                    {lang === 'bn' ? 'ফ্রেম সেন্টার' : 'Center Frame'}
                  </button>
                )}
                <span className="ml-auto hidden text-[11px] text-slate-500 sm:inline">
                  {lang === 'bn' ? 'ছবি টেনে অবস্থান ঠিক করুন' : 'Drag preview to pan crop'}
                </span>
              </div>
            </div>

            {/* Primary Actions Below Canvas */}
            {activeItem?.output && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => {
                    const out = activeItem.output!;
                    const baseName = activeItem.file.name.replace(/\.[^.]+$/, '');
                    onRequestDownload(
                      out.blob,
                      `${baseName}-studio.${out.ext}`,
                      `${baseName}.${out.ext.toUpperCase()} (${formatBytes(out.compressedSize)})`
                    );
                  }}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:from-indigo-700 hover:to-blue-700"
                >
                  <Download className="h-4 w-4" />
                  <span>
                    {lang === 'bn'
                      ? `ছবি সেভ (${activeItem.output.ext.toUpperCase()})`
                      : `Download Photo (${activeItem.output.ext.toUpperCase()})`}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setWorkspaceMode('print-sheet')}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2 text-xs font-semibold text-indigo-800 hover:bg-indigo-100 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300"
                >
                  <Printer className="h-4 w-4" />
                  <span>
                    {lang === 'bn'
                      ? 'A4 পেজে সাজান ও প্রিন্ট করুন →'
                      : 'Arrange on A4 & Print →'}
                  </span>
                </button>
              </div>
            )}
          </div>

          {/* Right: 3-Tab Pro Editing Dock */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 lg:col-span-5 dark:border-slate-800 dark:bg-slate-950/50">
            <div className="grid grid-cols-3 gap-1 rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900">
              <button
                type="button"
                onClick={() => setDockTab('looks')}
                className={`inline-flex min-h-[38px] items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-xs font-semibold transition-colors ${
                  dockTab === 'looks'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                <Palette className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{lang === 'bn' ? 'সৌন্দর্য ও রঙ' : 'Color & Glow'}</span>
              </button>
              <button
                type="button"
                onClick={() => setDockTab('backdrop')}
                className={`inline-flex min-h-[38px] items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-xs font-semibold transition-colors ${
                  dockTab === 'backdrop'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                <Layers className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{lang === 'bn' ? 'ব্যাকগ্রাউন্ড' : 'Backdrop'}</span>
              </button>
              <button
                type="button"
                onClick={() => setDockTab('passport')}
                className={`inline-flex min-h-[38px] items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-xs font-semibold transition-colors ${
                  dockTab === 'passport'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                <Scissors className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{lang === 'bn' ? 'মাপ ও KB' : 'Size & KB'}</span>
              </button>
            </div>

            {/* Dock Tab 1: Beauty, Color Grading & Presets */}
            {dockTab === 'looks' && (
              <div className="mt-4 space-y-5">
                <div>
                  <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
                    {lang === 'bn' ? '১-ক্লিক স্টুডিও কালার প্রিসেট' : 'One-Click Studio Looks'}
                  </p>
                  <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {COLOR_LOOKS.map((look) => {
                      const active = activeLook === look.id;
                      return (
                        <button
                          key={look.id}
                          type="button"
                          onClick={() => applyColorLook(look)}
                          className={`flex min-h-[42px] items-center gap-2 rounded-xl border px-2.5 py-1.5 text-left text-xs font-semibold transition-colors ${
                            active
                              ? 'border-indigo-600 bg-indigo-50 text-indigo-900 dark:border-indigo-500 dark:bg-indigo-950/60 dark:text-indigo-200'
                              : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
                          }`}
                        >
                          <span
                            className={`h-4 w-4 shrink-0 rounded-full bg-gradient-to-br ${look.swatchClass} ring-1 ring-black/10`}
                          />
                          <span className="truncate">
                            {lang === 'bn' ? look.labelBn : look.labelEn}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-3 border-t border-slate-200 pt-4 dark:border-slate-800">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-200">
                      <SlidersHorizontal className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
                      <span>
                        {lang === 'bn' ? 'ফাইন কালার ও বিউটি টিউনিং' : 'Fine Portrait & Color Sliders'}
                      </span>
                    </span>
                    <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
                      <input
                        type="checkbox"
                        checked={grayscale}
                        onChange={(e) => {
                          const next = e.target.checked;
                          setGrayscale(next);
                          runCompression(items, { grayscale: next });
                        }}
                        className="h-4 w-4 accent-indigo-600"
                      />
                      <span>B&W</span>
                    </label>
                  </div>

                  {/* Beauty Skin Smooth */}
                  <div>
                    <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
                      <span>{lang === 'bn' ? 'ত্বক মসৃণ (Face Glow / Smooth)' : 'Portrait Skin Smooth'}</span>
                      <span className="font-mono tabular-nums">{skinSmooth}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={skinSmooth}
                      onChange={(e) => {
                        const v = Number(e.target.value);
                        setSkinSmooth(v);
                        scheduleReprocess({ skinSmooth: v });
                      }}
                      onMouseUp={() => runCompression(items, { skinSmooth })}
                      className="mt-1.5 w-full accent-indigo-600"
                    />
                  </div>

                  {/* Brightness & Contrast */}
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
                        <span>{lang === 'bn' ? 'উজ্জ্বলতা' : 'Exposure'}</span>
                        <span className="font-mono tabular-nums">{brightness}%</span>
                      </div>
                      <input
                        type="range"
                        min={60}
                        max={150}
                        value={brightness}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          setBrightness(v);
                          scheduleReprocess({ brightness: v });
                        }}
                        onMouseUp={() => runCompression(items, { brightness })}
                        className="mt-1.5 w-full accent-indigo-600"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
                        <span>{lang === 'bn' ? 'কনট্রাস্ট' : 'Contrast'}</span>
                        <span className="font-mono tabular-nums">{contrast}%</span>
                      </div>
                      <input
                        type="range"
                        min={60}
                        max={160}
                        value={contrast}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          setContrast(v);
                          scheduleReprocess({ contrast: v });
                        }}
                        onMouseUp={() => runCompression(items, { contrast })}
                        className="mt-1.5 w-full accent-indigo-600"
                      />
                    </div>
                  </div>

                  {/* Saturation & Warmth */}
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
                        <span>{lang === 'bn' ? 'রঙের গভীরতা' : 'Saturation'}</span>
                        <span className="font-mono tabular-nums">{saturation}%</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={180}
                        value={saturation}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          setSaturation(v);
                          scheduleReprocess({ saturation: v });
                        }}
                        onMouseUp={() => runCompression(items, { saturation })}
                        className="mt-1.5 w-full accent-indigo-600"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
                        <span>{lang === 'bn' ? 'টোন (Warmth)' : 'Warmth'}</span>
                        <span className="font-mono tabular-nums">
                          {warmth > 0 ? `+${warmth}` : warmth}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={-40}
                        max={40}
                        value={warmth}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          setWarmth(v);
                          scheduleReprocess({ warmth: v });
                        }}
                        onMouseUp={() => runCompression(items, { warmth })}
                        className="mt-1.5 w-full accent-indigo-600"
                      />
                    </div>
                  </div>

                  {/* Clarity Sharpen & Vignette */}
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
                        <span>{lang === 'bn' ? 'স্পষ্টতা (Sharp)' : 'Clarity / Sharp'}</span>
                        <span className="font-mono tabular-nums">{sharpen}%</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={sharpen}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          setSharpen(v);
                          scheduleReprocess({ sharpen: v });
                        }}
                        onMouseUp={() => runCompression(items, { sharpen })}
                        className="mt-1.5 w-full accent-indigo-600"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
                        <span>{lang === 'bn' ? 'ভিন্যেট (Vignette)' : 'Vignette'}</span>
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
                        onMouseUp={() => runCompression(items, { vignette })}
                        className="mt-1.5 w-full accent-indigo-600"
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Dock Tab 2: Smart Studio Backdrop Replacer */}
            {dockTab === 'backdrop' && (
              <div className="mt-4 space-y-4">
                <div>
                  <p className="text-xs font-bold text-slate-900 dark:text-white">
                    {lang === 'bn'
                      ? 'স্টুডিও ব্যাকগ্রাউন্ড পরিবর্তন (অটো এজ ডিটেকশন)'
                      : 'Studio Backdrop Replace (Edge-Aware Matte)'}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                    {lang === 'bn'
                      ? 'সাদামাটা দেয়ালের পেছনে তোলা ছবির ব্যাকগ্রাউন্ড এক ক্লিকে পাসপোর্ট নীল, সাদা বা স্টুডিও রঙে বদলান।'
                      : 'Swap clean indoor wall backdrops into official Passport Blue, White, or custom studio colors.'}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {BACKDROP_SWATCHES.map((sw) => {
                    const active = bgColor === sw.hex;
                    return (
                      <button
                        key={sw.labelEn}
                        type="button"
                        onClick={() => {
                          setBgColor(sw.hex);
                          runCompression(items, { bgColor: sw.hex });
                        }}
                        className={`flex min-h-[44px] items-center gap-2.5 rounded-xl border px-3 py-2 text-left text-xs font-semibold transition-colors ${
                          active
                            ? 'border-indigo-600 bg-indigo-50 text-indigo-900 dark:border-indigo-500 dark:bg-indigo-950/60 dark:text-indigo-200'
                            : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
                        }`}
                      >
                        <span
                          className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-slate-300"
                          style={{
                            backgroundColor: sw.hex ?? 'transparent',
                            backgroundImage: sw.hex
                              ? undefined
                              : 'linear-gradient(135deg, #cbd5e1 25%, transparent 25%, transparent 50%, #cbd5e1 50%, #cbd5e1 75%, transparent 75%)',
                            backgroundSize: '8px 8px',
                          }}
                        >
                          {active && (
                            <Check
                              className={`h-3 w-3 ${
                                sw.hex === '#FFFFFF' || sw.hex === '#E2E8F0' || sw.hex === '#BAE6FD' || !sw.hex
                                  ? 'text-slate-900'
                                  : 'text-white'
                              }`}
                            />
                          )}
                        </span>
                        <span className="truncate">
                          {lang === 'bn' ? sw.labelBn : sw.labelEn}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-2.5 dark:border-slate-800 dark:bg-slate-900">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {lang === 'bn' ? 'কাস্টম ব্যাকগ্রাউন্ড রঙ' : 'Custom Backdrop Color'}
                  </span>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={bgColor || '#2563EB'}
                      onChange={(e) => {
                        setBgColor(e.target.value);
                        scheduleReprocess({ bgColor: e.target.value });
                      }}
                      className="h-9 w-10 cursor-pointer rounded-lg border border-slate-300 bg-white p-0.5"
                    />
                  </div>
                </div>

                {bgColor && (
                  <div className="space-y-3 border-t border-slate-200 pt-3 dark:border-slate-800">
                    <div>
                      <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
                        <span>{lang === 'bn' ? 'ব্যাকগ্রাউন্ড রেঞ্জ (Tolerance)' : 'Color Match Tolerance'}</span>
                        <span className="font-mono tabular-nums">{bgTolerance}</span>
                      </div>
                      <input
                        type="range"
                        min={10}
                        max={85}
                        value={bgTolerance}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          setBgTolerance(v);
                          scheduleReprocess({ bgTolerance: v });
                        }}
                        onMouseUp={() => runCompression(items, { bgTolerance })}
                        className="mt-1.5 w-full accent-indigo-600"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
                        <span>{lang === 'bn' ? 'কিনারার মসৃণতা (Feather)' : 'Edge Softness / Feather'}</span>
                        <span className="font-mono tabular-nums">{bgFeather}</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={30}
                        value={bgFeather}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          setBgFeather(v);
                          scheduleReprocess({ bgFeather: v });
                        }}
                        onMouseUp={() => runCompression(items, { bgFeather })}
                        className="mt-1.5 w-full accent-indigo-600"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Dock Tab 3: Passport Sizes, Borders, Format & KB Target */}
            {dockTab === 'passport' && (
              <div className="mt-4 space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-800 dark:text-slate-200">
                    {lang === 'bn' ? 'পাসপোর্ট / চাকরির মাপ (Preset)' : 'Passport & ID Dimension Preset'}
                  </label>
                  <select
                    value={preset}
                    onChange={(e) => handleSelectDimensionPreset(e.target.value as SizePresetId)}
                    className="mt-1.5 h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  >
                    {(Object.keys(PRESETS) as Array<Exclude<SizePresetId, 'custom'>>).map((k) => (
                      <option key={k} value={k}>
                        {lang === 'bn' ? PRESETS[k].labelBn : PRESETS[k].labelEn}
                      </option>
                    ))}
                    <option value="custom">
                      {lang === 'bn' ? 'কাস্টম মাপ (Width × Height)' : 'Custom Dimensions (px)'}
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
                        onClick={() => runCompression(items, { customW, customH })}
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
                    <div className="mt-1.5 grid h-10 grid-cols-2 rounded-lg border border-slate-300 bg-white p-0.5 dark:border-slate-700 dark:bg-slate-900">
                      <button
                        type="button"
                        onClick={() => {
                          setFitMode('cover');
                          runCompression(items, { fitMode: 'cover' });
                        }}
                        className={`rounded-md text-xs font-semibold ${
                          fitMode === 'cover' ? 'bg-indigo-600 text-white' : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {lang === 'bn' ? 'ক্রপ (Fill)' : 'Cover'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setFitMode('contain');
                          runCompression(items, { fitMode: 'contain' });
                        }}
                        className={`rounded-md text-xs font-semibold ${
                          fitMode === 'contain' ? 'bg-indigo-600 text-white' : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {lang === 'bn' ? 'ফিট' : 'Contain'}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      {lang === 'bn' ? 'ফরম্যাট' : 'Format'}
                    </label>
                    <select
                      value={format}
                      onChange={(e) => {
                        const next = e.target.value as 'image/jpeg' | 'image/webp' | 'image/png';
                        setFormat(next);
                        runCompression(items, { format: next });
                      }}
                      className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                    >
                      <option value="image/jpeg">JPG / JPEG</option>
                      <option value="image/webp">WebP (Small)</option>
                      <option value="image/png">PNG (Lossless)</option>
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
                      onMouseUp={() => runCompression(items, { quality })}
                      className="mt-2.5 w-full accent-indigo-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      {lang === 'bn' ? 'সর্বোচ্চ সাইজ (KB)' : 'Max Target KB'}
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
                        onClick={() => runCompression(items, { targetKb })}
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
                      onMouseUp={() => runCompression(items, { borderPx })}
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
                    {lang === 'bn' ? PAPER_DIMENSIONS_MM[pid].labelBn : PAPER_DIMENSIONS_MM[pid].labelEn}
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

            {/* Copies Control: Single vs Batch Mix */}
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

            {/* 3 Direct Print & Export Actions */}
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
