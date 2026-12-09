import { CenterIconId, QrMode, QrStyleConfig } from '@/types/qr';

export interface ColorTheme {
  id: string;
  label: string;
  color: string;
  gradientTo: string | null;
  eyeAccentColor: string | null;
  accentCornerMode: 'none' | 'all' | 'diagonal';
  preview: string;
}

export interface QrPreset {
  id: string;
  label: string;
  badge: string;
  style: Partial<QrStyleConfig>;
}

export interface CenterIconDef {
  id: CenterIconId;
  label: string;
  paths: string[];
}

export const COLOR_THEMES: ColorTheme[] = [
  {
    id: 'navy',
    label: 'Biru Navy',
    color: '#102f50',
    gradientTo: null,
    eyeAccentColor: null,
    accentCornerMode: 'none',
    preview: '#1d63c8',
  },
  {
    id: 'navy-gold',
    label: 'Navy Emas',
    color: '#1e293b',
    gradientTo: null,
    eyeAccentColor: '#d9933a',
    accentCornerMode: 'diagonal',
    preview: 'linear-gradient(135deg, #1e293b 52%, #d9933a 52%)',
  },
  {
    id: 'black-red',
    label: 'Hitam Merah',
    color: '#111827',
    gradientTo: null,
    eyeAccentColor: '#dc2626',
    accentCornerMode: 'all',
    preview: 'linear-gradient(135deg, #111827 52%, #dc2626 52%)',
  },
  {
    id: 'ocean',
    label: 'Gradasi Biru',
    color: '#1554b3',
    gradientTo: '#0284c7',
    eyeAccentColor: null,
    accentCornerMode: 'none',
    preview: 'linear-gradient(135deg, #1554b3, #0284c7)',
  },
  {
    id: 'emerald',
    label: 'Hijau Segar',
    color: '#0d6e43',
    gradientTo: '#16a34a',
    eyeAccentColor: null,
    accentCornerMode: 'none',
    preview: 'linear-gradient(135deg, #0d6e43, #16a34a)',
  },
  {
    id: 'crimson',
    label: 'Merah Marun',
    color: '#dc2626',
    gradientTo: '#7f1d1d',
    eyeAccentColor: null,
    accentCornerMode: 'none',
    preview: 'linear-gradient(135deg, #dc2626, #7f1d1d)',
  },
  {
    id: 'sunset',
    label: 'Gradasi Sunset',
    color: '#ec4899',
    gradientTo: '#4f46e5',
    eyeAccentColor: null,
    accentCornerMode: 'none',
    preview: 'linear-gradient(135deg, #ec4899, #4f46e5)',
  },
  {
    id: 'orange',
    label: 'Oranye Hangat',
    color: '#ea580c',
    gradientTo: '#f59e0b',
    eyeAccentColor: null,
    accentCornerMode: 'none',
    preview: 'linear-gradient(135deg, #ea580c, #f59e0b)',
  },
];

export const DEFAULT_QR_STYLE: QrStyleConfig = {
  presetId: 'navy-gold',
  color: '#1e293b',
  gradientTo: null,
  eyeAccentColor: '#d9933a',
  accentCornerMode: 'diagonal',
  moduleShape: 'square',
  eyeShape: 'square',
  frameStyle: 'none',
  frameColor: '#1554b3',
  frameGradientTo: null,
  frameText: 'Scan Me',
  frameTextColor: '#ffffff',
  centerIcon: 'none',
  customLogoDataUrl: null,
};

