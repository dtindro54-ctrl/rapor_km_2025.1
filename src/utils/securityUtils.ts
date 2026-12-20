// Utilitas Keamanan Aplikasi e-Rapor Kurikulum Merdeka 2025.1
// Mencakup: proteksi XSS upload/data URL, anti CSV Formula Injection,
// anti Prototype Pollution JSON, validasi ukuran file, dan SHA-256 Web Crypto.

export const MAX_LOGO_SIZE_BYTES = 1.5 * 1024 * 1024; // 1.5 MB
export const MAX_CSV_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_JSON_BACKUP_BYTES = 25 * 1024 * 1024; // 25 MB

export const ALLOWED_LOGO_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
]);

const FORBIDDEN_JSON_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

/**
 * JSON.parse aman terhadap Prototype Pollution dengan menyaring kunci berbahaya
 * serta otomatis membersihkan UTF-8 BOM / spasi sisa dari Android atau WPS Office.
 */
export function safeJsonParse<T>(raw: string): T {
  const cleaned = raw.replace(/^\uFEFF/, '').trim();
  return JSON.parse(cleaned, (key, value) => {
    if (FORBIDDEN_JSON_KEYS.has(key)) {
      return undefined;
    }
    return value;
  }) as T;
}

/**
 * Mencegah CSV Formula Injection (Excel DDE/Formula attack) saat pengguna
 * membuka file CSV ekspor di Microsoft Excel / LibreOffice Calc.
 */
export function sanitizeCsvCell(val: string | number): string {
  let str = String(val ?? '');
  // Hilangkan karakter kontrol NULL
  str = str.replace(/\0/g, '');

  // Jika nilai string diawali karakter pemicu formula spreadsheet, beri awalan apostrof
  const trimmedStart = str.trimStart();
  if (
    trimmedStart.length > 0 &&
    /^[=+\-@\t\r]/.test(trimmedStart) &&
    !(typeof val === 'number' && !Number.isNaN(val))
  ) {
    str = `'${str}`;
  }

  if (
    str.includes(',') ||
    str.includes('"') ||
    str.includes('\n') ||
    str.includes('\r') ||
    str.includes(';')
  ) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Validasi file logo sebelum dibaca FileReader:
 * - Blokir SVG upload eksternal (rawan embedded <script> / onload XSS)
 * - Batasi ukuran maksimal agar tidak menyebabkan DoS kuota LocalStorage
 */
export function validateLogoFile(file: File): { valid: boolean; error?: string } {
  if (!ALLOWED_LOGO_MIME_TYPES.has(file.type)) {
    return {
      valid: false,
      error:
        'Hanya format gambar raster PNG, JPG, atau WebP yang diizinkan demi keamanan (SVG eksternal diblokir).',
    };
  }
  if (file.size > MAX_LOGO_SIZE_BYTES) {
    return {
      valid: false,
      error: `Ukuran logo melebihi batas maksimal 1,5 MB (${formatFileSizeKB(file.size)}). Kompres gambar terlebih dahulu.`,
    };
  }
  return { valid: true };
}

/**
 * Validasi ketat Data URL khusus gambar raster (PNG/JPG/WebP) tanpa SVG.
 */
export function isSafeRasterImageDataUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  return (
    /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=\s]+$/i.test(trimmed) &&
    trimmed.length <= 2_500_000
  );
}

/**
 * Validasi URL/Data URL logo yang tersimpan di state atau berasal dari file Restore JSON.
 */
export function isSafeImageDataUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (trimmed === '') return true;

  // Izinkan gambar raster Base64 yang aman
  if (
    /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=\s]+$/i.test(trimmed) &&
    trimmed.length <= 2_500_000
  ) {
    return true;
  }

  // Izinkan hanya SVG UTF-8 statis bawaan seeder (tolak base64 SVG untuk mencegah bypass filter skrip)
  if (/^data:image\/svg\+xml(;utf8)?,/i.test(trimmed)) {
    let decoded = '';
    try {
      decoded = decodeURIComponent(trimmed);
    } catch {
      return false;
    }
    const lower = decoded.toLowerCase();
    const hasDangerousVector =
      lower.includes('<script') ||
      lower.includes('javascript:') ||
      lower.includes('vbscript:') ||
      lower.includes('<foreignobject') ||
      lower.includes('<iframe') ||
      lower.includes('<object') ||
      lower.includes('<embed') ||
      /\bxlink:href\s*=/.test(lower) ||
      /\bhref\s*=/.test(lower) ||
      /\son[a-z]+\s*=/.test(lower);
    return !hasDangerousVector && trimmed.length <= 100_000;
  }

  return false;
}

