import QRCode from 'qrcode';
import { EyeShape, ModuleShape, QrMode, QrStyleConfig } from '@/types/qr';
import { CENTER_ICONS, resolveCenterIconId } from './qrPresets';

export interface QrMatrix {
  size: number;
  data: Uint8Array;
}

export function createQrMatrix(text: string): QrMatrix {
  const safeText = text.trim() || 'https://clarity.studio';
  const qr = QRCode.create(safeText, { errorCorrectionLevel: 'H' });
  return {
    size: qr.modules.size,
    data: qr.modules.data,
  };
}

function roundedRectPath(
  x: number,
  y: number,
  w: number,
  h: number,
  tl: number,
  tr: number,
  br: number,
  bl: number,
): string {
  const maxR = Math.min(w, h) / 2;
  const rTL = Math.min(Math.max(0, tl), maxR);
  const rTR = Math.min(Math.max(0, tr), maxR);
  const rBR = Math.min(Math.max(0, br), maxR);
  const rBL = Math.min(Math.max(0, bl), maxR);

  return [
    `M${(x + rTL).toFixed(3)} ${y.toFixed(3)}`,
    `H${(x + w - rTR).toFixed(3)}`,
    rTR > 0 ? `A${rTR.toFixed(3)} ${rTR.toFixed(3)} 0 0 1 ${(x + w).toFixed(3)} ${(y + rTR).toFixed(3)}` : `L${(x + w).toFixed(3)} ${y.toFixed(3)}`,
    `V${(y + h - rBR).toFixed(3)}`,
    rBR > 0 ? `A${rBR.toFixed(3)} ${rBR.toFixed(3)} 0 0 1 ${(x + w - rBR).toFixed(3)} ${(y + h).toFixed(3)}` : `L${(x + w).toFixed(3)} ${(y + h).toFixed(3)}`,
    `H${(x + rBL).toFixed(3)}`,
    rBL > 0 ? `A${rBL.toFixed(3)} ${rBL.toFixed(3)} 0 0 1 ${x.toFixed(3)} ${(y + h - rBL).toFixed(3)}` : `L${x.toFixed(3)} ${(y + h).toFixed(3)}`,
    `V${(y + rTL).toFixed(3)}`,
    rTL > 0 ? `A${rTL.toFixed(3)} ${rTL.toFixed(3)} 0 0 1 ${(x + rTL).toFixed(3)} ${y.toFixed(3)}` : `L${x.toFixed(3)} ${y.toFixed(3)}`,
    'Z',
  ].join('');
}

type EyePosition = 'tl' | 'tr' | 'bl';

function eyeCornerRadii(shape: EyeShape, pos: EyePosition, size: number, isInner: boolean): [number, number, number, number] {
  if (shape === 'square') return [0, 0, 0, 0];
  if (shape === 'circle') {
    const r = size / 2;
    return [r, r, r, r];
  }
  if (shape === 'rounded') {
    const r = isInner ? 0.72 : 1.55;
    return [r, r, r, r];
  }
  // leaf: 3 rounded corners + 1 sharper inner corner pointing toward QR center
  const big = isInner ? 0.95 : 2.25;
  const sharp = isInner ? 0.22 : 0.45;
  if (pos === 'tl') return [big, big, sharp, big];
  if (pos === 'tr') return [big, big, big, sharp];
  return [big, sharp, big, big];
}

export function buildEyeOuterPath(x: number, y: number, shape: EyeShape, pos: EyePosition): string {
  const [tl, tr, br, bl] = eyeCornerRadii(shape, pos, 7, false);
  const innerOffset = 1;
  const [itl, itr, ibr, ibl] = eyeCornerRadii(shape, pos, 5, true);
  const outer = roundedRectPath(x, y, 7, 7, tl, tr, br, bl);
  const inner = roundedRectPath(
    x + innerOffset,
    y + innerOffset,
    5,
    5,
    Math.max(0, itl - 0.15),
    Math.max(0, itr - 0.15),
    Math.max(0, ibr - 0.15),
    Math.max(0, ibl - 0.15),
  );
  return `${outer} ${inner}`;
}

