import React, { useEffect, useState } from 'react';
import {
  X,
  Copy,
  Check,
  ShieldCheck,
  Lock,
  Upload,
  MessageCircle,
  ExternalLink,
  KeyRound,
  CheckCircle2,
  Clock,
} from 'lucide-react';
import { SchoolProfile } from '../../types/erapor';
import { LicenseManager } from '../../hooks/useLicenseManager';
import { LICENSE_BRANDING } from '../../utils/licenseConfig';
import { isSafeImageDataUrl, validateLogoFile } from '../../utils/securityUtils';

interface LicenseActivationModalProps {
  school: SchoolProfile;
  license: LicenseManager;
  pushToast: (
    type: 'success' | 'info' | 'warning' | 'error',
    title: string,
    description?: string
  ) => void;
}

export function LicenseActivationModal({
  school,
  license,
  pushToast,
}: LicenseActivationModalProps) {
  const {
    activationModalOpen,
    closeActivationModal,
    paywallBlockedFeature,
    effectiveStatus,
    isActive,
    remainingDays,
    currentRecord,
    submitPaymentConfirmation,
    openSuperAdminModal,
  } = license;

  const [namaSekolah, setNamaSekolah] = useState<string>(school.namaSekolah);
  const [npsn, setNpsn] = useState<string>(school.npsn);
  const [namaPengirimDana, setNamaPengirimDana] = useState<string>(
    currentRecord.lastSubmission?.namaPengirimDana ?? ''
  );
  const [noWaSekolah, setNoWaSekolah] = useState<string>(
    currentRecord.lastSubmission?.noWaSekolah ?? ''
  );
  const [buktiDataUrl, setBuktiDataUrl] = useState<string>(
    currentRecord.lastSubmission?.buktiTransferDataUrl ?? ''
  );
  const [buktiFileName, setBuktiFileName] = useState<string>('');
  const [copiedField, setCopiedField] = useState<'dana' | 'nominal' | null>(null);
  const [formError, setFormError] = useState<string>('');
  const [generatedWaUrl, setGeneratedWaUrl] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  useEffect(() => {
    if (activationModalOpen) {
      setNamaSekolah(school.namaSekolah);
      setNpsn(school.npsn);
      setNamaPengirimDana(currentRecord.lastSubmission?.namaPengirimDana ?? '');
      setNoWaSekolah(currentRecord.lastSubmission?.noWaSekolah ?? '');
      setBuktiDataUrl(currentRecord.lastSubmission?.buktiTransferDataUrl ?? '');
      setFormError('');
      setGeneratedWaUrl('');
      setIsSubmitting(false);
    }
  }, [activationModalOpen, school.namaSekolah, school.npsn, currentRecord.lastSubmission]);

  if (!activationModalOpen) return null;

  const copyToClipboard = async (value: string, field: 'dana' | 'nominal') => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      pushToast(
        'success',
        field === 'dana' ? 'Nomor DANA disalin' : 'Nominal transfer disalin',
        value
      );
      window.setTimeout(() => setCopiedField(null), 2000);
    } catch {
      pushToast('info', 'Salin manual', value);
    }
  };

  const handleBuktiUpload = (file: File | null) => {
    if (!file) return;
    const validation = validateLogoFile(file);
    if (!validation.valid) {
      pushToast('error', 'Bukti transfer ditolak', validation.error);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const res = typeof reader.result === 'string' ? reader.result : '';
      if (res && isSafeImageDataUrl(res)) {
        setBuktiDataUrl(res);
        setBuktiFileName(file.name);
      } else {
        pushToast('error', 'Format gambar tidak valid', 'Unggah gambar PNG, JPG, atau WebP.');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmitConfirmation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setFormError('');

    if (!namaSekolah.trim() || !npsn.trim()) {
      setFormError('Nama Sekolah dan NPSN wajib diisi.');
      return;
    }
    if (npsn.trim().replace(/[^a-zA-Z0-9_-]/g, '').length < 4) {
      setFormError('NPSN minimal terdiri dari 4 karakter angka/huruf yang valid.');
      return;
    }
    if (!namaPengirimDana.trim()) {
      setFormError('Masukkan Nama Pengirim DANA sesuai akun pengirim.');
      return;
    }
    if (!noWaSekolah.trim() || noWaSekolah.trim().length < 6) {
      setFormError('Masukkan Nomor WhatsApp aktif Operator / Sekolah (minimal 6 digit).');
      return;
    }

    setIsSubmitting(true);
    try {
      const { waUrl } = await submitPaymentConfirmation({
        namaSekolah,
        npsn,
        namaPengirimDana,
        noWaSekolah,
        buktiTransferDataUrl: buktiDataUrl || undefined,
      });

      setGeneratedWaUrl(waUrl);

      // Open WhatsApp safely via synthetic anchor click (rel=noopener noreferrer)
      const link = document.createElement('a');
      link.href = waUrl;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } finally {
      setIsSubmitting(false);
    }
  };

  const isPending = effectiveStatus === 'PENDING_VERIFICATION';

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="license-modal-title"
    >
      <div className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-xl max-w-3xl w-full my-auto shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-700 flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#0d47a1] dark:text-blue-400">
              Lisensi Resmi Satuan Pendidikan · {LICENSE_BRANDING.DEVELOPER_NAME}
            </p>
            <h2
              id="license-modal-title"
              className="text-lg font-bold text-slate-900 dark:text-slate-100 mt-0.5"
            >
              Aktivasi / Perpanjangan Lisensi 1 Tahun
            </h2>
          </div>
          <button
            type="button"
            onClick={closeActivationModal}
            className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-md cursor-pointer"
            aria-label="Tutup modal lisensi"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5 max-h-[78vh] overflow-y-auto">
          {/* Paywall Trigger Notice */}
          {paywallBlockedFeature && !isActive && (
            <div className="rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-4 flex items-start gap-3">
              <Lock className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
              <div className="text-xs text-amber-950 dark:text-amber-100 leading-relaxed">
                <p className="font-semibold">
                  Fitur Produksi Terkunci di Mode Demo: {paywallBlockedFeature}
                </p>
                <p className="mt-0.5 text-amber-900/90 dark:text-amber-200/90">
                  Anda tetap dapat mencoba input nilai &amp; pratinjau simulasi. Untuk mencetak Rapor
                  Resmi PDF, Leger Nilai, SKL, dan mengekspor Paket Sinkronisasi resmi antar
                  perangkat, aktifkan Lisensi Resmi Sekolah di bawah ini.
                </p>
              </div>
            </div>
          )}

          {/* Current License Status Strip */}
          {isActive && (
            <div className="rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 p-4 flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" />
              <div className="text-xs text-emerald-950 dark:text-emerald-100">
                <p className="font-semibold">
                  Lisensi Aktif (ACTIVE) — Sisa Masa Aktif{' '}
                  <span className="font-mono tabular-nums">{remainingDays} Hari</span>
                </p>
                <p className="mt-0.5 text-emerald-900/80 dark:text-emerald-200/80">
                  Berlaku untuk seluruh akun Admin, Guru Mapel, dan Wali Kelas di{' '}
                  <strong>{currentRecord.namaSekolah}</strong> (NPSN {currentRecord.npsn}) hingga{' '}
                  <span className="font-mono">
                    {currentRecord.expiresAt
                      ? new Date(currentRecord.expiresAt).toLocaleDateString('id-ID', {
                          day: '2-digit',
                          month: 'long',
                          year: 'numeric',
                        })
                      : '-'}
                  </span>
                  . Anda dapat melakukan perpanjangan +365 hari kapan saja.
                </p>
              </div>
            </div>
          )}

          {isPending && !isActive && (
            <div className="rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/40 p-4 flex items-start gap-3">
              <Clock className="w-5 h-5 text-[#0d47a1] dark:text-blue-400 shrink-0 mt-0.5" />
              <div className="text-xs text-blue-950 dark:text-blue-100">
                <p className="font-semibold">
                  Status: Menunggu Verifikasi (PENDING_VERIFICATION)
                </p>
                <p className="mt-0.5 text-blue-900/85 dark:text-blue-200/85">
                  Konfirmasi pembayaran atas nama{' '}
                  <strong>{currentRecord.lastSubmission?.namaPengirimDana || '-'}</strong> sudah
                  tercatat. Jika belum mengirim pesan WhatsApp, klik tombol konfirmasi di bawah
                  untuk membuka WhatsApp Admin.
                </p>
              </div>
            </div>
          )}

          {/* Package & DANA Payment Details */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
            <div className="md:col-span-5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 p-4 space-y-4">
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Paket Langganan Resmi Satuan Pendidikan
                </p>
                <div className="mt-1 flex items-baseline gap-1.5">
                  <span className="text-2xl font-bold font-mono tabular-nums text-[#0d47a1] dark:text-blue-400">
                    {LICENSE_BRANDING.PACKAGE_PRICE_FORMATTED}
                  </span>
                  <span className="text-xs text-slate-500 dark:text-slate-400">/ Tahun</span>
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-1.5 leading-relaxed">
                  Akses Penuh 365 Hari untuk seluruh akun Admin, Guru Mapel, dan Wali Kelas dalam 1
                  sekolah + Gratis Pembaruan &amp; Penyesuaian Regulasi selama masa aktif.
                </p>
              </div>

              <div className="pt-3 border-t border-slate-200 dark:border-slate-700 space-y-2.5">
                <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  Tujuan Transfer Pembayaran (DANA)
                </p>
                <div className="text-xs space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500 dark:text-slate-400">Metode</span>
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      Transfer DANA
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500 dark:text-slate-400">Nomor DANA</span>
                    <span className="font-mono font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                      {LICENSE_BRANDING.DANA_NUMBER}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500 dark:text-slate-400">Atas Nama</span>
                    <span className="font-semibold text-slate-900 dark:text-slate-100 text-right">
                      {LICENSE_BRANDING.DANA_HOLDER}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500 dark:text-slate-400">WhatsApp Admin</span>
                    <span className="font-mono text-slate-800 dark:text-slate-200 tabular-nums">
                      {LICENSE_BRANDING.WHATSAPP_DISPLAY}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => void copyToClipboard(LICENSE_BRANDING.DANA_NUMBER, 'dana')}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#0d47a1] dark:text-blue-300 bg-white dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-600 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                  >
                    {copiedField === 'dana' ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                        Nomor DANA Tersalin
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        Salin Nomor DANA
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      void copyToClipboard(String(LICENSE_BRANDING.PACKAGE_PRICE), 'nominal')
                    }
                    className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-600 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                  >
                    {copiedField === 'nominal' ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                        Nominal 150000 Tersalin
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        Salin Nominal (150000)
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>

            {/* Confirmation Form */}
            <form onSubmit={handleSubmitConfirmation} className="md:col-span-7 space-y-3.5">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Formulir Konfirmasi Pembayaran DANA
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Lengkapi data berikut setelah transfer DANA untuk mengirim konfirmasi otomatis ke
                  WhatsApp Admin.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Nama Sekolah
                  </label>
                  <input
                    type="text"
                    required
                    value={namaSekolah}
                    onChange={(e) => setNamaSekolah(e.target.value)}
                    placeholder="Contoh: SMA Pelita Bangsa"
                    className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-600 rounded-md focus:outline-none focus:border-[#0d47a1]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    NPSN Sekolah
                  </label>
                  <input
                    type="text"
                    required
                    value={npsn}
                    onChange={(e) => setNpsn(e.target.value)}
                    placeholder="8 digit NPSN"
                    className="w-full px-3 py-2 text-xs font-mono bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-600 rounded-md focus:outline-none focus:border-[#0d47a1]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Nama Pengirim DANA
                  </label>
                  <input
                    type="text"
                    required
                    value={namaPengirimDana}
                    onChange={(e) => setNamaPengirimDana(e.target.value)}
                    placeholder="Nama akun DANA pengirim"
                    className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-600 rounded-md focus:outline-none focus:border-[#0d47a1]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    No. WA Sekolah / Operator
                  </label>
                  <input
                    type="tel"
                    required
                    value={noWaSekolah}
                    onChange={(e) => setNoWaSekolah(e.target.value)}
                    placeholder="08xxxxxxxxxx"
                    className="w-full px-3 py-2 text-xs font-mono bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-600 rounded-md focus:outline-none focus:border-[#0d47a1]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Upload Foto Bukti Transfer DANA (PNG / JPG, maks 1,5 MB)
                </label>
                <div className="flex items-center gap-3">
                  <label className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-600 rounded-md cursor-pointer whitespace-nowrap">
                    <Upload className="w-3.5 h-3.5" />
                    {buktiDataUrl ? 'Ganti Bukti Transfer' : 'Pilih Foto Bukti'}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={(e) => {
                        handleBuktiUpload(e.target.files?.[0] ?? null);
                        e.target.value = '';
                      }}
                    />
                  </label>
                  {buktiDataUrl ? (
                    <div className="flex items-center gap-2 min-w-0">
                      <img
                        src={buktiDataUrl}
                        alt="Pratinjau bukti transfer"
                        className="w-9 h-9 object-cover rounded border border-slate-300 dark:border-slate-600 shrink-0"
                      />
                      <span className="text-[11px] text-emerald-700 dark:text-emerald-400 truncate">
                        {buktiFileName || 'Foto bukti transfer tersimpan'}
                      </span>
                    </div>
                  ) : (
                    <span className="text-[11px] text-slate-400 dark:text-slate-500">
                      Opsional di formulir (wajib dilampirkan di chat WA)
                    </span>
                  )}
                </div>
              </div>

              {formError && (
                <p className="text-xs font-medium text-red-600 dark:text-red-400">{formError}</p>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 rounded-md transition-colors whitespace-nowrap cursor-pointer"
              >
                <MessageCircle className="w-4 h-4" />
                {isSubmitting
                  ? 'Menyimpan Konfirmasi ke Database Server...'
                  : 'Konfirmasi Pembayaran via WhatsApp'}
              </button>

              {generatedWaUrl && (
                <div className="rounded-md border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                  <span className="text-emerald-900 dark:text-emerald-200">
                    Jika WhatsApp tidak terbuka otomatis, klik tautan langsung berikut:
                  </span>
                  <a
                    href={generatedWaUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-300 underline whitespace-nowrap shrink-0"
                  >
                    Buka WhatsApp Admin
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              )}
            </form>
          </div>
        </div>

        {/* Footer with Permanent Copyright & Super Admin Access */}
        <div className="px-6 py-3.5 border-t border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-[#0d47a1] dark:text-blue-400 shrink-0" />
            <span>{LICENSE_BRANDING.COPYRIGHT_TEXT}</span>
          </div>
          <button
            type="button"
            onClick={openSuperAdminModal}
            className="inline-flex items-center gap-1 font-semibold text-slate-600 dark:text-slate-300 hover:text-[#0d47a1] dark:hover:text-blue-400 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <KeyRound className="w-3 h-3" />
            Panel Super Admin (Tim IT)
          </button>
        </div>
      </div>
    </div>
  );
}
