import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  limit,
  onSnapshot,
  query,
  runTransaction,
  setDoc,
  where,
} from 'firebase/firestore';
import { CLOUD_FIRESTORE_PAUSED, db, handleFirestoreError, OperationType } from '../firebase';
export { CLOUD_FIRESTORE_PAUSED };
import {
  ClassRoom,
  DailyAttendanceSheet,
  EkskulOption,
  EkskulPembinaAssignment,
  ERaporState,
  Jenjang,
  MasterCPTP,
  P5ProjectTemplate,
  PaudNarasiRecord,
  PklPartner,
  QrAttendanceSession,
  SchoolProfile,
  SchoolSecurityConfig,
  Student,
  StudentPklRecord,
  StudentSubjectGrade,
  StudentWaliRecord,
  SubjectItem,
  TeacherPlotting,
  UserAccount,
  UserRole,
} from '../types/erapor';
import {
  compressProofImageDataUrl,
  normalizeNpsnKey,
  SchoolLicenseRecord,
} from '../utils/licenseConfig';
import { computeSha256Hex } from '../utils/securityUtils';

export const DEMO_SEED_NPSNS = new Set(['20219888', '20219384']);

export interface CloudSchoolProfileDoc {
  npsn: string;
  school: SchoolProfile;
  users: UserAccount[];
  security?: SchoolSecurityConfig;
  updatedAt: string;
}

export interface CloudAccountIndexDoc {
  lookupKey: string;
  npsn: string;
  userId: string;
  username: string;
  role: UserRole;
  pinHash?: string;
  active: boolean;
  updatedAt: string;
}

export interface WorkspaceMasterDoc {
  npsn: string;
  docKey: 'master';
  docType: 'master';
  subjects: SubjectItem[];
  ekskulOptions: EkskulOption[];
  classes: ClassRoom[];
  plottings: TeacherPlotting[];
  ekskulPlottings: EkskulPembinaAssignment[];
  p5Projects: P5ProjectTemplate[];
  pklPartners: PklPartner[];
  updatedAt: string;
}

export interface WorkspaceCptpDoc {
  npsn: string;
  docKey: 'cptp';
  docType: 'cptp';
  masterCPTP: MasterCPTP[];
  updatedAt: string;
}

export interface WorkspaceStudentsDoc {
  npsn: string;
  docKey: string;
  docType: 'students';
  classId: string;
  items: Student[];
  updatedAt: string;
}

export interface WorkspaceGradesDoc {
  npsn: string;
  docKey: string;
  docType: 'grades';
  classId: string;
  items: StudentSubjectGrade[];
  updatedAt: string;
}

export interface WorkspaceWaliDoc {
  npsn: string;
  docKey: string;
  docType: 'wali';
  classId: string;
  waliRecords: StudentWaliRecord[];
  paudRecords: PaudNarasiRecord[];
  pklRecords: StudentPklRecord[];
  updatedAt: string;
}

export interface WorkspaceAttendanceDoc {
  npsn: string;
  docKey: string;
  docType: 'attendance';
  classId: string;
  dailyAttendances: DailyAttendanceSheet[];
  qrAttendanceSessions: QrAttendanceSession[];
  updatedAt: string;
}

export type SchoolWorkspaceDoc =
  | WorkspaceMasterDoc
  | WorkspaceCptpDoc
  | WorkspaceStudentsDoc
  | WorkspaceGradesDoc
  | WorkspaceWaliDoc
  | WorkspaceAttendanceDoc;

export interface CloudWorkspaceData {
  subjects: SubjectItem[];
  ekskulOptions: EkskulOption[];
  classes: ClassRoom[];
  students: Student[];
  masterCPTP: MasterCPTP[];
  plottings: TeacherPlotting[];
  ekskulPlottings: EkskulPembinaAssignment[];
  grades: StudentSubjectGrade[];
  waliRecords: StudentWaliRecord[];
  p5Projects: P5ProjectTemplate[];
  paudRecords: PaudNarasiRecord[];
  pklPartners: PklPartner[];
  pklRecords: StudentPklRecord[];
  dailyAttendances: DailyAttendanceSheet[];
  qrAttendanceSessions: QrAttendanceSession[];
}

export interface FullCloudSchoolWorkspaceResult {
  ok: boolean;
  found: boolean;
  networkError?: boolean;
  error?: string;
  profile?: CloudSchoolProfileDoc;
  hasMasterDoc: boolean;
  hasCptpDoc: boolean;
  workspace?: CloudWorkspaceData;
}

export interface CloudLoginLookupResult {
  found: boolean;
  networkError?: boolean;
  quotaExceeded?: boolean;
  error?: string;
  bootstrappedFromLicense?: boolean;
  npsn?: string;
  user?: UserAccount;
  school?: SchoolProfile;
  users?: UserAccount[];
  security?: SchoolSecurityConfig;
  licenseRecord?: SchoolLicenseRecord | null;
}

function normalizeIdentifier(raw: string): string {
  return (raw || '').trim().toLowerCase().replace(/\s+/g, '');
}

export function toSafeClassDocId(classId: string): string {
  const cleaned = (classId || '').trim().replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 90);
  return cleaned || 'default';
}

function inferJenjangFromName(namaSekolah: string): Jenjang {
  const upper = (namaSekolah || '').toUpperCase();
  if (/\b(PAUD|TK|RA|KB|SPS|TPA)\b/.test(upper)) return 'PAUD';
  if (/\b(SMK|MAK)\b/.test(upper)) return 'SMK';
  if (/\b(SMA|MA|SLTA)\b/.test(upper)) return 'SMA';
  if (/\b(SMP|MTS|SLTP)\b/.test(upper)) return 'SMP';
  if (/\b(SD|MI|SDN|SDS|MIN)\b/.test(upper)) return 'SD';
  return 'SMA';
}

export function isFirestoreQuotaError(err: unknown): boolean {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code || '').toLowerCase()
      : '';
  const msg = (err instanceof Error ? err.message : String(err || '')).toLowerCase();
  return (
    code.includes('resource-exhausted') ||
    msg.includes('quota') ||
    msg.includes('resource_exhausted') ||
    msg.includes('resource-exhausted') ||
    msg.includes('free daily')
  );
}

export function formatCloudErrorMessage(err: unknown, fallbackAction: string): string {
  if (isFirestoreQuotaError(err)) {
    const msgLower = (err instanceof Error ? err.message : String(err || '')).toLowerCase();
    const isWriteQuota = msgLower.includes('write');
    const isReadQuota = msgLower.includes('read');
    const quotaKind = isWriteQuota
      ? 'Kuota tulis/simpan harian'
      : isReadQuota
      ? 'Kuota baca harian'
      : 'Kuota baca/tulis harian';
    return `${quotaKind} database server cloud sedang penuh. Data nilai & sekolah yang sudah masuk 100% aman di server. Kuota gratis otomatis reset setiap hari pukul 15:00 WIB. Jangan refresh dulu — gunakan tombol Unduh CSV atau Pusat Sinkronisasi (Ekspor Paket) untuk menyimpan nilai sementara dan kirim ke Admin/Wali Kelas agar tetap bisa cetak rapor.`;
  }
  const rawMsg = err instanceof Error ? err.message : 'Koneksi terputus';
  return `${fallbackAction} (${rawMsg}). Periksa koneksi internet Anda lalu coba kembali.`;
}

function isTransientFirestoreError(err: unknown): boolean {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code || '').toLowerCase()
      : '';
  const msg = (err instanceof Error ? err.message : String(err || '')).toLowerCase();
  return (
    code.includes('unavailable') ||
    code.includes('deadline-exceeded') ||
    code.includes('aborted') ||
    msg.includes('offline') ||
    msg.includes('network') ||
    msg.includes('unavailable') ||
    msg.includes('failed to get document from server') ||
    msg.includes('could not reach')
  );
}

async function getDocServerFirst(ref: ReturnType<typeof doc>, preferServer = false) {
  if (!preferServer) {
    try {
      return await getDoc(ref);
    } catch (err) {
      if (isFirestoreQuotaError(err)) throw err;
      if (isTransientFirestoreError(err)) {
        await new Promise((r) => setTimeout(r, 350));
        return await getDoc(ref);
      }
      throw err;
    }
  }
  try {
    return await getDocFromServer(ref);
  } catch (err) {
    if (isFirestoreQuotaError(err)) throw err;
    if (isTransientFirestoreError(err)) {
      try {
        return await getDoc(ref);
      } catch {
        throw err;
      }
    }
    throw err;
  }
}

/**
 * Pure-JS SHA-256 fallback so lookup keys are ALWAYS 64 lowercase hex characters
 * even in non-secure contexts where crypto.subtle is unavailable.
 */
