import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import jsQR from 'jsqr';
import {
  Camera,
  CameraOff,
  CheckCircle2,
  AlertTriangle,
  Volume2,
  VolumeX,
  LogIn,
  LogOut,
  Keyboard,
  Lock,
  Send,
  CalendarDays,
  QrCode,
} from 'lucide-react';
import { ERaporStore } from '../../store/useERaporStore';
import { QrScanMode } from '../../types/erapor';
import { RombelFilterBar } from '../common/RombelFilterBar';
import {
  formatDurationLabel,
  getQrStatusMeta,
  getTodayLocalISO,
  parseStudentFromQrText,
  playScanBeep,
  resolveQrStudentStatus,
} from '../../utils/qrAttendanceUtils';
import { formatTanggalIndonesia } from '../../utils/raporUtils';

interface ScanQrAbsensiPanelProps {
  store: ERaporStore;
  onNavigate?: (tabId: string) => void;
}

interface LastScanFeedback {
  type: 'success' | 'warning' | 'error';
  studentName: string;
  nisn: string;
  mode: QrScanMode;
  statusLabel: string;
  message: string;
  timestamp: string;
}

export function ScanQrAbsensiPanel({ store, onNavigate }: ScanQrAbsensiPanelProps) {
  const {
    state,
    currentUser,
    recordQrScan,
    setQrManualStudentStatus,
    finalizeQrSessionToRapor,
  } = store;

  // Determine available classes and subjects based on role
  const teacherPlottings = useMemo(() => {
    if (!currentUser) return [];
    if (currentUser.role === 'GURU') {
      return state.plottings.filter((p) => p.teacherId === currentUser.id);
    }
    return state.plottings;
  }, [state.plottings, currentUser]);

  const defaultClassId = useMemo(() => {
    if (currentUser?.waliKelasId && state.classes.some((c) => c.id === currentUser.waliKelasId)) {
      return currentUser.waliKelasId;
    }
    if (teacherPlottings.length > 0) {
      return teacherPlottings[0].classId;
    }
    return state.classes[0]?.id ?? '';
  }, [currentUser, state.classes, teacherPlottings]);

  const [tingkatFilter, setTingkatFilter] = useState<string>('ALL');
  const [kelompokFilter, setKelompokFilter] = useState<string>('ALL');
  const [selectedClassId, setSelectedClassId] = useState<string>(defaultClassId);

  useEffect(() => {
    if (!state.classes.some((c) => c.id === selectedClassId)) {
      setSelectedClassId(defaultClassId);
    }
  }, [state.classes, selectedClassId, defaultClassId]);

  const [selectedDate, setSelectedDate] = useState<string>(() => getTodayLocalISO());
  const [scanMode, setScanMode] = useState<QrScanMode>('CHECK_IN');
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);

  const activeClass = state.classes.find((c) => c.id === selectedClassId);
  const isLocked = activeClass?.isLockedByAdmin ?? false;

  // Subjects available for the chosen class
  const availableSubjects = useMemo(() => {
    const plottedIds = new Set(
      teacherPlottings
        .filter((p) => p.classId === selectedClassId)
        .map((p) => p.subjectId)
    );
    const plotted = state.subjects.filter((s) => plottedIds.has(s.id));
    if (plotted.length > 0) return plotted;

    if (activeClass?.curriculumSubjectIds?.length) {
      const curSet = new Set(activeClass.curriculumSubjectIds);
      const matched = state.subjects.filter((s) => curSet.has(s.id));
      if (matched.length > 0) return matched;
    }

    const byJenjang = activeClass
      ? state.subjects.filter((s) => s.jenjang.includes(activeClass.jenjang))
      : state.subjects;
    return byJenjang.length > 0 ? byJenjang : state.subjects;
  }, [teacherPlottings, selectedClassId, state.subjects, activeClass]);

  const [selectedSubjectId, setSelectedSubjectId] = useState<string>(
    availableSubjects[0]?.id ?? ''
  );

  // Sync subject selection when class changes
  useEffect(() => {
    if (
      availableSubjects.length > 0 &&
      !availableSubjects.some((s) => s.id === selectedSubjectId)
    ) {
      setSelectedSubjectId(availableSubjects[0].id);
    }
  }, [availableSubjects, selectedSubjectId]);

  const classStudents = useMemo(
    () => state.students.filter((s) => s.classId === selectedClassId),
    [state.students, selectedClassId]
  );

  const activeSessionId = `qr-${selectedClassId}-${selectedSubjectId}-${selectedDate}`;
  const activeSession = useMemo(
    () => state.qrAttendanceSessions.find((s) => s.id === activeSessionId),
    [state.qrAttendanceSessions, activeSessionId]
  );

  // Quick manual/NISN scan input & feedback
  const [manualInput, setManualInput] = useState<string>('');
  const [lastFeedback, setLastFeedback] = useState<LastScanFeedback | null>(null);

  // Live Camera State
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastDecodedRef = useRef<{ code: string; at: number }>({ code: '', at: 0 });

  const [cameraActive, setCameraActive] = useState<boolean>(false);
  const [cameraError, setCameraError] = useState<string | null>(null);

  const processScannedText = useCallback(
    (rawText: string) => {
      if (!selectedClassId || !selectedSubjectId) return;
      const matched = parseStudentFromQrText(rawText, state.students);
      if (!matched) {
        if (soundEnabled) playScanBeep('error');
        setLastFeedback({
          type: 'error',
          studentName: 'QR Tidak Dikenal',
          nisn: rawText.slice(0, 24),
          mode: scanMode,
          statusLabel: 'Tidak Valid',
          message: `Kode "${rawText.slice(0, 32)}" tidak cocok dengan NISN atau kartu QR siswa manapun.`,
          timestamp: new Date().toTimeString().slice(0, 8),
        });
        return;
      }

      if (matched.classId !== selectedClassId) {
        const studentClass = state.classes.find((c) => c.id === matched.classId);
        if (soundEnabled) playScanBeep('warning');
        setLastFeedback({
          type: 'warning',
          studentName: matched.nama,
          nisn: matched.nisn,
          mode: scanMode,
          statusLabel: 'Salah Rombel',
          message: `${matched.nama} terdaftar di Kelas ${studentClass?.nama ?? '-'}, bukan di Kelas ${activeClass?.nama ?? '-'}.`,
          timestamp: new Date().toTimeString().slice(0, 8),
        });
        return;
      }

      const res = recordQrScan(
        selectedClassId,
        selectedSubjectId,
        selectedDate,
        matched.id,
        scanMode
      );

      if (res.ok) {
        if (soundEnabled) playScanBeep('success');
        setLastFeedback({
          type: 'success',
          studentName: matched.nama,
          nisn: matched.nisn,
          mode: scanMode,
          statusLabel: res.statusLabel,
          message: res.message,
          timestamp: res.timestamp,
        });
      } else {
        if (soundEnabled) playScanBeep('error');
        setLastFeedback({
          type: 'error',
          studentName: matched.nama,
          nisn: matched.nisn,
          mode: scanMode,
          statusLabel: res.statusLabel,
          message: res.message,
          timestamp: new Date().toTimeString().slice(0, 8),
        });
      }
    },
    [
      selectedClassId,
      selectedSubjectId,
      selectedDate,
      scanMode,
      soundEnabled,
      state.students,
      state.classes,
      activeClass?.nama,
      recordQrScan,
    ]
  );

  // Keep latest callback ref for requestAnimationFrame camera loop
  const processScannedRef = useRef(processScannedText);
  useEffect(() => {
    processScannedRef.current = processScannedText;
  }, [processScannedText]);

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }, []);

  const startCamera = useCallback(async () => {
    setCameraError(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError(
        'Browser atau perangkat ini tidak mendukung akses kamera langsung. Gunakan Input NISN atau Simulasi Scan Cepat di sebelah kanan.'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);

      // Wait a tick for video element to mount
      window.setTimeout(() => {
        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;
        video.setAttribute('playsinline', 'true');
        video.play().catch(() => {});

        let lastFrameAt = 0;
        const tick = (nowMs: number) => {
          if (!streamRef.current) return;
          if (nowMs - lastFrameAt >= 120) {
            lastFrameAt = nowMs;
            const canvas = canvasRef.current;
            if (video.readyState === video.HAVE_ENOUGH_DATA && canvas) {
              const w = video.videoWidth;
              const h = video.videoHeight;
              if (w > 0 && h > 0) {
                canvas.width = w;
                canvas.height = h;
                const ctx = canvas.getContext('2d', { willReadFrequently: true });
                if (ctx) {
                  ctx.drawImage(video, 0, 0, w, h);
                  const imgData = ctx.getImageData(0, 0, w, h);
                  const decoded = jsQR(imgData.data, imgData.width, imgData.height, {
                    inversionAttempts: 'dontInvert',
                  });
                  if (decoded && decoded.data) {
                    const prev = lastDecodedRef.current;
                    if (decoded.data !== prev.code || nowMs - prev.at > 2500) {
                      lastDecodedRef.current = { code: decoded.data, at: nowMs };
                      processScannedRef.current(decoded.data);
                    }
                  }
                }
              }
            }
          }
          rafRef.current = requestAnimationFrame(tick);
        };
        rafRef.current = requestAnimationFrame(tick);
      }, 60);
    } catch {
      setCameraError(
        'Izin kamera ditolak atau kamera tidak ditemukan. Anda tetap dapat menggunakan Simulasi Scan Cepat atau mengetik NISN / scanner barcode USB.'
      );
      setCameraActive(false);
    }
  }, []);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualInput.trim()) return;
    processScannedText(manualInput);
    setManualInput('');
  };

  // Session KPI counts
  const sessionStats = useMemo(() => {
    let hadirPenuh = 0;
    let tidakCheckOut = 0;
    let sakitIzin = 0;
    let alpa = 0;
    let belumScan = 0;

    for (const stu of classStudents) {
      const st = resolveQrStudentStatus(activeSession?.records[stu.id]);
      if (st === 'HADIR_PENUH') hadirPenuh++;
      else if (st === 'TIDAK_CHECKOUT') tidakCheckOut++;
      else if (st === 'SAKIT' || st === 'IZIN') sakitIzin++;
      else if (st === 'ALPA') alpa++;
      else belumScan++;
    }

    return { hadirPenuh, tidakCheckOut, sakitIzin, alpa, belumScan };
  }, [classStudents, activeSession]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#0d47a1] dark:text-blue-400">
            Absensi Digital QR Code · Check-In Awal & Check-Out Akhir Jam Pelajaran
          </p>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100 tracking-tight mt-1">
            Scan QR Absensi Kelas
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Pindai Kartu QR siswa di awal dan akhir jam pelajaran. Siswa dengan Check-In dan Check-Out lengkap otomatis tercatat Hadir Penuh (H), sedangkan tanpa Check-Out ditandai Bolos / Tidak Check-Out.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSoundEnabled((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-[#1e293b] hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-md whitespace-nowrap shrink-0 cursor-pointer"
          >
            {soundEnabled ? (
              <>
                <Volume2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                Bunyi Beep Aktif
              </>
            ) : (
              <>
                <VolumeX className="w-3.5 h-3.5 text-slate-400" />
                Bunyi Beep Mati
              </>
            )}
          </button>

          {onNavigate && currentUser?.role !== 'GURU' && (
            <button
              type="button"
              onClick={() => onNavigate('kartu-qr')}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-[#1e293b] hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-md whitespace-nowrap shrink-0 cursor-pointer"
            >
              <QrCode className="w-3.5 h-3.5 text-[#0d47a1] dark:text-blue-400" />
              Cetak Kartu QR
            </button>
          )}

          <button
            type="button"
            disabled={isLocked || classStudents.length === 0 || !selectedSubjectId}
            onClick={() =>
              finalizeQrSessionToRapor(selectedClassId, selectedSubjectId, selectedDate)
            }
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0d47a1] hover:bg-[#09367c] disabled:opacity-50 rounded-md whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            <Send className="w-3.5 h-3.5" />
            Finalisasi & Sinkronkan ke Rapor
          </button>
        </div>
      </div>

      {/* Session Configuration Bar */}
      <section className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg p-4 space-y-4">
        <RombelFilterBar
          classes={state.classes}
          tingkatFilter={tingkatFilter}
          kelompokFilter={kelompokFilter}
          selectedClassId={selectedClassId}
          onTingkatChange={setTingkatFilter}
          onKelompokChange={setKelompokFilter}
          onClassChange={setSelectedClassId}
          compact
        />

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-3 border-t border-slate-100 dark:border-slate-700/70">
          <div>
            <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
              Mata Pelajaran
            </label>
            <select
              value={selectedSubjectId}
              onChange={(e) => setSelectedSubjectId(e.target.value)}
              className="w-full px-3 py-2 text-xs font-semibold border border-slate-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0d47a1]"
            >
              {availableSubjects.map((subj) => (
                <option key={subj.id} value={subj.id}>
                  {subj.kode} — {subj.nama}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
              Tanggal Sesi Pelajaran
            </label>
            <div className="relative">
              <CalendarDays className="w-4 h-4 text-slate-400 pointer-events-none absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => {
                  if (e.target.value) setSelectedDate(e.target.value);
                }}
                className="w-full pl-9 pr-3 py-2 text-xs font-semibold font-mono tabular-nums border border-slate-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0d47a1]"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
              Mode Sesi Pemindaian
            </label>
            <div className="grid grid-cols-2 gap-1.5 bg-slate-100 dark:bg-slate-800 p-1 rounded-md border border-slate-200 dark:border-slate-700">
              <button
                type="button"
                onClick={() => setScanMode('CHECK_IN')}
                className={`inline-flex items-center justify-center gap-1.5 py-1.5 px-2 text-xs font-semibold rounded transition-colors whitespace-nowrap cursor-pointer ${
                  scanMode === 'CHECK_IN'
                    ? 'bg-[#0d47a1] text-white'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700'
                }`}
              >
                <LogIn className="w-3.5 h-3.5" />
                Sesi 1: Check-In
              </button>
              <button
                type="button"
                onClick={() => setScanMode('CHECK_OUT')}
                className={`inline-flex items-center justify-center gap-1.5 py-1.5 px-2 text-xs font-semibold rounded transition-colors whitespace-nowrap cursor-pointer ${
                  scanMode === 'CHECK_OUT'
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700'
                }`}
              >
                <LogOut className="w-3.5 h-3.5" />
                Sesi 2: Check-Out
              </button>
            </div>
          </div>
        </div>
      </section>

      {isLocked && (
        <div className="bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/70 rounded-lg px-4 py-3 flex items-center gap-2 text-xs text-red-800 dark:text-red-300">
          <Lock className="w-4 h-4 shrink-0" />
          Rombel ini sedang dikunci oleh Admin Sekolah. Pemindaian QR dinonaktifkan sementara.
        </div>
      )}

      {/* Green / Warning / Error Scan Feedback Banner */}
      {lastFeedback && (
        <div
          className={`rounded-lg border px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 transition-colors ${
            lastFeedback.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-300 dark:border-emerald-700 text-emerald-900 dark:text-emerald-200'
              : lastFeedback.type === 'warning'
              ? 'bg-amber-50 dark:bg-amber-950/50 border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200'
              : 'bg-red-50 dark:bg-red-950/50 border-red-300 dark:border-red-700 text-red-900 dark:text-red-200'
          }`}
        >
          <div className="flex items-start gap-2.5">
            {lastFeedback.type === 'success' ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            )}
            <div>
              <p className="text-xs font-bold">
                {lastFeedback.type === 'success' ? 'Scan QR Berhasil' : lastFeedback.statusLabel}{' '}
                — {lastFeedback.studentName}
              </p>
              <p className="text-xs opacity-90 mt-0.5">{lastFeedback.message}</p>
            </div>
          </div>
          <div className="text-right font-mono tabular-nums text-xs font-semibold shrink-0">
            <p>{lastFeedback.timestamp}</p>
            <p className="text-[11px] opacity-80">{lastFeedback.statusLabel}</p>
          </div>
        </div>
      )}

      {/* 2-Column Scanner Split: Live Camera (Left) + Fast Input & Simulation (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Live Camera Scanner */}
        <section className="lg:col-span-5 bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg p-4 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Pemindai Kamera Live
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Mode aktif:{' '}
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  {scanMode === 'CHECK_IN'
                    ? 'Sesi 1 · Check-In (Awal Jam)'
                    : 'Sesi 2 · Check-Out (Akhir Jam)'}
                </span>
              </p>
            </div>

            <button
              type="button"
              disabled={isLocked}
              onClick={cameraActive ? stopCamera : startCamera}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap shrink-0 cursor-pointer transition-colors disabled:opacity-50 ${
                cameraActive
                  ? 'bg-red-600 hover:bg-red-700 text-white'
                  : 'bg-[#0d47a1] hover:bg-[#09367c] text-white'
              }`}
            >
              {cameraActive ? (
                <>
                  <CameraOff className="w-3.5 h-3.5" />
                  Matikan Kamera
                </>
              ) : (
                <>
                  <Camera className="w-3.5 h-3.5" />
                  Aktifkan Kamera
                </>
              )}
            </button>
          </div>

          <div className="relative flex-1 min-h-[240px] rounded-md overflow-hidden bg-slate-900 border border-slate-700 flex items-center justify-center">
            {cameraActive ? (
              <>
                <video
                  ref={videoRef}
                  muted
                  playsInline
                  className="w-full h-full object-cover"
                />
                {/* Clean viewfinder reticle */}
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <div className="w-44 h-44 border-2 border-emerald-400/90 rounded-lg shadow-[0_0_0_9999px_rgba(15,23,42,0.45)]" />
                </div>
                <div className="pointer-events-none absolute bottom-2.5 inset-x-3 text-center">
                  <p className="text-[11px] font-medium text-white bg-slate-900/80 px-2.5 py-1 rounded inline-block">
                    Arahkan Kartu QR Siswa ke dalam kotak pemindai
                  </p>
                </div>
              </>
            ) : (
              <div className="p-6 text-center max-w-xs">
                <Camera className="w-9 h-9 text-slate-500 mx-auto mb-2.5" />
                <p className="text-xs font-semibold text-slate-200">
                  Kamera Pemindai Belum Aktif
                </p>
                <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                  Klik <span className="text-white font-medium">Aktifkan Kamera</span> untuk memindai Kartu QR siswa langsung dari webcam laptop atau kamera HP, atau gunakan Simulasi Scan Cepat di samping.
                </p>
                {cameraError && (
                  <p className="text-[11px] text-amber-300 mt-3 bg-amber-950/60 border border-amber-700/60 rounded p-2 text-left">
                    {cameraError}
                  </p>
                )}
              </div>
            )}
            <canvas ref={canvasRef} className="hidden" />
          </div>
        </section>

        {/* Fast Input (NISN / Barcode Scanner USB) + 1-Click Student Simulation */}
        <section className="lg:col-span-7 bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg p-4 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Input NISN / Barcode USB & Simulasi Scan Cepat
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Ketik atau tempel NISN (mendukung alat scanner USB) atau klik langsung nama siswa di bawah untuk menyimulasikan pemindaian{' '}
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  {scanMode === 'CHECK_IN' ? 'Check-In Awal' : 'Check-Out Akhir'}
                </span>
                .
              </p>
            </div>

            <form onSubmit={handleManualSubmit} className="flex gap-2">
              <div className="relative flex-1">
                <Keyboard className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  disabled={isLocked}
                  value={manualInput}
                  onChange={(e) => setManualInput(e.target.value)}
                  placeholder="Ketik NISN / Nama siswa atau pindai via scanner USB lalu tekan Enter..."
                  className="w-full pl-9 pr-3 py-2 text-xs font-mono border border-slate-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0d47a1] disabled:opacity-50"
                />
              </div>
              <button
                type="submit"
                disabled={isLocked || !manualInput.trim()}
                className={`px-4 py-2 text-xs font-semibold text-white rounded-md whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 transition-colors ${
                  scanMode === 'CHECK_IN'
                    ? 'bg-[#0d47a1] hover:bg-[#09367c]'
                    : 'bg-emerald-600 hover:bg-emerald-700'
                }`}
              >
                {scanMode === 'CHECK_IN' ? 'Catat Check-In' : 'Catat Check-Out'}
              </button>
            </form>

            {/* Quick 1-click simulation buttons per student */}
            <div className="pt-2">
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-2">
                Simulasi Scan Cepat — Klik siswa Kelas {activeClass?.nama} untuk{' '}
                {scanMode === 'CHECK_IN' ? 'Check-In' : 'Check-Out'}:
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[175px] overflow-y-auto pr-1">
                {classStudents.map((stu) => {
                  const rec = activeSession?.records[stu.id];
                  const status = resolveQrStudentStatus(rec);
                  const alreadyDoneForMode =
                    (scanMode === 'CHECK_IN' && Boolean(rec?.checkInTime)) ||
                    (scanMode === 'CHECK_OUT' && Boolean(rec?.checkOutTime));

                  return (
                    <button
                      key={stu.id}
                      type="button"
                      disabled={isLocked}
                      onClick={() => processScannedText(stu.nisn)}
                      className={`flex items-center justify-between gap-2 px-3 py-2 text-left rounded-md border text-xs transition-colors cursor-pointer disabled:opacity-50 ${
                        alreadyDoneForMode
                          ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/70 text-slate-800 dark:text-slate-100'
                          : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 hover:border-[#0d47a1] dark:hover:border-blue-400 text-slate-800 dark:text-slate-100'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="font-semibold truncate">{stu.nama}</p>
                        <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                          {stu.nisn}
                        </p>
                      </div>
                      <span
                        className={`text-[11px] font-mono tabular-nums font-semibold shrink-0 ${
                          status === 'HADIR_PENUH'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : status === 'TIDAK_CHECKOUT'
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-[#0d47a1] dark:text-blue-400'
                        }`}
                      >
                        {scanMode === 'CHECK_IN'
                          ? rec?.checkInTime ?? 'Scan In'
                          : rec?.checkOutTime ?? 'Scan Out'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Compact 4-metric Session Counter Strip */}
          <div className="grid grid-cols-4 gap-2 pt-3 border-t border-slate-100 dark:border-slate-700/70">
            <div>
              <p className="text-[11px] text-emerald-700 dark:text-emerald-400 font-medium">
                Hadir Penuh
              </p>
              <p className="text-lg font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                {sessionStats.hadirPenuh}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-amber-700 dark:text-amber-400 font-medium">
                Belum Check-Out
              </p>
              <p className="text-lg font-bold font-mono tabular-nums text-amber-700 dark:text-amber-400">
                {sessionStats.tidakCheckOut}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-blue-700 dark:text-blue-400 font-medium">
                Sakit / Izin
              </p>
              <p className="text-lg font-bold font-mono tabular-nums text-blue-700 dark:text-blue-400">
                {sessionStats.sakitIzin}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                Belum Scan / Alpa
              </p>
              <p className="text-lg font-bold font-mono tabular-nums text-slate-800 dark:text-slate-200">
                {sessionStats.belumScan + sessionStats.alpa}
              </p>
            </div>
          </div>
        </section>
      </div>

      {/* Live Roster Table for Active QR Session */}
      <section className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/50 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Daftar Kehadiran QR — Kelas {activeClass?.nama} ·{' '}
              {formatTanggalIndonesia(selectedDate)}
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              Status otomatis berubah menjadi Hadir Penuh (H) setelah Check-In & Check-Out lengkap, atau Bolos / Tidak Check-Out bila hanya Check-In.
            </p>
          </div>
          {activeSession?.finalizedToRapor && (
            <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
              Tersinkron ke Rekap & Rapor
            </span>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300">
                <th className="py-3 px-3 font-semibold text-center w-10">No</th>
                <th className="py-3 px-3 font-semibold min-w-[190px]">Nama Peserta Didik</th>
                <th className="py-3 px-3 font-semibold text-center w-28">Jam Check-In</th>
                <th className="py-3 px-3 font-semibold text-center w-28">Jam Check-Out</th>
                <th className="py-3 px-3 font-semibold text-center w-28">Durasi</th>
                <th className="py-3 px-3 font-semibold min-w-[180px]">Status Deteksi Otomatis</th>
                <th className="py-3 px-3 font-semibold text-right min-w-[230px]">
                  Tindakan Cepat / Manual (S/I/A)
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
              {classStudents.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="py-10 text-center text-xs text-slate-500 dark:text-slate-400"
                  >
                    Belum ada peserta didik pada rombel yang dipilih. Unggah data siswa melalui menu Impor Dapodik terlebih dahulu.
                  </td>
                </tr>
              ) : (
                classStudents.map((stu, idx) => {
                const rec = activeSession?.records[stu.id];
                const status = resolveQrStudentStatus(rec);
                const meta = getQrStatusMeta(status);

                return (
                  <tr
                    key={stu.id}
                    className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40"
                  >
                    <td className="py-3 px-3 text-center font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      {idx + 1}
                    </td>
                    <td className="py-3 px-3">
                      <p className="font-semibold text-slate-900 dark:text-slate-100">
                        {stu.nama}
                      </p>
                      <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                        NISN {stu.nisn}
                      </p>
                    </td>
                    <td className="py-3 px-3 text-center font-mono tabular-nums text-slate-800 dark:text-slate-200">
                      {rec?.checkInTime ?? '-'}
                    </td>
                    <td className="py-3 px-3 text-center font-mono tabular-nums text-slate-800 dark:text-slate-200">
                      {rec?.checkOutTime ?? '-'}
                    </td>
                    <td className="py-3 px-3 text-center font-mono tabular-nums text-slate-600 dark:text-slate-400">
                      {formatDurationLabel(rec?.durationMinutes)}
                    </td>
                    <td className="py-3 px-3">
                      <p className={`font-semibold ${meta.textClass}`}>{meta.label}</p>
                      {rec?.catatan && (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          {rec.catatan}
                        </p>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          disabled={isLocked}
                          onClick={() => processScannedText(stu.nisn)}
                          className="px-2 py-1 text-[11px] font-semibold text-[#0d47a1] dark:text-blue-400 bg-blue-50 dark:bg-blue-950/40 hover:bg-blue-100 dark:hover:bg-blue-900/50 border border-blue-200 dark:border-blue-800 rounded whitespace-nowrap cursor-pointer disabled:opacity-50"
                        >
                          {scanMode === 'CHECK_IN' ? 'In' : 'Out'}
                        </button>
                        {(['S', 'I', 'A'] as const).map((stCode) => {
                          const activeManual = rec?.manualStatus === stCode;
                          return (
                            <button
                              key={stCode}
                              type="button"
                              disabled={isLocked}
                              onClick={() =>
                                setQrManualStudentStatus(
                                  selectedClassId,
                                  selectedSubjectId,
                                  selectedDate,
                                  stu.id,
                                  activeManual ? 'CLEAR' : stCode
                                )
                              }
                              className={`px-2 py-1 text-[11px] font-semibold rounded border whitespace-nowrap cursor-pointer disabled:opacity-50 ${
                                activeManual
                                  ? stCode === 'S'
                                    ? 'bg-amber-600 text-white border-amber-600'
                                    : stCode === 'I'
                                    ? 'bg-blue-600 text-white border-blue-600'
                                    : 'bg-red-600 text-white border-red-600'
                                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-300 dark:border-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800'
                              }`}
                              title={
                                stCode === 'S'
                                  ? 'Tandai Sakit (S)'
                                  : stCode === 'I'
                                  ? 'Tandai Izin (I)'
                                  : 'Tandai Alpa (A)'
                              }
                            >
                              {stCode}
                            </button>
                          );
                        })}
                      </div>
                    </td>
                  </tr>
                );
              })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
