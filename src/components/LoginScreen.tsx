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
import tutWuriEmblem from '../assets/images/tut_wuri_handayani_emblem_1797779337416.jpg';
import eraporCreativeArt from '../assets/images/erapor_nusantara_education_art_1797779338376.jpg';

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
  const [emblemImgError, setEmblemImgError] = useState<boolean>(false);
  const [artImgError, setArtImgError] = useState<boolean>(false);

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
  const barToneClass = 'bg-[#16318c] dark:bg-[#0c1f4a] border-[#0f256d]';
  const primaryBtnClass = 'bg-[#134686] hover:bg-[#0e3566] dark:bg-[#1d5ca8] dark:hover:bg-[#164a8a]';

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
    <div className="min-h-screen flex flex-col bg-[#e6edf5] dark:bg-[#0b1526] text-slate-900 dark:text-slate-100 transition-colors">
      {/* FULL-WIDTH ROYAL BLUE TOP NAVBAR */}
      <header
        className={`h-11 sm:h-12 ${barToneClass} text-white border-b dark:border-slate-800 px-3 sm:px-5 flex items-center justify-between gap-3 shrink-0 shadow-xs`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-7 h-7 rounded-full bg-white text-[#134686] flex items-center justify-center shrink-0 overflow-hidden p-0.5 shadow-2xs">
            {!emblemImgError ? (
              <img
                src={tutWuriEmblem}
                alt="Lambang Tut Wuri Handayani"
                referrerPolicy="no-referrer"
                onError={() => setEmblemImgError(true)}
                className="w-full h-full object-cover rounded-full"
              />
            ) : (
              <GraduationCap className="w-4 h-4" />
            )}
          </div>
          <div className="hidden md:flex flex-col leading-none pr-2 border-r border-white/25">
            <span className="text-xs font-extrabold tracking-tight">
              <span className="text-sky-200">Kemendik</span>
              <span className="text-amber-300">dasmen</span>
            </span>
            <span className="text-[9px] text-blue-100/80 mt-0.5">
              Kurikulum Merdeka 2025.1
            </span>
          </div>
          <span className="text-sm font-extrabold tracking-tight text-white truncate">
            Aplikasi <span className="text-amber-300">e-Rapor</span>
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

      {/* COMPACT CENTERED 2-BELAHAN SPLIT CARD (Bukan 1 Layar Penuh: Foto + Tulisan e-Rapor Kuning di Kiri, Menu Login Sejajar di Kanan) */}
      <main className="flex-1 flex items-center justify-center px-3 py-4 sm:px-5 sm:py-6">
        <div className="w-full max-w-[960px] grid grid-cols-1 sm:grid-cols-12 rounded-xl overflow-hidden shadow-lg border border-slate-300/80 dark:border-slate-700/80 bg-white dark:bg-[#172338]">
          {/* BELAHAN KIRI (Foto Kreasi + Lambang Tut Wuri Handayani + Tulisan e-Rapor Kuning DI DALAM FOTO, Sejajar dengan Login) */}
          <section className="sm:col-span-6 md:col-span-7 relative min-h-[240px] sm:min-h-full overflow-hidden flex flex-col justify-between bg-[#0b274d] text-white">
            {/* Full-Bleed Foto Kreasi Pendidikan */}
            {!artImgError ? (
              <img
                src={eraporCreativeArt}
                alt="Kreasi Ilustrasi Digital Pendidikan Indonesia e-Rapor Kurikulum Merdeka"
                referrerPolicy="no-referrer"
                onError={() => setArtImgError(true)}
                className="absolute inset-0 w-full h-full object-cover object-center"
              />
            ) : (
              <div className="absolute inset-0 bg-gradient-to-br from-[#134686] via-[#0e3263] to-[#071a36]" />
            )}

            {/* Scrim Gradasi Biru agar Lambang & Tulisan Kuning e-Rapor Jelas & Tajam di Dalam Foto */}
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-b from-[#071d42]/82 via-[#09234f]/42 to-[#061836]/88"
            />

            {/* Bagian Atas di Dalam Foto: Lambang Tut Wuri Handayani + Kemendikdasmen */}
            <div className="relative z-10 px-4 pt-4 sm:px-5 sm:pt-5 flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 sm:w-13 sm:h-13 rounded-full bg-white p-0.5 shadow-md ring-2 ring-amber-300/70 flex items-center justify-center shrink-0 overflow-hidden">
                  {!emblemImgError ? (
                    <img
                      src={tutWuriEmblem}
                      alt="Lambang Tut Wuri Handayani"
                      referrerPolicy="no-referrer"
                      onError={() => setEmblemImgError(true)}
                      className="w-full h-full object-cover rounded-full"
                    />
                  ) : (
                    <GraduationCap className="w-6 h-6 text-[#134686]" />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-base sm:text-lg font-black tracking-tight leading-none drop-shadow-xs">
                    <span className="text-sky-200">Kemendik</span>
                    <span className="text-amber-300">dasmen</span>
                  </p>
                  <p className="text-[10px] sm:text-[11px] font-semibold text-white/90 mt-0.5 truncate">
                    Kementerian Pendidikan Dasar dan Menengah
                  </p>
                </div>
              </div>

              {!isDemoPlaceholderSchool && state.school.logoKiri ? (
                <div
                  className="w-10 h-10 rounded-lg bg-white/95 p-1 shadow-md flex items-center justify-center shrink-0"
                  title={displayedSchoolName}
                >
                  <img
                    src={state.school.logoKiri}
                    alt="Logo Satuan Pendidikan"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain"
                  />
                </div>
              ) : (
                <div className="hidden md:block text-right shrink-0">
                  <p className="text-[9px] font-extrabold tracking-wide text-amber-200">
                    #PENDIDIKAN BERMUTU
                  </p>
                  <p className="text-[9px] font-semibold text-sky-100/90">
                    UNTUK SEMUA
                  </p>
                </div>
              )}
            </div>

            {/* Bagian Tengah di Dalam Foto: Tulisan Aplikasi e-Rapor Warna Kuning */}
            <div className="relative z-10 px-4 py-5 sm:px-5 sm:py-6 flex flex-col justify-center space-y-2">
              <div className="inline-flex items-center gap-2.5">
                <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-[#134686]/90 border border-amber-300/60 text-white flex flex-col items-center justify-center shrink-0 shadow-md">
                  <span className="text-[8px] font-extrabold tracking-tight leading-none text-amber-300">
                    e-RAPOR
                  </span>
                  <span className="text-[7px] font-bold text-sky-200 leading-none mt-0.5">
                    2025.1
                  </span>
                </div>
                <p className="text-xl sm:text-2xl font-black tracking-tight text-white drop-shadow">
                  Aplikasi
                </p>
              </div>

              <div className="leading-none">
                <h2 className="text-3xl sm:text-4xl font-black tracking-tight drop-shadow-md">
                  <span className="text-sky-300">e-</span>
                  <span className="text-amber-300">Rapor</span>
                </h2>
                <div className="flex items-center gap-2 mt-2">
                  <div className="flex items-center gap-1" aria-hidden="true">
                    <span className="w-1.5 h-3 -skew-x-18 bg-sky-300 inline-block" />
                    <span className="w-1.5 h-3 -skew-x-18 bg-sky-300/80 inline-block" />
                    <span className="w-1.5 h-3 -skew-x-18 bg-amber-300 inline-block" />
                    <span className="w-1.5 h-3 -skew-x-18 bg-amber-300/75 inline-block" />
                  </div>
                  <span className="text-xs sm:text-sm font-extrabold text-amber-200 tracking-wide drop-shadow-xs">
                    Versi 2025.1
                  </span>
                </div>
              </div>

              <p className="text-[11px] sm:text-xs font-medium text-sky-100/95 leading-snug max-w-[320px] drop-shadow-xs">
                Kurikulum Merdeka Semua Jenjang · PAUD · SD · SMP · SMA · SMK
              </p>
            </div>

            {/* Bagian Bawah di Dalam Foto: Info Sekolah & Tahun Ajaran */}
            <div className="relative z-10 px-4 py-2 sm:px-5 bg-[#061836]/80 border-t border-white/15 flex items-center justify-between gap-2 text-[11px] text-sky-100">
              <span className="truncate font-medium">
                <strong className="text-white">{displayedSchoolName}</strong>
                {!isDemoPlaceholderSchool && state.school.npsn
                  ? ` · NPSN ${state.school.npsn}`
                  : ''}{' '}
                · <strong className="text-amber-300">{selectedJenjang}</strong>
              </span>
              <span className="font-mono tabular-nums text-white/90 shrink-0">
                TA {state.school.tahunAjaran} · {selectedSemester}
              </span>
            </div>
          </section>

          {/* BELAHAN KANAN (Menu Login Sejajar Berdampingan Langsung dengan Foto) */}
          <section className="sm:col-span-6 md:col-span-5 bg-white dark:bg-[#172338] px-4 py-4 sm:px-5 sm:py-5 flex flex-col justify-center">
            {viewMode === 'login' ? (
              <div className="space-y-3">
                {/* Compact Centered MASUK Title + Hairline Subtitle */}
                <div className="text-center space-y-1">
                  <div className="inline-flex items-center justify-center gap-2 text-[#16368c] dark:text-slate-100">
                    <LogIn className="w-4 h-4 text-[#16368c] dark:text-sky-400" />
                    <h1 className="text-base font-bold uppercase tracking-wide">Masuk</h1>
                  </div>
                  <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                    <span className="h-px flex-1 bg-slate-200 dark:bg-slate-700" />
                    <span className="whitespace-nowrap">
                      Silakan masuk untuk memulai aplikasi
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

                {/* COMPACT HORIZONTAL INPUT-GROUP LOGIN FORM */}
                <form onSubmit={handleLoginSubmit} className="space-y-2.5">
                  {/* 1. Username */}
                  <div>
                    <div className="flex items-stretch border border-slate-300 dark:border-slate-600 rounded-md overflow-hidden focus-within:border-[#134686] focus-within:ring-1 focus-within:ring-[#134686]">
                      <label
                        htmlFor="login-identifier"
                        className="w-[82px] shrink-0 bg-slate-100 dark:bg-slate-800 border-r border-slate-300 dark:border-slate-600 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 flex items-center"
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
                        className="flex-1 min-w-0 px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none"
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

                  {/* 2. Password + Eye Toggle */}
                  <div>
                    <div className="flex items-stretch border border-slate-300 dark:border-slate-600 rounded-md overflow-hidden focus-within:border-[#134686] focus-within:ring-1 focus-within:ring-[#134686]">
                      <label
                        htmlFor="login-password"
                        className="w-[82px] shrink-0 bg-slate-100 dark:bg-slate-800 border-r border-slate-300 dark:border-slate-600 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 flex items-center"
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
                        className="flex-1 min-w-0 px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none"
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
                  <div className="flex items-stretch border border-slate-300 dark:border-slate-600 rounded-md overflow-hidden focus-within:border-[#134686] focus-within:ring-1 focus-within:ring-[#134686]">
                    <label
                      htmlFor="login-role"
                      className="w-[82px] shrink-0 bg-slate-100 dark:bg-slate-800 border-r border-slate-300 dark:border-slate-600 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 flex items-center"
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
                      className="flex-1 min-w-0 px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none cursor-pointer"
                    >
                      {ROLE_OPTIONS.map((opt) => (
                        <option key={opt.role} value={opt.role}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* 4. Sekolah : (Menampilkan Nama Sekolah + Pilihan Semua Jenjang) */}
                  <div className="flex items-stretch border border-slate-300 dark:border-slate-600 rounded-md overflow-hidden focus-within:border-[#134686] focus-within:ring-1 focus-within:ring-[#134686]">
                    <label
                      htmlFor="login-jenjang"
                      className="w-[82px] shrink-0 bg-slate-100 dark:bg-slate-800 border-r border-slate-300 dark:border-slate-600 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 flex items-center"
                    >
                      Sekolah :
                    </label>
                    {!isDemoPlaceholderSchool ? (
                      <>
                        <div
                          className="flex-1 min-w-0 px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-slate-900/70 text-slate-800 dark:text-slate-200 font-medium truncate flex items-center"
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
                          className="shrink-0 px-2 py-1.5 text-xs font-semibold bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 border-l border-slate-300 dark:border-slate-600 focus:outline-none cursor-pointer"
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
                        className="flex-1 min-w-0 px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-medium focus:outline-none cursor-pointer"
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
                  <div className="flex items-stretch border border-slate-300 dark:border-slate-600 rounded-md overflow-hidden focus-within:border-[#134686] focus-within:ring-1 focus-within:ring-[#134686]">
                    <label
                      htmlFor="login-semester"
                      className="w-[82px] shrink-0 bg-slate-100 dark:bg-slate-800 border-r border-slate-300 dark:border-slate-600 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 flex items-center"
                    >
                      Semester
                    </label>
                    <select
                      id="login-semester"
                      value={selectedSemester}
                      onChange={(e) => setSelectedSemester(e.target.value as Semester)}
                      className="flex-1 min-w-0 px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none cursor-pointer"
                    >
                      <option value="Ganjil">{state.school.tahunAjaran} Ganjil</option>
                      <option value="Genap">{state.school.tahunAjaran} Genap</option>
                    </select>
                  </div>

                  {loginError && (
                    <div className="p-2 rounded-md bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-700 text-xs font-medium text-amber-900 dark:text-amber-200 flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700 dark:text-amber-400" />
                      <span>{loginError}</span>
                    </div>
                  )}

                  {/* Official Masuk Button */}
                  <button
                    type="submit"
                    disabled={submitting}
                    className={`w-full inline-flex items-center justify-center gap-2 py-2 px-4 ${primaryBtnClass} disabled:opacity-60 text-white text-sm font-semibold rounded-md shadow-xs transition-colors cursor-pointer`}
                  >
                    <Lock className="w-4 h-4" />
                    {submitting
                      ? CLOUD_FIRESTORE_PAUSED
                        ? 'Membuka Aplikasi...'
                        : 'Memverifikasi Akun...'
                      : 'Masuk'}
                  </button>

                  {/* Hairline Caption Below Button */}
                  <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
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
              /* Pendaftaran Satuan Pendidikan Baru Form (Compact 2-Column Grid) */
              <form onSubmit={handleRegisterSubmit} className="space-y-2">
                <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-slate-200 dark:border-slate-700">
                  <div>
                    <h2 className="text-sm font-bold text-slate-800 dark:text-white leading-tight">
                      Daftar Sekolah Baru
                    </h2>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Struktur kelas, fase, &amp; mapel otomatis ikut jenjang.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setViewMode('login');
                      setRegError('');
                    }}
                    className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    Kembali
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-0.5">
                      Jenjang Sekolah
                    </label>
                    <select
                      value={regJenjang}
                      onChange={(e) => setRegJenjang(e.target.value as Jenjang)}
                      className="w-full px-2 py-1.5 text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded focus:outline-none focus:border-[#134686]"
                    >
                      <option value="PAUD">PAUD / TK</option>
                      <option value="SD">SD / MI</option>
                      <option value="SMP">SMP / MTs</option>
                      <option value="SMA">SMA / MA</option>
                      <option value="SMK">SMK / MAK</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-0.5">
                      NPSN Sekolah
                    </label>
                    <input
                      type="text"
                      required
                      value={regNpsn}
                      onChange={(e) => setRegNpsn(e.target.value)}
                      placeholder="8 digit NPSN"
                      className="w-full px-2 py-1.5 text-xs font-mono bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded focus:outline-none focus:border-[#134686]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-0.5">
                    Nama Satuan Pendidikan
                  </label>
                  <input
                    type="text"
                    required
                    value={regSchoolName}
                    onChange={(e) => setRegSchoolName(e.target.value)}
                    placeholder="Contoh: SMA PELITA BANGSA"
                    className="w-full px-2 py-1.5 text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded focus:outline-none focus:border-[#134686]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-0.5">
                      Nama Admin / Operator
                    </label>
                    <input
                      type="text"
                      required
                      value={regAdminName}
                      onChange={(e) => setRegAdminName(e.target.value)}
                      placeholder="Nama & gelar"
                      className="w-full px-2 py-1.5 text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded focus:outline-none focus:border-[#134686]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-0.5">
                      Kota / Kabupaten
                    </label>
                    <input
                      type="text"
                      value={regKota}
                      onChange={(e) => setRegKota(e.target.value)}
                      placeholder="Contoh: Bandung"
                      className="w-full px-2 py-1.5 text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded focus:outline-none focus:border-[#134686]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-0.5">
                      Username Admin
                    </label>
                    <input
                      type="text"
                      value={regAdminUsername}
                      onChange={(e) => setRegAdminUsername(e.target.value)}
                      placeholder="Auto: admin_NPSN"
                      className="w-full px-2 py-1.5 text-xs font-mono bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded focus:outline-none focus:border-[#134686]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-0.5">
                      Password / PIN Admin
                    </label>
                    <input
                      type="password"
                      value={regAdminPersonalPin}
                      onChange={(e) => setRegAdminPersonalPin(e.target.value)}
                      placeholder="Min. 4 karakter"
                      className="w-full px-2 py-1.5 text-xs font-mono bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded focus:outline-none focus:border-[#134686]"
                    />
                  </div>
                </div>

                <div className={isSchoolLocked ? 'grid grid-cols-2 gap-2' : ''}>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-0.5">
                      NIP / NUPTK (Opsional)
                    </label>
                    <input
                      type="text"
                      value={regAdminNip}
                      onChange={(e) => setRegAdminNip(e.target.value)}
                      placeholder="-"
                      className="w-full px-2 py-1.5 text-xs font-mono bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded focus:outline-none focus:border-[#134686]"
                    />
                  </div>

                  {isSchoolLocked && (
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-0.5">
                        PIN Admin Aktif
                      </label>
                      <input
                        type="password"
                        required
                        value={regLockPin}
                        onChange={(e) => {
                          setRegLockPin(e.target.value);
                          setRegError('');
                        }}
                        placeholder="PIN verifikasi..."
                        className="w-full px-2 py-1.5 text-xs font-mono bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded focus:outline-none focus:border-[#134686]"
                      />
                    </div>
                  )}
                </div>

                {regError && (
                  <p className="text-xs font-medium text-red-600 dark:text-red-400">{regError}</p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className={`w-full py-2 px-4 ${primaryBtnClass} disabled:opacity-60 text-white text-xs font-semibold rounded-md transition-colors cursor-pointer`}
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

      {/* FULL-WIDTH DEEP BLUE BOTTOM FOOTER BAR */}
      <footer className="bg-[#0d3b75] dark:bg-[#091c38] text-white border-t border-[#0a2f5e] dark:border-slate-800 px-4 py-2 text-center text-[11px] shrink-0">
        <p className="font-medium leading-snug">
          Aplikasi e-Rapor · Versi 2025.1 · Kemendikdasmen
          <span className="hidden sm:inline text-white/75">
            {' '}
            | {LICENSE_BRANDING.COPYRIGHT_TEXT}
          </span>
        </p>
        <p className="sm:hidden text-[10px] text-white/75 mt-0.5">
          {LICENSE_BRANDING.COPYRIGHT_TEXT}
        </p>
      </footer>
    </div>
  );
}