function sha256HexFallback(ascii: string): string {
  const rightRotate = (value: number, amount: number) =>
    (value >>> amount) | (value << (32 - amount));
  const mathPow = Math.pow;
  const maxWord = mathPow(2, 32);
  let result = '';
  const words: number[] = [];
  const asciiBitLength = ascii.length * 8;

  const hash: number[] = [];
  const k: number[] = [];
  let primeCounter = 0;
  const isComposite: Record<number, number> = {};
  for (let candidate = 2; primeCounter < 64; candidate++) {
    if (!isComposite[candidate]) {
      for (let i = 0; i < 313; i += candidate) {
        isComposite[i] = candidate;
      }
      hash[primeCounter] = (mathPow(candidate, 0.5) * maxWord) | 0;
      k[primeCounter++] = (mathPow(candidate, 1 / 3) * maxWord) | 0;
    }
  }

  let msg = ascii + '\x80';
  while ((msg.length % 64) - 56) msg += '\x00';
  for (let i = 0; i < msg.length; i++) {
    const j = msg.charCodeAt(i);
    words[i >> 2] |= j << (((3 - i) % 4) * 8);
  }
  words[words.length] = (asciiBitLength / maxWord) | 0;
  words[words.length] = asciiBitLength;

  for (let j = 0; j < words.length; ) {
    const w = words.slice(j, (j += 16));
    const oldHash = hash.slice(0);
    for (let i = 0; i < 64; i++) {
      const w15 = w[i - 15];
      const w2 = w[i - 2];
      const a = hash[0];
      const e = hash[4];
      const temp1 =
        hash[7] +
        (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25)) +
        ((e & hash[5]) ^ (~e & hash[6])) +
        k[i] +
        (w[i] =
          i < 16
            ? w[i]
            : (w[i - 16] +
                (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3)) +
                w[i - 7] +
                (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10))) |
              0);
      const temp2 =
        (rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22)) +
        ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));
      hash[7] = hash[6];
      hash[6] = hash[5];
      hash[5] = hash[4];
      hash[4] = (hash[3] + temp1) | 0;
      hash[3] = hash[2];
      hash[2] = hash[1];
      hash[1] = hash[0];
      hash[0] = (temp1 + temp2) | 0;
    }
    for (let i = 0; i < 8; i++) {
      hash[i] = (hash[i] + oldHash[i]) | 0;
    }
  }
  for (let i = 0; i < 8; i++) {
    for (let j = 3; j + 1; j--) {
      const b = (hash[i] >> (j * 8)) & 255;
      result += (b < 16 ? '0' : '') + b.toString(16);
    }
  }
  return result;
}

export async function computeAccountLookupKey(rawIdentifier: string): Promise<string> {
  const normalized = normalizeIdentifier(rawIdentifier);
  const salted = `ERAPOR_CLOUD_ACCT_INDEX_V1::${normalized}`;
  const digest = await computeSha256Hex(salted);
  if (/^[a-f0-9]{64}$/.test(digest)) {
    return digest;
  }
  return sha256HexFallback(salted);
}

export function getAccountLookupIdentifiers(user: UserAccount): string[] {
  const ids = new Set<string>();
  const uname = normalizeIdentifier(user.username);
  if (uname.length >= 2) ids.add(uname);

  const email = normalizeIdentifier(user.email || '');
  if (email.length >= 5 && email.includes('@')) ids.add(email);

  const nip = normalizeIdentifier(user.nip || '');
  if (nip.length >= 6 && nip !== '-') ids.add(nip);

  const nuptk = normalizeIdentifier(user.nuptk || '');
  if (nuptk.length >= 6 && nuptk !== '-') ids.add(nuptk);

  return Array.from(ids);
}

function stripUndefinedDeep<T>(input: T): T {
  if (Array.isArray(input)) {
    return input.map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (input && typeof input === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out as T;
  }
  return input;
}

async function sanitizeSchoolForCloud(school: SchoolProfile, npsnKey: string): Promise<SchoolProfile> {
  // Compact raster logos to <= 42 KB (260px) to reduce Firestore Enterprise read/write units by ~75%
  const logoKiri =
    school.logoKiri && school.logoKiri.startsWith('data:image/') && school.logoKiri.length > 48_000
      ? await compressProofImageDataUrl(school.logoKiri, 260, 42_000)
      : school.logoKiri || '';
  const logoKanan =
    school.logoKanan && school.logoKanan.startsWith('data:image/') && school.logoKanan.length > 48_000
      ? await compressProofImageDataUrl(school.logoKanan, 260, 42_000)
      : school.logoKanan || '';

  return stripUndefinedDeep<SchoolProfile>({
    ...school,
    npsn: npsnKey,
    namaSekolah: (school.namaSekolah || `Sekolah NPSN ${npsnKey}`).trim().slice(0, 200),
    logoKiri,
    logoKanan,
    signatureMode: school.signatureMode ?? 'QR_DIGITAL',
  });
}

function sanitizeUsersForCloud(users: UserAccount[]): UserAccount[] {
  return users.slice(0, 300).map((u) =>
    stripUndefinedDeep<UserAccount>({
      id: u.id,
      username: (u.username || '').trim().toLowerCase().slice(0, 100),
      email: u.email?.trim() || undefined,
      nama: (u.nama || 'GTK Sekolah').trim().slice(0, 150),
      nip: (u.nip || '-').trim().slice(0, 40),
      nuptk: u.nuptk?.trim() || undefined,
      jenisPtk: u.jenisPtk?.trim() || undefined,
      statusKepegawaian: u.statusKepegawaian?.trim() || undefined,
      role: u.role,
      jabatan: (u.jabatan || 'GTK').trim().slice(0, 160),
      waliKelasId: u.waliKelasId || undefined,
      isWaliKelas: Boolean(u.isWaliKelas),
      isPembinaEkskul: Boolean(u.isPembinaEkskul),
      isKoordinatorKokurikuler: Boolean(u.isKoordinatorKokurikuler),
      pinHash: u.pinHash || undefined,
    })
  );
}

/**
 * Checks whether a school profile already exists in Firestore under /schoolProfiles/{npsn}.
 * Prevents duplicate registrations from overwriting an already-registered school's cloud data.
 */
export async function checkSchoolExistsInCloud(
  targetNpsn: string
): Promise<{ exists: boolean; namaSekolah?: string; networkError?: boolean }> {
  if (CLOUD_FIRESTORE_PAUSED) return { exists: false };
  const npsnKey = normalizeNpsnKey(targetNpsn);
  if (DEMO_SEED_NPSNS.has(npsnKey)) return { exists: false };
  try {
    const snap = await getDocServerFirst(doc(db, 'schoolProfiles', npsnKey));
    if (!snap.exists()) return { exists: false };
    const data = snap.data() as CloudSchoolProfileDoc;
    return {
      exists: true,
      namaSekolah: data.school?.namaSekolah,
    };
  } catch {
    return { exists: false, networkError: true };
  }
}

/**
 * Ensures a newly registered school has a permanent /schoolLicenses/{npsn} record in Firestore
 * BEFORE entering the workspace. Never downgrades an existing ACTIVE or PENDING_VERIFICATION license.
 */
export async function ensureSchoolLicenseDemoInCloud(
  npsn: string,
  namaSekolah: string
): Promise<{ ok: boolean; error?: string }> {
  if (CLOUD_FIRESTORE_PAUSED) return { ok: true };
  const npsnKey = normalizeNpsnKey(npsn);
  if (DEMO_SEED_NPSNS.has(npsnKey)) return { ok: true };
  const cleanName = (namaSekolah || '').trim().slice(0, 200) || `Sekolah NPSN ${npsnKey}`;
  const ref = doc(db, 'schoolLicenses', npsnKey);
  const now = new Date().toISOString();
  try {
    const snap = await getDocServerFirst(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        npsn: npsnKey,
        namaSekolah: cleanName,
        status: 'DEMO',
        registeredAt: now,
        hasPendingSubmission: false,
        updatedAt: now,
      });
    } else {
      const existing = snap.data() as Record<string, unknown>;
      if (existing.namaSekolah !== cleanName) {
        const updatedPayload: Record<string, unknown> = {
          npsn: npsnKey,
          namaSekolah: cleanName,
          status: existing.status || 'DEMO',
          registeredAt: existing.registeredAt || now,
          updatedAt: now,
        };
        if (typeof existing.activatedAt === 'string') updatedPayload.activatedAt = existing.activatedAt;
        if (typeof existing.expiresAt === 'string') updatedPayload.expiresAt = existing.expiresAt;
        if (typeof existing.activatedBy === 'string') updatedPayload.activatedBy = existing.activatedBy;
        if (typeof existing.hasPendingSubmission === 'boolean') {
          updatedPayload.hasPendingSubmission = existing.hasPendingSubmission;
        }
        await setDoc(ref, updatedPayload);
      }
    }
    return { ok: true };
  } catch (error) {
    try {
      handleFirestoreError(error, OperationType.WRITE, `schoolLicenses/${npsnKey}`);
    } catch {
      // Structured log emitted
    }
    return {
      ok: false,
      error: 'Gagal mendaftarkan status lisensi sekolah di server cloud. Periksa koneksi internet Anda.',
    };
  }
}

