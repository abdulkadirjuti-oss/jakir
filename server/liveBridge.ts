import type { Server as HttpServer, IncomingMessage } from 'http';
import type { Request, Response } from 'express';
import {
  GoogleGenAI,
  type LiveServerMessage,
  Modality,
  ThinkingLevel,
} from '@google/genai';
import { WebSocket, WebSocketServer } from 'ws';

// Live API (BidiGenerateContent) and /voices require v1beta on @google/genai >= 3.0.0.
export const liveAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

export interface LiveVoiceOption {
  id: string;
  display_name: string;
  gender?: string;
  language_code?: string;
  accent?: string;
  description?: string;
}

const FALLBACK_VOICES: LiveVoiceOption[] = [
  { id: 'Zephyr', display_name: 'Zephyr', gender: 'female', accent: 'Bright & Clear' },
  { id: 'Kore', display_name: 'Kore', gender: 'female', accent: 'Warm & Steady' },
  { id: 'Puck', display_name: 'Puck', gender: 'male', accent: 'Upbeat & Conversational' },
  { id: 'Charon', display_name: 'Charon', gender: 'male', accent: 'Calm & Deep' },
  { id: 'Fenrir', display_name: 'Fenrir', gender: 'male', accent: 'Crisp & Energetic' },
  { id: 'Aoede', display_name: 'Aoede', gender: 'female', accent: 'Natural & Expressive' },
];

let cachedVoices: { expiresAt: number; voices: LiveVoiceOption[] } | null = null;

export async function listLiveVoicesHandler(req: Request, res: Response) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return res.status(503).json({
      error:
        'GEMINI_API_KEY is not configured on the server. Check Settings > Secrets.',
      code: 'MISSING_API_KEY',
      voices: FALLBACK_VOICES,
    });
  }

  if (cachedVoices && Date.now() < cachedVoices.expiresAt) {
    return res.status(200).json({ voices: cachedVoices.voices });
  }

  try {
    const { voices = [] } = await liveAi.voices.list({
      type: ['prebuilt'],
      page_size: 40,
    });

    const formatted: LiveVoiceOption[] = voices
      .filter((v) => typeof v.id === 'string' && v.id.trim().length > 0)
      .slice(0, 30)
      .map((v) => ({
        id: v.id as string,
        display_name: (v.display_name as string) || (v.id as string),
        gender: typeof v.gender === 'string' ? v.gender : undefined,
        language_code: typeof v.language_code === 'string' ? v.language_code : undefined,
        accent: typeof v.accent === 'string' ? v.accent : undefined,
        description: typeof v.description === 'string' ? v.description : undefined,
      }));

    const finalVoices = formatted.length > 0 ? formatted : FALLBACK_VOICES;
    cachedVoices = {
      expiresAt: Date.now() + 10 * 60 * 1000,
      voices: finalVoices,
    };
    return res.status(200).json({ voices: finalVoices });
  } catch {
    return res.status(200).json({ voices: FALLBACK_VOICES, fallback: true });
  }
}

function sendJson(ws: WebSocket, payload: Record<string, unknown>): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function buildVoiceSystemInstruction(
  persona: string,
  lang: string,
  customPrompt: string
): string {
  const custom = customPrompt.trim().slice(0, 320);
  const langGuide =
    lang === 'bn'
      ? 'Respond naturally in Bengali by default unless the user speaks in English or asks for another language. Keep replies concise, warm, and conversational for live voice listening.'
      : 'Respond naturally and concisely for real-time voice conversation. Match the user language seamlessly (English, Bengali, or any language they speak).';

  if (custom) {
    return `${custom}\n${langGuide}`;
  }

  switch (persona) {
    case 'coach':
      return `You are a friendly, encouraging English & bilingual communication coach. Speak clearly, offer gentle pronunciation or phrasing tips only when helpful, and keep the conversation flowing naturally. ${langGuide}`;
    case 'tutor':
      return `You are a patient interactive study and coding tutor. Explain concepts clearly with everyday analogies and step-by-step clarity suited for spoken dialogue. ${langGuide}`;
    case 'kitflow':
      return `You are the KitFlow Live Voice Assistant inside the KitFlow online utility workspace (Photo & Passport Studio, PDF Studio, Video Frame & Audio, QR Studio, Invoice Maker, EMI & Age Calculators). Help users accomplish tasks quickly or chat naturally about anything. ${langGuide}`;
    default:
      return `You are a helpful, friendly, low-latency voice assistant. Give clear, natural spoken responses without markdown formatting or bullet symbols. ${langGuide}`;
  }
}

