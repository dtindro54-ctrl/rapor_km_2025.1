import {
  Lock,
  Unlock,
  Printer,
  FileSpreadsheet,
  CheckCircle2,
  Clock,
  QrCode,
  PenTool,
} from 'lucide-react';
import { ERaporStore } from '../../store/useERaporStore';

interface AdminFinalControlProps {
  store: ERaporStore;
  onOpenPrintRapor: (classId: string) => void;
  onOpenLeger: (classId: string) => void;
}

export function AdminFinalControl({
  store,
  onOpenPrintRapor,
  onOpenLeger,
}: AdminFinalControlProps) {
  const { state, toggleLockClass, updateSchoolProfile } = store;
  const activeSignatureMode = state.school.signatureMode ?? 'QR_DIGITAL';

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#0d47a1] dark:text-blue-400">
            Modul Admin / Operator Sekolah
          </p>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100 tracking-tight mt-1">
            Kontrol Finalisasi, Kunci Nilai & Otorisasi Cetak Rapor
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Terima rekap final kiriman Wali Kelas, kunci nilai agar tidak berubah saat masa pencetakan, lalu cetak Leger atau Rapor Resmi berkop sekolah.
          </p>
        </div>

        <div className="flex flex-col items-start lg:items-end gap-1">
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Mode Tanda Tangan Cetak Rapor & SKL
          </span>
          <div className="inline-flex items-center bg-slate-200/75 dark:bg-slate-800 p-1 rounded-lg border border-slate-200 dark:border-slate-700">
            <button
              type="button"
              onClick={() => updateSchoolProfile({ signatureMode: 'QR_DIGITAL' })}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeSignatureMode === 'QR_DIGITAL'
                  ? 'bg-[#0d47a1] text-white'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700'
              }`}
            >
              <QrCode className="w-3.5 h-3.5" />
              TTD QR Digital
            </button>
            <button
              type="button"
              onClick={() => updateSchoolProfile({ signatureMode: 'MANUAL_BASAH' })}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeSignatureMode === 'MANUAL_BASAH'
                  ? 'bg-[#0d47a1] text-white'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700'
              }`}
            >
              <PenTool className="w-3.5 h-3.5" />
              TTD Basah Manual
            </button>
          </div>
        </div>
      </div>

      <section className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg overflow-hidden">
        <div className="p-5 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Status Rekap Rombongan Belajar — TA {state.school.tahunAjaran} Semester {state.school.semester}
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            Total {state.classes.length} Rombel
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300">
                <th className="py-3 px-4 font-semibold">Kelas & Jenjang</th>
                <th className="py-3 px-4 font-semibold">Wali Kelas</th>
                <th className="py-3 px-4 font-semibold text-right">Siswa</th>
                <th className="py-3 px-4 font-semibold">Kelengkapan Mapel</th>
                <th className="py-3 px-4 font-semibold">Kiriman Wali Kelas</th>
                <th className="py-3 px-4 font-semibold">Status Kunci</th>
                <th className="py-3 px-4 font-semibold text-right">Tindakan Admin</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-700/70">
              {state.classes.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="py-10 px-4 text-center text-xs text-slate-500 dark:text-slate-400"
                  >
                    Belum ada rombel terdaftar. Unggah data peserta didik melalui menu Impor Dapodik (CSV/Excel) untuk memantau kelengkapan nilai dan mengunci rapor.
                  </td>
                </tr>
              ) : (
                state.classes.map((cls) => {
                const classStudents = state.students.filter((s) => s.classId === cls.id);
                const mappedSubjectIds = Array.from(
                  new Set(state.plottings.filter((p) => p.classId === cls.id).map((p) => p.subjectId))
                );
                const totalExpected = classStudents.length * mappedSubjectIds.length;
                const syncedCount = state.grades.filter(
                  (g) =>
                    g.classId === cls.id &&
                    g.syncedToWali &&
                    mappedSubjectIds.includes(g.subjectId)
                ).length;
                const pct =
                  cls.jenjang === 'PAUD'
                    ? 100
                    : totalExpected > 0
                    ? Math.round((syncedCount / totalExpected) * 100)
                    : 0;

                return (
                  <tr key={cls.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-3.5 px-4">
                      <p className="font-semibold text-slate-900 dark:text-slate-100">{cls.nama}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {cls.jenjang} · {cls.fase}
                      </p>
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="font-medium text-slate-800 dark:text-slate-200">{cls.waliKelasNama}</p>
                      <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                        NIP {cls.waliKelasNip}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-800 dark:text-slate-200">
                      {classStudents.length}
                    </td>
                    <td className="py-3.5 px-4">
                      {cls.jenjang === 'PAUD' ? (
                        <span className="text-slate-700 dark:text-slate-300 font-medium">
                          Rapor Narasi Fase Fondasi
                        </span>
                      ) : (
                        <div className="space-y-1 max-w-[160px]">
                          <div className="flex items-center justify-between font-mono tabular-nums text-[11px]">
                            <span className="text-slate-700 dark:text-slate-300">{pct}% tersinkron</span>
                            <span className="text-slate-400 dark:text-slate-500">
                              {syncedCount}/{totalExpected}
                            </span>
                          </div>
                          <div className="w-full h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-[#0d47a1] dark:bg-blue-500"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      {cls.isFinalSentToAdmin ? (
                        <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700 dark:text-emerald-400">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Diterima Final
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 font-medium text-amber-700 dark:text-amber-400">
                          <Clock className="w-3.5 h-3.5" />
                          Menunggu Wali Kelas
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      {cls.isLockedByAdmin ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-red-700 dark:text-red-400">
                          <Lock className="w-3.5 h-3.5" />
                          Terkunci
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 font-medium text-slate-600 dark:text-slate-400">
                          <Unlock className="w-3.5 h-3.5" />
                          Terbuka
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => toggleLockClass(cls.id)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-md border transition-colors whitespace-nowrap cursor-pointer ${
                            cls.isLockedByAdmin
                              ? 'border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 hover:bg-amber-100 dark:hover:bg-amber-900/50'
                              : 'border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:border-[#0d47a1] dark:hover:border-blue-400'
                          }`}
                        >
                          {cls.isLockedByAdmin ? (
                            <>
                              <Unlock className="w-3.5 h-3.5" />
                              Buka Kunci
                            </>
                          ) : (
                            <>
                              <Lock className="w-3.5 h-3.5" />
                              Kunci Nilai
                            </>
                          )}
                        </button>

                        {cls.jenjang !== 'PAUD' && (
                          <button
                            type="button"
                            onClick={() => onOpenLeger(cls.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 hover:border-[#0d47a1] dark:hover:border-blue-400 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                          >
                            <FileSpreadsheet className="w-3.5 h-3.5" />
                            Leger
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => onOpenPrintRapor(cls.id)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-[#0d47a1] hover:bg-[#09367c] rounded-md transition-colors whitespace-nowrap cursor-pointer"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          Cetak Rapor
                        </button>
                      </div>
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
