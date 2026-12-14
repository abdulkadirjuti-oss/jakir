import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  ClipboardPaste,
  Copy,
  Download,
  Eye,
  Loader2,
  Maximize2,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import type { Language } from '../../types';
import { extractYouTubeVideoId } from '../../utils/browserMedia';

interface YoutubeThumbToolProps {
  lang: Language;
  onRequestDownload: (blob: Blob, filename: string, label: string) => void;
}

type VideoAspectKey = '16:9' | '9:16' | '4:3' | '1:1' | '21:9';
type RatioMode = 'auto' | VideoAspectKey;
type CropAnchor = 'center' | 'start' | 'end';

interface AspectSpec {
  key: VideoAspectKey;
  ratio: number;
  labelEn: string;
  labelBn: string;
  cssAspect: string;
  tiers: Array<{ id: string; labelEn: string; labelBn: string; width: number; height: number }>;
}

const ASPECT_SPECS: Record<VideoAspectKey, AspectSpec> = {
  '16:9': {
    key: '16:9',
    ratio: 16 / 9,
    labelEn: '16:9 Widescreen',
    labelBn: '16:9 ওয়াইডস্ক্রিন (Standard)',
    cssAspect: '16 / 9',
    tiers: [
      { id: 'maxhd', labelEn: 'Full HD Cover', labelBn: 'আল্ট্রা HD (16:9)', width: 1280, height: 720 },
      { id: 'hd', labelEn: 'High Resolution', labelBn: 'হাই কোয়ালিটি HD', width: 960, height: 540 },
      { id: 'sd', labelEn: 'Standard Web', labelBn: 'স্ট্যান্ডার্ড (16:9)', width: 640, height: 360 },
      { id: 'compact', labelEn: 'Compact Preview', labelBn: 'ছোট সাইজ (16:9)', width: 320, height: 180 },
    ],
  },
  '9:16': {
    key: '9:16',
    ratio: 9 / 16,
    labelEn: '9:16 Shorts / Vertical',
    labelBn: '9:16 Shorts / ভার্টিক্যাল',
    cssAspect: '9 / 16',
    tiers: [
      { id: 'maxhd', labelEn: 'Shorts HD Portrait', labelBn: 'Shorts HD (9:16)', width: 720, height: 1280 },
      { id: 'hd', labelEn: 'High Portrait', labelBn: 'হাই পোর্ট্রেট (9:16)', width: 540, height: 960 },
      { id: 'sd', labelEn: 'Standard Portrait', labelBn: 'স্ট্যান্ডার্ড (9:16)', width: 405, height: 720 },
      { id: 'compact', labelEn: 'Compact Portrait', labelBn: 'ছোট সাইজ (9:16)', width: 270, height: 480 },
    ],
  },
  '4:3': {
    key: '4:3',
    ratio: 4 / 3,
    labelEn: '4:3 Classic',
    labelBn: '4:3 ক্লাসিক',
    cssAspect: '4 / 3',
    tiers: [
      { id: 'maxhd', labelEn: 'Max 4:3 HD', labelBn: 'আল্ট্রা 4:3 HD', width: 1024, height: 768 },
      { id: 'hd', labelEn: 'High 4:3', labelBn: 'হাই 4:3', width: 800, height: 600 },
      { id: 'sd', labelEn: 'Standard 4:3', labelBn: 'স্ট্যান্ডার্ড 4:3', width: 640, height: 480 },
      { id: 'compact', labelEn: 'Compact 4:3', labelBn: 'ছোট সাইজ 4:3', width: 480, height: 360 },
    ],
  },
  '1:1': {
    key: '1:1',
    ratio: 1,
    labelEn: '1:1 Square',
    labelBn: '1:1 স্কয়ার',
    cssAspect: '1 / 1',
    tiers: [
      { id: 'maxhd', labelEn: 'Square Ultra HD', labelBn: 'স্কয়ার আল্ট্রা HD', width: 1080, height: 1080 },
      { id: 'hd', labelEn: 'Square HD', labelBn: 'স্কয়ার HD', width: 720, height: 720 },
      { id: 'sd', labelEn: 'Square Standard', labelBn: 'স্কয়ার স্ট্যান্ডার্ড', width: 480, height: 480 },
      { id: 'compact', labelEn: 'Square Compact', labelBn: 'স্কয়ার ছোট', width: 320, height: 320 },
    ],
  },
  '21:9': {
    key: '21:9',
    ratio: 21 / 9,
    labelEn: '21:9 Cinema',
    labelBn: '21:9 সিনেমা ওয়াইড',
    cssAspect: '21 / 9',
    tiers: [
      { id: 'maxhd', labelEn: 'Cinema Ultra HD', labelBn: 'সিনেমা আল্ট্রা HD', width: 1280, height: 548 },
      { id: 'hd', labelEn: 'Cinema HD', labelBn: 'সিনেমা HD', width: 960, height: 411 },
      { id: 'sd', labelEn: 'Cinema Standard', labelBn: 'সিনেমা স্ট্যান্ডার্ড', width: 640, height: 274 },
      { id: 'compact', labelEn: 'Cinema Compact', labelBn: 'সিনেমা ছোট', width: 420, height: 180 },
    ],
  },
};