async function handleLiveTranslateConnection(clientWs: WebSocket, url: URL): Promise<void> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    sendJson(clientWs, {
      type: 'error',
      code: 'MISSING_API_KEY',
      message: 'GEMINI_API_KEY is not configured on the server. Check Settings > Secrets.',
    });
    clientWs.close(1008, 'Missing API key');
    return;
  }

  const targetLanguageCode = (url.searchParams.get('target') || 'en').trim().slice(0, 20);
  const echoTargetLanguage = url.searchParams.get('echo') === 'true';
  const voiceParam = (url.searchParams.get('voice') || '').trim().slice(0, 64);
  const glossary = (url.searchParams.get('glossary') || '').trim().slice(0, 240);

  let clientClosed = false;
  let sessionRef: Awaited<ReturnType<typeof liveAi.live.connect>> | null = null;

  const config: Record<string, unknown> = {
    responseModalities: [Modality.AUDIO],
    inputAudioTranscription: {},
    outputAudioTranscription: {},
    translationConfig: {
      targetLanguageCode,
      echoTargetLanguage,
    },
  };

  // Preset voice only; omit speechConfig when mirroring speaker's own voice
  if (voiceParam && voiceParam !== 'mirror' && !voiceParam.startsWith('voice_')) {
    config.speechConfig = {
      voiceConfig: { prebuiltVoiceConfig: { voiceName: voiceParam } },
    };
  }

  if (glossary) {
    config.systemInstruction = `Translate accurately while keeping these terms consistent: ${glossary}`;
  }

  const sessionPromise = liveAi.live
    .connect({
      model: 'gemini-4-live-translate',
      config: config as never,
      callbacks: {
        onopen: () => {
          sendJson(clientWs, { type: 'ready', mode: 'translate', targetLanguageCode });
        },
        onmessage: (message: LiveServerMessage) => {
          const content = message.serverContent;
          if (content?.inputTranscription?.text) {
            sendJson(clientWs, {
              type: 'inputTranscript',
              text: content.inputTranscription.text,
            });
          }
          if (content?.outputTranscription?.text) {
            sendJson(clientWs, {
              type: 'outputTranscript',
              text: content.outputTranscription.text,
            });
          }
          for (const part of content?.modelTurn?.parts ?? []) {
            if (part.inlineData?.data) {
              sendJson(clientWs, { type: 'audio', data: part.inlineData.data });
            }
          }
          if (content?.interrupted) {
            sendJson(clientWs, { type: 'interrupted' });
          }
          if (content?.turnComplete) {
            sendJson(clientWs, { type: 'turnComplete' });
          }
        },
        onerror: (err) => {
          const msg =
            err instanceof Error
              ? err.message
              : typeof (err as { message?: string })?.message === 'string'
              ? (err as { message: string }).message
              : 'Live translation stream error.';
          sendJson(clientWs, { type: 'error', message: msg });
        },
        onclose: () => {
          if (!clientClosed && clientWs.readyState === WebSocket.OPEN) {
            sendJson(clientWs, { type: 'closed' });
            clientWs.close();
          }
        },
      },
    })
    .then((session) => {
      sessionRef = session;
      if (clientClosed) {
        session.close();
        return null;
      }
      return session;
    })
    .catch((err) => {
      const msg = err instanceof Error ? err.message : 'Failed to connect Live Translation.';
      sendJson(clientWs, { type: 'error', message: msg });
      if (clientWs.readyState === WebSocket.OPEN) clientWs.close();
      return null;
    });

  clientWs.on('message', (raw) => {
    try {
      const msg = JSON.parse(raw.toString()) as { audio?: string };
      if (typeof msg.audio === 'string' && msg.audio.length > 0) {
        void sessionPromise.then((s) => {
          if (!s || clientClosed) return;
          s.sendRealtimeInput({
            audio: { data: msg.audio as string, mimeType: 'audio/pcm;rate=16000' },
          });
        });
      }
    } catch {
      // ignore malformed frames
    }
  });

  clientWs.on('close', () => {
    clientClosed = true;
    try {
      sessionRef?.close();
    } catch {
      // ignore
    }
  });
}