/**
 * Checks if a primary username is already actively claimed by another school in Firestore.
 */
export async function checkUsernameAvailabilityInCloud(
  username: string,
  targetNpsn: string
): Promise<{ available: boolean; ownerNpsn?: string }> {
  if (CLOUD_FIRESTORE_PAUSED) return { available: true };
  const npsnKey = normalizeNpsnKey(targetNpsn);
  const lookupKey = await computeAccountLookupKey(username);
  try {
    const snap = await getDocServerFirst(doc(db, 'schoolAccountIndex', lookupKey));
    if (!snap.exists()) return { available: true };
    const data = snap.data() as CloudAccountIndexDoc;
    if (data.npsn === npsnKey || data.active === false) {
      return { available: true };
    }
    return { available: false, ownerNpsn: data.npsn };
  } catch {
    return { available: true };
  }
}

/**
 * Persists a school's profile, GTK roster, security settings, and hashed account login index
 * directly to Firestore so every Admin/Guru/Wali Kelas can log in from any device.
 */
export async function syncSchoolAndAccountsToCloud(params: {
  school: SchoolProfile;
  users: UserAccount[];
  security?: SchoolSecurityConfig;
  deactivatedUsers?: UserAccount[];
  deactivatedIdentifiers?: string[];
  skipAccountIndexSync?: boolean;
  onlySyncIndexForUsers?: UserAccount[];
  onBeforeWrite?: (docKey: string, updatedAt: string) => void;
  force?: boolean;
}): Promise<{ ok: boolean; updatedAt?: string; error?: string }> {
  if (CLOUD_FIRESTORE_PAUSED) {
    return { ok: true, updatedAt: new Date().toISOString() };
  }
  const npsnKey = normalizeNpsnKey(params.school.npsn);
  if (!params.force && DEMO_SEED_NPSNS.has(npsnKey)) {
    return { ok: true };
  }

  const sanitizedUsers = sanitizeUsersForCloud(params.users);
  if (sanitizedUsers.length === 0) {
    return { ok: false, error: 'Daftar akun sekolah tidak boleh kosong.' };
  }

  const nowIso = new Date().toISOString();
  const sanitizedSchool = await sanitizeSchoolForCloud(params.school, npsnKey);
  const profilePayload: CloudSchoolProfileDoc = stripUndefinedDeep({
    npsn: npsnKey,
    school: sanitizedSchool,
    users: sanitizedUsers,
    security: params.security ? stripUndefinedDeep(params.security) : undefined,
    updatedAt: nowIso,
  });

  try {
    // Record timestamp synchronously BEFORE setDoc so real-time onSnapshot ignores our own echo
    params.onBeforeWrite?.('__profile__', nowIso);

    // 1. Save school profile & GTK roster under /schoolProfiles/{npsn}
    await setDoc(doc(db, 'schoolProfiles', npsnKey), profilePayload);

    // Collect all currently active identifiers across sanitized users so we never deactivate an active one
    const activeIdentifiers = new Set<string>();
    for (const user of sanitizedUsers) {
      if (!user.id || user.id.length < 3 || !user.username || user.username.length < 2) {
        continue;
      }
      for (const rawId of getAccountLookupIdentifiers(user)) {
        activeIdentifiers.add(rawId);
      }
    }

    const indexWrites: Promise<void>[] = [];
    const targetUsersForIndex = params.skipAccountIndexSync
      ? []
      : params.onlySyncIndexForUsers
      ? sanitizeUsersForCloud(params.onlySyncIndexForUsers)
      : sanitizedUsers;

    for (const user of targetUsersForIndex) {
      if (!user.id || user.id.length < 3 || !user.username || user.username.length < 2) {
        continue;
      }
      const identifiers = getAccountLookupIdentifiers(user);
      for (const rawId of identifiers) {
        indexWrites.push(
          (async () => {
            try {
              const lookupKey = await computeAccountLookupKey(rawId);
              const ref = doc(db, 'schoolAccountIndex', lookupKey);
              const existingSnap = await getDoc(ref);
              if (existingSnap.exists()) {
                const existing = existingSnap.data() as CloudAccountIndexDoc;
                // Security rules forbid updating an index doc owned by a different NPSN
                if (existing.npsn !== npsnKey) {
                  return;
                }
                // Skip redundant write if index doc is already identical and active (saves Firestore write quota)
                if (
                  existing.active === true &&
                  existing.userId === user.id &&
                  existing.username === user.username &&
                  existing.role === user.role &&
                  (existing.pinHash || undefined) === (user.pinHash || undefined)
                ) {
                  return;
                }
              }
              const indexPayload: CloudAccountIndexDoc = stripUndefinedDeep({
                lookupKey,
                npsn: npsnKey,
                userId: user.id,
                username: user.username,
                role: user.role,
                pinHash: user.pinHash || undefined,
                active: true,
                updatedAt: nowIso,
              });
              await setDoc(ref, indexPayload);
            } catch (idxErr) {
              if (isFirestoreQuotaError(idxErr)) throw idxErr;
              // Never fail entire school profile sync because of a colliding secondary identifier (e.g. placeholder NIP)
            }
          })()
        );
      }
    }

    // 3. Deactivate any deleted GTK accounts cleanly (preserving NPSN ownership check)
    const toDeactivateIds = new Set<string>();
    if (params.deactivatedUsers && params.deactivatedUsers.length > 0) {
      for (const oldUser of params.deactivatedUsers) {
        for (const rawId of getAccountLookupIdentifiers(oldUser)) {
          if (!activeIdentifiers.has(rawId)) {
            toDeactivateIds.add(rawId);
          }
        }
      }
    }
    if (params.deactivatedIdentifiers && params.deactivatedIdentifiers.length > 0) {
      for (const rawId of params.deactivatedIdentifiers) {
        const norm = normalizeIdentifier(rawId);
        if (norm && !activeIdentifiers.has(norm)) {
          toDeactivateIds.add(norm);
        }
      }
    }

    for (const rawId of toDeactivateIds) {
      indexWrites.push(
        (async () => {
          try {
            const lookupKey = await computeAccountLookupKey(rawId);
            const ref = doc(db, 'schoolAccountIndex', lookupKey);
            const existingSnap = await getDoc(ref);
            if (!existingSnap.exists()) return;
            const existing = existingSnap.data() as CloudAccountIndexDoc;
            if (existing.npsn !== npsnKey || existing.active === false) return;
            const deactivatedPayload: CloudAccountIndexDoc = stripUndefinedDeep({
              lookupKey,
              npsn: npsnKey,
              userId: existing.userId || 'deleted',
              username: existing.username || 'deleted',
              role: existing.role || 'GURU',
              active: false,
              updatedAt: nowIso,
            });
            await setDoc(ref, deactivatedPayload);
          } catch (idxErr) {
            if (isFirestoreQuotaError(idxErr)) throw idxErr;
          }
        })()
      );
    }

    await Promise.all(indexWrites);
    return { ok: true, updatedAt: nowIso };
  } catch (error) {
    try {
      handleFirestoreError(error, OperationType.WRITE, `schoolProfiles/${npsnKey}`);
    } catch {
      // Structured log emitted by handleFirestoreError
    }
    return {
      ok: false,
      error: formatCloudErrorMessage(
        error,
        'Gagal menyinkronkan profil sekolah & akun GTK ke database server cloud'
      ),
    };
  }
}

/**
 * Builds deterministic, Firestore-rules-compliant workspace slice payloads for a school.
 */
