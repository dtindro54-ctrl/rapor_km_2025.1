import React, { useState } from 'react';
import {
  Download,
  Laptop,
  Smartphone,
  X,
  CheckCircle2,
  ExternalLink,
  Info,
} from 'lucide-react';
import { DevicePlatform, usePWAInstall } from '../../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
  onBlueHeader?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  compact = false,
  onBlueHeader = false,
}) => {
  const { isInstallable, isInstalled, isInAppBrowser, platform, install } = usePWAInstall();
  const [showGuideModal, setShowGuideModal] = useState(false);
  const [activeTab, setActiveTab] = useState<DevicePlatform>(platform);
  const [installing, setInstalling] = useState(false);

  // Sembunyikan tombol jika aplikasi sudah berjalan dalam mode terinstal (standalone)
  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      setInstalling(true);
      const accepted = await install();
      setInstalling(false);
      if (!accepted) {
        setActiveTab(platform);
      }
      return;
    }
    setActiveTab(platform);
    setShowGuideModal(true);
  };

  const buttonClasses = onBlueHeader
    ? 'text-white bg-white/15 hover:bg-white/25 border border-white/25'
    : isInstallable
    ? 'text-white bg-[#0b5ed7] hover:bg-[#084298]'
    : 'text-[#0b5ed7] dark:text-blue-300 bg-[#e7f1ff] dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 border border-[#0b5ed7]/30 dark:border-blue-700';

  return (
    <>
      <button
        type="button"
        disabled={installing}
        onClick={() => void handleClick()}
        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60 ${buttonClasses}`}
        title={
          isInstallable
            ? 'Klik untuk langsung menginstal aplikasi e-Rapor ke HP atau Laptop Anda'
            : 'Cara instal aplikasi e-Rapor ke layar utama HP & Desktop Laptop'
        }
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span className={compact ? 'hidden sm:inline' : ''}>
          {installing ? 'Memasang...' : 'Instal Aplikasi'}
        </span>
      </button>

      {showGuideModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
          onClick={() => setShowGuideModal(false)}
        >
          <div
            className="w-full max-w-md rounded-xl bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 p-6 shadow-xl space-y-4 text-left"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Instal e-Rapor di HP &amp; Laptop
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Tampil seperti aplikasi native tanpa bilah browser &amp; mendukung mode offline.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                aria-label="Tutup panduan instalasi"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isInAppBrowser && (
              <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2">
                <ExternalLink className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                <span>
                  Anda sedang membuka link di dalam browser WhatsApp/Media Sosial. Ketuk menu titik tiga (<strong>⋮</strong>) di pojok kanan atas lalu pilih{' '}
                  <strong>Buka di Chrome / Safari</strong> terlebih dahulu agar aplikasi bisa diinstal.
                </span>
              </div>
            )}

            {/* Platform Tabs */}
            <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 dark:bg-slate-900 rounded-lg">
              {(
                [
                  { id: 'android' as const, label: 'Android', icon: Smartphone },
                  { id: 'ios' as const, label: 'iPhone / iPad', icon: Smartphone },
                  { id: 'desktop' as const, label: 'Laptop / PC', icon: Laptop },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-white dark:bg-[#1e293b] text-[#0d47a1] dark:text-blue-400 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {activeTab === 'android' && (
              <ol className="list-decimal pl-4 space-y-2 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                <li>
                  Buka alamat aplikasi e-Rapor menggunakan browser <strong>Google Chrome</strong> (atau Microsoft Edge).
                </li>
                <li>
                  Ketuk ikon menu <strong>titik tiga (⋮)</strong> di pojok kanan atas Chrome.
                </li>
                <li>
                  Pilih <strong>Tambahkan ke layar utama</strong> lalu pilih <strong>Instal aplikasi (Install app)</strong>.
                </li>
                <li>
                  Ketuk <strong>Instal</strong>. Ikon <strong>e-Rapor KM</strong> akan muncul otomatis di daftar aplikasi HP Anda.
                </li>
              </ol>
            )}

            {activeTab === 'ios' && (
              <ol className="list-decimal pl-4 space-y-2 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                <li>
                  Buka alamat aplikasi e-Rapor menggunakan browser <strong>Safari</strong>.
                </li>
                <li>
                  Ketuk tombol <strong>Bagikan (Share / ikon kotak panah ke atas)</strong> di bilah bawah Safari.
                </li>
                <li>
                  Gulir ke bawah lalu ketuk <strong>Tambahkan ke Layar Utama (Add to Home Screen)</strong>.
                </li>
                <li>
                  Ketuk <strong>Tambah (Add)</strong> di pojok kanan atas. Ikon <strong>e-Rapor KM</strong> langsung terpasang di Home Screen.
                </li>
              </ol>
            )}

            {activeTab === 'desktop' && (
              <ol className="list-decimal pl-4 space-y-2 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                <li>
                  Buka alamat aplikasi e-Rapor di laptop memakai <strong>Google Chrome</strong> atau <strong>Microsoft Edge</strong>.
                </li>
                <li>
                  Lihat pojok kanan kolom alamat (URL bar), lalu klik ikon <strong>Instal (layar komputer dengan panah ke bawah)</strong>.
                </li>
                <li>
                  Atau klik menu <strong>⋮</strong> (kanan atas) &rarr; <strong>Transmisikan, simpan, dan bagikan</strong> &rarr; <strong>Instal e-Rapor Kurikulum Merdeka</strong>.
                </li>
                <li>
                  Klik <strong>Instal</strong>. Aplikasi otomatis tampil di Desktop / Start Menu Windows &amp; Dock Mac seperti aplikasi lokal.
                </li>
              </ol>
            )}

            <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 flex items-start gap-2 text-[11px] text-slate-600 dark:text-slate-400">
              <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#0d47a1] dark:text-blue-400" />
              <span>
                Pastikan aplikasi dibuka lewat alamat HTTPS langsung (bukan di dalam jendela preview / mode penyamaran Incognito).
              </span>
            </div>

            <button
              type="button"
              onClick={() => setShowGuideModal(false)}
              className="w-full inline-flex items-center justify-center gap-1.5 py-2 text-xs font-semibold text-white bg-[#0d47a1] hover:bg-[#09367c] rounded-md cursor-pointer transition-colors"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              Mengerti
            </button>
          </div>
        </div>
      )}
    </>
  );
};
