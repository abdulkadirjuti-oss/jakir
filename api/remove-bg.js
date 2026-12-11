import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

function clampCoord(val) {
  const n = Math.round(Number(val));
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(1000, n));
}

function sanitizePolygons(rawPolys) {
  if (!Array.isArray(rawPolys)) return [];
  return rawPolys
    .filter((poly) => Array.isArray(poly) && poly.length >= 3)
    .map((poly) =>
      poly.map((pt) => ({
        x: clampCoord(pt?.x),
        y: clampCoord(pt?.y),
      }))
    );
}

function sanitizeBoxes(rawBoxes) {
  if (!Array.isArray(rawBoxes)) return [];
  return rawBoxes
    .filter((b) => b && typeof b === 'object')
    .map((b) => ({
      ymin: clampCoord(b.ymin),
      xmin: clampCoord(b.xmin),
      ymax: clampCoord(b.ymax),
      xmax: clampCoord(b.xmax),
    }))
    .filter((b) => b.ymax > b.ymin && b.xmax > b.xmin);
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
              'You are a precision Photoshop segmentation engine. Trace the EXACT silhouette of the main foreground subject(s) (person, portrait, clothing, hair, held objects, or main product) to separate it 100% cleanly from the background. ' +
              'Return normalized 0..1000 integer coordinates (0=top/left, 1000=bottom/right).\n\n' +
              'CRITICAL ACCURACY RULES:\n' +
              '1. `contourPolygons`: Provide 1 or more high-density clockwise boundary polygons with **70 to 130 vertices**! Place extra vertices around complex curves: top of hair/curls, ears, jawline, neck, shirt collar, fingers, sleeves, and bottom edge touching frame border (if cropped at bottom/sides, trace along y=1000 or x=0/1000 cleanly).\n' +
              '2. Never cut inside ears, hair tips, shoulders, or elbows, AND do not leave wide wall triangles outside the silhouette.\n' +
              '3. `innerHoles`: Explicitly trace EVERY background pocket completely enclosed inside the subject (gap between bent arm and torso/waist, between neck/collar/long hair, between legs, inside handle/chair/glasses frames). Use 10 to 28 vertices per hole. Return [] if none.\n' +
              '4. `softEdgeRegions`: Bounding boxes around wispy hair, flyaways, beard, fur, or semi-transparent edges needing extra fine feather matting.\n' +
              '5. `backgroundType`: Classify background as "uniform", "gradient", "textured", or "complex".\n' +
              '6. `backgroundColors` & `foregroundColors`: 4 to 8 representative hex swatches (#RRGGBB) sampled specifically near the boundary edge.',
          },
        ],
      },
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            subjectLabel: { type: Type.STRING },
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
            softEdgeRegions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  ymin: { type: Type.INTEGER },
                  xmin: { type: Type.INTEGER },
                  ymax: { type: Type.INTEGER },
                  xmax: { type: Type.INTEGER },
                },
                required: ['ymin', 'xmin', 'ymax', 'xmax'],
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
    const contourPolygons = sanitizePolygons(parsed.contourPolygons);
    const innerHoles = sanitizePolygons(parsed.innerHoles);
    const softEdgeRegions = sanitizeBoxes(parsed.softEdgeRegions);

    if (contourPolygons.length === 0) {
      return res.status(422).json({
        error: 'Could not detect a clear foreground subject contour in this photo.',
      });
    }

    return res.status(200).json({
      subjectLabel: parsed.subjectLabel || 'subject',
      backgroundType: parsed.backgroundType || 'complex',
      boundingBox: parsed.boundingBox
        ? {
            ymin: clampCoord(parsed.boundingBox.ymin),
            xmin: clampCoord(parsed.boundingBox.xmin),
            ymax: clampCoord(parsed.boundingBox.ymax),
            xmax: clampCoord(parsed.boundingBox.xmax),
          }
        : { ymin: 0, xmin: 0, ymax: 1000, xmax: 1000 },
      contourPolygons,
      innerHoles,
      softEdgeRegions,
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
