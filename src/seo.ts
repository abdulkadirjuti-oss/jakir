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
    titleEn: 'Photo Compressor & Passport Size Resizer | KitFlow',
    titleBn: 'ছবি সাইজ ও পাসপোর্ট ফটো কম্প্রেসর (KB) | KitFlow',
    descriptionEn:
      'Compress JPG, PNG, and WebP photos to exact KB targets, resize 300x300 or passport dimensions, rotate, and apply filters privately in your browser.',
    descriptionBn:
      'চাকরি বা পাসপোর্টের জন্য নির্দিষ্ট KB সাইজে ছবি কম্প্রেস করুন, 300x300 বা 413x531 মাপ ঠিক করুন এবং JPG/PNG/WebP রূপান্তর করুন সম্পূর্ণ ফ্রিতে।',
    keywords:
      'photo compressor kb, passport photo resizer, 300x300 photo resize, 300x80 signature resize, jpg png webp converter, KitFlow',
  },
  video: {
    titleEn: 'Video Frame Capture & WAV Audio Extractor | KitFlow',
    titleBn: 'ভিডিও থেকে ছবি ও WAV অডিও এক্সট্র্যাক্টর | KitFlow',
    descriptionEn:
      'Capture crisp 0.1s HD video frames and extract or trim clean WAV audio directly from local MP4 and WebM videos without uploading.',
    descriptionBn:
      'যেকোনো ভিডিও থেকে ০.১ সেকেন্ডের নির্ভুল HD ছবি ক্যাপচার করুন এবং সরাসরি ব্রাউজার থেকেই WAV অডিও আলাদা করে সেভ করুন।',
    keywords:
      'video frame capture, extract audio from video, mp4 to wav online, video snapshot tool, KitFlow',
  },
  'yt-thumb': {
    titleEn: 'YouTube HD Thumbnail Downloader (JPG/PNG) | KitFlow',
    titleBn: 'YouTube HD থাম্বনেইল ডাউনলোডার | KitFlow',
    descriptionEn:
      'Download YouTube and Shorts thumbnails in 4 HD resolutions and convert them cleanly to JPG, PNG, or WebP in one click.',
    descriptionBn:
      'যেকোনো YouTube ভিডিও বা Shorts লিংক থেকে ৪টি HD রেজোলিউশনে থাম্বনেইল ছবি JPG, PNG বা WebP ফরম্যাটে ডাউনলোড করুন।',
    keywords:
      'youtube thumbnail downloader, yt hd cover saver, youtube shorts thumbnail download, KitFlow',
  },
  pdf: {
    titleEn: 'PDF Studio: Merge, Split, Image to PDF | KitFlow',
    titleBn: 'PDF স্টুডিও: মার্জ, স্প্লিট ও ছবি থেকে PDF | KitFlow',
    descriptionEn:
      'Convert JPG/PNG images to A4 PDF, merge multiple PDFs, extract page ranges, rotate pages, and add custom watermarks 100% locally.',
    descriptionBn:
      'একাধিক ছবি থেকে A4 PDF বানান, PDF মার্জ বা আলাদা (Split) করুন, পেজ রোটেট ও ওয়াটারমার্ক যুক্ত করুন কোনো ফাইল আপলোড ছাড়াই।',
    keywords:
      'image to pdf, merge pdf free, split pdf pages, rotate pdf, watermark pdf online, KitFlow',
  },
  invoice: {
    titleEn: 'Free A4 Invoice & Cash Memo Maker PDF | KitFlow',
    titleBn: 'ফ্রি A4 ইনভয়েস ও ক্যাশ মেমো মেকার PDF | KitFlow',
    descriptionEn:
      'Create clean A4 PDF or PNG invoices and cash memos with tax, discount, PAID stamp, and saved business details—no signup required.',
    descriptionBn:
      'দোকান বা ফ্রিল্যান্সিং কাজের জন্য ট্যাক্স, ডিসকাউন্ট ও PAID স্ট্যাম্পসহ প্রফেশনাল A4 PDF এবং PNG ইনভয়েস বা ক্যাশ মেমো তৈরি করুন।',
    keywords:
      'free invoice generator pdf, cash memo maker, receipt generator a4, bdt invoice maker, KitFlow',
  },
  qr: {
    titleEn: 'QR Code Studio: Wi-Fi, WhatsApp & vCard | KitFlow',
    titleBn: 'QR কোড জেনারেটর: Wi-Fi, WhatsApp ও লিংক | KitFlow',
    descriptionEn:
      'Generate custom captioned QR codes for links, Wi-Fi login, WhatsApp chat, and vCard contacts and download crisp PNG or SVG files.',
    descriptionBn:
      'ওয়েবসাইট লিংক, Wi-Fi পাসওয়ার্ড, WhatsApp ও vCard কন্টাক্টের জন্য ক্যাপশনসহ হাই-কোয়ালিটি PNG/SVG QR কোড তৈরি করুন।',
    keywords:
      'qr code generator, wifi qr code maker, whatsapp qr generator, vcard qr svg png, KitFlow',
  },
  'age-calculator': {
    titleEn: 'Chronological Age, Job Limit & Milestone Calculator | KitFlow',
    titleBn: 'প্রফেশনাল বয়স ক্যালকুলেটর (চাকরি ও জন্মদিন) | KitFlow',
    descriptionEn:
      'Calculate exact age in years, months, days, and live seconds, verify govt job age limits, track life milestones, and compare two ages.',
    descriptionBn:
      'বছর, মাস, দিন ও সেকেন্ড পর্যন্ত নিখুঁত বয়স হিসাব করুন, সরকারি/BCS চাকরির বয়সসীমা যাচাই ও পরবর্তী জন্মদিন দেখুন।',
    keywords:
      'age calculator, chronological age, job age limit calculator, bcs age check, birthday countdown, age difference, KitFlow',
  },
  calculators: {
    titleEn: 'Loan EMI, BMI/BMR & VAT Discount Calculator | KitFlow',
    titleBn: 'লোন EMI, BMI/স্বাস্থ্য ও ছাড় ক্যালকুলেটর | KitFlow',
    descriptionEn:
      'Calculate monthly loan EMI amortization, BMI/BMR health metrics, and VAT or percentage discounts instantly in your browser.',
    descriptionBn:
      'ব্যাংকের মাসিক কিস্তি (EMI), BMI/ক্যালরি এবং ভ্যাট বা ডিসকাউন্ট হিসাব করুন মুহূর্তেই।',
    keywords:
      'emi loan calculator, bmi bmr calculator, vat discount calculator, amortization schedule, KitFlow',
  },
  text: {
    titleEn: 'Word Counter, Find & Replace & Text Cleaner | KitFlow',
    titleBn: 'ওয়ার্ড কাউন্টার, Find & Replace ও টেক্সট স্টুডিও | KitFlow',
    descriptionEn:
      'Count words, characters, and reading time, run Find & Replace, clean duplicate lines, convert letter case, and generate URL slugs.',
    descriptionBn:
      'লেখার শব্দ ও অক্ষর গণনা করুন, Find & Replace চালান, ডুপ্লিকেট লাইন মুছুন এবং URL slug বা কেস পরিবর্তন করুন।',
    keywords:
      'word counter online, character count, find and replace text, slugify generator, text formatter, KitFlow',
  },
  password: {
    titleEn: 'Strong Password, Passphrase & PIN Generator | KitFlow',
    titleBn: 'শক্তিশালী পাসওয়ার্ড, ফ্রেজ ও PIN জেনারেটর | KitFlow',
    descriptionEn:
      'Generate cryptographically random passwords, memorable passphrases, and secure numeric PINs with instant crack-time strength estimation.',
    descriptionBn:
      'সুরক্ষিত ক্রিপ্টোগ্রাফিক পাসওয়ার্ড, মনে রাখার মতো পাসফ্রেজ এবং র‍্যান্ডম PIN তৈরি করুন শক্তিমত্তার হিসাবসহ।',
    keywords:
      'strong password generator, passphrase generator, random pin generator, crypto password tool, KitFlow',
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
