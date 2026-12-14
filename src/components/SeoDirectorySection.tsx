import React, { useState } from 'react';
import {
  ArrowUpRight,
  ChevronDown,
  Download,
  Globe,
  MousePointerClick,
  ShieldCheck,
  Smartphone,
  Upload,
  Zap,
} from 'lucide-react';
import type { Language } from '../types';
import {
  TOOL_CATALOG,
  TOOL_CATEGORIES,
  type ActiveToolId,
} from './UtilityWorkspace';

interface SeoDirectorySectionProps {
  lang: Language;
  activeTool: ActiveToolId;
  onSelectTool: (tool: ActiveToolId) => void;
}

const FAQ_ITEMS: Array<{
  qEn: string;
  aEn: string;
  qBn: string;
  aBn: string;
}> = [
  {
    qEn: 'Are my photos, PDFs, or invoices uploaded to any server on KitFlow?',
    aEn: 'No. Every tool on KitFlow runs 100% locally inside your browser. Your photos, passport scans, PDFs, and invoice details never leave your device.',
    qBn: 'আমার ছবি, PDF বা ইনভয়েস কি কোনো সার্ভারে আপলোড হয়?',
    aBn: 'না। KitFlow-এর প্রতিটি টুল ১০০% আপনার নিজের ব্রাউজারের ভেতরেই কাজ করে। আপনার ছবি, পাসপোর্ট স্ক্যান, PDF বা বিলের কোনো তথ্য কখনোই সার্ভারে যায় না।',
  },
  {
    qEn: 'How can I resize and compress a photo to an exact KB size or print passport copies?',
    aEn: 'Open Photo & Passport Studio, pick a preset such as 300×300, 300×80 signature, or 413×531 passport size, compare Before/After, set your target KB limit, or export a ready-to-print 4×6" or A4 passport sheet.',
    qBn: 'চাকরির আবেদন বা পাসপোর্টের জন্য নির্দিষ্ট KB সাইজে ছবি ছোট বা প্রিন্ট শিট বানাব কীভাবে?',
    aBn: 'Photo & Passport Studio ওপেন করে 300×300, 300×80 স্বাক্ষর বা 413×531 পাসপোর্ট মাপ বেছে নিন, Before/After যাচাই করুন, নির্দিষ্ট KB লিখুন অথবা এক ক্লিকে 4×6" / A4 প্রিন্ট শিট সেভ করুন।',
  },
  {
    qEn: 'Can I merge or organize PDF pages, and create custom invoices with my shop logo?',
    aEn: 'Yes. Use PDF Document Studio to convert images into PDF, merge, split, or reorder pages and add tiled watermarks, or switch to Invoice & Cash Memo for live A4 previews with your own shop logo.',
    qBn: 'এখানে কি PDF পেজ সাজানো, ছবি থেকে PDF এবং লোগোসহ A4 ইনভয়েস তৈরি করা যায়?',
    aBn: 'হ্যাঁ। PDF Document Studio দিয়ে ছবি থেকে PDF, মার্জ, স্প্লিট ও পেজ সাজাতে পারবেন এবং Invoice & Cash Memo দিয়ে দোকানের লোগো ও লাইভ A4 প্রিভিউসহ PDF বিল বানাতে পারবেন।',
  },
  {
    qEn: 'Does KitFlow work on both mobile phones and desktop computers in English and Bengali?',
    aEn: 'Yes. KitFlow automatically adapts to mobile, tablet, and desktop screens in your browser and supports instant switching between English and বাংলা.',
    qBn: 'KitFlow কি মোবাইল ও কম্পিউটারে বাংলা ও ইংরেজি দুই ভাষাতেই চলে?',
    aBn: 'হ্যাঁ। আলাদা অ্যাপ ইনস্টল ছাড়াই মোবাইল, ট্যাবলেট এবং ডেস্কটপ ব্রাউজারে সহজে চলবে এবং এক ক্লিকে English ও বাংলা ভাষা বদলানো যায়।',
  },
];

