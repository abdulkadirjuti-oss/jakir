export type PlatformId = 'youtube' | 'instagram' | 'pinterest' | 'facebook' | 'universal';
export type Language = 'en' | 'bn';

export interface MediaFormatOption {
  id: string;
  label: string;
  quality: string;
  ext: string;
  type: 'video' | 'audio' | 'image';
  hasAudio: boolean;
  needsMux: boolean;
  transcodeTo?: 'mp3';
  sizeBytes?: number;
  fps?: number;
  width?: number;
  height?: number;
  bitrate?: number;
}

export interface MediaThumbnailOption {
  index: number;
  label: string;
  width?: number;
  height?: number;
  ext: string;
  previewUrl: string;
  downloadUrl: string;
}

export interface ExtractedMediaResult {
  sessionId: string;
  platform: PlatformId;
  sourceUrl: string;
  title: string;
  author: string;
  durationSec?: number;
  viewCount?: string;
  streamNotice?: string;
  formats: MediaFormatOption[];
  thumbnails: MediaThumbnailOption[];
}

export interface DownloadHistoryItem {
  id: string;
  platform: PlatformId;
  title: string;
  sourceUrl: string;
  extractedAt: number;
}

export type AdSlotMode = 'adsterra' | 'sponsor' | 'adsense' | 'custom' | 'off';

export type AdSlotId =
  | 'top_leaderboard'
  | 'tool_top_banner'
  | 'sidebar_skyscraper'
  | 'in_feed_native'
  | 'pre_download_modal'
  | 'footer_rectangle';

export interface AdSlotConfig {
  id: AdSlotId;
  name: string;
  dimensions: string;
  mode: AdSlotMode;
  frameHeightPx: number;
  sponsorTitle: string;
  sponsorSubtitle: string;
  sponsorCta: string;
  sponsorTargetUrl: string;
  sponsorImageUrl: string;
  adsenseClient: string;
  adsenseSlot: string;
  customHtml: string;
}

export interface MonetizationSettings {
  slots: Record<AdSlotId, AdSlotConfig>;
  preDownloadCountdownSec: number;
  socialBarEnabled: boolean;
  socialBarCode: string;
  popunderEnabled: boolean;
  popunderCode: string;
}
