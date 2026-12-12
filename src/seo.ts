import type { ActiveToolId } from './components/UtilityWorkspace';
import type { Language } from './types';

export interface ToolSeoEntry {
  titleEn: string;
  titleBn: string;
  descriptionEn: string;
  descriptionBn: string;
  keywords: string;
}

export const TOOL_SEO: Record<ActiveToolId, ToolSeoEntry> = {
  image: {
    titleEn: 'Pro Photo Editor, Passport Studio & A4 Direct Print | KitFlow',
    titleBn: 'প্রো ফটো এডিটর, পাসপোর্ট সাইজ ও A4 সরাসরি প্রিন্ট স্টুডিও | KitFlow',
    descriptionEn:
      'Retouch portraits, apply studio color looks, replace backdrops, crop exact passport sizes, and arrange photos on A4 sheets for direct print or PDF.',
    descriptionBn:
      'ছবি সুন্দর ও কালারিং করুন, পাসপোর্ট ব্যাকগ্রাউন্ড বদলান, সঠিক মাপে ক্রপ করুন এবং A4 পেজে সাজিয়ে সরাসরি প্রিন্ট বা PDF সেভ করুন।',
    keywords:
      'photo editor passport studio, portrait retouch skin smooth, change photo background blue white, a4 passport print sheet, direct print passport photo, KitFlow',
  },
  'live-translate': {
    titleEn: 'Real-Time Speech-to-Speech Live Translator | KitFlow',
    titleBn: 'রিয়েল-টাইম লাইভ ভয়েস থেকে ভয়েস ট্রান্সলেটর | KitFlow',
    descriptionEn:
      'Translate spoken audio in real time across 70+ languages with instant voice output and bilingual live transcription.',
    descriptionBn:
      '৭০টিরও বেশি ভাষায় মাইক্রোফোনে কথা বলে তাৎক্ষণিক ভয়েস অনুবাদ ও লাইভ লিখিত ট্রান্সক্রিপ্ট পান।',
    keywords:
      'live speech translation, real-time voice translator, bengali to english speech translator, gemini live translate, KitFlow',
  },
  'live-voice': {
    titleEn: 'Live AI Voice Conversations & Speaking Coach | KitFlow',
    titleBn: 'লাইভ AI ভয়েস কথোপকথন ও স্পিকিং অ্যাসিস্ট্যান্ট | KitFlow',
    descriptionEn:
      'Talk directly with a real-time conversational voice assistant with natural low-latency audio responses and live transcript history.',
    descriptionBn:
      'সরাসরি মাইক্রোফোনে কথা বলে তাৎক্ষণিক ভয়েস উত্তর, উচ্চারণ অনুশীলন ও লাইভ কথোপকথন করুন।',
    keywords:
      'live voice conversation, ai voice chat realtime, speaking coach, interactive voice assistant, KitFlow',
  },
  video: {
    titleEn: 'Video Frame Burst, Waveform & WAV Mastering | KitFlow',
    titleBn: 'ভিডিও ফ্রেম ক্যাপচার, ওয়েভফর্ম ও WAV অডিও স্টুডিও | KitFlow',
    descriptionEn:
      'Step frame-by-frame (±1f), capture 4-frame bursts, inspect live audio waveforms, and extract trimmed/mastered WAV audio locally.',
    descriptionBn:
      '১ ফ্রেম নিখুঁত স্টেপিং, ৪-ফ্রেম বাস্ট ক্যাপচার, লাইভ অডিও ওয়েভফর্ম দেখে WAV অডিও ট্রিম ও মাস্টারিং করুন।',
    keywords:
      'video frame capture, 4-frame burst snapshot, audio waveform extractor, mp4 to wav mastering, KitFlow',
  },
  'yt-thumb': {
    titleEn: 'YouTube HD Thumbnail Downloader & Focal Crop | KitFlow',
    titleBn: 'YouTube HD থাম্বনেইল ও অটো-রেশিও ক্রপ ডাউনলোডার | KitFlow',
    descriptionEn:
      'Download YouTube and Shorts thumbnails with auto aspect-ratio matching, focal crop anchor, vibrant boost, and player overlay preview.',
    descriptionBn:
      'YouTube ভিডিও ও Shorts লিংক থেকে আসল রেশিও অনুযায়ী HD থাম্বনেইল ক্রপ, কালার বুস্ট ও JPG/PNG/WebP ডাউনলোড করুন।',
    keywords:
      'youtube thumbnail downloader, yt hd cover saver, youtube shorts thumbnail ratio crop, KitFlow',
  },
  pdf: {
    titleEn: 'PDF Studio: Image to PDF, Merge, Split & Organize | KitFlow',
    titleBn: 'PDF স্টুডিও: ছবি থেকে PDF, মার্জ, স্প্লিট ও পেজ অর্গানাইজার | KitFlow',
    descriptionEn:
      'Convert images to A4 or US Letter PDF, merge PDFs, extract page ranges, reorder or delete pages, rotate, and apply tiled watermarks locally.',
    descriptionBn:
      'ছবি থেকে A4/Letter PDF বানান, PDF মার্জ বা স্প্লিট করুন, পেজ সাজান বা মুছুন এবং কাস্টম টাইলড ওয়াটারমার্ক যুক্ত করুন।',
    keywords:
      'image to pdf, merge pdf free, organize pdf pages, split pdf, rotate pdf, watermark pdf online, KitFlow',
  },
  invoice: {
    titleEn: 'Live A4 Invoice & Cash Memo Maker with Logo PDF | KitFlow',
    titleBn: 'লোগো ও লাইভ প্রিভিউসহ ফ্রি A4 ইনভয়েস ও ক্যাশ মেমো PDF | KitFlow',
    descriptionEn:
      'Design printable A4 PDF invoices and cash memos with live preview, custom shop logo, brand accent colors, tax, discount, and PAID stamp.',
    descriptionBn:
      'লাইভ A4 প্রিভিউ, নিজস্ব শপ লোগো, ব্র্যান্ড রঙ ও PAID স্ট্যাম্পসহ দোকান বা ফ্রিল্যান্সিং কাজের জন্য PDF ইনভয়েস ও ক্যাশ মেমো বানান।',
    keywords:
      'free invoice generator pdf, cash memo maker with logo, live preview receipt a4, bdt invoice maker, KitFlow',
  },
  qr: {
    titleEn: 'Pro QR Studio: Templates, Logo, SVG & Sticker Sheet | KitFlow',
    titleBn: 'প্রো QR কোড স্টুডিও: টেমপ্লেট, লোগো ও ৬-আপ স্টিকার শিট | KitFlow',
    descriptionEn:
      'Create custom designer QR codes with preset templates, custom dots, brand logos, Vector SVG, and 6-up printable A4 sticker sheets.',
    descriptionBn:
      'দোকান, Wi-Fi ও WhatsApp-এর জন্য ডিজাইনার টেমপ্লেট, লোগো, ভেক্টর SVG ও ৬-আপ প্রিন্টযোগ্য QR স্টিকার শিট তৈরি করুন।',
    keywords:
      'qr code generator templates, wifi qr code maker, qr sticker sheet print, vcard qr svg png, KitFlow',
  },
  'age-calculator': {
    titleEn: 'Pro Age Calculator: Job Limit, Zodiac & PNG Card | KitFlow',
    titleBn: 'প্রফেশনাল বয়স ক্যালকুলেটর: সরকারি/BCS সীমা, রাশি ও কার্ড | KitFlow',
    descriptionEn:
      'Calculate exact chronological age, live seconds, govt/BCS job eligibility, zodiac sign, leap days lived, and download a PNG summary card.',
    descriptionBn:
      'নিখুঁত বয়স, সরকারি ও BCS চাকরির বয়সসীমা যাচাই, রাশি, অধিবর্ষ হিসাব এবং দুই জনের বয়সের তুলনাসহ PNG কার্ড ডাউনলোড করুন।',
    keywords:
      'age calculator, chronological age, job age limit calculator, bcs age check, zodiac leap days, KitFlow',
  },
  calculators: {
    titleEn: 'Loan EMI + Prepay, DPS/FDR, BMI & Margin Suite | KitFlow',
    titleBn: 'লোন EMI, DPS/FDR সেভিংস, BMI ও প্রফিট মার্জিন ক্যালকুলেটর | KitFlow',
    descriptionEn:
      'Simulate loan EMI with extra prepayments and CSV export, forecast DPS/FDR compound savings, check BMI calorie goals, and calculate profit margins.',
    descriptionBn:
      'অতিরিক্ত কিস্তি (Prepay) ও CSV সহ লোন EMI, ব্যাংক DPS/FDR মুনাফা, BMI ক্যালরি লক্ষ্য এবং ব্যবসার প্রফিট মার্জিন হিসাব করুন।',
    keywords:
      'emi prepay calculator csv, dps fdr compound calculator, bmi calorie goal, profit margin markup vat, KitFlow',
  },
  text: {
    titleEn: 'Word Counter, Text Diff, Keywords & Extractors | KitFlow',
    titleBn: 'ওয়ার্ড কাউন্টার, টেক্সট Diff তুলনা ও কিওয়ার্ড স্টুডিও | KitFlow',
    descriptionEn:
      'Analyze word counts and keyword density, compare drafts side-by-side with Text Diff, undo transforms, and extract emails or URLs cleanly.',
    descriptionBn:
      'শব্দ ও কিওয়ার্ড বিশ্লেষণ, দুটি লেখার Text Diff তুলনা, Undo হিস্ট্রি এবং ইমেইল বা লিংক আলাদা করুন নিমিষেই।',
    keywords:
      'word counter online, text diff compare, keyword density, extract emails urls, text cleaner, KitFlow',
  },
  password: {
    titleEn: 'Password, Passphrase, UUID v4 & Strength Audit | KitFlow',
    titleBn: 'পাসওয়ার্ড, ফ্রেজ, UUID v4/চাবি ও স্ট্রেংথ অডিট | KitFlow',
    descriptionEn:
      'Generate CSPRNG passwords, memorable passphrases, PINs, RFC 4122 UUID v4 / 256-bit API keys, and audit password strength offline.',
    descriptionBn:
      'নিরাপদ পাসওয়ার্ড, পাসফ্রেজ, PIN এবং RFC 4122 UUID v4 ও ২৫৬-বিট কী তৈরি করুন অফলাইন স্ট্রেংথ অডিটসহ।',
    keywords:
      'strong password generator, passphrase generator, uuid v4 hex key generator, password strength checker, KitFlow',
  },
};

