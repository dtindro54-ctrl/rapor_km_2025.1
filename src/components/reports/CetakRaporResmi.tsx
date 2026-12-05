import { useEffect, useMemo, useState } from 'react';
import { Printer, Check, QrCode, PenTool, FileText } from 'lucide-react';
import { ERaporStore, getAccessibleClassesForUser } from '../../store/useERaporStore';
import { LicenseManager } from '../../hooks/useLicenseManager';
import { KopSekolahPrint } from './KopSekolahPrint';
import { ValidationQRCode } from './ValidationQRCode';
import { SignatureQrBlock } from './SignatureQrBlock';
import { PrintCopyrightFooter } from './PrintCopyrightFooter';
import { RombelFilterBar } from '../common/RombelFilterBar';
import { SubjectItem } from '../../types/erapor';
import { formatTanggalIndonesia } from '../../utils/raporUtils';

interface CetakRaporResmiProps {
  store: ERaporStore;
  license?: LicenseManager;
  initialClassId?: string;
}

export function CetakRaporResmi({ store, license, initialClassId }: CetakRaporResmiProps) {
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

  const [tingkatFilter, setTingkatFilter] = useState<string>('ALL');
  const [kelompokFilter, setKelompokFilter] = useState<string>('ALL');
  const [selectedClassId, setSelectedClassId] = useState<string>(
    initialClassId && nonPaudClasses.some((c) => c.id === initialClassId)
      ? initialClassId
      : nonPaudClasses[0]?.id ?? ''
  );

  useEffect(() => {
    if (initialClassId && nonPaudClasses.some((c) => c.id === initialClassId)) {
      setSelectedClassId(initialClassId);
    } else if (!nonPaudClasses.some((c) => c.id === selectedClassId)) {
      setSelectedClassId(nonPaudClasses[0]?.id ?? '');
    }
  }, [initialClassId, nonPaudClasses, selectedClassId]);

  const activeClass =
    nonPaudClasses.find((c) => c.id === selectedClassId) ?? nonPaudClasses[0];

  const classStudents = useMemo(
    () => state.students.filter((s) => s.classId === activeClass?.id),
    [state.students, activeClass?.id]
  );

  const [selectedStudentId, setSelectedStudentId] = useState<string>(classStudents[0]?.id ?? '');
  const [includeP5Appendix, setIncludeP5Appendix] = useState<boolean>(true);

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

  const isSMK = activeClass?.jenjang === 'SMK';
  const isSMAPeminatan =
    activeClass?.jenjang === 'SMA' &&
    classSubjects.some((s) => s.kelompok === 'Peminatan' || s.kelompok === 'Pilihan');

  const smkKelompokUmum = useMemo(
    () => classSubjects.filter((s) => s.kelompok !== 'Kejuruan' && s.kelompok !== 'Pilihan'),
    [classSubjects]
  );
  const smkKelompokKejuruan = useMemo(
    () => classSubjects.filter((s) => s.kelompok === 'Kejuruan' || s.kelompok === 'Pilihan'),
    [classSubjects]
  );

  const smaKelompokUmum = useMemo(
    () => classSubjects.filter((s) => s.kelompok === 'Wajib' || s.kelompok === 'Muatan Lokal'),
    [classSubjects]
  );
  const smaKelompokPeminatan = useMemo(
    () => classSubjects.filter((s) => s.kelompok === 'Peminatan' || s.kelompok === 'Pilihan'),
    [classSubjects]
  );

  const waliRec = state.waliRecords.find((r) => r.studentId === activeStudent?.id);
  const pklRec = state.pklRecords.find((r) => r.studentId === activeStudent?.id);
  const isSmkFaseF =
    isSMK &&
    (activeClass?.tingkat === 'XII' ||
      activeClass?.tingkat === 'XIII' ||
      activeClass?.fase === 'Fase F');

  const handlePrint = () => {
    if (license && !license.requireActiveLicense('Cetak / Ekspor Rapor Resmi PDF')) {
      return;
    }
    pushToast('info', 'Membuka dialog cetak A4 Rapor Resmi');
    window.setTimeout(() => window.print(), 120);
  };

  const renderSubjectDisplayName = (subj: SubjectItem) => {
    if (
      activeClass?.konsentrasiKeahlian &&
      (subj.id === 'mapel-smk-ddpk' || subj.id === 'mapel-smk-kk')
    ) {
      return `${subj.nama} (${activeClass.konsentrasiKeahlian})`;
    }
    return subj.nama;
  };

  const renderSubjectRows = (subjects: SubjectItem[]) =>
    subjects.map((subj, idx) => {
      const g = state.grades.find(
        (item) =>
          item.studentId === activeStudent?.id &&
          item.subjectId === subj.id &&
          item.classId === activeClass?.id
      );
      const desc =
        g?.deskripsiCustom && g.deskripsiCustom.trim().length > 0
          ? g.deskripsiCustom
          : g?.deskripsiOtomatis ?? 'Capaian kompetensi menunggu sinkronisasi guru mata pelajaran.';
      return (
        <tr key={subj.id}>
          <td className="text-center">{idx + 1}</td>
          <td>{renderSubjectDisplayName(subj)}</td>
          <td className="text-center font-bold">{g ? g.nilaiAkhir : '-'}</td>
          <td className="text-[10pt] leading-snug text-justify">{desc}</td>
        </tr>
      );
    });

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
          <FileText className="w-9 h-9 text-slate-400 mx-auto" />
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {nonPaudClasses.length === 0
              ? 'Belum Ada Rombel & Peserta Didik untuk Dicetak'
              : `Belum Ada Peserta Didik pada Rombel ${activeClass?.nama ?? ''}`}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
            {state.school.jenjang === 'PAUD'
              ? 'Satuan pendidikan jenjang PAUD menggunakan menu "Rapor Narasi PAUD" untuk pengisian dan pencetakan rapor perkembangan anak.'
              : 'Silakan unggah data peserta didik melalui menu Impor Dapodik (CSV/Excel) atau pilih rombel yang sudah memiliki siswa.'}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Screen-only Toolbar + 3-level cascading filter */}
      <div className="no-print bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#0d47a1] dark:text-blue-400">
              Cetakan Resmi Standar Nasional Kemendikdasmen
            </p>
            <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100 tracking-tight mt-0.5">
              Pratinjau & Cetak Rapor A4 + Lampiran Projek P5
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Otomatis menampilkan QR Code validasi resmi serta tercetak putih bersih meskipun aplikasi dalam Dark Mode.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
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

            <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 dark:text-slate-200 px-2.5 py-2 border border-slate-200 dark:border-slate-700 rounded-md bg-slate-50 dark:bg-slate-900 cursor-pointer">
              <input
                type="checkbox"
                checked={includeP5Appendix}
                onChange={(e) => setIncludeP5Appendix(e.target.checked)}
                className="accent-[#0d47a1]"
              />
              Sertakan Lampiran P5
            </label>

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
                title="Ubah mode tanda tangan Kepala Sekolah & Wali Kelas"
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
              Cetak Rapor (A4)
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

      {/* Printable A4 Sheet 1 */}
      <div className="print-only-container flex flex-col items-center gap-8 overflow-x-auto pb-8">
        <article className="a4-sheet">
          <KopSekolahPrint school={state.school} />

          <div className="text-center mb-4">
            <h2 className="text-[14pt] font-bold uppercase tracking-wide">
              LAPORAN HASIL BELAJAR (RAPOR)
            </h2>
            <p className="text-[10.5pt]">
              Kurikulum Merdeka Standar Nasional · Jenjang {activeClass.jenjang}
            </p>
          </div>

          {/* Student & School Identity */}
          <table className="w-full text-[10.5pt] mb-4">
            <tbody>
              <tr>
                <td className="w-[20%] py-0.5">Nama Peserta Didik</td>
                <td className="w-[2%]">:</td>
                <td className="w-[33%] font-bold">{activeStudent.nama}</td>
                <td className="w-[19%] py-0.5">Kelas / Fase</td>
                <td className="w-[2%]">:</td>
                <td className="w-[24%]">
                  {activeClass.nama} / {activeClass.fase}
                </td>
              </tr>
              <tr>
                <td className="py-0.5">NIS / NISN</td>
                <td>:</td>
                <td className="font-mono text-[10pt]">
                  {activeStudent.nis} / {activeStudent.nisn}
                </td>
                <td className="py-0.5">Semester</td>
                <td>:</td>
                <td>{state.school.semester === 'Genap' ? '2 (Genap)' : '1 (Ganjil)'}</td>
              </tr>
              <tr>
                <td className="py-0.5">Nama Sekolah</td>
                <td>:</td>
                <td>{state.school.namaSekolah}</td>
                <td className="py-0.5">Tahun Pelajaran</td>
                <td>:</td>
                <td>{state.school.tahunAjaran}</td>
              </tr>
              {activeClass.konsentrasiKeahlian && (
                <tr>
                  <td className="py-0.5">Konsentrasi Keahlian</td>
                  <td>:</td>
                  <td colSpan={4} className="font-bold">
                    {activeClass.konsentrasiKeahlian} ({activeClass.kodeJurusan})
                  </td>
                </tr>
              )}
              {!activeClass.konsentrasiKeahlian && activeClass.peminatan && (
                <tr>
                  <td className="py-0.5">Kelompok Peminatan</td>
                  <td>:</td>
                  <td colSpan={4} className="font-bold">
                    {activeClass.peminatan}
                  </td>
                </tr>
              )}
              <tr>
                <td className="py-0.5 align-top">Alamat Sekolah</td>
                <td className="align-top">:</td>
                <td colSpan={4}>
                  {state.school.alamat}, {state.school.kotaKabupaten}
                </td>
              </tr>
            </tbody>
          </table>

          {/* Nilai Intrakurikuler — SMK Grouped A & B, SMA Grouped Umum & Peminatan, or Standard */}
          <h3 className="text-[11pt] font-bold mb-1.5">A. Nilai Intrakurikuler</h3>
          <table className="rapor-table mb-4">
            <thead>
              <tr>
                <th className="w-10">No</th>
                <th className="w-[29%]">Mata Pelajaran</th>
                <th className="w-16">Nilai Akhir</th>
                <th>Capaian Kompetensi</th>
              </tr>
            </thead>
            <tbody>
              {isSMK ? (
                <>
                  <tr>
                    <td colSpan={4} className="font-bold bg-slate-100">
                      A. Kelompok Mata Pelajaran Umum
                    </td>
                  </tr>
                  {renderSubjectRows(smkKelompokUmum)}
                  <tr>
                    <td colSpan={4} className="font-bold bg-slate-100">
                      B. Kelompok Mata Pelajaran Kejuruan ({activeClass.konsentrasiKeahlian || 'Kejuruan'})
                    </td>
                  </tr>
                  {renderSubjectRows(smkKelompokKejuruan)}
                </>
              ) : isSMAPeminatan ? (
                <>
                  <tr>
                    <td colSpan={4} className="font-bold bg-slate-100">
                      Kelompok Mata Pelajaran Umum
                    </td>
                  </tr>
                  {renderSubjectRows(smaKelompokUmum)}
                  <tr>
                    <td colSpan={4} className="font-bold bg-slate-100">
                      Kelompok Mata Pelajaran Peminatan / Pilihan ({activeClass.peminatan || 'Pilihan'})
                    </td>
                  </tr>
                  {renderSubjectRows(smaKelompokPeminatan)}
                </>
              ) : (
                renderSubjectRows(classSubjects)
              )}
            </tbody>
          </table>

          {/* C. Praktik Kerja Lapangan (PKL) — Khusus SMK Fase F (Kelas XII / XIII) */}
          {isSmkFaseF && (
            <div className="avoid-break mb-4">
              <h3 className="text-[11pt] font-bold mb-1.5">
                C. Praktik Kerja Lapangan (PKL)
              </h3>
              <table className="rapor-table mb-2">
                <thead>
                  <tr>
                    <th className="w-10">No</th>
                    <th className="w-[24%]">Mitra DU/DI</th>
                    <th className="w-[22%]">Lokasi</th>
                    <th className="w-20">Lamanya (Bulan)</th>
                    <th>Keterangan / Capaian Kompetensi</th>
                  </tr>
                </thead>
                <tbody>
                  {pklRec ? (
                    <tr>
                      <td className="text-center">1</td>
                      <td>
                        <p className="font-bold">{pklRec.namaMitra}</p>
                        <p className="text-[9pt] mt-0.5">
                          Instruktur: {pklRec.instrukturIndustri}
                        </p>
                        <p className="text-[9pt]">
                          Pembimbing: {pklRec.guruPembimbingNama}
                        </p>
                      </td>
                      <td className="text-[9.5pt]">{pklRec.lokasi}</td>
                      <td className="text-center font-bold">{pklRec.lamaBulan} Bulan</td>
                      <td className="text-[9.5pt] leading-snug text-justify">
                        <p>
                          <strong>Nilai Akhir PKL: {pklRec.nilaiAkhirPkl}.</strong>{' '}
                          {pklRec.deskripsiCustom && pklRec.deskripsiCustom.trim().length > 0
                            ? pklRec.deskripsiCustom
                            : pklRec.deskripsiOtomatis}
                        </p>
                        {pklRec.catatanInstruktur && (
                          <p className="mt-1">
                            <strong>Catatan Instruktur Industri:</strong>{' '}
                            {pklRec.catatanInstruktur}
                          </p>
                        )}
                      </td>
                    </tr>
                  ) : (
                    <tr>
                      <td colSpan={5} className="text-center italic">
                        Belum ada data penempatan dan penilaian Praktik Kerja Lapangan (PKL).
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>

              {/* Rekapitulasi Kehadiran Selama PKL (Terpisah dari Absensi Reguler Sekolah) */}
              <div className="w-[52%]">
                <table className="rapor-table text-[9.5pt]">
                  <thead>
                    <tr>
                      <th colSpan={2}>Rekapitulasi Kehadiran Selama PKL (Lokasi Industri)</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td className="w-[68%]">Sakit di Lokasi PKL</td>
                      <td className="text-center">{pklRec?.sakitPkl ?? 0} hari</td>
                    </tr>
                    <tr>
                      <td>Izin di Lokasi PKL</td>
                      <td className="text-center">{pklRec?.izinPkl ?? 0} hari</td>
                    </tr>
                    <tr>
                      <td>Tanpa Keterangan di Lokasi PKL</td>
                      <td className="text-center">{pklRec?.alpaPkl ?? 0} hari</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Ekstrakurikuler */}
          <div className="avoid-break mb-4">
            <h3 className="text-[11pt] font-bold mb-1.5">
              {isSmkFaseF ? 'D. Ekstrakurikuler' : 'B. Ekstrakurikuler'}
            </h3>
            <table className="rapor-table">
              <thead>
                <tr>
                  <th className="w-10">No</th>
                  <th className="w-[29%]">Kegiatan Ekstrakurikuler</th>
                  <th className="w-[18%]">Predikat</th>
                  <th>Keterangan</th>
                </tr>
              </thead>
              <tbody>
                {(waliRec?.ekskul ?? []).length === 0 ? (
                  <tr>
                    <td colSpan={4} className="text-center italic">
                      Belum ada data kegiatan ekstrakurikuler.
                    </td>
                  </tr>
                ) : (
                  (waliRec?.ekskul ?? []).map((eks, idx) => (
                    <tr key={eks.ekskulId}>
                      <td className="text-center">{idx + 1}</td>
                      <td>
                        {eks.namaEkskul}
                        {eks.wajib ? ' (Wajib)' : ''}
                      </td>
                      <td className="text-center font-semibold">{eks.predikat}</td>
                      <td className="text-[10pt]">{eks.keterangan}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Ketidakhadiran Reguler Sekolah & Catatan Wali Kelas */}
          <div className="avoid-break grid grid-cols-12 gap-4 mb-4">
            <div className="col-span-5">
              <h3 className="text-[11pt] font-bold mb-1.5">
                {isSmkFaseF
                  ? 'E. Ketidakhadiran (Sekolah Reguler)'
                  : 'C. Ketidakhadiran'}
              </h3>
              <table className="rapor-table">
                <tbody>
                  <tr>
                    <td className="w-[65%]">Sakit</td>
                    <td className="text-center">{waliRec?.sakit ?? 0} hari</td>
                  </tr>
                  <tr>
                    <td>Izin</td>
                    <td className="text-center">{waliRec?.izin ?? 0} hari</td>
                  </tr>
                  <tr>
                    <td>Tanpa Keterangan (Alpa)</td>
                    <td className="text-center">{waliRec?.alpa ?? 0} hari</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="col-span-7">
              <h3 className="text-[11pt] font-bold mb-1.5">
                {isSmkFaseF ? 'F. Catatan Wali Kelas' : 'D. Catatan Wali Kelas'}
              </h3>
              <div className="border border-black p-2.5 min-h-[82px] text-[10.5pt] leading-snug">
                {waliRec?.catatanWali ||
                  'Terus tingkatkan semangat belajar dan kedisiplinan di sekolah.'}
              </div>
            </div>
          </div>

          {/* Keputusan Kenaikan Kelas / Kelulusan */}
          {state.school.semester === 'Genap' && (
            <div className="avoid-break mb-5">
              <h3 className="text-[11pt] font-bold mb-1.5">
                {isSmkFaseF
                  ? 'G. Keputusan Kenaikan Kelas / Kelulusan'
                  : 'E. Keputusan Kenaikan Kelas / Kelulusan'}
              </h3>
              <div className="border border-black p-3 text-[10.5pt]">
                <p>
                  Berdasarkan pencapaian kompetensi pada semester ganjil dan genap Tahun Pelajaran{' '}
                  {state.school.tahunAjaran}, peserta didik ditetapkan:
                </p>
                <p className="font-bold mt-1.5 text-[11pt]">
                  {waliRec?.keputusan === 'Naik Kelas'
                    ? `NAIK KE KELAS ${waliRec.tujuanTingkat || 'BERIKUTNYA'}`
                    : waliRec?.keputusan === 'Tinggal Kelas'
                    ? `TINGGAL DI KELAS ${activeClass.nama}`
                    : waliRec?.keputusan === 'Lulus'
                    ? 'LULUS DARI SATUAN PENDIDIKAN'
                    : waliRec?.keputusan === 'Tidak Lulus'
                    ? 'TIDAK LULUS'
                    : 'BELUM DITETAPKAN'}
                </p>
              </div>
            </div>
          )}

          {/* Signatures */}
          <div className="avoid-break mt-6 text-[10.5pt]">
            <div className="grid grid-cols-2 gap-8">
              <div>
                <p>Mengetahui,</p>
                <p>Orang Tua / Wali</p>
                <div className="h-[104px]" />
                <p className="font-bold underline">{activeStudent.namaOrangTua}</p>
              </div>

              <div className="pl-10">
                <p>
                  {state.school.kotaKabupaten}, {formatTanggalIndonesia(state.school.tanggalRapor)}
                </p>
                <p>Wali Kelas {activeClass.nama}</p>
                <SignatureQrBlock
                  mode={signatureMode}
                  role="WALI_KELAS"
                  namaPejabat={activeClass.waliKelasNama}
                  nipPejabat={activeClass.waliKelasNip}
                  namaSekolah={state.school.namaSekolah}
                  npsn={state.school.npsn}
                  tanggalDokumen={state.school.tanggalRapor}
                  kelasBinaan={activeClass.nama}
                  semester={state.school.semester}
                  tahunAjaran={state.school.tahunAjaran}
                  dokumen="Rapor Kurikulum Merdeka"
                  align="left"
                  size={75}
                />
                <p className="font-bold underline">{activeClass.waliKelasNama}</p>
                <p className="text-[9.5pt]">NIP. {activeClass.waliKelasNip}</p>
              </div>
            </div>

            <div className="mt-6 text-center">
              <p>Mengetahui,</p>
              <p>Kepala {state.school.namaSekolah}</p>
              <SignatureQrBlock
                mode={signatureMode}
                role="KEPALA_SEKOLAH"
                namaPejabat={state.school.kepalaSekolah}
                nipPejabat={state.school.nipKepalaSekolah}
                namaSekolah={state.school.namaSekolah}
                npsn={state.school.npsn}
                tanggalDokumen={state.school.tanggalRapor}
                dokumen="Rapor Kurikulum Merdeka"
                align="center"
                size={75}
              />
              <p className="font-bold underline">{state.school.kepalaSekolah}</p>
              <p className="text-[9.5pt]">NIP. {state.school.nipKepalaSekolah}</p>
            </div>
          </div>

          {/* QR Code Validasi Resmi Rapor Final */}
          <ValidationQRCode
            namaSekolah={state.school.namaSekolah}
            npsn={state.school.npsn}
            namaSiswa={activeStudent.nama}
            nisn={activeStudent.nisn}
            semester={state.school.semester}
            tahunAjaran={state.school.tahunAjaran}
            statusValidasi={
              activeClass.isLockedByAdmin
                ? 'TERVALIDASI & TERKUNCI ADMIN'
                : activeClass.isFinalSentToAdmin
                ? 'FINAL WALI KELAS'
                : 'SAH CETAK E-RAPOR'
            }
          />
          <PrintCopyrightFooter />
        </article>

        {/* Printable A4 Sheet 2: Lampiran Projek P5 */}
        {includeP5Appendix && (
          <article className="a4-sheet page-break">
            <KopSekolahPrint school={state.school} compact />

            <div className="text-center mb-4">
              <h2 className="text-[13pt] font-bold uppercase tracking-wide">
                RAPOR PROJEK PENGUATAN PROFIL PELAJAR PANCASILA (P5)
              </h2>
              <p className="text-[10pt]">
                Lampiran Kokurikuler · Tahun Pelajaran {state.school.tahunAjaran} · Semester{' '}
                {state.school.semester}
              </p>
            </div>

            <table className="w-full text-[10pt] mb-4">
              <tbody>
                <tr>
                  <td className="w-[18%]">Nama Peserta Didik</td>
                  <td className="w-[2%]">:</td>
                  <td className="w-[34%] font-bold">{activeStudent.nama}</td>
                  <td className="w-[18%]">Kelas / Fase</td>
                  <td className="w-[2%]">:</td>
                  <td className="w-[26%]">
                    {activeClass.nama} / {activeClass.fase}
                  </td>
                </tr>
                <tr>
                  <td>NIS / NISN</td>
                  <td>:</td>
                  <td>
                    {activeStudent.nis} / {activeStudent.nisn}
                  </td>
                  <td>Satuan Pendidikan</td>
                  <td>:</td>
                  <td>{state.school.namaSekolah}</td>
                </tr>
              </tbody>
            </table>

            {state.p5Projects.map((project, pIdx) => {
              const stuP5 = waliRec?.p5.find((p) => p.projectId === project.id);
              return (
                <div key={project.id} className="avoid-break mb-5">
                  <div className="border border-black bg-slate-100 px-3 py-2 text-[10.5pt]">
                    <p className="font-bold">
                      Projek {pIdx + 1}: {project.judul}
                    </p>
                    <p className="text-[9.5pt] mt-0.5">
                      <strong>Tema:</strong> {project.tema} — {project.deskripsi}
                    </p>
                  </div>

                  <table className="rapor-table text-[9.5pt] -mt-[1px]">
                    <thead>
                      <tr>
                        <th className="w-[30%]">Dimensi / Elemen / Sub-Elemen</th>
                        <th>Target Pencapaian di Akhir Fase</th>
                        <th className="w-10">MB</th>
                        <th className="w-10">SB</th>
                        <th className="w-10">BSH</th>
                        <th className="w-10">SAB</th>
                      </tr>
                    </thead>
                    <tbody>
                      {project.dimensi.map((dim) => {
                        const score = stuP5?.nilaiDimensi[dim.id] ?? 'BSH';
                        return (
                          <tr key={dim.id}>
                            <td>
                              <p className="font-bold">{dim.dimensi}</p>
                              <p className="text-[9pt]">
                                {dim.elemen} — {dim.subElemen}
                              </p>
                            </td>
                            <td className="text-[9.5pt]">{dim.targetCapaian}</td>
                            {(['MB', 'SB', 'BSH', 'SAB'] as const).map((code) => (
                              <td key={code} className="text-center align-middle font-bold">
                                {score === code ? (
                                  <span className="inline-flex items-center justify-center">
                                    <Check className="w-4 h-4 stroke-[2.5]" />
                                  </span>
                                ) : (
                                  ''
                                )}
                              </td>
                            ))}
                          </tr>
                        );
                      })}
                      <tr>
                        <td colSpan={6} className="text-[9.5pt]">
                          <strong>Catatan Proses:</strong>{' '}
                          {stuP5?.catatanProses ||
                            'Peserta didik aktif dan menunjukkan perkembangan positif selama kegiatan projek berlangsung.'}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              );
            })}

            <div className="border border-black p-2.5 text-[9pt] mb-6 avoid-break">
              <strong>Keterangan Tingkat Pencapaian:</strong>{' '}
              <strong>MB</strong> = Mulai Berkembang · <strong>SB</strong> = Sedang Berkembang ·{' '}
              <strong>BSH</strong> = Berkembang Sesuai Harapan · <strong>SAB</strong> = Sangat Berkembang.
            </div>

            <div className="avoid-break text-[10pt]">
              <div className="grid grid-cols-2 gap-8">
                <div>
                  <p>Mengetahui,</p>
                  <p>Orang Tua / Wali</p>
                  <div className="h-[104px]" />
                  <p className="font-bold underline">{activeStudent.namaOrangTua}</p>
                </div>
                <div className="pl-10">
                  <p>
                    {state.school.kotaKabupaten}, {formatTanggalIndonesia(state.school.tanggalRapor)}
                  </p>
                  <p>Wali Kelas / Koordinator P5</p>
                  <SignatureQrBlock
                    mode={signatureMode}
                    role="WALI_KELAS"
                    namaPejabat={activeClass.waliKelasNama}
                    nipPejabat={activeClass.waliKelasNip}
                    namaSekolah={state.school.namaSekolah}
                    npsn={state.school.npsn}
                    tanggalDokumen={state.school.tanggalRapor}
                    kelasBinaan={activeClass.nama}
                    semester={state.school.semester}
                    tahunAjaran={state.school.tahunAjaran}
                    dokumen="Rapor Projek P5"
                    align="left"
                    size={75}
                  />
                  <p className="font-bold underline">{activeClass.waliKelasNama}</p>
                  <p className="text-[9pt]">NIP. {activeClass.waliKelasNip}</p>
                </div>
              </div>

              <div className="mt-5 text-center">
                <p>Mengetahui,</p>
                <p>Kepala {state.school.namaSekolah}</p>
                <SignatureQrBlock
                  mode={signatureMode}
                  role="KEPALA_SEKOLAH"
                  namaPejabat={state.school.kepalaSekolah}
                  nipPejabat={state.school.nipKepalaSekolah}
                  namaSekolah={state.school.namaSekolah}
                  npsn={state.school.npsn}
                  tanggalDokumen={state.school.tanggalRapor}
                  dokumen="Rapor Projek P5"
                  align="center"
                  size={75}
                />
                <p className="font-bold underline">{state.school.kepalaSekolah}</p>
                <p className="text-[9pt]">NIP. {state.school.nipKepalaSekolah}</p>
              </div>
            </div>

            {/* QR Code Validasi Resmi Lampiran P5 */}
            <ValidationQRCode
              namaSekolah={state.school.namaSekolah}
              npsn={state.school.npsn}
              namaSiswa={activeStudent.nama}
              nisn={activeStudent.nisn}
              semester={state.school.semester}
              tahunAjaran={state.school.tahunAjaran}
              statusValidasi="LAMPIRAN P5 SAH"
              size={66}
            />
            <PrintCopyrightFooter />
          </article>
        )}
      </div>
    </div>
  );
}
