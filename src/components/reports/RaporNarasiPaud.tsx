import { useEffect, useMemo, useState } from 'react';
import { BookOpen, Printer, Save, Eye, PencilLine } from 'lucide-react';
import { ERaporStore, getAccessibleClassesForUser } from '../../store/useERaporStore';
import { LicenseManager } from '../../hooks/useLicenseManager';
import { PaudNarasiRecord } from '../../types/erapor';
import { KopSekolahPrint } from './KopSekolahPrint';
import { SignatureQrBlock } from './SignatureQrBlock';
import { PrintCopyrightFooter } from './PrintCopyrightFooter';
import { formatTanggalIndonesia } from '../../utils/raporUtils';

interface RaporNarasiPaudProps {
  store: ERaporStore;
  license?: LicenseManager;
  initialClassId?: string;
}

function createEmptyPaudRecord(studentId: string): PaudNarasiRecord {
  return {
    studentId,
    agamaBudiPekerti: '',
    jatiDiri: '',
    literasiSteam: '',
    projekP5Paud: '',
    beratBadanKg: 18,
    tinggiBadanCm: 110,
    lingkarKepalaCm: 50,
    kondisiPenglihatan: 'Baik / Normal',
    kondisiPendengaran: 'Baik / Normal',
    kondisiGigi: 'Bersih dan Sehat',
    sakit: 0,
    izin: 0,
    alpa: 0,
    refleksiOrangTua: '',
    tanggalDiperbarui: new Date().toISOString().slice(0, 10),
  };
}

