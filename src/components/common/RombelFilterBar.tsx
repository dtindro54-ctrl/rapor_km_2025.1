import { useMemo } from 'react';
import { ClassRoom } from '../../types/erapor';
import { getRombelKelompokFilterLabel } from '../../utils/dapodikParser';

interface RombelFilterBarProps {
  classes: ClassRoom[];
  tingkatFilter: string;
  kelompokFilter: string;
  selectedClassId: string;
  onTingkatChange: (val: string) => void;
  onKelompokChange: (val: string) => void;
  onClassChange: (classId: string) => void;
  allowAllRombel?: boolean;
  compact?: boolean;
}

const TINGKAT_ORDER = ['A', 'B', '1', '2', '3', '4', '5', '6', '7', 'VII', '8', 'VIII', '9', 'IX', 'X', '10', 'XI', '11', 'XII', '12', 'XIII', '13'];

export function RombelFilterBar({
  classes,
  tingkatFilter,
  kelompokFilter,
  selectedClassId,
  onTingkatChange,
  onKelompokChange,
  onClassChange,
  allowAllRombel = false,
  compact = false,
}: RombelFilterBarProps) {
  const tingkatOptions = useMemo(() => {
    const unique = Array.from(new Set(classes.map((c) => c.tingkat)));
    return unique.sort((a, b) => {
      const ia = TINGKAT_ORDER.indexOf(a);
      const ib = TINGKAT_ORDER.indexOf(b);
      if (ia >= 0 && ib >= 0) return ia - ib;
      if (ia >= 0) return -1;
      if (ib >= 0) return 1;
      return a.localeCompare(b);
    });
  }, [classes]);

  const classesAfterTingkat = useMemo(
    () =>
      tingkatFilter === 'ALL'
        ? classes
        : classes.filter((c) => c.tingkat === tingkatFilter),
    [classes, tingkatFilter]
  );

  const kelompokOptions = useMemo(() => {
    const labels = Array.from(
      new Set(classesAfterTingkat.map((c) => getRombelKelompokFilterLabel(c)))
    );
    return labels.sort((a, b) => a.localeCompare(b));
  }, [classesAfterTingkat]);

  const filteredClasses = useMemo(() => {
    const list =
      kelompokFilter === 'ALL'
        ? classesAfterTingkat
        : classesAfterTingkat.filter(
            (c) => getRombelKelompokFilterLabel(c) === kelompokFilter
          );
    return [...list].sort((a, b) =>
      a.nama.localeCompare(b.nama, 'id', { numeric: true, sensitivity: 'base' })
    );
  }, [classesAfterTingkat, kelompokFilter]);

  const handleTingkatSelect = (nextTingkat: string) => {
    onTingkatChange(nextTingkat);
    onKelompokChange('ALL');
    const nextList =
      nextTingkat === 'ALL' ? classes : classes.filter((c) => c.tingkat === nextTingkat);
    if (!allowAllRombel && nextList.length > 0 && !nextList.some((c) => c.id === selectedClassId)) {
      onClassChange(nextList[0].id);
    } else if (allowAllRombel) {
      onClassChange('ALL');
    }
  };

  const handleKelompokSelect = (nextKelompok: string) => {
    onKelompokChange(nextKelompok);
    const nextList =
      nextKelompok === 'ALL'
        ? classesAfterTingkat
        : classesAfterTingkat.filter((c) => getRombelKelompokFilterLabel(c) === nextKelompok);
    if (!allowAllRombel && nextList.length > 0 && !nextList.some((c) => c.id === selectedClassId)) {
      onClassChange(nextList[0].id);
    } else if (allowAllRombel) {
      onClassChange('ALL');
    }
  };

  return (
    <div
      className={`grid grid-cols-1 ${
        compact ? 'sm:grid-cols-3 gap-2.5' : 'md:grid-cols-3 gap-3'
      }`}
    >
      <div>
        <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
          1. Tingkat Kelas
        </label>
        <select
          value={tingkatFilter}
          onChange={(e) => handleTingkatSelect(e.target.value)}
          className="w-full px-3 py-2 text-xs font-medium border border-slate-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0d47a1]"
        >
          <option value="ALL">Semua Tingkat ({classes.length} Rombel)</option>
          {tingkatOptions.map((t) => (
            <option key={t} value={t}>
              Tingkat {t}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
          2. Peminatan / Konsentrasi Keahlian
        </label>
        <select
          value={kelompokFilter}
          onChange={(e) => handleKelompokSelect(e.target.value)}
          className="w-full px-3 py-2 text-xs font-medium border border-slate-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0d47a1]"
        >
          <option value="ALL">Semua Peminatan / Konsentrasi</option>
          {kelompokOptions.map((k) => (
            <option key={k} value={k}>
              {k}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
          3. Nama Rombel
        </label>
        <select
          value={selectedClassId}
          onChange={(e) => onClassChange(e.target.value)}
          className="w-full px-3 py-2 text-xs font-semibold border border-slate-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0d47a1]"
        >
          {allowAllRombel && (
            <option value="ALL">Semua Rombel Terfilter ({filteredClasses.length})</option>
          )}
          {filteredClasses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nama} — {c.fase}
              {c.kodeJurusan ? ` (${c.kodeJurusan})` : c.peminatan ? ` (${c.peminatan})` : ''}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
