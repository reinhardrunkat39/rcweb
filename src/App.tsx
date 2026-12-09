import { ChangeEvent, DragEvent, FormEvent, useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  Clock3,
  Cloud,
  Copy,
  Download,
  Eye,
  FileText,
  Frame,
  Image as ImageIcon,
  Link2,
  LockKeyhole,
  LogOut,
  MapPin,
  Music,
  Palette,
  Paperclip,
  Play,
  Plus,
  QrCode,
  RotateCcw,
  Shapes,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
  Upload,
  Wifi,
  X,
} from 'lucide-react';
import {
  CenterIconId,
  EyeShape,
  FrameStyle,
  MediaPayload,
  ModuleShape,
  QrMode,
  QrStyleConfig,
  SavedQr,
  UploadedFileState,
} from '@/types/qr';
import {
  COLOR_THEMES,
  DEFAULT_QR_STYLE,
  QR_PRESETS,
  defaultBannerTextForMode,
} from '@/lib/qrPresets';
import { buildStandaloneQrSvg, renderQrPngDataUrl } from '@/lib/qrRenderer';
import {
  buildViewerUrl,
  decodeViewerPayload,
  formatFileSize,
  getSupabaseConfig,
  inferModeFromFile,
  normalizeExternalFileUrl,
  uploadMediaFile,
} from '@/lib/fileUpload';
import { deleteLocalFile, getLocalFile } from '@/lib/fileStore';
import { CustomQrPreview } from '@/components/CustomQrPreview';
import { MediaViewer } from '@/components/MediaViewer';
import { CloudSettingsModal } from '@/components/CloudSettingsModal';

const STORAGE_KEY = 'clarity-qr-history';
const SESSION_KEY = 'clarity-qr-session';
const DEFAULT_URL = 'https://clarity.studio/welcome';

const MODES: { id: QrMode; label: string; icon: typeof Link2; accept: string }[] = [
  { id: 'link', label: 'Link', icon: Link2, accept: '' },
  { id: 'pdf', label: 'PDF', icon: FileText, accept: 'application/pdf,.pdf' },
  { id: 'image', label: 'Gambar', icon: ImageIcon, accept: 'image/*' },
  { id: 'audio', label: 'Audio', icon: Music, accept: 'audio/*,.mp3,.wav,.ogg,.m4a' },
  { id: 'file', label: 'File', icon: Paperclip, accept: '*/*' },
];

const MODULE_SHAPES: { id: ModuleShape; label: string }[] = [
  { id: 'square', label: 'Kotak' },
  { id: 'rounded', label: 'Halus' },
  { id: 'dots', label: 'Titik' },
];

const EYE_SHAPES: { id: EyeShape; label: string }[] = [
  { id: 'square', label: 'Kotak' },
  { id: 'rounded', label: 'Tumpul' },
  { id: 'circle', label: 'Bulat' },
  { id: 'leaf', label: 'Daun' },
];

const FRAME_STYLES: { id: FrameStyle; label: string }[] = [
  { id: 'none', label: 'Tanpa' },
  { id: 'simple', label: 'Polos' },
  { id: 'banner', label: 'Banner' },
];

const ICON_CHOICES: { id: CenterIconId; label: string; icon?: typeof Link2 }[] = [
  { id: 'none', label: 'Tanpa' },
  { id: 'auto', label: 'Otomatis', icon: Sparkles },
  { id: 'play', label: 'Play', icon: Play },
  { id: 'wifi', label: 'WiFi', icon: Wifi },
  { id: 'pin', label: 'Lokasi', icon: MapPin },
  { id: 'star', label: 'Bintang', icon: Star },
];

function providerBadgeLabel(provider: UploadedFileState['provider']): string {
  switch (provider) {
    case 'supabase':
      return 'Supabase Permanen';
    case 'local-server':
      return 'Server Lokal Wi-Fi';
    case 'instant-cloud':
      return 'Cloud Instan';
    case 'external-url':
      return 'Link Eksternal';
    default:
      return 'Browser Lokal';
  }
}

