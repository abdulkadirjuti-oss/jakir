import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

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

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: {
        parts: [
          {
            inlineData: {
              mimeType,
              data: imageBase64,
            },
          },
          {
            text:
              'Precisely segment the main foreground subject (person, portrait, or main object) from the background. ' +
              'Return normalized 0..1000 integer coordinates. ' +
              'In `contourPolygons`, provide 1 or more tight clockwise outer boundary polygons with 32 to 64 vertices ' +
              'hugging hair, ears, jawline, neck, collar, shoulders, sleeves, arms, and body edge so NO background leaks inside. ' +
              'In `innerHoles`, list any enclosed background gaps (such as space between bent arm and waist) if visible, otherwise empty array. ' +
              'Also list 3-6 representative background hex colors and 3-6 foreground subject hex colors.',
          },
        ],
      },
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            subjectLabel: { type: Type.STRING },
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
            contourPolygons: {
              type: Type.ARRAY,
              items: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    x: { type: Type.INTEGER },
                    y: { type: Type.INTEGER },
                  },
                  required: ['x', 'y'],
                },
              },
            },
            innerHoles: {
              type: Type.ARRAY,
              items: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    x: { type: Type.INTEGER },
                    y: { type: Type.INTEGER },
                  },
                  required: ['x', 'y'],
                },
              },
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
          required: ['subjectLabel', 'boundingBox', 'contourPolygons'],
        },
      },
    });

    const rawText = (response.text || '{}').trim();
    const parsed = JSON.parse(rawText);

    if (!Array.isArray(parsed.contourPolygons) || parsed.contourPolygons.length === 0) {
      return res.status(422).json({
        error: 'Could not detect a clear foreground subject contour in this photo.',
      });
    }

    return res.status(200).json(parsed);
  } catch (err) {
    const status = typeof err?.status === 'number' ? err.status : 500;
    const message =
      err instanceof Error ? err.message : 'Failed to analyze image background with Gemini.';
    return res.status(status >= 400 && status < 600 ? status : 500).json({ error: message });
  }
}
