import React, { useEffect, useState } from 'react';
import {
  Download,
  FlipHorizontal,
  Image as ImageIcon,
  Loader2,
  RotateCw,
  SlidersHorizontal,
  Trash2,
  Upload,
} from 'lucide-react';
import type { Language } from '../../types';
import { formatBytes, processImageFile, type ProcessedImageOutput } from '../../utils/browserMedia';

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

type SizePresetId =
  | 'original'
  | 'job_300'
  | 'sig_300_80'
  | 'passport_eu'
  | 'visa_us'
  | 'square_1080'
  | 'custom';

const PRESETS: Record<
  Exclude<SizePresetId, 'custom'>,
  { labelEn: string; labelBn: string; w?: number; h?: number }
> = {
  original: { labelEn: 'Original Dimensions', labelBn: 'আসল মাপ (Original)' },
  job_300: { labelEn: '300×300 px (Job / BD Govt Photo)', labelBn: '300×300 px (চাকরি/সরকারি ছবি)', w: 300, h: 300 },
  sig_300_80: { labelEn: '300×80 px (Signature)', labelBn: '300×80 px (স্বাক্ষর/সিগনেচার)', w: 300, h: 80 },
  passport_eu: { labelEn: '413×531 px (Passport 35×45mm)', labelBn: '413×531 px (পাসপোর্ট সাইজ)', w: 413, h: 531 },
  visa_us: { labelEn: '600×600 px (US Visa 2×2")', labelBn: '600×600 px (ভিসা ২×২ ইঞ্চি)', w: 600, h: 600 },
  square_1080: { labelEn: '1080×1080 px (Social Square)', labelBn: '1080×1080 px (সোশ্যাল মিডিয়া)', w: 1080, h: 1080 },
};

