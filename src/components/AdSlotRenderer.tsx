import React, { useEffect, useId, useState } from 'react';
import { ExternalLink, Megaphone } from 'lucide-react';
import type { AdSlotConfig, AdSlotId, AdUnit } from '../types';
import { useMediaQuery } from '../hooks/useViewport';
import { AD_SANDBOX_ATTRS, ScaledBannerFrame } from './SideAdColumns';

interface AdSlotRendererProps {
  slot: AdSlotConfig;
  compact?: boolean;
}

interface AdZoneStackProps {
  zone: AdSlotId;
  legacySlot: AdSlotConfig;
  adUnits: AdUnit[];
  compact?: boolean;
}

function getSafeExternalUrl(raw: string): string | null {
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    // ignore invalid URL
  }
  return null;
}

interface AutoResizeAdFrameProps {
  title: string;
  htmlBody: string;
  autoHeight: boolean;
  initialHeightPx: number;
  compact?: boolean;
  label?: string;
}

function resolveStaticAdFile(rawHtml: string): string | null {
  if (rawHtml.includes('590b24ea25ea7f337ebb07ba7a7de62a')) {
    return '/ads/top-728x90.html';
  }
  if (
    rawHtml.includes('6f167723b36378d022c6550ce9308f2a') ||
    rawHtml.includes('19d23f8a8f22e8e746968e48e130aa3f')
  ) {
    return '/ads/top-320x50.html';
  }
  if (rawHtml.includes('adebe2166ef093bec2b6c2fb2e4133e9')) {
    return '/ads/incontent-300x250.html';
  }
  if (rawHtml.includes('26bee2e3f705270ec250bfa510cb6add')) {
    return '/ads/left-160x600.html';
  }
  return null;
}

