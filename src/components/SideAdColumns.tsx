import React from 'react';
import type { Language } from '../types';

/**
 * ============================================================================
 * KITFLOW DESKTOP SIDEBAR AD PLACEMENT (160x600 WIDE SKYSCRAPER)
 * ============================================================================
 * Paste your Adsterra 160x600 Display Banner HTML/script snippet into the
 * two constants below.
 *
 * IMPORTANT:
 * - Recommended Adsterra unit size: Banner 160x600 (Wide Skyscraper).
 * - Do NOT paste Popunder, Social Bar, or full-page overlay scripts here;
 *   each slot renders strictly inside a fixed 160x600 sandboxed iframe so
 *   clicks on KitFlow buttons, navigation, and tools can never be hijacked.
 * - Leave empty ('') to show the clean labelled "SPONSORED / Ad space 160x600"
 *   placeholder box.
 */
export const LEFT_SIDEBAR_AD_CODE = `<script>
  atOptions = {
    'key' : '26bee2e3f705270ec250bfa510cb6add',
    'format' : 'iframe',
    'height' : 600,
    'width' : 160,
    'params' : {}
  };
</script>
<script data-cfasync="false" src="https://bicea.org/22/26bee2e3f705270ec250bfa510cb6add"></script>`;
export const RIGHT_SIDEBAR_AD_CODE = `<script>
  atOptions = {
    'key' : '26bee2e3f705270ec250bfa510cb6add',
    'format' : 'iframe',
    'height' : 600,
    'width' : 160,
    'params' : {}
  };
</script>
<script data-cfasync="false" src="https://bicea.org/22/26bee2e3f705270ec250bfa510cb6add"></script>`;

interface SideAdColumnProps {
  side: 'left' | 'right';
  lang: Language;
}

function buildSkyscraperSrcDoc(rawHtml: string): string {
  return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <base target="_blank" rel="noopener noreferrer" />
    <style>
      html, body {
        margin: 0;
        padding: 0;
        width: 160px;
        height: 600px;
        overflow: hidden;
        background: transparent;
      }
      img, iframe, ins {
        max-width: 160px !important;
        max-height: 600px !important;
      }
    </style>
  </head>
  <body>${rawHtml}</body>
</html>`;
}

export const SideAdColumn: React.FC<SideAdColumnProps> = ({ side, lang }) => {
  const rawCode = (side === 'left' ? LEFT_SIDEBAR_AD_CODE : RIGHT_SIDEBAR_AD_CODE).trim();
  const hasRealBanner = rawCode.length > 0;

  const sideAriaLabel =
    lang === 'bn'
      ? side === 'left'
        ? 'বাম দিকের স্পনসরড বিজ্ঞাপন'
        : 'ডান দিকের স্পনসরড বিজ্ঞাপন'
      : side === 'left'
        ? 'Left sponsored advertisement'
        : 'Right sponsored advertisement';

  const sideSubLabel =
    lang === 'bn'
      ? side === 'left'
        ? 'বাম ডেস্কটপ সাইডবার'
        : 'ডান ডেস্কটপ সাইডবার'
      : side === 'left'
        ? 'Left Desktop Slot'
        : 'Right Desktop Slot';

  return (
    <aside
      aria-label={sideAriaLabel}
      className="sticky top-20 z-10 my-3 hidden w-[174px] shrink-0 xl:my-4 xl:block"
    >
      <div className="overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-100 bg-slate-50/85 px-2.5 py-1.5 text-center text-[10px] font-semibold tracking-wider text-slate-500 uppercase dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
          SPONSORED
        </div>

        <div className="overflow-hidden p-1.5">
          {hasRealBanner ? (
            <div className="relative h-[600px] w-[160px] overflow-hidden rounded-lg bg-slate-50/70 dark:bg-slate-950/50">
              <iframe
                key={`side-ad-${side}`}
                title={sideAriaLabel}
                srcDoc={buildSkyscraperSrcDoc(rawCode)}
                sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox"
                scrolling="no"
                className="block h-[600px] w-[160px] overflow-hidden border-0 bg-transparent"
              />
            </div>
          ) : (
            <div className="flex h-[600px] w-[160px] flex-col items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50/75 px-3 text-center dark:border-slate-800 dark:bg-slate-950/50">
              <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-400 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-500">
                <svg
                  viewBox="0 0 24 24"
                  className="h-4 w-4"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <rect x="6" y="3" width="12" height="18" rx="2" />
                  <path d="M9 7h6" />
                  <path d="M9 11h6" />
                </svg>
              </div>
              <p className="text-[10px] font-bold tracking-wider text-slate-500 uppercase dark:text-slate-400">
                SPONSORED
              </p>
              <p className="mt-1 font-mono text-xs font-semibold text-slate-700 dark:text-slate-200">
                Ad space 160×600
              </p>
              <p className="mt-1.5 text-[11px] leading-snug text-slate-500 dark:text-slate-400">
                {sideSubLabel}
              </p>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
};