interface ContentRect {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
}

function classifyNumericRatio(r: number): VideoAspectKey {
  if (r <= 0.72) return '9:16';
  if (r <= 1.15) return '1:1';
  if (r <= 1.52) return '4:3';
  if (r >= 2.08) return '21:9';
  return '16:9';
}

function detectActiveBounds(img: HTMLImageElement): {
  bounds: ContentRect;
  pixelRatio: VideoAspectKey | null;
} {
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  const full: ContentRect = { sx: 0, sy: 0, sw: w, sh: h };

  try {
    const sampleW = Math.min(320, w);
    const scale = sampleW / w;
    const sampleH = Math.max(1, Math.round(h * scale));
    const canvas = document.createElement('canvas');
    canvas.width = sampleW;
    canvas.height = sampleH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return { bounds: full, pixelRatio: null };
    ctx.drawImage(img, 0, 0, sampleW, sampleH);
    const data = ctx.getImageData(0, 0, sampleW, sampleH).data;

    const isDarkPixel = (x: number, y: number) => {
      const idx = (y * sampleW + x) * 4;
      return data[idx] < 16 && data[idx + 1] < 16 && data[idx + 2] < 16;
    };

    const isColBlack = (x: number) => {
      for (let y = 4; y < sampleH - 4; y += 3) {
        if (!isDarkPixel(x, y)) return false;
      }
      return true;
    };

    const isRowBlack = (y: number) => {
      for (let x = 4; x < sampleW - 4; x += 3) {
        if (!isDarkPixel(x, y)) return false;
      }
      return true;
    };

    let left = 0;
    while (left < sampleW * 0.4 && isColBlack(left)) left++;
    let right = sampleW - 1;
    while (right > sampleW * 0.6 && isColBlack(right)) right--;

    let top = 0;
    while (top < sampleH * 0.35 && isRowBlack(top)) top++;
    let bottom = sampleH - 1;
    while (bottom > sampleH * 0.65 && isRowBlack(bottom)) bottom--;

    const activeW = right - left + 1;
    const activeH = bottom - top + 1;
    const hasSideBars = left >= sampleW * 0.08 && sampleW - 1 - right >= sampleW * 0.08;
    const hasTopBottomBars = top >= sampleH * 0.06 && sampleH - 1 - bottom >= sampleH * 0.06;

    const cleanLeft = hasSideBars ? Math.round(left / scale) : 0;
    const cleanRight = hasSideBars ? Math.round((right + 1) / scale) : w;
    const cleanTop = hasTopBottomBars ? Math.round(top / scale) : 0;
    const cleanBottom = hasTopBottomBars ? Math.round((bottom + 1) / scale) : h;

    const bounds: ContentRect = {
      sx: cleanLeft,
      sy: cleanTop,
      sw: Math.max(16, cleanRight - cleanLeft),
      sh: Math.max(16, cleanBottom - cleanTop),
    };

    if ((hasSideBars || hasTopBottomBars) && activeW > sampleW * 0.2 && activeH > sampleH * 0.2) {
      return {
        bounds,
        pixelRatio: classifyNumericRatio(bounds.sw / bounds.sh),
      };
    }

    return { bounds: full, pixelRatio: null };
  } catch {
    return { bounds: full, pixelRatio: null };
  }
}

