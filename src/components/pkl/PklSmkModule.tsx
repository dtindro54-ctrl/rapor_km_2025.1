import React, { useEffect, useMemo, useState } from 'react';
import {
  Briefcase,
  Building,
  Download,
  Upload,
  Save,
  RefreshCw,
  Plus,
  Trash2,
  Printer,
  Lock,
} from 'lucide-react';
import { ERaporStore } from '../../store/useERaporStore';
import { PklAspectScores, StudentPklRecord } from '../../types/erapor';
import {
  computePklFinalScore,
  downloadCSV,
  generatePklDeskripsi,
  parseCSV,
  PKL_ASPECTS,
} from '../../utils/raporUtils';
import { validateCsvFile } from '../../utils/securityUtils';

interface PklSmkModuleProps {
  store: ERaporStore;
  onOpenPrintRapor?: (classId: string) => void;
}

const INPUT_XS =
  'w-full px-3 py-2 text-xs border border-slate-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 disabled:bg-slate-100 dark:disabled:bg-slate-800 focus:outline-none focus:border-[#0d47a1]';

export function PklSmkModule({ store, onOpenPrintRapor }: PklSmkModuleProps) {
  const {
    state,
    addPklPartner,
    removePklPartner,
    upsertStudentPklRecord,
    bulkImportPklPlacements,
    pushToast,
  } = store;

  const [activeTab, setActiveTab] = useState<'penilaian' | 'mitra'>('penilaian');

  const smkClasses = useMemo(
    () => state.classes.filter((c) => c.jenjang === 'SMK'),
    [state.classes]
  );

  const [selectedClassId, setSelectedClassId] = useState<string>(smkClasses[0]?.id ?? '');

  useEffect(() => {
    if (!smkClasses.some((c) => c.id === selectedClassId)) {
      setSelectedClassId(smkClasses[0]?.id ?? '');
    }
  }, [smkClasses, selectedClassId]);

  const activeClass =
    smkClasses.find((c) => c.id === selectedClassId) ?? smkClasses[0];

  const classStudents = useMemo(
    () => state.students.filter((s) => s.classId === activeClass?.id),
    [state.students, activeClass?.id]
  );

  const [selectedStudentId, setSelectedStudentId] = useState<string>(classStudents[0]?.id ?? '');

  useEffect(() => {
    if (!classStudents.some((s) => s.id === selectedStudentId)) {
      setSelectedStudentId(classStudents[0]?.id ?? '');
    }
  }, [classStudents, selectedStudentId]);

  const activeStudent =
    classStudents.find((s) => s.id === selectedStudentId) ?? classStudents[0];

  const isLocked = activeClass?.isLockedByAdmin ?? false;
  const teacherOptions = useMemo(
    () => state.users.filter((u) => u.role === 'GURU' || u.role === 'WALI_KELAS'),
    [state.users]
  );

  const savedRecord: StudentPklRecord | null = useMemo(() => {
    if (!activeStudent || !activeClass) return null;
    const found = state.pklRecords.find((r) => r.studentId === activeStudent.id);
    if (found) return found;
    const defaultPartner = state.pklPartners[0];
    const defaultTeacher = teacherOptions[0];
    const defaultScores: PklAspectScores = {
      softSkills: 88,
      hardSkillsSpesifik: 88,
      hardSkillsBaru: 85,
      kemandirianWirausaha: 84,
    };
    return {
      id: `pkl-${activeStudent.id}`,
      studentId: activeStudent.id,
      classId: activeClass.id,
      partnerId: defaultPartner?.id,
      namaMitra: defaultPartner?.namaMitra ?? '',
      lokasi: defaultPartner?.lokasi ?? '',
      lamaBulan: 6,
      instrukturIndustri: defaultPartner?.instrukturDefault ?? '',
      guruPembimbingId: defaultTeacher?.id ?? '',
      guruPembimbingNama: defaultTeacher?.nama ?? '',
      aspekScores: defaultScores,
      nilaiAkhirPkl: computePklFinalScore(defaultScores),
      deskripsiOtomatis: generatePklDeskripsi(defaultScores, activeClass.konsentrasiKeahlian),
      catatanInstruktur: '',
      sakitPkl: 0,
      izinPkl: 0,
      alpaPkl: 0,
      updatedAt: new Date().toISOString(),
    };
  }, [state.pklRecords, activeStudent, activeClass, state.pklPartners, teacherOptions]);

  const [partnerName, setPartnerName] = useState('');
  const [partnerBidang, setPartnerBidang] = useState('');
  const [partnerLokasi, setPartnerLokasi] = useState('');
  const [partnerInstruktur, setPartnerInstruktur] = useState('');
  const [partnerTelp, setPartnerTelp] = useState('');

  const handleRecordPatch = (patch: Partial<StudentPklRecord>, silent = true) => {
    if (!savedRecord || isLocked) return;
    upsertStudentPklRecord({ ...savedRecord, ...patch }, silent);
  };

  const handleSelectPartner = (partnerId: string) => {
    if (!savedRecord || isLocked) return;
    const p = state.pklPartners.find((item) => item.id === partnerId);
    if (!p) {
      handleRecordPatch({ partnerId: '' }, true);
      return;
    }
    handleRecordPatch(
      {
        partnerId: p.id,
        namaMitra: p.namaMitra,
        lokasi: p.lokasi,
        instrukturIndustri: p.instrukturDefault,
      },
      true
    );
  };

  const handleAspectScoreChange = (key: keyof PklAspectScores, rawVal: string) => {
    if (!savedRecord || isLocked) return;
    const num = rawVal === '' ? 0 : Math.min(100, Math.max(0, Number(rawVal)));
    if (Number.isNaN(num)) return;
    const nextScores: PklAspectScores = {
      ...savedRecord.aspekScores,
      [key]: num,
    };
    handleRecordPatch({ aspekScores: nextScores }, true);
  };

  const handleRegenerateDesc = () => {
    if (!savedRecord || isLocked) return;
    handleRecordPatch({ deskripsiCustom: '' }, false);
  };

  const handleDownloadPlacementTemplate = () => {
    const rows = classStudents.map((stu) => {
      const rec = state.pklRecords.find((r) => r.studentId === stu.id);
      return [
        stu.nisn,
        stu.nama,
        rec?.namaMitra || 'PT Telkom Indonesia Tbk — Divisi Digital Service Bandung',
        rec?.lokasi || 'Jl. Gegerkalong Hilir No. 47, Kota Bandung',
        rec?.lamaBulan || 6,
        rec?.instrukturIndustri || 'Ir. Bagus Wicaksono, M.T.',
        rec?.guruPembimbingNama || 'Budi Santoso, S.Pd., Gr.',
      ];
    });
    downloadCSV(
      `Template_Penempatan_PKL_${activeClass?.nama.replace(/\s+/g, '_') ?? 'SMK'}.csv`,
      [
        'NISN',
        'Nama_Siswa',
        'Nama_Mitra_DUDI',
        'Lokasi',
        'Lama_Bulan',
        'Instruktur_Industri',
        'Guru_Pembimbing',
      ],
      rows.length > 0
        ? rows
        : [
            [
              '0074192831',
              'Ardian Firmansyah',
              'PT Telkom Indonesia Tbk',
              'Jl. Gegerkalong Hilir No. 47, Bandung',
              6,
              'Ir. Bagus Wicaksono, M.T.',
              'Budi Santoso, S.Pd., Gr.',
            ],
          ]
    );
    pushToast('info', 'Template CSV Penempatan PKL SMK diunduh');
  };

  const handleImportPlacementCSV = (file: File | null) => {
    if (!file) return;
    const validation = validateCsvFile(file);
    if (!validation.valid) {
      pushToast('error', 'File CSV Penempatan PKL ditolak', validation.error);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const rows = parseCSV(text);
      if (rows.length < 2) {
        pushToast('error', 'File CSV Penempatan PKL kosong atau tidak valid');
        return;
      }
      const mapped = rows.slice(1).map((cols) => ({
        nisn: (cols[0] ?? '').trim().replace(/^'/, ''),
        namaSiswa: (cols[1] ?? '').trim(),
        namaMitra: (cols[2] ?? '').trim(),
        lokasi: (cols[3] ?? '').trim(),
        lamaBulan: Number(cols[4]) || 6,
        instrukturIndustri: (cols[5] ?? '').trim(),
        guruPembimbingNama: (cols[6] ?? '').trim(),
      }));
      bulkImportPklPlacements(mapped);
    };
    reader.readAsText(file);
  };

  const handleAddPartner = (e: React.FormEvent) => {
    e.preventDefault();
    if (!partnerName.trim() || !partnerLokasi.trim()) {
      pushToast('warning', 'Nama Mitra DU/DI dan Lokasi wajib diisi');
      return;
    }
    addPklPartner({
      namaMitra: partnerName.trim(),
      bidangUsaha: partnerBidang.trim() || 'Mitra Dunia Kerja',
      lokasi: partnerLokasi.trim(),
      instrukturDefault: partnerInstruktur.trim() || '-',
      telepon: partnerTelp.trim() || '-',
    });
    setPartnerName('');
    setPartnerBidang('');
    setPartnerLokasi('');
    setPartnerInstruktur('');
    setPartnerTelp('');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#0d47a1] dark:text-blue-400">
            Modul Khusus SMK · Standar Kurikulum Merdeka Kemendikdasmen
          </p>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100 tracking-tight mt-1">
            Penilaian Praktik Kerja Lapangan (PKL) & Mitra DU/DI
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-3xl">
            Kelola penempatan Mitra DU/DI, input skor 4 aspek capaian PKL (Soft Skills, Hard Skills Spesifik, Hard Skills Baru, Kemandirian Wirausaha), catatan instruktur industri, dan kehadiran industri untuk Rapor Akhir SMK Fase F.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadPlacementTemplate}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-[#1e293b] border border-slate-300 dark:border-slate-600 hover:border-[#0d47a1] dark:hover:border-blue-400 rounded-md whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Template CSV PKL
          </button>

          <label className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-[#1e293b] border border-slate-300 dark:border-slate-600 hover:border-[#0d47a1] dark:hover:border-blue-400 rounded-md whitespace-nowrap cursor-pointer">
            <Upload className="w-3.5 h-3.5" />
            Impor CSV Penempatan
            <input
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(e) => {
                handleImportPlacementCSV(e.target.files?.[0] ?? null);
                e.target.value = '';
              }}
            />
          </label>

          {onOpenPrintRapor && activeClass && (
            <button
              type="button"
              onClick={() => onOpenPrintRapor(activeClass.id)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0d47a1] hover:bg-[#09367c] rounded-md whitespace-nowrap cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Cetak Rapor SMK ({activeClass.nama})
            </button>
          )}
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-lg w-fit">
        <button
          type="button"
          onClick={() => setActiveTab('penilaian')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
            activeTab === 'penilaian'
              ? 'bg-[#0d47a1] text-white'
              : 'text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <Briefcase className="w-3.5 h-3.5" />
          Penempatan & Penilaian PKL Siswa
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('mitra')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
            activeTab === 'mitra'
              ? 'bg-[#0d47a1] text-white'
              : 'text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <Building className="w-3.5 h-3.5" />
          Master Mitra DU/DI ({state.pklPartners.length})
        </button>
      </div>

      {/* TAB 1: PENEMPATAN & PENILAIAN PKL SISWA */}
      {activeTab === 'penilaian' && (
        <>
          {smkClasses.length === 0 ? (
            <div className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg p-8 text-center">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Belum Ada Rombel SMK Terdaftar
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Impor data siswa SMK melalui menu Impor Dapodik (CSV/Excel) untuk mulai mengelola PKL.
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Selector Strip */}
              <section className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg p-5 grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
                <div className="md:col-span-4">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Pilih Rombel SMK
                  </label>
                  <select
                    value={activeClass?.id ?? ''}
                    onChange={(e) => {
                      const cid = e.target.value;
                      setSelectedClassId(cid);
                      const first = state.students.find((s) => s.classId === cid);
                      setSelectedStudentId(first?.id ?? '');
                    }}
                    className={`${INPUT_XS} font-semibold`}
                  >
                    {smkClasses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nama} — {c.fase} ({c.konsentrasiKeahlian || 'SMK'})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-5">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Pilih Peserta Didik ({classStudents.length} Siswa)
                  </label>
                  <select
                    value={activeStudent?.id ?? ''}
                    onChange={(e) => setSelectedStudentId(e.target.value)}
                    className={`${INPUT_XS} font-semibold`}
                  >
                    {classStudents.length === 0 ? (
                      <option value="">-- Belum ada siswa pada rombel ini --</option>
                    ) : (
                      classStudents.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.nama} — NISN {s.nisn}
                        </option>
                      ))
                    )}
                  </select>
                </div>

                <div className="md:col-span-3 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    disabled={isLocked || !savedRecord}
                    onClick={() => savedRecord && upsertStudentPklRecord(savedRecord, false)}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0d47a1] hover:bg-[#09367c] disabled:opacity-50 rounded-md cursor-pointer whitespace-nowrap"
                  >
                    <Save className="w-3.5 h-3.5" />
                    Simpan & Sinkron Rapor
                  </button>
                </div>
              </section>

              {isLocked && (
                <div className="bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/70 rounded-lg px-4 py-3 flex items-center gap-2 text-xs text-red-800 dark:text-red-300">
                  <Lock className="w-4 h-4 shrink-0" />
                  Rombel SMK ini sedang dikunci oleh Admin Sekolah.
                </div>
              )}

              {savedRecord && activeStudent && activeClass && (
                <>
                  {/* Penempatan DU/DI Card */}
                  <section className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg p-6 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-700">
                      <div>
                        <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          1. Penempatan Mitra Dunia Kerja (DU/DI) — {activeStudent.nama}
                        </h2>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          Konsentrasi Keahlian: {activeClass.konsentrasiKeahlian || '-'} · {activeClass.fase}
                        </p>
                      </div>
                      <span className="text-xs font-mono tabular-nums font-semibold text-[#0d47a1] dark:text-blue-400">
                        Nilai Akhir PKL: {savedRecord.nilaiAkhirPkl}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                      <div className="md:col-span-6">
                        <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                          Pilih Cepat dari Master Mitra DU/DI
                        </label>
                        <select
                          disabled={isLocked}
                          value={savedRecord.partnerId ?? ''}
                          onChange={(e) => handleSelectPartner(e.target.value)}
                          className={INPUT_XS}
                        >
                          <option value="">-- Input Manual / Kustom --</option>
                          {state.pklPartners.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.namaMitra} ({p.bidangUsaha})
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="md:col-span-6">
                        <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                          Nama Mitra DU/DI (Perusahaan / Instansi)
                        </label>
                        <input
                          type="text"
                          disabled={isLocked}
                          value={savedRecord.namaMitra}
                          onChange={(e) => handleRecordPatch({ namaMitra: e.target.value })}
                          placeholder="Contoh: PT Telkom Indonesia Tbk"
                          className={INPUT_XS}
                        />
                      </div>

                      <div className="md:col-span-6">
                        <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                          Lokasi / Alamat Industri
                        </label>
                        <input
                          type="text"
                          disabled={isLocked}
                          value={savedRecord.lokasi}
                          onChange={(e) => handleRecordPatch({ lokasi: e.target.value })}
                          className={INPUT_XS}
                        />
                      </div>

                      <div className="md:col-span-2">
                        <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                          Lamanya (Bulan)
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={12}
                          disabled={isLocked}
                          value={savedRecord.lamaBulan}
                          onChange={(e) =>
                            handleRecordPatch({ lamaBulan: Math.max(1, Number(e.target.value) || 1) })
                          }
                          className={`${INPUT_XS} font-mono tabular-nums`}
                        />
                      </div>

                      <div className="md:col-span-4">
                        <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                          Nama Instruktur Industri
                        </label>
                        <input
                          type="text"
                          disabled={isLocked}
                          value={savedRecord.instrukturIndustri}
                          onChange={(e) =>
                            handleRecordPatch({ instrukturIndustri: e.target.value })
                          }
                          className={INPUT_XS}
                        />
                      </div>

                      <div className="md:col-span-6">
                        <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                          Guru Pembimbing Sekolah
                        </label>
                        <select
                          disabled={isLocked}
                          value={savedRecord.guruPembimbingId}
                          onChange={(e) => {
                            const u = teacherOptions.find((t) => t.id === e.target.value);
                            handleRecordPatch({
                              guruPembimbingId: e.target.value,
                              guruPembimbingNama: u?.nama ?? '',
                            });
                          }}
                          className={INPUT_XS}
                        >
                          <option value="">-- Belum Ditugaskan --</option>
                          {teacherOptions.map((u) => (
                            <option key={u.id} value={u.id}>
                              {u.nama} (NIP {u.nip})
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </section>

                  {/* 4 Aspek Penilaian TP PKL */}
                  <section className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg overflow-hidden">
                    <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          2. Input Nilai & Tujuan Pembelajaran (TP) PKL — 4 Aspek Standar SMK
                        </h2>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          Skor 0–100 per aspek otomatis menghitung Nilai Akhir PKL dan menyusun Deskripsi Capaian Kompetensi tertinggi & terendah.
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={isLocked}
                        onClick={handleRegenerateDesc}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0d47a1] dark:text-blue-300 bg-[#e8f0fe] dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 disabled:opacity-50 rounded-md whitespace-nowrap cursor-pointer"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        Susun Ulang Deskripsi Otomatis
                      </button>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300">
                            <th className="py-2.5 px-5 font-semibold w-20">Kode</th>
                            <th className="py-2.5 px-4 font-semibold">
                              Tujuan Pembelajaran / Aspek Capaian PKL
                            </th>
                            <th className="py-2.5 px-5 font-semibold text-center w-28">
                              Skor (0–100)
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-700/70">
                          {PKL_ASPECTS.map((aspect) => (
                            <tr key={aspect.key} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                              <td className="py-3 px-5 font-mono font-semibold text-[#0d47a1] dark:text-blue-400">
                                {aspect.kode}
                              </td>
                              <td className="py-3 px-4">
                                <p className="font-semibold text-slate-900 dark:text-slate-100">
                                  {aspect.judul}
                                </p>
                                <p className="text-slate-600 dark:text-slate-400 mt-0.5 leading-relaxed capitalize">
                                  {aspect.deskripsi}.
                                </p>
                              </td>
                              <td className="py-3 px-5 text-center">
                                <input
                                  type="number"
                                  min={0}
                                  max={100}
                                  disabled={isLocked}
                                  value={savedRecord.aspekScores[aspect.key]}
                                  onChange={(e) =>
                                    handleAspectScoreChange(aspect.key, e.target.value)
                                  }
                                  className="w-20 px-2.5 py-1.5 text-center font-mono tabular-nums font-semibold text-xs border border-slate-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 disabled:bg-slate-100 dark:disabled:bg-slate-800 focus:outline-none focus:border-[#0d47a1]"
                                />
                              </td>
                            </tr>
                          ))}
                        </tbody>
                        <tfoot>
                          <tr className="bg-blue-50/60 dark:bg-blue-950/40 border-t border-slate-200 dark:border-slate-700">
                            <td colSpan={2} className="py-3 px-5 font-bold text-slate-900 dark:text-slate-100 text-right">
                              Nilai Akhir Praktik Kerja Lapangan (Rata-Rata 4 Aspek)
                            </td>
                            <td className="py-3 px-5 text-center font-mono tabular-nums text-base font-bold text-[#0d47a1] dark:text-blue-400">
                              {savedRecord.nilaiAkhirPkl}
                            </td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>

                    <div className="p-6 border-t border-slate-200 dark:border-slate-700 space-y-4 bg-slate-50/40 dark:bg-slate-900/40">
                      <div>
                        <label className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1">
                          Deskripsi Capaian Kompetensi PKL (Otomatis Tercetak di Rapor)
                        </label>
                        <textarea
                          rows={3}
                          disabled={isLocked}
                          value={
                            savedRecord.deskripsiCustom &&
                            savedRecord.deskripsiCustom.trim().length > 0
                              ? savedRecord.deskripsiCustom
                              : savedRecord.deskripsiOtomatis
                          }
                          onChange={(e) =>
                            handleRecordPatch({ deskripsiCustom: e.target.value })
                          }
                          className={`${INPUT_XS} leading-relaxed`}
                        />
                      </div>

                      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                        <div className="lg:col-span-7">
                          <label className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1">
                            Catatan Khusus Instruktur Industri ({savedRecord.instrukturIndustri || 'DU/DI'})
                          </label>
                          <textarea
                            rows={3}
                            disabled={isLocked}
                            value={savedRecord.catatanInstruktur}
                            onChange={(e) =>
                              handleRecordPatch({ catatanInstruktur: e.target.value })
                            }
                            placeholder="Tuliskan apresiasi, evaluasi etos kerja, atau rekomendasi dari pembimbing industri..."
                            className={INPUT_XS}
                          />
                        </div>

                        <div className="lg:col-span-5 bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-md p-4">
                          <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 mb-1">
                            3. Rekapitulasi Kehadiran Selama PKL (Lokasi Industri)
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 mb-3">
                            Terpisah dari ketidakhadiran reguler sekolah di rapor.
                          </p>
                          <div className="grid grid-cols-3 gap-3">
                            <div>
                              <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                                Sakit (hari)
                              </label>
                              <input
                                type="number"
                                min={0}
                                disabled={isLocked}
                                value={savedRecord.sakitPkl}
                                onChange={(e) =>
                                  handleRecordPatch({
                                    sakitPkl: Math.max(0, Number(e.target.value) || 0),
                                  })
                                }
                                className="w-full px-2.5 py-1.5 text-center font-mono tabular-nums text-xs border border-slate-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                                Izin (hari)
                              </label>
                              <input
                                type="number"
                                min={0}
                                disabled={isLocked}
                                value={savedRecord.izinPkl}
                                onChange={(e) =>
                                  handleRecordPatch({
                                    izinPkl: Math.max(0, Number(e.target.value) || 0),
                                  })
                                }
                                className="w-full px-2.5 py-1.5 text-center font-mono tabular-nums text-xs border border-slate-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                                Alpa (hari)
                              </label>
                              <input
                                type="number"
                                min={0}
                                disabled={isLocked}
                                value={savedRecord.alpaPkl}
                                onChange={(e) =>
                                  handleRecordPatch({
                                    alpaPkl: Math.max(0, Number(e.target.value) || 0),
                                  })
                                }
                                className="w-full px-2.5 py-1.5 text-center font-mono tabular-nums text-xs border border-slate-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                              />
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </section>
                </>
              )}
            </div>
          )}
        </>
      )}

      {/* TAB 2: MASTER MITRA DU/DI */}
      {activeTab === 'mitra' && (
        <div className="space-y-6">
          <form
            onSubmit={handleAddPartner}
            className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg p-6 space-y-4"
          >
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Tambah Mitra Dunia Kerja / Industri (DU/DI)
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
              <div className="md:col-span-4">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Nama Perusahaan / Instansi
                </label>
                <input
                  type="text"
                  value={partnerName}
                  onChange={(e) => setPartnerName(e.target.value)}
                  placeholder="Contoh: PT Dirgantara Indonesia"
                  className={INPUT_XS}
                />
              </div>
              <div className="md:col-span-3">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Bidang Usaha
                </label>
                <input
                  type="text"
                  value={partnerBidang}
                  onChange={(e) => setPartnerBidang(e.target.value)}
                  placeholder="Manufaktur / IT / Perhotelan"
                  className={INPUT_XS}
                />
              </div>
              <div className="md:col-span-5">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Lokasi / Alamat Lengkap
                </label>
                <input
                  type="text"
                  value={partnerLokasi}
                  onChange={(e) => setPartnerLokasi(e.target.value)}
                  placeholder="Jl. Pajajaran No. 154, Kota Bandung"
                  className={INPUT_XS}
                />
              </div>
              <div className="md:col-span-5">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Nama Instruktur Industri Default
                </label>
                <input
                  type="text"
                  value={partnerInstruktur}
                  onChange={(e) => setPartnerInstruktur(e.target.value)}
                  placeholder="Nama & Gelar Instruktur"
                  className={INPUT_XS}
                />
              </div>
              <div className="md:col-span-4">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Nomor Telepon
                </label>
                <input
                  type="text"
                  value={partnerTelp}
                  onChange={(e) => setPartnerTelp(e.target.value)}
                  placeholder="(022) 6032120"
                  className={`${INPUT_XS} font-mono`}
                />
              </div>
              <div className="md:col-span-3">
                <button
                  type="submit"
                  className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0d47a1] hover:bg-[#09367c] rounded-md cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Simpan Mitra DU/DI
                </button>
              </div>
            </div>
          </form>

          <section className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-700">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Daftar Master Mitra Dunia Kerja ({state.pklPartners.length})
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300">
                    <th className="py-2.5 px-4 font-semibold">Nama Mitra DU/DI</th>
                    <th className="py-2.5 px-4 font-semibold">Bidang Usaha</th>
                    <th className="py-2.5 px-4 font-semibold">Lokasi / Alamat</th>
                    <th className="py-2.5 px-4 font-semibold">Instruktur Industri</th>
                    <th className="py-2.5 px-4 font-semibold text-right w-16">Hapus</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-700/70">
                  {state.pklPartners.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="py-3 px-4 font-semibold text-slate-900 dark:text-slate-100">
                        {p.namaMitra}
                      </td>
                      <td className="py-3 px-4 text-slate-700 dark:text-slate-300">{p.bidangUsaha}</td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-400">{p.lokasi}</td>
                      <td className="py-3 px-4 text-slate-800 dark:text-slate-200">
                        {p.instrukturDefault}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => removePklPartner(p.id)}
                          className="text-slate-400 hover:text-red-700 dark:hover:text-red-400 p-1 rounded cursor-pointer"
                          title="Hapus mitra"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
