import type { MonetizationSettings } from './types';

export const DEFAULT_MONETIZATION: MonetizationSettings = {
  preDownloadCountdownSec: 5,
  socialBarEnabled: false,
  socialBarCode: '',
  popunderEnabled: false,
  popunderCode: '',
  slots: {
    top_leaderboard: {
      id: 'top_leaderboard',
      name: '1. Top Leaderboard Banner',
      dimensions: '728×90 Desktop · 320×50 Mobile',
      mode: 'off',
      frameHeightPx: 90,
      sponsorTitle: 'Fast Cloud Backup for Creators',
      sponsorSubtitle: 'Keep your photos, invoices, and PDFs synced safely across devices.',
      sponsorCta: 'Try Free',
      sponsorTargetUrl: 'https://asiafilm.org/4/296b8abc121d3150c38de41e5bea7b25',
      sponsorImageUrl: '/src/assets/images/sponsor_ad_creative_1796692064592.jpg',
      adsenseClient: '',
      adsenseSlot: '',
      customHtml: '',
    },
    tool_top_banner: {
      id: 'tool_top_banner',
      name: '2. Above Tool Content Banner',
      dimensions: '468×60 or 728×90 Banner',
      mode: 'off',
      frameHeightPx: 90,
      sponsorTitle: 'High-Speed Cloud Hosting',
      sponsorSubtitle: 'Launch fast websites and tools with global CDN caching.',
      sponsorCta: 'Get Offer',
      sponsorTargetUrl: 'https://asiafilm.org/4/296b8abc121d3150c38de41e5bea7b25',
      sponsorImageUrl: '/src/assets/images/sponsor_ad_creative_1796692064592.jpg',
      adsenseClient: '',
      adsenseSlot: '',
      customHtml: '',
    },
    sidebar_skyscraper: {
      id: 'sidebar_skyscraper',
      name: '3. Sidebar Banner / Skyscraper',
      dimensions: '300×250 or 160×600 Desktop Sidebar',
      mode: 'off',
      frameHeightPx: 250,
      sponsorTitle: 'All-in-One Design Toolkit',
      sponsorSubtitle: 'Templates and brand kits for shops and creators.',
      sponsorCta: 'Explore',
      sponsorTargetUrl: 'https://asiafilm.org/4/296b8abc121d3150c38de41e5bea7b25',
      sponsorImageUrl: '/src/assets/images/sponsor_ad_creative_1796692064592.jpg',
      adsenseClient: '',
      adsenseSlot: '',
      customHtml: '',
    },
    in_feed_native: {
      id: 'in_feed_native',
      name: '4. Below Tool Native Banner',
      dimensions: 'Adsterra Native Banner · Responsive',
      mode: 'off',
      frameHeightPx: 220,
      sponsorTitle: 'Pro Media & PDF Suite',
      sponsorSubtitle: 'Speed up daily photo resizing, PDF workflows, and invoicing.',
      sponsorCta: 'Learn More',
      sponsorTargetUrl: 'https://asiafilm.org/4/296b8abc121d3150c38de41e5bea7b25',
      sponsorImageUrl: '/src/assets/images/sponsor_ad_creative_1796692064592.jpg',
      adsenseClient: '',
      adsenseSlot: '',
      customHtml: '',
    },
    pre_download_modal: {
      id: 'pre_download_modal',
      name: '5. Pre-Download Modal (300×250 / Direct Link)',
      dimensions: '300×250 Banner + Timer',
      mode: 'adsterra',
      frameHeightPx: 250,
      sponsorTitle: 'Featured Partner Offer',
      sponsorSubtitle: 'Your processed file is ready—check out today’s partner deal.',
      sponsorCta: 'Visit Offer',
      sponsorTargetUrl: 'https://asiafilm.org/4/296b8abc121d3150c38de41e5bea7b25',
      sponsorImageUrl: '/src/assets/images/sponsor_ad_creative_1796692064592.jpg',
      adsenseClient: '',
      adsenseSlot: '',
      customHtml: `<script>
  atOptions = {
    'key' : 'adebe2166ef093bec2b6c2fb2e4133e9',
    'format' : 'iframe',
    'height' : 250,
    'width' : 300,
    'params' : {}
  };
</script>
<script data-cfasync="false" src="https://bicea.org/22/adebe2166ef093bec2b6c2fb2e4133e9"></script>`,
    },
    footer_rectangle: {
      id: 'footer_rectangle',
      name: '6. Bottom Footer Banner',
      dimensions: '300×250 or 728×90 Responsive',
      mode: 'off',
      frameHeightPx: 250,
      sponsorTitle: 'High-Speed Privacy VPN',
      sponsorSubtitle: 'Browse securely on public Wi-Fi and mobile networks.',
      sponsorCta: 'Get Deal',
      sponsorTargetUrl: 'https://asiafilm.org/4/296b8abc121d3150c38de41e5bea7b25',
      sponsorImageUrl: '/src/assets/images/sponsor_ad_creative_1796692064592.jpg',
      adsenseClient: '',
      adsenseSlot: '',
      customHtml: '',
    },
  },
};

export function mergeWithDefaultMonetization(
  raw?: Partial<MonetizationSettings> | null
): MonetizationSettings {
  if (!raw) return DEFAULT_MONETIZATION;
  return {
    preDownloadCountdownSec:
      typeof raw.preDownloadCountdownSec === 'number'
        ? Math.max(0, Math.min(15, raw.preDownloadCountdownSec))
        : DEFAULT_MONETIZATION.preDownloadCountdownSec,
    socialBarEnabled: false,
    socialBarCode: '',
    popunderEnabled: false,
    popunderCode: '',
    slots: {
      top_leaderboard: { ...DEFAULT_MONETIZATION.slots.top_leaderboard, ...raw.slots?.top_leaderboard },
      tool_top_banner: { ...DEFAULT_MONETIZATION.slots.tool_top_banner, ...raw.slots?.tool_top_banner },
      sidebar_skyscraper: { ...DEFAULT_MONETIZATION.slots.sidebar_skyscraper, ...raw.slots?.sidebar_skyscraper },
      in_feed_native: { ...DEFAULT_MONETIZATION.slots.in_feed_native, ...raw.slots?.in_feed_native },
      pre_download_modal: { ...DEFAULT_MONETIZATION.slots.pre_download_modal, ...raw.slots?.pre_download_modal },
      footer_rectangle: { ...DEFAULT_MONETIZATION.slots.footer_rectangle, ...raw.slots?.footer_rectangle },
    },
  };
}
