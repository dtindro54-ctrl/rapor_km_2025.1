import { useEffect, useMemo, useState } from 'react';
import {
  Send,
  Download,
  Upload,
  RefreshCw,
  CheckCircle2,
  Lock,
  Clock,
  Save,
  Wand2,
  AlertTriangle,
  Loader2,
  ChevronDown,
  ChevronRight,
  BookMarked,
  Camera,
} from 'lucide-react';
import { ERaporStore } from '../../store/useERaporStore';
import { getApplicableTPsForClass } from '../../utils/cptpAutomation';
import { downloadCSV, parseCSV } from '../../utils/raporUtils';
import { validateCsvFile } from '../../utils/securityUtils';
import { PhotoGradeImportModal } from './PhotoGradeImportModal';

interface GuruPenilaianPanelProps {
  store: ERaporStore;
  initialPlottingId?: string;
}

export function GuruPenilaianPanel({
  store,
  initialPlottingId,
}: GuruPenilaianPanelProps) {
  const {
    state,
    currentUser,
    upsertStudentGrade,
    bulkFillTpScores,
    bulkImportGradesForSubject,
    saveSubjectGradesDraftToCloud,
    syncSubjectGradesToWali,
    cloudSyncStatus,
    unsavedGradeClassIds,
    pushToast,
    onlineStatus,
  } = store;

  const myPlottings = useMemo(() => {
    if (!currentUser) return [];
    const validClassIds = new Set(state.classes.map((c) => c.id));
    const validSubjectIds = new Set(state.subjects.map((s) => s.id));
    const validPlottings = state.plottings.filter(
      (p) => validClassIds.has(p.classId) && validSubjectIds.has(p.subjectId)
    );
    const direct = validPlottings.filter((p) => p.teacherId === currentUser.id);
    if (direct.length > 0) return direct;
    return currentUser.role === 'ADMIN' ? validPlottings : [];
  }, [state.plottings, state.classes, state.subjects, currentUser]);

  const [selectedPlottingId, setSelectedPlottingId] = useState<string>(
    initialPlottingId && myPlottings.some((p) => p.id === initialPlottingId)
      ? initialPlottingId
      : myPlottings[0]?.id ?? ''
  );
  const [showTpReference, setShowTpReference] = useState<boolean>(false);

  useEffect(() => {
    if (initialPlottingId && myPlottings.some((p) => p.id === initialPlottingId)) {
      setSelectedPlottingId(initialPlottingId);
    }
  }, [initialPlottingId, myPlottings]);

  // Quick Bulk Fill Assistant state
  const [quickTpId, setQuickTpId] = useState<string>('ALL');
  const [quickScore, setQuickScore] = useState<string>('85');
  const [isSavingDraft, setIsSavingDraft] = useState<boolean>(false);
  const [isSendingWali, setIsSendingWali] = useState<boolean>(false);
  const [photoModalOpen, setPhotoModalOpen] = useState<boolean>(false);

  const activePlotting =
    myPlottings.find((p) => p.id === selectedPlottingId) ?? myPlottings[0];

  const activeSubject = state.subjects.find((s) => s.id === activePlotting?.subjectId);
  const activeClass = state.classes.find((c) => c.id === activePlotting?.classId);
  const masterCP = state.masterCPTP.find((m) => m.subjectId === activePlotting?.subjectId);
  const daftarTP = useMemo(
    () => getApplicableTPsForClass(masterCP, activeClass, state.school.jenjang, activeSubject),
    [masterCP, activeClass, state.school.jenjang, activeSubject]
  );

  const classStudents = useMemo(
    () => state.students.filter((s) => s.classId === activePlotting?.classId),
    [state.students, activePlotting?.classId]
  );

  const isLocked = activeClass?.isLockedByAdmin ?? false;

  const subjectGrades = useMemo(() => {
    if (!activePlotting) return [];
    return state.grades.filter(
      (g) => g.subjectId === activePlotting.subjectId && g.classId === activePlotting.classId
    );
  }, [state.grades, activePlotting]);

  // Validation: identify students with missing TP scores
  const incompleteStudents = useMemo(() => {
    if (daftarTP.length === 0) return [];
    return classStudents.filter((stu) => {
      const g = subjectGrades.find((item) => item.studentId === stu.id);
      if (!g) return true;
      return daftarTP.some((tp) => {
        const val = g.tpScores[tp.id];
        return val === undefined || val === null || Number.isNaN(val);
      });
    });
  }, [classStudents, subjectGrades, daftarTP]);

  const belowThresholdCount = useMemo(() => {
    let count = 0;
    for (const stu of classStudents) {
      const g = subjectGrades.find((item) => item.studentId === stu.id);
      if (!g) continue;
      for (const tp of daftarTP) {
        const val = g.tpScores[tp.id];
        if (typeof val === 'number' && val < 70) count++;
      }
    }
    return count;
  }, [classStudents, subjectGrades, daftarTP]);

  const allSynced =
    classStudents.length > 0 &&
    classStudents.every((stu) => {
      const g = subjectGrades.find((item) => item.studentId === stu.id);
      return g && g.syncedToWali;
    });

  const pendingQueueItem = useMemo(() => {
    if (!activePlotting) return undefined;
    return (state.syncQueue ?? []).find(
      (q) =>
        q.type === 'GURU_NILAI_MAPEL' &&
        q.status === 'PENDING' &&
        q.subjectId === activePlotting.subjectId &&
        q.classId === activePlotting.classId
    );
  }, [state.syncQueue, activePlotting]);

  const handleScoreChange = (studentId: string, tpId: string, rawVal: string) => {
    if (!activePlotting || isLocked) return;
    const existing = subjectGrades.find((g) => g.studentId === studentId);
    const nextScores: Record<string, number> = { ...(existing?.tpScores ?? {}) };

    if (rawVal.trim() === '') {
      delete nextScores[tpId];
    } else {
      const numeric = Math.min(100, Math.max(0, Number(rawVal)));
      if (Number.isNaN(numeric)) return;
      nextScores[tpId] = numeric;
    }

    upsertStudentGrade(studentId, activePlotting.subjectId, activePlotting.classId, nextScores);
  };

  const handleDeskripsiEdit = (studentId: string, text: string) => {
    if (!activePlotting || isLocked) return;
    const existing = subjectGrades.find((g) => g.studentId === studentId);
    upsertStudentGrade(
      studentId,
      activePlotting.subjectId,
      activePlotting.classId,
      existing?.tpScores ?? {},
      text
    );
  };

  const handleQuickFill = (mode: 'empty-only' | 'all') => {
    if (!activePlotting || isLocked) return;
    const targetVal = Number(quickScore);
    if (quickScore.trim() === '' || Number.isNaN(targetVal) || targetVal < 0 || targetVal > 100) {
      pushToast('warning', 'Masukkan angka target nilai antara 0 hingga 100');
      return;
    }
    const resolvedTpId =
      quickTpId !== 'ALL' && !daftarTP.some((t) => t.id === quickTpId) ? 'ALL' : quickTpId;
    bulkFillTpScores(
      activePlotting.subjectId,
      activePlotting.classId,
      resolvedTpId,
      targetVal,
      mode
    );
  };

  const handleRegenerateAllDescriptions = () => {
    if (!activePlotting || isLocked) return;
    classStudents.forEach((stu) => {
      const existing = subjectGrades.find((g) => g.studentId === stu.id);
      if (existing) {
        upsertStudentGrade(
          stu.id,
          activePlotting.subjectId,
          activePlotting.classId,
          existing.tpScores,
          ''
        );
      }
    });
    pushToast(
      'success',
      'Deskripsi otomatis diperbarui',
      'Capaian tertinggi dan terendah disusun ulang berdasarkan nilai TP terbaru.'
    );
  };

  const handleDownloadTemplateCSV = () => {
    if (!activePlotting || !activeSubject || !activeClass) return;
    const headers = ['NISN', 'Nama_Siswa', ...daftarTP.map((tp) => tp.kode)];
    const rows = classStudents.map((stu) => {
      const g = subjectGrades.find((item) => item.studentId === stu.id);
      return [stu.nisn, stu.nama, ...daftarTP.map((tp) => g?.tpScores[tp.id] ?? '')];
    });
    downloadCSV(
      `Nilai_${activeSubject.kode}_${activeClass.nama.replace(/\s+/g, '_')}.csv`,
      headers,
      rows
    );
    pushToast('info', 'Template CSV nilai mapel diunduh');
  };

  const handleImportCSV = (file: File | null) => {
    if (!file || !activePlotting || isLocked) return;
    const validation = validateCsvFile(file);
    if (!validation.valid) {
      pushToast('error', 'File CSV Nilai ditolak', validation.error);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const rows = parseCSV(text);
      if (rows.length < 2) {
        pushToast('error', 'File CSV tidak valid atau kosong');
        return;
      }

      const entries: { studentId: string; tpScores: Record<string, number> }[] = [];
      for (const cols of rows.slice(1)) {
        const nisn = cols[0]?.trim();
        const nama = cols[1]?.trim().toLowerCase();
        const stu = classStudents.find(
          (s) => s.nisn === nisn || s.nama.toLowerCase() === nama
        );
        if (!stu) continue;
        const tpScores: Record<string, number> = {};
        daftarTP.forEach((tp, idx) => {
          const raw = (cols[2 + idx] ?? '').trim();
          if (raw === '') return;
          const val = Number(raw);
          if (!Number.isNaN(val)) {
            tpScores[tp.id] = Math.min(100, Math.max(0, val));
          }
        });
        entries.push({ studentId: stu.id, tpScores });
      }

      if (entries.length === 0) {
        pushToast('warning', 'NISN atau nama siswa pada CSV tidak cocok dengan kelas aktif');
        return;
      }

      bulkImportGradesForSubject(activePlotting.subjectId, activePlotting.classId, entries);
    };
    reader.readAsText(file);
  };

  const handleApplyPhotoGrades = (
    entries: { studentId: string; tpScores: Record<string, number> }[]
  ) => {
    if (!activePlotting || isLocked || entries.length === 0) return;
    bulkImportGradesForSubject(
      activePlotting.subjectId,
      activePlotting.classId,
      entries,
      'Baca Foto Nilai'
    );
  };

  const handleSaveDraftCloud = async () => {
    if (!activePlotting || isLocked || isSavingDraft) return;
    setIsSavingDraft(true);
    try {
      await saveSubjectGradesDraftToCloud(activePlotting.subjectId, activePlotting.classId);
    } finally {
      setIsSavingDraft(false);
    }
  };

  const handleSyncToWali = async () => {
    if (!activePlotting || isLocked || isSendingWali) return;
    if (incompleteStudents.length > 0) {
      pushToast(
        'warning',
        `Pengiriman ditunda: ${incompleteStudents.length} siswa belum lengkap nilainya`,
        `Lengkapi nilai untuk: ${incompleteStudents
          .slice(0, 3)
          .map((s) => s.nama)
          .join(', ')}${incompleteStudents.length > 3 ? ', dll.' : '.'}`
      );
      return;
    }
    setIsSendingWali(true);
    try {
      await syncSubjectGradesToWali(activePlotting.subjectId, activePlotting.classId);
    } finally {
      setIsSendingWali(false);
    }
  };

  if (!activePlotting) {
    return (
      <div className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg p-8 text-center">
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          Belum Ada Plotting Mata Pelajaran
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
          Hubungi Admin Sekolah untuk menetapkan plotting mata pelajaran dan kelas pada akun Anda.
        </p>
      </div>
    );
  }

  const syncBlocked = isLocked || classStudents.length === 0 || incompleteStudents.length > 0;

  return (
    <div className="space-y-4">
      {/* Classic e-Rapor Kemendikdasmen 2025.1 Control & Mapel Selector Card */}
      <section className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 border-t-2 border-t-[#0b5ed7] rounded-md overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/40 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 flex-1 min-w-0">
            <label className="text-xs font-bold text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0">
              Mapel &amp; Kelas ({myPlottings.length}):
            </label>
            <select
              value={activePlotting.id}
              onChange={(e) => {
                setSelectedPlottingId(e.target.value);
                setQuickTpId('ALL');
              }}
              className="w-full sm:max-w-md px-3 py-1.5 text-xs font-semibold border border-slate-300 dark:border-slate-600 rounded bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0b5ed7]"
            >
              {myPlottings.map((plot) => {
                const s = state.subjects.find((item) => item.id === plot.subjectId);
                const c = state.classes.find((item) => item.id === plot.classId);
                const tag = c?.konsentrasiKeahlian
                  ? ` · ${c.kodeJurusan ?? c.konsentrasiKeahlian}`
                  : c?.peminatan
                  ? ` · ${c.peminatan}`
                  : '';
                return (
                  <option key={plot.id} value={plot.id}>
                    {s?.nama} — Kelas {c?.nama} ({c?.jenjang} · {c?.fase}
                    {tag})
                  </option>
                );
              })}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleDownloadTemplateCSV}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 hover:border-[#0b5ed7] rounded transition-colors whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Unduh CSV
            </button>

            <label
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded border transition-colors whitespace-nowrap ${
                isLocked
                  ? 'bg-slate-100 dark:bg-slate-800 text-slate-400 border-slate-200 dark:border-slate-700 cursor-not-allowed'
                  : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-600 hover:border-[#0b5ed7] cursor-pointer'
              }`}
            >
              <Upload className="w-3.5 h-3.5" />
              Impor CSV
              <input
                type="file"
                accept=".csv,text/csv"
                disabled={isLocked}
                className="hidden"
                onChange={(e) => {
                  handleImportCSV(e.target.files?.[0] ?? null);
                  e.target.value = '';
                }}
              />
            </label>

            <button
              type="button"
              disabled={isLocked || classStudents.length === 0 || daftarTP.length === 0}
              onClick={() => setPhotoModalOpen(true)}
              title="Unggah foto daftar nilai untuk mengisi kolom nilai secara otomatis"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-white bg-[#19b86b] hover:bg-[#159e5c] disabled:bg-slate-400 dark:disabled:bg-slate-700 disabled:cursor-not-allowed rounded transition-colors whitespace-nowrap cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5" />
              Baca Foto Nilai
            </button>

            <button
              type="button"
              disabled={isLocked}
              onClick={handleRegenerateAllDescriptions}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#0b5ed7] dark:text-blue-300 bg-[#e7f1ff] dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 disabled:opacity-50 rounded transition-colors whitespace-nowrap cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Susun Deskripsi
            </button>

            <button
              type="button"
              disabled={syncBlocked || isSendingWali}
              onClick={() => void handleSyncToWali()}
              title={
                incompleteStudents.length > 0
                  ? 'Lengkapi seluruh nilai TP siswa terlebih dahulu'
                  : 'Simpan ke server & kirim nilai akhir ke Wali Kelas'
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#0b5ed7] hover:bg-[#084298] disabled:bg-slate-400 dark:disabled:bg-slate-700 disabled:cursor-not-allowed rounded transition-colors whitespace-nowrap cursor-pointer"
            >
              {isSendingWali ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Send className="w-3.5 h-3.5" />
              )}
              {isSendingWali
                ? 'Menyimpan & Mengirim...'
                : onlineStatus.isOnline
                ? 'Kirim / Sinkron ke Wali Kelas'
                : 'Antrekan Kirim ke Wali (Offline)'}
            </button>
          </div>
        </div>

        {/* Status Summary Strip + Collapsible TP Reference Toggle */}
        <div className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
            <div className="flex items-center gap-1.5">
              <span className="text-slate-500 dark:text-slate-400">Status Wali:</span>
              {pendingQueueItem ? (
                <span className="inline-flex items-center gap-1 font-semibold text-amber-700 dark:text-amber-400">
                  <Clock className="w-3.5 h-3.5" />
                  Antrean Offline (
                  {new Date(pendingQueueItem.queuedAt).toLocaleTimeString('id-ID', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                  )
                </span>
              ) : allSynced ? (
                <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-400">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Terkirim ke Wali Kelas
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 font-semibold text-amber-700 dark:text-amber-400">
                  <Clock className="w-3.5 h-3.5" />
                  Draft — Belum Dikirim
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              <span className="text-slate-500 dark:text-slate-400">Kunci Admin:</span>
              {isLocked ? (
                <span className="inline-flex items-center gap-1 font-semibold text-red-700 dark:text-red-400">
                  <Lock className="w-3.5 h-3.5" />
                  Terkunci
                </span>
              ) : (
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  Terbuka
                </span>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowTpReference((v) => !v)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0b5ed7] dark:text-blue-400 hover:underline whitespace-nowrap cursor-pointer"
          >
            <BookMarked className="w-3.5 h-3.5" />
            <span>
              Referensi TP ({daftarTP.length} TP · {activeClass?.fase ?? masterCP?.fase ?? 'Fase'})
            </span>
            {showTpReference ? (
              <ChevronDown className="w-3.5 h-3.5" />
            ) : (
              <ChevronRight className="w-3.5 h-3.5" />
            )}
          </button>
        </div>

        {/* Collapsible Master TP Reference Drawer */}
        {showTpReference && (
          <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-900/30">
            {daftarTP.length === 0 ? (
              <p className="text-xs text-amber-700 dark:text-amber-400">
                Master TP untuk mata pelajaran ini belum diisi oleh Admin Sekolah.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs">
                {daftarTP.map((tp) => (
                  <div
                    key={tp.id}
                    className="bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 rounded px-3 py-2"
                  >
                    <span className="font-mono font-semibold text-[#0b5ed7] dark:text-blue-400">
                      {tp.kode}
                    </span>
                    <span className="text-slate-400 mx-1.5">·</span>
                    <span className="text-slate-700 dark:text-slate-300">{tp.deskripsi}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Asisten Isi Cepat Nilai Masal */}
      {daftarTP.length > 0 && (
        <section className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-md px-4 py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Wand2 className="w-4 h-4 text-[#0b5ed7] dark:text-blue-400 shrink-0" />
            <span className="text-xs font-bold text-slate-800 dark:text-slate-100 whitespace-nowrap">
              Isi Cepat Nilai Masal
            </span>
            <span className="hidden sm:inline text-xs text-slate-500 dark:text-slate-400">
              · Terapkan target nilai ke kolom kosong atau seluruh siswa
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              disabled={isLocked}
              value={quickTpId}
              onChange={(e) => setQuickTpId(e.target.value)}
              className="px-2.5 py-1.5 text-xs font-medium border border-slate-300 dark:border-slate-600 rounded bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
            >
              <option value="ALL">Semua TP ({daftarTP.length} kolom)</option>
              {daftarTP.map((tp) => (
                <option key={tp.id} value={tp.id}>
                  {tp.kode} — {tp.elemen}
                </option>
              ))}
            </select>

            <input
              type="number"
              min={0}
              max={100}
              disabled={isLocked}
              value={quickScore}
              onChange={(e) => setQuickScore(e.target.value)}
              placeholder="85"
              className="w-20 px-2.5 py-1.5 text-xs font-mono tabular-nums text-center border border-slate-300 dark:border-slate-600 rounded bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
            />

            <button
              type="button"
              disabled={isLocked}
              onClick={() => handleQuickFill('empty-only')}
              className="px-3 py-1.5 text-xs font-semibold text-[#0b5ed7] dark:text-blue-300 bg-[#e7f1ff] dark:bg-blue-950/70 hover:bg-blue-100 dark:hover:bg-blue-900/70 disabled:opacity-50 rounded whitespace-nowrap cursor-pointer"
            >
              Isi Kolom Kosong
            </button>

            <button
              type="button"
              disabled={isLocked}
              onClick={() => handleQuickFill('all')}
              className="px-3 py-1.5 text-xs font-semibold text-white bg-[#0b5ed7] hover:bg-[#084298] disabled:opacity-50 rounded whitespace-nowrap cursor-pointer"
            >
              Terapkan Semua
            </button>
          </div>
        </section>
      )}

      {/* Incomplete Validation Alert */}
      {incompleteStudents.length > 0 && (
        <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-md px-4 py-3 flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200">
          <AlertTriangle className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">
              Tombol "Kirim ke Wali Kelas" menunggu kelengkapan ({incompleteStudents.length} siswa belum lengkap nilai TP-nya):
            </p>
            <p className="mt-0.5 leading-relaxed">
              {incompleteStudents.map((s) => s.nama).join(', ')}. Lengkapi kolom kosong secara manual atau gunakan tombol{' '}
              <strong>"Isi Kolom Kosong"</strong> di atas.
            </p>
          </div>
        </div>
      )}

      {/* Main Sumatif Grading Matrix */}
      <section className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 border-t-2 border-t-[#0b5ed7] rounded-md overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/40 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-800 dark:text-slate-100">
              Lembar Nilai Sumatif Kelas {activeClass?.nama} — {activeSubject?.nama}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Rentang 0–100 · Kolom merah muda = nilai &lt; 70 (Perlu Bimbingan{belowThresholdCount > 0 ? ` · ${belowThresholdCount} entri` : ''})
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
            {cloudSyncStatus === 'saving' ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#0b5ed7] dark:text-blue-400 whitespace-nowrap">
                <Loader2 className="w-3 h-3 animate-spin" />
                Menyimpan ke server...
              </span>
            ) : cloudSyncStatus === 'error' ? (
              <span className="text-[11px] font-medium text-red-600 dark:text-red-400 whitespace-nowrap">
                Gagal simpan — klik Simpan Draft atau Unduh CSV
              </span>
            ) : activePlotting && unsavedGradeClassIds.includes(activePlotting.classId) ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 dark:text-amber-400 whitespace-nowrap">
                <Clock className="w-3 h-3" />
                Belum disimpan ke server
              </span>
            ) : null}
            <button
              type="button"
              disabled={isLocked || isSavingDraft}
              onClick={() => void handleSaveDraftCloud()}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded cursor-pointer whitespace-nowrap disabled:opacity-50 transition-colors ${
                activePlotting && unsavedGradeClassIds.includes(activePlotting.classId)
                  ? 'text-amber-950 dark:text-amber-100 bg-amber-100 dark:bg-amber-900/60 border border-amber-400 dark:border-amber-600 hover:bg-amber-200 dark:hover:bg-amber-900'
                  : 'text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 hover:border-[#0b5ed7]'
              }`}
            >
              {isSavingDraft ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Save className="w-3.5 h-3.5" />
              )}
              {isSavingDraft ? 'Menyimpan...' : 'Simpan Draft'}
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/70 text-slate-600 dark:text-slate-300">
                <th className="py-3 px-3 font-semibold w-10 text-center">No</th>
                <th className="py-3 px-3 font-semibold min-w-[180px]">Nama Peserta Didik / NISN</th>
                {daftarTP.map((tp) => (
                  <th key={tp.id} className="py-3 px-2 font-semibold text-center w-20 font-mono">
                    {tp.kode}
                  </th>
                ))}
                <th className="py-3 px-3 font-semibold text-center w-20 bg-blue-50/70 dark:bg-blue-950/50 text-[#0d47a1] dark:text-blue-300">
                  Nilai Akhir
                </th>
                <th className="py-3 px-3 font-semibold min-w-[300px]">
                  Deskripsi Capaian Kompetensi (Otomatis)
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
              {classStudents.length === 0 ? (
                <tr>
                  <td
                    colSpan={daftarTP.length + 4}
                    className="py-10 text-center text-xs text-slate-500 dark:text-slate-400"
                  >
                    Belum ada peserta didik pada Kelas {activeClass?.nama ?? '-'}. Hubungi Admin untuk mengimpor data siswa Dapodik.
                  </td>
                </tr>
              ) : (
                classStudents.map((stu, idx) => {
                const grade = subjectGrades.find((g) => g.studentId === stu.id);
                const finalDesc =
                  grade?.deskripsiCustom && grade.deskripsiCustom.trim().length > 0
                    ? grade.deskripsiCustom
                    : grade?.deskripsiOtomatis ?? '';

                return (
                  <tr
                    key={stu.id}
                    className="hover:bg-slate-50/60 dark:hover:bg-slate-800/50 align-top"
                  >
                    <td className="py-3 px-3 text-center font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      {idx + 1}
                    </td>
                    <td className="py-3 px-3">
                      <p className="font-semibold text-slate-900 dark:text-slate-100">{stu.nama}</p>
                      <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 mt-0.5">
                        NISN {stu.nisn} · {stu.jenisKelamin}
                      </p>
                    </td>
                    {daftarTP.map((tp) => {
                      const val = grade?.tpScores[tp.id];
                      const isEmpty = val === undefined || val === null || Number.isNaN(val);
                      const isBelow70 = !isEmpty && val < 70;

                      const inputStyle = isBelow70
                        ? 'bg-rose-50 dark:bg-rose-950/60 border-rose-300 dark:border-rose-700 text-rose-800 dark:text-rose-200 font-semibold'
                        : isEmpty
                        ? 'bg-amber-50/70 dark:bg-amber-950/40 border-amber-300 dark:border-amber-700 text-slate-900 dark:text-slate-100'
                        : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-600 text-slate-900 dark:text-slate-100';

                      return (
                        <td key={tp.id} className="py-2.5 px-2 text-center">
                          <input
                            type="number"
                            min={0}
                            max={100}
                            disabled={isLocked}
                            placeholder="—"
                            value={isEmpty ? '' : val}
                            onChange={(e) => handleScoreChange(stu.id, tp.id, e.target.value)}
                            title={
                              isBelow70
                                ? 'Di bawah 70 — Perlu bimbingan'
                                : isEmpty
                                ? 'Belum diisi'
                                : 'Tuntas'
                            }
                            className={`w-16 px-2 py-1.5 text-center font-mono tabular-nums text-xs border rounded-md disabled:opacity-60 focus:outline-none focus:border-[#0d47a1] ${inputStyle}`}
                          />
                        </td>
                      );
                    })}
                    <td className="py-3 px-3 text-center bg-blue-50/40 dark:bg-blue-950/30">
                      <span
                        className={`text-sm font-bold font-mono tabular-nums ${
                          (grade?.nilaiAkhir ?? 0) > 0 && (grade?.nilaiAkhir ?? 0) < 70
                            ? 'text-rose-700 dark:text-rose-400'
                            : 'text-[#0d47a1] dark:text-blue-400'
                        }`}
                      >
                        {grade?.nilaiAkhir ?? 0}
                      </span>
                    </td>
                    <td className="py-2.5 px-3">
                      <textarea
                        rows={2}
                        disabled={isLocked}
                        value={finalDesc}
                        onChange={(e) => handleDeskripsiEdit(stu.id, e.target.value)}
                        className="w-full px-2.5 py-1.5 text-xs text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-600 rounded-md bg-white dark:bg-slate-900 disabled:opacity-60 focus:outline-none focus:border-[#0d47a1] leading-relaxed"
                      />
                    </td>
                  </tr>
                );
              })
              )}
            </tbody>
          </table>
        </div>
      </section>

      <PhotoGradeImportModal
        isOpen={photoModalOpen}
        onClose={() => setPhotoModalOpen(false)}
        subjectName={activeSubject?.nama ?? activePlotting.subjectId}
        className={activeClass?.nama ?? activePlotting.classId}
        students={classStudents}
        daftarTP={daftarTP}
        existingGrades={subjectGrades}
        onApplyGrades={handleApplyPhotoGrades}
      />
    </div>
  );
}
