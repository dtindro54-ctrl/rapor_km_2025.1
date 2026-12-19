import React, { useMemo, useState } from 'react';
import {
  ShieldCheck,
  BookOpenCheck,
  Users,
  RotateCcw,
  GraduationCap,
  Sun,
  Moon,
  Lock,
  KeyRound,
  Wifi,
  WifiOff,
  Building2,
  LogIn,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  ArrowLeft,
  Info,
  Upload,
} from 'lucide-react';
import {
  ERaporStore,
  getUserAuthorizedRoles,
  ROLE_TAB_LABELS,
} from '../store/useERaporStore';
import { LicenseManager } from '../hooks/useLicenseManager';
import { Jenjang, UserRole } from '../types/erapor';
import { PWAInstallButton } from './common/PWAInstallButton';
import { LICENSE_BRANDING } from '../utils/licenseConfig';
import { CLOUD_FIRESTORE_PAUSED, DEMO_SEED_NPSNS } from '../services/cloudSchoolService';
import { normalizeNpsnKey } from '../utils/licenseConfig';

interface LoginScreenProps {
  store: ERaporStore;
  license: LicenseManager;
  isDark: boolean;
  onToggleTheme: () => void;
}

const ROLE_TABS: {
  role: UserRole;
  label: string;
  helper: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    role: 'ADMIN',
    label: 'Admin',
    helper: 'Operator sekolah: identitas kop, manajemen akun GTK & penugasan, master CP/TP, dan kunci nilai.',
    icon: ShieldCheck,
  },
  {
    role: 'GURU',
    label: 'Guru Mapel',
    helper: 'Ruang input nilai sumatif TP multi-mapel, pembina ekstrakurikuler/Pramuka, & scan QR absensi.',
    icon: BookOpenCheck,
  },
  {
    role: 'WALI_KELAS',
    label: 'Wali Kelas',
    helper: 'Monitoring kelengkapan nilai kelas binaan, P5, absensi & kenaikan, leger, SKL, & cetak rapor resmi.',
    icon: Users,
  },
];

