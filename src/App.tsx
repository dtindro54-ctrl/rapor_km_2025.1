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
  ChevronDown,
  ChevronRight,
  FolderOpen,
  Home,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Palette,
  Info,
  Check,
} from 'lucide-react';
import {
  getUserAuthorizedRoles,
  ROLE_TAB_LABELS,
  useERaporStore,
} from './store/useERaporStore';
import { useTheme } from './hooks/useTheme';
import {
  HEADER_COLOR_OPTIONS,
  SIDEBAR_COLOR_OPTIONS,
  useERaporAppearance,
} from './hooks/useERaporAppearance';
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
import { GuruDashboard } from './components/guru/GuruDashboard';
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
  direct?: boolean;
}

// Susunan menu resmi bergaya e-Rapor Kemendikdasmen (Dashboard -> Data Master/Referensi -> Kurikulum -> Penilaian -> Presensi -> Cetak Rapor -> Pengaturan)
const ROLE_MENUS: Record<UserRole, NavItem[]> = {
  ADMIN: [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, section: 'Utama', direct: true },
    { id: 'identitas', label: 'Identitas & Logo Kop', icon: Building2, section: 'Referensi & Data Master' },
    { id: 'manajemen-gtk', label: 'Data GTK & Penugasan', icon: UserCog, section: 'Referensi & Data Master' },
    { id: 'data-siswa', label: 'Data Siswa & Rombel', icon: UserCheck, section: 'Referensi & Data Master' },
    { id: 'plotting', label: 'Plotting Guru Multi-Mapel', icon: Users, section: 'Referensi & Data Master' },
    { id: 'impor-dapodik', label: 'Impor Dapodik (CSV/Excel)', icon: FileUp, section: 'Integrasi & Sinkronisasi' },
    { id: 'sinkronisasi', label: 'Sinkronisasi & Offline', icon: RefreshCw, section: 'Integrasi & Sinkronisasi' },
    { id: 'master-cp', label: 'Master CP, TP & ATP', icon: BookMarked, section: 'Kurikulum & Penilaian' },
    { id: 'kontrol-final', label: 'Kontrol Final & Kunci Nilai', icon: Lock, section: 'Kurikulum & Penilaian' },
    { id: 'pkl-smk', label: 'PKL SMK (DU/DI)', icon: Briefcase, section: 'Kurikulum & Penilaian' },
    { id: 'absensi-harian', label: 'Absensi Harian Siswa', icon: CalendarDays, section: 'Presensi & Kartu QR' },
    { id: 'kartu-qr', label: 'Cetak Kartu QR Siswa', icon: QrCode, section: 'Presensi & Kartu QR' },
    { id: 'scan-qr', label: 'Scan QR Absensi Kelas', icon: ScanLine, section: 'Presensi & Kartu QR' },
    { id: 'monitoring-qr', label: 'Monitoring QR & Rekap', icon: Activity, section: 'Presensi & Kartu QR' },
    { id: 'leger', label: 'Leger Nilai Kelas', icon: FileSpreadsheet, section: 'Cetak Laporan & Rapor' },
    { id: 'cetak-rapor', label: 'Cetak Rapor Resmi', icon: Printer, section: 'Cetak Laporan & Rapor' },
    { id: 'cetak-skl', label: 'Surat Keterangan Lulus (SKL)', icon: FileCheck2, section: 'Cetak Laporan & Rapor' },
    { id: 'paud-narasi', label: 'Rapor Narasi PAUD', icon: Baby, section: 'Cetak Laporan & Rapor' },
    { id: 'keamanan', label: 'Keamanan & Mode Sekolah', icon: ShieldCheck, section: 'Pengaturan Sistem' },
  ],
  GURU: [
    { id: 'guru-dashboard', label: 'Dashboard', icon: LayoutDashboard, section: 'Utama', direct: true },
    { id: 'guru-nilai', label: 'Input Nilai Sumatif TP', icon: BookOpenCheck, section: 'Penilaian & Pengajaran' },
    { id: 'pkl-smk', label: 'Pembimbing PKL SMK', icon: Briefcase, section: 'Penilaian & Pengajaran' },
    { id: 'scan-qr', label: 'Scan QR Absensi Kelas', icon: ScanLine, section: 'Presensi & QR Kelas' },
    { id: 'monitoring-qr', label: 'Monitoring QR & Rekap', icon: Activity, section: 'Presensi & QR Kelas' },
    { id: 'leger', label: 'Leger Nilai Kelas', icon: FileSpreadsheet, section: 'Laporan & Sinkronisasi' },
    { id: 'paud-narasi', label: 'Rapor Narasi PAUD', icon: Baby, section: 'Laporan & Sinkronisasi' },
    { id: 'sinkronisasi', label: 'Sinkronisasi & Offline', icon: RefreshCw, section: 'Laporan & Sinkronisasi' },
  ],
  WALI_KELAS: [
    { id: 'wali-monitoring', label: 'Dashboard Wali Kelas', icon: LayoutDashboard, section: 'Utama', direct: true },
    { id: 'wali-ekskul-p5', label: 'Ekskul Pramuka & P5', icon: Award, section: 'Input Data Wali Kelas' },
    { id: 'wali-absensi', label: 'Absensi & Kenaikan Kelas', icon: CalendarCheck2, section: 'Input Data Wali Kelas' },
    { id: 'pkl-smk', label: 'PKL SMK (DU/DI)', icon: Briefcase, section: 'Input Data Wali Kelas' },
    { id: 'absensi-harian', label: 'Absensi Harian Siswa', icon: CalendarDays, section: 'Presensi & Kartu QR' },
    { id: 'kartu-qr', label: 'Cetak Kartu QR Siswa', icon: QrCode, section: 'Presensi & Kartu QR' },
    { id: 'scan-qr', label: 'Scan QR Absensi Kelas', icon: ScanLine, section: 'Presensi & Kartu QR' },
    { id: 'monitoring-qr', label: 'Monitoring QR & Rekap', icon: Activity, section: 'Presensi & Kartu QR' },
    { id: 'leger', label: 'Leger Nilai Kelas', icon: FileSpreadsheet, section: 'Cetak Rapor & Leger' },
    { id: 'cetak-rapor', label: 'Cetak Rapor Resmi', icon: Printer, section: 'Cetak Rapor & Leger' },
    { id: 'cetak-skl', label: 'Surat Keterangan Lulus (SKL)', icon: FileCheck2, section: 'Cetak Rapor & Leger' },
    { id: 'paud-narasi', label: 'Rapor Narasi PAUD', icon: Baby, section: 'Cetak Rapor & Leger' },
    { id: 'guru-nilai', label: 'Input Nilai Mapel Saya', icon: BookOpenCheck, section: 'Pengajaran & Sinkronisasi' },
    { id: 'sinkronisasi', label: 'Sinkronisasi & Offline', icon: RefreshCw, section: 'Pengajaran & Sinkronisasi' },
  ],
};

