import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { LICENSE_BRANDING } from '../../utils/licenseConfig';

interface ValidationQRCodeProps {
  namaSekolah: string;
  npsn: string;
  namaSiswa: string;
  nisn: string;
  semester: string;
  tahunAjaran: string;
  statusValidasi: string;
  size?: number;
}

export function ValidationQRCode({
  namaSekolah,
  npsn,
  namaSiswa,
  nisn,
  semester,
  tahunAjaran,
  statusValidasi,
  size = 76,
}: ValidationQRCodeProps) {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');

  const payload = `${namaSekolah} | ${npsn} | ${namaSiswa} | ${nisn} | Semester ${semester} TA ${tahunAjaran} | ${statusValidasi}`;

  useEffect(() => {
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
  }, [payload, size]);

  return (
    <div className="avoid-break flex items-center gap-3 border-t border-black/40 pt-3 mt-5 text-black bg-white">
      <div
        className="shrink-0 bg-white p-0.5 border border-black/30 flex items-center justify-center"
        style={{ width: size + 6, height: size + 6 }}
      >
        {qrDataUrl ? (
          <img
            src={qrDataUrl}
            alt="QR Code Validasi Resmi e-Rapor"
            width={size}
            height={size}
            className="block"
            style={{ width: size, height: size }}
          />
        ) : (
          <div className="bg-slate-100" style={{ width: size, height: size }} />
        )}
      </div>
      <div className="text-[8.5pt] leading-snug text-black">
        <p className="font-bold">Validasi Elektronik Resmi e-Rapor</p>
        <p className="italic">
          Dokumen sah dicetak melalui sistem e-Rapor Kurikulum Merdeka
        </p>
        <p className="font-mono text-[7.5pt] mt-0.5 break-all">
          {payload}
        </p>
        <p className="text-[7pt] text-black/75 mt-0.5">
          {LICENSE_BRANDING.COPYRIGHT_TEXT}
        </p>
      </div>
    </div>
  );
}
