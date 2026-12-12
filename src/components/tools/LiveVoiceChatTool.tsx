import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AudioLines,
  Copy,
  Download,
  Loader2,
  Mic,
  MicOff,
  PhoneOff,
  Send,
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

interface LiveVoiceChatToolProps {
  lang: Language;
  onRequestDownload?: (blob: Blob, filename: string, label: string) => void;
}

interface ChatTurn {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
}

const PERSONA_MODES: Array<{
  id: string;
  labelEn: string;
  labelBn: string;
  descEn: string;
  descBn: string;
}> = [
  {
    id: 'assistant',
    labelEn: 'Everyday Assistant',
    labelBn: 'সাধারণ ভয়েস সহায়ক',
    descEn: 'Quick natural answers & friendly talk',
    descBn: 'দৈনন্দিন প্রশ্ন, আইডিয়া ও স্বাভাবিক কথোপকথন',
  },
  {
    id: 'coach',
    labelEn: 'Speaking Coach',
    labelBn: 'ইংরেজি ও উচ্চারণ কোচ',
    descEn: 'Practice spoken English & clarity',
    descBn: 'ইংরেজিতে কথা বলার প্র্যাকটিস ও পরামর্শ',
  },
  {
    id: 'tutor',
    labelEn: 'Study & Code Tutor',
    labelBn: 'পড়াশোনা ও কোড টিউটর',
    descEn: 'Interactive explanations step by step',
    descBn: 'যেকোনো বিষয় সহজ ভাষায় ধাপে ধাপে বুঝুন',
  },
  {
    id: 'kitflow',
    labelEn: 'KitFlow Helper',
    labelBn: 'KitFlow টুল গাইড',
    descEn: 'Ask how to use Passport, PDF & QR tools',
    descBn: 'পাসপোর্ট ছবি, PDF বা QR টুলের ব্যবহার জানুন',
  },
];

function joinTurnChunk(prev: string, incoming: string): string {
  if (!prev) return incoming.trimStart();
  if (!incoming) return prev;
  if (/^[,.;:!?।]/.test(incoming) || /\s$/.test(prev) || /^\s/.test(incoming)) {
    return prev + incoming;
  }
  return `${prev} ${incoming}`;
}

