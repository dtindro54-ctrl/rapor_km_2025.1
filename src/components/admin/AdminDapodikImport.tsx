import { useMemo, useState } from 'react';
import {
  Upload,
  Download,
  Users,
  UserPlus,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  FileSpreadsheet,
} from 'lucide-react';
import { ERaporStore } from '../../store/useERaporStore';
import {
  downloadDapodikStudentTemplateXlsx,
  ParsedDapodikGTK,
  ParsedDapodikStudent,
  parseDapodikGTKCSV,
  parseDapodikGTKFile,
  parseDapodikStudentsCSV,
  parseDapodikStudentsFile,
} from '../../utils/dapodikParser';
import { downloadCSV } from '../../utils/raporUtils';
import { validateSpreadsheetFile } from '../../utils/securityUtils';

interface AdminDapodikImportProps {
  store: ERaporStore;
  onNavigate?: (tab: string) => void;
  isLicenseActive?: boolean;
}

const SAMPLE_SMA_SMK_SISWA_ROWS: (string | number)[][] = [
  ['Raka Pratama Wijaya', '252610001', 'L', '0094810201', 'Bandung', '2009-04-12', 'X-1', 'Islam', 'Ir. Agung Wijaya', 'Jl. Merdeka No. 11'],
  ['Nadia Khairunnisa', '252610002', 'P', '0094810202', 'Bandung', '2009-08-25', 'X-1', 'Islam', 'Darmawan Putra', 'Jl. Dipatiukur No. 9'],
  ['Kevin Mahendra', '252610003', 'L', '0094810203', 'Jakarta', '2009-02-19', 'X-2', 'Kristen', 'Hendra Mahendra', 'Jl. Dago No. 88'],
  ['Salsabila Azzahra', '252611001', 'P', '0085192011', 'Bandung', '2008-05-14', 'XI IPA 1', 'Islam', 'Drs. Yusuf Hakim', 'Jl. Riau No. 45'],
  ['Fajar Nugraha', '252611002', 'L', '0085192012', 'Cimahi', '2008-07-09', 'XI IPA 1', 'Islam', 'Taufik Hidayat', 'Jl. Setiabudi No. 20'],
  ['Putri Amelia Sari', '252611003', 'P', '0085192013', 'Garut', '2008-11-03', 'XI IPS 1', 'Islam', 'Asep Sunandar', 'Jl. Buah Batu No. 72'],
  ['Bima Sakti Santoso', '252611004', 'L', '0085192014', 'Bandung', '2008-03-27', 'XI BAHASA', 'Islam', 'Bambang Santoso', 'Jl. Antapani No. 14'],
  ['Dina Kartika Dewi', '252611005', 'P', '0085192015', 'Bandung', '2008-09-18', 'XI-F1', 'Islam', 'Agus Suryana', 'Jl. Sukajadi No. 31'],
  ['Reza Ramadhan', '252610101', 'L', '0096123001', 'Bandung', '2009-01-21', 'X TKJ 1', 'Islam', 'Rahmat Hidayat', 'Jl. Kopo No. 102'],
  ['Zahra Maulida', '252610102', 'P', '0096123002', 'Bandung', '2009-06-15', 'X DKV', 'Islam', 'Slamet Riyadi', 'Jl. Pasteur No. 55'],
  ['Ilham Saputra', '252611101', 'L', '0086123101', 'Sumedang', '2008-04-30', 'XI RPL 2', 'Islam', 'Wawan Setiawan', 'Jl. Cibiru No. 18'],
  ['Aulia Rahma', '252611102', 'P', '0086123102', 'Bandung', '2008-10-08', 'XI RPL 2', 'Islam', 'Deddy Gunawan', 'Jl. Ujungberung No. 64'],
  ['Rizal Firdaus', '252612101', 'L', '0076123201', 'Bandung', '2007-12-02', 'XII AKL 1', 'Islam', 'H. Ridwan Kamil', 'Jl. Cicendo No. 7'],
  ['Tiara Puspita', '252611103', 'P', '0086123103', 'Cimahi', '2008-08-11', 'XI KULINER', 'Islam', 'Heri Susanto', 'Jl. Cimindi No. 33'],
];