function renderCroppedVariantDataUrl(
  img: HTMLImageElement,
  bounds: ContentRect,
  targetW: number,
  targetH: number,
  mime: string,
  quality: number,
  anchor: CropAnchor,
  boostEnhance: boolean
): Promise<{ dataUrl: string; blob: Blob }> {
  return new Promise((resolve, reject) => {
    const targetRatio = targetW / targetH;
    const srcRatio = bounds.sw / bounds.sh;

    let cropX = bounds.sx;
    let cropY = bounds.sy;
    let cropW = bounds.sw;
    let cropH = bounds.sh;

    if (srcRatio > targetRatio) {
      cropW = bounds.sh * targetRatio;
      const slackX = bounds.sw - cropW;
      cropX = bounds.sx + (anchor === 'start' ? 0 : anchor === 'end' ? slackX : slackX / 2);
    } else if (srcRatio < targetRatio) {
      cropH = bounds.sw / targetRatio;
      const slackY = bounds.sh - cropH;
      cropY = bounds.sy + (anchor === 'start' ? 0 : anchor === 'end' ? slackY : slackY / 2);
    }

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      reject(new Error('Canvas context unavailable'));
      return;
    }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    if (boostEnhance) {
      ctx.filter = 'contrast(108%) saturate(115%) brightness(103%)';
    }
    ctx.drawImage(img, cropX, cropY, cropW, cropH, 0, 0, targetW, targetH);

    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('Export failed'));
          return;
        }
        const reader = new FileReader();
        reader.onload = () => {
          resolve({ dataUrl: String(reader.result || ''), blob });
        };
        reader.onerror = () => resolve({ dataUrl: canvas.toDataURL(mime, quality), blob });
        reader.readAsDataURL(blob);
      },
      mime,
      quality
    );
  });
}

