import QRCode from 'qrcode';

export type QrTemplateId =
  | 'classic_studio'
  | 'modern_scan_pill'
  | 'wifi_guest_pass'
  | 'whatsapp_support'
  | 'business_executive'
  | 'cafe_menu_tent'
  | 'payment_counter'
  | 'minimal_gradient';

export type QrDotStyle = 'square' | 'rounded' | 'dots' | 'diamond';
export type QrEyeStyle = 'square' | 'rounded' | 'circle';
export type QrEccLevel = 'L' | 'M' | 'Q' | 'H';
export type QrCenterBadge =
  | 'none'
  | 'scan'
  | 'wifi'
  | 'whatsapp'
  | 'store'
  | 'verified'
  | 'custom';

export interface QrTemplatePreset {
  id: QrTemplateId;
  nameEn: string;
  nameBn: string;
  tagEn: string;
  tagBn: string;
  dotStyle: QrDotStyle;
  eyeStyle: QrEyeStyle;
  fgColor: string;
  fgColor2: string;
  useGradient: boolean;
  bgColor: string;
  frameStyle: 'none' | 'card' | 'dark_exec' | 'accent_banner' | 'corner_brackets' | 'standee';
  accentColor: string;
  defaultHeaderEn: string;
  defaultHeaderBn: string;
  defaultCaptionEn: string;
  defaultCaptionBn: string;
  defaultCenterBadge: QrCenterBadge;
}

