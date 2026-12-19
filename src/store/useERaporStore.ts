import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ALL_SUBJECTS,
  createInitialSeedState,
  DEFAULT_SECURITY_CONFIG,
  EKSKUL_OPTIONS,
  INITIAL_PKL_PARTNERS,
} from '../data/seeder';
import {
  AttendanceStatus,
  ClassRoom,
  DailyAttendanceSheet,
  EkskulPembinaAssignment,
  EkskulPembinaScope,
  ERaporState,
  Jenjang,
  MasterCPTP,
  NilaiP5,
  PaudNarasiRecord,
  PklPartner,
  PredikatEkskul,
  QrAttendanceSession,
  QrScanMode,
  QrStudentScanRecord,
  SchoolProfile,
  SchoolSecurityConfig,
  Student,
  StudentPklRecord,
  StudentSubjectGrade,
  StudentWaliRecord,
  SyncPacketType,
  SyncQueueItem,
  SyncTransferLog,
  TeacherPlotting,
  ToastMessage,
  TujuanPembelajaran,
  UserAccount,
  UserRole,
} from '../types/erapor';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import {
  normalizeRombelLookupKey,
  ParsedDapodikGTK,
  ParsedDapodikStudent,
} from '../utils/dapodikParser';
import {
  computeDurationMinutes,
  getCurrentLocalTimeHMS,
  resolveQrStudentStatus,
} from '../utils/qrAttendanceUtils';
import {
  computeNilaiAkhir,
  computePklFinalScore,
  generateCapaianDeskripsi,
  generatePklDeskripsi,
  getDefaultKenaikanForClass,
} from '../utils/raporUtils';
import {
  computeSha256Hex,
  hashRolePin,
  isSafeImageDataUrl,
  safeJsonParse,
} from '../utils/securityUtils';
import {
  buildCleanProductionClassesForJenjang,
  buildJenjangWorkspaceData,
  SAMPLE_DEMO_STUDENT_NAMES,
} from '../utils/jenjangPresetBuilder';
import { normalizeNpsnKey } from '../utils/licenseConfig';
import {
  getApplicableTPsForClass,
  resolveSyncedTargetsForMaster,
} from '../utils/cptpAutomation';
import { buildDefaultMasterCPTPForJenjang } from '../utils/jenjangCptpCatalog';
import {
  checkSchoolExistsInCloud,
  checkUsernameAvailabilityInCloud,
  CLOUD_FIRESTORE_PAUSED,
  CloudSchoolProfileDoc,
  computeWorkspaceSignatures,
  DEMO_SEED_NPSNS,
  ensureSchoolLicenseDemoInCloud,
  fetchFullCloudSchoolWorkspace,
  FullCloudSchoolWorkspaceResult,
  getAccountLookupIdentifiers,
  lookupCloudAccountForLogin,
  mergeClassGradesNonDestructive,
  resolveScopedClassIdsForUser,
  saveClassGradesSafeToCloud,
  SchoolWorkspaceDoc,
  subscribeCloudSchoolWorkspace,
  syncSchoolAndAccountsToCloud,
  syncWorkspaceDeltasToCloud,
  toSafeClassDocId,
} from '../services/cloudSchoolService';

export interface MasterCpTpBulkResult {
  importedTpCount: number;
  addedTpCount: number;
  totalTpCount: number;
  subjectCount: number;
  ekskulCount: number;
  syncedClassCount: number;
  syncedTeacherCount: number;
  fasesDetected: string[];
  tingkatsDetected: string[];
  syncedClassesByTingkat: Record<string, number>;
  perTargetSync: Record<
    string,
    {
      classCount: number;
      teacherCount: number;
      totalTp: number;
      fases: string[];
      tingkats: string[];
      classesByTingkat: Record<string, number>;
    }
  >;
}

const LEGACY_STORAGE_KEY = 'erapor_km_2025_1_state_v1';
const LEGACY_SCHOOL_STORAGE_PREFIX = 'erapor_km_2025_1_school_';
const LEGACY_AUTH_STORAGE_KEY = 'erapor_km_2025_1_auth_v1';
const LEGACY_AUTH_ROLE_STORAGE_KEY = 'erapor_km_2025_1_auth_role_v1';
const LIGHTWEIGHT_SESSION_KEY = 'erapor_km_2025_1_session_v2';
const CLOUD_TAB_CACHE_KEY = 'erapor_cloud_tab_cache_v1';
const CLOUD_TAB_CACHE_TTL_MS = 15 * 60 * 1000; // 15 menit (bebas baca ulang saat keluar-masuk WA di HP)

interface CloudTabCachePayload {
  npsn: string;
  userId: string;
  cachedAt: number;
  state: ERaporState;
}

function loadCloudTabCache(npsn: string, userId: string): ERaporState | null {
  try {
    const raw = sessionStorage.getItem(CLOUD_TAB_CACHE_KEY);
    if (!raw) return null;
    const parsed = safeJsonParse<CloudTabCachePayload>(raw);
    if (
      !parsed ||
      normalizeNpsnKey(parsed.npsn) !== normalizeNpsnKey(npsn) ||
      parsed.userId !== userId ||
      typeof parsed.cachedAt !== 'number' ||
      Date.now() - parsed.cachedAt > CLOUD_TAB_CACHE_TTL_MS ||
      !parsed.state ||
      !parsed.state.school ||
      !Array.isArray(parsed.state.users)
    ) {
      return null;
    }
    return parsed.state;
  } catch {
    return null;
  }
}

function saveCloudTabCache(npsn: string, userId: string, nextState: ERaporState): void {
  const cleanNpsn = normalizeNpsnKey(npsn);
  if (!cleanNpsn || !userId || DEMO_SEED_NPSNS.has(cleanNpsn)) return;
  try {
    const payload: CloudTabCachePayload = {
      npsn: cleanNpsn,
      userId,
      cachedAt: Date.now(),
      state: {
        ...nextState,
        syncLogs: (nextState.syncLogs ?? []).slice(0, 20),
      },
    };
    sessionStorage.setItem(CLOUD_TAB_CACHE_KEY, JSON.stringify(payload));
  } catch {
    // Fallback without heavy logs/logos if sessionStorage nears quota
    try {
      const compact: CloudTabCachePayload = {
        npsn: cleanNpsn,
        userId,
        cachedAt: Date.now(),
        state: {
          ...nextState,
          school: {
            ...nextState.school,
            logoKiri:
              (nextState.school.logoKiri ?? '').length > 150_000 ? '' : nextState.school.logoKiri,
            logoKanan:
              (nextState.school.logoKanan ?? '').length > 150_000 ? '' : nextState.school.logoKanan,
          },
          syncLogs: [],
          syncQueue: [],
        },
      };
      sessionStorage.setItem(CLOUD_TAB_CACHE_KEY, JSON.stringify(compact));
    } catch {
      // Ignore storage quota restrictions cleanly
    }
  }
}

function clearCloudTabCache(): void {
  try {
    sessionStorage.removeItem(CLOUD_TAB_CACHE_KEY);
  } catch {
    // Ignore
  }
}
const LOCAL_OFFLINE_WORKSPACE_KEY = 'erapor_offline_workspace_v1';
const OFFLINE_IDB_NAME = 'erapor_offline_idb_v1';
const OFFLINE_IDB_STORE = 'workspace';
const OFFLINE_IDB_KEY = 'active_school';