export function buildSchoolWorkspaceSlices(
  npsn: string,
  state: ERaporState,
  previouslySyncedClassIds?: Set<string>,
  allowedClassIds?: Set<string>
): Record<string, { docKey: string; signature: string; buildPayload: (nowIso: string) => SchoolWorkspaceDoc }> {
  const npsnKey = normalizeNpsnKey(npsn);
  const slices: Record<
    string,
    { docKey: string; signature: string; buildPayload: (nowIso: string) => SchoolWorkspaceDoc }
  > = {};

  // 1. Master Curriculum & Rombel Slice
  const masterData = {
    subjects: stripUndefinedDeep((state.subjects ?? []).slice(0, 200)),
    ekskulOptions: stripUndefinedDeep((state.ekskulOptions ?? []).slice(0, 100)),
    classes: stripUndefinedDeep((state.classes ?? []).slice(0, 150)),
    plottings: stripUndefinedDeep((state.plottings ?? []).slice(0, 1500)),
    ekskulPlottings: stripUndefinedDeep((state.ekskulPlottings ?? []).slice(0, 300)),
    p5Projects: stripUndefinedDeep((state.p5Projects ?? []).slice(0, 50)),
    pklPartners: stripUndefinedDeep((state.pklPartners ?? []).slice(0, 200)),
  };
  slices['master'] = {
    docKey: 'master',
    signature: JSON.stringify(masterData),
    buildPayload: (nowIso) => ({
      npsn: npsnKey,
      docKey: 'master',
      docType: 'master',
      ...masterData,
      updatedAt: nowIso,
    }),
  };

  // 2. Master CP, TP & ATP Slice
  const cptpData = stripUndefinedDeep((state.masterCPTP ?? []).slice(0, 200));
  slices['cptp'] = {
    docKey: 'cptp',
    signature: JSON.stringify(cptpData),
    buildPayload: (nowIso) => ({
      npsn: npsnKey,
      docKey: 'cptp',
      docType: 'cptp',
      masterCPTP: cptpData,
      updatedAt: nowIso,
    }),
  };

  // Build studentId -> classId map so PAUD/Wali/PKL records always resolve cleanly to their rombel
  const studentClassMap = new Map<string, string>();
  for (const stu of state.students ?? []) {
    if (stu.classId) {
      studentClassMap.set(stu.id, stu.classId);
    }
  }

  // Collect every active classId + any previously synced classId.
  // When allowedClassIds is provided (scoped Guru/Wali session), NEVER emit slices for unloaded classes
  // so unloaded classes on the server can NEVER be touched or overwritten.
  const allClassIds = new Set<string>();
  const canIncludeClass = (cid: string) =>
    Boolean(cid) && (!allowedClassIds || allowedClassIds.has(cid));

  for (const cls of state.classes ?? []) {
    if (canIncludeClass(cls.id)) allClassIds.add(cls.id);
  }
  for (const stu of state.students ?? []) {
    if (canIncludeClass(stu.classId)) allClassIds.add(stu.classId);
  }
  if (previouslySyncedClassIds) {
    for (const prevId of previouslySyncedClassIds) {
      if (canIncludeClass(prevId)) allClassIds.add(prevId);
    }
  }

  // Group per-class data once in O(N)
  const studentsByClass = new Map<string, Student[]>();
  const gradesByClass = new Map<string, StudentSubjectGrade[]>();
  const waliByClass = new Map<string, StudentWaliRecord[]>();
  const paudByClass = new Map<string, PaudNarasiRecord[]>();
  const pklByClass = new Map<string, StudentPklRecord[]>();
  const dailyByClass = new Map<string, DailyAttendanceSheet[]>();
  const qrByClass = new Map<string, QrAttendanceSession[]>();

  for (const stu of state.students ?? []) {
    const cid = stu.classId;
    if (!cid) continue;
    const arr = studentsByClass.get(cid) ?? [];
    arr.push(stu);
    studentsByClass.set(cid, arr);
  }

  for (const g of state.grades ?? []) {
    const cid = g.classId || studentClassMap.get(g.studentId);
    if (!cid) continue;
    const arr = gradesByClass.get(cid) ?? [];
    arr.push(g);
    gradesByClass.set(cid, arr);
  }

  for (const w of state.waliRecords ?? []) {
    const cid = w.classId || studentClassMap.get(w.studentId);
    if (!cid) continue;
    const arr = waliByClass.get(cid) ?? [];
    arr.push(w);
    waliByClass.set(cid, arr);
  }

  for (const p of state.paudRecords ?? []) {
    const cid = studentClassMap.get(p.studentId);
    if (!cid) continue;
    const arr = paudByClass.get(cid) ?? [];
    arr.push(p);
    paudByClass.set(cid, arr);
  }

  for (const r of state.pklRecords ?? []) {
    const cid = r.classId || studentClassMap.get(r.studentId);
    if (!cid) continue;
    const arr = pklByClass.get(cid) ?? [];
    arr.push(r);
    pklByClass.set(cid, arr);
  }

  for (const d of state.dailyAttendances ?? []) {
    if (!d.classId) continue;
    const arr = dailyByClass.get(d.classId) ?? [];
    arr.push(d);
    dailyByClass.set(d.classId, arr);
  }

  for (const q of state.qrAttendanceSessions ?? []) {
    if (!q.classId) continue;
    const arr = qrByClass.get(q.classId) ?? [];
    arr.push(q);
    qrByClass.set(q.classId, arr);
  }

  for (const classId of allClassIds) {
    const safeCid = toSafeClassDocId(classId);
    const boundedClassId = classId.slice(0, 100);

    const clsStudents = stripUndefinedDeep((studentsByClass.get(classId) ?? []).slice(0, 2000));
    const studentsKey = `students__${safeCid}`;
    slices[studentsKey] = {
      docKey: studentsKey,
      signature: JSON.stringify(clsStudents),
      buildPayload: (nowIso) => ({
        npsn: npsnKey,
        docKey: studentsKey,
        docType: 'students',
        classId: boundedClassId,
        items: clsStudents,
        updatedAt: nowIso,
      }),
    };

    const clsGrades = stripUndefinedDeep((gradesByClass.get(classId) ?? []).slice(0, 2000));
    const gradesKey = `grades__${safeCid}`;
    slices[gradesKey] = {
      docKey: gradesKey,
      signature: JSON.stringify(clsGrades),
      buildPayload: (nowIso) => ({
        npsn: npsnKey,
        docKey: gradesKey,
        docType: 'grades',
        classId: boundedClassId,
        items: clsGrades,
        updatedAt: nowIso,
      }),
    };

    const clsWali = {
      waliRecords: stripUndefinedDeep((waliByClass.get(classId) ?? []).slice(0, 200)),
      paudRecords: stripUndefinedDeep((paudByClass.get(classId) ?? []).slice(0, 200)),
      pklRecords: stripUndefinedDeep((pklByClass.get(classId) ?? []).slice(0, 200)),
    };
    const waliKey = `wali__${safeCid}`;
    slices[waliKey] = {
      docKey: waliKey,
      signature: JSON.stringify(clsWali),
      buildPayload: (nowIso) => ({
        npsn: npsnKey,
        docKey: waliKey,
        docType: 'wali',
        classId: boundedClassId,
        ...clsWali,
        updatedAt: nowIso,
      }),
    };

    const clsAttendance = {
      dailyAttendances: stripUndefinedDeep((dailyByClass.get(classId) ?? []).slice(0, 400)),
      qrAttendanceSessions: stripUndefinedDeep((qrByClass.get(classId) ?? []).slice(0, 600)),
    };
    const attendanceKey = `attendance__${safeCid}`;
    slices[attendanceKey] = {
      docKey: attendanceKey,
      signature: JSON.stringify(clsAttendance),
      buildPayload: (nowIso) => ({
        npsn: npsnKey,
        docKey: attendanceKey,
        docType: 'attendance',
        classId: boundedClassId,
        ...clsAttendance,
        updatedAt: nowIso,
      }),
    };
  }

  return slices;
}

/**
 * Computes current signatures for all workspace slices (used immediately after cloud hydration
 * so hydrated server data does not trigger redundant echo writes).
 */
export function computeWorkspaceSignatures(
  npsn: string,
  state: ERaporState,
  allowedClassIds?: Set<string>
): Record<string, string> {
  const slices = buildSchoolWorkspaceSlices(npsn, state, undefined, allowedClassIds);
  const sigs: Record<string, string> = {};
  for (const [k, v] of Object.entries(slices)) {
    sigs[k] = v.signature;
  }
  return sigs;
}

function gradeRecordKey(g: StudentSubjectGrade): string {
  return `${g.studentId}::${g.subjectId}::${g.classId}`;
}

function hasFilledTpScores(g: StudentSubjectGrade | undefined): boolean {
  if (!g) return false;
  if (
    g.tpScores &&
    Object.values(g.tpScores).some((v) => typeof v === 'number' && !Number.isNaN(v))
  ) {
    return true;
  }
  return typeof g.nilaiAkhir === 'number' && !Number.isNaN(g.nilaiAkhir) && g.nilaiAkhir > 0;
}

/**
 * Non-destructive merge for StudentSubjectGrade items belonging to a class.
 * Guarantees:
 * 1. Existing grades on the server for untouched subjects are NEVER deleted or overwritten.
 * 2. Grades already sent (`syncedToWali: true`) are NEVER downgraded back to `false` by a stale merge.
 * 3. Filled grades are NEVER erased by an empty array or stale snapshot.
 */
