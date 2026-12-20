import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  setDoc,
} from 'firebase/firestore';
import { SchoolProfile } from '../types/erapor';
import {
  auth,
  CLOUD_FIRESTORE_PAUSED,
  db,
  handleFirestoreError,
  isAuthorizedSuperAdminUser,
  OperationType,
  signInWithGoogle,
  signOutFirebase,
} from '../firebase';
import {
  buildWhatsAppConfirmationUrl,
  compressProofImageDataUrl,
  computeRemainingDays,
  hashSuperAdminPin,
  LICENSE_BRANDING,
  LicenseStatus,
  normalizeNpsnKey,
  PaymentConfirmationSubmission,
  resolveEffectiveLicenseStatus,
  SchoolLicenseRecord,
  verifySuperAdminPin,
} from '../utils/licenseConfig';
import { isSafeRasterImageDataUrl } from '../utils/securityUtils';
import {
  deleteCloudSchoolProfile,
  DEMO_SEED_NPSNS,
  ensureSchoolCloudAccountFromLicense,
  formatCloudErrorMessage,
  isFirestoreQuotaError,
} from '../services/cloudSchoolService';

export interface SchoolActivationEvent {
  npsn: string;
  namaSekolah: string;
  wasAlreadyActive: boolean;
}

interface FirestoreSchoolLicenseDoc {
  npsn: string;
  namaSekolah: string;
  status: LicenseStatus;
  registeredAt: string;
  activatedAt?: string;
  expiresAt?: string;
  activatedBy?: string;
  hasPendingSubmission?: boolean;
  updatedAt: string;
}

const LICENSE_SESSION_CACHE_PREFIX = 'erapor_license_cache_v1::';
const LICENSE_SESSION_CACHE_TTL_MS = 15 * 60 * 1000; // 15 menit (tahan reload tab saat pindah ke WA)

