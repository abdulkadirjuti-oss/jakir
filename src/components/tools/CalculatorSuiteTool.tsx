import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import type { Language } from '../../types';

interface CalculatorSuiteToolProps {
  lang: Language;
}

type CalcMode = 'age' | 'emi' | 'bmi' | 'discount';

interface AmortizationYearRow {
  year: number;
  principalPaid: number;
  interestPaid: number;
  endingBalance: number;
}

export const CalculatorSuiteTool: React.FC<CalculatorSuiteToolProps> = ({ lang }) => {
  const [mode, setMode] = useState<CalcMode>('age');

  // Age calculator state
  const [dob, setDob] = useState('2000-01-15');
  const [targetDate, setTargetDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [maxJobAge, setMaxJobAge] = useState<number>(30);

  // EMI calculator state
  const [principal, setPrincipal] = useState<number>(500000);
  const [annualRate, setAnnualRate] = useState<number>(9.5);
  const [tenureMonths, setTenureMonths] = useState<number>(36);
  const [showSchedule, setShowSchedule] = useState<boolean>(true);

  // BMI & BMR calculator state
  const [weightKg, setWeightKg] = useState<number>(68);
  const [heightCm, setHeightCm] = useState<number>(172);
  const [bmiAge, setBmiAge] = useState<number>(26);
  const [gender, setGender] = useState<'male' | 'female'>('male');

  // Discount & VAT calculator state
  const [origPrice, setOrigPrice] = useState<number>(2500);
  const [discountPct, setDiscountPct] = useState<number>(15);
  const [vatPct, setVatPct] = useState<number>(5);

  // Compute Age breakdown
  const ageResult = useMemo(() => {
    const start = new Date(`${dob}T00:00:00`);
    const end = new Date(`${targetDate}T00:00:00`);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) {
      return null;
    }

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

    const totalDays = Math.floor((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
    const totalMonths = years * 12 + months;

    const nextBday = new Date(end.getFullYear(), start.getMonth(), start.getDate());
    if (nextBday < end) nextBday.setFullYear(end.getFullYear() + 1);
    const daysToNextBday = Math.ceil((nextBday.getTime() - end.getTime()) / (1000 * 60 * 60 * 24));

    const jobEligible = years >= 18 && (years < maxJobAge || (years === maxJobAge && months === 0 && days === 0));

    return { years, months, days, totalDays, totalMonths, daysToNextBday, jobEligible };
  }, [dob, targetDate, maxJobAge]);

  // Compute EMI & yearly amortization schedule
  const monthlyRate = annualRate / 12 / 100;
  const n = Math.max(1, tenureMonths);
  const emi =
    monthlyRate === 0
      ? principal / n
      : (principal * monthlyRate * Math.pow(1 + monthlyRate, n)) /
        (Math.pow(1 + monthlyRate, n) - 1);
  const totalPayment = emi * n;
  const totalInterest = Math.max(0, totalPayment - principal);
  const principalPct = totalPayment > 0 ? Math.round((principal / totalPayment) * 100) : 100;

  const amortizationYears = useMemo<AmortizationYearRow[]>(() => {
    const rows: AmortizationYearRow[] = [];
    let balance = Math.max(0, principal);
    let yearPrincipal = 0;
    let yearInterest = 0;

    for (let m = 1; m <= n; m++) {
      const interest = balance * monthlyRate;
      const principalPart = Math.min(balance, Math.max(0, emi - interest));
      balance = Math.max(0, balance - principalPart);
      yearPrincipal += principalPart;
      yearInterest += interest;

      if (m % 12 === 0 || m === n) {
        rows.push({
          year: Math.ceil(m / 12),
          principalPaid: Math.round(yearPrincipal),
          interestPaid: Math.round(yearInterest),
          endingBalance: Math.round(balance),
        });
        yearPrincipal = 0;
        yearInterest = 0;
      }
    }
    return rows;
  }, [principal, monthlyRate, n, emi]);

  // Compute BMI & BMR
  const heightM = Math.max(0.5, heightCm / 100);
  const bmiValue = weightKg / (heightM * heightM);
  const getBmiCategory = (bmi: number) => {
    if (bmi < 18.5) {
      return {
        label: lang === 'bn' ? 'ওজন কম (Underweight)' : 'Underweight',
        tone: 'text-amber-700 dark:text-amber-400',
      };
    }
    if (bmi < 25) {
      return {
        label: lang === 'bn' ? 'স্বাভাবিক ও সুস্থ (Normal)' : 'Normal / Healthy',
        tone: 'text-emerald-700 dark:text-emerald-400',
      };
    }
    if (bmi < 30) {
      return {
        label: lang === 'bn' ? 'অতিরিক্ত ওজন (Overweight)' : 'Overweight',
        tone: 'text-amber-700 dark:text-amber-400',
      };
    }
    return {
      label: lang === 'bn' ? 'স্থূলতা (Obese)' : 'Obese',
      tone: 'text-red-700 dark:text-red-400',
    };
  };
  const bmiCat = getBmiCategory(bmiValue);
  const idealMin = Math.round(18.5 * heightM * heightM);
  const idealMax = Math.round(24.9 * heightM * heightM);
  // Mifflin-St Jeor BMR
  const bmr = Math.round(
    10 * weightKg + 6.25 * heightCm - 5 * bmiAge + (gender === 'male' ? 5 : -161)
  );
  const dailyMaintainKcal = Math.round(bmr * 1.375);

  // Discount & VAT calculations
  const savedAmt = (Math.max(0, origPrice) * Math.max(0, discountPct)) / 100;
  const afterDiscount = Math.max(0, origPrice - savedAmt);
  const vatAmt = (afterDiscount * Math.max(0, vatPct)) / 100;
  const finalPayable = afterDiscount + vatAmt;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-5 dark:border-slate-800">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
            {lang === 'bn'
              ? 'দৈনন্দিন ক্যালকুলেটর: বয়স, লোন EMI, BMI ও ডিসকাউন্ট'
              : 'Essential Calculators: Age, Loan EMI, BMI/BMR & Discount'}
          </h2>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
            {lang === 'bn'
              ? 'সরকারি চাকরির বয়স যাচাই, ব্যাংক লোনের বাৎসরিক অ্যামোর্টাইজেশন হিসাব, BMI/ক্যালরি এবং শপিং ডিসকাউন্ট ও ভ্যাট তাৎক্ষণিক বের করুন।'
              : 'Verify job age eligibility, inspect year-by-year loan amortization, check BMI & daily calories, or calculate retail discounts and VAT.'}
          </p>
        </div>

        <div className="inline-flex flex-wrap gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
          {(
            [
              { id: 'age', label: lang === 'bn' ? 'বয়স (Age)' : 'Exact Age' },
              { id: 'emi', label: lang === 'bn' ? 'লোন (EMI)' : 'Loan EMI' },
              { id: 'bmi', label: lang === 'bn' ? 'স্বাস্থ্য (BMI)' : 'BMI & BMR' },
              { id: 'discount', label: lang === 'bn' ? 'ছাড় ও ভ্যাট' : 'Discount %' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setMode(tab.id)}
              className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                mode === tab.id
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Mode 1: Age Calculator */}
      {mode === 'age' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {lang === 'bn' ? 'জন্ম তারিখ (Date of Birth)' : 'Date of Birth'}
              </label>
              <input
                type="date"
                value={dob}
                onChange={(e) => setDob(e.target.value)}
                className="mt-1.5 h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {lang === 'bn' ? 'যেই তারিখ পর্যন্ত হিসাব করবেন' : 'Calculate Age On Date'}
              </label>
              <input
                type="date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                className="mt-1.5 h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {lang === 'bn' ? 'চাকরির সর্বোচ্চ বয়সসীমা (বছর)' : 'Job Max Age Limit (Years)'}
              </label>
              <select
                value={maxJobAge}
                onChange={(e) => setMaxJobAge(Number(e.target.value))}
                className="mt-1.5 h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              >
                <option value={30}>30 Years (Standard)</option>
                <option value={32}>32 Years (Quota / BCS)</option>
                <option value={35}>35 Years</option>
              </select>
            </div>
          </div>

          {ageResult ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/60">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {lang === 'bn' ? 'সঠিক বয়স' : 'Exact Age'}
                </p>
                <p className="mt-1 font-mono text-lg font-bold tabular-nums text-blue-700 dark:text-blue-400">
                  {ageResult.years}y {ageResult.months}m {ageResult.days}d
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/60">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {lang === 'bn' ? 'মোট মাস / দিন' : 'Total Months / Days'}
                </p>
                <p className="mt-1 font-mono text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                  {ageResult.totalMonths}m · {ageResult.totalDays.toLocaleString('en-US')}d
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/60">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {lang === 'bn' ? 'পরবর্তী জন্মদিন' : 'Next Birthday'}
                </p>
                <p className="mt-1 font-mono text-lg font-bold tabular-nums text-slate-900 dark:text-white">
                  {ageResult.daysToNextBday} {lang === 'bn' ? 'দিন' : 'days'}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/60">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {lang === 'bn' ? `আবেদন যোগ্যতা (১৮–${maxJobAge})` : `Job Limit (18–${maxJobAge})`}
                </p>
                <p
                  className={`mt-1 text-sm font-bold ${
                    ageResult.jobEligible
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-red-700 dark:text-red-400'
                  }`}
                >
                  {ageResult.jobEligible
                    ? lang === 'bn'
                      ? 'যোগ্য (Eligible)'
                      : 'Eligible'
                    : lang === 'bn'
                    ? 'সীমার বাইরে'
                    : 'Out of Range'}
                </p>
              </div>
            </div>
          ) : (
            <p className="text-sm text-red-600">
              {lang === 'bn'
                ? 'জন্ম তারিখ লক্ষ্য তারিখের আগে হতে হবে।'
                : 'Date of birth must be earlier than target date.'}
            </p>
          )}
        </div>
      )}

      {/* Mode 2: Loan EMI Calculator */}
      {mode === 'emi' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {lang === 'bn' ? 'লোনের পরিমাণ (Principal)' : 'Loan Amount'}
              </label>
              <input
                type="number"
                min={1000}
                value={principal}
                onChange={(e) => setPrincipal(Math.max(0, Number(e.target.value)))}
                className="mt-1.5 h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 font-mono text-sm tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {lang === 'bn' ? 'বার্ষিক সুদের হার (%)' : 'Annual Interest Rate (%)'}
              </label>
              <input
                type="number"
                min={0}
                max={60}
                step={0.1}
                value={annualRate}
                onChange={(e) => setAnnualRate(Math.max(0, Number(e.target.value)))}
                className="mt-1.5 h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 font-mono text-sm tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {lang === 'bn' ? 'মেয়াদ (মাস)' : 'Tenure (Months)'}
              </label>
              <input
                type="number"
                min={1}
                max={360}
                value={tenureMonths}
                onChange={(e) => setTenureMonths(Math.max(1, Number(e.target.value)))}
                className="mt-1.5 h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 font-mono text-sm tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/60">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {lang === 'bn' ? 'মাসিক কিস্তি (EMI)' : 'Monthly EMI'}
              </p>
              <p className="mt-1 font-mono text-xl font-bold tabular-nums text-blue-700 dark:text-blue-400">
                {Math.round(emi).toLocaleString('en-US')}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/60">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {lang === 'bn' ? 'মোট সুদ (Interest)' : 'Total Interest'}
              </p>
              <p className="mt-1 font-mono text-xl font-bold tabular-nums text-amber-700 dark:text-amber-400">
                {Math.round(totalInterest).toLocaleString('en-US')}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/60">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {lang === 'bn' ? 'সর্বমোট পরিশোধ' : 'Total Payable'}
              </p>
              <p className="mt-1 font-mono text-xl font-bold tabular-nums text-slate-900 dark:text-white">
                {Math.round(totalPayment).toLocaleString('en-US')}
              </p>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between text-xs text-slate-600 tabular-nums dark:text-slate-400">
              <span>
                {lang === 'bn' ? 'আসল (Principal)' : 'Principal'}: {principalPct}%
              </span>
              <span>
                {lang === 'bn' ? 'সুদ (Interest)' : 'Interest'}: {100 - principalPct}%
              </span>
            </div>
            <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-amber-200 dark:bg-amber-950">
              <div className="bg-blue-700 dark:bg-blue-500" style={{ width: `${principalPct}%` }} />
            </div>
          </div>

          {/* Yearly Amortization Table */}
          {amortizationYears.length > 0 && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setShowSchedule((s) => !s)}
                className="flex w-full items-center justify-between px-4 py-3 text-xs font-semibold text-slate-800 dark:text-slate-200"
              >
                <span>
                  {lang === 'bn'
                    ? `বাৎসরিক কিস্তি বিশ্লেষণ (${amortizationYears.length} বছর)`
                    : `Year-by-Year Amortization Schedule (${amortizationYears.length} yr)`}
                </span>
                {showSchedule ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
              </button>
              {showSchedule && (
                <div className="overflow-x-auto border-t border-slate-200 dark:border-slate-800">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-500 dark:bg-slate-950 dark:text-slate-400">
                      <tr>
                        <th className="px-4 py-2 font-semibold">{lang === 'bn' ? 'বছর' : 'Year'}</th>
                        <th className="px-4 py-2 text-right font-semibold">{lang === 'bn' ? 'আসল পরিশোধ' : 'Principal Paid'}</th>
                        <th className="px-4 py-2 text-right font-semibold">{lang === 'bn' ? 'সুদ পরিশোধ' : 'Interest Paid'}</th>
                        <th className="px-4 py-2 text-right font-semibold">{lang === 'bn' ? 'অবশিষ্ট ঋণ' : 'Ending Balance'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 font-mono tabular-nums dark:divide-slate-800">
                      {amortizationYears.map((row) => (
                        <tr key={row.year} className="text-slate-700 dark:text-slate-300">
                          <td className="px-4 py-2 font-semibold">Y{row.year}</td>
                          <td className="px-4 py-2 text-right">{row.principalPaid.toLocaleString('en-US')}</td>
                          <td className="px-4 py-2 text-right text-amber-700 dark:text-amber-400">
                            {row.interestPaid.toLocaleString('en-US')}
                          </td>
                          <td className="px-4 py-2 text-right font-semibold text-slate-900 dark:text-white">
                            {row.endingBalance.toLocaleString('en-US')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Mode 3: BMI & BMR Calculator */}
      {mode === 'bmi' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div>
              <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
                <span>{lang === 'bn' ? 'ওজন (কেজি)' : 'Weight (kg)'}</span>
              </div>
              <input
                type="number"
                min={20}
                max={250}
                value={weightKg}
                onChange={(e) => setWeightKg(Math.max(10, Number(e.target.value)))}
                className="mt-1.5 h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 font-mono text-sm tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
            <div>
              <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
                <span>{lang === 'bn' ? 'উচ্চতা (সেমি)' : 'Height (cm)'}</span>
              </div>
              <input
                type="number"
                min={90}
                max={240}
                value={heightCm}
                onChange={(e) => setHeightCm(Math.max(50, Number(e.target.value)))}
                className="mt-1.5 h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 font-mono text-sm tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {lang === 'bn' ? 'বয়স (বছর)' : 'Age (yrs)'}
              </label>
              <input
                type="number"
                min={10}
                max={100}
                value={bmiAge}
                onChange={(e) => setBmiAge(Math.max(10, Number(e.target.value)))}
                className="mt-1.5 h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 font-mono text-sm tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {lang === 'bn' ? 'লিঙ্গ' : 'Gender'}
              </label>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value as 'male' | 'female')}
                className="mt-1.5 h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              >
                <option value="male">{lang === 'bn' ? 'পুরুষ (Male)' : 'Male'}</option>
                <option value="female">{lang === 'bn' ? 'নারী (Female)' : 'Female'}</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/60">
              <p className="text-xs text-slate-500 dark:text-slate-400">BMI Score</p>
              <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                {bmiValue.toFixed(1)}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/60">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {lang === 'bn' ? 'অবস্থা (Status)' : 'Category'}
              </p>
              <p className={`mt-1 text-sm font-bold ${bmiCat.tone}`}>{bmiCat.label}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/60">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {lang === 'bn' ? 'আদর্শ ওজন সীমা' : 'Healthy Range'}
              </p>
              <p className="mt-1 font-mono text-lg font-bold tabular-nums text-slate-900 dark:text-white">
                {idealMin}–{idealMax} kg
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/60">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {lang === 'bn' ? 'দৈনিক ক্যালরি (TDEE)' : 'Daily Calories (BMR/TDEE)'}
              </p>
              <p className="mt-1 font-mono text-lg font-bold tabular-nums text-blue-700 dark:text-blue-400">
                {dailyMaintainKcal.toLocaleString('en-US')} kcal
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Mode 4: Percentage, Discount & VAT Calculator */}
      {mode === 'discount' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {lang === 'bn' ? 'মূল দাম (Original Price)' : 'Original Price'}
              </label>
              <input
                type="number"
                min={0}
                value={origPrice}
                onChange={(e) => setOrigPrice(Math.max(0, Number(e.target.value)))}
                className="mt-1.5 h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 font-mono text-sm tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {lang === 'bn' ? 'ডিসকাউন্ট (%)' : 'Discount (%)'}
              </label>
              <input
                type="number"
                min={0}
                max={100}
                step={0.5}
                value={discountPct}
                onChange={(e) => setDiscountPct(Math.max(0, Math.min(100, Number(e.target.value))))}
                className="mt-1.5 h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 font-mono text-sm tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {lang === 'bn' ? 'ভ্যাট / ট্যাক্স (%)' : 'VAT / Sales Tax (%)'}
              </label>
              <input
                type="number"
                min={0}
                max={50}
                step={0.5}
                value={vatPct}
                onChange={(e) => setVatPct(Math.max(0, Number(e.target.value)))}
                className="mt-1.5 h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 font-mono text-sm tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/60">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {lang === 'bn' ? 'আপনার সাশ্রয় (You Save)' : 'Discount Savings'}
              </p>
              <p className="mt-1 font-mono text-xl font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                {savedAmt.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/60">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {lang === 'bn' ? 'ভ্যাট / ট্যাক্স' : 'VAT / Tax Added'}
              </p>
              <p className="mt-1 font-mono text-xl font-bold tabular-nums text-slate-900 dark:text-white">
                {vatAmt.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/60">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {lang === 'bn' ? 'সর্বমোট পরিশোধ' : 'Final Price'}
              </p>
              <p className="mt-1 font-mono text-xl font-bold tabular-nums text-blue-700 dark:text-blue-400">
                {finalPayable.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
