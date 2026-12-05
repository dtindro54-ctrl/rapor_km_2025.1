import React, { useEffect, useMemo, useState } from 'react';
import { Compass, Plus, Trash2, UserCheck } from 'lucide-react';
import { ERaporStore, resolveEkskulAssignedClasses } from '../../store/useERaporStore';
import { EkskulPembinaScope } from '../../types/erapor';
import { RombelFilterBar } from '../common/RombelFilterBar';
import { getRombelKelompokFilterLabel } from '../../utils/dapodikParser';

interface AdminTeacherPlottingProps {
  store: ERaporStore;
}

export function AdminTeacherPlotting({ store }: AdminTeacherPlottingProps) {
  const {
    state,
    addPlotting,
    removePlotting,
    addEkskulPlotting,
    removeEkskulPlotting,
    pushToast,
  } = store;

  const teachingUsers = useMemo(
    () => state.users.filter((u) => u.role === 'GURU' || u.role === 'WALI_KELAS'),
    [state.users]
  );
  const [teacherId, setTeacherId] = useState<string>(teachingUsers[0]?.id ?? '');
  const [subjectId, setSubjectId] = useState<string>('');

  // 3-Level Cascading Filter (Tingkat -> Peminatan/Konsentrasi -> Nama Rombel)
  const [tingkatFilter, setTingkatFilter] = useState<string>('ALL');
  const [kelompokFilter, setKelompokFilter] = useState<string>('ALL');
  const [classId, setClassId] = useState<string>(state.classes[0]?.id ?? '');

  // Dual-Role: Mapel & Pembina Ekstrakurikuler checkboxes
  const [assignMapel, setAssignMapel] = useState<boolean>(true);
  const [assignEkskul, setAssignEkskul] = useState<boolean>(false);
  const [ekskulId, setEkskulId] = useState<string>('eks-pramuka');
  const [ekskulScope, setEkskulScope] = useState<EkskulPembinaScope>('ALL_NON_PAUD');

  const nonPaudClasses = useMemo(
    () => state.classes.filter((c) => c.jenjang !== 'PAUD'),
    [state.classes]
  );

  const availableTingkats = useMemo(
    () => Array.from(new Set(nonPaudClasses.map((c) => c.tingkat))),
    [nonPaudClasses]
  );

  const [ekskulTingkat, setEkskulTingkat] = useState<string>(availableTingkats[0] ?? '7');
  const [ekskulClassIds, setEkskulClassIds] = useState<string[]>(() =>
    nonPaudClasses.slice(0, 1).map((c) => c.id)
  );

  const selectedClass = state.classes.find((c) => c.id === classId) ?? state.classes[0];

  const activeJenjang = selectedClass?.jenjang ?? state.school.jenjang;

  const sortedSubjects = useMemo(() => {
    const recommended = new Set(selectedClass?.curriculumSubjectIds ?? []);
    return state.subjects
      .filter((s) => s.jenjang.includes(activeJenjang))
      .sort((a, b) => {
        const aRec = recommended.has(a.id) ? 0 : 1;
        const bRec = recommended.has(b.id) ? 0 : 1;
        if (aRec !== bRec) return aRec - bRec;
        return a.urutan - b.urutan;
      });
  }, [state.subjects, selectedClass, activeJenjang]);

  useEffect(() => {
    if (!teachingUsers.some((u) => u.id === teacherId)) {
      setTeacherId(teachingUsers[0]?.id ?? '');
    }
  }, [teachingUsers, teacherId]);

  useEffect(() => {
    if (!state.classes.some((c) => c.id === classId)) {
      setClassId(state.classes[0]?.id ?? '');
    }
  }, [state.classes, classId]);

  useEffect(() => {
    if (!sortedSubjects.some((s) => s.id === subjectId)) {
      setSubjectId(sortedSubjects[0]?.id ?? '');
    }
  }, [sortedSubjects, subjectId]);

  const filteredClassIdSet = useMemo(() => {
    const matched = state.classes.filter((c) => {
      if (tingkatFilter !== 'ALL' && c.tingkat !== tingkatFilter) return false;
      if (kelompokFilter !== 'ALL' && getRombelKelompokFilterLabel(c) !== kelompokFilter) {
        return false;
      }
      return true;
    });
    return new Set(matched.map((c) => c.id));
  }, [state.classes, tingkatFilter, kelompokFilter]);

  const toggleEkskulClassId = (cid: string) => {
    setEkskulClassIds((prev) =>
      prev.includes(cid) ? prev.filter((id) => id !== cid) : [...prev, cid]
    );
  };

  const handleAssign = (e: React.FormEvent) => {
    e.preventDefault();
    if (!teacherId) return;

    if (!assignMapel && !assignEkskul) {
      pushToast(
        'warning',
        'Pilih minimal satu jenis penugasan',
        'Centang Penugasan Mata Pelajaran dan/atau Pembina Ekstrakurikuler.'
      );
      return;
    }

    if (assignMapel && subjectId && selectedClass) {
      addPlotting(teacherId, subjectId, selectedClass.id);
    }

    if (assignEkskul && ekskulId) {
      const effectiveTingkat = availableTingkats.includes(ekskulTingkat)
        ? ekskulTingkat
        : availableTingkats[0] ?? '';
      addEkskulPlotting(teacherId, ekskulId, ekskulScope, {
        tingkat: effectiveTingkat,
        classIds: ekskulClassIds,
      });
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium text-[#0d47a1] dark:text-blue-400">
          Modul Admin / Operator Sekolah
        </p>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100 tracking-tight mt-1">
          Plotting Guru Multi-Mapel & Pembina Ekstrakurikuler
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
          Tugaskan satu akun guru untuk mengampu beberapa mata pelajaran sekaligus dan/atau sebagai Pembina Ekstrakurikuler (termasuk Pendidikan Kepramukaan Wajib) lintas rombel.
        </p>
      </div>

      {/* Cascading Rombel Selector + Assignment Form */}
      <form
        onSubmit={handleAssign}
        className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg p-5 space-y-4"
      >
        <RombelFilterBar
          classes={state.classes}
          tingkatFilter={tingkatFilter}
          kelompokFilter={kelompokFilter}
          selectedClassId={selectedClass?.id ?? ''}
          onTingkatChange={setTingkatFilter}
          onKelompokChange={setKelompokFilter}
          onClassChange={setClassId}
        />

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end pt-3 border-t border-slate-100 dark:border-slate-700">
          <div className="md:col-span-5">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Akun Guru / Pendidik ({teachingUsers.length} GTK)
            </label>
            <select
              value={teacherId}
              onChange={(e) => setTeacherId(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0d47a1]"
            >
              {teachingUsers.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.nama} {u.statusKepegawaian ? `(${u.statusKepegawaian})` : ''}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-5">
            <div className="flex items-center justify-between gap-2 mb-1">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={assignMapel}
                  onChange={(e) => setAssignMapel(e.target.checked)}
                  className="w-3.5 h-3.5 rounded border-slate-300 dark:border-slate-600 text-[#0d47a1] focus:ring-[#0d47a1]"
                />
                <span>Mata Pelajaran (untuk {selectedClass?.nama ?? '-'})</span>
              </label>
            </div>
            <select
              value={subjectId}
              disabled={!assignMapel || sortedSubjects.length === 0}
              onChange={(e) => setSubjectId(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 disabled:opacity-50 focus:outline-none focus:border-[#0d47a1]"
            >
              {sortedSubjects.length === 0 ? (
                <option value="">-- Belum ada mapel untuk jenjang ini --</option>
              ) : (
                sortedSubjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    [{s.kode}] {s.nama} — {s.kelompok}
                  </option>
                ))
              )}
            </select>
          </div>

          <div className="md:col-span-2">
            <button
              type="submit"
              disabled={!teacherId || (assignMapel && !selectedClass && !assignEkskul)}
              className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0d47a1] hover:bg-[#09367c] disabled:opacity-50 disabled:cursor-not-allowed rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              Tugaskan
            </button>
          </div>
        </div>

        {/* Dual Role: Pembina Ekstrakurikuler Assignment Section */}
        <div className="pt-4 border-t border-slate-200 dark:border-slate-700 space-y-3">
          <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={assignEkskul}
              onChange={(e) => setAssignEkskul(e.target.checked)}
              className="w-4 h-4 rounded border-slate-300 dark:border-slate-600 text-[#0d47a1] focus:ring-[#0d47a1]"
            />
            <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
              Tugaskan sebagai Pembina Ekstrakurikuler (termasuk Pendidikan Kepramukaan Wajib)
            </span>
          </label>

          {assignEkskul && (
            <div className="pl-6 space-y-3">
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                <div className="md:col-span-5">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Jenis Ekstrakurikuler
                  </label>
                  <select
                    value={ekskulId}
                    onChange={(e) => setEkskulId(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0d47a1]"
                  >
                    {state.ekskulOptions.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.nama} {opt.wajib ? '(Wajib Nasional)' : '(Pilihan)'}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-4">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Cakupan Rombel / Tingkat Binaan
                  </label>
                  <select
                    value={ekskulScope}
                    onChange={(e) => setEkskulScope(e.target.value as EkskulPembinaScope)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0d47a1]"
                  >
                    <option value="ALL_NON_PAUD">
                      Seluruh Rombel Sekolah ({nonPaudClasses.length} Rombel)
                    </option>
                    <option value="TINGKAT">Seluruh Rombel pada Tingkat Tertentu</option>
                    <option value="CLASSES">Pilih Rombel Tertentu</option>
                  </select>
                </div>

                {ekskulScope === 'TINGKAT' && (
                  <div className="md:col-span-3">
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Pilih Tingkat Kelas
                    </label>
                    <select
                      value={ekskulTingkat}
                      onChange={(e) => setEkskulTingkat(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0d47a1]"
                    >
                      {availableTingkats.map((t) => {
                        const count = nonPaudClasses.filter((c) => c.tingkat === t).length;
                        return (
                          <option key={t} value={t}>
                            Tingkat {t} ({count} rombel)
                          </option>
                        );
                      })}
                    </select>
                  </div>
                )}
              </div>

              {ekskulScope === 'CLASSES' && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      Centang Rombel Binaan ({ekskulClassIds.length} dipilih):
                    </span>
                    <div className="flex items-center gap-3 text-xs">
                      <button
                        type="button"
                        onClick={() => setEkskulClassIds(nonPaudClasses.map((c) => c.id))}
                        className="font-medium text-[#0d47a1] dark:text-blue-400 hover:underline cursor-pointer whitespace-nowrap"
                      >
                        Pilih Semua
                      </button>
                      <button
                        type="button"
                        onClick={() => setEkskulClassIds([])}
                        className="font-medium text-slate-500 dark:text-slate-400 hover:underline cursor-pointer whitespace-nowrap"
                      >
                        Kosongkan
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                    {nonPaudClasses.map((cls) => {
                      const checked = ekskulClassIds.includes(cls.id);
                      return (
                        <label
                          key={cls.id}
                          className={`flex items-center gap-2 px-3 py-2 text-xs rounded-md border cursor-pointer transition-colors ${
                            checked
                              ? 'border-[#0d47a1] bg-[#e8f0fe]/60 dark:bg-blue-950/40 text-slate-900 dark:text-slate-100 font-semibold'
                              : 'border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-900/50 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-600'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleEkskulClassId(cls.id)}
                            className="w-3.5 h-3.5 rounded border-slate-300 dark:border-slate-600 text-[#0d47a1]"
                          />
                          <span className="truncate">
                            {cls.nama} · {cls.fase}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Setelah ditugaskan, menu <strong className="text-slate-700 dark:text-slate-200">Input Nilai Pramuka / Ekskul</strong> otomatis muncul di akun guru tersebut dan hasilnya langsung tersinkron ke Wali Kelas serta Cetak Rapor Final.
              </p>
            </div>
          )}
        </div>
      </form>

      {/* Grouped Summary per Teacher */}
      <div className="space-y-4">
        {teachingUsers.map((teacher) => {
          const allTeacherPlots = state.plottings.filter((p) => p.teacherId === teacher.id);
          const teacherPlots = allTeacherPlots.filter((p) => filteredClassIdSet.has(p.classId));
          const uniqueSubjects = new Set(teacherPlots.map((p) => p.subjectId)).size;
          const teacherEkskuls = state.ekskulPlottings.filter((e) => e.teacherId === teacher.id);

          return (
            <section
              key={teacher.id}
              className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg overflow-hidden"
            >
              <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-slate-50/60 dark:bg-slate-800/60">
                <div className="flex items-center gap-3">
                  <UserCheck className="w-4 h-4 text-[#0d47a1] dark:text-blue-400 shrink-0" />
                  <div>
                    <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {teacher.nama}
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                      NIP {teacher.nip}
                      {teacher.nuptk && teacher.nuptk !== '-' ? ` · NUPTK ${teacher.nuptk}` : ''} ·{' '}
                      {teacher.jabatan}
                    </p>
                  </div>
                </div>
                <div className="text-xs text-slate-600 dark:text-slate-300 font-mono tabular-nums">
                  Mengampu{' '}
                  <strong className="text-[#0d47a1] dark:text-blue-400">{uniqueSubjects} Mapel</strong>{' '}
                  · {teacherPlots.length} Rombel terfilter
                  {teacherEkskuls.length > 0 && (
                    <>
                      {' '}
                      ·{' '}
                      <strong className="text-emerald-700 dark:text-emerald-400">
                        Pembina {teacherEkskuls.length} Ekskul
                      </strong>
                    </>
                  )}
                </div>
              </div>

              {teacherPlots.length === 0 ? (
                <div className="px-5 py-4 text-xs text-slate-500 dark:text-slate-400">
                  Belum ada penugasan mata pelajaran untuk guru ini pada filter tingkat/peminatan aktif.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400">
                        <th className="py-2 px-5 font-medium w-24">Kode</th>
                        <th className="py-2 px-5 font-medium">Mata Pelajaran</th>
                        <th className="py-2 px-5 font-medium">Rombel / Peminatan / Konsentrasi</th>
                        <th className="py-2 px-5 font-medium w-28">Kelompok</th>
                        <th className="py-2 px-5 font-medium text-right w-20">Hapus</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-700/70">
                      {teacherPlots.map((plot) => {
                        const subj = state.subjects.find((s) => s.id === plot.subjectId);
                        const cls = state.classes.find((c) => c.id === plot.classId);

                        return (
                          <tr key={plot.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                            <td className="py-2.5 px-5 font-mono text-slate-600 dark:text-slate-400">
                              {subj?.kode ?? '-'}
                            </td>
                            <td className="py-2.5 px-5 font-medium text-slate-900 dark:text-slate-100">
                              {subj?.nama ?? '-'}
                            </td>
                            <td className="py-2.5 px-5 text-slate-700 dark:text-slate-300">
                              <span className="font-semibold text-slate-900 dark:text-slate-100">
                                {cls?.nama ?? '-'}
                              </span>
                              {cls && (
                                <span className="text-slate-500 dark:text-slate-400">
                                  {' '}
                                  · {cls.fase} · {getRombelKelompokFilterLabel(cls)}
                                </span>
                              )}
                            </td>
                            <td className="py-2.5 px-5 text-slate-600 dark:text-slate-400">
                              {subj?.kelompok ?? '-'}
                            </td>
                            <td className="py-2.5 px-5 text-right">
                              <button
                                type="button"
                                onClick={() => removePlotting(plot.id)}
                                className="text-slate-400 hover:text-red-700 dark:hover:text-red-400 p-1 rounded cursor-pointer"
                                title="Hapus plotting"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Pembina Ekstrakurikuler Assignments for this Teacher */}
              {teacherEkskuls.length > 0 && (
                <div className="border-t border-slate-200 dark:border-slate-700 bg-slate-50/40 dark:bg-slate-900/30">
                  <div className="px-5 py-2.5 border-b border-slate-200/70 dark:border-slate-700/70 flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
                    <Compass className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span>Penugasan Pembina Ekstrakurikuler</span>
                  </div>
                  <div className="divide-y divide-slate-100 dark:divide-slate-700/70">
                    {teacherEkskuls.map((assignment) => {
                      const opt = state.ekskulOptions.find((o) => o.id === assignment.ekskulId);
                      const resolvedClasses = resolveEkskulAssignedClasses(assignment, state.classes);
                      const scopeSummary =
                        assignment.scopeType === 'ALL_NON_PAUD'
                          ? `Seluruh Rombel Sekolah (${resolvedClasses.length} kelas)`
                          : assignment.scopeType === 'TINGKAT'
                          ? `Seluruh Tingkat ${assignment.tingkat} (${resolvedClasses.length} kelas)`
                          : `Rombel Pilihan (${resolvedClasses.length} kelas)`;

                      return (
                        <div
                          key={assignment.id}
                          className="px-5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                        >
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-900 dark:text-slate-100">
                              {opt?.nama ?? assignment.ekskulId}{' '}
                              <span className="font-normal text-slate-500 dark:text-slate-400">
                                · {opt?.wajib ? 'Ekskul Wajib Nasional' : 'Ekskul Pilihan'}
                              </span>
                            </p>
                            <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
                              {scopeSummary}
                              {resolvedClasses.length > 0 && (
                                <>
                                  {' — '}
                                  <span className="text-slate-700 dark:text-slate-300">
                                    {resolvedClasses.map((c) => c.nama).join(', ')}
                                  </span>
                                </>
                              )}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => removeEkskulPlotting(assignment.id)}
                            className="self-end sm:self-center text-slate-400 hover:text-red-700 dark:hover:text-red-400 p-1 rounded cursor-pointer shrink-0"
                            title="Hapus penugasan pembina ekstrakurikuler"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}

