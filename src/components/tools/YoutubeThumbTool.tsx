import React, { useState } from 'react';
import { AlertCircle, Check, ClipboardPaste, Copy, Download, Loader2, Search, X } from 'lucide-react';
import type { Language } from '../../types';
import { extractYouTubeVideoId } from '../../utils/browserMedia';

interface YoutubeThumbToolProps {
  lang: Language;
  onRequestDownload: (blob: Blob, filename: string, label: string) => void;
}

interface ThumbVariant {
  id: string;
  label: string;
  dimensions: string;
  url: string;
}

export const YoutubeThumbTool: React.FC<YoutubeThumbToolProps> = ({ lang, onRequestDownload }) => {
  const [urlInput, setUrlInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [videoInfo, setVideoInfo] = useState<{
    videoId: string;
    title: string;
    author: string;
    thumbs: ThumbVariant[];
  } | null>(null);
  const [downloadFmt, setDownloadFmt] = useState<'jpg' | 'png' | 'webp'>('jpg');
  const [exportQuality, setExportQuality] = useState<number>(94);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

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

    try {
      let title = `YouTube Video (${videoId})`;
      let author = 'YouTube';
      try {
        const res = await fetch(
          `https://noembed.com/embed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${videoId}`)}`
        );
        if (res.ok) {
          const data = (await res.json()) as { title?: string; author_name?: string };
          if (data.title) title = data.title;
          if (data.author_name) author = data.author_name;
        }
      } catch {
        // fallback gracefully
      }

      const candidates: ThumbVariant[] = [
        {
          id: 'maxres',
          label: lang === 'bn' ? 'আল্ট্রা HD (Max Resolution)' : 'Max Resolution HD',
          dimensions: '1280×720',
          url: `https://i.ytimg.com/vi/${videoId}/maxresdefault.jpg`,
        },
        {
          id: 'sd',
          label: lang === 'bn' ? 'স্ট্যান্ডার্ড HD (SD)' : 'Standard Definition',
          dimensions: '640×480',
          url: `https://i.ytimg.com/vi/${videoId}/sddefault.jpg`,
        },
        {
          id: 'hq',
          label: lang === 'bn' ? 'হাই কোয়ালিটি (HQ)' : 'High Quality',
          dimensions: '480×360',
          url: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
        },
        {
          id: 'mq',
          label: lang === 'bn' ? 'মিডিয়াম (16:9)' : 'Medium 16:9',
          dimensions: '320×180',
          url: `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`,
        },
      ];

      setVideoInfo({ videoId, title, author, thumbs: candidates });
    } finally {
      setLoading(false);
    }
  };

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

  const handleCopyUrl = async (thumb: ThumbVariant) => {
    try {
      await navigator.clipboard.writeText(thumb.url);
      setCopiedId(thumb.id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // ignore
    }
  };

  const handleSaveThumb = async (thumb: ThumbVariant) => {
    if (!videoInfo) return;
    setSavingId(thumb.id);
    setError(null);

    try {
      const response = await fetch(thumb.url, { mode: 'cors' });
      if (!response.ok) {
        throw new Error('This resolution is unavailable for this video; try SD or HQ.');
      }
      const origBlob = await response.blob();

      let finalBlob = origBlob;
      if (downloadFmt !== 'jpg' || exportQuality < 94) {
        const objUrl = URL.createObjectURL(origBlob);
        try {
          const img = await new Promise<HTMLImageElement>((resolve, reject) => {
            const el = new Image();
            el.onload = () => resolve(el);
            el.onerror = () => reject(new Error('Image decode failed'));
            el.src = objUrl;
          });
          const canvas = document.createElement('canvas');
          canvas.width = img.naturalWidth;
          canvas.height = img.naturalHeight;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(img, 0, 0);
            const mime =
              downloadFmt === 'png' ? 'image/png' : downloadFmt === 'webp' ? 'image/webp' : 'image/jpeg';
            const converted = await new Promise<Blob | null>((resolve) =>
              canvas.toBlob((b) => resolve(b), mime, exportQuality / 100)
            );
            if (converted) finalBlob = converted;
          }
        } finally {
          URL.revokeObjectURL(objUrl);
        }
      }

      const safeTitle = videoInfo.title.replace(/[<>:"/\\|?*]/g, '').slice(0, 60) || videoInfo.videoId;
      onRequestDownload(
        finalBlob,
        `${safeTitle}-${thumb.id}.${downloadFmt}`,
        `${thumb.label} (${downloadFmt.toUpperCase()})`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to download thumbnail.');
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200 pb-5 dark:border-slate-800">
        <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
          {lang === 'bn'
            ? 'অ্যাডভান্সড YouTube HD থাম্বনেইল ডাউনলোডার ও কনভার্টার'
            : 'Advanced YouTube HD Thumbnail Grabber & Converter'}
        </h2>
        <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
          {lang === 'bn'
            ? 'যেকোনো YouTube ভিডিও বা Shorts-এর লিঙ্ক দিয়ে 1280×720 থেকে 320×180 পর্যন্ত সবগুলো কভার ছবি প্রিভিউ দেখুন, লিঙ্ক কপি করুন অথবা JPG, PNG ও WebP-তে সেভ করুন।'
            : 'Inspect all 4 YouTube thumbnail resolutions (1280×720 to 320×180), copy direct CDN links, customize compression quality, and convert to JPG, PNG, or WebP.'}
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
            placeholder="https://www.youtube.com/watch?v=... or youtu.be/..."
            className="h-12 w-full rounded-xl border border-slate-300 bg-slate-50 pl-4 pr-20 text-sm text-slate-900 focus:border-blue-700 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          />
          <div className="absolute right-2">
            {urlInput ? (
              <button
                type="button"
                onClick={() => {
                  setUrlInput('');
                  setVideoInfo(null);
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
          className="inline-flex h-12 min-w-[156px] items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60 whitespace-nowrap shrink-0 dark:bg-blue-600"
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

      {videoInfo && (
        <div className="space-y-4 border-t border-slate-200 pt-5 dark:border-slate-800">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">{videoInfo.title}</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                YouTube · {videoInfo.author} · ID: {videoInfo.videoId}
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
                    className="w-20 accent-blue-700"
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

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {videoInfo.thumbs.map((thumb) => (
              <div
                key={thumb.id}
                className="flex flex-col justify-between overflow-hidden rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950/60"
              >
                <div className="aspect-video bg-slate-200 dark:bg-slate-900">
                  <img
                    src={thumb.url}
                    alt={`${videoInfo.title} ${thumb.dimensions}`}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold text-slate-900 dark:text-white">{thumb.label}</p>
                    <p className="font-mono text-xs text-slate-500">{thumb.dimensions}</p>
                  </div>
                  <div className="mt-3 flex gap-2">
                    <button
                      type="button"
                      disabled={savingId === thumb.id}
                      onClick={() => handleSaveThumb(thumb)}
                      className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-lg bg-blue-700 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60 dark:bg-blue-600"
                    >
                      {savingId === thumb.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Download className="h-3.5 w-3.5" />
                      )}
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
