import type { Language } from './types';

export interface Dictionary {
  nav: {
    downloader: string;
    platforms: string;
    adStudio: string;
    guide: string;
    cta: string;
  };
  hero: {
    kicker: string;
    headline: string;
    subheadline: string;
    primaryCta: string;
    secondaryCta: string;
    stat1Label: string;
    stat1Value: string;
    stat2Label: string;
    stat2Value: string;
    stat3Label: string;
    stat3Value: string;
  };
  platforms: {
    youtubeTitle: string;
    youtubeDesc: string;
    instagramTitle: string;
    instagramDesc: string;
    pinterestTitle: string;
    pinterestDesc: string;
    facebookTitle: string;
    facebookDesc: string;
  };
  workspace: {
    heading: string;
    subheading: string;
    placeholder: string;
    paste: string;
    clear: string;
    extract: string;
    extracting: string;
    detectedPrefix: string;
    tabVideo: string;
    tabAudio: string;
    tabThumbnails: string;
    downloadBtn: string;
    downloadThumbBtn: string;
    preparingMux: string;
    withAudio: string;
    hdMuxNotice: string;
    noResults: string;
    recentHeading: string;
    clearHistory: string;
    reAnalyze: string;
    emptyStateTitle: string;
    emptyStateDesc: string;
  };
  mobileShowcase: {
    kicker: string;
    title: string;
    desc: string;
    point1: string;
    point2: string;
    point3: string;
  };
  adStudio: {
    kicker: string;
    title: string;
    subtitle: string;
    slotManagerTitle: string;
    calculatorTitle: string;
    dailyVisitors: string;
    downloadsPerVisit: string;
    audienceTier: string;
    tier1: string;
    tierMixed: string;
    tierSouthAsia: string;
    estDaily: string;
    estMonthly: string;
    estYearly: string;
    estBdtMonthly: string;
    countdownLabel: string;
    modeSponsor: string;
    modeAdsense: string;
    modeCustom: string;
    modeOff: string;
    saveConfig: string;
    resetConfig: string;
    savedToast: string;
    adsTxtTitle: string;
    copyAdsTxt: string;
    copied: string;
  };
  guide: {
    kicker: string;
    title: string;
    subtitle: string;
    steps: Array<{ num: string; title: string; summary: string; actionNote: string }>;
  };
  sponsorModal: {
    title: string;
    waitMessage: string;
    readyMessage: string;
    downloadNow: string;
    cancel: string;
  };
  footer: {
    tagline: string;
    privacy: string;
    terms: string;
    dmca: string;
    copyright: string;
  };
}

