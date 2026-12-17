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
} from 'lucide-react';
import { ERaporStore, getAccessibleClassesForUser } from '../../store/useERaporStore';

interface WaliMonitoringPanelProps {
  store: ERaporStore;
  onOpenLeger: (classId: string) => void;
  onOpenPrintRapor: (classId: string) => void;
}

export function WaliMonitoringPanel({
  store,
  onOpenLeger,
  onOpenPrintRapor,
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
      <div className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg p-10 text-center space-y-2">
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
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#0d47a1] dark:text-blue-400">
            Modul Wali Kelas · {activeClass.waliKelasNama}
          </p>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100 tracking-tight mt-1">
            Monitoring Kelengkapan Nilai & Pengiriman Final
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Pantau status sinkronisasi nilai dari seluruh Guru Mata Pelajaran sebelum mengirimkan rekap final kelas ke Admin Sekolah.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedClassId}
            onChange={(e) => setSelectedClassId(e.target.value)}
            className="px-3 py-2 text-xs font-semibold border border-slate-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0d47a1]"
          >
            {nonPaudClasses.map((c) => (
              <option key={c.id} value={c.id}>
                Kelas {c.nama} ({c.jenjang})
              </option>
            ))}
          </select>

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
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-[#1e293b] border border-slate-300 dark:border-slate-600 hover:border-[#0d47a1] dark:hover:border-blue-400 disabled:opacity-50 rounded-md whitespace-nowrap cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
            {isRefreshing ? 'Memuat...' : 'Segarkan Nilai'}
          </button>

          <button
            type="button"
            onClick={() => onOpenLeger(selectedClassId)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-[#1e293b] border border-slate-300 dark:border-slate-600 hover:border-[#0d47a1] dark:hover:border-blue-400 rounded-md whitespace-nowrap cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Leger Kelas
          </button>

          <button
            type="button"
            onClick={() => onOpenPrintRapor(selectedClassId)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-[#1e293b] border border-slate-300 dark:border-slate-600 hover:border-[#0d47a1] dark:hover:border-blue-400 rounded-md whitespace-nowrap cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            Pratinjau Rapor
          </button>

          <button
            type="button"
            disabled={activeClass.isLockedByAdmin}
            onClick={() => sendClassFinalToAdmin(selectedClassId)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0d47a1] hover:bg-[#09367c] disabled:opacity-50 rounded-md transition-colors whitespace-nowrap cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            {!onlineStatus.isOnline
              ? 'Antrekan Kirim Final (Offline)'
              : activeClass.isFinalSentToAdmin
              ? 'Kirim Ulang Final ke Admin'
              : 'Kirim Final ke Admin'}
          </button>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Progres Nilai Masuk</p>
          <p className="text-xl font-bold font-mono tabular-nums text-[#0d47a1] dark:text-blue-400 mt-1">
            {completionPct}%
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono tabular-nums">
            {syncedCells} dari {totalCells} entri mapel
          </p>
        </div>
        <div className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Jumlah Peserta Didik</p>
          <p className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-1">
            {classStudents.length} Siswa
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {classSubjects.length} Mata Pelajaran terdaftar
          </p>
        </div>
        <div className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Status Kirim Final Admin</p>
          <p className="text-sm font-semibold mt-2">
            {pendingFinalQueue ? (
              <span className="inline-flex items-center gap-1.5 text-amber-700 dark:text-amber-400">
                <Clock className="w-4 h-4 shrink-0" />
                Menunggu Koneksi (Antrean Kirim ·{' '}
                {new Date(pendingFinalQueue.queuedAt).toLocaleTimeString('id-ID', {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
                )
              </span>
            ) : activeClass.isFinalSentToAdmin ? (
              <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 className="w-4 h-4" />
                Sudah Dikirim ke Admin
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-amber-700 dark:text-amber-400">
                <Clock className="w-4 h-4" />
                Belum Dikirim Final
              </span>
            )}
          </p>
        </div>
        <div className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Otorisasi Kunci Admin</p>
          <p className="text-sm font-semibold mt-2">
            {activeClass.isLockedByAdmin ? (
              <span className="inline-flex items-center gap-1.5 text-red-700 dark:text-red-400">
                <Lock className="w-4 h-4" />
                Terkunci Siap Cetak
              </span>
            ) : (
              <span className="text-slate-700 dark:text-slate-300">Terbuka (Masa Input)</span>
            )}
          </p>
        </div>
      </div>

      {/* Subject Teacher Sync Status */}
      <section className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Matriks Kelengkapan Nilai Siswa — Kelas {activeClass.nama}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Angka biru menandakan nilai sudah disinkronkan Guru Mapel. Angka kuning (Draft) berarti nilai sudah diisi guru tetapi belum diklik "Kirim ke Wali Kelas".
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300">
                <th className="py-3 px-3 font-semibold w-10 text-center">No</th>
                <th className="py-3 px-3 font-semibold min-w-[180px]">Nama Peserta Didik</th>
                {classSubjects.map((s) => (
                  <th
                    key={s.id}
                    className="py-3 px-2 font-semibold text-center font-mono min-w-[66px]"
                    title={s.nama}
                  >
                    {s.kode}
                  </th>
                ))}
                <th className="py-3 px-3 font-semibold text-right w-24">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-700/70">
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
                  <tr key={stu.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-2.5 px-3 text-center font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      {idx + 1}
                    </td>
                    <td className="py-2.5 px-3">
                      <p className="font-medium text-slate-900 dark:text-slate-100">{stu.nama}</p>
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
                      const hasDraftScore =
                        Boolean(g && !g.syncedToWali && Object.keys(g.tpScores ?? {}).length > 0);
                      if (isSynced) doneCount++;
                      return (
                        <td key={s.id} className="py-2.5 px-2 text-center font-mono tabular-nums">
                          {isSynced ? (
                            <span className="font-semibold text-[#0d47a1] dark:text-blue-400">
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
