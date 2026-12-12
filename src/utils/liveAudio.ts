export interface PresetVoiceOption {
  id: string;
  display_name: string;
  gender?: string;
  language_code?: string;
  accent?: string;
  description?: string;
}

export const DEFAULT_PRESET_VOICES: PresetVoiceOption[] = [
  { id: 'Zephyr', display_name: 'Zephyr', gender: 'female', accent: 'Bright & Clear' },
  { id: 'Kore', display_name: 'Kore', gender: 'female', accent: 'Warm & Steady' },
  { id: 'Puck', display_name: 'Puck', gender: 'male', accent: 'Upbeat & Conversational' },
  { id: 'Charon', display_name: 'Charon', gender: 'male', accent: 'Calm & Deep' },
  { id: 'Fenrir', display_name: 'Fenrir', gender: 'male', accent: 'Crisp & Energetic' },
  { id: 'Aoede', display_name: 'Aoede', gender: 'female', accent: 'Natural & Expressive' },
];

export async function fetchPresetLiveVoices(): Promise<{
  voices: PresetVoiceOption[];
  errorCode?: string;
}> {
  try {
    const res = await fetch('/api/live/voices');
    const data = (await res.json().catch(() => ({}))) as {
      voices?: PresetVoiceOption[];
      code?: string;
    };
    const voices =
      Array.isArray(data.voices) && data.voices.length > 0
        ? data.voices
        : DEFAULT_PRESET_VOICES;
    return { voices, errorCode: data.code };
  } catch {
    return { voices: DEFAULT_PRESET_VOICES };
  }
}

export function buildWsUrl(path: string, params: Record<string, string>): string {
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const query = new URLSearchParams(params);
  return `${proto}//${window.location.host}${path}?${query.toString()}`;
}

function downsampleTo16k(input: Float32Array, sourceRate: number): Float32Array {
  if (sourceRate === 16000 || sourceRate <= 0) return input;
  const ratio = sourceRate / 16000;
  const outLen = Math.max(1, Math.floor(input.length / ratio));
  const out = new Float32Array(outLen);
  for (let i = 0; i < outLen; i++) {
    const pos = i * ratio;
    const idx = Math.floor(pos);
    const frac = pos - idx;
    const s0 = input[idx] ?? 0;
    const s1 = input[Math.min(input.length - 1, idx + 1)] ?? s0;
    out[i] = s0 + (s1 - s0) * frac;
  }
  return out;
}

export function pcmFloat32ToBase64(float32: Float32Array, sourceRate = 16000): {
  base64: string;
  rms: number;
} {
  const samples = downsampleTo16k(float32, sourceRate);
  const buffer = new ArrayBuffer(samples.length * 2);
  const view = new DataView(buffer);
  let sumSq = 0;

  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    sumSq += s * s;
    view.setInt16(i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }

  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }

  return {
    base64: btoa(binary),
    rms: Math.sqrt(sumSq / Math.max(1, samples.length)),
  };
}

function base64ToPcm24kFloat32(base64: string): Float32Array {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const view = new DataView(bytes.buffer);
  const sampleCount = Math.floor(len / 2);
  const float32 = new Float32Array(sampleCount);
  for (let i = 0; i < sampleCount; i++) {
    float32[i] = view.getInt16(i * 2, true) / 0x8000;
  }
  return float32;
}

export interface GaplessAudioPlayer {
  enqueuePcm24k: (base64: string) => void;
  interrupt: () => void;
  close: () => Promise<void>;
}

export function createGaplessPcm24kPlayer(
  onSpeakingChange?: (speaking: boolean) => void
): GaplessAudioPlayer {
  const outputCtx = new AudioContext({ sampleRate: 24000 });
  const activeSources = new Set<AudioBufferSourceNode>();
  let nextStartTime = 0;
  let closed = false;

  const updateSpeaking = () => {
    onSpeakingChange?.(activeSources.size > 0);
  };

  const enqueuePcm24k = (base64: string) => {
    if (closed) return;
    if (outputCtx.state === 'suspended') {
      void outputCtx.resume();
    }

    const samples = base64ToPcm24kFloat32(base64);
    if (samples.length === 0) return;

    const audioBuffer = outputCtx.createBuffer(1, samples.length, 24000);
    audioBuffer.copyToChannel(new Float32Array(samples), 0);

    const source = outputCtx.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(outputCtx.destination);

    const now = outputCtx.currentTime;
    if (nextStartTime < now) {
      nextStartTime = now + 0.02;
    }

    activeSources.add(source);
    updateSpeaking();

    source.onended = () => {
      activeSources.delete(source);
      if (activeSources.size === 0) {
        nextStartTime = Math.max(nextStartTime, outputCtx.currentTime);
      }
      updateSpeaking();
    };

    source.start(nextStartTime);
    nextStartTime += audioBuffer.duration;
  };

  const interrupt = () => {
    activeSources.forEach((src) => {
      try {
        src.stop();
        src.disconnect();
      } catch {
        // already stopped
      }
    });
    activeSources.clear();
    nextStartTime = 0;
    updateSpeaking();
  };

  const close = async () => {
    closed = true;
    interrupt();
    if (outputCtx.state !== 'closed') {
      await outputCtx.close().catch(() => {});
    }
  };

  return { enqueuePcm24k, interrupt, close };
}

export interface MicCaptureController {
  setMuted: (muted: boolean) => void;
  stop: () => Promise<void>;
}

export async function startMicPcm16kCapture(opts: {
  onChunk: (base64Pcm16k: string, level: number) => void;
}): Promise<MicCaptureController> {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error('Microphone access is not supported in this browser.');
  }

  const stream = await navigator.mediaDevices.getUserMedia({
    audio: {
      channelCount: 1,
      sampleRate: 16000,
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
    },
  });

  const inputCtx = new AudioContext({ sampleRate: 16000 });
  if (inputCtx.state === 'suspended') {
    await inputCtx.resume();
  }

  const source = inputCtx.createMediaStreamSource(stream);
  const processor = inputCtx.createScriptProcessor(4096, 1, 1);
  // Silent zero-gain sink keeps ScriptProcessor active without feeding mic back to speakers
  const silentGain = inputCtx.createGain();
  silentGain.gain.value = 0;

  let muted = false;
  let stopped = false;

  processor.onaudioprocess = (event) => {
    if (stopped || muted) {
      if (muted) opts.onChunk('', 0);
      return;
    }
    const channelData = event.inputBuffer.getChannelData(0);
    const { base64, rms } = pcmFloat32ToBase64(channelData, inputCtx.sampleRate);
    const level = Math.min(1, rms * 5.2);
    opts.onChunk(base64, level);
  };

  source.connect(processor);
  processor.connect(silentGain);
  silentGain.connect(inputCtx.destination);

  return {
    setMuted: (val: boolean) => {
      muted = val;
    },
    stop: async () => {
      stopped = true;
      try {
        processor.disconnect();
        source.disconnect();
        silentGain.disconnect();
      } catch {
        // ignore
      }
      stream.getTracks().forEach((track) => track.stop());
      if (inputCtx.state !== 'closed') {
        await inputCtx.close().catch(() => {});
      }
    },
  };
}
