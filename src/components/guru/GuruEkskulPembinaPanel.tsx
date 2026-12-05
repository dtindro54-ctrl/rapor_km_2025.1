import { useMemo, useState } from 'react';
import { CheckCircle2, Clock, Compass, Lock, Save, Sparkles } from 'lucide-react';
import {
  ERaporStore,
  generateEkskulDeskripsi,
  resolveEkskulAssignedClasses,
} from '../../store/useERaporStore';
import { PredikatEkskul } from '../../types/erapor';

interface GuruEkskulPembinaPanelProps {
  store: ERaporStore;
}

const PREDIKAT_OPTIONS: PredikatEkskul[] = ['Sangat Baik', 'Baik', 'Cukup', 'Kurang'];

export function GuruEkskulPembinaPanel({ store }: GuruEkskulPembinaPanelProps) {
  const {
    state,
    currentUser,
    upsertStudentEkskulByPembina,
    bulkFillEkskulByPembina,
    syncEkskulByPembina,
    onlineStatus,
  } = store;

  const myAssignments = useMemo(() => {
    if (!currentUser) return [];
    if (currentUser.role === 'ADMIN') return state.ekskulPlottings;
    return state.ekskulPlottings.filter((p) => p.teacherId === currentUser.id);
  }, [state.ekskulPlottings, currentUser]);

  const [selectedAssignmentId, setSelectedAssignmentId] = useState<string>(
    myAssignments[0]?.id ?? ''
  );

  const activeAssignment =
    myAssignments.find((a) => a.id === selectedAssignmentId) ?? myAssignments[0];

  const assignedClasses = useMemo(() => {
    if (!activeAssignment) return [];
    return resolveEkskulAssignedClasses(activeAssignment, state.classes);
  }, [activeAssignment, state.classes]);

  const [selectedClassId, setSelectedClassId] = useState<string>(assignedClasses[0]?.id ?? '');
  const activeClass =
    assignedClasses.find((c) => c.id === selectedClassId) ?? assignedClasses[0];

  const [quickPredikat, setQuickPredikat] = useState<PredikatEkskul>('Baik');

  const activeEkskul = state.ekskulOptions.find((e) => e.id === activeAssignment?.ekskulId);

  const classStudents = useMemo(() => {
    if (!activeClass) return [];
    return state.students.filter((s) => s.classId === activeClass.id);
  }, [state.students, activeClass]);

  const studentRows = useMemo(() => {
    if (!activeEkskul) return [];
    return classStudents.map((student) => {
      const waliRec = state.waliRecords.find((r) => r.studentId === student.id);
      const eksRec = waliRec?.ekskul.find((e) => e.ekskulId === activeEkskul.id);
      return {
        student,
        eksRec,
        isFilled: Boolean(eksRec && eksRec.keterangan.trim().length > 0),
      };
    });
  }, [classStudents, state.waliRecords, activeEkskul]);

  const filledCount = studentRows.filter((r) => r.isFilled).length;
  const emptyCount = studentRows.length - filledCount;
  const isLocked = activeClass?.isLockedByAdmin ?? false;

  const pendingEkskulQueue = useMemo(() => {
    if (!activeClass || !activeEkskul) return undefined;
    return (state.syncQueue ?? []).find(
      (q) =>
        q.type === 'GURU_NILAI_EKSKUL' &&
        q.status === 'PENDING' &&
        q.classId === activeClass.id &&
        q.ekskulId === activeEkskul.id
    );
  }, [state.syncQueue, activeClass, activeEkskul]);

  if (myAssignments.length === 0 || !activeAssignment || !activeEkskul) {
    return (
      <div className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg p-8 text-center space-y-2">
        <Compass className="w-8 h-8 text-slate-400 mx-auto" />
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          Belum Ada Penugasan Pembina Ekstrakurikuler
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
          Hubungi Admin / Operator Sekolah untuk menugaskan akun Anda sebagai Pembina Pendidikan Kepramukaan atau ekstrakurikuler pilihan melalui menu Plotting Multi-Mapel.
        </p>
      </div>
    );
  }

  const handlePredikatChange = (
    studentId: string,
    nextPredikat: PredikatEkskul,
    existingKeterangan: string
  ) => {
    if (!activeClass || isLocked) return;
    const nextKeterangan =
      existingKeterangan.trim().length > 0
        ? existingKeterangan
        : generateEkskulDeskripsi(activeEkskul.id, activeEkskul.nama, nextPredikat);
    upsertStudentEkskulByPembina(
      studentId,
      activeClass.id,
      activeEkskul.id,
      nextPredikat,
      nextKeterangan,
      true
    );
  };

  const handleDeskripsiChange = (
    studentId: string,
    currentPredikat: PredikatEkskul,
    nextKeterangan: string
  ) => {
    if (!activeClass || isLocked) return;
    upsertStudentEkskulByPembina(
      studentId,
      activeClass.id,
      activeEkskul.id,
      currentPredikat,
      nextKeterangan,
      true
    );
  };

  const handleAutoSingleDeskripsi = (studentId: string, currentPredikat: PredikatEkskul) => {
    if (!activeClass || isLocked) return;
    const autoText = generateEkskulDeskripsi(activeEkskul.id, activeEkskul.nama, currentPredikat);
    upsertStudentEkskulByPembina(
      studentId,
      activeClass.id,
      activeEkskul.id,
      currentPredikat,
      autoText,
      true
    );
  };

  const handleConfirmSync = () => {
    if (!activeClass || !activeEkskul || isLocked) return;
    void syncEkskulByPembina(activeClass.id, activeEkskul.id);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#0d47a1] dark:text-blue-400">
            Peran Ganda Guru · Pembina Ekstrakurikuler
          </p>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100 tracking-tight mt-1">
            Input Nilai Kepramukaan & Ekstrakurikuler
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Predikat dan deskripsi capaian yang Anda simpan langsung tersinkron otomatis ke dashboard Wali Kelas dan dokumen Cetak Rapor Final.
          </p>
          {pendingEkskulQueue && (
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 dark:text-amber-400 mt-1.5">
              <Clock className="w-3.5 h-3.5" />
              Menunggu Koneksi (Antrean Kirim ·{' '}
              {new Date(pendingEkskulQueue.queuedAt).toLocaleTimeString('id-ID', {
                hour: '2-digit',
                minute: '2-digit',
              })}
              ) — otomatis tersinkron saat Online
            </p>
          )}
        </div>

        <button
          type="button"
          disabled={isLocked || !activeClass}
          onClick={handleConfirmSync}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0d47a1] hover:bg-[#09367c] disabled:opacity-50 rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Save className="w-3.5 h-3.5" />
          {onlineStatus.isOnline
            ? 'Simpan & Sinkronkan ke Rapor'
            : 'Simpan & Antrekan Kirim (Offline)'}
        </button>
      </div>

      {/* Selector & Quick Bulk Fill Bar */}
      <section className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
          <div className="md:col-span-5">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Ekstrakurikuler Binaan ({myAssignments.length} Penugasan)
            </label>
            <select
              value={activeAssignment.id}
              onChange={(e) => {
                const nextId = e.target.value;
                setSelectedAssignmentId(nextId);
                const nextAssign = myAssignments.find((a) => a.id === nextId);
                if (nextAssign) {
                  const nextClasses = resolveEkskulAssignedClasses(nextAssign, state.classes);
                  setSelectedClassId(nextClasses[0]?.id ?? '');
                }
              }}
              className="w-full px-3 py-2 text-sm font-medium border border-slate-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0d47a1]"
            >
              {myAssignments.map((assign) => {
                const opt = state.ekskulOptions.find((o) => o.id === assign.ekskulId);
                return (
                  <option key={assign.id} value={assign.id}>
                    {opt?.nama ?? assign.ekskulId} {opt?.wajib ? '(Wajib Nasional)' : '(Pilihan)'}
                  </option>
                );
              })}
            </select>
          </div>

          <div className="md:col-span-4">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Rombel / Kelas Binaan ({assignedClasses.length} Kelas)
            </label>
            <select
              value={activeClass?.id ?? ''}
              onChange={(e) => setSelectedClassId(e.target.value)}
              className="w-full px-3 py-2 text-sm font-medium border border-slate-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0d47a1]"
            >
              {assignedClasses.map((cls) => (
                <option key={cls.id} value={cls.id}>
                  Kelas {cls.nama} · {cls.fase} ({cls.jenjang})
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3 flex items-center justify-between md:justify-end gap-4 text-xs font-mono tabular-nums py-2">
            <div>
              <span className="text-slate-500 dark:text-slate-400">Tersinkron: </span>
              <strong className="text-emerald-700 dark:text-emerald-400">
                {filledCount}/{studentRows.length}
              </strong>
            </div>
            <div>
              <span className="text-slate-500 dark:text-slate-400">Kosong: </span>
              <strong className="text-slate-900 dark:text-slate-100">{emptyCount}</strong>
            </div>
          </div>
        </div>

        {/* Isi Cepat Predikat & Deskripsi Otomatis */}
        <div className="pt-4 border-t border-slate-200 dark:border-slate-700 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
            <Sparkles className="w-4 h-4 text-[#0d47a1] dark:text-blue-400 shrink-0" />
            <span>
              <strong className="text-slate-900 dark:text-slate-100">
                Isi Cepat 1 Kelas Sekaligus:
              </strong>{' '}
              Terapkan predikat & deskripsi capaian Kurikulum Merdeka otomatis.
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={quickPredikat}
              disabled={isLocked || !activeClass}
              onChange={(e) => setQuickPredikat(e.target.value as PredikatEkskul)}
              className="px-3 py-1.5 text-xs font-semibold border border-slate-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
            >
              {PREDIKAT_OPTIONS.map((p) => (
                <option key={p} value={p}>
                  Predikat: {p}
                </option>
              ))}
            </select>

            <button
              type="button"
              disabled={isLocked || !activeClass}
              onClick={() =>
                activeClass &&
                bulkFillEkskulByPembina(activeClass.id, activeEkskul.id, quickPredikat, 'empty-only')
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0d47a1] dark:text-blue-300 bg-[#e8f0fe] dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 disabled:opacity-50 rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Isi yang Kosong
            </button>

            <button
              type="button"
              disabled={isLocked || !activeClass}
              onClick={() =>
                activeClass &&
                bulkFillEkskulByPembina(activeClass.id, activeEkskul.id, quickPredikat, 'all')
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-600 disabled:opacity-50 rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Terapkan ke Semua Siswa
            </button>
          </div>
        </div>
        {/* Acuan Capaian Pembinaan Tersinkron dari Master CP/TP Admin */}
        {(() => {
          const syncedMaster = state.masterCPTP.find((m) => m.subjectId === activeEkskul.id);
          if (!syncedMaster || (syncedMaster.daftarTP.length === 0 && !syncedMaster.capaianPembelajaran.trim())) {
            return null;
          }
          return (
            <div className="pt-4 border-t border-slate-200 dark:border-slate-700 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold text-[#0d47a1] dark:text-blue-400">
                  Acuan Capaian Pembinaan dari Admin ({syncedMaster.fase} · {syncedMaster.alokasiWaktu})
                </p>
                <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  {syncedMaster.daftarTP.length} Target Capaian Tersinkron
                </span>
              </div>
              {syncedMaster.capaianPembelajaran.trim() && (
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {syncedMaster.capaianPembelajaran}
                </p>
              )}
              {syncedMaster.daftarTP.length > 0 && (
                <ul className="grid grid-cols-1 md:grid-cols-2 gap-1.5 text-[11px] text-slate-700 dark:text-slate-300">
                  {syncedMaster.daftarTP.slice(0, 6).map((tp) => (
                    <li
                      key={tp.id}
                      className="px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50"
                    >
                      <span className="font-mono font-semibold text-[#0d47a1] dark:text-blue-400">
                        {tp.kode}
                      </span>{' '}
                      · {tp.deskripsi}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          );
        })()}
      </section>

      {isLocked && (
        <div className="bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/70 rounded-lg px-4 py-3 flex items-center gap-2 text-xs text-red-800 dark:text-red-300">
          <Lock className="w-4 h-4 shrink-0" />
          Rombel {activeClass?.nama} sedang dikunci oleh Admin Sekolah. Hubungi Admin untuk membuka kunci jika diperlukan perubahan nilai ekstrakurikuler.
        </div>
      )}

      {/* Grading Table */}
      <section className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-slate-50/60 dark:bg-slate-800/60">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Daftar Penilaian {activeEkskul.nama} — Kelas {activeClass?.nama ?? '-'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {activeEkskul.wajib
                ? 'Ekstrakurikuler Wajib Nasional (otomatis tercantum pada setiap rapor siswa)'
                : 'Ekstrakurikuler Pilihan · Siswa yang dinilai otomatis tampil di bagian Ekstrakurikuler rapor'}
            </p>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            Pembina: {currentUser?.nama}
          </p>
        </div>

        {studentRows.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
            Tidak ada data peserta didik pada rombel ini.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300">
                  <th className="py-2.5 px-4 font-semibold w-12 text-center">No</th>
                  <th className="py-2.5 px-4 font-semibold w-56">Peserta Didik</th>
                  <th className="py-2.5 px-4 font-semibold w-44">Predikat</th>
                  <th className="py-2.5 px-4 font-semibold">Deskripsi Capaian</th>
                  <th className="py-2.5 px-4 font-semibold w-40">Status Sinkron</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-700/70">
                {studentRows.map(({ student, eksRec, isFilled }, idx) => {
                  const predikat: PredikatEkskul = eksRec?.predikat ?? 'Baik';
                  const keterangan = eksRec?.keterangan ?? '';

                  return (
                    <tr
                      key={student.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 align-top"
                    >
                      <td className="py-3 px-4 text-center font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        {idx + 1}
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-semibold text-slate-900 dark:text-slate-100">
                          {student.nama}
                        </p>
                        <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 mt-0.5">
                          NISN {student.nisn} · {student.jenisKelamin}
                        </p>
                      </td>
                      <td className="py-3 px-4">
                        <select
                          disabled={isLocked}
                          value={predikat}
                          onChange={(e) =>
                            handlePredikatChange(
                              student.id,
                              e.target.value as PredikatEkskul,
                              keterangan
                            )
                          }
                          className="w-full px-2.5 py-2 text-xs font-semibold border border-slate-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 disabled:opacity-50 focus:outline-none focus:border-[#0d47a1]"
                        >
                          {PREDIKAT_OPTIONS.map((p) => (
                            <option key={p} value={p}>
                              {p}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3 px-4 space-y-1.5">
                        <textarea
                          rows={2}
                          disabled={isLocked}
                          value={keterangan}
                          placeholder={`Ketik deskripsi capaian ${activeEkskul.nama} atau klik Auto-Deskripsi...`}
                          onChange={(e) =>
                            handleDeskripsiChange(student.id, predikat, e.target.value)
                          }
                          className="w-full px-3 py-1.5 text-xs border border-slate-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 disabled:opacity-50 focus:outline-none focus:border-[#0d47a1]"
                        />
                        <div className="flex items-center justify-end">
                          <button
                            type="button"
                            disabled={isLocked}
                            onClick={() => handleAutoSingleDeskripsi(student.id, predikat)}
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-[#0d47a1] dark:text-blue-400 hover:underline disabled:opacity-50 cursor-pointer whitespace-nowrap"
                          >
                            <Sparkles className="w-3 h-3" />
                            Auto-Deskripsi ({predikat})
                          </button>
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        {isFilled ? (
                          <div className="space-y-0.5">
                            <p className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-400">
                              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                              <span>Tersinkron ke Rapor</span>
                            </p>
                            {eksRec?.pembinaNama && (
                              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                Oleh: {eksRec.pembinaNama}
                              </p>
                            )}
                          </div>
                        ) : (
                          <p className="text-slate-500 dark:text-slate-400 font-medium">
                            Belum diisi
                          </p>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
