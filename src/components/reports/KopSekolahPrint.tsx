import { SchoolProfile } from '../../types/erapor';

interface KopSekolahPrintProps {
  school: SchoolProfile;
  compact?: boolean;
}

export function KopSekolahPrint({ school, compact = false }: KopSekolahPrintProps) {
  return (
    <div className="w-full text-black">
      <div className="flex items-center justify-between gap-4">
        <div className={`${compact ? 'w-14 h-14' : 'w-20 h-20'} shrink-0 flex items-center justify-center`}>
          {school.logoKiri ? (
            <img
              src={school.logoKiri}
              alt="Logo Pemda / Tut Wuri Handayani"
              className="max-w-full max-h-full object-contain"
            />
          ) : null}
        </div>

        <div className="flex-1 text-center leading-snug">
          <p className={`${compact ? 'text-[11px]' : 'text-[13px]'} font-bold tracking-wide uppercase`}>
            {school.namaPemda}
          </p>
          <p className={`${compact ? 'text-[11px]' : 'text-[13px]'} font-bold uppercase`}>
            {school.dinasPendidikan}
          </p>
          <p className={`${compact ? 'text-[15px]' : 'text-[18px]'} font-bold uppercase mt-0.5`}>
            {school.namaSekolah}
          </p>
          <p className={`${compact ? 'text-[9.5px]' : 'text-[10.5px]'} mt-0.5`}>
            {school.alamat}, Kel. {school.kelurahan}, Kec. {school.kecamatan}, {school.kotaKabupaten}, {school.provinsi} {school.kodePos}
          </p>
          <p className={`${compact ? 'text-[9px]' : 'text-[10px]'}`}>
            NPSN: {school.npsn} | Telp: {school.telepon} | Laman: {school.website} | Pos-el: {school.email}
          </p>
        </div>

        <div className={`${compact ? 'w-14 h-14' : 'w-20 h-20'} shrink-0 flex items-center justify-center`}>
          {school.logoKanan ? (
            <img
              src={school.logoKanan}
              alt="Logo Sekolah"
              className="max-w-full max-h-full object-contain"
            />
          ) : null}
        </div>
      </div>
      <div className="kop-divider" />
    </div>
  );
}