export const ImageCompressorTool: React.FC<ImageCompressorToolProps> = ({
  lang,
  onRequestDownload,
}) => {
  const [items, setItems] = useState<BatchItem[]>([]);
  const [format, setFormat] = useState<'image/jpeg' | 'image/webp' | 'image/png'>('image/jpeg');
  const [quality, setQuality] = useState<number>(82);
  const [preset, setPreset] = useState<SizePresetId>('original');
  const [customW, setCustomW] = useState<string>('800');
  const [customH, setCustomH] = useState<string>('600');
  const [targetKb, setTargetKb] = useState<string>('');

  // Advanced editor controls
  const [rotateDeg, setRotateDeg] = useState<0 | 90 | 180 | 270>(0);
  const [flipH, setFlipH] = useState(false);
  const [grayscale, setGrayscale] = useState(false);
  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [showFilters, setShowFilters] = useState(false);
  const [processing, setProcessing] = useState(false);

  useEffect(() => {
    return () => {
      items.forEach((it) => {
        if (it.output?.previewUrl) URL.revokeObjectURL(it.output.previewUrl);
      });
    };
  }, []);

  const runCompression = async (
    targetItems: BatchItem[],
    overrides?: Partial<{
      format: 'image/jpeg' | 'image/webp' | 'image/png';
      quality: number;
      preset: SizePresetId;
      targetKb: string;
      customW: string;
      customH: string;
      rotateDeg: 0 | 90 | 180 | 270;
      flipH: boolean;
      grayscale: boolean;
      brightness: number;
      contrast: number;
    }>
  ) => {
    if (targetItems.length === 0) return;
    setProcessing(true);

    const cfg = {
      format: overrides?.format ?? format,
      quality: overrides?.quality ?? quality,
      preset: overrides?.preset ?? preset,
      targetKb: overrides?.targetKb ?? targetKb,
      customW: overrides?.customW ?? customW,
      customH: overrides?.customH ?? customH,
      rotateDeg: overrides?.rotateDeg ?? rotateDeg,
      flipH: overrides?.flipH ?? flipH,
      grayscale: overrides?.grayscale ?? grayscale,
      brightness: overrides?.brightness ?? brightness,
      contrast: overrides?.contrast ?? contrast,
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
      if (item.output?.previewUrl) {
        URL.revokeObjectURL(item.output.previewUrl);
      }
      try {
        const output = await processImageFile(item.file, {
          format: cfg.format,
          quality: cfg.quality / 100,
          targetWidth,
          targetHeight,
          targetMaxKb: maxKbNum,
          rotateDeg: cfg.rotateDeg,
          flipH: cfg.flipH,
          brightness: cfg.brightness,
          contrast: cfg.contrast,
          grayscale: cfg.grayscale,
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
    setProcessing(false);
  };

  const handleFilesSelected = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const valid = Array.from(files).filter((f) => f.type.startsWith('image/'));
    if (valid.length === 0) return;
    const newItems: BatchItem[] = valid.slice(0, 15).map((file, idx) => ({
      id: `${Date.now()}-${idx}-${file.name}`,
      file,
    }));
    runCompression(newItems);
  };

  const clearAll = () => {
    items.forEach((it) => {
      if (it.output?.previewUrl) URL.revokeObjectURL(it.output.previewUrl);
    });
    setItems([]);
  };

  const totalOriginal = items.reduce((sum, i) => sum + i.file.size, 0);
  const totalCompressed = items.reduce((sum, i) => sum + (i.output?.compressedSize || i.file.size), 0);
  const savedPct =
    totalOriginal > 0 ? Math.max(0, Math.round(((totalOriginal - totalCompressed) / totalOriginal) * 100)) : 0;

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200 pb-5 dark:border-slate-800">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
              {lang === 'bn'
                ? 'অ্যাডভান্সড ইমেজ এডিটর, KB কম্প্রেসর ও পাসপোর্ট স্টুডিও'
                : 'Advanced Image Studio, KB Compressor & Official Resizer'}
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              {lang === 'bn'
                ? 'ছবি রিসাইজ, নির্দিষ্ট KB লিমিট সেট, রোটেট, ফ্লিপ, ব্রাইটনেস-কনট্রাস্ট টিউন, সাদা-কালো স্ক্যান এবং JPG/PNG/WebP রূপান্তর—সব একসাথে ব্রাউজারেই।'
                : 'Resize to exact passport/job pixels, target max KB size, rotate, flip, adjust brightness & contrast, apply B&W document scan filters, and batch convert formats.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowFilters((v) => !v)}
            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              showFilters
                ? 'border-blue-700 bg-blue-50 text-blue-800 dark:border-blue-500 dark:bg-blue-950/60 dark:text-blue-300'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>{lang === 'bn' ? 'এডিট ও ফিল্টার' : 'Edit & Filters'}</span>
          </button>
        </div>
      </div>

      {/* Primary Settings Grid */}
      <div className="grid grid-cols-1 gap-4 rounded-xl border border-slate-200 bg-slate-50/80 p-4 sm:grid-cols-2 lg:grid-cols-4 dark:border-slate-800 dark:bg-slate-950/60">
        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
            {lang === 'bn' ? 'আউটপুট ফরম্যাট' : 'Output Format'}
          </label>
          <select
            value={format}
            onChange={(e) => {
              const next = e.target.value as 'image/jpeg' | 'image/webp' | 'image/png';
              setFormat(next);
              runCompression(items, { format: next });
            }}
            className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          >
            <option value="image/jpeg">JPG / JPEG</option>
            <option value="image/webp">WebP (Smallest Size)</option>
            <option value="image/png">PNG (Lossless)</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
            {lang === 'bn' ? 'ছবির মাপ (Preset)' : 'Dimension Preset'}
          </label>
          <select
            value={preset}
            onChange={(e) => {
              const next = e.target.value as SizePresetId;
              setPreset(next);
              runCompression(items, { preset: next });
            }}
            className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          >
            {(Object.keys(PRESETS) as Array<Exclude<SizePresetId, 'custom'>>).map((k) => (
              <option key={k} value={k}>
                {lang === 'bn' ? PRESETS[k].labelBn : PRESETS[k].labelEn}
              </option>
            ))}
            <option value="custom">
              {lang === 'bn' ? 'কাস্টম সাইজ (Width × Height)' : 'Custom Dimensions (px)'}
            </option>
          </select>
        </div>

        <div>
          <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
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
            onTouchEnd={() => runCompression(items, { quality })}
            className="mt-3 w-full accent-blue-700"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
            {lang === 'bn' ? 'সর্বোচ্চ সাইজ (KB - ঐচ্ছিক)' : 'Max Target Size (KB)'}
          </label>
          <div className="mt-1.5 flex gap-2">
            <input
              type="number"
              min={10}
              max={5000}
              placeholder="e.g. 100"
              value={targetKb}
              onChange={(e) => setTargetKb(e.target.value)}
              className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            />
            {items.length > 0 && (
              <button
                type="button"
                onClick={() => runCompression(items, { targetKb })}
                className="h-10 shrink-0 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-blue-600"
              >
                {lang === 'bn' ? 'প্রয়োগ' : 'Apply'}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Advanced Transform & Filter Panel */}
      {showFilters && (
        <div className="grid grid-cols-1 gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-2 lg:grid-cols-4 dark:border-slate-800 dark:bg-slate-950/60">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const next = ((rotateDeg + 90) % 360) as 0 | 90 | 180 | 270;
                setRotateDeg(next);
                runCompression(items, { rotateDeg: next });
              }}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            >
              <RotateCw className="h-3.5 w-3.5" />
              <span>{rotateDeg}°</span>
            </button>
            <button
              type="button"
              onClick={() => {
                const next = !flipH;
                setFlipH(next);
                runCompression(items, { flipH: next });
              }}
              className={`inline-flex h-10 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold ${
                flipH
                  ? 'border-blue-700 bg-blue-50 text-blue-800 dark:bg-blue-950 dark:text-blue-300'
                  : 'border-slate-300 bg-white text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-white'
              }`}
            >
              <FlipHorizontal className="h-3.5 w-3.5" />
              <span>{lang === 'bn' ? 'ফ্লিপ' : 'Flip'}</span>
            </button>
          </div>

          <div>
            <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
              <span>{lang === 'bn' ? 'উজ্জ্বলতা (Brightness)' : 'Brightness'}</span>
              <span className="font-mono tabular-nums">{brightness}%</span>
            </div>
            <input
              type="range"
              min={60}
              max={150}
              value={brightness}
              onChange={(e) => setBrightness(Number(e.target.value))}
              onMouseUp={() => runCompression(items, { brightness })}
              onTouchEnd={() => runCompression(items, { brightness })}
              className="mt-2.5 w-full accent-blue-700"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
              <span>{lang === 'bn' ? 'কনট্রাস্ট (Contrast)' : 'Contrast'}</span>
              <span className="font-mono tabular-nums">{contrast}%</span>
            </div>
            <input
              type="range"
              min={60}
              max={160}
              value={contrast}
              onChange={(e) => setContrast(Number(e.target.value))}
              onMouseUp={() => runCompression(items, { contrast })}
              onTouchEnd={() => runCompression(items, { contrast })}
              className="mt-2.5 w-full accent-blue-700"
            />
          </div>

          <div className="flex items-center justify-between gap-2">
            <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={grayscale}
                onChange={(e) => {
                  const next = e.target.checked;
                  setGrayscale(next);
                  runCompression(items, { grayscale: next });
                }}
                className="h-4 w-4 accent-blue-700"
              />
              <span>{lang === 'bn' ? 'সাদা-কালো স্ক্যান' : 'B&W Scan Filter'}</span>
            </label>
            <button
              type="button"
              onClick={() => {
                setRotateDeg(0);
                setFlipH(false);
                setGrayscale(false);
                setBrightness(100);
                setContrast(100);
                runCompression(items, {
                  rotateDeg: 0,
                  flipH: false,
                  grayscale: false,
                  brightness: 100,
                  contrast: 100,
                });
              }}
              className="text-xs font-semibold text-blue-700 hover:underline dark:text-blue-400"
            >
              {lang === 'bn' ? 'রিসেট' : 'Reset'}
            </button>
          </div>
        </div>
      )}

      {preset === 'custom' && (
        <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-3 dark:border-slate-800 dark:bg-slate-950/60">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              {lang === 'bn' ? 'প্রস্থ (Width px)' : 'Width (px)'}
            </label>
            <input
              type="number"
              min={16}
              max={6000}
              value={customW}
              onChange={(e) => setCustomW(e.target.value)}
              className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              {lang === 'bn' ? 'উচ্চতা (Height px)' : 'Height (px)'}
            </label>
            <input
              type="number"
              min={16}
              max={6000}
              value={customH}
              onChange={(e) => setCustomH(e.target.value)}
              className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            />
          </div>
          <div className="flex items-end">
            <button
              type="button"
              disabled={items.length === 0}
              onClick={() => runCompression(items, { customW, customH })}
              className="h-10 w-full rounded-lg bg-blue-700 px-4 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50 dark:bg-blue-600"
            >
              {lang === 'bn' ? 'কাস্টম মাপ প্রয়োগ করুন' : 'Apply Custom Size'}
            </button>
          </div>
        </div>
      )}

      {/* Upload Zone */}
      <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50/70 px-6 py-9 text-center transition-colors hover:border-blue-600 hover:bg-blue-50/30 dark:border-slate-700 dark:bg-slate-950/50 dark:hover:border-blue-500">
        <Upload className="h-7 w-7 text-blue-700 dark:text-blue-400" />
        <p className="mt-2.5 text-sm font-semibold text-slate-900 dark:text-white">
          {lang === 'bn'
            ? 'ছবি সিলেক্ট করতে এখানে ট্যাপ করুন (একসাথে ১৫টি পর্যন্ত)'
            : 'Tap to choose images (up to 15 JPG, PNG, WebP files)'}
        </p>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          {lang === 'bn'
            ? 'সার্ভারে কোনো ফাইল যায় না—সম্পূর্ণ কাজ আপনার ডিভাইসেই সম্পন্ন হয়'
            : 'Instant private browser processing — files never leave your device'}
        </p>
        <input
          type="file"
          accept="image/*"
          multiple
          onChange={(e) => handleFilesSelected(e.target.files)}
          className="hidden"
        />
      </label>

      {processing && (
        <div className="flex items-center gap-2 text-sm font-medium text-blue-700 dark:text-blue-400">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>{lang === 'bn' ? 'ছবি প্রসেস হচ্ছে...' : 'Optimizing images...'}</span>
        </div>
      )}

      {/* Results List */}
      {items.length > 0 && (
        <div className="space-y-3 border-t border-slate-200 pt-5 dark:border-slate-800">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs font-medium text-slate-600 tabular-nums dark:text-slate-400">
              <span>{items.length} file(s)</span>
              <span aria-hidden="true"> · </span>
              <span className="font-mono">
                {formatBytes(totalOriginal)} → {formatBytes(totalCompressed)}
              </span>
              <span aria-hidden="true"> · </span>
              <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                {savedPct}% smaller
              </span>
            </div>
            <button
              type="button"
              onClick={clearAll}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-red-600 dark:text-slate-400"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>{lang === 'bn' ? 'সব মুছুন' : 'Clear'}</span>
            </button>
          </div>

          <div className="space-y-2.5">
            {items.map((item) => {
              const out = item.output;
              const baseName = item.file.name.replace(/\.[^.]+$/, '');
              return (
                <div
                  key={item.id}
                  className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 dark:bg-slate-950/60"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900">
                      {out ? (
                        <img src={out.previewUrl} alt={item.file.name} className="h-full w-full object-cover" />
                      ) : (
                        <ImageIcon className="h-5 w-5 text-slate-400" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                        {item.file.name}
                      </p>
                      {out ? (
                        <p className="mt-0.5 font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                          {out.width}×{out.height} · {formatBytes(out.originalSize)} →{' '}
                          <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                            {formatBytes(out.compressedSize)}
                          </span>{' '}
                          ({out.ext.toUpperCase()})
                        </p>
                      ) : (
                        <p className="text-xs text-red-600">{item.error}</p>
                      )}
                    </div>
                  </div>

                  {out && (
                    <button
                      type="button"
                      onClick={() =>
                        onRequestDownload(
                          out.blob,
                          `${baseName}-optimized.${out.ext}`,
                          `${baseName}.${out.ext.toUpperCase()} (${formatBytes(out.compressedSize)})`
                        )
                      }
                      className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap dark:bg-blue-600 dark:hover:bg-blue-500"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>{lang === 'bn' ? 'ডাউনলোড' : 'Download'}</span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
