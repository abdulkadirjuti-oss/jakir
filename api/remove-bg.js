import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

function clampCoord(val) {
  const n = Math.round(Number(val));
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(1000, n));
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return res.status(503).json({
      error:
        'GEMINI_API_KEY is not configured on the server. Check Settings > Secrets (or Vercel Environment Variables).',
      code: 'MISSING_API_KEY',
    });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
    const imageBase64 = typeof body.imageBase64 === 'string' ? body.imageBase64.trim() : '';
    const mimeType = typeof body.mimeType === 'string' ? body.mimeType.trim() : 'image/jpeg';

    if (!imageBase64 || imageBase64.length > 8_000_000) {
      return res.status(400).json({ error: 'Invalid or oversized image payload.' });
    }
    if (!ALLOWED_MIME_TYPES.has(mimeType)) {
      return res.status(400).json({ error: 'Unsupported image MIME type.' });
    }

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const promptParts = [
      {
        inlineData: {
          mimeType,
          data: imageBase64,
        },
      },
      {
        text:
          'Analyze the main foreground subject in this photo for studio background removal.\n' +
          'Return JSON with:\n' +
          '- subjectLabel: short description (e.g. "young man portrait", "woman", "product bottle")\n' +
          '- isPortrait: true if the primary subject is a human portrait / person / passport headshot\n' +
          '- backgroundType: "uniform" (solid studio wall), "gradient", "textured", or "complex"\n' +
          '- boundingBox: normalized 0..1000 {ymin, xmin, ymax, xmax} enclosing the subject\n' +
          '- backgroundColors: 2 to 5 dominant background hex colors (#RRGGBB)\n' +
          '- foregroundColors: 2 to 5 dominant subject edge hex colors (#RRGGBB)',
      },
    ];

    const genConfig = {
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          subjectLabel: { type: Type.STRING },
          isPortrait: { type: Type.BOOLEAN },
          backgroundType: {
            type: Type.STRING,
            enum: ['uniform', 'gradient', 'textured', 'complex'],
          },
          boundingBox: {
            type: Type.OBJECT,
            properties: {
              ymin: { type: Type.INTEGER },
              xmin: { type: Type.INTEGER },
              ymax: { type: Type.INTEGER },
              xmax: { type: Type.INTEGER },
            },
            required: ['ymin', 'xmin', 'ymax', 'xmax'],
          },
          backgroundColors: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          foregroundColors: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
        },
        required: ['subjectLabel', 'isPortrait', 'backgroundType', 'boundingBox'],
      },
    };

    let response;
    try {
      response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: { parts: promptParts },
        config: genConfig,
      });
    } catch (primaryErr) {
      const msg = primaryErr instanceof Error ? primaryErr.message : '';
      const status = typeof primaryErr?.status === 'number' ? primaryErr.status : 0;
      if (status === 503 || status === 429 || /high demand|UNAVAILABLE|overloaded/i.test(msg)) {
        response = await ai.models.generateContent({
          model: 'gemini-3.5-flash-lite',
          contents: { parts: promptParts },
          config: genConfig,
        });
      } else {
        throw primaryErr;
      }
    }

    const rawText = (response.text || '{}').trim();
    const parsed = JSON.parse(rawText);

    return res.status(200).json({
      subjectLabel: parsed.subjectLabel || 'subject',
      isPortrait: Boolean(parsed.isPortrait),
      backgroundType: parsed.backgroundType || 'complex',
      boundingBox: parsed.boundingBox
        ? {
            ymin: clampCoord(parsed.boundingBox.ymin),
            xmin: clampCoord(parsed.boundingBox.xmin),
            ymax: clampCoord(parsed.boundingBox.ymax),
            xmax: clampCoord(parsed.boundingBox.xmax),
          }
        : { ymin: 0, xmin: 0, ymax: 1000, xmax: 1000 },
      backgroundColors: Array.isArray(parsed.backgroundColors) ? parsed.backgroundColors : [],
      foregroundColors: Array.isArray(parsed.foregroundColors) ? parsed.foregroundColors : [],
    });
  } catch (err) {
    const status = typeof err?.status === 'number' ? err.status : 500;
    const message =
      err instanceof Error ? err.message : 'Failed to analyze image background with Gemini.';
    return res.status(status >= 400 && status < 600 ? status : 500).json({ error: message });
  }
}