function readCachedLicense(npsnKey: string): SchoolLicenseRecord | null | undefined {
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

function writeCachedLicense(npsnKey: string, record: SchoolLicenseRecord | null): void {
  try {
    sessionStorage.setItem(
      `${LICENSE_SESSION_CACHE_PREFIX}${npsnKey}`,
      JSON.stringify({ cachedAt: Date.now(), record })
    );
  } catch {
    // Ignore sessionStorage restrictions
  }
}

function buildCleanSchoolPayload(params: {
  npsn: string;
  namaSekolah: string;
  status: LicenseStatus;
  registeredAt: string;
  updatedAt: string;
  activatedAt?: string;
  expiresAt?: string;
  activatedBy?: string;
  hasPendingSubmission?: boolean;
}): FirestoreSchoolLicenseDoc {
  const payload: FirestoreSchoolLicenseDoc = {
    npsn: params.npsn,
    namaSekolah: (params.namaSekolah || `Sekolah NPSN ${params.npsn}`).trim().slice(0, 200),
    status: params.status,
    registeredAt: params.registeredAt,
    updatedAt: params.updatedAt,
  };
  if (params.activatedAt) payload.activatedAt = params.activatedAt;
  if (params.expiresAt) payload.expiresAt = params.expiresAt;
  if (params.activatedBy) payload.activatedBy = params.activatedBy.slice(0, 120);
  if (typeof params.hasPendingSubmission === 'boolean') {
    payload.hasPendingSubmission = params.hasPendingSubmission;
  }
  return payload;
}

export function useLicenseManager(
  school: SchoolProfile,
  pushToast: (
    type: 'success' | 'info' | 'warning' | 'error',
    title: string,
    description?: string
  ) => void,
  onActivateSchool?: (event: SchoolActivationEvent) => void
) {
  const [authUser, setAuthUser] = useState<User | null>(() => auth.currentUser);
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [isSuperAdminAuthorized, setIsSuperAdminAuthorized] = useState<boolean>(false);

  // Active school's live license record directly from Firestore server
  const [activeSchoolDoc, setActiveSchoolDoc] = useState<SchoolLicenseRecord | null>(null);
  const [activeSchoolLoading, setActiveSchoolLoading] = useState<boolean>(true);

  // Super Admin live collections directly from Firestore server (deduplicated strictly by unique NPSN doc ID)
  const [adminSchoolDocs, setAdminSchoolDocs] = useState<Record<string, SchoolLicenseRecord>>({});
  const [adminSubmissions, setAdminSubmissions] = useState<
    Record<string, PaymentConfirmationSubmission>
  >({});
  const [adminLoading, setAdminLoading] = useState<boolean>(false);
  const [adminLoadError, setAdminLoadError] = useState<string | null>(null);
  const [superAdminPinHash, setSuperAdminPinHash] = useState<string | undefined>(undefined);

  // UI modal states
  const [activationModalOpen, setActivationModalOpen] = useState<boolean>(false);
  const [paywallBlockedFeature, setPaywallBlockedFeature] = useState<string | null>(null);
  const [superAdminModalOpen, setSuperAdminModalOpen] = useState<boolean>(false);

  // Prevents auto-syncing a school that Super Admin just deleted in this session
  const recentlyDeletedNpsnRef = useRef<Set<string>>(new Set());

  const currentNpsnKey = normalizeNpsnKey(school.npsn);

  // Clean up any legacy browser-only license cache so server Firestore is the single source of truth
  useEffect(() => {
    try {
      localStorage.removeItem('erapor_pelita_bangsa_license_v1');
    } catch {
      // Ignore storage access errors
    }
  }, []);

  // Track Firebase Authentication & verify Super Admin authorization against server rules
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setAuthUser(user);
      if (!user) {
        setIsSuperAdminAuthorized(false);
        setAuthReady(true);
        return;
      }

      if (isAuthorizedSuperAdminUser(user)) {
        setIsSuperAdminAuthorized(true);
        setAuthReady(true);
        return;
      }

      // Check optional /admins/{uid} allowlist
      if (CLOUD_FIRESTORE_PAUSED) {
        setIsSuperAdminAuthorized(false);
        setAuthReady(true);
        return;
      }
      try {
        const adminSnap = await getDoc(doc(db, 'admins', user.uid));
        setIsSuperAdminAuthorized(adminSnap.exists() && adminSnap.data()?.role === 'admin');
      } catch {
        setIsSuperAdminAuthorized(false);
      } finally {
        setAuthReady(true);
      }
    });
    return () => unsubscribe();
  }, []);

  // Subscribe live to active school's permanent server license document by unique NPSN ID
  useEffect(() => {
    if (CLOUD_FIRESTORE_PAUSED || DEMO_SEED_NPSNS.has(currentNpsnKey)) {
      setActiveSchoolDoc(null);
      setActiveSchoolLoading(false);
      return;
    }

    setActiveSchoolLoading(true);
    let cancelled = false;
    const ref = doc(db, 'schoolLicenses', currentNpsnKey);

    const applySnap = (data: FirestoreSchoolLicenseDoc | null) => {
      if (cancelled) return;
      if (data) {
        const record: SchoolLicenseRecord = {
          npsn: data.npsn || currentNpsnKey,
          namaSekolah: data.namaSekolah || `Sekolah NPSN ${currentNpsnKey}`,
          status: data.status || 'DEMO',
          registeredAt: data.registeredAt || new Date().toISOString(),
          activatedAt: data.activatedAt,
          expiresAt: data.expiresAt,
          activatedBy: data.activatedBy,
        };
        writeCachedLicense(currentNpsnKey, record);
        setActiveSchoolDoc(record);
      } else {
        writeCachedLicense(currentNpsnKey, null);
        setActiveSchoolDoc(null);
      }
      setActiveSchoolLoading(false);
    };

    // Zero-leak mobile app-switch protection: reuse 15-min session cache so switching to WhatsApp/tab reload uses 0 reads
    const cached = readCachedLicense(currentNpsnKey);
    if (cached !== undefined) {
      setActiveSchoolDoc(cached);
      setActiveSchoolLoading(false);
      return;
    }

    // One-time getDoc per NPSN (NO persistent onSnapshot WebSocket that reconnects on every WhatsApp switch)
    void (async () => {
      try {
        const snap = await getDoc(ref);
        applySnap(snap.exists() ? (snap.data() as FirestoreSchoolLicenseDoc) : null);
      } catch (error) {
        if (!cancelled) setActiveSchoolLoading(false);
        console.error('Failed to fetch school license:', error);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [currentNpsnKey]);

  // Keep existing server school name synchronized when profile name changes (debounced 3s so typing never triggers per-keystroke reads/writes)
  useEffect(() => {
    if (CLOUD_FIRESTORE_PAUSED) return;
    if (!activeSchoolDoc) return;
    if (recentlyDeletedNpsnRef.current.has(currentNpsnKey)) return;
    const trimmedName = (school.namaSekolah || '').trim().slice(0, 200);
    if (!trimmedName || activeSchoolDoc.namaSekolah === trimmedName) return;

    const timer = window.setTimeout(() => {
      const syncName = async () => {
        try {
          const ref = doc(db, 'schoolLicenses', currentNpsnKey);
          const snap = await getDoc(ref);
          if (!snap.exists()) return;
          const existing = snap.data() as FirestoreSchoolLicenseDoc;
          if (existing.namaSekolah === trimmedName) return;
          const payload = buildCleanSchoolPayload({
            npsn: currentNpsnKey,
            namaSekolah: trimmedName,
            status: existing.status,
            registeredAt: existing.registeredAt,
            activatedAt: existing.activatedAt,
            expiresAt: existing.expiresAt,
            activatedBy: existing.activatedBy,
            hasPendingSubmission: existing.hasPendingSubmission,
            updatedAt: new Date().toISOString(),
          });
          await setDoc(ref, payload);
          const updatedRecord: SchoolLicenseRecord = {
            ...activeSchoolDoc,
            namaSekolah: trimmedName,
          };
          writeCachedLicense(currentNpsnKey, updatedRecord);
          setActiveSchoolDoc(updatedRecord);
        } catch (error) {
          console.error('Failed to sync school name to Firestore:', error);
        }
      };
      void syncName();
    }, 3000);

    return () => window.clearTimeout(timer);
  }, [activeSchoolDoc, currentNpsnKey, school.namaSekolah]);

  // Quota-efficient one-time fetch for Super Admin collections (avoids heavy continuous onSnapshot on 650KB proof images)
  const loadSuperAdminCollections = useCallback(async () => {
    if (!isSuperAdminAuthorized) return;
    if (CLOUD_FIRESTORE_PAUSED) {
      setAdminLoading(false);
      setAdminLoadError(
        'Sambungan baca/tulis Firestore sedang di-OFF-kan sementara (Mode Lokal / Draft & CSV). Data sekolah di server tetap 100% utuh dan tidak disentuh.'
      );
      return;
    }
    setAdminLoading(true);
    setAdminLoadError(null);
    try {
      const [licensesSnap, submissionsSnap, configSnap] = await Promise.all([
        getDocs(collection(db, 'schoolLicenses')),
        getDocs(collection(db, 'licenseSubmissions')),
        getDoc(doc(db, 'appConfig', 'superAdmin')).catch(() => null),
      ]);

      const map: Record<string, SchoolLicenseRecord> = {};
      licensesSnap.forEach((docSnap) => {
        const key = normalizeNpsnKey(docSnap.id);
        const data = docSnap.data() as FirestoreSchoolLicenseDoc;
        map[key] = {
          npsn: data.npsn || key,
          namaSekolah: data.namaSekolah || `Sekolah NPSN ${key}`,
          status: data.status || 'DEMO',
          registeredAt: data.registeredAt || new Date().toISOString(),
          activatedAt: data.activatedAt,
          expiresAt: data.expiresAt,
          activatedBy: data.activatedBy,
        };
      });
      setAdminSchoolDocs(map);

      const subMap: Record<string, PaymentConfirmationSubmission> = {};
      submissionsSnap.forEach((docSnap) => {
        const key = normalizeNpsnKey(docSnap.id);
        const data = docSnap.data() as PaymentConfirmationSubmission;
        subMap[key] = {
          npsn: data.npsn || key,
          namaSekolah: data.namaSekolah || '',
          namaPengirimDana: data.namaPengirimDana || '',
          noWaSekolah: data.noWaSekolah || '',
          buktiTransferDataUrl: isSafeRasterImageDataUrl(data.buktiTransferDataUrl)
            ? data.buktiTransferDataUrl
            : undefined,
          submittedAt: data.submittedAt || new Date().toISOString(),
        };
      });
      setAdminSubmissions(subMap);

      if (configSnap && configSnap.exists()) {
        const data = configSnap.data() as { superAdminPinHash?: string };
        setSuperAdminPinHash(data.superAdminPinHash);
      } else {
        setSuperAdminPinHash(undefined);
      }
      setAdminLoadError(null);
    } catch (error) {
      const errMsg = isFirestoreQuotaError(error)
        ? formatCloudErrorMessage(error, 'Gagal memuat daftar sekolah')
        : 'Gagal memuat daftar sekolah dari database server. Data sekolah tetap aman di server — periksa koneksi internet atau izin akun Super Admin lalu klik Muat Ulang.';
      setAdminLoadError(errMsg);
      try {
        handleFirestoreError(error, OperationType.LIST, 'schoolLicenses');
      } catch {
        pushToast(
          'error',
          isFirestoreQuotaError(error)
            ? 'Kuota Harian Database Server Penuh'
            : 'Gagal Memuat Daftar Sekolah',
          errMsg
        );
      }
    } finally {
      setAdminLoading(false);
    }
  }, [isSuperAdminAuthorized, pushToast]);

  useEffect(() => {
    if (!superAdminModalOpen || !isSuperAdminAuthorized) {
      return;
    }
    void loadSuperAdminCollections();
  }, [superAdminModalOpen, isSuperAdminAuthorized, loadSuperAdminCollections]);

  const currentRecord: SchoolLicenseRecord = useMemo(() => {
    if (activeSchoolDoc) {
      return {
        ...activeSchoolDoc,
        lastSubmission: adminSubmissions[currentNpsnKey] ?? activeSchoolDoc.lastSubmission,
      };
    }
    // While Firestore is temporarily paused for local/JSON emergency work, allow full printing & export
    // for any real (non-demo) school restored from JSON backup or registered locally.
    if (CLOUD_FIRESTORE_PAUSED && !DEMO_SEED_NPSNS.has(currentNpsnKey)) {
      const now = new Date();
      const nextYear = new Date(now.getTime() + 365 * 24 * 60 * 60 * 1000);
      return {
        npsn: school.npsn?.trim() || currentNpsnKey,
        namaSekolah: school.namaSekolah || `Sekolah NPSN ${currentNpsnKey}`,
        status: 'ACTIVE',
        registeredAt: now.toISOString(),
        activatedAt: now.toISOString(),
        expiresAt: nextYear.toISOString(),
        activatedBy: 'Mode Lokal Sementara',
      };
    }
    return {
      npsn: school.npsn?.trim() || currentNpsnKey,
      namaSekolah: school.namaSekolah || LICENSE_BRANDING.DEFAULT_DEMO_SCHOOL_NAME,
      status: 'DEMO',
      registeredAt: new Date().toISOString(),
    };
  }, [activeSchoolDoc, adminSubmissions, currentNpsnKey, school.npsn, school.namaSekolah]);

  const effectiveStatus: LicenseStatus = useMemo(
    () => resolveEffectiveLicenseStatus(currentRecord),
    [currentRecord]
  );

  const isActive = effectiveStatus === 'ACTIVE';
  const remainingDays = useMemo(
    () => (isActive ? computeRemainingDays(currentRecord.expiresAt) : 0),
    [isActive, currentRecord.expiresAt]
  );

  const isDefaultDemoSchool =
    DEMO_SEED_NPSNS.has(normalizeNpsnKey(school.npsn)) &&
    (school.namaSekolah || '').trim().toUpperCase() ===
      LICENSE_BRANDING.DEFAULT_DEMO_SCHOOL_NAME;

  const openActivationModal = useCallback((blockedFeatureLabel?: string) => {
    setPaywallBlockedFeature(blockedFeatureLabel ?? null);
    setActivationModalOpen(true);
  }, []);

  const closeActivationModal = useCallback(() => {
    setActivationModalOpen(false);
    setPaywallBlockedFeature(null);
  }, []);

  const openSuperAdminModal = useCallback(() => {
    setActivationModalOpen(false);
    setSuperAdminModalOpen(true);
  }, []);

  const closeSuperAdminModal = useCallback(() => {
    setSuperAdminModalOpen(false);
  }, []);

  const superAdminSignInWithGoogle = useCallback(async (): Promise<{
    ok: boolean;
    message?: string;
  }> => {
    try {
      const user = await signInWithGoogle();
      if (isAuthorizedSuperAdminUser(user)) {
        setIsSuperAdminAuthorized(true);
        pushToast(
          'success',
          'Login Super Admin Berhasil',
          `Terhubung permanen ke database server sebagai ${user.email}.`
        );
        return { ok: true };
      }

      // Check optional /admins/{uid} collection
      try {
        const adminSnap = await getDoc(doc(db, 'admins', user.uid));
        if (adminSnap.exists() && adminSnap.data()?.role === 'admin') {
          setIsSuperAdminAuthorized(true);
          pushToast(
            'success',
            'Login Super Admin Berhasil',
            `Terhubung ke database server sebagai ${user.email}.`
          );
          return { ok: true };
        }
      } catch (err) {
        if (isFirestoreQuotaError(err)) {
          return {
            ok: false,
            message: formatCloudErrorMessage(err, 'Gagal memverifikasi akses Super Admin'),
          };
        }
      }

      setIsSuperAdminAuthorized(false);
      return {
        ok: false,
        message: `Akun Google ${user.email || ''} tidak terdaftar sebagai Super Admin. Gunakan akun Super Admin resmi.`,
      };
    } catch (error) {
      const errCode =
        typeof error === 'object' && error !== null && 'code' in error
          ? String((error as { code?: unknown }).code || '')
          : '';
      const errText = error instanceof Error ? error.message : String(error || '');
      const currentHost = typeof window !== 'undefined' ? window.location.hostname : '';

      let msg = 'Gagal masuk dengan Google. Pastikan pop-up browser diizinkan.';
      if (errCode === 'auth/unauthorized-domain' || errText.includes('unauthorized-domain')) {
        msg = `Domain "${currentHost}" belum didaftarkan di Firebase Authentication. Tambahkan "${currentHost}" pada Firebase Console (project: winter-axon-z7cdj) → Authentication → Settings → Authorized domains.`;
      } else if (errCode === 'auth/popup-closed-by-user' || errText.includes('popup-closed-by-user')) {
        msg = 'Jendela login Google ditutup sebelum selesai.';
      } else if (errCode === 'auth/popup-blocked' || errText.includes('popup-blocked')) {
        msg = 'Pop-up login Google diblokir oleh browser. Izinkan pop-up untuk situs ini lalu coba lagi.';
      } else if (errCode === 'auth/network-request-failed' || errText.includes('network-request-failed')) {
        msg = 'Koneksi internet ke server autentikasi Google terganggu. Periksa jaringan Anda lalu coba lagi.';
      } else if (errCode === 'auth/operation-not-allowed' || errText.includes('operation-not-allowed')) {
        msg = 'Metode login Google belum diaktifkan pada proyek Firebase.';
      } else if (errCode) {
        msg = `Gagal masuk dengan Google (${errCode}). Pastikan pop-up diizinkan dan domain sudah terdaftar di Firebase.`;
      }
      return { ok: false, message: msg };
    }
  }, [pushToast]);

  const superAdminSignOut = useCallback(async (): Promise<void> => {
    try {
      await signOutFirebase();
      setIsSuperAdminAuthorized(false);
      setAdminSchoolDocs({});
      setAdminSubmissions({});
      pushToast('info', 'Sesi Super Admin Google Diakhiri');
    } catch {
      pushToast('error', 'Gagal keluar dari sesi Google');
    }
  }, [pushToast]);

  const requireActiveLicense = useCallback(
    (featureLabel: string): boolean => {
      if (isActive) return true;
      setPaywallBlockedFeature(featureLabel);
      setActivationModalOpen(true);
      pushToast(
        'warning',
        'Fitur Produksi Terkunci (Mode Demo)',
        `Aktifkan Lisensi Resmi Sekolah (${LICENSE_BRANDING.PACKAGE_PRICE_FORMATTED}/Tahun) untuk membuka ${featureLabel}.`
      );
      return false;
    },
    [isActive, pushToast]
  );

  /**
   * Registers a school permanently in Firestore keyed uniquely by normalized NPSN.
   * Never creates duplicate rows and never overwrites an existing ACTIVE/PENDING status.
   */
  const registerSchoolAsDemo = useCallback(async (namaSekolah: string, npsn: string): Promise<void> => {
    const key = normalizeNpsnKey(npsn);
    const cleanName = (namaSekolah || '').trim().slice(0, 200) || `Sekolah NPSN ${key}`;
    recentlyDeletedNpsnRef.current.delete(key);

    const ref = doc(db, 'schoolLicenses', key);
    const now = new Date().toISOString();
    try {
      const snap = await getDoc(ref);
      if (!snap.exists()) {
        const payload = buildCleanSchoolPayload({
          npsn: key,
          namaSekolah: cleanName,
          status: 'DEMO',
          registeredAt: now,
          hasPendingSubmission: false,
          updatedAt: now,
        });
        await setDoc(ref, payload);
      } else {
        const existing = snap.data() as FirestoreSchoolLicenseDoc;
        if (existing.namaSekolah !== cleanName) {
          const payload = buildCleanSchoolPayload({
            npsn: key,
            namaSekolah: cleanName,
            status: existing.status,
            registeredAt: existing.registeredAt,
            activatedAt: existing.activatedAt,
            expiresAt: existing.expiresAt,
            activatedBy: existing.activatedBy,
            hasPendingSubmission: existing.hasPendingSubmission,
            updatedAt: now,
          });
          await setDoc(ref, payload);
        }
      }
    } catch (error) {
      console.error('Failed to register school in Firestore:', error);
    }
  }, []);

  /**
   * Saves DANA payment confirmation proof permanently to Firestore (/licenseSubmissions/{npsn})
   * and updates /schoolLicenses/{npsn} uniquely by NPSN.
   */
  const submitPaymentConfirmation = useCallback(
    async (input: {
      namaSekolah: string;
      npsn: string;
      namaPengirimDana: string;
      noWaSekolah: string;
      buktiTransferDataUrl?: string;
    }): Promise<{ waUrl: string; saved: boolean }> => {
      const key = normalizeNpsnKey(input.npsn);
      recentlyDeletedNpsnRef.current.delete(key);
      const now = new Date().toISOString();
      const cleanSchoolName = input.namaSekolah.trim().slice(0, 200) || `Sekolah NPSN ${key}`;
      const cleanSender = input.namaPengirimDana.trim().slice(0, 150);
      const cleanWa = input.noWaSekolah.trim().slice(0, 30);

      const compressedProof = input.buktiTransferDataUrl
        ? await compressProofImageDataUrl(input.buktiTransferDataUrl)
        : undefined;

      const waUrl = buildWhatsAppConfirmationUrl({
        namaSekolah: cleanSchoolName,
        npsn: key,
        namaPengirimDana: cleanSender,
      });

      try {
        // 1. Write private PII & proof screenshot to /licenseSubmissions/{npsn}
        const submissionPayload: Record<string, string> = {
          npsn: key,
          namaSekolah: cleanSchoolName,
          namaPengirimDana: cleanSender,
          noWaSekolah: cleanWa,
          submittedAt: now,
        };
        if (compressedProof && isSafeRasterImageDataUrl(compressedProof)) {
          submissionPayload.buktiTransferDataUrl = compressedProof;
        }
        await setDoc(doc(db, 'licenseSubmissions', key), submissionPayload);

        // 2. Upsert public-safe license status doc /schoolLicenses/{npsn} uniquely by NPSN
        const licenseRef = doc(db, 'schoolLicenses', key);
        const existingSnap = await getDoc(licenseRef);

        if (existingSnap.exists()) {
          const existing = existingSnap.data() as FirestoreSchoolLicenseDoc;
          const nextStatus: LicenseStatus =
            existing.status === 'ACTIVE' ? 'ACTIVE' : 'PENDING_VERIFICATION';
          const licensePayload = buildCleanSchoolPayload({
            npsn: key,
            namaSekolah: cleanSchoolName,
            status: nextStatus,
            registeredAt: existing.registeredAt,
            activatedAt: existing.activatedAt,
            expiresAt: existing.expiresAt,
            activatedBy: existing.activatedBy,
            hasPendingSubmission: true,
            updatedAt: now,
          });
          await setDoc(licenseRef, licensePayload);
        } else {
          const licensePayload = buildCleanSchoolPayload({
            npsn: key,
            namaSekolah: cleanSchoolName,
            status: 'PENDING_VERIFICATION',
            registeredAt: now,
            hasPendingSubmission: true,
            updatedAt: now,
          });
          await setDoc(licenseRef, licensePayload);
        }

        pushToast(
          'success',
          'Konfirmasi Pembayaran DANA Tersimpan Permanen',
          'Data pengajuan tersimpan di database server & WhatsApp Admin dibuka.'
        );
        return { waUrl, saved: true };
      } catch (error) {
        try {
          handleFirestoreError(error, OperationType.WRITE, `schoolLicenses/${key}`);
        } catch {
          pushToast(
            'error',
            'Gagal Menyimpan Konfirmasi ke Server',
            'Periksa koneksi internet Anda lalu coba kirim ulang konfirmasi.'
          );
        }
        return { waUrl, saved: false };
      }
    },
    [pushToast]
  );

  const checkSuperAdminPin = useCallback(
    async (pinInput: string): Promise<boolean> => {
      return verifySuperAdminPin(pinInput, superAdminPinHash);
    },
    [superAdminPinHash]
  );

  /**
   * Super Admin 1-Click 365-Day Activation / Renewal saved permanently in Firestore by unique NPSN ID.
   */
  const activateSchoolLicense365 = useCallback(
    async (npsn: string, namaSekolah?: string): Promise<boolean> => {
      if (!isSuperAdminAuthorized) {
        pushToast(
          'error',
          'Akses Ditolak',
          'Silakan login akun Google Super Admin terlebih dahulu.'
        );
        return false;
      }

      const key = normalizeNpsnKey(npsn);
      recentlyDeletedNpsnRef.current.delete(key);
      const now = new Date();
      const nowIso = now.toISOString();
      const ref = doc(db, 'schoolLicenses', key);

      try {
        const existingSnap = await getDoc(ref);
        const existing = existingSnap.exists()
          ? (existingSnap.data() as FirestoreSchoolLicenseDoc)
          : undefined;

        const wasAlreadyActive = existing
          ? resolveEffectiveLicenseStatus(existing) === 'ACTIVE'
          : false;
        const resolvedSchoolName = (
          namaSekolah?.trim() ||
          existing?.namaSekolah ||
          `Sekolah NPSN ${key}`
        ).slice(0, 200);

        const currentExpiryMs = existing?.expiresAt
          ? new Date(existing.expiresAt).getTime()
          : 0;
        const baseMs =
          existing?.status === 'ACTIVE' && currentExpiryMs > now.getTime()
            ? currentExpiryMs
            : now.getTime();
        const nextExpiry = new Date(
          baseMs + LICENSE_BRANDING.PACKAGE_DURATION_DAYS * 24 * 60 * 60 * 1000
        ).toISOString();

        const payload = buildCleanSchoolPayload({
          npsn: key,
          namaSekolah: resolvedSchoolName,
          status: 'ACTIVE',
          registeredAt: existing?.registeredAt ?? nowIso,
          activatedAt: nowIso,
          expiresAt: nextExpiry,
          activatedBy: LICENSE_BRANDING.DEVELOPER_NAME,
          hasPendingSubmission: Boolean(existing?.hasPendingSubmission),
          updatedAt: nowIso,
        });

        await setDoc(ref, payload);
        await ensureSchoolCloudAccountFromLicense(key, resolvedSchoolName);

        const activatedRecord: SchoolLicenseRecord = {
          npsn: payload.npsn,
          namaSekolah: payload.namaSekolah,
          status: payload.status,
          registeredAt: payload.registeredAt,
          activatedAt: payload.activatedAt,
          expiresAt: payload.expiresAt,
          activatedBy: payload.activatedBy,
        };
        writeCachedLicense(key, activatedRecord);
        if (key === currentNpsnKey) {
          setActiveSchoolDoc(activatedRecord);
        }
        setAdminSchoolDocs((prev) => ({
          ...prev,
          [key]: activatedRecord,
        }));

        setActivationModalOpen(false);
        setPaywallBlockedFeature(null);

        // Trigger auto-reset of demo simulation data on first-time activation
        onActivateSchool?.({
          npsn: key,
          namaSekolah: resolvedSchoolName,
          wasAlreadyActive,
        });

        pushToast(
          'success',
          wasAlreadyActive
            ? 'Masa Aktif Lisensi Diperpanjang +365 Hari'
            : 'Lisensi Resmi 1 Tahun Diaktifkan (ACTIVE)',
          wasAlreadyActive
            ? `NPSN ${key} tersimpan permanen di server (+365 hari) tanpa mengubah data sekolah.`
            : `NPSN ${key} kini ACTIVE permanen di server. Seluruh data simulasi demo telah dibersihkan.`
        );
        return true;
      } catch (error) {
        try {
          handleFirestoreError(error, OperationType.WRITE, `schoolLicenses/${key}`);
        } catch {
          pushToast(
            'error',
            'Gagal Mengaktifkan Lisensi di Server',
            formatCloudErrorMessage(error, 'Periksa koneksi internet dan izin akun Super Admin')
          );
        }
        return false;
      }
    },
    [isSuperAdminAuthorized, onActivateSchool, pushToast]
  );

  /**
   * Super Admin 1-Click Revoke to DEMO stored permanently in Firestore.
   */
  const revokeSchoolLicenseToDemo = useCallback(
    async (npsn: string): Promise<boolean> => {
      if (!isSuperAdminAuthorized) {
        pushToast('error', 'Akses Ditolak', 'Login Super Admin Google diperlukan.');
        return false;
      }

      const key = normalizeNpsnKey(npsn);
      const nowIso = new Date().toISOString();
      const ref = doc(db, 'schoolLicenses', key);

      try {
        const existingSnap = await getDoc(ref);
        if (!existingSnap.exists()) return false;
        const existing = existingSnap.data() as FirestoreSchoolLicenseDoc;

        const payload = buildCleanSchoolPayload({
          npsn: key,
          namaSekolah: existing.namaSekolah,
          status: 'DEMO',
          registeredAt: existing.registeredAt,
          hasPendingSubmission: Boolean(existing.hasPendingSubmission),
          updatedAt: nowIso,
        });
        await setDoc(ref, payload);
        setAdminSchoolDocs((prev) => ({
          ...prev,
          [key]: {
            npsn: payload.npsn,
            namaSekolah: payload.namaSekolah,
            status: payload.status,
            registeredAt: payload.registeredAt,
          },
        }));

        pushToast(
          'info',
          'Status Lisensi Dikembalikan ke Mode DEMO',
          `Akses cetak dan ekspor produksi untuk NPSN ${key} telah dikunci di server.`
        );
        return true;
      } catch (error) {
        try {
          handleFirestoreError(error, OperationType.UPDATE, `schoolLicenses/${key}`);
        } catch {
          pushToast(
            'error',
            'Gagal Mengubah Status Lisensi',
            formatCloudErrorMessage(error, 'Gagal memperbarui status lisensi')
          );
        }
        return false;
      }
    },
    [isSuperAdminAuthorized, pushToast]
  );

  /**
   * Super Admin Permanent Delete of a school license & its DANA confirmation proof from Firestore.
   */
  const deleteSchoolLicense = useCallback(
    async (npsn: string, namaSekolah?: string): Promise<boolean> => {
      if (!isSuperAdminAuthorized) {
        pushToast('error', 'Akses Ditolak', 'Login Super Admin Google diperlukan.');
        return false;
      }

      const key = normalizeNpsnKey(npsn);
      recentlyDeletedNpsnRef.current.add(key);

      try {
        await deleteDoc(doc(db, 'schoolLicenses', key));
        // Also delete any associated private DANA submission proof and cloud school profile
        await deleteDoc(doc(db, 'licenseSubmissions', key));
        await deleteCloudSchoolProfile(key);

        setAdminSchoolDocs((prev) => {
          const next = { ...prev };
          delete next[key];
          return next;
        });
        setAdminSubmissions((prev) => {
          const next = { ...prev };
          delete next[key];
          return next;
        });
        if (key === currentNpsnKey) {
          setActiveSchoolDoc(null);
        }

        pushToast(
          'success',
          'Data Sekolah Dihapus Permanen',
          `${namaSekolah ? `${namaSekolah} (` : ''}NPSN ${key}${namaSekolah ? ')' : ''} telah dihapus dari database server.`
        );
        return true;
      } catch (error) {
        recentlyDeletedNpsnRef.current.delete(key);
        try {
          handleFirestoreError(error, OperationType.DELETE, `schoolLicenses/${key}`);
        } catch {
          pushToast(
            'error',
            'Gagal Menghapus Data Sekolah',
            'Pastikan akun Google Super Admin aktif dan koneksi internet stabil.'
          );
        }
        return false;
      }
    },
    [isSuperAdminAuthorized, currentNpsnKey, pushToast]
  );

  const updateSuperAdminPin = useCallback(
    async (newPin: string): Promise<boolean> => {
      if (!isSuperAdminAuthorized) {
        pushToast('error', 'Akses Ditolak', 'Login Super Admin Google diperlukan.');
        return false;
      }
      if (newPin.trim().length < 6) {
        pushToast('warning', 'PIN Super Admin minimal 6 karakter');
        return false;
      }
      try {
        const nextHash = await hashSuperAdminPin(newPin);
        await setDoc(doc(db, 'appConfig', 'superAdmin'), {
          superAdminPinHash: nextHash,
          updatedAt: new Date().toISOString(),
        });
        setSuperAdminPinHash(nextHash);
        pushToast(
          'success',
          'PIN Super Admin berhasil disimpan permanen di server (SHA-256)'
        );
        return true;
      } catch (error) {
        try {
          handleFirestoreError(error, OperationType.WRITE, 'appConfig/superAdmin');
        } catch {
          pushToast('error', 'Gagal menyimpan PIN Super Admin ke server');
        }
        return false;
      }
    },
    [isSuperAdminAuthorized, pushToast]
  );

  // Deduplicated strictly by unique normalized NPSN key
  const allSchoolRecords = useMemo(() => {
    const mergedByNpsn = new Map<string, SchoolLicenseRecord>();

    Object.entries(adminSchoolDocs).forEach(([rawKey, rec]) => {
      const key = normalizeNpsnKey(rawKey);
      mergedByNpsn.set(key, {
        ...rec,
        npsn: key,
        lastSubmission: adminSubmissions[key],
      });
    });

    // Include any orphan submission record if license doc was missing
    Object.entries(adminSubmissions).forEach(([rawKey, sub]) => {
      const key = normalizeNpsnKey(rawKey);
      if (!mergedByNpsn.has(key)) {
        mergedByNpsn.set(key, {
          npsn: key,
          namaSekolah: sub.namaSekolah || `Sekolah NPSN ${key}`,
          status: 'PENDING_VERIFICATION',
          registeredAt: sub.submittedAt,
          lastSubmission: sub,
        });
      }
    });

    return Array.from(mergedByNpsn.values())
      .map((rec) => ({
        ...rec,
        effectiveStatus: resolveEffectiveLicenseStatus(rec),
        remainingDays: computeRemainingDays(rec.expiresAt),
      }))
      .sort((a, b) => {
        const priority = (s: LicenseStatus) =>
          s === 'PENDING_VERIFICATION' ? 0 : s === 'ACTIVE' ? 1 : s === 'EXPIRED' ? 2 : 3;
        const diff = priority(a.effectiveStatus) - priority(b.effectiveStatus);
        if (diff !== 0) return diff;
        return a.namaSekolah.localeCompare(b.namaSekolah, 'id');
      });
  }, [adminSchoolDocs, adminSubmissions]);

  return {
    authUser,
    authReady,
    isSuperAdminAuthorized,
    activeSchoolLoading,
    adminLoading,
    adminLoadError,
    refreshSuperAdminData: loadSuperAdminCollections,
    currentRecord,
    effectiveStatus,
    isActive,
    remainingDays,
    isDefaultDemoSchool,
    allSchoolRecords,
    activationModalOpen,
    paywallBlockedFeature,
    superAdminModalOpen,
    openActivationModal,
    closeActivationModal,
    openSuperAdminModal,
    closeSuperAdminModal,
    superAdminSignInWithGoogle,
    superAdminSignOut,
    requireActiveLicense,
    registerSchoolAsDemo,
    submitPaymentConfirmation,
    checkSuperAdminPin,
    activateSchoolLicense365,
    revokeSchoolLicenseToDemo,
    deleteSchoolLicense,
    updateSuperAdminPin,
  };
}

export type LicenseManager = ReturnType<typeof useLicenseManager>;