async function loadBestSourceImage(videoId: string): Promise<{
  img: HTMLImageElement;
  sourceUrl: string;
  allUrls: Record<string, string>;
}> {
  const candidates = [
    { key: 'maxhd', url: `https://i.ytimg.com/vi/${videoId}/maxresdefault.jpg` },
    { key: 'hd', url: `https://i.ytimg.com/vi/${videoId}/sddefault.jpg` },
    { key: 'sd', url: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` },
    { key: 'compact', url: `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg` },
  ];

  const allUrls: Record<string, string> = {};
  for (const c of candidates) allUrls[c.key] = c.url;

  for (const cand of candidates) {
    try {
      const res = await fetch(cand.url, { mode: 'cors' });
      if (!res.ok) continue;
      const blob = await res.blob();
      const objUrl = URL.createObjectURL(blob);
      try {
        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
          const el = new Image();
          el.onload = () => resolve(el);
          el.onerror = () => reject(new Error('Decode error'));
          el.src = objUrl;
        });
        if (img.naturalWidth > 160) {
          return { img, sourceUrl: cand.url, allUrls };
        }
        URL.revokeObjectURL(objUrl);
      } catch {
        URL.revokeObjectURL(objUrl);
      }
    } catch {
      // try next resolution
    }
  }

  throw new Error('Could not fetch thumbnails for this YouTube link.');
}

interface RenderedThumbItem {
  id: string;
  label: string;
  width: number;
  height: number;
  previewUrl: string;
  directCdnUrl: string;
  blob: Blob;
}

export const YoutubeThumbTool: React.FC<YoutubeThumbToolProps> = ({ lang, onRequestDownload }) => {
  const [urlInput, setUrlInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [videoMeta, setVideoMeta] = useState<{
    videoId: string;
    title: string;
    author: string;
    detectedRatio: VideoAspectKey;
    detectionNote: string;
    sourceImg: HTMLImageElement;
    contentBounds: ContentRect;
    cdnUrls: Record<string, string>;
  } | null>(null);

  const [ratioMode, setRatioMode] = useState<RatioMode>('auto');
  const [cropAnchor, setCropAnchor] = useState<CropAnchor>('center');
  const [boostEnhance, setBoostEnhance] = useState<boolean>(false);
  const [showSafeZone, setShowSafeZone] = useState<boolean>(false);
  const [downloadFmt, setDownloadFmt] = useState<'jpg' | 'png' | 'webp'>('jpg');
  const [exportQuality, setExportQuality] = useState<number>(94);
  const [renderedThumbs, setRenderedThumbs] = useState<RenderedThumbItem[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const activeRatioKey: VideoAspectKey = useMemo(() => {
    if (ratioMode !== 'auto') return ratioMode;
    return videoMeta?.detectedRatio || '16:9';
  }, [ratioMode, videoMeta]);

  const activeSpec = ASPECT_SPECS[activeRatioKey];

  const handleFetchThumbs = async (raw?: string) => {
    const target = (raw ?? urlInput).trim();
    const videoId = extractYouTubeVideoId(target);
    if (!videoId) {
      setError(
        lang === 'bn'
          ? 'সঠিক YouTube ভিডিও বা Shorts লিঙ্ক পেস্ট করুন।'
          : 'Please enter a valid YouTube video or Shorts URL.'
      );
      return;
    }

    setLoading(true);
    setError(null);
    setRatioMode('auto');

    try {
      const isShortsUrl = /\/shorts\//i.test(target);
      let title = `YouTube Video (${videoId})`;
      let author = 'YouTube';
      let embedRatio: VideoAspectKey | null = isShortsUrl ? '9:16' : null;

      try {
        const res = await fetch(
          `https://noembed.com/embed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${videoId}`)}`
        );
        if (res.ok) {
          const data = (await res.json()) as {
            title?: string;
            author_name?: string;
            width?: number;
            height?: number;
          };
          if (data.title) title = data.title;
          if (data.author_name) author = data.author_name;
          if (!embedRatio && data.width && data.height && data.width > 0 && data.height > 0) {
            embedRatio = classifyNumericRatio(data.width / data.height);
          }
        }
      } catch {
        // continue with image inspection
      }

      const { img, allUrls } = await loadBestSourceImage(videoId);
      const { bounds, pixelRatio } = detectActiveBounds(img);

      let detectedRatio: VideoAspectKey = '16:9';
      let detectionNote = lang === 'bn' ? 'স্বয়ংক্রিয় 16:9 শনাক্ত' : 'Auto-detected 16:9';

      if (isShortsUrl) {
        detectedRatio = '9:16';
        detectionNote =
          lang === 'bn' ? 'Shorts লিঙ্ক থেকে 9:16 শনাক্ত' : 'Detected 9:16 from Shorts URL';
      } else if (pixelRatio && pixelRatio !== '16:9') {
        detectedRatio = pixelRatio;
        detectionNote =
          lang === 'bn'
            ? `ভিডিওর কালো বর্ডার বাদ দিয়ে ${pixelRatio} শনাক্ত`
            : `Detected ${pixelRatio} from active video frame`;
      } else if (embedRatio) {
        detectedRatio = embedRatio;
        detectionNote =
          lang === 'bn'
            ? `ভিডিও মেটাডেটা থেকে ${embedRatio} শনাক্ত`
            : `Detected ${embedRatio} from video metadata`;
      }

      setVideoMeta({
        videoId,
        title,
        author,
        detectedRatio,
        detectionNote,
        sourceImg: img,
        contentBounds: bounds,
        cdnUrls: allUrls,
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : lang === 'bn'
            ? 'থাম্বনেইল লোড করা যায়নি। লিঙ্কটি ঠিক আছে কিনা দেখুন।'
            : 'Unable to load thumbnails for this link.'
      );
      setVideoMeta(null);
      setRenderedThumbs([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!videoMeta) {
      setRenderedThumbs([]);
      return;
    }

    let active = true;
    const mime =
      downloadFmt === 'png' ? 'image/png' : downloadFmt === 'webp' ? 'image/webp' : 'image/jpeg';
    const quality = exportQuality / 100;

    const buildAll = async () => {
      const items: RenderedThumbItem[] = [];
      for (const tier of activeSpec.tiers) {
        try {
          const { dataUrl, blob } = await renderCroppedVariantDataUrl(
            videoMeta.sourceImg,
            videoMeta.contentBounds,
            tier.width,
            tier.height,
            mime,
            quality,
            cropAnchor,
            boostEnhance
          );
          items.push({
            id: tier.id,
            label: lang === 'bn' ? tier.labelBn : tier.labelEn,
            width: tier.width,
            height: tier.height,
            previewUrl: dataUrl,
            directCdnUrl: videoMeta.cdnUrls[tier.id] || videoMeta.cdnUrls.maxhd,
            blob,
          });
        } catch {
          // skip failed tier
        }
      }
      if (active) setRenderedThumbs(items);
    };

    buildAll();
    return () => {
      active = false;
    };
  }, [videoMeta, activeSpec, downloadFmt, exportQuality, cropAnchor, boostEnhance, lang]);

  const handlePaste = async () => {
    try {
      const txt = await navigator.clipboard.readText();
      if (txt) {
        setUrlInput(txt.trim());
        setError(null);
      }
    } catch {
      // ignore
    }
  };

  const handleCopyUrl = async (thumb: RenderedThumbItem) => {
    try {
      await navigator.clipboard.writeText(thumb.directCdnUrl);
      setCopiedId(thumb.id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // ignore
    }
  };

  const handleDownloadThumb = (thumb: RenderedThumbItem) => {
    if (!videoMeta) return;
    const safeTitle =
      videoMeta.title.replace(/[<>:"/\\|?*]/g, '').slice(0, 60) || videoMeta.videoId;
    const ratioTag = activeRatioKey.replace(':', 'x');
    onRequestDownload(
      thumb.blob,
      `${safeTitle}-${ratioTag}-${thumb.width}x${thumb.height}.${downloadFmt}`,
      `${thumb.label} (${thumb.width}×${thumb.height} ${downloadFmt.toUpperCase()})`
    );
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200 pb-5 dark:border-slate-800">
        <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
          {lang === 'bn'
            ? 'YouTube স্মার্ট-রেশিও থাম্বনেইল প্রো স্টুডিও'
            : 'YouTube Smart-Ratio Creator Thumbnail Studio'}
        </h2>
        <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
          {lang === 'bn'
            ? 'ভিডিও বা Shorts-এর রেশিও (16:9, 9:16, 4:3, 1:1, 21:9) অটো ডিটেক্ট করে কালো বর্ডার বাদ দেয়, ক্রপ অ্যাঙ্কর, কালার বুস্ট ও YouTube UI সেফ-জোন প্রিভিউসহ JPG/PNG/WebP সেভ করুন।'
            : 'Auto-detects exact video ratios (16:9, 9:16 Shorts, 4:3, 1:1, 21:9), strips black bars, lets you shift crop focus, enhance colors, and check YouTube UI safe zones.'}
        </p>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleFetchThumbs();
        }}
        className="flex flex-col gap-3 sm:flex-row"
      >
        <div className="relative flex flex-1 items-center">
          <input
            type="url"
            value={urlInput}
            onChange={(e) => {
              setUrlInput(e.target.value);
              if (error) setError(null);
            }}
            placeholder="https://www.youtube.com/watch?v=... or youtube.com/shorts/..."
            className="h-12 w-full rounded-xl border border-slate-300 bg-slate-50 pl-4 pr-20 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          />
          <div className="absolute right-2">
            {urlInput ? (
              <button
                type="button"
                onClick={() => {
                  setUrlInput('');
                  setVideoMeta(null);
                  setRenderedThumbs([]);
                }}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-200/70 dark:text-slate-400"
              >
                <X className="h-3.5 w-3.5" />
                <span>{lang === 'bn' ? 'মুছুন' : 'Clear'}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handlePaste}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-slate-200/70 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
              >
                <ClipboardPaste className="h-3.5 w-3.5" />
                <span>{lang === 'bn' ? 'পেস্ট' : 'Paste'}</span>
              </button>
            )}
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="inline-flex h-12 min-w-[164px] shrink-0 items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-60 whitespace-nowrap"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
          <span>{lang === 'bn' ? 'থাম্বনেইল খুঁজুন' : 'Get Thumbnails'}</span>
        </button>
      </form>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading && (
        <div className="flex items-center justify-center gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 px-6 py-10 text-sm text-slate-600 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-300">
          <Loader2 className="h-5 w-5 animate-spin text-blue-600 dark:text-blue-400" />
          <span>
            {lang === 'bn'
              ? 'থাম্বনেইল ও ভিডিও অনুপাত যাচাই করা হচ্ছে...'
              : 'Loading thumbnail sizes and detecting video ratio...'}
          </span>
        </div>
      )}

      {!videoMeta && !loading && !error && (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 p-6 text-center dark:border-slate-700 dark:bg-slate-950/50">
          <p className="text-sm font-semibold text-slate-900 dark:text-white">
            {lang === 'bn'
              ? 'যেকোনো YouTube বা Shorts লিংক পেস্ট করুন'
              : 'Paste any YouTube video or Shorts URL above'}
          </p>
          <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400">
            {lang === 'bn'
              ? 'সমর্থিত: youtube.com/watch?v=..., youtu.be/..., এবং youtube.com/shorts/... — ব্রাউজারেই 16:9 ও 9:16 ফরম্যাটে JPG, PNG বা WebP হিসেবে ডাউনলোড করুন।'
              : 'Supports youtube.com/watch?v=..., youtu.be/..., and youtube.com/shorts/... — preview and export 16:9 or 9:16 frames in JPG, PNG, or WebP.'}
          </p>
        </div>
      )}

      {videoMeta && (
        <div className="space-y-5 border-t border-slate-200 pt-5 dark:border-slate-800">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="min-w-0">
              <h3 className="truncate text-base font-bold text-slate-900 dark:text-white">
                {videoMeta.title}
              </h3>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {videoMeta.author} · {videoMeta.detectionNote} ·{' '}
                <span className="font-semibold text-blue-700 dark:text-blue-400">
                  {lang === 'bn' ? activeSpec.labelBn : activeSpec.labelEn}
                </span>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {downloadFmt !== 'png' && (
                <div className="flex items-center gap-2 text-xs">
                  <span className="font-medium text-slate-600 dark:text-slate-400">
                    {lang === 'bn' ? 'কোয়ালিটি:' : 'Quality:'}
                  </span>
                  <input
                    type="range"
                    min={50}
                    max={100}
                    value={exportQuality}
                    onChange={(e) => setExportQuality(Number(e.target.value))}
                    className="w-20 accent-blue-600"
                  />
                  <span className="font-mono tabular-nums text-slate-700 dark:text-slate-300">
                    {exportQuality}%
                  </span>
                </div>
              )}

              <div className="inline-flex rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
                {(['jpg', 'png', 'webp'] as const).map((fmt) => (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => setDownloadFmt(fmt)}
                    className={`rounded-md px-2.5 py-1 text-xs font-semibold uppercase ${
                      downloadFmt === fmt
                        ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {fmt}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Aspect Ratio + Creator Reframe & Safe Zone Controls */}
          <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-950/50">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
                <Maximize2 className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                <span>{lang === 'bn' ? 'আউটপুট রেশিও:' : 'Output Aspect Ratio:'}</span>
              </div>
              <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-200/70 p-1 dark:bg-slate-800">
                {(
                  [
                    {
                      id: 'auto',
                      label:
                        lang === 'bn'
                          ? `অটো (${videoMeta.detectedRatio})`
                          : `Auto (${videoMeta.detectedRatio})`,
                    },
                    { id: '16:9', label: '16:9' },
                    { id: '9:16', label: '9:16 Shorts' },
                    { id: '4:3', label: '4:3' },
                    { id: '1:1', label: '1:1' },
                    { id: '21:9', label: '21:9' },
                  ] as const
                ).map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setRatioMode(r.id)}
                    className={`min-h-[32px] shrink-0 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                      ratioMode === r.id
                        ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                    }`}
                  >
                    {r.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-3 dark:border-slate-800">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="flex items-center gap-1 font-semibold text-slate-700 dark:text-slate-300">
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  <span>{lang === 'bn' ? 'ক্রপ ফোকাস:' : 'Crop Focus:'}</span>
                </span>
                <div className="inline-flex rounded-lg bg-slate-200/70 p-0.5 dark:bg-slate-800">
                  {(
                    [
                      { id: 'start', label: lang === 'bn' ? 'বাম / উপর' : 'Left / Top' },
                      { id: 'center', label: lang === 'bn' ? 'মাঝখান' : 'Center' },
                      { id: 'end', label: lang === 'bn' ? 'ডান / নিচ' : 'Right / Bottom' },
                    ] as const
                  ).map((anc) => (
                    <button
                      key={anc.id}
                      type="button"
                      onClick={() => setCropAnchor(anc.id)}
                      className={`rounded-md px-2.5 py-1 text-[11px] font-semibold ${
                        cropAnchor === anc.id
                          ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {anc.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 text-xs">
                <label className="flex cursor-pointer items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={boostEnhance}
                    onChange={(e) => setBoostEnhance(e.target.checked)}
                    className="h-3.5 w-3.5 accent-blue-600"
                  />
                  <span>{lang === 'bn' ? 'কালার পপ বুস্ট' : 'Vibrant Pop Boost'}</span>
                </label>

                <button
                  type="button"
                  onClick={() => setShowSafeZone((s) => !s)}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${
                    showSafeZone
                      ? 'border-blue-600 bg-blue-50 text-blue-700 dark:border-blue-500 dark:bg-blue-950/60 dark:text-blue-300'
                      : 'border-slate-300 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  <Eye className="h-3 w-3" />
                  <span>{lang === 'bn' ? 'YouTube UI সেফ-জোন' : 'YT Safe-Zone'}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Dynamic Ratio Thumbnail Grid */}
          <div
            className={`grid grid-cols-1 gap-4 ${
              activeRatioKey === '9:16'
                ? 'sm:grid-cols-2 lg:grid-cols-4'
                : 'sm:grid-cols-2'
            }`}
          >
            {renderedThumbs.map((thumb) => (
              <div
                key={thumb.id}
                className="flex flex-col justify-between overflow-hidden rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950/60"
              >
                <div className="flex items-center justify-center bg-slate-200/70 p-2 dark:bg-slate-900">
                  <div
                    className="relative w-full overflow-hidden rounded-lg bg-slate-950"
                    style={{
                      aspectRatio: activeSpec.cssAspect,
                      maxHeight: activeRatioKey === '9:16' ? '340px' : '240px',
                      width: activeRatioKey === '9:16' ? 'auto' : '100%',
                    }}
                  >
                    <img
                      src={thumb.previewUrl}
                      alt={`${videoMeta.title} ${thumb.width}x${thumb.height}`}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-contain"
                    />
                    {showSafeZone && (
                      <div className="pointer-events-none absolute inset-0">
                        <span className="absolute bottom-2 right-2 rounded bg-black/85 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
                          12:48
                        </span>
                        <div className="absolute inset-x-0 bottom-0 h-1 rounded-b bg-red-600/80" />
                      </div>
                    )}
                  </div>
                </div>

                <div className="p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-xs font-bold text-slate-900 dark:text-white">
                      {thumb.label}
                    </p>
                    <p className="shrink-0 font-mono text-xs tabular-nums text-slate-500">
                      {thumb.width}×{thumb.height}
                    </p>
                  </div>
                  <div className="mt-3 flex gap-2">
                    <button
                      type="button"
                      onClick={() => handleDownloadThumb(thumb)}
                      className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-700"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>
                        {lang === 'bn' ? 'সেভ করুন' : 'Download'} ({downloadFmt.toUpperCase()})
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopyUrl(thumb)}
                      aria-label="Copy thumbnail URL"
                      className="inline-flex min-h-[40px] items-center justify-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    >
                      {copiedId === thumb.id ? (
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      <span>{copiedId === thumb.id ? (lang === 'bn' ? 'কপি' : 'Copied') : 'URL'}</span>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
