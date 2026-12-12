import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Copy,
  Download,
  Languages,
  Loader2,
  Mic,
  MicOff,
  Square,
  Trash2,
  Volume2,
} from 'lucide-react';
import type { Language } from '../../types';
import {
  buildWsUrl,
  createGaplessPcm24kPlayer,
  DEFAULT_PRESET_VOICES,
  fetchPresetLiveVoices,
  type GaplessAudioPlayer,
  type MicCaptureController,
  type PresetVoiceOption,
  startMicPcm16kCapture,
} from '../../utils/liveAudio';

interface LiveTranslateToolProps {
  lang: Language;
  onRequestDownload?: (blob: Blob, filename: string, label: string) => void;
}

interface TranslateSegment {
  id: string;
  sourceText: string;
  translatedText: string;
  timestamp: string;
}

const TARGET_LANGUAGES: Array<{ code: string; nameEn: string; native: string }> = [
  { code: 'bn', nameEn: 'Bengali', native: 'বাংলা' },
  { code: 'en', nameEn: 'English', native: 'English' },
  { code: 'hi', nameEn: 'Hindi', native: 'हिन्दी' },
  { code: 'ar', nameEn: 'Arabic', native: 'العربية' },
  { code: 'es', nameEn: 'Spanish', native: 'Español' },
  { code: 'fr', nameEn: 'French', native: 'Français' },
  { code: 'de', nameEn: 'German', native: 'Deutsch' },
  { code: 'ja', nameEn: 'Japanese', native: '日本語' },
  { code: 'ko', nameEn: 'Korean', native: '한국어' },
  { code: 'zh', nameEn: 'Chinese (Mandarin)', native: '中文' },
  { code: 'pt', nameEn: 'Portuguese', native: 'Português' },
  { code: 'it', nameEn: 'Italian', native: 'Italiano' },
  { code: 'ru', nameEn: 'Russian', native: 'Русский' },
  { code: 'tr', nameEn: 'Turkish', native: 'Türkçe' },
  { code: 'ur', nameEn: 'Urdu', native: 'اردو' },
  { code: 'ms', nameEn: 'Malay', native: 'Bahasa Melayu' },
  { code: 'id', nameEn: 'Indonesian', native: 'Bahasa Indonesia' },
  { code: 'th', nameEn: 'Thai', native: 'ไทย' },
  { code: 'vi', nameEn: 'Vietnamese', native: 'Tiếng Việt' },
  { code: 'fa', nameEn: 'Persian', native: 'فارسی' },
  { code: 'ta', nameEn: 'Tamil', native: 'தமிழ்' },
  { code: 'te', nameEn: 'Telugu', native: 'తెలుగు' },
  { code: 'mr', nameEn: 'Marathi', native: 'मराठी' },
  { code: 'gu', nameEn: 'Gujarati', native: 'ગુજરાતી' },
  { code: 'pa', nameEn: 'Punjabi', native: 'ਪੰਜਾਬੀ' },
  { code: 'nl', nameEn: 'Dutch', native: 'Nederlands' },
  { code: 'pl', nameEn: 'Polish', native: 'Polski' },
  { code: 'sv', nameEn: 'Swedish', native: 'Svenska' },
  { code: 'el', nameEn: 'Greek', native: 'Ελληνικά' },
  { code: 'he', nameEn: 'Hebrew', native: 'עברית' },
  { code: 'uk', nameEn: 'Ukrainian', native: 'Українська' },
  { code: 'sw', nameEn: 'Swahili', native: 'Kiswahili' },
];

const QUICK_TARGETS = ['en', 'bn', 'ar', 'hi', 'es', 'fr'];

function joinTranscriptChunk(prev: string, incoming: string): string {
  if (!prev) return incoming.trimStart();
  if (!incoming) return prev;
  if (/^[,.;:!?।]/.test(incoming) || /\s$/.test(prev) || /^\s/.test(incoming)) {
    return prev + incoming;
  }
  return `${prev} ${incoming}`;
}

