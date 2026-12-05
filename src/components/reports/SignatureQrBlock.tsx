import { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { SignatureMode } from '../../types/erapor';
import { formatTanggalIndonesia } from '../../utils/raporUtils';

interface SignatureQrBlockProps {
  mode?: SignatureMode;
  role: 'KEPALA_SEKOLAH' | 'WALI_KELAS';
  namaPejabat: string;
  nipPejabat: string;
  namaSekolah: string;
  npsn: string;
  tanggalDokumen: string;
  kelasBinaan?: string;
  semester?: string;
  tahunAjaran?: string;
  dokumen?: string;
  align?: 'left' | 'center' | 'right';
  size?: number;
}

export function SignatureQrBlock({
  mode = 'QR_DIGITAL',
  role,
  namaPejabat,
  nipPejabat,
  namaSekolah,
  npsn,
  tanggalDokumen,
  kelasBinaan,
  semester,
  tahunAjaran,
  dokumen = 'Rapor Kurikulum Merdeka',
  align = 'left',
  size = 75,
}: SignatureQrBlockProps) {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');

  const formattedDate = formatTanggalIndonesia(tanggalDokumen);

  const payload = useMemo(() => {
    if (role === 'KEPALA_SEKOLAH') {
      return [
        'TTD ELEKTRONIK KEPALA SEKOLAH',
        `Nama: ${namaPejabat}`,
        `NIP: ${nipPejabat || '-'}`,
        `Sekolah: ${namaSekolah}`,
        `NPSN: ${npsn}`,
        `Dokumen: ${dokumen}`,
        `Tanggal: ${formattedDate}`,
        'Keterangan: Ditandatangani secara elektronik oleh Kepala Sekolah',
      ].join('\n');
    }

    return [
      'TTD ELEKTRONIK WALI KELAS',
      `Nama: ${namaPejabat}`,
      `NIP: ${nipPejabat || '-'}`,
      `Kelas Binaan: ${kelasBinaan || '-'}`,
      `Semester/TA: ${semester || '-'} / ${tahunAjaran || '-'}`,
      `Sekolah: ${namaSekolah} (NPSN ${npsn})`,
      `Dokumen: ${dokumen}`,
      `Tanggal: ${formattedDate}`,
      'Keterangan: Ditandatangani secara elektronik oleh Wali Kelas',
    ].join('\n');
  }, [
    role,
    namaPejabat,
    nipPejabat,
    namaSekolah,
    npsn,
    dokumen,
    formattedDate,
    kelasBinaan,
    semester,
    tahunAjaran,
  ]);

  useEffect(() => {
    if (mode !== 'QR_DIGITAL') {
      setQrDataUrl('');
      return;
    }

    let cancelled = false;
    QRCode.toDataURL(payload, {
      width: size * 2,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#000000',
        light: '#ffffff',
      },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl('');
      });

    return () => {
      cancelled = true;
    };
  }, [mode, payload, size]);

  if (mode === 'MANUAL_BASAH') {
    return <div className="h-[88px]" aria-label="Ruang Tanda Tangan Basah Manual" />;
  }

  const alignClass =
    align === 'center'
      ? 'items-center'
      : align === 'right'
      ? 'items-end'
      : 'items-start';

  return (
    <div className={`my-2 flex flex-col ${alignClass}`}>
      <div className="inline-flex flex-col items-center">
        <div
          className="border border-slate-400 bg-white p-1 inline-flex items-center justify-center"
          style={{ width: size + 8, height: size + 8 }}
        >
          {qrDataUrl ? (
            <img
              src={qrDataUrl}
              alt={`QR Tanda Tangan Elektronik ${namaPejabat}`}
              width={size}
              height={size}
              className="block"
              style={{ width: size, height: size }}
            />
          ) : (
            <div
              className="bg-slate-100"
              style={{ width: size, height: size }}
            />
          )}
        </div>
        <span className="mt-0.5 text-[7.5pt] italic tracking-tight text-slate-700 leading-none">
          TTD Elektronik
        </span>
      </div>
    </div>
  );
}
