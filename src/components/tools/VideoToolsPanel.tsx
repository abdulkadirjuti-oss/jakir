import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Download,
  Film,
  Grid2x2,
  Loader2,
  Music,
  SkipBack,
  SkipForward,
  Upload,
} from 'lucide-react';
import type { Language } from '../../types';
import { audioBufferToWavBlob, formatBytes } from '../../utils/browserMedia';

interface VideoToolsPanelProps {
  lang: Language;
  onRequestDownload: (blob: Blob, filename: string, label: string) => void;
}

interface BurstFrame {
  url: string;
  blob: Blob;
  atSec: number;
  w: number;
  h: number;
}

export const VideoToolsPanel: React.FC<VideoToolsPanelProps> = ({ lang, onRequestDownload }) => {
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [videoMeta, setVideoMeta] = useState<{ w: number; h: number; duration: number } | null>(null);
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [capturedPreview, setCapturedPreview] = useState<{
    url: string;
    blob: Blob;
    ext: 'jpg' | 'png' | 'webp';
    w: number;
    h: number;
    atSec: number;
  } | null>(null);
  const [burstFrames, setBurstFrames] = useState<BurstFrame[]>([]);
  const [burstBusy, setBurstBusy] = useState(false);

  // Audio decode, waveform & mastering options
  const [waveformPeaks, setWaveformPeaks] = useState<number[]>([]);
  const [trimStart, setTrimStart] = useState<string>('0');
  const [trimEnd, setTrimEnd] = useState<string>('');
  const [normalizeAudio, setNormalizeAudio] = useState<boolean>(true);
  const [monoMix, setMonoMix] = useState<boolean>(false);
  const [fadeSec, setFadeSec] = useState<number>(0.5);
  const [gainDb, setGainDb] = useState<number>(0);
  const [extractingAudio, setExtractingAudio] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const waveformCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const decodedBufferRef = useRef<AudioBuffer | null>(null);

  useEffect(() => {
    return () => {
      if (videoUrl) URL.revokeObjectURL(videoUrl);
      if (capturedPreview?.url) URL.revokeObjectURL(capturedPreview.url);
      burstFrames.forEach((f) => URL.revokeObjectURL(f.url));
    };
  }, [videoUrl, capturedPreview, burstFrames]);

  const decodeAudioForWaveform = async (file: File) => {
    try {
      const arrayBuffer = await file.arrayBuffer();
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      try {
        const audioBuffer = await ctx.decodeAudioData(arrayBuffer);
        decodedBufferRef.current = audioBuffer;
        const ch = audioBuffer.getChannelData(0);
        const bars = 120;
        const block = Math.max(1, Math.floor(ch.length / bars));
        const peaks: number[] = [];
        for (let i = 0; i < bars; i++) {
          let max = 0;
          const start = i * block;
          for (let j = 0; j < block && start + j < ch.length; j += Math.max(1, Math.floor(block / 40))) {
            const v = Math.abs(ch[start + j]);
            if (v > max) max = v;
          }
          peaks.push(Math.min(1, max));
        }
        setWaveformPeaks(peaks);
      } finally {
        await ctx.close();
      }
    } catch {
      decodedBufferRef.current = null;
      setWaveformPeaks([]);
    }
  };

  useEffect(() => {
    const canvas = waveformCanvasRef.current;
    if (!canvas || waveformPeaks.length === 0 || !videoMeta?.duration) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = canvas.width;
    const H = canvas.height;
    ctx.clearRect(0, 0, W, H);

    const startRatio = Math.max(0, Math.min(1, (Number(trimStart) || 0) / videoMeta.duration));
    const endVal = Number(trimEnd) > 0 ? Number(trimEnd) : videoMeta.duration;
    const endRatio = Math.max(startRatio, Math.min(1, endVal / videoMeta.duration));

    // Selected trim region tint
    ctx.fillStyle = 'rgba(14, 165, 233, 0.14)';
    ctx.fillRect(startRatio * W, 0, Math.max(2, (endRatio - startRatio) * W), H);

    const barW = W / waveformPeaks.length;
    waveformPeaks.forEach((peak, idx) => {
      const ratio = idx / waveformPeaks.length;
      const inSelection = ratio >= startRatio && ratio <= endRatio;
      ctx.fillStyle = inSelection ? '#0284C7' : '#94A3B8';
      const barH = Math.max(4, peak * (H - 12));
      ctx.fillRect(idx * barW + 1, (H - barH) / 2, Math.max(2, barW - 2), barH);
    });
  }, [waveformPeaks, trimStart, trimEnd, videoMeta]);

  const handleVideoPick = (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    if (videoUrl) URL.revokeObjectURL(videoUrl);
    if (capturedPreview?.url) URL.revokeObjectURL(capturedPreview.url);
    burstFrames.forEach((f) => URL.revokeObjectURL(f.url));
    setBurstFrames([]);
    setCapturedPreview(null);
    setAudioError(null);
    setVideoMeta(null);
    setWaveformPeaks([]);
    decodedBufferRef.current = null;
    setTrimStart('0');
    setTrimEnd('');
    setPlaybackRate(1);
    setVideoFile(file);
    setVideoUrl(URL.createObjectURL(file));
    decodeAudioForWaveform(file);
  };

  const stepFrame = (deltaSec: number) => {
    const video = videoRef.current;
    if (!video) return;
    video.pause();
    video.currentTime = Math.max(0, Math.min(video.duration || 0, video.currentTime + deltaSec));
  };

  const captureCurrentToBlob = (
    video: HTMLVideoElement,
    ext: 'jpg' | 'png' | 'webp'
  ): Promise<Blob | null> => {
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return Promise.resolve(null);
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const mime =
      ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg';
    return new Promise((resolve) => canvas.toBlob((b) => resolve(b), mime, 0.95));
  };

  const handleCaptureFrame = async (ext: 'jpg' | 'png' | 'webp') => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;
    const blob = await captureCurrentToBlob(video, ext);
    if (!blob) return;

    if (capturedPreview?.url) URL.revokeObjectURL(capturedPreview.url);
    const url = URL.createObjectURL(blob);
    setCapturedPreview({
      url,
      blob,
      ext,
      w: video.videoWidth,
      h: video.videoHeight,
      atSec: video.currentTime,
    });
  };

  const handleCaptureBurst = async () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.duration) return;
    setBurstBusy(true);
    video.pause();
    burstFrames.forEach((f) => URL.revokeObjectURL(f.url));
    const startT = video.currentTime;
    const collected: BurstFrame[] = [];

    try {
      for (let i = 0; i < 4; i++) {
        const target = Math.min(video.duration, startT + i * 0.2);
        await new Promise<void>((resolve) => {
          const onSeeked = () => {
            video.removeEventListener('seeked', onSeeked);
            resolve();
          };
          video.addEventListener('seeked', onSeeked);
          video.currentTime = target;
        });
        const blob = await captureCurrentToBlob(video, 'jpg');
        if (blob) {
          collected.push({
            url: URL.createObjectURL(blob),
            blob,
            atSec: video.currentTime,
            w: video.videoWidth,
            h: video.videoHeight,
          });
        }
      }
      setBurstFrames(collected);
    } finally {
      setBurstBusy(false);
    }
  };

  const handleExtractAudio = async () => {
    if (!videoFile) return;
    setExtractingAudio(true);
    setAudioError(null);

    try {
      let buffer = decodedBufferRef.current;
      if (!buffer) {
        const arrayBuffer = await videoFile.arrayBuffer();
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const ctx = new AudioCtx();
        try {
          buffer = await ctx.decodeAudioData(arrayBuffer);
          decodedBufferRef.current = buffer;
        } finally {
          await ctx.close();
        }
      }

      const startNum = Math.max(0, Number(trimStart) || 0);
      const endNum = Number(trimEnd) > startNum ? Number(trimEnd) : undefined;
      const wavBlob = audioBufferToWavBlob(buffer, {
        startSec: startNum,
        endSec: endNum,
        normalize: normalizeAudio,
        fadeSec,
        gainDb,
        mono: monoMix,
      });
      const baseName = videoFile.name.replace(/\.[^.]+$/, '');
      onRequestDownload(
        wavBlob,
        `${baseName}-mastered.wav`,
        `Mastered Audio WAV (${formatBytes(wavBlob.size)})`
      );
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
            ? 'প্রো ভিডিও ফ্রেম বার্স্ট ও ওয়েভফর্ম অডিও স্টুডিও'
            : 'Pro Video Frame Burst & Waveform Audio Studio'}
        </h2>
        <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
          {lang === 'bn'
            ? '০.০৪s/০.১s ফ্রেম স্টেপিং ও ৪-ফ্রেম বার্স্ট স্ন্যাপশট নিন, অথবা অডিও ওয়েভফর্ম দেখে নির্দিষ্ট অংশ ট্রিম, Fade-In/Out ও Gain সহ WAV অডিও এক্সপোর্ট করুন।'
            : 'Capture precision 1-frame or 4-frame burst snapshots in JPG/PNG/WebP, or visually trim, fade, gain-boost, and export studio-clean WAV audio.'}
        </p>
      </div>

      {!videoUrl ? (
        <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50/70 px-6 py-10 text-center transition-colors hover:border-blue-600 hover:bg-blue-50/40 dark:border-slate-700 dark:bg-slate-950/60 dark:hover:border-blue-500">
          <Upload className="h-7 w-7 text-blue-600 dark:text-blue-400" />
          <p className="mt-2.5 text-sm font-semibold text-slate-900 dark:text-white">
            {lang === 'bn'
              ? 'ভিডিও ফাইল সিলেক্ট করুন (MP4, WebM, MOV)'
              : 'Tap to open a video file from your device'}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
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

          {/* Frame Step & Capture Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => stepFrame(-0.04)}
                className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                <SkipBack className="h-3.5 w-3.5" />
                <span>-1f</span>
              </button>
              <button
                type="button"
                onClick={() => stepFrame(-0.1)}
                className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                <span>-0.1s</span>
              </button>
              <button
                type="button"
                onClick={() => stepFrame(0.1)}
                className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                <span>+0.1s</span>
              </button>
              <button
                type="button"
                onClick={() => stepFrame(0.04)}
                className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                <span>+1f</span>
                <SkipForward className="h-3.5 w-3.5" />
              </button>

              <select
                value={playbackRate}
                onChange={(e) => {
                  const r = Number(e.target.value);
                  setPlaybackRate(r);
                  if (videoRef.current) videoRef.current.playbackRate = r;
                }}
                aria-label="Playback Speed"
                className="h-[38px] rounded-xl border border-slate-300 bg-white px-2 font-mono text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <option value={0.5}>0.5×</option>
                <option value={1}>1.0×</option>
                <option value={1.5}>1.5×</option>
                <option value={2}>2.0×</option>
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleCaptureFrame('jpg')}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-700"
              >
                <Camera className="h-3.5 w-3.5" />
                <span>JPG</span>
              </button>
              <button
                type="button"
                onClick={() => handleCaptureFrame('png')}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                <span>PNG</span>
              </button>
              <button
                type="button"
                disabled={burstBusy}
                onClick={handleCaptureBurst}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50/80 px-3 py-2 text-xs font-semibold text-blue-800 hover:bg-blue-100 disabled:opacity-50 dark:border-blue-900/60 dark:bg-blue-950/50 dark:text-blue-300"
              >
                {burstBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Grid2x2 className="h-3.5 w-3.5" />}
                <span>{lang === 'bn' ? '৪ ফ্রেম বার্স্ট' : '4-Frame Burst'}</span>
              </button>
              <label className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300">
                <Film className="h-3.5 w-3.5" />
                <span>{lang === 'bn' ? 'অন্য ভিডিও' : 'Change'}</span>
                <input
                  type="file"
                  accept="video/*"
                  onChange={(e) => handleVideoPick(e.target.files)}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          {/* 4-Frame Burst Grid */}
          {burstFrames.length > 0 && (
            <div className="space-y-2 rounded-xl border border-blue-200/80 bg-blue-50/40 p-3.5 dark:border-slate-800 dark:bg-slate-950/60">
              <p className="text-xs font-bold text-slate-900 dark:text-white">
                {lang === 'bn'
                  ? '৪টি ধারাবাহিক ফ্রেম — সেরা শটটি ডাউনলোড করুন'
                  : '4-Frame Burst Strip — Pick the sharpest frame'}
              </p>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {burstFrames.map((bf, i) => (
                  <div
                    key={i}
                    className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
                  >
                    <img src={bf.url} alt={`Frame ${i + 1}`} className="aspect-video w-full object-cover" />
                    <div className="flex items-center justify-between px-2.5 py-1.5 text-[11px]">
                      <span className="font-mono tabular-nums text-slate-500">
                        {bf.atSec.toFixed(2)}s
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          const baseName = videoFile?.name.replace(/\.[^.]+$/, '') || 'frame';
                          onRequestDownload(
                            bf.blob,
                            `${baseName}-burst-${i + 1}.jpg`,
                            `Burst Frame #${i + 1} (${bf.w}×${bf.h})`
                          );
                        }}
                        className="font-semibold text-blue-700 hover:underline dark:text-blue-400"
                      >
                        {lang === 'bn' ? 'সেভ' : 'Save'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Audio Waveform & Mastering Strip */}
          <div className="space-y-4 rounded-xl border border-slate-200 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-950/60">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-bold text-slate-900 dark:text-white">
                {lang === 'bn'
                  ? 'অডিও ওয়েভফর্ম ও মাস্টারিং (WAV এক্সট্র্যাক্ট)'
                  : 'Audio Waveform & WAV Mastering Studio'}
              </p>
              <span className="font-mono text-[11px] text-slate-500">
                {waveformPeaks.length > 0
                  ? lang === 'bn'
                    ? 'ওয়েভফর্মে ক্লিক করে ভিডিও স্ক্রাব করুন'
                    : 'Click waveform to seek video'
                  : ''}
              </span>
            </div>

            {waveformPeaks.length > 0 && (
              <canvas
                ref={waveformCanvasRef}
                width={800}
                height={72}
                onClick={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                  if (videoRef.current && videoMeta?.duration) {
                    videoRef.current.currentTime = ratio * videoMeta.duration;
                  }
                }}
                className="h-18 w-full cursor-pointer rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
              />
            )}

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-6">
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                  {lang === 'bn' ? 'শুরু (sec)' : 'Start (sec)'}
                </label>
                <input
                  type="number"
                  min={0}
                  value={trimStart}
                  onChange={(e) => setTrimStart(e.target.value)}
                  className="mt-1 h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                  {lang === 'bn' ? 'শেষ (sec)' : 'End (sec)'}
                </label>
                <input
                  type="number"
                  min={0}
                  value={trimEnd}
                  onChange={(e) => setTrimEnd(e.target.value)}
                  className="mt-1 h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                  {lang === 'bn' ? 'Fade In/Out' : 'Fade (sec)'}
                </label>
                <select
                  value={fadeSec}
                  onChange={(e) => setFadeSec(Number(e.target.value))}
                  className="mt-1 h-9 w-full rounded-lg border border-slate-300 bg-white px-2 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                >
                  <option value={0}>0s</option>
                  <option value={0.5}>0.5s</option>
                  <option value={1}>1.0s</option>
                  <option value={2}>2.0s</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                  {lang === 'bn' ? 'ভলিউম বুস্ট' : 'Gain (dB)'}
                </label>
                <select
                  value={gainDb}
                  onChange={(e) => setGainDb(Number(e.target.value))}
                  className="mt-1 h-9 w-full rounded-lg border border-slate-300 bg-white px-2 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                >
                  <option value={-3}>-3 dB</option>
                  <option value={0}>0 dB</option>
                  <option value={3}>+3 dB</option>
                  <option value={6}>+6 dB</option>
                </select>
              </div>
              <div className="flex flex-col justify-center gap-1.5 text-xs">
                <label className="flex cursor-pointer items-center gap-1.5 font-medium text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={normalizeAudio}
                    onChange={(e) => setNormalizeAudio(e.target.checked)}
                    className="h-3.5 w-3.5 accent-blue-600"
                  />
                  <span>{lang === 'bn' ? 'নরমালাইজ' : 'Normalize'}</span>
                </label>
                <label className="flex cursor-pointer items-center gap-1.5 font-medium text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={monoMix}
                    onChange={(e) => setMonoMix(e.target.checked)}
                    className="h-3.5 w-3.5 accent-blue-600"
                  />
                  <span>{lang === 'bn' ? 'মনো মিক্স' : 'Mono'}</span>
                </label>
              </div>
              <div className="flex items-end">
                <button
                  type="button"
                  disabled={extractingAudio}
                  onClick={handleExtractAudio}
                  className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-3 text-xs font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-60"
                >
                  {extractingAudio ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Music className="h-3.5 w-3.5" />
                  )}
                  <span>{lang === 'bn' ? 'WAV সেভ' : 'Export WAV'}</span>
                </button>
              </div>
            </div>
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
                    {capturedPreview.w}×{capturedPreview.h} · {capturedPreview.atSec.toFixed(2)}s ·{' '}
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
                className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-700"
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