function App() {
  // Check if opened via scanned QR (?v=...) -> show MediaViewer directly without login
  const scannedPayload = useMemo<MediaPayload | null>(() => {
    const params = new URLSearchParams(window.location.search);
    const v = params.get('v');
    return v ? decodeViewerPayload(v) : null;
  }, []);

  const [isLoggedIn, setIsLoggedIn] = useState(() => sessionStorage.getItem(SESSION_KEY) === 'true');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');

  const [mode, setMode] = useState<QrMode>('link');
  const [fileSourceTab, setFileSourceTab] = useState<'upload' | 'url'>('upload');
  const [name, setName] = useState('Website utama');
  const [linkInput, setLinkInput] = useState(DEFAULT_URL);
  const [externalFileUrl, setExternalFileUrl] = useState('');
  const [uploadedFile, setUploadedFile] = useState<UploadedFileState | null>(null);
  const [viewerOrigin, setViewerOrigin] = useState<string>(() => window.location.origin);
  const [useViewerPage, setUseViewerPage] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const [qrStyle, setQrStyle] = useState<QrStyleConfig>(DEFAULT_QR_STYLE);
  const [customSection, setCustomSection] = useState<'preset' | 'shape' | 'color' | 'frame'>('preset');
  const [isExporting, setIsExporting] = useState(false);
  const [notice, setNotice] = useState('');
  const [errorNotice, setErrorNotice] = useState('');
  const [copied, setCopied] = useState(false);
  const [showCloudModal, setShowCloudModal] = useState(false);
  const [hasSupabase, setHasSupabase] = useState(() => Boolean(getSupabaseConfig()));

  // In-app file preview state
  const [previewMedia, setPreviewMedia] = useState<{
    payload: MediaPayload;
    localBlobUrl?: string;
  } | null>(null);

  const [history, setHistory] = useState<SavedQr[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? (JSON.parse(saved) as SavedQr[]) : [];
    } catch {
      return [];
    }
  });

  const dateFormatter = useMemo(
    () => new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }),
    [],
  );

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(history));
    } catch {
      // ignore quota errors
    }
  }, [history]);

  // Clean up local blob URL when closing in-app preview
  useEffect(() => {
    return () => {
      if (previewMedia?.localBlobUrl) {
        URL.revokeObjectURL(previewMedia.localBlobUrl);
      }
    };
  }, [previewMedia]);

  // Compute the exact target URL encoded inside the QR code
  const qrTargetUrl = useMemo(() => {
    if (mode === 'link') {
      return linkInput.trim();
    }

    if (fileSourceTab === 'upload') {
      if (!uploadedFile || !uploadedFile.publicUrl) return '';
      if (!useViewerPage) return uploadedFile.publicUrl;
      return buildViewerUrl(
        {
          v: 1,
          mode,
          name: name.trim() || uploadedFile.name,
          url: uploadedFile.publicUrl,
          mime: uploadedFile.mimeType,
          size: uploadedFile.size,
        },
        viewerOrigin,
      );
    }

    // fileSourceTab === 'url'
    const raw = externalFileUrl.trim();
    if (!raw) return '';
    const { directUrl } = normalizeExternalFileUrl(raw);
    if (!useViewerPage) return directUrl || raw;
    return buildViewerUrl({
      v: 1,
      mode,
      name: name.trim() || `File ${mode.toUpperCase()}`,
      url: raw,
    });
  }, [mode, linkInput, fileSourceTab, uploadedFile, useViewerPage, name, viewerOrigin, externalFileUrl]);

  if (scannedPayload) {
    return <MediaViewer payload={scannedPayload} />;
  }

  if (previewMedia) {
    return (
      <MediaViewer
        payload={previewMedia.payload}
        localBlobUrl={previewMedia.localBlobUrl}
        onBackToStudio={() => setPreviewMedia(null)}
      />
    );
  }

  function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const adminPassword = import.meta.env.VITE_ADMIN_PASSWORD || 'clarity';
    if (password !== adminPassword) {
      setLoginError('Password belum sesuai.');
      return;
    }
    sessionStorage.setItem(SESSION_KEY, 'true');
    setIsLoggedIn(true);
    setLoginError('');
  }

  function logout() {
    sessionStorage.removeItem(SESSION_KEY);
    setIsLoggedIn(false);
  }

  function switchMode(next: QrMode) {
    setMode(next);
    setNotice('');
    setErrorNotice('');
    setUploadedFile(null);
    setExternalFileUrl('');

    setQrStyle((prev) => ({
      ...prev,
      frameText:
        prev.frameText === 'Scan Me' ||
        prev.frameText.startsWith('Buka ') ||
        prev.frameText.startsWith('Lihat ') ||
        prev.frameText.startsWith('Putar ') ||
        prev.frameText.startsWith('Unduh ')
          ? defaultBannerTextForMode(next)
          : prev.frameText,
    }));

    if (next === 'link') {
      setName('Website utama');
      if (!linkInput.trim()) setLinkInput(DEFAULT_URL);
    } else {
      setName('');
    }
  }

  async function processUploadedFile(file: File) {
    setIsUploading(true);
    setNotice('');
    setErrorNotice('');

    // Auto-switch mode if user drops a PDF/Image/Audio into general File tab or mismatched tab
    const detectedMode = inferModeFromFile(file);
    const effectiveMode = mode === 'file' ? detectedMode : mode;
    if (mode === 'file' && detectedMode !== 'file') {
      setMode(detectedMode);
    }

    const baseName = file.name.replace(/\.[^.]+$/, '') || file.name;
    setName(baseName);
    setQrStyle((prev) => ({
      ...prev,
      frameText:
        prev.frameText === 'Scan Me' ||
        prev.frameText.startsWith('Buka ') ||
        prev.frameText.startsWith('Lihat ') ||
        prev.frameText.startsWith('Putar ') ||
        prev.frameText.startsWith('Unduh ')
          ? defaultBannerTextForMode(effectiveMode)
          : prev.frameText,
    }));

    try {
      const result = await uploadMediaFile(file);
      setViewerOrigin(result.viewerOrigin);
      setUploadedFile({
        localId: result.localId,
        name: file.name,
        size: file.size,
        mimeType: file.type || 'application/octet-stream',
        publicUrl: result.publicUrl,
        provider: result.provider,
        useViewerPage,
      });

      if (result.provider === 'browser-only') {
        setErrorNotice(result.statusMessage);
      } else {
        setNotice(result.statusMessage);
      }
    } catch {
      setErrorNotice('Gagal memproses file. Coba file lain atau gunakan tab Tempel Link File.');
    } finally {
      setIsUploading(false);
    }
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    void processUploadedFile(file);
    event.target.value = '';
  }

  function handleDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    setIsDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (!file) return;
    void processUploadedFile(file);
  }

  function handleCustomLogoUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setQrStyle((prev) => ({
          ...prev,
          centerIcon: 'custom',
          customLogoDataUrl: reader.result as string,
        }));
      }
    };
    reader.readAsDataURL(file);
    event.target.value = '';
  }

  function applyPreset(presetId: string) {
    const preset = QR_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setQrStyle((prev) => ({
      ...prev,
      presetId: preset.id,
      ...preset.style,
      frameText: prev.frameText || defaultBannerTextForMode(mode),
    }));
  }

  function applyTheme(themeId: string) {
    const theme = COLOR_THEMES.find((t) => t.id === themeId);
    if (!theme) return;
    setQrStyle((prev) => ({
      ...prev,
      color: theme.color,
      gradientTo: theme.gradientTo,
      eyeAccentColor: theme.eyeAccentColor,
      accentCornerMode: theme.accentCornerMode,
      frameColor: theme.color,
      frameGradientTo: theme.gradientTo,
    }));
  }

  async function downloadPng() {
    if (!qrTargetUrl) return;
    setIsExporting(true);
    try {
      const dataUrl = await renderQrPngDataUrl(qrTargetUrl, mode, qrStyle, 1080);
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `${name.trim() || 'custom-qr'}.png`;
      a.click();
    } catch {
      setErrorNotice('Gagal mengekspor PNG. Coba ulangi.');
    } finally {
      setIsExporting(false);
    }
  }

  function downloadSvg() {
    if (!qrTargetUrl) return;
    try {
      const svg = buildStandaloneQrSvg(qrTargetUrl, mode, qrStyle, 1080);
      const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${name.trim() || 'custom-qr'}.svg`;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setErrorNotice('Gagal mengekspor SVG. Link terlalu panjang atau tidak valid.');
    }
  }

  async function copyQrLink() {
    if (!qrTargetUrl) return;
    await navigator.clipboard.writeText(qrTargetUrl);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  }

  async function openInAppPreview() {
    if (mode === 'link') return;

    if (fileSourceTab === 'upload' && uploadedFile) {
      const localRecord = await getLocalFile(uploadedFile.localId);
      const blobUrl = localRecord ? URL.createObjectURL(localRecord.blob) : undefined;
      setPreviewMedia({
        payload: {
          v: 1,
          mode,
          name: name.trim() || uploadedFile.name,
          url: uploadedFile.publicUrl,
          mime: uploadedFile.mimeType,
          size: uploadedFile.size,
        },
        localBlobUrl: blobUrl,
      });
      return;
    }

    if (fileSourceTab === 'url' && externalFileUrl.trim()) {
      setPreviewMedia({
        payload: {
          v: 1,
          mode,
          name: name.trim() || `Preview ${mode.toUpperCase()}`,
          url: externalFileUrl.trim(),
        },
      });
    }
  }

  function saveQr() {
    if (!qrTargetUrl) {
      setErrorNotice('Isi link atau upload file dulu sebelum disimpan.');
      return;
    }
    const item: SavedQr = {
      id: crypto.randomUUID(),
      name: name.trim() || 'QR tanpa nama',
      url: qrTargetUrl,
      targetUrl: mode === 'link' ? linkInput.trim() : fileSourceTab === 'upload' ? uploadedFile?.publicUrl || '' : externalFileUrl.trim(),
      mode,
      color: qrStyle.color,
      style: qrStyle,
      fileMeta:
        mode !== 'link' && fileSourceTab === 'upload' && uploadedFile
          ? {
              localId: uploadedFile.localId,
              name: uploadedFile.name,
              size: uploadedFile.size,
              mimeType: uploadedFile.mimeType,
              provider: uploadedFile.provider,
              useViewerPage,
            }
          : mode !== 'link'
            ? {
                name: name.trim() || 'File eksternal',
                size: 0,
                mimeType: '',
                provider: 'external-url',
                useViewerPage,
              }
            : undefined,
      createdAt: new Date().toISOString(),
    };
    setHistory((items) => [item, ...items].slice(0, 20));
    setErrorNotice('');
    setNotice('QR & desain custom tersimpan di perangkat ini.');
  }

  function openSaved(item: SavedQr) {
    setMode(item.mode);
    setName(item.name);
    setNotice('');
    setErrorNotice('');

    if (item.style) {
      setQrStyle(item.style);
    } else {
      setQrStyle({
        ...DEFAULT_QR_STYLE,
        color: item.color || DEFAULT_QR_STYLE.color,
        eyeAccentColor: null,
        accentCornerMode: 'none',
      });
    }

    if (item.mode === 'link') {
      setLinkInput(item.targetUrl || item.url);
    } else if (item.fileMeta?.provider === 'external-url') {
      setFileSourceTab('url');
      setExternalFileUrl(item.targetUrl || item.url);
      setUseViewerPage(item.fileMeta.useViewerPage);
      setUploadedFile(null);
    } else if (item.fileMeta) {
      setFileSourceTab('upload');
      setUseViewerPage(item.fileMeta.useViewerPage);
      setUploadedFile({
        localId: item.fileMeta.localId || '',
        name: item.fileMeta.name,
        size: item.fileMeta.size,
        mimeType: item.fileMeta.mimeType,
        publicUrl: item.targetUrl || item.url,
        provider: item.fileMeta.provider,
        useViewerPage: item.fileMeta.useViewerPage,
      });
    } else {
      setFileSourceTab('url');
      setExternalFileUrl(item.url);
    }
  }

  function removeSaved(item: SavedQr) {
    if (item.fileMeta?.localId) {
      void deleteLocalFile(item.fileMeta.localId);
    }
    setHistory((items) => items.filter((saved) => saved.id !== item.id));
  }

  if (!isLoggedIn) {
    return (
      <main className="login-shell">
        <div className="ambient ambient-one" />
        <div className="ambient ambient-two" />
        <section className="login-card glass-panel">
          <Brand />
          <div className="login-icon">
            <LockKeyhole size={25} />
          </div>
          <p className="eyebrow">BY GIVEN</p>
          <h1>
            Tampa bekeng
            <br />
            <em>scan scan.</em>
          </h1>
          <p className="login-copy">Yang nemau ribet, disini dpe tampa, login duls biar aman.</p>
          <form onSubmit={login} className="login-form">
            <label htmlFor="password">Tulis bae bae</label>
            <input
              id="password"
              type="password"
              placeholder="Masukkan password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoFocus
            />
            {loginError && <span className="form-error">{loginError}</span>}
            <button className="primary-button" type="submit">
              Kalo so yakin maso jo <ArrowUpRight size={18} />
            </button>
          </form>
          <div className="secure-note">
            <ShieldCheck size={15} /> Custom QR, PDF, Gambar, Audio &amp; File
          </div>
        </section>
        <p className="page-signature">
          DYNAMIC QR CODE <span>·</span> CUSTOM QR STUDIO
        </p>
      </main>
    );
  }

  const currentMode = MODES.find((m) => m.id === mode)!;
  const canPreviewMedia =
    mode !== 'link' &&
    ((fileSourceTab === 'upload' && Boolean(uploadedFile)) ||
      (fileSourceTab === 'url' && Boolean(externalFileUrl.trim())));

  return (
    <main className="app-shell">
      <div className="ambient ambient-one" />
      <div className="ambient ambient-two" />

      <header className="topbar">
        <Brand />
        <nav>
          <span className="nav-active">Custom QR Studio</span>
        </nav>
        <div className="topbar-actions">
          <button
            type="button"
            className="cloud-button"
            onClick={() => setShowCloudModal(true)}
            title="Atur penyimpanan Cloud permanen"
          >
            <Cloud size={15} />
            <span>{hasSupabase ? 'Cloud Aktif' : 'Cloud Storage'}</span>
            {hasSupabase && <span className="cloud-dot" />}
          </button>
          <button type="button" className="logout-button" onClick={logout}>
            <LogOut size={15} /> Keluar
          </button>
        </div>
      </header>

      <section className="hero-copy">
        <div>
          <p className="eyebrow">
            <Sparkles size={14} /> QR CUSTOM &amp; FILE TO QR
          </p>
          <h1>
            Langsung jo
            <br />
            <em>bekeng QR.</em>
          </h1>
        </div>
        <p className="hero-description">
          Bisa bikin QR custom simpel dengan bingkai, bentuk titik, warna sudut, logo tengah, serta
          ubah Link, PDF, Gambar, Audio, dan File langsung jadi QR siap scan.
        </p>
      </section>

      <section className="studio-grid">
        {/* LEFT COLUMN: SOURCE + SIMPLE CUSTOMIZER */}
        <div className="editor-card glass-panel">
          <div className="section-heading">
            <div>
              <p className="mini-label">LANGKAH 1 · KONTEN QR</p>
              <h2>Pilih jenis &amp; isi konten</h2>
            </div>
            <span className="live-pill">
              <span /> LIVE
            </span>
          </div>

          <div className="mode-tabs">
            {MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                className={`mode-tab ${mode === m.id ? 'mode-active' : ''}`}
                onClick={() => switchMode(m.id)}
              >
                <m.icon size={15} /> {m.label}
              </button>
            ))}
          </div>

          <div className="editor-fields">
            <label htmlFor="qr-name">Nama / Judul QR</label>
            <input
              id="qr-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder={mode === 'link' ? 'Misalnya: Menu restoran' : `Misalnya: ${currentMode.label} promo`}
            />

            {mode === 'link' ? (
              <>
                <label htmlFor="qr-url">Link Tujuan</label>
                <div className="url-input">
                  <Link2 size={17} />
                  <input
                    id="qr-url"
                    value={linkInput}
                    onChange={(event) => {
                      setLinkInput(event.target.value);
                      setNotice('');
                      setErrorNotice('');
                    }}
                    placeholder="https://website-anda.com"
                  />
                </div>
                <div className="input-hint">
                  <span>Gunakan link lengkap dengan https://</span>
                  <span className="secure-link">
                    <ShieldCheck size={13} /> Siap scan
                  </span>
                </div>
              </>
            ) : (
              <>
                <div className="source-switch">
                  <button
                    type="button"
                    className={fileSourceTab === 'upload' ? 'source-active' : ''}
                    onClick={() => setFileSourceTab('upload')}
                  >
                    <Upload size={13} /> Upload {currentMode.label}
                  </button>
                  <button
                    type="button"
                    className={fileSourceTab === 'url' ? 'source-active' : ''}
                    onClick={() => setFileSourceTab('url')}
                  >
                    <Link2 size={13} /> Pakai Link File
                  </button>
                </div>

                {fileSourceTab === 'upload' ? (
                  <>
                    <label
                      className={`file-drop ${isDragging ? 'file-drop-active' : ''}`}
                      htmlFor="qr-file"
                      onDragOver={(e) => {
                        e.preventDefault();
                        setIsDragging(true);
                      }}
                      onDragLeave={() => setIsDragging(false)}
                      onDrop={handleDrop}
                    >
                      <Upload size={22} />
                      {isUploading ? (
                        <span className="upload-loading">Mengupload {currentMode.label.toLowerCase()}...</span>
                      ) : uploadedFile ? (
                        <div className="uploaded-summary">
                          <strong>{uploadedFile.name}</strong>
                          <span>
                            {formatFileSize(uploadedFile.size)} · {providerBadgeLabel(uploadedFile.provider)}
                          </span>
                          <em>Klik atau lepas file lain untuk mengganti</em>
                        </div>
                      ) : (
                        <span>
                          Klik atau tarik file <strong>{currentMode.label}</strong> ke sini
                        </span>
                      )}
                      <input
                        id="qr-file"
                        type="file"
                        accept={currentMode.accept}
                        onChange={handleFileChange}
                        hidden
                      />
                    </label>
                  </>
                ) : (
                  <>
                    <label htmlFor="ext-file-url">Link {currentMode.label} (Google Drive / Dropbox / URL langsung)</label>
                    <div className="url-input">
                      <Link2 size={17} />
                      <input
                        id="ext-file-url"
                        value={externalFileUrl}
                        onChange={(e) => {
                          setExternalFileUrl(e.target.value);
                          setErrorNotice('');
                        }}
                        placeholder="https://drive.google.com/file/d/... atau https://.../file.pdf"
                      />
                    </div>
                  </>
                )}

                <label className="viewer-toggle">
                  <input
                    type="checkbox"
                    checked={useViewerPage}
                    onChange={(e) => setUseViewerPage(e.target.checked)}
                  />
                  <span>Buka halaman preview rapi saat di-scan (PDF viewer, pemutar audio, galeri &amp; tombol download)</span>
                </label>
              </>
            )}
          </div>

          {notice && (
            <p className="notice">
              <Check size={15} /> <span>{notice}</span>
            </p>
          )}
          {errorNotice && (
            <p className="notice notice-warn">
              <X size={15} /> <span>{errorNotice}</span>
            </p>
          )}

          {/* SIMPLE QR CUSTOMIZER */}
          <div className="customizer-block">
            <div className="customizer-head">
              <div>
                <p className="mini-label">LANGKAH 2 · DESAIN SIMPEL</p>
                <h3>Kustomisasi Tampilan QR</h3>
              </div>
              <button
                type="button"
                className="reset-link"
                onClick={() => setQrStyle({ ...DEFAULT_QR_STYLE, frameText: defaultBannerTextForMode(mode) })}
              >
                <RotateCcw size={12} /> Reset
              </button>
            </div>

            <div className="customizer-tabs">
              <button
                type="button"
                className={customSection === 'preset' ? 'ctab-active' : ''}
                onClick={() => setCustomSection('preset')}
              >
                <Sparkles size={13} /> Preset
              </button>
              <button
                type="button"
                className={customSection === 'shape' ? 'ctab-active' : ''}
                onClick={() => setCustomSection('shape')}
              >
                <Shapes size={13} /> Bentuk
              </button>
              <button
                type="button"
                className={customSection === 'color' ? 'ctab-active' : ''}
                onClick={() => setCustomSection('color')}
              >
                <Palette size={13} /> Warna
              </button>
              <button
                type="button"
                className={customSection === 'frame' ? 'ctab-active' : ''}
                onClick={() => setCustomSection('frame')}
              >
                <Frame size={13} /> Bingkai &amp; Logo
              </button>
            </div>

            {customSection === 'preset' && (
              <div className="preset-grid">
                {QR_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    className={`preset-chip ${qrStyle.presetId === preset.id ? 'preset-active' : ''}`}
                    onClick={() => applyPreset(preset.id)}
                  >
                    <strong>{preset.label}</strong>
                    <span>{preset.badge}</span>
                  </button>
                ))}
              </div>
            )}

            {customSection === 'shape' && (
              <div className="custom-panel">
                <div className="control-row">
                  <span>Bentuk Titik / Modul</span>
                  <div className="pill-group">
                    {MODULE_SHAPES.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        className={qrStyle.moduleShape === m.id ? 'pill-active' : ''}
                        onClick={() => setQrStyle((p) => ({ ...p, presetId: 'custom', moduleShape: m.id }))}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="control-row">
                  <span>Gaya Sudut (Mata QR)</span>
                  <div className="pill-group">
                    {EYE_SHAPES.map((e) => (
                      <button
                        key={e.id}
                        type="button"
                        className={qrStyle.eyeShape === e.id ? 'pill-active' : ''}
                        onClick={() => setQrStyle((p) => ({ ...p, presetId: 'custom', eyeShape: e.id }))}
                      >
                        {e.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {customSection === 'color' && (
              <div className="custom-panel">
                <div className="control-row">
                  <span>Palet Warna</span>
                  <div className="theme-dots">
                    {COLOR_THEMES.map((t) => {
                      const active =
                        qrStyle.color === t.color &&
                        qrStyle.gradientTo === t.gradientTo &&
                        qrStyle.eyeAccentColor === t.eyeAccentColor;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          className={`theme-dot ${active ? 'theme-dot-active' : ''}`}
                          style={{ background: t.preview }}
                          aria-label={t.label}
                          title={t.label}
                          onClick={() => applyTheme(t.id)}
                        />
                      );
                    })}
                    <label className="color-picker-dot" title="Pilih warna custom">
                      <input
                        type="color"
                        value={qrStyle.color}
                        onChange={(e) =>
                          setQrStyle((p) => ({
                            ...p,
                            presetId: 'custom',
                            color: e.target.value,
                            gradientTo: null,
                            frameColor: e.target.value,
                            frameGradientTo: null,
                          }))
                        }
                      />
                    </label>
                  </div>
                </div>

                <div className="control-row">
                  <span>Aksen Warna Sudut</span>
                  <div className="pill-group">
                    <button
                      type="button"
                      className={qrStyle.accentCornerMode === 'none' ? 'pill-active' : ''}
                      onClick={() =>
                        setQrStyle((p) => ({
                          ...p,
                          presetId: 'custom',
                          accentCornerMode: 'none',
                          eyeAccentColor: null,
                        }))
                      }
                    >
                      Sama
                    </button>
                    <button
                      type="button"
                      className={qrStyle.accentCornerMode === 'diagonal' ? 'pill-active' : ''}
                      onClick={() =>
                        setQrStyle((p) => ({
                          ...p,
                          presetId: 'custom',
                          accentCornerMode: 'diagonal',
                          eyeAccentColor: p.eyeAccentColor || '#d9933a',
                        }))
                      }
                    >
                      2 Sudut
                    </button>
                    <button
                      type="button"
                      className={qrStyle.accentCornerMode === 'all' ? 'pill-active' : ''}
                      onClick={() =>
                        setQrStyle((p) => ({
                          ...p,
                          presetId: 'custom',
                          accentCornerMode: 'all',
                          eyeAccentColor: p.eyeAccentColor || '#dc2626',
                        }))
                      }
                    >
                      Semua
                    </button>
                    {qrStyle.accentCornerMode !== 'none' && (
                      <label className="color-picker-dot small-dot" title="Warna aksen sudut">
                        <input
                          type="color"
                          value={qrStyle.eyeAccentColor || '#d9933a'}
                          onChange={(e) =>
                            setQrStyle((p) => ({ ...p, presetId: 'custom', eyeAccentColor: e.target.value }))
                          }
                        />
                      </label>
                    )}
                  </div>
                </div>
              </div>
            )}

            {customSection === 'frame' && (
              <div className="custom-panel">
                <div className="control-row">
                  <span>Bingkai</span>
                  <div className="pill-group">
                    {FRAME_STYLES.map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        className={qrStyle.frameStyle === f.id ? 'pill-active' : ''}
                        onClick={() => setQrStyle((p) => ({ ...p, presetId: 'custom', frameStyle: f.id }))}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>

                {qrStyle.frameStyle === 'banner' && (
                  <div className="banner-input-row">
                    <input
                      value={qrStyle.frameText}
                      maxLength={26}
                      onChange={(e) => setQrStyle((p) => ({ ...p, frameText: e.target.value }))}
                      placeholder="Teks bawah, mis: Scan Me"
                    />
                  </div>
                )}

                <div className="control-row">
                  <span>Logo Tengah</span>
                  <div className="pill-group wrap-group">
                    {ICON_CHOICES.map((ic) => {
                      const IconComp = ic.icon;
                      return (
                        <button
                          key={ic.id}
                          type="button"
                          className={qrStyle.centerIcon === ic.id ? 'pill-active' : ''}
                          onClick={() =>
                            setQrStyle((p) => ({
                              ...p,
                              presetId: 'custom',
                              centerIcon: ic.id,
                            }))
                          }
                        >
                          {IconComp && <IconComp size={12} />} {ic.label}
                        </button>
                      );
                    })}
                    <label className={`upload-logo-btn ${qrStyle.centerIcon === 'custom' ? 'pill-active' : ''}`}>
                      <Upload size={12} /> Logo
                      <input type="file" accept="image/*" onChange={handleCustomLogoUpload} hidden />
                    </label>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="editor-footer">
            <span>
              <Clock3 size={14} /> Preview QR diperbarui otomatis
            </span>
            <span>{mode === 'link' ? 'Mode Link' : `Mode ${currentMode.label}`}</span>
          </div>
        </div>

        {/* RIGHT COLUMN: LIVE PREVIEW & EXPORT */}
        <div className="preview-card">
          <div className="preview-top">
            <p className="mini-label">DEPE HASIL</p>
            <span className="preview-status">
              <span /> {qrTargetUrl ? 'SIAP DI-SCAN' : 'MENUNGGU KONTEN'}
            </span>
          </div>

          <div className="qr-stage">
            {qrTargetUrl ? (
              <CustomQrPreview value={qrTargetUrl} mode={mode} style={qrStyle} className="qr-svg-live" />
            ) : (
              <div className="qr-placeholder">
                <QrCode size={64} strokeWidth={1.2} />
                <span>
                  {mode === 'link'
                    ? 'Isi link di sebelah untuk membuat QR'
                    : `Upload ${currentMode.label.toLowerCase()} atau tempel link untuk membuat QR`}
                </span>
              </div>
            )}
          </div>

          <div className="preview-caption">
            <div>
              <p>{name.trim() || 'QR tanpa nama'}</p>
              <span>{qrTargetUrl || 'Belum ada link tujuan'}</span>
            </div>
            <button
              type="button"
              className="icon-button"
              onClick={() => void copyQrLink()}
              disabled={!qrTargetUrl}
              aria-label="Salin link QR"
              title="Salin link"
            >
              <Copy size={17} />
            </button>
          </div>

          <div className="preview-actions preview-actions-three">
            <button
              type="button"
              className="secondary-button"
              onClick={() => void downloadPng()}
              disabled={!qrTargetUrl || isExporting}
            >
              <Download size={15} /> {isExporting ? 'Ekspor...' : 'PNG'}
            </button>
            <button
              type="button"
              className="secondary-button"
              onClick={downloadSvg}
              disabled={!qrTargetUrl}
            >
              <Download size={15} /> SVG
            </button>
            <button
              type="button"
              className="save-button"
              onClick={saveQr}
              disabled={!qrTargetUrl}
            >
              <Check size={15} /> Simpang Jo
            </button>
          </div>

          {canPreviewMedia && (
            <button type="button" className="preview-media-btn" onClick={() => void openInAppPreview()}>
              <Eye size={15} /> Tes Buka / Preview {currentMode.label}
            </button>
          )}
        </div>
      </section>

      <section className="history-section">
        <div className="history-heading">
          <div>
            <p className="mini-label">DISINI DPE DATA</p>
            <h2>QR yang so ta simpang</h2>
          </div>
          <span>{history.length} / 20 item</span>
        </div>

        {history.length === 0 ? (
          <EmptyState />
        ) : (
          <div className="history-list">
            {history.map((item) => {
              const ModeIcon = MODES.find((m) => m.id === item.mode)?.icon ?? QrCode;
              return (
                <div className="history-item" key={item.id}>
                  <div className="history-qr">
                    <ModeIcon size={20} />
                  </div>
                  <div className="history-info">
                    <strong>{item.name}</strong>
                    <span>{item.url}</span>
                  </div>
                  <span className="history-date">{dateFormatter.format(new Date(item.createdAt))}</span>
                  <button type="button" className="view-button" onClick={() => openSaved(item)}>
                    <Eye size={16} /> Buka
                  </button>
                  <button
                    type="button"
                    className="delete-button"
                    onClick={() => removeSaved(item)}
                    aria-label={`Hapus ${item.name}`}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <footer>
        <span>
          BY GIVEN <b>·</b> CUSTOM QR &amp; FILE TO QR
        </span>
        <span>Semua desain &amp; riwayat tersimpan rapi di perangkat ini</span>
      </footer>

      {copied && (
        <div className="toast">
          <Check size={15} /> Link QR berhasil disalin
        </div>
      )}

      {showCloudModal && (
        <CloudSettingsModal
          onClose={() => setShowCloudModal(false)}
          onSaved={(msg) => {
            setHasSupabase(Boolean(getSupabaseConfig()));
            setNotice(msg);
          }}
        />
      )}
    </main>
  );
}

function Brand() {
  return (
    <div className="brand-lockup">
      <span className="brand-mark">
        <QrCode size={19} strokeWidth={2.5} />
      </span>
      <span>
        DynamicQrCode<span className="brand-dot">.</span>
      </span>
    </div>
  );
}

function EmptyState() {
  return (
    <div className="empty-state">
      <div className="empty-icon">
        <Plus size={20} />
      </div>
      <div>
        <strong>Blum da QR ta simpang</strong>
        <p>QR yang ngni da simpang mo muncul sini bole mo pake ulang.</p>
      </div>
    </div>
  );
}

export default App;
