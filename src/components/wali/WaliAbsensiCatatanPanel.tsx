import { useEffect, useMemo, useState } from 'react';
import { Save, Lock, RefreshCw, CalendarDays } from 'lucide-react';
import {
  computeStudentAttendanceTotals,
  ERaporStore,
  getAccessibleClassesForUser,
} from '../../store/useERaporStore';
import { KeputusanKenaikan, StudentWaliRecord } from '../../types/erapor';
import { getDefaultKenaikanForClass } from '../../utils/raporUtils';

interface WaliAbsensiCatatanPanelProps {
  store: ERaporStore;
  onNavigate?: (tabId: string) => void;
}

const KEPUTUSAN_OPTIONS: KeputusanKenaikan[] = [
  'Naik Kelas',
  'Tinggal Kelas',
  'Lulus',
  'Tidak Lulus',
  'Belum Ditetapkan',
];

export function WaliAbsensiCatatanPanel({
  store,
  onNavigate,
}: WaliAbsensiCatatanPanelProps) {
  const {
    state,
    currentUser,
    activeSessionRole,
    updateWaliRecord,
    syncAttendanceRecapToRapor,
    pushToast,
  } = store;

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
  const isLocked = activeClass?.isLockedByAdmin ?? false;
  const isGenap = state.school.semester === 'Genap';

  const classStudents = useMemo(
    () => state.students.filter((s) => s.classId === selectedClassId),
    [state.students, selectedClassId]
  );

  const recordedDaysCount = useMemo(
    () => state.dailyAttendances.filter((s) => s.classId === selectedClassId).length,
    [state.dailyAttendances, selectedClassId]
  );

  const getRecord = (studentId: string): StudentWaliRecord => {
    const found = state.waliRecords.find((r) => r.studentId === studentId);
    if (found) return found;
    return {
      studentId,
      classId: selectedClassId,
      ekskul: [
        {
          ekskulId: 'eks-pramuka',
          namaEkskul: 'Pendidikan Kepramukaan',
          wajib: true,
          predikat: 'Baik',
          keterangan: 'Aktif dalam latihan kepramukaan rutin.',
        },
      ],
      p5: [],
      sakit: 0,
      izin: 0,
      alpa: 0,
      catatanWali: '',
      ...getDefaultKenaikanForClass(activeClass),
    };
  };

  const handleFieldUpdate = <K extends keyof StudentWaliRecord>(
    studentId: string,
    field: K,
    value: StudentWaliRecord[K]
  ) => {
    if (isLocked) return;
    const rec = getRecord(studentId);
    const isAttendanceField = field === 'sakit' || field === 'izin' || field === 'alpa';
    updateWaliRecord(
      {
        ...rec,
        [field]: value,
        ...(isAttendanceField ? { attendanceManualOverride: true } : {}),
      },
      true
    );
  };

  if (!activeClass) {
    return (
      <div className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg p-10 text-center space-y-2">
        <CalendarDays className="w-9 h-9 text-slate-400 mx-auto" />
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          Belum Ada Rombel untuk Rekap Ketidakhadiran & Kenaikan
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
          {state.school.jenjang === 'PAUD'
            ? 'Ketidakhadiran anak PAUD diisi langsung melalui menu "Rapor Narasi PAUD" atau tersinkron dari "Absensi Harian".'
            : 'Silakan unggah data peserta didik melalui menu Impor Dapodik (CSV/Excel) terlebih dahulu.'}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#0d47a1] dark:text-blue-400">
            Modul Wali Kelas · Semester {state.school.semester} ({state.school.tahunAjaran})
          </p>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100 tracking-tight mt-1">
            Ketidakhadiran, Catatan Wali Kelas & Keputusan Kenaikan
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Angka Sakit, Izin, dan Alpa terisi otomatis dari Rekap Absensi Harian ({recordedDaysCount} hari tercatat) dan tetap dapat dikoreksi manual sebelum cetak rapor.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedClassId}
            onChange={(e) => setSelectedClassId(e.target.value)}
            className="px-3 py-2 text-xs font-semibold border border-slate-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
          >
            {nonPaudClasses.map((c) => (
              <option key={c.id} value={c.id}>
                Kelas {c.nama} ({c.jenjang})
              </option>
            ))}
          </select>

          <button
            type="button"
            disabled={isLocked || classStudents.length === 0}
            onClick={() => syncAttendanceRecapToRapor(selectedClassId)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-600 disabled:opacity-50 rounded-md cursor-pointer whitespace-nowrap shrink-0 transition-colors"
            title="Hitung ulang dan samakan angka Sakit, Izin, Alpa dari data Absensi Harian"
          >
            <RefreshCw className="w-3.5 h-3.5 text-[#0d47a1] dark:text-blue-400" />
            Sinkronkan dari Rekap Absensi
          </button>

          {onNavigate && (
            <button
              type="button"
              onClick={() => onNavigate('absensi-harian')}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-md cursor-pointer whitespace-nowrap shrink-0 transition-colors"
            >
              <CalendarDays className="w-3.5 h-3.5" />
              Absensi Harian
            </button>
          )}

          <button
            type="button"
            disabled={isLocked || classStudents.length === 0}
            onClick={() =>
              pushToast(
                'success',
                'Rekap absensi, catatan & kenaikan tersimpan',
                `Kelas ${activeClass?.nama} siap dikirim ke Admin.`
              )
            }
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0d47a1] hover:bg-[#09367c] disabled:opacity-50 rounded-md cursor-pointer whitespace-nowrap shrink-0"
          >
            <Save className="w-3.5 h-3.5" />
            Simpan Semua
          </button>
        </div>
      </div>

      {isLocked && (
        <div className="bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/70 rounded-lg px-4 py-3 flex items-center gap-2 text-xs text-red-800 dark:text-red-300">
          <Lock className="w-4 h-4 shrink-0" />
          Nilai dan data rapor kelas ini sedang dikunci oleh Admin Sekolah.
        </div>
      )}

      <section className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300">
                <th className="py-3 px-3 font-semibold w-10 text-center">No</th>
                <th className="py-3 px-3 font-semibold min-w-[200px]">Nama Peserta Didik</th>
                <th className="py-3 px-2 font-semibold text-center w-16">Sakit</th>
                <th className="py-3 px-2 font-semibold text-center w-16">Izin</th>
                <th className="py-3 px-2 font-semibold text-center w-16">Alpa</th>
                <th className="py-3 px-3 font-semibold min-w-[260px]">Catatan Akademik Wali Kelas</th>
                {isGenap && (
                  <th className="py-3 px-3 font-semibold min-w-[190px]">
                    Keputusan Semester Genap
                  </th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
              {classStudents.length === 0 ? (
                <tr>
                  <td
                    colSpan={isGenap ? 7 : 6}
                    className="py-10 text-center text-xs text-slate-500 dark:text-slate-400"
                  >
                    Belum ada peserta didik pada Kelas {activeClass.nama}.
                  </td>
                </tr>
              ) : (
                classStudents.map((stu, idx) => {
                  const rec = getRecord(stu.id);
                  const dailySummary = computeStudentAttendanceTotals(
                    state.dailyAttendances,
                    selectedClassId,
                    stu.id
                  );
                  const differs =
                    dailySummary.totalHari > 0 &&
                    (rec.sakit !== dailySummary.sakit ||
                      rec.izin !== dailySummary.izin ||
                      rec.alpa !== dailySummary.alpa);

                  return (
                    <tr key={stu.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40 align-top">
                      <td className="py-3 px-3 text-center font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        {idx + 1}
                      </td>
                      <td className="py-3 px-3">
                        <p className="font-semibold text-slate-900 dark:text-slate-100">{stu.nama}</p>
                        <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 mt-0.5">
                          NISN {stu.nisn}
                        </p>
                        {dailySummary.totalHari > 0 && (
                          <p
                            className={`text-[11px] mt-1 font-mono tabular-nums ${
                              differs || rec.attendanceManualOverride
                                ? 'text-amber-700 dark:text-amber-400'
                                : 'text-emerald-700 dark:text-emerald-400'
                            }`}
                          >
                            {differs || rec.attendanceManualOverride
                              ? `Koreksi manual · Rekap harian: ${dailySummary.sakit}S/${dailySummary.izin}I/${dailySummary.alpa}A (${dailySummary.persentase.toFixed(1)}%)`
                              : `Tersinkron harian · Kehadiran ${dailySummary.persentase.toFixed(1)}%`}
                          </p>
                        )}
                      </td>
                      {(['sakit', 'izin', 'alpa'] as const).map((field) => (
                        <td key={field} className="py-2.5 px-2 text-center">
                          <input
                            type="number"
                            min={0}
                            max={99}
                            disabled={isLocked}
                            value={rec[field]}
                            onChange={(e) =>
                              handleFieldUpdate(stu.id, field, Math.max(0, Number(e.target.value) || 0))
                            }
                            className="w-14 px-2 py-1.5 text-center font-mono tabular-nums text-xs border border-slate-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 disabled:bg-slate-100 dark:disabled:bg-slate-800 focus:outline-none focus:border-[#0d47a1]"
                          />
                        </td>
                      ))}
                      <td className="py-2.5 px-3">
                        <textarea
                          rows={2}
                          disabled={isLocked}
                          value={rec.catatanWali}
                          onChange={(e) => handleFieldUpdate(stu.id, 'catatanWali', e.target.value)}
                          placeholder="Tuliskan motivasi dan catatan perkembangan peserta didik..."
                          className="w-full px-2.5 py-1.5 text-xs border border-slate-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 disabled:bg-slate-100 dark:disabled:bg-slate-800 focus:outline-none focus:border-[#0d47a1]"
                        />
                      </td>
                      {isGenap && (
                        <td className="py-2.5 px-3 space-y-1.5">
                          <select
                            disabled={isLocked}
                            value={rec.keputusan}
                            onChange={(e) =>
                              handleFieldUpdate(
                                stu.id,
                                'keputusan',
                                e.target.value as KeputusanKenaikan
                              )
                            }
                            className="w-full px-2.5 py-1.5 text-xs font-medium border border-slate-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 disabled:bg-slate-100 dark:disabled:bg-slate-800"
                          >
                            {KEPUTUSAN_OPTIONS.map((opt) => (
                              <option key={opt} value={opt}>
                                {opt}
                              </option>
                            ))}
                          </select>
                          {(rec.keputusan === 'Naik Kelas' || rec.keputusan === 'Tinggal Kelas') && (
                            <input
                              type="text"
                              disabled={isLocked}
                              value={rec.tujuanTingkat ?? ''}
                              onChange={(e) =>
                                handleFieldUpdate(stu.id, 'tujuanTingkat', e.target.value)
                              }
                              placeholder="Contoh: VIII (Delapan)"
                              className="w-full px-2.5 py-1 text-[11px] border border-slate-200 dark:border-slate-600 rounded bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:border-[#0d47a1]"
                            />
                          )}
                        </td>
                      )}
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