export const QR_PRESETS: QrPreset[] = [
  {
    id: 'navy-gold',
    label: 'Aksen Emas',
    badge: 'Simpel',
    style: {
      color: '#1e293b',
      gradientTo: null,
      eyeAccentColor: '#d9933a',
      accentCornerMode: 'diagonal',
      moduleShape: 'square',
      eyeShape: 'square',
      frameStyle: 'none',
      centerIcon: 'none',
    },
  },
  {
    id: 'banner-biru',
    label: 'Banner Biru',
    badge: 'Populer',
    style: {
      color: '#1554b3',
      gradientTo: '#0284c7',
      eyeAccentColor: null,
      accentCornerMode: 'none',
      moduleShape: 'rounded',
      eyeShape: 'leaf',
      frameStyle: 'banner',
      frameColor: '#1554b3',
      frameGradientTo: '#0284c7',
      frameTextColor: '#ffffff',
      centerIcon: 'auto',
    },
  },
  {
    id: 'kontras-merah',
    label: 'Kontras Merah',
    badge: 'Tegas',
    style: {
      color: '#111827',
      gradientTo: null,
      eyeAccentColor: '#dc2626',
      accentCornerMode: 'all',
      moduleShape: 'rounded',
      eyeShape: 'square',
      frameStyle: 'banner',
      frameColor: '#111827',
      frameGradientTo: null,
      frameTextColor: '#ffffff',
      centerIcon: 'auto',
    },
  },
  {
    id: 'dots-sunset',
    label: 'Titik Gradasi',
    badge: 'Estetik',
    style: {
      color: '#ec4899',
      gradientTo: '#4f46e5',
      eyeAccentColor: null,
      accentCornerMode: 'none',
      moduleShape: 'dots',
      eyeShape: 'leaf',
      frameStyle: 'banner',
      frameColor: '#ec4899',
      frameGradientTo: '#4f46e5',
      frameTextColor: '#ffffff',
      centerIcon: 'auto',
    },
  },
  {
    id: 'hijau-bulat',
    label: 'Lingkaran Hijau',
    badge: 'Segar',
    style: {
      color: '#111827',
      gradientTo: null,
      eyeAccentColor: null,
      accentCornerMode: 'none',
      moduleShape: 'dots',
      eyeShape: 'circle',
      frameStyle: 'banner',
      frameColor: '#059669',
      frameGradientTo: '#10b981',
      frameTextColor: '#ffffff',
      centerIcon: 'auto',
    },
  },
  {
    id: 'klasik',
    label: 'Klasik Polos',
    badge: 'Minimal',
    style: {
      color: '#102f50',
      gradientTo: null,
      eyeAccentColor: null,
      accentCornerMode: 'none',
      moduleShape: 'square',
      eyeShape: 'square',
      frameStyle: 'none',
      centerIcon: 'none',
    },
  },
];

export const CENTER_ICONS: CenterIconDef[] = [
  {
    id: 'link',
    label: 'Link',
    paths: [
      'M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71',
      'M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71',
    ],
  },
  {
    id: 'pdf',
    label: 'PDF',
    paths: [
      'M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z',
      'M14 2v6h6',
      'M8 13h8',
      'M8 17h5',
    ],
  },
  {
    id: 'image',
    label: 'Gambar',
    paths: [
      'M19 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2z',
      'M8.5 10a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z',
      'M21 15l-5-5L5 21',
    ],
  },
  {
    id: 'audio',
    label: 'Audio',
    paths: [
      'M9 18V5l12-2v13',
      'M6 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
      'M18 19a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
    ],
  },
  {
    id: 'file',
    label: 'File',
    paths: [
      'M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48',
    ],
  },
  {
    id: 'play',
    label: 'Play',
    paths: ['M6 4l14 8-14 8V4z'],
  },
  {
    id: 'wifi',
    label: 'WiFi',
    paths: [
      'M5 12.55a11 11 0 0 1 14.08 0',
      'M1.42 9a16 16 0 0 1 21.16 0',
      'M8.53 16.11a6 6 0 0 1 6.95 0',
      'M12 20h.01',
    ],
  },
  {
    id: 'pin',
    label: 'Lokasi',
    paths: [
      'M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z',
      'M12 13a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
    ],
  },
  {
    id: 'star',
    label: 'Bintang',
    paths: [
      'M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z',
    ],
  },
];

export function defaultBannerTextForMode(mode: QrMode): string {
  switch (mode) {
    case 'pdf':
      return 'Buka PDF';
    case 'image':
      return 'Lihat Gambar';
    case 'audio':
      return 'Putar Audio';
    case 'file':
      return 'Unduh File';
    default:
      return 'Scan Me';
  }
}

export function resolveCenterIconId(icon: CenterIconId, mode: QrMode): Exclude<CenterIconId, 'none' | 'auto' | 'custom'> | null {
  if (icon === 'none' || icon === 'custom') return null;
  if (icon === 'auto') return mode;
  return icon;
}
