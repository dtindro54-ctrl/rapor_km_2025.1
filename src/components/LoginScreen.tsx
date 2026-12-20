import React, { useEffect, useMemo, useState } from 'react';
import {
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
  ChevronDown,
  ChevronUp,
  BookOpen,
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
import eraporLoginHero from '../assets/images/erapor_login_hero_1797765932519.jpg';

interface LoginScreenProps {
  store: ERaporStore;
  license: LicenseManager;
  isDark: boolean;
  onToggleTheme: () => void;
}

const ROLE_OPTIONS: {
  role: UserRole;
  label: string;
  shortLabel: string;
}[] = [
  { role: 'ADMIN', label: 'Administrator (Operator)', shortLabel: 'Administrator' },
  { role: 'GURU', label: 'Guru Mata Pelajaran', shortLabel: 'Guru Mapel' },
  { role: 'WALI_KELAS', label: 'Wali Kelas', shortLabel: 'Wali Kelas' },
];

const JENJANG_OPTIONS: { value: Jenjang; label: string; shortLabel: string }[] = [
  { value: 'PAUD', label: 'PAUD / TK', shortLabel: 'PAUD' },
  { value: 'SD', label: 'SD / MI', shortLabel: 'SD' },
  { value: 'SMP', label: 'SMP / MTs', shortLabel: 'SMP' },
  { value: 'SMA', label: 'SMA / MA', shortLabel: 'SMA' },
  { value: 'SMK', label: 'SMK / MAK', shortLabel: 'SMK' },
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
  const activeRoleMeta =
    ROLE_OPTIONS.find((r) => r.role === selectedRoleTab) ?? ROLE_OPTIONS[0];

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

  const [selectedJenjang, setSelectedJenjang] = useState<Jenjang>(
    () => state.school.jenjang || 'SMA'
  );

  useEffect(() => {
    if (state.school.jenjang) {
      setSelectedJenjang(state.school.jenjang);
    }
  }, [state.school.jenjang]);

  const isSmk = selectedJenjang === 'SMK';
  const displayedSchoolName = !isDemoPlaceholderSchool
    ? state.school.namaSekolah
    : 'e-Rapor Kurikulum Merdeka 2025.1';
  const barToneClass = isSmk
    ? 'bg-[#134686] dark:bg-[#0f2f5c] border-[#0d3466]'
    : 'bg-[#5c7a99] dark:bg-[#1e3346] border-[#4c6987]';
  const primaryBtnClass = isSmk
    ? 'bg-[#134686] hover:bg-[#0d3466]'
    : 'bg-[#607d9b] hover:bg-[#4c6885]';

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
    <div className="min-h-screen flex flex-col bg-[#e2e8f0] dark:bg-[#0f172a] text-slate-900 dark:text-slate-100 transition-colors">
      {/* OFFICIAL e-RAPOR 2025.1 TOP NAVBAR (Panduan Kemendikdasmen SMA Gambar 13 & SMK Gambar 17) */}
      <header
        className={`h-11 ${barToneClass} text-white border-b dark:border-slate-800 px-4 sm:px-6 flex items-center justify-between gap-3 shrink-0 shadow-xs`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-7 h-7 rounded bg-white text-[#134686] flex items-center justify-center shrink-0 overflow-hidden p-0.5 shadow-2xs">
            {!isDemoPlaceholderSchool && state.school.logoKiri ? (
              <img
                src={state.school.logoKiri}
                alt="Logo Sekolah"
                className="w-full h-full object-contain"
              />
            ) : (
              <GraduationCap className="w-4 h-4" />
            )}
          </div>
          <span className="text-sm font-bold tracking-tight text-white truncate">
            Aplikasi e-Rapor
          </span>
        </div>

        <nav className="flex items-center gap-1.5 sm:gap-3 text-xs shrink-0">
          <button
            type="button"
            onClick={() => {
              setViewMode('login');
              setLoginError('');
            }}
            className={`hidden sm:inline-flex items-center gap-1.5 px-2 py-1 rounded transition-colors cursor-pointer ${
              viewMode === 'login'
                ? 'bg-white/20 text-white font-semibold'
                : 'text-white/90 hover:bg-white/10'
            }`}
          >
            <Lock className="w-3.5 h-3.5" />
            <span>Masuk</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setViewMode('register');
              setRegError('');
            }}
            className={`hidden sm:inline-flex items-center gap-1.5 px-2 py-1 rounded transition-colors cursor-pointer ${
              viewMode === 'register'
                ? 'bg-white/20 text-white font-semibold'
                : 'text-white/90 hover:bg-white/10'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Daftar Sekolah</span>
          </button>

          {!license.isActive && (
            <button
              type="button"
              onClick={() => license.openActivationModal()}
              className="hidden md:inline-flex items-center gap-1.5 px-2 py-1 rounded text-white/90 hover:bg-white/10 transition-colors cursor-pointer"
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>Aktivasi</span>
            </button>
          )}

          <div
            className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium rounded border whitespace-nowrap ${
              onlineStatus.isOnline
                ? 'text-white bg-white/15 border-white/25'
                : 'text-amber-950 bg-amber-300 border-amber-400 font-semibold'
            }`}
            title={
              onlineStatus.isOnline
                ? 'Perangkat Online — Terhubung ke server'
                : 'Perangkat Offline — Mode lokal'
            }
          >
            {onlineStatus.isOnline ? (
              <Wifi className="w-3 h-3 shrink-0 text-emerald-200" />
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
            className="inline-flex items-center justify-center w-7 h-7 text-white bg-white/10 hover:bg-white/20 border border-white/20 rounded transition-colors shrink-0 cursor-pointer"
            title={isDark ? 'Beralih ke Mode Terang' : 'Beralih ke Mode Gelap'}
            aria-label={isDark ? 'Beralih ke Mode Terang' : 'Beralih ke Mode Gelap'}
          >
            {isDark ? (
              <Sun className="w-3.5 h-3.5 text-amber-300" />
            ) : (
              <Moon className="w-3.5 h-3.5 text-white" />
            )}
          </button>
        </nav>
      </header>

      {/* MAIN OFFICIAL SPLIT WORKSPACE (Left Institutional Hero Banner + Right White MASUK Panel) */}
      <main className="flex-1 flex items-center justify-center p-3 sm:p-5 lg:p-6">
        <div className="w-full max-w-[1160px] grid grid-cols-1 lg:grid-cols-12 rounded-md overflow-hidden shadow-md border border-[#b9c8d6] dark:border-slate-700 bg-white dark:bg-[#1e293b]">
          {/* LEFT PANEL (8 cols) — Official Kemendikdasmen 2025.1 Hero Banner (SMA / SMK) */}
          <section
            className={`hidden lg:flex lg:col-span-8 flex-col justify-between text-white relative overflow-hidden ${
              isSmk
                ? 'bg-gradient-to-br from-[#134686] via-[#1c5da8] to-[#0f2f5c] dark:from-[#0f2647] dark:via-[#143766] dark:to-[#0a1d38]'
                : 'bg-gradient-to-br from-[#6d90b3] via-[#7c9fc0] to-[#547698] dark:from-[#1b3045] dark:via-[#223b54] dark:to-[#16283a]'
            }`}
          >
            {/* Top Kemendikdasmen Institutional Strip */}
            <div className="px-6 py-4 flex items-center justify-between gap-4 border-b border-white/15 bg-black/10">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-full bg-white text-[#134686] flex items-center justify-center shrink-0 overflow-hidden p-1 shadow-xs">
                  {!isDemoPlaceholderSchool && state.school.logoKiri ? (
                    <img
                      src={state.school.logoKiri}
                      alt="Logo Satuan Pendidikan"
                      className="w-full h-full object-contain"
                    />
                  ) : (
                    <GraduationCap className="w-5 h-5" />
                  )}
                </div>
                <div className="min-w-0 leading-tight">
                  <p className="text-[11px] font-bold tracking-wide uppercase text-white truncate">
                    Kementerian Pendidikan Dasar dan Menengah
                  </p>
                  <p className="text-[10px] text-blue-100/90 truncate mt-0.5">
                    Semua Jenjang · PAUD · SD · SMP · SMA · SMK
                  </p>
                </div>
              </div>
              <div className="text-right shrink-0 leading-tight">
                <p className="text-[10px] font-bold tracking-wide text-amber-200">
                  #PENDIDIKAN BERMUTU UNTUK SEMUA
                </p>
                <p className="text-[10px] font-semibold text-white/90 mt-0.5">
                  {isSmk ? 'SMK BISA-HEBAT · VOKASI KUAT' : 'KEMENDIKDASMEN RAMAH'}
                </p>
              </div>
            </div>

            {/* Centerpiece: e-Rapor 2025.1 Emblem + Official Vector Illustration */}
            <div className="flex-1 px-6 xl:px-8 py-6 grid grid-cols-12 gap-5 items-center">
              <div className="col-span-5 space-y-4">
                <div className="inline-flex items-center gap-2.5">
                  <div
                    className={`w-12 h-12 rounded-xl bg-white/95 flex items-center justify-center shadow-sm shrink-0 ${
                      isSmk ? 'text-[#134686]' : 'text-[#3e6080]'
                    }`}
                  >
                    <GraduationCap className="w-7 h-7" />
                  </div>
                  <div className="leading-none">
                    <p className="text-2xl font-extrabold tracking-tight text-white">e-Rapor</p>
                    <p className="text-xs font-semibold text-blue-100 mt-1">
                      Versi 2025.1 · Kurikulum Merdeka
                    </p>
                  </div>
                </div>

                <div
                  className={`inline-block bg-white text-xs font-bold px-3.5 py-2 rounded shadow-xs ${
                    isSmk ? 'text-[#134686]' : 'text-[#22364a]'
                  }`}
                >
                  Aplikasi Laporan Hasil Belajar Semua Jenjang
                </div>

                <p className="text-xs text-blue-50/90 leading-relaxed">
                  Mendukung jenjang PAUD, SD, SMP, SMA, dan SMK dengan struktur mata pelajaran,
                  projek P5, PKL SMK, rapor narasi PAUD, kehadiran, serta cetak rapor resmi sesuai
                  jenjang masing-masing.
                </p>
              </div>

              <div className="col-span-7 flex items-center justify-center">
                <div className="w-full max-w-[400px] rounded-lg overflow-hidden shadow-lg border-2 border-white/30 bg-white">
                  <img
                    src={eraporLoginHero}
                    alt="Ilustrasi Resmi Aplikasi e-Rapor Kemendikdasmen 2025.1"
                    className="w-full h-auto block object-cover"
                  />
                </div>
              </div>
            </div>

            {/* Bottom Metadata Strip */}
            <div
              className={`px-6 py-2.5 border-t border-white/15 flex flex-wrap items-center justify-between gap-2 text-[11px] text-blue-100 ${
                isSmk ? 'bg-[#0b264a] dark:bg-[#081a33]' : 'bg-[#3c5c7c] dark:bg-[#142434]'
              }`}
            >
              <span className="truncate font-medium">
                Satuan Pendidikan:{' '}
                <strong className="text-white">{displayedSchoolName}</strong>
                {!isDemoPlaceholderSchool && state.school.npsn
                  ? ` (NPSN: ${state.school.npsn})`
                  : ''}{' '}
                · Jenjang: <strong className="text-white">{selectedJenjang}</strong>
              </span>
              <span className="font-mono tabular-nums text-white/90 shrink-0">
                TA {state.school.tahunAjaran} · Semester {selectedSemester}
              </span>
            </div>
          </section>

          {/* RIGHT PANEL (4 cols) — Official e-Rapor 2025 White MASUK Form Box */}
          <section className="lg:col-span-4 bg-white dark:bg-[#1e293b] p-5 sm:p-6 flex flex-col justify-center">
            {viewMode === 'login' ? (
              <div className="space-y-4">
                {/* Official Centered MASUK Title + Hairline Subtitle */}
                <div className="text-center space-y-2">
                  <div className="inline-flex items-center justify-center gap-2 text-[#455a6e] dark:text-slate-100">
                    <LogIn className="w-4 h-4 text-[#5c7a99] dark:text-sky-400" />
                    <h1 className="text-base font-bold uppercase tracking-wide">Masuk</h1>
                  </div>
                  <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                    <span className="h-px flex-1 bg-slate-200 dark:bg-slate-700" />
                    <span className="whitespace-nowrap">
                      Silahkan Masuk Untuk Memulai Aplikasi
                    </span>
                    <span className="h-px flex-1 bg-slate-200 dark:bg-slate-700" />
                  </div>
                </div>

                {/* Offline Local Mode JSON Loader (only visible if CLOUD_FIRESTORE_PAUSED is true) */}
                {CLOUD_FIRESTORE_PAUSED && (
                  <div className="p-3 rounded border border-emerald-300 dark:border-emerald-700 bg-emerald-50/90 dark:bg-emerald-950/40 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-emerald-800 dark:text-emerald-300 min-w-0">
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        <span className="text-xs font-bold leading-snug">
                          {isDemoPlaceholderSchool
                            ? 'Mode Lokal Aktif'
                            : `${state.school.namaSekolah} tersimpan lokal`}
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
                      <p className="text-[11px] text-emerald-900/90 dark:text-emerald-200/90 leading-relaxed">
                        Unggah <strong>1 kali saja</strong> file Backup JSON sekolah dari Admin di
                        bawah ini, lalu login memakai akun masing-masing.
                      </p>
                    ) : (
                      <p className="text-[11px] text-emerald-900/90 dark:text-emerald-200/90 leading-relaxed">
                        <strong>{state.students.length} siswa</strong> ·{' '}
                        <strong>{state.users.length} akun GTK</strong> ·{' '}
                        <strong>{state.grades.length} data nilai</strong> siap pakai.
                      </p>
                    )}

                    {(isDemoPlaceholderSchool || showJsonUpdater) && (
                      <>
                        <label className="w-full inline-flex items-center justify-center gap-2 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded cursor-pointer transition-colors">
                          <Upload className="w-3.5 h-3.5" />
                          {isDemoPlaceholderSchool
                            ? 'Muat Data Sekolah (Backup JSON)'
                            : 'Ganti / Perbarui Data (Backup JSON)'}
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
                        <div>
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
                                rows={3}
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
                                className="w-full py-1.5 px-3 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 rounded cursor-pointer"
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

                {/* EXACT OFFICIAL e-RAPOR 2025 HORIZONTAL INLINE INPUT-GROUP FORM (Gambar 13) */}
                <form onSubmit={handleLoginSubmit} className="space-y-3">
                  {/* 1. Username */}
                  <div>
                    <div className="flex items-stretch border border-slate-300 dark:border-slate-600 rounded overflow-hidden focus-within:border-[#5c7a99] focus-within:ring-1 focus-within:ring-[#5c7a99]">
                      <label
                        htmlFor="login-identifier"
                        className="w-[88px] shrink-0 bg-[#f1f3f5] dark:bg-slate-800 border-r border-slate-300 dark:border-slate-600 px-2.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 flex items-center"
                      >
                        Username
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
                        placeholder="Isi dengan pengguna"
                        className="flex-1 min-w-0 px-2.5 py-2 text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none"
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
                        className={`mt-1 flex items-center gap-1 text-[11px] ${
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
                            ? `${matchedAccount.nama} · ${activeRoleMeta.shortLabel}`
                            : `${matchedAccount.nama} · Tugas: ${
                                matchedRoles.map((r) => ROLE_TAB_LABELS[r]).join(', ') ||
                                'Belum ada penugasan'
                              }`}
                        </span>
                      </p>
                    )}
                  </div>

                  {/* 2. Password + Attached Steel-Blue Eye Toggle Button */}
                  <div>
                    <div className="flex items-stretch border border-slate-300 dark:border-slate-600 rounded overflow-hidden focus-within:border-[#5c7a99] focus-within:ring-1 focus-within:ring-[#5c7a99]">
                      <label
                        htmlFor="login-password"
                        className="w-[88px] shrink-0 bg-[#f1f3f5] dark:bg-slate-800 border-r border-slate-300 dark:border-slate-600 px-2.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 flex items-center"
                      >
                        Password
                      </label>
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
                        placeholder={
                          matchedNeedsPin ? 'Ketikkan Kata Sandi / PIN' : 'Ketikkan Kata Sandi'
                        }
                        className="flex-1 min-w-0 px-2.5 py-2 text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        className={`px-2.5 ${primaryBtnClass} text-white flex items-center justify-center shrink-0 transition-colors cursor-pointer`}
                        aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                      >
                        {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>

                  {/* 3. Level Pengguna */}
                  <div className="flex items-stretch border border-slate-300 dark:border-slate-600 rounded overflow-hidden focus-within:border-[#5c7a99] focus-within:ring-1 focus-within:ring-[#5c7a99]">
                    <label
                      htmlFor="login-role"
                      className="w-[88px] shrink-0 bg-[#f1f3f5] dark:bg-slate-800 border-r border-slate-300 dark:border-slate-600 px-2.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 flex items-center"
                    >
                      Level
                    </label>
                    <select
                      id="login-role"
                      value={selectedRoleTab}
                      onChange={(e) => {
                        setSelectedRoleTab(e.target.value as UserRole);
                        setLoginError('');
                      }}
                      className="flex-1 min-w-0 px-2.5 py-2 text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none cursor-pointer"
                    >
                      {ROLE_OPTIONS.map((opt) => (
                        <option key={opt.role} value={opt.role}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* 4. Sekolah : (Menampilkan Nama Sekolah + Pilihan Semua Jenjang) */}
                  <div className="flex items-stretch border border-slate-300 dark:border-slate-600 rounded overflow-hidden focus-within:border-[#5c7a99] focus-within:ring-1 focus-within:ring-[#5c7a99]">
                    <label
                      htmlFor="login-jenjang"
                      className="w-[88px] shrink-0 bg-[#f1f3f5] dark:bg-slate-800 border-r border-slate-300 dark:border-slate-600 px-2.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 flex items-center"
                    >
                      Sekolah :
                    </label>
                    {!isDemoPlaceholderSchool ? (
                      <>
                        <div
                          className="flex-1 min-w-0 px-2.5 py-2 text-xs bg-slate-50 dark:bg-slate-900/70 text-slate-800 dark:text-slate-200 font-medium truncate"
                          title={displayedSchoolName}
                        >
                          {displayedSchoolName}
                        </div>
                        <select
                          id="login-jenjang"
                          aria-label="Pilih Jenjang Satuan Pendidikan"
                          value={selectedJenjang}
                          onChange={(e) => {
                            const next = e.target.value as Jenjang;
                            setSelectedJenjang(next);
                            setRegJenjang(next);
                          }}
                          className="shrink-0 px-2 py-2 text-xs font-semibold bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 border-l border-slate-300 dark:border-slate-600 focus:outline-none cursor-pointer"
                        >
                          {JENJANG_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.shortLabel}
                            </option>
                          ))}
                        </select>
                      </>
                    ) : (
                      <select
                        id="login-jenjang"
                        aria-label="Pilih Jenjang Satuan Pendidikan"
                        value={selectedJenjang}
                        onChange={(e) => {
                          const next = e.target.value as Jenjang;
                          setSelectedJenjang(next);
                          setRegJenjang(next);
                        }}
                        className="flex-1 min-w-0 px-2.5 py-2 text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-medium focus:outline-none cursor-pointer"
                      >
                        {JENJANG_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            Jenjang {opt.label}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>

                  {/* 5. Semester (Ganjil / Genap Dropdown — default Ganjil) */}
                  <div className="flex items-stretch border border-slate-300 dark:border-slate-600 rounded overflow-hidden focus-within:border-[#5c7a99] focus-within:ring-1 focus-within:ring-[#5c7a99]">
                    <label
                      htmlFor="login-semester"
                      className="w-[88px] shrink-0 bg-[#f1f3f5] dark:bg-slate-800 border-r border-slate-300 dark:border-slate-600 px-2.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 flex items-center"
                    >
                      Semester
                    </label>
                    <select
                      id="login-semester"
                      value={selectedSemester}
                      onChange={(e) => setSelectedSemester(e.target.value as Semester)}
                      className="flex-1 min-w-0 px-2.5 py-2 text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none cursor-pointer"
                    >
                      <option value="Ganjil">{state.school.tahunAjaran} Ganjil</option>
                      <option value="Genap">{state.school.tahunAjaran} Genap</option>
                    </select>
                  </div>

                  {loginError && (
                    <div className="p-2.5 rounded bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-700 text-xs font-medium text-amber-900 dark:text-amber-200 flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700 dark:text-amber-400" />
                      <span>{loginError}</span>
                    </div>
                  )}

                  {/* Official Masuk Button */}
                  <button
                    type="submit"
                    disabled={submitting}
                    className={`w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 ${primaryBtnClass} disabled:opacity-60 text-white text-sm font-semibold rounded shadow-xs transition-colors cursor-pointer`}
                  >
                    <Lock className="w-4 h-4" />
                    {submitting
                      ? CLOUD_FIRESTORE_PAUSED
                        ? 'Membuka Aplikasi...'
                        : 'Memverifikasi Akun...'
                      : 'Masuk'}
                  </button>

                  {/* Official Hairline Caption Below Button */}
                  <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400 pt-0.5">
                    <span className="h-px flex-1 bg-slate-200 dark:bg-slate-700" />
                    <span className="whitespace-nowrap">Isi User &amp; Password dengan benar</span>
                    <span className="h-px flex-1 bg-slate-200 dark:bg-slate-700" />
                  </div>
                </form>

                {/* Secondary Action Links */}
                <div className="pt-2 border-t border-slate-200 dark:border-slate-700/80 space-y-2 text-[11px]">
                  <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1">
                    <button
                      type="button"
                      onClick={() => {
                        setViewMode('register');
                        setRegError('');
                      }}
                      className="inline-flex items-center gap-1 font-semibold text-[#4c6885] dark:text-sky-400 hover:underline cursor-pointer"
                    >
                      <Building2 className="w-3.5 h-3.5" />
                      Daftar Sekolah Baru
                    </button>

                    {!license.isActive && (
                      <>
                        <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                          |
                        </span>
                        <button
                          type="button"
                          onClick={() => license.openActivationModal()}
                          className="inline-flex items-center gap-1 font-medium text-slate-700 dark:text-slate-300 hover:text-[#4c6885] dark:hover:text-sky-400 hover:underline cursor-pointer"
                        >
                          <KeyRound className="w-3.5 h-3.5" />
                          Aktivasi Lisensi
                        </button>
                      </>
                    )}

                    <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                      |
                    </span>
                    <button
                      type="button"
                      onClick={() => license.openSuperAdminModal()}
                      className="font-medium text-slate-600 dark:text-slate-400 hover:text-[#4c6885] dark:hover:text-sky-400 hover:underline cursor-pointer"
                    >
                      Super Admin
                    </button>
                  </div>

                  {/* Collapsible Demo Accounts Helper (hidden when school locked / licensed) */}
                  {!hideDemoElements && (
                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => setShowDemoAccounts((v) => !v)}
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600 dark:text-slate-400 hover:text-[#4c6885] dark:hover:text-sky-400 cursor-pointer"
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
                        <div className="border border-slate-200 dark:border-slate-700 rounded divide-y divide-slate-200 dark:divide-slate-700 max-h-36 overflow-y-auto">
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
                                className={`w-full text-left px-2.5 py-1.5 flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                                  isPicked
                                    ? 'bg-[#e6eef6] dark:bg-slate-800'
                                    : 'bg-white dark:bg-[#1e293b] hover:bg-slate-50 dark:hover:bg-slate-800/60'
                                }`}
                              >
                                <div className="min-w-0">
                                  <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                                    {u.nama}
                                  </p>
                                  <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                                    {roles.map((r) => ROLE_TAB_LABELS[r]).join(' + ')} ·{' '}
                                    {u.jabatan}
                                  </p>
                                </div>
                                <span className="text-[11px] font-mono font-semibold text-[#4c6885] dark:text-sky-400 shrink-0">
                                  {u.username}
                                </span>
                              </button>
                            );
                          })}
                          {accountsForActiveTab.length === 0 && (
                            <p className="px-3 py-3 text-xs text-slate-500 dark:text-slate-400 text-center">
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
              <form onSubmit={handleRegisterSubmit} className="space-y-3">
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-700">
                  <div>
                    <h2 className="text-sm font-bold text-slate-800 dark:text-white">
                      Daftar Sekolah Baru
                    </h2>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Struktur kelas, fase, dan mapel menyesuaikan jenjang.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setViewMode('login');
                      setRegError('');
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    Kembali
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Jenjang Sekolah
                    </label>
                    <select
                      value={regJenjang}
                      onChange={(e) => setRegJenjang(e.target.value as Jenjang)}
                      className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded focus:outline-none focus:border-[#5c7a99]"
                    >
                      <option value="PAUD">PAUD / TK</option>
                      <option value="SD">SD / MI</option>
                      <option value="SMP">SMP / MTs</option>
                      <option value="SMA">SMA / MA</option>
                      <option value="SMK">SMK / MAK</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      NPSN Sekolah
                    </label>
                    <input
                      type="text"
                      required
                      value={regNpsn}
                      onChange={(e) => setRegNpsn(e.target.value)}
                      placeholder="8 digit NPSN"
                      className="w-full px-2.5 py-1.5 text-xs font-mono bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded focus:outline-none focus:border-[#5c7a99]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Nama Satuan Pendidikan
                  </label>
                  <input
                    type="text"
                    required
                    value={regSchoolName}
                    onChange={(e) => setRegSchoolName(e.target.value)}
                    placeholder="Contoh: SMA PELITA BANGSA"
                    className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded focus:outline-none focus:border-[#5c7a99]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Nama Admin / Operator
                    </label>
                    <input
                      type="text"
                      required
                      value={regAdminName}
                      onChange={(e) => setRegAdminName(e.target.value)}
                      placeholder="Nama lengkap & gelar"
                      className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded focus:outline-none focus:border-[#5c7a99]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Kota / Kabupaten
                    </label>
                    <input
                      type="text"
                      value={regKota}
                      onChange={(e) => setRegKota(e.target.value)}
                      placeholder="Contoh: Kota Bandung"
                      className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded focus:outline-none focus:border-[#5c7a99]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Username Admin (Opsional)
                    </label>
                    <input
                      type="text"
                      value={regAdminUsername}
                      onChange={(e) => setRegAdminUsername(e.target.value)}
                      placeholder="Otomatis: admin_NPSN"
                      className="w-full px-2.5 py-1.5 text-xs font-mono bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded focus:outline-none focus:border-[#5c7a99]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Password / PIN Admin
                    </label>
                    <input
                      type="password"
                      value={regAdminPersonalPin}
                      onChange={(e) => setRegAdminPersonalPin(e.target.value)}
                      placeholder="Min. 4 karakter"
                      className="w-full px-2.5 py-1.5 text-xs font-mono bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded focus:outline-none focus:border-[#5c7a99]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    NIP / NUPTK Operator (Opsional)
                  </label>
                  <input
                    type="text"
                    value={regAdminNip}
                    onChange={(e) => setRegAdminNip(e.target.value)}
                    placeholder="-"
                    className="w-full px-2.5 py-1.5 text-xs font-mono bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded focus:outline-none focus:border-[#5c7a99]"
                  />
                </div>

                {isSchoolLocked && (
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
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
                      className="w-full px-2.5 py-1.5 text-xs font-mono bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded focus:outline-none focus:border-[#5c7a99]"
                    />
                  </div>
                )}

                {regError && (
                  <p className="text-xs font-medium text-red-600 dark:text-red-400">{regError}</p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className={`w-full py-2 px-4 ${primaryBtnClass} disabled:opacity-60 text-white text-xs font-semibold rounded transition-colors cursor-pointer`}
                >
                  {submitting
                    ? 'Menyiapkan Ruang Kerja Sekolah...'
                    : 'Daftarkan Sekolah & Masuk'}
                </button>
              </form>
            )}
          </section>
        </div>
      </main>

      {/* OFFICIAL e-RAPOR 2025.1 BOTTOM FOOTER BAR (Universal Semua Jenjang) */}
      <footer
        className={`${barToneClass} text-white border-t dark:border-slate-800 px-4 py-2 text-center text-[11px] shrink-0`}
      >
        <p className="font-medium leading-snug">
          Aplikasi e-Rapor | Versi 2025.1 | Kemendikdasmen
        </p>
        <p className="text-[10px] text-white/75 mt-0.5">{LICENSE_BRANDING.COPYRIGHT_TEXT}</p>
      </footer>
    </div>
  );
}
