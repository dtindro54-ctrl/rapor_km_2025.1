import { useEffect, useState } from 'react';
import {
  Building2,
  BookMarked,
  Users,
  Lock,
  Printer,
  ArrowRight,
  Download,
  Upload,
  HardDriveDownload,
  FileCheck2,
  ShieldCheck,
  UserCog,
  GraduationCap,
  ClipboardCheck,
  ChevronRight,
} from 'lucide-react';
import { ERaporStore } from '../../store/useERaporStore';
import { Jenjang } from '../../types/erapor';
import { validateBackupFile } from '../../utils/securityUtils';

interface AdminDashboardProps {
  store: ERaporStore;
  onNavigate: (tab: string) => void;
}

const JENJANG_LIST: Jenjang[] = ['PAUD', 'SD', 'SMP', 'SMA', 'SMK'];

export function AdminDashboard({ store, onNavigate }: AdminDashboardProps) {
  const { state, exportBackupJSON, restoreBackupJSON, pushToast } = store;
  const [previewJenjang, setPreviewJenjang] = useState<Jenjang>(state.school.jenjang);
  const [showPasteJson, setShowPasteJson] = useState<boolean>(false);
  const [pastedJsonText, setPastedJsonText] = useState<string>('');

  useEffect(() => {
    setPreviewJenjang(state.school.jenjang);
  }, [state.school.jenjang]);

  const filteredSubjects = state.subjects
    .filter((s) => s.jenjang.includes(previewJenjang))
    .sort((a, b) => a.urutan - b.urutan);

  const totalStudents = state.students.length;
  const totalTP = state.masterCPTP.reduce((acc, m) => acc + m.daftarTP.length, 0);
  const lockedClasses = state.classes.filter((c) => c.isLockedByAdmin).length;
  const finalSubmittedClasses = state.classes.filter((c) => c.isFinalSentToAdmin).length;
  const isPaudOnly =
    state.classes.length > 0 && state.classes.every((c) => c.jenjang === 'PAUD');
  const activeFases = Array.from(new Set(state.classes.map((c) => c.fase))).join(', ');
  const rombelPreview = state.classes
    .slice(0, 4)
    .map((c) => c.nama)
    .join(', ');

  const handleRestoreFile = (file: File | null) => {
    if (!file) return;
    const validation = validateBackupFile(file);
    if (!validation.valid) {
      pushToast('error', 'File backup ditolak', validation.error);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        void restoreBackupJSON(reader.result);
      }
    };
    reader.readAsText(file);
  };

  const quickModules = [
    {
      key: 'identitas',
      step: '01',
      title: 'Identitas & Logo Kop Rapor',
      desc: 'Jenjang PAUD–SMK, data kepala sekolah, dan logo kop resmi.',
      icon: Building2,
    },
    {
      key: 'impor-dapodik',
      step: '02',
      title: 'Impor Massal Dapodik (CSV)',
      desc: 'Unggah CSV siswa & GTK: otomatis deteksi Fase A–F, Peminatan, & SMK.',
      icon: Upload,
    },
    {
      key: 'data-siswa',
      step: '03',
      title: 'Data Siswa, Rombel & Wali Kelas',
      desc: 'Kelola peserta didik per rombel serta penetapan Wali Kelas.',
      icon: Users,
    },
    {
      key: 'manajemen-gtk',
      step: '04',
      title: 'Manajemen Akun GTK & Penugasan',
      desc: 'Buat akun guru, Wali Kelas, Pembina Ekskul, & Koordinator P5.',
      icon: UserCog,
    },
    {
      key: 'plotting',
      step: '05',
      title: 'Plotting Guru Multi-Mapel',
      desc: 'Tugaskan satu akun guru mengampu beberapa mapel lintas kelas.',
      icon: GraduationCap,
    },
    {
      key: 'master-cp',
      step: '06',
      title: 'Master CP, TP & ATP (CSV)',
      desc: 'Input atau impor Tujuan Pembelajaran per mapel untuk akun Guru.',
      icon: BookMarked,
    },
    {
      key: 'kontrol-final',
      step: '07',
      title: 'Kontrol Final & Kunci Nilai',
      desc: 'Verifikasi kiriman final Wali Kelas dan kunci nilai sebelum cetak.',
      icon: Lock,
    },
    {
      key: 'keamanan',
      step: '08',
      title: 'Keamanan & Mode Produksi Sekolah',
      desc: state.security?.schoolLockEnabled
        ? 'Mode Kunci PIN aktif. Kelola PIN peran & daftar periksa publikasi.'
        : 'Atur PIN peran & nonaktifkan demo sebelum publikasi resmi.',
      icon: ShieldCheck,
    },
  ];

  return (
    <div className="space-y-6">
      {/* 4 Official e-Rapor Kemendikdasmen Colored Info Boxes (AdminLTE 3 Pattern) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* Box 1: Peserta Didik (Cyan / Info) */}
        <div className="bg-[#0284c7] text-white rounded-md overflow-hidden flex flex-col">
          <div className="p-4 flex items-start justify-between gap-3 flex-1">
            <div className="min-w-0">
              <p className="text-3xl font-bold font-mono tabular-nums leading-none">
                {totalStudents}
              </p>
              <p className="text-xs font-semibold mt-2">Peserta Didik</p>
              <p className="text-[11px] text-sky-100 mt-0.5 truncate">
                {state.classes.length} Rombongan Belajar
              </p>
            </div>
            <Users className="w-10 h-10 text-white/25 shrink-0" />
          </div>
          <button
            type="button"
            onClick={() => onNavigate('data-siswa')}
            className="w-full px-4 py-2 bg-black/15 hover:bg-black/25 text-[11px] font-semibold flex items-center justify-between transition-colors cursor-pointer"
          >
            <span>Lihat Data Siswa &amp; Rombel</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Box 2: GTK & Plotting (Emerald / Success) */}
        <div className="bg-[#16a34a] text-white rounded-md overflow-hidden flex flex-col">
          <div className="p-4 flex items-start justify-between gap-3 flex-1">
            <div className="min-w-0">
              <p className="text-3xl font-bold font-mono tabular-nums leading-none">
                {state.users.length}
              </p>
              <p className="text-xs font-semibold mt-2">Akun GTK Terdaftar</p>
              <p className="text-[11px] text-emerald-100 mt-0.5 truncate">
                {state.plottings.length} Plotting Pembelajaran
              </p>
            </div>
            <UserCog className="w-10 h-10 text-white/25 shrink-0" />
          </div>
          <button
            type="button"
            onClick={() => onNavigate('manajemen-gtk')}
            className="w-full px-4 py-2 bg-black/15 hover:bg-black/25 text-[11px] font-semibold flex items-center justify-between transition-colors cursor-pointer"
          >
            <span>Kelola GTK &amp; Penugasan</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Box 3: Master CP & TP (Amber / Warning) */}
        <div className="bg-[#d97706] text-white rounded-md overflow-hidden flex flex-col">
          <div className="p-4 flex items-start justify-between gap-3 flex-1">
            <div className="min-w-0">
              <p className="text-3xl font-bold font-mono tabular-nums leading-none">
                {totalTP}
              </p>
              <p className="text-xs font-semibold mt-2">Master Tujuan Pembelajaran</p>
              <p className="text-[11px] text-amber-100 mt-0.5 truncate">
                {state.masterCPTP.length} Mapel Tersinkron ke Guru
              </p>
            </div>
            <BookMarked className="w-10 h-10 text-white/25 shrink-0" />
          </div>
          <button
            type="button"
            onClick={() => onNavigate('master-cp')}
            className="w-full px-4 py-2 bg-black/15 hover:bg-black/25 text-[11px] font-semibold flex items-center justify-between transition-colors cursor-pointer"
          >
            <span>Buka Master CP &amp; TP</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Box 4: Status Finalisasi Kelas (Kemendikdasmen Primary Blue) */}
        <div className="bg-[#0b5ed7] text-white rounded-md overflow-hidden flex flex-col">
          <div className="p-4 flex items-start justify-between gap-3 flex-1">
            <div className="min-w-0">
              <p className="text-3xl font-bold font-mono tabular-nums leading-none">
                {finalSubmittedClasses}/{state.classes.length}
              </p>
              <p className="text-xs font-semibold mt-2">Status Finalisasi Kelas</p>
              <p className="text-[11px] text-blue-100 mt-0.5 truncate">
                {lockedClasses} kelas terkunci siap cetak
              </p>
            </div>
            <ClipboardCheck className="w-10 h-10 text-white/25 shrink-0" />
          </div>
          <button
            type="button"
            onClick={() => onNavigate('kontrol-final')}
            className="w-full px-4 py-2 bg-black/15 hover:bg-black/25 text-[11px] font-semibold flex items-center justify-between transition-colors cursor-pointer"
          >
            <span>Kontrol Final &amp; Kunci Nilai</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Middle 2-Column Kemendikdasmen Layout: Informasi Sekolah + Backup | Alur Kerja Operator */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Left Column (7 cols): Informasi Satuan Pendidikan + Backup/Restore */}
        <div className="lg:col-span-7 flex flex-col gap-5">
          {/* Card: Informasi Satuan Pendidikan (Classic e-Rapor Kemendikdasmen Table) */}
          <section className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 border-t-2 border-t-[#0b5ed7] rounded-md overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2 bg-slate-50/60 dark:bg-slate-900/40">
              <div className="flex items-center gap-2">
                <Building2 className="w-4 h-4 text-[#0b5ed7] dark:text-blue-400" />
                <h2 className="text-sm font-bold text-slate-800 dark:text-slate-100">
                  Informasi Satuan Pendidikan
                </h2>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {isPaudOnly ? (
                  <button
                    type="button"
                    onClick={() => onNavigate('paud-narasi')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#0b5ed7] hover:bg-[#084298] rounded transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    Cetak Rapor Narasi PAUD
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => onNavigate('cetak-skl')}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 hover:border-[#0b5ed7] rounded transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <FileCheck2 className="w-3.5 h-3.5" />
                      Cetak SKL
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigate('cetak-rapor')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#0b5ed7] hover:bg-[#084298] rounded transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      Pratinjau &amp; Cetak Rapor
                    </button>
                  </>
                )}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                  <tr className="bg-white dark:bg-[#1e293b]">
                    <th className="py-2.5 px-4 font-semibold text-slate-600 dark:text-slate-400 w-44">
                      Nama Sekolah
                    </th>
                    <td className="py-2.5 px-4 font-bold text-slate-900 dark:text-slate-100">
                      {state.school.namaSekolah}
                    </td>
                  </tr>
                  <tr className="bg-slate-50/50 dark:bg-slate-900/30">
                    <th className="py-2.5 px-4 font-semibold text-slate-600 dark:text-slate-400">
                      NPSN
                    </th>
                    <td className="py-2.5 px-4 font-mono tabular-nums text-slate-800 dark:text-slate-200">
                      {state.school.npsn || '—'}
                    </td>
                  </tr>
                  <tr className="bg-white dark:bg-[#1e293b]">
                    <th className="py-2.5 px-4 font-semibold text-slate-600 dark:text-slate-400">
                      Jenjang &amp; Fase Aktif
                    </th>
                    <td className="py-2.5 px-4 text-slate-800 dark:text-slate-200">
                      Jenjang <span className="font-semibold">{state.school.jenjang}</span>
                      {activeFases ? ` · ${activeFases}` : ''}
                    </td>
                  </tr>
                  <tr className="bg-slate-50/50 dark:bg-slate-900/30">
                    <th className="py-2.5 px-4 font-semibold text-slate-600 dark:text-slate-400">
                      Tahun Pelajaran
                    </th>
                    <td className="py-2.5 px-4 font-mono tabular-nums text-slate-800 dark:text-slate-200">
                      {state.school.tahunAjaran} · Semester {state.school.semester}
                    </td>
                  </tr>
                  <tr className="bg-white dark:bg-[#1e293b]">
                    <th className="py-2.5 px-4 font-semibold text-slate-600 dark:text-slate-400">
                      Kepala Sekolah
                    </th>
                    <td className="py-2.5 px-4 text-slate-800 dark:text-slate-200">
                      {state.school.kepalaSekolah || '—'}
                    </td>
                  </tr>
                  <tr className="bg-slate-50/50 dark:bg-slate-900/30">
                    <th className="py-2.5 px-4 font-semibold text-slate-600 dark:text-slate-400">
                      Daftar Rombel
                    </th>
                    <td className="py-2.5 px-4 text-slate-700 dark:text-slate-300">
                      {rombelPreview || 'Belum ada rombel terdaftar'}
                      {state.classes.length > 4
                        ? ` (+${state.classes.length - 4} rombel lainnya)`
                        : ''}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="px-4 py-2.5 border-t border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-900/40 flex items-center justify-between text-xs">
              <span className="text-slate-500 dark:text-slate-400">
                {state.school.dinasPendidikan} · {state.school.kotaKabupaten}
              </span>
              <button
                type="button"
                onClick={() => onNavigate('identitas')}
                className="font-semibold text-[#0b5ed7] dark:text-blue-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                Ubah Identitas &amp; Kop →
              </button>
            </div>
          </section>

          {/* Card: Cadangkan & Pulihkan Data (Backup/Restore) */}
          <section className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 border-t-2 border-t-slate-400 dark:border-t-slate-500 rounded-md p-4 flex-1 flex flex-col justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded bg-[#e7f1ff] dark:bg-blue-950/60 text-[#0b5ed7] dark:text-blue-400 flex items-center justify-center shrink-0">
                <HardDriveDownload className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-800 dark:text-slate-100">
                  Cadangkan &amp; Pulihkan Data (Backup / Restore)
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                  Ekspor seluruh basis data sekolah (identitas, logo kop, siswa, GTK, CP/TP, nilai sumatif, P5, ekskul, PKL SMK, dan rapor PAUD) menjadi 1 file{' '}
                  <span className="font-mono">.json</span> bertanggal otomatis untuk arsip lokal atau migrasi perangkat.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={exportBackupJSON}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0b5ed7] hover:bg-[#084298] rounded transition-colors whitespace-nowrap cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Unduh Backup Lengkap (.json)
              </button>

              <label className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 hover:border-[#0b5ed7] rounded transition-colors whitespace-nowrap cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                Pulihkan Data dari File (.json)
                <input
                  type="file"
                  className="hidden"
                  onChange={(e) => {
                    handleRestoreFile(e.target.files?.[0] ?? null);
                    e.target.value = '';
                  }}
                />
              </label>

              <button
                type="button"
                onClick={() => setShowPasteJson((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#0b5ed7] dark:text-blue-400 hover:underline whitespace-nowrap cursor-pointer"
              >
                {showPasteJson ? 'Tutup Tempel Teks JSON' : 'Atau Tempel Teks JSON (WPS/HP)'}
              </button>
            </div>

            {showPasteJson && (
              <div className="pt-2 space-y-2">
                <textarea
                  rows={4}
                  value={pastedJsonText}
                  onChange={(e) => setPastedJsonText(e.target.value)}
                  placeholder='Salin seluruh isi file Backup JSON dari WPS/HP lalu tempel di sini...'
                  className="w-full p-2.5 text-xs font-mono bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-600 rounded focus:outline-none focus:border-[#0b5ed7]"
                />
                <button
                  type="button"
                  disabled={!pastedJsonText.trim()}
                  onClick={() => {
                    void restoreBackupJSON(pastedJsonText);
                    setPastedJsonText('');
                    setShowPasteJson(false);
                  }}
                  className="px-3.5 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 rounded cursor-pointer"
                >
                  Pulihkan dari Teks JSON
                </button>
              </div>
            )}
          </section>
        </div>

        {/* Right Column (5 cols): Alur Pengelolaan e-Rapor (Pintasan Modul Operator) */}
        <section className="lg:col-span-5 bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 border-t-2 border-t-[#0b5ed7] rounded-md overflow-hidden flex flex-col">
          <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-900/40 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-800 dark:text-slate-100">
              Alur Pengelolaan Operator e-Rapor
            </h2>
            <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
              8 Modul
            </span>
          </div>

          <div className="divide-y divide-slate-200 dark:divide-slate-700 flex-1">
            {quickModules.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => onNavigate(item.key)}
                  className="w-full text-left px-4 py-2.5 flex items-center gap-3 hover:bg-[#e7f1ff]/50 dark:hover:bg-slate-800/60 transition-colors group cursor-pointer"
                >
                  <span className="text-[11px] font-mono font-bold text-[#0b5ed7] dark:text-blue-400 w-5 shrink-0">
                    {item.step}
                  </span>
                  <div className="w-7 h-7 rounded bg-slate-100 dark:bg-slate-800 group-hover:bg-[#0b5ed7] group-hover:text-white text-[#0b5ed7] dark:text-blue-400 flex items-center justify-center shrink-0 transition-colors">
                    <Icon className="w-3.5 h-3.5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {item.title}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {item.desc}
                    </p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-[#0b5ed7] dark:group-hover:text-blue-400 shrink-0 transition-colors" />
                </button>
              );
            })}
          </div>
        </section>
      </div>

      {/* Bottom Full-Width Box: Struktur Kurikulum 2025.1 per Jenjang */}
      <section className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 border-t-2 border-t-[#0b5ed7] rounded-md overflow-hidden">
        <div className="px-4 py-3.5 border-b border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-900/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Struktur Mata Pelajaran &amp; Ekstrakurikuler Kurikulum Merdeka 2025.1
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Mencakup Koding dan Kecerdasan Artifisial (KKA), Informatika, Peminatan SMA, Kejuruan SMK, dan Ekskul Wajib Pendidikan Kepramukaan.
            </p>
          </div>
          <div className="flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-900 rounded self-start">
            {JENJANG_LIST.map((j) => (
              <button
                key={j}
                type="button"
                onClick={() => setPreviewJenjang(j)}
                className={`px-3 py-1 text-xs font-semibold rounded transition-colors whitespace-nowrap cursor-pointer ${
                  previewJenjang === j
                    ? 'bg-[#0b5ed7] text-white'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {j}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-700">
          <div className="lg:col-span-8 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-700 bg-slate-100/80 dark:bg-slate-900/60 text-slate-700 dark:text-slate-300">
                  <th className="py-2.5 px-4 font-semibold w-16">Kode</th>
                  <th className="py-2.5 px-4 font-semibold">
                    Nama Mata Pelajaran ({previewJenjang})
                  </th>
                  <th className="py-2.5 px-4 font-semibold w-28">Kelompok</th>
                  <th className="py-2.5 px-4 font-semibold text-right w-24">Master TP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredSubjects.map((subj) => {
                  const tpCount =
                    state.masterCPTP.find((m) => m.subjectId === subj.id)?.daftarTP.length ?? 0;
                  return (
                    <tr
                      key={subj.id}
                      className="hover:bg-[#e7f1ff]/40 dark:hover:bg-slate-800/50"
                    >
                      <td className="py-2 px-4 font-mono text-slate-600 dark:text-slate-400">
                        {subj.kode}
                      </td>
                      <td className="py-2 px-4 font-medium text-slate-900 dark:text-slate-100">
                        {subj.nama}
                      </td>
                      <td className="py-2 px-4 text-slate-600 dark:text-slate-400">
                        {subj.kelompok}
                      </td>
                      <td className="py-2 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {tpCount > 0 ? `${tpCount} TP` : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="lg:col-span-4 p-4 bg-slate-50/40 dark:bg-slate-900/30">
            <h3 className="text-xs font-bold text-slate-800 dark:text-slate-100 mb-3">
              Daftar Ekstrakurikuler Terdaftar
            </h3>
            <ul className="divide-y divide-slate-200 dark:divide-slate-700 border-t border-b border-slate-200 dark:border-slate-700 text-xs">
              {state.ekskulOptions.map((eks) => (
                <li key={eks.id} className="py-2 flex items-center justify-between gap-2">
                  <span className="font-medium text-slate-800 dark:text-slate-200">
                    {eks.nama}
                  </span>
                  <span
                    className={
                      eks.wajib
                        ? 'font-semibold text-[#0b5ed7] dark:text-blue-400'
                        : 'text-slate-500 dark:text-slate-400'
                    }
                  >
                    {eks.wajib ? 'Wajib Nasional' : 'Pilihan'}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
}
