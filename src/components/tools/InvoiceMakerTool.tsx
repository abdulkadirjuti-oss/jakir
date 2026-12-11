import React, { useEffect, useRef, useState } from 'react';
import { PDFDocument } from 'pdf-lib';
import {
  Check,
  CheckCircle2,
  Download,
  ExternalLink,
  FileImage,
  Loader2,
  Plus,
  Printer,
  RefreshCw,
  Save,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { Language } from '../../types';
import { formatBytes } from '../../utils/browserMedia';

interface InvoiceMakerToolProps {
  lang: Language;
  onRequestDownload: (blob: Blob, filename: string, label: string) => void;
}

interface LineItem {
  id: string;
  description: string;
  qty: number;
  price: number;
}

type PaymentStatus = 'UNPAID' | 'PAID' | 'PARTIAL';
type PaymentMethod = 'bKash / Nagad' | 'Bank Transfer' | 'Cash' | 'Card';
type InvoiceTheme = 'executive' | 'minimal' | 'thermal';

const PROFILE_STORAGE_KEY = 'kitflow_invoice_profile_v2';

const CURRENCIES = [
  { code: 'BDT', symbol: '৳', label: 'BDT (৳)' },
  { code: 'USD', symbol: '$', label: 'USD ($)' },
  { code: 'EUR', symbol: '€', label: 'EUR (€)' },
  { code: 'GBP', symbol: '£', label: 'GBP (£)' },
  { code: 'INR', symbol: '₹', label: 'INR (₹)' },
] as const;

interface SavedProfile {
  businessName: string;
  businessContact: string;
  currencyCode: (typeof CURRENCIES)[number]['code'];
  paymentMethod: PaymentMethod;
  accentHex: string;
  logoDataUrl?: string | null;
  notes: string;
}

function loadSavedProfile(): SavedProfile | null {
  try {
    const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as SavedProfile;
  } catch {
    return null;
  }
}

export const InvoiceMakerTool: React.FC<InvoiceMakerToolProps> = ({ lang, onRequestDownload }) => {
  const initialProfile = loadSavedProfile();

  const [theme, setTheme] = useState<InvoiceTheme>('executive');
  const [accentHex, setAccentHex] = useState<string>(initialProfile?.accentHex || '#1D4ED8');
  const [logoDataUrl, setLogoDataUrl] = useState<string | null>(
    initialProfile?.logoDataUrl || null
  );

  const [businessName, setBusinessName] = useState(
    initialProfile?.businessName || 'Studio Craft BD'
  );
  const [businessContact, setBusinessContact] = useState(
    initialProfile?.businessContact || 'Dhaka · +880 1700-000000'
  );
  const [clientName, setClientName] = useState('Tariq Hasan');
  const [clientContact, setClientContact] = useState('client@example.com');
  const [invoiceNo, setInvoiceNo] = useState('INV-2026-01');
  const [issueDate, setIssueDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [dueDate, setDueDate] = useState(() => {
    const d = new Date(Date.now() + 7 * 86400000);
    return d.toISOString().slice(0, 10);
  });
  const [currencyCode, setCurrencyCode] = useState<(typeof CURRENCIES)[number]['code']>(
    initialProfile?.currencyCode || 'BDT'
  );
  const [statusStamp, setStatusStamp] = useState<PaymentStatus>('UNPAID');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    initialProfile?.paymentMethod || 'bKash / Nagad'
  );
  const [taxPercent, setTaxPercent] = useState<number>(0);
  const [discountAmount, setDiscountAmount] = useState<number>(0);
  const [notes, setNotes] = useState(
    initialProfile?.notes || 'Thank you for your business. Payment due within 7 days.'
  );
  const [items, setItems] = useState<LineItem[]>([
    { id: '1', description: 'UI/UX Design & Landing Page Setup', qty: 1, price: 8500 },
    { id: '2', description: 'Monthly Hosting & Maintenance', qty: 1, price: 1500 },
  ]);
  const [busy, setBusy] = useState(false);
  const [profileSaved, setProfileSaved] = useState(false);
  const [livePreviewUrl, setLivePreviewUrl] = useState<string>('');
  const [readyPdf, setReadyPdf] = useState<{ url: string; filename: string; sizeText: string } | null>(
    null
  );
  const logoInputRef = useRef<HTMLInputElement | null>(null);

  const currencySymbol = CURRENCIES.find((c) => c.code === currencyCode)?.symbol || '৳';

  const subtotal = items.reduce(
    (sum, item) => sum + Math.max(0, item.qty) * Math.max(0, item.price),
    0
  );
  const taxValue = (subtotal * Math.max(0, taxPercent)) / 100;
  const grandTotal = Math.max(0, subtotal + taxValue - Math.max(0, discountAmount));

  const formatMoney = (val: number) =>
    `${currencySymbol}${val.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;

  const renderInvoiceCanvas = async (): Promise<HTMLCanvasElement> => {
    const W = 1240;
    const H = 1754;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable');

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, W, H);

    // Theme top strip
    if (theme === 'executive') {
      ctx.fillStyle = accentHex;
      ctx.fillRect(0, 0, W, 18);
    } else if (theme === 'thermal') {
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(0, 0, W, 118);
    } else {
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(0, 0, W, 6);
    }

    const padX = 84;
    let y = theme === 'thermal' ? 76 : 96;

    // Optional uploaded business logo
    let logoOffsetX = 0;
    if (logoDataUrl && theme !== 'thermal') {
      try {
        const logoImg = await new Promise<HTMLImageElement>((resolve, reject) => {
          const im = new Image();
          im.onload = () => resolve(im);
          im.onerror = () => reject(new Error('logo err'));
          im.src = logoDataUrl;
        });
        const lH = 74;
        const lW = Math.min(180, (logoImg.naturalWidth / Math.max(1, logoImg.naturalHeight)) * lH);
        ctx.drawImage(logoImg, padX, y - 48, lW, lH);
        logoOffsetX = lW + 22;
      } catch {
        // ignore invalid logo
      }
    }

    // Header Title & Invoice No
    ctx.fillStyle = theme === 'thermal' ? '#FFFFFF' : '#0F172A';
    ctx.font = '700 38px "Plus Jakarta Sans", "Noto Sans Bengali", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(businessName.trim() || 'Business Name', padX + logoOffsetX, y);

    ctx.textAlign = 'right';
    ctx.fillStyle =
      theme === 'thermal' ? '#FFFFFF' : theme === 'minimal' ? '#0F172A' : accentHex;
    ctx.font = '800 34px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(theme === 'thermal' ? 'CASH MEMO' : 'INVOICE', W - padX, y);

    y += theme === 'thermal' ? 84 : 38;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#475569';
    ctx.font = '400 22px "DM Sans", "Noto Sans Bengali", sans-serif';
    ctx.fillText(businessContact.trim(), padX + logoOffsetX, y);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#0F172A';
    ctx.font = '600 22px "JetBrains Mono", monospace';
    ctx.fillText(`#${invoiceNo.trim() || 'INV-001'}`, W - padX, y);

    y += 30;
    ctx.fillStyle = '#64748B';
    ctx.font = '400 19px "JetBrains Mono", monospace';
    ctx.fillText(`Issued: ${issueDate}  ·  Due: ${dueDate}`, W - padX, y);

    // Status stamp badge
    y += 30;
    const stampColor =
      statusStamp === 'PAID'
        ? '#047857'
        : statusStamp === 'PARTIAL'
          ? '#B45309'
          : '#DC2626';
    const stampBg =
      statusStamp === 'PAID'
        ? '#ECFDF5'
        : statusStamp === 'PARTIAL'
          ? '#FFFBEB'
          : '#FEF2F2';
    const stampWidth = 148;
    const stampHeight = 36;
    ctx.fillStyle = stampBg;
    ctx.fillRect(W - padX - stampWidth, y - 24, stampWidth, stampHeight);
    ctx.strokeStyle = stampColor;
    ctx.lineWidth = 2;
    ctx.strokeRect(W - padX - stampWidth, y - 24, stampWidth, stampHeight);
    ctx.fillStyle = stampColor;
    ctx.textAlign = 'center';
    ctx.font = '800 18px "JetBrains Mono", monospace';
    ctx.fillText(statusStamp, W - padX - stampWidth / 2, y);

    y += 34;
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(padX, y);
    ctx.lineTo(W - padX, y);
    ctx.stroke();

    // Bill To & Payment Method
    y += 46;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#64748B';
    ctx.font = '600 18px "DM Sans", sans-serif';
    ctx.fillText('BILL TO', padX, y);

    ctx.textAlign = 'right';
    ctx.fillText('PAYMENT METHOD', W - padX, y);

    y += 34;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#0F172A';
    ctx.font = '700 26px "Plus Jakarta Sans", "Noto Sans Bengali", sans-serif';
    ctx.fillText(clientName.trim() || 'Client', padX, y);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#0F172A';
    ctx.font = '600 22px "DM Sans", sans-serif';
    ctx.fillText(paymentMethod, W - padX, y);

    y += 30;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#475569';
    ctx.font = '400 21px "DM Sans", "Noto Sans Bengali", sans-serif';
    ctx.fillText(clientContact.trim(), padX, y);

    // Table Header
    y += 64;
    ctx.fillStyle = theme === 'executive' ? `${accentHex}14` : '#F8FAFC';
    ctx.fillRect(padX, y - 34, W - padX * 2, 52);
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(padX, y - 34, W - padX * 2, 52);

    ctx.fillStyle = '#334155';
    ctx.font = '700 19px "DM Sans", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('DESCRIPTION', padX + 18, y);
    ctx.textAlign = 'right';
    ctx.fillText('QTY', W - padX - 360, y);
    ctx.fillText('UNIT PRICE', W - padX - 190, y);
    ctx.fillText('AMOUNT', W - padX - 18, y);

    y += 50;
    for (const item of items) {
      const amount = Math.max(0, item.qty) * Math.max(0, item.price);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#0F172A';
      ctx.font = '500 22px "DM Sans", "Noto Sans Bengali", sans-serif';
      const desc = (item.description || 'Item').slice(0, 48);
      ctx.fillText(desc, padX + 18, y);

      ctx.textAlign = 'right';
      ctx.fillStyle = '#334155';
      ctx.font = '500 21px "JetBrains Mono", monospace';
      ctx.fillText(String(item.qty), W - padX - 360, y);
      ctx.fillText(formatMoney(item.price), W - padX - 190, y);
      ctx.fillStyle = '#0F172A';
      ctx.font = '700 21px "JetBrains Mono", monospace';
      ctx.fillText(formatMoney(amount), W - padX - 18, y);

      y += 22;
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(padX, y);
      ctx.lineTo(W - padX, y);
      ctx.stroke();
      y += 42;
      if (y > 1340) break;
    }

    // Totals block
    y += 24;
    const summaryLeft = W - padX - 420;
    const drawSummaryRow = (label: string, val: string, bold = false) => {
      ctx.textAlign = 'left';
      ctx.fillStyle = bold ? '#0F172A' : '#475569';
      ctx.font = bold
        ? '700 24px "Plus Jakarta Sans", sans-serif'
        : '500 21px "DM Sans", sans-serif';
      ctx.fillText(label, summaryLeft, y);

      ctx.textAlign = 'right';
      ctx.fillStyle = bold ? accentHex : '#0F172A';
      ctx.font = bold
        ? '700 26px "JetBrains Mono", monospace'
        : '600 21px "JetBrains Mono", monospace';
      ctx.fillText(val, W - padX - 18, y);
      y += 40;
    };

    drawSummaryRow('Subtotal', formatMoney(subtotal));
    if (taxPercent > 0) drawSummaryRow(`Tax / VAT (${taxPercent}%)`, formatMoney(taxValue));
    if (discountAmount > 0) drawSummaryRow('Discount', `-${formatMoney(discountAmount)}`);

    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(summaryLeft, y - 16);
    ctx.lineTo(W - padX, y - 16);
    ctx.stroke();
    y += 14;
    drawSummaryRow(
      statusStamp === 'PAID' ? 'Total Paid' : 'Total Due',
      formatMoney(grandTotal),
      true
    );

    if (notes.trim()) {
      ctx.textAlign = 'left';
      ctx.fillStyle = '#64748B';
      ctx.font = '600 18px "DM Sans", sans-serif';
      ctx.fillText('NOTES & PAYMENT TERMS', padX, H - 180);

      ctx.fillStyle = '#334155';
      ctx.font = '400 20px "DM Sans", "Noto Sans Bengali", sans-serif';
      ctx.fillText(notes.trim().slice(0, 95), padX, H - 144);
    }

    ctx.fillStyle = '#94A3B8';
    ctx.font = '400 17px "DM Sans", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('Generated with KitFlow Invoice Studio', padX, H - 64);

    return canvas;
  };

  useEffect(() => {
    let active = true;
    const t = window.setTimeout(async () => {
      try {
        const c = await renderInvoiceCanvas();
        if (active) setLivePreviewUrl(c.toDataURL('image/jpeg', 0.72));
      } catch {
        // ignore
      }
    }, 150);
    return () => {
      active = false;
      window.clearTimeout(t);
    };
  }, [
    theme,
    accentHex,
    logoDataUrl,
    businessName,
    businessContact,
    clientName,
    clientContact,
    invoiceNo,
    issueDate,
    dueDate,
    currencyCode,
    statusStamp,
    paymentMethod,
    taxPercent,
    discountAmount,
    notes,
    items,
  ]);

  useEffect(() => {
    return () => {
      if (readyPdf?.url) URL.revokeObjectURL(readyPdf.url);
    };
  }, [readyPdf]);

  const addItem = () => {
    setItems((prev) => [...prev, { id: String(Date.now()), description: '', qty: 1, price: 0 }]);
  };

  const updateItem = (id: string, patch: Partial<LineItem>) => {
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)));
  };

  const removeItem = (id: string) => {
    setItems((prev) => (prev.length > 1 ? prev.filter((it) => it.id !== id) : prev));
  };

  const handleNextInvoiceNo = () => {
    const match = invoiceNo.match(/^(.*?)(\d+)$/);
    if (match) {
      const nextNum = String(Number(match[2]) + 1).padStart(match[2].length, '0');
      setInvoiceNo(`${match[1]}${nextNum}`);
    } else {
      setInvoiceNo(`${invoiceNo}-02`);
    }
  };

  const handleSaveProfile = () => {
    try {
      const payload: SavedProfile = {
        businessName,
        businessContact,
        currencyCode,
        paymentMethod,
        accentHex,
        logoDataUrl,
        notes,
      };
      localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(payload));
      setProfileSaved(true);
      setTimeout(() => setProfileSaved(false), 2000);
    } catch {
      // ignore
    }
  };

  const handleExportPdf = async () => {
    setBusy(true);
    try {
      const canvas = await renderInvoiceCanvas();
      const pngBlob = await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error('Failed to render invoice'))),
          'image/png'
        )
      );
      const pngBytes = await pngBlob.arrayBuffer();
      const pdfDoc = await PDFDocument.create();
      const page = pdfDoc.addPage([595.28, 841.89]);
      const pngImg = await pdfDoc.embedPng(pngBytes);
      page.drawImage(pngImg, { x: 0, y: 0, width: 595.28, height: 841.89 });

      const pdfBytes = await pdfDoc.save();
      const blob = new Blob([new Uint8Array(pdfBytes)], { type: 'application/pdf' });
      const cleanNo = (invoiceNo || 'invoice').replace(/[^a-zA-Z0-9_-]/g, '-');
      const filename = `${cleanNo}.pdf`;
      const url = URL.createObjectURL(blob);
      setReadyPdf((prev) => {
        if (prev?.url) URL.revokeObjectURL(prev.url);
        return { url, filename, sizeText: formatBytes(blob.size) };
      });
      onRequestDownload(blob, filename, `Invoice PDF (${formatBytes(blob.size)})`);
    } finally {
      setBusy(false);
    }
  };

  const handleExportPng = async () => {
    setBusy(true);
    try {
      const canvas = await renderInvoiceCanvas();
      const pngBlob = await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Failed to render PNG'))), 'image/png')
      );
      const cleanNo = (invoiceNo || 'invoice').replace(/[^a-zA-Z0-9_-]/g, '-');
      onRequestDownload(
        pngBlob,
        `${cleanNo}.png`,
        `Invoice Image PNG (${formatBytes(pngBlob.size)})`
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-5 dark:border-slate-800">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
            {lang === 'bn'
              ? 'প্রো ইনভয়েস ও ক্যাশ মেমো স্টুডিও (লাইভ A4 প্রিভিউ)'
              : 'Pro Invoice & Cash Memo Studio (Live A4 Preview)'}
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            {lang === 'bn'
              ? 'দোকানের লোগো, ৩টি ডিজাইন টেমপ্লেট, ব্র্যান্ড রঙ, PAID/UNPAID স্ট্যাম্প এবং ডানপাশে লাইভ A4 প্রিভিউ দেখে সরাসরি PDF বা PNG বিল ডাউনলোড করুন।'
              : 'Add your shop logo, pick from 3 invoice styles, customize brand accent colors, preview live A4 formatting in real time, and export watermark-free PDF or PNG.'}
          </p>
        </div>

        <button
          type="button"
          onClick={handleSaveProfile}
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100 dark:border-slate-700 dark:bg-slate-800 dark:text-amber-300"
        >
          {profileSaved ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Save className="h-3.5 w-3.5" />}
          <span>
            {profileSaved
              ? lang === 'bn'
                ? 'প্রোফাইল সেভ হয়েছে'
                : 'Profile Saved'
              : lang === 'bn'
                ? 'দোকানের তথ্য ও লোগো সেভ'
                : 'Save Shop Profile'}
          </span>
        </button>
      </div>

      {/* Main Split: Left Editor + Right Live A4 Preview */}
      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-12">
        <div className="space-y-5 xl:col-span-7">
          {/* Template + Logo + Color Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 dark:border-slate-800 dark:bg-slate-950/60">
            <div className="inline-flex rounded-lg bg-slate-200/70 p-0.5 dark:bg-slate-800">
              {(
                [
                  { id: 'executive', label: lang === 'bn' ? 'এক্সিকিউটিভ' : 'Executive' },
                  { id: 'minimal', label: lang === 'bn' ? 'মিনিমাল' : 'Minimal' },
                  { id: 'thermal', label: lang === 'bn' ? 'ক্যাশ মেমো' : 'Cash Memo' },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTheme(t.id)}
                  className={`rounded-md px-2.5 py-1.5 text-xs font-semibold ${
                    theme === t.id
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                type="color"
                value={accentHex}
                onChange={(e) => setAccentHex(e.target.value)}
                aria-label="Invoice accent color"
                className="h-8 w-8 cursor-pointer rounded-lg border border-slate-300 bg-white p-0.5"
              />
              <input
                ref={logoInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const reader = new FileReader();
                  reader.onload = () => {
                    if (typeof reader.result === 'string') setLogoDataUrl(reader.result);
                  };
                  reader.readAsDataURL(file);
                }}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => logoInputRef.current?.click()}
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                <Upload className="h-3 w-3" />
                <span>{lang === 'bn' ? 'শপ লোগো' : 'Upload Logo'}</span>
              </button>
              {logoDataUrl && (
                <button
                  type="button"
                  onClick={() => setLogoDataUrl(null)}
                  aria-label="Remove logo"
                  className="inline-flex h-8 items-center rounded-lg px-2 text-xs text-rose-600 hover:bg-rose-50"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Form Grid */}
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {lang === 'bn' ? 'আপনার ব্যবসা / নাম' : 'Your Business / Name'}
              </label>
              <input
                type="text"
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {lang === 'bn' ? 'ঠিকানা / ফোন নম্বর' : 'Business Phone / Address'}
              </label>
              <input
                type="text"
                value={businessContact}
                onChange={(e) => setBusinessContact(e.target.value)}
                className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {lang === 'bn' ? 'ক্রেতার নাম (Bill To)' : 'Client Name (Bill To)'}
              </label>
              <input
                type="text"
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {lang === 'bn' ? 'ক্রেতার ইমেইল / ফোন' : 'Client Contact'}
              </label>
              <input
                type="text"
                value={clientContact}
                onChange={(e) => setClientContact(e.target.value)}
                className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div>
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {lang === 'bn' ? 'ইনভয়েস নং' : 'Invoice #'}
                </label>
                <button
                  type="button"
                  onClick={handleNextInvoiceNo}
                  title="Increment Invoice Number"
                  className="text-[11px] font-semibold text-amber-700 hover:underline dark:text-amber-400"
                >
                  <RefreshCw className="inline h-3 w-3" /> +1
                </button>
              </div>
              <input
                type="text"
                value={invoiceNo}
                onChange={(e) => setInvoiceNo(e.target.value)}
                className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-2.5 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {lang === 'bn' ? 'মুদ্রা' : 'Currency'}
              </label>
              <select
                value={currencyCode}
                onChange={(e) =>
                  setCurrencyCode(e.target.value as (typeof CURRENCIES)[number]['code'])
                }
                className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              >
                {CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {lang === 'bn' ? 'স্ট্যাটাস' : 'Stamp'}
              </label>
              <select
                value={statusStamp}
                onChange={(e) => setStatusStamp(e.target.value as PaymentStatus)}
                className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-2 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              >
                <option value="UNPAID">UNPAID</option>
                <option value="PAID">PAID</option>
                <option value="PARTIAL">PARTIAL</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {lang === 'bn' ? 'পেমেন্ট' : 'Method'}
              </label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              >
                <option value="bKash / Nagad">bKash / Nagad</option>
                <option value="Bank Transfer">Bank Transfer</option>
                <option value="Cash">Cash</option>
                <option value="Card">Card</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {lang === 'bn' ? 'ইস্যু তারিখ' : 'Issue Date'}
              </label>
              <input
                type="date"
                value={issueDate}
                onChange={(e) => setIssueDate(e.target.value)}
                className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-2 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {lang === 'bn' ? 'শেষ তারিখ' : 'Due Date'}
              </label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-2 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {lang === 'bn' ? 'ভ্যাট (%)' : 'Tax (%)'}
              </label>
              <input
                type="number"
                min={0}
                max={50}
                value={taxPercent}
                onChange={(e) => setTaxPercent(Math.max(0, Number(e.target.value)))}
                className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-2.5 font-mono text-xs tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {lang === 'bn' ? `ছাড় (${currencySymbol})` : `Discount (${currencySymbol})`}
              </label>
              <input
                type="number"
                min={0}
                value={discountAmount}
                onChange={(e) => setDiscountAmount(Math.max(0, Number(e.target.value)))}
                className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-2.5 font-mono text-xs tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
          </div>

          {/* Line Items */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200">
                {lang === 'bn' ? 'পণ্য / সার্ভিসের তালিকা' : 'Line Items'}
              </h3>
              <button
                type="button"
                onClick={addItem}
                className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{lang === 'bn' ? 'লাইন যোগ' : 'Add Row'}</span>
              </button>
            </div>

            {items.map((item, idx) => (
              <div
                key={item.id}
                className="grid grid-cols-12 items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-2 dark:border-slate-800 dark:bg-slate-950/60"
              >
                <div className="col-span-12 sm:col-span-6">
                  <input
                    type="text"
                    value={item.description}
                    onChange={(e) => updateItem(item.id, { description: e.target.value })}
                    placeholder={
                      lang === 'bn' ? `আইটেম ${idx + 1} বিবরণ` : `Item ${idx + 1} description`
                    }
                    className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                </div>
                <div className="col-span-4 sm:col-span-2">
                  <input
                    type="number"
                    min={1}
                    value={item.qty}
                    onChange={(e) =>
                      updateItem(item.id, { qty: Math.max(0, Number(e.target.value)) })
                    }
                    aria-label="Quantity"
                    className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2 text-right font-mono text-xs tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                </div>
                <div className="col-span-6 sm:col-span-3">
                  <input
                    type="number"
                    min={0}
                    value={item.price}
                    onChange={(e) =>
                      updateItem(item.id, { price: Math.max(0, Number(e.target.value)) })
                    }
                    aria-label="Unit Price"
                    className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2 text-right font-mono text-xs tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                </div>
                <div className="col-span-2 flex justify-end sm:col-span-1">
                  <button
                    type="button"
                    onClick={() => removeItem(item.id)}
                    aria-label="Remove item"
                    className="rounded-lg p-1.5 text-slate-500 hover:text-red-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              {lang === 'bn' ? 'নোট বা পেমেন্ট শর্তাবলী' : 'Notes / Payment Instructions'}
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>
        </div>

        {/* Right Sticky Live A4 Preview + Download Panel */}
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-slate-100/80 p-4 xl:sticky xl:top-6 xl:col-span-5 dark:border-slate-800 dark:bg-slate-950/70">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-slate-800 dark:text-slate-200">
              {lang === 'bn' ? 'লাইভ A4 বিল প্রিভিউ' : 'Live A4 Preview'}
            </span>
            <span className="font-mono font-bold tabular-nums text-blue-700 dark:text-blue-400">
              {formatMoney(grandTotal)}
            </span>
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs dark:border-slate-800">
            {livePreviewUrl ? (
              <img
                src={livePreviewUrl}
                alt="Live invoice A4 preview"
                className="aspect-[1240/1754] w-full object-contain"
              />
            ) : (
              <div className="aspect-[1240/1754] w-full bg-slate-50" />
            )}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={handleExportPdf}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-600 to-orange-600 px-3 py-2 text-xs font-semibold text-white hover:from-amber-700 hover:to-orange-700 disabled:opacity-60"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
              <span>{lang === 'bn' ? 'PDF ডাউনলোড' : 'Download PDF'}</span>
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={handleExportPng}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              <FileImage className="h-4 w-4" />
              <span>{lang === 'bn' ? 'PNG ছবি' : 'PNG Image'}</span>
            </button>
          </div>

          {readyPdf && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 dark:border-emerald-900 dark:bg-emerald-950/40">
              <span className="flex items-center gap-1.5 text-xs font-bold text-emerald-800 dark:text-emerald-300">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>
                  {readyPdf.filename} ({readyPdf.sizeText})
                </span>
              </span>
              <div className="flex gap-1.5">
                <a
                  href={readyPdf.url}
                  download={readyPdf.filename}
                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-emerald-700"
                >
                  <Download className="h-3 w-3" />
                  <span>{lang === 'bn' ? 'সেভ' : 'Save'}</span>
                </a>
                <a
                  href={readyPdf.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-emerald-800 dark:border-emerald-800 dark:bg-slate-900 dark:text-emerald-300"
                >
                  <ExternalLink className="h-3 w-3" />
                  <span>{lang === 'bn' ? 'প্রিন্ট' : 'Open'}</span>
                </a>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex min-h-[36px] w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>{lang === 'bn' ? 'পেজ প্রিন্ট করুন' : 'Print Page'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
