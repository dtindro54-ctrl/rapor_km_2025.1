import { useEffect, useMemo, useState } from 'react';
import {
  CalendarDays,
  CheckCheck,
  Download,
  Lock,
  RefreshCw,
  ClipboardList,
  BarChart3,
  ArrowRight,
} from 'lucide-react';
import {
  computeStudentAttendanceTotals,
  ERaporStore,
  getAccessibleClassesForUser,
} from '../../store/useERaporStore';
import { AttendanceStatus } from '../../types/erapor';
import { RombelFilterBar } from '../common/RombelFilterBar';
import { downloadCSV, formatTanggalIndonesia } from '../../utils/raporUtils';

interface AbsensiHarianModuleProps {
  store: ERaporStore;
  onNavigate?: (tabId: string) => void;
}

type SubTab = 'harian' | 'rekap';

function getTodayLocalISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

const STATUS_OPTIONS: {
  code: AttendanceStatus;
  label: string;
  activeClass: string;
  inactiveClass: string;
}[] = [
  {
    code: 'H',
    label: 'Hadir',
    activeClass:
      'bg-emerald-600 text-white border-emerald-600 dark:bg-emerald-600 dark:border-emerald-500',
    inactiveClass:
      'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-300 dark:border-slate-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 hover:border-emerald-400',
  },
  {
    code: 'S',
    label: 'Sakit',
    activeClass:
      'bg-amber-600 text-white border-amber-600 dark:bg-amber-600 dark:border-amber-500',
    inactiveClass:
      'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-300 dark:border-slate-600 hover:bg-amber-50 dark:hover:bg-amber-950/40 hover:border-amber-400',
  },
  {
    code: 'I',
    label: 'Izin',
    activeClass:
      'bg-blue-600 text-white border-blue-600 dark:bg-blue-600 dark:border-blue-500',
    inactiveClass:
      'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-300 dark:border-slate-600 hover:bg-blue-50 dark:hover:bg-blue-950/40 hover:border-blue-400',
  },
  {
    code: 'A',
    label: 'Alpa',
    activeClass:
      'bg-red-600 text-white border-red-600 dark:bg-red-600 dark:border-red-500',
    inactiveClass:
      'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-300 dark:border-slate-600 hover:bg-red-50 dark:hover:bg-red-950/40 hover:border-red-400',
  },
];

