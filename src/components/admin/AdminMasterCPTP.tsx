import React, { useEffect, useMemo, useState } from 'react';
import {
  Upload,
  Download,
  Plus,
  Trash2,
  Save,
  FileText,
  FileSpreadsheet,
  CheckCircle2,
  Compass,
  BookOpen,
  Layers,
  X,
  Pencil,
  Check,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  AlertTriangle,
} from 'lucide-react';
import { ERaporStore } from '../../store/useERaporStore';
import { MasterCPTP, TujuanPembelajaran } from '../../types/erapor';
import { validateSpreadsheetFile } from '../../utils/securityUtils';
import {
  ALL_FASE_VALUE,
  ALL_SUBJECTS_EKSKUL_VALUE,
  doesTargetMatchFaseFilter,
  doesTpMatchFaseFilter,
  downloadCpTpTemplateCsv,
  downloadCpTpTemplateXlsx,
  getAllTingkatsForJenjang,
  getCanonicalFaseBase,
  getDefaultFaseForTarget,
  getDefaultTingkatsForTarget,
  getEkskulDisplayCode,
  getFaseOptionsForJenjang,
  getStandardAlokasiWaktu,
  getTingkatsForFaseFilter,
  normalizeTingkatKey,
  parseCpTpSpreadsheetFile,
  resolveSyncedTargetsForMaster,
} from '../../utils/cptpAutomation';

interface AdminMasterCPTPProps {
  store: ERaporStore;
}

interface UploadSummaryState {
  fileName: string;
  importedTpCount: number;
  addedTpCount: number;
  subjectCount: number;
  ekskulCount: number;
  syncedClassCount: number;
  syncedTeacherCount: number;
  fasesDetected: string[];
  tingkatsDetected: string[];
  syncedClassesByTingkat: Record<string, number>;
  unmatchedLabels: string[];
  importedTargetIds: string[];
  items: {
    targetId: string;
    kode: string;
    nama: string;
    addedCount: number;
    faseLabel: string;
    tingkatLabel: string;
    classCount: number;
    teacherCount: number;
    classesByTingkat: Record<string, number>;
  }[];
}

function formatTingkatBreakdown(
  byTingkat: Record<string, number>,
  order: string[]
): string {
  const orderedKeys = [
    ...order.filter((tk) => (byTingkat[tk] ?? 0) > 0),
    ...Object.keys(byTingkat).filter((tk) => !order.includes(tk) && (byTingkat[tk] ?? 0) > 0),
  ];
  if (orderedKeys.length === 0) return '';
  return orderedKeys.map((tk) => `Kelas ${tk}: ${byTingkat[tk]}`).join(' · ');
}

