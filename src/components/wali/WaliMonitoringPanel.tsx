import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Send,
  Lock,
  Printer,
  FileSpreadsheet,
  RefreshCw,
  Users,
  ArrowRight,
  Award,
  CalendarCheck2,
  ShieldCheck,
} from 'lucide-react';
import { ERaporStore, getAccessibleClassesForUser } from '../../store/useERaporStore';

interface WaliMonitoringPanelProps {
  store: ERaporStore;
  onOpenLeger: (classId: string) => void;
  onOpenPrintRapor: (classId: string) => void;
  onNavigate?: (tab: string) => void;
}

export function WaliMonitoringPanel({
  store,
  onOpenLeger,
  onOpenPrintRapor,
  onNavigate,
}: WaliMonitoringPanelProps) {
  const {
    state,
    currentUser,
    activeSessionRole,
    sendClassFinalToAdmin,
    refreshFromCloud,
    onlineStatus,
  } = store;
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);

  const nonPaudClasses = useMemo(
    () =>
      getAccessibleClassesForUser(currentUser, state, {
        activeSessionRole,
        excludePaud: true,
      }),
    [currentUser, state, activeSessionRole]
  );
  const defaultClassId =
    currentUser?.waliKelasId && nonPaudClasses.some((c) => c.id === currentUser.waliKelasId)
      ? currentUser.waliKelasId
      : nonPaudClasses[0]?.id ?? '';

  const [selectedClassId, setSelectedClassId] = useState<string>(defaultClassId);

  useEffect(() => {
    if (!nonPaudClasses.some((c) => c.id === selectedClassId)) {
      setSelectedClassId(defaultClassId);
    }
  }, [nonPaudClasses, selectedClassId, defaultClassId]);

  const activeClass = state.classes.find((c) => c.id === selectedClassId);

  const classStudents = useMemo(
    () => state.students.filter((s) => s.classId === selectedClassId),
    [state.students, selectedClassId]
  );

  const classSubjects = useMemo(() => {
    const subjIds = Array.from(
      new Set(state.plottings.filter((p) => p.classId === selectedClassId).map((p) => p.subjectId))
    );
    return state.subjects
      .filter((s) => subjIds.includes(s.id))
      .sort((a, b) => a.urutan - b.urutan);
  }, [state.plottings, state.subjects, selectedClassId]);

  const totalCells = classStudents.length * classSubjects.length;
  const syncedCells = useMemo(() => {
    let count = 0;
    for (const stu of classStudents) {
      for (const subj of classSubjects) {
        const g = state.grades.find(
          (item) =>
            item.studentId === stu.id &&
            item.subjectId === subj.id &&
            item.classId === selectedClassId &&
            item.syncedToWali
        );
        if (g) count++;
      }
    }
    return count;
  }, [classStudents, classSubjects, state.grades, selectedClassId]);

  const completionPct = totalCells > 0 ? Math.round((syncedCells / totalCells) * 100) : 0;

  const pendingFinalQueue = useMemo(
    () =>
      (state.syncQueue ?? []).find(
        (q) =>
          q.type === 'WALI_FINAL_KELAS' &&
          q.status === 'PENDING' &&
          q.classId === selectedClassId
      ),
    [state.syncQueue, selectedClassId]
  );

  if (!activeClass) {
    return (
      <div className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 border-t-2 border-t-[#0b5ed7] rounded-md p-10 text-center space-y-2">
        <ClipboardCheck className="w-9 h-9 text-slate-400 mx-auto" />
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          Belum Ada Rombel untuk Monitoring Wali Kelas
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
          {state.school.jenjang === 'PAUD'
            ? 'Satuan pendidikan jenjang PAUD menggunakan menu "Rapor Narasi PAUD" untuk penilaian perkembangan anak.'
            : 'Hubungi Admin Sekolah untuk mengunggah data peserta didik dan menugaskan rombel binaan Anda.'}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* 4 Official e-Rapor Kemendikdasmen 2025.1 Colored Info Boxes */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* Box 1: Peserta Didik Kelas Binaan */}
        <div className="bg-[#0284c7] text-white rounded-md overflow-hidden flex flex-col">
          <div className="p-4 flex items-start justify-between gap-3 flex-1">
            <div className="min-w-0">
              <p className="text-3xl font-bold font-mono tabular-nums leading-none">
                {classStudents.length}
              </p>
              <p className="text-xs font-semibold mt-2">
                Peserta Didik · Kelas {activeClass.nama}
              </p>
              <p className="text-[11px] text-sky-100 mt-0.5 truncate">
                {classSubjects.length} Mata Pelajaran · {activeClass.fase}
              </p>
            </div>
            <Users className="w-10 h-10 text-white/25 shrink-0" />
          </div>
          <button
            type="button"
            onClick={() => onNavigate?.('wali-absensi')}
            className="w-full px-4 py-2 bg-black/15 hover:bg-black/25 text-[11px] font-semibold flex items-center justify-between transition-colors cursor-pointer"
          >
            <span>Absensi &amp; Kenaikan Kelas</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Box 2: Progres Nilai Masuk */}
        <div className="bg-[#16a34a] text-white rounded-md overflow-hidden flex flex-col">
          <div className="p-4 flex items-start justify-between gap-3 flex-1">
            <div className="min-w-0">
              <p className="text-3xl font-bold font-mono tabular-nums leading-none">
                {completionPct}%
              </p>
              <p className="text-xs font-semibold mt-2">Progres Nilai Masuk</p>
              <p className="text-[11px] text-emerald-100 mt-0.5 truncate font-mono tabular-nums">
                {syncedCells} dari {totalCells} entri terkirim
              </p>
            </div>
            <ClipboardCheck className="w-10 h-10 text-white/25 shrink-0" />
          </div>
          <button
            type="button"
            onClick={() => onOpenLeger(selectedClassId)}
            className="w-full px-4 py-2 bg-black/15 hover:bg-black/25 text-[11px] font-semibold flex items-center justify-between transition-colors cursor-pointer"
          >
            <span>Lihat Leger Nilai Kelas</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Box 3: Status Kirim Final ke Admin */}
        <div className="bg-[#d97706] text-white rounded-md overflow-hidden flex flex-col">
          <div className="p-4 flex items-start justify-between gap-3 flex-1">
            <div className="min-w-0">
              <p className="text-xl font-bold leading-snug">
                {pendingFinalQueue
                  ? 'Antrean Offline'
                  : activeClass.isFinalSentToAdmin
                  ? 'Sudah Dikirim'
                  : 'Belum Dikirim'}
              </p>
              <p className="text-xs font-semibold mt-2">Status Kirim Final Admin</p>
              <p className="text-[11px] text-amber-100 mt-0.5 truncate">
                {pendingFinalQueue
                  ? `Menunggu koneksi (${new Date(pendingFinalQueue.queuedAt).toLocaleTimeString('id-ID', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })})`
                  : activeClass.isFinalSentToAdmin
                  ? 'Rekap final diterima Admin'
                  : 'Kirim jika seluruh nilai lengkap'}
              </p>
            </div>
            {activeClass.isFinalSentToAdmin ? (
              <CheckCircle2 className="w-10 h-10 text-white/25 shrink-0" />
            ) : (
              <Clock className="w-10 h-10 text-white/25 shrink-0" />
            )}
          </div>
          <button
            type="button"
            onClick={() => onNavigate?.('wali-ekskul-p5')}
            className="w-full px-4 py-2 bg-black/15 hover:bg-black/25 text-[11px] font-semibold flex items-center justify-between transition-colors cursor-pointer"
          >
            <span>Input Ekskul &amp; P5</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Box 4: Otorisasi Kunci & Cetak Rapor */}
        <div className="bg-[#0b5ed7] text-white rounded-md overflow-hidden flex flex-col">
          <div className="p-4 flex items-start justify-between gap-3 flex-1">
            <div className="min-w-0">
              <p className="text-xl font-bold leading-snug">
                {activeClass.isLockedByAdmin ? 'Terkunci Siap Cetak' : 'Masa Input Aktif'}
              </p>
              <p className="text-xs font-semibold mt-2">Otorisasi Kunci Admin</p>
              <p className="text-[11px] text-blue-100 mt-0.5 truncate">
                Wali Kelas: {activeClass.waliKelasNama}
              </p>
            </div>
            {activeClass.isLockedByAdmin ? (
              <Lock className="w-10 h-10 text-white/25 shrink-0" />
            ) : (
              <ShieldCheck className="w-10 h-10 text-white/25 shrink-0" />
            )}
          </div>
          <button
            type="button"
            onClick={() => onOpenPrintRapor(selectedClassId)}
            className="w-full px-4 py-2 bg-black/15 hover:bg-black/25 text-[11px] font-semibold flex items-center justify-between transition-colors cursor-pointer"
          >
            <span>Pratinjau &amp; Cetak Rapor</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Classic e-Rapor Kemendikdasmen Toolbar Card */}
      <section className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 border-t-2 border-t-[#0b5ed7] rounded-md px-4 py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap">
              Rombel Binaan:
            </label>
            <select
              value={selectedClassId}
              onChange={(e) => setSelectedClassId(e.target.value)}
              className="px-3 py-1.5 text-xs font-semibold border border-slate-300 dark:border-slate-600 rounded bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0b5ed7]"
            >
              {nonPaudClasses.map((c) => (
                <option key={c.id} value={c.id}>
                  Kelas {c.nama} ({c.jenjang} · {c.fase})
                </option>
              ))}
            </select>
          </div>
          {onNavigate && (
            <div className="hidden xl:flex items-center gap-2 pl-2 border-l border-slate-200 dark:border-slate-700">
              <button
                type="button"
                onClick={() => onNavigate('wali-ekskul-p5')}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:text-[#0b5ed7] dark:hover:text-blue-400 transition-colors whitespace-nowrap cursor-pointer"
              >
                <Award className="w-3.5 h-3.5" />
                Ekskul &amp; P5
              </button>
              <button
                type="button"
                onClick={() => onNavigate('wali-absensi')}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:text-[#0b5ed7] dark:hover:text-blue-400 transition-colors whitespace-nowrap cursor-pointer"
              >
                <CalendarCheck2 className="w-3.5 h-3.5" />
                Absensi &amp; Catatan
              </button>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={isRefreshing || !onlineStatus.isOnline}
            onClick={async () => {
              setIsRefreshing(true);
              try {
                await refreshFromCloud();
              } finally {
                setIsRefreshing(false);
              }
            }}
            title="Tarik ulang nilai terbaru dari server cloud"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 hover:border-[#0b5ed7] disabled:opacity-50 rounded whitespace-nowrap cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
            {isRefreshing ? 'Memuat...' : 'Segarkan Nilai'}
          </button>

          <button
            type="button"
            onClick={() => onOpenLeger(selectedClassId)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 hover:border-[#0b5ed7] rounded whitespace-nowrap cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Leger Kelas
          </button>

          <button
            type="button"
            onClick={() => onOpenPrintRapor(selectedClassId)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 hover:border-[#0b5ed7] rounded whitespace-nowrap cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            Pratinjau Rapor
          </button>

          <button
            type="button"
            disabled={activeClass.isLockedByAdmin}
            onClick={() => sendClassFinalToAdmin(selectedClassId)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#0b5ed7] hover:bg-[#084298] disabled:opacity-50 rounded transition-colors whitespace-nowrap cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            {!onlineStatus.isOnline
              ? 'Antrekan Kirim Final (Offline)'
              : activeClass.isFinalSentToAdmin
              ? 'Kirim Ulang Final ke Admin'
              : 'Kirim Final ke Admin'}
          </button>
        </div>
      </section>

      {/* Subject Teacher Sync Status Matrix */}
      <section className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 border-t-2 border-t-[#0b5ed7] rounded-md overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/40 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-800 dark:text-slate-100">
              Matriks Kelengkapan Nilai Siswa — Kelas {activeClass.nama}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Angka biru = sudah disinkronkan Guru Mapel · Angka kuning (Draft) = sudah diisi tetapi belum dikirim ke Wali Kelas.
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
            {classStudents.length} Siswa · {classSubjects.length} Mapel
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-700 bg-slate-100/80 dark:bg-slate-900/60 text-slate-700 dark:text-slate-300">
                <th className="py-2.5 px-3 font-semibold w-10 text-center">No</th>
                <th className="py-2.5 px-3 font-semibold min-w-[180px]">Nama Peserta Didik</th>
                {classSubjects.map((s) => (
                  <th
                    key={s.id}
                    className="py-2.5 px-2 font-semibold text-center font-mono min-w-[66px]"
                    title={s.nama}
                  >
                    {s.kode}
                  </th>
                ))}
                <th className="py-2.5 px-3 font-semibold text-right w-24">Lengkap</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-700/70">
              {classStudents.length === 0 ? (
                <tr>
                  <td
                    colSpan={classSubjects.length + 3}
                    className="py-10 text-center text-xs text-slate-500 dark:text-slate-400"
                  >
                    Belum ada peserta didik terdaftar pada Kelas {activeClass.nama}.
                  </td>
                </tr>
              ) : (
                classStudents.map((stu, idx) => {
                  let doneCount = 0;
                  return (
                    <tr
                      key={stu.id}
                      className="hover:bg-[#e7f1ff]/40 dark:hover:bg-slate-800/40"
                    >
                      <td className="py-2.5 px-3 text-center font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        {idx + 1}
                      </td>
                      <td className="py-2.5 px-3">
                        <p className="font-semibold text-slate-900 dark:text-slate-100">
                          {stu.nama}
                        </p>
                        <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                          {stu.nisn}
                        </p>
                      </td>
                      {classSubjects.map((s) => {
                        const g = state.grades.find(
                          (item) =>
                            item.studentId === stu.id &&
                            item.subjectId === s.id &&
                            item.classId === selectedClassId
                        );
                        const isSynced = Boolean(g && g.syncedToWali);
                        const hasDraftScore = Boolean(
                          g && !g.syncedToWali && Object.keys(g.tpScores ?? {}).length > 0
                        );
                        if (isSynced) doneCount++;
                        return (
                          <td
                            key={s.id}
                            className="py-2.5 px-2 text-center font-mono tabular-nums"
                          >
                            {isSynced ? (
                              <span className="font-semibold text-[#0b5ed7] dark:text-blue-400">
                                {g!.nilaiAkhir}
                              </span>
                            ) : hasDraftScore ? (
                              <span
                                className="text-amber-700 dark:text-amber-400 text-[11px] font-medium"
                                title="Nilai sudah diinput Guru Mapel, menunggu Guru menekan tombol Kirim / Sinkron ke Wali Kelas"
                              >
                                {g!.nilaiAkhir} (Draft)
                              </span>
                            ) : (
                              <span className="text-slate-400 dark:text-slate-500 text-[11px]">
                                Belum
                              </span>
                            )}
                          </td>
                        );
                      })}
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                        <span
                          className={
                            doneCount === classSubjects.length
                              ? 'font-semibold text-emerald-700 dark:text-emerald-400'
                              : 'font-semibold text-amber-700 dark:text-amber-400'
                          }
                        >
                          {doneCount}/{classSubjects.length}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
