import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  LayoutDashboard,
  Building2,
  BookMarked,
  Users,
  Lock,
  BookOpenCheck,
  ClipboardCheck,
  Award,
  CalendarCheck2,
  FileSpreadsheet,
  Printer,
  FileCheck2,
  Baby,
  LogOut,
  Menu,
  X,
  GraduationCap,
  FileUp,
  UserCheck,
  Briefcase,
  Sun,
  Moon,
  CalendarDays,
  QrCode,
  ScanLine,
  Activity,
  Compass,
  ShieldCheck,
  Wifi,
  WifiOff,
  RefreshCw,
  KeyRound,
  UserCog,
  Loader2,
} from 'lucide-react';
import {
  getUserAuthorizedRoles,
  ROLE_TAB_LABELS,
  useERaporStore,
} from './store/useERaporStore';
import { useTheme } from './hooks/useTheme';
import { SchoolActivationEvent, useLicenseManager } from './hooks/useLicenseManager';
import { LICENSE_BRANDING } from './utils/licenseConfig';
import { PWAInstallButton } from './components/common/PWAInstallButton';
import { SyncCenterPanel } from './components/sync/SyncCenterPanel';
import { DemoModeBanner } from './components/license/DemoModeBanner';
import { LicenseActivationModal } from './components/license/LicenseActivationModal';
import { SuperAdminLicenseModal } from './components/license/SuperAdminLicenseModal';
import { LoginScreen } from './components/LoginScreen';
import { ToastContainer } from './components/ToastContainer';
import { AdminDashboard } from './components/admin/AdminDashboard';
import { AdminSchoolIdentity } from './components/admin/AdminSchoolIdentity';
import { AdminMasterCPTP } from './components/admin/AdminMasterCPTP';
import { AdminTeacherPlotting } from './components/admin/AdminTeacherPlotting';
import { AdminFinalControl } from './components/admin/AdminFinalControl';
import { AdminDapodikImport } from './components/admin/AdminDapodikImport';
import { AdminStudentsRombel } from './components/admin/AdminStudentsRombel';
import { AdminSecurityPanel } from './components/admin/AdminSecurityPanel';
import { AdminGtkAccounts } from './components/admin/AdminGtkAccounts';
import { GuruPenilaianPanel } from './components/guru/GuruPenilaianPanel';
import { GuruEkskulPembinaPanel } from './components/guru/GuruEkskulPembinaPanel';
import { WaliMonitoringPanel } from './components/wali/WaliMonitoringPanel';
import { WaliEkskulP5Panel } from './components/wali/WaliEkskulP5Panel';
import { WaliAbsensiCatatanPanel } from './components/wali/WaliAbsensiCatatanPanel';
import { AbsensiHarianModule } from './components/wali/AbsensiHarianModule';
import { CetakKartuQrSiswa } from './components/qr/CetakKartuQrSiswa';
import { ScanQrAbsensiPanel } from './components/qr/ScanQrAbsensiPanel';
import { MonitoringQrAbsensiPanel } from './components/qr/MonitoringQrAbsensiPanel';
import { CetakRaporResmi } from './components/reports/CetakRaporResmi';
import { CetakSKL } from './components/reports/CetakSKL';
import { LegerNilaiKelas } from './components/reports/LegerNilaiKelas';
import { RaporNarasiPaud } from './components/reports/RaporNarasiPaud';
import { PklSmkModule } from './components/pkl/PklSmkModule';
import { UserRole } from './types/erapor';

interface NavItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  section: string;
}

