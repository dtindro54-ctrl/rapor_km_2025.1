import { useEffect, useMemo, useState } from 'react';
import { Award, Printer, QrCode, PenTool } from 'lucide-react';
import { ERaporStore, getAccessibleClassesForUser } from '../../store/useERaporStore';
import { LicenseManager } from '../../hooks/useLicenseManager';
import { KopSekolahPrint } from './KopSekolahPrint';
import { ValidationQRCode } from './ValidationQRCode';
import { SignatureQrBlock } from './SignatureQrBlock';
import { PrintCopyrightFooter } from './PrintCopyrightFooter';
import { RombelFilterBar } from '../common/RombelFilterBar';
import { formatTanggalIndonesia } from '../../utils/raporUtils';

interface CetakSKLProps {
  store: ERaporStore;
  license?: LicenseManager;
  initialClassId?: string;
}

const GRADUATING_TINGKATS = new Set(['6', 'VI', '9', 'IX', '12', 'XII', '13', 'XIII']);

export function CetakSKL({ store, license, initialClassId }: CetakSKLProps) {
  const { state, currentUser, activeSessionRole, updateSchoolProfile, pushToast } = store;
  const signatureMode = state.school.signatureMode ?? 'QR_DIGITAL';

  const nonPaudClasses = useMemo(
    () =>
      getAccessibleClassesForUser(currentUser, state, {
        activeSessionRole,
        excludePaud: true,
      }),
    [currentUser, state, activeSessionRole]
  );

  const defaultGradClassId = useMemo(() => {
    if (initialClassId && nonPaudClasses.some((c) => c.id === initialClassId)) {
      return initialClassId;
    }
    const grad = nonPaudClasses.find((c) =>
      GRADUATING_TINGKATS.has((c.tingkat || '').trim().toUpperCase())
    );
    return grad?.id ?? nonPaudClasses[0]?.id ?? '';
  }, [initialClassId, nonPaudClasses]);

  const [tingkatFilter, setTingkatFilter] = useState<string>('ALL');
  const [kelompokFilter, setKelompokFilter] = useState<string>('ALL');
  const [selectedClassId, setSelectedClassId] = useState<string>(defaultGradClassId);

  useEffect(() => {
    if (initialClassId && nonPaudClasses.some((c) => c.id === initialClassId)) {
      setSelectedClassId(initialClassId);
    } else if (!nonPaudClasses.some((c) => c.id === selectedClassId)) {
      setSelectedClassId(defaultGradClassId);
    }
  }, [initialClassId, nonPaudClasses, selectedClassId, defaultGradClassId]);

  const activeClass =
    nonPaudClasses.find((c) => c.id === selectedClassId) ?? nonPaudClasses[0];

  const classStudents = useMemo(
    () => state.students.filter((s) => s.classId === activeClass?.id),
    [state.students, activeClass?.id]
  );

  const [selectedStudentId, setSelectedStudentId] = useState<string>(classStudents[0]?.id ?? '');
  const [nomorSurat, setNomorSurat] = useState<string>('421.3/128/SKL-KM/2026');

  useEffect(() => {
    if (!classStudents.some((s) => s.id === selectedStudentId)) {
      setSelectedStudentId(classStudents[0]?.id ?? '');
    }
  }, [classStudents, selectedStudentId]);

  const activeStudent =
    classStudents.find((s) => s.id === selectedStudentId) ?? classStudents[0];

  const classSubjects = useMemo(() => {
    if (!activeClass) return [];
    const plottedIds = state.plottings
      .filter((p) => p.classId === activeClass.id)
      .map((p) => p.subjectId);
    const mergedIds = Array.from(
      new Set([...(activeClass.curriculumSubjectIds ?? []), ...plottedIds])
    );
    return state.subjects
      .filter((s) => mergedIds.includes(s.id))
      .sort((a, b) => a.urutan - b.urutan);
  }, [state.plottings, state.subjects, activeClass]);

  const subjectScores = useMemo(() => {
    if (!activeStudent || !activeClass) return [];
    return classSubjects.map((subj) => {
      const g = state.grades.find(
        (item) =>
          item.studentId === activeStudent.id &&
          item.subjectId === subj.id &&
          item.classId === activeClass.id
      );
      return { subject: subj, score: g?.nilaiAkhir ?? null };
    });
  }, [classSubjects, state.grades, activeStudent, activeClass]);

  const validScores = subjectScores
    .map((s) => s.score)
    .filter((v): v is number => typeof v === 'number');
  const rataRata =
    validScores.length > 0
      ? (validScores.reduce((a, b) => a + b, 0) / validScores.length).toFixed(2)
      : '0.00';

  const waliRec = state.waliRecords.find((r) => r.studentId === activeStudent?.id);
  const statusKelulusan =
    waliRec?.keputusan === 'Tidak Lulus' ? 'TIDAK LULUS' : 'LULUS';

  const handlePrint = () => {
    if (license && !license.requireActiveLicense('Cetak Surat Keterangan Lulus (SKL) Resmi')) {
      return;
    }
    pushToast('info', 'Membuka dialog cetak A4 Surat Keterangan Lulus (SKL)');
    window.setTimeout(() => window.print(), 120);
  };

  if (!activeClass || !activeStudent) {
    return (
      <div className="space-y-4">
        {nonPaudClasses.length > 0 && (
          <div className="no-print bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg p-4">
            <RombelFilterBar
              classes={nonPaudClasses}
              tingkatFilter={tingkatFilter}
              kelompokFilter={kelompokFilter}
              selectedClassId={activeClass?.id ?? ''}
              onTingkatChange={setTingkatFilter}
              onKelompokChange={setKelompokFilter}
              onClassChange={(cid) => {
                setSelectedClassId(cid);
                const firstStu = state.students.find((s) => s.classId === cid);
                setSelectedStudentId(firstStu?.id ?? '');
              }}
              compact
            />
          </div>
        )}
        <div className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg p-10 text-center space-y-2">
          <Award className="w-9 h-9 text-slate-400 mx-auto" />
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {nonPaudClasses.length === 0
              ? 'Belum Ada Rombel & Peserta Didik untuk Surat Keterangan Lulus (SKL)'
              : `Belum Ada Peserta Didik pada Rombel ${activeClass?.nama ?? ''}`}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
            {state.school.jenjang === 'PAUD'
              ? 'Surat Keterangan Lulus (SKL) diperuntukkan bagi tingkat akhir jenjang SD (Kelas 6), SMP (Kelas IX), SMA (Kelas XII), dan SMK (Kelas XII/XIII).'
              : 'Silakan unggah data peserta didik tingkat akhir melalui menu Impor Dapodik (CSV/Excel) untuk mencetak SKL resmi.'}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Screen Toolbar */}
      <div className="no-print bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#0d47a1] dark:text-blue-400">
              Dokumen Kelulusan Resmi · Dilengkapi QR Code Validasi
            </p>
            <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100 tracking-tight mt-0.5">
              Surat Keterangan Lulus (SKL) Standar Nasional
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Otomatis tercetak hitam di atas kertas putih A4 meskipun aplikasi berada dalam Dark Mode.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <input
              type="text"
              value={nomorSurat}
              onChange={(e) => setNomorSurat(e.target.value)}
              placeholder="Nomor Surat SKL"
              className="px-3 py-2 text-xs font-mono border border-slate-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 w-52"
            />

            <select
              value={activeStudent.id}
              onChange={(e) => setSelectedStudentId(e.target.value)}
              className="px-3 py-2 text-xs font-semibold border border-slate-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 min-w-[210px]"
            >
              {classStudents.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nama} ({s.nisn})
                </option>
              ))}
            </select>

            {currentUser?.role === 'ADMIN' && (
              <button
                type="button"
                onClick={() =>
                  updateSchoolProfile({
                    signatureMode:
                      signatureMode === 'QR_DIGITAL' ? 'MANUAL_BASAH' : 'QR_DIGITAL',
                  })
                }
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                title="Ubah mode tanda tangan Kepala Sekolah"
              >
                {signatureMode === 'QR_DIGITAL' ? (
                  <>
                    <QrCode className="w-3.5 h-3.5 text-[#0d47a1] dark:text-blue-400" />
                    TTD: QR Digital
                  </>
                ) : (
                  <>
                    <PenTool className="w-3.5 h-3.5 text-slate-500" />
                    TTD: Manual Basah
                  </>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#0d47a1] hover:bg-[#09367c] rounded-md transition-colors whitespace-nowrap cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              Cetak SKL (A4)
            </button>
          </div>
        </div>

        <div className="pt-3 border-t border-slate-100 dark:border-slate-700">
          <RombelFilterBar
            classes={nonPaudClasses}
            tingkatFilter={tingkatFilter}
            kelompokFilter={kelompokFilter}
            selectedClassId={activeClass.id}
            onTingkatChange={setTingkatFilter}
            onKelompokChange={setKelompokFilter}
            onClassChange={(cid) => {
              setSelectedClassId(cid);
              const first = state.students.find((s) => s.classId === cid);
              setSelectedStudentId(first?.id ?? '');
            }}
            compact
          />
        </div>
      </div>

      {/* Printable A4 SKL Sheet — Always Crisp White Paper */}
      <div className="print-only-container flex flex-col items-center overflow-x-auto pb-8">
        <article className="a4-sheet">
          <KopSekolahPrint school={state.school} />

          <div className="text-center mb-5">
            <h2 className="text-[14pt] font-bold uppercase underline tracking-wide">
              SURAT KETERANGAN LULUS
            </h2>
            <p className="text-[10.5pt] mt-0.5">Nomor: {nomorSurat}</p>
          </div>

          <p className="text-[11pt] text-justify leading-relaxed mb-3">
            Yang bertanda tangan di bawah ini, Kepala {state.school.namaSekolah}, NPSN{' '}
            {state.school.npsn}, menerangkan dengan sesungguhnya bahwa:
          </p>

          <table className="w-full text-[10.5pt] mb-4">
            <tbody>
              <tr>
                <td className="w-[30%] py-0.5">Nama Peserta Didik</td>
                <td className="w-[3%]">:</td>
                <td className="font-bold">{activeStudent.nama}</td>
              </tr>
              <tr>
                <td className="py-0.5">Tempat, Tanggal Lahir</td>
                <td>:</td>
                <td>
                  {activeStudent.tempatLahir}, {formatTanggalIndonesia(activeStudent.tanggalLahir)}
                </td>
              </tr>
              <tr>
                <td className="py-0.5">Nomor Induk Siswa / NISN</td>
                <td>:</td>
                <td className="font-mono text-[10pt]">
                  {activeStudent.nis} / {activeStudent.nisn}
                </td>
              </tr>
              <tr>
                <td className="py-0.5">Nama Orang Tua / Wali</td>
                <td>:</td>
                <td>{activeStudent.namaOrangTua}</td>
              </tr>
              <tr>
                <td className="py-0.5">Rombel / Jenjang</td>
                <td>:</td>
                <td>
                  {activeClass.nama} · Jenjang {activeClass.jenjang} ({activeClass.fase})
                </td>
              </tr>
              {activeClass.konsentrasiKeahlian && (
                <tr>
                  <td className="py-0.5">Konsentrasi Keahlian</td>
                  <td>:</td>
                  <td className="font-bold">
                    {activeClass.konsentrasiKeahlian} ({activeClass.kodeJurusan})
                  </td>
                </tr>
              )}
              {!activeClass.konsentrasiKeahlian && activeClass.peminatan && (
                <tr>
                  <td className="py-0.5">Peminatan</td>
                  <td>:</td>
                  <td className="font-bold">{activeClass.peminatan}</td>
                </tr>
              )}
            </tbody>
          </table>

          <p className="text-[11pt] text-justify leading-relaxed mb-3">
            Berdasarkan hasil rapat pleno Dewan Guru tentang penetapan kelulusan Tahun Pelajaran{' '}
            {state.school.tahunAjaran} sesuai kriteria kelulusan Kurikulum Merdeka, peserta didik
            tersebut dinyatakan:
          </p>

          <div className="border-2 border-black py-2.5 text-center my-4">
            <p className="text-[16pt] font-bold tracking-[0.2em]">{statusKelulusan}</p>
          </div>

          <p className="text-[10.5pt] mb-2">
            dengan daftar nilai akhir satuan pendidikan sebagai berikut:
          </p>

          <table className="rapor-table text-[10pt] mb-5">
            <thead>
              <tr>
                <th className="w-10">No</th>
                <th>Mata Pelajaran</th>
                <th className="w-24">Kelompok</th>
                <th className="w-24">Nilai Akhir</th>
              </tr>
            </thead>
            <tbody>
              {subjectScores.map((row, idx) => (
                <tr key={row.subject.id}>
                  <td className="text-center">{idx + 1}</td>
                  <td>
                    {activeClass.konsentrasiKeahlian &&
                    (row.subject.id === 'mapel-smk-ddpk' || row.subject.id === 'mapel-smk-kk')
                      ? `${row.subject.nama} (${activeClass.konsentrasiKeahlian})`
                      : row.subject.nama}
                  </td>
                  <td className="text-center">{row.subject.kelompok}</td>
                  <td className="text-center font-bold">{row.score ?? '-'}</td>
                </tr>
              ))}
              <tr>
                <td colSpan={3} className="font-bold text-right">
                  Rata-Rata Nilai Akhir
                </td>
                <td className="text-center font-bold bg-slate-100">{rataRata}</td>
              </tr>
            </tbody>
          </table>

          <p className="text-[10.5pt] text-justify leading-relaxed mb-5">
            Surat Keterangan Lulus ini berlaku sementara sampai diterbitkannya Ijazah resmi, dan
            dapat dipergunakan untuk melanjutkan pendidikan maupun keperluan administrasi dunia
            kerja.
          </p>

          {/* Signature */}
          <div className="avoid-break flex justify-end text-[10.5pt] mt-4">
            <div className="w-64">
              <p>
                {state.school.kotaKabupaten}, {formatTanggalIndonesia(state.school.tanggalRapor)}
              </p>
              <p>Kepala {state.school.namaSekolah},</p>
              <SignatureQrBlock
                mode={signatureMode}
                role="KEPALA_SEKOLAH"
                namaPejabat={state.school.kepalaSekolah}
                nipPejabat={state.school.nipKepalaSekolah}
                namaSekolah={state.school.namaSekolah}
                npsn={state.school.npsn}
                tanggalDokumen={state.school.tanggalRapor}
                dokumen={`Surat Keterangan Lulus (SKL) No. ${nomorSurat}`}
                align="left"
                size={75}
              />
              <p className="font-bold underline">{state.school.kepalaSekolah}</p>
              <p className="text-[9.5pt]">NIP. {state.school.nipKepalaSekolah}</p>
            </div>
          </div>

          {/* QR Code Validasi Resmi */}
          <ValidationQRCode
            namaSekolah={state.school.namaSekolah}
            npsn={state.school.npsn}
            namaSiswa={activeStudent.nama}
            nisn={activeStudent.nisn}
            semester={state.school.semester}
            tahunAjaran={state.school.tahunAjaran}
            statusValidasi={`SKL SAH · ${statusKelulusan}`}
          />
          <PrintCopyrightFooter />
        </article>
      </div>
    </div>
  );
}
