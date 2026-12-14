import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Download } from 'lucide-react';
import type { Language } from '../../types';

interface CalculatorSuiteToolProps {
  lang: Language;
}

type CalcMode = 'emi' | 'savings' | 'bmi' | 'discount';

interface AmortizationYearRow {
  year: number;
  principalPaid: number;
  interestPaid: number;
  endingBalance: number;
}

export const CalculatorSuiteTool: React.FC<CalculatorSuiteToolProps> = ({ lang }) => {
  const [mode, setMode] = useState<CalcMode>('emi');

  // EMI + Prepayment simulator state
  const [principal, setPrincipal] = useState<number>(500000);
  const [annualRate, setAnnualRate] = useState<number>(9.5);
  const [tenureMonths, setTenureMonths] = useState<number>(36);
  const [extraMonthly, setExtraMonthly] = useState<number>(0);
  const [showSchedule, setShowSchedule] = useState<boolean>(true);

  // DPS / FDR Savings state
  const [savingsKind, setSavingsKind] = useState<'dps' | 'fdr'>('dps');
  const [depositAmount, setDepositAmount] = useState<number>(5000);
  const [savingsRate, setSavingsRate] = useState<number>(8.5);
  const [savingsYears, setSavingsYears] = useState<number>(5);

  // BMI & BMR calculator state
  const [weightKg, setWeightKg] = useState<number>(68);
  const [heightCm, setHeightCm] = useState<number>(172);
  const [bmiAge, setBmiAge] = useState<number>(26);
  const [gender, setGender] = useState<'male' | 'female'>('male');
  const [activityMult, setActivityMult] = useState<number>(1.375);

  // Discount, VAT & Profit Margin state
  const [origPrice, setOrigPrice] = useState<number>(2500);
  const [discountPct, setDiscountPct] = useState<number>(15);
  const [vatPct, setVatPct] = useState<number>(5);
  const [costPrice, setCostPrice] = useState<number>(1800);
  const [sellPrice, setSellPrice] = useState<number>(2400);

  // EMI & Amortization with optional extra monthly prepayment
  const monthlyRate = annualRate / 12 / 100;
  const n = Math.max(1, tenureMonths);
  const emi =
    monthlyRate === 0
      ? principal / n
      : (principal * monthlyRate * Math.pow(1 + monthlyRate, n)) /
        (Math.pow(1 + monthlyRate, n) - 1);
  const baseTotalPayment = emi * n;
  const baseTotalInterest = Math.max(0, baseTotalPayment - principal);

  const prepaymentSim = useMemo(() => {
    let balance = Math.max(0, principal);
    let actualInterest = 0;
    let monthsTaken = 0;
    const rows: AmortizationYearRow[] = [];
    let yearPrincipal = 0;
    let yearInterest = 0;
    const extra = Math.max(0, extraMonthly);

    while (balance > 0.01 && monthsTaken < 600) {
      monthsTaken += 1;
      const interest = balance * monthlyRate;
      const targetPay = Math.min(balance + interest, emi + extra);
      const principalPart = Math.max(0, targetPay - interest);
      balance = Math.max(0, balance - principalPart);
      actualInterest += interest;
      yearPrincipal += principalPart;
      yearInterest += interest;

      if (monthsTaken % 12 === 0 || balance <= 0.01) {
        rows.push({
          year: Math.ceil(monthsTaken / 12),
          principalPaid: Math.round(yearPrincipal),
          interestPaid: Math.round(yearInterest),
          endingBalance: Math.round(balance),
        });
        yearPrincipal = 0;
        yearInterest = 0;
      }
    }
    const interestSaved = Math.max(0, baseTotalInterest - actualInterest);
    const monthsSaved = Math.max(0, n - monthsTaken);
    return {
      rows,
      actualInterest,
      actualTotal: principal + actualInterest,
      monthsTaken,
      interestSaved,
      monthsSaved,
    };
  }, [principal, monthlyRate, emi, extraMonthly, n, baseTotalInterest]);

  const principalPct =
    prepaymentSim.actualTotal > 0
      ? Math.round((principal / prepaymentSim.actualTotal) * 100)
      : 100;

  const handleExportAmortizationCsv = () => {
    const header = 'Year,Principal Paid,Interest Paid,Ending Balance\n';
    const body = prepaymentSim.rows
      .map((r) => `${r.year},${r.principalPaid},${r.interestPaid},${r.endingBalance}`)
      .join('\n');
    const blob = new Blob([header + body], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'KitFlow-Loan-Amortization.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  };

  // DPS / FDR Savings Growth
  const savingsResult = useMemo(() => {
    const yrs = Math.max(1, savingsYears);
    const r = Math.max(0, savingsRate) / 100;
    const yearlyRows: Array<{ year: number; deposited: number; profit: number; total: number }> = [];

    if (savingsKind === 'dps') {
      const mRate = r / 12;
      let bal = 0;
      let totalDep = 0;
      for (let m = 1; m <= yrs * 12; m++) {
        bal = (bal + depositAmount) * (1 + mRate);
        totalDep += depositAmount;
        if (m % 12 === 0) {
          yearlyRows.push({
            year: m / 12,
            deposited: Math.round(totalDep),
            profit: Math.round(bal - totalDep),
            total: Math.round(bal),
          });
        }
      }
      return {
        deposited: Math.round(totalDep),
        profit: Math.round(bal - totalDep),
        maturity: Math.round(bal),
        yearlyRows,
      };
    } else {
      const deposited = depositAmount;
      for (let y = 1; y <= yrs; y++) {
        const val = deposited * Math.pow(1 + r / 4, 4 * y);
        yearlyRows.push({
          year: y,
          deposited: Math.round(deposited),
          profit: Math.round(val - deposited),
          total: Math.round(val),
        });
      }
      const last = yearlyRows[yearlyRows.length - 1];
      return {
        deposited: Math.round(deposited),
        profit: last ? last.profit : 0,
        maturity: last ? last.total : Math.round(deposited),
        yearlyRows,
      };
    }
  }, [savingsKind, depositAmount, savingsRate, savingsYears]);

  // Compute BMI & BMR
  const heightM = Math.max(0.5, heightCm / 100);
  const bmiValue = weightKg / (heightM * heightM);
  const bmiClampedPct = Math.min(100, Math.max(0, ((bmiValue - 14) / (36 - 14)) * 100));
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
  const bmr = Math.round(
    10 * weightKg + 6.25 * heightCm - 5 * bmiAge + (gender === 'male' ? 5 : -161)
  );
  const dailyMaintainKcal = Math.round(bmr * activityMult);

  // Discount, VAT & Profit Margin
  const savedAmt = (Math.max(0, origPrice) * Math.max(0, discountPct)) / 100;
  const afterDiscount = Math.max(0, origPrice - savedAmt);
  const vatAmt = (afterDiscount * Math.max(0, vatPct)) / 100;
  const finalPayable = afterDiscount + vatAmt;
  const netProfit = sellPrice - costPrice;
  const marginPct = sellPrice > 0 ? (netProfit / sellPrice) * 100 : 0;
  const markupPct = costPrice > 0 ? (netProfit / costPrice) * 100 : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-5 dark:border-slate-800">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
            {lang === 'bn'
              ? 'প্রো ফিন্যান্স, সঞ্চয় (DPS/FDR), স্বাস্থ্য ও মার্জিন ক্যালকুলেটর'
              : 'Pro Loan EMI, DPS/FDR Savings, BMI & Profit Margin Suite'}
          </h2>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
            {lang === 'bn'
              ? 'আগাম পরিশোধসহ লোনের EMI ও CSV রিপোর্ট, মাসিক DPS/FDR সঞ্চয় হিসাব, BMI গেজ-সহ ক্যালরি টার্গেট এবং ডিসকাউন্ট ও লাভ-ক্ষতি (Margin%) বের করুন।'
              : 'Simulate extra-payment Loan EMI & export CSV, forecast DPS/FDR compound savings, plan calorie targets via BMI/BMR gauge, and compute VAT or retail profit margins.'}
          </p>
        </div>

        <div className="inline-flex flex-wrap gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
          {(
            [
              { id: 'emi', label: lang === 'bn' ? 'লোন (EMI)' : 'Loan EMI' },
              { id: 'savings', label: lang === 'bn' ? 'সঞ্চয় (DPS/FDR)' : 'DPS / FDR' },
              { id: 'bmi', label: lang === 'bn' ? 'স্বাস্থ্য (BMI)' : 'BMI & Calories' },
              { id: 'discount', label: lang === 'bn' ? 'ছাড় ও মার্জিন' : 'VAT & Margin' },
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

      {/* Mode 1: Loan EMI + Extra Prepayment */}
      {mode === 'emi' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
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
                {lang === 'bn' ? 'বার্ষিক সুদের হার (%)' : 'Annual Rate (%)'}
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
            <div>
              <label className="block text-xs font-semibold text-blue-800 dark:text-blue-300">
                {lang === 'bn' ? 'অতিরিক্ত মাসিক কিস্তি (ঐচ্ছিক)' : 'Extra Monthly Prepay'}
              </label>
              <input
                type="number"
                min={0}
                step={500}
                value={extraMonthly}
                onChange={(e) => setExtraMonthly(Math.max(0, Number(e.target.value)))}
                className="mt-1.5 h-11 w-full rounded-xl border border-blue-300 bg-blue-50/40 px-3.5 font-mono text-sm tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-blue-200 bg-blue-50/60 p-4 dark:border-slate-800 dark:bg-slate-950/60">
              <p className="text-xs text-slate-600 dark:text-slate-400">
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
                {Math.round(prepaymentSim.actualInterest).toLocaleString('en-US')}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/60">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {lang === 'bn' ? 'সর্বমোট পরিশোধ' : 'Total Payable'}
              </p>
              <p className="mt-1 font-mono text-xl font-bold tabular-nums text-slate-900 dark:text-white">
                {Math.round(prepaymentSim.actualTotal).toLocaleString('en-US')}
              </p>
            </div>
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 dark:border-slate-800 dark:bg-slate-950/60">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {lang === 'bn' ? 'সুদ সাশ্রয় (Prepay)' : 'Interest Saved'}
              </p>
              <p className="mt-1 font-mono text-lg font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                {Math.round(prepaymentSim.interestSaved).toLocaleString('en-US')}
                {prepaymentSim.monthsSaved > 0 && (
                  <span className="ml-1 text-[11px]">(-{prepaymentSim.monthsSaved}m)</span>
                )}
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
              <div className="bg-blue-600 dark:bg-blue-500" style={{ width: `${principalPct}%` }} />
            </div>
          </div>

          {prepaymentSim.rows.length > 0 && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800">
              <div className="flex items-center justify-between px-4 py-3">
                <button
                  type="button"
                  onClick={() => setShowSchedule((s) => !s)}
                  className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200"
                >
                  <span>
                    {lang === 'bn'
                      ? `বাৎসরিক কিস্তি বিশ্লেষণ (${prepaymentSim.monthsTaken} মাস)`
                      : `Year-by-Year Amortization (${prepaymentSim.monthsTaken} mos)`}
                  </span>
                  {showSchedule ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                </button>
                <button
                  type="button"
                  onClick={handleExportAmortizationCsv}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-blue-700 hover:bg-slate-50 dark:border-slate-700 dark:text-blue-400"
                >
                  <Download className="h-3 w-3" />
                  <span>CSV</span>
                </button>
              </div>
              {showSchedule && (
                <div className="overflow-x-auto border-t border-slate-200 dark:border-slate-800">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-500 dark:bg-slate-950 dark:text-slate-400">
                      <tr>
                        <th className="px-4 py-2 font-semibold">{lang === 'bn' ? 'বছর' : 'Year'}</th>
                        <th className="px-4 py-2 text-right font-semibold">
                          {lang === 'bn' ? 'আসল পরিশোধ' : 'Principal Paid'}
                        </th>
                        <th className="px-4 py-2 text-right font-semibold">
                          {lang === 'bn' ? 'সুদ পরিশোধ' : 'Interest Paid'}
                        </th>
                        <th className="px-4 py-2 text-right font-semibold">
                          {lang === 'bn' ? 'অবশিষ্ট ঋণ' : 'Ending Balance'}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 font-mono tabular-nums dark:divide-slate-800">
                      {prepaymentSim.rows.map((row) => (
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

      {/* Mode 2: DPS & FDR Compound Savings */}
      {mode === 'savings' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {lang === 'bn' ? 'সঞ্চয়ের ধরন' : 'Plan Type'}
              </label>
              <div className="mt-1.5 grid h-11 grid-cols-2 rounded-xl border border-slate-300 bg-white p-1 dark:border-slate-700 dark:bg-slate-950">
                <button
                  type="button"
                  onClick={() => setSavingsKind('dps')}
                  className={`rounded-lg text-xs font-semibold transition-colors ${
                    savingsKind === 'dps'
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  DPS (Monthly)
                </button>
                <button
                  type="button"
                  onClick={() => setSavingsKind('fdr')}
                  className={`rounded-lg text-xs font-semibold transition-colors ${
                    savingsKind === 'fdr'
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  FDR (One-Time)
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {savingsKind === 'dps'
                  ? lang === 'bn'
                    ? 'মাসিক জমা'
                    : 'Monthly Deposit'
                  : lang === 'bn'
                    ? 'এককালীন জমা'
                    : 'Fixed Deposit'}
              </label>
              <input
                type="number"
                min={100}
                value={depositAmount}
                onChange={(e) => setDepositAmount(Math.max(0, Number(e.target.value)))}
                className="mt-1.5 h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 font-mono text-sm tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {lang === 'bn' ? 'বার্ষিক মুনাফা (%)' : 'Annual Profit Rate (%)'}
              </label>
              <input
                type="number"
                min={0}
                max={30}
                step={0.25}
                value={savingsRate}
                onChange={(e) => setSavingsRate(Math.max(0, Number(e.target.value)))}
                className="mt-1.5 h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 font-mono text-sm tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {lang === 'bn' ? 'মেয়াদ (বছর)' : 'Duration (Years)'}
              </label>
              <input
                type="number"
                min={1}
                max={30}
                value={savingsYears}
                onChange={(e) => setSavingsYears(Math.max(1, Number(e.target.value)))}
                className="mt-1.5 h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 font-mono text-sm tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/60">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {lang === 'bn' ? 'আপনার মোট জমা' : 'Total Deposited'}
              </p>
              <p className="mt-1 font-mono text-xl font-bold tabular-nums text-slate-900 dark:text-white">
                {savingsResult.deposited.toLocaleString('en-US')}
              </p>
            </div>
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/60">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {lang === 'bn' ? 'মোট অর্জিত মুনাফা' : 'Total Profit Earned'}
              </p>
              <p className="mt-1 font-mono text-xl font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                +{savingsResult.profit.toLocaleString('en-US')}
              </p>
            </div>
            <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/60">
              <p className="text-xs text-slate-600 dark:text-slate-400">
                {lang === 'bn' ? 'মেয়াদ শেষে প্রাপ্তি (Maturity)' : 'Final Maturity Value'}
              </p>
              <p className="mt-1 font-mono text-xl font-bold tabular-nums text-blue-700 dark:text-blue-400">
                {savingsResult.maturity.toLocaleString('en-US')}
              </p>
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 dark:bg-slate-950 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-2 font-semibold">{lang === 'bn' ? 'বছর' : 'Year'}</th>
                  <th className="px-4 py-2 text-right font-semibold">
                    {lang === 'bn' ? 'মোট জমা' : 'Deposited'}
                  </th>
                  <th className="px-4 py-2 text-right font-semibold">
                    {lang === 'bn' ? 'মুনাফা' : 'Profit'}
                  </th>
                  <th className="px-4 py-2 text-right font-semibold">
                    {lang === 'bn' ? 'সর্বমোট ব্যালেন্স' : 'Balance'}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 font-mono tabular-nums dark:divide-slate-800">
                {savingsResult.yearlyRows.map((row) => (
                  <tr key={row.year} className="text-slate-700 dark:text-slate-300">
                    <td className="px-4 py-2 font-semibold">Y{row.year}</td>
                    <td className="px-4 py-2 text-right">{row.deposited.toLocaleString('en-US')}</td>
                    <td className="px-4 py-2 text-right text-emerald-700 dark:text-emerald-400">
                      +{row.profit.toLocaleString('en-US')}
                    </td>
                    <td className="px-4 py-2 text-right font-semibold text-slate-900 dark:text-white">
                      {row.total.toLocaleString('en-US')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Mode 3: BMI, BMR & Daily Goal Calories */}
      {mode === 'bmi' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {lang === 'bn' ? 'ওজন (কেজি)' : 'Weight (kg)'}
              </label>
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
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {lang === 'bn' ? 'উচ্চতা (সেমি)' : 'Height (cm)'}
              </label>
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
            <div className="col-span-2 sm:col-span-1">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {lang === 'bn' ? 'পরিশ্রমের মাত্রা' : 'Activity'}
              </label>
              <select
                value={activityMult}
                onChange={(e) => setActivityMult(Number(e.target.value))}
                className="mt-1.5 h-11 w-full rounded-xl border border-slate-300 bg-white px-2.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              >
                <option value={1.2}>Sedentary</option>
                <option value={1.375}>Light (1–3d)</option>
                <option value={1.55}>Moderate (3–5d)</option>
                <option value={1.725}>Active (6–7d)</option>
              </select>
            </div>
          </div>

          {/* Visual BMI Spectrum Bar */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/60">
            <div className="mb-2 flex items-center justify-between text-xs">
              <span className="font-bold text-slate-800 dark:text-slate-200">
                BMI: <span className="font-mono text-base tabular-nums">{bmiValue.toFixed(1)}</span>
              </span>
              <span className={`font-bold ${bmiCat.tone}`}>{bmiCat.label}</span>
            </div>
            <div className="relative h-3 w-full overflow-hidden rounded-full bg-gradient-to-r from-sky-400 via-emerald-500 via-55% to-rose-500">
              <div
                className="absolute inset-y-0 w-1.5 -translate-x-1/2 rounded-full bg-slate-950 ring-2 ring-white"
                style={{ left: `${bmiClampedPct}%` }}
              />
            </div>
            <div className="mt-1.5 flex justify-between font-mono text-[10px] text-slate-500">
              <span>14</span>
              <span>18.5</span>
              <span>25.0</span>
              <span>30.0</span>
              <span>36+</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/60">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {lang === 'bn' ? 'আদর্শ ওজন সীমা' : 'Healthy Weight'}
              </p>
              <p className="mt-1 font-mono text-lg font-bold tabular-nums text-slate-900 dark:text-white">
                {idealMin}–{idealMax} kg
              </p>
            </div>
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/60">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {lang === 'bn' ? 'ওজন কমাতে (-400)' : 'Fat Loss Goal'}
              </p>
              <p className="mt-1 font-mono text-lg font-bold tabular-nums text-amber-700 dark:text-amber-400">
                {Math.max(1200, dailyMaintainKcal - 400).toLocaleString('en-US')} kcal
              </p>
            </div>
            <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/60">
              <p className="text-xs text-slate-600 dark:text-slate-400">
                {lang === 'bn' ? 'ওজন ধরে রাখতে' : 'Maintain (TDEE)'}
              </p>
              <p className="mt-1 font-mono text-lg font-bold tabular-nums text-blue-700 dark:text-blue-400">
                {dailyMaintainKcal.toLocaleString('en-US')} kcal
              </p>
            </div>
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/60">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {lang === 'bn' ? 'ওজন বাড়াতে (+350)' : 'Muscle Gain'}
              </p>
              <p className="mt-1 font-mono text-lg font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                {(dailyMaintainKcal + 350).toLocaleString('en-US')} kcal
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Mode 4: Discount, VAT & Business Profit Margin */}
      {mode === 'discount' && (
        <div className="space-y-6">
          <div className="space-y-4">
            <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200">
              {lang === 'bn' ? 'ডিসকাউন্ট ও ভ্যাট হিসাব' : 'Retail Discount & VAT Calculator'}
            </h3>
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
              <div className="rounded-xl border border-blue-200 bg-blue-50/60 p-4 dark:border-slate-800 dark:bg-slate-950/60">
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  {lang === 'bn' ? 'সর্বমোট পরিশোধ' : 'Final Price'}
                </p>
                <p className="mt-1 font-mono text-xl font-bold tabular-nums text-blue-700 dark:text-blue-400">
                  {finalPayable.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-4 border-t border-slate-200 pt-5 dark:border-slate-800">
            <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200">
              {lang === 'bn' ? 'ব্যবসায়িক লাভ ও মার্জিন (%)' : 'Business Profit Margin & Markup'}
            </h3>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {lang === 'bn' ? 'ক্রয়মূল্য (Cost)' : 'Cost Price'}
                </label>
                <input
                  type="number"
                  min={0}
                  value={costPrice}
                  onChange={(e) => setCostPrice(Math.max(0, Number(e.target.value)))}
                  className="mt-1.5 h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 font-mono text-sm tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {lang === 'bn' ? 'বিক্রয়মূল্য (Sell)' : 'Selling Price'}
                </label>
                <input
                  type="number"
                  min={0}
                  value={sellPrice}
                  onChange={(e) => setSellPrice(Math.max(0, Number(e.target.value)))}
                  className="mt-1.5 h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 font-mono text-sm tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-950/60">
                <p className="text-xs text-slate-500">{lang === 'bn' ? 'নিট লাভ' : 'Net Profit'}</p>
                <p
                  className={`mt-1 font-mono text-lg font-bold tabular-nums ${
                    netProfit >= 0
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {netProfit >= 0 ? '+' : ''}
                  {netProfit.toLocaleString('en-US', { maximumFractionDigits: 2 })}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-950/60">
                <p className="text-xs text-slate-500">
                  {lang === 'bn' ? 'মার্জিন / মার্কআপ' : 'Margin / Markup'}
                </p>
                <p className="mt-1 font-mono text-base font-bold tabular-nums text-slate-900 dark:text-white">
                  {marginPct.toFixed(1)}% · {markupPct.toFixed(1)}%
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