export function syncDocumentSeo(toolId: ActiveToolId, lang: Language): void {
  const entry = TOOL_SEO[toolId] || TOOL_SEO.image;
  const title = lang === 'bn' ? entry.titleBn : entry.titleEn;
  const description = lang === 'bn' ? entry.descriptionBn : entry.descriptionEn;

  document.documentElement.lang = lang === 'bn' ? 'bn' : 'en';
  document.title = title;

  const setMeta = (selector: string, content: string) => {
    const el = document.querySelector(selector);
    if (el) el.setAttribute('content', content);
  };

  setMeta('meta[name="description"]', description);
  setMeta('meta[name="keywords"]', entry.keywords);
  setMeta('meta[property="og:title"]', title);
  setMeta('meta[property="og:description"]', description);
  setMeta('meta[name="twitter:title"]', title);
  setMeta('meta[name="twitter:description"]', description);

  const origin = window.location.origin;
  const path = window.location.pathname || '/';
  const canonicalUrl =
    toolId === 'image' ? `${origin}${path}` : `${origin}${path}?tool=${encodeURIComponent(toolId)}`;

  const canonicalEl = document.getElementById('canonical-link');
  if (canonicalEl) canonicalEl.setAttribute('href', canonicalUrl);
  setMeta('meta[property="og:url"]', canonicalUrl);
}