export function RaporNarasiPaud({ store, license, initialClassId }: RaporNarasiPaudProps) {
  const { state, currentUser, activeSessionRole, updatePaudRecord, pushToast } = store;
  const signatureMode = state.school.signatureMode ?? 'QR_DIGITAL';

  const paudClasses = useMemo(
    () =>
      getAccessibleClassesForUser(currentUser, state, {
        activeSessionRole,
        onlyPaud: true,
        allowTeacherPlottedClasses: true,
      }),
    [currentUser, state, activeSessionRole]
  );

  const [selectedClassId, setSelectedClassId] = useState<string>(
    initialClassId && paudClasses.some((c) => c.id === initialClassId)
      ? initialClassId
      : paudClasses[0]?.id ?? ''
  );

  useEffect(() => {
    if (initialClassId && paudClasses.some((c) => c.id === initialClassId)) {
      setSelectedClassId(initialClassId);
    } else if (!paudClasses.some((c) => c.id === selectedClassId)) {
      setSelectedClassId(paudClasses[0]?.id ?? '');
    }
  }, [initialClassId, paudClasses, selectedClassId]);

  const paudClass =
    paudClasses.find((c) => c.id === selectedClassId) ?? paudClasses[0];

  const paudStudents = useMemo(
    () => state.students.filter((s) => s.classId === paudClass?.id),
    [state.students, paudClass?.id]
  );

  const [selectedStudentId, setSelectedStudentId] = useState<string>(paudStudents[0]?.id ?? '');
  const [viewMode, setViewMode] = useState<'edit' | 'preview'>('edit');

  useEffect(() => {
    if (!paudStudents.some((s) => s.id === selectedStudentId)) {
      setSelectedStudentId(paudStudents[0]?.id ?? '');
    }
  }, [paudStudents, selectedStudentId]);

  const activeStudent =
    paudStudents.find((s) => s.id === selectedStudentId) ?? paudStudents[0];

  const savedRecord: PaudNarasiRecord = useMemo(() => {
    const found = state.paudRecords.find((r) => r.studentId === activeStudent?.id);
    if (found) return found;
    return createEmptyPaudRecord(activeStudent?.id ?? '');
  }, [state.paudRecords, activeStudent?.id]);

  const [draft, setDraft] = useState<PaudNarasiRecord>(savedRecord);

  // Always sync draft when switching student/rombel so previous child's narrative never leaks
  useEffect(() => {
    setDraft(savedRecord);
  }, [savedRecord]);

  const handleSelectStudent = (stuId: string) => {
    setSelectedStudentId(stuId);
    const found = state.paudRecords.find((r) => r.studentId === stuId);
    setDraft(found ?? createEmptyPaudRecord(stuId));
  };

  const handleField = <K extends keyof PaudNarasiRecord>(key: K, value: PaudNarasiRecord[K]) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
  };

  const handleSave = () => {
    if (!activeStudent) return;
    updatePaudRecord({
      ...draft,
      studentId: activeStudent.id,
      tanggalDiperbarui: new Date().toISOString().slice(0, 10),
    });
  };

  const handlePrintPaud = () => {
    if (license && !license.requireActiveLicense('Cetak Rapor Narasi PAUD Resmi')) {
      return;
    }
    setViewMode('preview');
    pushToast('info', 'Membuka cetakan A4 Rapor Narasi PAUD');
    window.setTimeout(() => window.print(), 180);
  };

  if (!paudClass || !activeStudent) {
    return (
      <div className="space-y-4">
        {paudClasses.length > 0 && (
          <div className="no-print bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg p-4 flex items-center gap-3">
            <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Pilih Kelompok / Rombel PAUD:
            </label>
            <select
              value={paudClass?.id ?? ''}
              onChange={(e) => setSelectedClassId(e.target.value)}
              className="px-3 py-1.5 text-xs font-semibold border border-slate-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
            >
              {paudClasses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nama} ({c.fase})
                </option>
              ))}
            </select>
          </div>
        )}
        <div className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg p-10 text-center space-y-2">
          <BookOpen className="w-9 h-9 text-slate-400 mx-auto" />
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {paudClasses.length === 0
              ? 'Belum Ada Rombel PAUD / TK / RA Terdaftar'
              : `Belum Ada Peserta Didik pada Rombel ${paudClass?.nama ?? ''}`}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
            Silakan unggah data peserta didik kelompok PAUD (misalnya Kelompok A / Kelompok B) melalui menu Impor Dapodik (CSV/Excel) untuk mulai mengisi Rapor Narasi Perkembangan Anak.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="no-print flex flex-col lg:flex-row lg:items-end justify-between gap-4 bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg p-5">
        <div>
          <p className="text-xs font-medium text-[#0d47a1] dark:text-blue-400">
            Modul Khusus Fase Fondasi (PAUD / TK / RA)
          </p>
          <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100 tracking-tight mt-0.5">
            Rapor Narasi Perkembangan Anak PAUD — Kurikulum Merdeka 2025.1
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Mencakup Nilai Agama & Budi Pekerti, Jati Diri, Dasar Literasi & STEAM, Data Pertumbuhan, dan Refleksi Orang Tua.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {paudClasses.length > 1 && (
            <select
              value={paudClass.id}
              onChange={(e) => {
                const cid = e.target.value;
                setSelectedClassId(cid);
                const firstStu = state.students.find((s) => s.classId === cid);
                handleSelectStudent(firstStu?.id ?? '');
              }}
              className="px-3 py-2 text-xs font-semibold border border-slate-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
            >
              {paudClasses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nama}
                </option>
              ))}
            </select>
          )}

          <select
            value={activeStudent.id}
            onChange={(e) => handleSelectStudent(e.target.value)}
            className="px-3 py-2 text-xs font-semibold border border-slate-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 min-w-[220px]"
          >
            {paudStudents.map((s) => (
              <option key={s.id} value={s.id}>
                {s.nama} ({paudClass.nama})
              </option>
            ))}
          </select>

          <div className="flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-md">
            <button
              type="button"
              onClick={() => setViewMode('edit')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded transition-colors cursor-pointer ${
                viewMode === 'edit'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <PencilLine className="w-3.5 h-3.5" />
              Formulir
            </button>
            <button
              type="button"
              onClick={() => setViewMode('preview')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded transition-colors cursor-pointer ${
                viewMode === 'preview'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              Pratinjau A4
            </button>
          </div>

          <button
            type="button"
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0d47a1] dark:text-blue-300 bg-[#e8f0fe] dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 rounded-md cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            Simpan
          </button>

          <button
            type="button"
            onClick={handlePrintPaud}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0d47a1] hover:bg-[#09367c] rounded-md cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            Cetak Rapor PAUD
          </button>
        </div>
      </div>

      {/* Editor Mode */}
      {viewMode === 'edit' && (
        <div className="no-print space-y-5">
          <section className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg p-6 space-y-5">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 pb-3 border-b border-slate-200 dark:border-slate-700">
              Narasi Capaian Pembelajaran Fase Fondasi — {activeStudent.nama}
            </h2>

            <div>
              <label className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1.5">
                1. Elemen Nilai Agama dan Budi Pekerti
              </label>
              <textarea
                rows={4}
                value={draft.agamaBudiPekerti}
                onChange={(e) => handleField('agamaBudiPekerti', e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0d47a1]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1.5">
                2. Elemen Jati Diri (Sosial Emosional, Kemandirian & Motorik)
              </label>
              <textarea
                rows={4}
                value={draft.jatiDiri}
                onChange={(e) => handleField('jatiDiri', e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0d47a1]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1.5">
                3. Elemen Dasar-Dasar Literasi, Matematika, Sains, Teknologi, Rekayasa, dan Seni (STEAM)
              </label>
              <textarea
                rows={4}
                value={draft.literasiSteam}
                onChange={(e) => handleField('literasiSteam', e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0d47a1]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1.5">
                4. Projek Penguatan Profil Pelajar Pancasila (P5 PAUD)
              </label>
              <textarea
                rows={3}
                value={draft.projekP5Paud}
                onChange={(e) => handleField('projekP5Paud', e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0d47a1]"
              />
            </div>
          </section>

          <section className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg p-6 space-y-5">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 pb-3 border-b border-slate-200 dark:border-slate-700">
              Data Pertumbuhan Fisik, Kesehatan, Kehadiran & Refleksi Orang Tua
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Berat Badan (kg)
                </label>
                <input
                  type="number"
                  step="0.1"
                  value={draft.beratBadanKg}
                  onChange={(e) => handleField('beratBadanKg', Number(e.target.value) || 0)}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Tinggi Badan (cm)
                </label>
                <input
                  type="number"
                  step="0.5"
                  value={draft.tinggiBadanCm}
                  onChange={(e) => handleField('tinggiBadanCm', Number(e.target.value) || 0)}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Lingkar Kepala (cm)
                </label>
                <input
                  type="number"
                  step="0.1"
                  value={draft.lingkarKepalaCm}
                  onChange={(e) => handleField('lingkarKepalaCm', Number(e.target.value) || 0)}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Penglihatan
                </label>
                <input
                  type="text"
                  value={draft.kondisiPenglihatan}
                  onChange={(e) => handleField('kondisiPenglihatan', e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Pendengaran
                </label>
                <input
                  type="text"
                  value={draft.kondisiPendengaran}
                  onChange={(e) => handleField('kondisiPendengaran', e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Kesehatan Gigi
                </label>
                <input
                  type="text"
                  value={draft.kondisiGigi}
                  onChange={(e) => handleField('kondisiGigi', e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Sakit (hari)
                </label>
                <input
                  type="number"
                  min={0}
                  value={draft.sakit}
                  onChange={(e) => handleField('sakit', Number(e.target.value) || 0)}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Izin (hari)
                </label>
                <input
                  type="number"
                  min={0}
                  value={draft.izin}
                  onChange={(e) => handleField('izin', Number(e.target.value) || 0)}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Tanpa Keterangan
                </label>
                <input
                  type="number"
                  min={0}
                  value={draft.alpa}
                  onChange={(e) => handleField('alpa', Number(e.target.value) || 0)}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1.5">
                Refleksi & Harapan Orang Tua / Wali
              </label>
              <textarea
                rows={3}
                value={draft.refleksiOrangTua}
                onChange={(e) => handleField('refleksiOrangTua', e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0d47a1]"
              />
            </div>
          </section>
        </div>
      )}

      {/* Printable A4 Narrative Report (always rendered for print or preview mode) */}
      <div
        className={`${
          viewMode === 'preview' ? 'flex' : 'hidden print:flex'
        } print-only-container flex-col items-center overflow-x-auto pb-8`}
      >
        <article className="a4-sheet">
          <KopSekolahPrint school={state.school} compact />

          <div className="text-center mb-4">
            <h2 className="text-[13.5pt] font-bold uppercase tracking-wide">
              LAPORAN PERKEMBANGAN PESERTA DIDIK PAUD (FASE FONDASI)
            </h2>
            <p className="text-[10pt]">
              Kurikulum Merdeka · Tahun Pelajaran {state.school.tahunAjaran} · Semester {state.school.semester}
            </p>
          </div>

          <table className="w-full text-[10.5pt] mb-4">
            <tbody>
              <tr>
                <td className="w-[20%] py-0.5">Nama Anak Didik</td>
                <td className="w-[2%]">:</td>
                <td className="w-[33%] font-bold">{activeStudent.nama}</td>
                <td className="w-[18%]">Kelompok / Fase</td>
                <td className="w-[2%]">:</td>
                <td className="w-[25%]">{paudClass.nama}</td>
              </tr>
              <tr>
                <td className="py-0.5">NISN / NIS</td>
                <td>:</td>
                <td>
                  {activeStudent.nisn} / {activeStudent.nis}
                </td>
                <td>Nama Orang Tua</td>
                <td>:</td>
                <td>{activeStudent.namaOrangTua}</td>
              </tr>
            </tbody>
          </table>

          {[
            { title: '1. Nilai Agama dan Budi Pekerti', text: draft.agamaBudiPekerti },
            { title: '2. Jati Diri', text: draft.jatiDiri },
            {
              title: '3. Dasar-Dasar Literasi, Matematika, Sains, Teknologi, Rekayasa, dan Seni (STEAM)',
              text: draft.literasiSteam,
            },
            { title: '4. Projek Penguatan Profil Pelajar Pancasila (P5)', text: draft.projekP5Paud },
          ].map((sec) => (
            <div key={sec.title} className="avoid-break mb-3">
              <div className="border border-black bg-slate-100 px-3 py-1.5 text-[10.5pt] font-bold">
                {sec.title}
              </div>
              <div className="border border-black border-t-0 px-3 py-2 text-[10.5pt] text-justify leading-relaxed">
                {sec.text || '-'}
              </div>
            </div>
          ))}

          {/* Data Pertumbuhan & Kehadiran */}
          <div className="avoid-break grid grid-cols-12 gap-4 my-4">
            <div className="col-span-7">
              <h3 className="text-[10.5pt] font-bold mb-1">5. Data Pertumbuhan & Kesehatan Anak</h3>
              <table className="rapor-table text-[10pt]">
                <tbody>
                  <tr>
                    <td className="w-[45%]">Berat Badan</td>
                    <td>{draft.beratBadanKg} kg</td>
                  </tr>
                  <tr>
                    <td>Tinggi Badan</td>
                    <td>{draft.tinggiBadanCm} cm</td>
                  </tr>
                  <tr>
                    <td>Lingkar Kepala</td>
                    <td>{draft.lingkarKepalaCm} cm</td>
                  </tr>
                  <tr>
                    <td>Penglihatan / Pendengaran / Gigi</td>
                    <td>
                      {draft.kondisiPenglihatan} · {draft.kondisiPendengaran} · {draft.kondisiGigi}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="col-span-5">
              <h3 className="text-[10.5pt] font-bold mb-1">6. Kehadiran</h3>
              <table className="rapor-table text-[10pt]">
                <tbody>
                  <tr>
                    <td className="w-[62%]">Sakit</td>
                    <td className="text-center">{draft.sakit} hari</td>
                  </tr>
                  <tr>
                    <td>Izin</td>
                    <td className="text-center">{draft.izin} hari</td>
                  </tr>
                  <tr>
                    <td>Tanpa Keterangan</td>
                    <td className="text-center">{draft.alpa} hari</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Refleksi Orang Tua */}
          <div className="avoid-break mb-5">
            <div className="border border-black bg-slate-100 px-3 py-1.5 text-[10.5pt] font-bold">
              7. Refleksi Orang Tua / Wali
            </div>
            <div className="border border-black border-t-0 px-3 py-2 min-h-[60px] text-[10.5pt] text-justify">
              {draft.refleksiOrangTua || '-'}
            </div>
          </div>

          {/* Tanda Tangan */}
          <div className="avoid-break grid grid-cols-3 gap-4 text-[10pt] text-center mt-6">
            <div>
              <p>Orang Tua / Wali,</p>
              <div className="h-[104px]" />
              <p className="font-bold underline">{activeStudent.namaOrangTua}</p>
            </div>
            <div>
              <p>Kepala Satuan PAUD,</p>
              <SignatureQrBlock
                mode={signatureMode}
                role="KEPALA_SEKOLAH"
                namaPejabat={state.school.kepalaSekolah}
                nipPejabat={state.school.nipKepalaSekolah}
                namaSekolah={state.school.namaSekolah}
                npsn={state.school.npsn}
                tanggalDokumen={state.school.tanggalRapor}
                dokumen="Rapor Narasi PAUD (Fase Fondasi)"
                align="center"
                size={75}
              />
              <p className="font-bold underline">{state.school.kepalaSekolah}</p>
              <p className="text-[9pt]">NIP. {state.school.nipKepalaSekolah}</p>
            </div>
            <div>
              <p>
                {state.school.kotaKabupaten}, {formatTanggalIndonesia(state.school.tanggalRapor)}
              </p>
              <p>Guru Kelas PAUD,</p>
              <SignatureQrBlock
                mode={signatureMode}
                role="WALI_KELAS"
                namaPejabat={paudClass.waliKelasNama}
                nipPejabat={paudClass.waliKelasNip}
                namaSekolah={state.school.namaSekolah}
                npsn={state.school.npsn}
                tanggalDokumen={state.school.tanggalRapor}
                kelasBinaan={paudClass.nama}
                semester={state.school.semester}
                tahunAjaran={state.school.tahunAjaran}
                dokumen="Rapor Narasi PAUD (Fase Fondasi)"
                align="center"
                size={75}
              />
              <p className="font-bold underline">{paudClass.waliKelasNama}</p>
              <p className="text-[9pt]">NIP. {paudClass.waliKelasNip}</p>
            </div>
          </div>
          <PrintCopyrightFooter />
        </article>
      </div>
    </div>
  );
}
