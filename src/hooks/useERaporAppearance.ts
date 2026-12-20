import { useCallback, useEffect, useState } from 'react';
import { Jenjang } from '../types/erapor';

export interface HeaderSwatchOption {
  id: string;
  label: string;
  bgClass: string;
  borderClass: string;
  swatchClass: string;
}

export interface SidebarSwatchOption {
  id: string;
  label: string;
  bgClass: string;
  subBgClass: string;
  borderClass: string;
  hoverClass: string;
  activeClass: string;
  swatchClass: string;
  isLight?: boolean;
}

// Warna Header (termasuk Footer) resmi e-Rapor 2025.1 (Panduan Gambar 20-21)
export const HEADER_COLOR_OPTIONS: HeaderSwatchOption[] = [
  {
    id: 'steel',
    label: 'Biru Baja (SMA)',
    bgClass: 'bg-[#1e3346]',
    borderClass: 'border-[#142535]',
    swatchClass: 'bg-[#1e3346]',
  },
  {
    id: 'smk-blue',
    label: 'Biru Royal (SMK)',
    bgClass: 'bg-[#134686]',
    borderClass: 'border-[#0d3466]',
    swatchClass: 'bg-[#134686]',
  },
  {
    id: 'sky',
    label: 'Biru Cerah',
    bgClass: 'bg-[#0284c7]',
    borderClass: 'border-[#0369a1]',
    swatchClass: 'bg-[#0284c7]',
  },
  {
    id: 'teal',
    label: 'Hijau Tosca',
    bgClass: 'bg-[#0f766e]',
    borderClass: 'border-[#115e59]',
    swatchClass: 'bg-[#0f766e]',
  },
  {
    id: 'emerald',
    label: 'Hijau Daun',
    bgClass: 'bg-[#15803d]',
    borderClass: 'border-[#166534]',
    swatchClass: 'bg-[#15803d]',
  },
  {
    id: 'indigo',
    label: 'Biru Indigo',
    bgClass: 'bg-[#3730a3]',
    borderClass: 'border-[#312e81]',
    swatchClass: 'bg-[#3730a3]',
  },
  {
    id: 'purple',
    label: 'Ungu Elegan',
    bgClass: 'bg-[#5b21b6]',
    borderClass: 'border-[#4c1d95]',
    swatchClass: 'bg-[#5b21b6]',
  },
  {
    id: 'crimson',
    label: 'Merah Maroon',
    bgClass: 'bg-[#881337]',
    borderClass: 'border-[#6b0f2b]',
    swatchClass: 'bg-[#881337]',
  },
  {
    id: 'amber',
    label: 'Kuning Emas',
    bgClass: 'bg-[#b45309]',
    borderClass: 'border-[#92400e]',
    swatchClass: 'bg-[#b45309]',
  },
  {
    id: 'slate',
    label: 'Abu Gelap',
    bgClass: 'bg-[#334155]',
    borderClass: 'border-[#1e293b]',
    swatchClass: 'bg-[#334155]',
  },
];

// Warna Menu Sidebar resmi e-Rapor 2025.1 (Panduan Gambar 20-21)
export const SIDEBAR_COLOR_OPTIONS: SidebarSwatchOption[] = [
  {
    id: 'steel-nav',
    label: 'Navy Baja (SMA)',
    bgClass: 'bg-[#22364a]',
    subBgClass: 'bg-[#1a2c3d]',
    borderClass: 'border-[#172736]',
    hoverClass: 'hover:bg-[#2a4056]',
    activeClass: 'bg-[#324b63]',
    swatchClass: 'bg-[#22364a]',
  },
  {
    id: 'smk-navy',
    label: 'Biru Tua (SMK)',
    bgClass: 'bg-[#0f2f5c]',
    subBgClass: 'bg-[#0a2346]',
    borderClass: 'border-[#091f3d]',
    hoverClass: 'hover:bg-[#163d75]',
    activeClass: 'bg-[#1c4b8f]',
    swatchClass: 'bg-[#0f2f5c]',
  },
  {
    id: 'royal-nav',
    label: 'Biru Laut',
    bgClass: 'bg-[#1e3a8a]',
    subBgClass: 'bg-[#172554]',
    borderClass: 'border-[#172554]',
    hoverClass: 'hover:bg-[#1d4ed8]/60',
    activeClass: 'bg-[#2563eb]/60',
    swatchClass: 'bg-[#1e3a8a]',
  },
  {
    id: 'teal-nav',
    label: 'Tosca Gelap',
    bgClass: 'bg-[#115e59]',
    subBgClass: 'bg-[#134e4a]',
    borderClass: 'border-[#0f3f3c]',
    hoverClass: 'hover:bg-[#0f766e]',
    activeClass: 'bg-[#0d9488]/60',
    swatchClass: 'bg-[#115e59]',
  },
  {
    id: 'forest-nav',
    label: 'Hijau Gelap',
    bgClass: 'bg-[#14532d]',
    subBgClass: 'bg-[#052e16]',
    borderClass: 'border-[#052e16]',
    hoverClass: 'hover:bg-[#166534]',
    activeClass: 'bg-[#15803d]/80',
    swatchClass: 'bg-[#14532d]',
  },
  {
    id: 'dark-nav',
    label: 'Hitam Elegan',
    bgClass: 'bg-[#18181b]',
    subBgClass: 'bg-[#09090b]',
    borderClass: 'border-[#27272a]',
    hoverClass: 'hover:bg-[#27272a]',
    activeClass: 'bg-[#3f3f46]',
    swatchClass: 'bg-[#18181b]',
  },
  {
    id: 'maroon-nav',
    label: 'Merah Tua',
    bgClass: 'bg-[#581c2e]',
    subBgClass: 'bg-[#451322]',
    borderClass: 'border-[#3b101d]',
    hoverClass: 'hover:bg-[#70233a]',
    activeClass: 'bg-[#881337]',
    swatchClass: 'bg-[#581c2e]',
  },
  {
    id: 'light-nav',
    label: 'Putih Terang',
    bgClass: 'bg-white',
    subBgClass: 'bg-slate-50',
    borderClass: 'border-slate-200',
    hoverClass: 'hover:bg-slate-100',
    activeClass: 'bg-sky-50',
    swatchClass: 'bg-white',
    isLight: true,
  },
];