export const SeoDirectorySection: React.FC<SeoDirectorySectionProps> = ({
  lang,
  activeTool,
  onSelectTool,
}) => {
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  const howSteps = [
    {
      num: '01',
      icon: MousePointerClick,
      titleEn: 'Choose a tool',
      titleBn: 'প্রয়োজনীয় টুল বেছে নিন',
      descEn:
        'Pick any of the 10 grouped utilities above or below — Photo Studio, PDF, Invoice, QR, Calculators, Text, or Password.',
      descBn:
        'উপরে বা নিচে থাকা ১০টি টুল থেকে আপনার কাজের উপযোগী টুলটি বেছে নিন (ছবি, PDF, ইনভয়েস, QR, ক্যালকুলেটর বা টেক্সট)।',
    },
    {
      num: '02',
      icon: Upload,
      titleEn: 'Add your file or details',
      titleBn: 'আপনার ফাইল বা তথ্য দিন',
      descEn:
        'Select local photos, PDFs, or videos from your device, or type invoice items, QR content, or numbers — nothing is uploaded externally.',
      descBn:
        'আপনার ডিভাইস থেকে ছবি, PDF বা ভিডিও সিলেক্ট করুন অথবা ইনভয়েস, QR কোড বা হিসাবের সংখ্যা দিন—সব কাজ ব্রাউজারেই হবে।',
    },
    {
      num: '03',
      icon: Download,
      titleEn: 'Download or copy the result',
      titleBn: 'রেজাল্ট সেভ বা কপি করুন',
      descEn:
        'Preview outputs live and save watermark-free PNG, JPG, SVG, PDF, WAV, CSV, or TXT files directly to your device.',
      descBn:
        'লাইভ প্রিভিউ দেখে সরাসরি PNG, JPG, SVG, PDF, WAV, CSV বা TXT আকারে ফাইল ডাউনলোড বা কপি করুন।',
    },
  ];

  const highlights = [
    {
      icon: ShieldCheck,
      titleEn: 'Private Browser Processing',
      titleBn: 'প্রাইভেট ব্রাউজার প্রসেসিং',
      descEn: 'Files stay inside your device memory and are processed locally in real time.',
      descBn: 'আপনার ব্যক্তিগত ছবি, PDF ও ডকুমেন্ট কখনোই কোনো সার্ভারে আপলোড হয় না।',
    },
    {
      icon: Zap,
      titleEn: 'Free With Zero Sign-Up',
      titleBn: 'কোনো সাইনআপ ছাড়াই ফ্রি',
      descEn: 'Open and use any utility right away without creating accounts or subscriptions.',
      descBn: 'অ্যাকাউন্ট খোলা বা লগইন ছাড়াই প্রতিটি টুল সম্পূর্ণ বিনামূল্যে ব্যবহার করা যায়।',
    },
    {
      icon: Globe,
      titleEn: 'English & বাংলা Support',
      titleBn: 'English ও বাংলা ভাষা',
      descEn: 'Switch labels, presets, and step-by-step controls cleanly between both languages.',
      descBn: 'এক ক্লিকে পুরো ইন্টারফেস এবং প্রতিটি টুলের নির্দেশনা বাংলা বা ইংরেজিতে দেখুন।',
    },
    {
      icon: Smartphone,
      titleEn: 'Mobile & Desktop Ready',
      titleBn: 'মোবাইল ও ডেস্কটপ উপযোগী',
      descEn: 'Responsive controls, touch-friendly targets, and light or dark mode support.',
      descBn: 'ফোন, ট্যাবলেট ও কম্পিউটারের যেকোনো স্ক্রিনে ডার্ক ও লাইট মোডে সহজে চলে।',
    },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-10 px-4 pb-10 pt-4 sm:px-6 lg:px-8 xl:px-2 2xl:px-4">
      {/* Grouped All 10 Tools Directory */}
      <section id="all-tools" aria-label={lang === 'bn' ? 'বিভাগ অনুযায়ী সকল টুলস' : 'Tools by Category'}>
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-bold tracking-wide text-blue-700 uppercase dark:text-blue-400">
              {lang === 'bn' ? 'টুল ডিরেক্টরি' : 'Complete Utility Directory'}
            </p>
            <h2 className="mt-1 text-xl font-bold tracking-tight text-slate-900 sm:text-2xl dark:text-white">
              {lang === 'bn'
                ? 'কাজের ধরন অনুযায়ী সাজানো ১০টি প্রো টুলস'
                : 'All 10 KitFlow Tools, Organized by Workflow'}
            </h2>
          </div>
          <p className="max-w-md text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            {lang === 'bn'
              ? 'যেকোনো কার্ডে ক্লিক করলে উপরের ওয়ার্কবেঞ্চে সরাসরি সেই টুলটি চালু হবে।'
              : 'Click any tool card below to launch it immediately inside the workbench above.'}
          </p>
        </div>

        <div className="space-y-6">
          {TOOL_CATEGORIES.map((category, catIdx) => {
            const tools = TOOL_CATALOG.filter((t) => t.categoryEn === category.key);
            return (
              <div
                key={category.key}
                className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:p-5 dark:border-slate-800 dark:bg-slate-900/95"
              >
                <div className="mb-3.5 flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800/80">
                  <div className="flex items-center gap-2.5">
                    <span className="font-mono text-xs font-bold text-slate-400 dark:text-slate-500">
                      0{catIdx + 1}
                    </span>
                    <h3 className={`text-sm font-bold tracking-tight ${category.accentText}`}>
                      {lang === 'bn' ? category.bn : category.key}
                    </h3>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {lang === 'bn' ? category.descBn : category.descEn}
                  </p>
                </div>

                <div
                  className={`grid grid-cols-1 gap-3 ${
                    tools.length === 1
                      ? 'sm:grid-cols-1 lg:grid-cols-2'
                      : tools.length === 2
                        ? 'sm:grid-cols-2'
                        : 'sm:grid-cols-2 lg:grid-cols-3'
                  }`}
                >
                  {tools.map((tool) => {
                    const isActive = tool.id === activeTool;
                    const href = tool.id === 'image' ? '/' : `/?tool=${tool.id}`;
                    return (
                      <a
                        key={tool.id}
                        href={href}
                        onClick={(e) => {
                          e.preventDefault();
                          onSelectTool(tool.id);
                        }}
                        className={`group flex flex-col justify-between rounded-xl border p-4 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-sm ${
                          isActive
                            ? 'border-blue-500 bg-blue-50/70 ring-1 ring-blue-200 dark:border-blue-500 dark:bg-blue-950/40 dark:ring-blue-800/80'
                            : 'border-slate-200/90 bg-slate-50/60 hover:border-slate-300 hover:bg-white dark:border-slate-800 dark:bg-slate-950/50 dark:hover:border-slate-700 dark:hover:bg-slate-900'
                        }`}
                      >
                        <div>
                          <div className="flex items-start justify-between gap-3">
                            <span
                              className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${tool.iconBoxClass}`}
                            >
                              {tool.icon}
                            </span>
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-700 opacity-80 transition-opacity group-hover:opacity-100 dark:text-blue-400">
                              <span>
                                {isActive
                                  ? lang === 'bn'
                                    ? 'সক্রিয়'
                                    : 'Active'
                                  : lang === 'bn'
                                    ? 'খুলুন'
                                    : 'Open'}
                              </span>
                              <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                            </span>
                          </div>
                          <h4 className="mt-3 text-sm font-bold text-slate-900 dark:text-white">
                            {lang === 'bn' ? tool.titleBn : tool.titleEn}
                          </h4>
                          <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                            {lang === 'bn' ? tool.subtitleBn : tool.subtitleEn}
                          </p>
                        </div>
                      </a>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* How It Works (3 Simple Steps) + Highlights */}
      <section
        id="how-it-works"
        aria-label={lang === 'bn' ? 'KitFlow কীভাবে কাজ করে' : 'How KitFlow Works'}
        className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:p-7 dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="max-w-2xl">
          <p className="text-xs font-bold tracking-wide text-blue-700 uppercase dark:text-blue-400">
            {lang === 'bn' ? 'সহজ ৩ ধাপ' : 'How It Works'}
          </p>
          <h2 className="mt-1 text-xl font-bold tracking-tight text-slate-900 sm:text-2xl dark:text-white">
            {lang === 'bn'
              ? 'কয়েক সেকেন্ডেই কাজ সম্পন্ন—কোনো জটিল ধাপ ছাড়াই'
              : 'Choose a tool, process locally, and download your file'}
          </h2>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
          {howSteps.map((step) => {
            const StepIcon = step.icon;
            return (
              <div
                key={step.num}
                className="flex flex-col justify-between rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/60"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-blue-700 dark:text-blue-400">
                      STEP {step.num}
                    </span>
                    <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-white text-slate-700 ring-1 ring-slate-200 dark:bg-slate-900 dark:text-slate-200 dark:ring-slate-700">
                      <StepIcon className="h-4 w-4" />
                    </span>
                  </div>
                  <h3 className="mt-3 text-sm font-bold text-slate-900 dark:text-white">
                    {lang === 'bn' ? step.titleBn : step.titleEn}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    {lang === 'bn' ? step.descBn : step.descEn}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        {/* 4 Factual Platform Highlights */}
        <div className="mt-6 grid grid-cols-1 gap-4 border-t border-slate-200 pt-6 sm:grid-cols-2 lg:grid-cols-4 dark:border-slate-800">
          {highlights.map((hl, idx) => {
            const Icon = hl.icon;
            return (
              <div key={idx} className="flex items-start gap-3">
                <span className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700 ring-1 ring-blue-200/70 dark:bg-blue-950/60 dark:text-blue-300 dark:ring-blue-800/60">
                  <Icon className="h-4 w-4" />
                </span>
                <div>
                  <h3 className="text-xs font-bold text-slate-900 dark:text-white">
                    {lang === 'bn' ? hl.titleBn : hl.titleEn}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    {lang === 'bn' ? hl.descBn : hl.descEn}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* FAQ Accordion */}
      <section
        id="faq"
        aria-label={lang === 'bn' ? 'সাধারণ জিজ্ঞাসা' : 'Frequently Asked Questions'}
        className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:p-7 dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <p className="text-xs font-bold tracking-wide text-blue-700 uppercase dark:text-blue-400">
              FAQ
            </p>
            <h2 className="mt-1 text-xl font-bold tracking-tight text-slate-900 dark:text-white">
              {lang === 'bn' ? 'সাধারণ জিজ্ঞাসা' : 'Frequently Asked Questions'}
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              {lang === 'bn'
                ? 'প্রাইভেসি, অফলাইন ব্রাউজার প্রসেসিং, ছবি সাইজ এবং মোবাইল ব্যবহারের বিস্তারিত উত্তর।'
                : 'Quick answers about browser privacy, passport photo presets, PDF limits, and device support.'}
            </p>
          </div>

          <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 lg:col-span-8 dark:divide-slate-800 dark:border-slate-800">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaqIdx === idx;
              return (
                <div
                  key={idx}
                  data-open={isOpen ? 'true' : 'false'}
                  className="kit-accordion-item"
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                    className="flex min-h-[48px] w-full items-center justify-between gap-3 px-4 py-3.5 text-left text-xs font-semibold text-slate-900 transition-colors hover:bg-slate-50/80 sm:text-sm dark:text-slate-100 dark:hover:bg-slate-800/50"
                  >
                    <span>{lang === 'bn' ? item.qBn : item.qEn}</span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200 ${
                        isOpen ? 'rotate-180 text-blue-600 dark:text-blue-400' : ''
                      }`}
                    />
                  </button>
                  <div className="kit-accordion-content">
                    <div className="kit-accordion-inner">
                      <p className="px-4 pb-4 text-xs leading-relaxed text-slate-600 sm:text-[13px] dark:text-slate-400">
                        {lang === 'bn' ? item.aBn : item.aEn}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
};
