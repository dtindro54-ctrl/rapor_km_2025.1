import React, { useEffect, useState } from 'react';
import { Upload, Save, Trash2, QrCode, PenTool, Lock, KeyRound, CheckCircle2, RefreshCw } from 'lucide-react';
import { ERaporStore } from '../../store/useERaporStore';
import { LicenseManager } from '../../hooks/useLicenseManager';
import { Jenjang, SchoolProfile, Semester, SignatureMode } from '../../types/erapor';
import { SignatureQrBlock } from '../reports/SignatureQrBlock';
import { isSafeImageDataUrl, validateLogoFile } from '../../utils/securityUtils';
import { LICENSE_BRANDING, normalizeNpsnKey } from '../../utils/licenseConfig';
import { DEMO_SEED_NPSNS } from '../../services/cloudSchoolService';

interface AdminSchoolIdentityProps {
  store: ERaporStore;
  license?: LicenseManager;
}

const INPUT_CLASS =
  'w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0d47a1]';

export function AdminSchoolIdentity({ store, license }: AdminSchoolIdentityProps) {
  const { state, updateSchoolProfile, syncSchoolJenjangPreset, pushToast } = store;
  const [form, setForm] = useState<SchoolProfile>(state.school);

  useEffect(() => {
    setForm(state.school);
  }, [state.school]);

  const jenjangChanged = form.jenjang !== state.school.jenjang;
  const isRegisteredCloudSchool = !DEMO_SEED_NPSNS.has(normalizeNpsnKey(state.school.npsn));

  const handleField = <K extends keyof SchoolProfile>(key: K, value: SchoolProfile[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleLogoUpload = (side: 'logoKiri' | 'logoKanan', file: File | null) => {
    if (!file) return;
    const validation = validateLogoFile(file);
    if (!validation.valid) {
      pushToast('error', 'Upload logo ditolak demi keamanan', validation.error);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (result && isSafeImageDataUrl(result)) {
        const nextForm = { ...form, [side]: result };
        setForm(nextForm);
        updateSchoolProfile({ [side]: result });
      } else {
        pushToast(
          'error',
          'Konten gambar tidak valid',
          'Pastikan file berupa gambar PNG, JPG, atau WebP yang valid.'
        );
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateSchoolProfile(form);
    if (license) {
      license.registerSchoolAsDemo(form.namaSekolah, form.npsn);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium text-[#0d47a1] dark:text-blue-400">
          Modul Admin / Operator Sekolah
        </p>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100 tracking-tight mt-1">
          Identitas Satuan Pendidikan & Ruang Upload Logo Kop Rapor
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
          Data identitas dan kedua logo kop otomatis tampil pada cetakan Rapor Resmi, SKL, Leger Nilai, dan Rapor Narasi PAUD.
        </p>
      </div>

      {/* Live Preview Kop Surat Resmi (Always Crisp White Paper to Mirror Print Output) */}
      <section className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Pratinjau Langsung Kop Rapor Resmi
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Format Standar Kemendikdasmen (Kertas Putih Cetak)
          </span>
        </div>

        <div className="border border-slate-300 rounded-md p-5 bg-white text-black max-w-3xl mx-auto">
          <div className="flex items-center justify-between gap-4">
            <div className="w-16 h-16 shrink-0 flex items-center justify-center">
              {form.logoKiri ? (
                <img
                  src={form.logoKiri}
                  alt="Logo Kiri Pemda"
                  className="max-w-full max-h-full object-contain"
                />
              ) : (
                <span className="text-[10px] text-slate-400 text-center">Logo Kiri</span>
              )}
            </div>

            <div className="flex-1 text-center font-serif leading-snug text-black">
              <p className="text-xs font-bold tracking-wide">
                {form.namaPemda || 'PEMERINTAH DAERAH'}
              </p>
              <p className="text-xs font-bold">{form.dinasPendidikan || 'DINAS PENDIDIKAN'}</p>
              <p className="text-base font-bold mt-0.5">
                {form.namaSekolah || 'NAMA SATUAN PENDIDIKAN'}
              </p>
              <p className="text-[11px] mt-0.5">
                {form.alamat}, Kel. {form.kelurahan}, Kec. {form.kecamatan}, {form.kotaKabupaten}{' '}
                {form.kodePos}
              </p>
              <p className="text-[10px]">
                NPSN: {form.npsn} · Telp: {form.telepon} · Laman: {form.website} · Pos-el:{' '}
                {form.email}
              </p>
            </div>

            <div className="w-16 h-16 shrink-0 flex items-center justify-center">
              {form.logoKanan ? (
                <img
                  src={form.logoKanan}
                  alt="Logo Kanan Sekolah"
                  className="max-w-full max-h-full object-contain"
                />
              ) : (
                <span className="text-[10px] text-slate-400 text-center">Logo Kanan</span>
              )}
            </div>
          </div>
          <div className="kop-divider" />
        </div>
      </section>

      {/* Logo Upload Controls */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {[
          {
            key: 'logoKiri' as const,
            title: 'Logo Kiri (Pemda / Tut Wuri Handayani)',
            desc: 'Tampil di sisi kiri kop rapor. Format PNG transparan atau JPG disarankan.',
          },
          {
            key: 'logoKanan' as const,
            title: 'Logo Kanan (Logo Satuan Pendidikan)',
            desc: 'Tampil di sisi kanan kop rapor. Format PNG transparan atau JPG disarankan.',
          },
        ].map((item) => (
          <div
            key={item.key}
            className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg p-5 flex items-start gap-4"
          >
            <div className="w-16 h-16 rounded-md border border-slate-200 dark:border-slate-600 bg-white flex items-center justify-center shrink-0 overflow-hidden p-1.5">
              {form[item.key] ? (
                <img
                  src={form[item.key]}
                  alt={item.title}
                  className="max-w-full max-h-full object-contain"
                />
              ) : (
                <span className="text-[10px] text-slate-400">Kosong</span>
              )}
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {item.title}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{item.desc}</p>
              <div className="flex items-center gap-2 mt-3">
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#0d47a1] hover:bg-[#09367c] rounded-md cursor-pointer transition-colors whitespace-nowrap">
                  <Upload className="w-3.5 h-3.5" />
                  Unggah PNG / JPG
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      handleLogoUpload(item.key, e.target.files?.[0] ?? null);
                      e.target.value = '';
                    }}
                  />
                </label>
                {form[item.key] && (
                  <button
                    type="button"
                    onClick={() => {
                      handleField(item.key, '');
                      updateSchoolProfile({ [item.key]: '' });
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 border border-slate-200 dark:border-slate-600 rounded-md transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Hapus
                  </button>
                )}
              </div>
            </div>
          </div>
        ))}
      </section>

      {/* Mode Tanda Tangan Resmi (TTD QR Digital vs TTD Basah Manual) */}
      <section className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-700">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Mode Tanda Tangan Pejabat (Kepala Sekolah & Wali Kelas)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Berlaku otomatis pada seluruh dokumen resmi: Rapor Final, Lampiran Rapor P5, Rapor Narasi PAUD, SKL, dan Leger Nilai. Kolom Orang Tua / Wali tetap ruang kosong untuk tanda tangan basah.
            </p>
          </div>
          <span className="text-xs font-semibold text-[#0d47a1] dark:text-blue-400 whitespace-nowrap">
            {(form.signatureMode ?? 'QR_DIGITAL') === 'QR_DIGITAL'
              ? 'Aktif: TTD QR Digital'
              : 'Aktif: TTD Basah Manual'}
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-3">
            {(
              [
                {
                  mode: 'QR_DIGITAL' as SignatureMode,
                  title: 'QR Code Tanda Tangan Digital (Otomatis)',
                  desc: 'Menampilkan QR Code TTD Elektronik (75x75 px) otomatis di atas nama & NIP Kepala Sekolah dan Wali Kelas.',
                  icon: QrCode,
                },
                {
                  mode: 'MANUAL_BASAH' as SignatureMode,
                  title: 'Tanda Tangan Basah Manual (Ruang Kosong)',
                  desc: 'Menyediakan ruang kosong standar di atas nama & NIP pejabat untuk penandatanganan manual menggunakan tinta basah.',
                  icon: PenTool,
                },
              ] as const
            ).map((opt) => {
              const Icon = opt.icon;
              const selected = (form.signatureMode ?? 'QR_DIGITAL') === opt.mode;
              return (
                <button
                  key={opt.mode}
                  type="button"
                  onClick={() => {
                    handleField('signatureMode', opt.mode);
                    updateSchoolProfile({ signatureMode: opt.mode });
                  }}
                  className={`text-left p-4 rounded-lg border transition-colors cursor-pointer flex flex-col justify-between gap-2 ${
                    selected
                      ? 'border-[#0d47a1] dark:border-blue-500 bg-blue-50/60 dark:bg-blue-950/30'
                      : 'border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-900/40 hover:border-slate-300 dark:hover:border-slate-600'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div
                      className={`w-8 h-8 rounded-md flex items-center justify-center shrink-0 ${
                        selected
                          ? 'bg-[#0d47a1] text-white'
                          : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <span
                      className={`text-[11px] font-semibold ${
                        selected
                          ? 'text-[#0d47a1] dark:text-blue-400'
                          : 'text-slate-400 dark:text-slate-500'
                      }`}
                    >
                      {selected ? 'Dipilih' : 'Pilih Mode'}
                    </span>
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-900 dark:text-slate-100">
                      {opt.title}
                    </p>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                      {opt.desc}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Mini White Paper Preview of Signature Block */}
          <div className="lg:col-span-4 border border-slate-300 rounded-md bg-white text-black p-4 flex flex-col items-center justify-center text-center font-serif">
            <p className="text-[10px] text-slate-500 font-sans mb-1.5">
              Pratinjau Blok Tanda Tangan Cetak
            </p>
            <p className="text-[11px]">Mengetahui,</p>
            <p className="text-[11px]">Kepala {form.namaSekolah || 'Sekolah'}</p>
            <SignatureQrBlock
              mode={form.signatureMode ?? 'QR_DIGITAL'}
              role="KEPALA_SEKOLAH"
              namaPejabat={form.kepalaSekolah || 'Kepala Sekolah'}
              nipPejabat={form.nipKepalaSekolah || '-'}
              namaSekolah={form.namaSekolah || 'Satuan Pendidikan'}
              npsn={form.npsn || '-'}
              tanggalDokumen={form.tanggalRapor}
              dokumen="Rapor Kurikulum Merdeka"
              align="center"
              size={75}
            />
            <p className="text-[11px] font-bold underline">
              {form.kepalaSekolah || 'Nama Kepala Sekolah'}
            </p>
            <p className="text-[10px]">NIP. {form.nipKepalaSekolah || '-'}</p>
          </div>
        </div>
      </section>

      {/* School Form */}
      <form
        onSubmit={handleSubmit}
        className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg p-6 space-y-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-200 dark:border-slate-700">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Formulir Identitas &amp; Periode Rapor
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            {jenjangChanged && (
              <button
                type="button"
                onClick={() => {
                  updateSchoolProfile(form);
                  syncSchoolJenjangPreset(form.jenjang);
                  if (license) {
                    license.registerSchoolAsDemo(form.namaSekolah, form.npsn);
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0d47a1] dark:text-blue-300 bg-[#e8f0fe] dark:bg-blue-950/60 border border-[#0d47a1]/30 dark:border-blue-700 hover:bg-blue-100 dark:hover:bg-blue-900/60 rounded-md transition-colors cursor-pointer whitespace-nowrap"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Simpan &amp; Sinkronkan Rombel/Mapel {form.jenjang}
              </button>
            )}
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0d47a1] hover:bg-[#09367c] rounded-md transition-colors cursor-pointer whitespace-nowrap"
            >
              <Save className="w-3.5 h-3.5" />
              Simpan Identitas Sekolah
            </button>
          </div>
        </div>

        {jenjangChanged && (
          <div className="p-3 rounded-md bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200">
            Jenjang diubah dari <strong>{state.school.jenjang}</strong> ke{' '}
            <strong>{form.jenjang}</strong>. Klik{' '}
            <strong>&ldquo;Simpan &amp; Sinkronkan Rombel/Mapel {form.jenjang}&rdquo;</strong> di atas agar daftar kelas, fase, dan mata pelajaran otomatis menyesuaikan dengan jenjang baru.
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Jenjang Pendidikan
            </label>
            <select
              value={form.jenjang}
              onChange={(e) => handleField('jenjang', e.target.value as Jenjang)}
              className={INPUT_CLASS}
            >
              <option value="PAUD">PAUD / TK / RA (Fase Fondasi)</option>
              <option value="SD">SD / MI (Fase A–C)</option>
              <option value="SMP">SMP / MTs (Fase D)</option>
              <option value="SMA">SMA / MA (Fase E–F)</option>
              <option value="SMK">SMK / MAK (Fase E–F)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Tahun Ajaran
            </label>
            <input
              type="text"
              value={form.tahunAjaran}
              onChange={(e) => handleField('tahunAjaran', e.target.value)}
              className={`${INPUT_CLASS} font-mono`}
              placeholder="2025/2026"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Semester
            </label>
            <select
              value={form.semester}
              onChange={(e) => handleField('semester', e.target.value as Semester)}
              className={INPUT_CLASS}
            >
              <option value="Ganjil">1 / Ganjil</option>
              <option value="Genap">2 / Genap (Dengan Kenaikan/Kelulusan)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Nama Pemerintah Daerah
            </label>
            <input
              type="text"
              value={form.namaPemda}
              onChange={(e) => handleField('namaPemda', e.target.value)}
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Dinas Pendidikan
            </label>
            <input
              type="text"
              value={form.dinasPendidikan}
              onChange={(e) => handleField('dinasPendidikan', e.target.value)}
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Nama Sekolah
            </label>
            <input
              type="text"
              value={form.namaSekolah}
              onChange={(e) => handleField('namaSekolah', e.target.value)}
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              NPSN {isRegisteredCloudSchool ? '(ID Permanen Server)' : ''}
            </label>
            <input
              type="text"
              value={form.npsn}
              disabled={isRegisteredCloudSchool}
              onChange={(e) => handleField('npsn', e.target.value)}
              className={`${INPUT_CLASS} font-mono ${
                isRegisteredCloudSchool ? 'opacity-70 cursor-not-allowed bg-slate-100 dark:bg-slate-800' : ''
              }`}
            />
            {isRegisteredCloudSchool && (
              <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1">
                Terkunci sebagai ID unik sekolah agar seluruh data rapor tetap tersinkron di server cloud.
              </p>
            )}
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Alamat Jalan
            </label>
            <input
              type="text"
              value={form.alamat}
              onChange={(e) => handleField('alamat', e.target.value)}
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Kelurahan / Desa
            </label>
            <input
              type="text"
              value={form.kelurahan}
              onChange={(e) => handleField('kelurahan', e.target.value)}
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Kecamatan
            </label>
            <input
              type="text"
              value={form.kecamatan}
              onChange={(e) => handleField('kecamatan', e.target.value)}
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Kota / Kabupaten
            </label>
            <input
              type="text"
              value={form.kotaKabupaten}
              onChange={(e) => handleField('kotaKabupaten', e.target.value)}
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Nama Kepala Sekolah
            </label>
            <input
              type="text"
              value={form.kepalaSekolah}
              onChange={(e) => handleField('kepalaSekolah', e.target.value)}
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              NIP Kepala Sekolah
            </label>
            <input
              type="text"
              value={form.nipKepalaSekolah}
              onChange={(e) => handleField('nipKepalaSekolah', e.target.value)}
              className={`${INPUT_CLASS} font-mono`}
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Tanggal Rapor
            </label>
            <input
              type="date"
              value={form.tanggalRapor}
              onChange={(e) => handleField('tanggalRapor', e.target.value)}
              className={`${INPUT_CLASS} font-mono`}
            />
          </div>
        </div>
      </form>

      {/* Locked Developer Copyright & Commercial License Status */}
      <section className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5 min-w-0">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-slate-100">
            <Lock className="w-4 h-4 text-[#0d47a1] dark:text-blue-400 shrink-0" />
            <span>Identitas Hak Cipta Pengembang (Permanen &amp; Terkunci)</span>
          </div>
          <p className="text-xs font-medium text-slate-700 dark:text-slate-200">
            {LICENSE_BRANDING.COPYRIGHT_TEXT}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Pengaturan profil sekolah hanya mengubah Kop Surat dan Logo Sekolah/Daerah. Teks kredit pengembang terkunci secara permanen. Mendaftarkan NPSN baru otomatis menggunakan status Mode Demo hingga lisensi resmi sekolah diaktifkan.
          </p>
        </div>

        {license && (
          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 shrink-0">
            <div className="text-xs text-slate-600 dark:text-slate-300 font-mono tabular-nums">
              {license.isActive ? (
                <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-400">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  LISENSI AKTIF · Sisa {license.remainingDays} hari
                </span>
              ) : (
                <span className="font-semibold text-amber-700 dark:text-amber-400">
                  Status: {license.effectiveStatus}
                </span>
              )}
            </div>
            {!license.isActive && (
              <button
                type="button"
                onClick={() => license.openActivationModal()}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0d47a1] hover:bg-[#09367c] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <KeyRound className="w-3.5 h-3.5" />
                Aktivasi Lisensi 1 Tahun
              </button>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