async function handleLiveVoiceConnection(clientWs: WebSocket, url: URL): Promise<void> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    sendJson(clientWs, {
      type: 'error',
      code: 'MISSING_API_KEY',
      message: 'GEMINI_API_KEY is not configured on the server. Check Settings > Secrets.',
    });
    clientWs.close(1008, 'Missing API key');
    return;
  }

  const voiceName = (url.searchParams.get('voice') || 'Zephyr').trim().slice(0, 64);
  const lang = (url.searchParams.get('lang') || 'en').trim();
  const persona = (url.searchParams.get('persona') || 'assistant').trim();
  const thinking = (url.searchParams.get('thinking') || 'minimal').trim();
  const customPrompt = url.searchParams.get('prompt') || '';

  let clientClosed = false;
  let sessionRef: Awaited<ReturnType<typeof liveAi.live.connect>> | null = null;

  const config: Record<string, unknown> = {
    responseModalities: [Modality.AUDIO],
    speechConfig: {
      voiceConfig: { prebuiltVoiceConfig: { voiceName } },
    },
    inputAudioTranscription: {},
    outputAudioTranscription: {},
    systemInstruction: buildVoiceSystemInstruction(persona, lang, customPrompt),
  };

  if (thinking === 'low') {
    config.thinkingConfig = { thinkingLevel: ThinkingLevel.LOW };
  }

  const sessionPromise = liveAi.live
    .connect({
      model: 'gemini-4-live',
      config: config as never,
      callbacks: {
        onopen: () => {
          sendJson(clientWs, { type: 'ready', mode: 'voice', voiceName });
        },
        onmessage: (message: LiveServerMessage) => {
          const content = message.serverContent;
          if (content?.inputTranscription?.text) {
            sendJson(clientWs, {
              type: 'inputTranscript',
              text: content.inputTranscription.text,
            });
          }
          if (content?.outputTranscription?.text) {
            sendJson(clientWs, {
              type: 'outputTranscript',
              text: content.outputTranscription.text,
            });
          }
          for (const part of content?.modelTurn?.parts ?? []) {
            if (part.inlineData?.data) {
              sendJson(clientWs, { type: 'audio', data: part.inlineData.data });
            }
          }
          if (content?.interrupted) {
            sendJson(clientWs, { type: 'interrupted' });
          }
          if (content?.turnComplete) {
            sendJson(clientWs, { type: 'turnComplete' });
          }
          if (content?.interactionStatus) {
            sendJson(clientWs, {
              type: 'interactionStatus',
              status: content.interactionStatus,
            });
          }
        },
        onerror: (err) => {
          const msg =
            err instanceof Error
              ? err.message
              : typeof (err as { message?: string })?.message === 'string'
              ? (err as { message: string }).message
              : 'Live voice session error.';
          sendJson(clientWs, { type: 'error', message: msg });
        },
        onclose: () => {
          if (!clientClosed && clientWs.readyState === WebSocket.OPEN) {
            sendJson(clientWs, { type: 'closed' });
            clientWs.close();
          }
        },
      },
    })
    .then((session) => {
      sessionRef = session;
      if (clientClosed) {
        session.close();
        return null;
      }
      return session;
    })
    .catch((err) => {
      const msg = err instanceof Error ? err.message : 'Failed to connect Gemini Live.';
      sendJson(clientWs, { type: 'error', message: msg });
      if (clientWs.readyState === WebSocket.OPEN) clientWs.close();
      return null;
    });

  clientWs.on('message', (raw) => {
    try {
      const msg = JSON.parse(raw.toString()) as {
        audio?: string;
        text?: string;
        systemInstruction?: string;
      };
      if (typeof msg.audio === 'string' && msg.audio.length > 0) {
        void sessionPromise.then((s) => {
          if (!s || clientClosed) return;
          s.sendRealtimeInput({
            audio: { data: msg.audio as string, mimeType: 'audio/pcm;rate=16000' },
          });
        });
      } else if (typeof msg.text === 'string' && msg.text.trim().length > 0) {
        void sessionPromise.then((s) => {
          if (!s || clientClosed) return;
          s.sendRealtimeInput({ text: msg.text!.trim() });
        });
      } else if (typeof msg.systemInstruction === 'string' && msg.systemInstruction.trim()) {
        void sessionPromise.then((s) => {
          if (!s || clientClosed) return;
          s.sendContextUpdate({ systemInstruction: msg.systemInstruction!.trim() });
        });
      }
    } catch {
      // ignore malformed frames
    }
  });

  clientWs.on('close', () => {
    clientClosed = true;
    try {
      sessionRef?.close();
    } catch {
      // ignore
    }
  });
}

export function attachLiveWebSocketServer(httpServer: HttpServer): void {
  const wss = new WebSocketServer({ noServer: true });

  httpServer.on('upgrade', (request: IncomingMessage, socket, head) => {
    let url: URL;
    try {
      url = new URL(request.url || '/', 'http://localhost');
    } catch {
      return;
    }

    if (url.pathname !== '/ws/live-translate' && url.pathname !== '/ws/live-voice') {
      return;
    }

    wss.handleUpgrade(request, socket, head, (ws) => {
      if (url.pathname === '/ws/live-translate') {
        void handleLiveTranslateConnection(ws, url);
      } else {
        void handleLiveVoiceConnection(ws, url);
      }
    });
  });
}