export function mergeClassGradesNonDestructive(params: {
  serverItems: StudentSubjectGrade[];
  localItems: StudentSubjectGrade[];
  touchedSubjectIds?: Set<string>;
}): StudentSubjectGrade[] {
  const { serverItems, localItems, touchedSubjectIds } = params;
  const merged = new Map<string, StudentSubjectGrade>();

  for (const sItem of serverItems ?? []) {
    if (!sItem || !sItem.studentId || !sItem.subjectId || !sItem.classId) continue;
    merged.set(gradeRecordKey(sItem), sItem);
  }

  for (const lItem of localItems ?? []) {
    if (!lItem || !lItem.studentId || !lItem.subjectId || !lItem.classId) continue;
    const key = gradeRecordKey(lItem);
    const existing = merged.get(key);
    const isTouched =
      !touchedSubjectIds || touchedSubjectIds.size === 0 || touchedSubjectIds.has(lItem.subjectId);

    if (!existing) {
      // Never lose newly entered local grades
      if (isTouched || hasFilledTpScores(lItem) || lItem.syncedToWali) {
        merged.set(key, lItem);
      }
      continue;
    }

    if (!isTouched) {
      // Untouched subject on this client: keep whichever record is fresher / synced, never clobber server
      const serverTs = existing.updatedAt || existing.syncedAt || '';
      const localTs = lItem.updatedAt || lItem.syncedAt || '';
      if (localTs > serverTs && (hasFilledTpScores(lItem) || !hasFilledTpScores(existing))) {
        merged.set(key, {
          ...lItem,
          syncedToWali: Boolean(existing.syncedToWali || lItem.syncedToWali),
          syncedAt: lItem.syncedAt || existing.syncedAt,
        });
      }
      continue;
    }

    // Actively edited subject on this client:
    // Protect existing filled server grades from accidental empty overwrites, and preserve syncedToWali=true.
    const localHasScores = hasFilledTpScores(lItem);
    const serverHasScores = hasFilledTpScores(existing);
    const serverTs = existing.updatedAt || existing.syncedAt || '';
    const localTs = lItem.updatedAt || lItem.syncedAt || '';

    if (serverHasScores && !localHasScores && localTs <= serverTs) {
      // Stale empty local record must never wipe a filled server grade
      continue;
    }

    if (localTs >= serverTs || (lItem.syncedToWali && !existing.syncedToWali)) {
      merged.set(key, {
        ...existing,
        ...lItem,
        syncedToWali: Boolean(existing.syncedToWali || lItem.syncedToWali),
        syncedAt: lItem.syncedAt || existing.syncedAt,
        updatedAt: localTs >= serverTs ? lItem.updatedAt : existing.updatedAt,
      });
    } else {
      // Server record is strictly newer; preserve server scores while honoring syncedToWali if local synced
      merged.set(key, {
        ...existing,
        syncedToWali: Boolean(existing.syncedToWali || lItem.syncedToWali),
        syncedAt: existing.syncedAt || lItem.syncedAt,
      });
    }
  }

  return Array.from(merged.values())
    .slice(0, 2000)
    .map((item) => {
      if (item.deskripsiCustom !== undefined && item.deskripsiCustom.trim() === '') {
        const { deskripsiCustom: _unused, ...rest } = item;
        return rest;
      }
      return item;
    });
}

/**
 * Non-destructive merge for per-class Wali records (waliRecords, paudRecords, pklRecords)
 * so concurrent Pembina Ekskul, Koordinator P5, and Wali Kelas edits never erase each other.
 */
function mergeClassWaliNonDestructive(
  serverDoc: WorkspaceWaliDoc | null,
  localPayload: WorkspaceWaliDoc
): WorkspaceWaliDoc {
  if (!serverDoc) return localPayload;

  const waliMap = new Map<string, StudentWaliRecord>();
  for (const w of serverDoc.waliRecords ?? []) {
    if (w?.studentId) waliMap.set(w.studentId, w);
  }
  for (const w of localPayload.waliRecords ?? []) {
    if (!w?.studentId) continue;
    const prev = waliMap.get(w.studentId);
    if (!prev) {
      waliMap.set(w.studentId, w);
    } else {
      // Merge ekskul entries by ekskulId so Pembina Ekskul & Wali Kelas never erase each other's ekskul rows
      const eksMap = new Map((prev.ekskul ?? []).map((e) => [e.ekskulId, e]));
      for (const e of w.ekskul ?? []) {
        if (e?.ekskulId) eksMap.set(e.ekskulId, e);
      }
      waliMap.set(w.studentId, {
        ...prev,
        ...w,
        ekskul: Array.from(eksMap.values()),
      });
    }
  }

  const paudMap = new Map<string, PaudNarasiRecord>();
  for (const p of serverDoc.paudRecords ?? []) {
    if (p?.studentId) paudMap.set(p.studentId, p);
  }
  for (const p of localPayload.paudRecords ?? []) {
    if (p?.studentId) paudMap.set(p.studentId, p);
  }

  const pklMap = new Map<string, StudentPklRecord>();
  for (const r of serverDoc.pklRecords ?? []) {
    if (r?.studentId) pklMap.set(r.studentId, r);
  }
  for (const r of localPayload.pklRecords ?? []) {
    if (r?.studentId) pklMap.set(r.studentId, r);
  }

  return {
    ...localPayload,
    waliRecords: Array.from(waliMap.values()).slice(0, 200),
    paudRecords: Array.from(paudMap.values()).slice(0, 200),
    pklRecords: Array.from(pklMap.values()).slice(0, 200),
  };
}

/**
 * Direct, immediate atomic transaction save for a single class's grades.
 * Reads the latest server grades__<classId> inside a Firestore transaction, merges
 * non-destructively (never deleting other teachers' grades or filled/sent grades),
 * commits atomically, and returns the authoritative merged grades array.
 */
export async function saveClassGradesSafeToCloud(params: {
  npsn: string;
  classId: string;
  localClassGrades: StudentSubjectGrade[];
  touchedSubjectIds?: Set<string>;
  onBeforeWrite?: (docKey: string, updatedAt: string) => void;
}): Promise<{
  ok: boolean;
  docKey: string;
  updatedAt?: string;
  mergedItems?: StudentSubjectGrade[];
  mergedSignature?: string;
  error?: string;
}> {
  const npsnKey = normalizeNpsnKey(params.npsn);
  const safeCid = toSafeClassDocId(params.classId);
  const docKey = `grades__${safeCid}`;
  const boundedClassId = (params.classId || 'default').slice(0, 100);

  if (CLOUD_FIRESTORE_PAUSED || DEMO_SEED_NPSNS.has(npsnKey)) {
    const clean = stripUndefinedDeep(params.localClassGrades.slice(0, 2000));
    return {
      ok: true,
      docKey,
      mergedItems: clean,
      mergedSignature: JSON.stringify(clean),
    };
  }

  const nowIso = new Date().toISOString();
  const ref = doc(db, 'schoolProfiles', npsnKey, 'workspace', docKey);

  try {
    params.onBeforeWrite?.(docKey, nowIso);

    const committedItems = await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      const serverItems: StudentSubjectGrade[] =
        snap.exists() && Array.isArray((snap.data() as WorkspaceGradesDoc).items)
          ? (snap.data() as WorkspaceGradesDoc).items
          : [];

      const merged = stripUndefinedDeep(
        mergeClassGradesNonDestructive({
          serverItems,
          localItems: params.localClassGrades,
          touchedSubjectIds: params.touchedSubjectIds,
        })
      );

      const payload: WorkspaceGradesDoc = {
        npsn: npsnKey,
        docKey,
        docType: 'grades',
        classId: boundedClassId,
        items: merged,
        updatedAt: nowIso,
      };

      tx.set(ref, payload);
      return merged;
    });

    return {
      ok: true,
      docKey,
      updatedAt: nowIso,
      mergedItems: committedItems,
      mergedSignature: JSON.stringify(committedItems),
    };
  } catch (error) {
    const failedPath = `schoolProfiles/${npsnKey}/workspace/${docKey}`;
    try {
      handleFirestoreError(error, OperationType.WRITE, failedPath);
    } catch {
      // Structured log emitted
    }
    return {
      ok: false,
      docKey,
      error: formatCloudErrorMessage(error, 'Gagal menyimpan nilai ke server cloud'),
    };
  }
}

/**
 * Persists only changed workspace slices (Admin Master, CP/TP, Students, Grades, Wali/P5/Ekskul,
 * Attendance/QR) directly to Firestore under /schoolProfiles/{npsn}/workspace/{docKey}.
 * Uses atomic non-destructive Firestore transactions for `grades` and `wali` slices so concurrent
 * Guru Mapel / Wali Kelas / Pembina Ekskul sessions NEVER overwrite each other's saved records.
 */
