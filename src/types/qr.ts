export type QrMode = 'link' | 'pdf' | 'image' | 'audio' | 'file';

export type ModuleShape = 'square' | 'rounded' | 'dots';
export type EyeShape = 'square' | 'rounded' | 'circle' | 'leaf';
export type FrameStyle = 'none' | 'simple' | 'banner';
export type CenterIconId =
  | 'none'
  | 'auto'
  | 'link'
  | 'pdf'
  | 'image'
  | 'audio'
  | 'file'
  | 'play'
  | 'wifi'
  | 'pin'
  | 'star'
  | 'custom';

export interface QrStyleConfig {
  presetId: string;
  color: string;
  gradientTo: string | null;
  eyeAccentColor: string | null;
  accentCornerMode: 'none' | 'all' | 'diagonal';
  moduleShape: ModuleShape;
  eyeShape: EyeShape;
  frameStyle: FrameStyle;
  frameColor: string;
  frameGradientTo: string | null;
  frameText: string;
  frameTextColor: string;
  centerIcon: CenterIconId;
  customLogoDataUrl: string | null;
}

export type UploadProvider = 'supabase' | 'local-server' | 'instant-cloud' | 'browser-only' | 'external-url';

export interface UploadedFileState {
  localId: string;
  name: string;
  size: number;
  mimeType: string;
  publicUrl: string;
  provider: UploadProvider;
  useViewerPage: boolean;
}

export interface SavedQr {
  id: string;
  name: string;
  url: string;
  targetUrl: string;
  mode: QrMode;
  color: string;
  style?: QrStyleConfig;
  fileMeta?: {
    localId?: string;
    name: string;
    size: number;
    mimeType: string;
    provider: UploadProvider;
    useViewerPage: boolean;
  };
  createdAt: string;
}

export interface MediaPayload {
  v: 1;
  mode: QrMode;
  name: string;
  url: string;
  mime?: string;
  size?: number;
}

export interface SupabaseUserConfig {
  url: string;
  anonKey: string;
  bucket: string;
}