export function buildEyeInnerPath(x: number, y: number, shape: EyeShape, pos: EyePosition): string {
  const [tl, tr, br, bl] = eyeCornerRadii(shape, pos, 3, true);
  return roundedRectPath(x + 2, y + 2, 3, 3, tl, tr, br, bl);
}

function isFinderModule(row: number, col: number, size: number): boolean {
  if (row < 7 && col < 7) return true;
  if (row < 7 && col >= size - 7) return true;
  if (row >= size - 7 && col < 7) return true;
  return false;
}

function isCenterCutoutModule(row: number, col: number, size: number, hasLogo: boolean): boolean {
  if (!hasLogo) return false;
  const center = size / 2;
  const half = Math.max(2.6, size * 0.115);
  return Math.abs(col + 0.5 - center) <= half && Math.abs(row + 0.5 - center) <= half;
}

export function buildModulesPath(
  matrix: QrMatrix,
  moduleShape: ModuleShape,
  hasCenterLogo: boolean,
  offsetX = 0,
  offsetY = 0,
): string {
  const { size, data } = matrix;
  const parts: string[] = [];

  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      if (!data[row * size + col]) continue;
      if (isFinderModule(row, col, size)) continue;
      if (isCenterCutoutModule(row, col, size, hasCenterLogo)) continue;

      const x = offsetX + col;
      const y = offsetY + row;

      if (moduleShape === 'square') {
        parts.push(`M${x.toFixed(2)} ${y.toFixed(2)}h1.02v1.02h-1.02z`);
      } else if (moduleShape === 'rounded') {
        parts.push(roundedRectPath(x + 0.06, y + 0.06, 0.88, 0.88, 0.28, 0.28, 0.28, 0.28));
      } else {
        const r = 0.42;
        const cx = x + 0.5;
        const cy = y + 0.5;
        parts.push(
          `M${(cx - r).toFixed(3)} ${cy.toFixed(3)}a${r} ${r} 0 1 0 ${(r * 2).toFixed(3)} 0a${r} ${r} 0 1 0 -${(r * 2).toFixed(3)} 0`,
        );
      }
    }
  }

  return parts.join('');
}

