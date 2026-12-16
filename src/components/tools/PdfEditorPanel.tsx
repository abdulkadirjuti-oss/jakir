import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { PDFDocument, StandardFonts, degrees, rgb } from 'pdf-lib';
import {
  Check,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Circle,
  Download,
  Eraser,
  FileEdit,
  FilePlus2,
  Highlighter,
  ImagePlus,
  Loader2,
  Minus,
  MousePointer2,
  PenTool,
  Plus,
  RotateCw,
  Square,
  Trash2,
  Type,
  Undo2,
  Upload,
} from 'lucide-react';
import type { Language } from '../../types';
import { formatBytes } from '../../utils/browserMedia';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface PdfEditorPanelProps {
  lang: Language;
  onPdfExported: (bytes: Uint8Array, filename: string, label: string) => void;
}

type EditorTool =
  | 'select'
  | 'edit-text'
  | 'text'
  | 'whiteout'
  | 'highlight'
  | 'draw'
  | 'shape'
  | 'image';

type ShapeKind = 'rect' | 'circle' | 'line' | 'check';

interface EditorPageSlot {
  id: string;
  sourcePageIndex: number | null; // null => blank A4 page
  extraRotate: 0 | 90 | 180 | 270;
  widthPt: number;
  heightPt: number;
}

interface DetectedTextSpan {
  id: string;
  text: string;
  x: number; // normalized 0..1
  y: number;
  w: number;
  h: number;
  fontSizePt: number;
}

type PdfOverlay =
  | {
      id: string;
      type: 'text';
      x: number;
      y: number;
      w: number;
      h: number;
      text: string;
      fontSizePt: number;
      color: string;
      bgColor: string; // 'transparent' | '#ffffff' | '#fef9c3'
      fontFamily: 'sans' | 'serif' | 'mono';
      bold: boolean;
      italic: boolean;
    }
  | {
      id: string;
      type: 'whiteout';
      x: number;
      y: number;
      w: number;
      h: number;
      fillColor: string;
    }
  | {
      id: string;
      type: 'highlight';
      x: number;
      y: number;
      w: number;
      h: number;
      color: string;
      opacity: number;
    }
  | {
      id: string;
      type: 'shape';
      shapeKind: ShapeKind;
      x: number;
      y: number;
      w: number;
      h: number;
      strokeColor: string;
      strokeWidthPt: number;
    }
  | {
      id: string;
      type: 'image';
      x: number;
      y: number;
      w: number;
      h: number;
      dataUrl: string;
    }
  | {
      id: string;
      type: 'draw';
      points: Array<{ x: number; y: number }>;
      color: string;
      strokeWidthPt: number;
    };

function hexToRgbTuple(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16) / 255;
    const g = parseInt(clean[1] + clean[1], 16) / 255;
    const b = parseInt(clean[2] + clean[2], 16) / 255;
    return [r || 0, g || 0, b || 0];
  }
  const num = parseInt(clean.slice(0, 6), 16);
  if (Number.isNaN(num)) return [0, 0, 0];
  return [((num >> 16) & 255) / 255, ((num >> 8) & 255) / 255, (num & 255) / 255];
}

function isWinAnsiSafe(text: string): boolean {
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code === 10 || code === 13) continue;
    if (code < 32 || (code > 126 && code < 160) || code > 255) {
      return false;
    }
  }
  return true;
}

function mapNormRectToPdfPage(
  box: { x: number; y: number; width: number; height: number },
  rotDeg: number,
  nx: number,
  ny: number,
  nw: number,
  nh: number
) {
  const rot = ((rotDeg % 360) + 360) % 360;
  const { x: bx, y: by, width: bw, height: bh } = box;

  if (rot === 90) {
    return {
      x: bx + (ny + nh) * bw,
      y: by + nx * bh,
      width: nw * bh,
      height: nh * bw,
      visW: bh,
      visH: bw,
      angle: 90,
    };
  }
  if (rot === 180) {
    return {
      x: bx + (1 - nx) * bw,
      y: by + (ny + nh) * bh,
      width: nw * bw,
      height: nh * bh,
      visW: bw,
      visH: bh,
      angle: 180,
    };
  }
  if (rot === 270) {
    return {
      x: bx + (1 - ny - nh) * bw,
      y: by + (1 - nx) * bh,
      width: nw * bh,
      height: nh * bw,
      visW: bh,
      visH: bw,
      angle: 270,
    };
  }
  return {
    x: bx + nx * bw,
    y: by + (1 - ny - nh) * bh,
    width: nw * bw,
    height: nh * bh,
    visW: bw,
    visH: bh,
    angle: 0,
  };
}

function mapNormPointToPdfPage(
  box: { x: number; y: number; width: number; height: number },
  rotDeg: number,
  px: number,
  py: number
): { x: number; y: number } {
  const rot = ((rotDeg % 360) + 360) % 360;
  const { x: bx, y: by, width: bw, height: bh } = box;
  if (rot === 90) return { x: bx + py * bw, y: by + px * bh };
  if (rot === 180) return { x: bx + (1 - px) * bw, y: by + py * bh };
  if (rot === 270) return { x: bx + (1 - py) * bw, y: by + (1 - px) * bh };
  return { x: bx + px * bw, y: by + (1 - py) * bh };
}

async function renderTextOverlayToPngBytes(
  item: Extract<PdfOverlay, { type: 'text' }>,
  boxWidthPt: number,
  boxHeightPt: number
): Promise<Uint8Array> {
  const scale = 3.2;
  const pxW = Math.max(24, Math.round(boxWidthPt * scale));
  const pxH = Math.max(18, Math.round(boxHeightPt * scale));
  const canvas = document.createElement('canvas');
  canvas.width = pxW;
  canvas.height = pxH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return new Uint8Array();

  if (item.bgColor && item.bgColor !== 'transparent') {
    ctx.fillStyle = item.bgColor;
    ctx.fillRect(0, 0, pxW, pxH);
  }

  const fontFam =
    item.fontFamily === 'serif'
      ? 'Georgia, "Noto Serif Bengali", serif'
      : item.fontFamily === 'mono'
      ? '"Courier New", monospace'
      : '"Plus Jakarta Sans", "Noto Sans Bengali", system-ui, sans-serif';
  const weight = item.bold ? '700' : '400';
  const style = item.italic ? 'italic' : 'normal';
  const fontSizePx = item.fontSizePt * scale;
  ctx.font = `${style} ${weight} ${fontSizePx}px ${fontFam}`;
  ctx.fillStyle = item.color;
  ctx.textBaseline = 'top';

  const padX = 2 * scale;
  const padY = 2 * scale;
  const maxTextW = Math.max(10, pxW - padX * 2);
  const lineHeight = fontSizePx * 1.24;
  const paragraphs = (item.text || ' ').split('\n');
  let curY = padY;

  for (const para of paragraphs) {
    const words = para.split(' ');
    let line = '';
    for (let i = 0; i < words.length; i++) {
      const testLine = line ? `${line} ${words[i]}` : words[i];
      if (ctx.measureText(testLine).width > maxTextW && line) {
        ctx.fillText(line, padX, curY);
        curY += lineHeight;
        line = words[i];
      } else {
        line = testLine;
      }
    }
    ctx.fillText(line, padX, curY);
    curY += lineHeight;
  }

  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Text PNG failed'))), 'image/png')
  );
  return new Uint8Array(await blob.arrayBuffer());
}

