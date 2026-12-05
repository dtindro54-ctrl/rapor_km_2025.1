import {
  QrSessionStatus,
  QrStudentScanRecord,
  Student,
} from '../types/erapor';
import { safeJsonParse } from './securityUtils';

export interface StudentQrPayload {
  app: 'ERAPOR-QR';
  id: string;
  nisn: string;
  nama: string;
  kelas: string;
}

export function buildStudentQrPayload(student: Student, className: string): string {
  const payload: StudentQrPayload = {
    app: 'ERAPOR-QR',
    id: student.id,
    nisn: student.nisn,
    nama: student.nama,
    kelas: className,
  };
  return JSON.stringify(payload);
}

export function parseStudentFromQrText(
  rawText: string,
  students: Student[]
): Student | null {
  const trimmed = rawText.trim();
  if (!trimmed || trimmed.length > 1024) return null;

  // 1. Try JSON payload from generated e-Rapor QR cards
  if (trimmed.startsWith('{')) {
    try {
      const parsed = safeJsonParse<Partial<StudentQrPayload>>(trimmed);
      if (parsed && typeof parsed.id === 'string' && parsed.id) {
        const byId = students.find((s) => s.id === parsed.id);
        if (byId) return byId;
      }
      if (parsed.nisn) {
        const byNisn = students.find((s) => s.nisn === String(parsed.nisn).trim());
        if (byNisn) return byNisn;
      }
    } catch {
      // Fallback to plain text search
    }
  }

  // 2. Match exact NISN, NIS, or Student ID
  const lower = trimmed.toLowerCase();
  const exact = students.find(
    (s) =>
      s.nisn.toLowerCase() === lower ||
      s.nis.toLowerCase() === lower ||
      s.id.toLowerCase() === lower ||
      s.nama.toLowerCase() === lower
  );
  if (exact) return exact;

  // 3. Partial unique match on NISN or Nama for rapid keyboard lookup
  const partial = students.filter(
    (s) =>
      s.nisn.includes(trimmed) ||
      s.nama.toLowerCase().includes(lower)
  );
  if (partial.length === 1) return partial[0];

  return null;
}

export function getCurrentLocalTimeHMS(): string {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const ss = String(now.getSeconds()).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

export function getTodayLocalISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseHMSToSeconds(hms?: string): number | null {
  if (!hms) return null;
  const parts = hms.split(':').map((n) => Number(n));
  if (parts.length < 2 || parts.some((n) => Number.isNaN(n))) return null;
  const [h, m, s = 0] = parts;
  return h * 3600 + m * 60 + s;
}

export function computeDurationMinutes(
  checkInTime?: string,
  checkOutTime?: string
): number | undefined {
  const startSec = parseHMSToSeconds(checkInTime);
  const endSec = parseHMSToSeconds(checkOutTime);
  if (startSec === null || endSec === null) return undefined;
  const diffSec = Math.max(0, endSec - startSec);
  return Math.max(1, Math.round(diffSec / 60));
}

export function formatDurationLabel(minutes?: number): string {
  if (minutes === undefined || minutes === null || Number.isNaN(minutes)) {
    return '-';
  }
  if (minutes < 60) {
    return `${minutes} mnt`;
  }
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m > 0 ? `${h} jam ${m} mnt` : `${h} jam`;
}

export function resolveQrStudentStatus(
  record?: QrStudentScanRecord
): QrSessionStatus {
  if (!record) return 'BELUM_SCAN';
  if (record.manualStatus === 'S') return 'SAKIT';
  if (record.manualStatus === 'I') return 'IZIN';
  if (record.manualStatus === 'A') return 'ALPA';
  if (record.checkInTime && record.checkOutTime) return 'HADIR_PENUH';
  if (record.checkInTime && !record.checkOutTime) return 'TIDAK_CHECKOUT';
  return 'BELUM_SCAN';
}

export function getQrStatusMeta(status: QrSessionStatus): {
  label: string;
  shortCode: string;
  textClass: string;
  surfaceClass: string;
} {
  switch (status) {
    case 'HADIR_PENUH':
      return {
        label: 'Hadir Penuh (H)',
        shortCode: 'H',
        textClass: 'text-emerald-700 dark:text-emerald-400',
        surfaceClass:
          'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800/70 text-emerald-800 dark:text-emerald-300',
      };
    case 'TIDAK_CHECKOUT':
      return {
        label: 'Bolos / Tidak Check-Out',
        shortCode: 'A*',
        textClass: 'text-amber-700 dark:text-amber-400',
        surfaceClass:
          'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800/70 text-amber-800 dark:text-amber-300',
      };
    case 'SAKIT':
      return {
        label: 'Sakit (S)',
        shortCode: 'S',
        textClass: 'text-amber-700 dark:text-amber-400',
        surfaceClass:
          'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800/70 text-amber-800 dark:text-amber-300',
      };
    case 'IZIN':
      return {
        label: 'Izin (I)',
        shortCode: 'I',
        textClass: 'text-blue-700 dark:text-blue-400',
        surfaceClass:
          'bg-blue-50 dark:bg-blue-950/40 border-blue-200 dark:border-blue-800/70 text-blue-800 dark:text-blue-300',
      };
    case 'ALPA':
      return {
        label: 'Alpa (A)',
        shortCode: 'A',
        textClass: 'text-red-700 dark:text-red-400',
        surfaceClass:
          'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-800/70 text-red-800 dark:text-red-300',
      };
    default:
      return {
        label: 'Belum Scan',
        shortCode: '-',
        textClass: 'text-slate-500 dark:text-slate-400',
        surfaceClass:
          'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300',
      };
  }
}

export function playScanBeep(kind: 'success' | 'warning' | 'error' = 'success'): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    if (kind === 'success') {
      // Crisp dual-tone ascending scanner beep
      const osc1 = ctx.createOscillator();
      const gain1 = ctx.createGain();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(1046.5, now); // C6
      osc1.frequency.setValueAtTime(1318.5, now + 0.075); // E6
      gain1.gain.setValueAtTime(0.18, now);
      gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc1.connect(gain1);
      gain1.connect(ctx.destination);
      osc1.start(now);
      osc1.stop(now + 0.23);
      osc1.onended = () => {
        ctx.close().catch(() => {});
      };
    } else if (kind === 'warning') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(620, now);
      osc.frequency.setValueAtTime(480, now + 0.1);
      gain.gain.setValueAtTime(0.15, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.26);
      osc.onended = () => {
        ctx.close().catch(() => {});
      };
    } else {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(280, now);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.29);
      osc.onended = () => {
        ctx.close().catch(() => {});
      };
    }
  } catch {
    // Ignore Web Audio restrictions when autoplay policy blocks audio
  }
}