function isOversizedDesktopBanner(
  rawHtml: string,
  staticPath: string | null,
  initialHeightPx: number
): boolean {
  if (staticPath === '/ads/top-728x90.html' || staticPath === '/ads/left-160x600.html') {
    return true;
  }
  if (initialHeightPx >= 400) return true;
  if (/\b['"]?width['"]?\s*:\s*(728|468)\b/i.test(rawHtml)) return true;
  if (/\b['"]?height['"]?\s*:\s*600\b/i.test(rawHtml)) return true;
  return false;
}

const STATIC_DIMS: Record<string, { width: number; height: number }> = {
  '/ads/top-728x90.html': { width: 728, height: 90 },
  '/ads/top-320x50.html': { width: 320, height: 50 },
  '/ads/incontent-300x250.html': { width: 300, height: 250 },
  '/ads/left-160x600.html': { width: 160, height: 600 },
  '/ads/right-160x600.html': { width: 160, height: 600 },
};

const AutoResizeAdFrame: React.FC<AutoResizeAdFrameProps> = ({
  title,
  htmlBody,
  autoHeight,
  initialHeightPx,
  compact = false,
  label = 'Sponsored',
}) => {
  const frameId = useId();
  const isDesktop = useMediaQuery('(min-width: 768px)', false);
  const maxAllowedH = compact
    ? Math.min(100, Math.max(50, initialHeightPx || 90))
    : Math.min(600, Math.max(90, initialHeightPx || 250));
  const reservedStartH = compact
    ? Math.min(90, maxAllowedH)
    : Math.min(maxAllowedH, Math.max(50, initialHeightPx || 250));

  const staticPath = resolveStaticAdFile(htmlBody);
  const hideOversizedOnMobile =
    !isDesktop && isOversizedDesktopBanner(htmlBody, staticPath, initialHeightPx);

  const [measuredHeight, setMeasuredHeight] = useState<number>(reservedStartH);
  const [blobUrl, setBlobUrl] = useState<string>('');

  useEffect(() => {
    setMeasuredHeight(reservedStartH);
  }, [reservedStartH, htmlBody]);

  useEffect(() => {
    if (hideOversizedOnMobile || staticPath) {
      setBlobUrl('');
      return;
    }

    const sanitizedHtml = htmlBody.replace(/<meta[^>]+http-equiv=["']?refresh["']?[^>]*>/gi, '');
    const resizerScript = `<script>(function(){
      var fid = ${JSON.stringify(frameId)};
      function measureRoot(){
        try {
          var root = document.getElementById('kf-ad-root');
          if (!root) return 0;
          var rootRect = root.getBoundingClientRect();
          var maxH = 0;
          var children = root.querySelectorAll('*');
          for (var i = 0; i < children.length; i++) {
            var el = children[i];
            var tag = el.tagName;
            if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'LINK') continue;
            var r = el.getBoundingClientRect();
            if (r.height > 0 && r.width > 0) {
              var relBottom = r.bottom - rootRect.top;
              if (relBottom > maxH) maxH = relBottom;
            }
          }
          if (maxH <= 0 && rootRect.height > 0) maxH = rootRect.height;
          return Math.ceil(maxH);
        } catch (e) { return 0; }
      }
      function report(){
        var h = measureRoot();
        if (h > 4) {
          try {
            window.parent.postMessage({ type: 'kitflow-ad-resize', frameId: fid, height: h }, '*');
          } catch (e) {}
        }
      }
      window.addEventListener('load', report);
      if (typeof ResizeObserver !== 'undefined') {
        var ro = new ResizeObserver(report);
        var rEl = document.getElementById('kf-ad-root');
        if (rEl) ro.observe(rEl);
      }
      if (typeof MutationObserver !== 'undefined') {
        new MutationObserver(report).observe(document.body, { childList: true, subtree: true, attributes: true });
      }
      var ticks = 0;
      var iv = setInterval(function(){ report(); if (++ticks > 20) clearInterval(iv); }, 350);
      setTimeout(report, 150);
    })();</script>`;

    const docHtml = `<!doctype html><html><head><meta charset="utf-8" /><base target="_blank" rel="noopener noreferrer" /><style>html,body{margin:0;padding:0;width:100%;height:auto!important;min-height:0!important;overflow:hidden!important;background:transparent;}#kf-ad-root{width:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;overflow:hidden;}#kf-ad-root>*{margin-left:auto;margin-right:auto;max-width:100%!important;}</style></head><body><div id="kf-ad-root">${sanitizedHtml}</div>${resizerScript}</body></html>`;
    const blob = new Blob([docHtml], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    setBlobUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [frameId, hideOversizedOnMobile, htmlBody, staticPath]);

  useEffect(() => {
    if (hideOversizedOnMobile) return;
    const onMessage = (ev: MessageEvent) => {
      if (
        ev.data &&
        typeof ev.data === 'object' &&
        ev.data.type === 'kitflow-ad-resize' &&
        ev.data.frameId === frameId &&
        typeof ev.data.height === 'number'
      ) {
        const rawH = Math.ceil(ev.data.height);
        if (rawH > 4 && (autoHeight || compact)) {
          const clamped = Math.max(48, Math.min(maxAllowedH, rawH));
          setMeasuredHeight(clamped);
        }
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [autoHeight, compact, frameId, hideOversizedOnMobile, maxAllowedH]);

  // Do not mount or load 728px-wide or 600px-tall desktop banners on mobile viewports
  if (hideOversizedOnMobile) {
    return null;
  }

  const staticDims = staticPath ? STATIC_DIMS[staticPath] : undefined;
  const frameSrc = staticPath || blobUrl;
  const activeHeight = autoHeight || compact ? measuredHeight : reservedStartH;

  if (!frameSrc) {
    return null;
  }

  return (
    <div className="relative z-10 w-full overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/70 px-3 py-1 dark:border-slate-800 dark:bg-slate-950/60">
        <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase dark:text-slate-500">
          {label}
        </span>
      </div>
      <div className={`flex w-full justify-center overflow-hidden ${compact ? 'px-1 py-1 sm:px-2' : 'p-1.5 sm:p-2'}`}>
        {staticPath && staticDims ? (
          <ScaledBannerFrame
            src={staticPath}
            title={title}
            width={staticDims.width}
            height={staticDims.height}
          />
        ) : (
          <iframe
            title={title}
            sandbox={AD_SANDBOX_ATTRS}
            scrolling="no"
            src={frameSrc}
            style={{ height: `${activeHeight}px`, maxHeight: `${maxAllowedH}px` }}
            className="block w-full overflow-hidden border-0 transition-[height] duration-150"
          />
        )}
      </div>
    </div>
  );
};

export const AdSlotRenderer: React.FC<AdSlotRendererProps> = ({
  slot,
  compact = false,
}) => {
  if (slot.mode === 'off') {
    return null;
  }

  const resolvedHeight = compact
    ? Math.min(100, Math.max(50, slot.frameHeightPx || 90))
    : Math.min(600, Math.max(50, slot.frameHeightPx || 250));

  if (slot.mode === 'adsterra') {
    if (slot.customHtml.trim()) {
      return (
        <AutoResizeAdFrame
          title={`Adsterra ${slot.name}`}
          htmlBody={slot.customHtml}
          autoHeight
          initialHeightPx={resolvedHeight}
          compact={compact}
          label="Sponsored"
        />
      );
    }

    const directHref = getSafeExternalUrl(slot.sponsorTargetUrl);
    if (!directHref) return null;

    return (
      <div className="relative z-10 overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-100 bg-slate-50/70 px-3 py-1 text-[10px] font-semibold tracking-wider text-slate-400 uppercase dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-500">
          Sponsored
        </div>
        <div className={`flex flex-col gap-3 px-4 sm:flex-row sm:items-center sm:justify-between ${compact ? 'py-2.5' : 'py-3.5'}`}>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
              {slot.sponsorTitle || 'Recommended Partner Offer'}
            </p>
            {slot.sponsorSubtitle && (
              <p className="line-clamp-1 text-xs text-slate-600 dark:text-slate-400">
                {slot.sponsorSubtitle}
              </p>
            )}
          </div>
          <a
            href={directHref}
            target="_blank"
            rel="noopener noreferrer sponsored"
            className="inline-flex min-h-[38px] shrink-0 items-center justify-center gap-1.5 rounded-lg bg-blue-700 px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap dark:bg-blue-600 dark:hover:bg-blue-500"
          >
            <span>{slot.sponsorCta || 'Continue'}</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>
    );
  }

  if (slot.mode === 'adsense') {
    const client = slot.adsenseClient.replace(/[^a-zA-Z0-9-]/g, '');
    const slotId = slot.adsenseSlot.replace(/[^0-9]/g, '');
    if (!client || !slotId) return null;

    const adHtml = `<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${client}" crossorigin="anonymous"></script><ins class="adsbygoogle" style="display:block;width:100%" data-ad-client="${client}" data-ad-slot="${slotId}" data-ad-format="auto" data-full-width-responsive="true"></ins><script>(adsbygoogle = window.adsbygoogle || []).push({});</script>`;

    return (
      <AutoResizeAdFrame
        title={`AdSense ${slot.name}`}
        htmlBody={adHtml}
        autoHeight
        initialHeightPx={resolvedHeight}
        compact={compact}
        label="Advertisement"
      />
    );
  }

  if (slot.mode === 'custom') {
    if (!slot.customHtml.trim()) return null;
    return (
      <AutoResizeAdFrame
        title={`Sponsored ${slot.name}`}
        htmlBody={slot.customHtml}
        autoHeight
        initialHeightPx={resolvedHeight}
        compact={compact}
        label="Sponsored"
      />
    );
  }

  // Direct Sponsor Banner Mode
  const safeHref = getSafeExternalUrl(slot.sponsorTargetUrl);
  if (!safeHref || !slot.sponsorTitle.trim()) return null;

  return (
    <div className="relative z-10 overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <div className="border-b border-slate-100 bg-slate-50/70 px-3 py-1 text-[10px] font-semibold tracking-wider text-slate-400 uppercase dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-500">
        Sponsored
      </div>
      <div className={`flex flex-col gap-3 px-4 sm:flex-row sm:items-center sm:justify-between ${compact ? 'py-2.5' : 'py-3.5'}`}>
        <div className="flex min-w-0 items-center gap-3.5">
          <div className="relative h-12 w-20 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-100 sm:h-14 sm:w-24 dark:border-slate-700 dark:bg-slate-800">
            {slot.sponsorImageUrl ? (
              <img
                src={slot.sponsorImageUrl}
                alt={slot.sponsorTitle}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-slate-400">
                <Megaphone className="h-5 w-5" />
              </div>
            )}
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
              {slot.sponsorTitle}
            </p>
            <p className="line-clamp-1 text-xs text-slate-600 dark:text-slate-400">
              {slot.sponsorSubtitle}
            </p>
          </div>
        </div>
        <a
          href={safeHref}
          target="_blank"
          rel="noopener noreferrer sponsored"
          className="inline-flex min-h-[38px] shrink-0 items-center justify-center gap-1.5 rounded-lg bg-blue-700 px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap dark:bg-blue-600 dark:hover:bg-blue-500"
        >
          <span>{slot.sponsorCta || 'Learn More'}</span>
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </div>
    </div>
  );
};

const AdUnitCard: React.FC<{ unit: AdUnit; compact?: boolean }> = ({
  unit,
  compact = false,
}) => {
  const isDesktopLg = useMediaQuery('(min-width: 1024px)', false);

  // Global overlay / popunder / social bar scripts are blocked to protect site navigation
  if (
    unit.adType === 'adsterra_social_bar' ||
    unit.adType === 'adsterra_popunder' ||
    unit.placement === 'global_overlay'
  ) {
    return null;
  }

  // Conditionally omit mismatched device targets in JS so hidden iframes never load
  if (unit.deviceTarget === 'desktop' && !isDesktopLg) return null;
  if (unit.deviceTarget === 'mobile' && isDesktopLg) return null;

  const resolvedHeight = compact
    ? Math.min(100, Math.max(50, unit.heightPx || 90))
    : Math.min(600, Math.max(50, unit.heightPx || 250));

  if (
    unit.adType === 'adsterra_banner' ||
    unit.adType === 'adsterra_native' ||
    unit.adType === 'custom_html'
  ) {
    if (!unit.code.trim()) return null;
    return (
      <AutoResizeAdFrame
        title={unit.name}
        htmlBody={unit.code}
        autoHeight={unit.autoHeight}
        initialHeightPx={resolvedHeight}
        compact={compact}
        label="Sponsored"
      />
    );
  }

  if (unit.adType === 'adsense') {
    const client = unit.adsenseClient.replace(/[^a-zA-Z0-9-]/g, '');
    const slotId = unit.adsenseSlot.replace(/[^0-9]/g, '');
    if (!client || !slotId) return null;
    const adHtml = `<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${client}" crossorigin="anonymous"></script><ins class="adsbygoogle" style="display:block;width:100%" data-ad-client="${client}" data-ad-slot="${slotId}" data-ad-format="auto" data-full-width-responsive="true"></ins><script>(adsbygoogle = window.adsbygoogle || []).push({});</script>`;

    return (
      <AutoResizeAdFrame
        title={unit.name}
        htmlBody={adHtml}
        autoHeight={unit.autoHeight}
        initialHeightPx={resolvedHeight}
        compact={compact}
        label="Advertisement"
      />
    );
  }

  // Adsterra Direct Link OR Direct Sponsor Banner
  const safeHref = getSafeExternalUrl(unit.targetUrl);
  if (!safeHref) return null;

  return (
    <div className="relative z-10 overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <div className="border-b border-slate-100 bg-slate-50/70 px-3 py-1 text-[10px] font-semibold tracking-wider text-slate-400 uppercase dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-500">
        Sponsored
      </div>
      <div className={`flex flex-col gap-2 px-3 sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:px-4 ${compact ? 'py-2' : 'py-2.5 sm:py-3.5'}`}>
        <div className="flex min-w-0 items-center gap-3">
          {unit.imageUrl && (
            <div className="relative h-11 w-16 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-100 sm:h-14 sm:w-24 dark:border-slate-700 dark:bg-slate-800">
              <img
                src={unit.imageUrl}
                alt={unit.title || unit.name}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </div>
          )}
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
              {unit.title || unit.name}
            </p>
            {unit.subtitle && (
              <p className="line-clamp-1 text-xs text-slate-600 dark:text-slate-400">
                {unit.subtitle}
              </p>
            )}
          </div>
        </div>
        <a
          href={safeHref}
          target="_blank"
          rel="noopener noreferrer sponsored"
          className="inline-flex min-h-[36px] shrink-0 items-center justify-center gap-1.5 rounded-lg bg-blue-700 px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap dark:bg-blue-600 dark:hover:bg-blue-500"
        >
          <span>{unit.ctaText || 'Visit Offer'}</span>
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </div>
    </div>
  );
};

export const AdZoneStack: React.FC<AdZoneStackProps> = ({
  zone,
  legacySlot,
  adUnits,
  compact = false,
}) => {
  const zoneUnits = adUnits.filter(
    (u) =>
      u.enabled &&
      u.placement === zone &&
      u.adType !== 'adsterra_social_bar' &&
      u.adType !== 'adsterra_popunder'
  );

  const hasLegacy = legacySlot.mode !== 'off';
  if (!hasLegacy && zoneUnits.length === 0) return null;

  return (
    <div className="space-y-2.5">
      {hasLegacy && <AdSlotRenderer slot={legacySlot} compact={compact} />}
      {zoneUnits.map((unit) => (
        <AdUnitCard key={unit.id} unit={unit} compact={compact} />
      ))}
    </div>
  );
};