const SECTION_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  'Referensi & Data Master': Building2,
  'Integrasi & Sinkronisasi': RefreshCw,
  'Kurikulum & Penilaian': BookMarked,
  'Presensi & Kartu QR': QrCode,
  'Presensi & QR Kelas': QrCode,
  'Cetak Laporan & Rapor': Printer,
  'Cetak Rapor & Leger': Printer,
  'Pengaturan Sistem': ShieldCheck,
  'Penugasan Saya': BookOpenCheck,
  'Input Data Wali Kelas': ClipboardCheck,
  'Pengajaran & Sinkronisasi': BookOpenCheck,
  'Penilaian & Pengajaran': BookOpenCheck,
  'Kokurikuler (P5)': Award,
  'Laporan & Sinkronisasi': FileSpreadsheet,
};

export default function App() {
  const store = useERaporStore();
  const { isDark, setTheme, toggleTheme } = useTheme();
  const {
    state,
    currentUser,
    activeSessionRole,
    switchActiveSessionRole,
    toasts,
    dismissToast,
    logout,
    refreshFromCloud,
    onlineStatus,
  } = store;
  const appearance = useERaporAppearance(state.school.jenjang);
  const [refreshingCloud, setRefreshingCloud] = useState<boolean>(false);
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
  const [targetPlottingId, setTargetPlottingId] = useState<string | undefined>(undefined);
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(false);
  const [userMenuOpen, setUserMenuOpen] = useState<boolean>(false);
  const [appearanceDrawerOpen, setAppearanceDrawerOpen] = useState<boolean>(false);
  const [infoModalOpen, setInfoModalOpen] = useState<boolean>(false);
  // Keep sidebar clean like official e-Rapor 2025 Kemendikdasmen: only primary group open by default
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({
    'Referensi & Data Master': true,
    'Input Data Wali Kelas': true,
    'Penilaian & Pengajaran': true,
  });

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

    const rawItems: NavItem[] = [];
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
      pushUnique({
        id: 'wali-monitoring',
        label: 'Dashboard Wali Kelas',
        icon: LayoutDashboard,
        section: 'Utama',
        direct: true,
      });
      pushUnique({
        id: 'wali-ekskul-p5',
        label: 'Ekskul Pramuka & P5',
        icon: Award,
        section: 'Input Data Wali Kelas',
      });
      pushUnique({
        id: 'wali-absensi',
        label: 'Absensi & Kenaikan Kelas',
        icon: CalendarCheck2,
        section: 'Input Data Wali Kelas',
      });
      if (hasSmk) {
        pushUnique({
          id: 'pkl-smk',
          label: 'PKL SMK (DU/DI)',
          icon: Briefcase,
          section: 'Input Data Wali Kelas',
        });
      }
      pushUnique({
        id: 'absensi-harian',
        label: 'Absensi Harian Siswa',
        icon: CalendarDays,
        section: 'Presensi & Kartu QR',
      });
      pushUnique({
        id: 'kartu-qr',
        label: 'Cetak Kartu QR Siswa',
        icon: QrCode,
        section: 'Presensi & Kartu QR',
      });
      pushUnique({
        id: 'scan-qr',
        label: 'Scan QR Absensi Kelas',
        icon: ScanLine,
        section: 'Presensi & Kartu QR',
      });
      pushUnique({
        id: 'monitoring-qr',
        label: 'Monitoring QR & Rekap',
        icon: Activity,
        section: 'Presensi & Kartu QR',
      });
      pushUnique({
        id: 'leger',
        label: 'Leger Nilai Kelas',
        icon: FileSpreadsheet,
        section: 'Cetak Rapor & Leger',
      });
      pushUnique({
        id: 'cetak-rapor',
        label: 'Cetak Rapor Resmi',
        icon: Printer,
        section: 'Cetak Rapor & Leger',
      });
      pushUnique({
        id: 'cetak-skl',
        label: 'Surat Keterangan Lulus (SKL)',
        icon: FileCheck2,
        section: 'Cetak Rapor & Leger',
      });
      if (hasPaud) {
        pushUnique({
          id: 'paud-narasi',
          label: 'Rapor Narasi PAUD',
          icon: Baby,
          section: 'Cetak Rapor & Leger',
        });
      }
      if (hasMapelAssignment) {
        pushUnique({
          id: 'guru-nilai',
          label: 'Input Nilai Mapel Saya',
          icon: BookOpenCheck,
          section: 'Pengajaran & Sinkronisasi',
        });
      }
      if (hasEkskulAssignment) {
        pushUnique({
          id: 'guru-ekskul',
          label: 'Input Nilai Pramuka / Ekskul',
          icon: Compass,
          section: 'Pengajaran & Sinkronisasi',
        });
      }
      pushUnique({
        id: 'sinkronisasi',
        label: 'Sinkronisasi & Offline',
        icon: RefreshCw,
        section: 'Pengajaran & Sinkronisasi',
      });
    } else {
      pushUnique({
        id: 'guru-dashboard',
        label: 'Dashboard',
        icon: LayoutDashboard,
        section: 'Utama',
        direct: true,
      });
      pushUnique({
        id: 'guru-nilai',
        label: 'Input Nilai Sumatif TP',
        icon: BookOpenCheck,
        section: 'Penilaian & Pengajaran',
      });
      if (hasEkskulAssignment) {
        pushUnique({
          id: 'guru-ekskul',
          label: 'Input Nilai Pramuka / Ekskul',
          icon: Compass,
          section: 'Penilaian & Pengajaran',
        });
      }
      if (hasSmk) {
        pushUnique({
          id: 'pkl-smk',
          label: 'Pembimbing PKL SMK',
          icon: Briefcase,
          section: 'Penilaian & Pengajaran',
        });
      }
      if (isKoordinatorP5) {
        pushUnique({
          id: 'wali-ekskul-p5',
          label: 'Kokurikuler (P5) & Ekskul',
          icon: Award,
          section: 'Penilaian & Pengajaran',
        });
      }
      pushUnique({
        id: 'scan-qr',
        label: 'Scan QR Absensi Kelas',
        icon: ScanLine,
        section: 'Presensi & QR Kelas',
      });
      pushUnique({
        id: 'monitoring-qr',
        label: 'Monitoring QR & Rekap',
        icon: Activity,
        section: 'Presensi & QR Kelas',
      });
      pushUnique({
        id: 'leger',
        label: 'Leger Nilai Kelas',
        icon: FileSpreadsheet,
        section: 'Laporan & Sinkronisasi',
      });
      if (hasPaud) {
        pushUnique({
          id: 'paud-narasi',
          label: 'Rapor Narasi PAUD',
          icon: Baby,
          section: 'Laporan & Sinkronisasi',
        });
      }
      pushUnique({
        id: 'sinkronisasi',
        label: 'Sinkronisasi & Offline',
        icon: RefreshCw,
        section: 'Laporan & Sinkronisasi',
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

  // Automatically expand the collapsible group containing the active tab
  useEffect(() => {
    const activeItem = menuItems.find((m) => m.id === activeTab);
    if (activeItem && !activeItem.direct) {
      setOpenSections((prev) =>
        prev[activeItem.section] ? prev : { ...prev, [activeItem.section]: true }
      );
    }
  }, [activeTab, menuItems]);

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
      <div className="min-h-screen bg-[#e9edf2] dark:bg-[#0f172a] text-slate-900 dark:text-slate-100 flex flex-col items-center justify-center p-6">
        <div className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 border-t-4 border-t-[#5c7a99] rounded-md px-8 py-7 shadow-sm max-w-sm w-full text-center space-y-3">
          <div className="w-11 h-11 rounded bg-[#5c7a99] text-white flex items-center justify-center mx-auto">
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

  const directItems = menuItems.filter((m) => m.direct);
  const groupedSections = Array.from(
    new Set(menuItems.filter((m) => !m.direct).map((m) => m.section))
  );
  const currentMenu = menuItems.find((m) => m.id === activeTab) ?? menuItems[0];

  const handleNavigate = (tabId: string) => {
    setActiveTab(tabId);
    setMobileMenuOpen(false);
    setUserMenuOpen(false);
  };

  const toggleSection = (secName: string) => {
    setOpenSections((prev) => ({ ...prev, [secName]: !prev[secName] }));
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

  const handleOpenPlotting = (plottingId: string) => {
    setTargetPlottingId(plottingId);
    handleNavigate('guru-nilai');
  };

  const roleDisplayName =
    effectiveRole === 'ADMIN'
      ? 'Administrator'
      : effectiveRole === 'WALI_KELAS'
      ? 'Wali Kelas'
      : 'Guru';

  const isSmk = state.school.jenjang === 'SMK';
  const direktoratLabel =
    state.school.jenjang === 'PAUD'
      ? 'Direktorat PAUD'
      : state.school.jenjang === 'SD'
      ? 'Direktorat Sekolah Dasar'
      : state.school.jenjang === 'SMP'
      ? 'Direktorat Sekolah Menengah Pertama'
      : state.school.jenjang === 'SMK'
      ? 'Direktorat SMK'
      : 'Direktorat Sekolah Menengah Atas';
  const ditjenLabel = isSmk
    ? 'Ditjen Pendidikan Vokasi, PK dan PLK'
    : 'Ditjen PAUD Dikdasmen';

  const userInitials = (currentUser.nama || 'U')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  const { headerOption, sidebarOption, isLightSidebar } = appearance;

  return (
    <div className="min-h-screen bg-[#e9edf2] dark:bg-[#0f172a] text-slate-900 dark:text-slate-100 flex transition-colors">
      {/* Mobile Backdrop */}
      {mobileMenuOpen && (
        <div
          className="no-print fixed inset-0 bg-slate-950/60 z-30 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Official e-Rapor 2025.1 Kemendikdasmen Sidebar (customizable via Ubah Tampilan) */}
      <aside
        className={`no-print fixed lg:sticky top-0 left-0 z-40 h-screen shrink-0 ${sidebarOption.bgClass} ${
          isLightSidebar ? 'text-slate-700' : 'text-[#c2d1e0]'
        } border-r ${sidebarOption.borderClass} flex flex-col transition-all duration-200 ${
          sidebarCollapsed ? 'lg:w-0 lg:overflow-hidden lg:border-r-0' : 'w-[258px]'
        } ${mobileMenuOpen ? 'translate-x-0 w-[258px]' : '-translate-x-full lg:translate-x-0'}`}
      >
        {/* Top Brand Bar matching Active Header Color */}
        <div
          className={`h-12 px-4 ${headerOption.bgClass} border-b border-white/10 flex items-center justify-between gap-2 shrink-0`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-7 h-7 rounded bg-white text-[#134686] flex items-center justify-center shrink-0 overflow-hidden p-0.5">
              {state.school.logoKiri ? (
                <img
                  src={state.school.logoKiri}
                  alt="Logo"
                  className="w-full h-full object-contain"
                />
              ) : (
                <GraduationCap className="w-4 h-4" />
              )}
            </div>
            <div className="min-w-0 leading-tight">
              <p className="text-sm font-bold text-white truncate">
                e-Rapor {state.school.jenjang}
              </p>
              <p className="text-[10px] text-white/75 truncate">Versi 2025.1</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="lg:hidden p-1 text-slate-200 hover:text-white cursor-pointer"
            aria-label="Tutup menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Compact Role Switcher (only shown if user has multi-role assignment) */}
        {authorizedRoles.length > 1 && (
          <div
            className={`px-3 py-2.5 border-b ${
              isLightSidebar ? 'border-slate-200 bg-slate-50' : `border-white/10 ${sidebarOption.subBgClass}`
            } shrink-0`}
          >
            <p
              className={`text-[10px] font-semibold uppercase tracking-wider mb-1.5 ${
                isLightSidebar ? 'text-slate-500' : 'text-slate-400'
              }`}
            >
              Ruang Tugas Akun
            </p>
            <div
              className={`grid gap-1 p-1 rounded ${
                isLightSidebar ? 'bg-slate-200/80' : 'bg-black/25'
              } ${authorizedRoles.length === 2 ? 'grid-cols-2' : 'grid-cols-3'}`}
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
                        ? `${headerOption.bgClass} text-white`
                        : isLightSidebar
                        ? 'text-slate-700 hover:bg-white'
                        : 'text-slate-300 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    {ROLE_TAB_LABELS[roleOpt]}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Official e-Rapor 2025.1 Sidebar Navigation (with → submenu arrows) */}
        <nav className="flex-1 overflow-y-auto kemdik-sidebar-scroll px-2.5 py-3 space-y-1">
          {/* Primary Top Dashboard Item */}
          {directItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold rounded transition-colors whitespace-nowrap cursor-pointer ${
                  isActive
                    ? isLightSidebar
                      ? 'bg-sky-50 text-[#134686] border-l-2 border-[#134686]'
                      : `${sidebarOption.activeClass} text-white border-l-2 border-sky-400`
                    : isLightSidebar
                    ? 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                    : `text-[#d2dee9] ${sidebarOption.hoverClass} hover:text-white`
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    isActive
                      ? isLightSidebar
                        ? 'text-[#134686]'
                        : 'text-sky-300'
                      : isLightSidebar
                      ? 'text-slate-500'
                      : 'text-[#8da6bf]'
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}

          <div
            className={`pt-2.5 pb-1 px-3 text-[10px] font-semibold uppercase tracking-wider ${
              isLightSidebar ? 'text-slate-400' : 'text-[#7e98b2]'
            }`}
          >
            Menu Aplikasi
          </div>

          {/* Collapsible Accordion Groups */}
          {groupedSections.map((secName) => {
            const itemsInSection = menuItems.filter(
              (item) => !item.direct && item.section === secName
            );
            if (itemsInSection.length === 0) return null;
            const isExpanded = Boolean(openSections[secName]);
            const hasActiveChild = itemsInSection.some((it) => it.id === activeTab);
            const SectionIcon = SECTION_ICONS[secName] ?? FolderOpen;

            return (
              <div key={secName} className="space-y-0.5">
                <button
                  type="button"
                  onClick={() => toggleSection(secName)}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-xs font-medium rounded transition-colors cursor-pointer ${
                    hasActiveChild
                      ? isLightSidebar
                        ? 'bg-slate-100 text-slate-900 font-semibold'
                        : `${sidebarOption.activeClass} text-white`
                      : isLightSidebar
                      ? 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                      : `text-[#c2d1e0] ${sidebarOption.hoverClass} hover:text-white`
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <SectionIcon
                      className={`w-4 h-4 shrink-0 ${
                        hasActiveChild
                          ? isLightSidebar
                            ? 'text-[#134686]'
                            : 'text-sky-300'
                          : isLightSidebar
                          ? 'text-slate-500'
                          : 'text-[#8da6bf]'
                      }`}
                    />
                    <span className="truncate">{secName}</span>
                  </span>
                  {isExpanded ? (
                    <ChevronDown
                      className={`w-3.5 h-3.5 shrink-0 ${
                        isLightSidebar ? 'text-slate-500' : 'text-[#8da6bf]'
                      }`}
                    />
                  ) : (
                    <ChevronRight
                      className={`w-3.5 h-3.5 shrink-0 ${
                        isLightSidebar ? 'text-slate-400' : 'text-[#7e98b2]'
                      }`}
                    />
                  )}
                </button>

                {isExpanded && (
                  <ul className="pl-2.5 space-y-0.5 pt-0.5">
                    {itemsInSection.map((item) => {
                      const isActive = activeTab === item.id;
                      return (
                        <li key={item.id}>
                          <button
                            type="button"
                            onClick={() => handleNavigate(item.id)}
                            className={`w-full flex items-center gap-2 px-3 py-1.5 text-xs rounded transition-colors whitespace-nowrap cursor-pointer ${
                              isActive
                                ? isLightSidebar
                                  ? 'bg-sky-50 text-[#134686] font-semibold border-l-2 border-[#134686]'
                                  : `${sidebarOption.activeClass} text-white font-semibold border-l-2 border-sky-400`
                                : isLightSidebar
                                ? 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 font-normal'
                                : `text-[#b7c8d9] ${sidebarOption.hoverClass} hover:text-white font-normal`
                            }`}
                          >
                            <span
                              aria-hidden="true"
                              className={`text-[11px] shrink-0 ${
                                isActive
                                  ? isLightSidebar
                                    ? 'text-[#134686]'
                                    : 'text-sky-300'
                                  : isLightSidebar
                                  ? 'text-slate-400'
                                  : 'text-[#7e98b2]'
                              }`}
                            >
                              →
                            </span>
                            <span className="truncate">{item.label}</span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            );
          })}
        </nav>

        {/* Official Sidebar Footer: KELUAR + License CTA */}
        <div
          className={`p-3 border-t ${
            isLightSidebar
              ? 'border-slate-200 bg-slate-50'
              : `border-white/10 ${sidebarOption.subBgClass}`
          } space-y-2 shrink-0`}
        >
          {!license.isActive && (
            <button
              type="button"
              onClick={() => license.openActivationModal()}
              className={`w-full flex items-center justify-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold rounded transition-colors cursor-pointer ${
                isLightSidebar
                  ? 'text-amber-900 bg-amber-100 border border-amber-300 hover:bg-amber-200'
                  : 'text-amber-100 bg-amber-600/25 border border-amber-500/40 hover:bg-amber-600/35'
              }`}
            >
              <KeyRound
                className={`w-3.5 h-3.5 shrink-0 ${
                  isLightSidebar ? 'text-amber-700' : 'text-amber-300'
                }`}
              />
              <span className="truncate">
                {license.effectiveStatus === 'PENDING_VERIFICATION'
                  ? 'Verifikasi Pembayaran...'
                  : 'Aktivasi Lisensi 1 Tahun'}
              </span>
            </button>
          )}

          <div>
            <p
              className={`px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider ${
                isLightSidebar ? 'text-slate-400' : 'text-[#7e98b2]'
              }`}
            >
              KELUAR
            </p>
            <button
              type="button"
              onClick={() => logout()}
              className={`w-full flex items-center gap-2 px-3 py-2 text-xs font-medium rounded transition-colors cursor-pointer ${
                isLightSidebar
                  ? 'text-slate-700 hover:text-red-700 hover:bg-red-50'
                  : `text-[#d2dee9] hover:text-white ${sidebarOption.hoverClass}`
              }`}
            >
              <LogOut
                className={`w-4 h-4 shrink-0 ${
                  isLightSidebar ? 'text-slate-500' : 'text-[#8da6bf]'
                }`}
              />
              <span>Keluar</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Workspace */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Official e-Rapor 2025.1 Top Navbar (Customizable via Ubah Tampilan) */}
        <header
          className={`no-print sticky top-0 z-20 ${headerOption.bgClass} border-b ${headerOption.borderClass} text-white px-4 sm:px-5 h-12 flex items-center justify-between gap-3 transition-colors`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            {/* Mobile drawer button */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-1.5 text-white/90 hover:text-white hover:bg-white/10 rounded cursor-pointer"
              aria-label="Buka menu navigasi"
            >
              <Menu className="w-5 h-5" />
            </button>
            {/* Desktop sidebar collapse toggle */}
            <button
              type="button"
              onClick={() => setSidebarCollapsed((v) => !v)}
              className="hidden lg:inline-flex p-1.5 text-white/90 hover:text-white hover:bg-white/10 rounded cursor-pointer"
              title={sidebarCollapsed ? 'Tampilkan Sidebar' : 'Sembunyikan Sidebar'}
              aria-label={sidebarCollapsed ? 'Tampilkan Sidebar' : 'Sembunyikan Sidebar'}
            >
              <Menu className="w-4 h-4" />
            </button>

            <div className="min-w-0 flex items-center gap-2 text-xs">
              <span className="font-bold text-white whitespace-nowrap">
                e-Rapor
              </span>
              <span aria-hidden="true" className="text-white/40">
                |
              </span>
              <span className="font-medium text-sky-100 whitespace-nowrap">
                Jenjang : {state.school.jenjang}
              </span>
              <span aria-hidden="true" className="hidden sm:inline text-white/40">
                |
              </span>
              <span className="hidden sm:inline text-sky-100 font-mono tabular-nums whitespace-nowrap">
                {state.school.tahunAjaran} {state.school.semester}
              </span>
              <span aria-hidden="true" className="hidden xl:inline text-white/40">
                |
              </span>
              <span className="hidden xl:inline text-slate-300 truncate max-w-[260px]">
                {state.school.namaSekolah}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleNavigate('sinkronisasi')}
              title={
                onlineStatus.isOnline
                  ? 'Koneksi Online — Buka Pusat Sinkronisasi & Offline'
                  : 'Mode Offline — Data tersimpan lokal & kiriman masuk antrean'
              }
              className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                onlineStatus.isOnline
                  ? 'text-white bg-white/10 hover:bg-white/15 border-white/15'
                  : 'text-amber-950 bg-amber-300 hover:bg-amber-200 border-amber-400 font-semibold'
              }`}
            >
              {onlineStatus.isOnline ? (
                <Wifi className="w-3.5 h-3.5 shrink-0 text-emerald-300" />
              ) : (
                <WifiOff className="w-3.5 h-3.5 shrink-0" />
              )}
              <span className="hidden md:inline">
                {onlineStatus.isOnline ? 'Online' : 'Offline'}
              </span>
              {pendingSyncCount > 0 && (
                <span className="font-mono tabular-nums">· {pendingSyncCount}</span>
              )}
            </button>

            {onlineStatus.isOnline && (
              <button
                type="button"
                disabled={refreshingCloud}
                onClick={() => {
                  if (refreshingCloud) return;
                  setRefreshingCloud(true);
                  void refreshFromCloud().finally(() => setRefreshingCloud(false));
                }}
                title="Muat ulang nilai & data terbaru dari server"
                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-white bg-white/10 hover:bg-white/15 disabled:opacity-60 border border-white/15 rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 shrink-0 ${refreshingCloud ? 'animate-spin' : ''}`}
                />
                <span className="hidden md:inline">
                  {refreshingCloud ? 'Memuat...' : 'Segarkan'}
                </span>
              </button>
            )}

            <PWAInstallButton compact onBlueHeader />

            {/* Official e-Rapor 2025.1 Zoom Layar Controls (Panduan SMK p.19 & p.38) */}
            <div
              className="hidden sm:inline-flex items-center bg-white/10 border border-white/15 rounded overflow-hidden shrink-0"
              title={`Zoom Layar: ${appearance.zoomPct}%`}
            >
              <button
                type="button"
                onClick={appearance.zoomOut}
                disabled={appearance.zoomPct <= appearance.minZoom}
                className="inline-flex items-center justify-center w-6 h-7 text-white hover:bg-white/15 disabled:opacity-40 transition-colors cursor-pointer"
                title="Perkecil Tampilan Layar"
                aria-label="Perkecil Tampilan Layar"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={appearance.resetZoom}
                className="px-1.5 h-7 text-[10px] font-mono font-semibold text-white/95 hover:bg-white/15 border-x border-white/15 transition-colors cursor-pointer tabular-nums"
                title="Kembalikan Zoom Layar ke 100%"
              >
                {appearance.zoomPct}%
              </button>
              <button
                type="button"
                onClick={appearance.zoomIn}
                disabled={appearance.zoomPct >= appearance.maxZoom}
                className="inline-flex items-center justify-center w-6 h-7 text-white hover:bg-white/15 disabled:opacity-40 transition-colors cursor-pointer"
                title="Perbesar Tampilan Layar"
                aria-label="Perbesar Tampilan Layar"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={toggleTheme}
              className="inline-flex items-center justify-center w-7 h-7 text-white bg-white/10 hover:bg-white/15 border border-white/15 rounded transition-colors shrink-0 cursor-pointer"
              title={isDark ? 'Beralih ke Mode Terang' : 'Beralih ke Mode Gelap'}
              aria-label={isDark ? 'Beralih ke Mode Terang' : 'Beralih ke Mode Gelap'}
            >
              {isDark ? (
                <Sun className="w-3.5 h-3.5 text-amber-300" />
              ) : (
                <Moon className="w-3.5 h-3.5 text-sky-100" />
              )}
            </button>

            {/* Official e-Rapor 2025.1 Top-Right User Profile & Dropdown (Gambar 18, 20, 26) */}
            <div className="relative pl-1 border-l border-white/15">
              <button
                type="button"
                onClick={() => setUserMenuOpen((v) => !v)}
                className="flex items-center gap-2 px-2 py-1 rounded hover:bg-white/10 transition-colors cursor-pointer"
              >
                {state.school.logoKanan ? (
                  <div className="w-7 h-7 rounded-full bg-white p-0.5 flex items-center justify-center shrink-0 overflow-hidden">
                    <img
                      src={state.school.logoKanan}
                      alt="Logo"
                      className="w-full h-full object-contain"
                    />
                  </div>
                ) : (
                  <div className="w-7 h-7 rounded-full bg-white/20 text-white text-[11px] font-bold flex items-center justify-center shrink-0 border border-white/30">
                    {userInitials || 'U'}
                  </div>
                )}
                <div className="hidden sm:block text-left leading-tight max-w-[140px]">
                  <p className="text-xs font-semibold text-white truncate">
                    {currentUser.nama}
                  </p>
                  <p className="text-[10px] text-sky-200/90 truncate">
                    {roleDisplayName}
                  </p>
                </div>
                <ChevronDown className="w-3.5 h-3.5 text-slate-300 hidden sm:block" />
              </button>

              {userMenuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-30"
                    onClick={() => setUserMenuOpen(false)}
                  />
                  <div className="absolute right-0 mt-1.5 w-60 bg-white dark:bg-[#1e293b] text-slate-800 dark:text-slate-100 rounded border border-slate-200 dark:border-slate-700 shadow-lg z-40 overflow-hidden text-xs">
                    <div className={`px-3.5 py-3 ${headerOption.bgClass} text-white`}>
                      <p className="font-bold truncate">{currentUser.nama}</p>
                      <p className="text-[11px] text-white/85 truncate mt-0.5">
                        {roleDisplayName} · {state.school.namaSekolah}
                      </p>
                    </div>
                    <div className="py-1">
                      {effectiveRole === 'ADMIN' && (
                        <button
                          type="button"
                          onClick={() => handleNavigate('keamanan')}
                          className="w-full text-left px-3.5 py-2 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer"
                        >
                          <ShieldCheck className="w-3.5 h-3.5 text-[#134686] dark:text-sky-400" />
                          <span>Profil &amp; Keamanan Akun</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleNavigate('sinkronisasi')}
                        className="w-full text-left px-3.5 py-2 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer"
                      >
                        <RefreshCw className="w-3.5 h-3.5 text-[#134686] dark:text-sky-400" />
                        <span>Sinkronisasi &amp; Cadangan</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setUserMenuOpen(false);
                          setAppearanceDrawerOpen(true);
                        }}
                        className="w-full text-left px-3.5 py-2 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer"
                      >
                        <Palette className="w-3.5 h-3.5 text-[#134686] dark:text-sky-400" />
                        <span>Ubah Tampilan</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setUserMenuOpen(false);
                          setInfoModalOpen(true);
                        }}
                        className="w-full text-left px-3.5 py-2 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer"
                      >
                        <Info className="w-3.5 h-3.5 text-[#134686] dark:text-sky-400" />
                        <span>Info Aplikasi</span>
                      </button>
                    </div>
                    <div className="border-t border-slate-200 dark:border-slate-700 py-1">
                      <button
                        type="button"
                        onClick={() => {
                          setUserMenuOpen(false);
                          logout();
                        }}
                        className="w-full text-left px-3.5 py-2 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 font-semibold flex items-center gap-2.5 cursor-pointer"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>Keluar</span>
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        {/* Commercial Demo Mode Banner (Hidden automatically when ACTIVE) */}
        <DemoModeBanner license={license} />

        {/* Slim Official Content Header & Breadcrumb Strip */}
        <div className="no-print bg-white dark:bg-[#1e293b] border-b border-slate-200 dark:border-slate-700/80 px-4 sm:px-6 py-2.5">
          <div className="max-w-[1440px] mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-1">
            <h1 className="text-sm font-bold text-slate-800 dark:text-slate-100 tracking-tight truncate">
              {currentMenu?.label}
            </h1>
            <nav
              aria-label="Breadcrumb"
              className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap overflow-x-auto"
            >
              <button
                type="button"
                onClick={() => handleNavigate(menuItems[0]?.id ?? 'dashboard')}
                className="inline-flex items-center gap-1 text-[#4c6885] dark:text-sky-400 hover:underline font-medium cursor-pointer"
              >
                <Home className="w-3 h-3" />
                <span>Beranda</span>
              </button>
              {currentMenu && !currentMenu.direct && (
                <>
                  <span aria-hidden="true">/</span>
                  <span>{currentMenu.section}</span>
                </>
              )}
              <span aria-hidden="true">/</span>
              <span className="text-slate-700 dark:text-slate-200 font-medium">
                {currentMenu?.label}
              </span>
            </nav>
          </div>
        </div>

        {/* Viewport */}
        <main className="flex-1 p-4 sm:p-5 lg:p-6 max-w-[1440px] w-full mx-auto">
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
          {activeTab === 'guru-dashboard' && (
            <GuruDashboard
              store={store}
              onNavigate={handleNavigate}
              onOpenPlotting={handleOpenPlotting}
            />
          )}
          {activeTab === 'guru-nilai' && (
            <GuruPenilaianPanel
              store={store}
              initialPlottingId={targetPlottingId}
            />
          )}
          {activeTab === 'guru-ekskul' && <GuruEkskulPembinaPanel store={store} />}
          {activeTab === 'wali-monitoring' && (
            <WaliMonitoringPanel
              store={store}
              onOpenLeger={handleOpenLeger}
              onOpenPrintRapor={handleOpenPrintRapor}
              onNavigate={handleNavigate}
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

        {/* Slim Official e-Rapor 2025.1 Footer Bar (Matches Active Header Color) */}
        <footer
          className={`no-print ${headerOption.bgClass} border-t ${headerOption.borderClass} px-4 sm:px-6 py-2.5 text-[11px] text-white/90 transition-colors`}
        >
          <div className="max-w-[1440px] mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
            <span>
              Aplikasi e-Rapor | Versi 2025.1 | {direktoratLabel} | {ditjenLabel} | Kemendikdasmen
            </span>
            <div className="flex items-center gap-3 whitespace-nowrap shrink-0 text-white/80">
              {!license.isActive && (
                <>
                  <button
                    type="button"
                    onClick={() => license.openActivationModal()}
                    className="text-sky-200 hover:text-white hover:underline font-medium cursor-pointer"
                  >
                    Aktivasi Lisensi
                  </button>
                  <span aria-hidden="true">|</span>
                </>
              )}
              {(!license.isActive || effectiveRole === 'ADMIN') && (
                <button
                  type="button"
                  onClick={() => license.openSuperAdminModal()}
                  className="text-white/85 hover:text-white hover:underline font-medium cursor-pointer"
                >
                  Panel Super Admin
                </button>
              )}
              <span className="hidden xl:inline text-white/65">
                · {LICENSE_BRANDING.COPYRIGHT_TEXT}
              </span>
            </div>
          </div>
        </footer>
      </div>

      {/* Official e-Rapor 2025.1 Right-Side "Ubah Tampilan" Drawer (Panduan SMK Gambar 20-21) */}
      {appearanceDrawerOpen && (
        <div className="no-print fixed inset-0 z-50 flex justify-end">
          <div
            className="fixed inset-0 bg-slate-950/45"
            onClick={() => setAppearanceDrawerOpen(false)}
          />
          <aside className="relative z-10 w-80 max-w-full h-full bg-white dark:bg-[#1e293b] text-slate-800 dark:text-slate-100 shadow-2xl border-l border-slate-200 dark:border-slate-700 flex flex-col">
            <div
              className={`px-4 py-3 ${headerOption.bgClass} text-white flex items-center justify-between gap-2 shrink-0`}
            >
              <div className="flex items-center gap-2">
                <Palette className="w-4 h-4" />
                <h2 className="text-xs font-bold uppercase tracking-wide">Ubah Tampilan</h2>
              </div>
              <button
                type="button"
                onClick={() => setAppearanceDrawerOpen(false)}
                className="p-1 text-white/85 hover:text-white hover:bg-white/15 rounded cursor-pointer"
                aria-label="Tutup panel tampilan"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-5 text-xs">
              {/* 1. Gaya Tampilan: Terang / Gelap / Reset */}
              <div className="space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Gaya Tampilan
                </p>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setTheme('light')}
                    className={`flex flex-col items-center justify-center gap-1 py-2.5 px-2 rounded border text-[11px] font-semibold transition-colors cursor-pointer ${
                      !isDark
                        ? 'border-[#134686] bg-sky-50 text-[#134686] dark:bg-sky-950/50 dark:text-sky-300'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Sun className="w-4 h-4" />
                    <span>Terang</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setTheme('dark')}
                    className={`flex flex-col items-center justify-center gap-1 py-2.5 px-2 rounded border text-[11px] font-semibold transition-colors cursor-pointer ${
                      isDark
                        ? 'border-sky-400 bg-sky-950/50 text-sky-300'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Moon className="w-4 h-4" />
                    <span>Gelap</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTheme('light');
                      appearance.resetAppearance();
                    }}
                    className="flex flex-col items-center justify-center gap-1 py-2.5 px-2 rounded border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px] font-semibold transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>Reset</span>
                  </button>
                </div>
              </div>

              {/* 2. Warna Header (Topbar & Footer) */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Warna Header
                  </p>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    {headerOption.label}
                  </span>
                </div>
                <div className="grid grid-cols-5 gap-2">
                  {HEADER_COLOR_OPTIONS.map((opt) => {
                    const selected = headerOption.id === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => appearance.setHeaderId(opt.id)}
                        title={opt.label}
                        className={`h-9 rounded ${opt.swatchClass} flex items-center justify-center border transition-transform cursor-pointer ${
                          selected
                            ? 'ring-2 ring-offset-2 ring-sky-500 border-white scale-105'
                            : 'border-black/15 hover:scale-105'
                        }`}
                      >
                        {selected && <Check className="w-4 h-4 text-white" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 3. Warna Menu (Sidebar) */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Warna Menu
                  </p>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    {sidebarOption.label}
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {SIDEBAR_COLOR_OPTIONS.map((opt) => {
                    const selected = sidebarOption.id === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => appearance.setSidebarId(opt.id)}
                        title={opt.label}
                        className={`h-9 rounded ${opt.swatchClass} flex items-center justify-center border transition-transform cursor-pointer ${
                          selected
                            ? 'ring-2 ring-offset-2 ring-sky-500 border-slate-300 scale-105'
                            : 'border-slate-300 dark:border-slate-600 hover:scale-105'
                        }`}
                      >
                        {selected && (
                          <Check
                            className={`w-4 h-4 ${opt.isLight ? 'text-[#134686]' : 'text-white'}`}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 4. Zoom Layar */}
              <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-700">
                <div className="flex items-center justify-between">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Skala Zoom Layar
                  </p>
                  <span className="font-mono font-bold text-[#134686] dark:text-sky-400">
                    {appearance.zoomPct}%
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={appearance.zoomOut}
                    disabled={appearance.zoomPct <= appearance.minZoom}
                    className="inline-flex items-center justify-center gap-1 py-2 px-2 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 font-semibold cursor-pointer"
                  >
                    <ZoomOut className="w-3.5 h-3.5" />
                    <span>Kecil</span>
                  </button>
                  <button
                    type="button"
                    onClick={appearance.resetZoom}
                    className="inline-flex items-center justify-center gap-1 py-2 px-2 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold cursor-pointer"
                  >
                    <span>100%</span>
                  </button>
                  <button
                    type="button"
                    onClick={appearance.zoomIn}
                    disabled={appearance.zoomPct >= appearance.maxZoom}
                    className="inline-flex items-center justify-center gap-1 py-2 px-2 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 font-semibold cursor-pointer"
                  >
                    <ZoomIn className="w-3.5 h-3.5" />
                    <span>Besar</span>
                  </button>
                </div>
              </div>
            </div>

            <div className="p-3 border-t border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50 text-[11px] text-slate-500 dark:text-slate-400">
              Pengaturan tampilan disimpan khusus pada perangkat ini dan tidak mengubah data rapor
              sekolah.
            </div>
          </aside>
        </div>
      )}

      {/* Official e-Rapor 2025.1 "Info Aplikasi" Modal (Panduan SMK Gambar 26-27) */}
      {infoModalOpen && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-slate-950/50"
            onClick={() => setInfoModalOpen(false)}
          />
          <div className="relative z-10 w-full max-w-md bg-white dark:bg-[#1e293b] text-slate-800 dark:text-slate-100 rounded border border-slate-200 dark:border-slate-700 shadow-xl overflow-hidden">
            <div
              className={`px-4 py-3 ${headerOption.bgClass} text-white flex items-center justify-between gap-2`}
            >
              <div className="flex items-center gap-2">
                <Info className="w-4 h-4" />
                <h2 className="text-xs font-bold uppercase tracking-wide">
                  Info Aplikasi e-Rapor {state.school.jenjang}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setInfoModalOpen(false)}
                className="p-1 text-white/85 hover:text-white hover:bg-white/15 rounded cursor-pointer"
                aria-label="Tutup info aplikasi"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4">
              <table className="w-full text-xs text-left border border-slate-200 dark:border-slate-700 rounded overflow-hidden">
                <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                  <tr>
                    <th className="py-2 px-3 bg-slate-50 dark:bg-slate-800/70 font-semibold text-slate-600 dark:text-slate-300 w-36">
                      Nama Aplikasi
                    </th>
                    <td className="py-2 px-3 font-bold text-slate-900 dark:text-white">
                      Aplikasi e-Rapor {state.school.jenjang} Kurikulum Merdeka
                    </td>
                  </tr>
                  <tr>
                    <th className="py-2 px-3 bg-slate-50 dark:bg-slate-800/70 font-semibold text-slate-600 dark:text-slate-300">
                      Versi Aplikasi
                    </th>
                    <td className="py-2 px-3 font-mono font-semibold text-[#134686] dark:text-sky-400">
                      Versi 2025.1
                    </td>
                  </tr>
                  <tr>
                    <th className="py-2 px-3 bg-slate-50 dark:bg-slate-800/70 font-semibold text-slate-600 dark:text-slate-300">
                      Satuan Pendidikan
                    </th>
                    <td className="py-2 px-3 font-medium">
                      {state.school.namaSekolah}
                      {state.school.npsn ? ` (NPSN: ${state.school.npsn})` : ''}
                    </td>
                  </tr>
                  <tr>
                    <th className="py-2 px-3 bg-slate-50 dark:bg-slate-800/70 font-semibold text-slate-600 dark:text-slate-300">
                      Tahun Pelajaran
                    </th>
                    <td className="py-2 px-3 font-mono">
                      {state.school.tahunAjaran} · Semester {state.school.semester}
                    </td>
                  </tr>
                  <tr>
                    <th className="py-2 px-3 bg-slate-50 dark:bg-slate-800/70 font-semibold text-slate-600 dark:text-slate-300">
                      Direktorat
                    </th>
                    <td className="py-2 px-3">
                      {direktoratLabel} · {ditjenLabel} · Kemendikdasmen
                    </td>
                  </tr>
                </tbody>
              </table>

              <div className="mt-4 flex justify-end">
                <button
                  type="button"
                  onClick={() => setInfoModalOpen(false)}
                  className="px-4 py-1.5 text-xs font-semibold text-white bg-[#dc3545] hover:bg-[#bb2d3b] rounded transition-colors cursor-pointer"
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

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
