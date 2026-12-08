import React, { useEffect, useRef, useState } from 'react';
import { Camera, Download, Film, Loader2, Music, SkipBack, SkipForward, Upload } from 'lucide-react';
import type { Language } from '../../types';
import { audioBufferToWavBlob, formatBytes } from '../../utils/browserMedia';

interface VideoToolsPanelProps {
  lang: Language;
  onRequestDownload: (blob: Blob, filename: string, label: string) => void;
}

export const VideoToolsPanel: React.FC<VideoToolsPanelProps> = ({ lang, onRequestDownload }) => {
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [videoMeta, setVideoMeta] = useState<{ w: number; h: number; duration: number } | null>(null);
  const [capturedPreview, setCapturedPreview] = useState<{
    url: string;
    blob: Blob;
    ext: 'jpg' | 'png';
    w: number;
    h: number;
    atSec: number;
  } | null>(null);

  // Audio trim & normalize options
  const [trimStart, setTrimStart] = useState<string>('0');
  const [trimEnd, setTrimEnd] = useState<string>('');
  const [normalizeAudio, setNormalizeAudio] = useState<boolean>(true);
  const [extractingAudio, setExtractingAudio] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    return () => {
      if (videoUrl) URL.revokeObjectURL(videoUrl);
      if (capturedPreview?.url) URL.revokeObjectURL(capturedPreview.url);
    };
  }, [videoUrl, capturedPreview]);

  const handleVideoPick = (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    if (videoUrl) URL.revokeObjectURL(videoUrl);
    if (capturedPreview?.url) URL.revokeObjectURL(capturedPreview.url);
    setCapturedPreview(null);
    setAudioError(null);
    setVideoMeta(null);
    setTrimStart('0');
    setTrimEnd('');
    setVideoFile(file);
    setVideoUrl(URL.createObjectURL(file));
  };

  const stepFrame = (deltaSec: number) => {
    const video = videoRef.current;
    if (!video) return;
    video.pause();
    video.currentTime = Math.max(0, Math.min(video.duration || 0, video.currentTime + deltaSec));
  };

  const handleCaptureFrame = async (ext: 'jpg' | 'png') => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    const mime = ext === 'png' ? 'image/png' : 'image/jpeg';
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), mime, 0.95)
    );
    if (!blob) return;

    if (capturedPreview?.url) URL.revokeObjectURL(capturedPreview.url);
    const url = URL.createObjectURL(blob);
    setCapturedPreview({
      url,
      blob,
      ext,
      w: canvas.width,
      h: canvas.height,
      atSec: video.currentTime,
    });
  };

  const handleExtractAudio = async () => {
    if (!videoFile) return;
    setExtractingAudio(true);
    setAudioError(null);

    try {
      const arrayBuffer = await videoFile.arrayBuffer();
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      try {
        const audioBuffer = await ctx.decodeAudioData(arrayBuffer);
        const startNum = Math.max(0, Number(trimStart) || 0);
        const endNum = Number(trimEnd) > startNum ? Number(trimEnd) : undefined;
        const wavBlob = audioBufferToWavBlob(audioBuffer, {
          startSec: startNum,
          endSec: endNum,
          normalize: normalizeAudio,
        });
        const baseName = videoFile.name.replace(/\.[^.]+$/, '');
        onRequestDownload(
          wavBlob,
          `${baseName}-audio.wav`,
          `Extracted Audio WAV (${formatBytes(wavBlob.size)})`
        );
      } finally {
        await ctx.close();
      }
    } catch {
      setAudioError(
        lang === 'bn'
          ? 'এই ভিডিও ফাইলের অডিও ট্র্যাক ব্রাউজার ডিকোড করতে পারেনি (অথবা ভিডিওতে কোনো সাউন্ড নেই)।'
          : 'Your browser could not decode an audio track from this video file (or the video has no sound).'
      );
    } finally {
      setExtractingAudio(false);
    }
  };

  const formatTime = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200 pb-5 dark:border-slate-800">
        <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
          {lang === 'bn'
            ? 'অ্যাডভান্সড ভিডিও ফ্রেম ক্যাপচার ও অডিও ট্রিম এক্সট্র্যাক্টর'
            : 'Advanced Video Frame Snapshot & Audio Extractor'}
        </h2>
        <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
          {lang === 'bn'
            ? 'যেকোনো MP4/WebM/MOV ভিডিও থেকে ০.১ সেকেন্ড সূক্ষ্মভাবে ফ্রেম স্টেপ করে HD ছবি তুলুন অথবা নির্দিষ্ট সময়সীমা ট্রিম (Trim) ও ভলিউম নরমালাইজ করে WAV অডিও সেভ করুন।'
            : 'Step frame-by-frame (-0.1s/+0.1s) on any local video to capture full-resolution JPG/PNG stills, or extract normalized and trimmed WAV audio tracks.'}
        </p>
      </div>

      {!videoUrl ? (
        <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50/70 px-6 py-10 text-center transition-colors hover:border-blue-600 dark:border-slate-700 dark:bg-slate-950/50">
          <Upload className="h-7 w-7 text-blue-700 dark:text-blue-400" />
          <p className="mt-2.5 text-sm font-semibold text-slate-900 dark:text-white">
            {lang === 'bn'
              ? 'ভিডিও ফাইল সিলেক্ট করুন (MP4, WebM, MOV)'
              : 'Tap to open a video file from your device'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {lang === 'bn'
              ? 'কোনো আপলোড ছাড়াই সরাসরি ব্রাউজারে কাজ করে'
              : 'Instant local processing — no file size upload limit'}
          </p>
          <input
            type="file"
            accept="video/*"
            onChange={(e) => handleVideoPick(e.target.files)}
            className="hidden"
          />
        </label>
      ) : (
        <div className="space-y-4">
          {videoMeta && videoFile && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-mono tabular-nums text-slate-600 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
              <span className="truncate font-sans font-semibold text-slate-900 dark:text-white">
                {videoFile.name}
              </span>
              <span>
                {videoMeta.w}×{videoMeta.h} · {formatTime(videoMeta.duration)} · {formatBytes(videoFile.size)}
              </span>
            </div>
          )}

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-black dark:border-slate-800">
            <video
              ref={videoRef}
              src={videoUrl}
              controls
              playsInline
              onLoadedMetadata={(e) => {
                const v = e.currentTarget;
                setVideoMeta({ w: v.videoWidth, h: v.videoHeight, duration: v.duration });
                setTrimEnd(String(Math.floor(v.duration)));
              }}
              className="max-h-[380px] w-full"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => stepFrame(-0.1)}
                className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                <SkipBack className="h-3.5 w-3.5" />
                <span>-0.1s</span>
              </button>
              <button
                type="button"
                onClick={() => stepFrame(0.1)}
                className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                <span>+0.1s</span>
                <SkipForward className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => handleCaptureFrame('jpg')}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 dark:bg-blue-600"
              >
                <Camera className="h-4 w-4" />
                <span>{lang === 'bn' ? 'ফ্রেম ক্যাপচার (JPG)' : 'Capture Frame (JPG)'}</span>
              </button>
              <button
                type="button"
                onClick={() => handleCaptureFrame('png')}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                <Camera className="h-4 w-4" />
                <span>PNG</span>
              </button>
            </div>

            <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300">
              <Film className="h-3.5 w-3.5" />
              <span>{lang === 'bn' ? 'অন্য ভিডিও' : 'Change Video'}</span>
              <input
                type="file"
                accept="video/*"
                onChange={(e) => handleVideoPick(e.target.files)}
                className="hidden"
              />
            </label>
          </div>

          {/* Audio Trim & Extraction Strip */}
          <div className="grid grid-cols-1 items-end gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-4 dark:border-slate-800 dark:bg-slate-950/60">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {lang === 'bn' ? 'শুরু (সেকেন্ড)' : 'Audio Start (sec)'}
              </label>
              <input
                type="number"
                min={0}
                value={trimStart}
                onChange={(e) => setTrimStart(e.target.value)}
                className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {lang === 'bn' ? 'শেষ (সেকেন্ড)' : 'Audio End (sec)'}
              </label>
              <input
                type="number"
                min={0}
                value={trimEnd}
                onChange={(e) => setTrimEnd(e.target.value)}
                className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>
            <label className="flex h-10 cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={normalizeAudio}
                onChange={(e) => setNormalizeAudio(e.target.checked)}
                className="h-4 w-4 accent-blue-700"
              />
              <span>{lang === 'bn' ? 'সাউন্ড নরমালাইজ' : 'Normalize Loudness'}</span>
            </label>
            <button
              type="button"
              disabled={extractingAudio}
              onClick={handleExtractAudio}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60 dark:bg-blue-600"
            >
              {extractingAudio ? <Loader2 className="h-4 w-4 animate-spin" /> : <Music className="h-4 w-4" />}
              <span>
                {extractingAudio
                  ? lang === 'bn'
                    ? 'তৈরি হচ্ছে...'
                    : 'Extracting...'
                  : lang === 'bn'
                  ? 'WAV অডিও সেভ'
                  : 'Extract WAV Audio'}
              </span>
            </button>
          </div>

          {audioError && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
              {audioError}
            </div>
          )}

          {capturedPreview && (
            <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 dark:bg-slate-950/60">
              <div className="flex items-center gap-3">
                <img
                  src={capturedPreview.url}
                  alt="Captured video frame"
                  className="h-16 w-28 rounded-lg border border-slate-200 object-cover dark:border-slate-700"
                />
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    {lang === 'bn' ? 'ফ্রেম ক্যাপচার প্রস্তুত' : 'Frame Snapshot Ready'}
                  </p>
                  <p className="font-mono text-xs tabular-nums text-slate-500">
                    {capturedPreview.w}×{capturedPreview.h} · {capturedPreview.atSec.toFixed(1)}s ·{' '}
                    {capturedPreview.ext.toUpperCase()} · {formatBytes(capturedPreview.blob.size)}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  const baseName = videoFile?.name.replace(/\.[^.]+$/, '') || 'frame';
                  onRequestDownload(
                    capturedPreview.blob,
                    `${baseName}-frame.${capturedPreview.ext}`,
                    `Video Frame (${capturedPreview.w}×${capturedPreview.h} ${capturedPreview.ext.toUpperCase()})`
                  );
                }}
                className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 dark:bg-blue-600"
              >
                <Download className="h-3.5 w-3.5" />
                <span>{lang === 'bn' ? 'থাম্বনেইল ডাউনলোড' : 'Save Snapshot'}</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
