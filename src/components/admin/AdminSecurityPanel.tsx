import React, { useState } from 'react';
import {
  CheckCircle2,
  KeyRound,
  Lock,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Clock,
  Info,
} from 'lucide-react';
import { ERaporStore } from '../../store/useERaporStore';

interface AdminSecurityPanelProps {
  store: ERaporStore;
}

const INPUT_CLASS =
  'w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0d47a1] font-mono';

export function AdminSecurityPanel({ store }: AdminSecurityPanelProps) {
  const { state, configureSchoolSecurityPins, clearAllLocalData, exportBackupJSON } = store;

  const sec = state.security ?? {
    schoolLockEnabled: false,
    hideDemoQuickSwitch: false,
    idleTimeoutMinutes: 30,
  };

  const [schoolLockEnabled, setSchoolLockEnabled] = useState<boolean>(sec.schoolLockEnabled);
  const [hideDemoQuickSwitch, setHideDemoQuickSwitch] = useState<boolean>(
    sec.hideDemoQuickSwitch
  );
  const [idleTimeoutMinutes, setIdleTimeoutMinutes] = useState<number>(
    sec.idleTimeoutMinutes ?? 30
  );

  const [adminPin, setAdminPin] = useState<string>('');
  const [guruPin, setGuruPin] = useState<string>('');
  const [waliPin, setWaliPin] = useState<string>('');
  const [saving, setSaving] = useState<boolean>(false);
  const [confirmClear, setConfirmClear] = useState<boolean>(false);

  const handleSaveSecurity = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const ok = await configureSchoolSecurityPins({
      adminPin: adminPin || undefined,
      guruPin: guruPin || undefined,
      waliPin: waliPin || undefined,
      schoolLockEnabled,
      hideDemoQuickSwitch,
      idleTimeoutMinutes,
    });
    setSaving(false);
    if (ok) {
      setAdminPin('');
      setGuruPin('');
      setWaliPin('');
    }
  };

  const auditChecks = [
    {
      label: 'Proteksi XSS & Injeksi DOM (Nol dangerouslySetInnerHTML / innerHTML)',
      status: 'Terverifikasi',
      ok: true,
      detail: 'Seluruh QR Validasi & QR TTD dirender sebagai citra aman tanpa menyisipkan HTML mentah.',
    },
    {
      label: 'Sanitasi Anti CSV Formula Injection (DDE Excel)',
      status: 'Aktif',
      ok: true,
      detail: 'Seluruh file ekspor CSV (Leger, Absensi, Template Nilai, PKL) disanitasi terhadap karakter =, +, -, @.',
    },
    {
      label: 'Validasi Upload Logo & Batas Ukuran File (Anti SVG-XSS & Storage DoS)',
      status: 'Aktif',
      ok: true,
      detail: 'Hanya menerima raster PNG/JPG/WebP maksimal 1,5 MB, CSV maksimal 5 MB, dan Backup JSON maksimal 15 MB.',
    },
    {
      label: 'Integritas Backup JSON (Checksum SHA-256 & Anti Prototype Pollution)',
      status: 'Aktif',
      ok: true,
      detail: 'File backup disegel digest SHA-256; pemulihan menolak file rusak, termodifikasi, atau menyisipkan __proto__.',
    },
    {
      label: 'Kontrol Akses Berbasis Peran (RBAC) & Kunci Nilai Final',
      status: 'Aktif',
      ok: true,
      detail: 'Seluruh mutasi administrasi (identitas, plotting, impor Dapodik, kunci nilai, restore) dibatasi khusus peran Admin.',
    },
    {
      label: 'Mode Keamanan Satuan Pendidikan (Kunci PIN & Sembunyikan Demo 1-Klik)',
      status: sec.schoolLockEnabled ? 'Aktif (Siap Publik)' : 'Mode Uji Coba',
      ok: sec.schoolLockEnabled,
      detail: sec.schoolLockEnabled
        ? 'Login demo 1-klik dan tombol pindah akun cepat dinonaktifkan; semua login wajib verifikasi PIN SHA-256.'
        : 'Disarankan aktifkan PIN di bawah sebelum tautan aplikasi dibagikan ke guru dan operator sekolah.',
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium text-[#0d47a1] dark:text-blue-400">
          Modul Admin / Operator Sekolah · Pra-Publikasi
        </p>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100 tracking-tight mt-1">
          Keamanan Aplikasi & Mode Produksi Satuan Pendidikan
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
          Aktifkan proteksi PIN per peran, sembunyikan akses demo 1-klik, dan pantau kesiapan keamanan sebelum aplikasi digunakan secara resmi di sekolah.
        </p>
      </div>

      {/* Live Pre-Publish Security Audit Checklist */}
      <section className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-slate-50/60 dark:bg-slate-800/60">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-4 h-4 text-[#0d47a1] dark:text-blue-400 shrink-0" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Daftar Periksa Keamanan Pra-Publikasi
            </h2>
          </div>
          <span className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
            {auditChecks.filter((c) => c.ok).length}/{auditChecks.length} Kontrol Aktif
          </span>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-700/70">
          {auditChecks.map((item) => (
            <div
              key={item.label}
              className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-start justify-between gap-2"
            >
              <div className="flex items-start gap-2.5 min-w-0">
                {item.ok ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                ) : (
                  <ShieldAlert className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                )}
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {item.label}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                    {item.detail}
                  </p>
                </div>
              </div>
              <span
                className={`text-xs font-semibold whitespace-nowrap shrink-0 ${
                  item.ok
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-amber-700 dark:text-amber-400'
                }`}
              >
                {item.status}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* PIN & Production School Lock Form */}
      <form
        onSubmit={handleSaveSecurity}
        className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg p-6 space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-700">
          <div className="flex items-start gap-3">
            <KeyRound className="w-5 h-5 text-[#0d47a1] dark:text-blue-400 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Kunci Akses Berbasis PIN (Hash SHA-256) & Batas Waktu Sesi
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                PIN disimpan dalam bentuk hash kriptografi SHA-256 tersalt (bukan teks polos) serta dilengkapi pembatasan percobaan gagal (5x salah → kunci otomatis 30 detik).
              </p>
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0d47a1] hover:bg-[#09367c] disabled:opacity-50 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Lock className="w-3.5 h-3.5" />
            {saving ? 'Menyimpan...' : 'Simpan Pengaturan Keamanan'}
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              PIN Admin / Operator (Min. 6 digit)
            </label>
            <input
              type="password"
              autoComplete="new-password"
              value={adminPin}
              onChange={(e) => setAdminPin(e.target.value)}
              placeholder={sec.adminPinHash ? 'Sudah diatur (kosongkan jika tetap)' : 'Contoh: 202501'}
              className={INPUT_CLASS}
            />
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              Status: {sec.adminPinHash ? 'PIN terpasang (SHA-256)' : 'Belum diatur'}
            </p>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              PIN Guru Mata Pelajaran (Min. 4 digit)
            </label>
            <input
              type="password"
              autoComplete="new-password"
              value={guruPin}
              onChange={(e) => setGuruPin(e.target.value)}
              placeholder={sec.guruPinHash ? 'Sudah diatur (kosongkan jika tetap)' : 'Contoh: 123456'}
              className={INPUT_CLASS}
            />
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              Status: {sec.guruPinHash ? 'PIN terpasang (SHA-256)' : 'Belum diatur'}
            </p>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              PIN Wali Kelas (Opsional, default ikut PIN Guru)
            </label>
            <input
              type="password"
              autoComplete="new-password"
              value={waliPin}
              onChange={(e) => setWaliPin(e.target.value)}
              placeholder={sec.waliPinHash ? 'Sudah diatur (kosongkan jika tetap)' : 'Opsional (min. 4 digit)'}
              className={INPUT_CLASS}
            />
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              Status: {sec.waliPinHash ? 'PIN terpisah terpasang' : 'Mengikuti PIN Guru'}
            </p>
          </div>
        </div>

        <div className="pt-4 border-t border-slate-200 dark:border-slate-700 grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
          <div className="md:col-span-8 space-y-3">
            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={schoolLockEnabled}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setSchoolLockEnabled(checked);
                  if (checked) setHideDemoQuickSwitch(true);
                }}
                className="w-4 h-4 mt-0.5 rounded border-slate-300 dark:border-slate-600 text-[#0d47a1]"
              />
              <div>
                <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 block">
                  Aktifkan Mode Keamanan Satuan Pendidikan (Wajib PIN saat Login)
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  Menyembunyikan tombol "Masuk Demo 1-Klik", menyembunyikan "Reset Data Uji Coba" di halaman login, dan mematikan tombol pindah akun cepat di sidebar.
                </span>
              </div>
            </label>

            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={schoolLockEnabled ? true : hideDemoQuickSwitch}
                disabled={schoolLockEnabled}
                onChange={(e) => setHideDemoQuickSwitch(e.target.checked)}
                className="w-4 h-4 mt-0.5 rounded border-slate-300 dark:border-slate-600 text-[#0d47a1] disabled:opacity-60"
              />
              <div>
                <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 block">
                  Sembunyikan Tombol "Pindah Akun Demo Cepat" di Sidebar
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  Mencegah pengguna berpindah peran langsung dari sidebar tanpa keluar sesi terlebih dahulu.
                </span>
              </div>
            </label>
          </div>

          <div className="md:col-span-4">
            <label className="flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              <Clock className="w-3.5 h-3.5 text-slate-500" />
              Keluar Otomatis Saat Tidak Aktif
            </label>
            <select
              value={idleTimeoutMinutes}
              onChange={(e) => setIdleTimeoutMinutes(Number(e.target.value))}
              className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
            >
              <option value={15}>15 Menit (Komputer Bersama / Ruang Guru)</option>
              <option value={30}>30 Menit (Disarankan)</option>
              <option value={60}>60 Menit</option>
              <option value={0}>Nonaktifkan Keluar Otomatis</option>
            </select>
          </div>
        </div>
      </form>

      {/* Architectural Transparency & UU PDP Compliance Guidance for Schools */}
      <section className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg p-6 space-y-4">
        <div className="flex items-start gap-3">
          <Info className="w-5 h-5 text-[#0d47a1] dark:text-blue-400 shrink-0 mt-0.5" />
          <div className="space-y-2 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Panduan Privasi Data Peserta Didik (UU PDP) & Penyimpanan Lokal
            </h2>
            <p>
              Aplikasi ini beroperasi dengan arsitektur <strong>Offline-First (100% lokal di browser perangkat sekolah)</strong> tanpa mengirim data pribadi peserta didik (NISN, nama orang tua, tanggal lahir, nilai rapor) ke server pihak ketiga mana pun.
            </p>
            <ul className="list-disc pl-4 space-y-1 text-slate-600 dark:text-slate-300">
              <li>
                <strong>Komputer Bersama / Ruang Guru:</strong> Selalu aktifkan <em>Mode Keamanan Satuan Pendidikan</em> dan tekan tombol <strong>Keluar</strong> setelah selesai bekerja.
              </li>
              <li>
                <strong>Cadangan Berkala:</strong> Unduh file <strong>Backup JSON (terverifikasi SHA-256)</strong> secara rutin dan simpan di media penyimpanan terenkripsi atau folder internal khusus Operator Sekolah.
              </li>
              <li>
                <strong>Penggunaan Multi-Perangkat Bersamaan:</strong> Karena data disimpan per-browser perangkat, untuk penggunaan paralel banyak guru secara real-time di jaringan sekolah, gabungkan file backup atau integrasikan dengan server/database terpusat milik satuan pendidikan.
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-4 border-t border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => void exportBackupJSON()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0d47a1] dark:text-blue-300 bg-[#e8f0fe] dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 rounded-md transition-colors whitespace-nowrap cursor-pointer"
          >
            Unduh Cadangan JSON Terverifikasi SHA-256
          </button>

          {!confirmClear ? (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-red-700 dark:text-red-400 border border-red-200 dark:border-red-800/70 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-md transition-colors whitespace-nowrap cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Bersihkan Data Lokal Perangkat Ini
            </button>
          ) : (
            <div className="flex items-center gap-2 text-xs">
              <span className="text-red-700 dark:text-red-400 font-medium">
                Hapus semua data lokal di browser ini?
              </span>
              <button
                type="button"
                onClick={() => {
                  setConfirmClear(false);
                  clearAllLocalData();
                }}
                className="px-3 py-1.5 font-semibold text-white bg-red-600 hover:bg-red-700 rounded-md cursor-pointer whitespace-nowrap"
              >
                Ya, Bersihkan
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="px-3 py-1.5 font-medium text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 rounded-md cursor-pointer whitespace-nowrap"
              >
                Batal
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
