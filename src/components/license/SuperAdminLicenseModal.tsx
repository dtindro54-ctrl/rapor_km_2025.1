import React, { useState } from 'react';
import {
  X,
  ShieldCheck,
  CheckCircle2,
  RotateCcw,
  PlusCircle,
  Lock,
  Eye,
  Trash2,
  LogIn,
  LogOut,
  AlertTriangle,
  Database,
  Loader2,
} from 'lucide-react';
import { LicenseManager } from '../../hooks/useLicenseManager';
import {
  LICENSE_BRANDING,
  LicenseStatus,
  normalizeNpsnKey,
} from '../../utils/licenseConfig';
import { isSafeRasterImageDataUrl } from '../../utils/securityUtils';

interface SuperAdminLicenseModalProps {
  license: LicenseManager;
}

interface PendingDeleteTarget {
  npsn: string;
  namaSekolah: string;
  effectiveStatus: LicenseStatus;
}

export function SuperAdminLicenseModal({ license }: SuperAdminLicenseModalProps) {
  const {
    superAdminModalOpen,
    closeSuperAdminModal,
    authUser,
    isSuperAdminAuthorized,
    adminLoading,
    adminLoadError,
    refreshSuperAdminData,
    allSchoolRecords,
    superAdminSignInWithGoogle,
    superAdminSignOut,
    activateSchoolLicense365,
    revokeSchoolLicenseToDemo,
    deleteSchoolLicense,
    updateSuperAdminPin,
  } = license;

  const [authError, setAuthError] = useState<string>('');
  const [signingIn, setSigningIn] = useState<boolean>(false);

  // Manual NPSN activation form
  const [manualNpsn, setManualNpsn] = useState<string>('');
  const [manualSchoolName, setManualSchoolName] = useState<string>('');
  const [busyNpsn, setBusyNpsn] = useState<string | null>(null);

  // Proof photo viewer
  const [previewProofUrl, setPreviewProofUrl] = useState<string | null>(null);

  // Delete confirmation dialog state (in-app modal, no window.confirm)
  const [deleteTarget, setDeleteTarget] = useState<PendingDeleteTarget | null>(null);
  const [deleting, setDeleting] = useState<boolean>(false);

  // PIN change form
  const [newSuperPin, setNewSuperPin] = useState<string>('');
  const [showPinForm, setShowPinForm] = useState<boolean>(false);

  if (!superAdminModalOpen) return null;

  const handleClose = () => {
    setAuthError('');
    setPreviewProofUrl(null);
    setDeleteTarget(null);
    closeSuperAdminModal();
  };

  const handleGoogleSignIn = async () => {
    setAuthError('');
    setSigningIn(true);
    try {
      const res = await superAdminSignInWithGoogle();
      if (!res.ok && res.message) {
        setAuthError(res.message);
      }
    } finally {
      setSigningIn(false);
    }
  };

  const handleManualActivate = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = manualNpsn.trim().replace(/[^a-zA-Z0-9_-]/g, '');
    if (cleaned.length < 4) return;
    setBusyNpsn(cleaned);
    try {
      const ok = await activateSchoolLicense365(
        cleaned,
        manualSchoolName.trim() || `Sekolah NPSN ${cleaned}`
      );
      if (ok) {
        setManualNpsn('');
        setManualSchoolName('');
      }
    } finally {
      setBusyNpsn(null);
    }
  };

  const handleActivateRow = async (npsn: string, namaSekolah: string) => {
    const key = normalizeNpsnKey(npsn);
    setBusyNpsn(key);
    try {
      await activateSchoolLicense365(key, namaSekolah);
    } finally {
      setBusyNpsn(null);
    }
  };

  const handleRevokeRow = async (npsn: string) => {
    const key = normalizeNpsnKey(npsn);
    setBusyNpsn(key);
    try {
      await revokeSchoolLicenseToDemo(key);
    } finally {
      setBusyNpsn(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    try {
      const ok = await deleteSchoolLicense(deleteTarget.npsn, deleteTarget.namaSekolah);
      if (ok) {
        setDeleteTarget(null);
      }
    } finally {
      setDeleting(false);
    }
  };

  const handleChangeSuperPin = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await updateSuperAdminPin(newSuperPin);
    if (ok) {
      setNewSuperPin('');
      setShowPinForm(false);
    }
  };

  const activeCount = allSchoolRecords.filter((r) => r.effectiveStatus === 'ACTIVE').length;
  const pendingCount = allSchoolRecords.filter(
    (r) => r.effectiveStatus === 'PENDING_VERIFICATION'
  ).length;
  const demoCount = allSchoolRecords.filter(
    (r) => r.effectiveStatus === 'DEMO' || r.effectiveStatus === 'EXPIRED'
  ).length;

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="super-admin-modal-title"
    >
      <div className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-xl max-w-5xl w-full my-auto shadow-2xl overflow-hidden relative">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-700 flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#0d47a1] dark:text-blue-400">
              Otorisasi Internal Pengembang · {LICENSE_BRANDING.DEVELOPER_NAME}
            </p>
            <h2
              id="super-admin-modal-title"
              className="text-lg font-bold text-slate-900 dark:text-slate-100 mt-0.5"
            >
              Panel Super Admin — Verifikasi &amp; Aktivasi Lisensi 365 Hari
            </h2>
          </div>
          <div className="flex items-center gap-2">
            {isSuperAdminAuthorized && authUser && (
              <button
                type="button"
                onClick={() => void superAdminSignOut()}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-600 rounded-md cursor-pointer"
                title={`Keluar dari ${authUser.email || 'akun Super Admin'}`}
              >
                <LogOut className="w-3.5 h-3.5" />
                Keluar ({authUser.email})
              </button>
            )}
            <button
              type="button"
              onClick={handleClose}
              className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-md cursor-pointer"
              aria-label="Tutup Panel Super Admin"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        {!isSuperAdminAuthorized ? (
          <div className="p-6 max-w-md mx-auto space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-[#e8f0fe] dark:bg-blue-950/70 text-[#0d47a1] dark:text-blue-400 flex items-center justify-center shrink-0">
                <Lock className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Otorisasi Akun Super Admin (Database Server)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Masuk dengan akun Google Super Admin terdaftar untuk mengelola status lisensi
                  sekolah, bukti DANA, dan menghapus data sekolah secara permanen di server.
                </p>
              </div>
            </div>

            {authUser && !isSuperAdminAuthorized && (
              <div className="rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-3 text-xs text-amber-900 dark:text-amber-200">
                Akun Google aktif saat ini (<strong>{authUser.email}</strong>) bukan akun Super
                Admin terdaftar. Silakan ganti ke akun Super Admin resmi.
              </div>
            )}

            {authError && (
              <p className="text-xs font-medium text-red-600 dark:text-red-400">{authError}</p>
            )}

            <button
              type="button"
              disabled={signingIn}
              onClick={() => void handleGoogleSignIn()}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#0d47a1] hover:bg-[#09367c] disabled:opacity-60 rounded-md transition-colors cursor-pointer"
            >
              {signingIn ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <LogIn className="w-4 h-4" />
              )}
              {authUser
                ? 'Ganti Akun Google (Super Admin)'
                : 'Masuk dengan Google (Super Admin)'}
            </button>
          </div>
        ) : (
          <div className="p-6 space-y-5 max-h-[78vh] overflow-y-auto">
            {/* Summary Metrics */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="border border-slate-200 dark:border-slate-700 rounded-lg p-3.5">
                <span className="text-slate-500 dark:text-slate-400 block">
                  Total Sekolah (Unik NPSN)
                </span>
                <span className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5 block">
                  {adminLoadError && allSchoolRecords.length === 0 ? '—' : allSchoolRecords.length}
                </span>
              </div>
              <div className="border border-slate-200 dark:border-slate-700 rounded-lg p-3.5">
                <span className="text-slate-500 dark:text-slate-400 block">
                  Menunggu Verifikasi
                </span>
                <span className="text-lg font-bold font-mono tabular-nums text-[#0d47a1] dark:text-blue-400 mt-0.5 block">
                  {adminLoadError && allSchoolRecords.length === 0 ? '—' : pendingCount}
                </span>
              </div>
              <div className="border border-slate-200 dark:border-slate-700 rounded-lg p-3.5">
                <span className="text-slate-500 dark:text-slate-400 block">Aktif (365 Hari)</span>
                <span className="text-lg font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400 mt-0.5 block">
                  {adminLoadError && allSchoolRecords.length === 0 ? '—' : activeCount}
                </span>
              </div>
              <div className="border border-slate-200 dark:border-slate-700 rounded-lg p-3.5">
                <span className="text-slate-500 dark:text-slate-400 block">
                  Mode Demo / Berakhir
                </span>
                <span className="text-lg font-bold font-mono tabular-nums text-amber-700 dark:text-amber-400 mt-0.5 block">
                  {adminLoadError && allSchoolRecords.length === 0 ? '—' : demoCount}
                </span>
              </div>
            </div>

            {/* Registered Schools & 1-Click Activation Table */}
            <div className="border border-slate-200 dark:border-slate-700 rounded-lg overflow-hidden">
              <div className="px-4 py-3 bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      Daftar Sekolah &amp; Permintaan Verifikasi DANA
                    </h3>
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
                      <Database className="w-3 h-3" />
                      Database Server Permanen
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Setiap sekolah dikunci unik berdasarkan NPSN (tanpa duplikasi). Klik
                    &ldquo;Aktifkan 1 Tahun&rdquo; untuk mengaktifkan lisensi atau &ldquo;Hapus&rdquo;
                    untuk menghapus permanen sekolah DEMO / batal berlangganan.
                  </p>
                </div>
                <div className="flex items-center gap-3 self-start sm:self-auto">
                  <button
                    type="button"
                    disabled={adminLoading}
                    onClick={() => void refreshSuperAdminData()}
                    className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 dark:text-slate-200 hover:text-[#0d47a1] dark:hover:text-blue-400 disabled:opacity-50 whitespace-nowrap cursor-pointer"
                  >
                    <RotateCcw className={`w-3.5 h-3.5 ${adminLoading ? 'animate-spin' : ''}`} />
                    Muat Ulang
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowPinForm((v) => !v)}
                    className="text-xs font-medium text-[#0d47a1] dark:text-blue-400 hover:underline whitespace-nowrap cursor-pointer"
                  >
                    {showPinForm ? 'Tutup Ubah PIN' : 'Ubah PIN Cadangan'}
                  </button>
                </div>
              </div>

              {showPinForm && (
                <form
                  onSubmit={handleChangeSuperPin}
                  className="px-4 py-3 bg-blue-50/60 dark:bg-blue-950/30 border-b border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center gap-2"
                >
                  <input
                    type="password"
                    value={newSuperPin}
                    onChange={(e) => setNewSuperPin(e.target.value)}
                    placeholder="Masukkan PIN baru (min 6 karakter, disimpan di server)..."
                    className="flex-1 px-3 py-1.5 text-xs font-mono bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-600 rounded-md"
                  />
                  <button
                    type="submit"
                    className="px-3 py-1.5 text-xs font-semibold text-white bg-[#0d47a1] hover:bg-[#09367c] rounded-md whitespace-nowrap cursor-pointer"
                  >
                    Simpan PIN Baru
                  </button>
                </form>
              )}

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 bg-slate-50/50 dark:bg-slate-900/30">
                      <th className="py-2.5 px-4 font-semibold">Satuan Pendidikan &amp; NPSN</th>
                      <th className="py-2.5 px-4 font-semibold">Status &amp; Masa Aktif</th>
                      <th className="py-2.5 px-4 font-semibold">Info Konfirmasi DANA</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Aksi 1-Klik</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-700/70">
                    {adminLoading ? (
                      <tr>
                        <td
                          colSpan={4}
                          className="py-8 px-4 text-center text-xs text-slate-500 dark:text-slate-400"
                        >
                          <span className="inline-flex items-center gap-2">
                            <Loader2 className="w-4 h-4 animate-spin text-[#0d47a1]" />
                            Memuat daftar sekolah dari database server...
                          </span>
                        </td>
                      </tr>
                    ) : adminLoadError && allSchoolRecords.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="py-6 px-4">
                          <div className="rounded-lg border border-amber-300 dark:border-amber-700/80 bg-amber-50 dark:bg-amber-950/40 p-4 text-xs text-amber-950 dark:text-amber-200 space-y-2">
                            <div className="flex items-start gap-2">
                              <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                              <div>
                                <p className="font-semibold">
                                  Daftar sekolah belum dapat ditampilkan sementara — Data 100% AMAN (tidak hilang)
                                </p>
                                <p className="mt-1 leading-relaxed">{adminLoadError}</p>
                              </div>
                            </div>
                          </div>
                        </td>
                      </tr>
                    ) : allSchoolRecords.length === 0 ? (
                      <tr>
                        <td
                          colSpan={4}
                          className="py-8 px-4 text-center text-xs text-slate-500 dark:text-slate-400"
                        >
                          Belum ada satuan pendidikan terdaftar di database server. Gunakan form
                          Aktivasi Manual NPSN di bawah atau tunggu pendaftaran sekolah.
                        </td>
                      </tr>
                    ) : (
                      allSchoolRecords.map((rec) => {
                        const rowKey = normalizeNpsnKey(rec.npsn);
                        const isBusy = busyNpsn === rowKey;
                        return (
                          <tr
                            key={rowKey}
                            className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                          >
                            <td className="py-3 px-4">
                              <p className="font-semibold text-slate-900 dark:text-slate-100">
                                {rec.namaSekolah}
                              </p>
                              <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                                NPSN: {rowKey}
                              </p>
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              {rec.effectiveStatus === 'ACTIVE' ? (
                                <div>
                                  <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                                    ACTIVE ({rec.remainingDays} hari)
                                  </span>
                                  <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                                    s.d.{' '}
                                    {rec.expiresAt
                                      ? new Date(rec.expiresAt).toLocaleDateString('id-ID')
                                      : '-'}
                                  </p>
                                </div>
                              ) : rec.effectiveStatus === 'PENDING_VERIFICATION' ? (
                                <span className="font-semibold text-[#0d47a1] dark:text-blue-400">
                                  PENDING_VERIFICATION
                                </span>
                              ) : rec.effectiveStatus === 'EXPIRED' ? (
                                <span className="font-semibold text-red-600 dark:text-red-400">
                                  EXPIRED
                                </span>
                              ) : (
                                <span className="font-semibold text-amber-700 dark:text-amber-400">
                                  DEMO (Terkunci)
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-4">
                              {rec.lastSubmission ? (
                                <div className="space-y-0.5 text-[11px]">
                                  <p className="text-slate-800 dark:text-slate-200">
                                    Pengirim: <strong>{rec.lastSubmission.namaPengirimDana}</strong>
                                  </p>
                                  <p className="font-mono text-slate-500 dark:text-slate-400">
                                    WA: {rec.lastSubmission.noWaSekolah}
                                  </p>
                                  {isSafeRasterImageDataUrl(
                                    rec.lastSubmission.buktiTransferDataUrl
                                  ) && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setPreviewProofUrl(
                                          isSafeRasterImageDataUrl(
                                            rec.lastSubmission?.buktiTransferDataUrl
                                          )
                                            ? rec.lastSubmission.buktiTransferDataUrl
                                            : null
                                        )
                                      }
                                      className="inline-flex items-center gap-1 text-[#0d47a1] dark:text-blue-400 font-semibold hover:underline cursor-pointer"
                                    >
                                      <Eye className="w-3 h-3" />
                                      Lihat Bukti Transfer
                                    </button>
                                  )}
                                </div>
                              ) : (
                                <span className="text-[11px] text-slate-400 dark:text-slate-500">
                                  Belum ada pengajuan
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap text-right">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => void handleActivateRow(rowKey, rec.namaSekolah)}
                                  title={
                                    rec.effectiveStatus === 'ACTIVE'
                                      ? 'Perpanjang masa aktif +1 Tahun tanpa menghapus data produksi'
                                      : 'Aktifkan 1 Tahun & bersihkan seluruh data simulasi demo'
                                  }
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 rounded-md whitespace-nowrap cursor-pointer"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  {rec.effectiveStatus === 'ACTIVE'
                                    ? 'Perpanjang +1 Tahun'
                                    : 'Aktifkan 1 Tahun'}
                                </button>
                                {rec.effectiveStatus !== 'DEMO' && (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => void handleRevokeRow(rowKey)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-60 border border-slate-300 dark:border-slate-600 rounded-md whitespace-nowrap cursor-pointer"
                                    title="Kembalikan status sekolah ke Mode Demo"
                                  >
                                    <RotateCcw className="w-3 h-3" />
                                    Set DEMO
                                  </button>
                                )}
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() =>
                                    setDeleteTarget({
                                      npsn: rowKey,
                                      namaSekolah: rec.namaSekolah,
                                      effectiveStatus: rec.effectiveStatus,
                                    })
                                  }
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-white bg-red-600 hover:bg-red-700 disabled:opacity-60 rounded-md whitespace-nowrap cursor-pointer"
                                  title="Hapus permanen data sekolah dari database server"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  Hapus
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Proof Photo Lightbox */}
            {previewProofUrl && isSafeRasterImageDataUrl(previewProofUrl) && (
              <div className="border border-slate-200 dark:border-slate-700 rounded-lg p-4 bg-slate-50 dark:bg-slate-900/60 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    Pratinjau Foto Bukti Transfer DANA
                  </span>
                  <button
                    type="button"
                    onClick={() => setPreviewProofUrl(null)}
                    className="text-xs font-medium text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
                  >
                    Tutup Pratinjau
                  </button>
                </div>
                <img
                  src={previewProofUrl}
                  alt="Bukti Transfer DANA"
                  className="max-h-72 mx-auto rounded border border-slate-300 dark:border-slate-600 object-contain"
                />
              </div>
            )}

            {/* Quick Manual NPSN Activation */}
            <form
              onSubmit={handleManualActivate}
              className="border border-slate-200 dark:border-slate-700 rounded-lg p-4 space-y-3"
            >
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-slate-100">
                <PlusCircle className="w-4 h-4 text-[#0d47a1] dark:text-blue-400" />
                <span>Aktivasi Manual NPSN Baru (Langsung 365 Hari · Unik NPSN)</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                <input
                  type="text"
                  required
                  value={manualNpsn}
                  onChange={(e) => setManualNpsn(e.target.value)}
                  placeholder="NPSN Sekolah (mis. 20219999)"
                  className="sm:col-span-4 px-3 py-2 text-xs font-mono bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-600 rounded-md"
                />
                <input
                  type="text"
                  value={manualSchoolName}
                  onChange={(e) => setManualSchoolName(e.target.value)}
                  placeholder="Nama Satuan Pendidikan"
                  className="sm:col-span-5 px-3 py-2 text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-600 rounded-md"
                />
                <button
                  type="submit"
                  disabled={busyNpsn !== null}
                  className="sm:col-span-3 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-[#0d47a1] hover:bg-[#09367c] disabled:opacity-60 rounded-md whitespace-nowrap cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Aktifkan 1 Tahun
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Permanent Footer */}
        <div className="px-6 py-3 border-t border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
          <ShieldCheck className="w-3.5 h-3.5 text-[#0d47a1] dark:text-blue-400 shrink-0" />
          <span>{LICENSE_BRANDING.COPYRIGHT_TEXT}</span>
        </div>

        {/* In-App Delete Confirmation Dialog */}
        {deleteTarget && (
          <div
            className="absolute inset-0 z-10 flex items-center justify-center bg-slate-950/60 p-4"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-school-dialog-title"
          >
            <div className="bg-white dark:bg-[#0f172a] border border-red-200 dark:border-red-900/80 rounded-xl max-w-md w-full p-5 shadow-2xl space-y-4">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-lg bg-red-100 dark:bg-red-950/80 text-red-600 dark:text-red-400 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3
                    id="delete-school-dialog-title"
                    className="text-sm font-bold text-slate-900 dark:text-slate-100"
                  >
                    Hapus Permanen Data Sekolah?
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                    Anda akan menghapus data lisensi dan bukti konfirmasi DANA untuk:
                  </p>
                  <div className="mt-2 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 p-2.5 text-xs space-y-0.5">
                    <p className="font-semibold text-slate-900 dark:text-slate-100">
                      {deleteTarget.namaSekolah}
                    </p>
                    <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                      NPSN: {deleteTarget.npsn} · Status: {deleteTarget.effectiveStatus}
                    </p>
                  </div>
                  <p className="text-[11px] text-red-600 dark:text-red-400 mt-2">
                    Tindakan ini menghapus data secara permanen dari database server dan tidak dapat
                    dibatalkan.
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => setDeleteTarget(null)}
                  className="px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-md cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => void handleConfirmDelete()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 disabled:opacity-60 rounded-md cursor-pointer"
                >
                  {deleting ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="w-3.5 h-3.5" />
                  )}
                  {deleting ? 'Menghapus...' : 'Ya, Hapus Permanen'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
