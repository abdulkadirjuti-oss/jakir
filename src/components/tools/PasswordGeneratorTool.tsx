import React, { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Download, Eye, EyeOff, RefreshCw, ShieldCheck } from 'lucide-react';
import type { Language } from '../../types';

interface PasswordGeneratorToolProps {
  lang: Language;
  onRequestDownload: (blob: Blob, filename: string, label: string) => void;
}

type GenMode = 'password' | 'passphrase' | 'pin' | 'keys';

const PASSPHRASE_WORDS = [
  'amber', 'anchor', 'atlas', 'beacon', 'breeze', 'bridge', 'canyon', 'cedar',
  'citadel', 'clover', 'cobalt', 'comet', 'coral', 'crest', 'crimson', 'crystal',
  'delta', 'drift', 'ember', 'falcon', 'fjord', 'forest', 'galaxy', 'glacier',
  'granite', 'harbor', 'horizon', 'ivory', 'jasper', 'juniper', 'kestrel', 'lagoon',
  'lantern', 'laurel', 'meadow', 'meteor', 'mirror', 'monarch', 'nebula', 'noble',
  'oasis', 'onyx', 'orchid', 'osprey', 'pebble', 'phoenix', 'pioneer', 'planet',
  'prism', 'quartz', 'raven', 'ripple', 'river', 'saffron', 'sequoia', 'shadow',
  'silver', 'solstice', 'spruce', 'summit', 'timber', 'topaz', 'torrent', 'zenith',
];

function cryptoRandomInt(max: number): number {
  const arr = new Uint32Array(1);
  crypto.getRandomValues(arr);
  return arr[0] % max;
}

