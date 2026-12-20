import { useMemo } from 'react';
import {
  BookOpenCheck,
  Users,
  CheckCircle2,
  Clock,
  ArrowRight,
  Compass,
  ScanLine,
  FileSpreadsheet,
  RefreshCw,
  UserCheck,
  GraduationCap,
  School,
  BookMarked,
  FileText,
  XCircle,
} from 'lucide-react';
import { ERaporStore } from '../../store/useERaporStore';
import { getApplicableTPsForClass } from '../../utils/cptpAutomation';

interface GuruDashboardProps {
  store: ERaporStore;
  onNavigate: (tab: string) => void;
  onOpenPlotting: (plottingId: string) => void;
}

export function GuruDashboard({
  store,
  onNavigate,
  onOpenPlotting,
}: GuruDashboardProps) {
  const { state, currentUser } = store;

  const myPlottings = useMemo(() => {
    if (!currentUser) return [];
    const validClassIds = new Set(state.classes.map((c) => c.id));
    const validSubjectIds = new Set(state.subjects.map((s) => s.id));
    return state.plottings.filter(
      (p) =>
        p.teacherId === currentUser.id &&
        validClassIds.has(p.classId) &&
        validSubjectIds.has(p.subjectId)
    );
  }, [state.plottings, state.classes, state.subjects, currentUser]);

  const plottingRows = useMemo(() => {
    return myPlottings.map((plot) => {
      const subject = state.subjects.find((s) => s.id === plot.subjectId);
      const cls = state.classes.find((c) => c.id === plot.classId);
      const students = state.students.filter((s) => s.classId === plot.classId);
      const masterCP = state.masterCPTP.find((m) => m.subjectId === plot.subjectId);
      const daftarTP = getApplicableTPsForClass(
        masterCP,
        cls,
        state.school.jenjang,
        subject
      );

      let filledStudents = 0;
      let syncedStudents = 0;
      for (const stu of students) {
        const g = state.grades.find(
          (item) =>
            item.studentId === stu.id &&
            item.subjectId === plot.subjectId &&
            item.classId === plot.classId
        );
        if (!g) continue;
        const hasScore =
          (typeof g.nilaiAkhir === 'number' && g.nilaiAkhir > 0) ||
          Object.keys(g.tpScores ?? {}).length > 0;
        if (hasScore) filledStudents++;
        if (g.syncedToWali) syncedStudents++;
      }

      const isSynced = students.length > 0 && syncedStudents === students.length;
      const isDraft = !isSynced && filledStudents > 0;
      const progressPct =
        students.length > 0 ? Math.round((filledStudents / students.length) * 100) : 0;

      return {
        plot,
        subject,
        cls,
        studentCount: students.length,
        tpCount: daftarTP.length,
        filledStudents,
        syncedStudents,
        progressPct,
        isSynced,
        isDraft,
        isLocked: Boolean(cls?.isLockedByAdmin),
      };
    });
  }, [
    myPlottings,
    state.subjects,
    state.classes,
    state.students,
    state.masterCPTP,
    state.grades,
    state.school.jenjang,
  ]);

  const uniqueClassIds = useMemo(
    () => new Set(myPlottings.map((p) => p.classId)),
    [myPlottings]
  );

  const uniqueSubjectIds = useMemo(
    () => new Set(myPlottings.map((p) => p.subjectId)),
    [myPlottings]
  );

  const totalUniqueStudents = useMemo(() => {
    const stuSet = new Set<string>();
    for (const stu of state.students) {
      if (uniqueClassIds.has(stu.classId)) stuSet.add(stu.id);
    }
    return stuSet.size;
  }, [state.students, uniqueClassIds]);

  const syncedPlottingsCount = plottingRows.filter((r) => r.isSynced).length;
  const pendingPlottingsCount = plottingRows.length - syncedPlottingsCount;
  const overallProgressPct =
    plottingRows.length > 0
      ? Math.round(
          plottingRows.reduce((acc, row) => acc + row.progressPct, 0) / plottingRows.length
        )
      : 0;

  const hasEkskulAssignment = Boolean(
    currentUser &&
      (currentUser.isPembinaEkskul ||
        state.ekskulPlottings.some((p) => p.teacherId === currentUser.id))
  );

  const isSmk = state.school.jenjang === 'SMK';
  const bannerTone = isSmk
    ? 'bg-[#143a6b] dark:bg-[#13325b]'
    : 'bg-[#6c8299] dark:bg-[#243a4f]';
  const actionTone = isSmk
    ? 'bg-[#134686] hover:bg-[#0d3466]'
    : 'bg-[#5c7a99] hover:bg-[#496582]';

  // Checklist Status Kerja Guru (Panduan e-Rapor SMK 2025.1 Gambar 290-291)
  const hasAnyTp = plottingRows.some((r) => r.tpCount > 0);
  const allFilled = plottingRows.length > 0 && plottingRows.every((r) => r.progressPct === 100);
  const allSynced = plottingRows.length > 0 && syncedPlottingsCount === plottingRows.length;
  const syncedPct =
    plottingRows.length > 0 ? Math.round((syncedPlottingsCount / plottingRows.length) * 100) : 0;

  const guruChecklist = [
    {
      label: 'Menyiapkan Tujuan Pembelajaran (TP) pada Mapel Diampu',
      done: hasAnyTp,
      pct: hasAnyTp ? 100 : 0,
    },
    {
      label: 'Input Nilai Sumatif & Capaian Kompetensi Siswa',
      done: allFilled,
      pct: overallProgressPct,
    },
    {
      label: 'Kirim / Sinkronisasi Nilai Mata Pelajaran ke Wali Kelas',
      done: allSynced,
      pct: syncedPct,
    },
  ];

  // Exact 6-color REKAP DATA 3x2 grid (PDF Gambar 180)
  const rekapTiles = [
    {
      label: 'Rombel',
      value: uniqueClassIds.size,
      bg: 'bg-[#7c3aed] hover:bg-[#6d28d9]',
      icon: School,
      onClick: () => onNavigate('guru-nilai'),
    },
    {
      label: 'Siswa',
      value: totalUniqueStudents,
      bg: 'bg-[#19b86b] hover:bg-[#159e5c]',
      icon: Users,
      onClick: () => onNavigate('leger'),
    },
    {
      label: 'Mapel',
      value: uniqueSubjectIds.size,
      bg: 'bg-[#ef4444] hover:bg-[#dc2626]',
      icon: BookMarked,
      onClick: () => onNavigate('guru-nilai'),
    },
    {
      label: 'Pembelajaran',
      value: myPlottings.length,
      bg: 'bg-[#3b69c8] hover:bg-[#2f58ad]',
      icon: BookOpenCheck,
      onClick: () => onNavigate('guru-nilai'),
    },
    {
      label: 'Terkirim',
      value: syncedPlottingsCount,
      bg: 'bg-[#f39c12] hover:bg-[#d9880b]',
      icon: CheckCircle2,
      onClick: () => onNavigate('sinkronisasi'),
    },
    {
      label: 'Draft / Belum',
      value: pendingPlottingsCount,
      bg: 'bg-[#6c8299] hover:bg-[#5b7087]',
      icon: Clock,
      onClick: () => {
        const firstPending = plottingRows.find((r) => !r.isSynced);
        if (firstPending) {
          onOpenPlotting(firstPending.plot.id);
        } else {
          onNavigate('guru-nilai');
        }
      },
    },
  ];

  return (
    <div className="space-y-5">
      {/* ROW 1: Official e-Rapor 2025.1 Full-Width Welcome Banner (SMA Gambar 180 / SMK Gambar 290) */}
      <div
        className={`${bannerTone} text-white rounded px-5 py-4 flex items-center gap-4 shadow-xs`}
      >
        <div className="w-10 h-10 rounded-full bg-white/15 flex items-center justify-center shrink-0">
          <CheckCircle2 className="w-6 h-6 text-white" />
        </div>
        <div className="min-w-0">
          <h2 className="text-sm sm:text-base font-bold leading-snug">
            Selamat Datang di Halaman Guru dan Wali, Aplikasi e-Rapor {state.school.jenjang}
          </h2>
          <p className="text-xs text-white/90 mt-0.5 leading-relaxed">
            Anda sedang Login Sebagai Guru pada{' '}
            <span className="font-semibold">{state.school.namaSekolah}</span>, Semester{' '}
            <span className="font-mono">
              {state.school.tahunAjaran} {state.school.semester}
            </span>
          </p>
        </div>
      </div>

      {/* ROW 2: Official REKAP DATA (6-color 3x2 grid) + PANDUAN & PINTASAN (Gambar 180 / 290) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Left 8 Cols: REKAP DATA */}
        <section className="lg:col-span-8 bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded overflow-hidden shadow-2xs flex flex-col">
          <div className={`${bannerTone} text-white px-4 py-2.5 flex items-center justify-between`}>
            <h3 className="text-xs font-bold uppercase tracking-wide">Rekap Data</h3>
            <span className="text-[11px] font-mono text-white/90">
              {syncedPlottingsCount}/{plottingRows.length} Penugasan Terkirim
            </span>
          </div>

          <div className="p-4 grid grid-cols-2 sm:grid-cols-3 gap-3.5 flex-1">
            {rekapTiles.map((tile) => {
              const Icon = tile.icon;
              return (
                <button
                  key={tile.label}
                  type="button"
                  onClick={tile.onClick}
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

        {/* Right 4 Cols: PINTASAN & PANDUAN (Red-Coral & Dark Navy Cards — Gambar 180 / 290) */}
        <section className="lg:col-span-4 bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded overflow-hidden shadow-2xs flex flex-col">
          <div className={`${bannerTone} text-white px-4 py-2.5`}>
            <h3 className="text-xs font-bold uppercase tracking-wide">
              Pintasan &amp; Panduan Guru
            </h3>
          </div>

          <div className="p-4 space-y-3 flex-1 flex flex-col justify-between">
            <div className="space-y-3">
              {/* Official Red-Coral Card */}
              <button
                type="button"
                onClick={() => onNavigate('guru-nilai')}
                className="w-full bg-[#f44353] hover:bg-[#df3645] text-white rounded px-4 py-3.5 flex items-center justify-between gap-3 transition-colors shadow-2xs cursor-pointer"
              >
                <div className="text-left min-w-0">
                  <p className="text-xs font-bold leading-snug">
                    Input Nilai Rapor &amp; Deskripsi
                  </p>
                  <p className="text-[11px] text-white/90 mt-0.5 truncate">
                    Nilai Sumatif TP &amp; Capaian Kompetensi
                  </p>
                </div>
                <div className="w-8 h-8 rounded bg-white/20 flex items-center justify-center shrink-0">
                  <BookOpenCheck className="w-4 h-4 text-white" />
                </div>
              </button>

              {/* Official Dark Navy Card */}
              <button
                type="button"
                onClick={() => onNavigate('leger')}
                className="w-full bg-[#22364a] hover:bg-[#182838] text-white rounded px-4 py-3.5 flex items-center justify-between gap-3 transition-colors shadow-2xs cursor-pointer"
              >
                <div className="text-left min-w-0">
                  <p className="text-xs font-bold leading-snug">Leger Nilai &amp; Rekap Kelas</p>
                  <p className="text-[11px] text-slate-300 mt-0.5 truncate">
                    Lihat rekap nilai seluruh rombel diajar
                  </p>
                </div>
                <div className="w-8 h-8 rounded bg-white/15 flex items-center justify-center shrink-0">
                  <FileText className="w-4 h-4 text-white" />
                </div>
              </button>
            </div>

            {/* Compact Secondary Shortcuts */}
            <div className="grid grid-cols-2 gap-2 pt-1 border-t border-slate-100 dark:border-slate-700/80">
              <button
                type="button"
                onClick={() => onNavigate('scan-qr')}
                className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 text-[11px] font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded transition-colors cursor-pointer"
              >
                <ScanLine className="w-3.5 h-3.5 text-[#5c7a99]" />
                <span>Scan QR Kelas</span>
              </button>
              {hasEkskulAssignment ? (
                <button
                  type="button"
                  onClick={() => onNavigate('guru-ekskul')}
                  className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 text-[11px] font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded transition-colors cursor-pointer"
                >
                  <Compass className="w-3.5 h-3.5 text-[#5c7a99]" />
                  <span>Nilai Ekskul</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onNavigate('sinkronisasi')}
                  className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 text-[11px] font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded transition-colors cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5 text-[#5c7a99]" />
                  <span>Sinkronisasi</span>
                </button>
              )}
            </div>
          </div>
        </section>
      </div>

      {/* ROW 3: STATUS KERJA GURU DAN WALI KELAS + DAFTAR PENUGASAN (SMK Gambar 290-291) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <section className="lg:col-span-8 bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded overflow-hidden shadow-2xs">
          <div
            className={`${bannerTone} text-white px-4 py-2.5 flex flex-wrap items-center justify-between gap-2`}
          >
            <div className="flex items-center gap-2">
              <GraduationCap className="w-4 h-4 shrink-0" />
              <h3 className="text-xs font-bold uppercase tracking-wide">
                Status Kerja Guru &amp; Daftar Mata Pelajaran Diampu
              </h3>
            </div>
            <span className="text-[11px] font-mono tabular-nums text-white/90">
              {plottingRows.length} Penugasan · Progres {overallProgressPct.toFixed(2)}%
            </span>
          </div>

          {/* Official 2025.1 Status Kerja Checklist Strip (Gambar 290-291) */}
          <div className="px-4 py-3 bg-slate-50/80 dark:bg-slate-900/40 border-b border-slate-200 dark:border-slate-700 space-y-2">
            {guruChecklist.map((item, idx) => (
              <div
                key={item.label}
                className="flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <span className="text-slate-700 dark:text-slate-200 font-medium">
                  <span className="font-mono text-slate-400 mr-1.5">{idx + 1}.</span>
                  {item.label}
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  {item.done ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#19b86b] text-white text-[10px] font-semibold">
                      <CheckCircle2 className="w-3 h-3" />
                      Sudah dikerjakan
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#dc3545] text-white text-[10px] font-semibold">
                      <XCircle className="w-3 h-3" />
                      Belum dikerjakan
                    </span>
                  )}
                  <span className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-[10px] font-mono font-bold tabular-nums w-16 text-center">
                    {item.pct.toFixed(2)}%
                  </span>
                </div>
              </div>
            ))}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300">
                  <th className="py-2.5 px-3 font-semibold w-10 text-center">No</th>
                  <th className="py-2.5 px-3 font-semibold">Mata Pelajaran</th>
                  <th className="py-2.5 px-3 font-semibold">Rombel / Fase</th>
                  <th className="py-2.5 px-3 font-semibold text-center">TP</th>
                  <th className="py-2.5 px-3 font-semibold w-32">Progress</th>
                  <th className="py-2.5 px-3 font-semibold">Status</th>
                  <th className="py-2.5 px-3 font-semibold text-right w-28">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-700/80">
                {plottingRows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="py-10 px-4 text-center text-xs text-slate-500 dark:text-slate-400"
                    >
                      Belum ada plotting mata pelajaran pada akun Anda. Hubungi Admin Sekolah untuk
                      menetapkan jadwal mengajar.
                    </td>
                  </tr>
                ) : (
                  plottingRows.map((row, idx) => (
                    <tr
                      key={row.plot.id}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                    >
                      <td className="py-2.5 px-3 text-center font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        {idx + 1}
                      </td>
                      <td className="py-2.5 px-3">
                        <p className="font-semibold text-slate-900 dark:text-slate-100">
                          {row.subject?.nama ?? row.plot.subjectId}
                        </p>
                        <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                          {row.subject?.kode} · {row.subject?.kelompok}
                        </p>
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span className="font-semibold text-slate-800 dark:text-slate-200">
                          {row.cls?.nama ?? '-'}
                        </span>
                        <span className="text-slate-400 mx-1">·</span>
                        <span className="text-slate-500 dark:text-slate-400">
                          {row.cls?.fase ?? '-'}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-center font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {row.tpCount}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="space-y-1">
                          <div className="h-2 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full ${
                                row.isSynced
                                  ? 'bg-[#19b86b]'
                                  : row.isDraft
                                  ? 'bg-[#f39c12]'
                                  : 'bg-slate-300 dark:bg-slate-600'
                              }`}
                              style={{ width: `${row.progressPct}%` }}
                            />
                          </div>
                          <p className="text-[10px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                            {row.filledStudents}/{row.studentCount} ({row.progressPct}%)
                          </p>
                        </div>
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        {row.isLocked ? (
                          <span className="inline-block px-2 py-0.5 rounded bg-[#dc3545] text-white text-[11px] font-semibold">
                            Terkunci Admin
                          </span>
                        ) : row.isSynced ? (
                          <span className="inline-block px-2 py-0.5 rounded bg-[#19b86b] text-white text-[11px] font-semibold">
                            Terkirim
                          </span>
                        ) : row.isDraft ? (
                          <span className="inline-block px-2 py-0.5 rounded bg-[#f39c12] text-white text-[11px] font-semibold">
                            Draft
                          </span>
                        ) : (
                          <span className="inline-block px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-[11px] font-medium">
                            Belum Diisi
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <button
                          type="button"
                          onClick={() => onOpenPlotting(row.plot.id)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-white ${actionTone} rounded transition-colors whitespace-nowrap cursor-pointer`}
                        >
                          <span>Input Nilai</span>
                          <ArrowRight className="w-3 h-3" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-900/40 border-t border-slate-200 dark:border-slate-700 flex items-center justify-between gap-3">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              Progres Kerja Utama Guru
            </span>
            <div className="flex items-center gap-2.5 flex-1 max-w-xs">
              <div className="flex-1 h-2 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#19b86b] rounded-full transition-all"
                  style={{ width: `${overallProgressPct}%` }}
                />
              </div>
              <span className="text-xs font-mono font-bold text-[#19b86b]">
                {overallProgressPct.toFixed(2)}%
              </span>
            </div>
          </div>
        </section>

        {/* Right 4 Cols: Informasi Pendidik */}
        <section className="lg:col-span-4 bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded overflow-hidden shadow-2xs">
          <div className={`${bannerTone} text-white px-4 py-2.5 flex items-center gap-2`}>
            <UserCheck className="w-4 h-4 shrink-0" />
            <h3 className="text-xs font-bold uppercase tracking-wide">Informasi Pendidik</h3>
          </div>
          <table className="w-full text-xs text-left">
            <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
              <tr>
                <th className="py-2.5 px-4 font-semibold text-slate-600 dark:text-slate-400 w-32">
                  Nama Lengkap
                </th>
                <td className="py-2.5 px-4 font-bold text-slate-900 dark:text-slate-100">
                  {currentUser?.nama ?? '—'}
                </td>
              </tr>
              <tr className="bg-slate-50/50 dark:bg-slate-900/30">
                <th className="py-2.5 px-4 font-semibold text-slate-600 dark:text-slate-400">
                  Username
                </th>
                <td className="py-2.5 px-4 font-mono text-slate-800 dark:text-slate-200">
                  {currentUser?.username ?? '—'}
                </td>
              </tr>
              <tr>
                <th className="py-2.5 px-4 font-semibold text-slate-600 dark:text-slate-400">
                  NUPTK / NIP
                </th>
                <td className="py-2.5 px-4 font-mono tabular-nums text-slate-800 dark:text-slate-200">
                  {currentUser?.nuptk || currentUser?.nip || '—'}
                </td>
              </tr>
              <tr className="bg-slate-50/50 dark:bg-slate-900/30">
                <th className="py-2.5 px-4 font-semibold text-slate-600 dark:text-slate-400">
                  Satuan Pendidikan
                </th>
                <td className="py-2.5 px-4 text-slate-800 dark:text-slate-200">
                  {state.school.namaSekolah}
                </td>
              </tr>
              <tr>
                <th className="py-2.5 px-4 font-semibold text-slate-600 dark:text-slate-400">
                  Tahun Pelajaran
                </th>
                <td className="py-2.5 px-4 font-mono tabular-nums text-slate-800 dark:text-slate-200">
                  {state.school.tahunAjaran} {state.school.semester}
                </td>
              </tr>
            </tbody>
          </table>
          <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-900/40 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => onNavigate('leger')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4c6885] dark:text-sky-400 hover:underline cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Buka Leger Kelas</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('sinkronisasi')}
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-[#4c6885] dark:hover:text-sky-400 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Sinkronisasi</span>
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