export interface QrRenderSpec {
  matrix: QrMatrix;
  viewWidth: number;
  viewHeight: number;
  cardX: number;
  cardY: number;
  cardSize: number;
  qrOffsetX: number;
  qrOffsetY: number;
  bannerY: number;
  bannerHeight: number;
  hasLogo: boolean;
  centerBadgeSize: number;
  modulesPath: string;
  eyes: {
    pos: EyePosition;
    outerPath: string;
    innerPath: string;
    outerFill: string;
    innerFill: string;
  }[];
  bodyFill: string;
  frameFill: string;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildQrRenderSpec(
  text: string,
  mode: QrMode,
  style: QrStyleConfig,
  gradientPrefix = 'qr',
): QrRenderSpec {
  const matrix = createQrMatrix(text);
  const size = matrix.size;
  const quiet = 2.2;
  const innerCardSize = size + quiet * 2;
  const hasFrame = style.frameStyle !== 'none';
  const hasBanner = style.frameStyle === 'banner';
  const framePad = hasFrame ? Math.max(1.8, size * 0.065) : 0;
  const bannerHeight = hasBanner ? Math.max(5.8, size * 0.21) : 0;

  const viewWidth = innerCardSize + framePad * 2;
  const viewHeight = innerCardSize + framePad * 2 + bannerHeight;
  const cardX = framePad;
  const cardY = framePad;
  const qrOffsetX = cardX + quiet;
  const qrOffsetY = cardY + quiet;
  const bannerY = cardY + innerCardSize;

  const resolvedIcon = resolveCenterIconId(style.centerIcon, mode);
  const hasLogo = Boolean(
    (style.centerIcon === 'custom' && style.customLogoDataUrl) || resolvedIcon,
  );
  const centerBadgeSize = Math.max(5.2, size * 0.22);

  const bodyFill = style.gradientTo ? `url(#${gradientPrefix}-body-grad)` : style.color;
  const frameFill = style.frameGradientTo ? `url(#${gradientPrefix}-frame-grad)` : style.frameColor;

  const eyeDefs: { pos: EyePosition; x: number; y: number }[] = [
    { pos: 'tl', x: qrOffsetX, y: qrOffsetY },
    { pos: 'tr', x: qrOffsetX + size - 7, y: qrOffsetY },
    { pos: 'bl', x: qrOffsetX, y: qrOffsetY + size - 7 },
  ];

  const eyes = eyeDefs.map((eye) => {
    let outerFill = bodyFill;
    let innerFill = bodyFill;

    if (style.eyeAccentColor && style.accentCornerMode === 'all') {
      outerFill = style.eyeAccentColor;
      innerFill = style.eyeAccentColor;
    } else if (style.eyeAccentColor && style.accentCornerMode === 'diagonal') {
      if (eye.pos === 'tl') {
        outerFill = bodyFill;
        innerFill = style.eyeAccentColor;
      } else if (eye.pos === 'bl') {
        outerFill = bodyFill;
        innerFill = style.eyeAccentColor;
      }
    }

    return {
      pos: eye.pos,
      outerPath: buildEyeOuterPath(eye.x, eye.y, style.eyeShape, eye.pos),
      innerPath: buildEyeInnerPath(eye.x, eye.y, style.eyeShape, eye.pos),
      outerFill,
      innerFill,
    };
  });

  const modulesPath = buildModulesPath(matrix, style.moduleShape, hasLogo, qrOffsetX, qrOffsetY);

  return {
    matrix,
    viewWidth,
    viewHeight,
    cardX,
    cardY,
    cardSize: innerCardSize,
    qrOffsetX,
    qrOffsetY,
    bannerY,
    bannerHeight,
    hasLogo,
    centerBadgeSize,
    modulesPath,
    eyes,
    bodyFill,
    frameFill,
  };
}

export function buildStandaloneQrSvg(
  text: string,
  mode: QrMode,
  style: QrStyleConfig,
  exportWidth = 1080,
): string {
  const spec = buildQrRenderSpec(text, mode, style, 'exp');
  const exportHeight = Math.round((exportWidth * spec.viewHeight) / spec.viewWidth);
  const outerRadius = Math.max(1.8, spec.viewWidth * 0.065);
  const innerRadius = Math.max(1.1, spec.cardSize * 0.04);

  const defs: string[] = [];
  if (style.gradientTo) {
    defs.push(
      `<linearGradient id="exp-body-grad" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="${escapeXml(style.color)}"/><stop offset="100%" stop-color="${escapeXml(style.gradientTo)}"/></linearGradient>`,
    );
  }
  if (style.frameGradientTo) {
    defs.push(
      `<linearGradient id="exp-frame-grad" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="${escapeXml(style.frameColor)}"/><stop offset="100%" stop-color="${escapeXml(style.frameGradientTo)}"/></linearGradient>`,
    );
  }

  let frameSvg = '';
  if (style.frameStyle !== 'none') {
    frameSvg += `<rect x="0" y="0" width="${spec.viewWidth}" height="${spec.viewHeight}" rx="${outerRadius.toFixed(2)}" fill="${spec.frameFill}"/>`;
    frameSvg += `<rect x="${spec.cardX}" y="${spec.cardY}" width="${spec.cardSize}" height="${spec.cardSize}" rx="${innerRadius.toFixed(2)}" fill="#ffffff"/>`;
  } else {
    frameSvg += `<rect x="0" y="0" width="${spec.viewWidth}" height="${spec.viewHeight}" rx="${innerRadius.toFixed(2)}" fill="#ffffff"/>`;
  }

  let bannerSvg = '';
  if (style.frameStyle === 'banner') {
    const label = escapeXml((style.frameText || 'Scan Me').slice(0, 26));
    const fontSize = Math.max(2.1, spec.bannerHeight * 0.44);
    const textY = spec.bannerY + spec.bannerHeight * 0.62;
    bannerSvg = `<text x="${(spec.viewWidth / 2).toFixed(2)}" y="${textY.toFixed(2)}" text-anchor="middle" font-family="Manrope, Arial, sans-serif" font-weight="800" font-size="${fontSize.toFixed(2)}" fill="${escapeXml(style.frameTextColor)}">${label}</text>`;
  }

  let logoSvg = '';
  if (spec.hasLogo) {
    const cx = spec.qrOffsetX + spec.matrix.size / 2;
    const cy = spec.qrOffsetY + spec.matrix.size / 2;
    const bs = spec.centerBadgeSize;
    const bx = cx - bs / 2;
    const by = cy - bs / 2;
    const br = bs * 0.28;
    const padBg = `<rect x="${bx.toFixed(2)}" y="${by.toFixed(2)}" width="${bs.toFixed(2)}" height="${bs.toFixed(2)}" rx="${br.toFixed(2)}" fill="#ffffff"/>`;

    if (style.centerIcon === 'custom' && style.customLogoDataUrl) {
      const imgPad = bs * 0.14;
      const imgSize = bs - imgPad * 2;
      logoSvg = `${padBg}<image href="${escapeXml(style.customLogoDataUrl)}" x="${(bx + imgPad).toFixed(2)}" y="${(by + imgPad).toFixed(2)}" width="${imgSize.toFixed(2)}" height="${imgSize.toFixed(2)}" preserveAspectRatio="xMidYMid meet"/>`;
    } else {
      const iconId = resolveCenterIconId(style.centerIcon, mode);
      const iconDef = CENTER_ICONS.find((i) => i.id === iconId);
      if (iconDef) {
        const iconBox = bs * 0.64;
        const scale = iconBox / 24;
        const tx = cx - iconBox / 2;
        const ty = cy - iconBox / 2;
        const iconColor = style.eyeAccentColor || style.color;
        const paths = iconDef.paths
          .map(
            (d) =>
              `<path d="${d}" fill="none" stroke="${escapeXml(iconColor)}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>`,
          )
          .join('');
        logoSvg = `${padBg}<g transform="translate(${tx.toFixed(2)} ${ty.toFixed(2)}) scale(${scale.toFixed(4)})">${paths}</g>`;
      }
    }
  }

  const eyesSvg = spec.eyes
    .map(
      (eye) =>
        `<path d="${eye.outerPath}" fill="${eye.outerFill}" fill-rule="evenodd"/><path d="${eye.innerPath}" fill="${eye.innerFill}"/>`,
    )
    .join('');

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${exportWidth}" height="${exportHeight}" viewBox="0 0 ${spec.viewWidth.toFixed(2)} ${spec.viewHeight.toFixed(2)}">`,
    defs.length ? `<defs>${defs.join('')}</defs>` : '',
    frameSvg,
    `<path d="${spec.modulesPath}" fill="${spec.bodyFill}"/>`,
    eyesSvg,
    logoSvg,
    bannerSvg,
    '</svg>',
  ].join('');
}

export async function renderQrPngDataUrl(
  text: string,
  mode: QrMode,
  style: QrStyleConfig,
  exportWidth = 1080,
): Promise<string> {
  const svgString = buildStandaloneQrSvg(text, mode, style, exportWidth);
  const spec = buildQrRenderSpec(text, mode, style);
  const exportHeight = Math.round((exportWidth * spec.viewHeight) / spec.viewWidth);

  const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
  const blobUrl = URL.createObjectURL(svgBlob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Gagal merender gambar QR.'));
      image.src = blobUrl;
    });

    const canvas = document.createElement('canvas');
    canvas.width = exportWidth;
    canvas.height = exportHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas tidak tersedia.');

    ctx.drawImage(img, 0, 0, exportWidth, exportHeight);
    return canvas.toDataURL('image/png');
  } finally {
    URL.revokeObjectURL(blobUrl);
  }
}
