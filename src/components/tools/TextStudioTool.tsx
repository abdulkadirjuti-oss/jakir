import React, { useMemo, useState } from 'react';
import { Check, Copy, Download, Replace, Trash2 } from 'lucide-react';
import type { Language } from '../../types';

interface TextStudioToolProps {
  lang: Language;
  onRequestDownload: (blob: Blob, filename: string, label: string) => void;
}

export const TextStudioTool: React.FC<TextStudioToolProps> = ({ lang, onRequestDownload }) => {
  const [text, setText] = useState('');
  const [findTerm, setFindTerm] = useState('');
  const [replaceTerm, setReplaceTerm] = useState('');
  const [caseSensitive, setCaseSensitive] = useState(false);
  const [copied, setCopied] = useState(false);

  const trimmed = text.trim();
  const words = trimmed ? trimmed.split(/\s+/).length : 0;
  const charsWithSpaces = text.length;
  const charsNoSpaces = text.replace(/\s+/g, '').length;
  const sentences = trimmed ? trimmed.split(/[.!?।]+/).filter((s) => s.trim().length > 0).length : 0;
  const paragraphs = trimmed ? text.split(/\n\s*\n/).filter((p) => p.trim().length > 0).length : 0;
  const readingMin = Math.max(words > 0 ? 1 : 0, Math.ceil(words / 200));

  const findMatchCount = useMemo(() => {
    if (!findTerm || !text) return 0;
    const escaped = findTerm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, caseSensitive ? 'g' : 'gi');
    return (text.match(regex) || []).length;
  }, [text, findTerm, caseSensitive]);

  const handleReplaceAll = () => {
    if (!findTerm || !text) return;
    const escaped = findTerm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, caseSensitive ? 'g' : 'gi');
    setText((prev) => prev.replace(regex, replaceTerm));
  };

  const handleCopy = async () => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  const toTitleCase = (val: string) =>
    val.toLowerCase().replace(/\b\w/g, (ch) => ch.toUpperCase());

  const toSentenceCase = (val: string) =>
    val
      .toLowerCase()
      .replace(/(^\s*\w|[.!?]\s+\w)/g, (ch) => ch.toUpperCase());

  const toSlugify = (val: string) =>
    val
      .toLowerCase()
      .trim()
      .replace(/[^\w\s-]/g, '')
      .replace(/[\s_-]+/g, '-')
      .replace(/^-+|-+$/g, '');

  const cleanSpaces = (val: string) =>
    val
      .split('\n')
      .map((line) => line.replace(/[ \t]+/g, ' ').trim())
      .filter((line, idx, arr) => line !== '' || (idx > 0 && arr[idx - 1] !== ''))
      .join('\n')
      .trim();

  const deduplicateLines = (val: string) => {
    const seen = new Set<string>();
    return val
      .split('\n')
      .filter((line) => {
        const key = line.trim();
        if (!key) return false;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .join('\n');
  };

  const sortLines = (val: string) =>
    val
      .split('\n')
      .filter((l) => l.trim().length > 0)
      .sort((a, b) => a.localeCompare(b))
      .join('\n');

  const reverseLines = (val: string) => val.split('\n').reverse().join('\n');

  const addLineNumbers = (val: string) =>
    val
      .split('\n')
      .map((line, i) => `${i + 1}. ${line}`)
      .join('\n');

  const handleDownloadTxt = () => {
    if (!text) return;
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    onRequestDownload(blob, 'KitFlow-text.txt', `Text File (${words} words)`);
  };

  return (
    <div className="space-y-5">
      <div className="border-b border-slate-200 pb-5 dark:border-slate-800">
        <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
          {lang === 'bn'
            ? 'ওয়ার্ড কাউন্টার, Find & Replace ও টেক্সট ফরম্যাটার'
            : 'Word Counter, Find & Replace & Text Studio'}
        </h2>
        <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
          {lang === 'bn'
            ? 'শব্দ-অক্ষর গণনা, Find & Replace, URL Slug তৈরি, ডুপ্লিকেট লাইন বাদ দেওয়া ও লাইন নম্বর যুক্ত করে .TXT হিসেবে ডাউনলোড করুন।'
            : 'Count words and characters (including Bangla Unicode), run instant Find & Replace, generate URL slugs, clean duplicates, and export .TXT.'}
        </p>
      </div>

      {/* Live Metrics Strip */}
      <div className="grid grid-cols-3 divide-x divide-slate-200 rounded-xl border border-slate-200 bg-slate-50 sm:grid-cols-6 dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-950/60">
        <div className="px-3.5 py-2.5">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {lang === 'bn' ? 'শব্দ (Words)' : 'Words'}
          </p>
          <p className="font-mono text-base font-bold tabular-nums text-blue-700 dark:text-blue-400">
            {words}
          </p>
        </div>
        <div className="px-3.5 py-2.5">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {lang === 'bn' ? 'অক্ষর (Chars)' : 'Characters'}
          </p>
          <p className="font-mono text-base font-bold tabular-nums text-slate-900 dark:text-white">
            {charsWithSpaces}
          </p>
        </div>
        <div className="px-3.5 py-2.5">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {lang === 'bn' ? 'স্পেস ছাড়া' : 'No Spaces'}
          </p>
          <p className="font-mono text-base font-bold tabular-nums text-slate-900 dark:text-white">
            {charsNoSpaces}
          </p>
        </div>
        <div className="px-3.5 py-2.5">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {lang === 'bn' ? 'বাক্য' : 'Sentences'}
          </p>
          <p className="font-mono text-base font-bold tabular-nums text-slate-900 dark:text-white">
            {sentences}
          </p>
        </div>
        <div className="px-3.5 py-2.5">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {lang === 'bn' ? 'অনুচ্ছেদ' : 'Paragraphs'}
          </p>
          <p className="font-mono text-base font-bold tabular-nums text-slate-900 dark:text-white">
            {paragraphs}
          </p>
        </div>
        <div className="px-3.5 py-2.5">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {lang === 'bn' ? 'পড়ার সময়' : 'Read Time'}
          </p>
          <p className="font-mono text-base font-bold tabular-nums text-slate-900 dark:text-white">
            {readingMin}m
          </p>
        </div>
      </div>

      {/* Find & Replace Toolbar */}
      <div className="grid grid-cols-1 items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3 sm:grid-cols-12 dark:border-slate-800 dark:bg-slate-950/60">
        <div className="sm:col-span-4">
          <input
            type="text"
            value={findTerm}
            onChange={(e) => setFindTerm(e.target.value)}
            placeholder={lang === 'bn' ? 'খুঁজুন (Find)...' : 'Find text...'}
            className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          />
        </div>
        <div className="sm:col-span-4">
          <input
            type="text"
            value={replaceTerm}
            onChange={(e) => setReplaceTerm(e.target.value)}
            placeholder={lang === 'bn' ? 'পরিবর্তন করুন (Replace)...' : 'Replace with...'}
            className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          />
        </div>
        <div className="flex items-center justify-between gap-2 sm:col-span-4">
          <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400">
            <input
              type="checkbox"
              checked={caseSensitive}
              onChange={(e) => setCaseSensitive(e.target.checked)}
              className="h-3.5 w-3.5 accent-blue-700"
            />
            <span className="whitespace-nowrap">Aa</span>
          </label>
          <span className="font-mono text-[11px] tabular-nums text-slate-500">
            {findMatchCount} {lang === 'bn' ? 'মিল' : 'matches'}
          </span>
          <button
            type="button"
            disabled={!findTerm || findMatchCount === 0}
            onClick={handleReplaceAll}
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-40 dark:bg-blue-600"
          >
            <Replace className="h-3.5 w-3.5" />
            <span>{lang === 'bn' ? 'সব বদলান' : 'Replace All'}</span>
          </button>
        </div>
      </div>

      {/* Transformation Buttons */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setText((t) => t.toUpperCase())}
          className="min-h-[36px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
        >
          UPPERCASE
        </button>
        <button
          type="button"
          onClick={() => setText((t) => t.toLowerCase())}
          className="min-h-[36px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
        >
          lowercase
        </button>
        <button
          type="button"
          onClick={() => setText(toTitleCase)}
          className="min-h-[36px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
        >
          Title Case
        </button>
        <button
          type="button"
          onClick={() => setText(toSentenceCase)}
          className="min-h-[36px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
        >
          Sentence case
        </button>
        <button
          type="button"
          onClick={() => setText(toSlugify)}
          className="min-h-[36px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
        >
          url-slugify
        </button>
        <button
          type="button"
          onClick={() => setText(cleanSpaces)}
          className="min-h-[36px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
        >
          {lang === 'bn' ? 'অতিরিক্ত স্পেস মুছুন' : 'Clean Spaces'}
        </button>
        <button
          type="button"
          onClick={() => setText(deduplicateLines)}
          className="min-h-[36px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
        >
          {lang === 'bn' ? 'ডুপ্লিকেট বাদ' : 'Deduplicate'}
        </button>
        <button
          type="button"
          onClick={() => setText(sortLines)}
          className="min-h-[36px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
        >
          {lang === 'bn' ? 'A–Z সাজান' : 'Sort A–Z'}
        </button>
        <button
          type="button"
          onClick={() => setText(reverseLines)}
          className="min-h-[36px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
        >
          {lang === 'bn' ? 'উল্টো লাইন' : 'Reverse Lines'}
        </button>
        <button
          type="button"
          onClick={() => setText(addLineNumbers)}
          className="min-h-[36px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
        >
          {lang === 'bn' ? 'লাইন নম্বর (1.)' : 'Line Numbers'}
        </button>
      </div>

      <textarea
        rows={9}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={
          lang === 'bn'
            ? 'এখানে যেকোনো লেখা, তালিকা বা আর্টিকেল পেস্ট করুন অথবা লিখুন...'
            : 'Paste or type any article, caption, code list, or document text here...'
        }
        className="w-full rounded-xl border border-slate-300 bg-slate-50 p-4 text-sm leading-relaxed text-slate-900 focus:border-blue-700 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setText('')}
          disabled={!text}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-600 hover:text-red-600 disabled:opacity-40 dark:border-slate-700 dark:text-slate-400"
        >
          <Trash2 className="h-3.5 w-3.5" />
          <span>{lang === 'bn' ? 'মুছে ফেলুন' : 'Clear Text'}</span>
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={!text}
            onClick={handleCopy}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copied ? (lang === 'bn' ? 'কপি হয়েছে' : 'Copied') : lang === 'bn' ? 'কপি করুন' : 'Copy Text'}</span>
          </button>
          <button
            type="button"
            disabled={!text}
            onClick={handleDownloadTxt}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-40 dark:bg-blue-600"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{lang === 'bn' ? '.TXT ডাউনলোড' : 'Export .TXT'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