export const QR_TEMPLATES: QrTemplatePreset[] = [
  {
    id: 'modern_scan_pill',
    nameEn: 'Modern Scan Card',
    nameBn: 'মডার্ন স্ক্যান কার্ড',
    tagEn: 'All-Purpose',
    tagBn: 'সব কাজের জন্য',
    dotStyle: 'rounded',
    eyeStyle: 'rounded',
    fgColor: '#1E3A8A',
    fgColor2: '#2563EB',
    useGradient: true,
    bgColor: '#FFFFFF',
    frameStyle: 'accent_banner',
    accentColor: '#1D4ED8',
    defaultHeaderEn: '',
    defaultHeaderBn: '',
    defaultCaptionEn: 'SCAN ME',
    defaultCaptionBn: 'স্ক্যান করুন',
    defaultCenterBadge: 'scan',
  },
  {
    id: 'business_executive',
    nameEn: 'Executive Dark',
    nameBn: 'এক্সিকিউটিভ ডার্ক',
    tagEn: 'Visiting Card',
    tagBn: 'ভিজিটিং কার্ড',
    dotStyle: 'rounded',
    eyeStyle: 'rounded',
    fgColor: '#0F172A',
    fgColor2: '#334155',
    useGradient: false,
    bgColor: '#FFFFFF',
    frameStyle: 'dark_exec',
    accentColor: '#D97706',
    defaultHeaderEn: 'EXECUTIVE CONTACT',
    defaultHeaderBn: 'অফিসিয়াল কন্টাক্ট',
    defaultCaptionEn: 'SAVE CONTACT DETAILS',
    defaultCaptionBn: 'কন্টাক্ট সেভ করুন',
    defaultCenterBadge: 'verified',
  },
  {
    id: 'wifi_guest_pass',
    nameEn: 'Wi-Fi Guest Pass',
    nameBn: 'Wi-Fi গেস্ট কার্ড',
    tagEn: 'Office & Cafe',
    tagBn: 'অফিস ও ক্যাফে',
    dotStyle: 'dots',
    eyeStyle: 'circle',
    fgColor: '#0369A1',
    fgColor2: '#0EA5E9',
    useGradient: true,
    bgColor: '#FFFFFF',
    frameStyle: 'card',
    accentColor: '#0284C7',
    defaultHeaderEn: 'GUEST WI-FI ACCESS',
    defaultHeaderBn: 'ফ্রি Wi-Fi অ্যাক্সেস',
    defaultCaptionEn: 'POINT CAMERA TO CONNECT',
    defaultCaptionBn: 'কানেক্ট করতে স্ক্যান করুন',
    defaultCenterBadge: 'wifi',
  },
  {
    id: 'whatsapp_support',
    nameEn: 'WhatsApp Direct',
    nameBn: 'WhatsApp ডাইরেক্ট',
    tagEn: 'Customer Chat',
    tagBn: 'কাস্টমার চ্যাট',
    dotStyle: 'rounded',
    eyeStyle: 'rounded',
    fgColor: '#065F46',
    fgColor2: '#10B981',
    useGradient: true,
    bgColor: '#FFFFFF',
    frameStyle: 'accent_banner',
    accentColor: '#059669',
    defaultHeaderEn: 'INSTANT SUPPORT',
    defaultHeaderBn: 'তাৎক্ষণিক সাপোর্ট',
    defaultCaptionEn: 'CHAT ON WHATSAPP',
    defaultCaptionBn: 'WHATSAPP-এ মেসেজ দিন',
    defaultCenterBadge: 'whatsapp',
  },
  {
    id: 'cafe_menu_tent',
    nameEn: 'Menu & Table Tent',
    nameBn: 'মেনু ও টেবিল কার্ড',
    tagEn: 'Restaurant',
    tagBn: 'রেস্টুরেন্ট',
    dotStyle: 'diamond',
    eyeStyle: 'rounded',
    fgColor: '#78350F',
    fgColor2: '#B45309',
    useGradient: true,
    bgColor: '#FFFBEB',
    frameStyle: 'corner_brackets',
    accentColor: '#B45309',
    defaultHeaderEn: 'DIGITAL MENU',
    defaultHeaderBn: 'ডিজিটাল মেনু',
    defaultCaptionEn: 'SCAN TO VIEW MENU',
    defaultCaptionBn: 'মেনু দেখতে স্ক্যান করুন',
    defaultCenterBadge: 'store',
  },
  {
    id: 'payment_counter',
    nameEn: 'Pay Standee',
    nameBn: 'পেমেন্ট স্ট্যান্ডি',
    tagEn: 'Shop Counter',
    tagBn: 'দোকান ও পেমেন্ট',
    dotStyle: 'square',
    eyeStyle: 'rounded',
    fgColor: '#1E293B',
    fgColor2: '#1D4ED8',
    useGradient: false,
    bgColor: '#FFFFFF',
    frameStyle: 'standee',
    accentColor: '#1D4ED8',
    defaultHeaderEn: 'ACCEPTED HERE',
    defaultHeaderBn: 'এখানে পেমেন্ট করুন',
    defaultCaptionEn: 'SCAN TO PAY',
    defaultCaptionBn: 'পেমেন্ট করতে স্ক্যান করুন',
    defaultCenterBadge: 'none',
  },
  {
    id: 'minimal_gradient',
    nameEn: 'Royal Gradient',
    nameBn: 'রয়্যাল গ্রেডিয়েন্ট',
    tagEn: 'Posters & Web',
    tagBn: 'পোস্টার ও ওয়েব',
    dotStyle: 'dots',
    eyeStyle: 'circle',
    fgColor: '#1D4ED8',
    fgColor2: '#7C3AED',
    useGradient: true,
    bgColor: '#FFFFFF',
    frameStyle: 'none',
    accentColor: '#4F46E5',
    defaultHeaderEn: '',
    defaultHeaderBn: '',
    defaultCaptionEn: '',
    defaultCaptionBn: '',
    defaultCenterBadge: 'none',
  },
  {
    id: 'classic_studio',
    nameEn: 'Classic Print',
    nameBn: 'ক্ল্যাসিক প্রিন্ট',
    tagEn: 'Minimal',
    tagBn: 'সাধারণ ও পরিষ্কার',
    dotStyle: 'square',
    eyeStyle: 'square',
    fgColor: '#0F172A',
    fgColor2: '#0F172A',
    useGradient: false,
    bgColor: '#FFFFFF',
    frameStyle: 'card',
    accentColor: '#0F172A',
    defaultHeaderEn: '',
    defaultHeaderBn: '',
    defaultCaptionEn: 'SCAN QR CODE',
    defaultCaptionBn: 'QR কোড স্ক্যান করুন',
    defaultCenterBadge: 'none',
  },
];

export interface QrRenderConfig {
  payload: string;
  templateId: QrTemplateId;
  dotStyle: QrDotStyle;
  eyeStyle: QrEyeStyle;
  fgColor: string;
  fgColor2: string;
  useGradient: boolean;
  bgColor: string;
  accentColor: string;
  ecc: QrEccLevel;
  marginModules: number;
  sizePx: number;
  headerText: string;
  captionText: string;
  centerBadge: QrCenterBadge;
  customLogoDataUrl: string | null;
}

function isFinderCell(row: number, col: number, count: number): boolean {
  const inTopLeft = row < 7 && col < 7;
  const inTopRight = row < 7 && col >= count - 7;
  const inBottomLeft = row >= count - 7 && col < 7;
  return inTopLeft || inTopRight || inBottomLeft;
}

function isCenterCutoutCell(
  row: number,
  col: number,
  count: number,
  hasCenterBadge: boolean
): boolean {
  if (!hasCenterBadge) return false;
  const cutoutRadiusModules = Math.max(2.6, count * 0.125);
  const center = (count - 1) / 2;
  return (
    Math.abs(row - center) <= cutoutRadiusModules &&
    Math.abs(col - center) <= cutoutRadiusModules
  );
}

function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    return { r, g, b };
  }
  if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    if ([r, g, b].some(Number.isNaN)) return null;
    return { r, g, b };
  }
  return null;
}

