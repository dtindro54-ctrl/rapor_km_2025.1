import { useEffect, useMemo, useState } from 'react';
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
  UserCog,
  GraduationCap,
  CheckCircle2,
  Info,
  XCircle,
  ArrowLeftRight,
  School,
  FileText,
  BookOpen,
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
  const allLocked = state.classes.length > 0 && lockedClasses === state.classes.length;
  const guruCount = useMemo(
    () => state.users.filter((u) => u.role !== 'ADMIN').length || state.users.length,
    [state.users]
  );
  const isPaudOnly =
    state.classes.length > 0 && state.classes.every((c) => c.jenjang === 'PAUD');
  const isSmk = state.school.jenjang === 'SMK';
  const bannerTone = isSmk
    ? 'bg-[#143a6b] dark:bg-[#13325b]'
    : 'bg-[#6c8299] dark:bg-[#243a4f]';
  const actionTone = isSmk
    ? 'bg-[#134686] hover:bg-[#0d3466]'
    : 'bg-[#5c7a99] hover:bg-[#496582]';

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

  // Status Kerja Administrator rows (exact PDF Panduan e-Rapor SMA 2025 Gambar 24 pattern)
  const adminChecklist = useMemo(() => {
    const hasIdentity = Boolean(state.school.namaSekolah && state.school.kepalaSekolah);
    const hasUsers = state.users.length > 0;
    const hasStudents = state.students.length > 0;
    const hasClasses = state.classes.length > 0;
    const hasMasterTp = totalTP > 0;
    const hasPlottings = state.plottings.length > 0;
    const hasEkskul = state.ekskulOptions.length > 0;
    const hasGrades = state.grades.length > 0;
    const hasFinal =
      state.classes.length > 0 && (finalSubmittedClasses > 0 || lockedClasses > 0);
    const finalPct =
      state.classes.length > 0
        ? Math.round(((finalSubmittedClasses + lockedClasses) / (state.classes.length * 2)) * 100)
        : 0;

    return [
      {
        label: 'Identitas Satuan Pendidikan, Logo & Kepala Sekolah',
        done: hasIdentity,
        pct: hasIdentity ? 100 : 0,
        target: 'identitas',
      },
      {
        label: 'Data Pengguna & Akun GTK (Guru, Wali Kelas, Admin)',
        done: hasUsers,
        pct: hasUsers ? 100 : 0,
        target: 'manajemen-gtk',
      },
      {
        label: 'Data Peserta Didik & Rombongan Belajar',
        done: hasStudents && hasClasses,
        pct: hasStudents && hasClasses ? 100 : hasClasses || hasStudents ? 50 : 0,
        target: 'data-siswa',
      },
      {
        label: 'Master Capaian & Tujuan Pembelajaran (CP / TP)',
        done: hasMasterTp,
        pct: hasMasterTp ? 100 : 0,
        target: 'master-cp',
      },
      {
        label: 'Data Pembelajaran & Plotting Guru Multi-Mapel',
        done: hasPlottings,
        pct: hasPlottings ? 100 : 0,
        target: 'plotting',
      },
      {
        label: 'Data Ekstrakurikuler & Kegiatan Kokurikuler',
        done: hasEkskul,
        pct: hasEkskul ? 100 : 0,
        target: 'identitas',
      },
      {
        label: 'Pemantauan Input Nilai & Kiriman Final Kelas',
        done: hasGrades && hasFinal,
        pct: hasGrades ? Math.max(finalPct, 35) : 0,
        target: 'kontrol-final',
      },
      {
        label: 'Keamanan Akun & Mode Produksi Sekolah',
        done: Boolean(state.security?.schoolLockEnabled),
        pct: state.security?.schoolLockEnabled ? 100 : 0,
        target: 'keamanan',
      },
    ];
  }, [
    state.school.namaSekolah,
    state.school.kepalaSekolah,
    state.users.length,
    state.students.length,
    state.classes.length,
    totalTP,
    state.plottings.length,
    state.ekskulOptions.length,
    state.grades.length,
    finalSubmittedClasses,
    lockedClasses,
    state.security?.schoolLockEnabled,
  ]);

  const overallAdminPct = useMemo(() => {
    if (adminChecklist.length === 0) return 0;
    const sum = adminChecklist.reduce((acc, item) => acc + item.pct, 0);
    return Math.round(sum / adminChecklist.length);
  }, [adminChecklist]);

  // Official 6-color REKAP DATA 3x2 tiles (exact PDF Gambar 23 hex colors)
  const rekapTiles = [
    {
      label: 'Pengguna',
      value: state.users.length,
      bg: 'bg-[#7c3aed] hover:bg-[#6d28d9]',
      icon: Users,
      target: 'manajemen-gtk',
    },
    {
      label: 'Master TP',
      value: totalTP,
      bg: 'bg-[#19b86b] hover:bg-[#159e5c]',
      icon: BookMarked,
      target: 'master-cp',
    },
    {
      label: 'Guru & KS',
      value: guruCount,
      bg: 'bg-[#ef4444] hover:bg-[#dc2626]',
      icon: UserCog,
      target: 'manajemen-gtk',
    },
    {
      label: 'Siswa',
      value: totalStudents,
      bg: 'bg-[#3b69c8] hover:bg-[#2f58ad]',
      icon: GraduationCap,
      target: 'data-siswa',
    },
    {
      label: 'Rombel',
      value: state.classes.length,
      bg: 'bg-[#f39c12] hover:bg-[#d9880b]',
      icon: School,
      target: 'data-siswa',
    },
    {
      label: 'Pembelajaran',
      value: state.plottings.length,
      bg: 'bg-[#6c8299] hover:bg-[#5b7087]',
      icon: BookOpen,
      target: 'plotting',
    },
  ];

  return (
    <div className="space-y-5">
      {/* ROW 1: Official e-Rapor 2025.1 Welcome Banner + Status Kunci Input Nilai (Gambar 23 / SMK Gambar 30) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div
          className={`lg:col-span-8 ${bannerTone} text-white rounded px-5 py-4 flex items-center gap-4 shadow-xs`}
        >
          <div className="w-10 h-10 rounded-full bg-white/15 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-6 h-6 text-white" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-bold leading-snug">
              Selamat Datang di Halaman Admin, Aplikasi e-Rapor {state.school.jenjang}
            </h2>
            <p className="text-xs text-white/90 mt-0.5 leading-relaxed">
              Anda sedang Login Sebagai Admin pada{' '}
              <span className="font-semibold">{state.school.namaSekolah}</span>, Semester{' '}
              <span className="font-mono">
                {state.school.tahunAjaran} {state.school.semester}
              </span>
            </p>
          </div>
        </div>

        <div
          className={`lg:col-span-4 ${bannerTone} text-white rounded px-4 py-3.5 flex flex-col justify-between gap-2.5 shadow-xs`}
        >
          <div className="flex items-start gap-2.5">
            <Info className="w-5 h-5 text-white/90 shrink-0 mt-0.5" />
            <div className="min-w-0">
              <p className="text-xs font-bold leading-snug">
                Input Nilai Oleh Guru dan Wali {allLocked ? 'ditutup' : 'dibuka'}
              </p>
              <p className="text-[11px] text-white/85 mt-0.5">
                {lockedClasses} dari {state.classes.length} kelas terkunci · {finalSubmittedClasses}{' '}
                final terkirim
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('kontrol-final')}
            className={`w-full inline-flex items-center justify-center gap-1.5 text-white text-xs font-semibold px-3 py-1.5 rounded transition-colors cursor-pointer ${
              allLocked
                ? 'bg-[#3b434c] hover:bg-[#2c333a]'
                : 'bg-[#e03e2d] hover:bg-[#c93323]'
            }`}
          >
            <ArrowLeftRight className="w-3.5 h-3.5" />
            <span>{allLocked ? 'Buka Input Nilai' : 'Tutup Input Nilai'}</span>
          </button>
        </div>
      </div>

      {/* ROW 2: Official REKAP DATA (6-color 3x2 grid) + PINTASAN & PANDUAN APLIKASI (Gambar 23 / 30) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Left 8 Cols: REKAP DATA */}
        <section className="lg:col-span-8 bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded overflow-hidden shadow-2xs flex flex-col">
          <div className={`${bannerTone} text-white px-4 py-2.5 flex items-center justify-between`}>
            <h3 className="text-xs font-bold uppercase tracking-wide">Rekap Data</h3>
            <span className="text-[11px] text-white/85 font-mono">
              NPSN: {state.school.npsn || '—'}
            </span>
          </div>

          <div className="p-4 grid grid-cols-2 sm:grid-cols-3 gap-3.5 flex-1">
            {rekapTiles.map((tile) => {
              const Icon = tile.icon;
              return (
                <button
                  key={tile.label}
                  type="button"
                  onClick={() => onNavigate(tile.target)}
                  className={`${tile.bg} text-white rounded p-3.5 text-left flex items-center justify-between gap-2 shadow-2xs transition-colors cursor-pointer`}
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-white/95 truncate">{tile.label}</p>
                    <p className="text-2xl font-bold font-mono tabular-nums mt-1 leading-none">
                      {tile.value}
                    </p>
                  </div>
                  <div className="w-9 h-9 rounded-full bg-white/15 flex items-center justify-center shrink-0">
                    <Icon className="w-5 h-5 text-white" />
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Right 4 Cols: PINTASAN & PANDUAN APLIKASI (Red & Dark Navy Cards — Gambar 23 / 30) */}
        <section className="lg:col-span-4 bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded overflow-hidden shadow-2xs flex flex-col">
          <div className={`${bannerTone} text-white px-4 py-2.5`}>
            <h3 className="text-xs font-bold uppercase tracking-wide">
              Pintasan &amp; Panduan Aplikasi
            </h3>
          </div>

          <div className="p-4 space-y-3 flex-1 flex flex-col justify-between">
            <div className="space-y-3">
              {/* Official Red-Coral Action Card */}
              <button
                type="button"
                onClick={() => onNavigate(isPaudOnly ? 'paud-narasi' : 'cetak-rapor')}
                className="w-full bg-[#f44353] hover:bg-[#df3645] text-white rounded px-4 py-3.5 flex items-center justify-between gap-3 transition-colors shadow-2xs cursor-pointer"
              >
                <div className="text-left min-w-0">
                  <p className="text-xs font-bold leading-snug">
                    {isPaudOnly ? 'Cetak Rapor Narasi PAUD' : 'Pratinjau & Cetak Rapor Resmi'}
                  </p>
                  <p className="text-[11px] text-white/90 mt-0.5 truncate">
                    Leger &amp; Dokumen Hasil Belajar
                  </p>
                </div>
                <div className="w-8 h-8 rounded bg-white/20 flex items-center justify-center shrink-0">
                  <Printer className="w-4 h-4 text-white" />
                </div>
              </button>

              {/* Official Dark Navy Action Card */}
              <button
                type="button"
                onClick={() => onNavigate('identitas')}
                className="w-full bg-[#22364a] hover:bg-[#182838] text-white rounded px-4 py-3.5 flex items-center justify-between gap-3 transition-colors shadow-2xs cursor-pointer"
              >
                <div className="text-left min-w-0">
                  <p className="text-xs font-bold leading-snug">
                    Identitas Sekolah, Logo &amp; Kop
                  </p>
                  <p className="text-[11px] text-slate-300 mt-0.5 truncate">
                    Kepala Sekolah: {state.school.kepalaSekolah || 'Belum diisi'}
                  </p>
                </div>
                <div className="w-8 h-8 rounded bg-white/15 flex items-center justify-center shrink-0">
                  <FileText className="w-4 h-4 text-white" />
                </div>
              </button>
            </div>

            {/* Compact Utility Shortcuts */}
            <div className="grid grid-cols-2 gap-2 pt-1 border-t border-slate-100 dark:border-slate-700/80">
              <button
                type="button"
                onClick={() => onNavigate('impor-dapodik')}
                className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 text-[11px] font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded transition-colors cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5 text-[#5c7a99]" />
                <span>Impor Dapodik</span>
              </button>
              {!isPaudOnly ? (
                <button
                  type="button"
                  onClick={() => onNavigate('cetak-skl')}
                  className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 text-[11px] font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded transition-colors cursor-pointer"
                >
                  <FileCheck2 className="w-3.5 h-3.5 text-[#5c7a99]" />
                  <span>Cetak SKL</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onNavigate('keamanan')}
                  className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 text-[11px] font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded transition-colors cursor-pointer"
                >
                  <Lock className="w-3.5 h-3.5 text-[#5c7a99]" />
                  <span>Keamanan</span>
                </button>
              )}
            </div>
          </div>
        </section>
      </div>

      {/* ROW 3: Official STATUS KERJA ADMINISTRATOR Progress Table (PDF SMA Gambar 24 & SMK Gambar 30-31) */}
      <section className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded overflow-hidden shadow-2xs">
        <div className={`${bannerTone} text-white px-4 py-2.5 flex items-center justify-between gap-2`}>
          <h3 className="text-xs font-bold uppercase tracking-wide">Status Kerja Administrator</h3>
          <span className="text-[11px] font-mono tabular-nums text-white/90">
            Progres Utama: {overallAdminPct.toFixed(2)}%
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-slate-100 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300">
                <th className="py-2.5 px-3 font-semibold w-10 text-center">No</th>
                <th className="py-2.5 px-3 font-semibold">Jenis Kegiatan Administrator</th>
                <th className="py-2.5 px-3 font-semibold w-44">Status Pekerjaan</th>
                <th className="py-2.5 px-3 font-semibold w-44">Progress</th>
                <th className="py-2.5 px-3 font-semibold text-right w-24">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-700/80">
              {adminChecklist.map((item, idx) => (
                <tr
                  key={item.label}
                  className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                >
                  <td className="py-2 px-3 text-center font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    {idx + 1}
                  </td>
                  <td className="py-2 px-3 font-medium text-slate-800 dark:text-slate-100">
                    {item.label}
                  </td>
                  <td className="py-2 px-3 whitespace-nowrap">
                    {item.done ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#19b86b] text-white text-[11px] font-semibold">
                        <CheckCircle2 className="w-3 h-3" />
                        Sudah dikerjakan
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#dc3545] text-white text-[11px] font-semibold">
                        <XCircle className="w-3 h-3" />
                        Belum dikerjakan
                      </span>
                    )}
                  </td>
                  <td className="py-2 px-3">
                    <div className="flex items-center gap-2">
                      <div className="flex-1 h-2 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            item.pct >= 100
                              ? 'bg-[#19b86b]'
                              : item.pct > 0
                              ? 'bg-[#f39c12]'
                              : 'bg-slate-300 dark:bg-slate-600'
                          }`}
                          style={{ width: `${item.pct}%` }}
                        />
                      </div>
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold tabular-nums shrink-0 ${
                          item.pct >= 100
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                            : item.pct > 0
                            ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                            : 'bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {item.pct.toFixed(2)}%
                      </span>
                    </div>
                  </td>
                  <td className="py-2 px-3 text-right">
                    <button
                      type="button"
                      onClick={() => onNavigate(item.target)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-white ${actionTone} rounded transition-colors cursor-pointer`}
                    >
                      <span>Buka</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Bottom Overall Progress Bar (Gambar 24) */}
        <div className="px-4 py-3 bg-slate-50 dark:bg-slate-900/40 border-t border-slate-200 dark:border-slate-700 space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-700 dark:text-slate-200">
              Progres Kerja Utama Administrator
            </span>
            <span className="font-mono font-bold text-[#19b86b]">{overallAdminPct}%</span>
          </div>
          <div className="w-full h-2.5 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
            <div
              className="h-full bg-[#19b86b] rounded-full transition-all"
              style={{ width: `${overallAdminPct}%` }}
            />
          </div>
        </div>
      </section>

      {/* ROW 4: Cadangkan & Pulihkan Data (Backup/Restore JSON) — All functionality preserved */}
      <section className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded overflow-hidden shadow-2xs">
        <div className={`${bannerTone} text-white px-4 py-2.5 flex items-center gap-2`}>
          <HardDriveDownload className="w-4 h-4" />
          <h3 className="text-xs font-bold uppercase tracking-wide">
            Cadangkan &amp; Pulihkan Data (Backup / Restore JSON)
          </h3>
        </div>

        <div className="p-4 space-y-3">
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            Ekspor seluruh basis data sekolah (identitas, logo kop, siswa, GTK, CP/TP, nilai
            sumatif, P5, ekskul, PKL SMK, dan rapor PAUD) menjadi 1 file{' '}
            <span className="font-mono">.json</span> bertanggal otomatis untuk arsip lokal atau
            migrasi perangkat.
          </p>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={exportBackupJSON}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white ${actionTone} rounded transition-colors whitespace-nowrap cursor-pointer`}
            >
              <Download className="w-3.5 h-3.5" />
              Unduh Backup Lengkap (.json)
            </button>

            <label className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 hover:border-[#5c7a99] rounded transition-colors whitespace-nowrap cursor-pointer">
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
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#4c6885] dark:text-sky-400 hover:underline whitespace-nowrap cursor-pointer"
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
                className="w-full p-2.5 text-xs font-mono bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-600 rounded focus:outline-none focus:border-[#5c7a99]"
              />
              <button
                type="button"
                disabled={!pastedJsonText.trim()}
                onClick={() => {
                  void restoreBackupJSON(pastedJsonText);
                  setPastedJsonText('');
                  setShowPasteJson(false);
                }}
                className="px-3.5 py-2 text-xs font-semibold text-white bg-[#19b86b] hover:bg-[#159e5c] disabled:opacity-50 rounded cursor-pointer"
              >
                Pulihkan dari Teks JSON
              </button>
            </div>
          )}
        </div>
      </section>

      {/* ROW 5: Struktur Mata Pelajaran & Ekstrakurikuler Kurikulum Merdeka */}
      <section className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded overflow-hidden shadow-2xs">
        <div
          className={`${bannerTone} text-white px-4 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2`}
        >
          <div className="flex items-center gap-2">
            <Building2 className="w-4 h-4 shrink-0" />
            <h3 className="text-xs font-bold uppercase tracking-wide">
              Struktur Mata Pelajaran &amp; Ekstrakurikuler ({previewJenjang})
            </h3>
          </div>
          <div className="flex items-center gap-1 p-0.5 bg-black/20 rounded self-start sm:self-auto">
            {JENJANG_LIST.map((j) => (
              <button
                key={j}
                type="button"
                onClick={() => setPreviewJenjang(j)}
                className={`px-2.5 py-1 text-[11px] font-semibold rounded transition-colors whitespace-nowrap cursor-pointer ${
                  previewJenjang === j
                    ? 'bg-white text-[#22364a]'
                    : 'text-white/85 hover:text-white'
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
                <tr className="border-b border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300">
                  <th className="py-2 px-4 font-semibold w-16">Kode</th>
                  <th className="py-2 px-4 font-semibold">
                    Nama Mata Pelajaran ({previewJenjang})
                  </th>
                  <th className="py-2 px-4 font-semibold w-28">Kelompok</th>
                  <th className="py-2 px-4 font-semibold text-right w-24">Master TP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredSubjects.map((subj) => {
                  const tpCount =
                    state.masterCPTP.find((m) => m.subjectId === subj.id)?.daftarTP.length ?? 0;
                  return (
                    <tr
                      key={subj.id}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/50"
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
            <h4 className="text-xs font-bold text-slate-800 dark:text-slate-100 mb-3">
              Daftar Ekstrakurikuler Terdaftar
            </h4>
            <ul className="divide-y divide-slate-200 dark:divide-slate-700 border-t border-b border-slate-200 dark:border-slate-700 text-xs">
              {state.ekskulOptions.map((eks) => (
                <li key={eks.id} className="py-2 flex items-center justify-between gap-2">
                  <span className="font-medium text-slate-800 dark:text-slate-200">
                    {eks.nama}
                  </span>
                  <span
                    className={
                      eks.wajib
                        ? 'font-semibold text-[#4c6885] dark:text-sky-400'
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
