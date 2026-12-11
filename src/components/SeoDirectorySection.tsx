import React from 'react';
import { ChevronDown } from 'lucide-react';
import type { Language } from '../types';
import { TOOL_CATALOG, type ActiveToolId } from './UtilityWorkspace';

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
  return (
    <section
      aria-label={lang === 'bn' ? 'সব অনলাইন টুলস ও সাধারণ জিজ্ঞাসা' : 'All Online Tools and FAQ'}
      className="mx-auto max-w-7xl px-4 pb-8 pt-2 sm:px-6 lg:px-8"
    >
      <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-7 dark:border-slate-800 dark:bg-slate-900">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Crawlable Internal Tool Links */}
          <div className="lg:col-span-7">
            <h2 className="text-base font-bold tracking-tight text-slate-900 dark:text-white">
              {lang === 'bn'
                ? 'সকল ফ্রি অনলাইন ব্রাউজার টুলস'
                : 'All Free Browser Utility Tools'}
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {lang === 'bn'
                ? 'প্রতিটি টুল সরাসরি ব্রাউজারে কাজ করে—কোনো সাইনআপ বা ফাইল আপলোডের ঝামেলা নেই।'
                : 'Select any utility below to launch instantly with zero registration or server uploads.'}
            </p>

            <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 md:grid-cols-3">
              {TOOL_CATALOG.map((tool) => {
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
                    className={`group flex flex-col justify-between rounded-xl border p-3 transition-all ${
                      isActive
                        ? `border-transparent ${tool.activeRowClass}`
                        : 'border-slate-200 bg-slate-50/70 hover:border-slate-300 hover:bg-white dark:border-slate-800 dark:bg-slate-950/60 dark:hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${tool.iconBoxClass}`}
                      >
                        {tool.icon}
                      </span>
                      <h3 className="truncate text-xs font-bold text-slate-900 dark:text-white">
                        {lang === 'bn' ? tool.titleBn : tool.titleEn}
                      </h3>
                    </div>
                    <p className="mt-2 line-clamp-2 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                      {lang === 'bn' ? tool.subtitleBn : tool.subtitleEn}
                    </p>
                  </a>
                );
              })}
            </div>
          </div>

          {/* Structured FAQ matching JSON-LD FAQPage */}
          <div className="lg:col-span-5">
            <h2 className="text-base font-bold tracking-tight text-slate-900 dark:text-white">
              {lang === 'bn' ? 'সাধারণ জিজ্ঞাসা (FAQ)' : 'Frequently Asked Questions'}
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {lang === 'bn'
                ? 'প্রাইভেসি, ফাইল সাইজ ও মোবাইল ব্যবহারের বিস্তারিত।'
                : 'Privacy, offline browser processing, and supported formats.'}
            </p>

            <div className="mt-4 divide-y divide-slate-200 rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
              {FAQ_ITEMS.map((item, idx) => (
                <details key={idx} className="group px-3.5 py-3" open={idx === 0}>
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-xs font-semibold text-slate-900 dark:text-slate-100">
                    <span>{lang === 'bn' ? item.qBn : item.qEn}</span>
                    <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400 transition-transform group-open:rotate-180" />
                  </summary>
                  <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    {lang === 'bn' ? item.aBn : item.aEn}
                  </p>
                </details>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
