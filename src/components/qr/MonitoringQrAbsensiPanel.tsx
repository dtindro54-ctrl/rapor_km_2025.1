import { useEffect, useMemo, useState } from 'react';
import {
  Clock,
  BarChart3,
  Download,
  RefreshCw,
  ArrowRight,
  Search,
  AlertTriangle,
  QrCode,
} from 'lucide-react';
import {
  computeStudentAttendanceTotals,
  ERaporStore,
} from '../../store/useERaporStore';
import { RombelFilterBar } from '../common/RombelFilterBar';
import {
  formatDurationLabel,
  getQrStatusMeta,
  resolveQrStudentStatus,
} from '../../utils/qrAttendanceUtils';
import { downloadCSV, formatTanggalIndonesia } from '../../utils/raporUtils';

interface MonitoringQrAbsensiPanelProps {
  store: ERaporStore;
  onNavigate?: (tabId: string) => void;
}

type MonitorTab = 'logs' | 'rekap';

export function MonitoringQrAbsensiPanel({
  store,
  onNavigate,
}: MonitoringQrAbsensiPanelProps) {
  const { state, currentUser, syncAttendanceRecapToRapor, pushToast } = store;

  const defaultClassId =
    currentUser?.waliKelasId && state.classes.some((c) => c.id === currentUser.waliKelasId)
      ? currentUser.waliKelasId
      : state.classes[0]?.id ?? '';

  const [tingkatFilter, setTingkatFilter] = useState<string>('ALL');
  const [kelompokFilter, setKelompokFilter] = useState<string>('ALL');
  const [selectedClassId, setSelectedClassId] = useState<string>(defaultClassId);

  useEffect(() => {
    if (!state.classes.some((c) => c.id === selectedClassId)) {
      setSelectedClassId(defaultClassId);
    }
  }, [state.classes, selectedClassId, defaultClassId]);

  const [subjectFilter, setSubjectFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [activeTab, setActiveTab] = useState<MonitorTab>('logs');

  const activeClass = state.classes.find((c) => c.id === selectedClassId);
  const isLocked = activeClass?.isLockedByAdmin ?? false;
  const isPaud = activeClass?.jenjang === 'PAUD';

  const classStudents = useMemo(
    () => state.students.filter((s) => s.classId === selectedClassId),
    [state.students, selectedClassId]
  );

  const classQrSessions = useMemo(
    () =>
      state.qrAttendanceSessions
        .filter((s) => s.classId === selectedClassId)
        .sort((a, b) => b.tanggal.localeCompare(a.tanggal)),
    [state.qrAttendanceSessions, selectedClassId]
  );

  // Flatten QR session logs into individual student log rows
  const qrLogRows = useMemo(() => {
    const rows: {
      key: string;
      tanggal: string;
      subjectId: string;
      subjectNama: string;
      guruNama: string;
      studentId: string;
      studentNama: string;
      studentNisn: string;
      checkInTime?: string;
      checkOutTime?: string;
      durationMinutes?: number;
      status: ReturnType<typeof resolveQrStudentStatus>;
      catatan?: string;
      finalized: boolean;
    }[] = [];

    for (const session of classQrSessions) {
      if (subjectFilter !== 'ALL' && session.subjectId !== subjectFilter) continue;
      const subj = state.subjects.find((s) => s.id === session.subjectId);

      for (const stu of classStudents) {
        const rec = session.records[stu.id];
        if (!rec) continue;
        const status = resolveQrStudentStatus(rec);
        if (statusFilter !== 'ALL' && status !== statusFilter) continue;

        const q = searchQuery.trim().toLowerCase();
        if (
          q &&
          !stu.nama.toLowerCase().includes(q) &&
          !stu.nisn.toLowerCase().includes(q) &&
          !(subj?.nama.toLowerCase().includes(q) ?? false)
        ) {
          continue;
        }

        rows.push({
          key: `${session.id}-${stu.id}`,
          tanggal: session.tanggal,
          subjectId: session.subjectId,
          subjectNama: subj ? `${subj.kode} — ${subj.nama}` : session.subjectId,
          guruNama: session.guruNama,
          studentId: stu.id,
          studentNama: stu.nama,
          studentNisn: stu.nisn,
          checkInTime: rec.checkInTime,
          checkOutTime: rec.checkOutTime,
          durationMinutes: rec.durationMinutes,
          status,
          catatan: rec.catatan,
          finalized: Boolean(session.finalizedToRapor),
        });
      }
    }

    return rows;
  }, [
    classQrSessions,
    classStudents,
    state.subjects,
    subjectFilter,
    statusFilter,
    searchQuery,
  ]);

  // Distinct subjects present in QR sessions for filter dropdown
  const sessionSubjects = useMemo(() => {
    const ids = Array.from(new Set(classQrSessions.map((s) => s.subjectId)));
    return ids.map((id) => {
      const subj = state.subjects.find((s) => s.id === id);
      return { id, label: subj ? `${subj.kode} — ${subj.nama}` : id };
    });
  }, [classQrSessions, state.subjects]);

  // KPI summary over class QR logs
  const kpiStats = useMemo(() => {
    let totalLogs = 0;
    let hadirPenuh = 0;
    let bolosTidakCheckout = 0;
    let sakitIzin = 0;
    let totalDurasi = 0;
    let durasiCount = 0;

    for (const session of classQrSessions) {
      for (const stu of classStudents) {
        const rec = session.records[stu.id];
        if (!rec) continue;
        totalLogs++;
        const st = resolveQrStudentStatus(rec);
        if (st === 'HADIR_PENUH') hadirPenuh++;
        else if (st === 'TIDAK_CHECKOUT') bolosTidakCheckout++;
        else if (st === 'SAKIT' || st === 'IZIN') sakitIzin++;

        if (typeof rec.durationMinutes === 'number' && rec.durationMinutes > 0) {
          totalDurasi += rec.durationMinutes;
          durasiCount++;
        }
      }
    }

    return {
      totalSessions: classQrSessions.length,
      totalLogs,
      hadirPenuh,
      bolosTidakCheckout,
      sakitIzin,
      avgDuration: durasiCount > 0 ? Math.round(totalDurasi / durasiCount) : 0,
    };
  }, [classQrSessions, classStudents]);

  // Semester Recap merged with QR Tidak Check-Out incident count & Rapor sync state
  const semesterSummaryRows = useMemo(() => {
    return classStudents.map((stu) => {
      const summary = computeStudentAttendanceTotals(
        state.dailyAttendances,
        selectedClassId,
        stu.id
      );

      let qrHadirCount = 0;
      let qrBolosCount = 0;
      let qrDurationSum = 0;
      let qrDurationSamples = 0;

      for (const session of classQrSessions) {
        const rec = session.records[stu.id];
        if (!rec) continue;
        const st = resolveQrStudentStatus(rec);
        if (st === 'HADIR_PENUH') qrHadirCount++;
        if (st === 'TIDAK_CHECKOUT') qrBolosCount++;
        if (typeof rec.durationMinutes === 'number' && rec.durationMinutes > 0) {
          qrDurationSum += rec.durationMinutes;
          qrDurationSamples++;
        }
      }

      const waliRec = state.waliRecords.find((r) => r.studentId === stu.id);
      const paudRec = state.paudRecords.find((p) => p.studentId === stu.id);
      const raporSakit = isPaud ? paudRec?.sakit ?? 0 : waliRec?.sakit ?? 0;
      const raporIzin = isPaud ? paudRec?.izin ?? 0 : waliRec?.izin ?? 0;
      const raporAlpa = isPaud ? paudRec?.alpa ?? 0 : waliRec?.alpa ?? 0;
      const isManual =
        (!isPaud && Boolean(waliRec?.attendanceManualOverride)) ||
        raporSakit !== summary.sakit ||
        raporIzin !== summary.izin ||
        raporAlpa !== summary.alpa;

      return {
        student: stu,
        summary,
        qrHadirCount,
        qrBolosCount,
        avgDuration:
          qrDurationSamples > 0 ? Math.round(qrDurationSum / qrDurationSamples) : undefined,
        raporSakit,
        raporIzin,
        raporAlpa,
        isManual,
      };
    });
  }, [
    classStudents,
    classQrSessions,
    state.dailyAttendances,
    state.waliRecords,
    state.paudRecords,
    selectedClassId,
    isPaud,
  ]);

  const handleExportQrLogsCSV = () => {
    if (!activeClass) return;
    const headers = [
      'No',
      'Tanggal',
      'Rombel',
      'Mata Pelajaran',
      'Guru Pengampu',
      'NISN',
      'Nama Peserta Didik',
      'Jam Check-In',
      'Jam Check-Out',
      'Durasi (Menit)',
      'Status QR',
      'Catatan',
    ];

    const rows = qrLogRows.map((row, idx) => [
      idx + 1,
      row.tanggal,
      activeClass.nama,
      row.subjectNama,
      row.guruNama,
      row.studentNisn,
      row.studentNama,
      row.checkInTime ?? '-',
      row.checkOutTime ?? '-',
      row.durationMinutes ?? '-',
      getQrStatusMeta(row.status).label,
      row.catatan ?? '',
    ]);

    downloadCSV(
      `Log_Absensi_QR_${activeClass.nama.replace(/[^a-zA-Z0-9_-]/g, '_')}.csv`,
      headers,
      rows
    );
    pushToast(
      'success',
      `Log Absensi QR Kelas ${activeClass.nama} diekspor`,
      'File CSV memuat jam Check-In, Check-Out, durasi di kelas, dan status deteksi.'
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#0d47a1] dark:text-blue-400">
            Monitoring Absensi Digital QR · Semester {state.school.semester} (
            {state.school.tahunAjaran})
          </p>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100 tracking-tight mt-1">
            Monitoring Absensi QR & Rekap Semester
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Pantau log jam Check-In, Check-Out, durasi siswa di kelas, peringatan Bolos / Tidak Check-Out, serta rekap otomatis Hadir, Sakit, Izin, dan Alpa yang terhubung langsung ke Cetak Rapor Final.
          </p>
        </div>

        {/* Sub-tab switcher */}
        <div className="inline-flex items-center bg-slate-200/75 dark:bg-slate-800 p-1 rounded-lg border border-slate-200 dark:border-slate-700 self-start lg:self-auto">
          <button
            type="button"
            onClick={() => setActiveTab('logs')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'logs'
                ? 'bg-[#0d47a1] text-white'
                : 'text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            Log Check-In / Check-Out ({kpiStats.totalLogs})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('rekap')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'rekap'
                ? 'bg-[#0d47a1] text-white'
                : 'text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5" />
            Rekap Semester & Status Rapor
          </button>
        </div>
      </div>

      {/* Cascading Rombel Filter */}
      <section className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg p-4 space-y-3">
        <RombelFilterBar
          classes={state.classes}
          tingkatFilter={tingkatFilter}
          kelompokFilter={kelompokFilter}
          selectedClassId={selectedClassId}
          onTingkatChange={setTingkatFilter}
          onKelompokChange={setKelompokFilter}
          onClassChange={setSelectedClassId}
          compact
        />

        {onNavigate && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-slate-100 dark:border-slate-700/70 text-xs">
            <span className="text-slate-500 dark:text-slate-400">
              {kpiStats.totalSessions} sesi pemindaian QR tercatat pada Rombel{' '}
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {activeClass?.nama}
              </span>
            </span>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('scan-qr')}
                className="inline-flex items-center gap-1 font-medium text-[#0d47a1] dark:text-blue-400 hover:underline whitespace-nowrap cursor-pointer"
              >
                <QrCode className="w-3.5 h-3.5" />
                Buka Pemindai QR
              </button>
              {!isPaud && (
                <button
                  type="button"
                  onClick={() => onNavigate('wali-absensi')}
                  className="inline-flex items-center gap-1 font-medium text-[#0d47a1] dark:text-blue-400 hover:underline whitespace-nowrap cursor-pointer"
                >
                  Koreksi Manual di Absensi & Kenaikan
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        )}
      </section>

      {/* 5-Column KPI Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg px-4 py-3">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Total Log Scan QR
          </p>
          <p className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
            {kpiStats.totalLogs}
          </p>
        </div>
        <div className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg px-4 py-3">
          <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
            Hadir Penuh (In & Out)
          </p>
          <p className="text-xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400 mt-0.5">
            {kpiStats.hadirPenuh}
          </p>
        </div>
        <div className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg px-4 py-3">
          <p className="text-[11px] font-medium text-amber-700 dark:text-amber-400">
            Bolos / Tidak Check-Out
          </p>
          <p className="text-xl font-bold font-mono tabular-nums text-amber-700 dark:text-amber-400 mt-0.5">
            {kpiStats.bolosTidakCheckout}
          </p>
        </div>
        <div className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg px-4 py-3">
          <p className="text-[11px] font-medium text-blue-700 dark:text-blue-400">
            Sakit / Izin Tercatat
          </p>
          <p className="text-xl font-bold font-mono tabular-nums text-blue-700 dark:text-blue-400 mt-0.5">
            {kpiStats.sakitIzin}
          </p>
        </div>
        <div className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg px-4 py-3 col-span-2 lg:col-span-1">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Rata-Rata Durasi Kelas
          </p>
          <p className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
            {kpiStats.avgDuration > 0 ? formatDurationLabel(kpiStats.avgDuration) : '-'}
          </p>
        </div>
      </div>

      {/* TAB 1: LOG CHECK-IN, CHECK-OUT & DURASI */}
      {activeTab === 'logs' && (
        <section className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg overflow-hidden">
          <div className="px-4 py-3.5 border-b border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/50 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 flex-1">
              <div className="relative flex-1 min-w-[180px] max-w-xs">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari nama siswa, NISN, mapel..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0d47a1]"
                />
              </div>

              <select
                value={subjectFilter}
                onChange={(e) => setSubjectFilter(e.target.value)}
                className="px-2.5 py-1.5 text-xs border border-slate-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              >
                <option value="ALL">Semua Mata Pelajaran</option>
                {sessionSubjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-2.5 py-1.5 text-xs border border-slate-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              >
                <option value="ALL">Semua Status</option>
                <option value="HADIR_PENUH">Hadir Penuh (H)</option>
                <option value="TIDAK_CHECKOUT">Bolos / Tidak Check-Out</option>
                <option value="SAKIT">Sakit (S)</option>
                <option value="IZIN">Izin (I)</option>
                <option value="ALPA">Alpa (A)</option>
              </select>
            </div>

            <button
              type="button"
              disabled={qrLogRows.length === 0}
              onClick={handleExportQrLogsCSV}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-600 disabled:opacity-50 rounded-md whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Ekspor Log QR (CSV)
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300">
                  <th className="py-3 px-3 font-semibold min-w-[115px]">Tanggal</th>
                  <th className="py-3 px-3 font-semibold min-w-[180px]">Mata Pelajaran & Guru</th>
                  <th className="py-3 px-3 font-semibold min-w-[180px]">Peserta Didik</th>
                  <th className="py-3 px-3 font-semibold text-center w-24">Check-In</th>
                  <th className="py-3 px-3 font-semibold text-center w-24">Check-Out</th>
                  <th className="py-3 px-3 font-semibold text-center w-28">Durasi Kelas</th>
                  <th className="py-3 px-3 font-semibold min-w-[180px]">Status Kehadiran QR</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                {qrLogRows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="py-10 text-center text-xs text-slate-500 dark:text-slate-400"
                    >
                      Belum ada log pemindaian QR pada filter yang dipilih.
                    </td>
                  </tr>
                ) : (
                  qrLogRows.map((row) => {
                    const meta = getQrStatusMeta(row.status);
                    return (
                      <tr
                        key={row.key}
                        className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40"
                      >
                        <td className="py-3 px-3 font-mono tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {formatTanggalIndonesia(row.tanggal)}
                        </td>
                        <td className="py-3 px-3">
                          <p className="font-semibold text-slate-900 dark:text-slate-100">
                            {row.subjectNama}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            {row.guruNama}
                          </p>
                        </td>
                        <td className="py-3 px-3">
                          <p className="font-semibold text-slate-900 dark:text-slate-100">
                            {row.studentNama}
                          </p>
                          <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                            NISN {row.studentNisn}
                          </p>
                        </td>
                        <td className="py-3 px-3 text-center font-mono tabular-nums text-slate-800 dark:text-slate-200">
                          {row.checkInTime ?? '-'}
                        </td>
                        <td className="py-3 px-3 text-center font-mono tabular-nums text-slate-800 dark:text-slate-200">
                          {row.checkOutTime ?? '-'}
                        </td>
                        <td className="py-3 px-3 text-center font-mono tabular-nums text-slate-700 dark:text-slate-300">
                          {formatDurationLabel(row.durationMinutes)}
                        </td>
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-1.5">
                            {row.status === 'TIDAK_CHECKOUT' && (
                              <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                            )}
                            <span className={`font-semibold ${meta.textClass}`}>
                              {meta.label}
                            </span>
                          </div>
                          {row.catatan && (
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                              {row.catatan}
                            </p>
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
      )}

      {/* TAB 2: REKAP KETIDAKHADIRAN SEMESTER & STATUS RAPOR FINAL */}
      {activeTab === 'rekap' && (
        <section className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg overflow-hidden">
          <div className="px-4 py-3.5 border-b border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Rekap Kehadiran Semester & Integrasi Rapor Final — Kelas {activeClass?.nama}
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Total Sakit, Izin, dan Alpa terhubung langsung ke kolom Ketidakhadiran Cetak Rapor Final (tetap mendukung koreksi manual oleh Wali Kelas).
              </p>
            </div>

            <button
              type="button"
              disabled={isLocked || classStudents.length === 0}
              onClick={() => syncAttendanceRecapToRapor(selectedClassId)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0d47a1] hover:bg-[#09367c] disabled:opacity-50 rounded-md whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Sinkronkan Rekap ke Rapor
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300">
                  <th className="py-3 px-3 font-semibold text-center w-10">No</th>
                  <th className="py-3 px-3 font-semibold min-w-[190px]">Nama Peserta Didik</th>
                  <th className="py-3 px-2 font-semibold text-center w-16">Hadir (H)</th>
                  <th className="py-3 px-2 font-semibold text-center w-16">Sakit (S)</th>
                  <th className="py-3 px-2 font-semibold text-center w-16">Izin (I)</th>
                  <th className="py-3 px-2 font-semibold text-center w-16">Alpa (A)</th>
                  <th className="py-3 px-2.5 font-semibold text-center w-24">Rata2 Durasi</th>
                  <th className="py-3 px-2.5 font-semibold text-center w-28">
                    Insiden Bolos QR
                  </th>
                  <th className="py-3 px-3 font-semibold min-w-[180px]">
                    Nilai Ketidakhadiran Rapor
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                {semesterSummaryRows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={9}
                      className="py-10 text-center text-xs text-slate-500 dark:text-slate-400"
                    >
                      Belum ada peserta didik pada rombel yang dipilih.
                    </td>
                  </tr>
                ) : (
                  semesterSummaryRows.map((row, idx) => (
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
                      <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                        NISN {row.student.nisn} · Kehadiran {row.summary.persentase.toFixed(1)}%
                      </p>
                    </td>
                    <td className="py-3 px-2 text-center font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">
                      {row.summary.hadir}
                    </td>
                    <td className="py-3 px-2 text-center font-mono tabular-nums font-semibold text-amber-700 dark:text-amber-400">
                      {row.summary.sakit}
                    </td>
                    <td className="py-3 px-2 text-center font-mono tabular-nums font-semibold text-blue-700 dark:text-blue-400">
                      {row.summary.izin}
                    </td>
                    <td className="py-3 px-2 text-center font-mono tabular-nums font-semibold text-red-700 dark:text-red-400">
                      {row.summary.alpa}
                    </td>
                    <td className="py-3 px-2.5 text-center font-mono tabular-nums text-slate-700 dark:text-slate-300">
                      {formatDurationLabel(row.avgDuration)}
                    </td>
                    <td className="py-3 px-2.5 text-center font-mono tabular-nums">
                      {row.qrBolosCount > 0 ? (
                        <span className="font-bold text-amber-700 dark:text-amber-400">
                          {row.qrBolosCount} kali
                        </span>
                      ) : (
                        <span className="text-slate-400 dark:text-slate-500">0</span>
                      )}
                    </td>
                    <td className="py-3 px-3">
                      <p
                        className={`text-[11px] font-semibold ${
                          row.isManual
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-emerald-700 dark:text-emerald-400'
                        }`}
                      >
                        {row.isManual ? 'Koreksi Manual Wali Kelas' : 'Tersinkron ke Rapor Final'}
                      </p>
                      <p className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 mt-0.5">
                        {row.raporSakit}S / {row.raporIzin}I / {row.raporAlpa}A
                      </p>
                    </td>
                  </tr>
                ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
