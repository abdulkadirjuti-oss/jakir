import React, { useEffect, useRef, useState } from 'react';
import type { Language } from '../types';
import { useMediaQuery } from '../hooks/useViewport';

/**
 * ============================================================================
 * KITFLOW ADSTERRA BANNER CODES (RENDERED VIA SAME-DOMAIN /ads/*.html FILES)
 * ============================================================================
 * The live slots load dedicated static same-domain HTML pages:
 *   - Left 160x600:  /ads/left-160x600.html  (public/ads/left-160x600.html)
 *   - Right 160x600: /ads/right-160x600.html (public/ads/right-160x600.html)
 *   - Top 728x90:    /ads/top-728x90.html        (public/ads/top-728x90.html)
 *   - Top 320x50:    /ads/top-320x50.html        (public/ads/top-320x50.html)
 *   - In-Content:    /ads/incontent-300x250.html (public/ads/incontent-300x250.html)
 *   - Pre-Download:  /ads/predownload-300x250.html (public/ads/predownload-300x250.html)
 *
 * Loading via same-domain `src="/ads/..."` with
 * `sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox allow-same-origin"`
 * lets the Adsterra invoke scripts see the real kitflowstudio.vercel.app origin
 * and referrer while keeping each banner strictly contained inside its box.
 * Do NOT paste Popunder or Social Bar scripts into these slots.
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

export const AD_SANDBOX_ATTRS =
  'allow-scripts allow-popups allow-popups-to-escape-sandbox allow-same-origin allow-forms';

interface SideAdColumnProps {
  side: 'left' | 'right';
  lang: Language;
}

export const SideAdColumn: React.FC<SideAdColumnProps> = ({ side, lang }) => {
  // Never mount or fetch 160x600 side iframes below 1280px
  const isWideDesktop = useMediaQuery('(min-width: 1280px)', false);
  if (!isWideDesktop) return null;

  const rawCode = (side === 'left' ? LEFT_SIDEBAR_AD_CODE : RIGHT_SIDEBAR_AD_CODE).trim();
  const hasRealBanner = rawCode.length > 0;
  const adSrc = side === 'left' ? '/ads/left-160x600.html' : '/ads/right-160x600.html';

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
      className="sticky top-20 z-10 my-4 w-[174px] shrink-0"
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
                src={adSrc}
                width={160}
                height={600}
                sandbox={AD_SANDBOX_ATTRS}
                scrolling="no"
                className="block h-[600px] w-[160px] overflow-hidden border-0 bg-transparent"
              />
            </div>
          ) : (
            <div className="flex h-[600px] w-[160px] flex-col items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50/75 px-3 text-center dark:border-slate-800 dark:bg-slate-950/50">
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

interface ScaledBannerFrameProps {
  src: string;
  title: string;
  width: number;
  height: number;
}

/**
 * Renders a fixed-dimension banner iframe without clipping or horizontal overflow.
 * When the parent container fits `width` natively, renders the iframe directly
 * without CSS transforms. Only on ultra-narrow viewports (e.g. 320px phones)
 * does it scale down proportionally so the banner never clips or overflows.
 */
export const ScaledBannerFrame: React.FC<ScaledBannerFrameProps> = ({
  src,
  title,
  width,
  height,
}) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [scale, setScale] = useState<number>(1);

  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;

    const measure = () => {
      const avail = el.clientWidth;
      if (avail > 0 && avail < width) {
        setScale(avail / width);
      } else {
        setScale(1);
      }
    };

    measure();

    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(measure);
      ro.observe(el);
      return () => ro.disconnect();
    }

    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [width]);

  const needsScale = scale < 0.999;
  const scaledWidth = needsScale ? Math.floor(width * scale) : width;
  const scaledHeight = needsScale ? Math.ceil(height * scale) : height;

  return (
    <div ref={hostRef} className="flex w-full justify-center overflow-hidden">
      <div
        style={{
          width: `${scaledWidth}px`,
          height: `${scaledHeight}px`,
        }}
        className="relative overflow-hidden rounded-md bg-slate-50/60 dark:bg-slate-950/40"
      >
        <div
          style={
            needsScale
              ? {
                  width: `${width}px`,
                  height: `${height}px`,
                  transform: `scale(${scale})`,
                  transformOrigin: 'top left',
                }
              : {
                  width: `${width}px`,
                  height: `${height}px`,
                }
          }
        >
          <iframe
            key={src}
            title={title}
            src={src}
            width={width}
            height={height}
            sandbox={AD_SANDBOX_ATTRS}
            scrolling="no"
            className="block overflow-hidden border-0 bg-transparent"
            style={{ width: `${width}px`, height: `${height}px` }}
          />
        </div>
      </div>
    </div>
  );
};

export const TopLeaderboardAd: React.FC<{ lang: Language }> = ({ lang }) => {
  const isDesktop = useMediaQuery('(min-width: 768px)', false);

  const adSrc = isDesktop ? '/ads/top-728x90.html' : '/ads/top-320x50.html';
  const width = isDesktop ? 728 : 320;
  const height = isDesktop ? 90 : 50;
  const ariaLabel =
    lang === 'bn' ? 'শীর্ষ স্পনসরড ব্যানার' : 'Top sponsored leaderboard banner';

  return (
    <div className="relative z-10 w-full overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/70 px-3 py-1 dark:border-slate-800 dark:bg-slate-950/60">
        <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase dark:text-slate-500">
          SPONSORED
        </span>
      </div>
      <div className="w-full overflow-hidden px-0.5 py-1.5 sm:px-2">
        <ScaledBannerFrame
          src={adSrc}
          title={ariaLabel}
          width={width}
          height={height}
        />
      </div>
    </div>
  );
};

export const MobileInContentAd: React.FC<{ lang: Language }> = ({ lang }) => {
  const isDesktop = useMediaQuery('(min-width: 768px)', false);
  if (isDesktop) return null;

  const ariaLabel =
    lang === 'bn' ? 'টুলের নিচের স্পনসরড ব্যানার' : 'In-content sponsored banner';

  return (
    <div className="relative z-10 w-full overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/70 px-3 py-1 dark:border-slate-800 dark:bg-slate-950/60">
        <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase dark:text-slate-500">
          SPONSORED
        </span>
      </div>
      <div className="w-full overflow-hidden px-0.5 py-2 sm:px-2">
        <ScaledBannerFrame
          src="/ads/incontent-300x250.html"
          title={ariaLabel}
          width={300}
          height={250}
        />
      </div>
    </div>
  );
};

export const PreDownloadModalAd: React.FC<{ lang: Language }> = ({ lang }) => {
  const ariaLabel =
    lang === 'bn' ? 'ডাউনলোডের আগের স্পনসরড ব্যানার' : 'Pre-download sponsored banner';

  return (
    <div className="relative z-10 w-full overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/70 px-3 py-1 dark:border-slate-800 dark:bg-slate-950/60">
        <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase dark:text-slate-500">
          SPONSORED
        </span>
      </div>
      <div className="flex w-full justify-center overflow-hidden p-1.5 sm:p-2">
        <ScaledBannerFrame
          src="/ads/predownload-300x250.html"
          title={ariaLabel}
          width={300}
          height={250}
        />
      </div>
    </div>
  );
};
