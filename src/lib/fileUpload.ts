import { createClient } from '@supabase/supabase-js';
import { MediaPayload, QrMode, SupabaseUserConfig, UploadProvider } from '@/types/qr';
import { saveLocalFile } from './fileStore';

const SUPABASE_CFG_KEY = 'clarity-qr-supabase-config';

export function getSupabaseConfig(): SupabaseUserConfig | null {
  const envUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
  const envKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
  const envBucket = (import.meta.env.VITE_SUPABASE_BUCKET as string | undefined) || 'qr-files';

  if (envUrl && envKey) {
    return { url: envUrl.trim(), anonKey: envKey.trim(), bucket: envBucket.trim() || 'qr-files' };
  }

  try {
    const raw = localStorage.getItem(SUPABASE_CFG_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SupabaseUserConfig>;
    if (parsed.url && parsed.anonKey) {
      return {
        url: parsed.url.trim(),
        anonKey: parsed.anonKey.trim(),
        bucket: (parsed.bucket || 'qr-files').trim(),
      };
    }
  } catch {
    // ignore invalid JSON
  }
  return null;
}

export function saveSupabaseConfig(config: SupabaseUserConfig | null): void {
  if (!config || !config.url.trim() || !config.anonKey.trim()) {
    localStorage.removeItem(SUPABASE_CFG_KEY);
    return;
  }
  localStorage.setItem(
    SUPABASE_CFG_KEY,
    JSON.stringify({
      url: config.url.trim(),
      anonKey: config.anonKey.trim(),
      bucket: (config.bucket || 'qr-files').trim(),
    }),
  );
}

export function hasEnvSupabase(): boolean {
  return Boolean(import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY);
}

function toBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(b64: string): string {
  const padded = b64.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function buildViewerUrl(payload: MediaPayload, originOverride?: string): string {
  const origin = (originOverride || window.location.origin).replace(/\/+$/, '');
  const compact: Record<string, unknown> = {
    v: 1,
    m: payload.mode,
    n: payload.name,
    u: payload.url,
  };
  if (payload.mime) compact.t = payload.mime;
  if (typeof payload.size === 'number' && payload.size > 0) compact.s = payload.size;

  const encoded = toBase64Url(JSON.stringify(compact));
  return `${origin}/?v=${encoded}`;
}

export function decodeViewerPayload(encoded: string): MediaPayload | null {
  try {
    const json = fromBase64Url(encoded);
    const data = JSON.parse(json) as {
      v?: number;
      m?: QrMode;
      mode?: QrMode;
      n?: string;
      name?: string;
      u?: string;
      url?: string;
      t?: string;
      mime?: string;
      s?: number;
      size?: number;
    };
    const url = data.u || data.url;
    const mode = data.m || data.mode || 'file';
    const name = data.n || data.name || 'File QR';
    if (!url) return null;
    return {
      v: 1,
      mode,
      name,
      url,
      mime: data.t || data.mime,
      size: data.s || data.size,
    };
  } catch {
    return null;
  }
}

export function normalizeExternalFileUrl(raw: string): {
  directUrl: string;
  previewEmbedUrl?: string;
  isGoogleDrive?: boolean;
} {
  const trimmed = raw.trim();
  if (!trimmed) return { directUrl: '' };

  // Google Drive share links: https://drive.google.com/file/d/<ID>/view...
  const driveFileMatch = trimmed.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/);
  if (driveFileMatch) {
    const id = driveFileMatch[1];
    return {
      directUrl: `https://drive.google.com/uc?export=download&id=${id}`,
      previewEmbedUrl: `https://drive.google.com/file/d/${id}/preview`,
      isGoogleDrive: true,
    };
  }

  const driveOpenMatch = trimmed.match(/drive\.google\.com\/open\?id=([a-zA-Z0-9_-]+)/);
  if (driveOpenMatch) {
    const id = driveOpenMatch[1];
    return {
      directUrl: `https://drive.google.com/uc?export=download&id=${id}`,
      previewEmbedUrl: `https://drive.google.com/file/d/${id}/preview`,
      isGoogleDrive: true,
    };
  }

  // Dropbox links: replace dl=0 with raw=1
  if (trimmed.includes('dropbox.com/')) {
    try {
      const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
      const url = new URL(withScheme);
      url.searchParams.delete('dl');
      url.searchParams.set('raw', '1');
      return { directUrl: url.toString() };
    } catch {
      return { directUrl: trimmed };
    }
  }

  return { directUrl: trimmed };
}

export function formatFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export interface UploadResult {
  localId: string;
  publicUrl: string;
  viewerOrigin: string;
  provider: UploadProvider;
  statusMessage: string;
}

async function trySupabaseUpload(file: File, cfg: SupabaseUserConfig): Promise<string> {
  const supabase = createClient(cfg.url, cfg.anonKey);
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_') || 'file';
  const objectPath = `public/${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${safeName}`;

  const { error } = await supabase.storage.from(cfg.bucket).upload(objectPath, file, {
    contentType: file.type || 'application/octet-stream',
    upsert: false,
  });

  if (error) {
    throw new Error(error.message);
  }

  const { data } = supabase.storage.from(cfg.bucket).getPublicUrl(objectPath);
  if (!data?.publicUrl) {
    throw new Error('Gagal mendapatkan URL publik Supabase.');
  }
  return data.publicUrl;
}

async function tryLocalServerUpload(file: File): Promise<{ publicUrl: string; lanOrigin: string } | null> {
  try {
    const res = await fetch('/api/local-upload', {
      method: 'POST',
      headers: {
        'x-file-name': encodeURIComponent(file.name),
        'content-type': file.type || 'application/octet-stream',
      },
      body: file,
    });
    const contentType = res.headers.get('content-type') || '';
    if (!res.ok || !contentType.includes('application/json')) {
      return null;
    }
    const json = (await res.json()) as { ok?: boolean; relativePath?: string; lanOrigin?: string };
    if (!json.ok || !json.relativePath) {
      return null;
    }
    const isLocalhost =
      window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
    const baseOrigin = isLocalhost && json.lanOrigin ? json.lanOrigin : window.location.origin;
    return {
      publicUrl: `${baseOrigin}${json.relativePath}`,
      lanOrigin: baseOrigin,
    };
  } catch {
    return null;
  }
}

async function tryInstantCloudUpload(file: File): Promise<string | null> {
  try {
    const formData = new FormData();
    formData.append('file', file);
    const res = await fetch('https://tmpfiles.org/api/v1/upload', {
      method: 'POST',
      body: formData,
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { status?: string; data?: { url?: string } };
    const rawUrl = json?.data?.url;
    if (!rawUrl) return null;
    // Convert page URL https://tmpfiles.org/1234/file.pdf -> direct download https://tmpfiles.org/dl/1234/file.pdf
    return rawUrl.replace('://tmpfiles.org/', '://tmpfiles.org/dl/').replace('http://', 'https://');
  } catch {
    return null;
  }
}

export async function uploadMediaFile(file: File): Promise<UploadResult> {
  const localId = crypto.randomUUID();
  await saveLocalFile(localId, file);

  // 1. Supabase Storage (permanent cloud)
  const supabaseCfg = getSupabaseConfig();
  if (supabaseCfg) {
    try {
      const publicUrl = await trySupabaseUpload(file, supabaseCfg);
      return {
        localId,
        publicUrl,
        viewerOrigin: window.location.origin,
        provider: 'supabase',
        statusMessage: 'Terupload permanen ke Supabase Storage. Siap di-scan dari perangkat mana saja.',
      };
    } catch (err) {
      // Continue to fallbacks if Supabase upload fails, while keeping note
      const message = err instanceof Error ? err.message : 'Supabase gagal';
      const localRes = await tryLocalServerUpload(file);
      if (localRes) {
        return {
          localId,
          publicUrl: localRes.publicUrl,
          viewerOrigin: localRes.lanOrigin,
          provider: 'local-server',
          statusMessage: `Supabase gagal (${message}), memakai server lokal Wi-Fi.`,
        };
      }
    }
  }

  // 2. Local Vite dev/preview server (works for laptop + phone on same Wi-Fi)
  const localRes = await tryLocalServerUpload(file);
  if (localRes) {
    return {
      localId,
      publicUrl: localRes.publicUrl,
      viewerOrigin: localRes.lanOrigin,
      provider: 'local-server',
      statusMessage: 'File aktif di server lokal. Bisa di-scan langsung dari HP di Wi-Fi yang sama.',
    };
  }

  // 3. Instant public cloud fallback (zero-config when deployed statically)
  const cloudUrl = await tryInstantCloudUpload(file);
  if (cloudUrl) {
    return {
      localId,
      publicUrl: cloudUrl,
      viewerOrigin: window.location.origin,
      provider: 'instant-cloud',
      statusMessage:
        'Terupload ke Cloud Instan (aktif ±60 menit). Sambungkan Supabase di pengaturan untuk link permanen.',
    };
  }

  // 4. Offline / browser-only fallback
  return {
    localId,
    publicUrl: '',
    viewerOrigin: window.location.origin,
    provider: 'browser-only',
    statusMessage:
      'Gagal upload ke cloud (cek internet atau ukuran file). File tersimpan di browser untuk preview lokal, atau tempel Link File.',
  };
}

export function inferModeFromFile(file: File): QrMode {
  const type = file.type.toLowerCase();
  const name = file.name.toLowerCase();
  if (type === 'application/pdf' || name.endsWith('.pdf')) return 'pdf';
  if (type.startsWith('image/') || /\.(png|jpe?g|webp|gif|svg)$/.test(name)) return 'image';
  if (type.startsWith('audio/') || /\.(mp3|wav|ogg|m4a|aac|flac)$/.test(name)) return 'audio';
  return 'file';
}
