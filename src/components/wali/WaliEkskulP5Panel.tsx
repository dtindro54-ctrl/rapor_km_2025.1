import { useEffect, useMemo, useState } from 'react';
import { Compass, Plus, Trash2, Save, Lock } from 'lucide-react';
import { ERaporStore, getAccessibleClassesForUser } from '../../store/useERaporStore';
import { NilaiP5, PredikatEkskul, StudentWaliRecord } from '../../types/erapor';
import { getDefaultKenaikanForClass } from '../../utils/raporUtils';

interface WaliEkskulP5PanelProps {
  store: ERaporStore;
}

const PREDIKAT_OPTIONS: PredikatEkskul[] = ['Sangat Baik', 'Baik', 'Cukup', 'Kurang'];
const P5_SCALE: { value: NilaiP5; label: string }[] = [
  { value: 'MB', label: 'MB (Mulai Berkembang)' },
  { value: 'SB', label: 'SB (Sedang Berkembang)' },
  { value: 'BSH', label: 'BSH (Berkembang Sesuai Harapan)' },
  { value: 'SAB', label: 'SAB (Sangat Berkembang)' },
];

export function WaliEkskulP5Panel({ store }: WaliEkskulP5PanelProps) {
  const { state, currentUser, activeSessionRole, updateWaliRecord, pushToast } = store;

  const nonPaudClasses = useMemo(
    () =>
      getAccessibleClassesForUser(currentUser, state, {
        activeSessionRole,
        excludePaud: true,
        allowKoordinatorP5All: true,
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

  const classStudents = useMemo(
    () => state.students.filter((s) => s.classId === selectedClassId),
    [state.students, selectedClassId]
  );

  const [selectedStudentId, setSelectedStudentId] = useState<string>(classStudents[0]?.id ?? '');

  useEffect(() => {
    if (!classStudents.some((s) => s.id === selectedStudentId)) {
      setSelectedStudentId(classStudents[0]?.id ?? '');
    }
  }, [classStudents, selectedStudentId]);

  const activeStudent =
    classStudents.find((s) => s.id === selectedStudentId) ?? classStudents[0];
  const activeClass = state.classes.find((c) => c.id === selectedClassId);
  const isLocked = activeClass?.isLockedByAdmin ?? false;

  const firstOptionalEkskul =
    state.ekskulOptions.find((o) => !o.wajib)?.id ?? state.ekskulOptions[0]?.id ?? '';
  const [newEkskulId, setNewEkskulId] = useState<string>(firstOptionalEkskul);

  const currentRecord: StudentWaliRecord = useMemo(() => {
    const found = state.waliRecords.find((r) => r.studentId === activeStudent?.id);
    if (found) return found;
    return {
      studentId: activeStudent?.id ?? '',
      classId: selectedClassId,
      ekskul: [
        {
          ekskulId: 'eks-pramuka',
          namaEkskul: 'Pendidikan Kepramukaan',
          wajib: true,
          predikat: 'Baik',
          keterangan: 'Aktif mengikuti latihan kepramukaan rutin dan menunjukkan disiplin regu yang baik.',
        },
      ],
      p5: state.p5Projects.map((proj) => ({
        projectId: proj.id,
        nilaiDimensi: Object.fromEntries(proj.dimensi.map((d) => [d.id, 'BSH' as NilaiP5])),
        catatanProses: 'Berpartisipasi aktif dan kooperatif dalam pelaksanaan projek.',
      })),
      sakit: 0,
      izin: 0,
      alpa: 0,
      catatanWali: '',
      ...getDefaultKenaikanForClass(activeClass),
    };
  }, [state.waliRecords, activeStudent?.id, selectedClassId, state.p5Projects, activeClass]);

  const handleEkskulChange = (
    ekskulId: string,
    field: 'predikat' | 'keterangan',
    value: string
  ) => {
    if (isLocked) return;
    const nextEkskul = currentRecord.ekskul.map((item) =>
      item.ekskulId === ekskulId ? { ...item, [field]: value } : item
    );
    updateWaliRecord({ ...currentRecord, ekskul: nextEkskul }, true);
  };

  const handleAddEkskul = () => {
    if (isLocked) return;
    const opt = state.ekskulOptions.find((o) => o.id === newEkskulId);
    if (!opt) return;
    if (currentRecord.ekskul.some((e) => e.ekskulId === opt.id)) {
      pushToast('warning', 'Ekstrakurikuler sudah ditambahkan untuk siswa ini');
      return;
    }
    const nextEkskul = [
      ...currentRecord.ekskul,
      {
        ekskulId: opt.id,
        namaEkskul: opt.nama,
        wajib: opt.wajib,
        predikat: 'Baik' as PredikatEkskul,
        keterangan: `Mengikuti kegiatan ${opt.nama} dengan baik dan konsisten.`,
      },
    ];
    updateWaliRecord({ ...currentRecord, ekskul: nextEkskul });
  };

  const handleRemoveEkskul = (ekskulId: string) => {
    if (isLocked) return;
    const target = currentRecord.ekskul.find((e) => e.ekskulId === ekskulId);
    if (target?.wajib) {
      pushToast('warning', 'Pendidikan Kepramukaan adalah ekstrakurikuler wajib nasional');
      return;
    }
    const nextEkskul = currentRecord.ekskul.filter((e) => e.ekskulId !== ekskulId);
    updateWaliRecord({ ...currentRecord, ekskul: nextEkskul });
  };

  const handleP5DimensiChange = (projectId: string, dimensiId: string, nilai: NilaiP5) => {
    if (isLocked) return;
    const exists = currentRecord.p5.some((p) => p.projectId === projectId);
    const nextP5 = exists
      ? currentRecord.p5.map((p) =>
          p.projectId === projectId
            ? { ...p, nilaiDimensi: { ...p.nilaiDimensi, [dimensiId]: nilai } }
            : p
        )
      : [
          ...currentRecord.p5,
          { projectId, nilaiDimensi: { [dimensiId]: nilai }, catatanProses: '' },
        ];
    updateWaliRecord({ ...currentRecord, p5: nextP5 }, true);
  };

  const handleP5NoteChange = (projectId: string, catatanProses: string) => {
    if (isLocked) return;
    const nextP5 = currentRecord.p5.map((p) =>
      p.projectId === projectId ? { ...p, catatanProses } : p
    );
    updateWaliRecord({ ...currentRecord, p5: nextP5 }, true);
  };

  if (!activeClass || !activeStudent) {
    return (
      <div className="space-y-4">
        {nonPaudClasses.length > 0 && (
          <div className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg p-4 flex items-center gap-3">
            <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Pilih Rombel:
            </label>
            <select
              value={selectedClassId}
              onChange={(e) => setSelectedClassId(e.target.value)}
              className="px-3 py-1.5 text-xs font-semibold border border-slate-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
            >
              {nonPaudClasses.map((c) => (
                <option key={c.id} value={c.id}>
                  Kelas {c.nama} ({c.jenjang})
                </option>
              ))}
            </select>
          </div>
        )}
        <div className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg p-10 text-center space-y-2">
          <Compass className="w-9 h-9 text-slate-400 mx-auto" />
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {nonPaudClasses.length === 0
              ? 'Belum Ada Rombel untuk Penilaian Ekstrakurikuler & Projek P5'
              : `Belum Ada Peserta Didik pada Kelas ${activeClass?.nama ?? ''}`}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
            {state.school.jenjang === 'PAUD'
              ? 'Penilaian Projek P5 PAUD terintegrasi langsung pada menu "Rapor Narasi PAUD".'
              : 'Unggah data peserta didik melalui menu Impor Dapodik (CSV/Excel) atau pilih rombel yang memiliki siswa.'}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#0d47a1] dark:text-blue-400">Modul Wali Kelas</p>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100 tracking-tight mt-1">
            Penilaian Ekstrakurikuler (Wajib Pramuka) & Projek P5
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Isi predikat ekstrakurikuler serta capaian Projek Penguatan Profil Pelajar Pancasila (MB, SB, BSH, SAB) per peserta didik.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedClassId}
            onChange={(e) => {
              const cid = e.target.value;
              setSelectedClassId(cid);
              const firstStu = state.students.find((s) => s.classId === cid);
              setSelectedStudentId(firstStu?.id ?? '');
            }}
            className="px-3 py-2 text-xs font-semibold border border-slate-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
          >
            {nonPaudClasses.map((c) => (
              <option key={c.id} value={c.id}>
                Kelas {c.nama}
              </option>
            ))}
          </select>

          <select
            value={activeStudent.id}
            onChange={(e) => setSelectedStudentId(e.target.value)}
            className="px-3 py-2 text-xs font-semibold border border-slate-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 min-w-[220px]"
          >
            {classStudents.map((s) => (
              <option key={s.id} value={s.id}>
                {s.nama} ({s.nisn})
              </option>
            ))}
          </select>

          <button
            type="button"
            disabled={isLocked}
            onClick={() => updateWaliRecord(currentRecord)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0d47a1] hover:bg-[#09367c] disabled:opacity-50 rounded-md cursor-pointer whitespace-nowrap"
          >
            <Save className="w-3.5 h-3.5" />
            Simpan Penilaian
          </button>
        </div>
      </div>

      {isLocked && (
        <div className="bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/70 rounded-lg px-4 py-3 flex items-center gap-2 text-xs text-red-800 dark:text-red-300">
          <Lock className="w-4 h-4 shrink-0" />
          Kelas ini sedang dikunci oleh Admin Sekolah. Hubungi Admin untuk membuka kunci jika diperlukan perubahan.
        </div>
      )}

      {/* Section 1: Ekstrakurikuler */}
      <section className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              1. Penilaian Ekstrakurikuler — {activeStudent.nama}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Pendidikan Kepramukaan ditetapkan sebagai ekstrakurikuler wajib nasional. Nilai yang diinput oleh Guru Pembina otomatis tersinkron ke sini dan ke Cetak Rapor Final.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={newEkskulId}
              disabled={isLocked}
              onChange={(e) => setNewEkskulId(e.target.value)}
              className="px-2.5 py-1.5 text-xs border border-slate-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
            >
              {state.ekskulOptions
                .filter((o) => !o.wajib)
                .map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.nama}
                  </option>
                ))}
            </select>
            <button
              type="button"
              disabled={isLocked}
              onClick={handleAddEkskul}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-[#0d47a1] dark:text-blue-300 bg-[#e8f0fe] dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 disabled:opacity-50 rounded-md whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Tambah Ekskul
            </button>
          </div>
        </div>

        <div className="divide-y divide-slate-200 dark:divide-slate-700">
          {currentRecord.ekskul.map((eks) => (
            <div key={eks.ekskulId} className="p-5 grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
              <div className="md:col-span-3">
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {eks.namaEkskul}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {eks.wajib ? 'Ekstrakurikuler Wajib Nasional' : 'Ekstrakurikuler Pilihan'}
                </p>
                {eks.pembinaNama && (
                  <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400 mt-1">
                    Tersinkron dari Pembina: {eks.pembinaNama}
                  </p>
                )}
              </div>
              <div className="md:col-span-3">
                <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Predikat
                </label>
                <select
                  disabled={isLocked}
                  value={eks.predikat}
                  onChange={(e) => handleEkskulChange(eks.ekskulId, 'predikat', e.target.value)}
                  className="w-full px-3 py-2 text-xs font-medium border border-slate-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 disabled:bg-slate-100 dark:disabled:bg-slate-800"
                >
                  {PREDIKAT_OPTIONS.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-5">
                <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Keterangan / Deskripsi Capaian
                </label>
                <textarea
                  rows={2}
                  disabled={isLocked}
                  value={eks.keterangan}
                  onChange={(e) => handleEkskulChange(eks.ekskulId, 'keterangan', e.target.value)}
                  className="w-full px-3 py-1.5 text-xs border border-slate-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 disabled:bg-slate-100 dark:disabled:bg-slate-800 focus:outline-none focus:border-[#0d47a1]"
                />
              </div>
              <div className="md:col-span-1 flex justify-end pt-5">
                {!eks.wajib && (
                  <button
                    type="button"
                    disabled={isLocked}
                    onClick={() => handleRemoveEkskul(eks.ekskulId)}
                    className="text-slate-400 hover:text-red-700 dark:hover:text-red-400 p-1.5 rounded cursor-pointer"
                    title="Hapus ekstrakurikuler"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Section 2: Projek Penguatan Profil Pelajar Pancasila (P5) */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              2. Projek Penguatan Profil Pelajar Pancasila (P5 / Kokurikuler)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Skala Penilaian Nasional: MB (Mulai Berkembang) · SB (Sedang Berkembang) · BSH (Berkembang Sesuai Harapan) · SAB (Sangat Berkembang)
            </p>
          </div>
        </div>

        {state.p5Projects.map((project, pIdx) => {
          const p5Rec = currentRecord.p5.find((p) => p.projectId === project.id);

          return (
            <div
              key={project.id}
              className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg overflow-hidden"
            >
              <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/60">
                <p className="text-xs font-semibold text-[#0d47a1] dark:text-blue-400">
                  Projek {pIdx + 1} · Tema: {project.tema}
                </p>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                  {project.judul}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">{project.deskripsi}</p>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300">
                      <th className="py-2.5 px-5 font-semibold w-56">Dimensi & Sub-Elemen</th>
                      <th className="py-2.5 px-4 font-semibold">Target Pencapaian di Akhir Fase</th>
                      <th className="py-2.5 px-5 font-semibold text-center w-64">
                        Capaian (MB / SB / BSH / SAB)
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-700/70">
                    {project.dimensi.map((dim) => {
                      const currentVal = p5Rec?.nilaiDimensi[dim.id] ?? 'BSH';
                      return (
                        <tr key={dim.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                          <td className="py-3 px-5 align-top">
                            <p className="font-semibold text-slate-900 dark:text-slate-100">
                              {dim.dimensi}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                              {dim.elemen} · {dim.subElemen}
                            </p>
                          </td>
                          <td className="py-3 px-4 text-slate-700 dark:text-slate-300 align-top leading-relaxed">
                            {dim.targetCapaian}
                          </td>
                          <td className="py-3 px-5 align-top">
                            <div className="grid grid-cols-4 gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-md">
                              {P5_SCALE.map((sc) => (
                                <button
                                  key={sc.value}
                                  type="button"
                                  disabled={isLocked}
                                  onClick={() => handleP5DimensiChange(project.id, dim.id, sc.value)}
                                  title={sc.label}
                                  className={`py-1.5 text-[11px] font-mono font-semibold rounded transition-colors cursor-pointer ${
                                    currentVal === sc.value
                                      ? 'bg-[#0d47a1] text-white'
                                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                                  }`}
                                >
                                  {sc.value}
                                </button>
                              ))}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="px-5 py-4 border-t border-slate-200 dark:border-slate-700 bg-slate-50/40 dark:bg-slate-900/40">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Catatan Proses Projek {pIdx + 1} ({activeStudent.nama})
                </label>
                <textarea
                  rows={2}
                  disabled={isLocked}
                  value={p5Rec?.catatanProses ?? ''}
                  onChange={(e) => handleP5NoteChange(project.id, e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 disabled:bg-slate-100 dark:disabled:bg-slate-800 focus:outline-none focus:border-[#0d47a1]"
                />
              </div>
            </div>
          );
        })}
      </section>
    </div>
  );
}
