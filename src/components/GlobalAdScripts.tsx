import React, { useEffect, useMemo } from 'react';
import type { AdUnit, MonetizationSettings } from '../types';

interface GlobalAdScriptsProps {
  monetization: MonetizationSettings;
  adUnits: AdUnit[];
}

function mountScriptSnippet(snippet: string, markerAttr: string): HTMLElement[] {
  const appended: HTMLElement[] = [];
  if (!snippet.trim()) return appended;

  const doc = new DOMParser().parseFromString(snippet, 'text/html');
  const scriptNodes = Array.from(doc.querySelectorAll('script'));

  for (const sourceScript of scriptNodes) {
    const el = document.createElement('script');
    el.setAttribute(markerAttr, 'true');
    for (const attr of Array.from(sourceScript.attributes)) {
      el.setAttribute(attr.name, attr.value);
    }
    if (sourceScript.textContent) {
      el.textContent = sourceScript.textContent;
    }
    document.body.appendChild(el);
    appended.push(el);
  }

  return appended;
}

export const GlobalAdScripts: React.FC<GlobalAdScriptsProps> = ({
  monetization,
  adUnits,
}) => {
  useEffect(() => {
    if (!monetization.socialBarEnabled || !monetization.socialBarCode.trim()) return;
    const nodes = mountScriptSnippet(monetization.socialBarCode, 'data-kitflow-socialbar');
    return () => {
      nodes.forEach((n) => n.remove());
    };
  }, [monetization.socialBarEnabled, monetization.socialBarCode]);

  useEffect(() => {
    if (!monetization.popunderEnabled || !monetization.popunderCode.trim()) return;
    const nodes = mountScriptSnippet(monetization.popunderCode, 'data-kitflow-popunder');
    return () => {
      nodes.forEach((n) => n.remove());
    };
  }, [monetization.popunderEnabled, monetization.popunderCode]);

  const globalOverlayKey = useMemo(
    () =>
      adUnits
        .filter(
          (u) =>
            u.enabled &&
            u.code.trim().length > 0 &&
            (u.adType === 'adsterra_social_bar' ||
              u.adType === 'adsterra_popunder' ||
              u.placement === 'global_overlay')
        )
        .map((u) => `${u.id}:${u.code}`)
        .join('||'),
    [adUnits]
  );

  useEffect(() => {
    if (!globalOverlayKey) return;
    const activeGlobalUnits = adUnits.filter(
      (u) =>
        u.enabled &&
        u.code.trim().length > 0 &&
        (u.adType === 'adsterra_social_bar' ||
          u.adType === 'adsterra_popunder' ||
          u.placement === 'global_overlay')
    );

    const mountedAll: HTMLElement[] = [];
    for (const unit of activeGlobalUnits) {
      mountedAll.push(...mountScriptSnippet(unit.code, `data-kitflow-unit-${unit.id}`));
    }
    return () => {
      mountedAll.forEach((n) => n.remove());
    };
  }, [globalOverlayKey]);

  return null;
};