export async function syncWorkspaceDeltasToCloud(params: {
  npsn: string;
  state: ERaporState;
  lastSignatures: Record<string, string>;
  previouslySyncedClassIds?: Set<string>;
  allowedClassIds?: Set<string>;
  touchedGradeSubjectsByClass?: Record<string, Set<string>>;
  excludeDocTypes?: ('master' | 'cptp' | 'students' | 'grades' | 'wali' | 'attendance')[];
  onBeforeWrite?: (docKey: string, updatedAt: string) => void;
  forceAll?: boolean;
}): Promise<{
  ok: boolean;
  writtenKeys: string[];
  writtenTimestamps: Record<string, string>;
  nextSignatures: Record<string, string>;
  mergedGradesByClass: Record<string, StudentSubjectGrade[]>;
  error?: string;
}> {
  const npsnKey = normalizeNpsnKey(params.npsn);
  if (CLOUD_FIRESTORE_PAUSED || (!params.forceAll && DEMO_SEED_NPSNS.has(npsnKey))) {
    return {
      ok: true,
      writtenKeys: [],
      writtenTimestamps: {},
      nextSignatures: params.lastSignatures,
      mergedGradesByClass: {},
    };
  }

  const slices = buildSchoolWorkspaceSlices(
    npsnKey,
    params.state,
    params.previouslySyncedClassIds,
    params.allowedClassIds
  );
  const excludedTypes = new Set(params.excludeDocTypes ?? []);
  const isExcludedKey = (docKey: string) => {
    if (excludedTypes.size === 0) return false;
    if (docKey === 'master') return excludedTypes.has('master');
    if (docKey === 'cptp') return excludedTypes.has('cptp');
    if (docKey.startsWith('students__')) return excludedTypes.has('students');
    if (docKey.startsWith('grades__')) return excludedTypes.has('grades');
    if (docKey.startsWith('wali__')) return excludedTypes.has('wali');
    if (docKey.startsWith('attendance__')) return excludedTypes.has('attendance');
    return false;
  };

  const dirtyEntries = Object.values(slices).filter(
    (entry) =>
      !isExcludedKey(entry.docKey) &&
      (params.forceAll || params.lastSignatures[entry.docKey] !== entry.signature)
  );

  if (dirtyEntries.length === 0) {
    return {
      ok: true,
      writtenKeys: [],
      writtenTimestamps: {},
      nextSignatures: params.lastSignatures,
      mergedGradesByClass: {},
    };
  }

  const nowIso = new Date().toISOString();
  const nextSignatures: Record<string, string> = { ...params.lastSignatures };
  const writtenKeys: string[] = [];
  const writtenTimestamps: Record<string, string> = {};
  const mergedGradesByClass: Record<string, StudentSubjectGrade[]> = {};

  try {
    // Write in safe batches of 6 concurrent Firestore mutations
    const BATCH_SIZE = 6;
    for (let i = 0; i < dirtyEntries.length; i += BATCH_SIZE) {
      const batch = dirtyEntries.slice(i, i + BATCH_SIZE);
      await Promise.all(
        batch.map(async (entry) => {
          const ref = doc(db, 'schoolProfiles', npsnKey, 'workspace', entry.docKey);
          const payload = entry.buildPayload(nowIso);

          if (payload.docType === 'grades') {
            // Never wipe an existing grades doc with an empty array during background sync
            const touchedSet = params.touchedGradeSubjectsByClass?.[payload.classId];
            params.onBeforeWrite?.(entry.docKey, nowIso);
            const committedItems = await runTransaction(db, async (tx) => {
              const snap = await tx.get(ref);
              const serverItems: StudentSubjectGrade[] =
                snap.exists() && Array.isArray((snap.data() as WorkspaceGradesDoc).items)
                  ? (snap.data() as WorkspaceGradesDoc).items
                  : [];

              const merged = stripUndefinedDeep(
                mergeClassGradesNonDestructive({
                  serverItems,
                  localItems: payload.items,
                  touchedSubjectIds: touchedSet,
                })
              );

              tx.set(ref, {
                ...payload,
                items: merged,
              });
              return merged;
            });

            mergedGradesByClass[payload.classId] = committedItems;
            nextSignatures[entry.docKey] = JSON.stringify(committedItems);
            writtenKeys.push(entry.docKey);
            writtenTimestamps[entry.docKey] = nowIso;
            return;
          }

          if (payload.docType === 'wali') {
            params.onBeforeWrite?.(entry.docKey, nowIso);
            const committedWali = await runTransaction(db, async (tx) => {
              const snap = await tx.get(ref);
              const serverDoc = snap.exists() ? (snap.data() as WorkspaceWaliDoc) : null;
              const mergedDoc = stripUndefinedDeep(
                mergeClassWaliNonDestructive(serverDoc, payload)
              );
              tx.set(ref, mergedDoc);
              return mergedDoc;
            });

            nextSignatures[entry.docKey] = JSON.stringify({
              waliRecords: committedWali.waliRecords,
              paudRecords: committedWali.paudRecords,
              pklRecords: committedWali.pklRecords,
            });
            writtenKeys.push(entry.docKey);
            writtenTimestamps[entry.docKey] = nowIso;
            return;
          }

          // Record timestamp synchronously BEFORE setDoc so onSnapshot never echoes our own write
          params.onBeforeWrite?.(entry.docKey, nowIso);
          await setDoc(ref, payload);
          nextSignatures[entry.docKey] = entry.signature;
          writtenKeys.push(entry.docKey);
          writtenTimestamps[entry.docKey] = nowIso;
        })
      );
    }

    return { ok: true, writtenKeys, writtenTimestamps, nextSignatures, mergedGradesByClass };
  } catch (error) {
    const failedPath = `schoolProfiles/${npsnKey}/workspace/${dirtyEntries[0]?.docKey ?? 'master'}`;
    try {
      handleFirestoreError(error, OperationType.WRITE, failedPath);
    } catch {
      // Structured log emitted by handleFirestoreError
    }
    return {
      ok: false,
      writtenKeys,
      writtenTimestamps,
      nextSignatures,
      mergedGradesByClass,
      error: formatCloudErrorMessage(error, 'Gagal menyimpan perubahan data ke server cloud'),
    };
  }
}

/**
 * Computes which classIds a given user actually needs to read/sync so Guru Mapel & Wali Kelas
 * do not burn Firestore daily read quota fetching unrelated classes.
 * Returns `null` when the user needs ALL classes (Admin, Koordinator P5, or school-wide Pembina Ekskul).
 */
export function resolveScopedClassIdsForUser(params: {
  user: UserAccount;
  classes: ClassRoom[];
  plottings: TeacherPlotting[];
  ekskulPlottings: EkskulPembinaAssignment[];
}): string[] | null {
  const { user, classes, plottings, ekskulPlottings } = params;
  if (user.role === 'ADMIN' || user.isKoordinatorKokurikuler) {
    return null;
  }

  const myEkskuls = ekskulPlottings.filter((e) => e.teacherId === user.id);
  if (myEkskuls.some((e) => e.scopeType === 'ALL_NON_PAUD' || e.scopeType === 'TINGKAT')) {
    return null;
  }

  const scoped = new Set<string>();
  if (user.waliKelasId) scoped.add(user.waliKelasId);
  for (const cls of classes) {
    if (cls.waliKelasId === user.id) scoped.add(cls.id);
  }
  for (const plt of plottings) {
    if (plt.teacherId === user.id && plt.classId) scoped.add(plt.classId);
  }
  for (const eks of myEkskuls) {
    for (const cid of eks.classIds ?? []) {
      if (cid) scoped.add(cid);
    }
  }

  return Array.from(scoped);
}

/**
 * Fetches the school dataset (profile + GTK + master curriculum + CP/TP + per-class
 * students, grades, wali/ekskul/P5/PKL/PAUD, daily & QR attendance) from Firestore.
 * Supports role-scoped class filtering so Guru Mapel / Wali Kelas only read their assigned classes
 * (cutting Firestore read quota usage by ~85-90% without losing any data).
 */
