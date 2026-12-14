import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileDiff,
  Replace,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import type { Language } from '../../types';

interface TextStudioToolProps {
  lang: Language;
  onRequestDownload: (blob: Blob, filename: string, label: string) => void;
}

type TextStudioTab = 'editor' | 'diff';

export const TextStudioTool: React.FC<TextStudioToolProps> = ({ lang, onRequestDownload }) => {
  const [tab, setTab] = useState<TextStudioTab>('editor');
  const [text, setText] = useState('');
  const [prevHistory, setPrevHistory] = useState<string[]>([]);
  const [findTerm, setFindTerm] = useState('');
  const [replaceTerm, setReplaceTerm] = useState('');
  const [caseSensitive, setCaseSensitive] = useState(false);
  const [copied, setCopied] = useState(false);

  // Text Diff state
  const [diffA, setDiffA] = useState('');
  const [diffB, setDiffB] = useState('');

  const applyTransform = (updater: (cur: string) => string) => {
    setText((cur) => {
      const next = updater(cur);
      if (next !== cur) {
        setPrevHistory((h) => [...h.slice(-14), cur]);
      }
      return next;
    });
  };

  const handleUndo = () => {
    setPrevHistory((h) => {
      if (h.length === 0) return h;
      const last = h[h.length - 1];
      setText(last);
      return h.slice(0, -1);
    });
  };

  const trimmed = text.trim();
  const words = trimmed ? trimmed.split(/\s+/).length : 0;
  const charsWithSpaces = text.length;
  const charsNoSpaces = text.replace(/\s+/g, '').length;
  const sentences = trimmed
    ? trimmed.split(/[.!?।]+/).filter((s) => s.trim().length > 0).length
    : 0;
  const paragraphs = trimmed ? text.split(/\n\s*\n/).filter((p) => p.trim().length > 0).length : 0;
  const readingMin = Math.max(words > 0 ? 1 : 0, Math.ceil(words / 200));

  const topKeywords = useMemo(() => {
    if (!trimmed) return [];
    const tokens = trimmed.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) || [];
    const counts = new Map<string, number>();
    tokens.forEach((tok) => counts.set(tok, (counts.get(tok) || 0) + 1));
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);
  }, [trimmed]);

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
    applyTransform((prev) => prev.replace(regex, replaceTerm));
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
    val.toLowerCase().replace(/(^\s*\w|[.!?]\s+\w)/g, (ch) => ch.toUpperCase());

  const toCamelCase = (val: string) =>
    val
      .toLowerCase()
      .replace(/[^a-z0-9]+(.)/g, (_, chr: string) => chr.toUpperCase())
      .replace(/^[A-Z]/, (c) => c.toLowerCase());

  const toSnakeCase = (val: string) =>
    val
      .trim()
      .replace(/([a-z])([A-Z])/g, '$1_$2')
      .replace(/[\s\-]+/g, '_')
      .toLowerCase();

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

  const stripHtmlTags = (val: string) => val.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();

  const extractEmails = (val: string) =>
    (val.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g) || []).join('\n');

  const extractUrls = (val: string) => (val.match(/https?:\/\/[^\s]+/g) || []).join('\n');

  const deduplicateLines = (val: string) => {
    const seen = new Set<string>();
    return val
      .split('\n')
      .filter((line) => {
        const key = line.trim();
        if (!key || seen.has(key)) return false;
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

  const diffRows = useMemo(() => {
    const linesA = diffA ? diffA.split('\n') : [];
    const linesB = diffB ? diffB.split('\n') : [];
    const setA = new Set(linesA);
    const setB = new Set(linesB);
    const removed = linesA.filter((l) => l.trim() && !setB.has(l));
    const added = linesB.filter((l) => l.trim() && !setA.has(l));
    return { removed, added };
  }, [diffA, diffB]);

  const handleDownloadTxt = () => {
    if (!text) return;
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    onRequestDownload(blob, 'KitFlow-text.txt', `Text File (${words} words)`);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-5 dark:border-slate-800">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
            {lang === 'bn'
              ? 'প্রো ওয়ার্ড কাউন্টার, কীওয়ার্ড অ্যানালাইজার ও টেক্সট ডিফ স্টুডিও'
              : 'Pro Word Studio, Extractor & Text Diff Compare'}
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            {lang === 'bn'
              ? 'শব্দ-অক্ষর ও কীওয়ার্ড ঘনত্ব বিশ্লেষণ, Find & Replace, ইমেইল/URL এক্সট্র্যাক্ট, HTML ক্লিন, Undo হিস্টোরি এবং দুইটি লেখার লাইভ পার্থক্য (Diff) দেখুন।'
              : 'Analyze word & keyword frequency, run Find & Replace with Undo, extract emails/URLs, clean HTML, convert casing, or compare two drafts line by line.'}
          </p>
        </div>

        <div className="inline-flex rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => setTab('editor')}
            className={`min-h-[36px] rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              tab === 'editor'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'text-slate-700 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
            }`}
          >
            {lang === 'bn' ? 'এডিটর ও ফরম্যাটার' : 'Editor & Tools'}
          </button>
          <button
            type="button"
            onClick={() => setTab('diff')}
            className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              tab === 'diff'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'text-slate-700 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
            }`}
          >
            <FileDiff className="h-3.5 w-3.5" />
            <span>{lang === 'bn' ? 'পার্থক্য (Diff)' : 'Text Diff'}</span>
          </button>
        </div>
      </div>

      {tab === 'editor' ? (
        <>
          <div className="grid grid-cols-2 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-slate-50 sm:grid-cols-3 sm:divide-x sm:divide-y-0 @2xl:grid-cols-6 dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-950/60">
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
                  className="h-3.5 w-3.5 accent-blue-600"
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
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-40"
              >
                <Replace className="h-3.5 w-3.5" />
                <span>{lang === 'bn' ? 'সব বদলান' : 'Replace'}</span>
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {(
              [
                { label: 'UPPERCASE', fn: (v: string) => v.toUpperCase() },
                { label: 'lowercase', fn: (v: string) => v.toLowerCase() },
                { label: 'Title Case', fn: toTitleCase },
                { label: 'Sentence case', fn: toSentenceCase },
                { label: 'camelCase', fn: toCamelCase },
                { label: 'snake_case', fn: toSnakeCase },
                { label: 'url-slugify', fn: toSlugify },
                { label: lang === 'bn' ? 'স্পেস ক্লিন' : 'Clean Spaces', fn: cleanSpaces },
                { label: 'Strip HTML', fn: stripHtmlTags },
                { label: lang === 'bn' ? 'ইমেইল বের করুন' : 'Extract Emails', fn: extractEmails },
                { label: lang === 'bn' ? 'লিংক বের করুন' : 'Extract URLs', fn: extractUrls },
                { label: lang === 'bn' ? 'ডুপ্লিকেট বাদ' : 'Deduplicate', fn: deduplicateLines },
                { label: lang === 'bn' ? 'A–Z সাজান' : 'Sort A–Z', fn: sortLines },
                { label: lang === 'bn' ? 'উল্টো লাইন' : 'Reverse', fn: reverseLines },
                { label: lang === 'bn' ? 'লাইন নম্বর' : 'Line Numbers', fn: addLineNumbers },
              ] as const
            ).map((btn, i) => (
              <button
                key={i}
                type="button"
                onClick={() => applyTransform(btn.fn)}
                className="min-h-[34px] rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                {btn.label}
              </button>
            ))}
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
            className="w-full rounded-xl border border-slate-300 bg-slate-50 p-4 text-sm leading-relaxed text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          />

          {topKeywords.length > 0 && (
            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-xs dark:border-slate-800 dark:bg-slate-950/40">
              <span className="font-bold text-slate-700 dark:text-slate-300">
                {lang === 'bn' ? 'সর্বাধিক ব্যবহৃত শব্দ:' : 'Top Keywords:'}
              </span>
              {topKeywords.map(([word, count]) => (
                <span key={word} className="font-mono text-slate-600 dark:text-slate-400">
                  {word} <strong className="text-blue-700 dark:text-blue-400">({count})</strong>
                </span>
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleUndo}
                disabled={prevHistory.length === 0}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:text-slate-300"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>{lang === 'bn' ? 'আগের অবস্থায়' : 'Undo'}</span>
              </button>
              <button
                type="button"
                onClick={() => applyTransform(() => '')}
                disabled={!text}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:text-red-600 disabled:opacity-40 dark:border-slate-700 dark:text-slate-400"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>{lang === 'bn' ? 'মুছে ফেলুন' : 'Clear'}</span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={!text}
                onClick={handleCopy}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copied ? (lang === 'bn' ? 'কপি হয়েছে' : 'Copied') : lang === 'bn' ? 'কপি করুন' : 'Copy'}</span>
              </button>
              <button
                type="button"
                disabled={!text}
                onClick={handleDownloadTxt}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-40"
              >
                <Download className="h-3.5 w-3.5" />
                <span>{lang === 'bn' ? '.TXT ডাউনলোড' : 'Export .TXT'}</span>
              </button>
            </div>
          </div>
        </>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-300">
                {lang === 'bn' ? 'মূল লেখা (Draft A)' : 'Original Text (Draft A)'}
              </label>
              <textarea
                rows={7}
                value={diffA}
                onChange={(e) => setDiffA(e.target.value)}
                placeholder="Paste first version here..."
                className="w-full rounded-xl border border-slate-300 bg-slate-50 p-3 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-300">
                {lang === 'bn' ? 'পরিবর্তিত লেখা (Draft B)' : 'Modified Text (Draft B)'}
              </label>
              <textarea
                rows={7}
                value={diffB}
                onChange={(e) => setDiffB(e.target.value)}
                placeholder="Paste second version here..."
                className="w-full rounded-xl border border-slate-300 bg-slate-50 p-3 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-rose-200 bg-rose-50/60 p-3.5 dark:border-rose-900/50 dark:bg-rose-950/30">
              <p className="text-xs font-bold text-rose-800 dark:text-rose-300">
                {lang === 'bn'
                  ? `বাদ দেওয়া লাইন (${diffRows.removed.length})`
                  : `Removed from A (${diffRows.removed.length})`}
              </p>
              <div className="mt-2 space-y-1 font-mono text-xs text-rose-900 dark:text-rose-200">
                {diffRows.removed.length > 0 ? (
                  diffRows.removed.map((line, idx) => <p key={idx}>- {line}</p>)
                ) : (
                  <p className="text-slate-500">—</p>
                )}
              </div>
            </div>

            <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3.5 dark:border-emerald-900/50 dark:bg-emerald-950/30">
              <p className="text-xs font-bold text-emerald-800 dark:text-emerald-300">
                {lang === 'bn'
                  ? `নতুন যুক্ত লাইন (${diffRows.added.length})`
                  : `Added in B (${diffRows.added.length})`}
              </p>
              <div className="mt-2 space-y-1 font-mono text-xs text-emerald-900 dark:text-emerald-200">
                {diffRows.added.length > 0 ? (
                  diffRows.added.map((line, idx) => <p key={idx}>+ {line}</p>)
                ) : (
                  <p className="text-slate-500">—</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
