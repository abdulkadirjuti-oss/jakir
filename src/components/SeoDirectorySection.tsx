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
    qEn: 'How can I resize and compress a photo to an exact KB size for job or passport forms?',
    aEn: 'Open Photo & Passport Studio, pick a preset such as 300×300, 300×80 signature, or 413×531 passport size, set your target KB limit, and download the JPG, PNG, or WebP instantly.',
    qBn: 'চাকরির আবেদন বা পাসপোর্টের জন্য নির্দিষ্ট KB সাইজে ছবি ছোট করব কীভাবে?',
    aBn: 'Photo & Passport Studio ওপেন করে 300×300, 300×80 স্বাক্ষর বা 413×531 পাসপোর্ট মাপ বেছে নিন, আপনার কাঙ্ক্ষিত KB সীমা লিখুন এবং সাথে সাথেই ফাইল ডাউনলোড করুন।',
  },
  {
    qEn: 'Can I merge PDFs, convert images to PDF, and create A4 invoices for free?',
    aEn: 'Yes. Use PDF Document Studio to convert JPG/PNG scans into PDF, merge or split pages, and add watermarks, or switch to Invoice & Cash Memo to download printable A4 PDF bills with zero watermarks.',
    qBn: 'এখানে কি ফ্রিতে PDF মার্জ, ছবি থেকে PDF এবং A4 ইনভয়েস তৈরি করা যায়?',
    aBn: 'হ্যাঁ। PDF Document Studio দিয়ে ছবি থেকে PDF, মার্জ, স্প্লিট ও ওয়াটারমার্ক করতে পারবেন এবং Invoice & Cash Memo দিয়ে ওয়াটারমার্ক ছাড়াই প্রফেশনাল A4 PDF বিল বানাতে পারবেন।',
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
                    className={`group flex flex-col justify-between rounded-xl border p-3 transition-colors ${
                      isActive
                        ? 'border-blue-600 bg-blue-50/70 dark:border-blue-500 dark:bg-blue-950/40'
                        : 'border-slate-200 bg-slate-50/70 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-950/60 dark:hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className={
                          isActive
                            ? 'text-blue-700 dark:text-blue-400'
                            : 'text-slate-500 group-hover:text-blue-700 dark:text-slate-400 dark:group-hover:text-blue-400'
                        }
                      >
                        {tool.icon}
                      </span>
                      <h3 className="truncate text-xs font-bold text-slate-900 dark:text-white">
                        {lang === 'bn' ? tool.titleBn : tool.titleEn}
                      </h3>
                    </div>
                    <p className="mt-1.5 line-clamp-2 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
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
