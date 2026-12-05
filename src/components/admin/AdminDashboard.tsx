import { useEffect, useState } from 'react';
import {
  Building2,
  BookMarked,
  Users,
  Lock,
  Printer,
  ArrowUpRight,
  Download,
  Upload,
  HardDriveDownload,
  FileCheck2,
  ShieldCheck,
  UserCog,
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
    .slice(0, 3)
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

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#0d47a1] dark:text-blue-400">
            Panel Administrator · {state.school.tahunAjaran} · Semester {state.school.semester}
          </p>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100 tracking-tight mt-1">
            Ringkasan Tata Kelola e-Rapor
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {isPaudOnly ? (
            <button
              type="button"
              onClick={() => onNavigate('paud-narasi')}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#0d47a1] hover:bg-[#09367c] rounded-md transition-colors whitespace-nowrap cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Pratinjau &amp; Cetak Rapor Narasi PAUD
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => onNavigate('cetak-skl')}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-[#1e293b] border border-slate-300 dark:border-slate-600 hover:border-[#0d47a1] rounded-md transition-colors whitespace-nowrap cursor-pointer"
              >
                <FileCheck2 className="w-3.5 h-3.5" />
                Cetak SKL
              </button>

              <button
                type="button"
                onClick={() => onNavigate('cetak-rapor')}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#0d47a1] hover:bg-[#09367c] rounded-md transition-colors whitespace-nowrap cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                Pratinjau &amp; Cetak Rapor
              </button>
            </>
          )}
        </div>
      </div>

      {/* 4-Column Flat KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Satuan Pendidikan Aktif</p>
          <p className="text-xl font-bold text-slate-900 dark:text-slate-100 mt-1.5 font-mono tabular-nums">
            Jenjang {state.school.jenjang}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 truncate">
            {state.school.namaSekolah}
          </p>
        </div>

        <div className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Peserta Didik &amp; Rombel</p>
          <p className="text-xl font-bold text-slate-900 dark:text-slate-100 mt-1.5 font-mono tabular-nums">
            {totalStudents} Siswa · {state.classes.length} Kelas
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 truncate" title={rombelPreview}>
            {activeFases || `Jenjang ${state.school.jenjang}`}
            {rombelPreview ? ` · ${rombelPreview}` : ''}
          </p>
        </div>

        <div className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Master CP, TP & Plotting</p>
          <p className="text-xl font-bold text-slate-900 dark:text-slate-100 mt-1.5 font-mono tabular-nums">
            {totalTP} TP · {state.plottings.length} Plotting
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Tersinkron ke seluruh Guru Mapel
          </p>
        </div>

        <div className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Status Finalisasi Kelas</p>
          <p className="text-xl font-bold text-slate-900 dark:text-slate-100 mt-1.5 font-mono tabular-nums">
            {finalSubmittedClasses}/{state.classes.length} Terkirim
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {lockedClasses} kelas terkunci untuk cetak
          </p>
        </div>
      </div>

      {/* Dedicated Backup & Restore Section */}
      <section className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-10 h-10 rounded-lg bg-[#e8f0fe] dark:bg-blue-950/60 text-[#0d47a1] dark:text-blue-400 flex items-center justify-center shrink-0">
            <HardDriveDownload className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Cadangkan & Pulihkan Data (Backup/Restore)
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 leading-relaxed max-w-2xl">
              Ekspor seluruh basis data sekolah (identitas, logo kop, siswa, GTK, CP/TP, nilai sumatif, P5, ekskul, PKL SMK, dan rapor PAUD) menjadi 1 file <span className="font-mono">.json</span> bertanggal otomatis untuk arsip lokal atau migrasi perangkat.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={exportBackupJSON}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#0d47a1] hover:bg-[#09367c] rounded-md transition-colors whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Unduh Backup Lengkap (.json)
          </button>

          <label className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 hover:border-[#0d47a1] rounded-md transition-colors whitespace-nowrap cursor-pointer">
            <Upload className="w-3.5 h-3.5" />
            Pulihkan / Muat Data dari File (.json)
            <input
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={(e) => {
                handleRestoreFile(e.target.files?.[0] ?? null);
                e.target.value = '';
              }}
            />
          </label>
        </div>
      </section>

      {/* Quick Module Actions */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[
          {
            key: 'manajemen-gtk',
            title: 'Manajemen Akun GTK & Penugasan',
            desc: 'Buat & edit akun guru dengan penugasan Multi-Mapel/Kelas sekaligus jabatan Wali Kelas, Pembina Ekskul, & Koordinator P5.',
            icon: UserCog,
          },
          {
            key: 'impor-dapodik',
            title: 'Impor Massal Dapodik (CSV)',
            desc: 'Unggah 1 CSV gabungan siswa & GTK: otomatis pisah rombel, deteksi Fase A–F, Peminatan SMA, & Konsentrasi SMK.',
            icon: Upload,
          },
          {
            key: 'data-siswa',
            title: 'Data Siswa, Rombel & Wali Kelas',
            desc: 'Filter bertingkat Tingkat → Peminatan/Konsentrasi → Rombel serta penugasan Wali Kelas per rombel.',
            icon: Users,
          },
          {
            key: 'identitas',
            title: 'Identitas & Logo Kop Rapor',
            desc: 'Atur jenjang PAUD–SMK, data kepala sekolah, dan unggah logo Pemda serta logo sekolah.',
            icon: Building2,
          },
          {
            key: 'master-cp',
            title: 'Master CP, TP & ATP (CSV)',
            desc: 'Unggah CSV atau input massal Tujuan Pembelajaran per mapel yang otomatis masuk ke akun Guru.',
            icon: BookMarked,
          },
          {
            key: 'plotting',
            title: 'Plotting Guru Multi-Mapel',
            desc: 'Tugaskan satu akun guru untuk mengampu 2, 3, atau lebih mata pelajaran lintas kelas.',
            icon: Users,
          },
          {
            key: 'kontrol-final',
            title: 'Kontrol Final & Kunci Nilai',
            desc: 'Verifikasi kiriman final Wali Kelas, kunci/buka kunci nilai, dan otorisasi pencetakan.',
            icon: Lock,
          },
          {
            key: 'keamanan',
            title: 'Keamanan & Mode Produksi Sekolah',
            desc: state.security?.schoolLockEnabled
              ? 'Mode Kunci PIN aktif. Kelola PIN peran, auto-logout, dan daftar periksa pra-publikasi.'
              : 'Atur PIN Admin/Guru/Wali dan matikan login demo 1-klik sebelum publikasi resmi ke sekolah.',
            icon: ShieldCheck,
          },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => onNavigate(item.key)}
              className="text-left bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 hover:border-[#0d47a1] dark:hover:border-blue-400 rounded-lg p-5 transition-colors group cursor-pointer"
            >
              <div className="flex items-center justify-between">
                <Icon className="w-5 h-5 text-[#0d47a1] dark:text-blue-400" />
                <ArrowUpRight className="w-4 h-4 text-slate-400 group-hover:text-[#0d47a1] dark:group-hover:text-blue-400 transition-colors" />
              </div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mt-3">
                {item.title}
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                {item.desc}
              </p>
            </button>
          );
        })}
      </div>

      {/* Struktur Kurikulum 2025.1 per Jenjang */}
      <section className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg overflow-hidden">
        <div className="p-5 border-b border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Struktur Mata Pelajaran & Ekstrakurikuler Kurikulum Merdeka 2025.1
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Mencakup Koding dan Kecerdasan Artifisial (KKA), Informatika, Peminatan SMA, Kejuruan SMK, dan Ekskul Wajib Pendidikan Kepramukaan.
            </p>
          </div>
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 rounded-lg self-start">
            {JENJANG_LIST.map((j) => (
              <button
                key={j}
                type="button"
                onClick={() => setPreviewJenjang(j)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  previewJenjang === j
                    ? 'bg-[#0d47a1] text-white'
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
                <tr className="border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60 text-slate-600 dark:text-slate-300">
                  <th className="py-2.5 px-4 font-semibold w-14">Kode</th>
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
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/50"
                    >
                      <td className="py-2.5 px-4 font-mono text-slate-600 dark:text-slate-400">
                        {subj.kode}
                      </td>
                      <td className="py-2.5 px-4 font-medium text-slate-900 dark:text-slate-100">
                        {subj.nama}
                      </td>
                      <td className="py-2.5 px-4 text-slate-600 dark:text-slate-400">
                        {subj.kelompok}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {tpCount > 0 ? `${tpCount} TP` : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="lg:col-span-4 p-5 bg-slate-50/40 dark:bg-slate-900/30">
            <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100 mb-3">
              Daftar Ekstrakurikuler Terdaftar
            </h3>
            <ul className="divide-y divide-slate-200 dark:divide-slate-700 border-t border-b border-slate-200 dark:border-slate-700 text-xs">
              {state.ekskulOptions.map((eks) => (
                <li key={eks.id} className="py-2.5 flex items-center justify-between gap-2">
                  <span className="font-medium text-slate-800 dark:text-slate-200">
                    {eks.nama}
                  </span>
                  <span
                    className={
                      eks.wajib
                        ? 'font-semibold text-[#0d47a1] dark:text-blue-400'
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