export const LiveVoiceChatTool: React.FC<LiveVoiceChatToolProps> = ({
  lang,
  onRequestDownload,
}) => {
  const [persona, setPersona] = useState<string>('assistant');
  const [voiceName, setVoiceName] = useState<string>('Zephyr');
  const [thinkingMode, setThinkingMode] = useState<'minimal' | 'low'>('minimal');
  const [customPrompt, setCustomPrompt] = useState<string>('');
  const [voices, setVoices] = useState<PresetVoiceOption[]>(DEFAULT_PRESET_VOICES);

  const [connState, setConnState] = useState<'idle' | 'connecting' | 'live'>('idle');
  const [muted, setMuted] = useState<boolean>(false);
  const [micLevel, setMicLevel] = useState<number>(0);
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);
  const [isReasoning, setIsReasoning] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [textDraft, setTextDraft] = useState<string>('');
  const [copied, setCopied] = useState<boolean>(false);

  const [turns, setTurns] = useState<ChatTurn[]>([]);

  const wsRef = useRef<WebSocket | null>(null);
  const micRef = useRef<MicCaptureController | null>(null);
  const playerRef = useRef<GaplessAudioPlayer | null>(null);
  const activeRoleRef = useRef<'user' | 'assistant' | null>(null);
  const activeTurnIdRef = useRef<string | null>(null);
  const mutedRef = useRef<boolean>(false);
  const feedEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    void fetchPresetLiveVoices().then((res) => {
      if (res.voices.length > 0) setVoices(res.voices);
    });
  }, []);

  useEffect(() => {
    feedEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [turns]);

  const stopCall = useCallback(async () => {
    activeRoleRef.current = null;
    activeTurnIdRef.current = null;
    setMicLevel(0);
    setIsSpeaking(false);
    setIsReasoning(false);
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
      void stopCall();
    };
  }, [stopCall]);

  const appendTurnTranscript = useCallback((role: 'user' | 'assistant', chunk: string) => {
    const nowTime = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
    setTurns((prev) => {
      if (activeRoleRef.current === role && activeTurnIdRef.current) {
        return prev.map((t) =>
          t.id === activeTurnIdRef.current
            ? { ...t, text: joinTurnChunk(t.text, chunk) }
            : t
        );
      }
      const newId = `turn-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      activeRoleRef.current = role;
      activeTurnIdRef.current = newId;
      return [...prev, { id: newId, role, text: chunk.trimStart(), timestamp: nowTime }];
    });
  }, []);

  const startCall = async () => {
    await stopCall();
    setErrorMsg(null);
    setConnState('connecting');
    setMuted(false);
    mutedRef.current = false;

    try {
      const player = createGaplessPcm24kPlayer((speaking) => {
        setIsSpeaking(speaking);
      });
      playerRef.current = player;

      const wsUrl = buildWsUrl('/ws/live-voice', {
        voice: voiceName,
        lang,
        persona,
        thinking: thinkingMode,
        prompt: customPrompt.trim(),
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
            status?: string;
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
            if (activeRoleRef.current === 'assistant') {
              activeRoleRef.current = null;
              activeTurnIdRef.current = null;
            }
            return;
          }

          if (msg.type === 'turnComplete') {
            activeRoleRef.current = null;
            activeTurnIdRef.current = null;
            return;
          }

          if (msg.type === 'interactionStatus') {
            setIsReasoning(msg.status === 'IN_PROGRESS');
            return;
          }

          if (msg.type === 'inputTranscript' && msg.text) {
            appendTurnTranscript('user', msg.text);
            return;
          }

          if (msg.type === 'outputTranscript' && msg.text) {
            appendTurnTranscript('assistant', msg.text);
            return;
          }

          if (msg.type === 'error') {
            setErrorMsg(
              msg.message ||
                (lang === 'bn' ? 'ভয়েস সেশনে ত্রুটি হয়েছে।' : 'Live voice session error.')
            );
            void stopCall();
          }
        } catch {
          // ignore invalid JSON frames
        }
      };

      ws.onerror = () => {
        setErrorMsg(
          lang === 'bn'
            ? 'লাইভ ভয়েস সার্ভারে সংযোগ করা যায়নি।'
            : 'Unable to connect to the Live Voice server.'
        );
        void stopCall();
      };

      ws.onclose = () => {
        if (wsRef.current === ws) {
          void stopCall();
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
      await stopCall();
    }
  };

  const toggleMute = () => {
    const next = !muted;
    mutedRef.current = next;
    setMuted(next);
    micRef.current?.setMuted(next);
  };

  const handleSendText = (e: React.FormEvent) => {
    e.preventDefault();
    const txt = textDraft.trim();
    if (!txt || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
    wsRef.current.send(JSON.stringify({ text: txt }));
    const nowTime = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
    activeRoleRef.current = null;
    activeTurnIdRef.current = null;
    setTurns((prev) => [
      ...prev,
      { id: `txt-${Date.now()}`, role: 'user', text: txt, timestamp: nowTime },
    ]);
    setTextDraft('');
  };

  const buildChatLog = (): string => {
    return turns
      .map(
        (t) =>
          `[${t.timestamp}] ${t.role === 'user' ? 'You' : 'Assistant'}: ${t.text}`
      )
      .join('\n\n');
  };

  const handleCopyAll = async () => {
    const text = buildChatLog();
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleDownloadLog = () => {
    const text = buildChatLog();
    if (!text) return;
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const filename = 'live-voice-conversation.txt';
    if (onRequestDownload) {
      onRequestDownload(blob, filename, 'Voice Conversation Transcript (.txt)');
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
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-indigo-200/80 bg-gradient-to-r from-indigo-50 via-violet-50/70 to-fuchsia-50 p-4 dark:border-indigo-900/50 dark:from-indigo-950/40 dark:via-violet-950/30 dark:to-fuchsia-950/30">
        <div className="flex items-start gap-3">
          <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-xs">
            <AudioLines className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-sm font-bold text-slate-900 sm:text-base dark:text-white">
              {lang === 'bn'
                ? 'রিয়েল-টাইম ভয়েস কথোপকথন স্টুডিও'
                : 'Real-Time AI Voice Conversations'}
            </h2>
            <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
              {lang === 'bn'
                ? 'সরাসরি মুখে কথা বলুন—কথা শেষ হওয়ামাত্র প্রাকৃতিক কণ্ঠে উত্তর পাবেন এবং কথার মাঝে থামাতেও পারবেন।'
                : 'Have fluid, natural two-way voice conversations with instant audio replies and automatic interruption support.'}
            </p>
          </div>
        </div>

        {/* Live Status Pill */}
        <div className="flex items-center gap-2 rounded-xl border border-indigo-200 bg-white/90 px-3 py-1.5 dark:border-indigo-900/60 dark:bg-slate-900">
          <span
            className={`h-2.5 w-2.5 rounded-full ${
              connState === 'live'
                ? isSpeaking
                  ? 'animate-pulse bg-violet-600'
                  : 'animate-pulse bg-emerald-500'
                : connState === 'connecting'
                ? 'animate-ping bg-amber-500'
                : 'bg-slate-300 dark:bg-slate-700'
            }`}
          />
          <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
            {connState === 'connecting'
              ? lang === 'bn'
                ? 'সংযোগ হচ্ছে...'
                : 'Connecting...'
              : connState === 'live'
              ? isSpeaking
                ? lang === 'bn'
                  ? 'উত্তর দিচ্ছে'
                  : 'Speaking'
                : isReasoning
                ? lang === 'bn'
                  ? 'ভাবছে...'
                  : 'Thinking...'
                : muted
                ? lang === 'bn'
                  ? 'মিউট'
                  : 'Mic Muted'
                : lang === 'bn'
                ? 'কথা বলুন...'
                : 'Listening...'
              : lang === 'bn'
              ? 'কলের জন্য প্রস্তুত'
              : 'Ready to Talk'}
          </span>
        </div>
      </div>

      {/* Persona & Voice Setup */}
      <div className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 lg:grid-cols-12 dark:border-slate-800 dark:bg-slate-950/60">
        {/* Persona selector */}
        <div className="space-y-2 lg:col-span-6">
          <span className="block text-xs font-bold text-slate-800 dark:text-slate-200">
            {lang === 'bn' ? 'কথোপকথনের ধরন বেছে নিন' : 'Conversation Mode'}
          </span>
          <div className="grid grid-cols-2 gap-2">
            {PERSONA_MODES.map((m) => {
              const active = persona === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  disabled={connState !== 'idle'}
                  onClick={() => setPersona(m.id)}
                  className={`rounded-xl border p-2.5 text-left transition-all disabled:opacity-60 ${
                    active
                      ? 'border-indigo-600 bg-indigo-50/90 text-indigo-950 ring-1 ring-indigo-300 dark:border-indigo-500 dark:bg-indigo-950/60 dark:text-white dark:ring-indigo-800'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-indigo-300 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
                  }`}
                >
                  <div className="text-xs font-bold">
                    {lang === 'bn' ? m.labelBn : m.labelEn}
                  </div>
                  <div className="mt-0.5 line-clamp-1 text-[11px] text-slate-500 dark:text-slate-400">
                    {lang === 'bn' ? m.descBn : m.descEn}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Voice + Thinking + Custom prompt */}
        <div className="space-y-2.5 lg:col-span-6">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div>
              <label
                htmlFor="voice-chat-speaker"
                className="block text-xs font-bold text-slate-800 dark:text-slate-200"
              >
                {lang === 'bn' ? 'অ্যাসিস্ট্যান্ট ভয়েস' : 'Assistant Voice'}
              </label>
              <select
                id="voice-chat-speaker"
                value={voiceName}
                disabled={connState !== 'idle'}
                onChange={(e) => setVoiceName(e.target.value)}
                className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-900 focus:border-indigo-600 focus:outline-none disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              >
                {voices.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.display_name}
                    {v.accent ? ` · ${v.accent}` : ''}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <span className="block text-xs font-bold text-slate-800 dark:text-slate-200">
                {lang === 'bn' ? 'উত্তরের গতি ও গভীরতা' : 'Response Mode'}
              </span>
              <div className="mt-1 grid grid-cols-2 gap-1 rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-700 dark:bg-slate-900">
                <button
                  type="button"
                  disabled={connState !== 'idle'}
                  onClick={() => setThinkingMode('minimal')}
                  className={`h-8 rounded-lg text-[11px] font-semibold transition-colors disabled:opacity-60 ${
                    thinkingMode === 'minimal'
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  {lang === 'bn' ? 'তাৎক্ষণিক' : 'Instant'}
                </button>
                <button
                  type="button"
                  disabled={connState !== 'idle'}
                  onClick={() => setThinkingMode('low')}
                  className={`h-8 rounded-lg text-[11px] font-semibold transition-colors disabled:opacity-60 ${
                    thinkingMode === 'low'
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  {lang === 'bn' ? 'গভীর চিন্তা' : 'Thoughtful'}
                </button>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
            <div className="flex-1">
              <label
                htmlFor="voice-custom-prompt"
                className="block text-xs font-bold text-slate-800 dark:text-slate-200"
              >
                {lang === 'bn' ? 'কাস্টম নির্দেশনা (ঐচ্ছিক)' : 'Custom Role / Topic (Optional)'}
              </label>
              <input
                id="voice-custom-prompt"
                type="text"
                value={customPrompt}
                disabled={connState !== 'idle'}
                onChange={(e) => setCustomPrompt(e.target.value)}
                placeholder={
                  lang === 'bn'
                    ? 'যেমন: চাকরির ইন্টারভিউ প্র্যাকটিস...'
                    : 'e.g. Mock job interviewer for a designer role'
                }
                className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>

            <div className="flex items-center gap-2">
              {connState === 'idle' ? (
                <button
                  type="button"
                  onClick={startCall}
                  className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm transition-all hover:from-indigo-700 hover:to-violet-700 sm:w-auto"
                >
                  <Mic className="h-4 w-4" />
                  <span>{lang === 'bn' ? 'ভয়েস কল শুরু করুন' : 'Start Voice Chat'}</span>
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={toggleMute}
                    aria-label={muted ? 'Unmute mic' : 'Mute mic'}
                    className={`inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors ${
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
                    onClick={() => void stopCall()}
                    className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-rose-700"
                  >
                    {connState === 'connecting' ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <PhoneOff className="h-4 w-4" />
                    )}
                    <span>{lang === 'bn' ? 'কল শেষ করুন' : 'End Call'}</span>
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Live Mic & Voice Orb Bar */}
      {connState === 'live' && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-indigo-200/80 bg-indigo-50/70 px-4 py-2.5 dark:border-indigo-900/50 dark:bg-indigo-950/30">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-indigo-600 text-white">
              {isSpeaking ? <Volume2 className="h-4 w-4 animate-pulse" /> : <Mic className="h-4 w-4" />}
            </div>
            <div>
              <p className="text-xs font-bold text-slate-900 dark:text-white">
                {isSpeaking
                  ? lang === 'bn'
                    ? `${voiceName} কথা বলছে — থামাতে আপনি কথা বললেই হবে`
                    : `${voiceName} is speaking — just talk anytime to interrupt`
                  : lang === 'bn'
                  ? 'এখন কথা বলুন, আমি শুনছি...'
                  : 'Go ahead, speak naturally — I am listening'}
              </p>
              <div className="mt-1 h-1.5 w-44 overflow-hidden rounded-full bg-indigo-200/70 dark:bg-indigo-900">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-indigo-600 to-violet-600 transition-all duration-75"
                  style={{ width: `${Math.round(Math.max(6, (isSpeaking ? 0.85 : micLevel) * 100))}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
          {errorMsg}
        </div>
      )}

      {/* Live Conversation Transcript Feed + Optional Mid-Call Text Prompt */}
      <div className="rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
          <span className="text-xs font-bold text-slate-900 dark:text-white">
            {lang === 'bn' ? 'লাইভ কথোপকথন ও ট্রান্সক্রিপ্ট' : 'Live Conversation Feed'}
          </span>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={turns.length === 0}
              onClick={handleCopyAll}
              className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-slate-200 px-2.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <Copy className="h-3 w-3" />
              <span>{copied ? (lang === 'bn' ? 'কপি হয়েছে' : 'Copied') : lang === 'bn' ? 'কপি' : 'Copy'}</span>
            </button>
            <button
              type="button"
              disabled={turns.length === 0}
              onClick={handleDownloadLog}
              className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-slate-200 px-2.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <Download className="h-3 w-3" />
              <span>.TXT</span>
            </button>
            <button
              type="button"
              disabled={turns.length === 0}
              onClick={() => {
                setTurns([]);
                activeRoleRef.current = null;
                activeTurnIdRef.current = null;
              }}
              aria-label="Clear chat feed"
              className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-slate-200 px-2.5 text-[11px] font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800"
            >
              <Trash2 className="h-3 w-3" />
            </button>
          </div>
        </div>

        <div className="max-h-[360px] min-h-[210px] space-y-3 overflow-y-auto p-4">
          {turns.length === 0 ? (
            <div className="flex min-h-[170px] flex-col items-center justify-center text-center">
              <AudioLines className="h-9 w-9 text-slate-300 dark:text-slate-700" />
              <p className="mt-2.5 text-xs font-semibold text-slate-600 dark:text-slate-400">
                {lang === 'bn'
                  ? 'কথা শুরু করতে উপরের "ভয়েস কল শুরু করুন" বাটনে ক্লিক করুন'
                  : 'Click "Start Voice Chat" above to begin speaking with the assistant'}
              </p>
              <p className="mt-1 text-[11px] text-slate-400 dark:text-slate-500">
                {lang === 'bn'
                  ? 'বাংলা, ইংরেজি বা যেকোনো ভাষায় স্বাভাবিক ভয়েস কথোপকথন করতে পারবেন'
                  : 'Natural two-way voice responses with live automatic transcription'}
              </p>
            </div>
          ) : (
            turns.map((turn) => {
              const isUser = turn.role === 'user';
              return (
                <div
                  key={turn.id}
                  className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                      isUser
                        ? 'bg-indigo-600 text-white'
                        : 'border border-slate-200 bg-slate-50 text-slate-900 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100'
                    }`}
                  >
                    <div
                      className={`mb-0.5 flex items-center gap-2 text-[10px] font-semibold ${
                        isUser ? 'text-indigo-100' : 'text-indigo-600 dark:text-indigo-400'
                      }`}
                    >
                      <span>{isUser ? (lang === 'bn' ? 'আপনি' : 'You') : voiceName}</span>
                      <span>{turn.timestamp}</span>
                    </div>
                    <p>{turn.text}</p>
                  </div>
                </div>
              );
            })
          )}
          <div ref={feedEndRef} />
        </div>

        {/* Optional typed text follow-up while call is active */}
        {connState === 'live' && (
          <form
            onSubmit={handleSendText}
            className="flex items-center gap-2 border-t border-slate-200 px-3 py-2.5 dark:border-slate-800"
          >
            <input
              type="text"
              value={textDraft}
              onChange={(e) => setTextDraft(e.target.value)}
              placeholder={
                lang === 'bn'
                  ? 'কলের ভেতর লিখে প্রশ্ন বা বার্তা পাঠান...'
                  : 'Optionally type a message during the voice call...'
              }
              className="h-9 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
            <button
              type="submit"
              disabled={!textDraft.trim()}
              aria-label="Send message"
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-40"
            >
              <Send className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{lang === 'bn' ? 'পাঠান' : 'Send'}</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