const ROLE_MENUS: Record<UserRole, NavItem[]> = {
  ADMIN: [
    { id: 'dashboard', label: 'Ringkasan & Kurikulum', icon: LayoutDashboard, section: 'Utama' },
    { id: 'identitas', label: 'Identitas & Logo Kop', icon: Building2, section: 'Administrasi' },
    { id: 'manajemen-gtk', label: 'Manajemen Akun GTK & Penugasan', icon: UserCog, section: 'Administrasi' },
    { id: 'impor-dapodik', label: 'Impor Dapodik (CSV/Excel)', icon: FileUp, section: 'Administrasi' },
    { id: 'data-siswa', label: 'Data Siswa & Rombel', icon: UserCheck, section: 'Administrasi' },
    { id: 'master-cp', label: 'Master CP, TP & ATP', icon: BookMarked, section: 'Administrasi' },
    { id: 'plotting', label: 'Plotting Multi-Mapel', icon: Users, section: 'Administrasi' },
    { id: 'kontrol-final', label: 'Kontrol Final & Kunci', icon: Lock, section: 'Administrasi' },
    { id: 'keamanan', label: 'Keamanan & Mode Sekolah', icon: ShieldCheck, section: 'Administrasi' },
    { id: 'sinkronisasi', label: 'Sinkronisasi & Offline', icon: RefreshCw, section: 'Administrasi' },
    { id: 'kartu-qr', label: 'Cetak Kartu QR Siswa', icon: QrCode, section: 'Absensi & QR' },
    { id: 'scan-qr', label: 'Scan QR Absensi Kelas', icon: ScanLine, section: 'Absensi & QR' },
    { id: 'monitoring-qr', label: 'Monitoring QR & Rekap', icon: Activity, section: 'Absensi & QR' },
    { id: 'absensi-harian', label: 'Absensi Harian Siswa', icon: CalendarDays, section: 'Absensi & QR' },
    { id: 'cetak-rapor', label: 'Cetak Rapor Resmi', icon: Printer, section: 'Laporan & Khusus' },
    { id: 'cetak-skl', label: 'Surat Keterangan Lulus (SKL)', icon: FileCheck2, section: 'Laporan & Khusus' },
    { id: 'leger', label: 'Leger Nilai Kelas', icon: FileSpreadsheet, section: 'Laporan & Khusus' },
    { id: 'pkl-smk', label: 'PKL SMK (DU/DI)', icon: Briefcase, section: 'Laporan & Khusus' },
    { id: 'paud-narasi', label: 'Rapor Narasi PAUD', icon: Baby, section: 'Laporan & Khusus' },
  ],
  GURU: [
    { id: 'guru-nilai', label: 'Input Nilai Sumatif TP', icon: BookOpenCheck, section: 'Penilaian Mapel' },
    { id: 'scan-qr', label: 'Scan QR Absensi Kelas', icon: ScanLine, section: 'Penilaian Mapel' },
    { id: 'pkl-smk', label: 'Pembimbing PKL SMK', icon: Briefcase, section: 'Penilaian Mapel' },
    { id: 'sinkronisasi', label: 'Sinkronisasi & Offline', icon: RefreshCw, section: 'Referensi' },
    { id: 'monitoring-qr', label: 'Monitoring QR & Rekap', icon: Activity, section: 'Referensi' },
    { id: 'leger', label: 'Leger Nilai Kelas', icon: FileSpreadsheet, section: 'Referensi' },
    { id: 'paud-narasi', label: 'Rapor Narasi PAUD', icon: Baby, section: 'Modul Khusus' },
  ],
  WALI_KELAS: [
    { id: 'wali-monitoring', label: 'Monitoring Kelengkapan', icon: ClipboardCheck, section: 'Wali Kelas' },
    { id: 'wali-ekskul-p5', label: 'Ekskul Pramuka & P5', icon: Award, section: 'Wali Kelas' },
    { id: 'wali-absensi', label: 'Absensi & Kenaikan', icon: CalendarCheck2, section: 'Wali Kelas' },
    { id: 'pkl-smk', label: 'PKL SMK (DU/DI)', icon: Briefcase, section: 'Wali Kelas' },
    { id: 'sinkronisasi', label: 'Sinkronisasi & Offline', icon: RefreshCw, section: 'Wali Kelas' },
    { id: 'scan-qr', label: 'Scan QR Absensi Kelas', icon: ScanLine, section: 'Absensi & QR' },
    { id: 'kartu-qr', label: 'Cetak Kartu QR Siswa', icon: QrCode, section: 'Absensi & QR' },
    { id: 'monitoring-qr', label: 'Monitoring QR & Rekap', icon: Activity, section: 'Absensi & QR' },
    { id: 'absensi-harian', label: 'Absensi Harian Siswa', icon: CalendarDays, section: 'Absensi & QR' },
    { id: 'guru-nilai', label: 'Input Nilai Mapel Saya', icon: BookOpenCheck, section: 'Pengajaran' },
    { id: 'cetak-rapor', label: 'Cetak Rapor Resmi', icon: Printer, section: 'Laporan & Khusus' },
    { id: 'cetak-skl', label: 'Surat Keterangan Lulus (SKL)', icon: FileCheck2, section: 'Laporan & Khusus' },
    { id: 'leger', label: 'Leger Nilai Kelas', icon: FileSpreadsheet, section: 'Laporan & Khusus' },
    { id: 'paud-narasi', label: 'Rapor Narasi PAUD', icon: Baby, section: 'Laporan & Khusus' },
  ],
};

