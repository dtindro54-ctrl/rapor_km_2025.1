import { useEffect, useMemo, useState } from 'react';
import {
  Wifi,
  WifiOff,
  RefreshCw,
  Download,
  Upload,
  ShieldCheck,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Trash2,
  HardDrive,
  FileJson,
  ArrowUpRight,
  ArrowDownLeft,
  Laptop,
} from 'lucide-react';
import { ERaporStore } from '../../store/useERaporStore';
import { LicenseManager } from '../../hooks/useLicenseManager';
import { validateBackupFile } from '../../utils/securityUtils';
import { PWAInstallButton } from '../common/PWAInstallButton';

interface SyncCenterPanelProps {
  store: ERaporStore;
  license?: LicenseManager;
}

function formatDateTimeShort(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function SyncCenterPanel({ store, license }: SyncCenterPanelProps) {
  const {
    state,
    currentUser,
    onlineStatus,
    processSyncQueue,
    clearSyncedQueueHistory,
    exportSyncPacket,
    importSyncPacket,
    pushToast,
  } = store;

  const { isOnline, isBrowserOnline, simulateOffline, toggleSimulateOffline } = onlineStatus;

  const [swStatus, setSwStatus] = useState<'ready' | 'registering' | 'unsupported'>('registering');
  const [selectedWaliClassId, setSelectedWaliClassId] = useState<string>(
    currentUser?.waliKelasId || state.classes[0]?.id || ''
  );
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [isImporting, setIsImporting] = useState<boolean>(false);

  useEffect(() => {
    if (!('serviceWorker' in navigator)) {
      setSwStatus('unsupported');
      return;
    }
    let mounted = true;
    navigator.serviceWorker.getRegistration().then((reg) => {
      if (!mounted) return;
      if (reg?.active) {
        setSwStatus('ready');
      } else {
        navigator.serviceWorker.ready
          .then(() => {
            if (mounted) setSwStatus('ready');
          })
          .catch(() => {
            if (mounted) setSwStatus('registering');
          });
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  const syncQueue = useMemo(() => state.syncQueue ?? [], [state.syncQueue]);
  const syncLogs = useMemo(() => state.syncLogs ?? [], [state.syncLogs]);

  const pendingItems = useMemo(
    () => syncQueue.filter((item) => item.status === 'PENDING'),
    [syncQueue]
  );
  const syncedItems = useMemo(
    () => syncQueue.filter((item) => item.status === 'SYNCED'),
    [syncQueue]
  );

  const handleManualSync = async () => {
    setIsSyncing(true);
    try {
      await processSyncQueue(true);
    } finally {
      setIsSyncing(false);
    }
  };

  const handlePacketFileUpload = (file: File | null) => {
    if (!file) return;
    const validation = validateBackupFile(file);
    if (!validation.valid) {
      pushToast('error', 'File Paket Kiriman ditolak', validation.error);
      return;
    }
    setIsImporting(true);
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const text = typeof reader.result === 'string' ? reader.result : '';
        await importSyncPacket(text);
      } finally {
        setIsImporting(false);
      }
    };
    reader.onerror = () => {
      setIsImporting(false);
      pushToast('error', 'Gagal membaca file paket');
    };
    reader.readAsText(file);
  };

  const isAdmin = currentUser?.role === 'ADMIN';
  const isWaliOrAdmin = currentUser?.role === 'WALI_KELAS' || isAdmin;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#0d47a1] dark:text-blue-400">
            Arsitektur Hybrid Offline-Online · PWA & Segel Integritas SHA-256
          </p>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100 tracking-tight mt-1">
            Pusat Sinkronisasi & Mode Kerja Offline
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-3xl">
            Aplikasi tetap dapat digunakan penuh tanpa sinyal untuk input nilai, Pramuka/Ekskul, P5, dan scan QR absensi. Kiriman saat Offline masuk Antrean Kirim dan otomatis tersinkron saat kembali Online, atau dapat ditukar lintas perangkat lewat Paket Bersegel SHA-256.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <PWAInstallButton />
          <button
            type="button"
            disabled={isSyncing}
            onClick={handleManualSync}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0d47a1] hover:bg-[#09367c] disabled:opacity-50 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
            Sinkronkan Sekarang
            {pendingItems.length > 0 && (
              <span className="font-mono tabular-nums">({pendingItems.length})</span>
            )}
          </button>
        </div>
      </div>

      {/* Status Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Status Koneksi Real-Time</p>
          <div className="mt-2 flex items-center gap-2">
            {isOnline ? (
              <>
                <Wifi className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span className="text-lg font-bold text-emerald-700 dark:text-emerald-400">
                  Online
                </span>
              </>
            ) : (
              <>
                <WifiOff className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0" />
                <span className="text-lg font-bold text-amber-700 dark:text-amber-400">
                  Offline
                </span>
              </>
            )}
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            {simulateOffline
              ? 'Mode Simulasi Offline aktif (Jaringan browser: ' +
                (isBrowserOnline ? 'Online' : 'Offline') +
                ')'
              : isOnline
              ? 'Sinkronisasi otomatis siap berjalan saat mengirim data.'
              : 'Data tersimpan aman lokal; pengiriman masuk Antrean Kirim.'}
          </p>
        </div>

        <div className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Antrean Kirim (Sync Queue)</p>
          <p className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-1.5">
            {pendingItems.length}{' '}
            <span className="text-xs font-sans font-medium text-slate-500 dark:text-slate-400">
              Menunggu Koneksi
            </span>
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 font-mono tabular-nums">
            {syncedItems.length} riwayat selesai tersinkron
          </p>
        </div>

        <div className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Cache Aplikasi Offline (PWA)</p>
          <div className="mt-2 flex items-center gap-2">
            <HardDrive className="w-4 h-4 text-[#0d47a1] dark:text-blue-400 shrink-0" />
            <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
              {swStatus === 'ready'
                ? 'Service Worker Aktif'
                : swStatus === 'unsupported'
                ? 'Browser Tidak Mendukung SW'
                : 'Menyiapkan Cache Lokal...'}
            </span>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            Strategi Stale-While-Revalidate untuk akses cepat tanpa sinyal.
          </p>
        </div>

        <div className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Proteksi Integritas Data</p>
          <div className="mt-2 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Segel SHA-256 Aktif
            </span>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            Menjaga proteksi PIN, kunci nilai Admin, dan keaslian paket JSON.
          </p>
        </div>
      </div>

      {/* Field Simulation Bar */}
      <section className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3 min-w-0">
          <Laptop className="w-4 h-4 text-[#0d47a1] dark:text-blue-400 shrink-0 mt-0.5" />
          <div className="min-w-0">
            <h2 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
              Simulasi Mode Offline (Uji Coba Lapangan / Ruang Kelas Tanpa Sinyal)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Aktifkan sementara untuk menguji antrean pengiriman saat Offline, lalu matikan kembali untuk melihat seluruh nilai & absensi QR otomatis tersinkron.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={toggleSimulateOffline}
          className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            simulateOffline
              ? 'bg-amber-600 hover:bg-amber-700 text-white border-amber-600'
              : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 border-slate-300 dark:border-slate-600'
          }`}
        >
          {simulateOffline ? (
            <>
              <Wifi className="w-3.5 h-3.5" />
              Kembali ke Online (Jalankan Auto-Sync)
            </>
          ) : (
            <>
              <WifiOff className="w-3.5 h-3.5" />
              Aktifkan Simulasi Offline
            </>
          )}
        </button>
      </section>

      {/* Antrean Pengiriman Otomatis (Sync Queue) */}
      <section className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Antrean Pengiriman Otomatis (Sync Queue)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Transaksi kirim nilai Guru ke Wali Kelas, Pramuka/Ekskul, Absensi QR, atau Final Wali Kelas ke Admin yang dilakukan saat Offline tercatat di sini.
            </p>
          </div>

          {syncedItems.length > 0 && (
            <button
              type="button"
              onClick={clearSyncedQueueHistory}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-red-700 dark:hover:text-red-400 border border-slate-200 dark:border-slate-600 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Bersihkan yang Sudah Tersinkron
            </button>
          )}
        </div>

        {syncQueue.length === 0 ? (
          <div className="p-8 text-center">
            <CheckCircle2 className="w-7 h-7 text-emerald-600 dark:text-emerald-400 mx-auto" />
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 mt-2">
              Tidak Ada Antrean Tertunda
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto">
              Seluruh pengiriman nilai dan absensi sudah tersinkron. Jika Anda mengirim data saat status Offline, antrean akan muncul di tabel ini dan terkirim otomatis begitu kembali Online.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300">
                  <th className="py-3 px-4 font-semibold">Status</th>
                  <th className="py-3 px-4 font-semibold">Transaksi & Rincian</th>
                  <th className="py-3 px-4 font-semibold">Pengirim</th>
                  <th className="py-3 px-4 font-semibold font-mono">Waktu Antre / Sinkron</th>
                  <th className="py-3 px-4 font-semibold font-mono text-right">Segel SHA-256</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-700/70">
                {syncQueue.map((item) => {
                  const isPending = item.status === 'PENDING';
                  return (
                    <tr
                      key={item.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                    >
                      <td className="py-3 px-4 whitespace-nowrap">
                        {isPending ? (
                          <span className="inline-flex items-center gap-1.5 font-semibold text-amber-700 dark:text-amber-400">
                            <Clock className="w-3.5 h-3.5" />
                            Menunggu Koneksi
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-400">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Tersinkron
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-semibold text-slate-900 dark:text-slate-100">
                          {item.title}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          {item.detail}
                        </p>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap text-slate-700 dark:text-slate-300">
                        {item.actorNama}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap font-mono tabular-nums text-[11px] text-slate-600 dark:text-slate-400">
                        <div>Antre: {formatDateTimeShort(item.queuedAt)}</div>
                        {item.syncedAt && (
                          <div className="text-emerald-700 dark:text-emerald-400">
                            Kirim: {formatDateTimeShort(item.syncedAt)}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap text-right font-mono text-[11px] text-slate-500 dark:text-slate-400">
                        {item.integritySha256 ? item.integritySha256.slice(0, 14) + '…' : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Cross-Device Signed Sync Packets */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Export Panel */}
        <section className="lg:col-span-7 bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg p-5 space-y-4">
          <div className="flex items-start gap-3">
            <FileJson className="w-5 h-5 text-[#0d47a1] dark:text-blue-400 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Ekspor Paket Kiriman Lintas Perangkat (Bersegel SHA-256)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Gunakan pada jaringan lokal/hotspot sekolah tanpa server cloud. File <code className="font-mono">.json</code> ditandatangani hash SHA-256 sehingga keaslian data terjamin saat dipindahkan antar HP/laptop guru dan komputer Admin.
              </p>
            </div>
          </div>

          <div className="divide-y divide-slate-200 dark:divide-slate-700 border border-slate-200 dark:border-slate-700 rounded-lg overflow-hidden">
            {/* Paket Guru */}
            <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  1. Paket Kiriman Guru Mapel & Pembina Ekskul
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  Berisi nilai sumatif TP mapel yang diampu, nilai Pramuka/Ekskul, dan sesi scan absensi QR untuk digabungkan ke perangkat Wali Kelas / Admin.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (
                    license &&
                    !license.requireActiveLicense('Ekspor Paket Kiriman Guru Bersegel SHA-256')
                  ) {
                    return;
                  }
                  void exportSyncPacket('PAKET_GURU');
                }}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0d47a1] hover:bg-[#09367c] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Unduh Paket Guru
              </button>
            </div>

            {/* Paket Wali Kelas */}
            {isWaliOrAdmin && (
              <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0 flex-1 space-y-2">
                  <div>
                    <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      2. Paket Kiriman Final Wali Kelas per Rombel
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Berisi seluruh nilai kelas, P5, ekstrakurikuler, absensi harian/QR, PKL/PAUD, dan status final kelas untuk dikirim ke komputer Admin Sekolah.
                    </p>
                  </div>
                  <select
                    value={selectedWaliClassId}
                    onChange={(e) => setSelectedWaliClassId(e.target.value)}
                    className="w-full sm:w-64 px-2.5 py-1.5 text-xs font-medium bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-600 rounded-md focus:outline-none focus:border-[#0d47a1]"
                  >
                    {state.classes.map((cls) => (
                      <option key={cls.id} value={cls.id}>
                        Kelas {cls.nama} ({cls.jenjang} · {cls.waliKelasNama})
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (
                      license &&
                      !license.requireActiveLicense('Ekspor Paket Final Wali Kelas Bersegel SHA-256')
                    ) {
                      return;
                    }
                    void exportSyncPacket('PAKET_WALI_KELAS', { classId: selectedWaliClassId });
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0d47a1] dark:text-blue-300 bg-[#e8f0fe] dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Unduh Paket Wali
                </button>
              </div>
            )}

            {/* Paket Master Sekolah (Admin Only) */}
            {isAdmin && (
              <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    3. Paket Master Sekolah (Admin ke Semua Guru & Wali)
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Berisi identitas kop sekolah, daftar rombel, peserta didik, Master CP/TP/ATP, dan plotting guru agar perangkat guru siap bekerja Offline.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (
                      license &&
                      !license.requireActiveLicense('Ekspor Paket Master Sekolah Bersegel SHA-256')
                    ) {
                      return;
                    }
                    void exportSyncPacket('PAKET_MASTER_SEKOLAH');
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-600 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Unduh Master Sekolah
                </button>
              </div>
            )}
          </div>
        </section>

        {/* Import Panel */}
        <section className="lg:col-span-5 bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Impor & Verifikasi Paket Kiriman (.json)
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Muat file <code className="font-mono">Paket_eRapor_*.json</code> dari Guru, Wali Kelas, atau Admin Sekolah untuk menggabungkan data secara aman.
                </p>
              </div>
            </div>

            <div className="border border-dashed border-slate-300 dark:border-slate-600 rounded-lg p-5 text-center bg-slate-50/70 dark:bg-slate-900/40 space-y-3">
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Sistem otomatis memverifikasi <strong>Segel Kriptografi SHA-256</strong> sebelum menggabungkan data ke penyimpanan lokal.
              </p>
              <label className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-md transition-colors cursor-pointer whitespace-nowrap">
                <Upload className="w-3.5 h-3.5" />
                {isImporting ? 'Memverifikasi SHA-256...' : 'Pilih File Paket (.json)'}
                <input
                  type="file"
                  accept=".json,application/json"
                  disabled={isImporting}
                  className="hidden"
                  onChange={(e) => {
                    handlePacketFileUpload(e.target.files?.[0] ?? null);
                    e.target.value = '';
                  }}
                />
              </label>
            </div>
          </div>

          <div className="text-[11px] text-slate-500 dark:text-slate-400 space-y-1.5 border-t border-slate-200 dark:border-slate-700 pt-3">
            <p className="font-semibold text-slate-700 dark:text-slate-300">
              Aturan Keamanan Penggabungan Paket:
            </p>
            <p>1. Paket yang diubah secara manual akan otomatis ditolak (SHA-256 tidak cocok).</p>
            <p>2. Rombel yang sudah dikunci Admin tidak dapat ditimpa oleh paket impor.</p>
            <p>3. Setiap impor dan ekspor tercatat permanen pada Log Verifikasi di bawah.</p>
          </div>
        </section>
      </div>

      {/* Audit Log Pengiriman & Verifikasi */}
      <section className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-700">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Log Pengiriman & Verifikasi Integritas SHA-256
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Menampilkan 60 riwayat terakhir sinkronisasi otomatis, ekspor paket, dan impor paket lintas perangkat.
          </p>
        </div>

        {syncLogs.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
            Belum ada catatan pengiriman atau pertukaran paket pada sesi ini.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300">
                  <th className="py-2.5 px-4 font-semibold">Waktu</th>
                  <th className="py-2.5 px-4 font-semibold">Aktivitas</th>
                  <th className="py-2.5 px-4 font-semibold">Ringkasan</th>
                  <th className="py-2.5 px-4 font-semibold">Pengguna</th>
                  <th className="py-2.5 px-4 font-semibold text-right font-mono">
                    Verifikasi SHA-256
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-700/70">
                {syncLogs.map((log) => (
                  <tr
                    key={log.id}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                  >
                    <td className="py-2.5 px-4 whitespace-nowrap font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400">
                      {formatDateTimeShort(log.timestamp)}
                    </td>
                    <td className="py-2.5 px-4 whitespace-nowrap font-medium">
                      {log.direction === 'AUTO_SYNC' ? (
                        <span className="inline-flex items-center gap-1 text-[#0d47a1] dark:text-blue-400">
                          <RefreshCw className="w-3 h-3" />
                          Sinkron Otomatis
                        </span>
                      ) : log.direction === 'EXPORT_PACKET' ? (
                        <span className="inline-flex items-center gap-1 text-slate-700 dark:text-slate-200">
                          <ArrowUpRight className="w-3.5 h-3.5" />
                          Ekspor Paket
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                          <ArrowDownLeft className="w-3.5 h-3.5" />
                          Impor Paket
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-4 text-slate-800 dark:text-slate-200">
                      {log.summary}
                    </td>
                    <td className="py-2.5 px-4 whitespace-nowrap text-slate-600 dark:text-slate-300">
                      {log.actorNama}
                    </td>
                    <td className="py-2.5 px-4 whitespace-nowrap text-right font-mono text-[11px]">
                      {log.verified ? (
                        <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                          <CheckCircle2 className="w-3 h-3" />
                          {log.integritySha256.slice(0, 12)}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-red-600 dark:text-red-400 font-semibold">
                          <AlertTriangle className="w-3 h-3" />
                          Ditolak
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
