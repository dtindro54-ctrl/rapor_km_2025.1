import { useEffect, useMemo, useState } from 'react';
import { Download, FileSpreadsheet, Printer } from 'lucide-react';
import { ERaporStore, getAccessibleClassesForUser } from '../../store/useERaporStore';
import { LicenseManager } from '../../hooks/useLicenseManager';
import { KopSekolahPrint } from './KopSekolahPrint';
import { SignatureQrBlock } from './SignatureQrBlock';
import { PrintCopyrightFooter } from './PrintCopyrightFooter';
import { RombelFilterBar } from '../common/RombelFilterBar';
import { getRombelKelompokFilterLabel } from '../../utils/dapodikParser';
import { downloadCSV, formatTanggalIndonesia } from '../../utils/raporUtils';

interface LegerNilaiKelasProps {
  store: ERaporStore;
  license?: LicenseManager;
  initialClassId?: string;
}

export function LegerNilaiKelas({ store, license, initialClassId }: LegerNilaiKelasProps) {
  const { state, currentUser, activeSessionRole, pushToast } = store;
  const signatureMode = state.school.signatureMode ?? 'QR_DIGITAL';

  const nonPaudClasses = useMemo(
    () =>
      getAccessibleClassesForUser(currentUser, state, {
        activeSessionRole,
        excludePaud: true,
        allowTeacherPlottedClasses: true,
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

  const legerRows = useMemo(() => {
    if (!activeClass) return [];
    const students = state.students.filter((s) => s.classId === activeClass.id);

    const raw = students.map((stu) => {
      const scores: Record<string, number | null> = {};
      let sum = 0;
      let count = 0;

      for (const subj of classSubjects) {
        const g = state.grades.find(
          (item) =>
            item.studentId === stu.id &&
            item.subjectId === subj.id &&
            item.classId === activeClass.id
        );
        if (g) {
          scores[subj.id] = g.nilaiAkhir;
          sum += g.nilaiAkhir;
          count++;
        } else {
          scores[subj.id] = null;
        }
      }

      const avg = count > 0 ? Number((sum / count).toFixed(2)) : 0;
      const waliRec = state.waliRecords.find((r) => r.studentId === stu.id);
      return {
        student: stu,
        scores,
        jumlah: sum,
        rataRata: avg,
        sakit: waliRec?.sakit ?? 0,
        izin: waliRec?.izin ?? 0,
        alpa: waliRec?.alpa ?? 0,
        peringkat: 0,
      };
    });

    const sorted = [...raw].sort((a, b) => b.jumlah - a.jumlah || b.rataRata - a.rataRata);
    const rankMap = new Map<string, number>();
    sorted.forEach((item, index) => {
      if (index > 0 && item.jumlah === sorted[index - 1].jumlah) {
        rankMap.set(item.student.id, rankMap.get(sorted[index - 1].student.id) ?? index + 1);
      } else {
        rankMap.set(item.student.id, index + 1);
      }
    });

    return raw.map((item) => ({
      ...item,
      peringkat: rankMap.get(item.student.id) ?? 0,
    }));
  }, [state.students, state.grades, state.waliRecords, activeClass, classSubjects]);

  const handleExportCSV = () => {
    if (!activeClass) return;
    if (license && !license.requireActiveLicense('Ekspor Leger Nilai Kelas (CSV)')) {
      return;
    }
    const headers = [
      'No',
      'NISN',
      'Nama_Peserta_Didik',
      'L/P',
      ...classSubjects.map((s) => s.kode),
      'Jumlah',
      'Rata_Rata',
      'Peringkat',
      'Sakit',
      'Izin',
      'Alpa',
    ];
    const rows = legerRows.map((row, idx) => [
      idx + 1,
      row.student.nisn,
      row.student.nama,
      row.student.jenisKelamin,
      ...classSubjects.map((s) => row.scores[s.id] ?? ''),
      row.jumlah,
      row.rataRata.toFixed(2),
      row.peringkat,
      row.sakit,
      row.izin,
      row.alpa,
    ]);
    downloadCSV(
      `Leger_Nilai_Kelas_${activeClass.nama.replace(/\s+/g, '_')}_${state.school.semester}.csv`,
      headers,
      rows
    );
    pushToast('success', 'Leger Nilai Kelas berhasil diekspor ke CSV');
  };

  const handlePrintLandscape = () => {
    if (license && !license.requireActiveLicense('Cetak Leger Nilai Kelas Resmi')) {
      return;
    }
    const styleEl = document.createElement('style');
    styleEl.id = 'dynamic-landscape-print-style';
    styleEl.textContent = '@media print { @page { size: A4 landscape; margin: 10mm; } }';
    document.head.appendChild(styleEl);
    pushToast('info', 'Membuka cetak Leger format A4 Landscape');
    window.setTimeout(() => {
      window.print();
      window.setTimeout(() => {
        styleEl.remove();
      }, 500);
    }, 120);
  };

  if (!activeClass) {
    return (
      <div className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg p-10 text-center space-y-2">
        <FileSpreadsheet className="w-9 h-9 text-slate-400 mx-auto" />
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          Belum Ada Data Rombel untuk Leger Nilai
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
          {state.school.jenjang === 'PAUD'
            ? 'Leger nilai kuantitatif berlaku untuk jenjang SD, SMP, SMA, dan SMK. Untuk jenjang PAUD gunakan menu Rapor Narasi PAUD.'
            : 'Unggah data peserta didik dan rombel melalui menu Impor Dapodik (CSV/Excel) untuk mulai menyusun Leger Nilai Kelas.'}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Screen Toolbar + Cascading 3-Level Filter */}
      <div className="no-print bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#0d47a1] dark:text-blue-400">
              Modul Rekapitulasi Akademik
            </p>
            <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100 tracking-tight mt-0.5">
              Leger Nilai Kelas — Peringkat Otomatis & Cetak Landscape
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Mendukung filter bertingkat Tingkat → Peminatan SMA / Konsentrasi Keahlian SMK → Nama Rombel. Cetakan otomatis putih bersih saat diprint.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportCSV}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 hover:border-[#0d47a1] dark:hover:border-blue-400 rounded-md whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Ekspor CSV
            </button>

            <button
              type="button"
              onClick={handlePrintLandscape}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0d47a1] hover:bg-[#09367c] rounded-md whitespace-nowrap cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Cetak Landscape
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
            onClassChange={setSelectedClassId}
            compact
          />
        </div>
      </div>

      {/* Landscape Printable Sheet */}
      <div className="print-only-container overflow-x-auto pb-6">
        <article className="a4-sheet-landscape mx-auto">
          <KopSekolahPrint school={state.school} compact />

          <div className="text-center mb-3">
            <h2 className="text-sm font-bold uppercase tracking-wide">
              LEGER NILAI HASIL BELAJAR PESERTA DIDIK — ROMBEL {activeClass.nama}
            </h2>
            <p className="text-[11px]">
              Jenjang {activeClass.jenjang} · {activeClass.fase}
              {activeClass.konsentrasiKeahlian
                ? ` · Konsentrasi Keahlian: ${activeClass.konsentrasiKeahlian}`
                : activeClass.peminatan
                ? ` · Peminatan: ${activeClass.peminatan}`
                : ` · ${getRombelKelompokFilterLabel(activeClass)}`}
            </p>
            <p className="text-[10.5px]">
              Tahun Pelajaran {state.school.tahunAjaran} · Semester {state.school.semester} · Wali Kelas: {activeClass.waliKelasNama}
            </p>
          </div>

          <table className="rapor-table text-[10px]">
            <thead>
              <tr>
                <th rowSpan={2} className="w-8">No</th>
                <th rowSpan={2} className="w-24">NISN</th>
                <th rowSpan={2} className="min-w-[160px]">Nama Peserta Didik</th>
                <th rowSpan={2} className="w-8">L/P</th>
                <th colSpan={Math.max(1, classSubjects.length)}>
                  Nilai Akhir Mata Pelajaran
                </th>
                <th rowSpan={2} className="w-14">Jumlah</th>
                <th rowSpan={2} className="w-14">Rata-Rata</th>
                <th rowSpan={2} className="w-12">Rank</th>
                <th colSpan={3}>Absensi</th>
              </tr>
              <tr>
                {classSubjects.length === 0 ? (
                  <th className="w-16">-</th>
                ) : (
                  classSubjects.map((s) => (
                    <th key={s.id} className="w-11 font-mono" title={s.nama}>
                      {s.kode}
                    </th>
                  ))
                )}
                <th className="w-8">S</th>
                <th className="w-8">I</th>
                <th className="w-8">A</th>
              </tr>
            </thead>
            <tbody>
              {legerRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={Math.max(1, classSubjects.length) + 10}
                    className="py-8 text-center text-slate-500"
                  >
                    Belum ada peserta didik pada Rombel {activeClass.nama}.
                  </td>
                </tr>
              ) : (
                legerRows.map((row, idx) => (
                  <tr key={row.student.id}>
                    <td className="text-center font-mono tabular-nums">{idx + 1}</td>
                    <td className="text-center font-mono tabular-nums">{row.student.nisn}</td>
                    <td className="font-medium">{row.student.nama}</td>
                    <td className="text-center">{row.student.jenisKelamin}</td>
                    {classSubjects.length === 0 ? (
                      <td className="text-center">-</td>
                    ) : (
                      classSubjects.map((s) => (
                        <td key={s.id} className="text-center font-mono tabular-nums">
                          {row.scores[s.id] ?? '-'}
                        </td>
                      ))
                    )}
                    <td className="text-center font-bold font-mono tabular-nums">{row.jumlah}</td>
                    <td className="text-center font-bold font-mono tabular-nums">
                      {row.rataRata.toFixed(1)}
                    </td>
                    <td className="text-center font-bold font-mono tabular-nums bg-slate-100">
                      {row.peringkat}
                    </td>
                    <td className="text-center font-mono tabular-nums">{row.sakit}</td>
                    <td className="text-center font-mono tabular-nums">{row.izin}</td>
                    <td className="text-center font-mono tabular-nums">{row.alpa}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>

          <div className="mt-3 text-[9.5px] text-slate-800">
            <strong>Keterangan Kode Mapel:</strong>{' '}
            {classSubjects
              .map((s) => {
                const suffix =
                  activeClass.konsentrasiKeahlian &&
                  (s.id === 'mapel-smk-ddpk' || s.id === 'mapel-smk-kk')
                    ? ` (${activeClass.konsentrasiKeahlian})`
                    : '';
                return `${s.kode} = ${s.nama}${suffix}`;
              })
              .join(' · ')}
          </div>

          <div className="mt-6 grid grid-cols-2 gap-12 text-[11px] avoid-break">
            <div>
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
                dokumen={`Leger Nilai Kelas ${activeClass.nama}`}
                align="left"
                size={72}
              />
              <p className="font-bold underline">{state.school.kepalaSekolah}</p>
              <p className="text-[10px]">NIP. {state.school.nipKepalaSekolah}</p>
            </div>
            <div className="text-right pr-8">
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
                dokumen={`Leger Nilai Kelas ${activeClass.nama}`}
                align="right"
                size={72}
              />
              <p className="font-bold underline">{activeClass.waliKelasNama}</p>
              <p className="text-[10px]">NIP. {activeClass.waliKelasNip}</p>
            </div>
          </div>
          <PrintCopyrightFooter />
        </article>
      </div>
    </div>
  );
}