function openOfflineIdb(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    try {
      if (typeof indexedDB === 'undefined') {
        resolve(null);
        return;
      }
      const req = indexedDB.open(OFFLINE_IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(OFFLINE_IDB_STORE)) {
          db.createObjectStore(OFFLINE_IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function saveOfflineWorkspaceToIdb(nextState: ERaporState): Promise<void> {
  try {
    const db = await openOfflineIdb();
    if (!db) return;
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(OFFLINE_IDB_STORE, 'readwrite');
        tx.objectStore(OFFLINE_IDB_STORE).put(nextState, OFFLINE_IDB_KEY);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
    db.close();
  } catch {
    // Ignore IndexedDB restrictions cleanly
  }
}

async function loadOfflineWorkspaceFromIdb(): Promise<ERaporState | null> {
  try {
    const db = await openOfflineIdb();
    if (!db) return null;
    const result = await new Promise<ERaporState | null>((resolve) => {
      try {
        const tx = db.transaction(OFFLINE_IDB_STORE, 'readonly');
        const req = tx.objectStore(OFFLINE_IDB_STORE).get(OFFLINE_IDB_KEY);
        req.onsuccess = () => {
          const val = req.result as ERaporState | undefined;
          if (
            val &&
            val.school &&
            Array.isArray(val.users) &&
            Array.isArray(val.classes) &&
            Array.isArray(val.students)
          ) {
            resolve(val);
          } else {
            resolve(null);
          }
        };
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
    db.close();
    return result;
  } catch {
    return null;
  }
}

async function clearOfflineWorkspaceStorage(): Promise<void> {
  try {
    localStorage.removeItem(LOCAL_OFFLINE_WORKSPACE_KEY);
  } catch {
    // Ignore
  }
  try {
    const db = await openOfflineIdb();
    if (!db) return;
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(OFFLINE_IDB_STORE, 'readwrite');
        tx.objectStore(OFFLINE_IDB_STORE).delete(OFFLINE_IDB_KEY);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
    db.close();
  } catch {
    // Ignore
  }
}

function loadOfflineWorkspace(): ERaporState | null {
  try {
    const raw = localStorage.getItem(LOCAL_OFFLINE_WORKSPACE_KEY);
    if (!raw) return null;
    const parsed = safeJsonParse<ERaporState>(raw);
    if (
      !parsed ||
      !parsed.school ||
      !Array.isArray(parsed.users) ||
      !Array.isArray(parsed.classes) ||
      !Array.isArray(parsed.students)
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function saveOfflineWorkspace(nextState: ERaporState): void {
  const nextNpsn = normalizeNpsnKey(nextState.school?.npsn);
  // CRITICAL GUARD: Never overwrite a saved real school in local storage with a demo seed placeholder!
  if (!nextNpsn || DEMO_SEED_NPSNS.has(nextNpsn)) {
    const existing = loadOfflineWorkspace();
    if (existing && !DEMO_SEED_NPSNS.has(normalizeNpsnKey(existing.school?.npsn))) {
      return;
    }
  }

  // Always mirror full uncompressed state (including logos & all grades) to IndexedDB (no 5MB cap)
  void saveOfflineWorkspaceToIdb(nextState);

  try {
    localStorage.setItem(LOCAL_OFFLINE_WORKSPACE_KEY, JSON.stringify(nextState));
    return;
  } catch {
    // Fallback 1: trim syncLogs & syncQueue to stay within 5MB localStorage quota
  }
  try {
    const trimmedLogs: ERaporState = {
      ...nextState,
      syncLogs: [],
      syncQueue: [],
    };
    localStorage.setItem(LOCAL_OFFLINE_WORKSPACE_KEY, JSON.stringify(trimmedLogs));
    return;
  } catch {
    // Fallback 2: omit oversized Base64 logos only in localStorage persistence (IndexedDB still keeps full logos!)
  }
  try {
    const compactState: ERaporState = {
      ...nextState,
      school: {
        ...nextState.school,
        logoKiri:
          (nextState.school.logoKiri ?? '').length > 150_000 ? '' : nextState.school.logoKiri,
        logoKanan:
          (nextState.school.logoKanan ?? '').length > 150_000 ? '' : nextState.school.logoKanan,
      },
      syncLogs: [],
      syncQueue: [],
    };
    localStorage.setItem(LOCAL_OFFLINE_WORKSPACE_KEY, JSON.stringify(compactState));
  } catch {
    // IndexedDB mirror above still retains the full workspace safely
  }
}

interface LightweightAuthSession {
  userId: string;
  npsn: string;
  role: UserRole | null;
  isDemo?: boolean;
}

function purgeLegacyLocalStorageData(): void {
  try {
    localStorage.removeItem(LEGACY_STORAGE_KEY);
    localStorage.removeItem(LEGACY_AUTH_STORAGE_KEY);
    localStorage.removeItem(LEGACY_AUTH_ROLE_STORAGE_KEY);
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(LEGACY_SCHOOL_STORAGE_PREFIX)) {
        keysToRemove.push(k);
      }
    }
    keysToRemove.forEach((k) => localStorage.removeItem(k));
  } catch {
    // Ignore storage access restrictions
  }
}

function loadLightweightSession(): LightweightAuthSession | null {
  try {
    const raw = localStorage.getItem(LIGHTWEIGHT_SESSION_KEY);
    if (!raw) return null;
    const parsed = safeJsonParse<LightweightAuthSession>(raw);
    if (!parsed || typeof parsed.userId !== 'string' || typeof parsed.npsn !== 'string') {
      return null;
    }
    const cleanNpsn = normalizeNpsnKey(parsed.npsn);
    if (cleanNpsn.length < 4) return null;
    const validRole: UserRole | null =
      parsed.role === 'ADMIN' || parsed.role === 'GURU' || parsed.role === 'WALI_KELAS'
        ? parsed.role
        : null;
    return {
      userId: parsed.userId,
      npsn: cleanNpsn,
      role: validRole,
      isDemo: Boolean(parsed.isDemo) || DEMO_SEED_NPSNS.has(cleanNpsn),
    };
  } catch {
    return null;
  }
}

function saveLightweightSession(session: LightweightAuthSession | null): void {
  try {
    if (!session) {
      localStorage.removeItem(LIGHTWEIGHT_SESSION_KEY);
      return;
    }
    localStorage.setItem(LIGHTWEIGHT_SESSION_KEY, JSON.stringify(session));
  } catch {
    // Ignore storage access restrictions
  }
}

const UNSAVED_GRADE_DRAFT_PREFIX = 'erapor_unsaved_grades_v1::';

interface UnsavedGradeDraftVault {
  updatedAt: string;
  byClass: Record<
    string,
    {
      touchedSubjectIds: string[];
      grades: StudentSubjectGrade[];
    }
  >;
}

function getUnsavedGradeDraftKey(npsn: string, userId: string): string {
  return `${UNSAVED_GRADE_DRAFT_PREFIX}${normalizeNpsnKey(npsn)}::${userId}`;
}

function loadUnsavedGradeDraftVault(npsn: string, userId: string): UnsavedGradeDraftVault | null {
  try {
    if (!npsn || !userId || DEMO_SEED_NPSNS.has(normalizeNpsnKey(npsn))) return null;
    const raw = localStorage.getItem(getUnsavedGradeDraftKey(npsn, userId));
    if (!raw) return null;
    const parsed = safeJsonParse<UnsavedGradeDraftVault>(raw);
    if (!parsed || typeof parsed.byClass !== 'object' || !parsed.byClass) return null;
    return parsed;
  } catch {
    return null;
  }
}

function saveUnsavedGradeDraftForClass(
  npsn: string,
  userId: string | null,
  classId: string,
  touchedSubjectIds: Set<string>,
  allGrades: StudentSubjectGrade[]
): void {
  try {
    const cleanNpsn = normalizeNpsnKey(npsn);
    if (!userId || !classId || !cleanNpsn || DEMO_SEED_NPSNS.has(cleanNpsn)) return;
    if (touchedSubjectIds.size === 0) return;

    const relevantGrades = allGrades.filter(
      (g) => g.classId === classId && touchedSubjectIds.has(g.subjectId)
    );
    const existing = loadUnsavedGradeDraftVault(cleanNpsn, userId) ?? {
      updatedAt: new Date().toISOString(),
      byClass: {},
    };
    existing.updatedAt = new Date().toISOString();
    existing.byClass[classId] = {
      touchedSubjectIds: Array.from(touchedSubjectIds),
      grades: relevantGrades,
    };
    localStorage.setItem(getUnsavedGradeDraftKey(cleanNpsn, userId), JSON.stringify(existing));
  } catch {
    // Ignore quota or storage restriction errors cleanly
  }
}

function clearUnsavedGradeDraftForClass(
  npsn: string,
  userId: string | null,
  classId: string
): void {
  try {
    const cleanNpsn = normalizeNpsnKey(npsn);
    if (!userId || !classId || !cleanNpsn || DEMO_SEED_NPSNS.has(cleanNpsn)) return;
    const existing = loadUnsavedGradeDraftVault(cleanNpsn, userId);
    if (!existing || !existing.byClass[classId]) return;
    delete existing.byClass[classId];
    if (Object.keys(existing.byClass).length === 0) {
      localStorage.removeItem(getUnsavedGradeDraftKey(cleanNpsn, userId));
    } else {
      existing.updatedAt = new Date().toISOString();
      localStorage.setItem(getUnsavedGradeDraftKey(cleanNpsn, userId), JSON.stringify(existing));
    }
  } catch {
    // Ignore storage access restrictions
  }
}

function mergeUnsavedGradeDraftsIntoState(
  npsn: string,
  userId: string,
  hydrated: ERaporState
): {
  state: ERaporState;
  recoveredClassIds: string[];
  recoveredSubjectsByClass: Record<string, Set<string>>;
} {
  const vault = loadUnsavedGradeDraftVault(npsn, userId);
  if (!vault) {
    return { state: hydrated, recoveredClassIds: [], recoveredSubjectsByClass: {} };
  }

  let nextGrades = hydrated.grades;
  const recoveredClassIds: string[] = [];
  const recoveredSubjectsByClass: Record<string, Set<string>> = {};

  for (const [classId, entry] of Object.entries(vault.byClass)) {
    if (!entry || !Array.isArray(entry.grades) || entry.grades.length === 0) continue;
    const cls = hydrated.classes.find((c) => c.id === classId);
    if (cls?.isLockedByAdmin) continue;

    const touchedSet = new Set(entry.touchedSubjectIds ?? []);
    if (touchedSet.size === 0) {
      for (const g of entry.grades) {
        if (g.subjectId) touchedSet.add(g.subjectId);
      }
    }
    if (touchedSet.size === 0) continue;

    const serverClassGrades = nextGrades.filter((g) => g.classId === classId);
    const mergedClassGrades = mergeClassGradesNonDestructive({
      serverItems: serverClassGrades,
      localItems: entry.grades,
      touchedSubjectIds: touchedSet,
    });

    nextGrades = [...nextGrades.filter((g) => g.classId !== classId), ...mergedClassGrades];
    recoveredClassIds.push(classId);
    recoveredSubjectsByClass[classId] = touchedSet;
  }

  if (recoveredClassIds.length === 0) {
    return { state: hydrated, recoveredClassIds: [], recoveredSubjectsByClass: {} };
  }

  return {
    state: { ...hydrated, grades: nextGrades },
    recoveredClassIds,
    recoveredSubjectsByClass,
  };
}

function inferJenjangFromSchoolName(namaSekolah: string): Jenjang {
  const upper = (namaSekolah || '').toUpperCase();
  if (/\b(PAUD|TK|RA|KB|SPS|TPA)\b/.test(upper)) return 'PAUD';
  if (/\b(SMK|MAK)\b/.test(upper)) return 'SMK';
  if (/\b(SMA|MA|SLTA)\b/.test(upper)) return 'SMA';
  if (/\b(SMP|MTS|SLTP)\b/.test(upper)) return 'SMP';
  if (/\b(SD|MI|SDN|SDS|MIN)\b/.test(upper)) return 'SD';
  return 'SMA';
}

function hydrateStateFromCloudWorkspace(params: {
  npsn: string;
  profile: CloudSchoolProfileDoc;
  cloudWorkspace: FullCloudSchoolWorkspaceResult;
  primaryUser: UserAccount;
}): ERaporState {
  const { npsn, profile, cloudWorkspace, primaryUser } = params;
  const npsnKey = normalizeNpsnKey(npsn);
  const freshSeed = createInitialSeedState();

  const resolvedSchool: SchoolProfile = {
    ...freshSeed.school,
    ...profile.school,
    npsn: npsnKey,
    logoKiri: isSafeImageDataUrl(profile.school.logoKiri) ? profile.school.logoKiri : '',
    logoKanan: isSafeImageDataUrl(profile.school.logoKanan) ? profile.school.logoKanan : '',
    signatureMode: profile.school.signatureMode ?? 'QR_DIGITAL',
  };

  const resolvedSecurity: SchoolSecurityConfig = {
    ...DEFAULT_SECURITY_CONFIG,
    ...(profile.security ?? {}),
  };

  const cleanBase = buildJenjangWorkspaceData({
    jenjang: resolvedSchool.jenjang,
    namaSekolah: resolvedSchool.namaSekolah,
    npsn: npsnKey,
    kotaKabupaten: resolvedSchool.kotaKabupaten || 'Indonesia',
    namaAdmin: primaryUser.nama,
    nipAdmin: primaryUser.nip,
    existingAdminUser: primaryUser,
  });

  const ws = cloudWorkspace.workspace;

  // Always preserve full multi-jenjang subject & ekskul catalogs merged with school-defined items
  const cloudSubjects = ws?.subjects ?? [];
  const existingSubjIds = new Set(cloudSubjects.map((s) => s.id));
  const mergedSubjects = [
    ...cloudSubjects,
    ...ALL_SUBJECTS.filter((s) => !existingSubjIds.has(s.id)),
  ];

  const defaultEkskulById = new Map(EKSKUL_OPTIONS.map((e) => [e.id, e]));
  const cloudEkskuls = (ws?.ekskulOptions ?? []).map((e) => ({
    ...e,
    kode: e.kode ?? defaultEkskulById.get(e.id)?.kode,
  }));
  const existingEkskulIds = new Set(cloudEkskuls.map((e) => e.id));
  const mergedEkskuls = [
    ...cloudEkskuls,
    ...EKSKUL_OPTIONS.filter((e) => !existingEkskulIds.has(e.id)),
  ];

  return {
    school: resolvedSchool,
    users: profile.users,
    subjects: mergedSubjects,
    ekskulOptions: mergedEkskuls,
    classes: cloudWorkspace.hasMasterDoc ? ws?.classes ?? [] : cleanBase.classes,
    students: ws?.students ?? [],
    masterCPTP: cloudWorkspace.hasCptpDoc ? ws?.masterCPTP ?? [] : cleanBase.masterCPTP,
    plottings: ws?.plottings ?? [],
    ekskulPlottings: ws?.ekskulPlottings ?? [],
    grades: ws?.grades ?? [],
    waliRecords: ws?.waliRecords ?? [],
    p5Projects:
      ws?.p5Projects && ws.p5Projects.length > 0 ? ws.p5Projects : freshSeed.p5Projects,
    paudRecords: ws?.paudRecords ?? [],
    pklPartners: ws?.pklPartners ?? [],
    pklRecords: ws?.pklRecords ?? [],
    dailyAttendances: ws?.dailyAttendances ?? [],
    qrAttendanceSessions: ws?.qrAttendanceSessions ?? [],
    security: resolvedSecurity,
    syncQueue: [],
    syncLogs: [],
  };
}

export const ROLE_TAB_LABELS: Record<UserRole, string> = {
  ADMIN: 'Admin',
  GURU: 'Guru Mapel',
  WALI_KELAS: 'Wali Kelas',
};

export function getUserAuthorizedRoles(user: UserAccount, state: ERaporState): UserRole[] {
  const roles: UserRole[] = [];
  if (user.role === 'ADMIN') {
    roles.push('ADMIN');
  }

  const hasTeachingOrEkskul =
    user.role === 'GURU' ||
    state.plottings.some((p) => p.teacherId === user.id) ||
    state.ekskulPlottings.some((e) => e.teacherId === user.id) ||
    Boolean(user.isPembinaEkskul) ||
    Boolean(user.isKoordinatorKokurikuler);
  if (hasTeachingOrEkskul) {
    roles.push('GURU');
  }

  const hasWaliAssignment =
    user.role === 'WALI_KELAS' ||
    Boolean(user.isWaliKelas) ||
    state.classes.some((c) => c.waliKelasId === user.id);
  if (hasWaliAssignment) {
    roles.push('WALI_KELAS');
  }

  return roles;
}

export function getAccessibleClassesForUser(
  user: UserAccount | null,
  state: ERaporState,
  options?: {
    activeSessionRole?: UserRole | null;
    excludePaud?: boolean;
    onlyPaud?: boolean;
    allowKoordinatorP5All?: boolean;
    allowTeacherPlottedClasses?: boolean;
  }
): ClassRoom[] {
  let base = state.classes;
  if (options?.excludePaud) {
    base = base.filter((c) => c.jenjang !== 'PAUD');
  } else if (options?.onlyPaud) {
    base = base.filter((c) => c.jenjang === 'PAUD');
  }

  if (!user) return [];
  if (user.role === 'ADMIN') return base;
  if (options?.allowKoordinatorP5All && user.isKoordinatorKokurikuler) return base;

  const isWaliOf = (c: ClassRoom) =>
    c.waliKelasId === user.id || (Boolean(user.waliKelasId) && user.waliKelasId === c.id);

  if (options?.allowTeacherPlottedClasses && options.activeSessionRole === 'GURU') {
    const plottedClassIds = new Set(
      state.plottings.filter((p) => p.teacherId === user.id).map((p) => p.classId)
    );
    return base.filter((c) => plottedClassIds.has(c.id) || isWaliOf(c));
  }

  return base.filter(isWaliOf);
}

async function hashPersonalUserPin(userId: string, pin: string): Promise<string> {
  return computeSha256Hex(`ERAPOR_USER_PIN_V1::${userId}::${pin.trim()}`);
}

function loadInitialState(): ERaporState {
  if (CLOUD_FIRESTORE_PAUSED) {
    return loadOfflineWorkspace() ?? createInitialSeedState();
  }
  // Full-Cloud Architecture: never load school master/grades from localStorage.
  // In-memory baseline starts fresh; authenticated real schools hydrate 100% from Firestore server.
  return createInitialSeedState();
}

export function resolveEkskulAssignedClasses(
  assignment: EkskulPembinaAssignment,
  classes: ClassRoom[]
): ClassRoom[] {
  const nonPaud = classes.filter((c) => c.jenjang !== 'PAUD');
  if (assignment.scopeType === 'ALL_NON_PAUD') {
    return nonPaud;
  }
  if (assignment.scopeType === 'TINGKAT') {
    return nonPaud.filter((c) => c.tingkat === assignment.tingkat);
  }
  const idSet = new Set(assignment.classIds);
  return nonPaud.filter((c) => idSet.has(c.id));
}

export function generateEkskulDeskripsi(
  ekskulId: string,
  namaEkskul: string,
  predikat: PredikatEkskul
): string {
  const isPramuka = ekskulId === 'eks-pramuka' || namaEkskul.toLowerCase().includes('pramuka');

  if (isPramuka) {
    switch (predikat) {
      case 'Sangat Baik':
        return 'Sangat aktif dan disiplin dalam latihan rutin Pendidikan Kepramukaan, terampil dalam tali-temali, sandi, dan P3K, serta menunjukkan jiwa kepemimpinan regu dan pengamalan Dasa Darma yang teladan.';
      case 'Baik':
        return 'Aktif mengikuti kegiatan latihan rutin Pendidikan Kepramukaan, mampu bekerja sama dengan baik dalam regu, serta menunjukkan kedisiplinan dan tanggung jawab sesuai nilai Dasa Darma.';
      case 'Cukup':
        return 'Mengikuti kegiatan Pendidikan Kepramukaan cukup baik, namun perlu meningkatkan konsistensi kehadiran latihan rutin serta keberanian berpartisipasi dalam tugas kelompok regu.';
      case 'Kurang':
        return 'Perlu pendampingan dan motivasi lebih lanjut untuk aktif mengikuti latihan rutin Pendidikan Kepramukaan serta membiasakan sikap disiplin dalam kegiatan regu.';
    }
  }

  switch (predikat) {
    case 'Sangat Baik':
      return `Menunjukkan antusiasme, keterampilan, dan prestasi yang sangat menonjol dalam kegiatan ${namaEkskul} serta menjadi teladan positif bagi anggota lainnya.`;
    case 'Baik':
      return `Aktif berpartisipasi dalam kegiatan ${namaEkskul} dengan sikap disiplin, kooperatif, dan menunjukkan perkembangan keterampilan yang baik.`;
    case 'Cukup':
      return `Cukup aktif mengikuti kegiatan ${namaEkskul}; perlu meningkatkan ketekunan latihan agar penguasaan keterampilan semakin optimal.`;
    case 'Kurang':
      return `Perlu bimbingan dan peningkatan kehadiran secara rutin dalam kegiatan ${namaEkskul}.`;
  }
}

export interface StudentAttendanceSummary {
  hadir: number;
  sakit: number;
  izin: number;
  alpa: number;
  totalHari: number;
  persentase: number;
}

export function computeStudentAttendanceTotals(
  sheets: DailyAttendanceSheet[],
  classId: string,
  studentId: string
): StudentAttendanceSummary {
  let hadir = 0;
  let sakit = 0;
  let izin = 0;
  let alpa = 0;

  for (const sheet of sheets) {
    if (sheet.classId !== classId) continue;
    const entry = sheet.entries[studentId];
    if (!entry) continue;
    if (entry.status === 'H') hadir++;
    else if (entry.status === 'S') sakit++;
    else if (entry.status === 'I') izin++;
    else if (entry.status === 'A') alpa++;
  }

  const totalHari = hadir + sakit + izin + alpa;
  const persentase = totalHari > 0 ? Math.round((hadir / totalHari) * 1000) / 10 : 0;

  return { hadir, sakit, izin, alpa, totalHari, persentase };
}

function applyStudentAttendanceToRecords(
  prev: ERaporState,
  classId: string,
  studentIds: string[],
  sheets: DailyAttendanceSheet[]
): Pick<ERaporState, 'waliRecords' | 'paudRecords'> {
  const cls = prev.classes.find((c) => c.id === classId);
  if (!cls) {
    return { waliRecords: prev.waliRecords, paudRecords: prev.paudRecords };
  }

  if (cls.jenjang === 'PAUD') {
    const nextPaud = [...prev.paudRecords];
    for (const studentId of studentIds) {
      const summary = computeStudentAttendanceTotals(sheets, classId, studentId);
      const idx = nextPaud.findIndex((p) => p.studentId === studentId);
      if (idx >= 0) {
        nextPaud[idx] = {
          ...nextPaud[idx],
          sakit: summary.sakit,
          izin: summary.izin,
          alpa: summary.alpa,
        };
      }
    }
    return { waliRecords: prev.waliRecords, paudRecords: nextPaud };
  }

  const nextWali = [...prev.waliRecords];
  for (const studentId of studentIds) {
    const summary = computeStudentAttendanceTotals(sheets, classId, studentId);
    const idx = nextWali.findIndex((r) => r.studentId === studentId);
    if (idx >= 0) {
      nextWali[idx] = {
        ...nextWali[idx],
        sakit: summary.sakit,
        izin: summary.izin,
        alpa: summary.alpa,
        attendanceManualOverride: false,
      };
    } else {
      nextWali.push({
        studentId,
        classId,
        ekskul: [
          {
            ekskulId: 'eks-pramuka',
            namaEkskul: 'Pendidikan Kepramukaan',
            wajib: true,
            predikat: 'Baik',
            keterangan: 'Aktif mengikuti kegiatan kepramukaan rutin.',
          },
        ],
        p5: prev.p5Projects.map((proj) => ({
          projectId: proj.id,
          nilaiDimensi: Object.fromEntries(proj.dimensi.map((d) => [d.id, 'BSH' as NilaiP5])),
          catatanProses: 'Berpartisipasi aktif selama pelaksanaan projek P5.',
        })),
        sakit: summary.sakit,
        izin: summary.izin,
        alpa: summary.alpa,
        attendanceManualOverride: false,
        catatanWali: 'Terus tingkatkan semangat belajar dan kedisiplinan di sekolah.',
        keputusan: 'Naik Kelas',
        tujuanTingkat: 'Tingkat Berikutnya',
      });
    }
  }

  return { waliRecords: nextWali, paudRecords: prev.paudRecords };
}

export function useERaporStore() {
  const initialSessionRef = useRef<LightweightAuthSession | null>(loadLightweightSession());
  const [state, setState] = useState<ERaporState>(() => loadInitialState());
  const [currentUserId, setCurrentUserId] = useState<string | null>(() => {
    const s = initialSessionRef.current;
    if (!s) return null;
    if (CLOUD_FIRESTORE_PAUSED) {
      return s.userId;
    }
    return s.isDemo ? s.userId : null;
  });
  const [activeSessionRole, setActiveSessionRole] = useState<UserRole | null>(() => {
    const s = initialSessionRef.current;
    if (!s) return null;
    if (CLOUD_FIRESTORE_PAUSED) {
      return s.role;
    }
    return s.isDemo ? s.role : null;
  });
  const [isHydratingCloud, setIsHydratingCloud] = useState<boolean>(() => {
    if (CLOUD_FIRESTORE_PAUSED) return false;
    const s = initialSessionRef.current;
    return Boolean(s && !s.isDemo && !DEMO_SEED_NPSNS.has(s.npsn));
  });
  const [cloudSyncStatus, setCloudSyncStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>(
    'idle'
  );
  const [unsavedGradeClassIds, setUnsavedGradeClassIds] = useState<string[]>([]);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const onlineStatus = useOnlineStatus();
  const { isOnline } = onlineStatus;

  const latestStateRef = useRef<ERaporState>(state);
  latestStateRef.current = state;

  const lastCloudSyncSignatureRef = useRef<string>('');
  const lastWorkspaceSignaturesRef = useRef<Record<string, string>>({});
  const lastWrittenTimestampsRef = useRef<Record<string, string>>({});
  const recentWrittenTimestampsRef = useRef<Record<string, Set<string>>>({});
  const touchedGradeSubjectsByClassRef = useRef<Record<string, Set<string>>>({});
  const cloudWriteQueueRef = useRef<Promise<void>>(Promise.resolve());
  const knownSyncedClassIdsRef = useRef<Set<string>>(new Set());
  const allowedSyncedClassIdsRef = useRef<Set<string> | undefined>(undefined);
  const cloudReadyNpsnRef = useRef<string | null>(null);

  const recordSelfWrite = useCallback((docKey: string, updatedAt: string) => {
    if (!docKey || !updatedAt) return;
    const prevLatest = lastWrittenTimestampsRef.current[docKey];
    if (!prevLatest || updatedAt > prevLatest) {
      lastWrittenTimestampsRef.current[docKey] = updatedAt;
    }
    let set = recentWrittenTimestampsRef.current[docKey];
    if (!set) {
      set = new Set<string>();
      recentWrittenTimestampsRef.current[docKey] = set;
    }
    set.add(updatedAt);
    if (set.size > 40) {
      const oldest = set.values().next().value;
      if (oldest) set.delete(oldest);
    }
  }, []);

  const isOwnOrStaleWrite = useCallback((docKey: string, updatedAt: string): boolean => {
    if (!updatedAt) return false;
    if (recentWrittenTimestampsRef.current[docKey]?.has(updatedAt)) {
      return true;
    }
    const latestOwn = lastWrittenTimestampsRef.current[docKey];
    if (latestOwn && updatedAt <= latestOwn) {
      return true;
    }
    return false;
  }, []);

  const markGradeSubjectTouched = useCallback((classId: string, subjectId: string) => {
    if (!classId || !subjectId) return;
    let set = touchedGradeSubjectsByClassRef.current[classId];
    if (!set) {
      set = new Set<string>();
      touchedGradeSubjectsByClassRef.current[classId] = set;
    }
    set.add(subjectId);
    setUnsavedGradeClassIds((prev) => (prev.includes(classId) ? prev : [...prev, classId]));
  }, []);

  const enqueueCloudWrite = useCallback(<T,>(task: () => Promise<T>): Promise<T> => {
    const run = cloudWriteQueueRef.current.then(task, task);
    cloudWriteQueueRef.current = run.then(
      () => undefined,
      () => undefined
    );
    return run;
  }, []);

  const pushToast = useCallback(
    (type: ToastMessage['type'], title: string, description?: string) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, type, title, description }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4200);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const primeCloudSignatures = useCallback(
    (npsnKey: string, nextState: ERaporState, scopedAllowedClassIds?: Set<string>) => {
      allowedSyncedClassIdsRef.current = scopedAllowedClassIds;
      lastCloudSyncSignatureRef.current = JSON.stringify({
        npsn: npsnKey,
        school: nextState.school,
        users: nextState.users,
        security: nextState.security,
      });
      lastWorkspaceSignaturesRef.current = computeWorkspaceSignatures(
        npsnKey,
        nextState,
        scopedAllowedClassIds
      );
      knownSyncedClassIdsRef.current = scopedAllowedClassIds
        ? new Set(scopedAllowedClassIds)
        : new Set(nextState.classes.map((c) => c.id));
      touchedGradeSubjectsByClassRef.current = {};
      setUnsavedGradeClassIds([]);
      cloudReadyNpsnRef.current = npsnKey;
    },
    []
  );

  // Purge any legacy localStorage school dumps immediately on boot
  useEffect(() => {
    purgeLegacyLocalStorageData();
  }, []);

  // Persist entire local workspace cleanly while Firestore is paused so logout & refresh NEVER lose any data
  useEffect(() => {
    if (!CLOUD_FIRESTORE_PAUSED) return;
    const npsnNow = normalizeNpsnKey(state.school?.npsn);
    if (!npsnNow || DEMO_SEED_NPSNS.has(npsnNow)) return;
    const timer = window.setTimeout(() => {
      saveOfflineWorkspace(latestStateRef.current);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [state]);

  // Startup Hydration:
  // - When Firestore is paused: auto-recover full school workspace from IndexedDB if localStorage was evicted or lacked full logos
  // - When Firestore is active: pull 100% of school data live from Firestore server
  useEffect(() => {
    if (CLOUD_FIRESTORE_PAUSED) {
      setIsHydratingCloud(false);
      let cancelledIdb = false;
      void (async () => {
        const currentNpsn = normalizeNpsnKey(latestStateRef.current.school?.npsn);
        const idbState = await loadOfflineWorkspaceFromIdb();
        if (cancelledIdb || !idbState) return;
        const idbNpsn = normalizeNpsnKey(idbState.school?.npsn);
        if (!idbNpsn || DEMO_SEED_NPSNS.has(idbNpsn)) return;
        const needHydrateFromIdb =
          DEMO_SEED_NPSNS.has(currentNpsn) ||
          (currentNpsn === idbNpsn &&
            !latestStateRef.current.school.logoKiri &&
            Boolean(idbState.school.logoKiri));
        if (needHydrateFromIdb) {
          latestStateRef.current = idbState;
          setState(idbState);
          saveOfflineWorkspace(idbState);
        }
      })();
      return () => {
        cancelledIdb = true;
      };
    }
    const savedSession = initialSessionRef.current;
    if (!savedSession || savedSession.isDemo || DEMO_SEED_NPSNS.has(savedSession.npsn)) {
      setIsHydratingCloud(false);
      return;
    }

    // Zero-leak Mobile Tab-Reload Shield:
    // If Android Chrome reloaded the tab after the teacher switched to WhatsApp within 15 minutes,
    // hydrate instantaneously from sessionStorage with 0 Firestore reads & 0 Firestore writes!
    const cachedTabState = loadCloudTabCache(savedSession.npsn, savedSession.userId);
    if (cachedTabState) {
      const cachedUser = cachedTabState.users.find((u) => u.id === savedSession.userId);
      if (cachedUser) {
        const scopedIds = resolveScopedClassIdsForUser({
          user: cachedUser,
          classes: cachedTabState.classes,
          plottings: cachedTabState.plottings,
          ekskulPlottings: cachedTabState.ekskulPlottings,
        });
        const allowedSet = scopedIds !== null ? new Set(scopedIds) : undefined;
        primeCloudSignatures(savedSession.npsn, cachedTabState, allowedSet);

        const recovered = mergeUnsavedGradeDraftsIntoState(
          savedSession.npsn,
          cachedUser.id,
          cachedTabState
        );
        if (recovered.recoveredClassIds.length > 0) {
          for (const [cid, subSet] of Object.entries(recovered.recoveredSubjectsByClass)) {
            touchedGradeSubjectsByClassRef.current[cid] = subSet;
          }
          setUnsavedGradeClassIds(recovered.recoveredClassIds);
        }

        latestStateRef.current = recovered.state;
        setState(recovered.state);
        setCurrentUserId(cachedUser.id);
        const authRoles = getUserAuthorizedRoles(cachedUser, recovered.state);
        const validRole =
          savedSession.role && authRoles.includes(savedSession.role)
            ? savedSession.role
            : authRoles[0] ?? cachedUser.role;
        setActiveSessionRole(validRole);
        setIsHydratingCloud(false);
        return;
      }
    }

    let cancelled = false;
    setIsHydratingCloud(true);

    void (async () => {
      const cloudRes = await fetchFullCloudSchoolWorkspace(savedSession.npsn, {
        forUserId: savedSession.userId,
      });
      if (cancelled) return;

      if (!cloudRes.ok) {
        setIsHydratingCloud(false);
        pushToast(
          'error',
          'Gagal Memuat Data dari Server Cloud',
          cloudRes.error || 'Periksa koneksi internet Anda lalu coba masuk kembali.'
        );
        return;
      }

      if (!cloudRes.found || !cloudRes.profile) {
        saveLightweightSession(null);
        setCurrentUserId(null);
        setActiveSessionRole(null);
        setIsHydratingCloud(false);
        pushToast(
          'info',
          'Sesi Sekolah Berakhir',
          'Data sekolah tidak lagi tersedia di server. Silakan masuk kembali.'
        );
        return;
      }

      const matchedUser = cloudRes.profile.users.find((u) => u.id === savedSession.userId);
      if (!matchedUser) {
        saveLightweightSession(null);
        setCurrentUserId(null);
        setActiveSessionRole(null);
        setIsHydratingCloud(false);
        pushToast(
          'warning',
          'Akun Tidak Lagi Aktif',
          'Akun GTK Anda telah diubah atau dihapus oleh Admin Sekolah. Silakan masuk kembali.'
        );
        return;
      }

      const hydratedState = hydrateStateFromCloudWorkspace({
        npsn: savedSession.npsn,
        profile: cloudRes.profile,
        cloudWorkspace: cloudRes,
        primaryUser: matchedUser,
      });

      const scopedIds = resolveScopedClassIdsForUser({
        user: matchedUser,
        classes: hydratedState.classes,
        plottings: hydratedState.plottings,
        ekskulPlottings: hydratedState.ekskulPlottings,
      });
      const allowedSet = scopedIds !== null ? new Set(scopedIds) : undefined;

      primeCloudSignatures(savedSession.npsn, hydratedState, allowedSet);

      // Non-destructively restore any unsaved local grade drafts (zero Firestore reads/writes)
      // so refreshing or mobile app switching NEVER loses typed scores!
      const recovered = mergeUnsavedGradeDraftsIntoState(
        savedSession.npsn,
        matchedUser.id,
        hydratedState
      );
      if (recovered.recoveredClassIds.length > 0) {
        for (const [cid, subSet] of Object.entries(recovered.recoveredSubjectsByClass)) {
          touchedGradeSubjectsByClassRef.current[cid] = subSet;
        }
        setUnsavedGradeClassIds(recovered.recoveredClassIds);
        pushToast(
          'info',
          'Draft nilai yang belum tersimpan dipulihkan otomatis',
          'Nilai yang baru Anda ketik tetap aman saat refresh. Klik "Simpan Draft" atau "Kirim ke Wali Kelas" untuk menyimpan ke server.'
        );
      }

      setState(recovered.state);
      setCurrentUserId(matchedUser.id);
      const authRoles = getUserAuthorizedRoles(matchedUser, recovered.state);
      const validRole =
        savedSession.role && authRoles.includes(savedSession.role)
          ? savedSession.role
          : authRoles[0] ?? matchedUser.role;
      setActiveSessionRole(validRole);
      setIsHydratingCloud(false);

      // If school profile existed before workspace subcollection migration, persist baseline master/cptp now
      if (!cloudRes.hasMasterDoc || !cloudRes.hasCptpDoc) {
        const initWrite = await syncWorkspaceDeltasToCloud({
          npsn: savedSession.npsn,
          state: hydratedState,
          lastSignatures: {},
          allowedClassIds: allowedSet,
          onBeforeWrite: recordSelfWrite,
          forceAll: true,
        });
        if (initWrite.ok) {
          lastWorkspaceSignaturesRef.current = initWrite.nextSignatures;
          for (const [k, ts] of Object.entries(initWrite.writtenTimestamps)) {
            recordSelfWrite(k, ts);
          }
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [primeCloudSignatures, pushToast]);

  // Persist ONLY lightweight session metadata (userId + npsn + role — never school data!)
  useEffect(() => {
    if (isHydratingCloud) return;
    if (!currentUserId) {
      saveLightweightSession(null);
      return;
    }
    const npsnKey = normalizeNpsnKey(state.school.npsn);
    saveLightweightSession({
      userId: currentUserId,
      npsn: npsnKey,
      role: activeSessionRole,
      isDemo: DEMO_SEED_NPSNS.has(npsnKey),
    });
  }, [currentUserId, activeSessionRole, state.school.npsn, isHydratingCloud]);

  // Keep 15-min cloud tab-reload cache warm in sessionStorage so switching to WA/other apps never re-reads Firestore
  useEffect(() => {
    if (CLOUD_FIRESTORE_PAUSED || isHydratingCloud || !currentUserId) return;
    const npsnKey = normalizeNpsnKey(state.school.npsn);
    if (DEMO_SEED_NPSNS.has(npsnKey) || cloudReadyNpsnRef.current !== npsnKey) return;
    const timer = window.setTimeout(() => {
      saveCloudTabCache(npsnKey, currentUserId, latestStateRef.current);
    }, 500);
    return () => window.clearTimeout(timer);
  }, [currentUserId, isHydratingCloud, state]);

  // Zero-leak mode: NO persistent background onSnapshot WebSocket listeners.
  // Eliminates all reconnect reads when teachers/admins/wali switch between e-Rapor and WhatsApp on mobile.
  // Fresh server data is loaded once on login and anytime via 1-click "Muat Ulang Server".
  const activeRealtimeTarget = useMemo(() => {
    return { classIdsSig: '', docTypesSig: '' };
  }, []);

  useEffect(() => {
    if (!currentUserId || isHydratingCloud) return;
    const npsnKey = normalizeNpsnKey(state.school.npsn);
    if (DEMO_SEED_NPSNS.has(npsnKey)) return;
    if (cloudReadyNpsnRef.current !== npsnKey) return;

    const classIds = activeRealtimeTarget.classIdsSig
      ? activeRealtimeTarget.classIdsSig.split('|')
      : [];
    const classDocTypes = activeRealtimeTarget.docTypesSig
      ? (activeRealtimeTarget.docTypesSig.split('|') as (
          | 'students'
          | 'grades'
          | 'wali'
          | 'attendance'
        )[])
      : [];

    if (classIds.length === 0 || classDocTypes.length === 0) {
      return;
    }

    const unsubscribe = subscribeCloudSchoolWorkspace({
      npsn: npsnKey,
      classIds,
      classDocTypes,
      includeProfileAndMaster: false,
      isOwnOrStaleWrite,
      onProfileDeleted: () => {
        cloudReadyNpsnRef.current = null;
        allowedSyncedClassIdsRef.current = undefined;
        lastCloudSyncSignatureRef.current = '';
        lastWorkspaceSignaturesRef.current = {};
        lastWrittenTimestampsRef.current = {};
        recentWrittenTimestampsRef.current = {};
        touchedGradeSubjectsByClassRef.current = {};
        knownSyncedClassIdsRef.current = new Set();
        saveLightweightSession(null);
        setCurrentUserId(null);
        setActiveSessionRole(null);
        setState(createInitialSeedState());
        setCloudSyncStatus('idle');
        pushToast(
          'warning',
          'Data Sekolah Dihapus dari Server',
          'Profil sekolah ini telah dihapus oleh Super Admin. Sesi Anda diakhiri secara otomatis.'
        );
      },
      onProfileUpdate: (profileDoc) => {
        setState((prev) => {
          if (normalizeNpsnKey(prev.school.npsn) !== npsnKey) return prev;
          // Dirty-local guard: never clobber unsaved local profile/GTK edits waiting on debounce
          const localProfileSig = JSON.stringify({
            npsn: npsnKey,
            school: prev.school,
            users: prev.users,
            security: prev.security,
          });
          if (
            lastCloudSyncSignatureRef.current &&
            localProfileSig !== lastCloudSyncSignatureRef.current
          ) {
            return prev;
          }

          const nextSchool: SchoolProfile = {
            ...prev.school,
            ...profileDoc.school,
            npsn: npsnKey,
            logoKiri: isSafeImageDataUrl(profileDoc.school.logoKiri)
              ? profileDoc.school.logoKiri
              : prev.school.logoKiri,
            logoKanan: isSafeImageDataUrl(profileDoc.school.logoKanan)
              ? profileDoc.school.logoKanan
              : prev.school.logoKanan,
          };
          const nextUsers = profileDoc.users.length > 0 ? profileDoc.users : prev.users;
          const nextSecurity = profileDoc.security
            ? { ...DEFAULT_SECURITY_CONFIG, ...profileDoc.security }
            : prev.security;

          lastCloudSyncSignatureRef.current = JSON.stringify({
            npsn: npsnKey,
            school: nextSchool,
            users: nextUsers,
            security: nextSecurity,
          });

          return {
            ...prev,
            school: nextSchool,
            users: nextUsers,
            security: nextSecurity,
          };
        });
      },
      onWorkspaceDocUpdate: (wDoc: SchoolWorkspaceDoc) => {
        setState((prev) => {
          if (normalizeNpsnKey(prev.school.npsn) !== npsnKey) return prev;

          const prevSigs = computeWorkspaceSignatures(
            npsnKey,
            prev,
            allowedSyncedClassIdsRef.current
          );
          const knownSig = lastWorkspaceSignaturesRef.current[wDoc.docKey];
          const sliceHasLocalDirtyEdits =
            knownSig !== undefined &&
            prevSigs[wDoc.docKey] !== undefined &&
            prevSigs[wDoc.docKey] !== knownSig;

          // For non-grade slices, skip incoming update if local edits are still waiting to flush
          if (wDoc.docType !== 'grades' && sliceHasLocalDirtyEdits) {
            return prev;
          }

          let updated: ERaporState = prev;

          if (wDoc.docType === 'master') {
            const existingSubjIds = new Set((wDoc.subjects ?? []).map((s) => s.id));
            const mergedSubjects = [
              ...(wDoc.subjects ?? []),
              ...ALL_SUBJECTS.filter((s) => !existingSubjIds.has(s.id)),
            ];
            const existingEksIds = new Set((wDoc.ekskulOptions ?? []).map((e) => e.id));
            const mergedEkskul = [
              ...(wDoc.ekskulOptions ?? []),
              ...EKSKUL_OPTIONS.filter((e) => !existingEksIds.has(e.id)),
            ];
            updated = {
              ...prev,
              subjects: mergedSubjects,
              ekskulOptions: mergedEkskul,
              classes: wDoc.classes ?? [],
              plottings: wDoc.plottings ?? [],
              ekskulPlottings: wDoc.ekskulPlottings ?? [],
              p5Projects:
                wDoc.p5Projects && wDoc.p5Projects.length > 0 ? wDoc.p5Projects : prev.p5Projects,
              pklPartners: wDoc.pklPartners ?? [],
            };
          } else if (wDoc.docType === 'cptp') {
            updated = {
              ...prev,
              masterCPTP: wDoc.masterCPTP ?? [],
            };
          } else if (wDoc.docType === 'students') {
            updated = {
              ...prev,
              students: [
                ...prev.students.filter((s) => s.classId !== wDoc.classId),
                ...(wDoc.items ?? []),
              ],
            };
          } else if (wDoc.docType === 'grades') {
            // Non-destructive real-time grade merge:
            // Pulls fresh grades from other teachers immediately while NEVER overwriting
            // locally edited subjects or downgrading syncedToWali=true.
            const prevClassGrades = prev.grades.filter((g) => g.classId === wDoc.classId);
            const touchedSet = touchedGradeSubjectsByClassRef.current[wDoc.classId];
            const mergedClassGrades = mergeClassGradesNonDestructive({
              serverItems: wDoc.items ?? [],
              localItems: prevClassGrades,
              touchedSubjectIds: sliceHasLocalDirtyEdits ? touchedSet : undefined,
            });
            updated = {
              ...prev,
              grades: [
                ...prev.grades.filter((g) => g.classId !== wDoc.classId),
                ...mergedClassGrades,
              ],
            };
          } else if (wDoc.docType === 'wali') {
            const classStuIds = new Set(
              prev.students.filter((s) => s.classId === wDoc.classId).map((s) => s.id)
            );
            updated = {
              ...prev,
              waliRecords: [
                ...prev.waliRecords.filter((w) => w.classId !== wDoc.classId),
                ...(wDoc.waliRecords ?? []),
              ],
              paudRecords: [
                ...prev.paudRecords.filter((p) => !classStuIds.has(p.studentId)),
                ...(wDoc.paudRecords ?? []),
              ],
              pklRecords: [
                ...prev.pklRecords.filter((r) => r.classId !== wDoc.classId),
                ...(wDoc.pklRecords ?? []),
              ],
            };
          } else if (wDoc.docType === 'attendance') {
            updated = {
              ...prev,
              dailyAttendances: [
                ...prev.dailyAttendances.filter((d) => d.classId !== wDoc.classId),
                ...(wDoc.dailyAttendances ?? []),
              ],
              qrAttendanceSessions: [
                ...prev.qrAttendanceSessions.filter((q) => q.classId !== wDoc.classId),
                ...(wDoc.qrAttendanceSessions ?? []),
              ],
            };
          }

          // Keep delta signatures in sync with live server state ONLY when this slice had no pending local edits
          if (!sliceHasLocalDirtyEdits) {
            const recomputed = computeWorkspaceSignatures(
              npsnKey,
              updated,
              allowedSyncedClassIdsRef.current
            );
            if (recomputed[wDoc.docKey]) {
              lastWorkspaceSignaturesRef.current[wDoc.docKey] = recomputed[wDoc.docKey];
            }
          }
          if (!allowedSyncedClassIdsRef.current) {
            knownSyncedClassIdsRef.current = new Set(updated.classes.map((c) => c.id));
          }
          return updated;
        });
      },
    });

    return () => unsubscribe();
  }, [
    currentUserId,
    isHydratingCloud,
    state.school.npsn,
    activeRealtimeTarget.classIdsSig,
    activeRealtimeTarget.docTypesSig,
    isOwnOrStaleWrite,
    pushToast,
  ]);

  // Protect against closing or refreshing browser tab while cloud write is in flight or grades are unsaved
  useEffect(() => {
    if (cloudSyncStatus !== 'saving' && unsavedGradeClassIds.length === 0) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [cloudSyncStatus, unsavedGradeClassIds.length]);

  // Automatic serialized debounced Full-Cloud Sync for Profile, Accounts & non-grade Workspace Modules.
  // IMPORTANT: `grades__*` is intentionally EXCLUDED from background keystroke auto-sync and saved
  // explicitly via "Simpan Draft", "Kirim / Sinkron ke Wali Kelas", or Logout — cutting Firestore
  // daily write unit consumption by >97% during peak grading hours.
  useEffect(() => {
    if (!currentUserId || isHydratingCloud) return;
    const npsnKey = normalizeNpsnKey(state.school.npsn);
    if (DEMO_SEED_NPSNS.has(npsnKey)) return;
    if (cloudReadyNpsnRef.current !== npsnKey) return;

    const profileSig = JSON.stringify({
      npsn: npsnKey,
      school: state.school,
      users: state.users,
      security: state.security,
    });
    const profileDirty = lastCloudSyncSignatureRef.current !== profileSig;

    const timer = window.setTimeout(() => {
      void enqueueCloudWrite(async () => {
        if (cloudReadyNpsnRef.current !== npsnKey) return;
        const snapshotState = latestStateRef.current;
        if (normalizeNpsnKey(snapshotState.school.npsn) !== npsnKey) return;

        const currentProfileSig = JSON.stringify({
          npsn: npsnKey,
          school: snapshotState.school,
          users: snapshotState.users,
          security: snapshotState.security,
        });
        const isProfileDirtyNow =
          profileDirty || lastCloudSyncSignatureRef.current !== currentProfileSig;

        let hadWrite = false;
        let failedMsg: string | null = null;

        if (isProfileDirtyNow) {
          hadWrite = true;
          setCloudSyncStatus('saving');
          const profRes = await syncSchoolAndAccountsToCloud({
            school: snapshotState.school,
            users: snapshotState.users,
            security: snapshotState.security,
            onBeforeWrite: recordSelfWrite,
          });
          if (profRes.ok) {
            lastCloudSyncSignatureRef.current = currentProfileSig;
            if (profRes.updatedAt) {
              recordSelfWrite('__profile__', profRes.updatedAt);
            }
          } else {
            failedMsg = profRes.error || 'Gagal menyimpan profil sekolah ke server cloud.';
          }
        }

        const currentSigs = computeWorkspaceSignatures(
          npsnKey,
          snapshotState,
          allowedSyncedClassIdsRef.current
        );
        const hasDirtyNonGradeSlice = Object.entries(currentSigs).some(
          ([k, sig]) => !k.startsWith('grades__') && lastWorkspaceSignaturesRef.current[k] !== sig
        );

        if (hasDirtyNonGradeSlice) {
          setCloudSyncStatus('saving');
          const deltaRes = await syncWorkspaceDeltasToCloud({
            npsn: npsnKey,
            state: snapshotState,
            lastSignatures: lastWorkspaceSignaturesRef.current,
            previouslySyncedClassIds: knownSyncedClassIdsRef.current,
            allowedClassIds: allowedSyncedClassIdsRef.current,
            touchedGradeSubjectsByClass: touchedGradeSubjectsByClassRef.current,
            excludeDocTypes: ['grades'],
            onBeforeWrite: recordSelfWrite,
          });

          if (deltaRes.writtenKeys.length > 0) {
            hadWrite = true;
          }
          lastWorkspaceSignaturesRef.current = deltaRes.nextSignatures;
          for (const [k, ts] of Object.entries(deltaRes.writtenTimestamps)) {
            recordSelfWrite(k, ts);
          }

          if (deltaRes.ok) {
            if (!allowedSyncedClassIdsRef.current) {
              knownSyncedClassIdsRef.current = new Set(snapshotState.classes.map((c) => c.id));
            }
          } else {
            failedMsg =
              deltaRes.error || 'Gagal menyimpan data modul e-Rapor ke database server cloud.';
          }
        }

        if (failedMsg) {
          setCloudSyncStatus('error');
          pushToast('error', 'Sinkronisasi Server Cloud Gagal', failedMsg);
        } else if (hadWrite) {
          setCloudSyncStatus('saved');
        }
      });
    }, 10000);

    return () => window.clearTimeout(timer);
  }, [
    currentUserId,
    isHydratingCloud,
    state,
    enqueueCloudWrite,
    recordSelfWrite,
    pushToast,
  ]);

  // Zero-leak mobile app-switch policy:
  // Intentionally NO visibilitychange Firestore flush so switching between e-Rapor and WhatsApp
  // triggers literally 0 Firestore reads and 0 Firestore writes.
  // Grades are protected in local unsaved-draft vault and synced only on explicit Simpan Draft / Kirim ke Wali;
  // non-grade edits save cleanly via the 10-second debounced delta sync or on logout.

  const refreshFromCloud = useCallback(async (): Promise<boolean> => {
    const npsnKey = normalizeNpsnKey(state.school.npsn);
    if (!currentUserId || DEMO_SEED_NPSNS.has(npsnKey)) return false;
    const cloudRes = await fetchFullCloudSchoolWorkspace(npsnKey, {
      forUserId: currentUserId,
      forceServer: true,
    });
    if (!cloudRes.ok || !cloudRes.found || !cloudRes.profile) {
      pushToast(
        'error',
        'Gagal Memuat Ulang Data dari Server',
        cloudRes.error || 'Periksa koneksi internet Anda.'
      );
      return false;
    }
    const activeUser =
      cloudRes.profile.users.find((u) => u.id === currentUserId) ?? cloudRes.profile.users[0];
    if (!activeUser) return false;
    const hydrated = hydrateStateFromCloudWorkspace({
      npsn: npsnKey,
      profile: cloudRes.profile,
      cloudWorkspace: cloudRes,
      primaryUser: activeUser,
    });
    const scopedIds = resolveScopedClassIdsForUser({
      user: activeUser,
      classes: hydrated.classes,
      plottings: hydrated.plottings,
      ekskulPlottings: hydrated.ekskulPlottings,
    });
    const allowedSet = scopedIds !== null ? new Set(scopedIds) : undefined;
    primeCloudSignatures(npsnKey, hydrated, allowedSet);

    const recovered = mergeUnsavedGradeDraftsIntoState(npsnKey, activeUser.id, hydrated);
    if (recovered.recoveredClassIds.length > 0) {
      for (const [cid, subSet] of Object.entries(recovered.recoveredSubjectsByClass)) {
        touchedGradeSubjectsByClassRef.current[cid] = subSet;
      }
      setUnsavedGradeClassIds(recovered.recoveredClassIds);
    }

    setState(recovered.state);
    setCloudSyncStatus('saved');
    pushToast('success', 'Data Disegarkan dari Server Cloud', hydrated.school.namaSekolah);
    return true;
  }, [currentUserId, state.school.npsn, primeCloudSignatures, pushToast]);

  const [failedPinAttempts, setFailedPinAttempts] = useState<number>(0);
  const [pinLockUntil, setPinLockUntil] = useState<number>(0);

  const currentUser: UserAccount | null =
    state.users.find((u) => u.id === currentUserId) ?? null;

  const requireAdmin = useCallback((): boolean => {
    if (currentUser?.role !== 'ADMIN') {
      pushToast(
        'error',
        'Akses ditolak (RBAC)',
        'Tindakan ini hanya diizinkan untuk akun Admin / Operator Sekolah.'
      );
      return false;
    }
    return true;
  }, [currentUser, pushToast]);

  const loginAs = useCallback(
    (userId: string) => {
      if (state.security?.schoolLockEnabled) {
        pushToast(
          'warning',
          'Mode Keamanan Sekolah aktif',
          'Silakan masuk menggunakan PIN peran yang telah ditetapkan Admin.'
        );
        return;
      }
      const found = state.users.find((u) => u.id === userId);
      if (!found) return;
      if (found.pinHash) {
        pushToast(
          'warning',
          'Akun dilindungi PIN pribadi',
          'Pilih akun ini pada formulir Portal Masuk Pengguna lalu masukkan PIN/Password akun.'
        );
        return;
      }
      setCurrentUserId(found.id);
      pushToast('success', `Masuk sebagai ${found.nama}`, found.jabatan);
    },
    [state.users, state.security?.schoolLockEnabled, pushToast]
  );

  const loginWithPin = useCallback(
    async (
      userId: string,
      pin: string
    ): Promise<{ ok: boolean; error?: string; lockedSeconds?: number }> => {
      const now = Date.now();
      if (pinLockUntil > now) {
        const remaining = Math.ceil((pinLockUntil - now) / 1000);
        return {
          ok: false,
          lockedSeconds: remaining,
          error: `Terlalu banyak percobaan PIN salah. Tunggu ${remaining} detik.`,
        };
      }

      const found = state.users.find((u) => u.id === userId);
      if (!found) {
        return { ok: false, error: 'Akun pengguna tidak ditemukan.' };
      }

      // Personal PIN/Password assigned by Admin takes precedence even outside School Lock Mode
      if (found.pinHash) {
        if (!pin.trim()) {
          return { ok: false, error: 'Masukkan PIN / Password pribadi akun ini.' };
        }
        const candidatePersonalHash = await hashPersonalUserPin(found.id, pin);
        if (candidatePersonalHash !== found.pinHash) {
          const nextFails = failedPinAttempts + 1;
          setFailedPinAttempts(nextFails);
          if (nextFails >= 5) {
            setPinLockUntil(Date.now() + 30_000);
            setFailedPinAttempts(0);
            return {
              ok: false,
              lockedSeconds: 30,
              error: '5 kali percobaan PIN gagal. Login dikunci sementara selama 30 detik.',
            };
          }
          return {
            ok: false,
            error: `PIN / Password akun tidak sesuai (${nextFails}/5 percobaan).`,
          };
        }
        setFailedPinAttempts(0);
        setPinLockUntil(0);
        setCurrentUserId(found.id);
        pushToast('success', `Masuk terverifikasi sebagai ${found.nama}`, found.jabatan);
        return { ok: true };
      }

      const sec = state.security;
      if (!sec?.schoolLockEnabled) {
        setCurrentUserId(found.id);
        setFailedPinAttempts(0);
        pushToast('success', `Masuk sebagai ${found.nama}`, found.jabatan);
        return { ok: true };
      }

      const targetHash =
        found.role === 'ADMIN'
          ? sec.adminPinHash
          : found.role === 'WALI_KELAS'
          ? sec.waliPinHash || sec.guruPinHash
          : sec.guruPinHash;

      if (!targetHash) {
        return {
          ok: false,
          error: 'PIN untuk peran ini belum dikonfigurasi. Hubungi Admin Sekolah.',
        };
      }

      const enteredRoleKey =
        found.role === 'WALI_KELAS' && !sec.waliPinHash ? 'GURU' : found.role;
      const candidateHash = await hashRolePin(enteredRoleKey, pin);
      if (candidateHash !== targetHash) {
        const nextFails = failedPinAttempts + 1;
        setFailedPinAttempts(nextFails);
        if (nextFails >= 5) {
          setPinLockUntil(Date.now() + 30_000);
          setFailedPinAttempts(0);
          return {
            ok: false,
            lockedSeconds: 30,
            error: '5 kali percobaan PIN gagal. Login dikunci sementara selama 30 detik.',
          };
        }
        return {
          ok: false,
          error: `PIN tidak sesuai (${nextFails}/5 percobaan).`,
        };
      }

      setFailedPinAttempts(0);
      setPinLockUntil(0);
      setCurrentUserId(found.id);
      pushToast('success', `Masuk terverifikasi sebagai ${found.nama}`, found.jabatan);
      return { ok: true };
    },
    [state.users, state.security, failedPinAttempts, pinLockUntil, pushToast]
  );

  const loginSingleDoor = useCallback(
    async (
      identifier: string,
      passwordOrPin: string,
      targetRole?: UserRole
    ): Promise<{ ok: boolean; error?: string; lockedSeconds?: number }> => {
      const now = Date.now();
      if (pinLockUntil > now) {
        const remaining = Math.ceil((pinLockUntil - now) / 1000);
        return {
          ok: false,
          lockedSeconds: remaining,
          error: `Terlalu banyak percobaan gagal. Tunggu ${remaining} detik.`,
        };
      }

      const rawId = identifier.trim().toLowerCase();
      if (!rawId) {
        return { ok: false, error: 'Masukkan Username, NIP, atau Email akun Anda.' };
      }

      const recordFailedAttempt = (baseMsg: string) => {
        const nextFails = failedPinAttempts + 1;
        setFailedPinAttempts(nextFails);
        if (nextFails >= 5) {
          setPinLockUntil(Date.now() + 30_000);
          setFailedPinAttempts(0);
          return {
            ok: false as const,
            lockedSeconds: 30,
            error: '5 kali percobaan gagal. Login dikunci sementara selama 30 detik.',
          };
        }
        return {
          ok: false as const,
          error: `${baseMsg} (${nextFails}/5 percobaan).`,
        };
      };

      const cleanIdNoSpaces = rawId.replace(/\s+/g, '');

      // =========================================================================
      // 1. CLOUD-FIRST SERVER QUERY (Direct Firestore Lookup — No localStorage)
      // =========================================================================
      const cloudRes = await lookupCloudAccountForLogin(rawId);

      if (cloudRes.found && cloudRes.npsn) {
        const targetNpsnKey = normalizeNpsnKey(cloudRes.npsn);
        let resolvedSchool: SchoolProfile;
        let resolvedUsers: UserAccount[];
        let resolvedSecurity: SchoolSecurityConfig;
        let resolvedUser: UserAccount;

        if (cloudRes.bootstrappedFromLicense && cloudRes.licenseRecord) {
          // School exists in server schoolLicenses/{npsn} (e.g., activated by Super Admin or legacy registration)
          const inferredJenjang = inferJenjangFromSchoolName(cloudRes.licenseRecord.namaSekolah);
          const freshWorkspace = buildJenjangWorkspaceData({
            jenjang: inferredJenjang,
            namaSekolah: cloudRes.licenseRecord.namaSekolah,
            npsn: targetNpsnKey,
            kotaKabupaten: 'Indonesia',
            namaAdmin: 'Administrator Sekolah',
          });
          const adminId = freshWorkspace.adminUserId;
          const trimmedPin = passwordOrPin.trim();
          const newPinHash =
            trimmedPin.length >= 4 ? await hashPersonalUserPin(adminId, trimmedPin) : undefined;

          resolvedUsers = freshWorkspace.users.map((u) =>
            u.id === adminId
              ? {
                  ...u,
                  username: cleanIdNoSpaces,
                  pinHash: newPinHash,
                }
              : u
          );
          resolvedUser = resolvedUsers.find((u) => u.id === adminId) ?? resolvedUsers[0];
          const baseSeed = createInitialSeedState();
          resolvedSchool = {
            ...baseSeed.school,
            ...freshWorkspace.schoolPatch,
            npsn: targetNpsnKey,
            namaSekolah: cloudRes.licenseRecord.namaSekolah,
            logoKiri: '',
            logoKanan: '',
          };
          resolvedSecurity = {
            ...DEFAULT_SECURITY_CONFIG,
            hideDemoQuickSwitch: true,
          };

          // Persist bootstrapped profile & index permanently to Firestore
          const bootRes = await syncSchoolAndAccountsToCloud({
            school: resolvedSchool,
            users: resolvedUsers,
            security: resolvedSecurity,
            onBeforeWrite: recordSelfWrite,
            force: true,
          });
          if (!bootRes.ok) {
            return {
              ok: false,
              error:
                bootRes.error ||
                'Gagal menyiapkan profil awal sekolah di server cloud. Periksa koneksi internet Anda.',
            };
          }
        } else if (cloudRes.user && cloudRes.school && cloudRes.users) {
          resolvedUser = cloudRes.user;
          resolvedSchool = {
            ...createInitialSeedState().school,
            ...cloudRes.school,
            npsn: targetNpsnKey,
            logoKiri: isSafeImageDataUrl(cloudRes.school.logoKiri) ? cloudRes.school.logoKiri : '',
            logoKanan: isSafeImageDataUrl(cloudRes.school.logoKanan) ? cloudRes.school.logoKanan : '',
          };
          resolvedUsers = cloudRes.users;
          resolvedSecurity = {
            ...DEFAULT_SECURITY_CONFIG,
            ...(cloudRes.security ?? {}),
          };
        } else {
          return {
            ok: false,
            error: 'Data profil sekolah di server tidak lengkap. Hubungi Admin Sekolah.',
          };
        }

        // Verify personal PIN hash BEFORE downloading full workspace documents
        if (resolvedUser.pinHash && !cloudRes.bootstrappedFromLicense) {
          if (!passwordOrPin.trim()) {
            return {
              ok: false,
              error: 'Akun ini dilindungi Password / PIN pribadi. Silakan masukkan Password / PIN.',
            };
          }
          const candidatePersonalHash = await hashPersonalUserPin(resolvedUser.id, passwordOrPin);
          if (candidatePersonalHash !== resolvedUser.pinHash) {
            return recordFailedAttempt('Password / PIN tidak sesuai');
          }
        }

        // Hydrate scoped school workspace from Firestore server (reuse already-fetched profile to avoid double-reading heavy logos!)
        const fullWorkspaceRes = await fetchFullCloudSchoolWorkspace(targetNpsnKey, {
          forUserId: resolvedUser.id,
          prefetchedProfile: {
            npsn: targetNpsnKey,
            school: resolvedSchool,
            users: resolvedUsers,
            security: resolvedSecurity,
            updatedAt: new Date().toISOString(),
          },
        });
        if (!fullWorkspaceRes.ok) {
          return {
            ok: false,
            error:
              fullWorkspaceRes.error ||
              'Gagal memuat data lengkap sekolah dari server cloud. Periksa koneksi internet Anda.',
          };
        }

        const nextState: ERaporState = hydrateStateFromCloudWorkspace({
          npsn: targetNpsnKey,
          profile: {
            npsn: targetNpsnKey,
            school: resolvedSchool,
            users: resolvedUsers,
            security: resolvedSecurity,
            updatedAt: new Date().toISOString(),
          },
          cloudWorkspace: fullWorkspaceRes,
          primaryUser: resolvedUser,
        });

        const scopedIds = resolveScopedClassIdsForUser({
          user: resolvedUser,
          classes: nextState.classes,
          plottings: nextState.plottings,
          ekskulPlottings: nextState.ekskulPlottings,
        });
        const allowedSet = scopedIds !== null ? new Set(scopedIds) : undefined;

        // Verify role authorization against server account + server school assignments
        const authorizedRoles = getUserAuthorizedRoles(resolvedUser, nextState);
        const effectiveRole: UserRole = targetRole ?? authorizedRoles[0] ?? resolvedUser.role;

        if (targetRole && !authorizedRoles.includes(targetRole)) {
          return {
            ok: false,
            error: `Akun Anda tidak memiliki penugasan sebagai ${ROLE_TAB_LABELS[targetRole]}. Silakan pilih tab peran sesuai tugas Anda.`,
          };
        }

        // Verify school-wide lock PIN if personal PIN is not set
        if (!resolvedUser.pinHash && resolvedSecurity.schoolLockEnabled && !cloudRes.bootstrappedFromLicense) {
          const targetHash =
            effectiveRole === 'ADMIN'
              ? resolvedSecurity.adminPinHash
              : effectiveRole === 'WALI_KELAS'
              ? resolvedSecurity.waliPinHash || resolvedSecurity.guruPinHash
              : resolvedSecurity.guruPinHash;

          if (!targetHash) {
            return {
              ok: false,
              error: 'PIN untuk peran ini belum dikonfigurasi. Hubungi Admin Sekolah.',
            };
          }
          if (!passwordOrPin.trim()) {
            return {
              ok: false,
              error: 'Mode Keamanan Sekolah aktif. Masukkan PIN akses dari Operator Sekolah.',
            };
          }
          const enteredRoleKey =
            effectiveRole === 'WALI_KELAS' && !resolvedSecurity.waliPinHash
              ? 'GURU'
              : effectiveRole;
          const candidateHash = await hashRolePin(enteredRoleKey, passwordOrPin);
          if (candidateHash !== targetHash) {
            return recordFailedAttempt('PIN sekolah tidak sesuai');
          }
        }

        // If school did not yet have workspace master/cptp docs on server, persist clean baseline now
        if (!fullWorkspaceRes.hasMasterDoc || !fullWorkspaceRes.hasCptpDoc) {
          const seedWrite = await syncWorkspaceDeltasToCloud({
            npsn: targetNpsnKey,
            state: nextState,
            lastSignatures: {},
            allowedClassIds: allowedSet,
            onBeforeWrite: recordSelfWrite,
            forceAll: true,
          });
          if (!seedWrite.ok) {
            pushToast(
              'error',
              'Peringatan Sinkronisasi Awal',
              seedWrite.error || 'Gagal menyimpan struktur awal ke server cloud.'
            );
          } else {
            for (const [k, ts] of Object.entries(seedWrite.writtenTimestamps)) {
              recordSelfWrite(k, ts);
            }
          }
        }

        // Prime cloud signatures so hydrated state does not echo-write back
        primeCloudSignatures(targetNpsnKey, nextState, allowedSet);

        // Restore any unsaved local grade drafts for this user on this device non-destructively
        const recovered = mergeUnsavedGradeDraftsIntoState(
          targetNpsnKey,
          resolvedUser.id,
          nextState
        );
        if (recovered.recoveredClassIds.length > 0) {
          for (const [cid, subSet] of Object.entries(recovered.recoveredSubjectsByClass)) {
            touchedGradeSubjectsByClassRef.current[cid] = subSet;
          }
          setUnsavedGradeClassIds(recovered.recoveredClassIds);
        }

        // Commit hydrated Full-Cloud school state & remove all dummy artifacts
        setState(recovered.state);
        setFailedPinAttempts(0);
        setPinLockUntil(0);
        setCurrentUserId(resolvedUser.id);
        setActiveSessionRole(effectiveRole);
        setCloudSyncStatus('saved');

        const licenseLabel =
          cloudRes.licenseRecord?.status === 'ACTIVE'
            ? 'Lisensi ACTIVE'
            : cloudRes.licenseRecord?.status === 'PENDING_VERIFICATION'
            ? 'Menunggu Verifikasi'
            : 'Mode DEMO';

        pushToast(
          'success',
          `Selamat datang, ${resolvedUser.nama}`,
          `${resolvedSchool.namaSekolah} (NPSN ${targetNpsnKey}) · ${ROLE_TAB_LABELS[effectiveRole]} · ${licenseLabel}`
        );
        return { ok: true };
      }

      if (cloudRes.quotaExceeded) {
        return {
          ok: false,
          error:
            cloudRes.error ||
            'Kuota baca harian database server cloud sedang penuh. Data sekolah & nilai Anda 100% aman di server (tidak ada yang hilang). Kuota gratis reset otomatis pukul 14:00 WIB.',
        };
      }

      // =========================================================================
      // 2. FALLBACK ONLY FOR BUILT-IN OFFLINE DEMO ACCOUNTS OR TRUE OFFLINE MODE
      // =========================================================================
      const isCurrentDemoWorkspace = DEMO_SEED_NPSNS.has(normalizeNpsnKey(state.school.npsn));
      const canUseLocalFallback =
        CLOUD_FIRESTORE_PAUSED || Boolean(cloudRes.networkError) || isCurrentDemoWorkspace;

      if (!canUseLocalFallback) {
        return {
          ok: false,
          error:
            'Akun tidak ditemukan di database server. Pastikan sekolah sudah didaftarkan atau periksa kembali Username, NIP, atau Email Anda.',
        };
      }

      const found = state.users.find((u) => {
        const uname = (u.username ?? '').trim().toLowerCase();
        const email = (u.email ?? '').trim().toLowerCase();
        const nip = (u.nip ?? '').trim().toLowerCase().replace(/\s+/g, '');
        const nuptk = (u.nuptk ?? '').trim().toLowerCase().replace(/\s+/g, '');
        const nama = (u.nama ?? '').trim().toLowerCase();
        return (
          uname === rawId ||
          uname === cleanIdNoSpaces ||
          (email && email === rawId) ||
          (nip && nip !== '-' && nip === cleanIdNoSpaces) ||
          (nuptk && nuptk === cleanIdNoSpaces) ||
          nama === rawId
        );
      });

      if (!found) {
        if (CLOUD_FIRESTORE_PAUSED && isCurrentDemoWorkspace) {
          const npsnMatch = cleanIdNoSpaces.match(/(\d{7,8})/);
          const inferredNpsn =
            (npsnMatch ? npsnMatch[1] : normalizeNpsnKey(cleanIdNoSpaces)) || 'LOKAL001';
          const effectiveOfflineRole: UserRole = targetRole ?? 'ADMIN';
          const freshWorkspace = buildJenjangWorkspaceData({
            jenjang: 'SD',
            namaSekolah: `Sekolah Mode Lokal (NPSN ${inferredNpsn})`,
            npsn: inferredNpsn,
            kotaKabupaten: 'Indonesia',
            namaAdmin: identifier.trim(),
          });
          const localUserId = freshWorkspace.adminUserId;
          const trimmedPin = passwordOrPin.trim();
          const localPinHash =
            trimmedPin.length >= 4
              ? await hashPersonalUserPin(localUserId, trimmedPin)
              : undefined;
          const localUser: UserAccount = {
            ...freshWorkspace.users[0],
            id: localUserId,
            username: cleanIdNoSpaces,
            nama: identifier.trim(),
            role: effectiveOfflineRole,
            jabatan:
              effectiveOfflineRole === 'ADMIN'
                ? 'Admin / Operator (Mode Lokal)'
                : effectiveOfflineRole === 'WALI_KELAS'
                ? 'Wali Kelas (Mode Lokal)'
                : 'Guru Mapel (Mode Lokal)',
            pinHash: localPinHash,
          };
          const baseSeed = createInitialSeedState();
          const localState: ERaporState = {
            ...baseSeed,
            school: {
              ...baseSeed.school,
              ...freshWorkspace.schoolPatch,
              npsn: inferredNpsn,
              logoKiri: '',
              logoKanan: '',
            },
            users: [localUser],
            classes: [],
            students: [],
            masterCPTP: freshWorkspace.masterCPTP,
            plottings: [],
            ekskulPlottings: [],
            grades: [],
            waliRecords: [],
            paudRecords: [],
            pklRecords: [],
            dailyAttendances: [],
            qrAttendanceSessions: [],
            security: {
              ...DEFAULT_SECURITY_CONFIG,
              hideDemoQuickSwitch: true,
            },
          };
          saveOfflineWorkspace(localState);
          setState(localState);
          setFailedPinAttempts(0);
          setPinLockUntil(0);
          setCurrentUserId(localUser.id);
          setActiveSessionRole(effectiveOfflineRole);
          setCloudSyncStatus('saved');
          pushToast(
            'success',
            `Masuk Mode Lokal (${cleanIdNoSpaces})`,
            'Firestore sedang OFF. Jika sudah punya file Backup JSON sekolah, buka menu Backup & Restore untuk memuat seluruh data siswa & nilai Anda.'
          );
          return { ok: true };
        }

        return {
          ok: false,
          error: CLOUD_FIRESTORE_PAUSED
            ? `Akun "${identifier.trim()}" tidak ditemukan pada data lokal sekolah (${state.school.namaSekolah}). Periksa username GTK atau klik "Pulihkan Backup JSON & Langsung Masuk" untuk memuat file sekolah lain.`
            : cloudRes.networkError
            ? 'Koneksi server terganggu dan akun tidak ditemukan pada cache perangkat ini.'
            : 'Akun tidak ditemukan di database server. Pastikan sekolah sudah terdaftar atau gunakan menu Daftar Sekolah Baru.',
        };
      }

      const authorizedRoles = getUserAuthorizedRoles(found, state);
      const effectiveRole: UserRole = targetRole ?? authorizedRoles[0] ?? found.role;

      if (targetRole && !authorizedRoles.includes(targetRole)) {
        return {
          ok: false,
          error: `Akun Anda tidak memiliki penugasan sebagai ${ROLE_TAB_LABELS[targetRole]}. Silakan pilih tab peran sesuai tugas Anda.`,
        };
      }

      if (found.pinHash) {
        if (!passwordOrPin.trim()) {
          return {
            ok: false,
            error: 'Akun ini dilindungi Password / PIN pribadi. Silakan masukkan Password / PIN.',
          };
        }
        const candidatePersonalHash = await hashPersonalUserPin(found.id, passwordOrPin);
        if (candidatePersonalHash !== found.pinHash) {
          return recordFailedAttempt('Password / PIN tidak sesuai');
        }
      } else if (state.security?.schoolLockEnabled) {
        const sec = state.security;
        const targetHash =
          effectiveRole === 'ADMIN'
            ? sec.adminPinHash
            : effectiveRole === 'WALI_KELAS'
            ? sec.waliPinHash || sec.guruPinHash
            : sec.guruPinHash;

        if (!targetHash) {
          return {
            ok: false,
            error: 'PIN untuk peran ini belum dikonfigurasi. Hubungi Admin Sekolah.',
          };
        }
        if (!passwordOrPin.trim()) {
          return {
            ok: false,
            error: 'Mode Keamanan Sekolah aktif. Masukkan PIN akses dari Operator Sekolah.',
          };
        }
        const enteredRoleKey =
          effectiveRole === 'WALI_KELAS' && !sec.waliPinHash ? 'GURU' : effectiveRole;
        const candidateHash = await hashRolePin(enteredRoleKey, passwordOrPin);
        if (candidateHash !== targetHash) {
          return recordFailedAttempt('PIN sekolah tidak sesuai');
        }
      }

      setFailedPinAttempts(0);
      setPinLockUntil(0);
      setCurrentUserId(found.id);
      setActiveSessionRole(effectiveRole);
      pushToast(
        'success',
        `Selamat datang, ${found.nama}`,
        `Ruang Kerja ${ROLE_TAB_LABELS[effectiveRole]} · ${found.jabatan}`
      );
      return { ok: true };
    },
    [state, failedPinAttempts, pinLockUntil, primeCloudSignatures, pushToast]
  );

  const switchActiveSessionRole = useCallback(
    (nextRole: UserRole) => {
      if (!currentUser) return;
      const authorizedRoles = getUserAuthorizedRoles(currentUser, state);
      if (!authorizedRoles.includes(nextRole)) {
        pushToast(
          'warning',
          `Akses ${ROLE_TAB_LABELS[nextRole]} tidak tersedia`,
          `Akun Anda tidak memiliki penugasan sebagai ${ROLE_TAB_LABELS[nextRole]}.`
        );
        return;
      }
      setActiveSessionRole(nextRole);
      pushToast(
        'info',
        `Beralih ke Ruang Kerja ${ROLE_TAB_LABELS[nextRole]}`,
        `Akun aktif: ${currentUser.nama}`
      );
    },
    [currentUser, state, pushToast]
  );

  const registerSchoolAndAdmin = useCallback(
    async (input: {
      jenjang: Jenjang;
      namaSekolah: string;
      npsn: string;
      kotaKabupaten: string;
      namaAdmin: string;
      nipAdmin?: string;
      adminUsername?: string;
      adminPersonalPin?: string;
      adminPin?: string;
    }): Promise<{ ok: boolean; error?: string; userId?: string; username?: string }> => {
      const namaSekolah = input.namaSekolah.trim();
      const rawNpsn = input.npsn.trim().replace(/[^a-zA-Z0-9_-]/g, '');
      const namaAdmin = input.namaAdmin.trim();
      const kotaKabupaten = input.kotaKabupaten.trim() || 'Indonesia';

      if (!namaSekolah || !rawNpsn || !namaAdmin) {
        return { ok: false, error: 'Nama Sekolah, NPSN, dan Nama Admin wajib diisi.' };
      }

      if (rawNpsn.length < 4 || rawNpsn.length > 32) {
        return { ok: false, error: 'NPSN harus terdiri dari 4 hingga 32 karakter angka/huruf yang valid.' };
      }

      if (DEMO_SEED_NPSNS.has(rawNpsn)) {
        return { ok: false, error: 'Gunakan NPSN resmi sekolah Anda (bukan NPSN contoh demo).' };
      }

      const npsn = normalizeNpsnKey(rawNpsn);
      const personalPin = input.adminPersonalPin?.trim() ?? '';
      if (personalPin && personalPin.length < 4) {
        return { ok: false, error: 'Password / PIN Admin minimal 4 karakter.' };
      }

      if (state.security?.schoolLockEnabled) {
        const expected = state.security.adminPinHash;
        if (!expected || !input.adminPin?.trim()) {
          return {
            ok: false,
            error: 'Mode Keamanan Sekolah aktif. Masukkan PIN Admin untuk mendaftarkan sekolah baru.',
          };
        }
        const candidate = await hashRolePin('ADMIN', input.adminPin);
        if (candidate !== expected) {
          return { ok: false, error: 'PIN Admin tidak sesuai.' };
        }
      }

      const workspace = buildJenjangWorkspaceData({
        jenjang: input.jenjang,
        namaSekolah,
        npsn,
        kotaKabupaten,
        namaAdmin,
        nipAdmin: input.nipAdmin,
      });

      const customUsername = input.adminUsername
        ?.trim()
        .toLowerCase()
        .replace(/[^a-z0-9._@-]/g, '');

      const finalAdminUsername = customUsername || `admin_${npsn}`;

      // Guard: prevent overwriting an already-registered school with the same NPSN!
      const schoolCheck = await checkSchoolExistsInCloud(npsn);
      if (schoolCheck.networkError) {
        return {
          ok: false,
          error:
            'Tidak dapat memverifikasi NPSN ke server cloud. Periksa koneksi internet Anda lalu coba lagi.',
        };
      }
      if (schoolCheck.exists) {
        return {
          ok: false,
          error: `NPSN ${npsn}${schoolCheck.namaSekolah ? ` (${schoolCheck.namaSekolah})` : ''} sudah terdaftar di database server. Silakan masuk melalui tab Login menggunakan akun sekolah Anda.`,
        };
      }

      // Verify username is not actively claimed by a different school in Firestore
      const availability = await checkUsernameAvailabilityInCloud(finalAdminUsername, npsn);
      if (!availability.available) {
        return {
          ok: false,
          error: `Username "${finalAdminUsername}" sudah terdaftar di sekolah lain (NPSN ${availability.ownerNpsn}). Gunakan username lain.`,
        };
      }

      const adminPinHash = personalPin
        ? await hashPersonalUserPin(workspace.adminUserId, personalPin)
        : undefined;

      const updatedUsers = workspace.users.map((u) =>
        u.id === workspace.adminUserId
          ? {
              ...u,
              username: finalAdminUsername,
              email: finalAdminUsername.includes('@') ? finalAdminUsername : u.email,
              pinHash: adminPinHash,
            }
          : u
      );

      const cleanBaseSeed = createInitialSeedState();
      const nextSchool: SchoolProfile = {
        ...cleanBaseSeed.school,
        ...workspace.schoolPatch,
        npsn,
        namaSekolah,
        kotaKabupaten,
        logoKiri: '',
        logoKanan: '',
      };

      const nextSecurity: SchoolSecurityConfig = {
        ...DEFAULT_SECURITY_CONFIG,
        hideDemoQuickSwitch: true,
      };

      // CLOUD-FIRST PERSISTENCE: Save school profile, admin account, initial master/CPTP workspace,
      // AND schoolLicenses/{npsn} record directly to Firestore BEFORE entering the workspace
      const cloudSave = await syncSchoolAndAccountsToCloud({
        school: nextSchool,
        users: updatedUsers,
        security: nextSecurity,
        onBeforeWrite: recordSelfWrite,
        force: true,
      });

      if (!cloudSave.ok) {
        return {
          ok: false,
          error:
            cloudSave.error ||
            'Gagal menyimpan pendaftaran sekolah ke database server. Periksa koneksi internet Anda.',
        };
      }

      const nextRegisteredState: ERaporState = {
        ...cleanBaseSeed,
        school: nextSchool,
        users: updatedUsers,
        classes: workspace.classes,
        students: workspace.students,
        masterCPTP: workspace.masterCPTP,
        plottings: workspace.plottings,
        ekskulPlottings: workspace.ekskulPlottings,
        grades: workspace.grades,
        waliRecords: workspace.waliRecords,
        paudRecords: workspace.paudRecords,
        pklPartners: [],
        pklRecords: workspace.pklRecords,
        dailyAttendances: workspace.dailyAttendances,
        qrAttendanceSessions: [],
        syncQueue: [],
        syncLogs: [],
        security: nextSecurity,
      };

      const [workspaceInitSave, licenseInitSave] = await Promise.all([
        syncWorkspaceDeltasToCloud({
          npsn,
          state: nextRegisteredState,
          lastSignatures: {},
          onBeforeWrite: recordSelfWrite,
          forceAll: true,
        }),
        ensureSchoolLicenseDemoInCloud(npsn, namaSekolah),
      ]);

      if (!workspaceInitSave.ok) {
        return {
          ok: false,
          error:
            workspaceInitSave.error ||
            'Profil tersimpan, tetapi gagal menginisialisasi data master di server cloud.',
        };
      }

      if (!licenseInitSave.ok) {
        return {
          ok: false,
          error:
            licenseInitSave.error ||
            'Profil tersimpan, tetapi gagal mendaftarkan status lisensi di server cloud.',
        };
      }

      if (cloudSave.updatedAt) {
        lastWrittenTimestampsRef.current['__profile__'] = cloudSave.updatedAt;
      }
      Object.assign(lastWrittenTimestampsRef.current, workspaceInitSave.writtenTimestamps);
      primeCloudSignatures(npsn, nextRegisteredState);

      setState(nextRegisteredState);
      setCurrentUserId(workspace.adminUserId);
      setActiveSessionRole('ADMIN');
      setCloudSyncStatus('saved');
      pushToast(
        'success',
        `Sekolah ${namaSekolah} (${input.jenjang}) tersimpan ke server`,
        `Username Admin: ${finalAdminUsername} · Seluruh data master siap disinkronkan dari perangkat mana pun.`
      );
      return { ok: true, userId: workspace.adminUserId, username: finalAdminUsername };
    },
    [state.security, primeCloudSignatures, pushToast]
  );

  const syncSchoolJenjangPreset = useCallback(
    (jenjang: Jenjang) => {
      if (!requireAdmin()) return;
      const workspace = buildJenjangWorkspaceData({
        jenjang,
        namaSekolah: state.school.namaSekolah,
        npsn: state.school.npsn,
        kotaKabupaten: state.school.kotaKabupaten,
        namaAdmin: currentUser?.nama ?? 'Administrator Sekolah',
        nipAdmin: currentUser?.nip,
        existingAdminUser: currentUser ?? undefined,
      });

      setState((prev) => ({
        ...prev,
        school: {
          ...prev.school,
          jenjang,
          dinasPendidikan:
            jenjang === 'SMA' || jenjang === 'SMK'
              ? 'DINAS PENDIDIKAN PROVINSI'
              : prev.school.dinasPendidikan,
        },
        users: workspace.users,
        classes: workspace.classes,
        students: workspace.students,
        masterCPTP: workspace.masterCPTP,
        plottings: workspace.plottings,
        ekskulPlottings: workspace.ekskulPlottings,
        grades: workspace.grades,
        waliRecords: workspace.waliRecords,
        paudRecords: workspace.paudRecords,
        pklRecords: workspace.pklRecords,
        dailyAttendances: workspace.dailyAttendances,
        qrAttendanceSessions: [],
      }));

      pushToast(
        'success',
        `Data master disinkronkan ke Jenjang ${jenjang}`,
        `${workspace.classes.length} rombel dan ${workspace.masterCPTP.length} mata pelajaran ${jenjang} siap digunakan.`
      );
    },
    [requireAdmin, state.school, currentUser, pushToast]
  );

  const createGtkAccountByAdmin = useCallback(
    async (input: {
      nama: string;
      nip?: string;
      nuptk?: string;
      roleMode: 'GURU' | 'WALI_KELAS' | 'PEMBINA_EKSKUL';
      subjectIds: string[];
      classIds: string[];
      waliClassId?: string;
      ekskulId?: string;
      ekskulScope?: EkskulPembinaScope;
      personalPin?: string;
    }): Promise<{ ok: boolean; error?: string; userId?: string }> => {
      if (!requireAdmin()) {
        return { ok: false, error: 'Hanya Admin Sekolah yang dapat menambahkan akun GTK.' };
      }

      const nama = input.nama.trim();
      if (!nama) {
        return { ok: false, error: 'Nama Lengkap & Gelar wajib diisi.' };
      }

      const trimmedPin = input.personalPin?.trim() ?? '';
      if (trimmedPin && trimmedPin.length < 4) {
        return { ok: false, error: 'PIN / Password akun minimal 4 karakter.' };
      }

      const ts = Date.now().toString(36);
      const userRole: UserRole = input.roleMode === 'WALI_KELAS' ? 'WALI_KELAS' : 'GURU';
      const newUserId = `usr-${userRole === 'WALI_KELAS' ? 'wali' : 'guru'}-${ts}`;
      const slug = nama
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '.')
        .replace(/^\.+|\.+$/g, '')
        .slice(0, 22);

      const pinHash = trimmedPin ? await hashPersonalUserPin(newUserId, trimmedPin) : undefined;
      const waliClass =
        input.roleMode === 'WALI_KELAS' && input.waliClassId
          ? state.classes.find((c) => c.id === input.waliClassId)
          : undefined;
      const chosenEkskul =
        input.roleMode === 'PEMBINA_EKSKUL'
          ? state.ekskulOptions.find((e) => e.id === input.ekskulId) ?? state.ekskulOptions[0]
          : undefined;

      const jabatan =
        input.roleMode === 'WALI_KELAS'
          ? waliClass
            ? `Wali Kelas ${waliClass.nama}`
            : 'Wali Kelas'
          : input.roleMode === 'PEMBINA_EKSKUL'
          ? `Pembina ${chosenEkskul?.nama ?? 'Ekstrakurikuler'}`
          : input.subjectIds.length > 0
          ? `Guru Mapel (${input.subjectIds.length} Mapel)`
          : 'Guru Mata Pelajaran';

      const newUser: UserAccount = {
        id: newUserId,
        username: `${slug || 'gtk'}.${ts.slice(-3)}`,
        nama,
        nip: input.nip?.trim() || '-',
        nuptk: input.nuptk?.trim() || undefined,
        role: userRole,
        jabatan,
        waliKelasId: waliClass?.id,
        pinHash,
      };

      const targetClassIds =
        input.roleMode === 'WALI_KELAS' && waliClass
          ? Array.from(new Set([waliClass.id, ...input.classIds]))
          : input.classIds;

      const nowIso = new Date().toISOString();

      setState((prev) => {
        const nextUsers = [...prev.users, newUser];
        const nextClasses =
          input.roleMode === 'WALI_KELAS' && waliClass
            ? prev.classes.map((c) =>
                c.id === waliClass.id
                  ? {
                      ...c,
                      waliKelasId: newUser.id,
                      waliKelasNama: newUser.nama,
                      waliKelasNip: newUser.nip,
                    }
                  : c
              )
            : prev.classes;

        const nextPlottings = [...prev.plottings];
        for (const subjectId of input.subjectIds) {
          for (const classId of targetClassIds) {
            const exists = nextPlottings.some(
              (p) =>
                p.teacherId === newUser.id &&
                p.subjectId === subjectId &&
                p.classId === classId
            );
            if (!exists) {
              nextPlottings.push({
                id: `plt-${ts}-${subjectId}-${classId}-${Math.random().toString(36).slice(2, 5)}`,
                teacherId: newUser.id,
                subjectId,
                classId,
              });
            }
          }
        }

        const nextEkskulPlottings = [...prev.ekskulPlottings];
        if (input.roleMode === 'PEMBINA_EKSKUL' && chosenEkskul) {
          nextEkskulPlottings.push({
            id: `eksp-${ts}-${chosenEkskul.id}`,
            teacherId: newUser.id,
            ekskulId: chosenEkskul.id,
            scopeType: input.ekskulScope ?? 'ALL_NON_PAUD',
            classIds: input.ekskulScope === 'CLASSES' ? input.classIds : [],
            assignedAt: nowIso,
          });
        }

        return {
          ...prev,
          users: nextUsers,
          classes: nextClasses,
          plottings: nextPlottings,
          ekskulPlottings: nextEkskulPlottings,
        };
      });

      pushToast(
        'success',
        `Akun GTK ${nama} berhasil ditambahkan`,
        `${jabatan}${pinHash ? ' · Dilindungi PIN pribadi SHA-256.' : '.'}`
      );
      return { ok: true, userId: newUserId };
    },
    [requireAdmin, state.classes, state.ekskulOptions, pushToast]
  );

  const updateGtkAccountPin = useCallback(
    async (userId: string, newPin: string): Promise<{ ok: boolean; error?: string }> => {
      if (!requireAdmin()) {
        return { ok: false, error: 'Akses ditolak.' };
      }
      const trimmed = newPin.trim();
      if (trimmed && trimmed.length < 4) {
        return { ok: false, error: 'PIN / Password minimal 4 karakter (atau kosongkan untuk menonaktifkan).' };
      }
      const nextHash = trimmed ? await hashPersonalUserPin(userId, trimmed) : undefined;
      setState((prev) => ({
        ...prev,
        users: prev.users.map((u) => (u.id === userId ? { ...u, pinHash: nextHash } : u)),
      }));
      pushToast(
        'success',
        trimmed ? 'PIN / Password akun diperbarui' : 'PIN pribadi akun dinonaktifkan',
        trimmed
          ? 'Akun GTK kini wajib memasukkan PIN pribadi saat login.'
          : 'Akun mengikuti kebijakan keamanan default sekolah.'
      );
      return { ok: true };
    },
    [requireAdmin, pushToast]
  );

  const saveGtkAccountAndAssignments = useCallback(
    async (input: {
      editingUserId?: string;
      nama: string;
      username?: string;
      email?: string;
      nip?: string;
      nuptk?: string;
      personalPin?: string;
      isAdmin?: boolean;
      teachingAssignments: { subjectId: string; classId: string }[];
      isWaliKelas: boolean;
      waliClassId?: string;
      isPembinaEkskul: boolean;
      ekskulAssignments: {
        ekskulId: string;
        scopeType: EkskulPembinaScope;
        classIds: string[];
      }[];
      isKoordinatorKokurikuler: boolean;
    }): Promise<{ ok: boolean; error?: string; userId?: string }> => {
      if (!requireAdmin()) {
        return { ok: false, error: 'Hanya Admin Sekolah yang dapat mengelola akun GTK.' };
      }

      const nama = input.nama.trim();
      if (!nama) {
        return { ok: false, error: 'Nama Lengkap & Gelar wajib diisi.' };
      }

      const trimmedPin = input.personalPin?.trim() ?? '';
      if (trimmedPin && trimmedPin.length < 4) {
        return { ok: false, error: 'Password / PIN akun minimal 4 karakter.' };
      }

      const isEdit = Boolean(input.editingUserId);
      const existingUser = isEdit
        ? state.users.find((u) => u.id === input.editingUserId)
        : undefined;

      if (isEdit && !existingUser) {
        return { ok: false, error: 'Akun GTK yang dipilih tidak ditemukan.' };
      }

      const ts = Date.now().toString(36);
      const slug = nama
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '.')
        .replace(/^\.+|\.+$/g, '')
        .slice(0, 22);

      const cleanUsername = (
        input.username?.trim().toLowerCase().replace(/[^a-z0-9._@-]/g, '') ||
        existingUser?.username ||
        `${slug || 'gtk'}.${ts.slice(-3)}`
      );

      const duplicateUsername = state.users.some(
        (u) => u.id !== existingUser?.id && u.username.toLowerCase() === cleanUsername
      );
      if (duplicateUsername) {
        return {
          ok: false,
          error: `Username "${cleanUsername}" sudah dipakai akun lain. Gunakan username berbeda.`,
        };
      }

      const resolvedRole: UserRole = input.isAdmin
        ? 'ADMIN'
        : input.isWaliKelas
        ? 'WALI_KELAS'
        : 'GURU';

      const targetUserId =
        existingUser?.id ??
        `usr-${resolvedRole === 'ADMIN' ? 'admin' : resolvedRole === 'WALI_KELAS' ? 'wali' : 'guru'}-${ts}`;

      const pinHash = trimmedPin
        ? await hashPersonalUserPin(targetUserId, trimmedPin)
        : existingUser?.pinHash;

      const waliClass =
        input.isWaliKelas && input.waliClassId
          ? state.classes.find((c) => c.id === input.waliClassId)
          : undefined;

      // Deduplicate teaching assignments
      const uniquePairsMap = new Map<string, { subjectId: string; classId: string }>();
      for (const pair of input.teachingAssignments) {
        if (!pair.subjectId || !pair.classId) continue;
        uniquePairsMap.set(`${pair.subjectId}::${pair.classId}`, pair);
      }
      const dedupedTeaching = Array.from(uniquePairsMap.values());
      const distinctSubjectsCount = new Set(dedupedTeaching.map((p) => p.subjectId)).size;

      // Build human-readable multi-role summary for jabatan
      const roleParts: string[] = [];
      if (input.isAdmin) roleParts.push('Admin / Operator');
      if (distinctSubjectsCount > 0) {
        roleParts.push(`Guru Mapel (${distinctSubjectsCount} Mapel)`);
      } else if (!input.isAdmin && !input.isWaliKelas && !input.isPembinaEkskul && !input.isKoordinatorKokurikuler) {
        roleParts.push('Guru Mata Pelajaran');
      }
      if (input.isWaliKelas) {
        roleParts.push(waliClass ? `Wali Kelas ${waliClass.nama}` : 'Wali Kelas');
      }
      if (input.isPembinaEkskul && input.ekskulAssignments.length > 0) {
        const ekskulNames = input.ekskulAssignments
          .map((e) => state.ekskulOptions.find((opt) => opt.id === e.ekskulId)?.nama)
          .filter(Boolean);
        roleParts.push(
          ekskulNames.length > 0 ? `Pembina ${ekskulNames[0]}${ekskulNames.length > 1 ? ` (+${ekskulNames.length - 1})` : ''}` : 'Pembina Ekskul'
        );
      }
      if (input.isKoordinatorKokurikuler) {
        roleParts.push('Koordinator Kokurikuler (P5)');
      }
      const jabatan = roleParts.join(' · ') || 'Guru Mata Pelajaran';

      const savedUser: UserAccount = {
        id: targetUserId,
        username: cleanUsername,
        email: input.email?.trim() || undefined,
        nama,
        nip: input.nip?.trim() || '-',
        nuptk: input.nuptk?.trim() || undefined,
        role: resolvedRole,
        jabatan,
        waliKelasId: input.isWaliKelas ? waliClass?.id : undefined,
        isWaliKelas: input.isWaliKelas,
        isPembinaEkskul: input.isPembinaEkskul && input.ekskulAssignments.length > 0,
        isKoordinatorKokurikuler: input.isKoordinatorKokurikuler,
        pinHash,
      };

      const nowIso = new Date().toISOString();

      setState((prev) => {
        const nextUsers = isEdit
          ? prev.users.map((u) => (u.id === targetUserId ? savedUser : u))
          : [...prev.users, savedUser];

        // Update class wali assignment cleanly
        const nextClasses = prev.classes.map((c) => {
          if (input.isWaliKelas && waliClass && c.id === waliClass.id) {
            return {
              ...c,
              waliKelasId: savedUser.id,
              waliKelasNama: savedUser.nama,
              waliKelasNip: savedUser.nip,
            };
          }
          // If this user was previously Wali of another class and is now reassigned or unchecked
          if (c.waliKelasId === savedUser.id && (!input.isWaliKelas || c.id !== waliClass?.id)) {
            return {
              ...c,
              waliKelasId: '',
              waliKelasNama: 'Belum Ditugaskan',
              waliKelasNip: '-',
            };
          }
          return c;
        });

        // Replace this teacher's subject-class plottings cleanly
        const otherPlottings = prev.plottings.filter((p) => p.teacherId !== targetUserId);
        const newPlottings: TeacherPlotting[] = dedupedTeaching.map((pair, idx) => ({
          id: `plt-${ts}-${idx}-${pair.subjectId}-${pair.classId}`,
          teacherId: targetUserId,
          subjectId: pair.subjectId,
          classId: pair.classId,
        }));

        // Replace this teacher's ekskul plottings cleanly
        const otherEkskuls = prev.ekskulPlottings.filter((e) => e.teacherId !== targetUserId);
        const newEkskuls: EkskulPembinaAssignment[] = input.isPembinaEkskul
          ? input.ekskulAssignments.map((ek, idx) => ({
              id: `eksp-${ts}-${idx}-${ek.ekskulId}`,
              teacherId: targetUserId,
              ekskulId: ek.ekskulId,
              scopeType: ek.scopeType,
              classIds: ek.scopeType === 'CLASSES' ? ek.classIds : [],
              assignedAt: nowIso,
            }))
          : [];

        return {
          ...prev,
          users: nextUsers,
          classes: nextClasses,
          plottings: [...otherPlottings, ...newPlottings],
          ekskulPlottings: [...otherEkskuls, ...newEkskuls],
        };
      });

      const nextUsersForCloud = isEdit
        ? state.users.map((u) => (u.id === targetUserId ? savedUser : u))
        : [...state.users, savedUser];
      const npsnKey = normalizeNpsnKey(state.school.npsn);
      if (!DEMO_SEED_NPSNS.has(npsnKey)) {
        const oldIdentifiers = isEdit && existingUser ? getAccountLookupIdentifiers(existingUser) : [];
        const newIdSet = new Set(getAccountLookupIdentifiers(savedUser));
        const removedIdentifiers = oldIdentifiers.filter((id) => !newIdSet.has(id));
        const syncRes = await syncSchoolAndAccountsToCloud({
          school: state.school,
          users: nextUsersForCloud,
          security: state.security,
          deactivatedIdentifiers: removedIdentifiers.length > 0 ? removedIdentifiers : undefined,
          onBeforeWrite: recordSelfWrite,
        });
        if (syncRes.ok) {
          lastCloudSyncSignatureRef.current = JSON.stringify({
            npsn: npsnKey,
            school: state.school,
            users: nextUsersForCloud,
            security: state.security,
          });
          setCloudSyncStatus('saved');
        } else {
          setCloudSyncStatus('error');
          pushToast(
            'error',
            'Sinkronisasi Akun GTK ke Server Gagal',
            syncRes.error || 'Perubahan tersimpan sementara, tetapi gagal dikirim ke server cloud.'
          );
          return { ok: false, error: syncRes.error };
        }
      }

      pushToast(
        'success',
        isEdit ? `Akun & penugasan ${nama} diperbarui` : `Akun GTK ${nama} berhasil didaftarkan`,
        `${jabatan} · Username: ${cleanUsername}`
      );
      return { ok: true, userId: targetUserId };
    },
    [requireAdmin, state.users, state.classes, state.ekskulOptions, state.school, state.security, pushToast]
  );

  const bulkUpsertGtkAccountsFromImport = useCallback(
    async (
      rows: {
        nama: string;
        nip?: string;
        nuptk?: string;
        username?: string;
        personalPin?: string;
        teachingPairs: { subjectId: string; classId: string }[];
        isWaliKelas: boolean;
        waliClassId?: string;
        isPembinaEkskul: boolean;
        ekskulIds: string[];
        isKoordinatorKokurikuler: boolean;
      }[]
    ): Promise<{ ok: boolean; created: number; updated: number; error?: string }> => {
      if (!requireAdmin()) {
        return {
          ok: false,
          created: 0,
          updated: 0,
          error: 'Hanya Admin Sekolah yang dapat mengimpor akun GTK secara massal.',
        };
      }

      const validRows = rows.filter((r) => r.nama.trim().length > 0);
      if (validRows.length === 0) {
        return {
          ok: false,
          created: 0,
          updated: 0,
          error: 'Tidak ada baris akun GTK valid untuk disimpan.',
        };
      }

      const ts = Date.now().toString(36);
      const nowIso = new Date().toISOString();

      // Pre-resolve IDs and SHA-256 PIN hashes outside setState
      const existingUsers = state.users;
      const usedUsernames = new Set(existingUsers.map((u) => u.username.toLowerCase()));

      interface PreparedGtkEntry {
        user: UserAccount;
        isUpdate: boolean;
        teachingPairs: { subjectId: string; classId: string }[];
        isWaliKelas: boolean;
        waliClassId?: string;
        isPembinaEkskul: boolean;
        ekskulIds: string[];
      }

      const prepared: PreparedGtkEntry[] = [];

      for (let i = 0; i < validRows.length; i++) {
        const row = validRows[i];
        const nama = row.nama.trim();
        const nipClean = row.nip?.trim() || '-';
        const nuptkClean = row.nuptk?.trim() || undefined;
        const requestedUsername = row.username
          ?.trim()
          .toLowerCase()
          .replace(/[^a-z0-9._@-]/g, '');

        const existingMatch = existingUsers.find(
          (u) =>
            (requestedUsername && u.username.toLowerCase() === requestedUsername) ||
            (nipClean !== '-' && nipClean.length >= 8 && u.nip === nipClean) ||
            u.nama.toLowerCase() === nama.toLowerCase()
        );

        let cleanUsername = existingMatch?.username ?? requestedUsername ?? '';
        if (!cleanUsername) {
          const baseSlug = nama
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '.')
            .replace(/^\.+|\.+$/g, '')
            .slice(0, 20);
          cleanUsername = baseSlug || `guru.${ts.slice(-3)}${i}`;
        }

        if (!existingMatch) {
          let candidate = cleanUsername;
          let suffix = 2;
          while (usedUsernames.has(candidate.toLowerCase())) {
            candidate = `${cleanUsername.slice(0, 18)}${suffix}`;
            suffix++;
          }
          cleanUsername = candidate;
          usedUsernames.add(cleanUsername.toLowerCase());
        }

        const resolvedRole: UserRole =
          existingMatch?.role === 'ADMIN'
            ? 'ADMIN'
            : row.isWaliKelas
            ? 'WALI_KELAS'
            : 'GURU';

        const targetUserId =
          existingMatch?.id ??
          `usr-${resolvedRole === 'WALI_KELAS' ? 'wali' : 'guru'}-imp-${ts}-${i}`;

        const rawPin = row.personalPin?.trim() ?? '';
        const pinHash =
          rawPin.length >= 4
            ? await hashPersonalUserPin(targetUserId, rawPin)
            : existingMatch?.pinHash;

        // Deduplicate teaching pairs
        const pairMap = new Map<string, { subjectId: string; classId: string }>();
        for (const p of row.teachingPairs) {
          if (p.subjectId && p.classId) {
            pairMap.set(`${p.subjectId}::${p.classId}`, p);
          }
        }
        const dedupedTeaching = Array.from(pairMap.values());
        const distinctSubjectsCount = new Set(dedupedTeaching.map((p) => p.subjectId)).size;

        const waliClass =
          row.isWaliKelas && row.waliClassId
            ? state.classes.find((c) => c.id === row.waliClassId)
            : undefined;
        const validEkskulIds = row.isPembinaEkskul
          ? Array.from(
              new Set(
                row.ekskulIds.filter((eid) => state.ekskulOptions.some((opt) => opt.id === eid))
              )
            )
          : [];

        const roleParts: string[] = [];
        if (resolvedRole === 'ADMIN') roleParts.push('Admin / Operator');
        if (distinctSubjectsCount > 0) {
          roleParts.push(`Guru Mapel (${distinctSubjectsCount} Mapel)`);
        } else if (
          resolvedRole !== 'ADMIN' &&
          !row.isWaliKelas &&
          validEkskulIds.length === 0 &&
          !row.isKoordinatorKokurikuler
        ) {
          roleParts.push('Guru Mata Pelajaran');
        }
        if (row.isWaliKelas) {
          roleParts.push(waliClass ? `Wali Kelas ${waliClass.nama}` : 'Wali Kelas');
        }
        if (validEkskulIds.length > 0) {
          const firstEks = state.ekskulOptions.find((e) => e.id === validEkskulIds[0])?.nama;
          roleParts.push(
            firstEks
              ? `Pembina ${firstEks}${validEkskulIds.length > 1 ? ` (+${validEkskulIds.length - 1})` : ''}`
              : 'Pembina Ekskul'
          );
        }
        if (row.isKoordinatorKokurikuler) {
          roleParts.push('Koordinator Kokurikuler (P5)');
        }

        const userObj: UserAccount = {
          ...(existingMatch ?? {}),
          id: targetUserId,
          username: cleanUsername,
          nama,
          nip: nipClean,
          nuptk: nuptkClean ?? existingMatch?.nuptk,
          role: resolvedRole,
          jabatan: roleParts.join(' · ') || 'Guru Mata Pelajaran',
          waliKelasId: row.isWaliKelas ? waliClass?.id : undefined,
          isWaliKelas: row.isWaliKelas && Boolean(waliClass),
          isPembinaEkskul: validEkskulIds.length > 0,
          isKoordinatorKokurikuler: row.isKoordinatorKokurikuler,
          pinHash,
        };

        prepared.push({
          user: userObj,
          isUpdate: Boolean(existingMatch),
          teachingPairs: dedupedTeaching,
          isWaliKelas: row.isWaliKelas && Boolean(waliClass),
          waliClassId: waliClass?.id,
          isPembinaEkskul: validEkskulIds.length > 0,
          ekskulIds: validEkskulIds,
        });
      }

      let createdCount = 0;
      let updatedCount = 0;
      let totalPlottingsAdded = 0;

      setState((prev) => {
        const nextUsers = [...prev.users];
        let nextClasses = [...prev.classes];
        let nextPlottings = [...prev.plottings];
        let nextEkskuls = [...prev.ekskulPlottings];

        for (let idx = 0; idx < prepared.length; idx++) {
          const entry = prepared[idx];
          const existingIdx = nextUsers.findIndex((u) => u.id === entry.user.id);
          if (existingIdx >= 0) {
            nextUsers[existingIdx] = entry.user;
            updatedCount++;
          } else {
            nextUsers.push(entry.user);
            createdCount++;
          }

          // Update Wali Kelas binding if assigned
          if (entry.isWaliKelas && entry.waliClassId) {
            nextClasses = nextClasses.map((c) =>
              c.id === entry.waliClassId
                ? {
                    ...c,
                    waliKelasId: entry.user.id,
                    waliKelasNama: entry.user.nama,
                    waliKelasNip: entry.user.nip,
                  }
                : c
            );
          }

          // Replace / set teacher subject-class plottings when provided
          if (entry.teachingPairs.length > 0) {
            nextPlottings = nextPlottings.filter((p) => p.teacherId !== entry.user.id);
            entry.teachingPairs.forEach((pair, pIdx) => {
              nextPlottings.push({
                id: `plt-imp-${ts}-${idx}-${pIdx}-${pair.subjectId}-${pair.classId}`,
                teacherId: entry.user.id,
                subjectId: pair.subjectId,
                classId: pair.classId,
              });
              totalPlottingsAdded++;
            });
          }

          // Replace / set pembina ekskul plottings when provided
          if (entry.isPembinaEkskul && entry.ekskulIds.length > 0) {
            nextEkskuls = nextEkskuls.filter((e) => e.teacherId !== entry.user.id);
            entry.ekskulIds.forEach((ekskulId, eIdx) => {
              nextEkskuls.push({
                id: `eksp-imp-${ts}-${idx}-${eIdx}-${ekskulId}`,
                teacherId: entry.user.id,
                ekskulId,
                scopeType: 'ALL_NON_PAUD',
                classIds: [],
                assignedAt: nowIso,
              });
            });
          }
        }

        return {
          ...prev,
          users: nextUsers,
          classes: nextClasses,
          plottings: nextPlottings,
          ekskulPlottings: nextEkskuls,
        };
      });

      pushToast(
        'success',
        `${prepared.length} Akun GTK diaktifkan (${createdCount} baru, ${updatedCount} diperbarui)`,
        `${totalPlottingsAdded} pasangan Mapel-Kelas & seluruh tugas tambahan siap digunakan untuk Login 3 Tab.`
      );
      return { ok: true, created: createdCount, updated: updatedCount };
    },
    [requireAdmin, state.users, state.classes, state.ekskulOptions, pushToast]
  );

  const deleteGtkAccount = useCallback(
    (userId: string) => {
      if (!requireAdmin()) return;
      if (currentUser?.id === userId) {
        pushToast('warning', 'Tidak dapat menghapus akun yang sedang digunakan');
        return;
      }
      const target = state.users.find((u) => u.id === userId);
      if (!target) return;
      if (
        target.role === 'ADMIN' &&
        state.users.filter((u) => u.role === 'ADMIN').length <= 1
      ) {
        pushToast('warning', 'Minimal harus ada 1 akun Admin Sekolah');
        return;
      }

      const remainingUsers = state.users.filter((u) => u.id !== userId);
      setState((prev) => ({
        ...prev,
        users: prev.users.filter((u) => u.id !== userId),
        classes: prev.classes.map((c) =>
          c.waliKelasId === userId
            ? {
                ...c,
                waliKelasId: '',
                waliKelasNama: 'Belum Ditugaskan',
                waliKelasNip: '-',
              }
            : c
        ),
        plottings: prev.plottings.filter((p) => p.teacherId !== userId),
        ekskulPlottings: prev.ekskulPlottings.filter((e) => e.teacherId !== userId),
      }));

      const npsnKey = normalizeNpsnKey(state.school.npsn);
      if (!DEMO_SEED_NPSNS.has(npsnKey)) {
        void syncSchoolAndAccountsToCloud({
          school: state.school,
          users: remainingUsers,
          security: state.security,
          deactivatedUsers: [target],
          onBeforeWrite: (docKey, updatedAt) => {
            lastWrittenTimestampsRef.current[docKey] = updatedAt;
          },
        }).then((res) => {
          if (res.ok) {
            lastCloudSyncSignatureRef.current = JSON.stringify({
              npsn: npsnKey,
              school: state.school,
              users: remainingUsers,
              security: state.security,
            });
            setCloudSyncStatus('saved');
          } else {
            setCloudSyncStatus('error');
            pushToast(
              'error',
              'Gagal Menghapus Akun GTK di Server',
              res.error || 'Periksa koneksi internet Anda lalu coba ulangi.'
            );
          }
        });
      }

      pushToast('info', `Akun ${target.nama} telah dihapus`);
    },
    [requireAdmin, currentUser?.id, state.users, state.school, state.security, pushToast]
  );

  const registerGtkAccount = useCallback(
    async (input: {
      nama: string;
      nip?: string;
      role: Exclude<UserRole, 'ADMIN'>;
      waliKelasId?: string;
      rolePin?: string;
    }): Promise<{ ok: boolean; error?: string; userId?: string }> => {
      const nama = input.nama.trim();
      if (!nama) {
        return { ok: false, error: 'Nama lengkap GTK wajib diisi.' };
      }

      if (state.security?.schoolLockEnabled) {
        const sec = state.security;
        const targetHash =
          input.role === 'WALI_KELAS'
            ? sec.waliPinHash || sec.guruPinHash
            : sec.guruPinHash;
        const roleKey =
          input.role === 'WALI_KELAS' && !sec.waliPinHash ? 'GURU' : input.role;
        if (!targetHash || !input.rolePin?.trim()) {
          return {
            ok: false,
            error: 'Mode Keamanan Sekolah aktif. Masukkan PIN akses peran dari Operator Sekolah.',
          };
        }
        const candidate = await hashRolePin(roleKey, input.rolePin);
        if (candidate !== targetHash) {
          return { ok: false, error: 'PIN akses peran tidak sesuai.' };
        }
      }

      const assignedClass =
        input.role === 'WALI_KELAS' && input.waliKelasId
          ? state.classes.find((c) => c.id === input.waliKelasId)
          : undefined;

      const newUserId = `usr-${input.role === 'WALI_KELAS' ? 'wali' : 'guru'}-${Date.now().toString(36)}`;
      const slug = nama
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '.')
        .replace(/^\.+|\.+$/g, '')
        .slice(0, 24);
      const newUser: UserAccount = {
        id: newUserId,
        username: `${slug || 'gtk'}.${Date.now().toString(36).slice(-3)}`,
        nama,
        nip: input.nip?.trim() || '-',
        role: input.role,
        jabatan:
          input.role === 'WALI_KELAS'
            ? assignedClass
              ? `Wali Kelas ${assignedClass.nama}`
              : 'Wali Kelas'
            : 'Guru Mata Pelajaran',
        waliKelasId: assignedClass?.id,
      };

      setState((prev) => ({
        ...prev,
        users: [...prev.users, newUser],
      }));

      setCurrentUserId(newUserId);
      pushToast(
        'success',
        `Akun ${nama} berhasil didaftarkan`,
        `Anda langsung masuk sebagai ${newUser.jabatan}.`
      );
      return { ok: true, userId: newUserId };
    },
    [state.classes, state.security, pushToast]
  );

  const logout = useCallback(
    (reason?: string) => {
      // Best-effort immediate flush of any unsaved cloud workspace edits before tearing down session
      const snapshotState = latestStateRef.current;
      const npsnKey = normalizeNpsnKey(snapshotState.school.npsn);
      if (
        !DEMO_SEED_NPSNS.has(npsnKey) &&
        cloudReadyNpsnRef.current === npsnKey
      ) {
        const prevSigs = { ...lastWorkspaceSignaturesRef.current };
        const prevClassIds = new Set(knownSyncedClassIdsRef.current);
        const prevAllowedClassIds = allowedSyncedClassIdsRef.current
          ? new Set(allowedSyncedClassIdsRef.current)
          : undefined;
        const touchedCopy: Record<string, Set<string>> = {};
        for (const [cid, set] of Object.entries(touchedGradeSubjectsByClassRef.current)) {
          touchedCopy[cid] = new Set(set);
        }
        const activeUserIdOnLogout = currentUserId;
        void enqueueCloudWrite(async () => {
          const flushRes = await syncWorkspaceDeltasToCloud({
            npsn: npsnKey,
            state: snapshotState,
            lastSignatures: prevSigs,
            previouslySyncedClassIds: prevClassIds,
            allowedClassIds: prevAllowedClassIds,
            touchedGradeSubjectsByClass: touchedCopy,
          });
          if (flushRes.ok && activeUserIdOnLogout) {
            for (const cid of Object.keys(touchedCopy)) {
              clearUnsavedGradeDraftForClass(npsnKey, activeUserIdOnLogout, cid);
            }
          }
        });
      }

      if (CLOUD_FIRESTORE_PAUSED) {
        saveOfflineWorkspace(snapshotState);
        touchedGradeSubjectsByClassRef.current = {};
        setUnsavedGradeClassIds([]);
        saveLightweightSession(null);
        setCurrentUserId(null);
        setActiveSessionRole(null);
        setCloudSyncStatus('saved');
        pushToast(
          'info',
          reason ? 'Sesi berakhir otomatis' : 'Berhasil keluar (data lokal tetap tersimpan di perangkat)',
          reason
        );
        return;
      }

      clearCloudTabCache();
      cloudReadyNpsnRef.current = null;
      allowedSyncedClassIdsRef.current = undefined;
      lastCloudSyncSignatureRef.current = '';
      lastWorkspaceSignaturesRef.current = {};
      lastWrittenTimestampsRef.current = {};
      recentWrittenTimestampsRef.current = {};
      touchedGradeSubjectsByClassRef.current = {};
      setUnsavedGradeClassIds([]);
      knownSyncedClassIdsRef.current = new Set();
      saveLightweightSession(null);
      setCurrentUserId(null);
      setActiveSessionRole(null);
      setState(createInitialSeedState());
      setCloudSyncStatus('idle');
      pushToast(
        'info',
        reason ? 'Sesi berakhir otomatis' : 'Berhasil keluar dari sesi e-Rapor',
        reason
      );
    },
    [currentUserId, enqueueCloudWrite, pushToast]
  );

  const resetDemoData = useCallback(() => {
    if (state.security?.schoolLockEnabled && currentUser?.role !== 'ADMIN') {
      pushToast(
        'error',
        'Reset diblokir dalam Mode Keamanan Sekolah',
        'Hanya Admin Sekolah yang terautentikasi yang dapat mereset data.'
      );
      return;
    }
    const fresh = createInitialSeedState();
    setState(fresh);
    pushToast('info', 'Data awal (seeder) dipulihkan', 'Seluruh data uji coba telah dikembalikan ke kondisi awal.');
  }, [state.security?.schoolLockEnabled, currentUser?.role, pushToast]);

  /**
   * Auto-Reset Data Simulasi Demo saat Super Admin mengaktifkan lisensi sekolah (ACTIVE).
   * Menghapus seluruh siswa contoh, nilai simulasi, absensi contoh, guru simulasi, & CP/TP simulasi,
   * sambil mempertahankan HANYA Profil Identitas Sekolah, Akun Admin Utama, dan Rombel/Mapel kosong sesuai jenjang.
   */
  const purgeDemoDataOnActivation = useCallback(
    (activatedNpsn: string, activatedSchoolName?: string) => {
      const targetKey = normalizeNpsnKey(activatedNpsn);
      const currentKey = normalizeNpsnKey(state.school.npsn);
      if (targetKey !== currentKey) {
        return;
      }

      const existingAdmin =
        state.users.find((u) => u.role === 'ADMIN') ?? {
          id: `usr-admin-${Date.now().toString(36)}`,
          username: `admin_${currentKey}`,
          nama: 'Administrator Sekolah',
          nip: '-',
          role: 'ADMIN' as UserRole,
          jabatan: `Admin / Operator ${state.school.namaSekolah}`,
        };

      const preservedSchoolName =
        state.school.namaSekolah?.trim() || activatedSchoolName?.trim() || 'Satuan Pendidikan';

      const primaryAdmin: UserAccount = {
        ...existingAdmin,
        role: 'ADMIN',
        jabatan: `Admin / Operator ${preservedSchoolName}`,
        waliKelasId: undefined,
        isWaliKelas: false,
        isPembinaEkskul: false,
        isKoordinatorKokurikuler: false,
      };

      const cleanClasses = buildCleanProductionClassesForJenjang(state.school.jenjang);
      const removedUsers = state.users.filter((u) => u.id !== primaryAdmin.id);
      const nextSchoolAfterPurge: SchoolProfile = {
        ...state.school,
        namaSekolah: preservedSchoolName,
      };
      const nextSecurityAfterPurge: SchoolSecurityConfig = {
        ...DEFAULT_SECURITY_CONFIG,
        ...(state.security ?? {}),
        hideDemoQuickSwitch: true,
      };

      setState((prev) => ({
        ...prev,
        school: {
          ...prev.school,
          namaSekolah: preservedSchoolName,
        },
        users: [primaryAdmin],
        classes: cleanClasses,
        students: [],
        masterCPTP: [],
        plottings: [],
        ekskulPlottings: [],
        grades: [],
        waliRecords: [],
        paudRecords: [],
        pklPartners: [],
        pklRecords: [],
        dailyAttendances: [],
        qrAttendanceSessions: [],
        syncQueue: [],
        syncLogs: [],
        security: {
          ...DEFAULT_SECURITY_CONFIG,
          ...(prev.security ?? {}),
          hideDemoQuickSwitch: true,
        },
      }));

      if (!DEMO_SEED_NPSNS.has(currentKey) && removedUsers.length > 0) {
        void syncSchoolAndAccountsToCloud({
          school: nextSchoolAfterPurge,
          users: [primaryAdmin],
          security: nextSecurityAfterPurge,
          deactivatedUsers: removedUsers,
          onBeforeWrite: (docKey, updatedAt) => {
            lastWrittenTimestampsRef.current[docKey] = updatedAt;
          },
        }).then((res) => {
          if (res.ok) {
            lastCloudSyncSignatureRef.current = JSON.stringify({
              npsn: currentKey,
              school: nextSchoolAfterPurge,
              users: [primaryAdmin],
              security: nextSecurityAfterPurge,
            });
          }
        });
      }

      // If currently signed in as a deleted demo teacher/wali, switch cleanly to the preserved Primary Admin
      setCurrentUserId((prevId) => {
        if (!prevId) return null;
        return primaryAdmin.id;
      });
      setActiveSessionRole((prevRole) => (prevRole ? 'ADMIN' : null));
    },
    [state.school, state.security, state.users]
  );

  /**
   * Pembersih aman untuk sesi sekolah terdaftar / ACTIVE yang mungkin masih menyimpan
   * sisa rombel contoh (kls-prod-*) atau siswa simulasi lama dari versi sebelumnya,
   * tanpa pernah menyentuh data asli unggahan operator ataupun data demo bawaan (NPSN 20219888).
   */
  const sanitizeLegacyDemoArtifactsIfActive = useCallback((isLicenseActive: boolean) => {
    setState((prev) => {
      // Jangan pernah sentuh sekolah simulasi bawaan 1-klik (SMP Negeri 5 Nusantara Bandung)
      if (DEMO_SEED_NPSNS.has(normalizeNpsnKey(prev.school.npsn))) {
        return prev;
      }

      const hasLegacyProdEmptyClasses = prev.classes.some(
        (c) =>
          c.id.startsWith('kls-prod-') &&
          !prev.students.some((s) => s.classId === c.id)
      );

      // Deteksi hanya jika seluruh siswa yang ada 100% berasal dari starter pool lama (bukan sis-dpk-*)
      const allStudentsAreUntouchedStarterSamples =
        prev.students.length > 0 &&
        prev.students.every(
          (s) =>
            !s.id.startsWith('sis-dpk-') &&
            !s.id.startsWith('sis-manual-') &&
            /^sis-[a-z0-9]+-\d+-\d+$/.test(s.id) &&
            SAMPLE_DEMO_STUDENT_NAMES.has(s.nama.toLowerCase())
        );

      if (!hasLegacyProdEmptyClasses && !allStudentsAreUntouchedStarterSamples) {
        return prev;
      }

      // Pada sekolah aktif atau sekolah baru yang 100% masih berisi sampel lama
      if (!isLicenseActive && !allStudentsAreUntouchedStarterSamples) {
        return prev;
      }

      if (allStudentsAreUntouchedStarterSamples) {
        const sampleStudentIds = new Set(prev.students.map((s) => s.id));
        const sampleClassIds = new Set(prev.classes.map((c) => c.id));
        const onlyAdminUsers = prev.users.filter((u) => u.role === 'ADMIN');
        return {
          ...prev,
          users: onlyAdminUsers.length > 0 ? onlyAdminUsers : prev.users.slice(0, 1),
          classes: [],
          students: [],
          plottings: prev.plottings.filter((p) => !sampleClassIds.has(p.classId)),
          grades: prev.grades.filter((g) => !sampleStudentIds.has(g.studentId)),
          waliRecords: prev.waliRecords.filter((w) => !sampleStudentIds.has(w.studentId)),
          paudRecords: prev.paudRecords.filter((p) => !sampleStudentIds.has(p.studentId)),
          pklRecords: prev.pklRecords.filter((p) => !sampleStudentIds.has(p.studentId)),
          dailyAttendances: [],
          qrAttendanceSessions: [],
        };
      }

      // Hapus hanya rombel contoh kosong (kls-prod-*) yang belum memiliki siswa sama sekali
      const removedClassIds = new Set(
        prev.classes
          .filter(
            (c) =>
              c.id.startsWith('kls-prod-') &&
              !prev.students.some((s) => s.classId === c.id)
          )
          .map((c) => c.id)
      );

      return {
        ...prev,
        classes: prev.classes.filter((c) => !removedClassIds.has(c.id)),
        plottings: prev.plottings.filter((p) => !removedClassIds.has(p.classId)),
      };
    });
  }, []);

  // 1. Admin: Update School Profile & Kop Logos
  const updateSchoolProfile = useCallback(
    (patch: Partial<SchoolProfile>) => {
      if (!requireAdmin()) return;
      const sanitizedPatch: Partial<SchoolProfile> = { ...patch };
      if (sanitizedPatch.logoKiri !== undefined && !isSafeImageDataUrl(sanitizedPatch.logoKiri)) {
        pushToast('error', 'Logo kiri ditolak', 'Format gambar tidak aman atau melebihi batas ukuran.');
        return;
      }
      if (sanitizedPatch.logoKanan !== undefined && !isSafeImageDataUrl(sanitizedPatch.logoKanan)) {
        pushToast('error', 'Logo kanan ditolak', 'Format gambar tidak aman atau melebihi batas ukuran.');
        return;
      }
      const currentNpsnKey = normalizeNpsnKey(state.school.npsn);
      // Lock NPSN to the registered school's permanent Primary Key so cloud sync can never desync
      if (!DEMO_SEED_NPSNS.has(currentNpsnKey)) {
        sanitizedPatch.npsn = currentNpsnKey;
      }

      let jenjangChangedTo: Jenjang | null = null;
      setState((prev) => {
        const nextJenjang = sanitizedPatch.jenjang ?? prev.school.jenjang;
        const isJenjangChanged = nextJenjang !== prev.school.jenjang;
        if (isJenjangChanged) {
          jenjangChangedTo = nextJenjang;
        }
        return {
          ...prev,
          school: { ...prev.school, ...sanitizedPatch },
          masterCPTP: isJenjangChanged
            ? buildDefaultMasterCPTPForJenjang(nextJenjang)
            : prev.masterCPTP,
        };
      });
      const mergedSchool: SchoolProfile = { ...state.school, ...sanitizedPatch };
      const mergedNpsnKey = normalizeNpsnKey(mergedSchool.npsn);
      if (!DEMO_SEED_NPSNS.has(mergedNpsnKey)) {
        void syncSchoolAndAccountsToCloud({
          school: mergedSchool,
          users: state.users,
          security: state.security,
          onBeforeWrite: (docKey, updatedAt) => {
            lastWrittenTimestampsRef.current[docKey] = updatedAt;
          },
        }).then((res) => {
          if (res.ok) {
            lastCloudSyncSignatureRef.current = JSON.stringify({
              npsn: mergedNpsnKey,
              school: mergedSchool,
              users: state.users,
              security: state.security,
            });
            setCloudSyncStatus('saved');
          } else {
            setCloudSyncStatus('error');
            pushToast(
              'error',
              'Gagal Menyimpan Profil ke Server Cloud',
              res.error || 'Periksa koneksi internet Anda lalu coba simpan ulang.'
            );
          }
        });
      }

      if (jenjangChangedTo) {
        pushToast(
          'success',
          `Jenjang sekolah diperbarui ke ${jenjangChangedTo}`,
          `Master CP, Tujuan Pembelajaran (TP), ATP & Fase Kurikulum telah disesuaikan otomatis dengan jenjang ${jenjangChangedTo}.`
        );
      } else {
        pushToast('success', 'Identitas & Kop Sekolah tersimpan', 'Perubahan otomatis berlaku di seluruh cetakan rapor dan disinkronkan ke server.');
      }
    },
    [requireAdmin, state.school, state.users, state.security, pushToast]
  );

  // 2. Admin: Upsert Master CP/TP/ATP & Ekskul (syncs directly to all Guru Mapel & Pembina Ekskul)
  const saveMasterCPTP = useCallback(
    (record: MasterCPTP) => {
      if (!requireAdmin()) return;
      const affectedGuruCount = new Set(
        state.plottings.filter((p) => p.subjectId === record.subjectId).map((p) => p.teacherId)
      ).size;
      const affectedPembinaCount = new Set(
        state.ekskulPlottings
          .filter((e) => e.ekskulId === record.subjectId)
          .map((e) => e.teacherId)
      ).size;

      setState((prev) => {
        const exists = prev.masterCPTP.some((m) => m.subjectId === record.subjectId);
        const nextMaster = exists
          ? prev.masterCPTP.map((m) => (m.subjectId === record.subjectId ? record : m))
          : [...prev.masterCPTP, record];
        return { ...prev, masterCPTP: nextMaster };
      });

      const isEkskulTarget = state.ekskulOptions.some((e) => e.id === record.subjectId);
      const syncDetail = isEkskulTarget
        ? `Tersinkron ke ${affectedPembinaCount} Pembina Ekstrakurikuler aktif (${record.daftarTP.length} target capaian).`
        : `Tersinkron ke ${affectedGuruCount} Guru Mapel aktif (${record.fase} · ${record.alokasiWaktu}).`;
      pushToast('success', 'Master CP, TP & ATP tersimpan', syncDetail);
    },
    [requireAdmin, state.plottings, state.ekskulPlottings, state.ekskulOptions, pushToast]
  );

  const saveMasterCPTPBulk = useCallback(
    (
      records: MasterCPTP[],
      mode: 'merge' | 'replace' = 'merge',
      options?: { silent?: boolean; autoDistribute?: boolean }
    ): MasterCpTpBulkResult => {
      const emptyResult: MasterCpTpBulkResult = {
        importedTpCount: 0,
        addedTpCount: 0,
        totalTpCount: 0,
        subjectCount: 0,
        ekskulCount: 0,
        syncedClassCount: 0,
        syncedTeacherCount: 0,
        fasesDetected: [],
        tingkatsDetected: [],
        syncedClassesByTingkat: {},
        perTargetSync: {},
      };

      if (!requireAdmin()) return emptyResult;
      if (records.length === 0) return emptyResult;

      const autoDistribute = options?.autoDistribute !== false;
      const ekskulIdSet = new Set(state.ekskulOptions.map((e) => e.id));
      const subjectMap = new Map(state.subjects.map((s) => [s.id, s]));

      const syncedClassIdUnion = new Set<string>();
      const syncedClassByTingkatSets = new Map<string, Set<string>>();
      const syncedTeacherIdUnion = new Set<string>();
      const fasesUnion = new Set<string>();
      const tingkatsUnion = new Set<string>();
      const perTargetSync: MasterCpTpBulkResult['perTargetSync'] = {};
      const classSubjectsToAdd = new Map<string, Set<string>>();

      let subjectCount = 0;
      let ekskulCount = 0;
      let importedTpCount = 0;
      let addedTpCount = 0;
      let totalTpCountAfter = 0;

      const enrichedRecords: MasterCPTP[] = records.map((rec) => {
        const isEkskul = ekskulIdSet.has(rec.subjectId) || rec.subjectId.startsWith('eks-');
        if (isEkskul) ekskulCount++;
        else subjectCount++;

        importedTpCount += rec.daftarTP.length;

        const existing = state.masterCPTP.find((m) => m.subjectId === rec.subjectId);
        const mergedFases = Array.from(
          new Set(
            [...(existing?.syncedFases ?? []), ...(rec.syncedFases ?? []), rec.fase].filter(Boolean)
          )
        );
        mergedFases.forEach((f) => fasesUnion.add(f));

        const tpTingkats = rec.daftarTP.flatMap((t) => t.tingkats ?? []);
        const mergedTingkats = Array.from(
          new Set(
            [
              ...(existing?.syncedTingkats ?? []),
              ...(rec.syncedTingkats ?? []),
              ...tpTingkats,
            ].filter(Boolean)
          )
        );
        mergedTingkats.forEach((tk) => tingkatsUnion.add(tk));

        const syncTargets = resolveSyncedTargetsForMaster({
          targetId: rec.subjectId,
          isEkskul,
          fases: mergedFases,
          tingkats: mergedTingkats.length > 0 ? mergedTingkats : undefined,
          jenjang: state.school.jenjang,
          classes: state.classes,
          plottings: state.plottings,
          ekskulPlottings: state.ekskulPlottings,
          subject: subjectMap.get(rec.subjectId),
        });

        const matchedClassIds = syncTargets.matchedClasses.map((c) => c.id);
        const targetByTingkatCounts: Record<string, number> = {};
        Object.entries(syncTargets.classesByTingkat).forEach(([tk, clsList]) => {
          targetByTingkatCounts[tk] = clsList.length;
          if (!syncedClassByTingkatSets.has(tk)) {
            syncedClassByTingkatSets.set(tk, new Set());
          }
          clsList.forEach((c) => syncedClassByTingkatSets.get(tk)!.add(c.id));
        });

        matchedClassIds.forEach((cid) => {
          syncedClassIdUnion.add(cid);
          if (autoDistribute && !isEkskul) {
            let set = classSubjectsToAdd.get(cid);
            if (!set) {
              set = new Set<string>();
              classSubjectsToAdd.set(cid, set);
            }
            set.add(rec.subjectId);
          }
        });
        syncTargets.matchedTeacherIds.forEach((tid) => syncedTeacherIdUnion.add(tid));

        // Calculate deduplicated count for accurate reporting
        let finalTpLength = rec.daftarTP.length;
        if (existing && mode === 'merge') {
          const existingDescs = new Set(
            existing.daftarTP.map((t) => t.deskripsi.trim().toLowerCase())
          );
          const freshCount = rec.daftarTP.filter(
            (t) => !existingDescs.has(t.deskripsi.trim().toLowerCase())
          ).length;
          addedTpCount += freshCount;
          finalTpLength = existing.daftarTP.length + freshCount;
        } else {
          addedTpCount += rec.daftarTP.length;
        }
        totalTpCountAfter += finalTpLength;

        perTargetSync[rec.subjectId] = {
          classCount: matchedClassIds.length,
          teacherCount: syncTargets.matchedTeacherIds.length,
          totalTp: finalTpLength,
          fases: mergedFases,
          tingkats: mergedTingkats,
          classesByTingkat: targetByTingkatCounts,
        };

        return {
          ...rec,
          syncedFases: mergedFases,
          syncedTingkats: mergedTingkats.length > 0 ? mergedTingkats : undefined,
          syncedClassIds: Array.from(
            new Set([...(existing?.syncedClassIds ?? []), ...matchedClassIds])
          ),
        };
      });

      setState((prev) => {
        const nextMaster = [...prev.masterCPTP];
        for (const rec of enrichedRecords) {
          const idx = nextMaster.findIndex((m) => m.subjectId === rec.subjectId);
          if (idx >= 0) {
            if (mode === 'merge') {
              const existing = nextMaster[idx];
              // Merge tingkats if duplicate TP description appears for another grade level
              const incomingByDesc = new Map(
                rec.daftarTP.map((t) => [t.deskripsi.trim().toLowerCase(), t])
              );
              const updatedExistingTPs = existing.daftarTP.map((t) => {
                const match = incomingByDesc.get(t.deskripsi.trim().toLowerCase());
                if (!match) return t;
                const combinedTingkats = Array.from(
                  new Set([...(t.tingkats ?? []), ...(match.tingkats ?? [])].filter(Boolean))
                );
                return {
                  ...t,
                  fase: t.fase || match.fase,
                  tingkats: combinedTingkats.length > 0 ? combinedTingkats : t.tingkats,
                };
              });
              const existingDescs = new Set(
                existing.daftarTP.map((t) => t.deskripsi.trim().toLowerCase())
              );
              const freshTPs = rec.daftarTP.filter(
                (t) => !existingDescs.has(t.deskripsi.trim().toLowerCase())
              );
              const combined = [...updatedExistingTPs, ...freshTPs].map((t, i) => ({
                ...t,
                atpUrutan: i + 1,
              }));
              nextMaster[idx] = {
                ...existing,
                fase: rec.fase || existing.fase,
                alokasiWaktu: rec.alokasiWaktu || existing.alokasiWaktu,
                capaianPembelajaran: rec.capaianPembelajaran || existing.capaianPembelajaran,
                daftarTP: combined,
                syncedFases: Array.from(
                  new Set(
                    [
                      ...(existing.syncedFases ?? []),
                      ...(rec.syncedFases ?? []),
                      rec.fase || existing.fase,
                    ].filter(Boolean)
                  )
                ),
                syncedTingkats: Array.from(
                  new Set(
                    [...(existing.syncedTingkats ?? []), ...(rec.syncedTingkats ?? [])].filter(
                      Boolean
                    )
                  )
                ),
                syncedClassIds: Array.from(
                  new Set([...(existing.syncedClassIds ?? []), ...(rec.syncedClassIds ?? [])])
                ),
              };
            } else {
              nextMaster[idx] = rec;
            }
          } else {
            nextMaster.push(rec);
          }
        }

        // Auto-distribute subject curriculum links to every matched class on the detected Tingkat/Fase
        const nextClasses =
          autoDistribute && classSubjectsToAdd.size > 0
            ? prev.classes.map((cls) => {
                const additions = classSubjectsToAdd.get(cls.id);
                if (!additions || additions.size === 0) return cls;
                const currentSet = new Set(cls.curriculumSubjectIds ?? []);
                let changed = false;
                additions.forEach((sid) => {
                  if (!currentSet.has(sid)) {
                    currentSet.add(sid);
                    changed = true;
                  }
                });
                return changed
                  ? { ...cls, curriculumSubjectIds: Array.from(currentSet) }
                  : cls;
              })
            : prev.classes;

        return { ...prev, masterCPTP: nextMaster, classes: nextClasses };
      });

      const syncedClassesByTingkat: Record<string, number> = {};
      syncedClassByTingkatSets.forEach((set, tk) => {
        syncedClassesByTingkat[tk] = set.size;
      });

      const result: MasterCpTpBulkResult = {
        importedTpCount,
        addedTpCount,
        totalTpCount: totalTpCountAfter,
        subjectCount,
        ekskulCount,
        syncedClassCount: syncedClassIdUnion.size,
        syncedTeacherCount: syncedTeacherIdUnion.size,
        fasesDetected: Array.from(fasesUnion),
        tingkatsDetected: Array.from(tingkatsUnion),
        syncedClassesByTingkat,
        perTargetSync,
      };

      if (!options?.silent) {
        const targetParts: string[] = [];
        if (subjectCount > 0) targetParts.push(`${subjectCount} Mata Pelajaran`);
        if (ekskulCount > 0) targetParts.push(`${ekskulCount} Ekstrakurikuler`);
        const targetLabel = targetParts.join(' & ') || `${records.length} Master`;
        const syncParts: string[] = [];
        if (result.syncedClassCount > 0) {
          syncParts.push(`${result.syncedClassCount} kelas aktif`);
        }
        if (result.syncedTeacherCount > 0) {
          syncParts.push(`${result.syncedTeacherCount} guru/pembina`);
        }
        const syncSummary =
          syncParts.length > 0
            ? `otomatis tersinkron ke ${syncParts.join(' & ')}`
            : 'tersimpan dan siap tersinkron otomatis ke seluruh kelas aktif';

        pushToast(
          'success',
          `Berhasil mengimpor ${importedTpCount} TP ke ${targetLabel}`,
          `Fase terdeteksi: ${result.fasesDetected.join(', ') || '-'} · ${syncSummary}.`
        );
      }

      return result;
    },
    [
      requireAdmin,
      state.ekskulOptions,
      state.subjects,
      state.masterCPTP,
      state.school.jenjang,
      state.classes,
      state.plottings,
      state.ekskulPlottings,
      pushToast,
    ]
  );

  const importMasterTPBulk = useCallback(
    (
      subjectId: string,
      fase: string,
      capaianPembelajaran: string,
      newTPs: TujuanPembelajaran[],
      alokasiWaktu?: string
    ) => {
      if (!requireAdmin()) return;
      setState((prev) => {
        const existing = prev.masterCPTP.find((m) => m.subjectId === subjectId);
        const updated: MasterCPTP = existing
          ? {
              ...existing,
              fase: fase || existing.fase,
              alokasiWaktu: alokasiWaktu || existing.alokasiWaktu,
              capaianPembelajaran: capaianPembelajaran || existing.capaianPembelajaran,
              daftarTP: [...existing.daftarTP, ...newTPs].map((t, idx) => ({
                ...t,
                atpUrutan: idx + 1,
              })),
            }
          : {
              id: `cp-${subjectId}-${Date.now()}`,
              subjectId,
              fase: fase || 'Fase E',
              alokasiWaktu: alokasiWaktu || '72 JP / Tahun',
              capaianPembelajaran:
                capaianPembelajaran ||
                'Capaian pembelajaran sesuai standar Kurikulum Merdeka 2025.1.',
              daftarTP: newTPs,
            };

        const nextMaster = existing
          ? prev.masterCPTP.map((m) => (m.subjectId === subjectId ? updated : m))
          : [...prev.masterCPTP, updated];
        return { ...prev, masterCPTP: nextMaster };
      });
      pushToast(
        'success',
        `${newTPs.length} Tujuan Pembelajaran diimpor`,
        `Master TP (${fase}${alokasiWaktu ? ` · ${alokasiWaktu}` : ''}) telah disinkronkan ke Guru & Pembina.`
      );
    },
    [requireAdmin, pushToast]
  );

  // 3. Admin: Multi-Mapel Teacher Plotting
  const addPlotting = useCallback(
    (teacherId: string, subjectId: string, classId: string) => {
      if (!requireAdmin()) return;
      let duplicated = false;
      setState((prev) => {
        const exists = prev.plottings.some(
          (p) => p.teacherId === teacherId && p.subjectId === subjectId && p.classId === classId
        );
        if (exists) {
          duplicated = true;
          return prev;
        }
        const item: TeacherPlotting = {
          id: `plt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          teacherId,
          subjectId,
          classId,
        };
        return { ...prev, plottings: [...prev.plottings, item] };
      });
      if (duplicated) {
        pushToast('warning', 'Plotting sudah terdaftar', 'Guru sudah ditugaskan untuk mata pelajaran dan kelas tersebut.');
      } else {
        pushToast('success', 'Plotting guru multi-mapel ditambahkan');
      }
    },
    [requireAdmin, pushToast]
  );

  const removePlotting = useCallback(
    (plottingId: string) => {
      if (!requireAdmin()) return;
      setState((prev) => ({
        ...prev,
        plottings: prev.plottings.filter((p) => p.id !== plottingId),
      }));
      pushToast('info', 'Penugasan mata pelajaran dihapus');
    },
    [requireAdmin, pushToast]
  );

  // 4. Guru Mapel: Update Grades (Sumatif TP) & Auto Description
  const upsertStudentGrade = useCallback(
    (
      studentId: string,
      subjectId: string,
      classId: string,
      tpScores: Record<string, number>,
      deskripsiCustom?: string
    ) => {
      markGradeSubjectTouched(classId, subjectId);
      setState((prev) => {
        const master = prev.masterCPTP.find((m) => m.subjectId === subjectId);
        const cls = prev.classes.find((c) => c.id === classId);
        const subj = prev.subjects.find((s) => s.id === subjectId);
        const daftarTP = getApplicableTPsForClass(master, cls, prev.school.jenjang, subj);
        const nilaiAkhir = computeNilaiAkhir(tpScores, daftarTP);
        const deskripsiOtomatis = generateCapaianDeskripsi(tpScores, daftarTP);
        const now = new Date().toISOString();

        const idx = prev.grades.findIndex(
          (g) => g.studentId === studentId && g.subjectId === subjectId && g.classId === classId
        );
        const nextGrades = [...prev.grades];
        if (idx >= 0) {
          nextGrades[idx] = {
            ...nextGrades[idx],
            tpScores,
            nilaiAkhir,
            deskripsiOtomatis,
            deskripsiCustom: deskripsiCustom !== undefined ? deskripsiCustom : nextGrades[idx].deskripsiCustom,
            updatedAt: now,
          };
        } else {
          const created: StudentSubjectGrade = {
            id: `grd-${studentId}-${subjectId}`,
            studentId,
            subjectId,
            classId,
            tpScores,
            nilaiAkhir,
            deskripsiOtomatis,
            deskripsiCustom,
            syncedToWali: false,
            updatedAt: now,
          };
          nextGrades.push(created);
        }
        const nextState = { ...prev, grades: nextGrades };
        latestStateRef.current = nextState;
        const touchedSet = touchedGradeSubjectsByClassRef.current[classId] ?? new Set([subjectId]);
        saveUnsavedGradeDraftForClass(
          nextState.school.npsn,
          currentUserId,
          classId,
          touchedSet,
          nextGrades
        );
        return nextState;
      });
    },
    [currentUserId, markGradeSubjectTouched]
  );

  const bulkFillTpScores = useCallback(
    (
      subjectId: string,
      classId: string,
      targetTpId: string, // specific tpId or 'ALL'
      scoreValue: number,
      mode: 'empty-only' | 'all'
    ) => {
      markGradeSubjectTouched(classId, subjectId);
      const clamped = Math.min(100, Math.max(0, Math.round(scoreValue)));
      let updatedCells = 0;

      setState((prev) => {
        const master = prev.masterCPTP.find((m) => m.subjectId === subjectId);
        const cls = prev.classes.find((c) => c.id === classId);
        const subj = prev.subjects.find((s) => s.id === subjectId);
        const daftarTP = getApplicableTPsForClass(master, cls, prev.school.jenjang, subj);
        const targetTPs =
          targetTpId === 'ALL' ? daftarTP : daftarTP.filter((t) => t.id === targetTpId);
        if (targetTPs.length === 0) return prev;

        const classStudents = prev.students.filter((s) => s.classId === classId);
        const now = new Date().toISOString();
        const nextGrades = [...prev.grades];

        for (const stu of classStudents) {
          const idx = nextGrades.findIndex(
            (g) => g.studentId === stu.id && g.subjectId === subjectId && g.classId === classId
          );
          const currentScores: Record<string, number> =
            idx >= 0 ? { ...nextGrades[idx].tpScores } : {};

          let changed = false;
          for (const tp of targetTPs) {
            const existingVal = currentScores[tp.id];
            const isEmpty =
              existingVal === undefined ||
              existingVal === null ||
              Number.isNaN(existingVal);
            if (mode === 'all' || isEmpty) {
              currentScores[tp.id] = clamped;
              updatedCells++;
              changed = true;
            }
          }

          if (!changed) continue;
          const nilaiAkhir = computeNilaiAkhir(currentScores, daftarTP);
          const deskripsiOtomatis = generateCapaianDeskripsi(currentScores, daftarTP);

          if (idx >= 0) {
            nextGrades[idx] = {
              ...nextGrades[idx],
              tpScores: currentScores,
              nilaiAkhir,
              deskripsiOtomatis,
              updatedAt: now,
            };
          } else {
            nextGrades.push({
              id: `grd-${stu.id}-${subjectId}`,
              studentId: stu.id,
              subjectId,
              classId,
              tpScores: currentScores,
              nilaiAkhir,
              deskripsiOtomatis,
              syncedToWali: false,
              updatedAt: now,
            });
          }
        }

        const nextState = { ...prev, grades: nextGrades };
        latestStateRef.current = nextState;
        const touchedSet = touchedGradeSubjectsByClassRef.current[classId] ?? new Set([subjectId]);
        saveUnsavedGradeDraftForClass(
          nextState.school.npsn,
          currentUserId,
          classId,
          touchedSet,
          nextGrades
        );
        return nextState;
      });

      if (updatedCells > 0) {
        pushToast(
          'success',
          `Nilai ${clamped} diterapkan pada ${updatedCells} kolom`,
          mode === 'empty-only'
            ? 'Hanya kolom nilai yang masih kosong yang diisi otomatis.'
            : 'Seluruh peserta didik telah diperbarui beserta Nilai Akhir dan deskripsi otomatis.'
        );
      } else {
        pushToast('info', 'Tidak ada kolom kosong yang perlu diisi');
      }
    },
    [currentUserId, markGradeSubjectTouched, pushToast]
  );

  const bulkImportGradesForSubject = useCallback(
    (
      subjectId: string,
      classId: string,
      entries: { studentId: string; tpScores: Record<string, number> }[]
    ) => {
      markGradeSubjectTouched(classId, subjectId);
      setState((prev) => {
        const master = prev.masterCPTP.find((m) => m.subjectId === subjectId);
        const cls = prev.classes.find((c) => c.id === classId);
        const subj = prev.subjects.find((s) => s.id === subjectId);
        const daftarTP = getApplicableTPsForClass(master, cls, prev.school.jenjang, subj);
        const now = new Date().toISOString();
        const nextGrades = [...prev.grades];

        for (const entry of entries) {
          const nilaiAkhir = computeNilaiAkhir(entry.tpScores, daftarTP);
          const deskripsiOtomatis = generateCapaianDeskripsi(entry.tpScores, daftarTP);
          const idx = nextGrades.findIndex(
            (g) => g.studentId === entry.studentId && g.subjectId === subjectId && g.classId === classId
          );
          if (idx >= 0) {
            nextGrades[idx] = {
              ...nextGrades[idx],
              tpScores: entry.tpScores,
              nilaiAkhir,
              deskripsiOtomatis,
              deskripsiCustom: undefined,
              updatedAt: now,
            };
          } else {
            nextGrades.push({
              id: `grd-${entry.studentId}-${subjectId}`,
              studentId: entry.studentId,
              subjectId,
              classId,
              tpScores: entry.tpScores,
              nilaiAkhir,
              deskripsiOtomatis,
              syncedToWali: false,
              updatedAt: now,
            });
          }
        }
        const nextState = { ...prev, grades: nextGrades };
        latestStateRef.current = nextState;
        const touchedSet = touchedGradeSubjectsByClassRef.current[classId] ?? new Set([subjectId]);
        saveUnsavedGradeDraftForClass(
          nextState.school.npsn,
          currentUserId,
          classId,
          touchedSet,
          nextGrades
        );
        return nextState;
      });
      pushToast(
        'success',
        `Impor CSV berhasil (${entries.length} peserta didik)`,
        'Nilai Akhir dan Deskripsi Capaian Kompetensi otomatis dihitung ulang.'
      );
    },
    [currentUserId, markGradeSubjectTouched, pushToast]
  );

  /**
   * Direct, immediate transactional cloud save for a Guru's draft grades so refreshing
   * immediately after clicking "Simpan Draft" NEVER loses a single score.
   */
  const saveSubjectGradesDraftToCloud = useCallback(
    async (subjectId: string, classId: string): Promise<boolean> => {
      markGradeSubjectTouched(classId, subjectId);
      const snapshot = latestStateRef.current;
      const npsnKey = normalizeNpsnKey(snapshot.school.npsn);
      const cls = snapshot.classes.find((c) => c.id === classId);
      if (cls?.isLockedByAdmin) {
        pushToast('warning', 'Nilai kelas terkunci oleh Admin');
        return false;
      }

      if (CLOUD_FIRESTORE_PAUSED) {
        saveOfflineWorkspace(snapshot);
        clearUnsavedGradeDraftForClass(npsnKey, currentUserId, classId);
        setUnsavedGradeClassIds((prev) => prev.filter((id) => id !== classId));
        setCloudSyncStatus('saved');
        pushToast(
          'success',
          'Draft nilai tersimpan di perangkat (Mode Lokal)',
          'Aman saat halaman di-refresh. Gunakan Unduh CSV atau Backup JSON untuk cadangan/kirim ke Admin & Wali Kelas.'
        );
        return true;
      }

      if (DEMO_SEED_NPSNS.has(npsnKey)) {
        pushToast(
          'info',
          'Draft tersimpan di sesi demo lokal',
          'Daftarkan sekolah resmi agar seluruh nilai tersimpan permanen di server cloud lintas perangkat.'
        );
        return true;
      }

      if (!isOnline) {
        pushToast(
          'warning',
          'Perangkat sedang Offline',
          'Nilai akan tersimpan ke server cloud otomatis saat koneksi internet kembali tersambung.'
        );
        return false;
      }

      setCloudSyncStatus('saving');
      const result = await enqueueCloudWrite(async () => {
        const freshState = latestStateRef.current;
        const localClassGrades = freshState.grades.filter((g) => g.classId === classId);
        const touchedSet = new Set(touchedGradeSubjectsByClassRef.current[classId] ?? []);
        touchedSet.add(subjectId);

        const res = await saveClassGradesSafeToCloud({
          npsn: npsnKey,
          classId,
          localClassGrades,
          touchedSubjectIds: touchedSet,
          onBeforeWrite: recordSelfWrite,
        });

        if (res.ok) {
          if (res.updatedAt) {
            recordSelfWrite(res.docKey, res.updatedAt);
          }
          if (res.mergedSignature) {
            lastWorkspaceSignaturesRef.current[res.docKey] = res.mergedSignature;
          }
          if (res.mergedItems) {
            const committed = res.mergedItems;
            setState((prev) => {
              if (normalizeNpsnKey(prev.school.npsn) !== npsnKey) return prev;
              const nextGrades = [
                ...prev.grades.filter((g) => g.classId !== classId),
                ...committed,
              ];
              const nextState = { ...prev, grades: nextGrades };
              latestStateRef.current = nextState;
              return nextState;
            });
          }
        }
        return res;
      });

      if (!result.ok) {
        setCloudSyncStatus('error');
        pushToast(
          'error',
          'Gagal Menyimpan Draft ke Server Cloud',
          result.error || 'Periksa koneksi internet Anda lalu klik Simpan Draft kembali.'
        );
        return false;
      }

      clearUnsavedGradeDraftForClass(npsnKey, currentUserId, classId);
      setUnsavedGradeClassIds((prev) => prev.filter((id) => id !== classId));
      setCloudSyncStatus('saved');
      pushToast(
        'success',
        'Draft nilai tersimpan permanen ke Server Cloud',
        'Aman saat halaman dimuat ulang (refresh). Klik "Kirim / Sinkron ke Wali Kelas" bila seluruh nilai siswa sudah lengkap.'
      );
      return true;
    },
    [currentUserId, enqueueCloudWrite, isOnline, markGradeSubjectTouched, pushToast, recordSelfWrite]
  );

  const syncSubjectGradesToWali = useCallback(
    async (subjectId: string, classId: string): Promise<boolean> => {
      markGradeSubjectTouched(classId, subjectId);
      const now = new Date().toISOString();
      const snapshot = latestStateRef.current;
      const cls = snapshot.classes.find((c) => c.id === classId);
      if (cls?.isLockedByAdmin) {
        pushToast('warning', 'Nilai kelas terkunci oleh Admin');
        return false;
      }
      const subj = snapshot.subjects.find((s) => s.id === subjectId);
      const classStudentIds = new Set(
        snapshot.students.filter((s) => s.classId === classId).map((s) => s.id)
      );
      const targetGrades = snapshot.grades.filter(
        (g) => g.subjectId === subjectId && g.classId === classId && classStudentIds.has(g.studentId)
      );
      const digest = await computeSha256Hex(
        JSON.stringify({ subjectId, classId, grades: targetGrades })
      );
      const queueId = `q-mapel-${classId}-${subjectId}`;

      if (!isOnline) {
        const queuedItem: SyncQueueItem = {
          id: queueId,
          type: 'GURU_NILAI_MAPEL',
          title: `Nilai ${subj?.nama ?? 'Mapel'} — Kelas ${cls?.nama ?? classId}`,
          detail: `${targetGrades.length} nilai siswa menunggu koneksi untuk disinkronkan ke Wali Kelas.`,
          classId,
          subjectId,
          actorId: currentUser?.id ?? 'usr-guru',
          actorNama: currentUser?.nama ?? 'Guru Mapel',
          actorRole: currentUser?.role ?? 'GURU',
          queuedAt: now,
          status: 'PENDING',
          payloadCount: targetGrades.length,
          integritySha256: digest,
        };

        setState((prev) => {
          const existingQueue = prev.syncQueue ?? [];
          const hasExisting = existingQueue.some((q) => q.id === queueId);
          const nextQueue = hasExisting
            ? existingQueue.map((q) => (q.id === queueId ? queuedItem : q))
            : [queuedItem, ...existingQueue];
          return { ...prev, syncQueue: nextQueue };
        });

        pushToast(
          'warning',
          'Offline: Nilai masuk Antrean Kirim',
          `${subj?.nama ?? 'Mapel'} Kelas ${cls?.nama ?? ''} tersimpan di antrean dan akan dikirim ke Wali Kelas saat Online.`
        );
        return false;
      }

      // Compute the synced grades synchronously BEFORE setState so React 18 batching
      // can NEVER pass a stale or empty array into the Firestore transaction
      const preSyncState = latestStateRef.current;
      const stuIdsNow = new Set(
        preSyncState.students.filter((s) => s.classId === classId).map((s) => s.id)
      );
      const syncedClassGradesSnapshot: StudentSubjectGrade[] = preSyncState.grades
        .filter((g) => g.classId === classId)
        .map((g) =>
          g.subjectId === subjectId && stuIdsNow.has(g.studentId)
            ? { ...g, syncedToWali: true, syncedAt: now, updatedAt: now }
            : g
        );

      setState((prev) => {
        const stuIds = new Set(prev.students.filter((s) => s.classId === classId).map((s) => s.id));
        const nextGrades = prev.grades.map((g) => {
          if (g.subjectId === subjectId && g.classId === classId && stuIds.has(g.studentId)) {
            return { ...g, syncedToWali: true, syncedAt: now, updatedAt: now };
          }
          return g;
        });
        const nextQueue = (prev.syncQueue ?? []).map((q) =>
          q.id === queueId && q.status === 'PENDING'
            ? { ...q, status: 'SYNCED' as const, syncedAt: now, integritySha256: digest }
            : q
        );
        const newLog: SyncTransferLog = {
          id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          direction: 'AUTO_SYNC',
          packetType: 'GURU_NILAI_MAPEL',
          summary: `Sinkron Nilai ${subj?.nama ?? subjectId} Kelas ${cls?.nama ?? classId} (${targetGrades.length} siswa)`,
          actorNama: currentUser?.nama ?? 'Guru Mapel',
          timestamp: now,
          integritySha256: digest,
          verified: true,
        };
        const nextState = {
          ...prev,
          grades: nextGrades,
          syncQueue: nextQueue,
          syncLogs: [newLog, ...(prev.syncLogs ?? [])].slice(0, 60),
        };
        latestStateRef.current = nextState;
        return nextState;
      });

      const npsnKey = normalizeNpsnKey(snapshot.school.npsn);
      if (CLOUD_FIRESTORE_PAUSED) {
        saveOfflineWorkspace(latestStateRef.current);
        clearUnsavedGradeDraftForClass(npsnKey, currentUserId, classId);
        setUnsavedGradeClassIds((prev) => prev.filter((id) => id !== classId));
        setCloudSyncStatus('saved');
        pushToast(
          'success',
          'Nilai tersimpan & masuk ke Wali Kelas (Mode Lokal)',
          'Tersimpan aman di perangkat (tidak hilang saat refresh). Gunakan Unduh CSV / Ekspor Paket jika perlu dikirim ke perangkat lain.'
        );
        return true;
      }

      if (DEMO_SEED_NPSNS.has(npsnKey)) {
        pushToast(
          'success',
          'Nilai berhasil dikirim ke Wali Kelas (Mode Demo)',
          'Nilai akhir dan deskripsi capaian kompetensi telah tersinkron ke rapor kelas.'
        );
        return true;
      }

      // IMMEDIATE AWAITED TRANSACTIONAL CLOUD WRITE:
      // Never wait for a debounce timer — commit atomically to Firestore BEFORE confirming!
      setCloudSyncStatus('saving');
      const saveResult = await enqueueCloudWrite(async () => {
        // Merge any edits made while waiting in queue with our explicitly synced grades
        const latestClassGrades = latestStateRef.current.grades.filter(
          (g) => g.classId === classId
        );
        const freshClassGrades = mergeClassGradesNonDestructive({
          serverItems: syncedClassGradesSnapshot,
          localItems: latestClassGrades,
          touchedSubjectIds: new Set([subjectId]),
        });

        const touchedSet = new Set(touchedGradeSubjectsByClassRef.current[classId] ?? []);
        touchedSet.add(subjectId);

        const res = await saveClassGradesSafeToCloud({
          npsn: npsnKey,
          classId,
          localClassGrades: freshClassGrades,
          touchedSubjectIds: touchedSet,
          onBeforeWrite: recordSelfWrite,
        });

        if (res.ok) {
          if (res.updatedAt) {
            recordSelfWrite(res.docKey, res.updatedAt);
          }
          if (res.mergedSignature) {
            lastWorkspaceSignaturesRef.current[res.docKey] = res.mergedSignature;
          }
          if (res.mergedItems) {
            const committed = res.mergedItems;
            setState((prev) => {
              if (normalizeNpsnKey(prev.school.npsn) !== npsnKey) return prev;
              const nextGrades = [
                ...prev.grades.filter((g) => g.classId !== classId),
                ...committed,
              ];
              const nextState = { ...prev, grades: nextGrades };
              latestStateRef.current = nextState;
              return nextState;
            });
          }
        }
        return res;
      });

      if (!saveResult.ok) {
        setCloudSyncStatus('error');
        pushToast(
          'error',
          'Gagal Mengirim Nilai ke Server Cloud',
          saveResult.error ||
            'Koneksi terputus saat menyimpan ke server. Jangan refresh dulu — klik "Kirim / Sinkron ke Wali Kelas" sekali lagi.'
        );
        return false;
      }

      // Ensure docKey signature is synchronized cleanly so debounce does not echo-write
      const docKey = `grades__${toSafeClassDocId(classId)}`;
      if (saveResult.mergedSignature) {
        lastWorkspaceSignaturesRef.current[docKey] = saveResult.mergedSignature;
      }
      clearUnsavedGradeDraftForClass(npsnKey, currentUserId, classId);
      setUnsavedGradeClassIds((prev) => prev.filter((id) => id !== classId));
      setCloudSyncStatus('saved');
      pushToast(
        'success',
        'Nilai berhasil dikirim & tersimpan ke Server Cloud',
        `Nilai ${subj?.nama ?? 'Mapel'} Kelas ${cls?.nama ?? ''} sudah masuk ke Wali Kelas dan aman meski halaman dimuat ulang.`
      );
      return true;
    },
    [
      isOnline,
      currentUser,
      currentUserId,
      enqueueCloudWrite,
      markGradeSubjectTouched,
      recordSelfWrite,
      pushToast,
    ]
  );

  // 5. Wali Kelas: Save Ekskul, P5, Attendance, Notes, Promotion
  const updateWaliRecord = useCallback(
    (record: StudentWaliRecord, silent = false) => {
      setState((prev) => {
        const exists = prev.waliRecords.some((r) => r.studentId === record.studentId);
        const next = exists
          ? prev.waliRecords.map((r) => (r.studentId === record.studentId ? record : r))
          : [...prev.waliRecords, record];
        return { ...prev, waliRecords: next };
      });
      if (!silent) {
        pushToast('success', 'Data penilaian Wali Kelas tersimpan');
      }
    },
    [pushToast]
  );

  const sendClassFinalToAdmin = useCallback(
    async (classId: string) => {
      const now = new Date().toISOString();
      const cls = state.classes.find((c) => c.id === classId);
      if (!cls) return;
      if (cls.isLockedByAdmin) {
        pushToast('warning', 'Nilai kelas sudah dikunci oleh Admin');
        return;
      }

      const classStudents = state.students.filter((s) => s.classId === classId);
      const classWaliRecs = state.waliRecords.filter((w) => w.classId === classId);
      const digest = await computeSha256Hex(
        JSON.stringify({ classId, studentCount: classStudents.length, waliRecords: classWaliRecs })
      );
      const queueId = `q-wali-final-${classId}`;

      if (!isOnline) {
        const queuedItem: SyncQueueItem = {
          id: queueId,
          type: 'WALI_FINAL_KELAS',
          title: `Kiriman Final Admin — Kelas ${cls.nama}`,
          detail: `${classStudents.length} peserta didik menunggu koneksi untuk dikirim ke Admin Sekolah.`,
          classId,
          actorId: currentUser?.id ?? 'usr-wali',
          actorNama: currentUser?.nama ?? cls.waliKelasNama,
          actorRole: currentUser?.role ?? 'WALI_KELAS',
          queuedAt: now,
          status: 'PENDING',
          payloadCount: classStudents.length,
          integritySha256: digest,
        };

        setState((prev) => {
          const existingQueue = prev.syncQueue ?? [];
          const hasExisting = existingQueue.some((q) => q.id === queueId);
          const nextQueue = hasExisting
            ? existingQueue.map((q) => (q.id === queueId ? queuedItem : q))
            : [queuedItem, ...existingQueue];
          return { ...prev, syncQueue: nextQueue };
        });

        pushToast(
          'warning',
          'Offline: Kiriman Final masuk Antrean',
          `Rekap final Kelas ${cls.nama} otomatis dikirim ke Admin Sekolah saat perangkat kembali Online.`
        );
        return;
      }

      setState((prev) => {
        const nextQueue = (prev.syncQueue ?? []).map((q) =>
          q.id === queueId && q.status === 'PENDING'
            ? { ...q, status: 'SYNCED' as const, syncedAt: now, integritySha256: digest }
            : q
        );
        const newLog: SyncTransferLog = {
          id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          direction: 'AUTO_SYNC',
          packetType: 'WALI_FINAL_KELAS',
          summary: `Kiriman Final Admin Kelas ${cls.nama} (${classStudents.length} siswa)`,
          actorNama: currentUser?.nama ?? cls.waliKelasNama,
          timestamp: now,
          integritySha256: digest,
          verified: true,
        };
        return {
          ...prev,
          classes: prev.classes.map((c) =>
            c.id === classId ? { ...c, isFinalSentToAdmin: true, finalSentAt: now } : c
          ),
          syncQueue: nextQueue,
          syncLogs: [newLog, ...(prev.syncLogs ?? [])].slice(0, 60),
        };
      });
      pushToast(
        'success',
        'Rekap final kelas dikirim ke Admin',
        'Admin Sekolah kini dapat memverifikasi, mengunci nilai, dan mencetak rapor resmi.'
      );
    },
    [state.classes, state.students, state.waliRecords, isOnline, currentUser, pushToast]
  );

  // 6. Admin: Lock / Unlock Class Grades
  const toggleLockClass = useCallback(
    (classId: string) => {
      if (!requireAdmin()) return;
      let lockedNow = false;
      setState((prev) => ({
        ...prev,
        classes: prev.classes.map((c) => {
          if (c.id !== classId) return c;
          lockedNow = !c.isLockedByAdmin;
          return {
            ...c,
            isLockedByAdmin: lockedNow,
            lockedAt: lockedNow ? new Date().toISOString() : undefined,
          };
        }),
      }));
      pushToast(
        lockedNow ? 'warning' : 'info',
        lockedNow ? 'Nilai kelas dikunci oleh Admin' : 'Kunci nilai kelas dibuka kembali',
        lockedNow
          ? 'Guru dan Wali Kelas tidak dapat mengubah nilai selama status terkunci.'
          : 'Guru dan Wali Kelas kini dapat melakukan pembaruan nilai.'
      );
    },
    [requireAdmin, pushToast]
  );

  // 7. PAUD Narasi Record Save
  const updatePaudRecord = useCallback(
    (record: PaudNarasiRecord) => {
      setState((prev) => {
        const exists = prev.paudRecords.some((p) => p.studentId === record.studentId);
        const next = exists
          ? prev.paudRecords.map((p) => (p.studentId === record.studentId ? record : p))
          : [...prev.paudRecords, record];
        return { ...prev, paudRecords: next };
      });
      pushToast('success', 'Rapor Narasi PAUD tersimpan', 'Data Fase Fondasi dan pertumbuhan anak telah diperbarui.');
    },
    [pushToast]
  );

  // 8. Admin: Backup & Restore Full State JSON (dilengkapi Checksum Integritas SHA-256)
  const exportBackupJSON = useCallback(async () => {
    if (!requireAdmin()) return;
    const serializedData = JSON.stringify(state);
    const integritySha256 = await computeSha256Hex(serializedData);
    const payload = {
      app: 'e-Rapor Kurikulum Merdeka 2025.1',
      exportedAt: new Date().toISOString(),
      version: '2025.1',
      integritySha256,
      data: state,
    };
    const json = JSON.stringify(payload, null, 2);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const dateStamp = new Date().toISOString().slice(0, 10);
    const safeNpsn = (state.school.npsn || 'sekolah').replace(/[^a-zA-Z0-9_-]/g, '');
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `Backup_eRapor_KM2025_${safeNpsn}_${dateStamp}.json`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    pushToast(
      'success',
      'Backup Data JSON terverifikasi SHA-256 diunduh',
      'Simpan file cadangan di media penyimpanan aman milik sekolah sesuai prinsip perlindungan data peserta didik.'
    );
  }, [state, requireAdmin, pushToast]);

  const restoreBackupJSON = useCallback(
    async (rawText: string) => {
      if (!requireAdmin()) return;
      try {
        const cleanedText = rawText.replace(/^\uFEFF/, '').trim();
        const firstBrace = cleanedText.indexOf('{');
        const lastBrace = cleanedText.lastIndexOf('}');
        const candidateJson =
          firstBrace >= 0 && lastBrace > firstBrace
            ? cleanedText.slice(firstBrace, lastBrace + 1)
            : cleanedText;

        const parsed = safeJsonParse<
          {
            integritySha256?: string;
            data?: ERaporState;
          } & Partial<ERaporState>
        >(candidateJson);

        const hasWrapper = Boolean(parsed && parsed.data && typeof parsed.data === 'object');
        const restored = (hasWrapper ? parsed.data : parsed) as ERaporState;

        if (
          !restored ||
          !restored.school ||
          typeof restored.school.namaSekolah !== 'string' ||
          !Array.isArray(restored.students) ||
          !Array.isArray(restored.classes) ||
          !Array.isArray(restored.users)
        ) {
          pushToast(
            'error',
            'Format file backup JSON tidak valid',
            'Pastikan isi file adalah teks Backup JSON yang diunduh dari e-Rapor (diawali tanda { dan memuat data sekolah, siswa, kelas, & GTK).'
          );
          return;
        }

        // Verifikasi checksum integritas SHA-256 (non-blocking pada Mode Lokal jika file pernah dibuka/disimpan ulang oleh WPS/HP)
        if (
          !CLOUD_FIRESTORE_PAUSED &&
          hasWrapper &&
          typeof parsed.integritySha256 === 'string' &&
          parsed.integritySha256
        ) {
          const computed = await computeSha256Hex(JSON.stringify(restored));
          if (computed !== parsed.integritySha256) {
            pushToast(
              'warning',
              'Checksum SHA-256 berbeda — tetap memulihkan data tervalidasi',
              'File kemungkinan pernah dibuka/disimpan ulang di aplikasi editor (mis. WPS). Struktur data tetap valid dan dipulihkan.'
            );
          }
        }

        const restoredNpsn = normalizeNpsnKey(restored.school.npsn);
        const activeRealNpsn = normalizeNpsnKey(state.school.npsn);
        const preservedNpsn = CLOUD_FIRESTORE_PAUSED
          ? restoredNpsn || activeRealNpsn
          : !DEMO_SEED_NPSNS.has(activeRealNpsn)
          ? activeRealNpsn
          : restoredNpsn;

        const safeUsers: UserAccount[] =
          restored.users.length > 0
            ? restored.users
            : [
                {
                  id: `usr-admin-${preservedNpsn || 'lokal'}`,
                  username: `admin_${preservedNpsn || 'sekolah'}`,
                  nama: 'Administrator Sekolah',
                  nip: '-',
                  role: 'ADMIN',
                  jabatan: `Admin / Operator ${restored.school.namaSekolah}`,
                },
              ];

        const normalizedRestored: ERaporState = {
          ...restored,
          users: safeUsers,
          school: {
            ...restored.school,
            npsn: preservedNpsn,
            logoKiri: isSafeImageDataUrl(restored.school.logoKiri) ? restored.school.logoKiri : '',
            logoKanan: isSafeImageDataUrl(restored.school.logoKanan) ? restored.school.logoKanan : '',
            signatureMode: restored.school.signatureMode ?? 'QR_DIGITAL',
          },
          dailyAttendances: Array.isArray(restored.dailyAttendances)
            ? restored.dailyAttendances
            : [],
          qrAttendanceSessions: Array.isArray(restored.qrAttendanceSessions)
            ? restored.qrAttendanceSessions
            : [],
          ekskulPlottings: Array.isArray(restored.ekskulPlottings)
            ? restored.ekskulPlottings
            : [],
          security: {
            ...DEFAULT_SECURITY_CONFIG,
            ...(restored.security ?? {}),
          },
          syncQueue: Array.isArray(restored.syncQueue) ? restored.syncQueue : [],
          syncLogs: Array.isArray(restored.syncLogs) ? restored.syncLogs : [],
        };
        latestStateRef.current = normalizedRestored;
        setState(normalizedRestored);

        if (CLOUD_FIRESTORE_PAUSED) {
          const matchedCurrentUser = safeUsers.find((u) => u.id === currentUserId);
          const nextActiveUser =
            matchedCurrentUser ?? safeUsers.find((u) => u.role === 'ADMIN') ?? safeUsers[0];
          if (nextActiveUser && nextActiveUser.id !== currentUserId) {
            setCurrentUserId(nextActiveUser.id);
            setActiveSessionRole(nextActiveUser.role);
          }
          saveOfflineWorkspace(normalizedRestored);
          pushToast(
            'success',
            `Backup ${normalizedRestored.school.namaSekolah} berhasil dipulihkan`,
            `${normalizedRestored.students.length} siswa & ${normalizedRestored.grades.length} data nilai tersimpan di perangkat (aman saat refresh) dan siap cetak rapor.`
          );
          return;
        }

        if (!DEMO_SEED_NPSNS.has(preservedNpsn) && cloudReadyNpsnRef.current === preservedNpsn) {
          void enqueueCloudWrite(async () => {
            const res = await syncWorkspaceDeltasToCloud({
              npsn: preservedNpsn,
              state: normalizedRestored,
              lastSignatures: lastWorkspaceSignaturesRef.current,
              previouslySyncedClassIds: knownSyncedClassIdsRef.current,
              allowedClassIds: allowedSyncedClassIdsRef.current,
              onBeforeWrite: recordSelfWrite,
            });
            if (res.ok) {
              lastWorkspaceSignaturesRef.current = res.nextSignatures;
              for (const [k, ts] of Object.entries(res.writtenTimestamps)) {
                recordSelfWrite(k, ts);
              }
            }
          });
        }

        pushToast(
          'success',
          'Data berhasil dipulihkan & sedang disinkronkan ke server cloud',
          `Satuan pendidikan: ${normalizedRestored.school.namaSekolah}`
        );
      } catch {
        pushToast(
          'error',
          'Gagal membaca file JSON',
          'Pastikan yang dipilih adalah file Backup JSON asli (.json), bukan tautan halaman web atau file rusak.'
        );
      }
    },
    [requireAdmin, state.school.npsn, currentUserId, enqueueCloudWrite, recordSelfWrite, pushToast]
  );

  // Pulihkan file Backup JSON langsung dari halaman Login (Mode Lokal Sementara) dan langsung masuk sebagai Admin
  const restoreBackupAndEnterOffline = useCallback(
    async (rawText: string): Promise<{ ok: boolean; error?: string }> => {
      try {
        const cleanedText = rawText.replace(/^\uFEFF/, '').trim();
        const firstBrace = cleanedText.indexOf('{');
        const lastBrace = cleanedText.lastIndexOf('}');
        const candidateJson =
          firstBrace >= 0 && lastBrace > firstBrace
            ? cleanedText.slice(firstBrace, lastBrace + 1)
            : cleanedText;

        const parsed = safeJsonParse<
          {
            integritySha256?: string;
            data?: ERaporState;
          } & Partial<ERaporState>
        >(candidateJson);

        const hasWrapper = Boolean(parsed && parsed.data && typeof parsed.data === 'object');
        const restored = (hasWrapper ? parsed.data : parsed) as ERaporState;

        if (
          !restored ||
          !restored.school ||
          typeof restored.school.namaSekolah !== 'string' ||
          !Array.isArray(restored.students) ||
          !Array.isArray(restored.classes) ||
          !Array.isArray(restored.users)
        ) {
          const msg =
            'Format file Backup JSON tidak valid. Pastikan file adalah hasil Unduh Backup (.json) dari e-Rapor.';
          pushToast('error', 'Format Backup JSON tidak valid', msg);
          return { ok: false, error: msg };
        }

        const npsnKey = normalizeNpsnKey(restored.school.npsn);
        const safeUsers: UserAccount[] =
          restored.users.length > 0
            ? restored.users
            : [
                {
                  id: `usr-admin-${npsnKey || 'lokal'}`,
                  username: `admin_${npsnKey || 'sekolah'}`,
                  nama: 'Administrator Sekolah',
                  nip: '-',
                  role: 'ADMIN',
                  jabatan: `Admin / Operator ${restored.school.namaSekolah}`,
                },
              ];

        const normalizedRestored: ERaporState = {
          ...restored,
          users: safeUsers,
          school: {
            ...restored.school,
            npsn: npsnKey,
            logoKiri: isSafeImageDataUrl(restored.school.logoKiri) ? restored.school.logoKiri : '',
            logoKanan: isSafeImageDataUrl(restored.school.logoKanan) ? restored.school.logoKanan : '',
            signatureMode: restored.school.signatureMode ?? 'QR_DIGITAL',
          },
          dailyAttendances: Array.isArray(restored.dailyAttendances) ? restored.dailyAttendances : [],
          qrAttendanceSessions: Array.isArray(restored.qrAttendanceSessions)
            ? restored.qrAttendanceSessions
            : [],
          ekskulPlottings: Array.isArray(restored.ekskulPlottings) ? restored.ekskulPlottings : [],
          security: {
            ...DEFAULT_SECURITY_CONFIG,
            ...(restored.security ?? {}),
          },
          syncQueue: Array.isArray(restored.syncQueue) ? restored.syncQueue : [],
          syncLogs: Array.isArray(restored.syncLogs) ? restored.syncLogs : [],
        };

        latestStateRef.current = normalizedRestored;
        saveOfflineWorkspace(normalizedRestored);
        setState(normalizedRestored);
        setCurrentUserId(null);
        setActiveSessionRole(null);
        setCloudSyncStatus('saved');
        saveLightweightSession(null);

        pushToast(
          'success',
          `Data ${normalizedRestored.school.namaSekolah} siap digunakan`,
          `${normalizedRestored.students.length} siswa & ${normalizedRestored.grades.length} data nilai dimuat. Silakan pilih tab peran dan login menggunakan Username & Password/PIN akun Anda.`
        );
        return { ok: true };
      } catch {
        const msg =
          'Gagal membaca teks JSON. Pastikan file diunduh sebagai file .json asli (bukan tautan WPS) atau tempel seluruh isi teks JSON-nya.';
        pushToast('error', 'Gagal membuka Backup JSON', msg);
        return { ok: false, error: msg };
      }
    },
    [pushToast]
  );

  // 9. Admin: Impor Massal Dapodik Siswa (Auto-Grouping Rombel + SMA Peminatan / SMK Konsentrasi)
  const importDapodikStudents = useCallback(
    (
      parsedStudents: ParsedDapodikStudent[],
      options: { updateExistingByNisn: boolean; autoAssignCurriculumPlotting: boolean }
    ) => {
      if (!requireAdmin()) return;
      let newRombelCount = 0;
      let addedStudentCount = 0;
      let updatedStudentCount = 0;
      let skippedCount = 0;
      const batchTs = Date.now().toString(36);

      setState((prev) => {
        const nextClasses: ClassRoom[] = [...prev.classes];
        const nextStudents: Student[] = [...prev.students];
        const nextPlottings: TeacherPlotting[] = [...prev.plottings];
        const nextWaliRecords: StudentWaliRecord[] = [...prev.waliRecords];

        const defaultTeacher = prev.users.find((u) => u.role === 'GURU');

        const classNameMap = new Map<string, ClassRoom>();
        for (const c of nextClasses) {
          classNameMap.set(normalizeRombelLookupKey(c.nama), c);
        }

        const existingStudentIdxByNisn = new Map<string, number>();
        nextStudents.forEach((s, idx) => {
          if (s.nisn) existingStudentIdxByNisn.set(s.nisn.trim(), idx);
        });

        const newlyCreatedClassIdSet = new Set<string>();
        const plottedClassIdSet = new Set<string>();

        for (let i = 0; i < parsedStudents.length; i++) {
          const item = parsedStudents[i];
          const key = normalizeRombelLookupKey(item.rombelMeta.namaRombel);
          let targetClass = classNameMap.get(key);

          if (!targetClass) {
            const clsId = `kls-dpk-${batchTs}-${newRombelCount + 1}-${Math.random().toString(36).slice(2, 5)}`;
            targetClass = {
              id: clsId,
              nama: item.rombelMeta.namaRombel,
              tingkat: item.rombelMeta.tingkat,
              fase: item.rombelMeta.fase,
              jenjang: item.rombelMeta.jenjang,
              waliKelasId: '',
              waliKelasNama: 'Belum Ditugaskan',
              waliKelasNip: '-',
              jurusan: item.rombelMeta.konsentrasiKeahlian || item.rombelMeta.peminatan,
              peminatan: item.rombelMeta.peminatan,
              konsentrasiKeahlian: item.rombelMeta.konsentrasiKeahlian,
              kodeJurusan: item.rombelMeta.kodeJurusan,
              curriculumSubjectIds: item.rombelMeta.recommendedSubjectIds,
              isFinalSentToAdmin: false,
              isLockedByAdmin: false,
            };
            nextClasses.push(targetClass);
            classNameMap.set(key, targetClass);
            newlyCreatedClassIdSet.add(clsId);
            newRombelCount++;
          }

          // Auto-assign curriculum plottings once per newly created rombel (only if a teacher exists)
          if (
            options.autoAssignCurriculumPlotting &&
            newlyCreatedClassIdSet.has(targetClass.id) &&
            !plottedClassIdSet.has(targetClass.id) &&
            defaultTeacher &&
            targetClass.jenjang !== 'PAUD'
          ) {
            plottedClassIdSet.add(targetClass.id);
            for (const subjId of item.rombelMeta.recommendedSubjectIds) {
              const existsPlot = nextPlottings.some(
                (p) => p.classId === targetClass!.id && p.subjectId === subjId
              );
              if (!existsPlot) {
                nextPlottings.push({
                  id: `plt-dpk-${targetClass.id}-${subjId}`,
                  teacherId: defaultTeacher.id,
                  subjectId: subjId,
                  classId: targetClass.id,
                });
              }
            }
          }

          // Upsert or skip student by NISN (O(1) lookup for ribuan siswa)
          const cleanNisn = item.nisn.trim();
          const existingIdx = cleanNisn ? existingStudentIdxByNisn.get(cleanNisn) ?? -1 : -1;

          if (existingIdx >= 0) {
            if (options.updateExistingByNisn) {
              const existingStudentId = nextStudents[existingIdx].id;
              nextStudents[existingIdx] = {
                ...nextStudents[existingIdx],
                nama: item.nama,
                nis: item.nis,
                jenisKelamin: item.jenisKelamin,
                tempatLahir: item.tempatLahir,
                tanggalLahir: item.tanggalLahir,
                agama: item.agama,
                namaOrangTua: item.namaOrangTua,
                alamat: item.alamat,
                classId: targetClass.id,
              };
              const waliIdx = nextWaliRecords.findIndex((w) => w.studentId === existingStudentId);
              if (waliIdx >= 0) {
                nextWaliRecords[waliIdx] = {
                  ...nextWaliRecords[waliIdx],
                  classId: targetClass.id,
                };
              }
              updatedStudentCount++;
            } else {
              skippedCount++;
            }
          } else {
            const newStuId = `sis-dpk-${batchTs}-${i + 1}-${Math.random().toString(36).slice(2, 5)}`;
            nextStudents.push({
              id: newStuId,
              nis: item.nis,
              nisn: cleanNisn,
              nama: item.nama,
              jenisKelamin: item.jenisKelamin,
              tempatLahir: item.tempatLahir,
              tanggalLahir: item.tanggalLahir,
              agama: item.agama,
              namaOrangTua: item.namaOrangTua,
              alamat: item.alamat,
              classId: targetClass.id,
            });
            if (cleanNisn) {
              existingStudentIdxByNisn.set(cleanNisn, nextStudents.length - 1);
            }
            addedStudentCount++;

            if (targetClass.jenjang !== 'PAUD') {
              nextWaliRecords.push({
                studentId: newStuId,
                classId: targetClass.id,
                ekskul: [
                  {
                    ekskulId: 'eks-pramuka',
                    namaEkskul: 'Pendidikan Kepramukaan',
                    wajib: true,
                    predikat: 'Baik',
                    keterangan: 'Aktif mengikuti latihan kepramukaan rutin dan menunjukkan disiplin regu.',
                  },
                ],
                p5: prev.p5Projects.map((proj) => ({
                  projectId: proj.id,
                  nilaiDimensi: Object.fromEntries(proj.dimensi.map((d) => [d.id, 'BSH' as NilaiP5])),
                  catatanProses: 'Berpartisipasi aktif dan kolaboratif selama pelaksanaan projek P5.',
                })),
                sakit: 0,
                izin: 0,
                alpa: 0,
                catatanWali: 'Terus tingkatkan semangat belajar dan kedisiplinan di sekolah.',
                ...getDefaultKenaikanForClass(targetClass),
              });
            }
          }
        }

        return {
          ...prev,
          classes: nextClasses,
          students: nextStudents,
          plottings: nextPlottings,
          waliRecords: nextWaliRecords,
        };
      });

      pushToast(
        'success',
        `Impor Dapodik selesai (${addedStudentCount} baru, ${updatedStudentCount} diperbarui)`,
        `${newRombelCount} rombel baru otomatis terbentuk${skippedCount > 0 ? ` · ${skippedCount} duplikat dilewati` : ''}. Rombel langsung aktif di semua filter.`
      );
    },
    [requireAdmin, pushToast]
  );

  // 10. Admin: Impor Massal GTK / Guru Format Dapodik
  const importDapodikGTK = useCallback(
    (gtkList: ParsedDapodikGTK[]) => {
      if (!requireAdmin()) return;
      let added = 0;
      let updated = 0;

      setState((prev) => {
        const nextUsers: UserAccount[] = [...prev.users];

        for (const item of gtkList) {
          const idx = nextUsers.findIndex(
            (u) =>
              (u.nip && item.nip && u.nip === item.nip) ||
              u.nama.toLowerCase() === item.nama.toLowerCase()
          );

          if (idx >= 0) {
            nextUsers[idx] = {
              ...nextUsers[idx],
              nama: item.nama,
              nip: item.nip,
              nuptk: item.nuptk,
              jenisPtk: item.jenisPtk,
              statusKepegawaian: item.statusKepegawaian,
              jabatan: item.jabatan,
            };
            updated++;
          } else {
            const baseSlug =
              item.nama
                .toLowerCase()
                .replace(/[^a-z0-9]+/g, '.')
                .replace(/^\.+|\.+$/g, '')
                .slice(0, 20) || `gtk.${Date.now().toString(36).slice(-4)}`;
            const existingUsernames = new Set(nextUsers.map((u) => u.username.toLowerCase()));
            let candidateUsername = baseSlug;
            let suffix = 2;
            while (existingUsernames.has(candidateUsername.toLowerCase())) {
              candidateUsername = `${baseSlug.slice(0, 18)}${suffix}`;
              suffix++;
            }
            nextUsers.push({
              id: `usr-dpk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              username: candidateUsername,
              nama: item.nama,
              nip: item.nip,
              nuptk: item.nuptk,
              jenisPtk: item.jenisPtk,
              statusKepegawaian: item.statusKepegawaian,
              role: item.role,
              jabatan: item.jabatan,
            });
            added++;
          }
        }

        return { ...prev, users: nextUsers };
      });

      pushToast(
        'success',
        `Impor GTK Dapodik berhasil (${added} baru, ${updated} diperbarui)`,
        'Daftar guru kini tersedia di Plotting Multi-Mapel dan Penugasan Wali Kelas.'
      );
    },
    [requireAdmin, pushToast]
  );

  // 11. Admin: Penugasan Wali Kelas per Rombel
  const assignWaliKelas = useCallback(
    (classId: string, userId: string) => {
      if (!requireAdmin()) return;
      setState((prev) => {
        if (!userId) {
          return {
            ...prev,
            classes: prev.classes.map((c) =>
              c.id === classId
                ? {
                    ...c,
                    waliKelasId: '',
                    waliKelasNama: 'Belum Ditugaskan',
                    waliKelasNip: '-',
                  }
                : c
            ),
          };
        }
        const teacher = prev.users.find((u) => u.id === userId);
        if (!teacher) return prev;
        return {
          ...prev,
          classes: prev.classes.map((c) =>
            c.id === classId
              ? {
                  ...c,
                  waliKelasId: teacher.id,
                  waliKelasNama: teacher.nama,
                  waliKelasNip: teacher.nip,
                }
              : c
          ),
        };
      });
      pushToast('success', 'Penugasan Wali Kelas diperbarui');
    },
    [requireAdmin, pushToast]
  );

  // 11b. Admin: Edit Data Peserta Didik Satuan
  const updateStudentByAdmin = useCallback(
    (
      studentId: string,
      patch: {
        nama: string;
        nis: string;
        nisn: string;
        jenisKelamin: 'L' | 'P';
        tempatLahir: string;
        tanggalLahir: string;
        agama: string;
        namaOrangTua: string;
        alamat: string;
        classId: string;
      }
    ) => {
      if (!requireAdmin()) return;
      const namaClean = patch.nama.trim();
      if (!namaClean) {
        pushToast('error', 'Nama peserta didik wajib diisi');
        return;
      }

      setState((prev) => {
        const nextStudents = prev.students.map((s) =>
          s.id === studentId
            ? {
                ...s,
                ...patch,
                nama: namaClean,
                nis: patch.nis.trim() || s.nis,
                nisn: patch.nisn.trim() || s.nisn,
                tempatLahir: patch.tempatLahir.trim() || '-',
                tanggalLahir: patch.tanggalLahir.trim() || s.tanggalLahir,
                agama: patch.agama.trim() || 'Islam',
                namaOrangTua: patch.namaOrangTua.trim() || '-',
                alamat: patch.alamat.trim() || '-',
              }
            : s
        );

        const nextGrades = prev.grades.map((g) =>
          g.studentId === studentId ? { ...g, classId: patch.classId } : g
        );
        const nextWaliRecords = prev.waliRecords.map((w) =>
          w.studentId === studentId ? { ...w, classId: patch.classId } : w
        );
        const nextPklRecords = prev.pklRecords.map((p) =>
          p.studentId === studentId ? { ...p, classId: patch.classId } : p
        );

        return {
          ...prev,
          students: nextStudents,
          grades: nextGrades,
          waliRecords: nextWaliRecords,
          pklRecords: nextPklRecords,
        };
      });

      pushToast('success', `Data siswa "${namaClean}" diperbarui`);
    },
    [requireAdmin, pushToast]
  );

  // 11c. Admin: Hapus Siswa (Satuan atau Terpilih Massal)
  const deleteStudentsByIds = useCallback(
    (studentIds: string[]) => {
      if (!requireAdmin()) return;
      const idSet = new Set(studentIds);
      if (idSet.size === 0) return;

      setState((prev) => {
        const nextDaily = prev.dailyAttendances.map((sheet) => {
          const nextEntries = { ...sheet.entries };
          for (const sid of idSet) delete nextEntries[sid];
          return { ...sheet, entries: nextEntries };
        });

        const nextQr = prev.qrAttendanceSessions.map((sess) => {
          const nextRecords = { ...sess.records };
          for (const sid of idSet) delete nextRecords[sid];
          return { ...sess, records: nextRecords };
        });

        return {
          ...prev,
          students: prev.students.filter((s) => !idSet.has(s.id)),
          grades: prev.grades.filter((g) => !idSet.has(g.studentId)),
          waliRecords: prev.waliRecords.filter((w) => !idSet.has(w.studentId)),
          paudRecords: prev.paudRecords.filter((p) => !idSet.has(p.studentId)),
          pklRecords: prev.pklRecords.filter((p) => !idSet.has(p.studentId)),
          dailyAttendances: nextDaily,
          qrAttendanceSessions: nextQr,
        };
      });

      pushToast(
        'info',
        `${idSet.size.toLocaleString('id-ID')} peserta didik dihapus`,
        'Data nilai dan catatan terkait siswa tersebut ikut dibersihkan.'
      );
    },
    [requireAdmin, pushToast]
  );

  // 11d. Admin: Hapus Seluruh Siswa per Rombel (opsional hapus rombel kosong)
  const deleteStudentsByRombel = useCallback(
    (classId: string, options?: { removeRombel?: boolean }) => {
      if (!requireAdmin()) return;
      const targetClass = state.classes.find((c) => c.id === classId);
      const classLabel = targetClass?.nama ?? 'Rombel terpilih';
      const shouldRemoveRombel = options?.removeRombel ?? true;
      let removedCount = 0;

      setState((prev) => {
        const studentIdsInClass = new Set(
          prev.students.filter((s) => s.classId === classId).map((s) => s.id)
        );
        removedCount = studentIdsInClass.size;

        const nextClasses = shouldRemoveRombel
          ? prev.classes.filter((c) => c.id !== classId)
          : prev.classes;
        const nextPlottings = shouldRemoveRombel
          ? prev.plottings.filter((p) => p.classId !== classId)
          : prev.plottings;
        const nextUsers = shouldRemoveRombel
          ? prev.users.map((u) =>
              u.waliKelasId === classId ? { ...u, waliKelasId: undefined, isWaliKelas: false } : u
            )
          : prev.users;

        return {
          ...prev,
          users: nextUsers,
          classes: nextClasses,
          plottings: nextPlottings,
          students: prev.students.filter((s) => s.classId !== classId),
          grades: prev.grades.filter(
            (g) => g.classId !== classId && !studentIdsInClass.has(g.studentId)
          ),
          waliRecords: prev.waliRecords.filter(
            (w) => w.classId !== classId && !studentIdsInClass.has(w.studentId)
          ),
          paudRecords: prev.paudRecords.filter((p) => !studentIdsInClass.has(p.studentId)),
          pklRecords: prev.pklRecords.filter(
            (p) => p.classId !== classId && !studentIdsInClass.has(p.studentId)
          ),
          dailyAttendances: prev.dailyAttendances.filter((d) => d.classId !== classId),
          qrAttendanceSessions: prev.qrAttendanceSessions.filter((q) => q.classId !== classId),
        };
      });

      pushToast(
        'info',
        `Data rombel ${classLabel} dibersihkan`,
        `${removedCount.toLocaleString('id-ID')} siswa dihapus${
          shouldRemoveRombel ? ' dan rombel telah dihapus dari daftar kelas.' : '.'
        }`
      );
    },
    [requireAdmin, state.classes, pushToast]
  );

  // 11e. Admin: Reset Semua Data Siswa & Rombel (Pengaman salah impor)
  const resetAllStudentsAndRombel = useCallback(() => {
    if (!requireAdmin()) return;
    setState((prev) => ({
      ...prev,
      users: prev.users.map((u) =>
        u.waliKelasId || u.isWaliKelas ? { ...u, waliKelasId: undefined, isWaliKelas: false } : u
      ),
      classes: [],
      students: [],
      plottings: [],
      grades: [],
      waliRecords: [],
      paudRecords: [],
      pklRecords: [],
      dailyAttendances: [],
      qrAttendanceSessions: [],
    }));
    pushToast(
      'info',
      'Seluruh data peserta didik & rombel direset (0 siswa)',
      'Identitas sekolah, akun GTK, Master CP/TP, dan lisensi tetap aman. Silakan unggah ulang file CSV/Excel Dapodik.'
    );
  }, [requireAdmin, pushToast]);

  // 12. PKL SMK: Master Mitra DU/DI & Penilaian PKL Siswa
  const addPklPartner = useCallback(
    (partner: Omit<PklPartner, 'id'>) => {
      const created: PklPartner = {
        ...partner,
        id: `dudi-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      };
      setState((prev) => ({
        ...prev,
        pklPartners: [...prev.pklPartners, created],
      }));
      pushToast('success', 'Mitra DU/DI berhasil ditambahkan', partner.namaMitra);
    },
    [pushToast]
  );

  const removePklPartner = useCallback(
    (partnerId: string) => {
      setState((prev) => ({
        ...prev,
        pklPartners: prev.pklPartners.filter((p) => p.id !== partnerId),
      }));
      pushToast('info', 'Mitra DU/DI dihapus dari daftar master');
    },
    [pushToast]
  );

  const upsertStudentPklRecord = useCallback(
    (record: StudentPklRecord, silent = false) => {
      setState((prev) => {
        const cls = prev.classes.find((c) => c.id === record.classId);
        const nilaiAkhirPkl = computePklFinalScore(record.aspekScores);
        const deskripsiOtomatis = generatePklDeskripsi(
          record.aspekScores,
          cls?.konsentrasiKeahlian
        );
        const now = new Date().toISOString();
        const normalized: StudentPklRecord = {
          ...record,
          nilaiAkhirPkl,
          deskripsiOtomatis,
          updatedAt: now,
        };

        const exists = prev.pklRecords.some((r) => r.studentId === record.studentId);
        const nextPkl = exists
          ? prev.pklRecords.map((r) => (r.studentId === record.studentId ? normalized : r))
          : [...prev.pklRecords, normalized];

        // Also sync PKL final score & description to mapel-smk-pkl grade automatically
        const finalDesc =
          normalized.deskripsiCustom && normalized.deskripsiCustom.trim().length > 0
            ? normalized.deskripsiCustom
            : deskripsiOtomatis;
        const gradeIdx = prev.grades.findIndex(
          (g) =>
            g.studentId === record.studentId &&
            g.subjectId === 'mapel-smk-pkl' &&
            g.classId === record.classId
        );
        const nextGrades = [...prev.grades];
        if (gradeIdx >= 0) {
          nextGrades[gradeIdx] = {
            ...nextGrades[gradeIdx],
            nilaiAkhir: nilaiAkhirPkl,
            deskripsiOtomatis: finalDesc,
            syncedToWali: true,
            syncedAt: now,
            updatedAt: now,
          };
        } else {
          nextGrades.push({
            id: `grd-${record.studentId}-mapel-smk-pkl`,
            studentId: record.studentId,
            subjectId: 'mapel-smk-pkl',
            classId: record.classId,
            tpScores: {},
            nilaiAkhir: nilaiAkhirPkl,
            deskripsiOtomatis: finalDesc,
            syncedToWali: true,
            syncedAt: now,
            updatedAt: now,
          });
        }

        return {
          ...prev,
          pklRecords: nextPkl,
          grades: nextGrades,
        };
      });

      if (!silent) {
        pushToast(
          'success',
          'Penilaian PKL SMK tersimpan & tersinkron ke Rapor',
          'Nilai, capaian 4 aspek PKL, catatan instruktur, dan kehadiran industri telah diperbarui.'
        );
      }
    },
    [pushToast]
  );

  const bulkImportPklPlacements = useCallback(
    (
      rows: {
        nisn: string;
        namaSiswa: string;
        namaMitra: string;
        lokasi: string;
        lamaBulan: number;
        instrukturIndustri: string;
        guruPembimbingNama: string;
      }[]
    ) => {
      let matched = 0;
      setState((prev) => {
        const nextPartners = [...prev.pklPartners];
        const nextRecords = [...prev.pklRecords];
        const now = new Date().toISOString();

        for (const row of rows) {
          const stu = prev.students.find(
            (s) =>
              (row.nisn && s.nisn === row.nisn) ||
              s.nama.toLowerCase() === row.namaSiswa.toLowerCase()
          );
          if (!stu) continue;
          matched++;

          let partner = nextPartners.find(
            (p) => p.namaMitra.toLowerCase() === row.namaMitra.toLowerCase()
          );
          if (!partner && row.namaMitra) {
            partner = {
              id: `dudi-csv-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
              namaMitra: row.namaMitra,
              bidangUsaha: 'Mitra Dunia Kerja (DU/DI)',
              lokasi: row.lokasi || '-',
              instrukturDefault: row.instrukturIndustri || '-',
            };
            nextPartners.push(partner);
          }

          const pembimbingUser =
            prev.users.find((u) =>
              u.nama.toLowerCase().includes(row.guruPembimbingNama.toLowerCase())
            ) ?? prev.users.find((u) => u.role === 'GURU');

          const cls = prev.classes.find((c) => c.id === stu.classId);
          const idx = nextRecords.findIndex((r) => r.studentId === stu.id);
          const defaultScores = {
            softSkills: 88,
            hardSkillsSpesifik: 88,
            hardSkillsBaru: 86,
            kemandirianWirausaha: 84,
          };

          if (idx >= 0) {
            nextRecords[idx] = {
              ...nextRecords[idx],
              partnerId: partner?.id,
              namaMitra: row.namaMitra,
              lokasi: row.lokasi,
              lamaBulan: row.lamaBulan || 6,
              instrukturIndustri: row.instrukturIndustri,
              guruPembimbingId: pembimbingUser?.id ?? nextRecords[idx].guruPembimbingId,
              guruPembimbingNama: row.guruPembimbingNama || pembimbingUser?.nama || '-',
              updatedAt: now,
            };
          } else {
            nextRecords.push({
              id: `pkl-${stu.id}`,
              studentId: stu.id,
              classId: stu.classId,
              partnerId: partner?.id,
              namaMitra: row.namaMitra,
              lokasi: row.lokasi,
              lamaBulan: row.lamaBulan || 6,
              instrukturIndustri: row.instrukturIndustri,
              guruPembimbingId: pembimbingUser?.id ?? '',
              guruPembimbingNama: row.guruPembimbingNama || pembimbingUser?.nama || '-',
              aspekScores: defaultScores,
              nilaiAkhirPkl: computePklFinalScore(defaultScores),
              deskripsiOtomatis: generatePklDeskripsi(defaultScores, cls?.konsentrasiKeahlian),
              catatanInstruktur: 'Siswa mengikuti program Praktik Kerja Lapangan sesuai ketentuan industri.',
              sakitPkl: 0,
              izinPkl: 0,
              alpaPkl: 0,
              updatedAt: now,
            });
          }
        }

        return {
          ...prev,
          pklPartners: nextPartners,
          pklRecords: nextRecords,
        };
      });

      if (matched > 0) {
        pushToast(
          'success',
          `Impor CSV Penempatan PKL berhasil (${matched} siswa)`,
          'Data Mitra DU/DI, lokasi, durasi, instruktur, dan pembimbing telah diperbarui.'
        );
      } else {
        pushToast(
          'warning',
          'Tidak ada siswa yang cocok dengan NISN / Nama pada CSV',
          'Pastikan siswa SMK sudah terdaftar atau diimpor terlebih dahulu.'
        );
      }
    },
    [pushToast]
  );

  // 13. Absensi Harian Siswa & Sinkronisasi Otomatis ke Rapor
  const upsertDailyAttendanceEntry = useCallback(
    (
      classId: string,
      tanggal: string,
      studentId: string,
      status: AttendanceStatus,
      catatan?: string
    ) => {
      setState((prev) => {
        const cls = prev.classes.find((c) => c.id === classId);
        if (cls?.isLockedByAdmin) return prev;

        const now = new Date().toISOString();
        const sheetIdx = prev.dailyAttendances.findIndex(
          (s) => s.classId === classId && s.tanggal === tanggal
        );
        const nextSheets = [...prev.dailyAttendances];

        if (sheetIdx >= 0) {
          const existing = nextSheets[sheetIdx];
          const prevEntry = existing.entries[studentId];
          nextSheets[sheetIdx] = {
            ...existing,
            entries: {
              ...existing.entries,
              [studentId]: {
                status,
                catatan: catatan !== undefined ? catatan : prevEntry?.catatan,
              },
            },
            recordedBy: currentUser?.nama ?? existing.recordedBy,
            updatedAt: now,
          };
        } else {
          nextSheets.push({
            id: `att-${classId}-${tanggal}`,
            classId,
            tanggal,
            entries: {
              [studentId]: {
                status,
                catatan: catatan ?? '',
              },
            },
            recordedBy: currentUser?.nama ?? 'Wali Kelas',
            updatedAt: now,
          });
        }

        const synced = applyStudentAttendanceToRecords(prev, classId, [studentId], nextSheets);
        return {
          ...prev,
          dailyAttendances: nextSheets,
          waliRecords: synced.waliRecords,
          paudRecords: synced.paudRecords,
        };
      });
    },
    [currentUser?.nama]
  );

  const markAllPresentForDate = useCallback(
    (classId: string, tanggal: string) => {
      let className = '';
      let count = 0;

      setState((prev) => {
        const cls = prev.classes.find((c) => c.id === classId);
        if (!cls || cls.isLockedByAdmin) return prev;
        className = cls.nama;

        const classStudents = prev.students.filter((s) => s.classId === classId);
        count = classStudents.length;
        const now = new Date().toISOString();

        const entries: Record<string, { status: AttendanceStatus; catatan?: string }> = {};
        for (const stu of classStudents) {
          entries[stu.id] = { status: 'H', catatan: '' };
        }

        const sheetIdx = prev.dailyAttendances.findIndex(
          (s) => s.classId === classId && s.tanggal === tanggal
        );
        const nextSheets = [...prev.dailyAttendances];

        if (sheetIdx >= 0) {
          nextSheets[sheetIdx] = {
            ...nextSheets[sheetIdx],
            entries,
            recordedBy: currentUser?.nama ?? nextSheets[sheetIdx].recordedBy,
            updatedAt: now,
          };
        } else {
          nextSheets.push({
            id: `att-${classId}-${tanggal}`,
            classId,
            tanggal,
            entries,
            recordedBy: currentUser?.nama ?? 'Wali Kelas',
            updatedAt: now,
          });
        }

        const synced = applyStudentAttendanceToRecords(
          prev,
          classId,
          classStudents.map((s) => s.id),
          nextSheets
        );

        return {
          ...prev,
          dailyAttendances: nextSheets,
          waliRecords: synced.waliRecords,
          paudRecords: synced.paudRecords,
        };
      });

      if (count > 0) {
        pushToast(
          'success',
          `Semua ${count} siswa kelas ${className} ditandai Hadir (H)`,
          'Anda kini cukup mengubah status siswa yang Sakit, Izin, atau Alpa saja.'
        );
      }
    },
    [currentUser?.nama, pushToast]
  );

  const syncAttendanceRecapToRapor = useCallback(
    (classId: string) => {
      let className = '';
      let studentCount = 0;
      let locked = false;

      setState((prev) => {
        const cls = prev.classes.find((c) => c.id === classId);
        if (!cls) return prev;
        if (cls.isLockedByAdmin) {
          locked = true;
          return prev;
        }
        className = cls.nama;
        const classStudents = prev.students.filter((s) => s.classId === classId);
        studentCount = classStudents.length;

        const synced = applyStudentAttendanceToRecords(
          prev,
          classId,
          classStudents.map((s) => s.id),
          prev.dailyAttendances
        );

        return {
          ...prev,
          waliRecords: synced.waliRecords,
          paudRecords: synced.paudRecords,
        };
      });

      if (locked) {
        pushToast(
          'warning',
          'Kelas sedang dikunci oleh Admin',
          'Buka kunci nilai terlebih dahulu sebelum menyinkronkan rekap kehadiran.'
        );
        return;
      }

      if (studentCount > 0) {
        pushToast(
          'success',
          `Rekap absensi kelas ${className} tersinkron ke Rapor`,
          `Total Sakit, Izin, dan Alpa untuk ${studentCount} peserta didik telah diperbarui otomatis.`
        );
      }
    },
    [pushToast]
  );

  // 14. Sistem Absensi Digital QR Code (Check-In Awal & Check-Out Akhir Jam)
  const recordQrScan = useCallback(
    (
      classId: string,
      subjectId: string,
      tanggal: string,
      studentId: string,
      mode: QrScanMode
    ): {
      ok: boolean;
      statusLabel: string;
      message: string;
      timestamp: string;
    } => {
      const cls = state.classes.find((c) => c.id === classId);
      if (!cls) {
        return {
          ok: false,
          statusLabel: 'Gagal',
          message: 'Rombel tidak ditemukan.',
          timestamp: '',
        };
      }
      if (cls.isLockedByAdmin) {
        return {
          ok: false,
          statusLabel: 'Terkunci',
          message: 'Rombel sedang dikunci oleh Admin Sekolah.',
          timestamp: '',
        };
      }

      const stu = state.students.find((s) => s.id === studentId);
      if (!stu) {
        return {
          ok: false,
          statusLabel: 'Tidak Dikenal',
          message: 'Data siswa tidak ditemukan pada database sekolah.',
          timestamp: '',
        };
      }

      const timestamp = getCurrentLocalTimeHMS();
      const nowIso = new Date().toISOString();
      const sessionId = `qr-${classId}-${subjectId}-${tanggal}`;

      const existingSession = state.qrAttendanceSessions.find((s) => s.id === sessionId);
      const prevRec = existingSession?.records[studentId];

      const nextCheckIn =
        mode === 'CHECK_IN' ? timestamp : prevRec?.checkInTime ?? timestamp;
      const nextCheckOut =
        mode === 'CHECK_OUT' ? timestamp : prevRec?.checkOutTime;
      const durationMinutes = computeDurationMinutes(nextCheckIn, nextCheckOut);

      const nextRecord: QrStudentScanRecord = {
        studentId,
        checkInTime: nextCheckIn,
        checkOutTime: nextCheckOut,
        durationMinutes,
        manualStatus: undefined,
        catatan:
          mode === 'CHECK_OUT'
            ? prevRec?.checkInTime
              ? 'Check-In & Check-Out QR lengkap'
              : 'Check-Out QR tercatat (Check-In otomatis disesuaikan)'
            : 'Check-In awal jam via QR',
        updatedAt: nowIso,
      };

      const resolvedStatus = resolveQrStudentStatus(nextRecord);
      const subjName =
        state.subjects.find((s) => s.id === subjectId)?.nama ?? 'Mata Pelajaran';

      setState((prev) => {
        const idx = prev.qrAttendanceSessions.findIndex((s) => s.id === sessionId);
        const nextQrSessions = [...prev.qrAttendanceSessions];
        if (idx >= 0) {
          nextQrSessions[idx] = {
            ...nextQrSessions[idx],
            records: {
              ...nextQrSessions[idx].records,
              [studentId]: nextRecord,
            },
            updatedAt: nowIso,
          };
        } else {
          nextQrSessions.push({
            id: sessionId,
            classId,
            subjectId,
            tanggal,
            guruId: currentUser?.id ?? '',
            guruNama: currentUser?.nama ?? 'Guru Mapel',
            records: { [studentId]: nextRecord },
            updatedAt: nowIso,
          });
        }

        // Auto-sync into dailyAttendances & Rapor whenever student completes Check-In + Check-Out
        if (resolvedStatus === 'HADIR_PENUH') {
          const sheetIdx = prev.dailyAttendances.findIndex(
            (d) => d.classId === classId && d.tanggal === tanggal
          );
          const nextSheets = [...prev.dailyAttendances];
          if (sheetIdx >= 0) {
            nextSheets[sheetIdx] = {
              ...nextSheets[sheetIdx],
              entries: {
                ...nextSheets[sheetIdx].entries,
                [studentId]: {
                  status: 'H',
                  catatan: `Hadir penuh QR ${subjName} (${nextCheckIn}–${nextCheckOut})`,
                },
              },
              recordedBy: currentUser?.nama ?? nextSheets[sheetIdx].recordedBy,
              updatedAt: nowIso,
            };
          } else {
            nextSheets.push({
              id: `att-${classId}-${tanggal}`,
              classId,
              tanggal,
              entries: {
                [studentId]: {
                  status: 'H',
                  catatan: `Hadir penuh QR ${subjName} (${nextCheckIn}–${nextCheckOut})`,
                },
              },
              recordedBy: currentUser?.nama ?? 'Guru Mapel',
              updatedAt: nowIso,
            });
          }

          const synced = applyStudentAttendanceToRecords(
            prev,
            classId,
            [studentId],
            nextSheets
          );
          return {
            ...prev,
            qrAttendanceSessions: nextQrSessions,
            dailyAttendances: nextSheets,
            waliRecords: synced.waliRecords,
            paudRecords: synced.paudRecords,
          };
        }

        return {
          ...prev,
          qrAttendanceSessions: nextQrSessions,
        };
      });

      const statusLabel =
        resolvedStatus === 'HADIR_PENUH'
          ? 'Hadir Penuh (H)'
          : 'Check-In Tercatat (Menunggu Check-Out)';
      const message =
        mode === 'CHECK_IN'
          ? `${stu.nama} berhasil Check-In pada ${timestamp}.`
          : `${stu.nama} berhasil Check-Out pada ${timestamp} — Status: Hadir Penuh (H).`;

      return { ok: true, statusLabel, message, timestamp };
    },
    [state.classes, state.students, state.qrAttendanceSessions, state.subjects, currentUser]
  );

  const setQrManualStudentStatus = useCallback(
    (
      classId: string,
      subjectId: string,
      tanggal: string,
      studentId: string,
      status: 'S' | 'I' | 'A' | 'CLEAR',
      catatan?: string
    ) => {
      const nowIso = new Date().toISOString();
      const sessionId = `qr-${classId}-${subjectId}-${tanggal}`;

      setState((prev) => {
        const cls = prev.classes.find((c) => c.id === classId);
        if (cls?.isLockedByAdmin) return prev;
        const subjName =
          prev.subjects.find((s) => s.id === subjectId)?.nama ?? 'Mata Pelajaran';

        const idx = prev.qrAttendanceSessions.findIndex((s) => s.id === sessionId);
        const nextQrSessions = [...prev.qrAttendanceSessions];
        const prevRec = idx >= 0 ? nextQrSessions[idx].records[studentId] : undefined;

        const nextRecord: QrStudentScanRecord =
          status === 'CLEAR'
            ? {
                studentId,
                checkInTime: prevRec?.checkInTime,
                checkOutTime: prevRec?.checkOutTime,
                durationMinutes: prevRec?.durationMinutes,
                manualStatus: undefined,
                catatan: '',
                updatedAt: nowIso,
              }
            : {
                studentId,
                checkInTime: undefined,
                checkOutTime: undefined,
                durationMinutes: undefined,
                manualStatus: status,
                catatan:
                  catatan !== undefined
                    ? catatan
                    : status === 'S'
                    ? `Sakit (ditandai pada sesi QR ${subjName})`
                    : status === 'I'
                    ? `Izin (ditandai pada sesi QR ${subjName})`
                    : `Alpa (ditandai pada sesi QR ${subjName})`,
                updatedAt: nowIso,
              };

        if (idx >= 0) {
          nextQrSessions[idx] = {
            ...nextQrSessions[idx],
            records: {
              ...nextQrSessions[idx].records,
              [studentId]: nextRecord,
            },
            updatedAt: nowIso,
          };
        } else {
          nextQrSessions.push({
            id: sessionId,
            classId,
            subjectId,
            tanggal,
            guruId: currentUser?.id ?? '',
            guruNama: currentUser?.nama ?? 'Guru Mapel',
            records: { [studentId]: nextRecord },
            updatedAt: nowIso,
          });
        }

        if (status === 'CLEAR') {
          return { ...prev, qrAttendanceSessions: nextQrSessions };
        }

        // Sync manual S/I/A directly to dailyAttendances & Rapor
        const sheetIdx = prev.dailyAttendances.findIndex(
          (d) => d.classId === classId && d.tanggal === tanggal
        );
        const nextSheets = [...prev.dailyAttendances];
        if (sheetIdx >= 0) {
          nextSheets[sheetIdx] = {
            ...nextSheets[sheetIdx],
            entries: {
              ...nextSheets[sheetIdx].entries,
              [studentId]: {
                status,
                catatan: nextRecord.catatan,
              },
            },
            recordedBy: currentUser?.nama ?? nextSheets[sheetIdx].recordedBy,
            updatedAt: nowIso,
          };
        } else {
          nextSheets.push({
            id: `att-${classId}-${tanggal}`,
            classId,
            tanggal,
            entries: {
              [studentId]: {
                status,
                catatan: nextRecord.catatan,
              },
            },
            recordedBy: currentUser?.nama ?? 'Guru Mapel',
            updatedAt: nowIso,
          });
        }

        const synced = applyStudentAttendanceToRecords(
          prev,
          classId,
          [studentId],
          nextSheets
        );
        return {
          ...prev,
          qrAttendanceSessions: nextQrSessions,
          dailyAttendances: nextSheets,
          waliRecords: synced.waliRecords,
          paudRecords: synced.paudRecords,
        };
      });
    },
    [currentUser]
  );

  const finalizeQrSessionToRapor = useCallback(
    (classId: string, subjectId: string, tanggal: string) => {
      let locked = false;
      let hadirCount = 0;
      let bolosCount = 0;
      let siCount = 0;
      let className = '';

      setState((prev) => {
        const cls = prev.classes.find((c) => c.id === classId);
        if (!cls) return prev;
        if (cls.isLockedByAdmin) {
          locked = true;
          return prev;
        }
        className = cls.nama;

        const sessionId = `qr-${classId}-${subjectId}-${tanggal}`;
        const session = prev.qrAttendanceSessions.find((s) => s.id === sessionId);
        const classStudents = prev.students.filter((s) => s.classId === classId);
        const subjName =
          prev.subjects.find((s) => s.id === subjectId)?.nama ?? 'Mata Pelajaran';
        const nowIso = new Date().toISOString();

        const sheetIdx = prev.dailyAttendances.findIndex(
          (d) => d.classId === classId && d.tanggal === tanggal
        );
        const nextSheets = [...prev.dailyAttendances];
        const existingEntries =
          sheetIdx >= 0 ? { ...nextSheets[sheetIdx].entries } : {};

        for (const stu of classStudents) {
          const rec = session?.records[stu.id];
          const status = resolveQrStudentStatus(rec);
          if (status === 'HADIR_PENUH') {
            hadirCount++;
            existingEntries[stu.id] = {
              status: 'H',
              catatan: `Hadir penuh QR ${subjName} (${rec?.checkInTime ?? '-'}–${rec?.checkOutTime ?? '-'})`,
            };
          } else if (status === 'SAKIT') {
            siCount++;
            existingEntries[stu.id] = {
              status: 'S',
              catatan: rec?.catatan || `Sakit (${subjName})`,
            };
          } else if (status === 'IZIN') {
            siCount++;
            existingEntries[stu.id] = {
              status: 'I',
              catatan: rec?.catatan || `Izin (${subjName})`,
            };
          } else if (status === 'TIDAK_CHECKOUT') {
            bolosCount++;
            existingEntries[stu.id] = {
              status: 'A',
              catatan: `Bolos / Tidak Check-Out QR ${subjName} (Check-In ${rec?.checkInTime ?? '-'})`,
            };
          } else if (status === 'ALPA') {
            bolosCount++;
            existingEntries[stu.id] = {
              status: 'A',
              catatan: rec?.catatan || `Alpa pada sesi QR ${subjName}`,
            };
          }
        }

        if (sheetIdx >= 0) {
          nextSheets[sheetIdx] = {
            ...nextSheets[sheetIdx],
            entries: existingEntries,
            recordedBy: currentUser?.nama ?? nextSheets[sheetIdx].recordedBy,
            updatedAt: nowIso,
          };
        } else {
          nextSheets.push({
            id: `att-${classId}-${tanggal}`,
            classId,
            tanggal,
            entries: existingEntries,
            recordedBy: currentUser?.nama ?? 'Guru Mapel',
            updatedAt: nowIso,
          });
        }

        const nextQrSessions = prev.qrAttendanceSessions.map((s) =>
          s.id === sessionId ? { ...s, finalizedToRapor: true, updatedAt: nowIso } : s
        );

        const synced = applyStudentAttendanceToRecords(
          prev,
          classId,
          classStudents.map((s) => s.id),
          nextSheets
        );

        return {
          ...prev,
          qrAttendanceSessions: nextQrSessions,
          dailyAttendances: nextSheets,
          waliRecords: synced.waliRecords,
          paudRecords: synced.paudRecords,
        };
      });

      if (locked) {
        pushToast(
          'warning',
          'Kelas terkunci oleh Admin',
          'Buka kunci nilai terlebih dahulu sebelum memfinalisasi sesi absensi QR.'
        );
        return;
      }

      const sessionId = `qr-${classId}-${subjectId}-${tanggal}`;
      const subjName =
        state.subjects.find((s) => s.id === subjectId)?.nama ?? 'Mata Pelajaran';
      const nowIso = new Date().toISOString();

      void computeSha256Hex(
        JSON.stringify({ sessionId, classId, subjectId, tanggal, hadirCount, siCount, bolosCount })
      ).then((digest) => {
        setState((prev) => {
          if (!isOnline) {
            const queueId = `q-qr-${sessionId}`;
            const queuedItem: SyncQueueItem = {
              id: queueId,
              type: 'GURU_QR_ABSENSI',
              title: `Absensi QR ${subjName} — Kelas ${className}`,
              detail: `Tgl ${tanggal} (${hadirCount} Hadir · ${siCount} S/I · ${bolosCount} Alpa/Tidak Check-Out)`,
              classId,
              subjectId,
              sessionId,
              actorId: currentUser?.id ?? 'usr-guru',
              actorNama: currentUser?.nama ?? 'Guru Mapel',
              actorRole: currentUser?.role ?? 'GURU',
              queuedAt: nowIso,
              status: 'PENDING',
              payloadCount: hadirCount + siCount + bolosCount,
              integritySha256: digest,
            };
            const existingQueue = prev.syncQueue ?? [];
            const hasExisting = existingQueue.some((q) => q.id === queueId);
            const nextQueue = hasExisting
              ? existingQueue.map((q) => (q.id === queueId ? queuedItem : q))
              : [queuedItem, ...existingQueue];
            return { ...prev, syncQueue: nextQueue };
          }

          const newLog: SyncTransferLog = {
            id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            direction: 'AUTO_SYNC',
            packetType: 'GURU_QR_ABSENSI',
            summary: `Finalisasi Absensi QR ${subjName} Kelas ${className} (${tanggal})`,
            actorNama: currentUser?.nama ?? 'Guru Mapel',
            timestamp: nowIso,
            integritySha256: digest,
            verified: true,
          };
          return {
            ...prev,
            syncLogs: [newLog, ...(prev.syncLogs ?? [])].slice(0, 60),
          };
        });
      });

      if (!isOnline) {
        pushToast(
          'warning',
          `Offline: Absensi QR Kelas ${className} tersimpan & masuk Antrean`,
          `${hadirCount} Hadir · ${siCount} S/I · ${bolosCount} Alpa tercatat lokal & otomatis disinkronkan saat Online.`
        );
      } else {
        pushToast(
          'success',
          `Sesi QR Kelas ${className} difinalisasi ke Rekap & Rapor`,
          `${hadirCount} Hadir Penuh · ${siCount} Sakit/Izin · ${bolosCount} Alpa/Tidak Check-Out otomatis tersinkron ke Wali Kelas & Cetak Rapor.`
        );
      }
    },
    [state.subjects, isOnline, currentUser, pushToast]
  );

  // 15. Penugasan Pembina Ekstrakurikuler (termasuk Pramuka Wajib) & Sinkronisasi ke Wali Kelas + Rapor
  const addEkskulPlotting = useCallback(
    (
      teacherId: string,
      ekskulId: string,
      scopeType: EkskulPembinaScope,
      options?: { tingkat?: string; classIds?: string[] }
    ) => {
      if (!requireAdmin()) return;
      const teacher = state.users.find((u) => u.id === teacherId);
      const ekskul = state.ekskulOptions.find((e) => e.id === ekskulId);
      if (!teacher || !ekskul) return;

      const normalizedClassIds =
        scopeType === 'CLASSES' ? Array.from(new Set(options?.classIds ?? [])) : [];
      if (scopeType === 'CLASSES' && normalizedClassIds.length === 0) {
        pushToast('warning', 'Pilih minimal 1 rombel binaan', 'Centang rombel yang akan dibina oleh guru tersebut.');
        return;
      }

      const nowIso = new Date().toISOString();
      let updatedExisting = false;

      setState((prev) => {
        const idx = prev.ekskulPlottings.findIndex(
          (item) => item.teacherId === teacherId && item.ekskulId === ekskulId
        );
        const nextList = [...prev.ekskulPlottings];
        if (idx >= 0) {
          updatedExisting = true;
          nextList[idx] = {
            ...nextList[idx],
            scopeType,
            tingkat: scopeType === 'TINGKAT' ? options?.tingkat : undefined,
            classIds: normalizedClassIds,
            assignedAt: nowIso,
          };
        } else {
          nextList.push({
            id: `eksp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            teacherId,
            ekskulId,
            scopeType,
            tingkat: scopeType === 'TINGKAT' ? options?.tingkat : undefined,
            classIds: normalizedClassIds,
            assignedAt: nowIso,
          });
        }
        return { ...prev, ekskulPlottings: nextList };
      });

      pushToast(
        'success',
        updatedExisting
          ? `Cakupan Pembina ${ekskul.nama} diperbarui`
          : `${teacher.nama} ditugaskan sebagai Pembina ${ekskul.nama}`,
        'Tab "Input Nilai Pramuka / Ekskul" otomatis aktif di akun guru tersebut.'
      );
    },
    [requireAdmin, state.users, state.ekskulOptions, pushToast]
  );

  const removeEkskulPlotting = useCallback(
    (assignmentId: string) => {
      if (!requireAdmin()) return;
      setState((prev) => ({
        ...prev,
        ekskulPlottings: prev.ekskulPlottings.filter((e) => e.id !== assignmentId),
      }));
      pushToast('info', 'Penugasan Pembina Ekstrakurikuler dihapus');
    },
    [requireAdmin, pushToast]
  );

  const upsertStudentEkskulByPembina = useCallback(
    (
      studentId: string,
      classId: string,
      ekskulId: string,
      predikat: PredikatEkskul,
      keterangan: string,
      silent = false
    ) => {
      const nowIso = new Date().toISOString();
      setState((prev) => {
        const cls = prev.classes.find((c) => c.id === classId);
        if (cls?.isLockedByAdmin) return prev;
        const opt = prev.ekskulOptions.find((o) => o.id === ekskulId);
        if (!opt) return prev;

        const nextWali = [...prev.waliRecords];
        const idx = nextWali.findIndex((r) => r.studentId === studentId);
        const entry = {
          ekskulId: opt.id,
          namaEkskul: opt.nama,
          wajib: opt.wajib,
          predikat,
          keterangan,
          pembinaId: currentUser?.id,
          pembinaNama: currentUser?.nama ?? 'Pembina Ekstrakurikuler',
          syncedFromPembinaAt: nowIso,
        };

        if (idx >= 0) {
          const existingList = nextWali[idx].ekskul;
          const hasEks = existingList.some((e) => e.ekskulId === opt.id);
          const nextEks = hasEks
            ? existingList.map((e) => (e.ekskulId === opt.id ? entry : e))
            : opt.wajib
            ? [entry, ...existingList]
            : [...existingList, entry];
          nextWali[idx] = { ...nextWali[idx], ekskul: nextEks };
        } else {
          nextWali.push({
            studentId,
            classId,
            ekskul: [entry],
            p5: prev.p5Projects.map((proj) => ({
              projectId: proj.id,
              nilaiDimensi: Object.fromEntries(proj.dimensi.map((d) => [d.id, 'BSH' as NilaiP5])),
              catatanProses: 'Berpartisipasi aktif selama pelaksanaan projek P5.',
            })),
            sakit: 0,
            izin: 0,
            alpa: 0,
            catatanWali: 'Terus tingkatkan semangat belajar dan kedisiplinan di sekolah.',
            keputusan: 'Naik Kelas',
            tujuanTingkat: 'Tingkat Berikutnya',
          });
        }

        return { ...prev, waliRecords: nextWali };
      });

      if (!silent) {
        pushToast(
          'success',
          'Nilai Ekstrakurikuler tersimpan & tersinkron ke Rapor',
          'Wali Kelas dapat langsung melihat hasil penilaian tanpa mengetik ulang.'
        );
      }
    },
    [currentUser, pushToast]
  );

  const bulkFillEkskulByPembina = useCallback(
    (
      classId: string,
      ekskulId: string,
      predikat: PredikatEkskul,
      mode: 'empty-only' | 'all'
    ) => {
      let locked = false;
      let count = 0;
      let className = '';
      let ekskulNama = '';

      setState((prev) => {
        const cls = prev.classes.find((c) => c.id === classId);
        if (!cls) return prev;
        if (cls.isLockedByAdmin) {
          locked = true;
          return prev;
        }
        const opt = prev.ekskulOptions.find((o) => o.id === ekskulId);
        if (!opt) return prev;

        className = cls.nama;
        ekskulNama = opt.nama;
        const classStudents = prev.students.filter((s) => s.classId === classId);
        const nowIso = new Date().toISOString();
        const autoDesc = generateEkskulDeskripsi(opt.id, opt.nama, predikat);
        const nextWali = [...prev.waliRecords];

        for (const stu of classStudents) {
          const idx = nextWali.findIndex((r) => r.studentId === stu.id);
          const existingEks = idx >= 0 ? nextWali[idx].ekskul.find((e) => e.ekskulId === opt.id) : undefined;
          const isEmpty = !existingEks || !existingEks.keterangan.trim();

          if (mode === 'empty-only' && !isEmpty) continue;
          count++;

          const entry = {
            ekskulId: opt.id,
            namaEkskul: opt.nama,
            wajib: opt.wajib,
            predikat,
            keterangan: autoDesc,
            pembinaId: currentUser?.id,
            pembinaNama: currentUser?.nama ?? 'Pembina Ekstrakurikuler',
            syncedFromPembinaAt: nowIso,
          };

          if (idx >= 0) {
            const existingList = nextWali[idx].ekskul;
            const hasEks = existingList.some((e) => e.ekskulId === opt.id);
            const nextEks = hasEks
              ? existingList.map((e) => (e.ekskulId === opt.id ? entry : e))
              : opt.wajib
              ? [entry, ...existingList]
              : [...existingList, entry];
            nextWali[idx] = { ...nextWali[idx], ekskul: nextEks };
          } else {
            nextWali.push({
              studentId: stu.id,
              classId,
              ekskul: [entry],
              p5: prev.p5Projects.map((proj) => ({
                projectId: proj.id,
                nilaiDimensi: Object.fromEntries(proj.dimensi.map((d) => [d.id, 'BSH' as NilaiP5])),
                catatanProses: 'Berpartisipasi aktif selama pelaksanaan projek P5.',
              })),
              sakit: 0,
              izin: 0,
              alpa: 0,
              catatanWali: 'Terus tingkatkan semangat belajar dan kedisiplinan di sekolah.',
              keputusan: 'Naik Kelas',
              tujuanTingkat: 'Tingkat Berikutnya',
            });
          }
        }

        return { ...prev, waliRecords: nextWali };
      });

      if (locked) {
        pushToast('warning', 'Kelas terkunci oleh Admin', 'Tidak dapat mengubah nilai ekstrakurikuler selama status terkunci.');
        return;
      }

      if (count > 0) {
        pushToast(
          'success',
          `Predikat "${predikat}" & deskripsi otomatis diterapkan (${count} siswa)`,
          `${ekskulNama} Kelas ${className} otomatis tersinkron ke Wali Kelas & Cetak Rapor Final.`
        );
      } else {
        pushToast('info', 'Semua siswa pada kelas ini sudah memiliki penilaian');
      }
    },
    [currentUser, pushToast]
  );

  // 16. Admin: Pengaturan Keamanan & Mode Produksi Sekolah (PIN SHA-256 + Auto-Logout)
  const configureSchoolSecurityPins = useCallback(
    async (options: {
      adminPin?: string;
      guruPin?: string;
      waliPin?: string;
      schoolLockEnabled: boolean;
      hideDemoQuickSwitch: boolean;
      idleTimeoutMinutes: number;
    }): Promise<boolean> => {
      if (!requireAdmin()) return false;

      const currentSec: SchoolSecurityConfig = state.security ?? DEFAULT_SECURITY_CONFIG;
      let nextAdminHash = currentSec.adminPinHash;
      let nextGuruHash = currentSec.guruPinHash;
      let nextWaliHash = currentSec.waliPinHash;

      if (options.adminPin && options.adminPin.trim().length > 0) {
        if (options.adminPin.trim().length < 6) {
          pushToast('error', 'PIN Admin minimal 6 karakter/digit');
          return false;
        }
        nextAdminHash = await hashRolePin('ADMIN', options.adminPin);
      }
      if (options.guruPin && options.guruPin.trim().length > 0) {
        if (options.guruPin.trim().length < 4) {
          pushToast('error', 'PIN Guru minimal 4 karakter/digit');
          return false;
        }
        nextGuruHash = await hashRolePin('GURU', options.guruPin);
      }
      if (options.waliPin && options.waliPin.trim().length > 0) {
        if (options.waliPin.trim().length < 4) {
          pushToast('error', 'PIN Wali Kelas minimal 4 karakter/digit');
          return false;
        }
        nextWaliHash = await hashRolePin('WALI_KELAS', options.waliPin);
      }

      if (options.schoolLockEnabled && (!nextAdminHash || !nextGuruHash)) {
        pushToast(
          'warning',
          'Atur PIN Admin dan PIN Guru terlebih dahulu',
          'PIN diperlukan sebelum mengaktifkan Mode Keamanan Satuan Pendidikan.'
        );
        return false;
      }

      const nextSecurity: SchoolSecurityConfig = {
        schoolLockEnabled: options.schoolLockEnabled,
        hideDemoQuickSwitch: options.schoolLockEnabled ? true : options.hideDemoQuickSwitch,
        idleTimeoutMinutes: Math.max(0, Math.min(240, options.idleTimeoutMinutes)),
        adminPinHash: nextAdminHash,
        guruPinHash: nextGuruHash,
        waliPinHash: nextWaliHash,
        updatedAt: new Date().toISOString(),
      };

      setState((prev) => ({
        ...prev,
        security: nextSecurity,
      }));

      pushToast(
        'success',
        options.schoolLockEnabled
          ? 'Mode Keamanan Satuan Pendidikan diaktifkan'
          : 'Pengaturan keamanan berhasil diperbarui',
        options.schoolLockEnabled
          ? 'Login Demo 1-klik dan tombol pindah akun cepat telah disembunyikan. Semua login wajib verifikasi PIN.'
          : 'Konfigurasi PIN dan batas waktu sesi telah disimpan.'
      );
      return true;
    },
    [requireAdmin, state.security, pushToast]
  );

  const clearAllLocalData = useCallback(() => {
    if (!requireAdmin()) return;
    purgeLegacyLocalStorageData();
    void clearOfflineWorkspaceStorage();
    saveLightweightSession(null);
    cloudReadyNpsnRef.current = null;
    const fresh = createInitialSeedState();
    setState(fresh);
    setCurrentUserId(null);
    setActiveSessionRole(null);
    pushToast(
      'info',
      'Sesi lokal browser dibersihkan',
      'Data lokal di perangkat ini telah dihapus. Anda dapat memuat ulang file Backup JSON kapan saja.'
    );
  }, [requireAdmin, pushToast]);

  // 17. Hybrid Offline-Online: Sync Pembina Ekskul, Antrean Sinkronisasi Otomatis & Paket Kiriman Bersegel SHA-256
  const syncEkskulByPembina = useCallback(
    async (classId: string, ekskulId: string) => {
      const cls = state.classes.find((c) => c.id === classId);
      const opt = state.ekskulOptions.find((e) => e.id === ekskulId);
      if (!cls || !opt) return;
      if (cls.isLockedByAdmin) {
        pushToast('warning', 'Kelas terkunci oleh Admin');
        return;
      }

      const now = new Date().toISOString();
      const classStudentIds = new Set(
        state.students.filter((s) => s.classId === classId).map((s) => s.id)
      );
      const ekskulEntries = state.waliRecords
        .filter((w) => classStudentIds.has(w.studentId))
        .map((w) => ({
          studentId: w.studentId,
          ekskul: w.ekskul.find((e) => e.ekskulId === ekskulId),
        }))
        .filter((x) => Boolean(x.ekskul));

      const digest = await computeSha256Hex(
        JSON.stringify({ classId, ekskulId, entries: ekskulEntries })
      );
      const queueId = `q-ekskul-${classId}-${ekskulId}`;

      if (!isOnline) {
        const queuedItem: SyncQueueItem = {
          id: queueId,
          type: 'GURU_NILAI_EKSKUL',
          title: `Nilai ${opt.nama} — Kelas ${cls.nama}`,
          detail: `${ekskulEntries.length} siswa menunggu koneksi untuk disinkronkan ke Wali Kelas & Rapor.`,
          classId,
          ekskulId,
          actorId: currentUser?.id ?? 'usr-guru',
          actorNama: currentUser?.nama ?? 'Pembina Ekstrakurikuler',
          actorRole: currentUser?.role ?? 'GURU',
          queuedAt: now,
          status: 'PENDING',
          payloadCount: ekskulEntries.length,
          integritySha256: digest,
        };

        setState((prev) => {
          const existingQueue = prev.syncQueue ?? [];
          const hasExisting = existingQueue.some((q) => q.id === queueId);
          const nextQueue = hasExisting
            ? existingQueue.map((q) => (q.id === queueId ? queuedItem : q))
            : [queuedItem, ...existingQueue];
          return { ...prev, syncQueue: nextQueue };
        });

        pushToast(
          'warning',
          `Offline: Nilai ${opt.nama} masuk Antrean Kirim`,
          `${ekskulEntries.length} nilai siswa Kelas ${cls.nama} tersimpan aman lokal & otomatis terkirim saat Online.`
        );
        return;
      }

      setState((prev) => {
        const nextQueue = (prev.syncQueue ?? []).map((q) =>
          q.id === queueId && q.status === 'PENDING'
            ? { ...q, status: 'SYNCED' as const, syncedAt: now, integritySha256: digest }
            : q
        );
        const newLog: SyncTransferLog = {
          id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          direction: 'AUTO_SYNC',
          packetType: 'GURU_NILAI_EKSKUL',
          summary: `Sinkron ${opt.nama} Kelas ${cls.nama} (${ekskulEntries.length} siswa)`,
          actorNama: currentUser?.nama ?? 'Pembina Ekstrakurikuler',
          timestamp: now,
          integritySha256: digest,
          verified: true,
        };
        return {
          ...prev,
          syncQueue: nextQueue,
          syncLogs: [newLog, ...(prev.syncLogs ?? [])].slice(0, 60),
        };
      });

      pushToast(
        'success',
        `Nilai ${opt.nama} Kelas ${cls.nama} tersinkron`,
        `${ekskulEntries.length} dari ${classStudentIds.size} siswa otomatis muncul di menu Wali Kelas dan Cetak Rapor Final.`
      );
    },
    [state.classes, state.ekskulOptions, state.students, state.waliRecords, isOnline, currentUser, pushToast]
  );

  const processSyncQueue = useCallback(
    async (manualTrigger = false) => {
      if (!isOnline) {
        if (manualTrigger) {
          pushToast(
            'warning',
            'Perangkat masih dalam status Offline',
            'Antrean kiriman akan otomatis tersinkron begitu koneksi internet kembali aktif.'
          );
        }
        return;
      }

      const pendingItems = (state.syncQueue ?? []).filter((q) => q.status === 'PENDING');
      if (pendingItems.length === 0) {
        if (manualTrigger) {
          pushToast(
            'info',
            'Semua antrean kiriman sudah tersinkron',
            'Tidak ada transaksi tertunda yang menunggu pengiriman.'
          );
        }
        return;
      }

      const now = new Date().toISOString();
      const mapelPairs = new Set(
        pendingItems
          .filter((i) => i.type === 'GURU_NILAI_MAPEL' && i.classId && i.subjectId)
          .map((i) => `${i.classId}::${i.subjectId}`)
      );
      const finalClassIds = new Set(
        pendingItems
          .filter((i) => i.type === 'WALI_FINAL_KELAS' && i.classId)
          .map((i) => i.classId as string)
      );

      const newLogs: SyncTransferLog[] = [];
      for (const item of pendingItems) {
        const digest =
          item.integritySha256 ||
          (await computeSha256Hex(JSON.stringify({ id: item.id, queuedAt: item.queuedAt })));
        newLogs.push({
          id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          direction: 'AUTO_SYNC',
          packetType: item.type,
          summary: `Sinkron Otomatis: ${item.title}`,
          actorNama: item.actorNama,
          timestamp: now,
          integritySha256: digest,
          verified: true,
        });
      }

      setState((prev) => {
        const nextGrades =
          mapelPairs.size === 0
            ? prev.grades
            : prev.grades.map((g) =>
                mapelPairs.has(`${g.classId}::${g.subjectId}`)
                  ? { ...g, syncedToWali: true, syncedAt: now }
                  : g
              );

        const nextClasses =
          finalClassIds.size === 0
            ? prev.classes
            : prev.classes.map((c) =>
                finalClassIds.has(c.id) && !c.isLockedByAdmin
                  ? { ...c, isFinalSentToAdmin: true, finalSentAt: now }
                  : c
              );

        const nextQueue = (prev.syncQueue ?? []).map((q) =>
          q.status === 'PENDING' ? { ...q, status: 'SYNCED' as const, syncedAt: now } : q
        );

        return {
          ...prev,
          grades: nextGrades,
          classes: nextClasses,
          syncQueue: nextQueue,
          syncLogs: [...newLogs, ...(prev.syncLogs ?? [])].slice(0, 60),
        };
      });

      pushToast(
        'success',
        `${pendingItems.length} antrean kiriman berhasil disinkronkan`,
        'Seluruh nilai, absensi QR, dan rekap tertunda telah terverifikasi SHA-256 & tersinkron otomatis.'
      );
    },
    [isOnline, state.syncQueue, pushToast]
  );

  // Auto-sync whenever device reconnects with pending queue items
  const pendingQueueCount = (state.syncQueue ?? []).filter((q) => q.status === 'PENDING').length;
  useEffect(() => {
    if (!isOnline || pendingQueueCount === 0) return;
    const timer = window.setTimeout(() => {
      void processSyncQueue(false);
    }, 450);
    return () => window.clearTimeout(timer);
  }, [isOnline, pendingQueueCount, processSyncQueue]);

  const clearSyncedQueueHistory = useCallback(() => {
    setState((prev) => ({
      ...prev,
      syncQueue: (prev.syncQueue ?? []).filter((q) => q.status === 'PENDING'),
    }));
    pushToast('info', 'Riwayat antrean yang sudah tersinkron dibersihkan');
  }, [pushToast]);

  const exportSyncPacket = useCallback(
    async (packetType: SyncPacketType, options?: { classId?: string }) => {
      if (packetType === 'PAKET_MASTER_SEKOLAH' && !requireAdmin()) return;

      const now = new Date().toISOString();
      const dateStamp = now.slice(0, 10);
      const safeNpsn = (state.school.npsn || 'sekolah').replace(/[^a-zA-Z0-9_-]/g, '');

      let payload: Record<string, unknown> = {};
      let summary = '';

      if (packetType === 'PAKET_GURU') {
        const myPlotKeys = new Set(
          state.plottings
            .filter((p) => !currentUser || currentUser.role === 'ADMIN' || p.teacherId === currentUser.id)
            .map((p) => `${p.classId}::${p.subjectId}`)
        );
        const myGrades = state.grades.filter((g) => myPlotKeys.has(`${g.classId}::${g.subjectId}`));
        const myEkskulIds = new Set(
          state.ekskulPlottings
            .filter((p) => !currentUser || currentUser.role === 'ADMIN' || p.teacherId === currentUser.id)
            .map((p) => p.ekskulId)
        );
        const myEkskulUpdates = state.waliRecords
          .map((w) => ({
            studentId: w.studentId,
            classId: w.classId,
            entries: w.ekskul.filter((e) => myEkskulIds.has(e.ekskulId)),
          }))
          .filter((item) => item.entries.length > 0);
        const myQrSessions = state.qrAttendanceSessions.filter(
          (s) =>
            !currentUser ||
            currentUser.role === 'ADMIN' ||
            s.guruId === currentUser.id ||
            myPlotKeys.has(`${s.classId}::${s.subjectId}`)
        );

        payload = {
          grades: myGrades,
          ekskulUpdates: myEkskulUpdates,
          qrAttendanceSessions: myQrSessions,
        };
        summary = `Paket Guru (${myGrades.length} nilai mapel, ${myEkskulUpdates.length} siswa ekskul, ${myQrSessions.length} sesi QR)`;
      } else if (packetType === 'PAKET_WALI_KELAS') {
        const targetClassId =
          options?.classId || currentUser?.waliKelasId || state.classes[0]?.id || '';
        const cls = state.classes.find((c) => c.id === targetClassId);
        if (!cls) {
          pushToast('warning', 'Pilih rombel kelas terlebih dahulu');
          return;
        }
        const classStudentIds = new Set(
          state.students.filter((s) => s.classId === cls.id).map((s) => s.id)
        );
        const classWaliRecords = state.waliRecords.filter((w) => w.classId === cls.id);
        const classGrades = state.grades.filter((g) => g.classId === cls.id);
        const classDaily = state.dailyAttendances.filter((d) => d.classId === cls.id);
        const classQr = state.qrAttendanceSessions.filter((q) => q.classId === cls.id);
        const classPkl = state.pklRecords.filter((p) => p.classId === cls.id);
        const classPaud = state.paudRecords.filter((p) => classStudentIds.has(p.studentId));

        payload = {
          classId: cls.id,
          className: cls.nama,
          isFinalSentToAdmin: cls.isFinalSentToAdmin,
          finalSentAt: cls.finalSentAt,
          grades: classGrades,
          waliRecords: classWaliRecords,
          dailyAttendances: classDaily,
          qrAttendanceSessions: classQr,
          pklRecords: classPkl,
          paudRecords: classPaud,
        };
        summary = `Paket Wali Kelas ${cls.nama} (${classWaliRecords.length} rapor, ${classGrades.length} nilai, ${classDaily.length} absensi)`;
      } else {
        payload = {
          school: state.school,
          users: state.users,
          subjects: state.subjects,
          ekskulOptions: state.ekskulOptions,
          classes: state.classes,
          students: state.students,
          masterCPTP: state.masterCPTP,
          plottings: state.plottings,
          ekskulPlottings: state.ekskulPlottings,
          p5Projects: state.p5Projects,
          pklPartners: state.pklPartners,
        };
        summary = `Paket Master Sekolah (${state.classes.length} rombel, ${state.students.length} siswa, ${state.masterCPTP.length} CP/TP)`;
      }

      const integritySha256 = await computeSha256Hex(JSON.stringify(payload));
      const packetEnvelope = {
        app: 'e-Rapor Kurikulum Merdeka 2025.1',
        format: 'ERAPOR_SYNC_PACKET_V1',
        packetType,
        exportedAt: now,
        schoolNpsn: state.school.npsn,
        schoolName: state.school.namaSekolah,
        senderId: currentUser?.id ?? 'unknown',
        senderName: currentUser?.nama ?? 'Pengguna',
        senderRole: currentUser?.role ?? 'GURU',
        integritySha256,
        payload,
      };

      const blob = new Blob([JSON.stringify(packetEnvelope, null, 2)], {
        type: 'application/json;charset=utf-8;',
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute(
        'download',
        `Paket_eRapor_${packetType}_${safeNpsn}_${dateStamp}.json`
      );
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      const newLog: SyncTransferLog = {
        id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        direction: 'EXPORT_PACKET',
        packetType,
        summary,
        actorNama: currentUser?.nama ?? 'Pengguna',
        timestamp: now,
        integritySha256,
        verified: true,
      };

      setState((prev) => ({
        ...prev,
        syncLogs: [newLog, ...(prev.syncLogs ?? [])].slice(0, 60),
      }));

      pushToast(
        'success',
        'Paket Kiriman Bersegel SHA-256 diunduh',
        `${summary}. File siap dikirim via jaringan lokal, flashdisk, atau WhatsApp ke perangkat tujuan.`
      );
    },
    [state, currentUser, requireAdmin, pushToast]
  );

  const importSyncPacket = useCallback(
    async (rawText: string) => {
      try {
        const parsed = safeJsonParse<{
          format?: string;
          packetType?: SyncPacketType;
          senderName?: string;
          schoolName?: string;
          integritySha256?: string;
          payload?: Record<string, unknown>;
        }>(rawText);

        if (
          !parsed ||
          parsed.format !== 'ERAPOR_SYNC_PACKET_V1' ||
          !parsed.packetType ||
          !parsed.integritySha256 ||
          !parsed.payload ||
          typeof parsed.payload !== 'object'
        ) {
          pushToast(
            'error',
            'Format Paket Kiriman tidak valid',
            'Pastikan file berasal dari fitur Ekspor Paket Kiriman Bersegel SHA-256.'
          );
          return;
        }

        const now = new Date().toISOString();
        const computed = await computeSha256Hex(JSON.stringify(parsed.payload));
        if (computed !== parsed.integritySha256) {
          const failedLog: SyncTransferLog = {
            id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            direction: 'IMPORT_PACKET',
            packetType: parsed.packetType,
            summary: `DITOLAK: Segel SHA-256 tidak cocok (dari ${parsed.senderName ?? 'Tidak diketahui'})`,
            actorNama: currentUser?.nama ?? 'Pengguna',
            timestamp: now,
            integritySha256: computed,
            verified: false,
          };
          setState((prev) => ({
            ...prev,
            syncLogs: [failedLog, ...(prev.syncLogs ?? [])].slice(0, 60),
          }));
          pushToast(
            'error',
            'Segel SHA-256 tidak valid — Impor ditolak',
            'Isi paket kiriman terdeteksi telah berubah atau rusak. Minta pengirim mengekspor ulang paket.'
          );
          return;
        }

        const p = parsed.payload;
        let summary = '';

        if (parsed.packetType === 'PAKET_GURU') {
          const incomingGrades = Array.isArray(p.grades) ? (p.grades as StudentSubjectGrade[]) : [];
          const incomingEkskul = Array.isArray(p.ekskulUpdates)
            ? (p.ekskulUpdates as {
                studentId: string;
                classId: string;
                entries: StudentWaliRecord['ekskul'];
              }[])
            : [];
          const incomingQr = Array.isArray(p.qrAttendanceSessions)
            ? (p.qrAttendanceSessions as QrAttendanceSession[])
            : [];

          let mergedGrades = 0;
          let mergedEkskul = 0;
          let mergedQr = 0;

          setState((prev) => {
            const lockedClassIds = new Set(
              prev.classes.filter((c) => c.isLockedByAdmin).map((c) => c.id)
            );

            const nextGrades = [...prev.grades];
            for (const g of incomingGrades) {
              if (!g || lockedClassIds.has(g.classId)) continue;
              const idx = nextGrades.findIndex(
                (x) => x.studentId === g.studentId && x.subjectId === g.subjectId && x.classId === g.classId
              );
              const syncedGrade = { ...g, syncedToWali: true, syncedAt: g.syncedAt || now };
              if (idx >= 0) {
                nextGrades[idx] = syncedGrade;
              } else {
                nextGrades.push(syncedGrade);
              }
              mergedGrades++;
            }

            const nextWali = [...prev.waliRecords];
            for (const item of incomingEkskul) {
              if (!item || lockedClassIds.has(item.classId)) continue;
              const idx = nextWali.findIndex((w) => w.studentId === item.studentId);
              if (idx >= 0) {
                const updatedEks = [...nextWali[idx].ekskul];
                for (const entry of item.entries) {
                  const eIdx = updatedEks.findIndex((e) => e.ekskulId === entry.ekskulId);
                  if (eIdx >= 0) updatedEks[eIdx] = entry;
                  else updatedEks.push(entry);
                }
                nextWali[idx] = { ...nextWali[idx], ekskul: updatedEks };
                mergedEkskul++;
              }
            }

            const nextQr = [...prev.qrAttendanceSessions];
            for (const sess of incomingQr) {
              if (!sess || lockedClassIds.has(sess.classId)) continue;
              const idx = nextQr.findIndex((x) => x.id === sess.id);
              if (idx >= 0) nextQr[idx] = sess;
              else nextQr.push(sess);
              mergedQr++;
            }

            summary = `Impor Paket Guru (${parsed.senderName ?? 'Guru'}): ${mergedGrades} nilai, ${mergedEkskul} ekskul, ${mergedQr} sesi QR`;
            const okLog: SyncTransferLog = {
              id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              direction: 'IMPORT_PACKET',
              packetType: 'PAKET_GURU',
              summary,
              actorNama: currentUser?.nama ?? 'Penerima',
              timestamp: now,
              integritySha256: computed,
              verified: true,
            };

            const nextState = {
              ...prev,
              grades: nextGrades,
              waliRecords: nextWali,
              qrAttendanceSessions: nextQr,
              syncLogs: [okLog, ...(prev.syncLogs ?? [])].slice(0, 60),
            };
            latestStateRef.current = nextState;
            return nextState;
          });

          const importedClassIds = Array.from(
            new Set(incomingGrades.map((g) => g?.classId).filter(Boolean) as string[])
          );
          const activeNpsn = normalizeNpsnKey(latestStateRef.current.school.npsn);
          if (
            importedClassIds.length > 0 &&
            !DEMO_SEED_NPSNS.has(activeNpsn) &&
            cloudReadyNpsnRef.current === activeNpsn
          ) {
            void enqueueCloudWrite(async () => {
              for (const cid of importedClassIds) {
                const classGrades = latestStateRef.current.grades.filter((g) => g.classId === cid);
                const touchedSubjects = new Set(
                  incomingGrades.filter((g) => g.classId === cid).map((g) => g.subjectId)
                );
                const res = await saveClassGradesSafeToCloud({
                  npsn: activeNpsn,
                  classId: cid,
                  localClassGrades: classGrades,
                  touchedSubjectIds: touchedSubjects,
                  onBeforeWrite: recordSelfWrite,
                });
                if (res.ok) {
                  if (res.updatedAt) recordSelfWrite(res.docKey, res.updatedAt);
                  if (res.mergedSignature) {
                    lastWorkspaceSignaturesRef.current[res.docKey] = res.mergedSignature;
                  }
                }
              }
            });
          }

          pushToast(
            'success',
            'Paket Guru terverifikasi SHA-256 & digabungkan',
            `Diterima dari ${parsed.senderName ?? 'Guru Mapel'} — kelas terkunci Admin tetap aman tidak ditimpa.`
          );
          return;
        }

        if (parsed.packetType === 'PAKET_WALI_KELAS') {
          const targetClassId = typeof p.classId === 'string' ? p.classId : '';
          const className = typeof p.className === 'string' ? p.className : targetClassId;
          const incomingGrades = Array.isArray(p.grades) ? (p.grades as StudentSubjectGrade[]) : [];
          const incomingWali = Array.isArray(p.waliRecords) ? (p.waliRecords as StudentWaliRecord[]) : [];
          const incomingDaily = Array.isArray(p.dailyAttendances)
            ? (p.dailyAttendances as DailyAttendanceSheet[])
            : [];
          const incomingQr = Array.isArray(p.qrAttendanceSessions)
            ? (p.qrAttendanceSessions as QrAttendanceSession[])
            : [];
          const incomingPkl = Array.isArray(p.pklRecords) ? (p.pklRecords as StudentPklRecord[]) : [];
          const incomingPaud = Array.isArray(p.paudRecords) ? (p.paudRecords as PaudNarasiRecord[]) : [];

          let blockedLocked = false;
          setState((prev) => {
            const targetCls = prev.classes.find((c) => c.id === targetClassId);
            if (targetCls?.isLockedByAdmin) {
              blockedLocked = true;
              return prev;
            }

            const nextGrades = [...prev.grades];
            for (const g of incomingGrades) {
              const idx = nextGrades.findIndex(
                (x) => x.studentId === g.studentId && x.subjectId === g.subjectId && x.classId === g.classId
              );
              if (idx >= 0) nextGrades[idx] = g;
              else nextGrades.push(g);
            }

            const nextWali = [...prev.waliRecords];
            for (const w of incomingWali) {
              const idx = nextWali.findIndex((x) => x.studentId === w.studentId);
              if (idx >= 0) nextWali[idx] = w;
              else nextWali.push(w);
            }

            const nextDaily = [...prev.dailyAttendances];
            for (const d of incomingDaily) {
              const idx = nextDaily.findIndex((x) => x.id === d.id);
              if (idx >= 0) nextDaily[idx] = d;
              else nextDaily.push(d);
            }

            const nextQr = [...prev.qrAttendanceSessions];
            for (const q of incomingQr) {
              const idx = nextQr.findIndex((x) => x.id === q.id);
              if (idx >= 0) nextQr[idx] = q;
              else nextQr.push(q);
            }

            const nextPkl = [...prev.pklRecords];
            for (const r of incomingPkl) {
              const idx = nextPkl.findIndex((x) => x.id === r.id);
              if (idx >= 0) nextPkl[idx] = r;
              else nextPkl.push(r);
            }

            const nextPaud = [...prev.paudRecords];
            for (const pa of incomingPaud) {
              const idx = nextPaud.findIndex((x) => x.studentId === pa.studentId);
              if (idx >= 0) nextPaud[idx] = pa;
              else nextPaud.push(pa);
            }

            const nextClasses = prev.classes.map((c) =>
              c.id === targetClassId
                ? {
                    ...c,
                    isFinalSentToAdmin: Boolean(p.isFinalSentToAdmin) || true,
                    finalSentAt: typeof p.finalSentAt === 'string' ? p.finalSentAt : now,
                  }
                : c
            );

            summary = `Impor Paket Wali Kelas ${className} (${incomingWali.length} rapor, ${incomingGrades.length} nilai, ${incomingDaily.length} absensi)`;
            const okLog: SyncTransferLog = {
              id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              direction: 'IMPORT_PACKET',
              packetType: 'PAKET_WALI_KELAS',
              summary,
              actorNama: currentUser?.nama ?? 'Admin',
              timestamp: now,
              integritySha256: computed,
              verified: true,
            };

            const nextState = {
              ...prev,
              classes: nextClasses,
              grades: nextGrades,
              waliRecords: nextWali,
              dailyAttendances: nextDaily,
              qrAttendanceSessions: nextQr,
              pklRecords: nextPkl,
              paudRecords: nextPaud,
              syncLogs: [okLog, ...(prev.syncLogs ?? [])].slice(0, 60),
            };
            latestStateRef.current = nextState;
            return nextState;
          });

          if (
            !blockedLocked &&
            targetClassId &&
            incomingGrades.length > 0 &&
            !DEMO_SEED_NPSNS.has(normalizeNpsnKey(latestStateRef.current.school.npsn)) &&
            cloudReadyNpsnRef.current === normalizeNpsnKey(latestStateRef.current.school.npsn)
          ) {
            const activeNpsn = normalizeNpsnKey(latestStateRef.current.school.npsn);
            void enqueueCloudWrite(async () => {
              const classGrades = latestStateRef.current.grades.filter(
                (g) => g.classId === targetClassId
              );
              const touchedSubjects = new Set(incomingGrades.map((g) => g.subjectId));
              const res = await saveClassGradesSafeToCloud({
                npsn: activeNpsn,
                classId: targetClassId,
                localClassGrades: classGrades,
                touchedSubjectIds: touchedSubjects,
                onBeforeWrite: recordSelfWrite,
              });
              if (res.ok) {
                if (res.updatedAt) recordSelfWrite(res.docKey, res.updatedAt);
                if (res.mergedSignature) {
                  lastWorkspaceSignaturesRef.current[res.docKey] = res.mergedSignature;
                }
              }
            });
          }

          if (blockedLocked) {
            pushToast(
              'warning',
              `Kelas ${className} berstatus Terkunci Admin`,
              'Buka kunci nilai di Kontrol Final terlebih dahulu jika ingin memperbarui data kelas tersebut.'
            );
            return;
          }

          pushToast(
            'success',
            `Paket Wali Kelas ${className} terverifikasi & digabungkan`,
            `Rekap nilai, P5, ekstrakurikuler, dan absensi dari ${parsed.senderName ?? 'Wali Kelas'} siap diverifikasi.`
          );
          return;
        }

        // PAKET_MASTER_SEKOLAH
        const incomingSchool = p.school as SchoolProfile | undefined;
        setState((prev) => {
          const sanitizedSchool = incomingSchool
            ? {
                ...prev.school,
                ...incomingSchool,
                logoKiri: isSafeImageDataUrl(incomingSchool.logoKiri)
                  ? incomingSchool.logoKiri
                  : prev.school.logoKiri,
                logoKanan: isSafeImageDataUrl(incomingSchool.logoKanan)
                  ? incomingSchool.logoKanan
                  : prev.school.logoKanan,
                signatureMode: incomingSchool.signatureMode ?? prev.school.signatureMode ?? 'QR_DIGITAL',
              }
            : prev.school;

          const okLog: SyncTransferLog = {
            id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            direction: 'IMPORT_PACKET',
            packetType: 'PAKET_MASTER_SEKOLAH',
            summary: `Impor Master Sekolah dari ${parsed.senderName ?? 'Admin Sekolah'} (${sanitizedSchool.namaSekolah})`,
            actorNama: currentUser?.nama ?? 'Pengguna',
            timestamp: now,
            integritySha256: computed,
            verified: true,
          };

          return {
            ...prev,
            school: sanitizedSchool,
            users: Array.isArray(p.users) ? (p.users as UserAccount[]) : prev.users,
            subjects: Array.isArray(p.subjects) ? (p.subjects as ERaporState['subjects']) : prev.subjects,
            ekskulOptions: Array.isArray(p.ekskulOptions)
              ? (p.ekskulOptions as ERaporState['ekskulOptions'])
              : prev.ekskulOptions,
            classes: Array.isArray(p.classes) ? (p.classes as ClassRoom[]) : prev.classes,
            students: Array.isArray(p.students) ? (p.students as Student[]) : prev.students,
            masterCPTP: Array.isArray(p.masterCPTP) ? (p.masterCPTP as MasterCPTP[]) : prev.masterCPTP,
            plottings: Array.isArray(p.plottings) ? (p.plottings as TeacherPlotting[]) : prev.plottings,
            ekskulPlottings: Array.isArray(p.ekskulPlottings)
              ? (p.ekskulPlottings as EkskulPembinaAssignment[])
              : prev.ekskulPlottings,
            p5Projects: Array.isArray(p.p5Projects)
              ? (p.p5Projects as ERaporState['p5Projects'])
              : prev.p5Projects,
            pklPartners: Array.isArray(p.pklPartners) ? (p.pklPartners as PklPartner[]) : prev.pklPartners,
            syncLogs: [okLog, ...(prev.syncLogs ?? [])].slice(0, 60),
          };
        });

        pushToast(
          'success',
          'Paket Master Sekolah terverifikasi SHA-256 & diterapkan',
          'Identitas sekolah, rombel, siswa, master CP/TP, dan plotting guru telah disinkronkan tanpa menghapus nilai lokal.'
        );
      } catch {
        pushToast(
          'error',
          'Gagal membaca file Paket Kiriman',
          'Pastikan file berupa JSON utuh yang diekspor dari aplikasi e-Rapor.'
        );
      }
    },
    [currentUser, enqueueCloudWrite, recordSelfWrite, pushToast]
  );

  return {
    state,
    currentUser,
    activeSessionRole,
    isHydratingCloud,
    cloudSyncStatus,
    unsavedGradeClassIds,
    refreshFromCloud,
    toasts,
    onlineStatus,
    pushToast,
    dismissToast,
    loginAs,
    loginWithPin,
    loginSingleDoor,
    switchActiveSessionRole,
    registerSchoolAndAdmin,
    registerGtkAccount,
    syncSchoolJenjangPreset,
    createGtkAccountByAdmin,
    saveGtkAccountAndAssignments,
    bulkUpsertGtkAccountsFromImport,
    updateGtkAccountPin,
    deleteGtkAccount,
    logout,
    resetDemoData,
    purgeDemoDataOnActivation,
    sanitizeLegacyDemoArtifactsIfActive,
    updateSchoolProfile,
    saveMasterCPTP,
    saveMasterCPTPBulk,
    importMasterTPBulk,
    addPlotting,
    removePlotting,
    upsertStudentGrade,
    bulkFillTpScores,
    bulkImportGradesForSubject,
    saveSubjectGradesDraftToCloud,
    syncSubjectGradesToWali,
    updateWaliRecord,
    sendClassFinalToAdmin,
    toggleLockClass,
    updatePaudRecord,
    exportBackupJSON,
    restoreBackupJSON,
    restoreBackupAndEnterOffline,
    importDapodikStudents,
    importDapodikGTK,
    assignWaliKelas,
    updateStudentByAdmin,
    deleteStudentsByIds,
    deleteStudentsByRombel,
    resetAllStudentsAndRombel,
    addPklPartner,
    removePklPartner,
    upsertStudentPklRecord,
    bulkImportPklPlacements,
    upsertDailyAttendanceEntry,
    markAllPresentForDate,
    syncAttendanceRecapToRapor,
    recordQrScan,
    setQrManualStudentStatus,
    finalizeQrSessionToRapor,
    addEkskulPlotting,
    removeEkskulPlotting,
    upsertStudentEkskulByPembina,
    bulkFillEkskulByPembina,
    syncEkskulByPembina,
    processSyncQueue,
    clearSyncedQueueHistory,
    exportSyncPacket,
    importSyncPacket,
    configureSchoolSecurityPins,
    clearAllLocalData,
  };
}

export type ERaporStore = ReturnType<typeof useERaporStore>;
