import React, { useMemo, useState } from 'react';
import {
  Upload,
  FileSpreadsheet,
  FileText,
  Download,
  CheckCircle2,
  Trash2,
  Plus,
  X,
  AlertCircle,
  Loader2,
  Sparkles,
} from 'lucide-react';
import { ERaporStore } from '../../store/useERaporStore';
import {
  downloadGtkImportTemplateCsv,
  downloadGtkImportTemplateXlsx,
  ParsedGtkImportRow,
  parseGtkPdfSkFile,
  parseGtkSpreadsheetFile,
} from '../../utils/gtkImportParser';
import { validatePdfFile, validateSpreadsheetFile } from '../../utils/securityUtils';

interface AdminGtkAutoImportPanelProps {
  store: ERaporStore;
}

const MINI_INPUT =
  'w-full px-2 py-1 text-xs border border-slate-300 dark:border-slate-600 rounded bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0d47a1]';

export function AdminGtkAutoImportPanel({ store }: AdminGtkAutoImportPanelProps) {
  const { state, bulkUpsertGtkAccountsFromImport, pushToast } = store;

  const jenjangSubjects = useMemo(
    () =>
      state.subjects
        .filter((s) => s.jenjang.includes(state.school.jenjang))
        .sort((a, b) => a.urutan - b.urutan),
    [state.subjects, state.school.jenjang]
  );

  const [previewRows, setPreviewRows] = useState<ParsedGtkImportRow[]>([]);
  const [sourceSummary, setSourceSummary] = useState<string>('');
  const [warningMsg, setWarningMsg] = useState<string>('');
  const [parsingMode, setParsingMode] = useState<'IDLE' | 'CSV' | 'PDF'>('IDLE');
  const [savingBulk, setSavingBulk] = useState<boolean>(false);

  // Per-row quick add Mapel x Kelas selector state
  const [addingPairRowId, setAddingPairRowId] = useState<string | null>(null);
  const [quickSubjectId, setQuickSubjectId] = useState<string>('');
  const [quickClassId, setQuickClassId] = useState<string>('');

  const handleDownloadTemplateXlsx = () => {
    downloadGtkImportTemplateXlsx({
      jenjang: state.school.jenjang,
      subjects: state.subjects,
      classes: state.classes,
      ekskulOptions: state.ekskulOptions,
    });
    pushToast(
      'info',
      `Template Excel (.xlsx) GTK (${state.school.jenjang}) diunduh`,
      'Isi sheet pertama dengan data guru & penugasan lalu unggah kembali ke Opsi A.'
    );
  };

  const handleDownloadTemplate = () => {
    downloadGtkImportTemplateCsv({
      jenjang: state.school.jenjang,
      subjects: state.subjects,
      classes: state.classes,
      ekskulOptions: state.ekskulOptions,
    });
    pushToast(
      'info',
      `Template CSV GTK (${state.school.jenjang}) diunduh`,
      'Isi kolom Nama, NIP/NUPTK, Mapel, Kelas, Wali Kelas, & Ekskul lalu unggah kembali.'
    );
  };

  const handleUploadSpreadsheet = async (file: File | null) => {
    if (!file) return;
    const check = validateSpreadsheetFile(file);
    if (!check.valid) {
      pushToast('error', 'File CSV/Excel ditolak', check.error);
      return;
    }

    setParsingMode('CSV');
    setWarningMsg('');
    try {
      const res = await parseGtkSpreadsheetFile(file, {
        jenjang: state.school.jenjang,
        subjects: state.subjects,
        classes: state.classes,
        ekskulOptions: state.ekskulOptions,
        existingUsernames: state.users.map((u) => u.username),
      });

      if (res.rows.length === 0) {
        setWarningMsg(res.warning ?? 'Tidak ada baris guru valid yang ditemukan pada file.');
        pushToast('warning', 'Tidak ada data GTK terbaca', res.warning);
      } else {
        setPreviewRows(res.rows);
        setSourceSummary(`CSV/Excel: ${file.name} (${res.rows.length} akun GTK terdeteksi)`);
        pushToast(
          'success',
          `${res.rows.length} akun GTK berhasil dibaca dari CSV/Excel`,
          'Periksa tabel pratinjau lalu klik "Simpan & Aktifkan Semua Akun Guru".'
        );
      }
    } catch {
      setWarningMsg('Gagal membaca file CSV/Excel. Pastikan file tidak terenkripsi atau rusak.');
      pushToast('error', 'Gagal memproses file CSV/Excel');
    } finally {
      setParsingMode('IDLE');
    }
  };

  const handleUploadPdfSk = async (file: File | null) => {
    if (!file) return;
    const check = validatePdfFile(file);
    if (!check.valid) {
      pushToast('error', 'File PDF SK ditolak', check.error);
      return;
    }

    setParsingMode('PDF');
    setWarningMsg('');
    try {
      const res = await parseGtkPdfSkFile(file, {
        jenjang: state.school.jenjang,
        subjects: state.subjects,
        classes: state.classes,
        ekskulOptions: state.ekskulOptions,
        existingUsernames: state.users.map((u) => u.username),
      });

      if (res.rows.length === 0) {
        setWarningMsg(
          res.warning ??
            'Belum ditemukan data guru pada PDF SK ini. Gunakan PDF teks asli atau unggah CSV/Excel.'
        );
        pushToast('warning', 'Ekstraksi PDF SK belum menemukan data guru', res.warning);
      } else {
        setPreviewRows(res.rows);
        setSourceSummary(
          `PDF SK: ${file.name} (${res.pageCount} halaman · ${res.rows.length} akun GTK terdeteksi)`
        );
        pushToast(
          'success',
          `${res.rows.length} akun GTK diekstrak dari PDF SK (${res.pageCount} hal.)`,
          'Username & PIN default dibuat otomatis. Periksa hasil pratinjau sebelum aktivasi massal.'
        );
      }
    } catch {
      setWarningMsg(
        'Gagal mengekstrak teks dari file PDF. Pastikan file PDF valid dan tidak diproteksi sandi.'
      );
      pushToast('error', 'Gagal membaca file PDF SK');
    } finally {
      setParsingMode('IDLE');
    }
  };

  const updateRow = (rowId: string, patch: Partial<ParsedGtkImportRow>) => {
    setPreviewRows((prev) => prev.map((r) => (r.id === rowId ? { ...r, ...patch } : r)));
  };

  const removeRow = (rowId: string) => {
    setPreviewRows((prev) => prev.filter((r) => r.id !== rowId));
  };

  const removeTeachingPair = (rowId: string, subjectId: string, classId: string) => {
    setPreviewRows((prev) =>
      prev.map((r) =>
        r.id === rowId
          ? {
              ...r,
              teachingPairs: r.teachingPairs.filter(
                (p) => !(p.subjectId === subjectId && p.classId === classId)
              ),
            }
          : r
      )
    );
  };

  const openQuickAddPair = (rowId: string) => {
    setAddingPairRowId(rowId);
    setQuickSubjectId(jenjangSubjects[0]?.id ?? '');
    setQuickClassId(state.classes[0]?.id ?? '');
  };

  const confirmQuickAddPair = (rowId: string) => {
    if (!quickSubjectId || !quickClassId) return;
    setPreviewRows((prev) =>
      prev.map((r) => {
        if (r.id !== rowId) return r;
        const exists = r.teachingPairs.some(
          (p) => p.subjectId === quickSubjectId && p.classId === quickClassId
        );
        if (exists) return r;
        return {
          ...r,
          teachingPairs: [
            ...r.teachingPairs,
            { subjectId: quickSubjectId, classId: quickClassId },
          ],
        };
      })
    );
    setAddingPairRowId(null);
  };

  const toggleRowEkskul = (rowId: string, ekskulId: string) => {
    setPreviewRows((prev) =>
      prev.map((r) => {
        if (r.id !== rowId) return r;
        const exists = r.ekskulIds.includes(ekskulId);
        const nextIds = exists
          ? r.ekskulIds.filter((id) => id !== ekskulId)
          : [...r.ekskulIds, ekskulId];
        return {
          ...r,
          ekskulIds: nextIds,
          isPembinaEkskul: nextIds.length > 0,
        };
      })
    );
  };

  const handleActivateAll = async () => {
    if (previewRows.length === 0) return;
    setSavingBulk(true);
    const res = await bulkUpsertGtkAccountsFromImport(
      previewRows.map((r) => ({
        nama: r.nama,
        nip: r.nip,
        nuptk: r.nuptk,
        username: r.username,
        personalPin: r.defaultPin,
        teachingPairs: r.teachingPairs,
        isWaliKelas: r.isWaliKelas,
        waliClassId: r.isWaliKelas ? r.waliClassId : undefined,
        isPembinaEkskul: r.isPembinaEkskul,
        ekskulIds: r.isPembinaEkskul ? r.ekskulIds : [],
        isKoordinatorKokurikuler: r.isKoordinatorKokurikuler,
      }))
    );
    setSavingBulk(false);

    if (!res.ok) {
      setWarningMsg(res.error ?? 'Gagal menyimpan akun GTK secara massal.');
      return;
    }

    setPreviewRows([]);
    setSourceSummary('');
    setWarningMsg('');
  };

  return (
    <section className="bg-white dark:bg-[#1e293b] border border-[#0d47a1]/30 dark:border-blue-700/60 rounded-lg overflow-hidden">
      {/* Top Bar */}
      <div className="p-5 bg-[#e8f0fe]/45 dark:bg-blue-950/30 border-b border-slate-200 dark:border-slate-700 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-md bg-[#0d47a1] text-white flex items-center justify-center shrink-0 mt-0.5">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Import Otomatis GTK &amp; Penugasan (CSV/Excel &amp; PDF SK)
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 max-w-2xl">
              Buat puluhan akun Guru sekaligus beserta penugasan Multi-Mapel, Wali Kelas, Pembina Ekskul, dan Koordinator P5 dalam 1 kali unggah. Seluruh pembacaan berjalan lokal di browser (offline-first).
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleDownloadTemplateXlsx}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Unduh Template Excel (.xlsx)
          </button>
          <button
            type="button"
            onClick={handleDownloadTemplate}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0d47a1] dark:text-blue-300 bg-white dark:bg-slate-900 border border-[#0d47a1]/40 dark:border-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/60 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Unduh Template CSV (.csv)
          </button>
        </div>
      </div>

      {/* 2 Upload Options Grid */}
      <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Opsi A: CSV / Excel */}
        <div className="border border-slate-200 dark:border-slate-700 rounded-md p-4 bg-slate-50/50 dark:bg-slate-900/40 flex flex-col justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-8 h-8 rounded-md bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <FileSpreadsheet className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100">
                Opsi A — Unggah CSV / Excel Data Guru &amp; Penugasan
              </h3>
              <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                Mendukung <span className="font-mono">.csv, .xlsx, .xls</span> dengan kolom:{' '}
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  Nama Lengkap, NIP/NUPTK, Username, Password/PIN, Mapel Diampu, Kelas/Rombel, Tugas Wali Kelas, Tugas Pembina Ekskul, Koordinator Kokurikuler
                </span>
                .
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200/80 dark:border-slate-700/80">
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              Maks. 10 MB · Otomatis cocokkan Mapel {state.school.jenjang}
            </span>
            <label className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0">
              {parsingMode === 'CSV' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Upload className="w-3.5 h-3.5" />
              )}
              {parsingMode === 'CSV' ? 'Membaca File...' : 'Unggah CSV / Excel'}
              <input
                type="file"
                accept=".csv,.xlsx,.xls,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
                className="hidden"
                disabled={parsingMode !== 'IDLE'}
                onChange={(e) => {
                  void handleUploadSpreadsheet(e.target.files?.[0] ?? null);
                  e.target.value = '';
                }}
              />
            </label>
          </div>
        </div>

        {/* Opsi B: PDF SK Pembagian Tugas */}
        <div className="border border-slate-200 dark:border-slate-700 rounded-md p-4 bg-slate-50/50 dark:bg-slate-900/40 flex flex-col justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-8 h-8 rounded-md bg-blue-100 dark:bg-blue-950/60 text-[#0d47a1] dark:text-blue-400 flex items-center justify-center shrink-0">
              <FileText className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100">
                Opsi B — Unggah File PDF SK Pembagian Tugas Mengajar
              </h3>
              <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                Mengekstrak teks PDF SK sekolah secara cerdas untuk mendeteksi Nama Guru, NIP/NUPTK, Mata Pelajaran, Kelas, Wali Kelas, Pembina Ekskul, serta membuatkan Username &amp; PIN default otomatis.
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200/80 dark:border-slate-700/80">
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              Format .pdf teks · Maks. 15 MB
            </span>
            <label className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0d47a1] hover:bg-[#09367c] rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0">
              {parsingMode === 'PDF' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Upload className="w-3.5 h-3.5" />
              )}
              {parsingMode === 'PDF' ? 'Mengekstrak PDF SK...' : 'Unggah PDF SK'}
              <input
                type="file"
                accept=".pdf,application/pdf"
                className="hidden"
                disabled={parsingMode !== 'IDLE'}
                onChange={(e) => {
                  void handleUploadPdfSk(e.target.files?.[0] ?? null);
                  e.target.value = '';
                }}
              />
            </label>
          </div>
        </div>
      </div>

      {/* Warning Notice */}
      {warningMsg && (
        <div className="mx-5 mb-5 px-4 py-3 rounded-md bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 flex items-start gap-2.5 text-xs text-amber-800 dark:text-amber-300">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <p>{warningMsg}</p>
        </div>
      )}

      {/* Editable Preview Table */}
      {previewRows.length > 0 && (
        <div className="border-t border-slate-200 dark:border-slate-700">
          <div className="px-5 py-3.5 bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100">
                Pratinjau &amp; Koreksi Data GTK Sebelum Aktivasi ({previewRows.length} Baris)
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                {sourceSummary} · Anda dapat mengoreksi nama, username, PIN, mapel, atau jabatan langsung pada tabel.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setPreviewRows([]);
                  setSourceSummary('');
                  setWarningMsg('');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-md cursor-pointer whitespace-nowrap"
              >
                <X className="w-3.5 h-3.5" />
                Batalkan
              </button>
              <button
                type="button"
                disabled={savingBulk}
                onClick={() => void handleActivateAll()}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 rounded-md transition-colors cursor-pointer whitespace-nowrap"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                {savingBulk
                  ? 'Mengaktifkan Akun...'
                  : `Simpan & Aktifkan Semua Akun Guru (${previewRows.length})`}
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/50 text-slate-600 dark:text-slate-300">
                  <th className="py-2.5 px-3 font-semibold w-52">Nama &amp; NIP/NUPTK</th>
                  <th className="py-2.5 px-3 font-semibold w-44">Username &amp; PIN</th>
                  <th className="py-2.5 px-3 font-semibold min-w-[230px]">
                    Tugas Mengajar (Mapel × Kelas)
                  </th>
                  <th className="py-2.5 px-3 font-semibold min-w-[240px]">
                    Tugas Tambahan (Wali / Ekskul / P5)
                  </th>
                  <th className="py-2.5 px-3 font-semibold text-right w-14">Hapus</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {previewRows.map((row) => (
                  <tr
                    key={row.id}
                    className="align-top hover:bg-slate-50/60 dark:hover:bg-slate-800/30"
                  >
                    {/* Nama & NIP */}
                    <td className="py-2.5 px-3 space-y-1.5">
                      <input
                        type="text"
                        value={row.nama}
                        onChange={(e) => updateRow(row.id, { nama: e.target.value })}
                        placeholder="Nama Lengkap & Gelar"
                        className={`${MINI_INPUT} font-semibold`}
                      />
                      <input
                        type="text"
                        value={row.nip === '-' ? '' : row.nip}
                        onChange={(e) => updateRow(row.id, { nip: e.target.value || '-' })}
                        placeholder="NIP / NUPTK"
                        className={`${MINI_INPUT} font-mono text-[11px]`}
                      />
                      {row.notes && (
                        <p className="text-[10px] text-amber-700 dark:text-amber-400">
                          {row.notes}
                        </p>
                      )}
                    </td>

                    {/* Username & PIN */}
                    <td className="py-2.5 px-3 space-y-1.5">
                      <input
                        type="text"
                        value={row.username}
                        onChange={(e) =>
                          updateRow(row.id, {
                            username: e.target.value.toLowerCase().replace(/[^a-z0-9._@-]/g, ''),
                          })
                        }
                        placeholder="username"
                        className={`${MINI_INPUT} font-mono text-[#0d47a1] dark:text-blue-400`}
                      />
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] text-slate-500 dark:text-slate-400 shrink-0">
                          PIN:
                        </span>
                        <input
                          type="text"
                          value={row.defaultPin}
                          onChange={(e) => updateRow(row.id, { defaultPin: e.target.value })}
                          placeholder="123456"
                          className={`${MINI_INPUT} font-mono text-[11px]`}
                        />
                      </div>
                    </td>

                    {/* Tugas Mengajar */}
                    <td className="py-2.5 px-3 space-y-1.5">
                      {row.teachingPairs.length === 0 ? (
                        <p className="text-[11px] text-slate-400">Belum ada mapel terdeteksi</p>
                      ) : (
                        <div className="flex flex-wrap gap-1">
                          {row.teachingPairs.map((pair) => {
                            const subj = state.subjects.find((s) => s.id === pair.subjectId);
                            const cls = state.classes.find((c) => c.id === pair.classId);
                            return (
                              <span
                                key={`${pair.subjectId}::${pair.classId}`}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[11px] text-slate-800 dark:text-slate-200"
                              >
                                <span className="font-medium">
                                  {subj?.kode ?? pair.subjectId}
                                </span>
                                <span className="text-slate-500 dark:text-slate-400">
                                  ({cls?.nama ?? pair.classId})
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    removeTeachingPair(row.id, pair.subjectId, pair.classId)
                                  }
                                  className="text-slate-400 hover:text-red-600 cursor-pointer"
                                  title="Hapus pasangan"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </span>
                            );
                          })}
                        </div>
                      )}

                      {addingPairRowId === row.id ? (
                        <div className="flex flex-wrap items-center gap-1 pt-1">
                          <select
                            value={quickSubjectId}
                            onChange={(e) => setQuickSubjectId(e.target.value)}
                            className="px-1.5 py-1 text-[11px] border border-slate-300 dark:border-slate-600 rounded bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 max-w-[140px]"
                          >
                            {jenjangSubjects.map((s) => (
                              <option key={s.id} value={s.id}>
                                {s.kode} — {s.nama}
                              </option>
                            ))}
                          </select>
                          <select
                            value={quickClassId}
                            onChange={(e) => setQuickClassId(e.target.value)}
                            className="px-1.5 py-1 text-[11px] border border-slate-300 dark:border-slate-600 rounded bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                          >
                            {state.classes.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.nama}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => confirmQuickAddPair(row.id)}
                            className="px-2 py-1 text-[11px] font-semibold text-white bg-[#0d47a1] rounded cursor-pointer"
                          >
                            OK
                          </button>
                          <button
                            type="button"
                            onClick={() => setAddingPairRowId(null)}
                            className="px-1.5 py-1 text-[11px] text-slate-500 cursor-pointer"
                          >
                            Batal
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => openQuickAddPair(row.id)}
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-[#0d47a1] dark:text-blue-400 hover:underline cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                          Tambah Mapel/Kelas
                        </button>
                      )}
                    </td>

                    {/* Tugas Tambahan */}
                    <td className="py-2.5 px-3 space-y-2">
                      {/* Wali Kelas */}
                      <div className="flex items-center gap-2">
                        <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-800 dark:text-slate-200 cursor-pointer shrink-0">
                          <input
                            type="checkbox"
                            checked={row.isWaliKelas}
                            onChange={(e) =>
                              updateRow(row.id, {
                                isWaliKelas: e.target.checked,
                                waliClassId:
                                  e.target.checked && !row.waliClassId
                                    ? state.classes[0]?.id ?? ''
                                    : row.waliClassId,
                              })
                            }
                            className="accent-[#0d47a1]"
                          />
                          Wali Kelas
                        </label>
                        {row.isWaliKelas && (
                          <select
                            value={row.waliClassId}
                            onChange={(e) => updateRow(row.id, { waliClassId: e.target.value })}
                            className="px-1.5 py-0.5 text-[11px] border border-slate-300 dark:border-slate-600 rounded bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                          >
                            {state.classes.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.nama}
                              </option>
                            ))}
                          </select>
                        )}
                      </div>

                      {/* Pembina Ekskul */}
                      <div className="space-y-1">
                        <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-800 dark:text-slate-200 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={row.isPembinaEkskul}
                            onChange={(e) =>
                              updateRow(row.id, {
                                isPembinaEkskul: e.target.checked,
                                ekskulIds:
                                  e.target.checked && row.ekskulIds.length === 0
                                    ? state.ekskulOptions[0]
                                      ? [state.ekskulOptions[0].id]
                                      : []
                                    : row.ekskulIds,
                              })
                            }
                            className="accent-[#0d47a1]"
                          />
                          Pembina Ekskul
                        </label>
                        {row.isPembinaEkskul && (
                          <div className="flex flex-wrap gap-1.5 pl-4">
                            {state.ekskulOptions.map((eks) => (
                              <label
                                key={eks.id}
                                className="inline-flex items-center gap-1 text-[10px] text-slate-600 dark:text-slate-300 cursor-pointer"
                              >
                                <input
                                  type="checkbox"
                                  checked={row.ekskulIds.includes(eks.id)}
                                  onChange={() => toggleRowEkskul(row.id, eks.id)}
                                  className="accent-[#0d47a1]"
                                />
                                {eks.nama}
                              </label>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Koordinator Kokurikuler P5 */}
                      <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-800 dark:text-slate-200 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={row.isKoordinatorKokurikuler}
                          onChange={(e) =>
                            updateRow(row.id, { isKoordinatorKokurikuler: e.target.checked })
                          }
                          className="accent-[#0d47a1]"
                        />
                        Koordinator Kokurikuler (P5)
                      </label>
                    </td>

                    {/* Remove */}
                    <td className="py-2.5 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => removeRow(row.id)}
                        className="p-1 text-slate-400 hover:text-red-600 dark:hover:text-red-400 cursor-pointer"
                        title="Hapus baris ini dari pratinjau"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