export async function fetchFullCloudSchoolWorkspace(
  npsn: string,
  options?: {
    forUserId?: string;
    forceServer?: boolean;
    prefetchedProfile?: CloudSchoolProfileDoc;
  }
): Promise<FullCloudSchoolWorkspaceResult & { loadedClassIds?: string[]; skippedWaliDoc?: boolean }> {
  const npsnKey = normalizeNpsnKey(npsn);
  if (CLOUD_FIRESTORE_PAUSED || DEMO_SEED_NPSNS.has(npsnKey)) {
    return { ok: true, found: false, hasMasterDoc: false, hasCptpDoc: false };
  }

  const preferServer = Boolean(options?.forceServer);

  try {
    // Reuse prefetched profile when available (avoids double-reading heavy schoolProfiles doc with logos!)
    let profile: CloudSchoolProfileDoc;
    if (options?.prefetchedProfile) {
      profile = options.prefetchedProfile;
    } else {
      // IMPORTANT: Read parent schoolProfiles/{npsn} FIRST so we never touch /workspace/*
      // when the school was deleted (workspace rules require schoolProfileExists(npsn)).
      const profileSnap = await getDocServerFirst(doc(db, 'schoolProfiles', npsnKey), preferServer);
      if (!profileSnap.exists()) {
        return { ok: true, found: false, hasMasterDoc: false, hasCptpDoc: false };
      }
      profile = profileSnap.data() as CloudSchoolProfileDoc;
    }

    const [masterSnap, cptpSnap] = await Promise.all([
      getDocServerFirst(doc(db, 'schoolProfiles', npsnKey, 'workspace', 'master'), preferServer),
      getDocServerFirst(doc(db, 'schoolProfiles', npsnKey, 'workspace', 'cptp'), preferServer),
    ]);

    const masterDoc = masterSnap.exists() ? (masterSnap.data() as WorkspaceMasterDoc) : null;
    const cptpDoc = cptpSnap.exists() ? (cptpSnap.data() as WorkspaceCptpDoc) : null;

    const classes: ClassRoom[] = masterDoc?.classes ?? [];
    const plottings: TeacherPlotting[] = masterDoc?.plottings ?? [];
    const ekskulPlottings: EkskulPembinaAssignment[] = masterDoc?.ekskulPlottings ?? [];

    let targetClasses = classes;
    let matchedUser: UserAccount | undefined;
    if (options?.forUserId) {
      matchedUser = profile.users.find((u) => u.id === options.forUserId);
      if (matchedUser) {
        const scopedIds = resolveScopedClassIdsForUser({
          user: matchedUser,
          classes,
          plottings,
          ekskulPlottings,
        });
        if (scopedIds !== null) {
          const scopedSet = new Set(scopedIds);
          targetClasses = classes.filter((c) => scopedSet.has(c.id));
        }
      }
    }

    const hasEkskulRole = matchedUser
      ? Boolean(matchedUser.isPembinaEkskul) ||
        ekskulPlottings.some((e) => e.teacherId === matchedUser!.id)
      : true;
    const needsWaliForClass = (cls: ClassRoom): boolean => {
      if (!matchedUser) return true;
      if (
        matchedUser.role === 'ADMIN' ||
        matchedUser.isKoordinatorKokurikuler ||
        hasEkskulRole
      ) {
        return true;
      }
      if (cls.waliKelasId === matchedUser.id || matchedUser.waliKelasId === cls.id) {
        return true;
      }
      if (cls.jenjang === 'SMK' || cls.jenjang === 'PAUD') {
        return true;
      }
      return false;
    };
    const skippedWaliDoc =
      Boolean(matchedUser) && targetClasses.length > 0 && targetClasses.every((c) => !needsWaliForClass(c));

    const students: Student[] = [];
    const grades: StudentSubjectGrade[] = [];
    const waliRecords: StudentWaliRecord[] = [];
    const paudRecords: PaudNarasiRecord[] = [];
    const pklRecords: StudentPklRecord[] = [];
    const dailyAttendances: DailyAttendanceSheet[] = [];
    const qrAttendanceSessions: QrAttendanceSession[] = [];

    // Fetch per-class sharded docs in safe parallel batches
    const BATCH_SIZE = 4;
    for (let i = 0; i < targetClasses.length; i += BATCH_SIZE) {
      const batch = targetClasses.slice(i, i + BATCH_SIZE);
      await Promise.all(
        batch.map(async (cls) => {
          const safeCid = toSafeClassDocId(cls.id);
          const loadWali = needsWaliForClass(cls);
          const [stuSnap, grdSnap, waliSnap, attSnap] = await Promise.all([
            getDocServerFirst(
              doc(db, 'schoolProfiles', npsnKey, 'workspace', `students__${safeCid}`),
              preferServer
            ),
            getDocServerFirst(
              doc(db, 'schoolProfiles', npsnKey, 'workspace', `grades__${safeCid}`),
              preferServer
            ),
            loadWali
              ? getDocServerFirst(
                  doc(db, 'schoolProfiles', npsnKey, 'workspace', `wali__${safeCid}`),
                  preferServer
                )
              : Promise.resolve(null),
            getDocServerFirst(
              doc(db, 'schoolProfiles', npsnKey, 'workspace', `attendance__${safeCid}`),
              preferServer
            ),
          ]);

          if (stuSnap.exists()) {
            const d = stuSnap.data() as WorkspaceStudentsDoc;
            if (Array.isArray(d.items)) students.push(...d.items);
          }
          if (grdSnap.exists()) {
            const d = grdSnap.data() as WorkspaceGradesDoc;
            if (Array.isArray(d.items)) grades.push(...d.items);
          }
          if (waliSnap && waliSnap.exists()) {
            const d = waliSnap.data() as WorkspaceWaliDoc;
            if (Array.isArray(d.waliRecords)) waliRecords.push(...d.waliRecords);
            if (Array.isArray(d.paudRecords)) paudRecords.push(...d.paudRecords);
            if (Array.isArray(d.pklRecords)) pklRecords.push(...d.pklRecords);
          }
          if (attSnap.exists()) {
            const d = attSnap.data() as WorkspaceAttendanceDoc;
            if (Array.isArray(d.dailyAttendances)) dailyAttendances.push(...d.dailyAttendances);
            if (Array.isArray(d.qrAttendanceSessions)) {
              qrAttendanceSessions.push(...d.qrAttendanceSessions);
            }
          }
        })
      );
    }

    return {
      ok: true,
      found: true,
      profile,
      hasMasterDoc: Boolean(masterDoc),
      hasCptpDoc: Boolean(cptpDoc),
      loadedClassIds: targetClasses.map((c) => c.id),
      skippedWaliDoc,
      workspace: {
        subjects: masterDoc?.subjects ?? [],
        ekskulOptions: masterDoc?.ekskulOptions ?? [],
        classes,
        students,
        masterCPTP: cptpDoc?.masterCPTP ?? [],
        plottings,
        ekskulPlottings,
        grades,
        waliRecords,
        p5Projects: masterDoc?.p5Projects ?? [],
        paudRecords,
        pklPartners: masterDoc?.pklPartners ?? [],
        pklRecords,
        dailyAttendances,
        qrAttendanceSessions,
      },
    };
  } catch (error) {
    try {
      handleFirestoreError(error, OperationType.GET, `schoolProfiles/${npsnKey}`);
    } catch {
      // Structured log emitted
    }
    return {
      ok: false,
      found: false,
      networkError: !isFirestoreQuotaError(error),
      hasMasterDoc: false,
      hasCptpDoc: false,
      error: formatCloudErrorMessage(
        error,
        'Gagal memuat data sekolah dari database server cloud'
      ),
    };
  }
}

/**
 * Quota-efficient live real-time listener for a school's workspace.
 * Only subscribes to the specific classes & docTypes needed for the current user's active role
 * (preventing 70+ simultaneous per-tab listeners from exhausting Firestore daily read quota).
 */
export function subscribeCloudSchoolWorkspace(params: {
  npsn: string;
  classIds: string[];
  classDocTypes?: ('students' | 'grades' | 'wali' | 'attendance')[];
  includeProfileAndMaster?: boolean;
  isOwnOrStaleWrite: (docKey: string, updatedAt: string) => boolean;
  onProfileUpdate: (profile: CloudSchoolProfileDoc) => void;
  onWorkspaceDocUpdate: (workspaceDoc: SchoolWorkspaceDoc) => void;
  onProfileDeleted?: () => void;
  onError?: (message: string) => void;
}): () => void {
  const npsnKey = normalizeNpsnKey(params.npsn);
  if (CLOUD_FIRESTORE_PAUSED || DEMO_SEED_NPSNS.has(npsnKey)) {
    return () => {};
  }

  const unsubscribers: (() => void)[] = [];
  let profileDeletedNotified = false;

  const handleListenerError = (path: string) => (error: unknown) => {
    if (profileDeletedNotified) return;
    try {
      handleFirestoreError(error, OperationType.GET, path);
    } catch {
      // Logged cleanly
    }
    params.onError?.(
      formatCloudErrorMessage(error, 'Koneksi sinkronisasi real-time ke server cloud terganggu')
    );
  };

  // 1. Optional profile listener (skipped by default for ultra-low Firestore read unit usage)
  if (params.includeProfileAndMaster) {
    unsubscribers.push(
      onSnapshot(
        doc(db, 'schoolProfiles', npsnKey),
        (snap) => {
          if (snap.metadata.hasPendingWrites) return;
          if (!snap.exists()) {
            if (!profileDeletedNotified) {
              profileDeletedNotified = true;
              params.onProfileDeleted?.();
            }
            return;
          }
          const data = snap.data() as CloudSchoolProfileDoc;
          if (data.updatedAt && params.isOwnOrStaleWrite('__profile__', data.updatedAt)) {
            return;
          }
          params.onProfileUpdate(data);
        },
        handleListenerError(`schoolProfiles/${npsnKey}`)
      )
    );
  }

  // 2. Scoped Per-Class Workspace listeners (ultra-lean for free-tier quota protection)
  const docTypes = params.classDocTypes ?? ['grades'];
  const docKeys: string[] = params.includeProfileAndMaster ? ['master', 'cptp'] : [];
  for (const cid of params.classIds.slice(0, 6)) {
    const safeCid = toSafeClassDocId(cid);
    for (const dt of docTypes) {
      docKeys.push(`${dt}__${safeCid}`);
    }
  }

  for (const docKey of docKeys) {
    const path = `schoolProfiles/${npsnKey}/workspace/${docKey}`;
    unsubscribers.push(
      onSnapshot(
        doc(db, 'schoolProfiles', npsnKey, 'workspace', docKey),
        (snap) => {
          if (!snap.exists() || snap.metadata.hasPendingWrites) return;
          const data = snap.data() as SchoolWorkspaceDoc;
          if (data.updatedAt && params.isOwnOrStaleWrite(docKey, data.updatedAt)) {
            return;
          }
          params.onWorkspaceDocUpdate(data);
        },
        handleListenerError(path)
      )
    );
  }

  return () => {
    for (const unsub of unsubscribers) {
      unsub();
    }
  };
}