async function renderDrawOverlayToPngBytes(
  item: Extract<PdfOverlay, { type: 'draw' }>,
  visW: number,
  visH: number
): Promise<Uint8Array> {
  const scale = 2.5;
  const pxW = Math.max(32, Math.round(visW * scale));
  const pxH = Math.max(32, Math.round(visH * scale));
  const canvas = document.createElement('canvas');
  canvas.width = pxW;
  canvas.height = pxH;
  const ctx = canvas.getContext('2d');
  if (!ctx || item.points.length === 0) return new Uint8Array();

  ctx.strokeStyle = item.color;
  ctx.lineWidth = Math.max(1, item.strokeWidthPt * scale);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(item.points[0].x * pxW, item.points[0].y * pxH);
  for (let i = 1; i < item.points.length; i++) {
    ctx.lineTo(item.points[i].x * pxW, item.points[i].y * pxH);
  }
  if (item.points.length === 1) {
    ctx.lineTo(item.points[0].x * pxW + 0.5, item.points[0].y * pxH + 0.5);
  }
  ctx.stroke();

  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Draw PNG failed'))), 'image/png')
  );
  return new Uint8Array(await blob.arrayBuffer());
}

async function renderCheckMarkToPngBytes(color: string, strokePt: number): Promise<Uint8Array> {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return new Uint8Array();
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(8, strokePt * 3.5);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(size * 0.18, size * 0.54);
  ctx.lineTo(size * 0.42, size * 0.78);
  ctx.lineTo(size * 0.84, size * 0.24);
  ctx.stroke();
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Check PNG failed'))), 'image/png')
  );
  return new Uint8Array(await blob.arrayBuffer());
}

