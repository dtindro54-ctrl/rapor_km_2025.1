import { computeSha256Hex } from './securityUtils';

export const LICENSE_BRANDING = Object.freeze({
  DEVELOPER_NAME: 'Tim IT SMA PELITA BANGSA',
  COPYRIGHT_TEXT:
    '© 2026 Dikembangkan oleh Tim IT SMA PELITA BANGSA. Hak Cipta Dilindungi Undang-Undang.',
  PACKAGE_NAME: 'Lisensi Resmi Sekolah 1 Tahun (365 Hari)',
  PACKAGE_PRICE: 150000,
  PACKAGE_PRICE_FORMATTED: 'Rp 150.000',
  PACKAGE_DURATION_DAYS: 365,
  DANA_NUMBER: '082282328532',
  DANA_HOLDER: 'Tim IT SMA PELITA BANGSA',
  WHATSAPP_DISPLAY: '082282328532',
  WHATSAPP_INTL: '6282282328532',
  DEFAULT_DEMO_NPSN: '20219384',
  DEFAULT_DEMO_SCHOOL_NAME: 'SMP NEGERI 5 NUSANTARA BANDUNG',
});

export type LicenseStatus = 'DEMO' | 'PENDING_VERIFICATION' | 'ACTIVE' | 'EXPIRED';

export interface PaymentConfirmationSubmission {
  namaSekolah: string;
  npsn: string;
  namaPengirimDana: string;
  noWaSekolah: string;
  buktiTransferDataUrl?: string;
  submittedAt: string;
}

export interface SchoolLicenseRecord {
  npsn: string;
  namaSekolah: string;
  status: LicenseStatus;
  registeredAt: string;
  activatedAt?: string;
  expiresAt?: string;
  activatedBy?: string;
  lastSubmission?: PaymentConfirmationSubmission;
}

export interface LicenseRegistryState {
  schools: Record<string, SchoolLicenseRecord>;
  superAdminPinHash?: string;
  updatedAt: string;
}

const SUPER_ADMIN_SALT = 'ERAPOR_PELITA_BANGSA_SUPERADMIN_V1';

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export async function hashSuperAdminPin(pin: string): Promise<string> {
  return computeSha256Hex(`${SUPER_ADMIN_SALT}::${pin.trim()}`);
}

export async function verifySuperAdminPin(
  pinInput: string,
  customHash?: string
): Promise<boolean> {
  const normalizedPin = pinInput.trim();
  const normalizedHash = customHash?.trim();
  if (!normalizedPin || !normalizedHash) return false;
  const inputHash = await hashSuperAdminPin(normalizedPin);
  return constantTimeEqual(inputHash, normalizedHash);
}

export function normalizeNpsnKey(npsn: string): string {
  const cleaned = (npsn || '').trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32);
  return cleaned.length >= 4 ? cleaned : LICENSE_BRANDING.DEFAULT_DEMO_NPSN;
}

export function compressProofImageDataUrl(
  rawDataUrl: string,
  maxDimension = 960,
  maxChars = 480_000
): Promise<string> {
  return new Promise((resolve) => {
    if (!rawDataUrl || rawDataUrl.length <= maxChars) {
      resolve(rawDataUrl);
      return;
    }
    const img = new Image();
    img.onload = () => {
      try {
        const scale = Math.min(1, maxDimension / Math.max(img.width || 1, img.height || 1));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(rawDataUrl.slice(0, maxChars));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        for (const quality of [0.78, 0.62, 0.48, 0.35]) {
          const compressed = canvas.toDataURL('image/jpeg', quality);
          if (compressed.length <= maxChars) {
            resolve(compressed);
            return;
          }
        }
        resolve(canvas.toDataURL('image/jpeg', 0.25));
      } catch {
        resolve(rawDataUrl);
      }
    };
    img.onerror = () => resolve(rawDataUrl);
    img.src = rawDataUrl;
  });
}

export function buildWhatsAppConfirmationUrl(params: {
  namaSekolah: string;
  npsn: string;
  namaPengirimDana: string;
}): string {
  const school = encodeURIComponent(params.namaSekolah.trim() || '-');
  const npsn = encodeURIComponent(params.npsn.trim() || '-');
  const sender = encodeURIComponent(params.namaPengirimDana.trim() || '-');

  const text =
    `Halo%20Admin%20Tim%20IT%20SMA%20PELITA%20BANGSA%2C%20saya%20ingin%20konfirmasi%20pembayaran%20Langganan%201%20Tahun%20(Rp%20150.000)%20Aplikasi%20e-Rapor%20Kurikulum%20Merdeka.%0A%0A` +
    `Nama%20Sekolah%3A%20${school}%0A` +
    `NPSN%3A%20${npsn}%0A` +
    `Nama%20Pengirim%20DANA%3A%20${sender}%0A` +
    `Mohon%20segera%20diaktifkan.%20Terima%20kasih.`;

  return `https://wa.me/${LICENSE_BRANDING.WHATSAPP_INTL}?text=${text}`;
}

export function computeRemainingDays(expiresAt?: string): number {
  if (!expiresAt) return 0;
  const diffMs = new Date(expiresAt).getTime() - Date.now();
  if (Number.isNaN(diffMs) || diffMs <= 0) return 0;
  return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
}

export function resolveEffectiveLicenseStatus(
  record?: SchoolLicenseRecord
): LicenseStatus {
  if (!record) return 'DEMO';
  if (record.status === 'ACTIVE') {
    if (record.expiresAt && new Date(record.expiresAt).getTime() < Date.now()) {
      return 'EXPIRED';
    }
    return 'ACTIVE';
  }
  return record.status;
}

const LICENSE_SESSION_CACHE_PREFIX = 'erapor_license_cache_v1::';
const LICENSE_SESSION_CACHE_TTL_MS = 60 * 60 * 1000; // 60 menit (hemat kuota baca Firestore)

export function readCachedLicense(npsnKey: string): SchoolLicenseRecord | null | undefined {
  try {
    const raw = sessionStorage.getItem(`${LICENSE_SESSION_CACHE_PREFIX}${npsnKey}`);
    if (!raw) return undefined;
    const parsed = JSON.parse(raw) as { cachedAt?: number; record?: SchoolLicenseRecord | null };
    if (!parsed || typeof parsed.cachedAt !== 'number') return undefined;
    if (Date.now() - parsed.cachedAt > LICENSE_SESSION_CACHE_TTL_MS) return undefined;
    return parsed.record ?? null;
  } catch {
    return undefined;
  }
}

export function writeCachedLicense(npsnKey: string, record: SchoolLicenseRecord | null): void {
  try {
    sessionStorage.setItem(
      `${LICENSE_SESSION_CACHE_PREFIX}${npsnKey}`,
      JSON.stringify({ cachedAt: Date.now(), record })
    );
  } catch {
    // Ignore sessionStorage restrictions
  }
}
