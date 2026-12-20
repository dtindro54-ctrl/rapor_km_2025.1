import React, { useMemo, useRef, useState } from 'react';
import {
  Camera,
  Upload,
  X,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  RefreshCw,
  Image as ImageIcon,
} from 'lucide-react';
import { Student, StudentSubjectGrade, TujuanPembelajaran } from '../../types/erapor';

interface ExtractedScoreItem {
  tpId: string;
  score: number;
}

interface ExtractedStudentRow {
  studentId: string;
  detectedName: string;
  confidence: 'high' | 'medium' | 'low';
  scores: ExtractedScoreItem[];
}

interface ExtractedUnmatchedRow {
  detectedName: string;
  rawScores: number[];
}

interface ExtractedGradesPayload {
  detectedColumnHeaders: string[];
  isSingleColumnSheet: boolean;
  notes: string;
  matchedStudents: ExtractedStudentRow[];
  unmatchedRows: ExtractedUnmatchedRow[];
}

interface EditableRow {
  studentId: string;
  selected: boolean;
  detectedName: string;
  confidence: 'high' | 'medium' | 'low';
  scores: Record<string, number>;
}

interface PhotoGradeImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  subjectName: string;
  className: string;
  students: Student[];
  daftarTP: TujuanPembelajaran[];
  existingGrades: StudentSubjectGrade[];
  onApplyGrades: (
    entries: { studentId: string; tpScores: Record<string, number> }[],
    onlyFillEmpty: boolean
  ) => void;
}

async function prepareImagePayload(file: File): Promise<{
  base64: string;
  mimeType: string;
  previewUrl: string;
}> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Gagal membaca file gambar.'));
      }
    };
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.readAsDataURL(file);
  });

  // Resize large smartphone photos while preserving crisp text legibility
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('File bukan gambar yang valid.'));
    el.src = dataUrl;
  });

  const maxEdge = 1400;
  const scale = Math.min(1, maxEdge / Math.max(img.width, img.height));
  const targetW = Math.max(1, Math.round(img.width * scale));
  const targetH = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
    return {
      base64: match ? match[2] : dataUrl,
      mimeType: match ? match[1] : file.type || 'image/jpeg',
      previewUrl: dataUrl,
    };
  }

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, targetW, targetH);
  ctx.drawImage(img, 0, 0, targetW, targetH);

  const outputMime = file.type === 'image/png' && scale === 1 && file.size < 1_000_000
    ? 'image/png'
    : 'image/jpeg';
  const compressedUrl = canvas.toDataURL(outputMime, 0.8);
  const commaIdx = compressedUrl.indexOf(',');
  const base64 = commaIdx >= 0 ? compressedUrl.slice(commaIdx + 1) : compressedUrl;

  return {
    base64,
    mimeType: outputMime,
    previewUrl: compressedUrl,
  };
}

