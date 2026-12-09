import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Download,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  Music,
  Paperclip,
  QrCode,
  ShieldCheck,
} from 'lucide-react';
import { MediaPayload, QrMode } from '@/types/qr';
import { formatFileSize, normalizeExternalFileUrl } from '@/lib/fileUpload';

interface MediaViewerProps {
  payload: MediaPayload;
  localBlobUrl?: string;
  onBackToStudio?: () => void;
}

function getModeLabel(mode: QrMode): string {
  switch (mode) {
    case 'pdf':
      return 'Dokumen PDF';
    case 'image':
      return 'Gambar';
    case 'audio':
      return 'Audio';
    case 'file':
      return 'File';
    default:
      return 'Tautan';
  }
}

function ModeBadgeIcon({ mode }: { mode: QrMode }) {
  switch (mode) {
    case 'pdf':
      return <FileText size={20} />;
    case 'image':
      return <ImageIcon size={20} />;
    case 'audio':
      return <Music size={20} />;
    default:
      return <Paperclip size={20} />;
  }
}

export function MediaViewer({ payload, localBlobUrl, onBackToStudio }: MediaViewerProps) {
  const [imageError, setImageError] = useState(false);
  const [audioError, setAudioError] = useState(false);

  useEffect(() => {
    setImageError(false);
    setAudioError(false);
  }, [payload.url, localBlobUrl]);

  const normalized = normalizeExternalFileUrl(payload.url);
  const effectiveUrl = localBlobUrl || normalized.directUrl || payload.url;
  const pdfFrameUrl = localBlobUrl || normalized.previewEmbedUrl || effectiveUrl;
  const sizeLabel = formatFileSize(payload.size);

  function triggerDownload() {
    const a = document.createElement('a');
    a.href = effectiveUrl;
    a.download = payload.name || 'file';
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.click();
  }

  return (
    <main className="viewer-shell">
      <div className="ambient ambient-one" />
      <div className="ambient ambient-two" />

      <div className="viewer-container">
        <header className="viewer-topbar">
          <div className="brand-lockup">
            <span className="brand-mark">
              <QrCode size={18} strokeWidth={2.5} />
            </span>
            <span>
              DynamicQrCode<span className="brand-dot">.</span>
            </span>
          </div>
          {onBackToStudio && (
            <button type="button" className="logout-button" onClick={onBackToStudio}>
              <ArrowLeft size={15} /> Kembali ke Editor
            </button>
          )}
        </header>

        <section className="viewer-card glass-panel">
          <div className="viewer-header">
            <div className="viewer-title-group">
              <div className="viewer-icon-badge">
                <ModeBadgeIcon mode={payload.mode} />
              </div>
              <div>
                <p className="mini-label">{getModeLabel(payload.mode).toUpperCase()}</p>
                <h1>{payload.name || 'File QR'}</h1>
                <div className="viewer-meta">
                  {sizeLabel && <span>{sizeLabel}</span>}
                  {payload.mime && <span>{payload.mime}</span>}
                  <span className="secure-link">
                    <ShieldCheck size={13} /> Siap dibuka
                  </span>
                </div>
              </div>
            </div>

            <div className="viewer-actions">
              <button type="button" className="save-button" onClick={triggerDownload}>
                <Download size={16} /> Download
              </button>
              <a
                className="secondary-button"
                href={effectiveUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                <ExternalLink size={16} /> Buka Langsung
              </a>
            </div>
          </div>

          <div className="viewer-stage">
            {payload.mode === 'image' && !imageError && (
              <div className="viewer-image-wrap">
                <img
                  src={effectiveUrl}
                  alt={payload.name}
                  onError={() => setImageError(true)}
                />
              </div>
            )}

            {payload.mode === 'image' && imageError && (
              <div className="viewer-fallback">
                <ImageIcon size={36} />
                <p>Pratinjau gambar tidak bisa dimuat langsung di frame ini. Klik tombol Buka Langsung atau Download di atas.</p>
              </div>
            )}

            {payload.mode === 'audio' && (
              <div className="viewer-audio-box">
                <div className="viewer-audio-disc">
                  <Music size={34} />
                </div>
                <strong>{payload.name}</strong>
                {!audioError ? (
                  <audio
                    controls
                    preload="metadata"
                    src={effectiveUrl}
                    onError={() => setAudioError(true)}
                    className="viewer-audio-player"
                  />
                ) : (
                  <p className="viewer-audio-note">
                    Browser tidak mendukung streaming langsung link ini. Gunakan tombol Download atau Buka Langsung di atas.
                  </p>
                )}
              </div>
            )}

            {payload.mode === 'pdf' && (
              <div className="viewer-pdf-wrap">
                <iframe
                  title={payload.name || 'Preview PDF'}
                  src={pdfFrameUrl}
                  className="viewer-pdf-frame"
                />
                <p className="viewer-pdf-hint">
                  Jika PDF tidak tampil di browser HP, ketuk <strong>Buka Langsung</strong> atau <strong>Download</strong> di atas.
                </p>
              </div>
            )}

            {(payload.mode === 'file' || payload.mode === 'link') && (
              <div className="viewer-fallback">
                <Paperclip size={36} />
                <strong>{payload.name}</strong>
                <p>
                  File siap diunduh{sizeLabel ? ` (${sizeLabel})` : ''}. Tekan tombol Download untuk menyimpan ke perangkat.
                </p>
              </div>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
