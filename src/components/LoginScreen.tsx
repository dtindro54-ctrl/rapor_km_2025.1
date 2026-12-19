import React, { useEffect, useMemo, useState } from 'react';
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
  Upload,
  User,
  CalendarDays,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import {
  ERaporStore,
  getUserAuthorizedRoles,
  ROLE_TAB_LABELS,
} from '../store/useERaporStore';
import { LicenseManager } from '../hooks/useLicenseManager';
import { Jenjang, Semester, UserRole } from '../types/erapor';
import { PWAInstallButton } from './common/PWAInstallButton';
import { LICENSE_BRANDING, normalizeNpsnKey } from '../utils/licenseConfig';
import { CLOUD_FIRESTORE_PAUSED, DEMO_SEED_NPSNS } from '../services/cloudSchoolService';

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
    helper: 'Operator sekolah: data master, akun GTK, CP/TP, dan kunci nilai.',
    icon: ShieldCheck,
  },
  {
    role: 'GURU',
    label: 'Guru Mapel',
    helper: 'Input nilai sumatif TP multi-mapel, pembina ekskul, & presensi QR.',
    icon: BookOpenCheck,
  },
  {
    role: 'WALI_KELAS',
    label: 'Wali Kelas',
    helper: 'Monitoring nilai kelas binaan, P5, absensi, leger, & cetak rapor.',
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
  const [selectedSemester, setSelectedSemester] = useState<Semester>(() =>
    isDemoPlaceholderSchool ? 'Ganjil' : state.school.semester
  );

  useEffect(() => {
    if (!isDemoPlaceholderSchool) {
      setSelectedSemester(state.school.semester);
    }
  }, [isDemoPlaceholderSchool, state.school.semester]);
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
    <div className="min-h-screen bg-[#eef2f7] dark:bg-[#0f172a] text-slate-900 dark:text-slate-100 flex flex-col transition-colors">
      {/* Slim Official Kemendikdasmen Top Utility Strip */}
      <header className="bg-[#084298] dark:bg-[#0b1220] border-b border-[#06357a] dark:border-slate-800 text-white px-4 sm:px-6 h-12 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5 min-w-0">
          <GraduationCap className="w-4 h-4 text-blue-200 shrink-0" />
          <span className="text-xs font-semibold tracking-tight text-white truncate">
            Aplikasi e-Rapor Kurikulum Merdeka · Versi 2025.1
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div
            className={`inline-flex items-center gap-1.5 px-2 py-1 text-[11px] font-medium rounded border whitespace-nowrap ${
              onlineStatus.isOnline
                ? 'text-blue-100 bg-white/10 border-white/15'
                : 'text-amber-950 bg-amber-300 border-amber-400 font-semibold'
            }`}
            title={
              onlineStatus.isOnline
                ? 'Perangkat Online — Terhubung ke server'
                : 'Perangkat Offline — Mode lokal'
            }
          >
            {onlineStatus.isOnline ? (
              <Wifi className="w-3 h-3 shrink-0 text-emerald-300" />
            ) : (
              <WifiOff className="w-3 h-3 shrink-0" />
            )}
            <span className="hidden sm:inline">
              {onlineStatus.isOnline ? 'Online' : 'Offline'}
            </span>
          </div>

          <PWAInstallButton compact onBlueHeader />

          <button
            type="button"
            onClick={onToggleTheme}
            className="inline-flex items-center justify-center w-7 h-7 text-white bg-white/10 hover:bg-white/20 border border-white/15 rounded transition-colors shrink-0 cursor-pointer"
            title={isDark ? 'Beralih ke Mode Terang' : 'Beralih ke Mode Gelap'}
            aria-label={isDark ? 'Beralih ke Mode Terang' : 'Beralih ke Mode Gelap'}
          >
            {isDark ? (
              <Sun className="w-3.5 h-3.5 text-amber-300" />
            ) : (
              <Moon className="w-3.5 h-3.5 text-blue-100" />
            )}
          </button>
        </div>
      </header>

      {/* Authentic Centered e-Rapor 2025.1 Kemdikdasmen Login Workspace */}
      <main className="flex-1 flex flex-col items-center justify-center px-4 py-8 sm:py-10">
        <div
          className={`w-full transition-all ${
            viewMode === 'register' ? 'max-w-[520px]' : 'max-w-[440px]'
          }`}
        >
          {/* Main Official Kemdikdasmen Card */}
          <div className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-md shadow-sm overflow-hidden">
            {/* Official Kemdikdasmen Navy Header Crest */}
            <div className="bg-[#0b5ed7] dark:bg-[#142544] px-6 py-5 text-center text-white border-b border-[#084298] dark:border-slate-700">
              <div className="w-14 h-14 mx-auto rounded-full bg-white text-[#084298] flex items-center justify-center shadow-xs border-2 border-blue-200/70 overflow-hidden p-1.5">
                {!isDemoPlaceholderSchool && state.school.logoKiri ? (
                  <img
                    src={state.school.logoKiri}
                    alt="Logo Sekolah"
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <GraduationCap className="w-7 h-7" />
                )}
              </div>

              <h1 className="mt-3 text-base font-bold tracking-tight text-white">
                e-Rapor Kurikulum Merdeka 2025.1
              </h1>
              <p className="text-[11px] text-blue-100 mt-0.5">
                {!isDemoPlaceholderSchool
                  ? `${state.school.namaSekolah} · NPSN ${state.school.npsn}`
                  : 'Standar Kementerian Pendidikan Dasar dan Menengah'}
              </p>
            </div>

            {viewMode === 'login' ? (
              <div className="p-6 space-y-4">
                {/* Official e-Rapor 2025.1 Prompt */}
                <div className="text-center">
                  <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                    Silakan Masuk Untuk Memulai Aplikasi
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Pilih peran lalu masukkan Username / NIP / Email dan Password Anda
                  </p>
                </div>

                {/* Clean 3-Segment Role Selector */}
                <div
                  role="tablist"
                  aria-label="Pilih Peran Masuk"
                  className="grid grid-cols-3 gap-1 p-1 bg-slate-100 dark:bg-slate-900 rounded-md border border-slate-200 dark:border-slate-700"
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
                        className={`flex items-center justify-center gap-1.5 py-2 px-2 text-xs font-semibold rounded transition-colors whitespace-nowrap cursor-pointer ${
                          active
                            ? 'bg-[#0b5ed7] text-white shadow-xs'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5 shrink-0" />
                        <span>{tab.label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Offline Local Mode JSON Loader (only visible if CLOUD_FIRESTORE_PAUSED is true) */}
                {CLOUD_FIRESTORE_PAUSED && (
                  <div className="p-3.5 rounded border border-emerald-300 dark:border-emerald-700 bg-emerald-50/90 dark:bg-emerald-950/40 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-300 min-w-0">
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        <span className="text-xs font-bold leading-snug">
                          {isDemoPlaceholderSchool
                            ? 'Mode Lokal Aktif'
                            : `${state.school.namaSekolah} tersimpan di perangkat`}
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
                        Unggah <strong>1 kali saja</strong> file Backup JSON sekolah dari Admin di bawah ini, lalu login memakai akun masing-masing.
                      </p>
                    ) : (
                      <p className="text-xs text-emerald-900/90 dark:text-emerald-200/90 leading-relaxed">
                        <strong>{state.students.length} siswa</strong> ·{' '}
                        <strong>{state.users.length} akun GTK</strong> ·{' '}
                        <strong>{state.grades.length} data nilai</strong> siap pakai.
                      </p>
                    )}

                    {(isDemoPlaceholderSchool || showJsonUpdater) && (
                      <>
                        <label className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded cursor-pointer transition-colors">
                          <Upload className="w-3.5 h-3.5" />
                          {isDemoPlaceholderSchool
                            ? 'Muat Data Sekolah (Backup JSON)'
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
                              : 'Tempel teks JSON (jika dibuka lewat WPS/HP)'}
                          </button>
                          {showPasteJson && (
                            <div className="mt-2 space-y-2">
                              <textarea
                                rows={4}
                                value={pastedJsonText}
                                onChange={(e) => setPastedJsonText(e.target.value)}
                                placeholder='Tempel seluruh isi file Backup JSON (diawali tanda "{")...'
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

                {/* Classic Kemdikdasmen Login Form */}
                <form onSubmit={handleLoginSubmit} className="space-y-3.5">
                  {/* Username / NIP / Email */}
                  <div>
                    <label
                      htmlFor="login-identifier"
                      className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                    >
                      Username / NIP / Email
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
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
                        placeholder="Masukkan Username, NIP, atau Email..."
                        className="w-full pl-9 pr-3 py-2.5 text-sm font-mono bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-600 rounded focus:outline-none focus:ring-2 focus:ring-[#0b5ed7]/25 focus:border-[#0b5ed7]"
                      />
                    </div>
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
                            ? `${matchedAccount.nama} · Terverifikasi ${activeTabMeta.label}`
                            : `${matchedAccount.nama} · Tugas: ${matchedRoles
                                .map((r) => ROLE_TAB_LABELS[r])
                                .join(', ') || 'Belum ada penugasan'}`}
                        </span>
                      </p>
                    )}
                  </div>

                  {/* Password / PIN */}
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label
                        htmlFor="login-password"
                        className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                      >
                        Password / PIN
                      </label>
                      <span className="text-[11px] text-slate-400 dark:text-slate-500">
                        {matchedNeedsPin ? 'Wajib diisi' : 'Opsional jika tanpa PIN'}
                      </span>
                    </div>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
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
                        placeholder="Masukkan Password / PIN..."
                        className="w-full pl-9 pr-10 py-2.5 text-sm font-mono bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-600 rounded focus:outline-none focus:ring-2 focus:ring-[#0b5ed7]/25 focus:border-[#0b5ed7]"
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

                  {/* Official e-Rapor 2025.1 Semester Selector (Ganjil / Genap) */}
                  <div>
                    <label
                      htmlFor="login-semester"
                      className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                    >
                      Semester
                    </label>
                    <div className="relative">
                      <CalendarDays className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <select
                        id="login-semester"
                        value={selectedSemester}
                        onChange={(e) => setSelectedSemester(e.target.value as Semester)}
                        className="w-full pl-9 pr-8 py-2.5 text-sm font-medium bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-600 rounded focus:outline-none focus:ring-2 focus:ring-[#0b5ed7]/25 focus:border-[#0b5ed7] cursor-pointer"
                      >
                        <option value="Ganjil">
                          {state.school.tahunAjaran} Semester Ganjil
                        </option>
                        <option value="Genap">
                          {state.school.tahunAjaran} Semester Genap
                        </option>
                      </select>
                    </div>
                  </div>

                  {loginError && (
                    <div className="p-3 rounded bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-700 text-xs font-medium text-amber-900 dark:text-amber-200 flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700 dark:text-amber-400" />
                      <span>{loginError}</span>
                    </div>
                  )}

                  {/* Primary Full-Width Kemdikdasmen Login Button */}
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-[#0b5ed7] hover:bg-[#084298] disabled:opacity-60 text-white text-sm font-semibold rounded transition-colors cursor-pointer"
                  >
                    <LogIn className="w-4 h-4" />
                    {submitting
                      ? CLOUD_FIRESTORE_PAUSED
                        ? 'Membuka Ruang Kerja...'
                        : 'Memverifikasi Akun...'
                      : `Masuk sebagai ${activeTabMeta.label}`}
                  </button>
                </form>

                {/* Role Context Note + Secondary Actions */}
                <div className="pt-3 border-t border-slate-200 dark:border-slate-700 space-y-2.5 text-xs">
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 text-center leading-relaxed">
                    {activeTabMeta.helper}
                  </p>

                  <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setViewMode('register');
                        setRegError('');
                      }}
                      className="inline-flex items-center gap-1 font-semibold text-[#0b5ed7] dark:text-blue-400 hover:underline cursor-pointer"
                    >
                      <Building2 className="w-3.5 h-3.5" />
                      Daftar Sekolah Baru
                    </button>

                    {!license.isActive && (
                      <>
                        <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                          ·
                        </span>
                        <button
                          type="button"
                          onClick={() => license.openActivationModal()}
                          className="inline-flex items-center gap-1 font-semibold text-slate-700 dark:text-slate-300 hover:text-[#0b5ed7] dark:hover:text-blue-400 hover:underline cursor-pointer"
                        >
                          <KeyRound className="w-3.5 h-3.5" />
                          Aktivasi Lisensi
                        </button>
                      </>
                    )}
                  </div>

                  {/* Collapsible Demo Account Helper (hidden when school locked / licensed) */}
                  {!hideDemoElements && (
                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => setShowDemoAccounts((v) => !v)}
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600 dark:text-slate-400 hover:text-[#0b5ed7] dark:hover:text-blue-400 cursor-pointer"
                        >
                          <span>
                            {isDemoPlaceholderSchool
                              ? 'Akun Uji Coba Demo'
                              : `Daftar Akun ${ROLE_TAB_LABELS[selectedRoleTab]} (${accountsForActiveTab.length})`}
                          </span>
                          {showDemoAccounts ? (
                            <ChevronUp className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5" />
                          )}
                        </button>

                        {!confirmReset ? (
                          <button
                            type="button"
                            onClick={() => setConfirmReset(true)}
                            className="inline-flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400 hover:text-red-600 dark:hover:text-red-400 cursor-pointer"
                          >
                            <RotateCcw className="w-3 h-3" />
                            Reset Demo
                          </button>
                        ) : (
                          <div className="flex items-center gap-1.5 text-[11px]">
                            <span className="text-amber-700 dark:text-amber-400 font-medium">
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
                              className="px-1.5 py-0.5 font-semibold text-white bg-red-600 hover:bg-red-700 rounded cursor-pointer"
                            >
                              Ya
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmReset(false)}
                              className="px-1.5 py-0.5 text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 rounded cursor-pointer"
                            >
                              Batal
                            </button>
                          </div>
                        )}
                      </div>

                      {showDemoAccounts && (
                        <div className="border border-slate-200 dark:border-slate-700 rounded divide-y divide-slate-200 dark:divide-slate-700 max-h-44 overflow-y-auto">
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
                            <p className="px-3 py-4 text-xs text-slate-500 dark:text-slate-400 text-center">
                              Belum ada akun untuk peran {ROLE_TAB_LABELS[selectedRoleTab]}.
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              /* Pendaftaran Satuan Pendidikan Baru Form */
              <form onSubmit={handleRegisterSubmit} className="p-6 space-y-4">
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-700">
                  <div>
                    <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      Pendaftaran Satuan Pendidikan Baru
                    </h2>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Struktur kelas, fase, dan mapel otomatis menyesuaikan jenjang.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setViewMode('login');
                      setRegError('');
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    Kembali
                  </button>
                </div>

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
                    : 'Daftarkan Sekolah & Masuk'}
                </button>
              </form>
            )}
          </div>

          {/* Official Kemdikdasmen Version & Copyright Caption Below Card */}
          <div className="mt-5 text-center space-y-1.5 text-[11px] text-slate-500 dark:text-slate-400">
            <p className="font-medium text-slate-600 dark:text-slate-300">
              Aplikasi e-Rapor Kurikulum Merdeka · Versi 2025.1 · Standar Kemendikdasmen
            </p>
            <p>{LICENSE_BRANDING.COPYRIGHT_TEXT}</p>
            <div className="flex items-center justify-center gap-2.5 pt-0.5">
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
        </div>
      </main>
    </div>
  );
}