interface StoredAppearance {
  headerId?: string;
  sidebarId?: string;
  zoomPct?: number;
}

const STORAGE_KEY = 'erapor_ui_appearance_v2025_1';
const MIN_ZOOM = 85;
const MAX_ZOOM = 115;
const ZOOM_STEP = 5;

function getDefaultIds(jenjang: Jenjang): { headerId: string; sidebarId: string } {
  if (jenjang === 'SMK') {
    return { headerId: 'smk-blue', sidebarId: 'smk-navy' };
  }
  return { headerId: 'steel', sidebarId: 'steel-nav' };
}

function readStored(): StoredAppearance {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as StoredAppearance;
    return typeof parsed === 'object' && parsed !== null ? parsed : {};
  } catch {
    return {};
  }
}

export function useERaporAppearance(jenjang: Jenjang) {
  const [stored, setStored] = useState<StoredAppearance>(() => readStored());

  const defaults = getDefaultIds(jenjang);
  const activeHeaderId = stored.headerId || defaults.headerId;
  const activeSidebarId = stored.sidebarId || defaults.sidebarId;

  const headerOption =
    HEADER_COLOR_OPTIONS.find((opt) => opt.id === activeHeaderId) ?? HEADER_COLOR_OPTIONS[0];
  const sidebarOption =
    SIDEBAR_COLOR_OPTIONS.find((opt) => opt.id === activeSidebarId) ?? SIDEBAR_COLOR_OPTIONS[0];

  const zoomPct =
    typeof stored.zoomPct === 'number' && stored.zoomPct >= MIN_ZOOM && stored.zoomPct <= MAX_ZOOM
      ? stored.zoomPct
      : 100;

  const persist = useCallback((next: StoredAppearance) => {
    setStored(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore quota/private mode errors
    }
  }, []);

  const setHeaderId = useCallback(
    (headerId: string) => {
      persist({ ...readStored(), headerId });
    },
    [persist]
  );

  const setSidebarId = useCallback(
    (sidebarId: string) => {
      persist({ ...readStored(), sidebarId });
    },
    [persist]
  );

  const zoomIn = useCallback(() => {
    const cur = readStored();
    const curZoom = typeof cur.zoomPct === 'number' ? cur.zoomPct : 100;
    const nextZoom = Math.min(MAX_ZOOM, curZoom + ZOOM_STEP);
    persist({ ...cur, zoomPct: nextZoom });
  }, [persist]);

  const zoomOut = useCallback(() => {
    const cur = readStored();
    const curZoom = typeof cur.zoomPct === 'number' ? cur.zoomPct : 100;
    const nextZoom = Math.max(MIN_ZOOM, curZoom - ZOOM_STEP);
    persist({ ...cur, zoomPct: nextZoom });
  }, [persist]);

  const resetZoom = useCallback(() => {
    const cur = readStored();
    persist({ ...cur, zoomPct: 100 });
  }, [persist]);

  const resetAppearance = useCallback(() => {
    setStored({});
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  }, []);

  // Apply non-destructive root font-size scaling for Zoom Layar (Versi 2025.1)
  useEffect(() => {
    document.documentElement.style.fontSize = zoomPct === 100 ? '' : `${zoomPct}%`;
    return () => {
      document.documentElement.style.fontSize = '';
    };
  }, [zoomPct]);

  return {
    headerOption,
    sidebarOption,
    isLightSidebar: Boolean(sidebarOption.isLight),
    zoomPct,
    minZoom: MIN_ZOOM,
    maxZoom: MAX_ZOOM,
    setHeaderId,
    setSidebarId,
    zoomIn,
    zoomOut,
    resetZoom,
    resetAppearance,
  };
}