export function LoginScreen({ store, license, isDark, onToggleTheme }: LoginScreenProps) {
  const {
    state,
    loginSingleDoor,
    registerSchoolAndAdmin,
    restoreBackupAndEnterOffline,
    resetDemoData,
    onlineStatus,
  } = store;

  const [viewMode, setViewMode] = useState<'login' | 'register'>('login');
  const [selectedRoleTab, setSelectedRoleTab] = useState<UserRole>('ADMIN');

  // Login Form State (clean empty default so users log directly into their own cloud school)
  const [identifier, setIdentifier] = useState<string>('');
  const [passwordInput, setPasswordInput] = useState<string>('');
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [loginError, setLoginError] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [confirmReset, setConfirmReset] = useState<boolean>(false);
  const [showDemoAccounts, setShowDemoAccounts] = useState<boolean>(false);
  const [showPasteJson, setShowPasteJson] = useState<boolean>(false);
  const [pastedJsonText, setPastedJsonText] = useState<string>('');
  const [showJsonUpdater, setShowJsonUpdater] = useState<boolean>(false);

  // Registration Form State — Daftar Sekolah Baru
  const [regJenjang, setRegJenjang] = useState<Jenjang>('SMA');
  const [regSchoolName, setRegSchoolName] = useState<string>('');
  const [regNpsn, setRegNpsn] = useState<string>('');
  const [regKota, setRegKota] = useState<string>('');
  const [regAdminName, setRegAdminName] = useState<string>('');
  const [regAdminNip, setRegAdminNip] = useState<string>('');
  const [regAdminUsername, setRegAdminUsername] = useState<string>('');
  const [regAdminPersonalPin, setRegAdminPersonalPin] = useState<string>('');
  const [regLockPin, setRegLockPin] = useState<string>('');
  const [regError, setRegError] = useState<string>('');

  const isSchoolLocked = Boolean(state.security?.schoolLockEnabled);
  const hideDemoElements = isSchoolLocked || license.isActive;
  const activeTabMeta =
    ROLE_TABS.find((t) => t.role === selectedRoleTab) ?? ROLE_TABS[0];

  const matchedAccount = useMemo(() => {
    const q = identifier.trim().toLowerCase();
    if (!q) return null;
    const cleanQ = q.replace(/\s+/g, '');
    return (
      state.users.find((u) => {
        const uname = u.username.trim().toLowerCase();
        const email = (u.email ?? '').trim().toLowerCase();
        const nip = (u.nip ?? '').trim().toLowerCase().replace(/\s+/g, '');
        return (
          uname === q ||
          uname === cleanQ ||
          (email && email === q) ||
          (nip && nip !== '-' && nip === cleanQ) ||
          u.nama.trim().toLowerCase() === q
        );
      }) ?? null
    );
  }, [identifier, state.users]);

  const isDemoPlaceholderSchool = DEMO_SEED_NPSNS.has(normalizeNpsnKey(state.school.npsn));
  const matchedRoles = useMemo(
    () => (matchedAccount ? getUserAuthorizedRoles(matchedAccount, state) : []),
    [matchedAccount, state]
  );
  const matchedAuthorizedForTab =
    matchedAccount !== null && matchedRoles.includes(selectedRoleTab);
  // Allow entering PIN freely for any cloud account (not only locally cached users)
  const matchedNeedsPin = Boolean(matchedAccount?.pinHash) || isSchoolLocked;

  const accountsForActiveTab = useMemo(
    () =>
      state.users.filter((u) =>
        getUserAuthorizedRoles(u, state).includes(selectedRoleTab)
      ),
    [state, selectedRoleTab]
  );

  const handleSelectRoleTab = (role: UserRole) => {
    setSelectedRoleTab(role);
    setViewMode('login');
    setLoginError('');
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');

    if (!identifier.trim()) {
      setLoginError('Masukkan Username, NIP, atau Email akun Anda.');
      return;
    }

    setSubmitting(true);
    const result = await loginSingleDoor(identifier, passwordInput, selectedRoleTab);
    setSubmitting(false);

    if (!result.ok) {
      setLoginError(result.error ?? 'Gagal masuk. Periksa kembali kredensial Anda.');
      if (
        result.error?.toLowerCase().includes('pin') ||
        result.error?.toLowerCase().includes('password')
      ) {
        setPasswordInput('');
      }
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegError('');
    setSubmitting(true);

    const res = await registerSchoolAndAdmin({
      jenjang: regJenjang,
      namaSekolah: regSchoolName,
      npsn: regNpsn,
      kotaKabupaten: regKota,
      namaAdmin: regAdminName,
      nipAdmin: regAdminNip,
      adminUsername: regAdminUsername,
      adminPersonalPin: regAdminPersonalPin,
      adminPin: regLockPin,
    });

    if (!res.ok) {
      setSubmitting(false);
      setRegError(res.error ?? 'Pendaftaran sekolah gagal.');
      return;
    }
    // registerSchoolAndAdmin already persisted profile, workspace, and schoolLicenses/{npsn} atomically before setting currentUserId
  };

  const handleRestoreOfflineJsonFile = (file: File | null) => {
    if (!file) return;
    setLoginError('');
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      void (async () => {
        setSubmitting(true);
        const res = await restoreBackupAndEnterOffline(text);
        setSubmitting(false);
        if (!res.ok && res.error) {
          setLoginError(res.error);
        }
      })();
    };
    reader.readAsText(file);
  };

  return (
    <div className="min-h-screen bg-[#f4f6f9] dark:bg-[#0f172a] text-slate-900 dark:text-slate-100 flex flex-col transition-colors">
      {/* Official Kemendikdasmen Blue Top Navbar */}
      <header className="bg-[#0b5ed7] dark:bg-[#0f172a] border-b border-[#084298] dark:border-slate-800 text-white px-4 lg:px-8 h-14 flex items-center justify-between gap-4 transition-colors">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded bg-white/15 border border-white/25 flex items-center justify-center text-white shrink-0">
            <GraduationCap className="w-4 h-4" />
          </div>
          <div className="min-w-0 leading-tight">
            <p className="text-sm font-bold tracking-tight text-white truncate">
              e-Rapor Kurikulum Merdeka 2025.1
            </p>
            <p className="hidden sm:block text-[11px] text-blue-100/90 dark:text-slate-400 truncate">
              Standar Kemendikdasmen · PAUD / SD / SMP / SMA / SMK
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <div
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded border whitespace-nowrap ${
              onlineStatus.isOnline
                ? 'text-white bg-white/15 border-white/25 dark:text-emerald-300 dark:bg-emerald-950/60 dark:border-emerald-800'
                : 'text-amber-100 bg-amber-500/30 border-amber-300/50 dark:text-amber-300 dark:bg-amber-950/60 dark:border-amber-700'
            }`}
            title={
              onlineStatus.isOnline
                ? 'Perangkat Online — Siap sinkronisasi'
                : 'Perangkat Offline — Aplikasi tetap dapat dibuka & digunakan'
            }
          >
            {onlineStatus.isOnline ? (
              <Wifi className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <WifiOff className="w-3.5 h-3.5 shrink-0" />
            )}
            <span className="hidden sm:inline">{onlineStatus.isOnline ? 'Online' : 'Offline'}</span>
          </div>

          <PWAInstallButton compact onBlueHeader />

          <button
            type="button"
            onClick={() => {
              setViewMode('register');
              setRegError('');
            }}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              viewMode === 'register'
                ? 'bg-white text-[#084298] border-white dark:bg-blue-950 dark:text-blue-200 dark:border-blue-700'
                : 'bg-white/10 hover:bg-white/20 text-white border-white/25 dark:bg-slate-800 dark:hover:bg-slate-700 dark:border-slate-700'
            }`}
          >
            <Building2 className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Daftar Sekolah Baru</span>
          </button>

          {!license.isActive && (
            <button
              type="button"
              onClick={() => license.openActivationModal()}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-[#084298] bg-white hover:bg-blue-50 dark:text-white dark:bg-[#0b5ed7] dark:hover:bg-[#084298] rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Aktivasi Lisensi</span>
            </button>
          )}

          {!hideDemoElements &&
            (!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-white/90 hover:text-white px-2.5 py-1.5 rounded border border-white/20 bg-white/10 hover:bg-white/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span className="hidden lg:inline">Reset Demo</span>
              </button>
            ) : (
              <div className="flex items-center gap-1.5 text-xs bg-amber-50 dark:bg-amber-950/90 border border-amber-300 dark:border-amber-700 rounded px-2 py-1">
                <span className="text-amber-900 dark:text-amber-200 font-medium whitespace-nowrap">
                  Reset?
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setConfirmReset(false);
                    resetDemoData();
                    setSelectedRoleTab('ADMIN');
                    setIdentifier('');
                    setPasswordInput('');
                    setLoginError('');
                  }}
                  className="px-2 py-0.5 text-[11px] font-semibold text-white bg-red-600 hover:bg-red-700 rounded cursor-pointer"
                >
                  Ya
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="px-2 py-0.5 text-[11px] font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 rounded cursor-pointer"
                >
                  Batal
                </button>
              </div>
            ))}

          <button
            type="button"
            onClick={onToggleTheme}
            className="inline-flex items-center justify-center w-8 h-8 text-white bg-white/10 hover:bg-white/20 dark:bg-slate-800 dark:hover:bg-slate-700 border border-white/20 dark:border-slate-700 rounded transition-colors shrink-0 cursor-pointer"
            title={isDark ? 'Beralih ke Mode Terang' : 'Beralih ke Mode Gelap (Nyaman Mata)'}
            aria-label={isDark ? 'Beralih ke Mode Terang' : 'Beralih ke Mode Gelap'}
          >
            {isDark ? (
              <Sun className="w-3.5 h-3.5 text-amber-300" />
            ) : (
              <Moon className="w-3.5 h-3.5 text-white" />
            )}
          </button>
        </div>
      </header>

      {/* Kemendikdasmen Institutional Portal Workspace */}
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-6 lg:py-12 grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left (Desktop) / Second (Mobile): Informasi Satuan Pendidikan & Panduan Masuk */}
        <section className="order-2 lg:order-1 lg:col-span-5 flex flex-col">
          <div className="flex-1 bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 border-t-4 border-t-[#0b5ed7] rounded-md overflow-hidden flex flex-col">
            {/* School / Portal Identity Block */}
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/40 flex items-center gap-3.5">
              {!isDemoPlaceholderSchool && state.school.logoKiri ? (
                <div className="w-12 h-12 rounded bg-white border border-slate-200 p-1 flex items-center justify-center shrink-0">
                  <img
                    src={state.school.logoKiri}
                    alt="Logo Pemerintah Daerah"
                    className="w-full h-full object-contain"
                  />
                </div>
              ) : (
                <div className="w-12 h-12 rounded bg-[#e7f1ff] dark:bg-blue-950/70 text-[#0b5ed7] dark:text-blue-400 border border-blue-200/70 dark:border-blue-800/60 flex items-center justify-center shrink-0">
                  <Building2 className="w-6 h-6" />
                </div>
              )}
              <div className="min-w-0">
                {isDemoPlaceholderSchool ? (
                  <>
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-[#0b5ed7] dark:text-blue-400 truncate">
                      Portal Autentikasi Cloud-First
                    </p>
                    <h1 className="text-base font-bold text-slate-900 dark:text-slate-100 leading-snug truncate">
                      e-Rapor Satuan Pendidikan
                    </h1>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Masuk dengan akun sekolah (mis. admin_NPSN) dari perangkat mana pun.
                    </p>
                  </>
                ) : (
                  <>
                    <p className="text-[11px] font-medium text-[#0b5ed7] dark:text-blue-400 truncate">
                      {state.school.dinasPendidikan} · {state.school.kotaKabupaten}
                    </p>
                    <h1 className="text-base font-bold text-slate-900 dark:text-slate-100 leading-snug truncate">
                      {state.school.namaSekolah}
                    </h1>
                    <p className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      Jenjang {state.school.jenjang} · NPSN {state.school.npsn}
                    </p>
                  </>
                )}
              </div>
            </div>

            {/* Institutional Specification Table (Classic Kemendikdasmen Look) */}
            <div className="p-5 space-y-4 flex-1 flex flex-col">
              <div className="border border-slate-200 dark:border-slate-700 rounded overflow-hidden text-xs">
                <div className="grid grid-cols-12 border-b border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/40">
                  <span className="col-span-5 px-3 py-2 text-slate-500 dark:text-slate-400 font-medium">
                    Versi Aplikasi
                  </span>
                  <span className="col-span-7 px-3 py-2 font-mono font-semibold text-slate-800 dark:text-slate-200">
                    e-Rapor KM 2025.1
                  </span>
                </div>
                <div className="grid grid-cols-12 border-b border-slate-200 dark:border-slate-700">
                  <span className="col-span-5 px-3 py-2 text-slate-500 dark:text-slate-400 font-medium">
                    Tahun Pelajaran
                  </span>
                  <span className="col-span-7 px-3 py-2 font-mono tabular-nums font-medium text-slate-800 dark:text-slate-200">
                    {state.school.tahunAjaran} · {state.school.semester}
                  </span>
                </div>
                <div className="grid grid-cols-12">
                  <span className="col-span-5 px-3 py-2 text-slate-500 dark:text-slate-400 font-medium">
                    Jenjang Layanan
                  </span>
                  <span className="col-span-7 px-3 py-2 font-medium text-slate-800 dark:text-slate-200">
                    PAUD · SD · SMP · SMA · SMK
                  </span>
                </div>
              </div>

              {/* Role Guidance */}
              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200">
                  <Info className="w-3.5 h-3.5 text-[#0b5ed7] dark:text-blue-400 shrink-0" />
                  <h2>Satu Akun GTK untuk Multi-Penugasan</h2>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  Pilih tab peran <strong>Admin</strong>, <strong>Guru Mapel</strong>, atau{' '}
                  <strong>Wali Kelas</strong> pada panel masuk, lalu masukkan Username/NIP dan
                  Password/PIN Anda. GTK dengan tugas ganda dapat masuk memakai akun yang sama.
                </p>
              </div>

              {/* Security / Cloud-First / Account Picker Section */}
              {hideDemoElements ? (
                <div className="mt-auto p-3.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50 space-y-1">
                  <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400">
                    <Lock className="w-4 h-4 shrink-0" />
                    <span className="text-xs font-semibold">
                      {license.isActive
                        ? 'Portal Resmi Satuan Pendidikan Aktif'
                        : 'Mode Keamanan Sekolah Aktif'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    Gunakan Username/NIP dan Password/PIN resmi yang didaftarkan oleh Admin / Operator Sekolah untuk masuk sesuai peran Anda.
                  </p>
                </div>
              ) : isDemoPlaceholderSchool ? (
                <div className="mt-auto space-y-3">
                  {!CLOUD_FIRESTORE_PAUSED && (
                    <div className="p-3.5 rounded border border-blue-200/80 dark:border-blue-900 bg-[#e7f1ff]/60 dark:bg-blue-950/30 space-y-1">
                      <div className="flex items-center gap-2 text-[#084298] dark:text-blue-300">
                        <ShieldCheck className="w-4 h-4 shrink-0" />
                        <span className="text-xs font-semibold">
                          Autentikasi Server Permanen (Lintas Perangkat)
                        </span>
                      </div>
                      <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                        Masukkan Username (mis. <span className="font-mono font-semibold">admin_NPSN</span>), NIP, atau Email serta Password/PIN sekolah Anda untuk memuat profil &amp; lisensi langsung dari server.
                      </p>
                    </div>
                  )}

                  <div>
                    <button
                      type="button"
                      onClick={() => setShowDemoAccounts((v) => !v)}
                      className="text-xs font-medium text-[#0b5ed7] dark:text-blue-400 hover:underline cursor-pointer"
                    >
                      {showDemoAccounts
                        ? 'Sembunyikan Akun Uji Coba Demo'
                        : 'Ingin mencoba simulasi terlebih dahulu? Tampilkan Akun Uji Coba Demo'}
                    </button>
                  </div>

                  {showDemoAccounts && (
                    <div className="border border-slate-200 dark:border-slate-700 rounded divide-y divide-slate-200 dark:divide-slate-700 max-h-48 overflow-y-auto">
                      {accountsForActiveTab.map((u) => {
                        const roles = getUserAuthorizedRoles(u, state);
                        const isPicked =
                          identifier.trim().toLowerCase() === u.username.toLowerCase();
                        return (
                          <button
                            key={u.id}
                            type="button"
                            onClick={() => {
                              setViewMode('login');
                              setIdentifier(u.username);
                              setPasswordInput('');
                              setLoginError('');
                            }}
                            className={`w-full text-left px-3 py-2 flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                              isPicked
                                ? 'bg-[#e7f1ff] dark:bg-blue-950/60'
                                : 'bg-white dark:bg-[#1e293b] hover:bg-slate-50 dark:hover:bg-slate-800/60'
                            }`}
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                                {u.nama}
                              </p>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                {roles.map((r) => ROLE_TAB_LABELS[r]).join(' + ')} · {u.jabatan}
                              </p>
                            </div>
                            <span className="text-xs font-mono font-semibold text-[#0b5ed7] dark:text-blue-400 shrink-0">
                              {u.username}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              ) : (
                <div className="mt-auto">
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                      Akun {ROLE_TAB_LABELS[selectedRoleTab]} ({accountsForActiveTab.length})
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      Klik untuk isi Username
                    </span>
                  </div>
                  <div className="border border-slate-200 dark:border-slate-700 rounded divide-y divide-slate-200 dark:divide-slate-700 max-h-48 overflow-y-auto">
                    {accountsForActiveTab.map((u) => {
                      const roles = getUserAuthorizedRoles(u, state);
                      const isPicked =
                        identifier.trim().toLowerCase() === u.username.toLowerCase();
                      return (
                        <button
                          key={u.id}
                          type="button"
                          onClick={() => {
                            setViewMode('login');
                            setIdentifier(u.username);
                            setPasswordInput('');
                            setLoginError('');
                          }}
                          className={`w-full text-left px-3 py-2 flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                            isPicked
                              ? 'bg-[#e7f1ff] dark:bg-blue-950/60'
                              : 'bg-white dark:bg-[#1e293b] hover:bg-slate-50 dark:hover:bg-slate-800/60'
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                              {u.nama}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                              {roles.map((r) => ROLE_TAB_LABELS[r]).join(' + ')} · {u.jabatan}
                            </p>
                          </div>
                          <span className="text-xs font-mono font-semibold text-[#0b5ed7] dark:text-blue-400 shrink-0">
                            {u.username}
                          </span>
                        </button>
                      );
                    })}
                    {accountsForActiveTab.length === 0 && (
                      <p className="px-4 py-5 text-xs text-slate-500 dark:text-slate-400 text-center">
                        Belum ada akun yang ditugaskan sebagai {ROLE_TAB_LABELS[selectedRoleTab]}.
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Right (Desktop) / First (Mobile): Primary Kemendikdasmen Login / Register Card */}
        <section className="order-1 lg:order-2 lg:col-span-7 bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-md overflow-hidden flex flex-col">
          {/* Official Kemendikdasmen Blue Card Header */}
          <div className="bg-[#084298] dark:bg-slate-900 text-white px-6 py-4 flex items-center justify-between gap-3 border-b border-[#06357a] dark:border-slate-800">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
                <GraduationCap className="w-5 h-5 text-white" />
              </div>
              <div className="min-w-0">
                <h2 className="text-sm font-bold tracking-tight text-white truncate">
                  {viewMode === 'login'
                    ? 'Login Aplikasi e-Rapor Kemendikdasmen'
                    : 'Pendaftaran Satuan Pendidikan Baru'}
                </h2>
                <p className="text-[11px] text-blue-100/90 dark:text-slate-400 truncate">
                  {viewMode === 'login'
                    ? 'Silakan pilih peran dan masukkan kredensial akun Anda'
                    : 'Data kelas, fase, dan mata pelajaran otomatis disesuaikan dengan jenjang'}
                </p>
              </div>
            </div>

            {viewMode === 'register' && (
              <button
                type="button"
                onClick={() => {
                  setViewMode('login');
                  setRegError('');
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-white bg-white/15 hover:bg-white/25 border border-white/25 rounded whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Kembali Login
              </button>
            )}
          </div>

          {viewMode === 'login' ? (
            <div className="flex-1 flex flex-col">
              {/* 3 Role Tabs (Admin / Guru Mapel / Wali Kelas) */}
              <div
                role="tablist"
                aria-label="Pilih Peran Masuk"
                className="grid grid-cols-3 border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60"
              >
                {ROLE_TABS.map((tab) => {
                  const Icon = tab.icon;
                  const active = selectedRoleTab === tab.role;
                  return (
                    <button
                      key={tab.role}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => handleSelectRoleTab(tab.role)}
                      className={`flex items-center justify-center gap-1.5 py-3 px-2 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                        active
                          ? 'bg-white dark:bg-[#1e293b] text-[#0b5ed7] dark:text-blue-400 border-[#0b5ed7] dark:border-blue-400'
                          : 'text-slate-600 dark:text-slate-400 border-transparent hover:text-slate-900 dark:hover:text-slate-200'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Login Form */}
              <form onSubmit={handleLoginSubmit} className="p-5 sm:p-6 space-y-4 sm:space-y-5 flex-1 flex flex-col">
                {CLOUD_FIRESTORE_PAUSED && (
                  <div className="p-3.5 rounded border border-emerald-300 dark:border-emerald-700 bg-emerald-50/90 dark:bg-emerald-950/40 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-300 min-w-0">
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        <span className="text-xs font-bold leading-snug">
                          {isDemoPlaceholderSchool
                            ? 'Mode Lokal Aktif (Firestore Di-OFF-kan Sementara)'
                            : `${state.school.namaSekolah} (NPSN ${state.school.npsn}) tersimpan permanen di perangkat ini`}
                        </span>
                      </div>
                      {!isDemoPlaceholderSchool && (
                        <button
                          type="button"
                          onClick={() => setShowJsonUpdater((v) => !v)}
                          className="text-[11px] font-semibold text-emerald-800 dark:text-emerald-300 underline whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          {showJsonUpdater ? 'Tutup' : 'Perbarui JSON'}
                        </button>
                      )}
                    </div>

                    {isDemoPlaceholderSchool ? (
                      <p className="text-xs text-emerald-900/90 dark:text-emerald-200/90 leading-relaxed">
                        Cukup unggah <strong>1 kali saja</strong> file Backup JSON sekolah dari Admin di bawah ini (tersimpan permanen di perangkat meski logout/refresh), lalu login memakai Username &amp; Password/PIN masing-masing.
                      </p>
                    ) : (
                      <p className="text-xs text-emerald-900/90 dark:text-emerald-200/90 leading-relaxed">
                        <strong>{state.students.length} siswa</strong> ·{' '}
                        <strong>{state.users.length} akun GTK</strong> ·{' '}
                        <strong>{state.grades.length} data nilai</strong> siap pakai. Tidak perlu unggah JSON lagi — langsung pilih peran dan login di bawah.
                      </p>
                    )}

                    {(isDemoPlaceholderSchool || showJsonUpdater) && (
                      <>
                        <label className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded cursor-pointer transition-colors">
                          <Upload className="w-3.5 h-3.5" />
                          {isDemoPlaceholderSchool
                            ? 'Muat Data Sekolah (Backup JSON — 1 Kali Saja)'
                            : 'Ganti / Perbarui Data Sekolah (Backup JSON)'}
                          <input
                            type="file"
                            className="hidden"
                            onChange={(e) => {
                              handleRestoreOfflineJsonFile(e.target.files?.[0] ?? null);
                              e.target.value = '';
                              setShowJsonUpdater(false);
                            }}
                          />
                        </label>
                        <div className="pt-1">
                          <button
                            type="button"
                            onClick={() => setShowPasteJson((v) => !v)}
                            className="text-[11px] font-semibold text-emerald-800 dark:text-emerald-300 underline cursor-pointer"
                          >
                            {showPasteJson
                              ? 'Tutup kotak tempel teks JSON'
                              : 'File .json tidak bisa dipilih di HP / dibuka di WPS? Klik di sini untuk tempel teks JSON'}
                          </button>
                          {showPasteJson && (
                            <div className="mt-2 space-y-2">
                              <textarea
                                rows={4}
                                value={pastedJsonText}
                                onChange={(e) => setPastedJsonText(e.target.value)}
                                placeholder='Buka file Backup di WPS/HP → Pilih Semua → Salin → Tempel di sini (diawali tanda "{")...'
                                className="w-full p-2 text-xs font-mono bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-emerald-300 dark:border-emerald-700 rounded focus:outline-none focus:border-emerald-600"
                              />
                              <button
                                type="button"
                                disabled={submitting || !pastedJsonText.trim()}
                                onClick={() => {
                                  setLoginError('');
                                  void (async () => {
                                    setSubmitting(true);
                                    const res = await restoreBackupAndEnterOffline(pastedJsonText);
                                    setSubmitting(false);
                                    if (res.ok) {
                                      setPastedJsonText('');
                                      setShowPasteJson(false);
                                      setShowJsonUpdater(false);
                                    } else if (res.error) {
                                      setLoginError(res.error);
                                    }
                                  })();
                                }}
                                className="w-full py-2 px-3 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 rounded cursor-pointer"
                              >
                                Muat Data dari Teks JSON
                              </button>
                            </div>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                )}

                <div className="pb-3 border-b border-slate-100 dark:border-slate-800">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    Ruang Kerja {activeTabMeta.label}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                    {activeTabMeta.helper}
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="login-identifier"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                  >
                    Username / NIP / Email
                  </label>
                  <input
                    id="login-identifier"
                    type="text"
                    list="registered-usernames"
                    autoComplete="username"
                    required
                    value={identifier}
                    onChange={(e) => {
                      setIdentifier(e.target.value);
                      setLoginError('');
                    }}
                    placeholder="Contoh: admin_59956259 / NIP / Email..."
                    className="w-full px-3.5 py-2.5 text-sm font-mono bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-600 rounded focus:outline-none focus:ring-2 focus:ring-[#0b5ed7]/25 focus:border-[#0b5ed7]"
                  />
                  {!hideDemoElements && !isDemoPlaceholderSchool && (
                    <datalist id="registered-usernames">
                      {state.users.map((u) => (
                        <option key={u.id} value={u.username}>
                          {u.nama} — {u.jabatan}
                        </option>
                      ))}
                    </datalist>
                  )}

                  {matchedAccount && (
                    <p
                      className={`mt-1.5 flex items-center gap-1.5 text-[11px] ${
                        matchedAuthorizedForTab
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-amber-700 dark:text-amber-400'
                      }`}
                    >
                      {matchedAuthorizedForTab ? (
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      ) : (
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      )}
                      <span className="truncate">
                        {matchedAuthorizedForTab
                          ? `${matchedAccount.nama} · Terverifikasi tugas ${activeTabMeta.label}`
                          : `${matchedAccount.nama} · Tugas terdaftar: ${matchedRoles
                              .map((r) => ROLE_TAB_LABELS[r])
                              .join(', ') || 'Belum ada penugasan'}`}
                      </span>
                    </p>
                  )}
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label
                      htmlFor="login-password"
                      className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                    >
                      Password / PIN
                    </label>
                    <span className="text-[11px] text-slate-400 dark:text-slate-500">
                      {matchedNeedsPin ? 'Wajib diisi' : 'Masukkan PIN jika terdaftar'}
                    </span>
                  </div>
                  <div className="relative">
                    <input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      required={matchedNeedsPin}
                      value={passwordInput}
                      onChange={(e) => {
                        setPasswordInput(e.target.value);
                        setLoginError('');
                      }}
                      placeholder="Masukkan Password / PIN akun..."
                      className="w-full px-3.5 py-2.5 pr-10 text-sm font-mono bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-600 rounded focus:outline-none focus:ring-2 focus:ring-[#0b5ed7]/25 focus:border-[#0b5ed7]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                      aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {loginError && (
                  <div className="p-3 rounded bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-700 text-xs font-medium text-amber-900 dark:text-amber-200 flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700 dark:text-amber-400" />
                    <span>{loginError}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-[#0b5ed7] hover:bg-[#084298] disabled:opacity-60 text-white text-sm font-semibold rounded transition-colors cursor-pointer"
                >
                  <LogIn className="w-4 h-4" />
                  {submitting
                    ? CLOUD_FIRESTORE_PAUSED
                      ? 'Membuka Ruang Kerja Lokal...'
                      : 'Memverifikasi Akun ke Server...'
                    : `Masuk sebagai ${activeTabMeta.label}`}
                </button>

                <div className="mt-auto pt-4 border-t border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2 text-xs">
                  <span className="text-slate-500 dark:text-slate-400">
                    Sekolah belum terdaftar di server?
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setViewMode('register');
                      setRegError('');
                    }}
                    className="inline-flex items-center gap-1.5 font-semibold text-[#0b5ed7] dark:text-blue-400 hover:underline whitespace-nowrap cursor-pointer"
                  >
                    <Building2 className="w-3.5 h-3.5" />
                    Daftar Sekolah Baru
                  </button>
                </div>
              </form>
            </div>
          ) : (
            <form onSubmit={handleRegisterSubmit} className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Jenjang Sekolah
                  </label>
                  <select
                    value={regJenjang}
                    onChange={(e) => setRegJenjang(e.target.value as Jenjang)}
                    className="w-full px-2.5 py-2 text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-600 rounded focus:outline-none focus:border-[#0b5ed7]"
                  >
                    <option value="PAUD">PAUD / TK (Fase Fondasi)</option>
                    <option value="SD">SD / MI (Kelas 1–6)</option>
                    <option value="SMP">SMP / MTs (Kelas 7–9)</option>
                    <option value="SMA">SMA / MA (Kelas 10–12)</option>
                    <option value="SMK">SMK / MAK (Kejuruan &amp; PKL)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    NPSN Sekolah
                  </label>
                  <input
                    type="text"
                    required
                    value={regNpsn}
                    onChange={(e) => setRegNpsn(e.target.value)}
                    placeholder="8 digit NPSN"
                    className="w-full px-2.5 py-2 text-xs font-mono bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-600 rounded focus:outline-none focus:border-[#0b5ed7]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Nama Satuan Pendidikan
                </label>
                <input
                  type="text"
                  required
                  value={regSchoolName}
                  onChange={(e) => setRegSchoolName(e.target.value)}
                  placeholder="Contoh: SMA PELITA BANGSA"
                  className="w-full px-2.5 py-2 text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-600 rounded focus:outline-none focus:border-[#0b5ed7]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Nama Admin / Operator
                  </label>
                  <input
                    type="text"
                    required
                    value={regAdminName}
                    onChange={(e) => setRegAdminName(e.target.value)}
                    placeholder="Nama lengkap & gelar"
                    className="w-full px-2.5 py-2 text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-600 rounded focus:outline-none focus:border-[#0b5ed7]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Kota / Kabupaten
                  </label>
                  <input
                    type="text"
                    value={regKota}
                    onChange={(e) => setRegKota(e.target.value)}
                    placeholder="Contoh: Kota Bandung"
                    className="w-full px-2.5 py-2 text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-600 rounded focus:outline-none focus:border-[#0b5ed7]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Username Admin (Opsional)
                  </label>
                  <input
                    type="text"
                    value={regAdminUsername}
                    onChange={(e) => setRegAdminUsername(e.target.value)}
                    placeholder="Otomatis: admin_NPSN"
                    className="w-full px-2.5 py-2 text-xs font-mono bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-600 rounded focus:outline-none focus:border-[#0b5ed7]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Password / PIN Admin (Opsional)
                  </label>
                  <input
                    type="password"
                    value={regAdminPersonalPin}
                    onChange={(e) => setRegAdminPersonalPin(e.target.value)}
                    placeholder="Min. 4 karakter"
                    className="w-full px-2.5 py-2 text-xs font-mono bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-600 rounded focus:outline-none focus:border-[#0b5ed7]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  NIP / NUPTK Operator (Opsional)
                </label>
                <input
                  type="text"
                  value={regAdminNip}
                  onChange={(e) => setRegAdminNip(e.target.value)}
                  placeholder="-"
                  className="w-full px-2.5 py-2 text-xs font-mono bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-600 rounded focus:outline-none focus:border-[#0b5ed7]"
                />
              </div>

              {isSchoolLocked && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    PIN Admin Sekolah Aktif (Verifikasi Keamanan)
                  </label>
                  <input
                    type="password"
                    required
                    value={regLockPin}
                    onChange={(e) => {
                      setRegLockPin(e.target.value);
                      setRegError('');
                    }}
                    placeholder="Masukkan PIN Admin saat ini..."
                    className="w-full px-2.5 py-2 text-xs font-mono bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-600 rounded focus:outline-none focus:border-[#0b5ed7]"
                  />
                </div>
              )}

              {regError && (
                <p className="text-xs font-medium text-red-600 dark:text-red-400">
                  {regError}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 px-4 bg-[#0b5ed7] hover:bg-[#084298] disabled:opacity-60 text-white text-sm font-semibold rounded transition-colors cursor-pointer"
              >
                {submitting
                  ? 'Menyiapkan Ruang Kerja Sekolah...'
                  : 'Daftarkan Sekolah & Masuk (Mode Demo)'}
              </button>
            </form>
          )}
        </section>
      </main>

      {/* Permanent Anti-Claim Developer Copyright Footer */}
      <footer className="bg-white dark:bg-[#1e293b] border-t border-slate-200 dark:border-slate-700 px-6 lg:px-10 py-3.5 text-xs text-slate-500 dark:text-slate-400">
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <p className="font-medium text-slate-600 dark:text-slate-300">
            {LICENSE_BRANDING.COPYRIGHT_TEXT}
          </p>
          <div className="flex flex-wrap items-center gap-3 whitespace-nowrap shrink-0">
            {!license.isActive && (
              <>
                <button
                  type="button"
                  onClick={() => license.openActivationModal()}
                  className="text-[#0b5ed7] dark:text-blue-400 hover:underline font-medium cursor-pointer"
                >
                  Aktivasi Lisensi ({LICENSE_BRANDING.PACKAGE_PRICE_FORMATTED}/Thn)
                </button>
                <span aria-hidden="true">·</span>
              </>
            )}
            <button
              type="button"
              onClick={() => license.openSuperAdminModal()}
              className="text-slate-600 dark:text-slate-300 hover:text-[#0b5ed7] dark:hover:text-blue-400 hover:underline font-medium cursor-pointer"
            >
              Panel Super Admin
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
