import React, { useEffect } from 'react';
import type { AdUnit, MonetizationSettings } from '../types';

interface GlobalAdScriptsProps {
  monetization: MonetizationSettings;
  adUnits: AdUnit[];
}

/**
 * Global sitewide popunder, social-bar, and overlay script injection is intentionally disabled
 * so external ad scripts can never intercept clicks on KitFlow controls, navigation, or tools.
 * Any previously mounted global ad script nodes are cleaned up on mount.
 */
export const GlobalAdScripts: React.FC<GlobalAdScriptsProps> = () => {
  useEffect(() => {
    const staleSelectors = [
      'script[data-kitflow-socialbar]',
      'script[data-kitflow-popunder]',
      'script[data-kitflow-unit]',
    ];
    for (const sel of staleSelectors) {
      document.querySelectorAll(sel).forEach((el) => el.remove());
    }
  }, []);

  return null;
};