export function PhotoGradeImportModal({
  isOpen,
  onClose,
  subjectName,
  className,
  students,
  daftarTP,
  existingGrades,
  onApplyGrades,
}: PhotoGradeImportModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const scanCacheRef = useRef<Map<string, { payload: ExtractedGradesPayload; previewUrl: string }>>(
    new Map()
  );

  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [fileName, setFileName] = useState<string>('');
  const [isScanning, setIsScanning] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [result, setResult] = useState<ExtractedGradesPayload | null>(null);
  const [editableRows, setEditableRows] = useState<EditableRow[]>([]);
  const [onlyFillEmpty, setOnlyFillEmpty] = useState<boolean>(false);
  const [singleColumnTarget, setSingleColumnTarget] = useState<string>('AUTO');
  const [isDragging, setIsDragging] = useState<boolean>(false);

  const studentById = useMemo(
    () => new Map(students.map((s) => [s.id, s])),
    [students]
  );

  const resetState = () => {
    setPreviewUrl('');
    setFileName('');
    setIsScanning(false);
    setErrorMsg('');
    setResult(null);
    setEditableRows([]);
    setOnlyFillEmpty(false);
    setSingleColumnTarget('AUTO');
    setIsDragging(false);
  };

  const handleClose = () => {
    if (isScanning) return;
    resetState();
    onClose();
  };

  const processFile = async (file: File | null) => {
    if (!file || isScanning) return;
    const allowedMimes = new Set([
      'image/jpeg',
      'image/jpg',
      'image/png',
      'image/webp',
      'image/heic',
      'image/heif',
    ]);
    const normalizedType = (file.type || '').toLowerCase();
    if (!allowedMimes.has(normalizedType)) {
      setErrorMsg('Pilih file foto berformat JPG, PNG, WEBP, atau HEIC (SVG tidak diizinkan).');
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      setErrorMsg('Ukuran file foto melebihi 15 MB. Silakan gunakan foto yang lebih kecil.');
      return;
    }

    const cacheKey = `${file.name}::${file.size}::${file.lastModified}::${subjectName}::${className}::${daftarTP.map((t) => t.id).join(',')}`;
    const cachedScan = scanCacheRef.current.get(cacheKey);
    if (cachedScan) {
      setErrorMsg('');
      setFileName(file.name);
      setPreviewUrl(cachedScan.previewUrl);
      setResult(cachedScan.payload);
      setSingleColumnTarget('AUTO');
      const cachedRows: EditableRow[] = (cachedScan.payload.matchedStudents ?? []).map((item) => {
        const scoresMap: Record<string, number> = {};
        for (const sc of item.scores) {
          scoresMap[sc.tpId] = sc.score;
        }
        return {
          studentId: item.studentId,
          selected: true,
          detectedName: item.detectedName,
          confidence: item.confidence,
          scores: scoresMap,
        };
      });
      const orderIndex = new Map(students.map((s, idx) => [s.id, idx]));
      cachedRows.sort(
        (a, b) => (orderIndex.get(a.studentId) ?? 999) - (orderIndex.get(b.studentId) ?? 999)
      );
      setEditableRows(cachedRows);
      return;
    }

    setErrorMsg('');
    setResult(null);
    setEditableRows([]);
    setFileName(file.name);
    setIsScanning(true);

    try {
      const { base64, mimeType, previewUrl: nextPreview } = await prepareImagePayload(file);
      setPreviewUrl(nextPreview);

      const response = await fetch('/api/extract-grades-from-photo', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        body: JSON.stringify({
          imageBase64: base64,
          mimeType,
          subjectName,
          className,
          students: students.map((stu, idx) => ({
            id: stu.id,
            no: idx + 1,
            nama: stu.nama,
            nisn: stu.nisn,
          })),
          tps: daftarTP.map((tp) => ({
            id: tp.id,
            kode: tp.kode,
            elemen: tp.elemen,
          })),
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as ExtractedGradesPayload & {
        error?: string;
      };

      if (!response.ok) {
        throw new Error(payload.error || 'Gagal membaca nilai dari foto.');
      }

      if (scanCacheRef.current.size >= 10) {
        const oldestKey = scanCacheRef.current.keys().next().value;
        if (oldestKey) scanCacheRef.current.delete(oldestKey);
      }
      scanCacheRef.current.set(cacheKey, { payload, previewUrl: nextPreview });

      setResult(payload);
      setSingleColumnTarget('AUTO');

      const rows: EditableRow[] = (payload.matchedStudents ?? []).map((item) => {
        const scoresMap: Record<string, number> = {};
        for (const sc of item.scores) {
          scoresMap[sc.tpId] = sc.score;
        }
        return {
          studentId: item.studentId,
          selected: true,
          detectedName: item.detectedName,
          confidence: item.confidence,
          scores: scoresMap,
        };
      });

      // Urutkan sesuai urutan absen kelas
      const orderIndex = new Map(students.map((s, idx) => [s.id, idx]));
      rows.sort(
        (a, b) => (orderIndex.get(a.studentId) ?? 999) - (orderIndex.get(b.studentId) ?? 999)
      );
      setEditableRows(rows);

      if (rows.length === 0) {
        setErrorMsg(
          'Tidak ditemukan nama siswa pada foto yang cocok dengan daftar siswa kelas ini. Pastikan foto jelas dan sesuai dengan kelas yang dipilih.'
        );
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal memproses foto nilai. Silakan coba lagi.'
      );
    } finally {
      setIsScanning(false);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0] ?? null;
    void processFile(file);
  };

  const handleToggleRow = (studentId: string) => {
    setEditableRows((prev) =>
      prev.map((row) => (row.studentId === studentId ? { ...row, selected: !row.selected } : row))
    );
  };

  const handleToggleAll = (checked: boolean) => {
    setEditableRows((prev) => prev.map((row) => ({ ...row, selected: checked })));
  };

  const handleScoreEdit = (studentId: string, tpId: string, rawVal: string) => {
    setEditableRows((prev) =>
      prev.map((row) => {
        if (row.studentId !== studentId) return row;
        const nextScores = { ...row.scores };
        if (rawVal.trim() === '') {
          delete nextScores[tpId];
        } else {
          const num = Math.min(100, Math.max(0, Number(rawVal)));
          if (!Number.isNaN(num)) {
            nextScores[tpId] = num;
          }
        }
        return { ...row, scores: nextScores };
      })
    );
  };

  const selectedRows = editableRows.filter(
    (row) => row.selected && Object.keys(row.scores).length > 0
  );

  const handleSingleColumnTargetChange = (nextTarget: string) => {
    setSingleColumnTarget(nextTarget);
    if (!result?.isSingleColumnSheet) return;
    setEditableRows((prev) =>
      prev.map((row) => {
        const vals = Object.values(row.scores);
        const primaryVal = vals.length > 0 ? vals[0] : undefined;
        if (typeof primaryVal !== 'number') return row;
        if (nextTarget === 'ALL_TP') {
          const allScores: Record<string, number> = {};
          for (const tp of daftarTP) {
            allScores[tp.id] = primaryVal;
          }
          return { ...row, scores: allScores };
        }
        const targetTpId = nextTarget === 'AUTO' ? daftarTP[0]?.id : nextTarget;
        return targetTpId ? { ...row, scores: { [targetTpId]: primaryVal } } : row;
      })
    );
  };

  const handleApply = () => {
    if (selectedRows.length === 0) return;

    const entries = selectedRows.map((row) => {
      const existing = existingGrades.find((g) => g.studentId === row.studentId);
      const mergedScores: Record<string, number> = { ...(existing?.tpScores ?? {}) };

      for (const [tpId, val] of Object.entries(row.scores)) {
        const alreadyHasValue =
          typeof mergedScores[tpId] === 'number' && !Number.isNaN(mergedScores[tpId]);
        if (onlyFillEmpty && alreadyHasValue) {
          continue;
        }
        mergedScores[tpId] = val;
      }

      return {
        studentId: row.studentId,
        tpScores: mergedScores,
      };
    });

    onApplyGrades(entries, onlyFillEmpty);
    resetState();
    onClose();
  };

  if (!isOpen) return null;

  const allChecked = editableRows.length > 0 && editableRows.every((r) => r.selected);

  return (
    <div className="no-print fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5">
      <div className="fixed inset-0 bg-slate-950/60" onClick={handleClose} />

      <div className="relative z-10 w-full max-w-5xl max-h-[92vh] bg-white dark:bg-[#1e293b] text-slate-800 dark:text-slate-100 rounded-md border border-slate-200 dark:border-slate-700 shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-4 py-3 bg-[#134686] dark:bg-[#142947] text-white flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <Camera className="w-4 h-4 shrink-0" />
            <div className="min-w-0">
              <h2 className="text-xs sm:text-sm font-bold truncate">
                Baca Nilai Otomatis dari Foto
              </h2>
              <p className="text-[11px] text-blue-100 truncate">
                {subjectName} · Kelas {className} ({students.length} siswa · {daftarTP.length} kolom
                TP)
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={isScanning}
            onClick={handleClose}
            className="p-1 text-white/85 hover:text-white hover:bg-white/15 disabled:opacity-40 rounded cursor-pointer"
            aria-label="Tutup jendela baca foto nilai"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* Hidden Inputs for Gallery / Camera */}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              void processFile(e.target.files?.[0] ?? null);
              e.target.value = '';
            }}
          />
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(e) => {
              void processFile(e.target.files?.[0] ?? null);
              e.target.value = '';
            }}
          />

          {/* Upload Zone (Full when no image yet, Compact bar when scanned) */}
          {!previewUrl ? (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              className={`border-2 border-dashed rounded-md p-6 sm:p-8 text-center transition-colors ${
                isDragging
                  ? 'border-[#134686] bg-blue-50/70 dark:bg-blue-950/40'
                  : 'border-slate-300 dark:border-slate-600 bg-slate-50/70 dark:bg-slate-900/40'
              }`}
            >
              <div className="w-12 h-12 rounded-full bg-[#e7f1ff] dark:bg-blue-950/70 text-[#134686] dark:text-blue-300 flex items-center justify-center mx-auto mb-3">
                <ImageIcon className="w-6 h-6" />
              </div>
              <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">
                Unggah Foto Daftar Nilai / Buku Nilai Guru
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-lg mx-auto leading-relaxed">
                Mendukung foto daftar nilai tulisan tangan, hasil cetak kertas, atau tangkapan
                layar tabel Excel. Sistem akan mencocokkan nama siswa dan mengisi angka ke kolom TP
                yang sesuai secara otomatis.
              </p>

              <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#134686] hover:bg-[#0d3466] rounded transition-colors cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Pilih Foto dari Perangkat
                </button>
                <button
                  type="button"
                  onClick={() => cameraInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#134686] dark:text-blue-300 bg-white dark:bg-slate-800 border border-[#134686]/40 dark:border-blue-700 hover:bg-blue-50 dark:hover:bg-blue-950/50 rounded transition-colors cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5" />
                  Ambil Foto Langsung (Kamera)
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/40">
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src={previewUrl}
                  alt="Pratinjau foto daftar nilai"
                  className="w-16 h-16 object-cover rounded border border-slate-300 dark:border-slate-600 shrink-0 bg-white"
                />
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                    {fileName || 'Foto Daftar Nilai'}
                  </p>
                  {isScanning ? (
                    <p className="text-xs text-[#134686] dark:text-sky-400 flex items-center gap-1.5 mt-1">
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      Sedang membaca angka nilai dan mencocokkan nama siswa...
                    </p>
                  ) : result ? (
                    <p className="text-xs text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5 mt-1">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      Terbaca {editableRows.length} dari {students.length} siswa
                      {result.detectedColumnHeaders.length > 0
                        ? ` · Kolom foto: ${result.detectedColumnHeaders.join(', ')}`
                        : ''}
                    </p>
                  ) : null}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={isScanning}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 hover:border-[#134686] disabled:opacity-50 rounded cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Ganti Foto
                </button>
              </div>
            </div>
          )}

          {/* Scanning Progress State */}
          {isScanning && (
            <div className="py-10 text-center space-y-2.5">
              <Loader2 className="w-8 h-8 text-[#134686] dark:text-sky-400 animate-spin mx-auto" />
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Memindai tabel nilai pada foto...
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Mohon tunggu beberapa detik sementara sistem mencocokkan setiap baris siswa dan kolom
                TP.
              </p>
            </div>
          )}

          {/* Error Banner */}
          {errorMsg && (
            <div className="p-3 rounded border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* AI Notes + Mapping Options */}
          {!isScanning && result && editableRows.length > 0 && (
            <>
              <div className="p-3 rounded border border-slate-200 dark:border-slate-700 bg-blue-50/50 dark:bg-blue-950/20 flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs">
                <div className="space-y-1">
                  <p className="font-semibold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-[#134686] dark:text-sky-400" />
                    Periksa Hasil Baca Sebelum Diterapkan
                  </p>
                  {result.notes && (
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                      {result.notes}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-3 shrink-0">
                  {result.isSingleColumnSheet && daftarTP.length > 1 && (
                    <div className="flex items-center gap-1.5">
                      <label
                        htmlFor="photo-single-col-target"
                        className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap"
                      >
                        Isikan ke:
                      </label>
                      <select
                        id="photo-single-col-target"
                        value={singleColumnTarget}
                        onChange={(e) => handleSingleColumnTargetChange(e.target.value)}
                        className="px-2 py-1 text-xs border border-slate-300 dark:border-slate-600 rounded bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                      >
                        <option value="AUTO">Kolom pertama ({daftarTP[0]?.kode})</option>
                        <option value="ALL_TP">Semua kolom TP ({daftarTP.length} kolom)</option>
                        {daftarTP.map((tp) => (
                          <option key={tp.id} value={tp.id}>
                            Khusus {tp.kode}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={onlyFillEmpty}
                      onChange={(e) => setOnlyFillEmpty(e.target.checked)}
                      className="rounded border-slate-300"
                    />
                    <span>Hanya isi sel yang masih kosong</span>
                  </label>
                </div>
              </div>

              {/* Editable Preview Table */}
              <div className="border border-slate-200 dark:border-slate-700 rounded overflow-hidden">
                <div className="overflow-x-auto max-h-[340px]">
                  <table className="w-full text-left text-xs">
                    <thead className="sticky top-0 z-10 bg-slate-100 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200">
                      <tr>
                        <th className="py-2.5 px-3 w-9 text-center">
                          <input
                            type="checkbox"
                            checked={allChecked}
                            onChange={(e) => handleToggleAll(e.target.checked)}
                            aria-label="Pilih semua siswa"
                          />
                        </th>
                        <th className="py-2.5 px-3 min-w-[190px] font-semibold">
                          Siswa Kelas (Terbaca di Foto)
                        </th>
                        <th className="py-2.5 px-2 w-20 text-center font-semibold">Akurasi</th>
                        {daftarTP.map((tp) => (
                          <th
                            key={tp.id}
                            className="py-2.5 px-2 w-20 text-center font-mono font-semibold"
                          >
                            {tp.kode}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                      {editableRows.map((row) => {
                        const stu = studentById.get(row.studentId);
                        return (
                          <tr
                            key={row.studentId}
                            className={
                              row.selected
                                ? 'bg-white dark:bg-[#1e293b]'
                                : 'bg-slate-50/70 dark:bg-slate-900/40 opacity-55'
                            }
                          >
                            <td className="py-2 px-3 text-center">
                              <input
                                type="checkbox"
                                checked={row.selected}
                                onChange={() => handleToggleRow(row.studentId)}
                                aria-label={`Pilih ${stu?.nama ?? row.detectedName}`}
                              />
                            </td>
                            <td className="py-2 px-3">
                              <p className="font-semibold text-slate-900 dark:text-slate-100">
                                {stu?.nama ?? row.studentId}
                              </p>
                              {row.detectedName &&
                                row.detectedName.toLowerCase() !==
                                  (stu?.nama ?? '').toLowerCase() && (
                                  <p className="text-[10px] text-slate-500 dark:text-slate-400">
                                    Di foto: &ldquo;{row.detectedName}&rdquo;
                                  </p>
                                )}
                            </td>
                            <td className="py-2 px-2 text-center">
                              <span
                                className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                                  row.confidence === 'high'
                                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                                    : row.confidence === 'medium'
                                    ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                                    : 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                                }`}
                              >
                                {row.confidence === 'high'
                                  ? 'Tinggi'
                                  : row.confidence === 'medium'
                                  ? 'Sedang'
                                  : 'Cek Lagi'}
                              </span>
                            </td>
                            {daftarTP.map((tp) => {
                              const val = row.scores[tp.id];
                              const hasVal = typeof val === 'number' && !Number.isNaN(val);
                              return (
                                <td key={tp.id} className="py-1.5 px-1.5 text-center">
                                  <input
                                    type="number"
                                    min={0}
                                    max={100}
                                    disabled={!row.selected}
                                    placeholder="—"
                                    value={hasVal ? val : ''}
                                    onChange={(e) =>
                                      handleScoreEdit(row.studentId, tp.id, e.target.value)
                                    }
                                    className={`w-16 px-1.5 py-1 text-center font-mono tabular-nums text-xs border rounded focus:outline-none focus:border-[#134686] ${
                                      hasVal
                                        ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-700 text-slate-900 dark:text-slate-100 font-semibold'
                                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-400'
                                    }`}
                                  />
                                </td>
                              );
                            })}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Unmatched Rows Notice */}
              {result.unmatchedRows.length > 0 && (
                <div className="p-3 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/40 text-[11px] text-slate-600 dark:text-slate-300">
                  <p className="font-semibold text-slate-800 dark:text-slate-100 mb-1">
                    {result.unmatchedRows.length} baris di foto tidak cocok dengan daftar siswa
                    kelas ini:
                  </p>
                  <p className="leading-relaxed">
                    {result.unmatchedRows
                      .map(
                        (u) =>
                          `${u.detectedName}${u.rawScores.length > 0 ? ` (${u.rawScores.join(', ')})` : ''}`
                      )
                      .join(' · ')}
                  </p>
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            Nilai yang diterapkan tetap berstatus draft sampai Anda menekan{' '}
            <strong>Simpan Draft</strong> atau <strong>Kirim ke Wali Kelas</strong>.
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isScanning}
              onClick={handleClose}
              className="px-3.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-50 rounded cursor-pointer"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={isScanning || selectedRows.length === 0}
              onClick={handleApply}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold text-white bg-[#19b86b] hover:bg-[#159e5c] disabled:bg-slate-400 dark:disabled:bg-slate-700 disabled:cursor-not-allowed rounded transition-colors cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              Terapkan ke Tabel ({selectedRows.length} Siswa)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