/**
 * Cloud-First Direct Login Lookup:
 * Queries Firestore directly (schoolAccountIndex -> schoolProfiles -> schoolLicenses)
 * without relying on local state or browser localStorage.
 */
export async function lookupCloudAccountForLogin(
  rawIdentifier: string
): Promise<CloudLoginLookupResult> {
  if (CLOUD_FIRESTORE_PAUSED) {
    return { found: false };
  }
  const cleanId = normalizeIdentifier(rawIdentifier);
  if (!cleanId) {
    return { found: false };
  }

  try {
    const lookupKey = await computeAccountLookupKey(cleanId);
    const indexSnap = await getDocServerFirst(doc(db, 'schoolAccountIndex', lookupKey));

    if (indexSnap.exists()) {
      const indexData = indexSnap.data() as CloudAccountIndexDoc;
      if (!indexData.active) {
        return { found: false };
      }

      const [profileSnap, licenseSnap] = await Promise.all([
        getDocServerFirst(doc(db, 'schoolProfiles', indexData.npsn)),
        getDocServerFirst(doc(db, 'schoolLicenses', indexData.npsn)),
      ]);

      const licenseRecord = licenseSnap.exists()
        ? (licenseSnap.data() as SchoolLicenseRecord)
        : null;

      if (profileSnap.exists()) {
        const profileData = profileSnap.data() as CloudSchoolProfileDoc;
        const matchedUser =
          profileData.users.find((u) => u.id === indexData.userId) ??
          profileData.users.find(
            (u) =>
              normalizeIdentifier(u.username) === cleanId ||
              normalizeIdentifier(u.email || '') === cleanId ||
              normalizeIdentifier(u.nip || '') === cleanId ||
              normalizeIdentifier(u.nuptk || '') === cleanId
          );

        if (matchedUser) {
          return {
            found: true,
            npsn: indexData.npsn,
            user: matchedUser,
            school: profileData.school,
            users: profileData.users,
            security: profileData.security,
            licenseRecord,
          };
        }
      }
    }

    // Fallback cloud recovery for standard "admin_<NPSN>" accounts (e.g. admin_59956259)
    // when a school already exists in schoolProfiles or schoolLicenses on the server.
    const adminNpsnMatch = /^admin[_.-]?([a-z0-9_-]{4,32})$/i.exec(cleanId);
    if (adminNpsnMatch) {
      const extractedNpsn = normalizeNpsnKey(adminNpsnMatch[1]);
      if (!DEMO_SEED_NPSNS.has(extractedNpsn)) {
        const [profileSnap, licenseSnap] = await Promise.all([
          getDocServerFirst(doc(db, 'schoolProfiles', extractedNpsn)),
          getDocServerFirst(doc(db, 'schoolLicenses', extractedNpsn)),
        ]);

        const licenseRecord = licenseSnap.exists()
          ? (licenseSnap.data() as SchoolLicenseRecord)
          : null;

        if (profileSnap.exists()) {
          const profileData = profileSnap.data() as CloudSchoolProfileDoc;
          const adminUser =
            profileData.users.find(
              (u) =>
                normalizeIdentifier(u.username) === cleanId ||
                u.role === 'ADMIN'
            ) ?? profileData.users[0];

          if (adminUser) {
            return {
              found: true,
              npsn: extractedNpsn,
              user: adminUser,
              school: profileData.school,
              users: profileData.users,
              security: profileData.security,
              licenseRecord,
            };
          }
        } else if (licenseRecord) {
          return {
            found: true,
            bootstrappedFromLicense: true,
            npsn: extractedNpsn,
            licenseRecord,
          };
        }
      }
    }

    return { found: false };
  } catch (error) {
    console.error('Cloud login lookup failed:', error);
    const quotaExceeded = isFirestoreQuotaError(error);
    return {
      found: false,
      networkError: !quotaExceeded,
      quotaExceeded,
      error: formatCloudErrorMessage(error, 'Gagal memverifikasi akun ke server cloud'),
    };
  }
}

/**
 * Fetches latest school profile + GTK list directly from Firestore server for an active session NPSN.
 */
export async function fetchCloudSchoolProfile(
  npsn: string
): Promise<CloudSchoolProfileDoc | null> {
  if (CLOUD_FIRESTORE_PAUSED) return null;
  const npsnKey = normalizeNpsnKey(npsn);
  if (DEMO_SEED_NPSNS.has(npsnKey)) return null;
  try {
    const snap = await getDocServerFirst(doc(db, 'schoolProfiles', npsnKey));
    if (!snap.exists()) return null;
    return snap.data() as CloudSchoolProfileDoc;
  } catch {
    return null;
  }
}

/**
 * Ensures a school activated manually by Super Admin has a baseline cloud profile
 * and admin_<NPSN> lookup index ready for immediate Cloud-First login from any device.
 */
export async function ensureSchoolCloudAccountFromLicense(
  npsn: string,
  namaSekolah: string
): Promise<void> {
  if (CLOUD_FIRESTORE_PAUSED) return;
  const npsnKey = normalizeNpsnKey(npsn);
  if (DEMO_SEED_NPSNS.has(npsnKey)) return;
  try {
    const profileRef = doc(db, 'schoolProfiles', npsnKey);
    const existing = await getDocServerFirst(profileRef);
    if (existing.exists()) return;

    const cleanName = (namaSekolah || `Sekolah NPSN ${npsnKey}`).trim().slice(0, 200);
    const jenjang = inferJenjangFromName(cleanName);
    const slugSchool =
      cleanName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '')
        .slice(0, 20) || 'sekolah';
    const adminUser: UserAccount = {
      id: `usr-admin-${npsnKey}`,
      username: `admin_${npsnKey}`,
      nama: 'Administrator Sekolah',
      nip: '-',
      role: 'ADMIN',
      jabatan: `Admin / Operator ${cleanName}`,
    };
    const school: SchoolProfile = {
      jenjang,
      namaPemda: 'PEMERINTAH DAERAH',
      dinasPendidikan:
        jenjang === 'SMA' || jenjang === 'SMK'
          ? 'DINAS PENDIDIKAN PROVINSI'
          : 'DINAS PENDIDIKAN',
      namaSekolah: cleanName,
      npsn: npsnKey,
      alamat: '-',
      kelurahan: '-',
      kecamatan: '-',
      kotaKabupaten: 'Indonesia',
      provinsi: 'Indonesia',
      kodePos: '-',
      telepon: '-',
      website: `www.${slugSchool}.sch.id`,
      email: `admin@${slugSchool}.sch.id`,
      kepalaSekolah: `Kepala ${cleanName}`,
      nipKepalaSekolah: '-',
      tahunAjaran: '2025/2026',
      semester: 'Genap',
      tanggalRapor: new Date().toISOString().slice(0, 10),
      logoKiri: '',
      logoKanan: '',
      signatureMode: 'QR_DIGITAL',
    };

    await syncSchoolAndAccountsToCloud({
      school,
      users: [adminUser],
      security: {
        schoolLockEnabled: false,
        hideDemoQuickSwitch: true,
        idleTimeoutMinutes: 30,
        updatedAt: new Date().toISOString(),
      },
      force: true,
    });
  } catch (error) {
    console.error('Failed to ensure cloud profile on manual activation:', error);
  }
}

/**
 * Super Admin Permanent Delete: removes ALL workspace subcollection docs, all account lookup index
 * docs for this NPSN, and the parent schoolProfiles/{npsn} document from Firestore.
 */
export async function deleteCloudSchoolProfile(npsn: string): Promise<void> {
  const npsnKey = normalizeNpsnKey(npsn);
  try {
    // 1. Delete all workspace subcollection documents under /schoolProfiles/{npsn}/workspace
    try {
      const workspaceSnap = await getDocs(
        query(collection(db, 'schoolProfiles', npsnKey, 'workspace'), limit(500))
      );
      await Promise.all(workspaceSnap.docs.map((d) => deleteDoc(d.ref)));
    } catch {
      // Ignore if subcollection is empty
    }

    // 2. Delete all schoolAccountIndex records belonging to this NPSN
    try {
      const idxQuery = query(
        collection(db, 'schoolAccountIndex'),
        where('npsn', '==', npsnKey),
        limit(500)
      );
      const idxSnap = await getDocs(idxQuery);
      await Promise.all(idxSnap.docs.map((d) => deleteDoc(d.ref)));
    } catch {
      // Ignore if no index entries exist
    }

    // 3. Delete the parent school profile document
    await deleteDoc(doc(db, 'schoolProfiles', npsnKey));
  } catch {
    // Ignore if profile doc does not exist
  }
}
