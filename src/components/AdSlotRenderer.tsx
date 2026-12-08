import React from 'react';
import { ExternalLink, Megaphone } from 'lucide-react';
import type { AdSlotConfig } from '../types';

interface AdSlotRendererProps {
  slot: AdSlotConfig;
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

export const AdSlotRenderer: React.FC<AdSlotRendererProps> = ({
  slot,
  compact = false,
}) => {
  if (slot.mode === 'off') {
    return null;
  }

  const resolvedHeight = Math.max(
    50,
    Math.min(650, slot.frameHeightPx || (compact ? 90 : 250))
  );

  // Adsterra Mode: Isolated script iframe (prevents atOptions collisions across slots) OR Direct Link Smartlink card
  if (slot.mode === 'adsterra') {
    const hasScript = Boolean(slot.customHtml.trim());
    if (hasScript) {
      const wrappedHtml = `<!doctype html><html><head><base target="_blank" /></head><body style="margin:0;padding:0;display:flex;align-items:center;justify-content:center;min-height:100vh;overflow:hidden;background:transparent;">${slot.customHtml}</body></html>`;
      return (
        <div className="w-full overflow-hidden rounded-xl border border-slate-200 bg-white p-2.5 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-1 flex items-center justify-between px-1">
            <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500">
              Sponsored
            </span>
          </div>
          <iframe
            title={`Adsterra ${slot.name}`}
            sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-top-navigation-by-user-activation"
            srcDoc={wrappedHtml}
            style={{ height: `${resolvedHeight}px` }}
            className="w-full border-0"
          />
        </div>
      );
    }

    // Fallback to Adsterra Direct Link / Smartlink CTA banner when no script code is pasted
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
    if (!client || !slotId) {
      return null;
    }

    const adDoc = `<!doctype html><html><body style="margin:0;display:flex;align-items:center;justify-content:center;background:transparent;font-family:sans-serif;"><script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${client}" crossorigin="anonymous"></script><ins class="adsbygoogle" style="display:block;width:100%;height:100%" data-ad-client="${client}" data-ad-slot="${slotId}" data-ad-format="auto" data-full-width-responsive="true"></ins><script>(adsbygoogle = window.adsbygoogle || []).push({});</script></body></html>`;

    return (
      <div className="w-full rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
        <p className="mb-1 text-[11px] text-slate-400 dark:text-slate-500">Advertisement</p>
        <iframe
          title={`AdSense ${slot.name}`}
          sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox"
          srcDoc={adDoc}
          style={{ height: `${resolvedHeight}px` }}
          className="w-full border-0"
        />
      </div>
    );
  }

  if (slot.mode === 'custom') {
    if (!slot.customHtml.trim()) {
      return null;
    }
    const wrappedHtml = `<!doctype html><html><head><base target="_blank" /></head><body style="margin:0;display:flex;align-items:center;justify-content:center;overflow:hidden;background:transparent;">${slot.customHtml}</body></html>`;
    return (
      <div className="w-full rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
        <p className="mb-1 text-[11px] text-slate-400 dark:text-slate-500">Sponsored</p>
        <iframe
          title={`Sponsored ${slot.name}`}
          sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-top-navigation-by-user-activation"
          srcDoc={wrappedHtml}
          style={{ height: `${resolvedHeight}px` }}
          className="w-full border-0"
        />
      </div>
    );
  }

  // Direct Sponsor Banner Mode
  const safeHref = getSafeExternalUrl(slot.sponsorTargetUrl);
  if (!safeHref || !slot.sponsorTitle.trim()) {
    return null;
  }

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