export default function App() {
  const store = useERaporStore();
  const { isDark, toggleTheme } = useTheme();
  const {
    state,
    currentUser,
    activeSessionRole,
    switchActiveSessionRole,
    toasts,
    dismissToast,
    logout,
    onlineStatus,
  } = store;
  const handleSchoolActivated = useCallback(
    (event: SchoolActivationEvent) => {
      if (!event.wasAlreadyActive) {
        store.purgeDemoDataOnActivation(event.npsn, event.namaSekolah);
      }
    },
    [store.purgeDemoDataOnActivation]
  );
  const license = useLicenseManager(state.school, store.pushToast, handleSchoolActivated);
  const pendingSyncCount = (state.syncQueue ?? []).filter((q) => q.status === 'PENDING').length;

  // Pastikan sekolah baru terdaftar / ACTIVE tidak menyimpan sisa siswa atau rombel contoh bawaan
  useEffect(() => {
    store.sanitizeLegacyDemoArtifactsIfActive(license.isActive);
  }, [license.isActive, state.school.npsn, store.sanitizeLegacyDemoArtifactsIfActive]);

  const [activeTab, setActiveTab] = useState<string>('dashboard');
  const [targetPrintClassId, setTargetPrintClassId] = useState<string | undefined>(undefined);
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);

  const authorizedRoles = useMemo(
    () => (currentUser ? getUserAuthorizedRoles(currentUser, state) : []),
    [currentUser, state]
  );

  const effectiveRole: UserRole = useMemo(() => {
    if (!currentUser) return 'GURU';
    if (activeSessionRole && authorizedRoles.includes(activeSessionRole)) {
      return activeSessionRole;
    }
    return authorizedRoles[0] ?? currentUser.role;
  }, [currentUser, activeSessionRole, authorizedRoles]);

  const menuItems = useMemo(() => {
    if (!currentUser) return [];

    const hasSmk =
      state.school.jenjang === 'SMK' || state.classes.some((c) => c.jenjang === 'SMK');
    const hasPaud =
      state.school.jenjang === 'PAUD' || state.classes.some((c) => c.jenjang === 'PAUD');
    const isPaudOnly =
      state.classes.length > 0 && state.classes.every((c) => c.jenjang === 'PAUD');

    const hasMapelAssignment = state.plottings.some((p) => p.teacherId === currentUser.id);
    const hasEkskulAssignment =
      Boolean(currentUser.isPembinaEkskul) ||
      state.ekskulPlottings.some((p) => p.teacherId === currentUser.id);
    const isKoordinatorP5 = Boolean(currentUser.isKoordinatorKokurikuler);

    let rawItems: NavItem[] = [];
    const seen = new Set<string>();
    const pushUnique = (item: NavItem) => {
      if (seen.has(item.id)) return;
      seen.add(item.id);
      rawItems.push(item);
    };

    if (effectiveRole === 'ADMIN') {
      ROLE_MENUS.ADMIN.forEach(pushUnique);
      if (hasMapelAssignment) {
        pushUnique({
          id: 'guru-nilai',
          label: 'Input Nilai Mapel Saya',
          icon: BookOpenCheck,
          section: 'Penugasan Saya',
        });
      }
      if (hasEkskulAssignment) {
        pushUnique({
          id: 'guru-ekskul',
          label: 'Input Nilai Pramuka / Ekskul',
          icon: Compass,
          section: 'Penugasan Saya',
        });
      }
    } else if (effectiveRole === 'WALI_KELAS') {
      // Logged in via [Wali Kelas] tab -> Opens directly into Wali Kelas & Cetak Rapor workspace
      pushUnique({
        id: 'wali-monitoring',
        label: 'Monitoring Kelengkapan',
        icon: ClipboardCheck,
        section: 'Wali Kelas',
      });
      pushUnique({
        id: 'wali-ekskul-p5',
        label: 'Ekskul Pramuka & P5',
        icon: Award,
        section: 'Wali Kelas',
      });
      pushUnique({
        id: 'wali-absensi',
        label: 'Absensi & Kenaikan',
        icon: CalendarCheck2,
        section: 'Wali Kelas',
      });
      if (hasSmk) {
        pushUnique({
          id: 'pkl-smk',
          label: 'PKL SMK (DU/DI)',
          icon: Briefcase,
          section: 'Wali Kelas',
        });
      }
      pushUnique({
        id: 'absensi-harian',
        label: 'Absensi Harian Siswa',
        icon: CalendarDays,
        section: 'Absensi & QR',
      });
      pushUnique({
        id: 'kartu-qr',
        label: 'Cetak Kartu QR Siswa',
        icon: QrCode,
        section: 'Absensi & QR',
      });
      pushUnique({
        id: 'scan-qr',
        label: 'Scan QR Absensi Kelas',
        icon: ScanLine,
        section: 'Absensi & QR',
      });
      pushUnique({
        id: 'monitoring-qr',
        label: 'Monitoring QR & Rekap',
        icon: Activity,
        section: 'Absensi & QR',
      });
      pushUnique({
        id: 'cetak-rapor',
        label: 'Cetak Rapor Resmi',
        icon: Printer,
        section: 'Laporan & Khusus',
      });
      pushUnique({
        id: 'cetak-skl',
        label: 'Surat Keterangan Lulus (SKL)',
        icon: FileCheck2,
        section: 'Laporan & Khusus',
      });
      pushUnique({
        id: 'leger',
        label: 'Leger Nilai Kelas',
        icon: FileSpreadsheet,
        section: 'Laporan & Khusus',
      });
      if (hasPaud) {
        pushUnique({
          id: 'paud-narasi',
          label: 'Rapor Narasi PAUD',
          icon: Baby,
          section: 'Laporan & Khusus',
        });
      }
      if (hasMapelAssignment) {
        pushUnique({
          id: 'guru-nilai',
          label: 'Input Nilai Mapel Saya',
          icon: BookOpenCheck,
          section: 'Pengajaran Saya',
        });
      }
      if (hasEkskulAssignment) {
        pushUnique({
          id: 'guru-ekskul',
          label: 'Input Nilai Pramuka / Ekskul',
          icon: Compass,
          section: 'Pengajaran Saya',
        });
      }
      pushUnique({
        id: 'sinkronisasi',
        label: 'Sinkronisasi & Offline',
        icon: RefreshCw,
        section: 'Sinkronisasi',
      });
    } else {
      // Logged in via [Guru Mapel] tab -> Opens directly into Input Nilai Sumatif TP workspace
      pushUnique({
        id: 'guru-nilai',
        label: 'Input Nilai Sumatif TP',
        icon: BookOpenCheck,
        section: 'Pengajaran Mapel',
      });
      if (hasEkskulAssignment) {
        pushUnique({
          id: 'guru-ekskul',
          label: 'Input Nilai Pramuka / Ekskul',
          icon: Compass,
          section: 'Pengajaran Mapel',
        });
      }
      pushUnique({
        id: 'scan-qr',
        label: 'Scan QR Absensi Kelas',
        icon: ScanLine,
        section: 'Pengajaran Mapel',
      });
      if (hasSmk) {
        pushUnique({
          id: 'pkl-smk',
          label: 'Pembimbing PKL SMK',
          icon: Briefcase,
          section: 'Pengajaran Mapel',
        });
      }
      if (isKoordinatorP5) {
        pushUnique({
          id: 'wali-ekskul-p5',
          label: 'Kokurikuler (P5) & Ekskul',
          icon: Award,
          section: 'Kokurikuler (P5)',
        });
      }
      pushUnique({
        id: 'leger',
        label: 'Leger Nilai Kelas',
        icon: FileSpreadsheet,
        section: 'Referensi & Sinkron',
      });
      if (hasPaud) {
        pushUnique({
          id: 'paud-narasi',
          label: 'Rapor Narasi PAUD',
          icon: Baby,
          section: 'Referensi & Sinkron',
        });
      }
      pushUnique({
        id: 'monitoring-qr',
        label: 'Monitoring QR & Rekap',
        icon: Activity,
        section: 'Referensi & Sinkron',
      });
      pushUnique({
        id: 'sinkronisasi',
        label: 'Sinkronisasi & Offline',
        icon: RefreshCw,
        section: 'Referensi & Sinkron',
      });
    }

    return rawItems.filter((item) => {
      if (item.id === 'pkl-smk' && !hasSmk) return false;
      if (item.id === 'paud-narasi' && !hasPaud) return false;
      if (
        isPaudOnly &&
        (item.id === 'cetak-rapor' ||
          item.id === 'cetak-skl' ||
          item.id === 'leger' ||
          item.id === 'wali-ekskul-p5')
      ) {
        return false;
      }
      return true;
    });
  }, [
    currentUser,
    effectiveRole,
    state.plottings,
    state.ekskulPlottings,
    state.school.jenjang,
    state.classes,
  ]);

  // Reset activeTab cleanly when switching effective workspace role or user
  useEffect(() => {
    if (!currentUser || menuItems.length === 0) return;
    setActiveTab(menuItems[0].id);
  }, [currentUser?.id, effectiveRole]);

  // Sync default tab when switching accounts or when role assignments change
  useEffect(() => {
    if (!currentUser || menuItems.length === 0) return;
    if (!menuItems.some((item) => item.id === activeTab)) {
      setActiveTab(menuItems[0].id);
    }
  }, [currentUser, menuItems, activeTab]);

  // Automatic idle session timeout for shared school devices when School Lock is active
  useEffect(() => {
    if (!currentUser) return;
    const sec = state.security;
    if (!sec?.schoolLockEnabled || !sec.idleTimeoutMinutes || sec.idleTimeoutMinutes <= 0) {
      return;
    }

    const timeoutMs = sec.idleTimeoutMinutes * 60 * 1000;
    let timerId = window.setTimeout(() => {
      logout(`Tidak ada aktivitas selama ${sec.idleTimeoutMinutes} menit.`);
    }, timeoutMs);

    const resetTimer = () => {
      window.clearTimeout(timerId);
      timerId = window.setTimeout(() => {
        logout(`Tidak ada aktivitas selama ${sec.idleTimeoutMinutes} menit.`);
      }, timeoutMs);
    };

    const events: (keyof WindowEventMap)[] = ['pointerdown', 'keydown', 'scroll'];
    events.forEach((ev) => window.addEventListener(ev, resetTimer, { passive: true }));

    return () => {
      window.clearTimeout(timerId);
      events.forEach((ev) => window.removeEventListener(ev, resetTimer));
    };
  }, [currentUser, state.security, logout]);

  if (store.isHydratingCloud) {
    return (
      <div className="min-h-screen bg-[#f6f8fb] dark:bg-[#0f172a] text-slate-900 dark:text-slate-100 flex flex-col items-center justify-center p-6">
        <div className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-xl px-8 py-7 shadow-sm max-w-sm w-full text-center space-y-3">
          <div className="w-11 h-11 rounded-xl bg-[#0d47a1] text-white flex items-center justify-center mx-auto">
            <Loader2 className="w-5 h-5 animate-spin" />
          </div>
          <h1 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            Menyinkronkan Data dari Server Cloud
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            Memuat profil satuan pendidikan, data master, nilai rapor, dan status lisensi terbaru...
          </p>
        </div>
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </div>
    );
  }

  if (!currentUser) {
    return (
      <>
        <LoginScreen
          store={store}
          license={license}
          isDark={isDark}
          onToggleTheme={toggleTheme}
        />
        {!license.isActive && (
          <LicenseActivationModal
            school={state.school}
            license={license}
            pushToast={store.pushToast}
          />
        )}
        <SuperAdminLicenseModal license={license} />
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  const sections = Array.from(new Set(menuItems.map((m) => m.section)));
  const currentMenu = menuItems.find((m) => m.id === activeTab) ?? menuItems[0];

  const handleNavigate = (tabId: string) => {
    setActiveTab(tabId);
    setMobileMenuOpen(false);
  };

  const handleOpenPrintRapor = (classId: string) => {
    setTargetPrintClassId(classId);
    const targetCls = state.classes.find((c) => c.id === classId);
    handleNavigate(targetCls?.jenjang === 'PAUD' ? 'paud-narasi' : 'cetak-rapor');
  };

  const handleOpenLeger = (classId: string) => {
    setTargetPrintClassId(classId);
    handleNavigate('leger');
  };

  const roleDisplayName =
    currentUser.role === 'ADMIN'
      ? 'Admin / Operator'
      : currentUser.role === 'WALI_KELAS'
      ? 'Wali Kelas'
      : 'Guru Mapel';

  return (
    <div className="min-h-screen bg-[#f6f8fb] dark:bg-[#0f172a] text-slate-900 dark:text-slate-100 flex transition-colors">
      {/* Mobile Backdrop */}
      {mobileMenuOpen && (
        <div
          className="no-print fixed inset-0 bg-slate-900/50 dark:bg-black/60 z-30 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Sidebar Navigation */}
      <aside
        className={`no-print fixed lg:sticky top-0 left-0 z-40 h-screen w-[264px] shrink-0 bg-white dark:bg-[#1e293b] border-r border-slate-200 dark:border-slate-700 flex flex-col transition-transform duration-200 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        {/* Brand */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#0d47a1] text-white flex items-center justify-center shrink-0">
              <GraduationCap className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-slate-900 dark:text-slate-100 leading-tight truncate">
                e-Rapor KM 2025.1
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">Kemendikdasmen</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="lg:hidden p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
            aria-label="Tutup menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Menu Sections */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          {sections.map((secName) => (
            <div key={secName}>
              <p className="px-3 mb-1.5 text-[11px] font-semibold text-slate-400 dark:text-slate-500">
                {secName}
              </p>
              <ul className="space-y-0.5">
                {menuItems
                  .filter((item) => item.section === secName)
                  .map((item) => {
                    const Icon = item.icon;
                    const isActive = activeTab === item.id;
                    return (
                      <li key={item.id}>
                        <button
                          type="button"
                          onClick={() => handleNavigate(item.id)}
                          className={`w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                            isActive
                              ? 'bg-[#0d47a1] text-white font-semibold'
                              : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
                          }`}
                        >
                          <Icon
                            className={`w-4 h-4 shrink-0 ${
                              isActive ? 'text-white' : 'text-slate-500 dark:text-slate-400'
                            }`}
                          />
                          <span className="truncate">{item.label}</span>
                        </button>
                      </li>
                    );
                  })}
              </ul>
            </div>
          ))}
        </nav>

        {/* Active User Footer + Own Multi-Role Workspace Switcher (only for roles authorized for THIS account) */}
        <div className="p-3.5 border-t border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 space-y-3">
          {authorizedRoles.length > 1 && (
            <div>
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                Ruang Tugas Akun Saya
              </p>
              <div
                className={`grid gap-1 bg-slate-200/70 dark:bg-slate-800 p-1 rounded-md ${
                  authorizedRoles.length === 2 ? 'grid-cols-2' : 'grid-cols-3'
                }`}
              >
                {authorizedRoles.map((roleOpt) => {
                  const selected = effectiveRole === roleOpt;
                  return (
                    <button
                      key={roleOpt}
                      type="button"
                      onClick={() => switchActiveSessionRole(roleOpt)}
                      className={`py-1 px-1.5 text-[11px] font-semibold rounded transition-colors truncate cursor-pointer ${
                        selected
                          ? 'bg-[#0d47a1] text-white'
                          : 'text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700'
                      }`}
                    >
                      {ROLE_TAB_LABELS[roleOpt]}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div
            className={`flex items-center justify-between gap-2 ${
              authorizedRoles.length > 1
                ? 'pt-2 border-t border-slate-200 dark:border-slate-700'
                : ''
            }`}
          >
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                {currentUser.nama}
              </p>
              <p
                className="text-[11px] text-slate-500 dark:text-slate-400 truncate"
                title={currentUser.jabatan || roleDisplayName}
              >
                Ruang {ROLE_TAB_LABELS[effectiveRole]} · {currentUser.jabatan || roleDisplayName}
              </p>
            </div>
            <button
              type="button"
              onClick={() => logout()}
              className="p-2 text-slate-500 dark:text-slate-400 hover:text-red-700 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50 rounded-md transition-colors shrink-0 cursor-pointer"
              title="Keluar ke halaman masuk"
              aria-label="Keluar"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>

          <div className="pt-2.5 border-t border-slate-200 dark:border-slate-700 space-y-2">
            {!license.isActive && (
              <button
                type="button"
                onClick={() => license.openActivationModal()}
                className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 text-[11px] font-semibold rounded-md border transition-colors cursor-pointer text-[#0d47a1] dark:text-blue-300 bg-[#e8f0fe] dark:bg-blue-950/50 border-blue-200 dark:border-blue-800 hover:bg-blue-100 dark:hover:bg-blue-900/50"
              >
                <span className="inline-flex items-center gap-1.5 truncate">
                  <KeyRound className="w-3.5 h-3.5 shrink-0" />
                  {license.effectiveStatus === 'PENDING_VERIFICATION'
                    ? 'Verifikasi DANA...'
                    : 'Aktivasi Lisensi 1 Thn'}
                </span>
              </button>
            )}
            <p className="text-[10px] leading-snug text-slate-500 dark:text-slate-400">
              {LICENSE_BRANDING.COPYRIGHT_TEXT}
            </p>
          </div>
        </div>
      </aside>

      {/* Main Content Workspace */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
        <header className="no-print sticky top-0 z-20 bg-white dark:bg-[#1e293b] border-b border-slate-200 dark:border-slate-700 px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-4 transition-colors">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-1.5 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white rounded-md border border-slate-200 dark:border-slate-700"
              aria-label="Buka menu navigasi"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 min-w-0 truncate">
              <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                {state.school.namaSekolah}
              </span>
              <span aria-hidden="true">/</span>
              <span className="text-[#0d47a1] dark:text-blue-400 font-medium truncate">
                {currentMenu?.label}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <div className="hidden xl:flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap font-mono tabular-nums mr-1">
              <span>Jenjang {state.school.jenjang}</span>
              <span aria-hidden="true">·</span>
              <span>TA {state.school.tahunAjaran}</span>
              <span aria-hidden="true">·</span>
              <span>Semester {state.school.semester}</span>
            </div>

            <button
              type="button"
              onClick={() => handleNavigate('sinkronisasi')}
              title={
                onlineStatus.isOnline
                  ? 'Koneksi Online — Buka Pusat Sinkronisasi & Offline'
                  : 'Mode Offline — Data tersimpan lokal & kiriman masuk antrean'
              }
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                onlineStatus.isOnline
                  ? 'text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 dark:hover:bg-emerald-900/50'
                  : 'text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/60 border-amber-300 dark:border-amber-700 hover:bg-amber-100 dark:hover:bg-amber-900/50'
              }`}
            >
              {onlineStatus.isOnline ? (
                <Wifi className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <WifiOff className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>{onlineStatus.isOnline ? 'Online' : 'Offline'}</span>
              {pendingSyncCount > 0 && (
                <span className="font-mono tabular-nums">
                  · {pendingSyncCount} Antrean
                </span>
              )}
            </button>

            <PWAInstallButton compact />

            <button
              type="button"
              onClick={toggleTheme}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title={isDark ? 'Beralih ke Mode Terang' : 'Beralih ke Mode Gelap (Nyaman Mata)'}
              aria-label={isDark ? 'Beralih ke Mode Terang' : 'Beralih ke Mode Gelap'}
            >
              {isDark ? (
                <>
                  <Sun className="w-3.5 h-3.5 text-amber-400" />
                  <span className="hidden sm:inline">Mode Terang</span>
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5 text-[#0d47a1]" />
                  <span className="hidden sm:inline">Mode Gelap</span>
                </>
              )}
            </button>
          </div>
        </header>

        {/* Commercial Demo Mode Banner (Hidden automatically when ACTIVE) */}
        <DemoModeBanner license={license} />

        {/* Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {activeTab === 'dashboard' && (
            <AdminDashboard store={store} onNavigate={handleNavigate} />
          )}
          {activeTab === 'identitas' && (
            <AdminSchoolIdentity store={store} license={license} />
          )}
          {activeTab === 'manajemen-gtk' && <AdminGtkAccounts store={store} />}
          {activeTab === 'impor-dapodik' && (
            <AdminDapodikImport
              store={store}
              onNavigate={handleNavigate}
              isLicenseActive={license.isActive}
            />
          )}
          {activeTab === 'data-siswa' && (
            <AdminStudentsRombel store={store} onNavigate={handleNavigate} />
          )}
          {activeTab === 'master-cp' && <AdminMasterCPTP store={store} />}
          {activeTab === 'plotting' && <AdminTeacherPlotting store={store} />}
          {activeTab === 'kontrol-final' && (
            <AdminFinalControl
              store={store}
              onOpenPrintRapor={handleOpenPrintRapor}
              onOpenLeger={handleOpenLeger}
            />
          )}
          {activeTab === 'keamanan' && <AdminSecurityPanel store={store} />}
          {activeTab === 'sinkronisasi' && (
            <SyncCenterPanel store={store} license={license} />
          )}
          {activeTab === 'guru-nilai' && <GuruPenilaianPanel store={store} />}
          {activeTab === 'guru-ekskul' && <GuruEkskulPembinaPanel store={store} />}
          {activeTab === 'wali-monitoring' && (
            <WaliMonitoringPanel
              store={store}
              onOpenLeger={handleOpenLeger}
              onOpenPrintRapor={handleOpenPrintRapor}
            />
          )}
          {activeTab === 'kartu-qr' && <CetakKartuQrSiswa store={store} />}
          {activeTab === 'scan-qr' && (
            <ScanQrAbsensiPanel store={store} onNavigate={handleNavigate} />
          )}
          {activeTab === 'monitoring-qr' && (
            <MonitoringQrAbsensiPanel store={store} onNavigate={handleNavigate} />
          )}
          {activeTab === 'absensi-harian' && (
            <AbsensiHarianModule store={store} onNavigate={handleNavigate} />
          )}
          {activeTab === 'wali-ekskul-p5' && <WaliEkskulP5Panel store={store} />}
          {activeTab === 'wali-absensi' && (
            <WaliAbsensiCatatanPanel store={store} onNavigate={handleNavigate} />
          )}
          {activeTab === 'cetak-rapor' && (
            <CetakRaporResmi
              store={store}
              license={license}
              initialClassId={targetPrintClassId}
            />
          )}
          {activeTab === 'cetak-skl' && (
            <CetakSKL
              store={store}
              license={license}
              initialClassId={targetPrintClassId}
            />
          )}
          {activeTab === 'leger' && (
            <LegerNilaiKelas
              store={store}
              license={license}
              initialClassId={targetPrintClassId}
            />
          )}
          {activeTab === 'pkl-smk' && (
            <PklSmkModule store={store} onOpenPrintRapor={handleOpenPrintRapor} />
          )}
          {activeTab === 'paud-narasi' && (
            <RaporNarasiPaud
              store={store}
              license={license}
              initialClassId={targetPrintClassId}
            />
          )}
        </main>

        {/* Permanent Dashboard Copyright Footer */}
        <footer className="no-print border-t border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-[#1e293b]/80 px-4 sm:px-6 lg:px-8 py-3 text-[11px] text-slate-500 dark:text-slate-400">
          <div className="max-w-[1440px] mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <span>{LICENSE_BRANDING.COPYRIGHT_TEXT}</span>
            <div className="flex items-center gap-3 whitespace-nowrap shrink-0">
              {!license.isActive && (
                <>
                  <button
                    type="button"
                    onClick={() => license.openActivationModal()}
                    className="text-[#0d47a1] dark:text-blue-400 hover:underline font-medium cursor-pointer"
                  >
                    Aktivasi Lisensi 1 Tahun
                  </button>
                  <span aria-hidden="true">·</span>
                </>
              )}
              {(!license.isActive || effectiveRole === 'ADMIN') && (
                <button
                  type="button"
                  onClick={() => license.openSuperAdminModal()}
                  className="text-slate-600 dark:text-slate-300 hover:text-[#0d47a1] dark:hover:text-blue-400 hover:underline font-medium cursor-pointer"
                >
                  Panel Super Admin
                </button>
              )}
            </div>
          </div>
        </footer>
      </div>

      {!license.isActive && (
        <LicenseActivationModal
          school={state.school}
          license={license}
          pushToast={store.pushToast}
        />
      )}
      <SuperAdminLicenseModal license={license} />
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