export const PdfEditorPanel: React.FC<PdfEditorPanelProps> = ({ lang, onPdfExported }) => {
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [rawBytes, setRawBytes] = useState<Uint8Array | null>(null);
  const [pdfDocProxy, setPdfDocProxy] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [pageSlots, setPageSlots] = useState<EditorPageSlot[]>([]);
  const [activeSlotIdx, setActiveSlotIdx] = useState<number>(0);
  const [zoomPct, setZoomPct] = useState<number>(100);

  const [tool, setTool] = useState<EditorTool>('edit-text');
  const [shapeKind, setShapeKind] = useState<ShapeKind>('rect');

  // Tool default styling
  const [textColor, setTextColor] = useState<string>('#0f172a');
  const [textBgColor, setTextBgColor] = useState<string>('#ffffff');
  const [fontSizePt, setFontSizePt] = useState<number>(13);
  const [fontFamily, setFontFamily] = useState<'sans' | 'serif' | 'mono'>('sans');
  const [textBold, setTextBold] = useState<boolean>(false);
  const [textItalic, setTextItalic] = useState<boolean>(false);
  const [whiteoutColor, setWhiteoutColor] = useState<string>('#ffffff');
  const [highlightColor, setHighlightColor] = useState<string>('#fde047');
  const [drawColor, setDrawColor] = useState<string>('#1d4ed8');
  const [strokeWidthPt, setStrokeWidthPt] = useState<number>(2.5);

  // Overlays keyed by pageSlot.id
  const [overlaysByPage, setOverlaysByPage] = useState<Record<string, PdfOverlay[]>>({});
  const [undoStack, setUndoStack] = useState<Array<Record<string, PdfOverlay[]>>>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editingTextId, setEditingTextId] = useState<string | null>(null);

  // Detected text spans on current page
  const [detectedSpans, setDetectedSpans] = useState<DetectedTextSpan[]>([]);
  const [thumbnails, setThumbnails] = useState<Record<string, string>>({});
  const [pageViewportDim, setPageViewportDim] = useState<{ w: number; h: number }>({ w: 595, h: 842 });
  const [loadingPdf, setLoadingPdf] = useState<boolean>(false);
  const [exporting, setExporting] = useState<boolean>(false);
  const [editorError, setEditorError] = useState<string | null>(null);

  // Interaction refs
  const pageCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const imageUploadInputRef = useRef<HTMLInputElement | null>(null);
  const [draftBox, setDraftBox] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const [draftStroke, setDraftStroke] = useState<Array<{ x: number; y: number }> | null>(null);
  const pointerModeRef = useRef<
    | { kind: 'none' }
    | { kind: 'create-box'; startX: number; startY: number }
    | { kind: 'draw-stroke'; points: Array<{ x: number; y: number }> }
    | { kind: 'move-item'; id: string; startX: number; startY: number; initX: number; initY: number }
    | { kind: 'resize-item'; id: string; startX: number; startY: number; initW: number; initH: number }
  >({ kind: 'none' });

  const activeSlot = pageSlots[activeSlotIdx] || null;
  const activeOverlays = useMemo(
    () => (activeSlot ? overlaysByPage[activeSlot.id] || [] : []),
    [activeSlot, overlaysByPage]
  );
  const selectedOverlay = useMemo(
    () => activeOverlays.find((o) => o.id === selectedId) || null,
    [activeOverlays, selectedId]
  );

  const pushUndo = useCallback(() => {
    setUndoStack((prev) => [...prev.slice(-24), overlaysByPage]);
  }, [overlaysByPage]);

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    setUndoStack((s) => s.slice(0, -1));
    setOverlaysByPage(prev);
    setSelectedId(null);
    setEditingTextId(null);
  };

  // Load PDF document from uploaded File
  const handleSelectPdfFile = async (file: File | null) => {
    if (!file) return;
    setLoadingPdf(true);
    setEditorError(null);
    setSelectedId(null);
    setEditingTextId(null);
    setOverlaysByPage({});
    setUndoStack([]);
    setThumbnails({});
    try {
      const buf = new Uint8Array(await file.arrayBuffer());
      const loadingTask = pdfjsLib.getDocument({ data: buf.slice(0) });
      const doc = await loadingTask.promise;

      const slots: EditorPageSlot[] = [];
      const thumbs: Record<string, string> = {};
      for (let p = 1; p <= doc.numPages; p++) {
        const page = await doc.getPage(p);
        const vp1 = page.getViewport({ scale: 1 });
        const slotId = `slot-${Date.now()}-${p}`;
        slots.push({
          id: slotId,
          sourcePageIndex: p - 1,
          extraRotate: 0,
          widthPt: vp1.width,
          heightPt: vp1.height,
        });

        // Build compact thumbnail up to first 24 pages
        if (p <= 24) {
          const thumbScale = Math.min(0.28, 120 / Math.max(vp1.width, vp1.height));
          const tvp = page.getViewport({ scale: thumbScale });
          const tCanvas = document.createElement('canvas');
          tCanvas.width = Math.max(1, Math.round(tvp.width));
          tCanvas.height = Math.max(1, Math.round(tvp.height));
          const tCtx = tCanvas.getContext('2d');
          if (tCtx) {
            await page.render({ canvasContext: tCtx, canvas: tCanvas, viewport: tvp }).promise;
            thumbs[slotId] = tCanvas.toDataURL('image/jpeg', 0.72);
          }
        }
      }

      setPdfFile(file);
      setRawBytes(buf);
      setPdfDocProxy(doc);
      setPageSlots(slots);
      setThumbnails(thumbs);
      setActiveSlotIdx(0);
    } catch {
      setEditorError(
        lang === 'bn'
          ? 'PDF ফাইলটি লোড করা যায়নি। পাসওয়ার্ড ছাড়া সঠিক PDF নির্বাচন করুন।'
          : 'Could not open this PDF. Please select a valid, unencrypted PDF file.'
      );
    } finally {
      setLoadingPdf(false);
    }
  };

  // Render active page + extract clickable existing text spans
  useEffect(() => {
    let cancelled = false;
    let renderTask: pdfjsLib.RenderTask | null = null;

    if (!activeSlot) return;

    const renderCurrentPage = async () => {
      const canvas = pageCanvasRef.current;
      if (!canvas) return;
      const baseScale = Math.min(1.45, Math.max(0.7, (zoomPct / 100) * 1.15));

      if (activeSlot.sourcePageIndex === null || !pdfDocProxy) {
        const w = activeSlot.widthPt * baseScale;
        const h = activeSlot.heightPt * baseScale;
        const dpr = Math.min(2, window.devicePixelRatio || 1.5);
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
        setPageViewportDim({ w, h });
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
        }
        setDetectedSpans([]);
        return;
      }

      const page = await pdfDocProxy.getPage(activeSlot.sourcePageIndex + 1);
      if (cancelled) return;
      const totalRot = (page.rotate + activeSlot.extraRotate) % 360;
      const vp = page.getViewport({ scale: baseScale, rotation: totalRot });
      const dpr = Math.min(2, window.devicePixelRatio || 1.5);
      const hiVp = page.getViewport({ scale: baseScale * dpr, rotation: totalRot });

      canvas.width = Math.max(1, Math.round(hiVp.width));
      canvas.height = Math.max(1, Math.round(hiVp.height));
      setPageViewportDim({ w: vp.width, h: vp.height });

      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      renderTask = page.render({ canvasContext: ctx, canvas, viewport: hiVp });
      await renderTask.promise.catch(() => {});
      if (cancelled) return;

      // Extract clickable text spans for "Edit Text" mode
      try {
        const textContent = await page.getTextContent();
        if (cancelled) return;
        const spans: DetectedTextSpan[] = [];
        textContent.items.forEach((rawItem, idx) => {
          if (!('str' in rawItem) || !rawItem.str || !rawItem.str.trim()) return;
          const tx = pdfjsLib.Util.transform(vp.transform, rawItem.transform);
          const fontH = Math.max(8, Math.hypot(tx[2], tx[3]) || rawItem.height * baseScale || 12);
          const spanW = Math.max(14, rawItem.width * baseScale);
          const leftPx = tx[4];
          const topPx = tx[5] - fontH * 0.88;
          const nx = Math.max(0, Math.min(0.98, leftPx / vp.width));
          const ny = Math.max(0, Math.min(0.98, topPx / vp.height));
          const nw = Math.max(0.02, Math.min(1 - nx, (spanW + 6) / vp.width));
          const nh = Math.max(0.018, Math.min(1 - ny, (fontH * 1.28) / vp.height));
          spans.push({
            id: `span-${idx}`,
            text: rawItem.str,
            x: nx,
            y: ny,
            w: nw,
            h: nh,
            fontSizePt: Math.max(7, Math.round(fontH / baseScale)),
          });
        });
        setDetectedSpans(spans);
      } catch {
        setDetectedSpans([]);
      }
    };

    void renderCurrentPage();
    return () => {
      cancelled = true;
      renderTask?.cancel();
    };
  }, [activeSlot, pdfDocProxy, zoomPct]);

  const updateOverlay = (id: string, patch: Partial<PdfOverlay>) => {
    if (!activeSlot) return;
    setOverlaysByPage((prev) => ({
      ...prev,
      [activeSlot.id]: (prev[activeSlot.id] || []).map((o) =>
        o.id === id ? ({ ...o, ...patch } as PdfOverlay) : o
      ),
    }));
  };

  const addOverlay = (item: PdfOverlay) => {
    if (!activeSlot) return;
    pushUndo();
    setOverlaysByPage((prev) => ({
      ...prev,
      [activeSlot.id]: [...(prev[activeSlot.id] || []), item],
    }));
    setSelectedId(item.id);
  };

  const deleteSelectedOverlay = useCallback(() => {
    if (!activeSlot || !selectedId) return;
    pushUndo();
    setOverlaysByPage((prev) => ({
      ...prev,
      [activeSlot.id]: (prev[activeSlot.id] || []).filter((o) => o.id !== selectedId),
    }));
    setSelectedId(null);
    setEditingTextId(null);
  }, [activeSlot, pushUndo, selectedId]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedId) {
        e.preventDefault();
        deleteSelectedOverlay();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [deleteSelectedOverlay, selectedId]);

  const getNormPos = (clientX: number, clientY: number) => {
    const el = stageRef.current;
    if (!el) return { nx: 0, ny: 0 };
    const rect = el.getBoundingClientRect();
    return {
      nx: Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width))),
      ny: Math.max(0, Math.min(1, (clientY - rect.top) / Math.max(1, rect.height))),
    };
  };

  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!activeSlot) return;
    const { nx, ny } = getNormPos(e.clientX, e.clientY);

    if (tool === 'select' || tool === 'edit-text') {
      setSelectedId(null);
      setEditingTextId(null);
      if (tool === 'edit-text') {
        // Clicking empty space in edit-text creates a fresh editable text box
        const id = `txt-${Date.now()}`;
        addOverlay({
          id,
          type: 'text',
          x: Math.min(0.75, nx),
          y: Math.min(0.9, ny),
          w: 0.28,
          h: 0.055,
          text: lang === 'bn' ? 'এখানে লিখুন' : 'Type text here',
          fontSizePt,
          color: textColor,
          bgColor: 'transparent',
          fontFamily,
          bold: textBold,
          italic: textItalic,
        });
        setEditingTextId(id);
      }
      return;
    }

    if (tool === 'text') {
      const id = `txt-${Date.now()}`;
      addOverlay({
        id,
        type: 'text',
        x: Math.min(0.75, nx),
        y: Math.min(0.9, ny),
        w: 0.28,
        h: 0.055,
        text: lang === 'bn' ? 'নতুন লেখা' : 'New text',
        fontSizePt,
        color: textColor,
        bgColor: textBgColor,
        fontFamily,
        bold: textBold,
        italic: textItalic,
      });
      setEditingTextId(id);
      setTool('select');
      return;
    }

    if (tool === 'image') {
      imageUploadInputRef.current?.click();
      return;
    }

    if (tool === 'draw') {
      pointerModeRef.current = { kind: 'draw-stroke', points: [{ x: nx, y: ny }] };
      setDraftStroke([{ x: nx, y: ny }]);
      return;
    }

    if (tool === 'whiteout' || tool === 'highlight' || tool === 'shape') {
      pointerModeRef.current = { kind: 'create-box', startX: nx, startY: ny };
      setDraftBox({ x: nx, y: ny, w: 0.01, h: 0.01 });
    }
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const modeState = pointerModeRef.current;
    if (modeState.kind === 'none') return;
    const { nx, ny } = getNormPos(e.clientX, e.clientY);

    if (modeState.kind === 'create-box') {
      const x = Math.min(modeState.startX, nx);
      const y = Math.min(modeState.startY, ny);
      const w = Math.max(0.012, Math.abs(nx - modeState.startX));
      const h = Math.max(0.012, Math.abs(ny - modeState.startY));
      setDraftBox({ x, y, w, h });
      return;
    }

    if (modeState.kind === 'draw-stroke') {
      modeState.points.push({ x: nx, y: ny });
      setDraftStroke([...modeState.points]);
      return;
    }

    if (modeState.kind === 'move-item') {
      const dx = nx - modeState.startX;
      const dy = ny - modeState.startY;
      updateOverlay(modeState.id, {
        x: Math.max(0, Math.min(0.96, modeState.initX + dx)),
        y: Math.max(0, Math.min(0.96, modeState.initY + dy)),
      });
      return;
    }

    if (modeState.kind === 'resize-item') {
      const dx = nx - modeState.startX;
      const dy = ny - modeState.startY;
      updateOverlay(modeState.id, {
        w: Math.max(0.03, Math.min(1, modeState.initW + dx)),
        h: Math.max(0.02, Math.min(1, modeState.initH + dy)),
      });
    }
  };

  const handleStagePointerUp = () => {
    const modeState = pointerModeRef.current;
    pointerModeRef.current = { kind: 'none' };

    if (modeState.kind === 'create-box' && draftBox) {
      const box = {
        x: draftBox.x,
        y: draftBox.y,
        w: Math.max(0.035, draftBox.w),
        h: Math.max(0.022, draftBox.h),
      };
      if (tool === 'whiteout') {
        addOverlay({ id: `wo-${Date.now()}`, type: 'whiteout', ...box, fillColor: whiteoutColor });
      } else if (tool === 'highlight') {
        addOverlay({
          id: `hl-${Date.now()}`,
          type: 'highlight',
          ...box,
          color: highlightColor,
          opacity: 0.38,
        });
      } else if (tool === 'shape') {
        addOverlay({
          id: `sh-${Date.now()}`,
          type: 'shape',
          shapeKind,
          ...box,
          strokeColor: drawColor,
          strokeWidthPt,
        });
      }
      setDraftBox(null);
      return;
    }

    if (modeState.kind === 'draw-stroke' && draftStroke && draftStroke.length > 0) {
      addOverlay({
        id: `dr-${Date.now()}`,
        type: 'draw',
        points: draftStroke,
        color: drawColor,
        strokeWidthPt,
      });
      setDraftStroke(null);
    }
  };

  const handleClickExistingTextSpan = (span: DetectedTextSpan, e: React.MouseEvent) => {
    e.stopPropagation();
    const id = `txt-${Date.now()}`;
    addOverlay({
      id,
      type: 'text',
      x: span.x,
      y: span.y,
      w: Math.max(0.14, span.w + 0.04),
      h: Math.max(0.035, span.h + 0.008),
      text: span.text,
      fontSizePt: span.fontSizePt,
      color: textColor,
      bgColor: '#ffffff',
      fontFamily,
      bold: textBold,
      italic: textItalic,
    });
    setEditingTextId(id);
    setTool('select');
  };

  const handleUploadImageOverlay = async (file: File | null) => {
    if (!file || !file.type.startsWith('image/')) return;
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Image decode error'));
        el.src = url;
      });
      const maxSide = 900;
      const sc = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.naturalWidth * sc));
      c.height = Math.max(1, Math.round(img.naturalHeight * sc));
      const ctx = c.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(img, 0, 0, c.width, c.height);
      const dataUrl = c.toDataURL('image/png');
      const aspect = c.width / Math.max(1, c.height);
      const w = 0.28;
      const h = Math.max(0.06, Math.min(0.45, (w * pageViewportDim.w) / (aspect * pageViewportDim.h)));
      addOverlay({
        id: `img-${Date.now()}`,
        type: 'image',
        x: 0.36,
        y: 0.36,
        w,
        h,
        dataUrl,
      });
      setTool('select');
    } finally {
      URL.revokeObjectURL(url);
    }
  };

  const handleRotateActivePage = () => {
    if (!activeSlot) return;
    setPageSlots((prev) =>
      prev.map((s, idx) =>
        idx === activeSlotIdx
          ? { ...s, extraRotate: (((s.extraRotate + 90) % 360) as 0 | 90 | 180 | 270) }
          : s
      )
    );
  };

  const handleAddBlankPage = () => {
    const newSlot: EditorPageSlot = {
      id: `blank-${Date.now()}`,
      sourcePageIndex: null,
      extraRotate: 0,
      widthPt: 595.28,
      heightPt: 841.89,
    };
    const nextSlots = [...pageSlots];
    nextSlots.splice(activeSlotIdx + 1, 0, newSlot);
    setPageSlots(nextSlots);
    setActiveSlotIdx(activeSlotIdx + 1);
  };

  const handleDeleteActivePage = () => {
    if (pageSlots.length <= 1 || !activeSlot) return;
    const nextSlots = pageSlots.filter((_, idx) => idx !== activeSlotIdx);
    setPageSlots(nextSlots);
    setActiveSlotIdx(Math.max(0, Math.min(activeSlotIdx, nextSlots.length - 1)));
    setSelectedId(null);
  };

  const handleExportEditedPdf = async () => {
    if (!rawBytes || pageSlots.length === 0) return;
    setExporting(true);
    setEditorError(null);
    try {
      const srcDoc = await PDFDocument.load(rawBytes, { ignoreEncryption: true });
      const outDoc = await PDFDocument.create();

      const fontSans = await outDoc.embedFont(StandardFonts.Helvetica);
      const fontSansBold = await outDoc.embedFont(StandardFonts.HelveticaBold);
      const fontSansObl = await outDoc.embedFont(StandardFonts.HelveticaOblique);
      const fontSerif = await outDoc.embedFont(StandardFonts.TimesRoman);
      const fontMono = await outDoc.embedFont(StandardFonts.Courier);

      for (const slot of pageSlots) {
        let page;
        if (slot.sourcePageIndex === null) {
          page = outDoc.addPage([slot.widthPt, slot.heightPt]);
        } else {
          const [copied] = await outDoc.copyPages(srcDoc, [slot.sourcePageIndex]);
          page = outDoc.addPage(copied);
          if (slot.extraRotate !== 0) {
            const cur = page.getRotation().angle;
            page.setRotation(degrees((cur + slot.extraRotate) % 360));
          }
        }

        const items = overlaysByPage[slot.id] || [];
        if (items.length === 0) continue;

        const box = page.getCropBox() || page.getMediaBox();
        const pageRot = page.getRotation().angle;

        // Layer order: whiteout -> highlight -> shape -> image -> draw -> text
        const ordered = [
          ...items.filter((i) => i.type === 'whiteout'),
          ...items.filter((i) => i.type === 'highlight'),
          ...items.filter((i) => i.type === 'shape'),
          ...items.filter((i) => i.type === 'image'),
          ...items.filter((i) => i.type === 'draw'),
          ...items.filter((i) => i.type === 'text'),
        ];

        for (const item of ordered) {
          if (item.type === 'whiteout') {
            const m = mapNormRectToPdfPage(box, pageRot, item.x, item.y, item.w, item.h);
            const [r, g, b] = hexToRgbTuple(item.fillColor);
            page.drawRectangle({
              x: m.x,
              y: m.y,
              width: m.width,
              height: m.height,
              color: rgb(r, g, b),
              rotate: degrees(m.angle),
            });
          } else if (item.type === 'highlight') {
            const m = mapNormRectToPdfPage(box, pageRot, item.x, item.y, item.w, item.h);
            const [r, g, b] = hexToRgbTuple(item.color);
            page.drawRectangle({
              x: m.x,
              y: m.y,
              width: m.width,
              height: m.height,
              color: rgb(r, g, b),
              opacity: item.opacity,
              rotate: degrees(m.angle),
            });
          } else if (item.type === 'shape') {
            const m = mapNormRectToPdfPage(box, pageRot, item.x, item.y, item.w, item.h);
            const [r, g, b] = hexToRgbTuple(item.strokeColor);
            if (item.shapeKind === 'rect') {
              page.drawRectangle({
                x: m.x,
                y: m.y,
                width: m.width,
                height: m.height,
                borderColor: rgb(r, g, b),
                borderWidth: item.strokeWidthPt,
                rotate: degrees(m.angle),
              });
            } else if (item.shapeKind === 'circle') {
              const p1 = mapNormPointToPdfPage(box, pageRot, item.x, item.y);
              const p2 = mapNormPointToPdfPage(box, pageRot, item.x + item.w, item.y + item.h);
              page.drawEllipse({
                x: (p1.x + p2.x) / 2,
                y: (p1.y + p2.y) / 2,
                xScale: Math.abs(p2.x - p1.x) / 2,
                yScale: Math.abs(p2.y - p1.y) / 2,
                borderColor: rgb(r, g, b),
                borderWidth: item.strokeWidthPt,
              });
            } else if (item.shapeKind === 'line') {
              const startPt = mapNormPointToPdfPage(box, pageRot, item.x, item.y + item.h / 2);
              const endPt = mapNormPointToPdfPage(box, pageRot, item.x + item.w, item.y + item.h / 2);
              page.drawLine({
                start: startPt,
                end: endPt,
                thickness: item.strokeWidthPt,
                color: rgb(r, g, b),
              });
            } else {
              const checkBytes = await renderCheckMarkToPngBytes(item.strokeColor, item.strokeWidthPt);
              const img = await outDoc.embedPng(checkBytes);
              page.drawImage(img, {
                x: m.x,
                y: m.y,
                width: m.width,
                height: m.height,
                rotate: degrees(m.angle),
              });
            }
          } else if (item.type === 'image') {
            const m = mapNormRectToPdfPage(box, pageRot, item.x, item.y, item.w, item.h);
            const resp = await fetch(item.dataUrl);
            const imgBytes = new Uint8Array(await resp.arrayBuffer());
            const embedded = item.dataUrl.startsWith('data:image/jpeg')
              ? await outDoc.embedJpg(imgBytes)
              : await outDoc.embedPng(imgBytes);
            page.drawImage(embedded, {
              x: m.x,
              y: m.y,
              width: m.width,
              height: m.height,
              rotate: degrees(m.angle),
            });
          } else if (item.type === 'draw') {
            const fullMap = mapNormRectToPdfPage(box, pageRot, 0, 0, 1, 1);
            const pngBytes = await renderDrawOverlayToPngBytes(item, fullMap.visW, fullMap.visH);
            const img = await outDoc.embedPng(pngBytes);
            page.drawImage(img, {
              x: fullMap.x,
              y: fullMap.y,
              width: fullMap.width,
              height: fullMap.height,
              rotate: degrees(fullMap.angle),
            });
          } else if (item.type === 'text') {
            const m = mapNormRectToPdfPage(box, pageRot, item.x, item.y, item.w, item.h);
            const canUseVector =
              isWinAnsiSafe(item.text) &&
              m.angle === 0 &&
              !item.text.includes('\n');

            if (canUseVector) {
              if (item.bgColor && item.bgColor !== 'transparent') {
                const [br, bg, bb] = hexToRgbTuple(item.bgColor);
                page.drawRectangle({
                  x: m.x,
                  y: m.y,
                  width: m.width,
                  height: m.height,
                  color: rgb(br, bg, bb),
                });
              }
              const font =
                item.fontFamily === 'serif'
                  ? fontSerif
                  : item.fontFamily === 'mono'
                  ? fontMono
                  : item.bold
                  ? fontSansBold
                  : item.italic
                  ? fontSansObl
                  : fontSans;
              const [tr, tg, tb] = hexToRgbTuple(item.color);
              page.drawText(item.text, {
                x: m.x + 2,
                y: Math.max(m.y + 2, m.y + m.height - item.fontSizePt * 1.05),
                size: item.fontSizePt,
                font,
                color: rgb(tr, tg, tb),
                maxWidth: Math.max(20, m.width - 4),
              });
            } else {
              const pngBytes = await renderTextOverlayToPngBytes(item, m.width, m.height);
              const img = await outDoc.embedPng(pngBytes);
              page.drawImage(img, {
                x: m.x,
                y: m.y,
                width: m.width,
                height: m.height,
                rotate: degrees(m.angle),
              });
            }
          }
        }
      }

      const savedBytes = await outDoc.save();
      const baseName = (pdfFile?.name || 'document').replace(/\.pdf$/i, '');
      onPdfExported(
        savedBytes,
        `${baseName}-edited.pdf`,
        `Edited PDF (${pageSlots.length} pages)`
      );
    } catch (err) {
      setEditorError(
        err instanceof Error
          ? err.message
          : lang === 'bn'
          ? 'PDF সেভ করা যায়নি।'
          : 'Failed to export edited PDF.'
      );
    } finally {
      setExporting(false);
    }
  };

  if (!pdfFile || !activeSlot) {
    return (
      <div className="space-y-4">
        <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50/70 px-6 py-12 text-center transition-colors hover:border-blue-600 hover:bg-blue-50/40 dark:border-slate-700 dark:bg-slate-950/60 dark:hover:border-blue-500">
          {loadingPdf ? (
            <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
          ) : (
            <Upload className="h-8 w-8 text-blue-600 dark:text-blue-400" />
          )}
          <p className="mt-3 text-sm font-bold text-slate-900 dark:text-white">
            {lang === 'bn'
              ? 'এডিট করার জন্য যেকোনো PDF ফাইল নির্বাচন করুন'
              : 'Select any PDF file to open in the PDF Editor'}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {lang === 'bn'
              ? 'যেকোনো PDF-এর লেখা বদলান, বাংলা/ইংরেজি টেক্সট যোগ করুন, হোয়াইটআউট, হাইলাইট, সাইন ও ছবি বসান'
              : 'Edit existing text, add English/Bangla text, whiteout, highlight, draw signatures, shapes & images'}
          </p>
          <input
            type="file"
            accept="application/pdf,.pdf"
            onChange={(e) => {
              handleSelectPdfFile(e.target.files?.[0] ?? null);
              e.target.value = '';
            }}
            className="hidden"
          />
        </label>

        {editorError && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
            {editorError}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* File Info + Page Navigation Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/80 px-3 py-2.5 dark:border-slate-800 dark:bg-slate-950/70">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="min-w-0">
            <p className="truncate text-xs font-bold text-slate-900 dark:text-white">
              {pdfFile.name}
            </p>
            <p className="font-mono text-[11px] tabular-nums text-slate-500">
              {formatBytes(pdfFile.size)} · {pageSlots.length}{' '}
              {lang === 'bn' ? 'পেজ' : 'pages'}
            </p>
          </div>
          <label className="cursor-pointer rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
            {lang === 'bn' ? 'অন্য PDF' : 'Change PDF'}
            <input
              type="file"
              accept="application/pdf,.pdf"
              onChange={(e) => {
                handleSelectPdfFile(e.target.files?.[0] ?? null);
                e.target.value = '';
              }}
              className="hidden"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            disabled={activeSlotIdx === 0}
            onClick={() => setActiveSlotIdx((i) => Math.max(0, i - 1))}
            className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-700 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            aria-label="Previous page"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="px-1.5 font-mono text-xs font-semibold tabular-nums text-slate-800 dark:text-slate-200">
            {activeSlotIdx + 1} / {pageSlots.length}
          </span>
          <button
            type="button"
            disabled={activeSlotIdx >= pageSlots.length - 1}
            onClick={() => setActiveSlotIdx((i) => Math.min(pageSlots.length - 1, i + 1))}
            className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-700 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            aria-label="Next page"
          >
            <ChevronRight className="h-4 w-4" />
          </button>

          <span className="mx-1 h-4 w-px bg-slate-300 dark:bg-slate-700" />

          <button
            type="button"
            onClick={() => setZoomPct((z) => Math.max(60, z - 15))}
            className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            aria-label="Zoom out"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
          <span className="w-11 text-center font-mono text-[11px] font-semibold tabular-nums text-slate-700 dark:text-slate-300">
            {zoomPct}%
          </span>
          <button
            type="button"
            onClick={() => setZoomPct((z) => Math.min(180, z + 15))}
            className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            aria-label="Zoom in"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>

          <span className="mx-1 h-4 w-px bg-slate-300 dark:bg-slate-700" />

          <button
            type="button"
            onClick={handleRotateActivePage}
            title={lang === 'bn' ? 'পেজ ৯০° ঘোরান' : 'Rotate page 90°'}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <RotateCw className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={handleAddBlankPage}
            title={lang === 'bn' ? 'নতুন ফাঁকা পেজ যোগ করুন' : 'Insert blank page'}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <FilePlus2 className="h-3.5 w-3.5" />
          </button>
          {pageSlots.length > 1 && (
            <button
              type="button"
              onClick={handleDeleteActivePage}
              title={lang === 'bn' ? 'এই পেজ ডিলিট করুন' : 'Delete current page'}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-red-600 hover:bg-red-50 dark:border-slate-700 dark:bg-slate-900"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Editor Main Toolbar */}
      <div className="space-y-2.5 rounded-xl border border-slate-200 bg-white p-2.5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              {
                id: 'edit-text',
                icon: FileEdit,
                en: 'Edit PDF Text',
                bn: 'PDF লেখা এডিট',
              },
              { id: 'select', icon: MousePointer2, en: 'Move', bn: 'মুভ' },
              { id: 'text', icon: Type, en: 'Add Text', bn: 'নতুন লেখা' },
              { id: 'whiteout', icon: Eraser, en: 'Whiteout', bn: 'হোয়াইটআউট' },
              { id: 'highlight', icon: Highlighter, en: 'Highlight', bn: 'হাইলাইট' },
              { id: 'draw', icon: PenTool, en: 'Draw / Sign', bn: 'স্বাক্ষর / আঁকা' },
              { id: 'shape', icon: Square, en: 'Shapes', bn: 'শেপ / টিক' },
              { id: 'image', icon: ImagePlus, en: 'Image', bn: 'ছবি / সাইন' },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = tool === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  if (t.id === 'image') {
                    imageUploadInputRef.current?.click();
                  } else {
                    setTool(t.id);
                    setEditingTextId(null);
                  }
                }}
                className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? 'border-blue-600 bg-blue-600 text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span className="whitespace-nowrap">{lang === 'bn' ? t.bn : t.en}</span>
              </button>
            );
          })}

          <div className="ml-auto flex items-center gap-1.5">
            <button
              type="button"
              disabled={undoStack.length === 0}
              onClick={handleUndo}
              className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
            >
              <Undo2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{lang === 'bn' ? 'আনডু' : 'Undo'}</span>
            </button>
            {selectedId && (
              <button
                type="button"
                onClick={deleteSelectedOverlay}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 text-xs font-semibold text-red-700 hover:bg-red-100 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>{lang === 'bn' ? 'মুছুন' : 'Delete'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Context Property Bar */}
        <div className="flex flex-wrap items-center gap-3 border-t border-slate-100 pt-2 text-xs dark:border-slate-800">
          {(tool === 'edit-text' || tool === 'text' || selectedOverlay?.type === 'text') && (
            <>
              <span className="text-[11px] font-medium text-slate-500">
                {tool === 'edit-text'
                  ? lang === 'bn'
                    ? 'PDF-এর যেকোনো লেখার ওপর ক্লিক করে এডিট করুন:'
                    : 'Click any existing PDF text below to edit it in place:'
                  : lang === 'bn'
                  ? 'টেক্সট সেটিংস:'
                  : 'Text Style:'}
              </span>
              <select
                value={selectedOverlay?.type === 'text' ? selectedOverlay.fontFamily : fontFamily}
                onChange={(e) => {
                  const val = e.target.value as 'sans' | 'serif' | 'mono';
                  setFontFamily(val);
                  if (selectedOverlay?.type === 'text') {
                    updateOverlay(selectedOverlay.id, { fontFamily: val });
                  }
                }}
                className="h-8 rounded-lg border border-slate-300 bg-white px-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              >
                <option value="sans">Sans</option>
                <option value="serif">Serif</option>
                <option value="mono">Mono</option>
              </select>
              <input
                type="number"
                min={7}
                max={72}
                value={selectedOverlay?.type === 'text' ? selectedOverlay.fontSizePt : fontSizePt}
                onChange={(e) => {
                  const val = Math.max(7, Math.min(72, Number(e.target.value) || 12));
                  setFontSizePt(val);
                  if (selectedOverlay?.type === 'text') {
                    updateOverlay(selectedOverlay.id, { fontSizePt: val });
                  }
                }}
                className="h-8 w-16 rounded-lg border border-slate-300 bg-white px-2 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                aria-label="Font size"
              />
              <button
                type="button"
                onClick={() => {
                  const next = !(selectedOverlay?.type === 'text' ? selectedOverlay.bold : textBold);
                  setTextBold(next);
                  if (selectedOverlay?.type === 'text') updateOverlay(selectedOverlay.id, { bold: next });
                }}
                className={`h-8 rounded-lg border px-2.5 font-bold ${
                  (selectedOverlay?.type === 'text' ? selectedOverlay.bold : textBold)
                    ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300'
                    : 'border-slate-300 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300'
                }`}
              >
                B
              </button>
              <button
                type="button"
                onClick={() => {
                  const next = !(selectedOverlay?.type === 'text' ? selectedOverlay.italic : textItalic);
                  setTextItalic(next);
                  if (selectedOverlay?.type === 'text') updateOverlay(selectedOverlay.id, { italic: next });
                }}
                className={`h-8 rounded-lg border px-2.5 italic ${
                  (selectedOverlay?.type === 'text' ? selectedOverlay.italic : textItalic)
                    ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300'
                    : 'border-slate-300 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300'
                }`}
              >
                I
              </button>
              <label className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                <span>{lang === 'bn' ? 'রঙ' : 'Text'}</span>
                <input
                  type="color"
                  value={selectedOverlay?.type === 'text' ? selectedOverlay.color : textColor}
                  onChange={(e) => {
                    setTextColor(e.target.value);
                    if (selectedOverlay?.type === 'text') {
                      updateOverlay(selectedOverlay.id, { color: e.target.value });
                    }
                  }}
                  className="h-7 w-7 cursor-pointer rounded border border-slate-300 p-0.5"
                />
              </label>
              <button
                type="button"
                onClick={() => {
                  const curBg =
                    selectedOverlay?.type === 'text' ? selectedOverlay.bgColor : textBgColor;
                  const nextBg = curBg === 'transparent' ? '#ffffff' : 'transparent';
                  setTextBgColor(nextBg);
                  if (selectedOverlay?.type === 'text') {
                    updateOverlay(selectedOverlay.id, { bgColor: nextBg });
                  }
                }}
                className="rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300"
              >
                {(selectedOverlay?.type === 'text' ? selectedOverlay.bgColor : textBgColor) ===
                'transparent'
                  ? lang === 'bn'
                    ? 'ব্যাকগ্রাউন্ড: স্বচ্ছ'
                    : 'BG: Transparent'
                  : lang === 'bn'
                  ? 'ব্যাকগ্রাউন্ড: সাদা কভার'
                  : 'BG: White Cover'}
              </button>
            </>
          )}

          {tool === 'whiteout' && (
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                {lang === 'bn' ? 'মুছে ফেলার রঙ (ড্র্যাগ করুন):' : 'Drag to cover text — Fill:'}
              </span>
              {['#ffffff', '#f8fafc', '#0f172a'].map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setWhiteoutColor(c)}
                  className={`h-6 w-6 rounded border ${
                    whiteoutColor === c ? 'ring-2 ring-blue-600' : 'border-slate-300'
                  }`}
                  style={{ backgroundColor: c }}
                  aria-label={`Whiteout color ${c}`}
                />
              ))}
            </div>
          )}

          {tool === 'highlight' && (
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                {lang === 'bn' ? 'হাইলাইট রঙ (ড্র্যাগ করুন):' : 'Drag to highlight — Color:'}
              </span>
              {['#fde047', '#86efac', '#93c5fd', '#f9a8d4'].map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setHighlightColor(c)}
                  className={`h-6 w-6 rounded-full border ${
                    highlightColor === c ? 'ring-2 ring-blue-600' : 'border-slate-300'
                  }`}
                  style={{ backgroundColor: c }}
                  aria-label={`Highlight color ${c}`}
                />
              ))}
            </div>
          )}

          {(tool === 'draw' || tool === 'shape') && (
            <div className="flex flex-wrap items-center gap-2.5">
              {tool === 'shape' && (
                <div className="flex items-center gap-1">
                  {(
                    [
                      { id: 'rect', icon: Square, label: 'Box' },
                      { id: 'circle', icon: Circle, label: 'Circle' },
                      { id: 'line', icon: Minus, label: 'Line' },
                      { id: 'check', icon: CheckSquare, label: 'Check' },
                    ] as const
                  ).map((sh) => {
                    const Icon = sh.icon;
                    return (
                      <button
                        key={sh.id}
                        type="button"
                        onClick={() => setShapeKind(sh.id)}
                        className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-semibold ${
                          shapeKind === sh.id
                            ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300'
                            : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300'
                        }`}
                      >
                        <Icon className="h-3 w-3" />
                        <span>{sh.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}
              <input
                type="color"
                value={drawColor}
                onChange={(e) => setDrawColor(e.target.value)}
                className="h-7 w-7 cursor-pointer rounded border border-slate-300 p-0.5"
                aria-label="Stroke color"
              />
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  {lang === 'bn' ? 'পুরুত্ব' : 'Stroke'} {strokeWidthPt}pt
                </span>
                <input
                  type="range"
                  min={1}
                  max={8}
                  step={0.5}
                  value={strokeWidthPt}
                  onChange={(e) => setStrokeWidthPt(Number(e.target.value))}
                  className="w-24 accent-blue-600"
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Hidden Image Upload for Signatures/Stamps/Photos */}
      <input
        ref={imageUploadInputRef}
        type="file"
        accept="image/*"
        onChange={(e) => {
          handleUploadImageOverlay(e.target.files?.[0] ?? null);
          e.target.value = '';
        }}
        className="hidden"
      />

      {editorError && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
          {editorError}
        </div>
      )}

      {/* Workspace: Thumbnails Strip + Interactive PDF Page Stage */}
      <div className="flex flex-col gap-3 lg:flex-row">
        {pageSlots.length > 1 && (
          <div className="flex gap-2 overflow-x-auto rounded-xl border border-slate-200 bg-slate-50 p-2 lg:max-h-[620px] lg:w-28 lg:flex-col lg:overflow-y-auto dark:border-slate-800 dark:bg-slate-950/70">
            {pageSlots.map((slot, idx) => (
              <button
                key={slot.id}
                type="button"
                onClick={() => {
                  setActiveSlotIdx(idx);
                  setSelectedId(null);
                  setEditingTextId(null);
                }}
                className={`flex shrink-0 flex-col items-center gap-1 rounded-lg border p-1.5 transition-colors ${
                  idx === activeSlotIdx
                    ? 'border-blue-600 bg-blue-50/80 dark:border-blue-500 dark:bg-blue-950/50'
                    : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900'
                }`}
              >
                {thumbnails[slot.id] ? (
                  <img
                    src={thumbnails[slot.id]}
                    alt={`Page ${idx + 1}`}
                    className="h-20 w-14 rounded border border-slate-200 object-contain bg-white"
                  />
                ) : (
                  <div className="flex h-20 w-14 items-center justify-center rounded border border-slate-200 bg-white text-[10px] font-semibold text-slate-400">
                    P{idx + 1}
                  </div>
                )}
                <span className="font-mono text-[10px] font-bold text-slate-700 dark:text-slate-300">
                  {idx + 1}
                  {(overlaysByPage[slot.id]?.length || 0) > 0
                    ? ` (${overlaysByPage[slot.id].length})`
                    : ''}
                </span>
              </button>
            ))}
          </div>
        )}

        {/* Interactive PDF Page Stage */}
        <div className="flex-1 overflow-auto rounded-2xl border border-slate-200 bg-slate-200/80 p-3 sm:p-5 dark:border-slate-800 dark:bg-slate-950">
          <div
            ref={stageRef}
            onPointerDown={handleStagePointerDown}
            onPointerMove={handleStagePointerMove}
            onPointerUp={handleStagePointerUp}
            style={{ width: pageViewportDim.w, height: pageViewportDim.h }}
            className={`relative mx-auto touch-none select-none bg-white shadow-lg ${
              tool === 'draw' || tool === 'whiteout' || tool === 'highlight' || tool === 'shape'
                ? 'cursor-crosshair'
                : tool === 'text'
                ? 'cursor-text'
                : 'cursor-default'
            }`}
          >
            <canvas
              ref={pageCanvasRef}
              className="pointer-events-none block h-full w-full"
            />

            {/* Clickable Detected PDF Text Blocks in Edit-Text Mode */}
            {tool === 'edit-text' &&
              detectedSpans.map((span) => (
                <button
                  key={span.id}
                  type="button"
                  onClick={(e) => handleClickExistingTextSpan(span, e)}
                  title={span.text}
                  style={{
                    left: `${span.x * 100}%`,
                    top: `${span.y * 100}%`,
                    width: `${span.w * 100}%`,
                    height: `${span.h * 100}%`,
                  }}
                  className="absolute rounded-[2px] border border-dashed border-blue-400/55 bg-blue-500/5 transition-colors hover:border-blue-600 hover:bg-blue-500/20"
                />
              ))}

            {/* Existing Freehand Strokes */}
            <svg
              viewBox="0 0 1000 1000"
              preserveAspectRatio="none"
              className="pointer-events-none absolute inset-0 h-full w-full"
            >
              {activeOverlays
                .filter((o): o is Extract<PdfOverlay, { type: 'draw' }> => o.type === 'draw')
                .map((st) => (
                  <polyline
                    key={st.id}
                    fill="none"
                    stroke={st.color}
                    strokeWidth={st.strokeWidthPt * 1.6}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={st.points
                      .map((pt) => `${Math.round(pt.x * 1000)},${Math.round(pt.y * 1000)}`)
                      .join(' ')}
                  />
                ))}
              {draftStroke && draftStroke.length > 0 && (
                <polyline
                  fill="none"
                  stroke={drawColor}
                  strokeWidth={strokeWidthPt * 1.6}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points={draftStroke
                    .map((pt) => `${Math.round(pt.x * 1000)},${Math.round(pt.y * 1000)}`)
                    .join(' ')}
                />
              )}
            </svg>

            {/* Draft Box Feedback */}
            {draftBox && (
              <div
                style={{
                  left: `${draftBox.x * 100}%`,
                  top: `${draftBox.y * 100}%`,
                  width: `${draftBox.w * 100}%`,
                  height: `${draftBox.h * 100}%`,
                  backgroundColor:
                    tool === 'highlight'
                      ? highlightColor
                      : tool === 'whiteout'
                      ? whiteoutColor
                      : 'transparent',
                  opacity: tool === 'highlight' ? 0.38 : 1,
                }}
                className="pointer-events-none absolute border-2 border-dashed border-blue-600"
              />
            )}

            {/* Interactive Overlay Items */}
            {activeOverlays
              .filter((o): o is Exclude<PdfOverlay, { type: 'draw' }> => o.type !== 'draw')
              .map((item) => {
                const isSel = item.id === selectedId;
                const isEditing = item.type === 'text' && editingTextId === item.id;

                return (
                  <div
                    key={item.id}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      setSelectedId(item.id);
                      if (isEditing) return;
                      const { nx, ny } = getNormPos(e.clientX, e.clientY);
                      pointerModeRef.current = {
                        kind: 'move-item',
                        id: item.id,
                        startX: nx,
                        startY: ny,
                        initX: item.x,
                        initY: item.y,
                      };
                    }}
                    onDoubleClick={(e) => {
                      e.stopPropagation();
                      if (item.type === 'text') {
                        setSelectedId(item.id);
                        setEditingTextId(item.id);
                      }
                    }}
                    style={{
                      left: `${item.x * 100}%`,
                      top: `${item.y * 100}%`,
                      width: `${item.w * 100}%`,
                      height: `${item.h * 100}%`,
                    }}
                    className={`absolute ${
                      isSel ? 'ring-2 ring-blue-600' : 'hover:ring-1 hover:ring-blue-400'
                    } ${isEditing ? 'cursor-text' : 'cursor-move'}`}
                  >
                    {item.type === 'whiteout' && (
                      <div
                        className="h-full w-full"
                        style={{ backgroundColor: item.fillColor }}
                      />
                    )}

                    {item.type === 'highlight' && (
                      <div
                        className="h-full w-full"
                        style={{ backgroundColor: item.color, opacity: item.opacity }}
                      />
                    )}

                    {item.type === 'image' && (
                      <img
                        src={item.dataUrl}
                        alt="PDF overlay"
                        draggable={false}
                        className="h-full w-full object-contain"
                      />
                    )}

                    {item.type === 'shape' && (
                      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="h-full w-full">
                        {item.shapeKind === 'rect' && (
                          <rect
                            x="2"
                            y="2"
                            width="96"
                            height="96"
                            fill="none"
                            stroke={item.strokeColor}
                            strokeWidth={item.strokeWidthPt * 1.4}
                          />
                        )}
                        {item.shapeKind === 'circle' && (
                          <ellipse
                            cx="50"
                            cy="50"
                            rx="47"
                            ry="47"
                            fill="none"
                            stroke={item.strokeColor}
                            strokeWidth={item.strokeWidthPt * 1.4}
                          />
                        )}
                        {item.shapeKind === 'line' && (
                          <line
                            x1="0"
                            y1="50"
                            x2="100"
                            y2="50"
                            stroke={item.strokeColor}
                            strokeWidth={item.strokeWidthPt * 1.6}
                          />
                        )}
                        {item.shapeKind === 'check' && (
                          <polyline
                            points="16,54 42,78 86,22"
                            fill="none"
                            stroke={item.strokeColor}
                            strokeWidth={Math.max(5, item.strokeWidthPt * 2)}
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        )}
                      </svg>
                    )}

                    {item.type === 'text' && (
                      <div
                        style={{
                          backgroundColor: item.bgColor,
                          color: item.color,
                          fontSize: `${(item.fontSizePt * zoomPct) / 100 * 1.15}px`,
                          fontWeight: item.bold ? 700 : 400,
                          fontStyle: item.italic ? 'italic' : 'normal',
                          fontFamily:
                            item.fontFamily === 'serif'
                              ? 'Georgia, serif'
                              : item.fontFamily === 'mono'
                              ? 'monospace'
                              : 'inherit',
                        }}
                        className="h-full w-full overflow-hidden px-1 py-0.5 leading-snug"
                      >
                        {isEditing ? (
                          <textarea
                            autoFocus
                            value={item.text}
                            onChange={(e) => updateOverlay(item.id, { text: e.target.value })}
                            onBlur={() => setEditingTextId(null)}
                            className="h-full w-full resize-none bg-transparent outline-none"
                          />
                        ) : (
                          <div className="whitespace-pre-wrap break-words">{item.text}</div>
                        )}
                      </div>
                    )}

                    {/* Resize Handle */}
                    {isSel && (
                      <button
                        type="button"
                        aria-label="Resize annotation"
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          const { nx, ny } = getNormPos(e.clientX, e.clientY);
                          pointerModeRef.current = {
                            kind: 'resize-item',
                            id: item.id,
                            startX: nx,
                            startY: ny,
                            initW: item.w,
                            initH: item.h,
                          };
                        }}
                        className="absolute -bottom-1.5 -right-1.5 h-3.5 w-3.5 cursor-nwse-resize rounded-sm border border-white bg-blue-600 shadow"
                      />
                    )}
                  </div>
                );
              })}
          </div>
        </div>
      </div>

      {/* Export Edited PDF Button */}
      <button
        type="button"
        disabled={exporting}
        onClick={handleExportEditedPdf}
        className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-blue-700 disabled:opacity-60"
      >
        {exporting ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <Check className="h-4 w-4" />
        )}
        <span>
          {exporting
            ? lang === 'bn'
              ? 'এডিট করা PDF তৈরি হচ্ছে...'
              : 'Saving Edited PDF...'
            : lang === 'bn'
            ? 'এডিট করা PDF সেভ ও ডাউনলোড করুন'
            : 'Save & Download Edited PDF'}
        </span>
        <Download className="h-4 w-4" />
      </button>
    </div>
  );
};