export function AdminMasterCPTP({ store }: AdminMasterCPTPProps) {
  const { state, saveMasterCPTP, saveMasterCPTPBulk, importMasterTPBulk, pushToast } = store;

  const jenjang = state.school.jenjang;
  const faseOptions = useMemo(() => getFaseOptionsForJenjang(jenjang), [jenjang]);
  const allTingkatOrder = useMemo(() => getAllTingkatsForJenjang(jenjang), [jenjang]);

  // Filter subjects strictly to active school jenjang
  const jenjangSubjects = useMemo(
    () =>
      state.subjects
        .filter((s) => s.jenjang.includes(jenjang))
        .sort((a, b) => a.urutan - b.urutan),
    [state.subjects, jenjang]
  );

  const wajibSubjects = useMemo(
    () => jenjangSubjects.filter((s) => s.kelompok === 'Wajib' || s.kelompok === 'Muatan Lokal'),
    [jenjangSubjects]
  );

  const pilihanKejuruanSubjects = useMemo(
    () =>
      jenjangSubjects.filter(
        (s) =>
          s.kelompok === 'Pilihan' ||
          s.kelompok === 'Peminatan' ||
          s.kelompok === 'Kejuruan'
      ),
    [jenjangSubjects]
  );

  // PAUD menggunakan 3 elemen Fase Fondasi (tanpa ekstrakurikuler intrasekolah SD–SMA/SMK)
  const ekskulOptions = useMemo(
    () => (jenjang === 'PAUD' ? [] : state.ekskulOptions),
    [jenjang, state.ekskulOptions]
  );

  const [selectedTargetId, setSelectedTargetId] = useState<string>(ALL_SUBJECTS_EKSKUL_VALUE);
  const isAllMode = selectedTargetId === ALL_SUBJECTS_EKSKUL_VALUE;

  // Unlocked Fase Kurikulum dropdown: defaults to ALL_FASE_VALUE ("Semua Fase (Kelas X, XI, XII)")
  const [selectedFaseFilter, setSelectedFaseFilter] = useState<string>(ALL_FASE_VALUE);

  const activeSubject = jenjangSubjects.find((s) => s.id === selectedTargetId);
  const activeEkskul = ekskulOptions.find((e) => e.id === selectedTargetId);
  const isEkskulSelected = Boolean(activeEkskul);
  const activeTargetName = isAllMode
    ? `Semua Mata Pelajaran & Ekstrakurikuler (${jenjang})`
    : activeSubject?.nama ?? activeEkskul?.nama ?? 'Mata Pelajaran';
  const activeTargetKode =
    activeSubject?.kode ?? (activeEkskul ? getEkskulDisplayCode(activeEkskul) : 'TP');

  const existingRecord = !isAllMode
    ? state.masterCPTP.find((m) => m.subjectId === selectedTargetId)
    : undefined;

  const [alokasiWaktu, setAlokasiWaktu] = useState<string>(
    existingRecord?.alokasiWaktu ??
      getStandardAlokasiWaktu(jenjang, selectedTargetId, activeTargetName, isEkskulSelected)
  );
  const [cpText, setCpText] = useState<string>(existingRecord?.capaianPembelajaran ?? '');
  const [daftarTP, setDaftarTP] = useState<TujuanPembelajaran[]>(existingRecord?.daftarTP ?? []);

  // Add TP state (Editor mode)
  const [newKode, setNewKode] = useState('');
  const [newElemen, setNewElemen] = useState('');
  const [newDeskripsi, setNewDeskripsi] = useState('');
  const [bulkText, setBulkText] = useState('');
  const [showBulkPanel, setShowBulkPanel] = useState(false);

  // Inline Edit TP state (Editor / Koreksi TP)
  const [editingTpId, setEditingTpId] = useState<string | null>(null);
  const [editKode, setEditKode] = useState('');
  const [editElemen, setEditElemen] = useState('');
  const [editDeskripsi, setEditDeskripsi] = useState('');

  // Upload result summary banner & filter
  const [lastUploadSummary, setLastUploadSummary] = useState<UploadSummaryState | null>(null);
  const [overviewFilter, setOverviewFilter] = useState<'ALL' | 'MAPEL' | 'EKSKUL'>('ALL');

  const activeFaseOption = useMemo(
    () => faseOptions.find((opt) => opt.value === selectedFaseFilter) ?? faseOptions[0],
    [faseOptions, selectedFaseFilter]
  );

  // Reset Fase & overview filter cleanly when school jenjang changes
  useEffect(() => {
    if (!faseOptions.some((o) => o.value === selectedFaseFilter)) {
      setSelectedFaseFilter(ALL_FASE_VALUE);
    }
    if (jenjang === 'PAUD' && overviewFilter === 'EKSKUL') {
      setOverviewFilter('ALL');
    }
  }, [jenjang, faseOptions, selectedFaseFilter, overviewFilter]);

  // Auto-sync target data whenever active school jenjang or selectedTargetId changes
  useEffect(() => {
    const validTarget =
      selectedTargetId === ALL_SUBJECTS_EKSKUL_VALUE ||
      jenjangSubjects.some((s) => s.id === selectedTargetId) ||
      ekskulOptions.some((e) => e.id === selectedTargetId);

    if (!validTarget) {
      setSelectedTargetId(ALL_SUBJECTS_EKSKUL_VALUE);
      return;
    }

    if (selectedTargetId === ALL_SUBJECTS_EKSKUL_VALUE) {
      setAlokasiWaktu('Otomatis per Mapel / Ekskul');
      setCpText('');
      setDaftarTP([]);
      setEditingTpId(null);
      return;
    }

    const subj = jenjangSubjects.find((s) => s.id === selectedTargetId);
    const eks = ekskulOptions.find((e) => e.id === selectedTargetId);
    const rec = state.masterCPTP.find((m) => m.subjectId === selectedTargetId);
    const targetName = subj?.nama ?? eks?.nama ?? '';

    setAlokasiWaktu(
      rec?.alokasiWaktu || getStandardAlokasiWaktu(jenjang, selectedTargetId, targetName, Boolean(eks))
    );
    setCpText(rec?.capaianPembelajaran ?? '');
    setDaftarTP(rec?.daftarTP ?? []);
    setEditingTpId(null);
  }, [jenjang, selectedTargetId, jenjangSubjects, ekskulOptions, state.masterCPTP]);

  const handleTargetChange = (nextId: string) => {
    setSelectedTargetId(nextId);
    setShowBulkPanel(false);
    setEditingTpId(null);
  };

  const persistSingleRecord = (tpList: TujuanPembelajaran[] = daftarTP) => {
    if (isAllMode) return;
    const effectiveFaseBase =
      selectedFaseFilter === ALL_FASE_VALUE
        ? getDefaultFaseForTarget(jenjang, activeSubject, existingRecord?.fase)
        : getCanonicalFaseBase(selectedFaseFilter, jenjang);

    const tpTingkats = tpList.flatMap((t) => t.tingkats ?? []);
    const selectedTingkats =
      selectedFaseFilter === ALL_FASE_VALUE
        ? getDefaultTingkatsForTarget(jenjang, activeSubject, existingRecord)
        : getTingkatsForFaseFilter(selectedFaseFilter, jenjang);
    const syncedTingkats = Array.from(
      new Set([...(existingRecord?.syncedTingkats ?? []), ...selectedTingkats, ...tpTingkats].filter(Boolean))
    );
    const syncedFases = Array.from(
      new Set([...(existingRecord?.syncedFases ?? []), effectiveFaseBase].filter(Boolean))
    );

    const syncTargets = resolveSyncedTargetsForMaster({
      targetId: selectedTargetId,
      isEkskul: isEkskulSelected,
      fases: syncedFases,
      tingkats: syncedTingkats,
      jenjang,
      classes: state.classes,
      plottings: state.plottings,
      ekskulPlottings: state.ekskulPlottings,
      subject: activeSubject,
    });

    const payload: MasterCPTP = {
      id: existingRecord?.id ?? `cp-${selectedTargetId}`,
      subjectId: selectedTargetId,
      fase: effectiveFaseBase,
      alokasiWaktu:
        alokasiWaktu.trim() ||
        getStandardAlokasiWaktu(jenjang, selectedTargetId, activeTargetName, isEkskulSelected),
      capaianPembelajaran: cpText,
      daftarTP: tpList,
      syncedFases,
      syncedTingkats,
      syncedClassIds: syncTargets.matchedClasses.map((c) => c.id),
    };
    saveMasterCPTP(payload);
  };

  const handleSyncAllTargets = () => {
    const records: MasterCPTP[] = [];

    for (const subj of jenjangSubjects) {
      const existing = state.masterCPTP.find((m) => m.subjectId === subj.id);
      const validFase = getDefaultFaseForTarget(jenjang, subj, existing?.fase);
      const validTingkats = getDefaultTingkatsForTarget(jenjang, subj, existing);
      const standardJp = getStandardAlokasiWaktu(jenjang, subj.id, subj.nama, false);
      records.push({
        id: existing?.id ?? `cp-${subj.id}`,
        subjectId: subj.id,
        fase: validFase,
        alokasiWaktu: existing?.alokasiWaktu || standardJp,
        capaianPembelajaran:
          existing?.capaianPembelajaran ||
          `Capaian Pembelajaran ${subj.nama} (${validFase}) Jenjang ${jenjang} sesuai standar Kurikulum Merdeka 2025.1.`,
        daftarTP: existing?.daftarTP ?? [],
        syncedFases: existing?.syncedFases?.length ? existing.syncedFases : [validFase],
        syncedTingkats: validTingkats,
        syncedClassIds: existing?.syncedClassIds,
      });
    }

    for (const eks of ekskulOptions) {
      const existing = state.masterCPTP.find((m) => m.subjectId === eks.id);
      const validFase = getDefaultFaseForTarget(jenjang, undefined, existing?.fase);
      records.push({
        id: existing?.id ?? `cp-${eks.id}`,
        subjectId: eks.id,
        fase: validFase,
        alokasiWaktu: existing?.alokasiWaktu || '36 JP / Tahun (Ekstrakurikuler)',
        capaianPembelajaran:
          existing?.capaianPembelajaran ||
          `Capaian pembinaan ${eks.nama} jenjang ${jenjang} dalam mengembangkan karakter, kedisiplinan, dan minat bakat peserta didik.`,
        daftarTP: existing?.daftarTP ?? [],
        syncedFases: existing?.syncedFases?.length ? existing.syncedFases : [validFase],
        syncedTingkats: existing?.syncedTingkats?.length ? existing.syncedTingkats : allTingkatOrder,
        syncedClassIds: existing?.syncedClassIds,
      });
    }

    saveMasterCPTPBulk(records, 'replace', { autoDistribute: true });
  };

  // Editor / Koreksi TP actions
  const handleAddTP = (e: React.FormEvent) => {
    e.preventDefault();
    if (isAllMode) return;
    if (!newDeskripsi.trim()) {
      pushToast('warning', 'Deskripsi TP wajib diisi');
      return;
    }
    const nextIdx = daftarTP.length + 1;
    const tpFase = getCanonicalFaseBase(selectedFaseFilter, jenjang);
    const tpTingkats =
      selectedFaseFilter === ALL_FASE_VALUE
        ? getDefaultTingkatsForTarget(jenjang, activeSubject, existingRecord)
        : getTingkatsForFaseFilter(selectedFaseFilter, jenjang);

    const tp: TujuanPembelajaran = {
      id: `tp-${selectedTargetId}-${Date.now()}`,
      kode: newKode.trim() || `${activeTargetKode}.${nextIdx}`,
      elemen:
        newElemen.trim() ||
        (isEkskulSelected ? 'Pembinaan Karakter & Keterampilan' : 'Pemahaman Konsep'),
      atpUrutan: nextIdx,
      deskripsi: newDeskripsi.trim(),
      fase: tpFase,
      tingkats: tpTingkats,
    };
    const nextList = [...daftarTP, tp];
    setDaftarTP(nextList);
    setNewKode('');
    setNewElemen('');
    setNewDeskripsi('');
    persistSingleRecord(nextList);
  };

  const handleStartEditTP = (tp: TujuanPembelajaran) => {
    setEditingTpId(tp.id);
    setEditKode(tp.kode);
    setEditElemen(tp.elemen);
    setEditDeskripsi(tp.deskripsi);
  };

  const handleCancelEditTP = () => {
    setEditingTpId(null);
    setEditKode('');
    setEditElemen('');
    setEditDeskripsi('');
  };

  const handleSaveEditTP = (tpId: string) => {
    if (isAllMode) return;
    if (!editDeskripsi.trim()) {
      pushToast('warning', 'Deskripsi TP tidak boleh kosong');
      return;
    }
    const nextList = daftarTP.map((tp) =>
      tp.id === tpId
        ? {
            ...tp,
            kode: editKode.trim() || tp.kode,
            elemen: editElemen.trim() || tp.elemen,
            deskripsi: editDeskripsi.trim(),
          }
        : tp
    );
    setDaftarTP(nextList);
    setEditingTpId(null);
    persistSingleRecord(nextList);
  };

  const handleMoveTP = (tpId: string, direction: -1 | 1) => {
    if (isAllMode) return;
    const index = daftarTP.findIndex((t) => t.id === tpId);
    const targetIdx = index + direction;
    if (index < 0 || targetIdx < 0 || targetIdx >= daftarTP.length) return;
    const cloned = [...daftarTP];
    const [moved] = cloned.splice(index, 1);
    cloned.splice(targetIdx, 0, moved);
    const reindexed = cloned.map((t, idx) => ({ ...t, atpUrutan: idx + 1 }));
    setDaftarTP(reindexed);
    persistSingleRecord(reindexed);
  };

  const handleRemoveTP = (tpId: string) => {
    if (isAllMode) return;
    if (editingTpId === tpId) {
      handleCancelEditTP();
    }
    const nextList = daftarTP
      .filter((t) => t.id !== tpId)
      .map((t, idx) => ({ ...t, atpUrutan: idx + 1 }));
    setDaftarTP(nextList);
    persistSingleRecord(nextList);
  };

  const handleDownloadTemplateXlsx = () => {
    downloadCpTpTemplateXlsx({
      selectedTargetId,
      jenjang,
      jenjangSubjects,
      ekskulOptions,
      activeFase: selectedFaseFilter,
    });
    pushToast(
      'info',
      isAllMode
        ? `Template Excel CP/TP Semua Mapel & Ekskul (${jenjang}) diunduh`
        : `Template Excel CP/TP ${activeTargetName} diunduh`
    );
  };

  const handleDownloadTemplate = () => {
    downloadCpTpTemplateCsv({
      selectedTargetId,
      jenjang,
      jenjangSubjects,
      ekskulOptions,
      activeFase: selectedFaseFilter,
    });
    pushToast(
      'info',
      isAllMode
        ? `Template CSV Semua Mapel & Ekskul (${jenjang}) diunduh`
        : `Template CSV Master TP ${activeTargetName} diunduh`
    );
  };

  /**
   * Auto-Mapping & Auto-Distribute handler saat unggah file Excel/CSV TP:
   * - Mencocokkan Kode/Nama Mapel dan Ekstrakurikuler (termasuk OLAHRAGA/EKS-OR, SENI/EKS-SENI, ROHANI/EKS-ROHANI).
   * - Mendeteksi Fase & Tingkat Kelas (X, XI, XII secara terpisah — Fase F / XI-XII otomatis tersebar ke Kelas 11 dan Kelas 12).
   * - Langsung menyimpan & mendistribusikan seluruh TP ke rombel/kelas & guru mapel aktif.
   */
  const handleUploadTP = async (file: File | null) => {
    if (!file) return;
    const validation = validateSpreadsheetFile(file);
    if (!validation.valid) {
      pushToast('error', 'File CSV/Excel Master TP ditolak', validation.error);
      return;
    }

    try {
      const res = await parseCpTpSpreadsheetFile(file, {
        selectedTargetId,
        jenjang,
        jenjangSubjects,
        ekskulOptions,
        currentFase: selectedFaseFilter,
        existingMaster: state.masterCPTP,
      });

      if (res.batches.length === 0) {
        pushToast('warning', 'Tidak ada baris TP valid terbaca', res.warning);
        return;
      }

      const records: MasterCPTP[] = res.batches.map((b) => ({
        id: `cp-${b.targetId}`,
        subjectId: b.targetId,
        fase: b.fases.length > 1 && (jenjang === 'SMA' || jenjang === 'SMK') ? 'Fase E / F' : b.fase,
        alokasiWaktu: b.alokasiWaktu,
        capaianPembelajaran: b.capaianPembelajaran,
        daftarTP: b.daftarTP,
        syncedFases: b.fases,
        syncedTingkats: b.tingkats,
      }));

      // Simpan & distribusikan langsung ke seluruh rombel/kelas (Kelas X, XI, XII terpisah) & guru
      const bulkResult = saveMasterCPTPBulk(records, 'merge', {
        silent: true,
        autoDistribute: true,
      });

      const singleMatchesOpenEditor =
        !isAllMode && res.batches.length === 1 && res.batches[0].targetId === selectedTargetId;

      if (singleMatchesOpenEditor) {
        const batch = res.batches[0];
        setAlokasiWaktu(batch.alokasiWaktu);
        if (batch.capaianPembelajaran && !cpText.trim()) {
          setCpText(batch.capaianPembelajaran);
        }
      } else if (!isAllMode) {
        setSelectedTargetId(ALL_SUBJECTS_EKSKUL_VALUE);
      }

      const summaryItems = res.batches.map((b) => {
        const syncMeta = bulkResult.perTargetSync[b.targetId];
        return {
          targetId: b.targetId,
          kode: b.targetKode,
          nama: b.targetName,
          addedCount: b.daftarTP.length,
          faseLabel: (syncMeta?.fases ?? b.fases).join(', '),
          tingkatLabel: (syncMeta?.tingkats ?? b.tingkats).join(', '),
          classCount: syncMeta?.classCount ?? 0,
          teacherCount: syncMeta?.teacherCount ?? 0,
          classesByTingkat: syncMeta?.classesByTingkat ?? {},
        };
      });

      setLastUploadSummary({
        fileName: file.name,
        importedTpCount: bulkResult.importedTpCount,
        addedTpCount: bulkResult.addedTpCount,
        subjectCount: bulkResult.subjectCount,
        ekskulCount: bulkResult.ekskulCount,
        syncedClassCount: bulkResult.syncedClassCount,
        syncedTeacherCount: bulkResult.syncedTeacherCount,
        fasesDetected: bulkResult.fasesDetected,
        tingkatsDetected: bulkResult.tingkatsDetected,
        syncedClassesByTingkat: bulkResult.syncedClassesByTingkat,
        unmatchedLabels: res.unmatchedLabels,
        importedTargetIds: res.batches.map((b) => b.targetId),
        items: summaryItems,
      });

      const targetParts: string[] = [];
      if (bulkResult.subjectCount > 0) {
        targetParts.push(`${bulkResult.subjectCount} Mata Pelajaran`);
      }
      if (bulkResult.ekskulCount > 0) {
        targetParts.push(`${bulkResult.ekskulCount} Ekstrakurikuler`);
      }
      const targetText = targetParts.join(' & ') || `${res.batches.length} Mapel`;

      const tingkatBreakdownText = formatTingkatBreakdown(
        bulkResult.syncedClassesByTingkat,
        allTingkatOrder
      );

      const syncTargetText =
        bulkResult.syncedClassCount > 0 && bulkResult.syncedTeacherCount > 0
          ? `${bulkResult.syncedClassCount} kelas aktif & ${bulkResult.syncedTeacherCount} guru/pembina`
          : bulkResult.syncedClassCount > 0
          ? `${bulkResult.syncedClassCount} kelas aktif (${tingkatBreakdownText || bulkResult.fasesDetected.join(', ')})`
          : 'seluruh kelas aktif pada tingkat terkait';

      pushToast(
        'success',
        `Berhasil mengimpor ${bulkResult.importedTpCount} TP ke ${targetText} dan otomatis tersinkron ke ${syncTargetText}`,
        res.unmatchedLabels.length > 0
          ? `Catatan: ${res.unmatchedLabels.length} kode tidak cocok dengan jenjang ${jenjang} dilewati (${res.unmatchedLabels.slice(0, 3).join(', ')}).`
          : tingkatBreakdownText
          ? `Distribusi kelas: ${tingkatBreakdownText}.`
          : `Jumlah TP dan distribusi kelas/guru pada tabel ringkasan telah diperbarui otomatis.`
      );
    } catch {
      pushToast('error', 'Gagal memproses file CSV/Excel CP & TP');
    }
  };

  const handleBulkPasteImport = () => {
    if (isAllMode) return;
    const lines = bulkText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) {
      pushToast('warning', 'Masukkan minimal satu baris Tujuan Pembelajaran');
      return;
    }
    const tpFase = getCanonicalFaseBase(selectedFaseFilter, jenjang);
    const tpTingkats =
      selectedFaseFilter === ALL_FASE_VALUE
        ? getDefaultTingkatsForTarget(jenjang, activeSubject, existingRecord)
        : getTingkatsForFaseFilter(selectedFaseFilter, jenjang);

    const parsed: TujuanPembelajaran[] = lines.map((line, i) => {
      const parts = line.split('|').map((p) => p.trim());
      if (parts.length >= 3) {
        return {
          id: `tp-bulk-${Date.now()}-${i}`,
          kode: parts[0],
          elemen: parts[1],
          atpUrutan: daftarTP.length + i + 1,
          deskripsi: parts.slice(2).join(' | '),
          fase: tpFase,
          tingkats: tpTingkats,
        };
      }
      return {
        id: `tp-bulk-${Date.now()}-${i}`,
        kode: `${activeTargetKode}.${daftarTP.length + i + 1}`,
        elemen: isEkskulSelected ? 'Pembinaan Karakter' : 'Umum',
        atpUrutan: daftarTP.length + i + 1,
        deskripsi: line,
        fase: tpFase,
        tingkats: tpTingkats,
      };
    });

    setDaftarTP([...daftarTP, ...parsed]);
    importMasterTPBulk(selectedTargetId, tpFase, cpText, parsed, alokasiWaktu);
    setBulkText('');
    setShowBulkPanel(false);
  };

  // Active classes filtered by selectedFaseFilter (e.g. ALL vs Kelas X vs Kelas XI vs Kelas XII)
  const filteredActiveClasses = useMemo(() => {
    const jenjangClasses = state.classes.filter((c) => c.jenjang === jenjang);
    if (selectedFaseFilter === ALL_FASE_VALUE) return jenjangClasses;
    const allowedTingkats = new Set(getTingkatsForFaseFilter(selectedFaseFilter, jenjang));
    return jenjangClasses.filter((c) =>
      allowedTingkats.has(normalizeTingkatKey(c.tingkat, c.nama))
    );
  }, [state.classes, jenjang, selectedFaseFilter]);

  const activeClassesByTingkat = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const cls of filteredActiveClasses) {
      const tk = normalizeTingkatKey(cls.tingkat, cls.nama);
      counts[tk] = (counts[tk] ?? 0) + 1;
    }
    return counts;
  }, [filteredActiveClasses]);

  // Overview rows dynamically filtered by selectedFaseFilter (Semua Fase / Fase E X / Fase F XI / Fase F XII)
  const allOverviewRows = useMemo(() => {
    const recentlyImported = new Set(lastUploadSummary?.importedTargetIds ?? []);

    const mapelRows = jenjangSubjects
      .filter((s) => {
        const rec = state.masterCPTP.find((m) => m.subjectId === s.id);
        return doesTargetMatchFaseFilter(s, false, rec, selectedFaseFilter, jenjang);
      })
      .map((s) => {
        const rec = state.masterCPTP.find((m) => m.subjectId === s.id);
        const defaultFase = getDefaultFaseForTarget(jenjang, s, rec?.fase);
        const activeFases =
          rec?.syncedFases && rec.syncedFases.length > 0 ? rec.syncedFases : [defaultFase];
        const activeTingkats = getDefaultTingkatsForTarget(jenjang, s, rec);

        const filteredTPs = (rec?.daftarTP ?? []).filter((tp) =>
          doesTpMatchFaseFilter(tp, rec, selectedFaseFilter, jenjang, s, false)
        );

        const syncInfo = resolveSyncedTargetsForMaster({
          targetId: s.id,
          isEkskul: false,
          fases: activeFases,
          tingkats: activeTingkats,
          filterFaseValue: selectedFaseFilter,
          jenjang,
          classes: state.classes,
          plottings: state.plottings,
          ekskulPlottings: state.ekskulPlottings,
          subject: s,
        });

        const guruCount = syncInfo.matchedTeacherIds.length;
        const classCount = syncInfo.matchedClasses.length;
        const classNamesTitle = syncInfo.matchedClasses.map((c) => c.nama).join(', ');
        const tingkatCounts: Record<string, number> = {};
        Object.entries(syncInfo.classesByTingkat).forEach(([tk, list]) => {
          tingkatCounts[tk] = list.length;
        });
        const tingkatSummary = formatTingkatBreakdown(tingkatCounts, allTingkatOrder);

        const displayFase =
          selectedFaseFilter === ALL_FASE_VALUE
            ? activeFases.join(', ')
            : activeFaseOption?.label ?? selectedFaseFilter;

        return {
          id: s.id,
          kode: s.kode,
          nama: s.nama,
          kategori: s.kelompok,
          isEkskul: false,
          fase: displayFase,
          tingkatBadge:
            selectedFaseFilter === ALL_FASE_VALUE
              ? activeTingkats.join(', ')
              : getTingkatsForFaseFilter(selectedFaseFilter, jenjang).join(', '),
          alokasiWaktu: rec?.alokasiWaktu || getStandardAlokasiWaktu(jenjang, s.id, s.nama, false),
          tpCount: filteredTPs.length,
          totalTpCount: rec?.daftarTP.length ?? 0,
          guruCount,
          classCount,
          classNamesTitle,
          tingkatSummary,
          assigneePrimary: `${guruCount} Guru Mapel`,
          assigneeSecondary: `${classCount} Kelas Aktif`,
          isRecentlyImported: recentlyImported.has(s.id),
        };
      });

    const ekskulRows = ekskulOptions.map((e) => {
      const rec = state.masterCPTP.find((m) => m.subjectId === e.id);
      const defaultFase = getDefaultFaseForTarget(jenjang, undefined, rec?.fase);
      const activeFases =
        rec?.syncedFases && rec.syncedFases.length > 0 ? rec.syncedFases : [defaultFase];
      const activeTingkats =
        rec?.syncedTingkats && rec.syncedTingkats.length > 0
          ? rec.syncedTingkats
          : allTingkatOrder;

      const filteredTPs = (rec?.daftarTP ?? []).filter((tp) =>
        doesTpMatchFaseFilter(tp, rec, selectedFaseFilter, jenjang, undefined, true)
      );

      const syncInfo = resolveSyncedTargetsForMaster({
        targetId: e.id,
        isEkskul: true,
        fases: activeFases,
        tingkats: activeTingkats,
        filterFaseValue: selectedFaseFilter,
        jenjang,
        classes: state.classes,
        plottings: state.plottings,
        ekskulPlottings: state.ekskulPlottings,
      });

      const pembinaCount = syncInfo.matchedTeacherIds.length;
      const classCount = syncInfo.matchedClasses.length;
      const classNamesTitle = syncInfo.matchedClasses.map((c) => c.nama).join(', ');
      const tingkatCounts: Record<string, number> = {};
      Object.entries(syncInfo.classesByTingkat).forEach(([tk, list]) => {
        tingkatCounts[tk] = list.length;
      });
      const tingkatSummary = formatTingkatBreakdown(tingkatCounts, allTingkatOrder);

      return {
        id: e.id,
        kode: getEkskulDisplayCode(e),
        nama: e.nama,
        kategori: e.wajib ? 'Ekskul Wajib' : 'Ekskul Pilihan',
        isEkskul: true,
        fase:
          selectedFaseFilter === ALL_FASE_VALUE
            ? 'Semua Fase'
            : activeFaseOption?.label ?? selectedFaseFilter,
        tingkatBadge:
          selectedFaseFilter === ALL_FASE_VALUE
            ? allTingkatOrder.join(', ')
            : getTingkatsForFaseFilter(selectedFaseFilter, jenjang).join(', '),
        alokasiWaktu: rec?.alokasiWaktu || '36 JP / Tahun (Ekstrakurikuler)',
        tpCount: filteredTPs.length,
        totalTpCount: rec?.daftarTP.length ?? 0,
        guruCount: pembinaCount,
        classCount,
        classNamesTitle,
        tingkatSummary,
        assigneePrimary: `${pembinaCount} Pembina`,
        assigneeSecondary: `${classCount} Kelas Aktif`,
        isRecentlyImported: recentlyImported.has(e.id),
      };
    });

    const merged = [...mapelRows, ...ekskulRows];
    if (overviewFilter === 'MAPEL') return mapelRows;
    if (overviewFilter === 'EKSKUL') return ekskulRows;
    return merged;
  }, [
    jenjangSubjects,
    ekskulOptions,
    state.masterCPTP,
    state.classes,
    state.plottings,
    state.ekskulPlottings,
    jenjang,
    overviewFilter,
    selectedFaseFilter,
    activeFaseOption,
    allTingkatOrder,
    lastUploadSummary,
  ]);

  const mapelCountInFilter = useMemo(
    () =>
      jenjangSubjects.filter((s) =>
        doesTargetMatchFaseFilter(
          s,
          false,
          state.masterCPTP.find((m) => m.subjectId === s.id),
          selectedFaseFilter,
          jenjang
        )
      ).length,
    [jenjangSubjects, state.masterCPTP, selectedFaseFilter, jenjang]
  );

  // Filtered TP list for Single Subject Editor (respects selectedFaseFilter)
  const visibleEditorTPs = useMemo(() => {
    if (isAllMode) return [];
    return daftarTP.filter((tp) =>
      doesTpMatchFaseFilter(
        tp,
        existingRecord,
        selectedFaseFilter,
        jenjang,
        activeSubject,
        isEkskulSelected
      )
    );
  }, [isAllMode, daftarTP, existingRecord, selectedFaseFilter, jenjang, activeSubject, isEkskulSelected]);

  const activeSingleSyncInfo = useMemo(() => {
    if (isAllMode) return null;
    const defaultFase = getDefaultFaseForTarget(jenjang, activeSubject, existingRecord?.fase);
    const activeFases =
      existingRecord?.syncedFases && existingRecord.syncedFases.length > 0
        ? existingRecord.syncedFases
        : [defaultFase];
    const activeTingkats = getDefaultTingkatsForTarget(jenjang, activeSubject, existingRecord);
    return resolveSyncedTargetsForMaster({
      targetId: selectedTargetId,
      isEkskul: isEkskulSelected,
      fases: activeFases,
      tingkats: activeTingkats,
      filterFaseValue: selectedFaseFilter,
      jenjang,
      classes: state.classes,
      plottings: state.plottings,
      ekskulPlottings: state.ekskulPlottings,
      subject: activeSubject,
    });
  }, [
    isAllMode,
    existingRecord,
    selectedFaseFilter,
    selectedTargetId,
    isEkskulSelected,
    jenjang,
    state.classes,
    state.plottings,
    state.ekskulPlottings,
    activeSubject,
  ]);

  const totalAssignedTeachers = useMemo(() => {
    if (isAllMode) {
      const filteredClassIdSet = new Set(filteredActiveClasses.map((c) => c.id));
      const guruIds = state.plottings
        .filter((p) => selectedFaseFilter === ALL_FASE_VALUE || filteredClassIdSet.has(p.classId))
        .map((p) => p.teacherId);
      const pembinaIds = state.ekskulPlottings.map((e) => e.teacherId);
      return new Set([...guruIds, ...pembinaIds]).size;
    }
    return activeSingleSyncInfo?.matchedTeacherIds.length ?? 0;
  }, [
    isAllMode,
    filteredActiveClasses,
    selectedFaseFilter,
    state.plottings,
    state.ekskulPlottings,
    activeSingleSyncInfo,
  ]);

  const totalSyncedTpAll = useMemo(
    () => allOverviewRows.reduce((sum, row) => sum + row.tpCount, 0),
    [allOverviewRows]
  );

  const activeClassBreakdownLabel = formatTingkatBreakdown(
    activeClassesByTingkat,
    allTingkatOrder
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#0d47a1] dark:text-blue-400">
            Modul Admin / Operator · {state.school.namaSekolah} (Jenjang {jenjang})
          </p>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100 tracking-tight mt-1">
            Master CP, Tujuan Pembelajaran (TP) &amp; ATP
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Unggah file Excel/CSV TP untuk pemetaan otomatis ke Mata Pelajaran &amp; Ekstrakurikuler, deteksi Fase/Tingkat (Kelas X, XI, XII terpisah), dan distribusi langsung ke seluruh kelas aktif jenjang {jenjang}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadTemplateXlsx}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-md transition-colors whitespace-nowrap cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Unduh Template Excel CP/TP (.xlsx)
          </button>

          <button
            type="button"
            onClick={handleDownloadTemplate}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-[#1e293b] border border-slate-300 dark:border-slate-600 hover:border-[#0d47a1] dark:hover:border-blue-400 rounded-md transition-colors whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Template CSV
          </button>

          <label className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-[#0d47a1] hover:bg-[#09367c] rounded-md cursor-pointer transition-colors whitespace-nowrap">
            <Upload className="w-3.5 h-3.5" />
            Unggah Excel / CSV TP
            <input
              type="file"
              accept=".csv,.xlsx,.xls,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
              className="hidden"
              onChange={(e) => {
                void handleUploadTP(e.target.files?.[0] ?? null);
                e.target.value = '';
              }}
            />
          </label>

          {!isAllMode && (
            <button
              type="button"
              onClick={() => setShowBulkPanel((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#0d47a1] dark:text-blue-300 bg-[#e8f0fe] dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 rounded-md transition-colors whitespace-nowrap cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" />
              Input Massal Teks
            </button>
          )}
        </div>
      </div>

      {/* Ringkasan Hasil Unggah Otomatis (Auto-Mapping & Auto-Distribute) */}
      {lastUploadSummary && (
        <section className="bg-emerald-50/90 dark:bg-emerald-950/35 border border-emerald-300 dark:border-emerald-800 rounded-lg p-4 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <h2 className="text-sm font-bold text-emerald-950 dark:text-emerald-100">
                  Berhasil mengimpor {lastUploadSummary.importedTpCount} TP ke{' '}
                  {[
                    lastUploadSummary.subjectCount > 0
                      ? `${lastUploadSummary.subjectCount} Mata Pelajaran`
                      : null,
                    lastUploadSummary.ekskulCount > 0
                      ? `${lastUploadSummary.ekskulCount} Ekstrakurikuler`
                      : null,
                  ]
                    .filter(Boolean)
                    .join(' & ')}{' '}
                  dan otomatis tersinkron ke{' '}
                  {lastUploadSummary.syncedClassCount > 0
                    ? `${lastUploadSummary.syncedClassCount} kelas aktif`
                    : 'seluruh kelas aktif'}
                  {lastUploadSummary.syncedTeacherCount > 0
                    ? ` & ${lastUploadSummary.syncedTeacherCount} guru/pembina`
                    : ''}
                </h2>
                <p className="text-xs text-emerald-800 dark:text-emerald-300 mt-0.5">
                  File: <span className="font-mono font-medium">{lastUploadSummary.fileName}</span> ·
                  Fase terdeteksi:{' '}
                  <span className="font-mono font-semibold">
                    {lastUploadSummary.fasesDetected.join(', ') || '-'}
                  </span>
                  {formatTingkatBreakdown(lastUploadSummary.syncedClassesByTingkat, allTingkatOrder) && (
                    <span>
                      {' '}
                      · Distribusi:{' '}
                      <span className="font-mono font-semibold">
                        {formatTingkatBreakdown(
                          lastUploadSummary.syncedClassesByTingkat,
                          allTingkatOrder
                        )}
                      </span>
                    </span>
                  )}
                  {lastUploadSummary.addedTpCount < lastUploadSummary.importedTpCount && (
                    <span>
                      {' '}
                      · ({lastUploadSummary.addedTpCount} TP baru ditambahkan, duplikat digabung otomatis)
                    </span>
                  )}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setLastUploadSummary(null)}
              className="text-emerald-700 dark:text-emerald-300 hover:text-emerald-950 dark:hover:text-white p-1 rounded cursor-pointer"
              title="Tutup ringkasan"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Detail per-mapel & per-ekskul yang terimpor */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {lastUploadSummary.items.map((item) => {
              const breakdown = formatTingkatBreakdown(item.classesByTingkat, allTingkatOrder);
              return (
                <div
                  key={item.targetId}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-md bg-white dark:bg-slate-900/70 border border-emerald-200 dark:border-emerald-800/70 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                      <span className="font-mono text-[#0d47a1] dark:text-blue-400 mr-1">
                        [{item.kode}]
                      </span>
                      {item.nama}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono truncate">
                      {item.faseLabel} ({item.tingkatLabel}) ·{' '}
                      {breakdown || `${item.classCount} Kelas`} · {item.teacherCount} Guru
                    </p>
                  </div>
                  <span className="font-mono tabular-nums font-bold text-emerald-700 dark:text-emerald-400 shrink-0">
                    +{item.addedCount} TP
                  </span>
                </div>
              );
            })}
          </div>

          {lastUploadSummary.unmatchedLabels.length > 0 && (
            <div className="flex items-start gap-2 px-3 py-2 rounded-md bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200">
              <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <p>
                Sebagian baris tidak dikenali pada jenjang {jenjang} dan dilewati:{' '}
                <span className="font-mono font-medium">
                  {lastUploadSummary.unmatchedLabels.slice(0, 6).join(', ')}
                  {lastUploadSummary.unmatchedLabels.length > 6 ? ', ...' : ''}
                </span>
              </p>
            </div>
          )}
        </section>
      )}

      {/* Target Selector & Unlocked Jenjang-Synced Fase Filter / Alokasi Waktu */}
      <section className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg p-6 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
          <div className="md:col-span-5">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Pilih Mata Pelajaran / Ekstrakurikuler ({jenjang})
            </label>
            <select
              value={selectedTargetId}
              onChange={(e) => handleTargetChange(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0d47a1]"
            >
              <option value={ALL_SUBJECTS_EKSKUL_VALUE}>
                ★ Semua Mata Pelajaran &amp; Ekstrakurikuler ({jenjangSubjects.length} Mapel +{' '}
                {ekskulOptions.length} Ekskul)
              </option>

              {wajibSubjects.length > 0 && (
                <optgroup label={`Mata Pelajaran Intrakurikuler (Wajib) — ${jenjang}`}>
                  {wajibSubjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      [{s.kode}] {s.nama} ({s.kelompok})
                    </option>
                  ))}
                </optgroup>
              )}

              {pilihanKejuruanSubjects.length > 0 && (
                <optgroup label={`Mapel Pilihan / Peminatan / Kejuruan (termasuk KKA) — ${jenjang}`}>
                  {pilihanKejuruanSubjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      [{s.kode}] {s.nama} ({s.kelompok})
                    </option>
                  ))}
                </optgroup>
              )}

              {ekskulOptions.length > 0 && (
                <optgroup label="Ekstrakurikuler (Wajib & Pilihan)">
                  {ekskulOptions.map((eks) => (
                    <option key={eks.id} value={eks.id}>
                      [{getEkskulDisplayCode(eks)}] {eks.nama} ({eks.wajib ? 'Ekskul Wajib' : 'Ekskul Pilihan'})
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
          </div>

          <div className="md:col-span-4">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Fase Kurikulum (Khusus {jenjang})
            </label>
            <select
              value={selectedFaseFilter}
              onChange={(e) => setSelectedFaseFilter(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0d47a1] cursor-pointer"
            >
              {faseOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Alokasi Waktu (ATP)
              </label>
              {!isAllMode && (
                <button
                  type="button"
                  onClick={() =>
                    setAlokasiWaktu(
                      getStandardAlokasiWaktu(
                        jenjang,
                        selectedTargetId,
                        activeTargetName,
                        isEkskulSelected
                      )
                    )
                  }
                  className="text-[10px] font-medium text-[#0d47a1] dark:text-blue-400 hover:underline cursor-pointer"
                >
                  Standar {jenjang}
                </button>
              )}
            </div>
            <input
              type="text"
              disabled={isAllMode}
              value={alokasiWaktu}
              onChange={(e) => setAlokasiWaktu(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 disabled:opacity-60 focus:outline-none focus:border-[#0d47a1]"
            />
          </div>
        </div>

        {!isAllMode ? (
          <>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                {isEkskulSelected
                  ? `Capaian Pembinaan Ekstrakurikuler — ${activeTargetName}`
                  : `Capaian Pembelajaran (CP) — ${activeTargetName}`}
              </label>
              <textarea
                rows={3}
                value={cpText}
                onChange={(e) => setCpText(e.target.value)}
                placeholder={
                  isEkskulSelected
                    ? 'Tuliskan capaian pembinaan karakter, keterampilan, dan kemandirian peserta didik pada ekstrakurikuler ini...'
                    : 'Tuliskan rumusan Capaian Pembelajaran resmi Kemendikdasmen...'
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0d47a1]"
              />
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1">
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                Tersinkron aktif ({activeFaseOption?.label}):{' '}
                <strong className="text-slate-800 dark:text-slate-200 font-mono tabular-nums">
                  {totalAssignedTeachers}{' '}
                  {isEkskulSelected ? 'Pembina Ekstrakurikuler' : 'Guru Mapel'}
                </strong>{' '}
                &amp;{' '}
                <strong className="text-slate-800 dark:text-slate-200 font-mono tabular-nums">
                  {activeSingleSyncInfo?.matchedClasses.length ?? 0} Kelas Aktif
                </strong>
                {activeSingleSyncInfo && activeSingleSyncInfo.matchedClasses.length > 0 && (
                  <span className="ml-1 text-slate-400 dark:text-slate-500">
                    ({activeSingleSyncInfo.matchedClasses.map((c) => c.nama).slice(0, 6).join(', ')}
                    {activeSingleSyncInfo.matchedClasses.length > 6 ? ', ...' : ''})
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => persistSingleRecord()}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0d47a1] hover:bg-[#09367c] rounded-md transition-colors cursor-pointer whitespace-nowrap"
              >
                <Save className="w-3.5 h-3.5" />
                Simpan Perubahan CP &amp; TP
              </button>
            </div>
          </>
        ) : (
          <div className="pt-3 border-t border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Filter aktif:{' '}
                <strong className="text-[#0d47a1] dark:text-blue-400">
                  {activeFaseOption?.label}
                </strong>{' '}
                · Total{' '}
                <strong className="font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                  {totalSyncedTpAll} TP
                </strong>{' '}
                pada{' '}
                <strong className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                  {allOverviewRows.length} Mapel/Ekskul
                </strong>{' '}
                · Tersinkron ke{' '}
                <strong className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                  {filteredActiveClasses.length} Kelas Aktif
                </strong>{' '}
                &amp;{' '}
                <strong className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                  {totalAssignedTeachers} Guru/Pembina
                </strong>
                .
              </p>
              {activeClassBreakdownLabel && (
                <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                  Sebaran rombel aktif: {activeClassBreakdownLabel}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={handleSyncAllTargets}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0d47a1] hover:bg-[#09367c] rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Save className="w-3.5 h-3.5" />
              Sinkronisasi Ulang Semua Mapel &amp; Kelas
            </button>
          </div>
        )}
      </section>

      {/* Optional Bulk Paste Panel (Single Target Editor Mode) */}
      {!isAllMode && showBulkPanel && (
        <section className="bg-white dark:bg-[#1e293b] border border-blue-200 dark:border-blue-800 rounded-lg p-5 space-y-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Input Massal Tujuan Pembelajaran — {activeTargetName}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Masukkan 1 baris per TP (otomatis ditandai untuk{' '}
              <span className="font-semibold">{activeFaseOption?.label}</span>). Opsional format pemisah pipa:{' '}
              <span className="font-mono">KODE | ELEMEN | Deskripsi TP</span>
            </p>
          </div>
          <textarea
            rows={4}
            value={bulkText}
            onChange={(e) => setBulkText(e.target.value)}
            placeholder={`${activeTargetKode}.1 | Pemahaman Konsep | Menganalisis konsep inti secara runtut dan kontekstual\n${activeTargetKode}.2 | Penerapan | Menyelesaikan proyek aplikatif secara kolaboratif`}
            className="w-full px-3 py-2 text-xs font-mono border border-slate-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0d47a1]"
          />
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowBulkPanel(false)}
              className="px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={handleBulkPasteImport}
              className="px-4 py-1.5 text-xs font-semibold text-white bg-[#0d47a1] hover:bg-[#09367c] rounded-md cursor-pointer"
            >
              Tambahkan Semua Baris
            </button>
          </div>
        </section>
      )}

      {/* VIEW A: Overview Table for ALL Subjects & Ekskul */}
      {isAllMode ? (
        <section className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg overflow-hidden">
          <div className="p-5 border-b border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Ringkasan Master CP, TP &amp; Capaian Ekstrakurikuler — {activeFaseOption?.label}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Unggah Excel/CSV TP di atas untuk auto-mapping &amp; distribusi instan per tingkat kelas. Gunakan &ldquo;Kelola TP&rdquo; sebagai Editor / Koreksi jika ada perbaikan teks atau urutan ATP.
              </p>
            </div>

            <div className="inline-flex items-center rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 p-0.5 text-xs shrink-0">
              <button
                type="button"
                onClick={() => setOverviewFilter('ALL')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded font-medium cursor-pointer ${
                  overviewFilter === 'ALL'
                    ? 'bg-white dark:bg-slate-800 text-[#0d47a1] dark:text-blue-400 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                <Layers className="w-3 h-3" />
                Semua ({mapelCountInFilter + ekskulOptions.length})
              </button>
              <button
                type="button"
                onClick={() => setOverviewFilter('MAPEL')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded font-medium cursor-pointer ${
                  overviewFilter === 'MAPEL'
                    ? 'bg-white dark:bg-slate-800 text-[#0d47a1] dark:text-blue-400 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                <BookOpen className="w-3 h-3" />
                Mapel ({mapelCountInFilter})
              </button>
              {jenjang !== 'PAUD' && (
                <button
                  type="button"
                  onClick={() => setOverviewFilter('EKSKUL')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded font-medium cursor-pointer ${
                    overviewFilter === 'EKSKUL'
                      ? 'bg-white dark:bg-slate-800 text-[#0d47a1] dark:text-blue-400 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <Compass className="w-3 h-3" />
                  Ekskul ({ekskulOptions.length})
                </button>
              )}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300">
                  <th className="py-2.5 px-4 font-semibold w-28">Kode</th>
                  <th className="py-2.5 px-4 font-semibold">Mata Pelajaran / Ekstrakurikuler</th>
                  <th className="py-2.5 px-4 font-semibold w-44">Fase &amp; Tingkat</th>
                  <th className="py-2.5 px-4 font-semibold w-40">Alokasi Waktu</th>
                  <th className="py-2.5 px-4 font-semibold w-24 text-center">Jumlah TP</th>
                  <th className="py-2.5 px-4 font-semibold w-52">Tersinkron ke</th>
                  <th className="py-2.5 px-4 font-semibold text-right w-32">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-700/70">
                {allOverviewRows.map((row) => (
                  <tr
                    key={row.id}
                    className={
                      row.isRecentlyImported
                        ? 'bg-emerald-50/50 dark:bg-emerald-950/20 hover:bg-emerald-50 dark:hover:bg-emerald-950/35'
                        : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/40'
                    }
                  >
                    <td className="py-3 px-4 font-mono font-semibold text-[#0d47a1] dark:text-blue-400">
                      {row.kode}
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-semibold text-slate-900 dark:text-slate-100">{row.nama}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {row.kategori}
                      </p>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-mono text-slate-800 dark:text-slate-200">
                        {row.fase}
                      </div>
                      <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                        Kelas {row.tingkatBadge}
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-slate-600 dark:text-slate-300">
                      {row.alokasiWaktu}
                    </td>
                    <td className="py-3 px-4 text-center font-mono tabular-nums">
                      <span
                        className={
                          row.tpCount > 0
                            ? 'font-bold text-emerald-700 dark:text-emerald-400'
                            : 'text-slate-400'
                        }
                      >
                        {row.tpCount} TP
                      </span>
                    </td>
                    <td
                      className="py-3 px-4 font-mono tabular-nums text-[11px]"
                      title={
                        row.classNamesTitle
                          ? `Kelas tersinkron: ${row.classNamesTitle}`
                          : 'Belum ada rombel aktif pada tingkat ini'
                      }
                    >
                      <div className="text-slate-800 dark:text-slate-200 font-medium">
                        {row.assigneePrimary}
                      </div>
                      <div
                        className={
                          row.tpCount > 0 && row.classCount > 0
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-slate-500 dark:text-slate-400'
                        }
                      >
                        {row.tingkatSummary || row.assigneeSecondary}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => handleTargetChange(row.id)}
                        title="Buka Editor / Koreksi TP (tambah, ubah teks, hapus, atur urutan ATP)"
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-[#0d47a1] dark:text-blue-300 bg-[#e8f0fe] dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 rounded cursor-pointer whitespace-nowrap"
                      >
                        <Pencil className="w-3 h-3" />
                        Kelola TP
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        /* VIEW B: Editor / Koreksi TP & ATP for Single Subject / Ekskul */
        <section className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg overflow-hidden">
          <div className="p-5 border-b border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Editor / Koreksi{' '}
                {isEkskulSelected
                  ? 'Target Capaian Pembinaan Ekstrakurikuler'
                  : 'Tujuan Pembelajaran (TP) & Urutan ATP'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Menampilkan {visibleEditorTPs.length} dari {daftarTP.length}{' '}
                {isEkskulSelected ? 'target capaian' : 'TP'} aktif untuk {activeTargetName} (
                {activeFaseOption?.label} · {alokasiWaktu}) · Edit teks, hapus, atau atur urutan ATP jika ada koreksi dari guru mapel.
              </p>
            </div>
            <button
              type="button"
              onClick={() => handleTargetChange(ALL_SUBJECTS_EKSKUL_VALUE)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-md cursor-pointer whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Kembali ke Ringkasan Semua Mapel
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300">
                  <th className="py-2.5 px-4 font-semibold w-24">Urutan ATP</th>
                  <th className="py-2.5 px-4 font-semibold w-28">Kode TP</th>
                  <th className="py-2.5 px-4 font-semibold w-28">Tingkat</th>
                  <th className="py-2.5 px-4 font-semibold w-40">Elemen</th>
                  <th className="py-2.5 px-4 font-semibold">
                    {isEkskulSelected
                      ? 'Deskripsi Target Capaian Ekstrakurikuler'
                      : 'Deskripsi Tujuan Pembelajaran'}
                  </th>
                  <th className="py-2.5 px-4 font-semibold text-right w-28">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-700/70">
                {visibleEditorTPs.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="py-8 px-4 text-center text-slate-500 dark:text-slate-400"
                    >
                      Belum ada {isEkskulSelected ? 'target capaian' : 'Tujuan Pembelajaran'} untuk{' '}
                      {activeTargetName} pada filter {activeFaseOption?.label}. Tambah manual di bawah, ubah filter Fase, atau unggah CSV/Excel di atas.
                    </td>
                  </tr>
                ) : (
                  visibleEditorTPs.map((tp) => {
                    const fullIdx = daftarTP.findIndex((item) => item.id === tp.id);
                    const isEditing = editingTpId === tp.id;
                    const tpTingkatDisplay =
                      tp.tingkats && tp.tingkats.length > 0
                        ? `Kelas ${tp.tingkats.join(', ')}`
                        : tp.fase || existingRecord?.fase || '-';

                    return (
                      <tr
                        key={tp.id}
                        className={
                          isEditing
                            ? 'bg-blue-50/50 dark:bg-blue-950/25'
                            : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/40'
                        }
                      >
                        <td className="py-3 px-4 font-mono tabular-nums text-slate-500 dark:text-slate-400">
                          <div className="inline-flex items-center gap-1">
                            <span className="w-6">#{tp.atpUrutan}</span>
                            <button
                              type="button"
                              disabled={fullIdx <= 0}
                              onClick={() => handleMoveTP(tp.id, -1)}
                              className="p-0.5 text-slate-400 hover:text-[#0d47a1] dark:hover:text-blue-400 disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                              title="Geser urutan ATP ke atas"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={fullIdx < 0 || fullIdx >= daftarTP.length - 1}
                              onClick={() => handleMoveTP(tp.id, 1)}
                              className="p-0.5 text-slate-400 hover:text-[#0d47a1] dark:hover:text-blue-400 disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                              title="Geser urutan ATP ke bawah"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>

                        <td className="py-3 px-4 font-mono font-medium text-[#0d47a1] dark:text-blue-400">
                          {isEditing ? (
                            <input
                              type="text"
                              value={editKode}
                              onChange={(e) => setEditKode(e.target.value)}
                              className="w-full px-2 py-1 text-xs font-mono border border-[#0d47a1] rounded bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none"
                            />
                          ) : (
                            tp.kode
                          )}
                        </td>

                        <td className="py-3 px-4 font-mono text-[11px] text-slate-600 dark:text-slate-300">
                          {tpTingkatDisplay}
                        </td>

                        <td className="py-3 px-4 text-slate-700 dark:text-slate-300">
                          {isEditing ? (
                            <input
                              type="text"
                              value={editElemen}
                              onChange={(e) => setEditElemen(e.target.value)}
                              className="w-full px-2 py-1 text-xs border border-[#0d47a1] rounded bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none"
                            />
                          ) : (
                            tp.elemen
                          )}
                        </td>

                        <td className="py-3 px-4 text-slate-900 dark:text-slate-100 leading-relaxed">
                          {isEditing ? (
                            <input
                              type="text"
                              value={editDeskripsi}
                              onChange={(e) => setEditDeskripsi(e.target.value)}
                              className="w-full px-2 py-1 text-xs border border-[#0d47a1] rounded bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none"
                            />
                          ) : (
                            tp.deskripsi
                          )}
                        </td>

                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          {isEditing ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleSaveEditTP(tp.id)}
                                className="p-1.5 text-white bg-emerald-700 hover:bg-emerald-800 rounded cursor-pointer"
                                title="Simpan koreksi TP"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={handleCancelEditTP}
                                className="p-1.5 text-slate-600 dark:text-slate-300 bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 rounded cursor-pointer"
                                title="Batal edit"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleStartEditTP(tp)}
                                className="text-slate-400 hover:text-[#0d47a1] dark:hover:text-blue-400 p-1 rounded cursor-pointer"
                                title="Edit / Koreksi teks TP"
                              >
                                <Pencil className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRemoveTP(tp.id)}
                                className="text-slate-400 hover:text-red-700 dark:hover:text-red-400 p-1 rounded cursor-pointer"
                                title="Hapus TP"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Inline Add TP Form */}
          <form
            onSubmit={handleAddTP}
            className="p-4 bg-slate-50 dark:bg-slate-900/50 border-t border-slate-200 dark:border-slate-700 grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
          >
            <div className="md:col-span-2">
              <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                Kode TP
              </label>
              <input
                type="text"
                value={newKode}
                onChange={(e) => setNewKode(e.target.value)}
                placeholder={`${activeTargetKode}.${daftarTP.length + 1}`}
                className="w-full px-2.5 py-2 text-xs font-mono border border-slate-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0d47a1]"
              />
            </div>
            <div className="md:col-span-3">
              <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                Elemen
              </label>
              <input
                type="text"
                value={newElemen}
                onChange={(e) => setNewElemen(e.target.value)}
                placeholder={
                  isEkskulSelected ? 'Contoh: Kepemimpinan & Disiplin' : 'Contoh: Literasi AI'
                }
                className="w-full px-2.5 py-2 text-xs border border-slate-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0d47a1]"
              />
            </div>
            <div className="md:col-span-5">
              <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                {isEkskulSelected
                  ? 'Deskripsi Target Capaian Ekstrakurikuler'
                  : 'Deskripsi Tujuan Pembelajaran'}
              </label>
              <input
                type="text"
                value={newDeskripsi}
                onChange={(e) => setNewDeskripsi(e.target.value)}
                placeholder={
                  isEkskulSelected
                    ? 'Contoh: Menunjukkan kedisiplinan dan kepemimpinan dalam kegiatan latihan rutin...'
                    : 'Contoh: Menganalisis dan mengevaluasi algoritma pemecahan masalah...'
                }
                className="w-full px-2.5 py-2 text-xs border border-slate-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0d47a1]"
              />
            </div>
            <div className="md:col-span-2">
              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-[#0d47a1] hover:bg-[#09367c] rounded-md cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                Tambah TP
              </button>
            </div>
          </form>
        </section>
      )}
    </div>
  );
}
