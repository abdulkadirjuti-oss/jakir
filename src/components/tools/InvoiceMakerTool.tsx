import React, { useState } from 'react';
import { PDFDocument } from 'pdf-lib';
import { Check, Download, FileImage, Loader2, Plus, Save, Trash2 } from 'lucide-react';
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

const PROFILE_STORAGE_KEY = 'kitflow_invoice_profile_v1';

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

  const [businessName, setBusinessName] = useState(initialProfile?.businessName || 'Studio Craft BD');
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

  const currencySymbol = CURRENCIES.find((c) => c.code === currencyCode)?.symbol || '৳';

  const subtotal = items.reduce((sum, item) => sum + Math.max(0, item.qty) * Math.max(0, item.price), 0);
  const taxValue = (subtotal * Math.max(0, taxPercent)) / 100;
  const grandTotal = Math.max(0, subtotal + taxValue - Math.max(0, discountAmount));

  const addItem = () => {
    setItems((prev) => [
      ...prev,
      { id: String(Date.now()), description: '', qty: 1, price: 0 },
    ]);
  };

  const updateItem = (id: string, patch: Partial<LineItem>) => {
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)));
  };

  const removeItem = (id: string) => {
    setItems((prev) => (prev.length > 1 ? prev.filter((it) => it.id !== id) : prev));
  };

  const handleSaveProfile = () => {
    try {
      const payload: SavedProfile = {
        businessName,
        businessContact,
        currencyCode,
        paymentMethod,
        notes,
      };
      localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(payload));
      setProfileSaved(true);
      setTimeout(() => setProfileSaved(false), 2000);
    } catch {
      // ignore storage quota errors
    }
  };

  const formatMoney = (val: number) =>
    `${currencySymbol}${val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  const renderInvoiceCanvas = (): HTMLCanvasElement => {
    const W = 1240;
    const H = 1754;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable');

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, W, H);

    // Top accent rule
    ctx.fillStyle = '#1D4ED8';
    ctx.fillRect(0, 0, W, 14);

    const padX = 84;
    let y = 96;

    // Header
    ctx.fillStyle = '#0F172A';
    ctx.font = '700 40px "Plus Jakarta Sans", "Noto Sans Bengali", sans-serif';
    ctx.fillText(businessName.trim() || 'Business Name', padX, y);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#1D4ED8';
    ctx.font = '800 34px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('INVOICE', W - padX, y);

    y += 36;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#475569';
    ctx.font = '400 22px "DM Sans", "Noto Sans Bengali", sans-serif';
    ctx.fillText(businessContact.trim(), padX, y);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#0F172A';
    ctx.font = '600 22px "JetBrains Mono", monospace';
    ctx.fillText(`#${invoiceNo.trim() || 'INV-001'}`, W - padX, y);

    y += 30;
    ctx.fillStyle = '#64748B';
    ctx.font = '400 19px "JetBrains Mono", monospace';
    ctx.fillText(`Issued: ${issueDate}  ·  Due: ${dueDate}`, W - padX, y);

    // Status stamp badge on header
    y += 28;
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

    // Hairline divider
    y += 34;
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(padX, y);
    ctx.lineTo(W - padX, y);
    ctx.stroke();

    // Bill To & Payment Method columns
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
    ctx.fillStyle = '#F8FAFC';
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
      ctx.font = bold ? '700 24px "Plus Jakarta Sans", sans-serif' : '500 21px "DM Sans", sans-serif';
      ctx.fillText(label, summaryLeft, y);

      ctx.textAlign = 'right';
      ctx.fillStyle = bold ? '#1D4ED8' : '#0F172A';
      ctx.font = bold ? '700 26px "JetBrains Mono", monospace' : '600 21px "JetBrains Mono", monospace';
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
    drawSummaryRow(statusStamp === 'PAID' ? 'Total Paid' : 'Total Due', formatMoney(grandTotal), true);

    // Notes footer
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

  const handleExportPdf = async () => {
    setBusy(true);
    try {
      const canvas = renderInvoiceCanvas();
      const pngBlob = await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Failed to render invoice'))), 'image/png')
      );
      const pngBytes = await pngBlob.arrayBuffer();
      const pdfDoc = await PDFDocument.create();
      const page = pdfDoc.addPage([595.28, 841.89]);
      const pngImg = await pdfDoc.embedPng(pngBytes);
      page.drawImage(pngImg, { x: 0, y: 0, width: 595.28, height: 841.89 });

      const pdfBytes = await pdfDoc.save();
      const blob = new Blob([pdfBytes.buffer as ArrayBuffer], { type: 'application/pdf' });
      const cleanNo = (invoiceNo || 'invoice').replace(/[^a-zA-Z0-9_-]/g, '-');
      onRequestDownload(blob, `${cleanNo}.pdf`, `Invoice PDF (${formatBytes(blob.size)})`);
    } finally {
      setBusy(false);
    }
  };

  const handleExportPng = async () => {
    setBusy(true);
    try {
      const canvas = renderInvoiceCanvas();
      const pngBlob = await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Failed to render PNG'))), 'image/png')
      );
      const cleanNo = (invoiceNo || 'invoice').replace(/[^a-zA-Z0-9_-]/g, '-');
      onRequestDownload(pngBlob, `${cleanNo}.png`, `Invoice Image PNG (${formatBytes(pngBlob.size)})`);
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
              ? 'ইনভয়েস ও ক্যাশ মেমো স্টুডিও (PDF ও PNG)'
              : 'Professional Invoice & Cash Memo Studio (PDF & PNG)'}
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            {lang === 'bn'
              ? 'দোকান বা ফ্রিল্যান্সিং সার্ভিসের জন্য PAID/UNPAID স্ট্যাম্প, পেমেন্ট মেথড ও শপ প্রোফাইল সেভ সুবিধাসহ বাংলা বা ইংরেজিতে A4 বিল তৈরি করুন।'
              : 'Create itemized A4 invoices with PAID/UNPAID stamp, due date, payment method, and one-click local Shop Profile persistence.'}
          </p>
        </div>

        <button
          type="button"
          onClick={handleSaveProfile}
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
        >
          {profileSaved ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Save className="h-3.5 w-3.5" />}
          <span>
            {profileSaved
              ? lang === 'bn'
                ? 'প্রোফাইল সেভ হয়েছে'
                : 'Profile Saved'
              : lang === 'bn'
              ? 'দোকানের তথ্য সেভ করুন'
              : 'Save Shop Profile'}
          </span>
        </button>
      </div>

      {/* Form Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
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
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              {lang === 'bn' ? 'মুদ্রা' : 'Currency'}
            </label>
            <select
              value={currencyCode}
              onChange={(e) => setCurrencyCode(e.target.value as (typeof CURRENCIES)[number]['code'])}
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
              {lang === 'bn' ? 'স্ট্যাটাস' : 'Status Stamp'}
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
        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
            {lang === 'bn' ? 'পেমেন্ট মাধ্যম' : 'Payment Method'}
          </label>
          <select
            value={paymentMethod}
            onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
            className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          >
            <option value="bKash / Nagad">bKash / Nagad</option>
            <option value="Bank Transfer">Bank Transfer</option>
            <option value="Cash">Cash</option>
            <option value="Card">Card</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
            {lang === 'bn' ? 'ইনভয়েস নং' : 'Invoice #'}
          </label>
          <input
            type="text"
            value={invoiceNo}
            onChange={(e) => setInvoiceNo(e.target.value)}
            className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
            {lang === 'bn' ? 'ইস্যু তারিখ' : 'Issue Date'}
          </label>
          <input
            type="date"
            value={issueDate}
            onChange={(e) => setIssueDate(e.target.value)}
            className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-2.5 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
            {lang === 'bn' ? 'পরিশোধের শেষ তারিখ' : 'Due Date'}
          </label>
          <input
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-2.5 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          />
        </div>
      </div>

      {/* Line Items Table */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold tracking-wide text-slate-700 dark:text-slate-300">
            {lang === 'bn' ? 'পণ্য / সার্ভিসের তালিকা' : 'Line Items'}
          </h3>
          <button
            type="button"
            onClick={addItem}
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{lang === 'bn' ? 'নতুন লাইন যোগ' : 'Add Row'}</span>
          </button>
        </div>

        <div className="space-y-2">
          {items.map((item, idx) => (
            <div
              key={item.id}
              className="grid grid-cols-12 items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 dark:border-slate-800 dark:bg-slate-950/60"
            >
              <div className="col-span-12 sm:col-span-6">
                <input
                  type="text"
                  value={item.description}
                  onChange={(e) => updateItem(item.id, { description: e.target.value })}
                  placeholder={lang === 'bn' ? `আইটেম ${idx + 1} এর বিবরণ` : `Item ${idx + 1} description`}
                  className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
              </div>
              <div className="col-span-4 sm:col-span-2">
                <input
                  type="number"
                  min={1}
                  value={item.qty}
                  onChange={(e) => updateItem(item.id, { qty: Math.max(0, Number(e.target.value)) })}
                  aria-label="Quantity"
                  className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-right font-mono text-sm tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
              </div>
              <div className="col-span-6 sm:col-span-3">
                <input
                  type="number"
                  min={0}
                  value={item.price}
                  onChange={(e) => updateItem(item.id, { price: Math.max(0, Number(e.target.value)) })}
                  aria-label="Unit Price"
                  className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-right font-mono text-sm tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
              </div>
              <div className="col-span-2 flex justify-end sm:col-span-1">
                <button
                  type="button"
                  onClick={() => removeItem(item.id)}
                  aria-label="Remove item"
                  className="rounded-lg p-2 text-slate-500 hover:text-red-600"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Tax, Discount & Summary */}
      <div className="grid grid-cols-1 gap-5 border-t border-slate-200 pt-5 lg:grid-cols-12 dark:border-slate-800">
        <div className="space-y-3 lg:col-span-7">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {lang === 'bn' ? 'ট্যাক্স / ভ্যাট (%)' : 'Tax / VAT (%)'}
              </label>
              <input
                type="number"
                min={0}
                max={50}
                value={taxPercent}
                onChange={(e) => setTaxPercent(Math.max(0, Number(e.target.value)))}
                className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-sm tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {lang === 'bn' ? `ডিসকাউন্ট (${currencySymbol})` : `Discount (${currencySymbol})`}
              </label>
              <input
                type="number"
                min={0}
                value={discountAmount}
                onChange={(e) => setDiscountAmount(Math.max(0, Number(e.target.value)))}
                className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-sm tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              {lang === 'bn' ? 'নোট বা পেমেন্ট শর্তাবলী' : 'Notes / Payment Instructions'}
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50 p-4 lg:col-span-5 dark:border-slate-800 dark:bg-slate-950/60">
          <div className="space-y-2 text-sm">
            <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
              <span>{lang === 'bn' ? 'সাব-টোটাল' : 'Subtotal'}</span>
              <span className="font-mono font-medium tabular-nums text-slate-900 dark:text-white">
                {formatMoney(subtotal)}
              </span>
            </div>
            {taxPercent > 0 && (
              <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
                <span>Tax ({taxPercent}%)</span>
                <span className="font-mono font-medium tabular-nums text-slate-900 dark:text-white">
                  {formatMoney(taxValue)}
                </span>
              </div>
            )}
            {discountAmount > 0 && (
              <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
                <span>{lang === 'bn' ? 'ডিসকাউন্ট' : 'Discount'}</span>
                <span className="font-mono font-medium tabular-nums text-emerald-700 dark:text-emerald-400">
                  -{formatMoney(discountAmount)}
                </span>
              </div>
            )}
            <div className="flex items-center justify-between border-t border-slate-200 pt-2.5 text-base font-bold dark:border-slate-800">
              <span className="text-slate-900 dark:text-white">
                {statusStamp === 'PAID'
                  ? lang === 'bn'
                    ? 'পরিশোধিত'
                    : 'Total Paid'
                  : lang === 'bn'
                  ? 'সর্বমোট বকেয়া'
                  : 'Total Due'}
              </span>
              <span className="font-mono tabular-nums text-blue-700 dark:text-blue-400">
                {formatMoney(grandTotal)}
              </span>
            </div>
          </div>

          <div className="mt-4 flex gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={handleExportPdf}
              className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60 dark:bg-blue-600"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
              <span>{lang === 'bn' ? 'PDF ডাউনলোড' : 'Download PDF'}</span>
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={handleExportPng}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              <FileImage className="h-4 w-4" />
              <span>PNG</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