function relativeLuminance(hex: string): number {
  const rgb = hexToRgb(hex);
  if (!rgb) return 0;
  const toLin = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLin(rgb.r) + 0.7152 * toLin(rgb.g) + 0.0722 * toLin(rgb.b);
}

export function getQrContrastRatio(fgHex: string, bgHex: string): number {
  const l1 = relativeLuminance(fgHex);
  const l2 = relativeLuminance(bgHex);
  const bright = Math.max(l1, l2);
  const dark = Math.min(l1, l2);
  return (bright + 0.05) / (dark + 0.05);
}

function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawFinderEyeCanvas(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  cell: number,
  eyeStyle: QrEyeStyle,
  fill: string | CanvasGradient,
  bgFill: string
) {
  const outerSize = cell * 7;
  const innerCutSize = cell * 5;
  const pupilSize = cell * 3;

  ctx.fillStyle = fill;
  if (eyeStyle === 'circle') {
    ctx.beginPath();
    ctx.arc(x + outerSize / 2, y + outerSize / 2, outerSize / 2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = bgFill;
    ctx.beginPath();
    ctx.arc(x + outerSize / 2, y + outerSize / 2, innerCutSize / 2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(x + outerSize / 2, y + outerSize / 2, pupilSize / 2, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  const outerR = eyeStyle === 'rounded' ? cell * 1.55 : 0;
  const innerR = eyeStyle === 'rounded' ? cell * 1.0 : 0;
  const pupilR = eyeStyle === 'rounded' ? cell * 0.7 : 0;

  drawRoundedRectPath(ctx, x, y, outerSize, outerSize, outerR);
  ctx.fill();

  ctx.fillStyle = bgFill;
  drawRoundedRectPath(ctx, x + cell, y + cell, innerCutSize, innerCutSize, innerR);
  ctx.fill();

  ctx.fillStyle = fill;
  drawRoundedRectPath(ctx, x + cell * 2, y + cell * 2, pupilSize, pupilSize, pupilR);
  ctx.fill();
}

function drawCenterEmblemCanvas(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  boxSize: number,
  badge: QrCenterBadge,
  accent: string,
  bgColor: string,
  loadedLogoImg: HTMLImageElement | null
) {
  const pad = boxSize * 0.14;
  const outer = boxSize;
  ctx.fillStyle = bgColor;
  drawRoundedRectPath(ctx, cx - outer / 2, cy - outer / 2, outer, outer, outer * 0.24);
  ctx.fill();

  ctx.strokeStyle = 'rgba(15, 23, 42, 0.10)';
  ctx.lineWidth = Math.max(1.5, boxSize * 0.025);
  ctx.stroke();

  if (badge === 'custom' && loadedLogoImg) {
    const inner = outer - pad * 2;
    ctx.save();
    drawRoundedRectPath(ctx, cx - inner / 2, cy - inner / 2, inner, inner, inner * 0.18);
    ctx.clip();
    const scale = Math.min(inner / loadedLogoImg.width, inner / loadedLogoImg.height);
    const dw = loadedLogoImg.width * scale;
    const dh = loadedLogoImg.height * scale;
    ctx.drawImage(loadedLogoImg, cx - dw / 2, cy - dh / 2, dw, dh);
    ctx.restore();
    return;
  }

  const inner = outer - pad * 1.6;
  ctx.fillStyle = accent;
  drawRoundedRectPath(ctx, cx - inner / 2, cy - inner / 2, inner, inner, inner * 0.22);
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (badge === 'wifi') {
    const rBase = inner * 0.34;
    ctx.lineWidth = Math.max(2, inner * 0.09);
    for (let i = 0; i < 3; i++) {
      const r = rBase * ((i + 1) / 3);
      ctx.beginPath();
      ctx.arc(cx, cy + inner * 0.15, r, Math.PI * 1.22, Math.PI * 1.78);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(cx, cy + inner * 0.2, Math.max(2, inner * 0.065), 0, Math.PI * 2);
    ctx.fill();
  } else if (badge === 'whatsapp') {
    ctx.lineWidth = Math.max(2, inner * 0.085);
    ctx.beginPath();
    ctx.arc(cx, cy - inner * 0.02, inner * 0.27, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - inner * 0.22, cy + inner * 0.18);
    ctx.lineTo(cx - inner * 0.28, cy + inner * 0.3);
    ctx.lineTo(cx - inner * 0.1, cy + inner * 0.23);
    ctx.fill();
  } else if (badge === 'verified') {
    ctx.lineWidth = Math.max(2.5, inner * 0.11);
    ctx.beginPath();
    ctx.moveTo(cx - inner * 0.2, cy + inner * 0.02);
    ctx.lineTo(cx - inner * 0.04, cy + inner * 0.17);
    ctx.lineTo(cx + inner * 0.22, cy - inner * 0.14);
    ctx.stroke();
  } else if (badge === 'store') {
    ctx.lineWidth = Math.max(2, inner * 0.08);
    ctx.strokeRect(cx - inner * 0.22, cy - inner * 0.05, inner * 0.44, inner * 0.28);
    ctx.beginPath();
    ctx.moveTo(cx - inner * 0.28, cy - inner * 0.05);
    ctx.lineTo(cx - inner * 0.18, cy - inner * 0.24);
    ctx.lineTo(cx + inner * 0.18, cy - inner * 0.24);
    ctx.lineTo(cx + inner * 0.28, cy - inner * 0.05);
    ctx.closePath();
    ctx.stroke();
  } else {
    // 'scan' viewfinder icon
    const s = inner * 0.24;
    const arm = inner * 0.13;
    ctx.lineWidth = Math.max(2, inner * 0.09);
    const corners: Array<[number, number, number, number]> = [
      [-1, -1, 1, 1],
      [1, -1, -1, 1],
      [-1, 1, 1, -1],
      [1, 1, -1, -1],
    ];
    for (const [sx, sy, dx, dy] of corners) {
      const px = cx + sx * s;
      const py = cy + sy * s;
      ctx.beginPath();
      ctx.moveTo(px + dx * arm, py);
      ctx.lineTo(px, py);
      ctx.lineTo(px, py + dy * arm);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(cx - s * 0.65, cy);
    ctx.lineTo(cx + s * 0.65, cy);
    ctx.stroke();
  }
}

function getLayoutMetrics(config: QrRenderConfig) {
  const tpl = QR_TEMPLATES.find((t) => t.id === config.templateId) || QR_TEMPLATES[0];
  const hasHeader = config.headerText.trim().length > 0;
  const hasCaption = config.captionText.trim().length > 0;
  const isFramed = tpl.frameStyle !== 'none';

  const qrBox = config.sizePx;
  const padX = isFramed ? Math.round(qrBox * 0.09) : 0;
  const topBand = isFramed
    ? hasHeader
      ? Math.round(qrBox * 0.145)
      : Math.round(qrBox * 0.065)
    : 0;
  const bottomBand =
    hasCaption
      ? Math.round(qrBox * (isFramed ? 0.165 : 0.13))
      : isFramed
        ? Math.round(qrBox * 0.07)
        : 0;

  const totalW = qrBox + padX * 2;
  const totalH = qrBox + topBand + bottomBand;

  return {
    tpl,
    isFramed,
    hasHeader,
    hasCaption,
    qrBox,
    padX,
    topBand,
    bottomBand,
    totalW,
    totalH,
  };
}

export async function renderStyledQrAssets(
  config: QrRenderConfig
): Promise<{ pngDataUrl: string; svgMarkup: string; moduleCount: number }> {
  const effectiveEcc: QrEccLevel =
    config.centerBadge !== 'none' && (config.ecc === 'L' || config.ecc === 'M')
      ? 'H'
      : config.ecc;

  const qr = QRCode.create(config.payload || 'https://kitflow.app', {
    errorCorrectionLevel: effectiveEcc,
  });

  const count = qr.modules.size;
  const totalModules = count + config.marginModules * 2;
  const metrics = getLayoutMetrics(config);
  const { tpl, isFramed, hasHeader, hasCaption, qrBox, padX, topBand, bottomBand, totalW, totalH } =
    metrics;

  const hasCenterBadge =
    config.centerBadge !== 'none' &&
    (config.centerBadge !== 'custom' || Boolean(config.customLogoDataUrl));

  let loadedLogoImg: HTMLImageElement | null = null;
  if (config.centerBadge === 'custom' && config.customLogoDataUrl) {
    try {
      loadedLogoImg = await new Promise<HTMLImageElement>((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error('Logo load failed'));
        img.src = config.customLogoDataUrl as string;
      });
    } catch {
      loadedLogoImg = null;
    }
  }

  // ==================== 1. RENDER HIGH-DPI PNG ON CANVAS ====================
  const canvas = document.createElement('canvas');
  canvas.width = totalW;
  canvas.height = totalH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable');
  }

  const isDarkExec = tpl.frameStyle === 'dark_exec';
  const cardRadius = Math.round(qrBox * 0.06);

  // Outer card background
  if (isDarkExec) {
    ctx.fillStyle = '#0F172A';
    drawRoundedRectPath(ctx, 0, 0, totalW, totalH, cardRadius);
    ctx.fill();

    // Crisp inner white QR sheet
    const sheetPad = Math.round(qrBox * 0.025);
    ctx.fillStyle = config.bgColor;
    drawRoundedRectPath(
      ctx,
      padX - sheetPad,
      topBand - sheetPad,
      qrBox + sheetPad * 2,
      qrBox + sheetPad * 2,
      Math.round(cardRadius * 0.65)
    );
    ctx.fill();
  } else {
    ctx.fillStyle = config.bgColor;
    if (isFramed) {
      drawRoundedRectPath(ctx, 0, 0, totalW, totalH, cardRadius);
      ctx.fill();
    } else {
      ctx.fillRect(0, 0, totalW, totalH);
    }
  }

  // Decorative Frame Elements
  if (tpl.frameStyle === 'card' || tpl.frameStyle === 'accent_banner' || tpl.frameStyle === 'standee') {
    ctx.strokeStyle = tpl.frameStyle === 'standee' ? config.accentColor : 'rgba(15, 23, 42, 0.12)';
    ctx.lineWidth = Math.max(2, Math.round(qrBox * (tpl.frameStyle === 'standee' ? 0.01 : 0.004)));
    drawRoundedRectPath(
      ctx,
      ctx.lineWidth / 2,
      ctx.lineWidth / 2,
      totalW - ctx.lineWidth,
      totalH - ctx.lineWidth,
      cardRadius
    );
    ctx.stroke();
  }

  if (tpl.frameStyle === 'standee') {
    const stripeH = Math.round(qrBox * 0.022);
    ctx.fillStyle = config.accentColor;
    ctx.fillRect(Math.round(qrBox * 0.18), Math.round(qrBox * 0.025), totalW - Math.round(qrBox * 0.36), stripeH);
  }

  if (tpl.frameStyle === 'corner_brackets') {
    const bPad = Math.round(qrBox * 0.04);
    const arm = Math.round(qrBox * 0.075);
    ctx.strokeStyle = config.accentColor;
    ctx.lineWidth = Math.max(3, Math.round(qrBox * 0.012));
    ctx.lineCap = 'round';
    const pts: Array<[number, number, number, number]> = [
      [bPad, bPad, 1, 1],
      [totalW - bPad, bPad, -1, 1],
      [bPad, totalH - bPad, 1, -1],
      [totalW - bPad, totalH - bPad, -1, -1],
    ];
    for (const [bx, by, dx, dy] of pts) {
      ctx.beginPath();
      ctx.moveTo(bx + dx * arm, by);
      ctx.lineTo(bx, by);
      ctx.lineTo(bx, by + dy * arm);
      ctx.stroke();
    }
  }

  // Header Typography
  if (hasHeader) {
    const headerFontPx = Math.max(18, Math.round(qrBox * 0.044));
    ctx.font = `700 ${headerFontPx}px "Plus Jakarta Sans", "Noto Sans Bengali", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = isDarkExec ? '#F8FAFC' : config.accentColor;
    ctx.fillText(config.headerText.trim().slice(0, 38), totalW / 2, topBand * 0.54);
  }

  // QR Matrix Drawing
  const cell = qrBox / totalModules;
  const originX = padX + config.marginModules * cell;
  const originY = topBand + config.marginModules * cell;
  const matrixPx = count * cell;

  let moduleFill: string | CanvasGradient = config.fgColor;
  if (config.useGradient) {
    const grad = ctx.createLinearGradient(originX, originY, originX + matrixPx, originY + matrixPx);
    grad.addColorStop(0, config.fgColor);
    grad.addColorStop(1, config.fgColor2);
    moduleFill = grad;
  }

  // 3 Corner Finder Eyes
  drawFinderEyeCanvas(ctx, originX, originY, cell, config.eyeStyle, moduleFill, config.bgColor);
  drawFinderEyeCanvas(
    ctx,
    originX + (count - 7) * cell,
    originY,
    cell,
    config.eyeStyle,
    moduleFill,
    config.bgColor
  );
  drawFinderEyeCanvas(
    ctx,
    originX,
    originY + (count - 7) * cell,
    cell,
    config.eyeStyle,
    moduleFill,
    config.bgColor
  );

  // Data Modules
  ctx.fillStyle = moduleFill;
  for (let r = 0; r < count; r++) {
    for (let c = 0; c < count; c++) {
      if (!qr.modules.get(r, c)) continue;
      if (isFinderCell(r, c, count)) continue;
      if (isCenterCutoutCell(r, c, count, hasCenterBadge)) continue;

      const x = originX + c * cell;
      const y = originY + r * cell;

      if (config.dotStyle === 'dots') {
        ctx.beginPath();
        ctx.arc(x + cell / 2, y + cell / 2, cell * 0.43, 0, Math.PI * 2);
        ctx.fill();
      } else if (config.dotStyle === 'rounded') {
        const inset = cell * 0.06;
        drawRoundedRectPath(ctx, x + inset, y + inset, cell - inset * 2, cell - inset * 2, cell * 0.28);
        ctx.fill();
      } else if (config.dotStyle === 'diamond') {
        const cx = x + cell / 2;
        const cy = y + cell / 2;
        const rHalf = cell * 0.48;
        ctx.beginPath();
        ctx.moveTo(cx, cy - rHalf);
        ctx.lineTo(cx + rHalf, cy);
        ctx.lineTo(cx, cy + rHalf);
        ctx.lineTo(cx - rHalf, cy);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.fillRect(x, y, cell + 0.35, cell + 0.35);
      }
    }
  }

  // Center Logo / Emblem
  if (hasCenterBadge) {
    const badgeSize = matrixPx * 0.22;
    drawCenterEmblemCanvas(
      ctx,
      originX + matrixPx / 2,
      originY + matrixPx / 2,
      badgeSize,
      config.centerBadge,
      config.accentColor,
      config.bgColor,
      loadedLogoImg
    );
  }

  // Footer Caption / Accent Pill Banner
  if (hasCaption) {
    const captionCenterY = topBand + qrBox + bottomBand * 0.48;
    const capFontPx = Math.max(18, Math.round(qrBox * 0.044));
    ctx.font = `800 ${capFontPx}px "Plus Jakarta Sans", "Noto Sans Bengali", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    if (tpl.frameStyle === 'accent_banner' || tpl.frameStyle === 'standee') {
      const textWidth = Math.min(totalW - padX * 1.4, ctx.measureText(config.captionText.trim().slice(0, 38)).width + qrBox * 0.14);
      const pillW = Math.max(qrBox * 0.56, textWidth);
      const pillH = Math.round(bottomBand * 0.64);
      ctx.fillStyle = config.accentColor;
      drawRoundedRectPath(
        ctx,
        totalW / 2 - pillW / 2,
        captionCenterY - pillH / 2,
        pillW,
        pillH,
        pillH * 0.34
      );
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(config.captionText.trim().slice(0, 38), totalW / 2, captionCenterY);
    } else if (isDarkExec) {
      ctx.fillStyle = config.accentColor;
      ctx.fillRect(totalW / 2 - qrBox * 0.12, topBand + qrBox + bottomBand * 0.16, qrBox * 0.24, Math.max(2, qrBox * 0.005));
      ctx.fillStyle = '#F8FAFC';
      ctx.fillText(config.captionText.trim().slice(0, 38), totalW / 2, captionCenterY + bottomBand * 0.06);
    } else {
      ctx.fillStyle = config.fgColor;
      ctx.fillText(config.captionText.trim().slice(0, 38), totalW / 2, captionCenterY);
    }
  }

  const pngDataUrl = canvas.toDataURL('image/png');

  // ==================== 2. RENDER VECTOR SVG ====================
  const svgFill = config.useGradient ? 'url(#kitflowQrGrad)' : config.fgColor;
  const svgParts: string[] = [];
  svgParts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalW} ${totalH}" width="${totalW}" height="${totalH}" shape-rendering="geometricPrecision">`
  );

  if (config.useGradient) {
    svgParts.push(
      `<defs><linearGradient id="kitflowQrGrad" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="${escapeXml(config.fgColor)}"/><stop offset="100%" stop-color="${escapeXml(config.fgColor2)}"/></linearGradient></defs>`
    );
  }

  if (isDarkExec) {
    svgParts.push(
      `<rect x="0" y="0" width="${totalW}" height="${totalH}" rx="${cardRadius}" fill="#0F172A"/>`
    );
    const sheetPad = Math.round(qrBox * 0.025);
    svgParts.push(
      `<rect x="${padX - sheetPad}" y="${topBand - sheetPad}" width="${qrBox + sheetPad * 2}" height="${qrBox + sheetPad * 2}" rx="${Math.round(cardRadius * 0.65)}" fill="${escapeXml(config.bgColor)}"/>`
    );
  } else if (isFramed) {
    const strokeCol =
      tpl.frameStyle === 'standee' ? escapeXml(config.accentColor) : 'rgba(15,23,42,0.12)';
    const strokeW = Math.max(
      2,
      Math.round(qrBox * (tpl.frameStyle === 'standee' ? 0.01 : 0.004))
    );
    svgParts.push(
      `<rect x="${strokeW / 2}" y="${strokeW / 2}" width="${totalW - strokeW}" height="${totalH - strokeW}" rx="${cardRadius}" fill="${escapeXml(config.bgColor)}" stroke="${strokeCol}" stroke-width="${strokeW}"/>`
    );
  } else {
    svgParts.push(
      `<rect x="0" y="0" width="${totalW}" height="${totalH}" fill="${escapeXml(config.bgColor)}"/>`
    );
  }

  if (tpl.frameStyle === 'corner_brackets') {
    const bPad = Math.round(qrBox * 0.04);
    const arm = Math.round(qrBox * 0.075);
    const sw = Math.max(3, Math.round(qrBox * 0.012));
    const pathD = [
      `M ${bPad + arm} ${bPad} L ${bPad} ${bPad} L ${bPad} ${bPad + arm}`,
      `M ${totalW - bPad - arm} ${bPad} L ${totalW - bPad} ${bPad} L ${totalW - bPad} ${bPad + arm}`,
      `M ${bPad + arm} ${totalH - bPad} L ${bPad} ${totalH - bPad} L ${bPad} ${totalH - bPad - arm}`,
      `M ${totalW - bPad - arm} ${totalH - bPad} L ${totalW - bPad} ${totalH - bPad} L ${totalW - bPad} ${totalH - bPad - arm}`,
    ].join(' ');
    svgParts.push(
      `<path d="${pathD}" fill="none" stroke="${escapeXml(config.accentColor)}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"/>`
    );
  }

  if (hasHeader) {
    const headerFontPx = Math.max(18, Math.round(qrBox * 0.044));
    const headerFill = isDarkExec ? '#F8FAFC' : config.accentColor;
    svgParts.push(
      `<text x="${totalW / 2}" y="${topBand * 0.56}" text-anchor="middle" dominant-baseline="central" font-family="Plus Jakarta Sans, Noto Sans Bengali, sans-serif" font-weight="700" font-size="${headerFontPx}" fill="${escapeXml(headerFill)}">${escapeXml(config.headerText.trim().slice(0, 38))}</text>`
    );
  }

  const eyeCoords: Array<[number, number]> = [
    [originX, originY],
    [originX + (count - 7) * cell, originY],
    [originX, originY + (count - 7) * cell],
  ];
  for (const [ex, ey] of eyeCoords) {
    const outerSize = cell * 7;
    const innerCut = cell * 5;
    const pupil = cell * 3;
    if (config.eyeStyle === 'circle') {
      const cx = ex + outerSize / 2;
      const cy = ey + outerSize / 2;
      svgParts.push(
        `<circle cx="${cx}" cy="${cy}" r="${outerSize / 2}" fill="${svgFill}"/>` +
          `<circle cx="${cx}" cy="${cy}" r="${innerCut / 2}" fill="${escapeXml(config.bgColor)}"/>` +
          `<circle cx="${cx}" cy="${cy}" r="${pupil / 2}" fill="${svgFill}"/>`
      );
    } else {
      const oR = config.eyeStyle === 'rounded' ? cell * 1.55 : 0;
      const iR = config.eyeStyle === 'rounded' ? cell * 1.0 : 0;
      const pR = config.eyeStyle === 'rounded' ? cell * 0.7 : 0;
      svgParts.push(
        `<rect x="${ex}" y="${ey}" width="${outerSize}" height="${outerSize}" rx="${oR}" fill="${svgFill}"/>` +
          `<rect x="${ex + cell}" y="${ey + cell}" width="${innerCut}" height="${innerCut}" rx="${iR}" fill="${escapeXml(config.bgColor)}"/>` +
          `<rect x="${ex + cell * 2}" y="${ey + cell * 2}" width="${pupil}" height="${pupil}" rx="${pR}" fill="${svgFill}"/>`
      );
    }
  }

  // Vector path accumulation for data modules
  const moduleElements: string[] = [];
  for (let r = 0; r < count; r++) {
    for (let c = 0; c < count; c++) {
      if (!qr.modules.get(r, c)) continue;
      if (isFinderCell(r, c, count)) continue;
      if (isCenterCutoutCell(r, c, count, hasCenterBadge)) continue;

      const x = +(originX + c * cell).toFixed(2);
      const y = +(originY + r * cell).toFixed(2);
      if (config.dotStyle === 'dots') {
        moduleElements.push(
          `<circle cx="${+(x + cell / 2).toFixed(2)}" cy="${+(y + cell / 2).toFixed(2)}" r="${+(cell * 0.43).toFixed(2)}"/>`
        );
      } else if (config.dotStyle === 'rounded') {
        const inset = cell * 0.06;
        const size = +(cell - inset * 2).toFixed(2);
        moduleElements.push(
          `<rect x="${+(x + inset).toFixed(2)}" y="${+(y + inset).toFixed(2)}" width="${size}" height="${size}" rx="${+(cell * 0.28).toFixed(2)}"/>`
        );
      } else if (config.dotStyle === 'diamond') {
        const cx = +(x + cell / 2).toFixed(2);
        const cy = +(y + cell / 2).toFixed(2);
        const rh = +(cell * 0.48).toFixed(2);
        moduleElements.push(
          `<polygon points="${cx},${cy - rh} ${cx + rh},${cy} ${cx},${cy + rh} ${cx - rh},${cy}"/>`
        );
      } else {
        moduleElements.push(
          `<rect x="${x}" y="${y}" width="${+(cell + 0.3).toFixed(2)}" height="${+(cell + 0.3).toFixed(2)}"/>`
        );
      }
    }
  }
  svgParts.push(`<g fill="${svgFill}">${moduleElements.join('')}</g>`);

  if (hasCenterBadge) {
    const cx = originX + matrixPx / 2;
    const cy = originY + matrixPx / 2;
    const boxSize = matrixPx * 0.22;
    const pad = boxSize * 0.14;
    svgParts.push(
      `<rect x="${cx - boxSize / 2}" y="${cy - boxSize / 2}" width="${boxSize}" height="${boxSize}" rx="${boxSize * 0.24}" fill="${escapeXml(config.bgColor)}" stroke="rgba(15,23,42,0.12)" stroke-width="${Math.max(1.5, boxSize * 0.025)}"/>`
    );
    if (config.centerBadge === 'custom' && config.customLogoDataUrl) {
      const inner = boxSize - pad * 2;
      svgParts.push(
        `<image href="${escapeXml(config.customLogoDataUrl)}" x="${cx - inner / 2}" y="${cy - inner / 2}" width="${inner}" height="${inner}" preserveAspectRatio="xMidYMid meet"/>`
      );
    } else {
      const inner = boxSize - pad * 1.6;
      svgParts.push(
        `<rect x="${cx - inner / 2}" y="${cy - inner / 2}" width="${inner}" height="${inner}" rx="${inner * 0.22}" fill="${escapeXml(config.accentColor)}"/>`
      );
      const labelChar =
        config.centerBadge === 'wifi'
          ? 'Wi-Fi'
          : config.centerBadge === 'whatsapp'
            ? 'WA'
            : config.centerBadge === 'verified'
              ? '✓'
              : config.centerBadge === 'store'
                ? 'SHOP'
                : 'SCAN';
      svgParts.push(
        `<text x="${cx}" y="${cy}" text-anchor="middle" dominant-baseline="central" font-family="Plus Jakarta Sans, sans-serif" font-weight="800" font-size="${Math.round(inner * 0.28)}" fill="#FFFFFF">${labelChar}</text>`
      );
    }
  }

  if (hasCaption) {
    const cleanCap = config.captionText.trim().slice(0, 38);
    const captionCenterY = topBand + qrBox + bottomBand * 0.48;
    const capFontPx = Math.max(18, Math.round(qrBox * 0.044));
    if (tpl.frameStyle === 'accent_banner' || tpl.frameStyle === 'standee') {
      const estW = qrBox * (0.32 + cleanCap.length * 0.024);
      const pillW = Math.round(Math.min(totalW - padX * 1.4, Math.max(qrBox * 0.56, estW)));
      const pillH = Math.round(bottomBand * 0.64);
      svgParts.push(
        `<rect x="${totalW / 2 - pillW / 2}" y="${captionCenterY - pillH / 2}" width="${pillW}" height="${pillH}" rx="${pillH * 0.34}" fill="${escapeXml(config.accentColor)}"/>`
      );
      svgParts.push(
        `<text x="${totalW / 2}" y="${captionCenterY}" text-anchor="middle" dominant-baseline="central" font-family="Plus Jakarta Sans, Noto Sans Bengali, sans-serif" font-weight="800" font-size="${capFontPx}" fill="#FFFFFF">${escapeXml(cleanCap)}</text>`
      );
    } else if (isDarkExec) {
      svgParts.push(
        `<rect x="${totalW / 2 - qrBox * 0.12}" y="${topBand + qrBox + bottomBand * 0.16}" width="${qrBox * 0.24}" height="${Math.max(2, qrBox * 0.005)}" fill="${escapeXml(config.accentColor)}"/>`
      );
      svgParts.push(
        `<text x="${totalW / 2}" y="${captionCenterY + bottomBand * 0.06}" text-anchor="middle" dominant-baseline="central" font-family="Plus Jakarta Sans, Noto Sans Bengali, sans-serif" font-weight="800" font-size="${capFontPx}" fill="#F8FAFC">${escapeXml(cleanCap)}</text>`
      );
    } else {
      svgParts.push(
        `<text x="${totalW / 2}" y="${captionCenterY}" text-anchor="middle" dominant-baseline="central" font-family="Plus Jakarta Sans, Noto Sans Bengali, sans-serif" font-weight="800" font-size="${capFontPx}" fill="${escapeXml(config.fgColor)}">${escapeXml(cleanCap)}</text>`
      );
    }
  }

  svgParts.push('</svg>');

  return {
    pngDataUrl,
    svgMarkup: svgParts.join(''),
    moduleCount: count,
  };
}
