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
  const { isDark, toggleTheme } = useTheme();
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
  // Keep sidebar clean like official e-Rapor 2025.1 Kemdikdasmen: only primary group open by default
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
      <div className="min-h-screen bg-[#f4f6f9] dark:bg-[#0f172a] text-slate-900 dark:text-slate-100 flex flex-col items-center justify-center p-6">
        <div className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 border-t-4 border-t-[#0b5ed7] rounded-lg px-8 py-7 shadow-sm max-w-sm w-full text-center space-y-3">
          <div className="w-11 h-11 rounded-lg bg-[#0b5ed7] text-white flex items-center justify-center mx-auto">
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
    currentUser.role === 'ADMIN'
      ? 'Admin / Operator'
      : currentUser.role === 'WALI_KELAS'
      ? 'Wali Kelas'
      : 'Guru Mapel';

  const userInitials = (currentUser.nama || 'U')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  return (
    <div className="min-h-screen bg-[#f4f6f9] dark:bg-[#0f172a] text-slate-900 dark:text-slate-100 flex transition-colors">
      {/* Mobile Backdrop */}
      {mobileMenuOpen && (
        <div
          className="no-print fixed inset-0 bg-slate-950/60 z-30 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Kemendikdasmen Official Dark Navy Sidebar */}
      <aside
        className={`no-print fixed lg:sticky top-0 left-0 z-40 h-screen shrink-0 bg-[#1e293b] text-slate-200 border-r border-slate-800 flex flex-col transition-all duration-200 ${
          sidebarCollapsed ? 'lg:w-0 lg:overflow-hidden lg:border-r-0' : 'w-[264px]'
        } ${mobileMenuOpen ? 'translate-x-0 w-[264px]' : '-translate-x-full lg:translate-x-0'}`}
      >
        {/* Brand Header Bar matching Top Blue Navbar */}
        <div className="h-14 px-4 bg-[#084298] border-b border-white/10 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-md bg-white text-[#084298] flex items-center justify-center shrink-0 shadow-xs">
              <GraduationCap className="w-4.5 h-4.5" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-white leading-tight truncate">
                e-Rapor KM 2025.1
              </p>
              <p className="text-[10px] text-blue-100/90 truncate">
                Standar Kemendikdasmen
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="lg:hidden p-1 text-blue-100 hover:text-white cursor-pointer"
            aria-label="Tutup menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Classic e-Rapor Kemendikdasmen User & School Panel */}
        <div className="px-4 py-3.5 border-b border-slate-700/70 bg-[#172130] space-y-2.5 shrink-0">
          <div className="flex items-center gap-2.5">
            {state.school.logoKanan ? (
              <div className="w-9 h-9 rounded-full bg-white p-1 flex items-center justify-center shrink-0 overflow-hidden border border-slate-600">
                <img
                  src={state.school.logoKanan}
                  alt="Logo Sekolah"
                  className="w-full h-full object-contain"
                />
              </div>
            ) : (
              <div className="w-9 h-9 rounded-full bg-[#0b5ed7] text-white text-xs font-bold flex items-center justify-center shrink-0 border border-blue-400/40">
                {userInitials || 'GTK'}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-white truncate">
                {currentUser.nama}
              </p>
              <p
                className="text-[11px] text-slate-400 truncate"
                title={currentUser.jabatan || roleDisplayName}
              >
                {ROLE_TAB_LABELS[effectiveRole]} · {state.school.jenjang}
              </p>
            </div>
          </div>

          {authorizedRoles.length > 1 && (
            <div className="pt-2 border-t border-slate-700/60">
              <p className="text-[10px] font-medium text-slate-400 mb-1.5">
                Pindah Ruang Tugas Akun
              </p>
              <div
                className={`grid gap-1 bg-slate-900/80 p-1 rounded-md ${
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
                          ? 'bg-[#0b5ed7] text-white'
                          : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                      }`}
                    >
                      {ROLE_TAB_LABELS[roleOpt]}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Collapsible Tree Navigation (Authentic e-Rapor Kemendikdasmen Structure) */}
        <nav className="flex-1 overflow-y-auto kemdik-sidebar-scroll px-2.5 py-3 space-y-1.5">
          {/* Primary Top Dashboard Item */}
          {directItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  isActive
                    ? 'bg-[#0b5ed7] text-white shadow-xs'
                    : 'text-slate-200 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    isActive ? 'text-white' : 'text-blue-300'
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}

          <div className="pt-2 pb-1 px-3 text-[10px] font-semibold tracking-wider text-slate-500">
            MENU NAVIGASI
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
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    hasActiveChild
                      ? 'bg-slate-800/90 text-white'
                      : 'text-slate-300 hover:bg-slate-800/60 hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <SectionIcon
                      className={`w-4 h-4 shrink-0 ${
                        hasActiveChild ? 'text-blue-400' : 'text-slate-400'
                      }`}
                    />
                    <span className="truncate">{secName}</span>
                  </span>
                  {isExpanded ? (
                    <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                  )}
                </button>

                {isExpanded && (
                  <ul className="pl-3 space-y-0.5 pt-0.5">
                    {itemsInSection.map((item) => {
                      const Icon = item.icon;
                      const isActive = activeTab === item.id;
                      return (
                        <li key={item.id}>
                          <button
                            type="button"
                            onClick={() => handleNavigate(item.id)}
                            className={`w-full flex items-center gap-2.5 px-3 py-2 text-xs rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                              isActive
                                ? 'bg-[#0b5ed7] text-white font-semibold'
                                : 'text-slate-300 hover:bg-slate-800/70 hover:text-white font-normal'
                            }`}
                          >
                            <Icon
                              className={`w-3.5 h-3.5 shrink-0 ${
                                isActive ? 'text-white' : 'text-slate-400'
                              }`}
                            />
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

        {/* Sidebar Footer: License Status + Logout + Permanent Copyright */}
        <div className="p-3.5 border-t border-slate-800 bg-[#172130] space-y-2.5 shrink-0">
          {!license.isActive && (
            <button
              type="button"
              onClick={() => license.openActivationModal()}
              className="w-full flex items-center justify-center gap-1.5 px-3 py-2 text-[11px] font-semibold rounded-md transition-colors cursor-pointer text-amber-100 bg-amber-600/25 border border-amber-500/40 hover:bg-amber-600/35"
            >
              <KeyRound className="w-3.5 h-3.5 shrink-0 text-amber-300" />
              <span className="truncate">
                {license.effectiveStatus === 'PENDING_VERIFICATION'
                  ? 'Verifikasi Pembayaran...'
                  : 'Aktivasi Lisensi 1 Tahun'}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => logout()}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-red-200 bg-red-950/40 hover:bg-red-900/60 border border-red-900/50 rounded-md transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5 shrink-0" />
            <span>Keluar Aplikasi</span>
          </button>

          <p className="text-[10px] leading-snug text-slate-400 text-center">
            {LICENSE_BRANDING.COPYRIGHT_TEXT}
          </p>
        </div>
      </aside>

      {/* Main Content Workspace */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Official Kemendikdasmen Blue Top Navbar */}
        <header className="no-print sticky top-0 z-20 bg-[#0b5ed7] dark:bg-[#0f172a] border-b border-[#084298] dark:border-slate-800 text-white px-4 sm:px-6 h-14 flex items-center justify-between gap-4 transition-colors">
          <div className="flex items-center gap-3 min-w-0">
            {/* Mobile drawer button */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-1.5 text-white/90 hover:text-white hover:bg-white/15 rounded-md cursor-pointer"
              aria-label="Buka menu navigasi"
            >
              <Menu className="w-5 h-5" />
            </button>
            {/* Desktop sidebar collapse toggle (classic AdminLTE e-Rapor Kemendikdasmen) */}
            <button
              type="button"
              onClick={() => setSidebarCollapsed((v) => !v)}
              className="hidden lg:inline-flex p-1.5 text-white/90 hover:text-white hover:bg-white/15 rounded-md cursor-pointer"
              title={sidebarCollapsed ? 'Tampilkan Sidebar' : 'Sembunyikan Sidebar'}
              aria-label={sidebarCollapsed ? 'Tampilkan Sidebar' : 'Sembunyikan Sidebar'}
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="min-w-0 flex items-center gap-2.5 text-xs">
              <span className="font-bold text-white truncate max-w-[200px] sm:max-w-[320px] lg:max-w-[420px]">
                {state.school.namaSekolah}
              </span>
              <span
                aria-hidden="true"
                className="hidden md:inline text-blue-200/70"
              >
                |
              </span>
              <span className="hidden md:inline text-blue-100 font-mono tabular-nums whitespace-nowrap">
                TA {state.school.tahunAjaran} · Semester {state.school.semester}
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
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                onlineStatus.isOnline
                  ? 'text-white bg-white/10 hover:bg-white/20 border-white/20'
                  : 'text-amber-950 bg-amber-300 hover:bg-amber-200 border-amber-400 font-semibold'
              }`}
            >
              {onlineStatus.isOnline ? (
                <Wifi className="w-3.5 h-3.5 shrink-0 text-emerald-300" />
              ) : (
                <WifiOff className="w-3.5 h-3.5 shrink-0" />
              )}
              <span className="hidden sm:inline">
                {onlineStatus.isOnline ? 'Online' : 'Offline'}
              </span>
              {pendingSyncCount > 0 && (
                <span className="font-mono tabular-nums">
                  · {pendingSyncCount}
                </span>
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
                title="Muat ulang nilai & data terbaru dari server Firebase"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-white bg-white/10 hover:bg-white/20 disabled:opacity-60 border border-white/20 rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 shrink-0 ${refreshingCloud ? 'animate-spin' : ''}`}
                />
                <span className="hidden sm:inline">
                  {refreshingCloud ? 'Memuat...' : 'Segarkan'}
                </span>
              </button>
            )}

            <PWAInstallButton compact onBlueHeader />

            <button
              type="button"
              onClick={toggleTheme}
              className="inline-flex items-center justify-center p-1.5 text-white bg-white/10 hover:bg-white/20 border border-white/20 rounded transition-colors shrink-0 cursor-pointer"
              title={isDark ? 'Beralih ke Mode Terang' : 'Beralih ke Mode Gelap (Nyaman Mata)'}
              aria-label={isDark ? 'Beralih ke Mode Terang' : 'Beralih ke Mode Gelap'}
            >
              {isDark ? (
                <Sun className="w-4 h-4 text-amber-300" />
              ) : (
                <Moon className="w-4 h-4 text-blue-100" />
              )}
            </button>
          </div>
        </header>

        {/* Commercial Demo Mode Banner (Hidden automatically when ACTIVE) */}
        <DemoModeBanner license={license} />

        {/* Classic e-Rapor Kemendikdasmen 2025.1 Content Header & Breadcrumb Strip */}
        <div className="no-print bg-white dark:bg-[#1e293b] border-b border-slate-200 dark:border-slate-700/80 px-4 sm:px-6 lg:px-8 py-3">
          <div className="max-w-[1440px] mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
            <div className="flex items-center gap-2 min-w-0">
              <h1 className="text-base font-bold text-slate-800 dark:text-slate-100 tracking-tight truncate">
                {currentMenu?.label}
              </h1>
              <span aria-hidden="true" className="hidden md:inline text-slate-300 dark:text-slate-600">
                ·
              </span>
              <span className="hidden md:inline text-xs text-slate-500 dark:text-slate-400 truncate">
                {ROLE_TAB_LABELS[effectiveRole]} · {currentUser.nama}
              </span>
            </div>
            <nav
              aria-label="Breadcrumb"
              className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap overflow-x-auto"
            >
              <button
                type="button"
                onClick={() => handleNavigate(menuItems[0]?.id ?? 'dashboard')}
                className="inline-flex items-center gap-1 text-[#0b5ed7] dark:text-blue-400 hover:underline font-medium cursor-pointer"
              >
                <Home className="w-3.5 h-3.5" />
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
        <main className="flex-1 p-4 sm:p-6 lg:p-7 max-w-[1440px] w-full mx-auto">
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

        {/* Permanent Official Footer */}
        <footer className="no-print border-t border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1e293b] px-4 sm:px-6 lg:px-8 py-3 text-[11px] text-slate-500 dark:text-slate-400">
          <div className="max-w-[1440px] mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <span>
              <strong>e-Rapor Kurikulum Merdeka 2025.1</strong> · {LICENSE_BRANDING.COPYRIGHT_TEXT}
            </span>
            <div className="flex items-center gap-3 whitespace-nowrap shrink-0">
              {!license.isActive && (
                <>
                  <button
                    type="button"
                    onClick={() => license.openActivationModal()}
                    className="text-[#0b5ed7] dark:text-blue-400 hover:underline font-medium cursor-pointer"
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
                  className="text-slate-600 dark:text-slate-300 hover:text-[#0b5ed7] dark:hover:text-blue-400 hover:underline font-medium cursor-pointer"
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
