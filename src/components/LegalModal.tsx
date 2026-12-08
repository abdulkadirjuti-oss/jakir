import React from 'react';
import { X } from 'lucide-react';

export type LegalDocType = 'privacy' | 'terms' | 'dmca' | null;

interface LegalModalProps {
  docType: LegalDocType;
  onClose: () => void;
}

export const LegalModal: React.FC<LegalModalProps> = ({ docType, onClose }) => {
  if (!docType) return null;

  const contentMap: Record<Exclude<LegalDocType, null>, { title: string; body: string[] }> = {
    privacy: {
      title: 'Privacy Policy — KitFlow',
      body: [
        'KitFlow processes photos, PDFs, invoices, audio tracks, text, QR codes, and passwords directly inside your own device browser. Your files are never uploaded to external processing servers.',
        'Preferences such as language and light/dark appearance are stored locally inside your browser and can be cleared anytime.',
        'Third-party advertising partners (such as Google AdSense or configured sponsor placements) may use standard cookies or web identifiers to serve relevant ads in accordance with their respective privacy policies.',
      ],
    },
    terms: {
      title: 'Terms of Use — KitFlow',
      body: [
        'KitFlow is a general-purpose web and installable desktop/mobile utility application provided for personal, educational, and business productivity.',
        'Users are solely responsible for verifying converted outputs (such as job photo KB limits, PDF page layouts, and tax/EMI calculations) before submitting official forms or financial documents.',
        'Automated abuse or unauthorized commercial redistribution of copyrighted third-party media is prohibited.',
      ],
    },
    dmca: {
      title: 'DMCA & Content Compliance — KitFlow',
      body: [
        'KitFlow does not host, index, or distribute copyrighted files or media streams. All document and media processing takes place locally in the user browser.',
        'If you have any compliance inquiry or domain notice, please contact the site administrator directly with full details.',
      ],
    },
  };

  const doc = contentMap[docType];

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
    >
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-lg font-bold text-slate-900 dark:text-white">{doc.title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="mt-4 space-y-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          {doc.body.map((paragraph, i) => (
            <p key={i}>{paragraph}</p>
          ))}
        </div>
        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
