import React, { useEffect, useMemo, useState } from 'react';
import {
  Briefcase,
  Cake,
  CalendarDays,
  Check,
  Clock,
  Copy,
  Download,
  Sparkles,
  Users,
} from 'lucide-react';
import type { Language } from '../../types';

interface AgeCalculatorToolProps {
  lang: Language;
  onRequestDownload: (blob: Blob, filename: string, label: string) => void;
}

const WEEKDAYS_EN = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];
const WEEKDAYS_BN = [
  'রবিবার',
  'সোমবার',
  'মঙ্গলবার',
  'বুধবার',
  'বৃহস্পতিবার',
  'শুক্রবার',
  'শনিবার',
];

function diffCalendarDates(start: Date, end: Date) {
  let years = end.getFullYear() - start.getFullYear();
  let months = end.getMonth() - start.getMonth();
  let days = end.getDate() - start.getDate();

  if (days < 0) {
    const prevMonthDays = new Date(end.getFullYear(), end.getMonth(), 0).getDate();
    days += prevMonthDays;
    months -= 1;
  }
  if (months < 0) {
    months += 12;
    years -= 1;
  }
  return { years, months, days };
}

function formatReadableDate(d: Date, lang: Language): string {
  try {
    return d.toLocaleDateString(lang === 'bn' ? 'bn-BD' : 'en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return d.toISOString().slice(0, 10);
  }
}

function getZodiacSign(month: number, day: number, lang: Language): string {
  const m = month + 1;
  const signs: Array<{ m: number; d: number; en: string; bn: string }> = [
    { m: 1, d: 20, en: 'Capricorn', bn: 'মকর (Capricorn)' },
    { m: 2, d: 19, en: 'Aquarius', bn: 'কুম্ভ (Aquarius)' },
    { m: 3, d: 21, en: 'Pisces', bn: 'মীন (Pisces)' },
    { m: 4, d: 20, en: 'Aries', bn: 'মেষ (Aries)' },
    { m: 5, d: 21, en: 'Taurus', bn: 'বৃষ (Taurus)' },
    { m: 6, d: 21, en: 'Gemini', bn: 'মিথুন (Gemini)' },
    { m: 7, d: 23, en: 'Cancer', bn: 'কর্কট (Cancer)' },
    { m: 8, d: 23, en: 'Leo', bn: 'সিংহ (Leo)' },
    { m: 9, d: 23, en: 'Virgo', bn: 'কন্যা (Virgo)' },
    { m: 10, d: 23, en: 'Libra', bn: 'তুলা (Libra)' },
    { m: 11, d: 22, en: 'Scorpio', bn: 'বৃশ্চিক (Scorpio)' },
    { m: 12, d: 22, en: 'Sagittarius', bn: 'ধনু (Sagittarius)' },
  ];
  const found = signs.find((s) => m === s.m && day < s.d) || signs[m === 12 && day >= 22 ? 0 : m % 12];
  return lang === 'bn' ? found.bn : found.en;
}

function getGenerationLabel(year: number, lang: Language): string {
  if (year >= 2013) return lang === 'bn' ? 'জেনারেশন আলফা (Gen Alpha)' : 'Generation Alpha';
  if (year >= 1997) return lang === 'bn' ? 'জেনারেশন জেড (Gen Z)' : 'Generation Z';
  if (year >= 1981) return lang === 'bn' ? 'মিলেনিয়াল (Millennial)' : 'Millennial';
  if (year >= 1965) return lang === 'bn' ? 'জেনারেশন এক্স (Gen X)' : 'Generation X';
  return lang === 'bn' ? 'সিনিয়র / বেবি বুমার' : 'Boomer / Classic';
}

function countLeapYearsBetween(start: Date, end: Date): number {
  let count = 0;
  for (let y = start.getFullYear(); y <= end.getFullYear(); y++) {
    const isLeap = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
    if (!isLeap) continue;
    const feb29 = new Date(y, 1, 29);
    if (feb29 >= start && feb29 <= end) count += 1;
  }
  return count;
}

export const AgeCalculatorTool: React.FC<AgeCalculatorToolProps> = ({
  lang,
  onRequestDownload,
}) => {
  const todayStr = useMemo(() => new Date().toISOString().slice(0, 10), []);

  const [tab, setTab] = useState<'single' | 'compare'>('single');
  const [personName, setPersonName] = useState<string>('');
  const [dob, setDob] = useState<string>('2000-01-15');
  const [useBirthTime, setUseBirthTime] = useState<boolean>(false);
  const [birthTime, setBirthTime] = useState<string>('09:30');
  const [targetDate, setTargetDate] = useState<string>(todayStr);
  const [maxJobAge, setMaxJobAge] = useState<number>(32);

  // Compare two people
  const [dobPersonA, setDobPersonA] = useState<string>('1998-05-12');
  const [dobPersonB, setDobPersonB] = useState<string>('2002-11-24');

  // Live ticking seconds when targetDate === todayStr
  const [nowTick, setNowTick] = useState<number>(() => Date.now());
  const [copied, setCopied] = useState<boolean>(false);

  const isTargetToday = targetDate === todayStr;

  useEffect(() => {
    if (!isTargetToday || tab !== 'single') return;
    const id = window.setInterval(() => setNowTick(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [isTargetToday, tab]);

  const ageResult = useMemo(() => {
    const start = new Date(`${dob}T${useBirthTime ? birthTime : '00:00'}:00`);
    const end = isTargetToday
      ? new Date(nowTick)
      : new Date(`${targetDate}T23:59:59`);

    const startDayOnly = new Date(`${dob}T00:00:00`);
    const endDayOnly = new Date(`${targetDate}T00:00:00`);

    if (
      Number.isNaN(start.getTime()) ||
      Number.isNaN(endDayOnly.getTime()) ||
      endDayOnly < startDayOnly
    ) {
      return null;
    }

    const { years, months, days } = diffCalendarDates(startDayOnly, endDayOnly);
    const totalDays = Math.floor(
      (endDayOnly.getTime() - startDayOnly.getTime()) / (1000 * 60 * 60 * 24)
    );
    const totalWeeks = Math.floor(totalDays / 7);
    const remWeekDays = totalDays % 7;
    const totalMonths = years * 12 + months;

    const msElapsed = Math.max(0, end.getTime() - start.getTime());
    const totalHours = Math.floor(msElapsed / (1000 * 60 * 60));
    const totalMinutes = Math.floor(msElapsed / (1000 * 60));
    const totalSeconds = Math.floor(msElapsed / 1000);

    const bornWeekday =
      lang === 'bn'
        ? WEEKDAYS_BN[startDayOnly.getDay()]
        : WEEKDAYS_EN[startDayOnly.getDay()];

    // Next Birthday calculation
    const nextBday = new Date(
      endDayOnly.getFullYear(),
      startDayOnly.getMonth(),
      startDayOnly.getDate()
    );
    if (nextBday <= endDayOnly) {
      nextBday.setFullYear(endDayOnly.getFullYear() + 1);
    }
    const prevBday = new Date(nextBday.getFullYear() - 1, startDayOnly.getMonth(), startDayOnly.getDate());
    const daysToNextBday = Math.ceil(
      (nextBday.getTime() - endDayOnly.getTime()) / (1000 * 60 * 60 * 24)
    );
    const nextBdayDiff = diffCalendarDates(endDayOnly, nextBday);
    const nextBdayWeekday =
      lang === 'bn' ? WEEKDAYS_BN[nextBday.getDay()] : WEEKDAYS_EN[nextBday.getDay()];
    const yearSpanMs = Math.max(1, nextBday.getTime() - prevBday.getTime());
    const yearProgressPct = Math.min(
      100,
      Math.max(0, Math.round(((endDayOnly.getTime() - prevBday.getTime()) / yearSpanMs) * 100))
    );

    // Job Eligibility
    const under18 = years < 18;
    const overLimit =
      years > maxJobAge || (years === maxJobAge && (months > 0 || days > 0));
    const jobEligible = !under18 && !overLimit;

    // Remaining time to maxJobAge
    const limitDate = new Date(
      startDayOnly.getFullYear() + maxJobAge,
      startDayOnly.getMonth(),
      startDayOnly.getDate()
    );
    const limitDiff =
      endDayOnly <= limitDate
        ? diffCalendarDates(endDayOnly, limitDate)
        : diffCalendarDates(limitDate, endDayOnly);

    // Life Milestones
    const addDays = (base: Date, d: number) => {
      const copy = new Date(base.getTime());
      copy.setDate(copy.getDate() + d);
      return copy;
    };
    const milestones = [
      { labelEn: '18 Years (Adulthood)', labelBn: '১৮ বছর পূর্ণ', date: new Date(startDayOnly.getFullYear() + 18, startDayOnly.getMonth(), startDayOnly.getDate()) },
      { labelEn: '10,000 Days Old', labelBn: '১০,০০০ দিন পূর্ণ', date: addDays(startDayOnly, 10000) },
      { labelEn: '30 Years Milestone', labelBn: '৩০ বছর পূর্ণ', date: new Date(startDayOnly.getFullYear() + 30, startDayOnly.getMonth(), startDayOnly.getDate()) },
      { labelEn: '500 Months Old', labelBn: '৫০০ মাস পূর্ণ', date: new Date(startDayOnly.getFullYear(), startDayOnly.getMonth() + 500, startDayOnly.getDate()) },
      { labelEn: '15,000 Days Old', labelBn: '১৫,০০০ দিন পূর্ণ', date: addDays(startDayOnly, 15000) },
      { labelEn: '50 Years (Golden Jubilee)', labelBn: '৫০ বছর (সুবর্ণ জয়ন্তী)', date: new Date(startDayOnly.getFullYear() + 50, startDayOnly.getMonth(), startDayOnly.getDate()) },
    ].map((m) => ({
      ...m,
      passed: m.date <= endDayOnly,
      dateLabel: formatReadableDate(m.date, lang),
    }));

    return {
      years,
      months,
      days,
      totalDays,
      totalMonths,
      totalWeeks,
      remWeekDays,
      totalHours,
      totalMinutes,
      totalSeconds,
      bornWeekday,
      zodiac: getZodiacSign(startDayOnly.getMonth(), startDayOnly.getDate(), lang),
      generation: getGenerationLabel(startDayOnly.getFullYear(), lang),
      leapYearsLived: countLeapYearsBetween(startDayOnly, endDayOnly),
      nextBdayDateLabel: formatReadableDate(nextBday, lang),
      nextBdayWeekday,
      daysToNextBday,
      nextBdayDiff,
      yearProgressPct,
      under18,
      overLimit,
      jobEligible,
      limitDiff,
      milestones,
    };
  }, [dob, birthTime, useBirthTime, targetDate, maxJobAge, isTargetToday, nowTick, lang]);

  const compareResult = useMemo(() => {
    const a = new Date(`${dobPersonA}T00:00:00`);
    const b = new Date(`${dobPersonB}T00:00:00`);
    if (Number.isNaN(a.getTime()) || Number.isNaN(b.getTime())) return null;
    const older = a <= b ? a : b;
    const younger = a <= b ? b : a;
    const olderWho =
      a.getTime() === b.getTime()
        ? 'same'
        : a < b
          ? 'A'
          : 'B';
    const diff = diffCalendarDates(older, younger);
    const totalDays = Math.floor(
      (younger.getTime() - older.getTime()) / (1000 * 60 * 60 * 24)
    );
    return {
      olderWho,
      diff,
      totalDays,
      totalMonths: diff.years * 12 + diff.months,
      totalWeeks: Math.floor(totalDays / 7),
    };
  }, [dobPersonA, dobPersonB]);

  const handleCopySummary = async () => {
    if (!ageResult) return;
    const header = personName.trim() ? `${personName.trim()} — ` : '';
    const summary =
      lang === 'bn'
        ? `${header}বয়স: ${ageResult.years} বছর ${ageResult.months} মাস ${ageResult.days} দিন | মোট দিন: ${ageResult.totalDays.toLocaleString()} | জন্মবার: ${ageResult.bornWeekday} | পরবর্তী জন্মদিন: ${ageResult.daysToNextBday} দিন বাকি`
        : `${header}Age: ${ageResult.years} Years, ${ageResult.months} Months, ${ageResult.days} Days | Total Days: ${ageResult.totalDays.toLocaleString()} | Born: ${ageResult.bornWeekday} | Next Birthday: in ${ageResult.daysToNextBday} days`;
    try {
      await navigator.clipboard.writeText(summary);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleDownloadCard = async () => {
    if (!ageResult) return;
    const canvas = document.createElement('canvas');
    canvas.width = 1200;
    canvas.height = 680;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Rich gradient background card
    const grad = ctx.createLinearGradient(0, 0, 1200, 680);
    grad.addColorStop(0, '#0F172A');
    grad.addColorStop(0.55, '#1E1B4B');
    grad.addColorStop(1, '#312E81');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1200, 680);

    // Top bar accent
    const bar = ctx.createLinearGradient(0, 0, 1200, 0);
    bar.addColorStop(0, '#F43F5E');
    bar.addColorStop(0.5, '#8B5CF6');
    bar.addColorStop(1, '#0EA5E9');
    ctx.fillStyle = bar;
    ctx.fillRect(0, 0, 1200, 10);

    ctx.fillStyle = '#94A3B8';
    ctx.font = '600 22px "Plus Jakarta Sans", "Noto Sans Bengali", sans-serif';
    ctx.fillText(
      personName.trim() ? `${personName.trim()} — Age Report` : 'KitFlow Exact Age Certificate',
      64,
      78
    );

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 72px "Plus Jakarta Sans", "Noto Sans Bengali", sans-serif';
    ctx.fillText(
      `${ageResult.years} Yrs  ${ageResult.months} Mos  ${ageResult.days} Days`,
      64,
      178
    );

    ctx.fillStyle = '#CBD5E1';
    ctx.font = '500 24px "DM Sans", "Noto Sans Bengali", sans-serif';
    ctx.fillText(
      `Born: ${dob} (${ageResult.bornWeekday})   ·   Calculated As Of: ${targetDate}`,
      64,
      238
    );

    // Metric boxes
    const stats = [
      { k: 'Total Months', v: `${ageResult.totalMonths.toLocaleString()} mo` },
      { k: 'Total Weeks', v: `${ageResult.totalWeeks.toLocaleString()} wks` },
      { k: 'Total Days', v: `${ageResult.totalDays.toLocaleString()} days` },
      { k: 'Next Birthday', v: `${ageResult.daysToNextBday} days` },
    ];
    stats.forEach((st, i) => {
      const bx = 64 + i * 276;
      const by = 300;
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.beginPath();
      ctx.roundRect(bx, by, 254, 150, 18);
      ctx.fill();

      ctx.fillStyle = '#94A3B8';
      ctx.font = '600 20px "DM Sans", sans-serif';
      ctx.fillText(st.k, bx + 24, by + 48);

      ctx.fillStyle = '#F8FAFC';
      ctx.font = '700 34px "JetBrains Mono", monospace';
      ctx.fillText(st.v, bx + 24, by + 108);
    });

    ctx.fillStyle = ageResult.jobEligible ? '#34D399' : '#FB7185';
    ctx.font = '700 24px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(
      `Job Eligibility (${maxJobAge}y Limit): ${ageResult.jobEligible ? 'ELIGIBLE' : 'OUT OF LIMIT'}`,
      64,
      540
    );

    ctx.fillStyle = '#64748B';
    ctx.font = '500 18px "DM Sans", sans-serif';
    ctx.fillText('Generated privately on KitFlow Age Studio', 64, 615);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/png')
    );
    if (blob) {
      onRequestDownload(blob, `KitFlow-Age-${dob}.png`, 'Age Summary Card (PNG)');
    }
  };

  return (
    <div className="space-y-6">
      {/* Tool Header & Mode Switch */}
      <div className="border-b border-slate-200 pb-5 dark:border-slate-800">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
              {lang === 'bn'
                ? 'প্রফেশনাল বয়স ক্যালকুলেটর স্টুডিও'
                : 'Pro Chronological Age Calculator'}
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              {lang === 'bn'
                ? 'বছর, মাস, দিন, ঘণ্টা ও সেকেন্ড পর্যন্ত নিখুঁত বয়স বের করুন; চাকরির বয়সসীমা (BCS/ব্যাংক) যাচাই, জন্মবার, পরবর্তী জন্মদিন ও জীবনের গুরুত্বপূর্ণ মাইলস্টোন দেখুন।'
                : 'Calculate exact years, months, days, and live seconds, verify job age limits, preview upcoming birthday countdowns, or compare two ages side by side.'}
            </p>
          </div>

          <div className="inline-flex rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setTab('single')}
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                tab === 'single'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-700 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              <Cake className="h-3.5 w-3.5" />
              <span>{lang === 'bn' ? 'নিজের বয়স' : 'Exact Age'}</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('compare')}
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                tab === 'compare'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-700 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              <span>{lang === 'bn' ? 'দুইজনের পার্থক্য' : 'Age Difference'}</span>
            </button>
          </div>
        </div>
      </div>

      {tab === 'single' ? (
        <div className="space-y-6">
          {/* Input Strip */}
          <div className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-200 bg-slate-50/80 p-4 sm:grid-cols-2 lg:grid-cols-4 dark:border-slate-800 dark:bg-slate-950/50">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {lang === 'bn' ? 'নাম (ঐচ্ছিক, কার্ডের জন্য)' : 'Name (Optional for Card)'}
              </label>
              <input
                type="text"
                value={personName}
                onChange={(e) => setPersonName(e.target.value)}
                placeholder={lang === 'bn' ? 'যেমন: আব্দুল কাদির' : 'e.g. Abdul Kadir'}
                className="mt-1.5 h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {lang === 'bn' ? 'জন্ম তারিখ' : 'Date of Birth'}
                </label>
                <label className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-medium text-blue-700 dark:text-blue-400">
                  <input
                    type="checkbox"
                    checked={useBirthTime}
                    onChange={(e) => setUseBirthTime(e.target.checked)}
                    className="accent-blue-600"
                  />
                  <span>{lang === 'bn' ? '+ সময়' : '+ Time'}</span>
                </label>
              </div>
              <div className="mt-1.5 flex gap-2">
                <input
                  type="date"
                  value={dob}
                  onChange={(e) => setDob(e.target.value)}
                  className="h-11 min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-3 font-mono text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
                {useBirthTime && (
                  <input
                    type="time"
                    value={birthTime}
                    onChange={(e) => setBirthTime(e.target.value)}
                    className="h-11 w-28 rounded-xl border border-slate-300 bg-white px-2 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                )}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {lang === 'bn' ? 'যেই তারিখ পর্যন্ত হিসাব' : 'Calculate Age On'}
                </label>
                {!isTargetToday && (
                  <button
                    type="button"
                    onClick={() => setTargetDate(todayStr)}
                    className="text-[11px] font-semibold text-blue-700 hover:underline dark:text-blue-400"
                  >
                    {lang === 'bn' ? 'আজকের তারিখ' : 'Set Today'}
                  </button>
                )}
              </div>
              <input
                type="date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                className="mt-1.5 h-11 w-full rounded-xl border border-slate-300 bg-white px-3 font-mono text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {lang === 'bn' ? 'চাকরির বয়সসীমা (বছর)' : 'Job Age Limit (Years)'}
              </label>
              <select
                value={maxJobAge}
                onChange={(e) => setMaxJobAge(Number(e.target.value))}
                className="mt-1.5 h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              >
                <option value={30}>30 {lang === 'bn' ? 'বছর (সাধারণ)' : 'Years (Standard)'}</option>
                <option value={32}>32 {lang === 'bn' ? 'বছর (BCS / সরকারি)' : 'Years (BCS / Govt)'}</option>
                <option value={35}>35 {lang === 'bn' ? 'বছর (বিশেষ কোটা)' : 'Years (Extended)'}</option>
              </select>
            </div>
          </div>

          {ageResult ? (
            <>
              {/* Hero Age Summary Banner + Next Birthday */}
              <div className="grid grid-cols-1 gap-4 @2xl:grid-cols-12">
                <div className="flex flex-col justify-between rounded-2xl bg-gradient-to-br from-slate-900 via-blue-950 to-blue-900 p-6 text-white shadow-sm @2xl:col-span-7">
                  <div>
                    <p className="text-xs font-medium text-blue-200">
                      {lang === 'bn' ? 'আপনার বর্তমান সঠিক বয়স' : 'Your Exact Chronological Age'}
                    </p>
                    <div className="mt-2 flex flex-wrap items-baseline gap-x-4 gap-y-2">
                      <div>
                        <span className="font-mono text-4xl font-extrabold tabular-nums sm:text-5xl">
                          {ageResult.years}
                        </span>
                        <span className="ml-1.5 text-sm font-semibold text-blue-200">
                          {lang === 'bn' ? 'বছর' : 'Years'}
                        </span>
                      </div>
                      <div>
                        <span className="font-mono text-3xl font-bold tabular-nums sm:text-4xl">
                          {ageResult.months}
                        </span>
                        <span className="ml-1.5 text-sm font-semibold text-blue-200">
                          {lang === 'bn' ? 'মাস' : 'Months'}
                        </span>
                      </div>
                      <div>
                        <span className="font-mono text-3xl font-bold tabular-nums sm:text-4xl">
                          {ageResult.days}
                        </span>
                        <span className="ml-1.5 text-sm font-semibold text-blue-200">
                          {lang === 'bn' ? 'দিন' : 'Days'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/15 pt-4 text-xs">
                    <span className="flex items-center gap-1.5 font-medium text-white/90">
                      <CalendarDays className="h-4 w-4" />
                      <span>
                        {lang === 'bn' ? 'জন্মবার:' : 'Born on:'}{' '}
                        <strong>{ageResult.bornWeekday}</strong>
                      </span>
                    </span>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleCopySummary}
                        className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-white/15 px-3 py-1.5 font-semibold text-white backdrop-blur-xs hover:bg-white/25"
                      >
                        {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                        <span>{copied ? (lang === 'bn' ? 'কপি হয়েছে' : 'Copied') : lang === 'bn' ? 'কপি' : 'Copy'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleDownloadCard}
                        className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 font-semibold text-blue-700 hover:bg-blue-50"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>{lang === 'bn' ? 'কার্ড সেভ (PNG)' : 'Save Card'}</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Next Birthday + Job Eligibility Column */}
                <div className="flex flex-col justify-between gap-4 @2xl:col-span-5">
                  <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-950/50">
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-slate-100">
                        <Cake className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                        <span>{lang === 'bn' ? 'পরবর্তী জন্মদিন' : 'Next Birthday Countdown'}</span>
                      </span>
                      <span className="font-mono text-xs font-bold tabular-nums text-blue-700 dark:text-blue-400">
                        {ageResult.daysToNextBday} {lang === 'bn' ? 'দিন বাকি' : 'days left'}
                      </span>
                    </div>
                    <p className="mt-2 text-sm font-bold text-slate-900 dark:text-white">
                      {ageResult.nextBdayDateLabel} · {ageResult.nextBdayWeekday}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                      {lang === 'bn'
                        ? `বাকি আছে ${ageResult.nextBdayDiff.months} মাস ${ageResult.nextBdayDiff.days} দিন`
                        : `${ageResult.nextBdayDiff.months} months, ${ageResult.nextBdayDiff.days} days remaining`}
                    </p>
                    <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                      <div
                        className="h-full rounded-full bg-blue-600 dark:bg-blue-500"
                        style={{ width: `${ageResult.yearProgressPct}%` }}
                      />
                    </div>
                  </div>

                  <div
                    className={`rounded-2xl border p-4 ${
                      ageResult.jobEligible
                        ? 'border-emerald-200 bg-emerald-50/70 dark:border-emerald-900/50 dark:bg-emerald-950/30'
                        : 'border-rose-200 bg-rose-50/70 dark:border-rose-900/50 dark:bg-rose-950/30'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
                        <Briefcase className="h-4 w-4 text-slate-700 dark:text-slate-300" />
                        <span>
                          {lang === 'bn'
                            ? `চাকরির আবেদন (${maxJobAge} বছর সীমা)`
                            : `Job Eligibility (${maxJobAge}y Limit)`}
                        </span>
                      </span>
                      <span
                        className={`text-xs font-bold ${
                          ageResult.jobEligible
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-rose-700 dark:text-rose-400'
                        }`}
                      >
                        {ageResult.under18
                          ? lang === 'bn'
                            ? '১৮ বছর হয়নি'
                            : 'Under 18'
                          : ageResult.jobEligible
                            ? lang === 'bn'
                              ? 'আবেদনযোগ্য ✓'
                              : 'Eligible ✓'
                            : lang === 'bn'
                              ? 'বয়স অতিক্রম'
                              : 'Over Limit'}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-300">
                      {ageResult.under18
                        ? lang === 'bn'
                          ? `সরকারি/ব্যাংক চাকরির জন্য কমপক্ষে ১৮ বছর প্রয়োজন।`
                          : 'Minimum 18 years required for standard applications.'
                        : ageResult.jobEligible
                          ? lang === 'bn'
                            ? `${maxJobAge} বছর পূর্ণ হতে আরও ${ageResult.limitDiff.years} বছর ${ageResult.limitDiff.months} মাস ${ageResult.limitDiff.days} দিন বাকি।`
                            : `${ageResult.limitDiff.years}y ${ageResult.limitDiff.months}m ${ageResult.limitDiff.days}d remaining before ${maxJobAge}y cutoff.`
                          : lang === 'bn'
                            ? `${maxJobAge} বছর সীমা থেকে ${ageResult.limitDiff.years} বছর ${ageResult.limitDiff.months} মাস ${ageResult.limitDiff.days} দিন বেশি।`
                            : `Exceeded ${maxJobAge}y limit by ${ageResult.limitDiff.years}y ${ageResult.limitDiff.months}m ${ageResult.limitDiff.days}d.`}
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-800 dark:bg-slate-950/50">
                  <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    {lang === 'bn' ? 'রাশি (Zodiac Sign)' : 'Zodiac Sign'}
                  </p>
                  <p className="mt-0.5 text-sm font-bold text-slate-900 dark:text-white">
                    {ageResult.zodiac}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-800 dark:bg-slate-950/50">
                  <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    {lang === 'bn' ? 'প্রজন্ম (Generation)' : 'Generation Cohort'}
                  </p>
                  <p className="mt-0.5 text-sm font-bold text-slate-900 dark:text-white">
                    {ageResult.generation}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-800 dark:bg-slate-950/50">
                  <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    {lang === 'bn' ? 'অতিক্রান্ত লিপ ইয়ার (Feb 29)' : 'Leap Days Lived (Feb 29)'}
                  </p>
                  <p className="mt-0.5 font-mono text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                    {ageResult.leapYearsLived} {lang === 'bn' ? 'বার' : 'leap years'}
                  </p>
                </div>
              </div>

              {/* 6-Card Lifetime Stats */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 @2xl:grid-cols-6">
                <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 dark:border-slate-800 dark:bg-slate-950/50">
                  <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                    {lang === 'bn' ? 'মোট মাস' : 'Total Months'}
                  </p>
                  <p className="mt-1 font-mono text-lg font-bold tabular-nums text-slate-900 dark:text-white">
                    {ageResult.totalMonths.toLocaleString()}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 dark:border-slate-800 dark:bg-slate-950/50">
                  <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                    {lang === 'bn' ? 'মোট সপ্তাহ' : 'Total Weeks'}
                  </p>
                  <p className="mt-1 font-mono text-lg font-bold tabular-nums text-slate-900 dark:text-white">
                    {ageResult.totalWeeks.toLocaleString()}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 dark:border-slate-800 dark:bg-slate-950/50">
                  <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                    {lang === 'bn' ? 'মোট দিন' : 'Total Days'}
                  </p>
                  <p className="mt-1 font-mono text-lg font-bold tabular-nums text-slate-900 dark:text-white">
                    {ageResult.totalDays.toLocaleString()}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 dark:border-slate-800 dark:bg-slate-950/50">
                  <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                    {lang === 'bn' ? 'মোট ঘণ্টা' : 'Total Hours'}
                  </p>
                  <p className="mt-1 font-mono text-lg font-bold tabular-nums text-slate-900 dark:text-white">
                    {ageResult.totalHours.toLocaleString()}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 dark:border-slate-800 dark:bg-slate-950/50">
                  <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                    {lang === 'bn' ? 'মোট মিনিট' : 'Total Minutes'}
                  </p>
                  <p className="mt-1 font-mono text-lg font-bold tabular-nums text-slate-900 dark:text-white">
                    {ageResult.totalMinutes.toLocaleString()}
                  </p>
                </div>
                <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-3.5 dark:border-blue-900/50 dark:bg-blue-950/30">
                  <p className="flex items-center gap-1 text-[11px] font-semibold text-blue-700 dark:text-blue-300">
                    <Clock className="h-3 w-3" />
                    <span>{lang === 'bn' ? 'মোট সেকেন্ড' : 'Total Seconds'}</span>
                  </p>
                  <p className="mt-1 font-mono text-base font-bold tabular-nums text-slate-900 dark:text-white">
                    {ageResult.totalSeconds.toLocaleString()}
                  </p>
                </div>
              </div>

              {/* Life Milestones */}
              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/40">
                <div className="mb-3 flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                  <h3 className="text-xs font-bold text-slate-900 dark:text-white">
                    {lang === 'bn' ? 'জীবনের উল্লেখযোগ্য মাইলস্টোন' : 'Key Age Milestones'}
                  </h3>
                </div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  {ageResult.milestones.map((m, idx) => (
                    <div
                      key={idx}
                      className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 ${
                        m.passed
                          ? 'border-emerald-200 bg-emerald-50/60 dark:border-emerald-900/40 dark:bg-emerald-950/20'
                          : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                          {lang === 'bn' ? m.labelBn : m.labelEn}
                        </p>
                        <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                          {m.dateLabel}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 text-[11px] font-bold ${
                          m.passed
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-blue-700 dark:text-blue-400'
                        }`}
                      >
                        {m.passed
                          ? lang === 'bn'
                            ? 'পূর্ণ হয়েছে ✓'
                            : 'Reached ✓'
                          : lang === 'bn'
                            ? 'আসছে'
                            : 'Upcoming'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-300">
              {lang === 'bn'
                ? 'সঠিক জন্ম তারিখ লিখুন (হিসাবের তারিখের চেয়ে আগে হতে হবে)।'
                : 'Please choose a valid Date of Birth on or before the target calculation date.'}
            </div>
          )}
        </div>
      ) : (
        /* Compare Two Ages */
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-200 bg-slate-50/80 p-4 sm:grid-cols-2 dark:border-slate-800 dark:bg-slate-950/50">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {lang === 'bn' ? 'প্রথম ব্যক্তির জন্ম তারিখ' : 'Person A Date of Birth'}
              </label>
              <input
                type="date"
                value={dobPersonA}
                onChange={(e) => setDobPersonA(e.target.value)}
                className="mt-1.5 h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 font-mono text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {lang === 'bn' ? 'দ্বিতীয় ব্যক্তির জন্ম তারিখ' : 'Person B Date of Birth'}
              </label>
              <input
                type="date"
                value={dobPersonB}
                onChange={(e) => setDobPersonB(e.target.value)}
                className="mt-1.5 h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 font-mono text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>
          </div>

          {compareResult && (
            <div className="rounded-2xl bg-gradient-to-br from-slate-900 via-blue-950 to-blue-900 p-6 text-white">
              <p className="text-xs font-medium text-blue-200">
                {compareResult.olderWho === 'same'
                  ? lang === 'bn'
                    ? 'উভয়ের বয়স একদম সমান!'
                    : 'Both people were born on the exact same date!'
                  : lang === 'bn'
                    ? `${compareResult.olderWho === 'A' ? 'প্রথম ব্যক্তি' : 'দ্বিতীয় ব্যক্তি'} বয়সে বড় — পার্থক্য:`
                    : `Person ${compareResult.olderWho} is older by:`}
              </p>
              <div className="mt-2 flex flex-wrap items-baseline gap-4">
                <span className="font-mono text-3xl font-extrabold tabular-nums sm:text-4xl">
                  {compareResult.diff.years} {lang === 'bn' ? 'বছর' : 'Years'}{' '}
                  {compareResult.diff.months} {lang === 'bn' ? 'মাস' : 'Months'}{' '}
                  {compareResult.diff.days} {lang === 'bn' ? 'দিন' : 'Days'}
                </span>
              </div>
              <div className="mt-4 flex flex-wrap gap-6 border-t border-white/15 pt-3 font-mono text-xs text-blue-200">
                <span>
                  {compareResult.totalMonths.toLocaleString()}{' '}
                  {lang === 'bn' ? 'মাস মোট' : 'total months'}
                </span>
                <span>
                  {compareResult.totalWeeks.toLocaleString()}{' '}
                  {lang === 'bn' ? 'সপ্তাহ মোট' : 'total weeks'}
                </span>
                <span>
                  {compareResult.totalDays.toLocaleString()}{' '}
                  {lang === 'bn' ? 'দিন মোট' : 'total days'}
                </span>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