function generateUuidV4(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function generateHexKey(bytesLen: number): string {
  const bytes = new Uint8Array(bytesLen);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export const PasswordGeneratorTool: React.FC<PasswordGeneratorToolProps> = ({
  lang,
  onRequestDownload,
}) => {
  const [mode, setMode] = useState<GenMode>('password');
  const [length, setLength] = useState<number>(16);
  const [wordCount, setWordCount] = useState<number>(4);
  const [phraseSep, setPhraseSep] = useState<'-' | '_' | '.' | ' '>('-');
  const [pinLength, setPinLength] = useState<number>(6);
  const [addNumberToPhrase, setAddNumberToPhrase] = useState(true);

  const [useUpper, setUseUpper] = useState(true);
  const [useLower, setUseLower] = useState(true);
  const [useNumbers, setUseNumbers] = useState(true);
  const [useSymbols, setUseSymbols] = useState(true);
  const [excludeAmbiguous, setExcludeAmbiguous] = useState(false);
  const [maskValues, setMaskValues] = useState(false);

  const [passwords, setPasswords] = useState<string[]>([]);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);

  // Offline password strength auditor
  const [auditInput, setAuditInput] = useState('');
  const [showAuditText, setShowAuditText] = useState(false);

  const generateOne = (index: number): string => {
    if (mode === 'keys') {
      if (index === 0 || index === 1) return generateUuidV4();
      if (index === 2 || index === 3) return `kf_${generateHexKey(24)}`;
      return generateHexKey(32);
    }

    if (mode === 'pin') {
      const digits = '0123456789';
      let out = '';
      for (let i = 0; i < pinLength; i++) {
        out += digits[cryptoRandomInt(10)];
      }
      return out;
    }

    if (mode === 'passphrase') {
      const picked: string[] = [];
      for (let i = 0; i < wordCount; i++) {
        const w = PASSPHRASE_WORDS[cryptoRandomInt(PASSPHRASE_WORDS.length)];
        picked.push(w.charAt(0).toUpperCase() + w.slice(1));
      }
      const suffix = addNumberToPhrase ? `${phraseSep}${10 + cryptoRandomInt(89)}` : '';
      return `${picked.join(phraseSep)}${suffix}`;
    }

    let upper = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    let lower = 'abcdefghijklmnopqrstuvwxyz';
    let nums = '0123456789';
    const syms = '!@#$%^&*_-+=?';

    if (excludeAmbiguous) {
      upper = upper.replace(/[IO]/g, '');
      lower = lower.replace(/[lo]/g, '');
      nums = nums.replace(/[01]/g, '');
    }

    let pool = '';
    if (useUpper) pool += upper;
    if (useLower) pool += lower;
    if (useNumbers) pool += nums;
    if (useSymbols) pool += syms;
    if (!pool) pool = lower + nums;

    const arr = new Uint32Array(length);
    crypto.getRandomValues(arr);
    let out = '';
    for (let i = 0; i < length; i++) {
      out += pool[arr[i] % pool.length];
    }
    return out;
  };

  const generateBatch = () => {
    setPasswords(Array.from({ length: 5 }, (_, i) => generateOne(i)));
    setCopiedIdx(null);
  };

  useEffect(() => {
    generateBatch();
  }, [
    mode,
    length,
    wordCount,
    phraseSep,
    pinLength,
    addNumberToPhrase,
    useUpper,
    useLower,
    useNumbers,
    useSymbols,
    excludeAmbiguous,
  ]);

  const entropyBits = (() => {
    if (mode === 'keys') return 128;
    if (mode === 'pin') return Math.round(pinLength * Math.log2(10));
    if (mode === 'passphrase') {
      return Math.round(
        wordCount * Math.log2(PASSPHRASE_WORDS.length) + (addNumberToPhrase ? 6.5 : 0)
      );
    }
    const poolSize =
      (useUpper ? 26 : 0) +
        (useLower ? 26 : 0) +
        (useNumbers ? 10 : 0) +
        (useSymbols ? 13 : 0) || 36;
    return Math.round(length * Math.log2(poolSize));
  })();

  const crackEstimate =
    entropyBits >= 90
      ? lang === 'bn'
        ? 'শতাব্দীর পর শতাব্দী (অভেদ্য)'
        : 'Centuries (Offline-safe)'
      : entropyBits >= 64
        ? lang === 'bn'
          ? 'কয়েক দশক (খুব নিরাপদ)'
          : 'Decades (High security)'
        : entropyBits >= 40
          ? lang === 'bn'
            ? 'কয়েক মাস / দিন (মাঝারি)'
            : 'Days–Months (Moderate)'
          : lang === 'bn'
            ? 'শুধুমাত্র লোকাল PIN-এর জন্য'
            : 'PIN use only (Rate limited)';

  const strengthInfo =
    entropyBits >= 80
      ? {
          label: lang === 'bn' ? 'অত্যন্ত শক্তিশালী' : 'Very Strong',
          color: 'text-emerald-700 dark:text-emerald-400',
          barColor: 'bg-emerald-600',
          pct: 100,
        }
      : entropyBits >= 56
        ? {
            label: lang === 'bn' ? 'শক্তিশালী' : 'Strong',
            color: 'text-fuchsia-700 dark:text-fuchsia-400',
            barColor: 'bg-fuchsia-600',
            pct: 72,
          }
        : {
            label: lang === 'bn' ? 'মাঝারি' : 'Moderate',
            color: 'text-amber-700 dark:text-amber-400',
            barColor: 'bg-amber-500',
            pct: 42,
          };

  const auditResult = useMemo(() => {
    if (!auditInput) return null;
    const hasLower = /[a-z]/.test(auditInput);
    const hasUpper = /[A-Z]/.test(auditInput);
    const hasDigit = /[0-9]/.test(auditInput);
    const hasSym = /[^a-zA-Z0-9]/.test(auditInput);
    const pool =
      (hasLower ? 26 : 0) + (hasUpper ? 26 : 0) + (hasDigit ? 10 : 0) + (hasSym ? 32 : 0) || 26;
    const bits = Math.round(auditInput.length * Math.log2(pool));
    const hasWeakPattern = /(1234|password|qwerty|admin|0000|1111)/i.test(auditInput);
    const scoreBits = hasWeakPattern ? Math.min(bits, 28) : bits;
    const verdict =
      scoreBits >= 75
        ? lang === 'bn'
          ? 'অত্যন্ত নিরাপদ'
          : 'Strong & Safe'
        : scoreBits >= 48
          ? lang === 'bn'
            ? 'মোটামুটি ভালো'
            : 'Fair — Add symbols/length'
          : lang === 'bn'
            ? 'দুর্বল পাসওয়ার্ড'
            : 'Weak — Change recommended';
    return { bits: scoreBits, hasWeakPattern, verdict, hasLower, hasUpper, hasDigit, hasSym };
  }, [auditInput, lang]);

  const handleCopy = async (pwd: string, idx: number) => {
    try {
      await navigator.clipboard.writeText(pwd);
      setCopiedIdx(idx);
      setTimeout(() => setCopiedIdx(null), 1600);
    } catch {
      // ignore
    }
  };

  const handleDownloadBackup = () => {
    if (passwords.length === 0) return;
    const content = `KitFlow Generated Credentials (${mode.toUpperCase()})\n-----------------------------------------\n${passwords.join('\n')}\n`;
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    onRequestDownload(blob, `kitflow-${mode}-backup.txt`, `5 Generated Options (.txt)`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-5 dark:border-slate-800">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
            {lang === 'bn'
              ? 'সুরক্ষিত পাসওয়ার্ড, পাসফ্রেজ, UUID ও স্ট্রেংথ অডিট স্টুডিও'
              : 'Cryptographic Password, Passphrase, UUID & Strength Studio'}
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            {lang === 'bn'
              ? 'Web Crypto API দিয়ে পাসওয়ার্ড, কাস্টম সেপারেটরসহ পাসফ্রেজ, PIN ও UUID/API কী তৈরি করুন এবং নিচে আপনার বর্তমান পাসওয়ার্ড কতটা নিরাপদ তা অফলাইনে পরীক্ষা করুন।'
              : 'Generate Web Crypto passwords, customizable passphrases, PINs, or UUID v4 / 256-bit API tokens, and audit any existing password offline.'}
          </p>
        </div>

        <div className="inline-flex flex-wrap gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
          {(
            [
              { id: 'password', label: lang === 'bn' ? 'পাসওয়ার্ড' : 'Password' },
              { id: 'passphrase', label: lang === 'bn' ? 'পাসফ্রেজ' : 'Passphrase' },
              { id: 'pin', label: 'PIN' },
              { id: 'keys', label: 'UUID & Keys' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setMode(tab.id)}
              className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                mode === tab.id
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-700 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 @2xl:grid-cols-12">
        <div className="space-y-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4 @2xl:col-span-5 dark:border-slate-800 dark:bg-slate-950/60">
          {mode === 'password' && (
            <>
              <div>
                <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
                  <span>{lang === 'bn' ? 'পাসওয়ার্ডের দৈর্ঘ্য' : 'Password Length'}</span>
                  <span className="font-mono text-sm tabular-nums text-blue-700 dark:text-blue-400">
                    {length} chars
                  </span>
                </div>
                <input
                  type="range"
                  min={6}
                  max={64}
                  value={length}
                  onChange={(e) => setLength(Number(e.target.value))}
                  className="mt-2.5 w-full accent-blue-600"
                />
              </div>

              <div className="space-y-2.5 pt-1 text-sm">
                {[
                  {
                    checked: useUpper,
                    set: setUseUpper,
                    label: lang === 'bn' ? 'বড় হাতের অক্ষর (A–Z)' : 'Uppercase (A–Z)',
                  },
                  {
                    checked: useLower,
                    set: setUseLower,
                    label: lang === 'bn' ? 'ছোট হাতের অক্ষর (a–z)' : 'Lowercase (a–z)',
                  },
                  {
                    checked: useNumbers,
                    set: setUseNumbers,
                    label: lang === 'bn' ? 'সংখ্যা (0–9)' : 'Numbers (0–9)',
                  },
                  {
                    checked: useSymbols,
                    set: setUseSymbols,
                    label: lang === 'bn' ? 'বিশেষ চিহ্ন (!@#$%)' : 'Symbols (!@#$%^&*)',
                  },
                  {
                    checked: excludeAmbiguous,
                    set: setExcludeAmbiguous,
                    label: lang === 'bn' ? 'বিভ্রান্তিকর অক্ষর বাদ (0/O, 1/l)' : 'Exclude ambiguous (0/O, 1/l)',
                  },
                ].map((opt, i) => (
                  <label key={i} className="flex cursor-pointer items-center justify-between gap-3">
                    <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      {opt.label}
                    </span>
                    <input
                      type="checkbox"
                      checked={opt.checked}
                      onChange={(e) => opt.set(e.target.checked)}
                      className="h-4 w-4 accent-blue-600"
                    />
                  </label>
                ))}
              </div>
            </>
          )}

          {mode === 'passphrase' && (
            <div className="space-y-4">
              <div>
                <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
                  <span>{lang === 'bn' ? 'শব্দের সংখ্যা' : 'Word Count'}</span>
                  <span className="font-mono text-sm tabular-nums text-blue-700 dark:text-blue-400">
                    {wordCount} words
                  </span>
                </div>
                <input
                  type="range"
                  min={3}
                  max={8}
                  value={wordCount}
                  onChange={(e) => setWordCount(Number(e.target.value))}
                  className="mt-2.5 w-full accent-blue-600"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {lang === 'bn' ? 'শব্দের মাঝের চিহ্ন' : 'Word Separator'}
                </label>
                <div className="grid grid-cols-4 gap-1 rounded-lg bg-slate-200/70 p-1 dark:bg-slate-800">
                  {(
                    [
                      { id: '-', label: '-' },
                      { id: '_', label: '_' },
                      { id: '.', label: '.' },
                      { id: ' ', label: 'Space' },
                    ] as const
                  ).map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setPhraseSep(s.id)}
                      className={`rounded-md py-1 font-mono text-xs font-bold ${
                        phraseSep === s.id
                          ? 'bg-white text-slate-900 dark:bg-slate-700 dark:text-white'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>

              <label className="flex cursor-pointer items-center justify-between gap-3">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  {lang === 'bn' ? 'শেষে ২ সংখ্যার পিন যোগ করুন' : 'Append 2-digit number'}
                </span>
                <input
                  type="checkbox"
                  checked={addNumberToPhrase}
                  onChange={(e) => setAddNumberToPhrase(e.target.checked)}
                  className="h-4 w-4 accent-blue-600"
                />
              </label>
            </div>
          )}

          {mode === 'pin' && (
            <div>
              <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
                <span>{lang === 'bn' ? 'PIN ডিজিট সংখ্যা' : 'PIN Digits'}</span>
                <span className="font-mono text-sm tabular-nums text-blue-700 dark:text-blue-400">
                  {pinLength} digits
                </span>
              </div>
              <input
                type="range"
                min={4}
                max={12}
                value={pinLength}
                onChange={(e) => setPinLength(Number(e.target.value))}
                className="mt-2.5 w-full accent-blue-600"
              />
            </div>
          )}

          {mode === 'keys' && (
            <div className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              {lang === 'bn'
                ? 'সফটওয়্যার ও সার্ভারের জন্য স্ট্যান্ডার্ড UUID v4 এবং 192/256-বিট ক্রিপ্টোগ্রাফিক হেক্স টোকেন তৈরি হচ্ছে।'
                : 'Generates standard RFC 4122 UUID v4 identifiers alongside 192-bit & 256-bit CSPRNG hex API secrets.'}
            </div>
          )}

          <div className="space-y-2 border-t border-slate-200 pt-3 dark:border-slate-800">
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
              <div
                className={`h-full rounded-full ${strengthInfo.barColor}`}
                style={{ width: `${strengthInfo.pct}%` }}
              />
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {lang === 'bn' ? 'শক্তি (Strength):' : 'Entropy:'}{' '}
              <span className={`font-semibold ${strengthInfo.color}`}>
                {strengthInfo.label} · {entropyBits} bits
              </span>
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {lang === 'bn' ? 'ক্র্যাক সময়:' : 'Crack Estimate:'}{' '}
              <span className="font-medium text-slate-700 dark:text-slate-300">{crackEstimate}</span>
            </p>
          </div>
        </div>

        <div className="space-y-3 @2xl:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              {lang === 'bn' ? 'তৈরিকৃত অপশনসমূহ' : 'Generated Cryptographic Options'}
            </h3>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setMaskValues((m) => !m)}
                aria-label="Toggle mask characters"
                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                {maskValues ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                <span>{maskValues ? (lang === 'bn' ? 'দেখুন' : 'Show') : lang === 'bn' ? 'লুকান' : 'Hide'}</span>
              </button>
              <button
                type="button"
                onClick={generateBatch}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>{lang === 'bn' ? 'নতুন তৈরি' : 'Regenerate'}</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadBackup}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-blue-700"
              >
                <Download className="h-3.5 w-3.5" />
                <span>.TXT</span>
              </button>
            </div>
          </div>

          <div className="space-y-2">
            {passwords.map((pwd, idx) => (
              <div
                key={`${idx}-${pwd.slice(0, 6)}`}
                className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-950/60"
              >
                <code className="min-w-0 truncate font-mono text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {maskValues ? '•'.repeat(Math.min(24, pwd.length)) : pwd}
                </code>
                <button
                  type="button"
                  onClick={() => handleCopy(pwd, idx)}
                  className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  {copiedIdx === idx ? (
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  <span>{copiedIdx === idx ? (lang === 'bn' ? 'কপি' : 'Copied') : lang === 'bn' ? 'কপি' : 'Copy'}</span>
                </button>
              </div>
            ))}
          </div>

          {/* Offline Strength Auditor */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/50">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
              <ShieldCheck className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              <span>
                {lang === 'bn'
                  ? 'অফলাইন পাসওয়ার্ড স্ট্রেংথ অডিট (নিজে পরীক্ষা করুন)'
                  : 'Offline Password Strength Checker'}
              </span>
            </div>
            <div className="relative mt-2">
              <input
                type={showAuditText ? 'text' : 'password'}
                value={auditInput}
                onChange={(e) => setAuditInput(e.target.value)}
                placeholder={
                  lang === 'bn'
                    ? 'আপনার পাসওয়ার্ড লিখে শক্তি যাচাই করুন (অফলাইনে)...'
                    : 'Type or paste a password to test strength locally...'
                }
                className="h-10 w-full rounded-lg border border-slate-300 bg-white pl-3 pr-10 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
              <button
                type="button"
                onClick={() => setShowAuditText((s) => !s)}
                aria-label="Reveal test password"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500"
              >
                {showAuditText ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {auditResult && (
              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span
                  className={`font-bold ${
                    auditResult.bits >= 75
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : auditResult.bits >= 48
                        ? 'text-amber-700 dark:text-amber-400'
                        : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {auditResult.verdict} · {auditResult.bits} bits
                  {auditResult.hasWeakPattern
                    ? lang === 'bn'
                      ? ' (সহজ প্যাটার্ন পাওয়া গেছে)'
                      : ' (Common pattern detected)'
                    : ''}
                </span>
                <span className="font-mono text-[11px] text-slate-500">
                  {[
                    auditResult.hasUpper && 'A-Z',
                    auditResult.hasLower && 'a-z',
                    auditResult.hasDigit && '0-9',
                    auditResult.hasSym && '#$%',
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
