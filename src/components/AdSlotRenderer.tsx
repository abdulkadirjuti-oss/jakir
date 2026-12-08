import React, { useEffect, useId, useState } from 'react';
import { ExternalLink, Megaphone } from 'lucide-react';
import type { AdSlotConfig, AdSlotId, AdUnit } from '../types';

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
  label?: string;
}

const AutoResizeAdFrame: React.FC<AutoResizeAdFrameProps> = ({
  title,
  htmlBody,
  autoHeight,
  initialHeightPx,
  label = 'Sponsored',
}) => {
  const frameId = useId();
  const minH = Math.max(50, Math.min(1200, initialHeightPx || 90));
  const [measuredHeight, setMeasuredHeight] = useState<number>(minH);

  useEffect(() => {
    setMeasuredHeight(minH);
  }, [minH, htmlBody]);

  useEffect(() => {
    if (!autoHeight) return;
    const onMessage = (ev: MessageEvent) => {
      if (
        ev.data &&
        typeof ev.data === 'object' &&
        ev.data.type === 'kitflow-ad-resize' &&
        ev.data.frameId === frameId &&
        typeof ev.data.height === 'number'
      ) {
        const nextH = Math.max(50, Math.min(1200, Math.ceil(ev.data.height)));
        if (nextH > 0) {
          setMeasuredHeight(nextH);
        }
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [autoHeight, frameId]);

  const resizerScript = autoHeight
    ? `<script>(function(){
        var fid = ${JSON.stringify(frameId)};
        function report(){
          try {
            var root = document.getElementById('kf-ad-root');
            var h = Math.max(
              root ? root.scrollHeight : 0,
              document.body ? document.body.scrollHeight : 0,
              document.documentElement ? document.documentElement.scrollHeight : 0
            );
            if (h > 20) window.parent.postMessage({ type: 'kitflow-ad-resize', frameId: fid, height: h }, '*');
          } catch (e) {}
        }
        window.addEventListener('load', report);
        if (typeof ResizeObserver !== 'undefined') {
          new ResizeObserver(report).observe(document.documentElement);
        }
        if (typeof MutationObserver !== 'undefined') {
          new MutationObserver(report).observe(document.documentElement, { childList: true, subtree: true, attributes: true });
        }
        var ticks = 0;
        var iv = setInterval(function(){ report(); if (++ticks > 16) clearInterval(iv); }, 350);
        setTimeout(report, 80);
      })();</script>`
    : '';

  const srcDoc = `<!doctype html><html><head><base target="_blank" /><style>html,body{margin:0;padding:0;width:100%;background:transparent;}#kf-ad-root{width:100%;display:block;text-align:center;}#kf-ad-root>*{margin-left:auto;margin-right:auto;max-width:100%;}</style></head><body><div id="kf-ad-root">${htmlBody}</div>${resizerScript}</body></html>`;

  return (
    <div className="w-full overflow-hidden rounded-xl border border-slate-200 bg-white p-2.5 dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-1 flex items-center justify-between px-1">
        <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500">{label}</span>
      </div>
      <div className="w-full overflow-x-auto">
        <iframe
          title={title}
          sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-top-navigation-by-user-activation"
          srcDoc={srcDoc}
          style={{ height: `${autoHeight ? measuredHeight : minH}px` }}
          className="block w-full border-0 transition-[height] duration-150"
        />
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

  const resolvedHeight = Math.max(
    50,
    Math.min(1200, slot.frameHeightPx || (compact ? 90 : 250))
  );

  if (slot.mode === 'adsterra') {
    if (slot.customHtml.trim()) {
      return (
        <AutoResizeAdFrame
          title={`Adsterra ${slot.name}`}
          htmlBody={slot.customHtml}
          autoHeight
          initialHeightPx={resolvedHeight}
          label="Sponsored"
        />
      );
    }

    const directHref = getSafeExternalUrl(slot.sponsorTargetUrl);
    if (!directHref) return null;

    return (
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-100 px-4 py-1 text-[11px] text-slate-400 dark:border-slate-800 dark:text-slate-500">
          Sponsored Link
        </div>
        <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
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
            className="inline-flex min-h-[40px] shrink-0 items-center justify-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap dark:bg-blue-600 dark:hover:bg-blue-500"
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
        label="Sponsored"
      />
    );
  }

  // Direct Sponsor Banner Mode
  const safeHref = getSafeExternalUrl(slot.sponsorTargetUrl);
  if (!safeHref || !slot.sponsorTitle.trim()) return null;

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <div className="border-b border-slate-100 px-4 py-1 text-[11px] text-slate-400 dark:border-slate-800 dark:text-slate-500">
        Sponsored
      </div>
      <div className={`flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between ${compact ? 'py-3' : 'py-4'}`}>
        <div className="flex min-w-0 items-center gap-3.5">
          <div className="relative h-14 w-24 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-100 dark:border-slate-700 dark:bg-slate-800">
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
          className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap dark:bg-blue-600 dark:hover:bg-blue-500"
        >
          <span>{slot.sponsorCta || 'Learn More'}</span>
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </div>
    </div>
  );
};

const AdUnitCard: React.FC<{ unit: AdUnit }> = ({ unit }) => {
  const deviceClass =
    unit.deviceTarget === 'desktop'
      ? 'hidden lg:block'
      : unit.deviceTarget === 'mobile'
      ? 'lg:hidden'
      : 'block';

  // Global overlay scripts are mounted via GlobalAdScripts, not inside inline boxes
  if (
    unit.adType === 'adsterra_social_bar' ||
    unit.adType === 'adsterra_popunder' ||
    unit.placement === 'global_overlay'
  ) {
    return null;
  }

  if (
    unit.adType === 'adsterra_banner' ||
    unit.adType === 'adsterra_native' ||
    unit.adType === 'custom_html'
  ) {
    if (!unit.code.trim()) return null;
    return (
      <div className={deviceClass}>
        <AutoResizeAdFrame
          title={unit.name}
          htmlBody={unit.code}
          autoHeight={unit.autoHeight}
          initialHeightPx={unit.heightPx}
          label="Sponsored"
        />
      </div>
    );
  }

  if (unit.adType === 'adsense') {
    const client = unit.adsenseClient.replace(/[^a-zA-Z0-9-]/g, '');
    const slotId = unit.adsenseSlot.replace(/[^0-9]/g, '');
    if (!client || !slotId) return null;
    const adHtml = `<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${client}" crossorigin="anonymous"></script><ins class="adsbygoogle" style="display:block;width:100%" data-ad-client="${client}" data-ad-slot="${slotId}" data-ad-format="auto" data-full-width-responsive="true"></ins><script>(adsbygoogle = window.adsbygoogle || []).push({});</script>`;

    return (
      <div className={deviceClass}>
        <AutoResizeAdFrame
          title={unit.name}
          htmlBody={adHtml}
          autoHeight={unit.autoHeight}
          initialHeightPx={unit.heightPx}
          label="Advertisement"
        />
      </div>
    );
  }

  // Adsterra Direct Link OR Direct Sponsor Banner
  const safeHref = getSafeExternalUrl(unit.targetUrl);
  if (!safeHref) return null;

  return (
    <div className={deviceClass}>
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-100 px-4 py-1 text-[11px] text-slate-400 dark:border-slate-800 dark:text-slate-500">
          {unit.adType === 'adsterra_direct_link' ? 'Sponsored Offer' : 'Sponsored'}
        </div>
        <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-3.5">
            {unit.imageUrl && (
              <div className="relative h-14 w-24 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-100 dark:border-slate-700 dark:bg-slate-800">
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
            className="inline-flex min-h-[40px] shrink-0 items-center justify-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap dark:bg-blue-600 dark:hover:bg-blue-500"
          >
            <span>{unit.ctaText || 'Visit Offer'}</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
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
    <div className="space-y-3">
      {hasLegacy && <AdSlotRenderer slot={legacySlot} compact={compact} />}
      {zoneUnits.map((unit) => (
        <AdUnitCard key={unit.id} unit={unit} />
      ))}
    </div>
  );
};