export const COPY: Record<Language, Dictionary> = {
  en: {
    nav: {
      downloader: 'Tools',
      platforms: 'Features',
      adStudio: 'Mobile & PC',
      guide: 'How It Works',
      cta: 'Open Tools',
    },
    hero: {
      kicker: 'Everyday Browser Utility Suite · 100% Private & Free',
      headline: 'Compress photos, edit PDFs, extract audio, and create QR codes in seconds.',
      subheadline:
        'Everything runs directly inside your browser with zero file uploads or waiting queues. Resize passport and job photos to exact KB limits, merge or split PDFs, extract HD video frames and WAV audio, download YouTube HD thumbnails, and generate Wi-Fi or WhatsApp QR codes.',
      primaryCta: 'Start Using Tools',
      secondaryCta: 'Explore All Tools',
      stat1Label: 'Processing Speed',
      stat1Value: 'Instant · Local',
      stat2Label: 'File Privacy',
      stat2Value: '0 Server Uploads',
      stat3Label: 'Included Utilities',
      stat3Value: 'Photo · PDF · Audio · QR',
    },
    platforms: {
      youtubeTitle: '01. Photo & Passport Studio',
      youtubeDesc:
        'Resize to exact 300×300, 300×80 signature, or 413×531 passport dimensions, convert JPG/PNG/WebP, and compress to exact KB targets.',
      instagramTitle: '02. PDF Merge, Split & Creator',
      instagramDesc:
        'Convert multi-page JPG/PNG scans into A4 PDFs, combine multiple PDF files into one document, or extract custom page ranges.',
      pinterestTitle: '03. Video Frame & Audio Tool',
      pinterestDesc:
        'Scrub any local MP4 or WebM clip to save crisp HD JPG/PNG frames or extract clean WAV audio straight in your browser.',
      facebookTitle: '04. YT Thumbnails & QR Studio',
      facebookDesc:
        'Download 1280×720 YouTube cover thumbnails in JPG, PNG, or WebP and generate scannable Wi-Fi, WhatsApp, and link QR codes.',
    },
    workspace: {
      heading: 'Browser Utility Workspace',
      subheading: 'Pick any tool below. Every action runs locally on your device for instant results.',
      placeholder: 'Select a file or enter input below...',
      paste: 'Paste',
      clear: 'Clear',
      extract: 'Process',
      extracting: 'Processing...',
      detectedPrefix: 'Selected:',
      tabVideo: 'Video',
      tabAudio: 'Audio',
      tabThumbnails: 'Thumbnails',
      downloadBtn: 'Download',
      downloadThumbBtn: 'Save Thumbnail',
      preparingMux: 'Preparing file...',
      withAudio: 'Original Quality',
      hdMuxNotice: 'Processed locally inside your browser.',
      noResults: 'No files ready yet.',
      recentHeading: 'Recent Items',
      clearHistory: 'Clear All',
      reAnalyze: 'Load Again',
      emptyStateTitle: 'Ready to start',
      emptyStateDesc: 'Choose any utility tab above to compress images, edit PDFs, extract audio, or generate QR codes.',
    },
    mobileShowcase: {
      kicker: 'Fast & Private Architecture',
      title: 'Designed for thumb-friendly mobile speed and desktop precision.',
      desc: 'Unlike slow server tools that upload personal documents or limit file sizes, KitFlow processes photos, PDFs, audio, and QR codes directly inside your phone or computer browser with zero app installs.',
      point1: 'Exact KB size targeting for online job applications, university admissions, and NID/passport forms.',
      point2: 'One-tap HD YouTube thumbnail saver plus printable PNG and SVG QR codes for shops, Wi-Fi, and WhatsApp.',
      point3: 'Built-in compliance pages (Privacy, Terms, DMCA) ready for Google AdSense domain approval.',
    },
    adStudio: {
      kicker: 'Ad Monetization Console',
      title: 'Control live ad slots and estimate monthly earnings.',
      subtitle:
        'Connect Google AdSense, Adsterra, Monetag, or direct sponsor banners into four high-viewability zones across desktop and mobile.',
      slotManagerTitle: 'Live Ad Placements',
      calculatorTitle: 'Revenue Estimator',
      dailyVisitors: 'Daily Visitors',
      downloadsPerVisit: 'Actions / Visit',
      audienceTier: 'Primary Traffic Region',
      tier1: 'Tier 1 (US, UK, CA, EU · $6.50 eCPM)',
      tierMixed: 'Global Mixed ($2.80 eCPM)',
      tierSouthAsia: 'South Asia / BD / IN ($0.95 eCPM)',
      estDaily: 'Est. Daily',
      estMonthly: 'Est. Monthly',
      estYearly: 'Est. Yearly',
      estBdtMonthly: 'Monthly in BDT',
      countdownLabel: 'Pre-Download Sponsor Wait (Seconds)',
      modeSponsor: 'Direct Sponsor',
      modeAdsense: 'AdSense',
      modeCustom: 'Custom Tag',
      modeOff: 'Off',
      saveConfig: 'Save Ad Settings',
      resetConfig: 'Reset Defaults',
      savedToast: 'Ad configuration saved to backend.',
      adsTxtTitle: 'ads.txt Publisher Generator',
      copyAdsTxt: 'Copy ads.txt',
      copied: 'Copied',
    },
    guide: {
      kicker: 'Monetization Playbook',
      title: 'How to earn real revenue from KitFlow',
      subtitle:
        'Utility websites pass Google AdSense review easily because every tool is original, safe, and helps daily visitors.',
      steps: [
        {
          num: '01.',
          title: 'Google AdSense & AdX Display Ads',
          summary:
            'Paste your ca-pub Publisher ID and Slot IDs into the Top Leaderboard and In-Feed Native slots inside this Admin Console, and place your ads.txt file in public/ads.txt.',
          actionNote: 'Tip: Tool suites (Photo Compressor, PDF Merge, QR Generator) are highly AdSense-friendly with zero copyright issues.',
        },
        {
          num: '02.',
          title: 'High-CPM Ad Networks (Adsterra / Monetag)',
          summary:
            'Networks like Adsterra and Monetag approve utility sites quickly. Use Custom Tag mode to paste Banner or Native widget scripts safely.',
          actionNote: 'Average payout: $1.20–$7.00 CPM depending on visitor country and active slots.',
        },
        {
          num: '03.',
          title: 'Pre-Download Sponsor Slot (Highest Margin)',
          summary:
            'Enable the Pre-Download Sponsor modal so visitors see your sponsor offer right before their converted file downloads. Keep 100% of direct sponsor or affiliate deals.',
          actionNote: 'Great for hosting, VPN, design tools, or local service promotions.',
        },
        {
          num: '04.',
          title: 'Everyday SEO & Repeat Traffic',
          summary:
            'People search daily for "300x300 photo resize", "JPG to PDF converter", "YouTube thumbnail download", and "Wi-Fi QR generator". Repeat utility users multiply ad views per session.',
          actionNote: 'Share tools in student, job-seeker, and creator groups for organic traffic.',
        },
      ],
    },
    sponsorModal: {
      title: 'Preparing Your File',
      waitMessage: 'Your converted file will download in',
      readyMessage: 'Your file is ready to save.',
      downloadNow: 'Save File Now',
      cancel: 'Cancel',
    },
    footer: {
      tagline: 'KitFlow — Fast Browser Utilities for Photos, PDFs, Audio, Thumbnails & QR Codes.',
      privacy: 'Privacy Policy',
      terms: 'Terms of Use',
      dmca: 'DMCA Notice',
      copyright: '© 2026 KitFlow. Fast, private browser-based digital utilities.',
    },
  },
  bn: {
    nav: {
      downloader: 'টুলসসমূহ',
      platforms: 'সুবিধা',
      adStudio: 'মোবাইল ও পিসি',
      guide: 'কাজের নিয়ম',
      cta: 'টুল ব্যবহার করুন',
    },
    hero: {
      kicker: 'দৈনন্দিন ডিজিটাল টুল স্যুট · ১০০% ফ্রি ও নিরাপদ',
      headline: 'ছবি রিসাইজ, PDF তৈরি, ভিডিও থেকে অডিও ও QR কোড বানান কয়েক সেকেন্ডেই।',
      subheadline:
        'কোনো সার্ভারে ফাইল আপলোড ছাড়াই সব কাজ সরাসরি আপনার ব্রাউজারে হয়। চাকরির ফরম বা পাসপোর্টের জন্য নির্দিষ্ট KB-তে ছবি ছোট করা, JPG থেকে PDF বা মার্জ-স্প্লিট, ভিডিও থেকে ফ্রেম ও অডিও নেওয়া, YouTube HD থাম্বনেইল ও Wi-Fi/WhatsApp QR কোড তৈরি করুন এক জায়গায়।',
      primaryCta: 'টুলস ব্যবহার শুরু করুন',
      secondaryCta: 'সব টুলস দেখুন',
      stat1Label: 'প্রসেসিং গতি',
      stat1Value: 'তাৎক্ষণিক · লোকাল',
      stat2Label: 'ফাইল নিরাপত্তা',
      stat2Value: '০% সার্ভার আপলোড',
      stat3Label: 'সকল টুলস',
      stat3Value: 'ছবি · PDF · অডিও · QR',
    },
    platforms: {
      youtubeTitle: '০১. ছবি ও পাসপোর্ট সাইজ স্টুডিও',
      youtubeDesc:
        '300×300 ছবি, 300×80 সিগনেচার বা 413×531 পাসপোর্ট মাপে রিসাইজ, JPG/PNG/WebP রূপান্তর এবং নির্দিষ্ট KB লিমিটে ছবি কম্প্রেস করুন।',
      instagramTitle: '০২. PDF মার্জ, স্প্লিট ও ইমেজ টু PDF',
      instagramDesc:
        'একাধিক JPG/PNG ছবি থেকে A4 সাইজের PDF তৈরি করুন, অনেকগুলো PDF ফাইল জোড়া লাগান অথবা নির্দিষ্ট পেজ আলাদা করে সেভ করুন।',
      pinterestTitle: '০৩. ভিডিও ফ্রেম ও অডিও এক্সট্র্যাক্টর',
      pinterestDesc:
        'ফোন বা পিসির যেকোনো MP4/WebM ভিডিও থেকে পরিষ্কার HD ছবি (ফ্রেম) ক্যাপচার করুন এবং সরাসরি WAV অডিও বের করে ডাউনলোড করুন।',
      facebookTitle: '০৪. YT থাম্বনেইল ও QR কোড স্টুডিও',
      facebookDesc:
        'যেকোনো YouTube ভিডিওর 1280×720 HD থাম্বনেইল JPG/PNG/WebP-তে নামান এবং Wi-Fi, WhatsApp ও লিঙ্কের জন্য হাই-রেজোলিউশন QR কোড তৈরি করুন।',
    },
    workspace: {
      heading: 'ব্রাউজার ইউটিলিটি ওয়ার্কস্পেস',
      subheading: 'নিচ থেকে আপনার প্রয়োজনীয় টুল বেছে নিন। সব কাজ আপনার ডিভাইসেই দ্রুত সম্পন্ন হবে।',
      placeholder: 'ফাইল সিলেক্ট করুন অথবা তথ্য দিন...',
      paste: 'পেস্ট',
      clear: 'মুছুন',
      extract: 'প্রসেস করুন',
      extracting: 'প্রস্তুত হচ্ছে...',
      detectedPrefix: 'নির্বাচিত:',
      tabVideo: 'ভিডিও',
      tabAudio: 'অডিও',
      tabThumbnails: 'থাম্বনেইল',
      downloadBtn: 'ডাউনলোড',
      downloadThumbBtn: 'থাম্বনেইল সেভ',
      preparingMux: 'ফাইল তৈরি হচ্ছে...',
      withAudio: 'অরিজিনাল কোয়ালিটি',
      hdMuxNotice: 'সরাসরি আপনার ব্রাউজারে প্রসেস করা হয়েছে।',
      noResults: 'এখনও কোনো ফাইল প্রস্তুত নয়।',
      recentHeading: 'সাম্প্রতিক ফাইল',
      clearHistory: 'সব মুছুন',
      reAnalyze: 'আবার খুলুন',
      emptyStateTitle: 'কাজ শুরু করার জন্য প্রস্তুত',
      emptyStateDesc: 'ছবি ছোট করা, PDF মার্জ, অডিও বের করা বা QR কোড বানাতে উপরের টুল ট্যাবগুলো ব্যবহার করুন।',
    },
    mobileShowcase: {
      kicker: 'দ্রুত ও প্রাইভেট আর্কিটেকচার',
      title: 'মোবাইলে দ্রুত ব্যবহার উপযোগী এবং ফাইল থাকবে সম্পূর্ণ আপনার ডিভাইসেই।',
      desc: 'সার্ভারে ব্যক্তিগত ছবি বা ডকুমেন্ট আপলোড করার ঝুঁকি ছাড়াই আপনার ভিজিটররা Android, iPhone, Windows বা Mac ব্রাউজার থেকে সরাসরি কাজ সম্পন্ন করে ডাউনলোড ফোল্ডারে সেভ করতে পারবে।',
      point1: 'চাকরির আবেদন, বিশ্ববিদ্যালয় ভর্তি ও পাসপোর্ট ফরমের জন্য নির্দিষ্ট KB-তে ছবি ও স্বাক্ষর রিসাইজ।',
      point2: 'এক ক্লিকেই YouTube HD থাম্বনেইল এবং দোকান, বাসার Wi-Fi ও WhatsApp-এর জন্য প্রিন্টেবল QR কোড।',
      point3: 'Google AdSense অনুমোদনের জন্য Privacy Policy, Terms এবং DMCA পেজ বিল্ট-ইন যুক্ত রয়েছে।',
    },
    adStudio: {
      kicker: 'বিজ্ঞাপন ও ইনকাম কন্ট্রোল প্যানেল',
      title: 'লাইভ বিজ্ঞাপন স্লট নিয়ন্ত্রণ করুন এবং মাসিক আয় হিসাব করুন।',
      subtitle:
        'ওয়েবসাইটের ৪টি হাই-কনভার্টিং পজিশনে Google AdSense, Adsterra, Monetag অথবা সরাসরি স্পন্সর ব্যানার যুক্ত করে আয় শুরু করুন।',
      slotManagerTitle: 'লাইভ অ্যাড প্লেসমেন্ট ম্যানেজার',
      calculatorTitle: 'আয় ক্যালকুলেটর (USD ও টাকা)',
      dailyVisitors: 'দৈনিক ভিজিটর',
      downloadsPerVisit: 'প্রতি ভিজিটরে কাজ',
      audienceTier: 'ভিজিটরদের লোকেশন',
      tier1: 'Tier 1 (USA, UK, Canada, Europe · $6.50 eCPM)',
      tierMixed: 'গ্লোবাল মিক্সড ট্রাফিক ($2.80 eCPM)',
      tierSouthAsia: 'বাংলাদেশ / ভারত / সাউথ এশিয়া ($0.95 eCPM)',
      estDaily: 'দৈনিক আয়',
      estMonthly: 'মাসিক আয়',
      estYearly: 'বাৎসরিক আয়',
      estBdtMonthly: 'মাসিক আয় (টাকায়)',
      countdownLabel: 'ডাউনলোডের আগে স্পন্সর অ্যাড টাইমার (সেকেন্ড)',
      modeSponsor: 'ডাইরেক্ট স্পন্সর',
      modeAdsense: 'অ্যাডসেন্স',
      modeCustom: 'কাস্টম কোড',
      modeOff: 'বন্ধ',
      saveConfig: 'সেটিংস সেভ করুন',
      resetConfig: 'রিসেট করুন',
      savedToast: 'আপনার বিজ্ঞাপন সেটিংস ব্যাকএন্ডে সেভ হয়েছে।',
      adsTxtTitle: 'ads.txt ফাইল জেনারেটর',
      copyAdsTxt: 'ads.txt কপি করুন',
      copied: 'কপি হয়েছে',
    },
    guide: {
      kicker: 'ইনকাম গাইডলাইন',
      title: 'KitFlow ওয়েবসাইট থেকে কীভাবে বিজ্ঞাপন দিয়ে আয় করবেন',
      subtitle:
        'দৈনন্দিন প্রয়োজনীয় ইউটিলিটি সাইটে কোনো কপিরাইট ঝামেলা থাকে না, তাই Google AdSense খুব সহজেই অনুমোদন দেয়।',
      steps: [
        {
          num: '০১.',
          title: 'Google AdSense ও Google AdX যুক্ত করা',
          summary:
            'এই অ্যাডমিন প্যানেলে আপনার AdSense Publisher ID (ca-pub-...) ও Slot ID বসিয়ে পাবলিশ করুন এবং তৈরি হওয়া ads.txt কোড আপনার প্রজেক্টের public/ads.txt ফাইলে রাখুন।',
          actionNote: 'টিপস: ছবি রিসাইজ, PDF ও QR কোডের মতো ইউটিলিটি সাইটে AdSense খুব দ্রুত অনুমোদন পাওয়া যায়।',
        },
        {
          num: '০২.',
          title: 'Adsterra, Monetag ও HilltopAds',
          summary:
            'তাৎক্ষণিক আয়ের জন্য Adsterra বা Monetag থেকে Banner/Native অ্যাড কোড কপি করে "Custom Tag" মোডে পেস্ট করলেই সাথে সাথে বিজ্ঞাপন দেখাবে।',
          actionNote: 'গড় আয়: ভিজিটরের দেশ ভেদে প্রতি ১,০০০ ইম্প্রেশনে $1.20 থেকে $7.00 পর্যন্ত।',
        },
        {
          num: '০৩.',
          title: 'প্রি-ডাউনলোড স্পন্সর ব্যানার',
          summary:
            'ফাইল রূপান্তর শেষে ভিজিটর যখন সেভ বাটনে ক্লিক করবে, তখন কয়েক সেকেন্ডের একটি স্পন্সর ব্যানার দেখাতে পারেন। এই পজিশনটি সরাসরি ভাড়া বা অ্যাফিলিয়েট প্রোমোশনে ব্যবহার করা যায়।',
          actionNote: 'এতে কোনো কমিশন কাটে না—১০০% আয় সরাসরি আপনার।',
        },
        {
          num: '০৪.',
          title: 'দৈনন্দিন SEO ও ভিজিটর বাড়ানো',
          summary:
            '"300x300 photo resize", "JPG to PDF", "YouTube thumbnail download" এবং "Wi-Fi QR code"-এর মতো বিষয় মানুষ প্রতিদিন সার্চ করে। শিক্ষার্থী ও চাকরিপ্রার্থীদের মাঝে শেয়ার করলে নিয়মিত ভিজিটর আসবে।',
          actionNote: 'ভিজিটর যত বেশি টুল ব্যবহার করবে, অ্যাড ইম্প্রেশন তত বাড়বে।',
        },
      ],
    },
    sponsorModal: {
      title: 'ফাইল প্রস্তুত হচ্ছে',
      waitMessage: 'আপনার ফাইল ডাউনলোড শুরু হতে বাকি',
      readyMessage: 'আপনার ফাইল ডাউনলোডের জন্য প্রস্তুত।',
      downloadNow: 'এখনই সেভ করুন',
      cancel: 'বাতিল',
    },
    footer: {
      tagline: 'KitFlow — ছবি, PDF, অডিও, থাম্বনেইল ও QR কোডের দ্রুত ব্রাউজার টুলস।',
      privacy: 'Privacy Policy',
      terms: 'Terms of Use',
      dmca: 'DMCA Notice',
      copyright: '© ২০২৬ KitFlow. নিরাপদ ও দ্রুত ব্রাউজার-ভিত্তিক ডিজিটাল টুলস।',
    },
  },
};
