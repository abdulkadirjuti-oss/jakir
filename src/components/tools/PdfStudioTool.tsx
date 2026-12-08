import React, { useEffect, useState } from 'react';
import { PDFDocument, degrees } from 'pdf-lib';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  Loader2,
  Trash2,
  Upload,
} from 'lucide-react';
import type { Language } from '../../types';
import { formatBytes } from '../../utils/browserMedia';

interface PdfStudioToolProps {
  lang: Language;
  onRequestDownload: (blob: Blob, filename: string, label: string) => void;
}

type PdfMode = 'img2pdf' | 'merge' | 'split' | 'rotate' | 'watermark';

interface ReadyPdfOutput {
  url: string;
  blob: Blob;
  filename: string;
  label: string;
  sizeText: string;
}

export const PdfStudioTool: React.FC<PdfStudioToolProps> = ({ lang, onRequestDownload }) => {
  const [mode, setMode] = useState<PdfMode>('img2pdf');
  const [files, setFiles] = useState<File[]>([]);
  const [pageSize, setPageSize] = useState<'a4' | 'a4-land' | 'fit'>('a4');
  const [marginPt, setMarginPt] = useState<number>(24);
  const [splitTotalPages, setSplitTotalPages] = useState<number>(0);
  const [pageRange, setPageRange] = useState<string>('1');
  const [rotateDeg, setRotateDeg] = useState<90 | 180 | 270>(90);

  // Watermark state
  const [wmText, setWmText] = useState<string>('CONFIDENTIAL');
  const [wmOpacity, setWmOpacity] = useState<number>(22);
  const [wmSize, setWmSize] = useState<number>(48);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [readyPdf, setReadyPdf] = useState<ReadyPdfOutput | null>(null);

  useEffect(() => {
    return () => {
      if (readyPdf?.url) URL.revokeObjectURL(readyPdf.url);
    };
  }, [readyPdf]);

  const clearReadyPdf = () => {
    setReadyPdf((prev) => {
      if (prev?.url) URL.revokeObjectURL(prev.url);
      return null;
    });
  };

  const emitPdfReady = (bytes: Uint8Array, filename: string, label: string) => {
    // Copy exact byte slice into a standalone Uint8Array so Blob never reads shared buffer padding
    const safeBytes = new Uint8Array(bytes);
    const blob = new Blob([safeBytes], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    setReadyPdf((prev) => {
      if (prev?.url) URL.revokeObjectURL(prev.url);
      return {
        url,
        blob,
        filename,
        label,
        sizeText: formatBytes(blob.size),
      };
    });
    onRequestDownload(blob, filename, label);
  };

  const switchMode = (next: PdfMode) => {
    setMode(next);
    setFiles([]);
    setSplitTotalPages(0);
    setError(null);
    clearReadyPdf();
  };

  const handleFilesAdded = async (list: FileList | null) => {
    if (!list || list.length === 0) return;
    setError(null);
    clearReadyPdf();
    const incoming = Array.from(list);

    if (mode === 'img2pdf') {
      const imgs = incoming.filter(
        (f) =>
          f.type.startsWith('image/') ||
          /\.(jpe?g|png|webp|gif|bmp|avif)$/i.test(f.name)
      );
      if (imgs.length === 0) {
        setError(
          lang === 'bn'
            ? 'অনুগ্রহ করে সঠিক JPG, PNG বা WebP ছবি নির্বাচন করুন।'
            : 'Please select valid JPG, PNG, or WebP image files.'
        );
        return;
      }
      setFiles((prev) => [...prev, ...imgs].slice(0, 30));
    } else if (mode === 'merge') {
      const pdfs = incoming.filter(
        (f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf')
      );
      setFiles((prev) => [...prev, ...pdfs].slice(0, 20));
    } else {
      const pdfFile = incoming.find(
        (f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf')
      );
      if (!pdfFile) return;
      try {
        const bytes = await pdfFile.arrayBuffer();
        const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
        const total = doc.getPageCount();
        setFiles([pdfFile]);
        setSplitTotalPages(total);
        setPageRange(total > 1 ? `1-${Math.min(2, total)}` : '1');
      } catch {
        setError(
          lang === 'bn'
            ? 'PDF ফাইলটি পড়া যায়নি (ফাইলটি পাসওয়ার্ড-প্রটেক্টেড বা ক্ষতিগ্রস্ত হতে পারে)।'
            : 'Could not read PDF file (it may be password-protected or corrupted).'
        );
      }
    }
  };

  const moveFile = (index: number, dir: -1 | 1) => {
    const nextIdx = index + dir;
    if (nextIdx < 0 || nextIdx >= files.length) return;
    const copy = [...files];
    const [removed] = copy.splice(index, 1);
    copy.splice(nextIdx, 0, removed);
    setFiles(copy);
  };

  const convertToJpgBytes = async (file: File): Promise<ArrayBuffer> => {
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error(`Could not decode "${file.name}"`));
        el.src = url;
      });
      const w = img.naturalWidth || img.width;
      const h = img.naturalHeight || img.height;
      if (w === 0 || h === 0) throw new Error(`Invalid dimensions for "${file.name}"`);

      // Cap ultra-huge camera scans at 3200px so browser memory stays fast & reliable
      const maxDim = 3200;
      const scale = Math.min(1, maxDim / Math.max(w, h));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(w * scale));
      canvas.height = Math.max(1, Math.round(h * scale));
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas unavailable');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

      const blob = await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error('Image encode failed'))),
          'image/jpeg',
          0.92
        )
      );
      return await blob.arrayBuffer();
    } finally {
      URL.revokeObjectURL(url);
    }
  };

  const handleImgToPdf = async () => {
    if (files.length === 0) return;
    setBusy(true);
    setError(null);
    try {
      const pdfDoc = await PDFDocument.create();
      for (const file of files) {
        let embedded;
        const lowerName = file.name.toLowerCase();
        const isPng = file.type === 'image/png' || lowerName.endsWith('.png');
        const isJpg =
          file.type === 'image/jpeg' ||
          file.type === 'image/jpg' ||
          lowerName.endsWith('.jpg') ||
          lowerName.endsWith('.jpeg');

        // Try native embed first, then automatically fall back to clean Canvas JPEG normalization
        try {
          if (isPng) {
            embedded = await pdfDoc.embedPng(await file.arrayBuffer());
          } else if (isJpg) {
            embedded = await pdfDoc.embedJpg(await file.arrayBuffer());
          } else {
            embedded = await pdfDoc.embedJpg(await convertToJpgBytes(file));
          }
        } catch {
          embedded = await pdfDoc.embedJpg(await convertToJpgBytes(file));
        }

        if (pageSize === 'fit') {
          const page = pdfDoc.addPage([embedded.width, embedded.height]);
          page.drawImage(embedded, {
            x: 0,
            y: 0,
            width: embedded.width,
            height: embedded.height,
          });
        } else {
          const pageW = pageSize === 'a4-land' ? 841.89 : 595.28;
          const pageH = pageSize === 'a4-land' ? 595.28 : 841.89;
          const page = pdfDoc.addPage([pageW, pageH]);
          const maxW = pageW - marginPt * 2;
          const maxH = pageH - marginPt * 2;
          const scale = Math.min(maxW / embedded.width, maxH / embedded.height);
          const drawW = embedded.width * scale;
          const drawH = embedded.height * scale;
          page.drawImage(embedded, {
            x: (pageW - drawW) / 2,
            y: (pageH - drawH) / 2,
            width: drawW,
            height: drawH,
          });
        }
      }

      const bytes = await pdfDoc.save();
      emitPdfReady(
        bytes,
        'KitFlow-images.pdf',
        `PDF Document (${files.length} ${files.length === 1 ? 'page' : 'pages'})`
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : lang === 'bn'
            ? 'ছবি থেকে PDF তৈরি করা যায়নি।'
            : 'Failed to create PDF.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleMergePdfs = async () => {
    if (files.length < 2) {
      setError(
        lang === 'bn'
          ? 'মার্জ করতে কমপক্ষে ২টি PDF সিলেক্ট করুন।'
          : 'Select at least 2 PDF files to merge.'
      );
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const merged = await PDFDocument.create();
      for (const f of files) {
        const srcDoc = await PDFDocument.load(await f.arrayBuffer(), {
          ignoreEncryption: true,
        });
        const pages = await merged.copyPages(srcDoc, srcDoc.getPageIndices());
        pages.forEach((p) => merged.addPage(p));
      }
      const bytes = await merged.save();
      emitPdfReady(bytes, 'KitFlow-merged.pdf', `Merged PDF (${files.length} files)`);
    } catch {
      setError(
        lang === 'bn'
          ? 'এক বা একাধিক PDF মার্জ করা যায়নি।'
          : 'Failed to merge one or more PDF files.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleSplitPdf = async () => {
    if (files.length === 0) return;
    setBusy(true);
    setError(null);
    try {
      const srcDoc = await PDFDocument.load(await files[0].arrayBuffer(), {
        ignoreEncryption: true,
      });
      const total = srcDoc.getPageCount();
      const selectedIndices = new Set<number>();
      for (const token of pageRange.split(',')) {
        const part = token.trim();
        if (!part) continue;
        if (part.includes('-')) {
          const [aStr, bStr] = part.split('-');
          const start = Math.max(1, Number(aStr));
          const end = Math.min(total, Number(bStr));
          if (Number.isFinite(start) && Number.isFinite(end)) {
            for (let p = Math.min(start, end); p <= Math.max(start, end); p++) {
              selectedIndices.add(p - 1);
            }
          }
        } else {
          const single = Number(part);
          if (Number.isFinite(single) && single >= 1 && single <= total) {
            selectedIndices.add(single - 1);
          }
        }
      }

      if (selectedIndices.size === 0) {
        throw new Error(
          lang === 'bn'
            ? `১ থেকে ${total}-এর মধ্যে সঠিক পেজ নম্বর লিখুন (যেমন: 1-3, 5)।`
            : `Enter valid page numbers between 1 and ${total} (e.g. 1-3, 5).`
        );
      }

      const outDoc = await PDFDocument.create();
      const indices = Array.from(selectedIndices).sort((a, b) => a - b);
      const copied = await outDoc.copyPages(srcDoc, indices);
      copied.forEach((p) => outDoc.addPage(p));
      const bytes = await outDoc.save();
      emitPdfReady(bytes, 'KitFlow-extracted.pdf', `Extracted PDF (${indices.length} pages)`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to extract pages.');
    } finally {
      setBusy(false);
    }
  };

  const handleRotatePdf = async () => {
    if (files.length === 0) return;
    setBusy(true);
    setError(null);
    try {
      const pdfDoc = await PDFDocument.load(await files[0].arrayBuffer(), {
        ignoreEncryption: true,
      });
      const pages = pdfDoc.getPages();
      pages.forEach((page) => {
        const cur = page.getRotation().angle;
        page.setRotation(degrees((cur + rotateDeg) % 360));
      });
      const bytes = await pdfDoc.save();
      emitPdfReady(bytes, 'KitFlow-rotated.pdf', `Rotated PDF (${rotateDeg}°)`);
    } catch {
      setError(lang === 'bn' ? 'PDF রোটেট করা যায়নি।' : 'Could not rotate this PDF file.');
    } finally {
      setBusy(false);
    }
  };

  const handleWatermarkPdf = async () => {
    if (files.length === 0) return;
    const text = wmText.trim() || 'CONFIDENTIAL';
    setBusy(true);
    setError(null);
    try {
      const c = document.createElement('canvas');
      c.width = 900;
      c.height = 300;
      const ctx = c.getContext('2d');
      if (!ctx) throw new Error('Canvas unavailable');
      ctx.clearRect(0, 0, c.width, c.height);
      ctx.fillStyle = `rgba(30, 64, 175, ${Math.min(0.85, Math.max(0.08, wmOpacity / 100))})`;
      ctx.font = `800 ${Math.max(24, wmSize * 1.4)}px "Plus Jakarta Sans", "Noto Sans Bengali", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, c.width / 2, c.height / 2);

      const wmBlob = await new Promise<Blob>((resolve, reject) =>
        c.toBlob((b) => (b ? resolve(b) : reject(new Error('Watermark failed'))), 'image/png')
      );
      const wmBytes = await wmBlob.arrayBuffer();

      const pdfDoc = await PDFDocument.load(await files[0].arrayBuffer(), {
        ignoreEncryption: true,
      });
      const wmImg = await pdfDoc.embedPng(wmBytes);
      const pages = pdfDoc.getPages();

      for (const page of pages) {
        const { width, height } = page.getSize();
        const drawW = Math.min(width * 0.85, 520);
        const drawH = (drawW / 900) * 300;
        page.drawImage(wmImg, {
          x: (width - drawW) / 2 + 40,
          y: (height - drawH) / 2 - 90,
          width: drawW,
          height: drawH,
          rotate: degrees(32),
        });
      }

      const bytes = await pdfDoc.save();
      emitPdfReady(bytes, 'KitFlow-watermarked.pdf', `Watermarked PDF (${pages.length} pages)`);
    } catch {
      setError(
        lang === 'bn'
          ? 'PDF-এ ওয়াটারমার্ক যুক্ত করা যায়নি।'
          : 'Could not apply watermark to this PDF.'
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200 pb-5 dark:border-slate-800">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
              {lang === 'bn' ? 'অ্যাডভান্সড PDF ডকুমেন্ট স্টুডিও' : 'Advanced PDF Document Studio'}
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              {lang === 'bn'
                ? 'ছবি থেকে A4 (পোর্ট্রেট/ল্যান্ডস্কেপ) PDF বানান, মার্জিন সেট করুন, একাধিক PDF জোড়া দিন, পেজ আলাদা করুন, রোটেট করুন অথবা কাস্টম ওয়াটারমার্ক স্ট্যাম্প লাগান।'
                : 'Build A4 Portrait/Landscape PDFs with custom margins, merge multiple PDFs, extract page ranges, rotate sideways pages, or apply custom diagonal watermarks.'}
            </p>
          </div>

          <div className="inline-flex flex-wrap gap-1 rounded-xl bg-violet-50 p-1 dark:bg-slate-800">
            {(
              [
                { id: 'img2pdf', label: lang === 'bn' ? 'ছবি → PDF' : 'Images → PDF' },
                { id: 'merge', label: lang === 'bn' ? 'মার্জ' : 'Merge' },
                { id: 'split', label: lang === 'bn' ? 'স্প্লিট' : 'Extract' },
                { id: 'rotate', label: lang === 'bn' ? 'রোটেট' : 'Rotate' },
                { id: 'watermark', label: lang === 'bn' ? 'ওয়াটারমার্ক' : 'Watermark' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => switchMode(tab.id)}
                className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  mode === tab.id
                    ? 'bg-violet-600 text-white shadow-xs dark:bg-violet-500'
                    : 'text-slate-700 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {mode === 'img2pdf' && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50/80 px-4 py-3 dark:border-slate-800 dark:bg-slate-950/60">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              {lang === 'bn' ? 'পেজ সাইজ:' : 'Page Size:'}
            </span>
            <div className="inline-flex rounded-lg bg-slate-200/70 p-1 dark:bg-slate-800">
              {(
                [
                  { id: 'a4', label: 'A4 Portrait' },
                  { id: 'a4-land', label: 'A4 Landscape' },
                  { id: 'fit', label: 'Fit Image' },
                ] as const
              ).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPageSize(p.id)}
                  className={`rounded-md px-2.5 py-1 text-xs font-semibold ${
                    pageSize === p.id
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          {pageSize !== 'fit' && (
            <div className="flex items-center gap-2 text-xs">
              <span className="font-semibold text-slate-700 dark:text-slate-300">
                {lang === 'bn' ? 'মার্জিন:' : 'Margin:'}
              </span>
              <input
                type="range"
                min={0}
                max={60}
                step={6}
                value={marginPt}
                onChange={(e) => setMarginPt(Number(e.target.value))}
                className="w-24 accent-violet-600"
              />
              <span className="font-mono tabular-nums text-slate-600 dark:text-slate-400">
                {marginPt}pt
              </span>
            </div>
          )}
        </div>
      )}

      {mode === 'rotate' && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/80 px-4 py-3 dark:border-slate-800 dark:bg-slate-950/60">
          <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            {lang === 'bn' ? 'ঘোরানোর কোণ:' : 'Rotation Angle:'}
          </span>
          <div className="inline-flex rounded-lg bg-slate-200/70 p-1 dark:bg-slate-800">
            {([90, 180, 270] as const).map((deg) => (
              <button
                key={deg}
                type="button"
                onClick={() => setRotateDeg(deg)}
                className={`rounded-md px-3 py-1 font-mono text-xs font-semibold ${
                  rotateDeg === deg
                    ? 'bg-white text-slate-900 dark:bg-slate-700 dark:text-white'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {deg}° CW
              </button>
            ))}
          </div>
        </div>
      )}

      {mode === 'watermark' && (
        <div className="grid grid-cols-1 gap-4 rounded-xl border border-slate-200 bg-slate-50/80 p-4 sm:grid-cols-3 dark:border-slate-800 dark:bg-slate-950/60">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              {lang === 'bn' ? 'ওয়াটারমার্ক লেখা' : 'Watermark Text'}
            </label>
            <input
              type="text"
              value={wmText}
              onChange={(e) => setWmText(e.target.value)}
              placeholder="CONFIDENTIAL"
              className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            />
          </div>
          <div>
            <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
              <span>{lang === 'bn' ? 'অপ্যাসিটি (Opacity)' : 'Opacity'}</span>
              <span className="font-mono tabular-nums">{wmOpacity}%</span>
            </div>
            <input
              type="range"
              min={10}
              max={65}
              value={wmOpacity}
              onChange={(e) => setWmOpacity(Number(e.target.value))}
              className="mt-2.5 w-full accent-violet-600"
            />
          </div>
          <div>
            <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
              <span>{lang === 'bn' ? 'ফন্ট সাইজ' : 'Font Size'}</span>
              <span className="font-mono tabular-nums">{wmSize}px</span>
            </div>
            <input
              type="range"
              min={24}
              max={76}
              value={wmSize}
              onChange={(e) => setWmSize(Number(e.target.value))}
              className="mt-2.5 w-full accent-violet-600"
            />
          </div>
        </div>
      )}

      <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-violet-300 bg-violet-50/40 px-6 py-8 text-center transition-colors hover:border-violet-600 hover:bg-violet-50/70 dark:border-slate-700 dark:bg-slate-950/50 dark:hover:border-violet-500">
        <Upload className="h-7 w-7 text-violet-600 dark:text-violet-400" />
        <p className="mt-2.5 text-sm font-semibold text-slate-900 dark:text-white">
          {mode === 'img2pdf'
            ? lang === 'bn'
              ? 'JPG / PNG / WebP ছবি নির্বাচন করুন'
              : 'Tap to add JPG, PNG, or WebP images'
            : mode === 'merge'
              ? lang === 'bn'
                ? 'একসাথে ২টি বা তার বেশি PDF ফাইল সিলেক্ট করুন'
                : 'Tap to add 2 or more PDF files to combine'
              : lang === 'bn'
                ? 'একটি PDF ফাইল সিলেক্ট করুন'
                : 'Tap to select a PDF file'}
        </p>
        <input
          type="file"
          accept={mode === 'img2pdf' ? 'image/*' : 'application/pdf,.pdf'}
          multiple={mode === 'img2pdf' || mode === 'merge'}
          onChange={(e) => {
            handleFilesAdded(e.target.files);
            e.target.value = '';
          }}
          className="hidden"
        />
      </label>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
          {error}
        </div>
      )}

      {files.length > 0 && (
        <div className="space-y-3 border-t border-slate-200 pt-4 dark:border-slate-800">
          <div className="space-y-2">
            {files.map((f, idx) => (
              <div
                key={`${f.name}-${idx}`}
                className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-950/60"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <FileText className="h-4 w-4 shrink-0 text-violet-600 dark:text-violet-400" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-900 dark:text-white">
                      {idx + 1}. {f.name}
                    </p>
                    <p className="font-mono text-xs tabular-nums text-slate-500">
                      {formatBytes(f.size)}
                      {(mode === 'split' || mode === 'rotate' || mode === 'watermark') &&
                      splitTotalPages > 0
                        ? ` · ${splitTotalPages} pages`
                        : ''}
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  {(mode === 'img2pdf' || mode === 'merge') && (
                    <>
                      <button
                        type="button"
                        onClick={() => moveFile(idx, -1)}
                        aria-label="Move up"
                        className="rounded-lg p-2 text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-800"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveFile(idx, 1)}
                        aria-label="Move down"
                        className="rounded-lg p-2 text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-800"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => setFiles((prev) => prev.filter((_, i) => i !== idx))}
                    aria-label="Remove file"
                    className="rounded-lg p-2 text-slate-500 hover:text-red-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {mode === 'split' && splitTotalPages > 0 && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/60">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {lang === 'bn'
                  ? `কোন কোন পেজ নেবেন? (মোট ${splitTotalPages} পেজ — যেমন: 1-3, 5)`
                  : `Pages to extract (Total ${splitTotalPages} — e.g. 1-3, 5)`}
              </label>
              <input
                type="text"
                value={pageRange}
                onChange={(e) => setPageRange(e.target.value)}
                className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>
          )}

          <button
            type="button"
            disabled={busy}
            onClick={
              mode === 'img2pdf'
                ? handleImgToPdf
                : mode === 'merge'
                  ? handleMergePdfs
                  : mode === 'split'
                    ? handleSplitPdf
                    : mode === 'rotate'
                      ? handleRotatePdf
                      : handleWatermarkPdf
            }
            className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:from-violet-700 hover:to-indigo-700 disabled:opacity-60"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            <span>
              {busy
                ? lang === 'bn'
                  ? 'PDF তৈরি হচ্ছে...'
                  : 'Processing PDF...'
                : mode === 'img2pdf'
                  ? lang === 'bn'
                    ? 'PDF তৈরি ও ডাউনলোড করুন'
                    : 'Generate & Download PDF'
                  : mode === 'merge'
                    ? lang === 'bn'
                      ? 'PDF মার্জ ও ডাউনলোড করুন'
                      : 'Merge & Download PDF'
                    : mode === 'split'
                      ? lang === 'bn'
                        ? 'নির্বাচিত পেজ ডাউনলোড করুন'
                        : 'Extract & Download PDF'
                      : mode === 'rotate'
                        ? lang === 'bn'
                          ? `${rotateDeg}° রোটেট করে সেভ করুন`
                          : `Rotate ${rotateDeg}° & Download PDF`
                        : lang === 'bn'
                          ? 'ওয়াটারমার্ক যুক্ত করে ডাউনলোড করুন'
                          : 'Apply Watermark & Download PDF'}
            </span>
          </button>
        </div>
      )}

      {/* Direct Native Anchor Fallback Card so PDFs Always Save Even in Strict Mobile Browsers/Iframes */}
      {readyPdf && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/80 p-4 dark:border-emerald-900/60 dark:bg-emerald-950/40">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <div>
              <p className="text-xs font-bold text-emerald-950 dark:text-emerald-200">
                {lang === 'bn' ? 'আপনার PDF প্রস্তুত!' : 'Your PDF is Ready!'} — {readyPdf.filename}
              </p>
              <p className="font-mono text-[11px] tabular-nums text-emerald-800 dark:text-emerald-400">
                {readyPdf.label} · {readyPdf.sizeText}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href={readyPdf.url}
              download={readyPdf.filename}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{lang === 'bn' ? 'সরাসরি সেভ করুন' : 'Direct Save'}</span>
            </a>
            <a
              href={readyPdf.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-3 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-50 dark:border-emerald-800 dark:bg-slate-900 dark:text-emerald-300"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>{lang === 'bn' ? 'প্রিভিউ দেখুন' : 'Open PDF'}</span>
            </a>
          </div>
        </div>
      )}
    </div>
  );
};