export const MAX_SPREADSHEET_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_PDF_SIZE_BYTES = 15 * 1024 * 1024; // 15 MB

export function validateCsvFile(file: File): { valid: boolean; error?: string } {
  if (file.size > MAX_CSV_SIZE_BYTES) {
    return {
      valid: false,
      error: `Ukuran file CSV melebihi batas 5 MB (${formatFileSizeKB(file.size)}).`,
    };
  }
  const lowerName = file.name.toLowerCase();
  if (!lowerName.endsWith('.csv') && !lowerName.endsWith('.txt')) {
    return {
      valid: false,
      error: 'Format file harus berekstensi .csv atau .txt.',
    };
  }
  return { valid: true };
}

export function validateSpreadsheetFile(file: File): { valid: boolean; error?: string } {
  if (file.size > MAX_SPREADSHEET_SIZE_BYTES) {
    return {
      valid: false,
      error: `Ukuran file melebihi batas 10 MB (${formatFileSizeKB(file.size)}).`,
    };
  }
  const lowerName = file.name.toLowerCase();
  const validExt =
    lowerName.endsWith('.csv') ||
    lowerName.endsWith('.xlsx') ||
    lowerName.endsWith('.xls') ||
    lowerName.endsWith('.txt');
  if (!validExt) {
    return {
      valid: false,
      error: 'Format file harus berekstensi .csv, .xlsx, atau .xls.',
    };
  }
  return { valid: true };
}

export function validatePdfFile(file: File): { valid: boolean; error?: string } {
  if (file.size > MAX_PDF_SIZE_BYTES) {
    return {
      valid: false,
      error: `Ukuran file PDF melebihi batas 15 MB (${formatFileSizeKB(file.size)}).`,
    };
  }
  const lowerName = file.name.toLowerCase();
  if (!lowerName.endsWith('.pdf') && file.type !== 'application/pdf') {
    return {
      valid: false,
      error: 'Format file SK harus berformat PDF (.pdf).',
    };
  }
  return { valid: true };
}

export function validateBackupFile(file: File): { valid: boolean; error?: string } {
  if (file.size > MAX_JSON_BACKUP_BYTES) {
    return {
      valid: false,
      error: `Ukuran file backup melebihi batas 25 MB (${formatFileSizeKB(file.size)}).`,
    };
  }
  const lowerName = file.name.toLowerCase();
  const hasKnownBadExt =
    lowerName.endsWith('.pdf') ||
    lowerName.endsWith('.jpg') ||
    lowerName.endsWith('.jpeg') ||
    lowerName.endsWith('.png') ||
    lowerName.endsWith('.mp4') ||
    lowerName.endsWith('.zip') ||
    lowerName.endsWith('.xlsx') ||
    lowerName.endsWith('.docx');
  if (hasKnownBadExt) {
    return {
      valid: false,
      error: 'File cadangan harus berupa file Backup JSON (.json) e-Rapor, bukan dokumen PDF/Word/Excel/gambar.',
    };
  }
  return { valid: true };
}

export function formatFileSizeKB(bytes: number): string {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

/**
 * Fallback hash deterministik jika Web Crypto Subtle tidak tersedia pada konteks HTTP lokal.
 */
function fallbackHashHex(input: string): string {
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  const part1 = (h2 >>> 0).toString(16).padStart(8, '0');
  const part2 = (h1 >>> 0).toString(16).padStart(8, '0');
  return `fb-${part1}${part2}`;
}

/**
 * Menghitung digest SHA-256 heksadesimal menggunakan Web Crypto API standar browser.
 */
export async function computeSha256Hex(input: string): Promise<string> {
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      const encoder = new TextEncoder();
      const data = encoder.encode(input);
      const hashBuffer = await crypto.subtle.digest('SHA-256', data);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
    }
  } catch {
    // Fallback below
  }
  return fallbackHashHex(input);
}

const PIN_PEPPER = 'ERAPOR-KM-2025.1-KEMENDIKDASMEN-SALT-V1';

/**
 * Menghasilkan hash PIN tersalt (tidak pernah menyimpan PIN teks polos).
 */
export async function hashRolePin(roleKey: string, pin: string): Promise<string> {
  const normalized = pin.trim();
  return computeSha256Hex(`${PIN_PEPPER}::${roleKey}::${normalized}`);
}