export function AbsensiHarianModule({ store, onNavigate }: AbsensiHarianModuleProps) {
  const {
    state,
    currentUser,
    activeSessionRole,
    upsertDailyAttendanceEntry,
    markAllPresentForDate,
    syncAttendanceRecapToRapor,
    pushToast,
  } = store;

  const accessibleClasses = useMemo(
    () =>
      getAccessibleClassesForUser(currentUser, state, {
        activeSessionRole,
      }),
    [currentUser, state, activeSessionRole]
  );

  const defaultClassId =
    currentUser?.waliKelasId && accessibleClasses.some((c) => c.id === currentUser.waliKelasId)
      ? currentUser.waliKelasId
      : accessibleClasses[0]?.id ?? '';

  const [tingkatFilter, setTingkatFilter] = useState<string>('ALL');
  const [kelompokFilter, setKelompokFilter] = useState<string>('ALL');
  const [selectedClassId, setSelectedClassId] = useState<string>(defaultClassId);

  useEffect(() => {
    if (!accessibleClasses.some((c) => c.id === selectedClassId)) {
      setSelectedClassId(defaultClassId);
    }
  }, [accessibleClasses, selectedClassId, defaultClassId]);

  const [selectedDate, setSelectedDate] = useState<string>(() => getTodayLocalISO());
  const [subTab, setSubTab] = useState<SubTab>('harian');

  const activeClass = accessibleClasses.find((c) => c.id === selectedClassId);
  const isLocked = activeClass?.isLockedByAdmin ?? false;
  const isPaud = activeClass?.jenjang === 'PAUD';

  const classStudents = useMemo(
    () => state.students.filter((s) => s.classId === selectedClassId),
    [state.students, selectedClassId]
  );

  // All recorded sheets for this class sorted newest first
  const classSheets = useMemo(
    () =>
      state.dailyAttendances
        .filter((s) => s.classId === selectedClassId)
        .sort((a, b) => b.tanggal.localeCompare(a.tanggal)),
    [state.dailyAttendances, selectedClassId]
  );

  const activeSheet = useMemo(
    () => classSheets.find((s) => s.tanggal === selectedDate),
    [classSheets, selectedDate]
  );

  // Daily stats for selectedDate
  const dailyStats = useMemo(() => {
    let hadir = 0;
    let sakit = 0;
    let izin = 0;
    let alpa = 0;
    let belumDiisi = 0;

    for (const stu of classStudents) {
      const entry = activeSheet?.entries[stu.id];
      if (!entry) {
        belumDiisi++;
      } else if (entry.status === 'H') {
        hadir++;
      } else if (entry.status === 'S') {
        sakit++;
      } else if (entry.status === 'I') {
        izin++;
      } else if (entry.status === 'A') {
        alpa++;
      }
    }

    return {
      total: classStudents.length,
      hadir,
      sakit,
      izin,
      alpa,
      belumDiisi,
    };
  }, [classStudents, activeSheet]);

  // Semester summary rows for all students in activeClass
  const semesterRows = useMemo(() => {
    return classStudents.map((stu) => {
      const summary = computeStudentAttendanceTotals(
        state.dailyAttendances,
        selectedClassId,
        stu.id
      );

      let raporSakit = 0;
      let raporIzin = 0;
      let raporAlpa = 0;
      let isManualOverride = false;

      if (isPaud) {
        const paudRec = state.paudRecords.find((p) => p.studentId === stu.id);
        raporSakit = paudRec?.sakit ?? 0;
        raporIzin = paudRec?.izin ?? 0;
        raporAlpa = paudRec?.alpa ?? 0;
      } else {
        const waliRec = state.waliRecords.find((r) => r.studentId === stu.id);
        raporSakit = waliRec?.sakit ?? 0;
        raporIzin = waliRec?.izin ?? 0;
        raporAlpa = waliRec?.alpa ?? 0;
        isManualOverride = Boolean(waliRec?.attendanceManualOverride);
      }

      const differsFromRapor =
        raporSakit !== summary.sakit ||
        raporIzin !== summary.izin ||
        raporAlpa !== summary.alpa;

      return {
        student: stu,
        summary,
        raporSakit,
        raporIzin,
        raporAlpa,
        isManualOverride,
        differsFromRapor,
      };
    });
  }, [
    classStudents,
    state.dailyAttendances,
    state.waliRecords,
    state.paudRecords,
    selectedClassId,
    isPaud,
  ]);

  const semesterTotals = useMemo(() => {
    const totalHariEfektif = classSheets.length;
    const sumSakit = semesterRows.reduce((acc, r) => acc + r.summary.sakit, 0);
    const sumIzin = semesterRows.reduce((acc, r) => acc + r.summary.izin, 0);
    const sumAlpa = semesterRows.reduce((acc, r) => acc + r.summary.alpa, 0);
    const studentsWithData = semesterRows.filter((r) => r.summary.totalHari > 0);
    const avgPersentase =
      studentsWithData.length > 0
        ? Math.round(
            (studentsWithData.reduce((acc, r) => acc + r.summary.persentase, 0) /
              studentsWithData.length) *
              10
          ) / 10
        : 0;
    const manualCount = semesterRows.filter(
      (r) => r.isManualOverride || r.differsFromRapor
    ).length;

    return {
      totalHariEfektif,
      sumSakit,
      sumIzin,
      sumAlpa,
      avgPersentase,
      manualCount,
    };
  }, [classSheets.length, semesterRows]);

  const handleExportRecapCSV = () => {
    if (!activeClass) return;
    const headers = [
      'No',
      'NISN',
      'NIS',
      'Nama Peserta Didik',
      'L/P',
      'Rombel',
      'Hadir (H)',
      'Sakit (S)',
      'Izin (I)',
      'Alpa (A)',
      'Total Hari Tercatat',
      'Persentase Kehadiran (%)',
      'Sakit di Rapor',
      'Izin di Rapor',
      'Alpa di Rapor',
    ];

    const rows = semesterRows.map((row, idx) => [
      idx + 1,
      row.student.nisn,
      row.student.nis,
      row.student.nama,
      row.student.jenisKelamin,
      activeClass.nama,
      row.summary.hadir,
      row.summary.sakit,
      row.summary.izin,
      row.summary.alpa,
      row.summary.totalHari,
      row.summary.persentase,
      row.raporSakit,
      row.raporIzin,
      row.raporAlpa,
    ]);

    const safeName = activeClass.nama.replace(/[^a-zA-Z0-9_-]/g, '_');
    downloadCSV(
      `Rekap_Kehadiran_Semester_${safeName}_${state.school.semester}.csv`,
      headers,
      rows
    );
    pushToast(
      'success',
      `Rekap kehadiran Kelas ${activeClass.nama} diekspor`,
      'File CSV siap dibuka di Microsoft Excel atau Google Sheets.'
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#0d47a1] dark:text-blue-400">
            Absensi Harian & Rekap Kehadiran · Semester {state.school.semester} (
            {state.school.tahunAjaran})
          </p>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100 tracking-tight mt-1">
            Absensi Harian Siswa & Rekap Semester
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Catat kehadiran harian per rombel dengan 1 klik. Total Sakit, Izin, dan Alpa otomatis tersinkron ke halaman Wali Kelas dan Cetak Rapor Final.
          </p>
        </div>

        {/* Sub-tab Switcher */}
        <div className="inline-flex items-center bg-slate-200/75 dark:bg-slate-800 p-1 rounded-lg border border-slate-200 dark:border-slate-700 self-start lg:self-auto">
          <button
            type="button"
            onClick={() => setSubTab('harian')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              subTab === 'harian'
                ? 'bg-[#0d47a1] text-white'
                : 'text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700'
            }`}
          >
            <ClipboardList className="w-3.5 h-3.5" />
            Input Absensi Harian
          </button>
          <button
            type="button"
            onClick={() => setSubTab('rekap')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              subTab === 'rekap'
                ? 'bg-[#0d47a1] text-white'
                : 'text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5" />
            Rekap Kehadiran Semester ({classSheets.length} Hari)
          </button>
        </div>
      </div>

      {/* Cascading Rombel Filter */}
      <section className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg p-4 space-y-3">
        <RombelFilterBar
          classes={accessibleClasses}
          tingkatFilter={tingkatFilter}
          kelompokFilter={kelompokFilter}
          selectedClassId={selectedClassId}
          onTingkatChange={setTingkatFilter}
          onKelompokChange={setKelompokFilter}
          onClassChange={setSelectedClassId}
          compact
        />
        {activeClass && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-slate-100 dark:border-slate-700/70 text-xs text-slate-600 dark:text-slate-400">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                Rombel {activeClass.nama}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {activeClass.jenjang} ({activeClass.fase})
              </span>
              {activeClass.konsentrasiKeahlian && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{activeClass.konsentrasiKeahlian}</span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span>Wali Kelas: {activeClass.waliKelasNama}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{classStudents.length} Siswa</span>
            </div>

            {onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate(isPaud ? 'paud-narasi' : 'wali-absensi')}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#0d47a1] dark:text-blue-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isPaud ? 'Buka Rapor Narasi PAUD' : 'Lihat Koreksi Manual di Absensi & Kenaikan'}
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}
      </section>

      {isLocked && (
        <div className="bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/70 rounded-lg px-4 py-3 flex items-center gap-2 text-xs text-red-800 dark:text-red-300">
          <Lock className="w-4 h-4 shrink-0" />
          Nilai dan data rapor rombel ini sedang dikunci oleh Admin Sekolah. Input absensi dan sinkronisasi rapor dinonaktifkan sementara.
        </div>
      )}

      {/* TAB 1: INPUT ABSENSI HARIAN */}
      {subTab === 'harian' && (
        <div className="space-y-4">
          {/* Date Selector & 1-Click Action Bar */}
          <section className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg p-4 space-y-4">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div className="flex flex-wrap items-end gap-3">
                <div>
                  <label
                    htmlFor="attendance-date-picker"
                    className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1"
                  >
                    Tanggal Presensi Harian
                  </label>
                  <div className="flex items-center gap-2">
                    <div className="relative">
                      <CalendarDays className="w-4 h-4 text-slate-400 pointer-events-none absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        id="attendance-date-picker"
                        type="date"
                        value={selectedDate}
                        onChange={(e) => {
                          if (e.target.value) setSelectedDate(e.target.value);
                        }}
                        className="pl-9 pr-3 py-2 text-xs font-semibold font-mono tabular-nums border border-slate-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0d47a1]"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedDate(getTodayLocalISO())}
                      className="px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-md whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Hari Ini
                    </button>
                  </div>
                </div>

                <div className="text-xs text-slate-600 dark:text-slate-400 pb-1.5">
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    {formatTanggalIndonesia(selectedDate)}
                  </span>
                  <span className="mx-1.5" aria-hidden="true">
                    ·
                  </span>
                  <span>
                    {activeSheet
                      ? `Tercatat oleh ${activeSheet.recordedBy || 'Wali Kelas'}`
                      : 'Belum ada catatan presensi pada tanggal ini'}
                  </span>
                </div>
              </div>

              <button
                type="button"
                disabled={isLocked || classStudents.length === 0}
                onClick={() => markAllPresentForDate(selectedClassId, selectedDate)}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#0d47a1] hover:bg-[#09367c] disabled:opacity-50 rounded-md whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                <CheckCheck className="w-4 h-4" />
                Tandai Semua Hadir (H)
              </button>
            </div>

            {/* Quick jump to recorded dates */}
            {classSheets.length > 0 && (
              <div className="pt-3 border-t border-slate-100 dark:border-slate-700/70">
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-2">
                  Riwayat Tanggal Tercatat pada Rombel {activeClass?.nama} ({classSheets.length} hari):
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {classSheets.slice(0, 12).map((sheet) => {
                    const isSelected = sheet.tanggal === selectedDate;
                    let absentCount = 0;
                    for (const stu of classStudents) {
                      const st = sheet.entries[stu.id]?.status;
                      if (st && st !== 'H') absentCount++;
                    }
                    return (
                      <button
                        key={sheet.id}
                        type="button"
                        onClick={() => setSelectedDate(sheet.tanggal)}
                        className={`px-2.5 py-1 text-[11px] font-mono tabular-nums rounded border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          isSelected
                            ? 'bg-[#0d47a1] text-white border-[#0d47a1] font-semibold'
                            : 'bg-slate-50 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-[#0d47a1] dark:hover:border-blue-400'
                        }`}
                      >
                        {sheet.tanggal}
                        {absentCount > 0 ? ` (${absentCount} absen)` : ' (100% H)'}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </section>

          {/* Daily KPI Summary Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg px-4 py-3">
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Total Peserta Didik
              </p>
              <p className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                {dailyStats.total}
              </p>
            </div>
            <div className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg px-4 py-3">
              <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                Hadir (H)
              </p>
              <p className="text-xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400 mt-0.5">
                {dailyStats.hadir}
              </p>
            </div>
            <div className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg px-4 py-3">
              <p className="text-[11px] font-medium text-amber-700 dark:text-amber-400">
                Sakit (S)
              </p>
              <p className="text-xl font-bold font-mono tabular-nums text-amber-700 dark:text-amber-400 mt-0.5">
                {dailyStats.sakit}
              </p>
            </div>
            <div className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg px-4 py-3">
              <p className="text-[11px] font-medium text-blue-700 dark:text-blue-400">
                Izin (I)
              </p>
              <p className="text-xl font-bold font-mono tabular-nums text-blue-700 dark:text-blue-400 mt-0.5">
                {dailyStats.izin}
              </p>
            </div>
            <div className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg px-4 py-3 col-span-2 sm:col-span-1">
              <p className="text-[11px] font-medium text-red-700 dark:text-red-400">
                Alpa (A)
              </p>
              <p className="text-xl font-bold font-mono tabular-nums text-red-700 dark:text-red-400 mt-0.5">
                {dailyStats.alpa}
              </p>
            </div>
          </div>

          {/* Daily Input Table */}
          <section className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2 bg-slate-50/70 dark:bg-slate-800/50">
              <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                Daftar Kehadiran — {formatTanggalIndonesia(selectedDate)}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {dailyStats.belumDiisi > 0
                  ? `${dailyStats.belumDiisi} siswa belum ditandai · Klik "Tandai Semua Hadir (H)" untuk mempercepat`
                  : 'Seluruh siswa pada tanggal ini telah tercatat dan otomatis tersinkron ke Rapor'}
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300">
                    <th className="py-3 px-3 font-semibold text-center w-10">No</th>
                    <th className="py-3 px-3 font-semibold min-w-[200px]">Nama Peserta Didik</th>
                    <th className="py-3 px-3 font-semibold min-w-[260px]">
                      Status Kehadiran Harian
                    </th>
                    <th className="py-3 px-3 font-semibold min-w-[220px]">
                      Catatan Singkat (Opsional)
                    </th>
                    <th className="py-3 px-3 font-semibold text-right min-w-[130px]">
                      Rekap Semester (S/I/A)
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                  {classStudents.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="py-10 text-center text-xs text-slate-500 dark:text-slate-400"
                      >
                        Belum ada peserta didik pada rombel ini.
                      </td>
                    </tr>
                  ) : (
                    semesterRows.map((row, idx) => {
                      const stu = row.student;
                      const currentEntry = activeSheet?.entries[stu.id];
                      const activeStatus = currentEntry?.status;

                      return (
                        <tr
                          key={stu.id}
                          className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors"
                        >
                          <td className="py-3 px-3 text-center font-mono tabular-nums text-slate-500 dark:text-slate-400">
                            {idx + 1}
                          </td>
                          <td className="py-3 px-3">
                            <p className="font-semibold text-slate-900 dark:text-slate-100">
                              {stu.nama}
                            </p>
                            <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 mt-0.5">
                              NISN {stu.nisn} · {stu.jenisKelamin === 'L' ? 'Laki-laki' : 'Perempuan'}
                            </p>
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="flex items-center gap-1.5">
                              {STATUS_OPTIONS.map((opt) => {
                                const selected = activeStatus === opt.code;
                                return (
                                  <button
                                    key={opt.code}
                                    type="button"
                                    disabled={isLocked}
                                    onClick={() =>
                                      upsertDailyAttendanceEntry(
                                        selectedClassId,
                                        selectedDate,
                                        stu.id,
                                        opt.code,
                                        opt.code === 'H' ? '' : currentEntry?.catatan ?? ''
                                      )
                                    }
                                    className={`px-2.5 py-1.5 text-[11px] font-semibold rounded border transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 ${
                                      selected ? opt.activeClass : opt.inactiveClass
                                    }`}
                                    aria-pressed={selected}
                                  >
                                    {opt.code} · {opt.label}
                                  </button>
                                );
                              })}
                            </div>
                          </td>
                          <td className="py-2.5 px-3">
                            <input
                              type="text"
                              disabled={isLocked}
                              value={currentEntry?.catatan ?? ''}
                              onChange={(e) =>
                                upsertDailyAttendanceEntry(
                                  selectedClassId,
                                  selectedDate,
                                  stu.id,
                                  activeStatus ?? 'H',
                                  e.target.value
                                )
                              }
                              placeholder={
                                activeStatus === 'S'
                                  ? 'Misal: Demam, surat dokter...'
                                  : activeStatus === 'I'
                                  ? 'Misal: Acara keluarga / lomba...'
                                  : activeStatus === 'A'
                                  ? 'Misal: Belum ada kabar dari wali...'
                                  : 'Catatan singkat (opsional)...'
                              }
                              className="w-full px-2.5 py-1.5 text-xs border border-slate-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 disabled:bg-slate-100 dark:disabled:bg-slate-800 focus:outline-none focus:border-[#0d47a1]"
                            />
                          </td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                            <span className="text-amber-700 dark:text-amber-400 font-semibold">
                              {row.summary.sakit}S
                            </span>
                            <span className="text-slate-400 mx-1">/</span>
                            <span className="text-blue-700 dark:text-blue-400 font-semibold">
                              {row.summary.izin}I
                            </span>
                            <span className="text-slate-400 mx-1">/</span>
                            <span className="text-red-700 dark:text-red-400 font-semibold">
                              {row.summary.alpa}A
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
      )}

      {/* TAB 2: REKAP KEHADIRAN SEMESTER */}
      {subTab === 'rekap' && (
        <div className="space-y-4">
          {/* Semester KPI Summary */}
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            <div className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg px-4 py-3">
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Hari Efektif Tercatat
              </p>
              <p className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                {semesterTotals.totalHariEfektif}{' '}
                <span className="text-xs font-normal text-slate-500 dark:text-slate-400">hari</span>
              </p>
            </div>
            <div className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg px-4 py-3">
              <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                Rata-Rata Kehadiran
              </p>
              <p className="text-xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400 mt-0.5">
                {semesterTotals.avgPersentase.toFixed(1)}%
              </p>
            </div>
            <div className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg px-4 py-3">
              <p className="text-[11px] font-medium text-amber-700 dark:text-amber-400">
                Akumulasi Sakit (S)
              </p>
              <p className="text-xl font-bold font-mono tabular-nums text-amber-700 dark:text-amber-400 mt-0.5">
                {semesterTotals.sumSakit}
              </p>
            </div>
            <div className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg px-4 py-3">
              <p className="text-[11px] font-medium text-blue-700 dark:text-blue-400">
                Akumulasi Izin (I)
              </p>
              <p className="text-xl font-bold font-mono tabular-nums text-blue-700 dark:text-blue-400 mt-0.5">
                {semesterTotals.sumIzin}
              </p>
            </div>
            <div className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg px-4 py-3 col-span-2 lg:col-span-1">
              <p className="text-[11px] font-medium text-red-700 dark:text-red-400">
                Akumulasi Alpa (A)
              </p>
              <p className="text-xl font-bold font-mono tabular-nums text-red-700 dark:text-red-400 mt-0.5">
                {semesterTotals.sumAlpa}
              </p>
            </div>
          </div>

          {/* Recap Toolbar & Table */}
          <section className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg overflow-hidden">
            <div className="px-4 py-3.5 border-b border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50/70 dark:bg-slate-800/50">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Rekapitulasi Kehadiran Semester — Kelas {activeClass?.nama}
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  {semesterTotals.manualCount > 0
                    ? `${semesterTotals.manualCount} siswa memiliki penyesuaian manual di Rapor. Klik tombol Sinkronkan jika ingin menyamakan kembali dengan rekap harian.`
                    : 'Seluruh angka Sakit, Izin, dan Alpa telah tersinkron otomatis ke formulir Rapor Resmi.'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={isLocked || classStudents.length === 0}
                  onClick={() => syncAttendanceRecapToRapor(selectedClassId)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0d47a1] hover:bg-[#09367c] disabled:opacity-50 rounded-md whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Sinkronkan dari Rekap Absensi
                </button>
                <button
                  type="button"
                  disabled={classStudents.length === 0}
                  onClick={handleExportRecapCSV}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-600 disabled:opacity-50 rounded-md whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  Ekspor CSV
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300">
                    <th className="py-3 px-3 font-semibold text-center w-10">No</th>
                    <th className="py-3 px-3 font-semibold min-w-[200px]">Nama Peserta Didik</th>
                    <th className="py-3 px-2.5 font-semibold text-center w-16">Hadir (H)</th>
                    <th className="py-3 px-2.5 font-semibold text-center w-16">Sakit (S)</th>
                    <th className="py-3 px-2.5 font-semibold text-center w-16">Izin (I)</th>
                    <th className="py-3 px-2.5 font-semibold text-center w-16">Alpa (A)</th>
                    <th className="py-3 px-2.5 font-semibold text-center w-20">Total Hari</th>
                    <th className="py-3 px-3 font-semibold min-w-[180px]">
                      Persentase Kehadiran
                    </th>
                    <th className="py-3 px-3 font-semibold min-w-[175px]">
                      Status Sinkron Rapor
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                  {semesterRows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={9}
                        className="py-10 text-center text-xs text-slate-500 dark:text-slate-400"
                      >
                        Belum ada data siswa pada rombel ini.
                      </td>
                    </tr>
                  ) : (
                    semesterRows.map((row, idx) => {
                      const pct = row.summary.persentase;
                      const lowAttendance = row.summary.totalHari > 0 && pct < 85;
                      return (
                        <tr
                          key={row.student.id}
                          className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40"
                        >
                          <td className="py-3 px-3 text-center font-mono tabular-nums text-slate-500 dark:text-slate-400">
                            {idx + 1}
                          </td>
                          <td className="py-3 px-3">
                            <p className="font-semibold text-slate-900 dark:text-slate-100">
                              {row.student.nama}
                            </p>
                            <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 mt-0.5">
                              NISN {row.student.nisn}
                            </p>
                          </td>
                          <td className="py-3 px-2.5 text-center font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">
                            {row.summary.hadir}
                          </td>
                          <td className="py-3 px-2.5 text-center font-mono tabular-nums font-semibold text-amber-700 dark:text-amber-400">
                            {row.summary.sakit}
                          </td>
                          <td className="py-3 px-2.5 text-center font-mono tabular-nums font-semibold text-blue-700 dark:text-blue-400">
                            {row.summary.izin}
                          </td>
                          <td className="py-3 px-2.5 text-center font-mono tabular-nums font-semibold text-red-700 dark:text-red-400">
                            {row.summary.alpa}
                          </td>
                          <td className="py-3 px-2.5 text-center font-mono tabular-nums text-slate-700 dark:text-slate-300">
                            {row.summary.totalHari}
                          </td>
                          <td className="py-3 px-3">
                            {row.summary.totalHari === 0 ? (
                              <span className="text-[11px] text-slate-400 dark:text-slate-500">
                                Belum tercatat
                              </span>
                            ) : (
                              <div className="space-y-1">
                                <div className="flex items-center justify-between gap-2 text-[11px]">
                                  <span
                                    className={`font-mono tabular-nums font-bold ${
                                      lowAttendance
                                        ? 'text-red-700 dark:text-red-400'
                                        : 'text-emerald-700 dark:text-emerald-400'
                                    }`}
                                  >
                                    {pct.toFixed(1)}%
                                  </span>
                                  <span
                                    className={
                                      lowAttendance
                                        ? 'text-red-700 dark:text-red-400 font-medium'
                                        : 'text-slate-500 dark:text-slate-400'
                                    }
                                  >
                                    {lowAttendance ? 'Perlu Perhatian' : 'Baik'}
                                  </span>
                                </div>
                                <div className="w-full h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                                  <div
                                    className={`h-full rounded-full ${
                                      lowAttendance ? 'bg-red-500' : 'bg-emerald-600'
                                    }`}
                                    style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
                                  />
                                </div>
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-3">
                            {row.differsFromRapor || row.isManualOverride ? (
                              <div>
                                <p className="text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                                  Koreksi Manual di Rapor
                                </p>
                                <p className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 mt-0.5">
                                  Rapor: {row.raporSakit}S / {row.raporIzin}I / {row.raporAlpa}A
                                </p>
                              </div>
                            ) : (
                              <div>
                                <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                                  Tersinkron Otomatis
                                </p>
                                <p className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 mt-0.5">
                                  Rapor: {row.raporSakit}S / {row.raporIzin}I / {row.raporAlpa}A
                                </p>
                              </div>
                            )}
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
      )}
    </div>
  );
}
