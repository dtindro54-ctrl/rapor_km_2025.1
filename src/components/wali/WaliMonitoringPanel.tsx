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
  Award,
  CalendarCheck2,
  ShieldCheck,
  BookOpen,
  XCircle,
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

  const isSmk = state.school.jenjang === 'SMK';
  const bannerTone = isSmk
    ? 'bg-[#143a6b] dark:bg-[#13325b]'
    : 'bg-[#6c8299] dark:bg-[#243a4f]';

  const hasWaliRecords = useMemo(() => {
    const studentIds = new Set(classStudents.map((s) => s.id));
    return state.waliRecords.some((r) => studentIds.has(r.studentId));
  }, [state.waliRecords, classStudents]);

  if (!activeClass) {
    return (
      <div className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded overflow-hidden shadow-2xs">
        <div className={`${bannerTone} text-white px-4 py-2.5`}>
          <h2 className="text-xs font-bold uppercase tracking-wide">Dashboard Wali Kelas</h2>
        </div>
        <div className="p-10 text-center space-y-2">
          <ClipboardCheck className="w-9 h-9 text-slate-400 mx-auto" />
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Belum Ada Rombel untuk Monitoring Wali Kelas
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
            {state.school.jenjang === 'PAUD'
              ? 'Satuan pendidikan jenjang PAUD menggunakan menu "Rapor Narasi PAUD" untuk penilaian perkembangan anak.'
              : 'Hubungi Admin Sekolah untuk mengunggah data peserta didik dan menugaskan rombel binaan Anda.'}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* ROW 1: Official e-Rapor 2025.1 Welcome Banner (SMA Gambar 180 / SMK Gambar 290) */}
      <div
        className={`${bannerTone} text-white rounded px-5 py-4 flex flex-col md:flex-row md:items-center justify-between gap-3 shadow-xs`}
      >
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-10 h-10 rounded-full bg-white/15 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-6 h-6 text-white" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-bold leading-snug">
              Selamat Datang di Halaman Wali Kelas, Aplikasi e-Rapor {state.school.jenjang}
            </h2>
            <p className="text-xs text-white/90 mt-0.5 leading-relaxed">
              Anda sedang Login Sebagai Wali Kelas{' '}
              <span className="font-semibold">{activeClass.nama}</span> pada{' '}
              <span className="font-semibold">{state.school.namaSekolah}</span>, Semester{' '}
              <span className="font-mono">
                {state.school.tahunAjaran} {state.school.semester}
              </span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <label className="text-xs font-semibold text-white/90 whitespace-nowrap">
            Rombel:
          </label>
          <select
            value={selectedClassId}
            onChange={(e) => setSelectedClassId(e.target.value)}
            className="px-3 py-1.5 text-xs font-semibold border border-white/25 rounded bg-[#3b434c] text-white focus:outline-none focus:border-white cursor-pointer"
          >
            {nonPaudClasses.map((c) => (
              <option key={c.id} value={c.id}>
                Kelas {c.nama} ({c.jenjang} · {c.fase})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* ROW 2: REKAP DATA KELAS (Official Vibrant Colored Cards) + AKSI CEPAT WALI KELAS */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Left 8 Cols: REKAP DATA ROMBEL */}
        <section className="lg:col-span-8 bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded overflow-hidden shadow-2xs flex flex-col">
          <div
            className={`${bannerTone} text-white px-4 py-2.5 flex items-center justify-between gap-2`}
          >
            <h3 className="text-xs font-bold uppercase tracking-wide">
              Rekap Data Kelas {activeClass.nama}
            </h3>
            <span className="text-[11px] text-white/85 truncate">
              Wali Kelas: {activeClass.waliKelasNama}
            </span>
          </div>

          <div className="p-4 grid grid-cols-2 sm:grid-cols-3 gap-3.5 flex-1">
            {/* Tile 1: Siswa (Purple) */}
            <button
              type="button"
              onClick={() => onNavigate?.('wali-absensi')}
              className="bg-[#7c3aed] hover:bg-[#6d28d9] text-white rounded p-3.5 text-left flex items-center justify-between gap-2 shadow-2xs transition-colors cursor-pointer"
            >
              <div className="min-w-0">
                <p className="text-xs font-semibold text-white/95 truncate">Siswa Binaan</p>
                <p className="text-2xl font-bold font-mono tabular-nums mt-1 leading-none">
                  {classStudents.length}
                </p>
              </div>
              <div className="w-9 h-9 rounded-full bg-white/15 flex items-center justify-center shrink-0">
                <Users className="w-5 h-5 text-white" />
              </div>
            </button>

            {/* Tile 2: Progres Nilai (Emerald) */}
            <button
              type="button"
              onClick={() => onOpenLeger(selectedClassId)}
              className="bg-[#19b86b] hover:bg-[#159e5c] text-white rounded p-3.5 text-left flex items-center justify-between gap-2 shadow-2xs transition-colors cursor-pointer"
            >
              <div className="min-w-0">
                <p className="text-xs font-semibold text-white/95 truncate">Nilai Masuk</p>
                <p className="text-2xl font-bold font-mono tabular-nums mt-1 leading-none">
                  {completionPct}%
                </p>
              </div>
              <div className="w-9 h-9 rounded-full bg-white/15 flex items-center justify-center shrink-0">
                <ClipboardCheck className="w-5 h-5 text-white" />
              </div>
            </button>

            {/* Tile 3: Mata Pelajaran (Coral Red) */}
            <button
              type="button"
              onClick={() => onOpenLeger(selectedClassId)}
              className="bg-[#ef4444] hover:bg-[#dc2626] text-white rounded p-3.5 text-left flex items-center justify-between gap-2 shadow-2xs transition-colors cursor-pointer"
            >
              <div className="min-w-0">
                <p className="text-xs font-semibold text-white/95 truncate">Mapel Kelas</p>
                <p className="text-2xl font-bold font-mono tabular-nums mt-1 leading-none">
                  {classSubjects.length}
                </p>
              </div>
              <div className="w-9 h-9 rounded-full bg-white/15 flex items-center justify-center shrink-0">
                <BookOpen className="w-5 h-5 text-white" />
              </div>
            </button>

            {/* Tile 4: Entri Terkirim (Royal Blue) */}
            <div className="bg-[#3b69c8] text-white rounded p-3.5 text-left flex items-center justify-between gap-2 shadow-2xs">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-white/95 truncate">Entri Terkirim</p>
                <p className="text-lg font-bold font-mono tabular-nums mt-1 leading-none">
                  {syncedCells}/{totalCells}
                </p>
              </div>
              <div className="w-9 h-9 rounded-full bg-white/15 flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-5 h-5 text-white" />
              </div>
            </div>

            {/* Tile 5: Kirim Final Admin (Warm Orange) */}
            <button
              type="button"
              onClick={() => onNavigate?.('wali-ekskul-p5')}
              className="bg-[#f39c12] hover:bg-[#d9880b] text-white rounded p-3.5 text-left flex items-center justify-between gap-2 shadow-2xs transition-colors cursor-pointer"
            >
              <div className="min-w-0">
                <p className="text-xs font-semibold text-white/95 truncate">Kirim Final</p>
                <p className="text-sm font-bold mt-1 leading-snug truncate">
                  {pendingFinalQueue
                    ? 'Antrean Offline'
                    : activeClass.isFinalSentToAdmin
                    ? 'Sudah Dikirim'
                    : 'Belum Dikirim'}
                </p>
              </div>
              <div className="w-9 h-9 rounded-full bg-white/15 flex items-center justify-center shrink-0">
                <Clock className="w-5 h-5 text-white" />
              </div>
            </button>

            {/* Tile 6: Kunci Admin (Steel Blue-Gray) */}
            <div className="bg-[#6c8299] text-white rounded p-3.5 text-left flex items-center justify-between gap-2 shadow-2xs">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-white/95 truncate">Status Kunci</p>
                <p className="text-sm font-bold mt-1 leading-snug truncate">
                  {activeClass.isLockedByAdmin ? 'Terkunci' : 'Masa Input'}
                </p>
              </div>
              <div className="w-9 h-9 rounded-full bg-white/15 flex items-center justify-center shrink-0">
                {activeClass.isLockedByAdmin ? (
                  <Lock className="w-5 h-5 text-white" />
                ) : (
                  <ShieldCheck className="w-5 h-5 text-white" />
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Right 4 Cols: AKSI CEPAT WALI KELAS (Red & Dark Navy Official Cards) */}
        <section className="lg:col-span-4 bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded overflow-hidden shadow-2xs flex flex-col">
          <div className={`${bannerTone} text-white px-4 py-2.5`}>
            <h3 className="text-xs font-bold uppercase tracking-wide">Aksi Cepat Wali Kelas</h3>
          </div>

          <div className="p-4 space-y-3 flex-1 flex flex-col justify-between">
            <div className="space-y-3">
              {/* Official Red-Coral Card: Pratinjau & Cetak Rapor */}
              <button
                type="button"
                onClick={() => onOpenPrintRapor(selectedClassId)}
                className="w-full bg-[#f44353] hover:bg-[#df3645] text-white rounded px-4 py-3.5 flex items-center justify-between gap-3 transition-colors shadow-2xs cursor-pointer"
              >
                <div className="text-left min-w-0">
                  <p className="text-xs font-bold leading-snug">Pratinjau &amp; Cetak Rapor</p>
                  <p className="text-[11px] text-white/90 mt-0.5 truncate">
                    Rapor Resmi Kelas {activeClass.nama}
                  </p>
                </div>
                <div className="w-8 h-8 rounded bg-white/20 flex items-center justify-center shrink-0">
                  <Printer className="w-4 h-4 text-white" />
                </div>
              </button>

              {/* Official Dark Navy Card: Kirim Final ke Admin */}
              <button
                type="button"
                disabled={activeClass.isLockedByAdmin}
                onClick={() => sendClassFinalToAdmin(selectedClassId)}
                className="w-full bg-[#22364a] hover:bg-[#182838] disabled:opacity-55 text-white rounded px-4 py-3.5 flex items-center justify-between gap-3 transition-colors shadow-2xs cursor-pointer"
              >
                <div className="text-left min-w-0">
                  <p className="text-xs font-bold leading-snug">
                    {!onlineStatus.isOnline
                      ? 'Antrekan Kirim Final (Offline)'
                      : activeClass.isFinalSentToAdmin
                      ? 'Kirim Ulang Final ke Admin'
                      : 'Kirim Final ke Admin'}
                  </p>
                  <p className="text-[11px] text-slate-300 mt-0.5 truncate">
                    {pendingFinalQueue
                      ? `Antrean (${new Date(pendingFinalQueue.queuedAt).toLocaleTimeString('id-ID', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })})`
                      : activeClass.isLockedByAdmin
                      ? 'Kelas sudah dikunci Admin'
                      : 'Kirim rekap final untuk verifikasi'}
                  </p>
                </div>
                <div className="w-8 h-8 rounded bg-white/15 flex items-center justify-center shrink-0">
                  <Send className="w-4 h-4 text-white" />
                </div>
              </button>
            </div>

            {/* Secondary Shortcut Buttons */}
            <div className="grid grid-cols-2 gap-2 pt-1 border-t border-slate-100 dark:border-slate-700/80">
              <button
                type="button"
                onClick={() => onNavigate?.('wali-ekskul-p5')}
                className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 text-[11px] font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded transition-colors cursor-pointer"
              >
                <Award className="w-3.5 h-3.5 text-[#5c7a99]" />
                <span>Ekskul &amp; P5</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate?.('wali-absensi')}
                className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 text-[11px] font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded transition-colors cursor-pointer"
              >
                <CalendarCheck2 className="w-3.5 h-3.5 text-[#5c7a99]" />
                <span>Absensi &amp; Catatan</span>
              </button>
            </div>
          </div>
        </section>
      </div>

      {/* ROW 3: STATUS KERJA WALI KELAS + Matriks Kelengkapan Nilai Siswa (Gambar 290-291) */}
      <section className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded overflow-hidden shadow-2xs">
        <div
          className={`${bannerTone} text-white px-4 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2`}
        >
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wide">
              Status Kerja &amp; Matriks Kelengkapan Nilai — Kelas {activeClass.nama}
            </h3>
            <p className="text-[11px] text-white/85 mt-0.5">
              {classStudents.length} Siswa · {classSubjects.length} Mata Pelajaran · Angka hijau =
              sudah disinkronkan Guru Mapel · Angka oranye = Draft
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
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
              title="Tarik ulang nilai terbaru dari server"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-white bg-white/15 hover:bg-white/25 disabled:opacity-50 rounded whitespace-nowrap cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
              <span>{isRefreshing ? 'Memuat...' : 'Segarkan Nilai'}</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenLeger(selectedClassId)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-white bg-[#22364a] hover:bg-[#182838] rounded whitespace-nowrap cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Leger Kelas</span>
            </button>
          </div>
        </div>

        {/* Official 2025.1 Status Kerja Wali Kelas Checklist Strip */}
        <div className="px-4 py-3 bg-slate-50/80 dark:bg-slate-900/40 border-b border-slate-200 dark:border-slate-700 grid grid-cols-1 md:grid-cols-3 gap-2.5 text-xs">
          {[
            {
              label: 'Kelengkapan Nilai Mata Pelajaran',
              done: completionPct === 100 && totalCells > 0,
              pct: completionPct,
            },
            {
              label: 'Input Kehadiran, Ekskul & Catatan Wali',
              done: hasWaliRecords,
              pct: hasWaliRecords ? 100 : 0,
            },
            {
              label: 'Kirim Rekap Final Kelas ke Admin',
              done: Boolean(activeClass.isFinalSentToAdmin),
              pct: activeClass.isFinalSentToAdmin ? 100 : 0,
            },
          ].map((item) => (
            <div
              key={item.label}
              className="flex items-center justify-between gap-2 bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded px-3 py-2"
            >
              <span className="font-medium text-slate-700 dark:text-slate-200 truncate">
                {item.label}
              </span>
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold shrink-0 ${
                  item.done
                    ? 'bg-[#19b86b] text-white'
                    : 'bg-[#dc3545] text-white'
                }`}
              >
                {item.done ? (
                  <CheckCircle2 className="w-3 h-3" />
                ) : (
                  <XCircle className="w-3 h-3" />
                )}
                {item.pct.toFixed(0)}%
              </span>
            </div>
          ))}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300">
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
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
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
                              <span className="font-semibold text-[#19b86b] dark:text-emerald-400">
                                {g!.nilaiAkhir}
                              </span>
                            ) : hasDraftScore ? (
                              <span
                                className="text-[#d97706] dark:text-amber-400 text-[11px] font-medium"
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
                              ? 'inline-block px-2 py-0.5 rounded bg-[#19b86b] text-white text-[11px] font-semibold'
                              : 'inline-block px-2 py-0.5 rounded bg-[#f39c12] text-white text-[11px] font-semibold'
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