const SAMPLE_GTK_ROWS: (string | number)[][] = [
  ['Dra. Endang Sulistyowati, M.Pd.', '197803122005012004', '3644756657300012', 'Guru Mapel', 'PNS'],
  ['Dedi Kurniawan, S.Kom., Gr.', '199007192019031008', '4051768669130042', 'Guru Mapel', 'PPPK'],
  ['Lestari Wulandari, S.Pd.', '198911242015042001', '5456767668210089', 'Guru Kelas', 'PNS'],
  ['Rizky Pratama, S.T.', '199305102022211005', '6842771672130023', 'Guru Mapel', 'PPPK'],
];

export function AdminDapodikImport({
  store,
  onNavigate,
  isLicenseActive = false,
}: AdminDapodikImportProps) {
  const { state, importDapodikStudents, importDapodikGTK, pushToast } = store;

  const [activeSubTab, setActiveSubTab] = useState<'siswa' | 'gtk'>('siswa');
  const [updateExistingNisn, setUpdateExistingNisn] = useState<boolean>(true);
  const [autoPlotCurriculum, setAutoPlotCurriculum] = useState<boolean>(true);

  const [previewStudents, setPreviewStudents] = useState<ParsedDapodikStudent[]>([]);
  const [studentWarnings, setStudentWarnings] = useState<string[]>([]);
  const [uploadedStudentFileName, setUploadedStudentFileName] = useState<string>('');

  const [previewGTK, setPreviewGTK] = useState<ParsedDapodikGTK[]>([]);
  const [gtkWarnings, setGtkWarnings] = useState<string[]>([]);
  const [uploadedGtkFileName, setUploadedGtkFileName] = useState<string>('');

  const rombelSummary = useMemo(() => {
    const map = new Map<
      string,
      {
        namaRombel: string;
        tingkat: string;
        fase: string;
        jenjang: string;
        labelKelompok: string;
        jumlahSiswa: number;
        subjectCount: number;
        isNewRombel: boolean;
      }
    >();

    const existingNames = new Set(state.classes.map((c) => c.nama.toLowerCase()));

    for (const stu of previewStudents) {
      const key = stu.rombelMeta.namaRombel.toLowerCase();
      const existing = map.get(key);
      if (existing) {
        existing.jumlahSiswa += 1;
      } else {
        map.set(key, {
          namaRombel: stu.rombelMeta.namaRombel,
          tingkat: stu.rombelMeta.tingkat,
          fase: stu.rombelMeta.fase,
          jenjang: stu.rombelMeta.jenjang,
          labelKelompok: stu.rombelMeta.labelKelompok,
          jumlahSiswa: 1,
          subjectCount: stu.rombelMeta.recommendedSubjectIds.length,
          isNewRombel: !existingNames.has(key),
        });
      }
    }

    return Array.from(map.values()).sort((a, b) =>
      a.namaRombel.localeCompare(b.namaRombel, 'id', { numeric: true, sensitivity: 'base' })
    );
  }, [previewStudents, state.classes]);

  const existingNisnMatches = useMemo(() => {
    const existingSet = new Set(state.students.map((s) => s.nisn));
    return previewStudents.filter((s) => existingSet.has(s.nisn)).length;
  }, [previewStudents, state.students]);

  const handleStudentSpreadsheetFile = async (file: File | null) => {
    if (!file) return;
    const validation = validateSpreadsheetFile(file);
    if (!validation.valid) {
      pushToast('error', 'File Siswa ditolak', validation.error);
      return;
    }
    setUploadedStudentFileName(file.name);
    try {
      const result = await parseDapodikStudentsFile(file, state.school.jenjang);
      setPreviewStudents(result.students);
      setStudentWarnings(result.warnings);
      if (result.students.length > 0) {
        pushToast(
          'info',
          `Pratinjau siap: ${result.students.length.toLocaleString('id-ID')} siswa terbaca`,
          `Terdeteksi ${new Set(result.students.map((s) => s.rombelMeta.namaRombel)).size} rombel unik otomatis.`
        );
      } else {
        pushToast('error', 'Gagal membaca data siswa dari file', result.warnings[0]);
      }
    } catch {
      pushToast(
        'error',
        'File gagal diproses',
        'Pastikan file berupa Excel (.xlsx/.xls) atau CSV valid dengan kolom Nama dan Rombel Saat Ini.'
      );
    }
  };

  const handleGtkSpreadsheetFile = async (file: File | null) => {
    if (!file) return;
    const validation = validateSpreadsheetFile(file);
    if (!validation.valid) {
      pushToast('error', 'File GTK ditolak', validation.error);
      return;
    }
    setUploadedGtkFileName(file.name);
    try {
      const result = await parseDapodikGTKFile(file);
      setPreviewGTK(result.gtkList);
      setGtkWarnings(result.warnings);
      if (result.gtkList.length > 0) {
        pushToast('info', `Pratinjau siap: ${result.gtkList.length} GTK / Guru terbaca`);
      } else {
        pushToast('error', 'Gagal membaca data GTK dari file', result.warnings[0]);
      }
    } catch {
      pushToast('error', 'File GTK gagal diproses', 'Pastikan file berformat .xlsx, .xls, atau .csv valid.');
    }
  };

  const handleLoadSampleDemoCSV = () => {
    const header = 'Nama;NIPD;JK;NISN;Tempat Lahir;Tanggal Lahir;Rombel Saat Ini;Agama;Nama Orang Tua;Alamat';
    const body = SAMPLE_SMA_SMK_SISWA_ROWS.map((r) => r.join(';')).join('\n');
    const parsed = parseDapodikStudentsCSV(`${header}\n${body}`, state.school.jenjang);
    setUploadedStudentFileName('Simulasi_Dapodik_Gabungan_SMA_SMK_MultiRombel.csv');
    setPreviewStudents(parsed.students);
    setStudentWarnings(parsed.warnings);
    pushToast(
      'info',
      'Data simulasi Dapodik (SMA Peminatan & SMK Kejuruan) dimuat ke pratinjau',
      'Periksa hasil deteksi rombel di bawah lalu klik "Simpan & Terapkan Impor".'
    );
  };

  const handleDownloadTemplateSiswa = () => {
    downloadCSV(
      'Template_Dapodik_Siswa_MultiRombel.csv',
      ['Nama', 'NIPD', 'JK', 'NISN', 'Tempat Lahir', 'Tanggal Lahir', 'Rombel Saat Ini', 'Agama', 'Nama Orang Tua', 'Alamat'],
      SAMPLE_SMA_SMK_SISWA_ROWS
    );
    pushToast('info', 'Template CSV Dapodik Siswa (Multi-Rombel) diunduh');
  };

  const handleDownloadTemplateGTK = () => {
    downloadCSV(
      'Template_Dapodik_GTK_Guru.csv',
      ['Nama', 'NIP', 'NUPTK', 'Jenis PTK', 'Status Kepegawaian'],
      SAMPLE_GTK_ROWS
    );
    pushToast('info', 'Template CSV Dapodik GTK / Guru diunduh');
  };

  const handleCommitStudentImport = () => {
    if (previewStudents.length === 0) return;
    importDapodikStudents(previewStudents, {
      updateExistingByNisn: updateExistingNisn,
      autoAssignCurriculumPlotting: autoPlotCurriculum,
    });
    setPreviewStudents([]);
    setUploadedStudentFileName('');
  };

  const handleCommitGTKImport = () => {
    if (previewGTK.length === 0) return;
    importDapodikGTK(previewGTK);
    setPreviewGTK([]);
    setUploadedGtkFileName('');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#0d47a1] dark:text-blue-400">
            Modul Admin / Operator Sekolah · Integrasi Format Dapodik
          </p>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100 tracking-tight mt-1">
            Impor Massal Data Siswa & GTK Dapodik (Otomatis Pisah Rombel)
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-3xl">
            Unggah 1 file Excel (<span className="font-mono">.xlsx / .xls</span>) atau CSV gabungan seluruh siswa dari Dapodik. Sistem otomatis membaca kolom <span className="font-mono">Rombel Saat Ini</span> (misal <span className="font-mono">X-1, XI-1, XII-1</span>), membentuk Rombel unik secara terpisah, serta mendeteksi Fase, Peminatan SMA, dan Konsentrasi Keahlian SMK.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              downloadDapodikStudentTemplateXlsx(state.school.jenjang);
              pushToast('info', `Template Excel Siswa (${state.school.jenjang}) diunduh`);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#0d47a1] dark:text-blue-300 bg-[#e8f0fe] dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 hover:bg-blue-100 dark:hover:bg-blue-900/60 rounded-md whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Template Excel (.xlsx)
          </button>
          <button
            type="button"
            onClick={handleDownloadTemplateSiswa}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-[#1e293b] border border-slate-300 dark:border-slate-600 hover:border-[#0d47a1] dark:hover:border-blue-400 rounded-md whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Template CSV Siswa
          </button>
          <button
            type="button"
            onClick={handleDownloadTemplateGTK}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-[#1e293b] border border-slate-300 dark:border-slate-600 hover:border-[#0d47a1] dark:hover:border-blue-400 rounded-md whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Template CSV GTK
          </button>
        </div>
      </div>

      {/* Mode Switch Tabs */}
      <div className="flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-lg w-fit">
        <button
          type="button"
          onClick={() => setActiveSubTab('siswa')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
            activeSubTab === 'siswa'
              ? 'bg-[#0d47a1] text-white'
              : 'text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <Users className="w-3.5 h-3.5" />
          Impor Siswa Gabungan (Auto-Rombel)
        </button>
        <button
          type="button"
          onClick={() => setActiveSubTab('gtk')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
            activeSubTab === 'gtk'
              ? 'bg-[#0d47a1] text-white'
              : 'text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <UserPlus className="w-3.5 h-3.5" />
          Impor GTK / Guru Dapodik
        </button>
      </div>

      {/* SISWA IMPORT TAB */}
      {activeSubTab === 'siswa' && (
        <div className="space-y-6">
          <section className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg p-6 space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  1. Unggah File Excel (.xlsx / .xls) atau CSV Unduhan Dapodik
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Kolom dikenali otomatis:{' '}
                  <span className="font-mono">
                    Nama, NIPD/NIS, JK, NISN, Tempat Lahir, Tanggal Lahir, Rombel Saat Ini / Kelas
                  </span>
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {!isLicenseActive && (
                  <button
                    type="button"
                    onClick={handleLoadSampleDemoCSV}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0d47a1] dark:text-blue-300 bg-[#e8f0fe] dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Muat Contoh CSV SMA & SMK
                  </button>
                )}

                <label className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0d47a1] hover:bg-[#09367c] rounded-md cursor-pointer transition-colors whitespace-nowrap">
                  <Upload className="w-3.5 h-3.5" />
                  Pilih File CSV / Excel Dapodik
                  <input
                    type="file"
                    accept=".xlsx,.xls,.csv,.txt,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
                    className="hidden"
                    onChange={(e) => {
                      void handleStudentSpreadsheetFile(e.target.files?.[0] ?? null);
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>
            </div>

            {uploadedStudentFileName && (
              <div className="flex items-center justify-between text-xs bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 rounded-md px-3.5 py-2.5">
                <span className="inline-flex items-center gap-2 text-slate-700 dark:text-slate-200 font-medium">
                  <FileSpreadsheet className="w-4 h-4 text-[#0d47a1] dark:text-blue-400" />
                  Berkas aktif: <span className="font-mono">{uploadedStudentFileName}</span>
                </span>
                <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300">
                  {previewStudents.length} siswa · {rombelSummary.length} rombel terdeteksi
                </span>
              </div>
            )}

            {studentWarnings.length > 0 && (
              <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 rounded-md p-3.5 text-xs text-amber-800 dark:text-amber-300 space-y-1">
                {studentWarnings.map((w, i) => (
                  <p key={i} className="flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    {w}
                  </p>
                ))}
              </div>
            )}

            {/* Import Options */}
            <div className="flex flex-wrap items-center gap-6 pt-2 border-t border-slate-100 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-300">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={updateExistingNisn}
                  onChange={(e) => setUpdateExistingNisn(e.target.checked)}
                  className="accent-[#0d47a1]"
                />
                <span>
                  <strong className="text-slate-900 dark:text-slate-100">
                    Update data jika NISN sudah ada
                  </strong>{' '}
                  (cegah duplikasi peserta didik)
                </span>
              </label>

              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoPlotCurriculum}
                  onChange={(e) => setAutoPlotCurriculum(e.target.checked)}
                  className="accent-[#0d47a1]"
                />
                <span>
                  Otomatis petakan struktur mapel Peminatan SMA / Kejuruan SMK ke rombel baru
                </span>
              </label>
            </div>
          </section>

          {/* PREVIEW PER ROMBEL TABLE */}
          {previewStudents.length > 0 && (
            <section className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50/70 dark:bg-slate-800/60">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    2. Pratinjau Deteksi Rombel & Struktur Kurikulum Sebelum Simpan
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono tabular-nums">
                    Total {previewStudents.length} siswa terbaca · {rombelSummary.length} Rombel unik ·{' '}
                    {existingNisnMatches > 0
                      ? `${existingNisnMatches} NISN sudah ada (${updateExistingNisn ? 'akan diperbarui' : 'akan dilewati'})`
                      : 'Semua NISN baru'}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setPreviewStudents([]);
                      setUploadedStudentFileName('');
                    }}
                    className="px-3 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                  >
                    Batalkan
                  </button>
                  <button
                    type="button"
                    onClick={handleCommitStudentImport}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0d47a1] hover:bg-[#09367c] rounded-md transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Simpan & Terapkan Impor ({previewStudents.length} Siswa)
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300">
                      <th className="py-2.5 px-4 font-semibold">Nama Rombel</th>
                      <th className="py-2.5 px-4 font-semibold">Jenjang & Tingkat</th>
                      <th className="py-2.5 px-4 font-semibold">Fase</th>
                      <th className="py-2.5 px-4 font-semibold">Peminatan / Konsentrasi Keahlian</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Mapel Kurikulum</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Jumlah Siswa</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Status Rombel</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-700/70">
                    {rombelSummary.map((r) => (
                      <tr key={r.namaRombel} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        <td className="py-3 px-4 font-bold text-slate-900 dark:text-slate-100">
                          {r.namaRombel}
                        </td>
                        <td className="py-3 px-4 text-slate-700 dark:text-slate-300 font-mono">
                          {r.jenjang} · Tingkat {r.tingkat}
                        </td>
                        <td className="py-3 px-4 font-medium text-[#0d47a1] dark:text-blue-400">
                          {r.fase}
                        </td>
                        <td className="py-3 px-4 text-slate-800 dark:text-slate-200">
                          {r.labelKelompok}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">
                          {r.subjectCount} mapel
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-slate-900 dark:text-slate-100">
                          {r.jumlahSiswa} siswa
                        </td>
                        <td className="py-3 px-4 text-right">
                          <span
                            className={
                              r.isNewRombel
                                ? 'font-semibold text-emerald-700 dark:text-emerald-400'
                                : 'font-medium text-slate-600 dark:text-slate-400'
                            }
                          >
                            {r.isNewRombel ? 'Rombel Baru' : 'Gabung Rombel Ada'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="px-5 py-3 bg-slate-50 dark:bg-slate-900/50 border-t border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-400 flex items-center justify-between gap-4">
                <span>
                  Contoh baris terbaca:{' '}
                  {previewStudents.slice(0, 3).map((s) => `${s.nama} (${s.rombelNama})`).join(' · ')}
                </span>
                {onNavigate && (
                  <button
                    type="button"
                    onClick={() => onNavigate('data-siswa')}
                    className="text-[#0d47a1] dark:text-blue-400 font-semibold hover:underline cursor-pointer whitespace-nowrap"
                  >
                    Lihat Daftar Siswa & Rombel →
                  </button>
                )}
              </div>
            </section>
          )}
        </div>
      )}

      {/* GTK IMPORT TAB */}
      {activeSubTab === 'gtk' && (
        <div className="space-y-6">
          <section className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg p-6 space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Unggah File CSV Daftar GTK / Guru Dapodik
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Kolom dikenali otomatis:{' '}
                  <span className="font-mono">
                    Nama, NIP, NUPTK, Jenis PTK (Guru Mapel / Guru Kelas), Status Kepegawaian
                  </span>
                </p>
              </div>

              <div className="flex items-center gap-2.5">
                {!isLicenseActive && (
                  <button
                    type="button"
                    onClick={() => {
                      const header = 'Nama;NIP;NUPTK;Jenis PTK;Status Kepegawaian';
                      const body = SAMPLE_GTK_ROWS.map((r) => r.join(';')).join('\n');
                      const res = parseDapodikGTKCSV(`${header}\n${body}`);
                      setUploadedGtkFileName('Simulasi_Dapodik_GTK_Guru.csv');
                      setPreviewGTK(res.gtkList);
                      setGtkWarnings(res.warnings);
                      pushToast('info', `${res.gtkList.length} GTK simulasi dimuat ke pratinjau`);
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0d47a1] dark:text-blue-300 bg-[#e8f0fe] dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 rounded-md whitespace-nowrap cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Muat Contoh CSV GTK
                  </button>
                )}

                <label className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0d47a1] hover:bg-[#09367c] rounded-md cursor-pointer whitespace-nowrap">
                  <Upload className="w-3.5 h-3.5" />
                  Pilih File CSV / Excel GTK
                  <input
                    type="file"
                    accept=".xlsx,.xls,.csv,.txt,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
                    className="hidden"
                    onChange={(e) => {
                      void handleGtkSpreadsheetFile(e.target.files?.[0] ?? null);
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>
            </div>

            {uploadedGtkFileName && (
              <p className="text-xs text-slate-600 dark:text-slate-300 font-mono">
                Berkas GTK: {uploadedGtkFileName} · {previewGTK.length} GTK siap diimpor
              </p>
            )}

            {gtkWarnings.length > 0 && (
              <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 rounded-md p-3 text-xs text-amber-800 dark:text-amber-300">
                {gtkWarnings.join(' ')}
              </div>
            )}
          </section>

          {previewGTK.length > 0 && (
            <section className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between bg-slate-50/70 dark:bg-slate-800/60">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Pratinjau Data GTK / Guru ({previewGTK.length} Akun)
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Akun GTK yang diimpor langsung tersedia di Plotting Guru Multi-Mapel dan Penugasan Wali Kelas.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleCommitGTKImport}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0d47a1] hover:bg-[#09367c] rounded-md cursor-pointer whitespace-nowrap"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Simpan {previewGTK.length} Data GTK
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300">
                      <th className="py-2.5 px-4 font-semibold">Nama GTK</th>
                      <th className="py-2.5 px-4 font-semibold">NIP</th>
                      <th className="py-2.5 px-4 font-semibold">NUPTK</th>
                      <th className="py-2.5 px-4 font-semibold">Jenis PTK</th>
                      <th className="py-2.5 px-4 font-semibold">Status Kepegawaian</th>
                      <th className="py-2.5 px-4 font-semibold">Peran e-Rapor</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-700/70">
                    {previewGTK.map((g, idx) => (
                      <tr key={idx} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        <td className="py-2.5 px-4 font-semibold text-slate-900 dark:text-slate-100">
                          {g.nama}
                        </td>
                        <td className="py-2.5 px-4 font-mono text-slate-700 dark:text-slate-300">
                          {g.nip}
                        </td>
                        <td className="py-2.5 px-4 font-mono text-slate-600 dark:text-slate-400">
                          {g.nuptk}
                        </td>
                        <td className="py-2.5 px-4 text-slate-800 dark:text-slate-200">{g.jenisPtk}</td>
                        <td className="py-2.5 px-4 text-slate-700 dark:text-slate-300">
                          {g.statusKepegawaian}
                        </td>
                        <td className="py-2.5 px-4 font-medium text-[#0d47a1] dark:text-blue-400">
                          {g.role === 'ADMIN'
                            ? 'Admin / Operator'
                            : g.role === 'WALI_KELAS'
                            ? 'Wali Kelas'
                            : 'Guru Mapel'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
