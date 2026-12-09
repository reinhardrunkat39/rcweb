import { FormEvent, useState } from 'react';
import { Cloud, Check, Trash2, X } from 'lucide-react';
import { getSupabaseConfig, hasEnvSupabase, saveSupabaseConfig } from '@/lib/fileUpload';

interface CloudSettingsModalProps {
  onClose: () => void;
  onSaved: (message: string) => void;
}

export function CloudSettingsModal({ onClose, onSaved }: CloudSettingsModalProps) {
  const existing = getSupabaseConfig();
  const isEnv = hasEnvSupabase();

  const [url, setUrl] = useState(existing?.url || '');
  const [anonKey, setAnonKey] = useState(existing?.anonKey || '');
  const [bucket, setBucket] = useState(existing?.bucket || 'qr-files');

  function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!url.trim() || !anonKey.trim()) return;
    saveSupabaseConfig({ url, anonKey, bucket: bucket || 'qr-files' });
    onSaved('Pengaturan Supabase Storage tersimpan. Upload file sekarang bersifat permanen.');
    onClose();
  }

  function handleClear() {
    saveSupabaseConfig(null);
    setUrl('');
    setAnonKey('');
    setBucket('qr-files');
    onSaved('Pengaturan Supabase dihapus. Kembali memakai mode otomatis (Server Lokal / Cloud Instan).');
    onClose();
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="cloud-modal-title">
      <div className="modal-card glass-panel">
        <div className="modal-head">
          <div className="modal-title">
            <Cloud size={18} />
            <h2 id="cloud-modal-title">Penyimpanan Cloud (Opsional)</h2>
          </div>
          <button type="button" className="icon-close" onClick={onClose} aria-label="Tutup">
            <X size={18} />
          </button>
        </div>

        <p className="modal-desc">
          Secara otomatis, upload file PDF/Gambar/Audio/File memakai <strong>Server Lokal Wi-Fi</strong> (saat jalan di komputer) atau <strong>Cloud Instan</strong> (±60 menit saat online).
          Untuk link <strong>permanen selamanya</strong>, sambungkan bucket Supabase Storage gratis Anda di sini.
        </p>

        {isEnv ? (
          <div className="modal-env-note">
            <Check size={16} /> Supabase sudah aktif otomatis dari file environment (`.env`).
          </div>
        ) : (
          <form onSubmit={handleSave} className="modal-form">
            <label htmlFor="sb-url">Supabase Project URL</label>
            <input
              id="sb-url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://xxxxx.supabase.co"
              required
            />

            <label htmlFor="sb-key">Supabase Anon Public Key</label>
            <input
              id="sb-key"
              value={anonKey}
              onChange={(e) => setAnonKey(e.target.value)}
              placeholder="eyJhbGciOiJIUzI1NiIs..."
              required
            />

            <label htmlFor="sb-bucket">Nama Public Bucket</label>
            <input
              id="sb-bucket"
              value={bucket}
              onChange={(e) => setBucket(e.target.value)}
              placeholder="qr-files"
              required
            />

            <div className="modal-tip">
              Pastikan bucket dibuat bertipe <strong>Public</strong> dengan policy <code>INSERT</code> &amp; <code>SELECT</code> di Supabase Storage.
            </div>

            <div className="modal-actions">
              {existing && (
                <button type="button" className="secondary-button" onClick={handleClear}>
                  <Trash2 size={15} /> Putuskan
                </button>
              )}
              <button type="submit" className="primary-button modal-submit">
                <Check size={16} /> Simpan Cloud
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
