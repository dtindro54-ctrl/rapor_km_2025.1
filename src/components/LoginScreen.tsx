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
import { DEMO_SEED_NPSNS } from '../services/cloudSchoolService';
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

  return (
    <div className="min-h-screen bg-[#f6f8fb] dark:bg-[#0f172a] text-slate-900 dark:text-slate-100 flex flex-col transition-colors">
      {/* Official Top Strip */}
      <header className="bg-white dark:bg-[#1e293b] border-b border-slate-200 dark:border-slate-700 px-6 lg:px-10 py-4 flex items-center justify-between gap-4 transition-colors">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-[#0d47a1] flex items-center justify-center text-white shrink-0">
            <GraduationCap className="w-5 h-5" />
          </div>
          <span className="text-base font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap truncate">
            e-Rapor Kurikulum Merdeka 2025.1
          </span>
        </div>

        <div className="hidden xl:flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
          <span>Standar Nasional Kemendikdasmen</span>
          <span aria-hidden="true">·</span>
          <span>PAUD / SD / SMP / SMA / SMK</span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div
            className={`inline-flex items-center gap-1.5 px-2.5 py-2 text-xs font-semibold rounded-md border whitespace-nowrap ${
              onlineStatus.isOnline
                ? 'text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800'
                : 'text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/60 border-amber-300 dark:border-amber-700'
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
            <span>{onlineStatus.isOnline ? 'Online' : 'Offline'}</span>
          </div>

          <PWAInstallButton compact />

          <button
            type="button"
            onClick={() => {
              setViewMode('register');
              setRegError('');
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              viewMode === 'register'
                ? 'bg-[#e8f0fe] dark:bg-blue-950/70 text-[#0d47a1] dark:text-blue-300 border-[#0d47a1]/40 dark:border-blue-700'
                : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-600 hover:border-[#0d47a1]'
            }`}
          >
            <Building2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Daftar Sekolah Baru</span>
          </button>

          {!license.isActive && (
            <button
              type="button"
              onClick={() => license.openActivationModal()}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-[#0d47a1] hover:bg-[#09367c] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Aktivasi Lisensi</span>
            </button>
          )}

          {!hideDemoElements &&
            (!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-[#0d47a1] dark:hover:text-blue-400 px-3 py-2 rounded-md border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800 hover:border-[#0d47a1]/40 transition-colors whitespace-nowrap cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Reset Data Uji Coba</span>
              </button>
            ) : (
              <div className="flex items-center gap-1.5 text-xs bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-700 rounded-md px-2.5 py-1.5">
                <span className="text-amber-800 dark:text-amber-300 font-medium whitespace-nowrap">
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
            className="inline-flex items-center gap-1.5 px-2.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-md transition-colors whitespace-nowrap cursor-pointer"
            title={isDark ? 'Beralih ke Mode Terang' : 'Beralih ke Mode Gelap (Nyaman Mata)'}
            aria-label={isDark ? 'Beralih ke Mode Terang' : 'Beralih ke Mode Gelap'}
          >
            {isDark ? (
              <Sun className="w-3.5 h-3.5 text-amber-400" />
            ) : (
              <Moon className="w-3.5 h-3.5 text-[#0d47a1]" />
            )}
          </button>
        </div>
      </header>

      {/* Centered Clean Workspace */}
      <main className="flex-1 max-w-5xl w-full mx-auto px-6 py-10 lg:py-14 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Institutional Context */}
        <section className="lg:col-span-6 space-y-6">
          <div className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-xl p-7">
            <div className="flex items-center gap-3 pb-5 border-b border-slate-200 dark:border-slate-700">
              {!isDemoPlaceholderSchool && state.school.logoKiri ? (
                <div className="w-12 h-12 rounded-md bg-white border border-slate-200 p-1 flex items-center justify-center shrink-0">
                  <img
                    src={state.school.logoKiri}
                    alt="Logo Pemerintah Daerah"
                    className="w-full h-full object-contain"
                  />
                </div>
              ) : (
                <div className="w-12 h-12 rounded-md bg-[#e8f0fe] dark:bg-blue-950/70 text-[#0d47a1] dark:text-blue-400 flex items-center justify-center shrink-0">
                  <Building2 className="w-6 h-6" />
                </div>
              )}
              <div className="min-w-0">
                {isDemoPlaceholderSchool ? (
                  <>
                    <p className="text-xs font-medium text-[#0d47a1] dark:text-blue-400 truncate">
                      Autentikasi Cloud-First · Semua Perangkat
                    </p>
                    <h1 className="text-lg font-bold text-slate-900 dark:text-slate-100 leading-snug truncate">
                      Portal Login Satuan Pendidikan
                    </h1>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Masuk dengan Username / NIP / Email sekolah Anda (mis. admin_NPSN) untuk memuat profil &amp; lisensi dari server.
                    </p>
                  </>
                ) : (
                  <>
                    <p className="text-xs font-medium text-[#0d47a1] dark:text-blue-400 truncate">
                      {state.school.dinasPendidikan} · {state.school.kotaKabupaten}
                    </p>
                    <h1 className="text-lg font-bold text-slate-900 dark:text-slate-100 leading-snug truncate">
                      {state.school.namaSekolah}
                    </h1>
                    <p className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      Jenjang {state.school.jenjang} · NPSN {state.school.npsn} · TA{' '}
                      {state.school.tahunAjaran} ({state.school.semester})
                    </p>
                  </>
                )}
              </div>
            </div>

            <div className="mt-5 space-y-2">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Satu Akun GTK untuk Multi-Penugasan
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                Pilih tab peran di bagian atas formulir masuk (<strong>Admin</strong>,{' '}
                <strong>Guru Mapel</strong>, atau <strong>Wali Kelas</strong>), lalu masukkan
                Username/NIP dan Password/PIN Anda. Guru yang diberi tugas ganda oleh Admin
                (misalnya Guru Mapel sekaligus Wali Kelas) dapat masuk memakai akun yang sama
                melalui kedua tab tersebut.
              </p>
            </div>

            {hideDemoElements ? (
              <div className="mt-5 p-4 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50 space-y-1.5">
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
              <div className="mt-5 space-y-3">
                <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50 space-y-1.5">
                  <div className="flex items-center gap-2 text-[#0d47a1] dark:text-blue-400">
                    <ShieldCheck className="w-4 h-4 shrink-0" />
                    <span className="text-xs font-semibold">
                      Autentikasi Server Permanen (Lintas Perangkat)
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    Masukkan Username (mis. <span className="font-mono font-semibold">admin_NPSN</span>), NIP, atau Email serta Password/PIN sekolah Anda untuk langsung memuat profil sekolah, daftar GTK, dan status lisensi dari database server.
                  </p>
                </div>

                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => setShowDemoAccounts((v) => !v)}
                    className="text-[11px] font-medium text-slate-500 dark:text-slate-400 hover:text-[#0d47a1] dark:hover:text-blue-400 underline cursor-pointer"
                  >
                    {showDemoAccounts
                      ? 'Sembunyikan Akun Uji Coba Demo'
                      : 'Ingin mencoba simulasi terlebih dahulu? Tampilkan Akun Uji Coba Demo'}
                  </button>
                </div>

                {showDemoAccounts && (
                  <div className="border border-slate-200 dark:border-slate-700 rounded-lg divide-y divide-slate-200 dark:divide-slate-700 max-h-52 overflow-y-auto">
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
                          className={`w-full text-left px-3.5 py-2.5 flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                            isPicked
                              ? 'bg-[#e8f0fe]/70 dark:bg-blue-950/50'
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
                          <span className="text-xs font-mono font-semibold text-[#0d47a1] dark:text-blue-400 shrink-0">
                            {u.username}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : (
              <div className="mt-6">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    Akun dengan Penugasan {ROLE_TAB_LABELS[selectedRoleTab]} ({accountsForActiveTab.length})
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    Klik untuk mengisi Username
                  </span>
                </div>
                <div className="border border-slate-200 dark:border-slate-700 rounded-lg divide-y divide-slate-200 dark:divide-slate-700 max-h-56 overflow-y-auto">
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
                        className={`w-full text-left px-3.5 py-2.5 flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                          isPicked
                            ? 'bg-[#e8f0fe]/70 dark:bg-blue-950/50'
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
                        <span className="text-xs font-mono font-semibold text-[#0d47a1] dark:text-blue-400 shrink-0">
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
        </section>

        {/* Right Primary Login Card (with 3 Role Tabs at Top) / Register School Card */}
        <section className="lg:col-span-6 bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden">
          {viewMode === 'login' ? (
            <>
              {/* 3 Role Tabs at Top of Login Card */}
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
                      className={`flex items-center justify-center gap-1.5 py-3.5 px-2 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                        active
                          ? 'bg-white dark:bg-[#1e293b] text-[#0d47a1] dark:text-blue-400 border-[#0d47a1] dark:border-blue-400'
                          : 'text-slate-600 dark:text-slate-400 border-transparent hover:text-slate-900 dark:hover:text-slate-200'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Single Login Form */}
              <form onSubmit={handleLoginSubmit} className="p-7 space-y-5">
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    Masuk Ruang Kerja {activeTabMeta.label}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                    {activeTabMeta.helper}
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="login-identifier"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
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
                    className="w-full px-3.5 py-2.5 text-sm font-mono bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-600 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0d47a1]/25 focus:border-[#0d47a1]"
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
                      className="block text-xs font-medium text-slate-700 dark:text-slate-300"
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
                      className="w-full px-3.5 py-2.5 pr-10 text-sm font-mono bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-600 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0d47a1]/25 focus:border-[#0d47a1]"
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
                  <div className="p-3 rounded-md bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-700 text-xs font-medium text-amber-900 dark:text-amber-200 flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700 dark:text-amber-400" />
                    <span>{loginError}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-[#0d47a1] hover:bg-[#09367c] disabled:opacity-60 text-white text-sm font-semibold rounded-md transition-colors cursor-pointer"
                >
                  <LogIn className="w-4 h-4" />
                  {submitting
                    ? 'Memverifikasi Akun ke Server...'
                    : `Masuk sebagai ${activeTabMeta.label}`}
                </button>

                <div className="pt-4 border-t border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2 text-xs">
                  <span className="text-slate-500 dark:text-slate-400">
                    Sekolah belum terdaftar?
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setViewMode('register');
                      setRegError('');
                    }}
                    className="inline-flex items-center gap-1.5 font-semibold text-[#0d47a1] dark:text-blue-400 hover:underline whitespace-nowrap cursor-pointer"
                  >
                    <Building2 className="w-3.5 h-3.5" />
                    Daftar Sekolah Baru
                  </button>
                </div>
              </form>
            </>
          ) : (
            <form onSubmit={handleRegisterSubmit} className="p-7 space-y-4">
              <div className="flex items-center justify-between gap-2 pb-4 border-b border-slate-200 dark:border-slate-700">
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    Daftar Sekolah Baru
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Data kelas, fase, dan mata pelajaran otomatis disesuaikan dengan jenjang sekolah Anda.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setViewMode('login');
                    setRegError('');
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-md whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Kembali Login
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Jenjang Sekolah
                  </label>
                  <select
                    value={regJenjang}
                    onChange={(e) => setRegJenjang(e.target.value as Jenjang)}
                    className="w-full px-2.5 py-2 text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-600 rounded-md focus:outline-none focus:border-[#0d47a1]"
                  >
                    <option value="PAUD">PAUD / TK (Fase Fondasi)</option>
                    <option value="SD">SD / MI (Kelas 1–6)</option>
                    <option value="SMP">SMP / MTs (Kelas 7–9)</option>
                    <option value="SMA">SMA / MA (Kelas 10–12)</option>
                    <option value="SMK">SMK / MAK (Kejuruan &amp; PKL)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    NPSN Sekolah
                  </label>
                  <input
                    type="text"
                    required
                    value={regNpsn}
                    onChange={(e) => setRegNpsn(e.target.value)}
                    placeholder="8 digit NPSN"
                    className="w-full px-2.5 py-2 text-xs font-mono bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-600 rounded-md focus:outline-none focus:border-[#0d47a1]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Nama Satuan Pendidikan
                </label>
                <input
                  type="text"
                  required
                  value={regSchoolName}
                  onChange={(e) => setRegSchoolName(e.target.value)}
                  placeholder="Contoh: SMA PELITA BANGSA"
                  className="w-full px-2.5 py-2 text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-600 rounded-md focus:outline-none focus:border-[#0d47a1]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Nama Admin / Operator
                  </label>
                  <input
                    type="text"
                    required
                    value={regAdminName}
                    onChange={(e) => setRegAdminName(e.target.value)}
                    placeholder="Nama lengkap & gelar"
                    className="w-full px-2.5 py-2 text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-600 rounded-md focus:outline-none focus:border-[#0d47a1]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Kota / Kabupaten
                  </label>
                  <input
                    type="text"
                    value={regKota}
                    onChange={(e) => setRegKota(e.target.value)}
                    placeholder="Contoh: Kota Bandung"
                    className="w-full px-2.5 py-2 text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-600 rounded-md focus:outline-none focus:border-[#0d47a1]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Username Admin (Opsional)
                  </label>
                  <input
                    type="text"
                    value={regAdminUsername}
                    onChange={(e) => setRegAdminUsername(e.target.value)}
                    placeholder="Otomatis: admin_NPSN"
                    className="w-full px-2.5 py-2 text-xs font-mono bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-600 rounded-md focus:outline-none focus:border-[#0d47a1]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Password / PIN Admin (Opsional)
                  </label>
                  <input
                    type="password"
                    value={regAdminPersonalPin}
                    onChange={(e) => setRegAdminPersonalPin(e.target.value)}
                    placeholder="Min. 4 karakter"
                    className="w-full px-2.5 py-2 text-xs font-mono bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-600 rounded-md focus:outline-none focus:border-[#0d47a1]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  NIP / NUPTK Operator (Opsional)
                </label>
                <input
                  type="text"
                  value={regAdminNip}
                  onChange={(e) => setRegAdminNip(e.target.value)}
                  placeholder="-"
                  className="w-full px-2.5 py-2 text-xs font-mono bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-600 rounded-md focus:outline-none focus:border-[#0d47a1]"
                />
              </div>

              {isSchoolLocked && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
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
                    className="w-full px-2.5 py-2 text-xs font-mono bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-600 rounded-md focus:outline-none focus:border-[#0d47a1]"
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
                className="w-full py-2.5 px-4 bg-[#0d47a1] hover:bg-[#09367c] disabled:opacity-60 text-white text-sm font-semibold rounded-md transition-colors cursor-pointer"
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
      <footer className="bg-white dark:bg-[#1e293b] border-t border-slate-200 dark:border-slate-700 px-6 lg:px-10 py-4 text-xs text-slate-500 dark:text-slate-400">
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
                  className="text-[#0d47a1] dark:text-blue-400 hover:underline font-medium cursor-pointer"
                >
                  Aktivasi Lisensi ({LICENSE_BRANDING.PACKAGE_PRICE_FORMATTED}/Thn)
                </button>
                <span aria-hidden="true">·</span>
              </>
            )}
            <button
              type="button"
              onClick={() => license.openSuperAdminModal()}
              className="text-slate-600 dark:text-slate-300 hover:text-[#0d47a1] dark:hover:text-blue-400 hover:underline font-medium cursor-pointer"
            >
              Panel Super Admin
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