export const LiveTranslateTool: React.FC<LiveTranslateToolProps> = ({
  lang,
  onRequestDownload,
}) => {
  const [targetLang, setTargetLang] = useState<string>(lang === 'bn' ? 'en' : 'bn');
  const [voiceName, setVoiceName] = useState<string>('mirror');
  const [echoTarget, setEchoTarget] = useState<boolean>(false);
  const [glossary, setGlossary] = useState<string>('');
  const [voices, setVoices] = useState<PresetVoiceOption[]>(DEFAULT_PRESET_VOICES);

  const [connState, setConnState] = useState<'idle' | 'connecting' | 'live'>('idle');
  const [muted, setMuted] = useState<boolean>(false);
  const [micLevel, setMicLevel] = useState<number>(0);
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState<boolean>(false);

  const [segments, setSegments] = useState<TranslateSegment[]>([]);

  const wsRef = useRef<WebSocket | null>(null);
  const micRef = useRef<MicCaptureController | null>(null);
  const playerRef = useRef<GaplessAudioPlayer | null>(null);
  const activeSegIdRef = useRef<string | null>(null);
  const mutedRef = useRef<boolean>(false);

  useEffect(() => {
    void fetchPresetLiveVoices().then((res) => {
      if (res.voices.length > 0) setVoices(res.voices);
    });
  }, []);

  const stopSession = useCallback(async () => {
    activeSegIdRef.current = null;
    setMicLevel(0);
    setIsSpeaking(false);
    setConnState('idle');

    if (wsRef.current) {
      const ws = wsRef.current;
      wsRef.current = null;
      try {
        if (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING) {
          ws.close();
        }
      } catch {
        // ignore
      }
    }

    if (micRef.current) {
      const mic = micRef.current;
      micRef.current = null;
      await mic.stop();
    }

    if (playerRef.current) {
      const player = playerRef.current;
      playerRef.current = null;
      await player.close();
    }
  }, []);

  useEffect(() => {
    return () => {
      void stopSession();
    };
  }, [stopSession]);

  const startSession = async () => {
    await stopSession();
    setErrorMsg(null);
    setConnState('connecting');
    setMuted(false);
    mutedRef.current = false;

    try {
      const player = createGaplessPcm24kPlayer((speaking) => {
        setIsSpeaking(speaking);
      });
      playerRef.current = player;

      const wsUrl = buildWsUrl('/ws/live-translate', {
        target: targetLang,
        echo: echoTarget ? 'true' : 'false',
        voice: voiceName,
        glossary: glossary.trim(),
      });
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data as string) as {
            type?: string;
            text?: string;
            data?: string;
            message?: string;
          };

          if (msg.type === 'ready') {
            setConnState('live');
            return;
          }

          if (msg.type === 'audio' && msg.data) {
            playerRef.current?.enqueuePcm24k(msg.data);
            return;
          }

          if (msg.type === 'interrupted') {
            playerRef.current?.interrupt();
            activeSegIdRef.current = null;
            return;
          }

          if (msg.type === 'turnComplete') {
            activeSegIdRef.current = null;
            return;
          }

          if (msg.type === 'inputTranscript' && msg.text) {
            const chunk = msg.text;
            const nowTime = new Date().toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
            });
            setSegments((prev) => {
              if (!activeSegIdRef.current) {
                const newId = `seg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
                activeSegIdRef.current = newId;
                return [
                  ...prev,
                  {
                    id: newId,
                    sourceText: chunk.trimStart(),
                    translatedText: '',
                    timestamp: nowTime,
                  },
                ];
              }
              return prev.map((s) =>
                s.id === activeSegIdRef.current
                  ? { ...s, sourceText: joinTranscriptChunk(s.sourceText, chunk) }
                  : s
              );
            });
            return;
          }

          if (msg.type === 'outputTranscript' && msg.text) {
            const chunk = msg.text;
            const nowTime = new Date().toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
            });
            setSegments((prev) => {
              if (!activeSegIdRef.current) {
                const newId = `seg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
                activeSegIdRef.current = newId;
                return [
                  ...prev,
                  {
                    id: newId,
                    sourceText: '',
                    translatedText: chunk.trimStart(),
                    timestamp: nowTime,
                  },
                ];
              }
              return prev.map((s) =>
                s.id === activeSegIdRef.current
                  ? { ...s, translatedText: joinTranscriptChunk(s.translatedText, chunk) }
                  : s
              );
            });
            return;
          }

          if (msg.type === 'error') {
            setErrorMsg(
              msg.message ||
                (lang === 'bn'
                  ? 'লাইভ ট্রান্সলেশন সংযোগ বিচ্ছিন্ন হয়েছে।'
                  : 'Live translation error.')
            );
            void stopSession();
          }
        } catch {
          // ignore invalid JSON frames
        }
      };

      ws.onerror = () => {
        setErrorMsg(
          lang === 'bn'
            ? 'লাইভ ট্রান্সলেশন সার্ভারে সংযোগ করা যায়নি।'
            : 'Unable to connect to the Live Translation server.'
        );
        void stopSession();
      };

      ws.onclose = () => {
        if (wsRef.current === ws) {
          void stopSession();
        }
      };

      const mic = await startMicPcm16kCapture({
        onChunk: (base64Pcm16k, level) => {
          setMicLevel(mutedRef.current ? 0 : level);
          if (
            !mutedRef.current &&
            base64Pcm16k &&
            wsRef.current &&
            wsRef.current.readyState === WebSocket.OPEN
          ) {
            wsRef.current.send(JSON.stringify({ audio: base64Pcm16k }));
          }
        },
      });
      micRef.current = mic;
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : lang === 'bn'
          ? 'মাইক্রোফোন চালু করা যায়নি।'
          : 'Could not start microphone capture.'
      );
      await stopSession();
    }
  };

  const toggleMute = () => {
    const next = !muted;
    mutedRef.current = next;
    setMuted(next);
    micRef.current?.setMuted(next);
  };

  const selectedTargetObj =
    TARGET_LANGUAGES.find((l) => l.code === targetLang) || TARGET_LANGUAGES[0];

  const buildTranscriptText = (): string => {
    return segments
      .map(
        (s) =>
          `[${s.timestamp}]\nOriginal: ${s.sourceText || '-'}\nTranslated (${selectedTargetObj.nameEn}): ${s.translatedText || '-'}`
      )
      .join('\n\n');
  };

  const handleCopyAll = async () => {
    const text = buildTranscriptText();
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleDownloadTranscript = () => {
    const text = buildTranscriptText();
    if (!text) return;
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const filename = `live-translation-${targetLang}.txt`;
    if (onRequestDownload) {
      onRequestDownload(blob, filename, 'Live Translation Transcript (.txt)');
    } else {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200/80 bg-gradient-to-r from-emerald-50 via-teal-50/70 to-cyan-50 p-4 dark:border-emerald-900/50 dark:from-emerald-950/40 dark:via-teal-950/30 dark:to-cyan-950/30">
        <div className="flex items-start gap-3">
          <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-600 to-teal-600 text-white shadow-xs">
            <Languages className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-sm font-bold text-slate-900 sm:text-base dark:text-white">
              {lang === 'bn'
                ? 'রিয়েল-টাইম ভয়েস থেকে ভয়েস ট্রান্সলেটর'
                : 'Real-Time Speech-to-Speech Translator'}
            </h2>
            <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
              {lang === 'bn'
                ? 'যেকোনো ভাষায় কথা বলুন—সাথে সাথেই অনুবাদ করা কথা ও লিখিত ট্রান্সক্রিপ্ট শুনুন এবং দেখুন।'
                : 'Speak naturally into your microphone and hear instant voice translation with dual-language live transcripts.'}
            </p>
          </div>
        </div>

        {/* Live Audio Activity Indicator */}
        <div className="flex items-center gap-2">
          <div className="flex h-8 items-end gap-1 rounded-xl border border-emerald-200 bg-white/90 px-3 py-1.5 dark:border-emerald-900/60 dark:bg-slate-900">
            {[0.35, 0.7, 1, 0.6, 0.85].map((mult, idx) => {
              const activeVal =
                connState === 'live'
                  ? isSpeaking
                    ? 0.75 * mult
                    : Math.max(0.18, micLevel * mult)
                  : 0.14;
              return (
                <span
                  key={idx}
                  className={`w-1 rounded-full transition-all duration-75 ${
                    isSpeaking
                      ? 'bg-indigo-600 dark:bg-indigo-400'
                      : connState === 'live'
                      ? 'bg-emerald-600 dark:bg-emerald-400'
                      : 'bg-slate-300 dark:bg-slate-700'
                  }`}
                  style={{ height: `${Math.round(activeVal * 18)}px` }}
                />
              );
            })}
            <span className="ml-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200">
              {connState === 'connecting'
                ? lang === 'bn'
                  ? 'সংযোগ হচ্ছে...'
                  : 'Connecting...'
                : connState === 'live'
                ? isSpeaking
                  ? lang === 'bn'
                    ? 'অনুবাদ বলছে'
                    : 'Translating'
                  : muted
                  ? lang === 'bn'
                    ? 'মিউট'
                    : 'Muted'
                  : lang === 'bn'
                  ? 'শুনছে...'
                  : 'Listening'
                : lang === 'bn'
                ? 'প্রস্তুত'
                : 'Ready'}
            </span>
          </div>
        </div>
      </div>

      {/* Controls Grid */}
      <div className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 lg:grid-cols-12 dark:border-slate-800 dark:bg-slate-950/60">
        {/* Target Language */}
        <div className="space-y-2 lg:col-span-5">
          <label
            htmlFor="translate-target-lang"
            className="block text-xs font-bold text-slate-800 dark:text-slate-200"
          >
            {lang === 'bn' ? 'কোন ভাষায় অনুবাদ শুনতে চান?' : 'Translate Into Target Language'}
          </label>
          <select
            id="translate-target-lang"
            value={targetLang}
            disabled={connState !== 'idle'}
            onChange={(e) => setTargetLang(e.target.value)}
            className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-900 focus:border-emerald-600 focus:outline-none disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          >
            {TARGET_LANGUAGES.map((item) => (
              <option key={item.code} value={item.code}>
                {item.nameEn} ({item.native})
              </option>
            ))}
          </select>

          <div className="flex flex-wrap gap-1.5 pt-0.5">
            {QUICK_TARGETS.map((code) => {
              const info = TARGET_LANGUAGES.find((l) => l.code === code);
              if (!info) return null;
              const active = targetLang === code;
              return (
                <button
                  key={code}
                  type="button"
                  disabled={connState !== 'idle'}
                  onClick={() => setTargetLang(code)}
                  className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors disabled:opacity-60 ${
                    active
                      ? 'border-emerald-600 bg-emerald-600 text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-emerald-400 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                  }`}
                >
                  {info.native}
                </button>
              );
            })}
          </div>
        </div>

        {/* Voice Selection + Options */}
        <div className="space-y-2 lg:col-span-4">
          <label
            htmlFor="translate-voice-select"
            className="block text-xs font-bold text-slate-800 dark:text-slate-200"
          >
            {lang === 'bn' ? 'আউটপুট ভয়েস স্টাইল' : 'Translated Output Voice'}
          </label>
          <select
            id="translate-voice-select"
            value={voiceName}
            disabled={connState !== 'idle'}
            onChange={(e) => setVoiceName(e.target.value)}
            className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-900 focus:border-emerald-600 focus:outline-none disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          >
            <option value="mirror">
              {lang === 'bn'
                ? 'বক্তার কণ্ঠস্বর অনুসরণ করুন (Auto Mirror)'
                : 'Mirror Speaker Voice (Recommended)'}
            </option>
            {voices.map((v) => (
              <option key={v.id} value={v.id}>
                {v.display_name}
                {v.accent ? ` · ${v.accent}` : ''}
              </option>
            ))}
          </select>

          <label className="flex cursor-pointer items-center gap-2 pt-1 text-xs text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={echoTarget}
              disabled={connState !== 'idle'}
              onChange={(e) => setEchoTarget(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-600"
            />
            <span>
              {lang === 'bn'
                ? 'লক্ষ্য ভাষায় বললেও তা পুনরায় শোনাবে (Echo)'
                : 'Echo input even if already in target language'}
            </span>
          </label>
        </div>

        {/* Glossary / Start Button */}
        <div className="flex flex-col justify-between gap-2.5 lg:col-span-3">
          <div>
            <label
              htmlFor="translate-glossary"
              className="block text-xs font-bold text-slate-800 dark:text-slate-200"
            >
              {lang === 'bn' ? 'বিশেষ শব্দ (ঐচ্ছিক)' : 'Key Terms / Glossary (Optional)'}
            </label>
            <input
              id="translate-glossary"
              type="text"
              value={glossary}
              disabled={connState !== 'idle'}
              onChange={(e) => setGlossary(e.target.value)}
              placeholder={lang === 'bn' ? 'যেমন: NID, পাসপোর্ট...' : 'e.g. KitFlow, invoice, passport'}
              className="mt-1.5 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            />
          </div>

          <div className="flex items-center gap-2">
            {connState === 'idle' ? (
              <button
                type="button"
                onClick={startSession}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition-all hover:from-emerald-700 hover:to-teal-700"
              >
                <Mic className="h-4 w-4" />
                <span>
                  {lang === 'bn' ? 'লাইভ অনুবাদ শুরু করুন' : 'Start Live Translation'}
                </span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={toggleMute}
                  aria-label={muted ? 'Unmute microphone' : 'Mute microphone'}
                  className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors ${
                    muted
                      ? 'border-amber-500 bg-amber-50 text-amber-800 dark:border-amber-700 dark:bg-amber-950/50 dark:text-amber-300'
                      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                  }`}
                >
                  {muted ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                  <span>{muted ? (lang === 'bn' ? 'আনমিউট' : 'Unmute') : lang === 'bn' ? 'মিউট' : 'Mute'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void stopSession()}
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-rose-700"
                >
                  {connState === 'connecting' ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Square className="h-3.5 w-3.5 fill-current" />
                  )}
                  <span>{lang === 'bn' ? 'বন্ধ করুন' : 'Stop'}</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
          {errorMsg}
        </div>
      )}

      {/* Dual-Pane Live Translation Feed */}
      <div className="rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Volume2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            <span className="text-xs font-bold text-slate-900 dark:text-white">
              {lang === 'bn'
                ? `লাইভ অনুবাদ ট্রান্সক্রিপ্ট (লক্ষ্য: ${selectedTargetObj.native})`
                : `Live Bilingual Transcript → ${selectedTargetObj.nameEn}`}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={segments.length === 0}
              onClick={handleCopyAll}
              className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-slate-200 px-2.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <Copy className="h-3 w-3" />
              <span>{copied ? (lang === 'bn' ? 'কপি হয়েছে' : 'Copied') : lang === 'bn' ? 'কপি' : 'Copy'}</span>
            </button>
            <button
              type="button"
              disabled={segments.length === 0}
              onClick={handleDownloadTranscript}
              className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-slate-200 px-2.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <Download className="h-3 w-3" />
              <span>.TXT</span>
            </button>
            <button
              type="button"
              disabled={segments.length === 0}
              onClick={() => {
                setSegments([]);
                activeSegIdRef.current = null;
              }}
              aria-label="Clear transcript"
              className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-slate-200 px-2.5 text-[11px] font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800"
            >
              <Trash2 className="h-3 w-3" />
            </button>
          </div>
        </div>

        <div className="max-h-[380px] min-h-[220px] space-y-3 overflow-y-auto p-4">
          {segments.length === 0 ? (
            <div className="flex min-h-[180px] flex-col items-center justify-center text-center">
              <Languages className="h-9 w-9 text-slate-300 dark:text-slate-700" />
              <p className="mt-2.5 text-xs font-semibold text-slate-600 dark:text-slate-400">
                {lang === 'bn'
                  ? 'মাইক্রোফোনে কথা শুরু করতে উপরের "লাইভ অনুবাদ শুরু করুন" বাটনে ক্লিক করুন'
                  : 'Click "Start Live Translation" above and speak into your microphone'}
              </p>
              <p className="mt-1 text-[11px] text-slate-400 dark:text-slate-500">
                {lang === 'bn'
                  ? 'আপনার বলা কথা বামদিকে এবং অনুবাদ করা ভাষা ডানদিকে লাইভ দেখাবে'
                  : 'Your spoken words and translated speech appear side-by-side in real time'}
              </p>
            </div>
          ) : (
            segments.map((seg) => (
              <div
                key={seg.id}
                className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 md:grid-cols-2 dark:border-slate-800 dark:bg-slate-950/60"
              >
                <div>
                  <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    <span>{lang === 'bn' ? 'মূল কথা (Spoken)' : 'Original Speech'}</span>
                    <span>{seg.timestamp}</span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-800 dark:text-slate-200">
                    {seg.sourceText || (
                      <span className="italic text-slate-400">
                        {lang === 'bn' ? 'শুনছে...' : 'Listening...'}
                      </span>
                    )}
                  </p>
                </div>

                <div className="border-t border-slate-200/70 pt-2 md:border-l md:border-t-0 md:pl-3 md:pt-0 dark:border-slate-800">
                  <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                    {selectedTargetObj.nameEn} ({selectedTargetObj.native})
                  </div>
                  <p className="mt-1 text-xs font-medium leading-relaxed text-slate-900 dark:text-white">
                    {seg.translatedText || (
                      <span className="italic text-slate-400">
                        {lang === 'bn' ? 'অনুবাদ হচ্ছে...' : 'Translating...'}
                      </span>
                    )}
                  </p>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
