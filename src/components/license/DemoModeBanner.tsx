import { ShieldAlert, Clock, KeyRound, CheckCircle2 } from 'lucide-react';
import { LicenseManager } from '../../hooks/useLicenseManager';
import { LICENSE_BRANDING } from '../../utils/licenseConfig';

interface DemoModeBannerProps {
  license: LicenseManager;
}

export function DemoModeBanner({ license }: DemoModeBannerProps) {
  const { effectiveStatus, isActive, currentRecord, openActivationModal } = license;

  if (isActive) return null;

  const isPending = effectiveStatus === 'PENDING_VERIFICATION';
  const isExpired = effectiveStatus === 'EXPIRED';

  return (
    <div
      className={`no-print border-b px-4 sm:px-6 lg:px-8 py-2.5 transition-colors ${
        isPending
          ? 'bg-blue-50 dark:bg-blue-950/50 border-blue-200 dark:border-blue-800/80 text-blue-950 dark:text-blue-100'
          : 'bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800/80 text-amber-950 dark:text-amber-100'
      }`}
    >
      <div className="max-w-[1440px] mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-start sm:items-center gap-2.5 min-w-0 text-xs leading-relaxed">
          {isPending ? (
            <Clock className="w-4 h-4 text-[#0d47a1] dark:text-blue-400 shrink-0 mt-0.5 sm:mt-0" />
          ) : (
            <ShieldAlert className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5 sm:mt-0" />
          )}
          <p className="min-w-0">
            {isPending ? (
              <>
                <strong className="font-semibold">Menunggu Verifikasi Pembayaran DANA.</strong>{' '}
                Konfirmasi untuk <strong>{currentRecord.namaSekolah}</strong> (NPSN{' '}
                <span className="font-mono">{currentRecord.npsn}</span>) telah tercatat. Tim IT SMA
                PELITA BANGSA akan segera mengaktifkan lisensi 365 hari sekolah Anda.
              </>
            ) : isExpired ? (
              <>
                <strong className="font-semibold">Masa Aktif Lisensi Berakhir.</strong> Perpanjang
                Lisensi Resmi Sekolah ({LICENSE_BRANDING.PACKAGE_PRICE_FORMATTED} / Tahun) untuk
                membuka kembali fitur cetak Rapor, Leger, SKL & ekspor paket sekolah Anda.
              </>
            ) : (
              <>
                <strong className="font-semibold">Mode Uji Coba (Demo).</strong> Aktifkan Lisensi
                Resmi Sekolah ({LICENSE_BRANDING.PACKAGE_PRICE_FORMATTED} / Tahun) untuk membuka
                fitur cetak Rapor &amp; pengelolaan data sekolah Anda.
              </>
            )}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => openActivationModal()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#0d47a1] hover:bg-[#09367c] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isPending ? (
              <>
                <CheckCircle2 className="w-3.5 h-3.5" />
                Status &amp; Konfirmasi WA
              </>
            ) : (
              <>
                <KeyRound className="w-3.5 h-3.5" />
                Aktivasi Lisensi ({LICENSE_BRANDING.PACKAGE_PRICE_FORMATTED}/Thn)
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
