import { useMemo } from 'react';
import {
  BookOpenCheck,
  Users,
  CheckCircle2,
  Clock,
  ArrowRight,
  ChevronRight,
  Compass,
  ScanLine,
  FileSpreadsheet,
  RefreshCw,
  UserCheck,
  GraduationCap,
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

      return {
        plot,
        subject,
        cls,
        studentCount: students.length,
        tpCount: daftarTP.length,
        filledStudents,
        syncedStudents,
        isSynced,
        isDraft,
        isLocked: Boolean(cls?.isLockedByAdmin),
      };
    });
  }, [myPlottings, state.subjects, state.classes, state.students, state.masterCPTP, state.grades, state.school.jenjang]);

  const uniqueClassIds = useMemo(
    () => new Set(myPlottings.map((p) => p.classId)),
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

  const hasEkskulAssignment = Boolean(
    currentUser &&
      (currentUser.isPembinaEkskul ||
        state.ekskulPlottings.some((p) => p.teacherId === currentUser.id))
  );

  const quickLinks = [
    {
      key: 'guru-nilai',
      step: '01',
      title: 'Input Nilai Sumatif TP',
      desc: 'Isi nilai TP, Nilai Akhir, dan deskripsi capaian kompetensi.',
      icon: BookOpenCheck,
    },
    ...(hasEkskulAssignment
      ? [
          {
            key: 'guru-ekskul',
            step: '02',
            title: 'Input Nilai Pramuka / Ekskul',
            desc: 'Nilai kegiatan ekstrakurikuler binaan Anda.',
            icon: Compass,
          },
        ]
      : []),
    {
      key: 'scan-qr',
      step: hasEkskulAssignment ? '03' : '02',
      title: 'Scan QR Absensi Kelas',
      desc: 'Presensi peserta didik menggunakan kamera QR.',
      icon: ScanLine,
    },
    {
      key: 'leger',
      step: hasEkskulAssignment ? '04' : '03',
      title: 'Leger Nilai Kelas',
      desc: 'Lihat rekapitulasi nilai kelas yang Anda ajar.',
      icon: FileSpreadsheet,
    },
    {
      key: 'sinkronisasi',
      step: hasEkskulAssignment ? '05' : '04',
      title: 'Pusat Sinkronisasi & Cadangan',
      desc: 'Cek status pengiriman nilai ke server & unduh cadangan.',
      icon: RefreshCw,
    },
  ];

  return (
    <div className="space-y-5">
      {/* 4 Official e-Rapor Kemendikdasmen 2025.1 Colored Info Boxes */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* Box 1: Mapel & Rombel Diampu */}
        <div className="bg-[#0284c7] text-white rounded-md overflow-hidden flex flex-col">
          <div className="p-4 flex items-start justify-between gap-3 flex-1">
            <div className="min-w-0">
              <p className="text-3xl font-bold font-mono tabular-nums leading-none">
                {myPlottings.length}
              </p>
              <p className="text-xs font-semibold mt-2">Mapel &amp; Rombel Diampu</p>
              <p className="text-[11px] text-sky-100 mt-0.5 truncate">
                {uniqueClassIds.size} Rombongan Belajar
              </p>
            </div>
            <BookOpenCheck className="w-10 h-10 text-white/25 shrink-0" />
          </div>
          <button
            type="button"
            onClick={() => onNavigate('guru-nilai')}
            className="w-full px-4 py-2 bg-black/15 hover:bg-black/25 text-[11px] font-semibold flex items-center justify-between transition-colors cursor-pointer"
          >
            <span>Buka Input Nilai Sumatif</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Box 2: Total Peserta Didik Diajar */}
        <div className="bg-[#16a34a] text-white rounded-md overflow-hidden flex flex-col">
          <div className="p-4 flex items-start justify-between gap-3 flex-1">
            <div className="min-w-0">
              <p className="text-3xl font-bold font-mono tabular-nums leading-none">
                {totalUniqueStudents}
              </p>
              <p className="text-xs font-semibold mt-2">Peserta Didik Diajar</p>
              <p className="text-[11px] text-emerald-100 mt-0.5 truncate">
                Jenjang {state.school.jenjang} · TA {state.school.tahunAjaran}
              </p>
            </div>
            <Users className="w-10 h-10 text-white/25 shrink-0" />
          </div>
          <button
            type="button"
            onClick={() => onNavigate('leger')}
            className="w-full px-4 py-2 bg-black/15 hover:bg-black/25 text-[11px] font-semibold flex items-center justify-between transition-colors cursor-pointer"
          >
            <span>Lihat Leger Nilai Kelas</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Box 3: Penilaian Sudah Terkirim */}
        <div className="bg-[#0b5ed7] text-white rounded-md overflow-hidden flex flex-col">
          <div className="p-4 flex items-start justify-between gap-3 flex-1">
            <div className="min-w-0">
              <p className="text-3xl font-bold font-mono tabular-nums leading-none">
                {syncedPlottingsCount}/{plottingRows.length}
              </p>
              <p className="text-xs font-semibold mt-2">Sudah Terkirim ke Wali</p>
              <p className="text-[11px] text-blue-100 mt-0.5 truncate">
                {plottingRows.length > 0
                  ? `${Math.round((syncedPlottingsCount / plottingRows.length) * 100)}% penugasan selesai`
                  : 'Belum ada penugasan'}
              </p>
            </div>
            <CheckCircle2 className="w-10 h-10 text-white/25 shrink-0" />
          </div>
          <button
            type="button"
            onClick={() => onNavigate('sinkronisasi')}
            className="w-full px-4 py-2 bg-black/15 hover:bg-black/25 text-[11px] font-semibold flex items-center justify-between transition-colors cursor-pointer"
          >
            <span>Cek Status Sinkronisasi</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Box 4: Menunggu / Draft */}
        <div className="bg-[#d97706] text-white rounded-md overflow-hidden flex flex-col">
          <div className="p-4 flex items-start justify-between gap-3 flex-1">
            <div className="min-w-0">
              <p className="text-3xl font-bold font-mono tabular-nums leading-none">
                {pendingPlottingsCount}
              </p>
              <p className="text-xs font-semibold mt-2">Draft / Belum Dikirim</p>
              <p className="text-[11px] text-amber-100 mt-0.5 truncate">
                {pendingPlottingsCount === 0
                  ? 'Semua nilai sudah terkirim'
                  : 'Segera lengkapi & kirim ke Wali'}
              </p>
            </div>
            <Clock className="w-10 h-10 text-white/25 shrink-0" />
          </div>
          <button
            type="button"
            onClick={() => {
              const firstPending = plottingRows.find((r) => !r.isSynced);
              if (firstPending) {
                onOpenPlotting(firstPending.plot.id);
              } else {
                onNavigate('guru-nilai');
              }
            }}
            className="w-full px-4 py-2 bg-black/15 hover:bg-black/25 text-[11px] font-semibold flex items-center justify-between transition-colors cursor-pointer"
          >
            <span>Lanjutkan Input Nilai</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Main 2-Column Kemendikdasmen Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left 8 Cols: Daftar Mata Pelajaran & Kelas yang Diampu */}
        <section className="lg:col-span-8 bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 border-t-2 border-t-[#0b5ed7] rounded-md overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/40 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <GraduationCap className="w-4 h-4 text-[#0b5ed7] dark:text-blue-400" />
              <h2 className="text-sm font-bold text-slate-800 dark:text-slate-100">
                Daftar Mata Pelajaran &amp; Kelas yang Diampu
              </h2>
            </div>
            <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
              {plottingRows.length} Penugasan · Semester {state.school.semester}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-700 bg-slate-100/80 dark:bg-slate-900/60 text-slate-700 dark:text-slate-300">
                  <th className="py-2.5 px-3 font-semibold w-10 text-center">No</th>
                  <th className="py-2.5 px-3 font-semibold">Mata Pelajaran</th>
                  <th className="py-2.5 px-3 font-semibold">Rombel / Fase</th>
                  <th className="py-2.5 px-3 font-semibold text-center">TP</th>
                  <th className="py-2.5 px-3 font-semibold text-center">Terisi</th>
                  <th className="py-2.5 px-3 font-semibold">Status</th>
                  <th className="py-2.5 px-3 font-semibold text-right w-28">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                {plottingRows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="py-10 px-4 text-center text-xs text-slate-500 dark:text-slate-400"
                    >
                      Belum ada plotting mata pelajaran pada akun Anda. Hubungi Admin Sekolah untuk menetapkan jadwal mengajar.
                    </td>
                  </tr>
                ) : (
                  plottingRows.map((row, idx) => (
                    <tr
                      key={row.plot.id}
                      className="hover:bg-[#e7f1ff]/40 dark:hover:bg-slate-800/50 transition-colors"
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
                      <td className="py-2.5 px-3 text-center font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {row.filledStudents}/{row.studentCount}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        {row.isLocked ? (
                          <span className="font-semibold text-red-700 dark:text-red-400">
                            Terkunci Admin
                          </span>
                        ) : row.isSynced ? (
                          <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                            Terkirim ke Wali
                          </span>
                        ) : row.isDraft ? (
                          <span className="font-semibold text-amber-700 dark:text-amber-400">
                            Draft ({row.filledStudents} siswa)
                          </span>
                        ) : (
                          <span className="text-slate-500 dark:text-slate-400">
                            Belum Diisi
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <button
                          type="button"
                          onClick={() => onOpenPlotting(row.plot.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-white bg-[#0b5ed7] hover:bg-[#084298] rounded transition-colors whitespace-nowrap cursor-pointer"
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
        </section>

        {/* Right 4 Cols: Informasi Pendidik + Pintasan Guru */}
        <div className="lg:col-span-4 space-y-5">
          {/* Card: Informasi Akun Pendidik */}
          <section className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 border-t-2 border-t-[#0b5ed7] rounded-md overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/40 flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-[#0b5ed7] dark:text-blue-400" />
              <h2 className="text-sm font-bold text-slate-800 dark:text-slate-100">
                Informasi Pendidik
              </h2>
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
                    {state.school.tahunAjaran} · Sem {state.school.semester}
                  </td>
                </tr>
              </tbody>
            </table>
          </section>

          {/* Card: Pintasan Tugas Guru */}
          <section className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 border-t-2 border-t-[#0b5ed7] rounded-md overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/40 flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-800 dark:text-slate-100">
                Pintasan Modul Guru
              </h2>
              <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                {quickLinks.length} Menu
              </span>
            </div>
            <div className="divide-y divide-slate-200 dark:divide-slate-700">
              {quickLinks.map((item) => {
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
      </div>
    </div>
  );
}
