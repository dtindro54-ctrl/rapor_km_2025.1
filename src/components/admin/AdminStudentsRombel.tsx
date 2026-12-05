import { useEffect, useMemo, useState } from 'react';
import {
  Search,
  UserCheck,
  Upload,
  GraduationCap,
  Trash2,
  Pencil,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  X,
  CheckSquare,
  RotateCcw,
} from 'lucide-react';
import { ERaporStore } from '../../store/useERaporStore';
import { Student } from '../../types/erapor';
import { RombelFilterBar } from '../common/RombelFilterBar';
import { getRombelKelompokFilterLabel } from '../../utils/dapodikParser';

interface AdminStudentsRombelProps {
  store: ERaporStore;
  onNavigate?: (tab: string) => void;
}

type PageSizeOption = 25 | 50 | 100;

export function AdminStudentsRombel({ store, onNavigate }: AdminStudentsRombelProps) {
  const {
    state,
    assignWaliKelas,
    updateStudentByAdmin,
    deleteStudentsByIds,
    deleteStudentsByRombel,
    resetAllStudentsAndRombel,
  } = store;

  const [tingkatFilter, setTingkatFilter] = useState<string>('ALL');
  const [kelompokFilter, setKelompokFilter] = useState<string>('ALL');
  const [selectedClassId, setSelectedClassId] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Pagination state
  const [pageSize, setPageSize] = useState<PageSizeOption>(50);
  const [currentPage, setCurrentPage] = useState<number>(1);

  // Selection state (multi-row delete)
  const [selectedStudentIds, setSelectedStudentIds] = useState<Set<string>>(new Set());

  // Edit Student modal state
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [editForm, setEditForm] = useState({
    nama: '',
    nis: '',
    nisn: '',
    jenisKelamin: 'L' as 'L' | 'P',
    tempatLahir: '',
    tanggalLahir: '',
    agama: 'Islam',
    namaOrangTua: '',
    alamat: '',
    classId: '',
  });

  // Confirmation modals (no window.confirm / window.alert)
  const [confirmSingleDelete, setConfirmSingleDelete] = useState<Student | null>(null);
  const [confirmBulkDeleteOpen, setConfirmBulkDeleteOpen] = useState<boolean>(false);
  const [rombelDeleteModalOpen, setRombelDeleteModalOpen] = useState<boolean>(false);
  const [rombelDeleteMode, setRombelDeleteMode] = useState<'PER_ROMBEL' | 'RESET_ALL'>(
    'PER_ROMBEL'
  );
  const [targetDeleteClassId, setTargetDeleteClassId] = useState<string>('');
  const [alsoRemoveEmptyRombel, setAlsoRemoveEmptyRombel] = useState<boolean>(true);

  const teachingUsers = useMemo(
    () => state.users.filter((u) => u.role === 'WALI_KELAS' || u.role === 'GURU'),
    [state.users]
  );

  // Fast O(1) lookup maps for thousands of students
  const classById = useMemo(
    () => new Map(state.classes.map((c) => [c.id, c])),
    [state.classes]
  );

  const studentCountByClassId = useMemo(() => {
    const counts = new Map<string, number>();
    for (const s of state.students) {
      counts.set(s.classId, (counts.get(s.classId) ?? 0) + 1);
    }
    return counts;
  }, [state.students]);

  const sortedAllClasses = useMemo(
    () =>
      [...state.classes].sort((a, b) =>
        a.nama.localeCompare(b.nama, 'id', { numeric: true, sensitivity: 'base' })
      ),
    [state.classes]
  );

  // Auto-reset stale filters when classes are removed or updated
  useEffect(() => {
    if (selectedClassId !== 'ALL' && !classById.has(selectedClassId)) {
      setSelectedClassId('ALL');
    }
    if (tingkatFilter !== 'ALL' && !state.classes.some((c) => c.tingkat === tingkatFilter)) {
      setTingkatFilter('ALL');
    }
    if (
      kelompokFilter !== 'ALL' &&
      !state.classes.some((c) => getRombelKelompokFilterLabel(c) === kelompokFilter)
    ) {
      setKelompokFilter('ALL');
    }
  }, [state.classes, classById, selectedClassId, tingkatFilter, kelompokFilter]);

  const visibleClasses = useMemo(() => {
    return sortedAllClasses.filter((c) => {
      if (tingkatFilter !== 'ALL' && c.tingkat !== tingkatFilter) return false;
      if (kelompokFilter !== 'ALL' && getRombelKelompokFilterLabel(c) !== kelompokFilter) {
        return false;
      }
      if (selectedClassId !== 'ALL' && c.id !== selectedClassId) return false;
      return true;
    });
  }, [sortedAllClasses, tingkatFilter, kelompokFilter, selectedClassId]);

  const visibleClassIds = useMemo(
    () => new Set(visibleClasses.map((c) => c.id)),
    [visibleClasses]
  );

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return state.students.filter((stu) => {
      if (!visibleClassIds.has(stu.classId)) return false;
      if (!q) return true;
      const clsName = classById.get(stu.classId)?.nama.toLowerCase() ?? '';
      return (
        stu.nama.toLowerCase().includes(q) ||
        stu.nisn.toLowerCase().includes(q) ||
        stu.nis.toLowerCase().includes(q) ||
        clsName.includes(q)
      );
    });
  }, [state.students, visibleClassIds, searchQuery, classById]);

  // Reset pagination to page 1 when filters/search/pageSize change
  useEffect(() => {
    setCurrentPage(1);
  }, [tingkatFilter, kelompokFilter, selectedClassId, searchQuery, pageSize]);

  // Prune selected IDs that no longer exist in state.students
  useEffect(() => {
    if (selectedStudentIds.size === 0) return;
    const validIds = new Set(state.students.map((s) => s.id));
    let changed = false;
    const next = new Set<string>();
    selectedStudentIds.forEach((id) => {
      if (validIds.has(id)) {
        next.add(id);
      } else {
        changed = true;
      }
    });
    if (changed) setSelectedStudentIds(next);
  }, [state.students, selectedStudentIds]);

  // Pagination math
  const totalFiltered = filteredStudents.length;
  const totalPages = Math.max(1, Math.ceil(totalFiltered / pageSize));
  const safePage = Math.min(currentPage, totalPages);

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const startIndex = (safePage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, totalFiltered);
  const paginatedStudents = useMemo(
    () => filteredStudents.slice(startIndex, endIndex),
    [filteredStudents, startIndex, endIndex]
  );

  const allOnPageSelected =
    paginatedStudents.length > 0 &&
    paginatedStudents.every((s) => selectedStudentIds.has(s.id));

  const someOnPageSelected =
    paginatedStudents.some((s) => selectedStudentIds.has(s.id)) && !allOnPageSelected;

  const toggleSelectOne = (studentId: string) => {
    setSelectedStudentIds((prev) => {
      const next = new Set(prev);
      if (next.has(studentId)) {
        next.delete(studentId);
      } else {
        next.add(studentId);
      }
      return next;
    });
  };

  const toggleSelectPage = () => {
    setSelectedStudentIds((prev) => {
      const next = new Set(prev);
      if (allOnPageSelected) {
        paginatedStudents.forEach((s) => next.delete(s.id));
      } else {
        paginatedStudents.forEach((s) => next.add(s.id));
      }
      return next;
    });
  };

  const selectAllFiltered = () => {
    setSelectedStudentIds(new Set(filteredStudents.map((s) => s.id)));
  };

  const clearSelection = () => {
    setSelectedStudentIds(new Set());
  };

  const openEditModal = (stu: Student) => {
    setEditingStudent(stu);
    setEditForm({
      nama: stu.nama,
      nis: stu.nis,
      nisn: stu.nisn,
      jenisKelamin: stu.jenisKelamin,
      tempatLahir: stu.tempatLahir,
      tanggalLahir: stu.tanggalLahir,
      agama: stu.agama,
      namaOrangTua: stu.namaOrangTua,
      alamat: stu.alamat,
      classId: stu.classId,
    });
  };

  const handleSaveEdit = () => {
    if (!editingStudent) return;
    updateStudentByAdmin(editingStudent.id, editForm);
    setEditingStudent(null);
  };

  const openRombelResetModal = (presetClassId?: string) => {
    const fallbackClassId =
      presetClassId ??
      (selectedClassId !== 'ALL' ? selectedClassId : sortedAllClasses[0]?.id ?? '');
    setTargetDeleteClassId(fallbackClassId);
    setRombelDeleteMode(fallbackClassId ? 'PER_ROMBEL' : 'RESET_ALL');
    setAlsoRemoveEmptyRombel(true);
    setRombelDeleteModalOpen(true);
  };

  const handleConfirmRombelOrReset = () => {
    if (rombelDeleteMode === 'PER_ROMBEL') {
      if (!targetDeleteClassId) return;
      deleteStudentsByRombel(targetDeleteClassId, { removeRombel: alsoRemoveEmptyRombel });
      clearSelection();
    } else {
      resetAllStudentsAndRombel();
      clearSelection();
      setTingkatFilter('ALL');
      setKelompokFilter('ALL');
      setSelectedClassId('ALL');
      setSearchQuery('');
    }
    setRombelDeleteModalOpen(false);
  };

  const visiblePageNumbers = useMemo(() => {
    const pages: (number | 'ellipsis')[] = [];
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
      return pages;
    }
    pages.push(1);
    if (safePage > 3) pages.push('ellipsis');
    const startP = Math.max(2, safePage - 1);
    const endP = Math.min(totalPages - 1, safePage + 1);
    for (let i = startP; i <= endP; i++) pages.push(i);
    if (safePage < totalPages - 2) pages.push('ellipsis');
    pages.push(totalPages);
    return pages;
  }, [totalPages, safePage]);

  const targetDeleteClassObj = targetDeleteClassId
    ? classById.get(targetDeleteClassId)
    : undefined;
  const targetDeleteClassStudentCount = targetDeleteClassId
    ? studentCountByClassId.get(targetDeleteClassId) ?? 0
    : 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#0d47a1] dark:text-blue-400">
            Modul Admin / Operator Sekolah
          </p>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100 tracking-tight mt-1">
            Data Peserta Didik, Rombel &amp; Penugasan Wali Kelas
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Rombel yang terbentuk otomatis dari unggahan CSV/Excel Dapodik tampil terpisah sesuai kolom{' '}
            <span className="font-mono">Rombel Saat Ini</span> dengan filter Tingkat Kelas &amp; Nama Rombel.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={state.students.length === 0 && state.classes.length === 0}
            onClick={() => openRombelResetModal()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-red-700 dark:text-red-300 bg-white dark:bg-[#1e293b] border border-red-300 dark:border-red-800/80 hover:bg-red-50 dark:hover:bg-red-950/40 disabled:opacity-45 disabled:cursor-not-allowed rounded-md transition-colors whitespace-nowrap cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Hapus Data per Rombel / Reset Semua
          </button>

          {onNavigate && (
            <button
              type="button"
              onClick={() => onNavigate('impor-dapodik')}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0d47a1] hover:bg-[#09367c] rounded-md transition-colors whitespace-nowrap cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              Impor CSV / Excel Dapodik
            </button>
          )}
        </div>
      </div>

      {/* Cascading 3-Level Filter Bar */}
      <section className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg p-5 space-y-4">
        <RombelFilterBar
          classes={sortedAllClasses}
          tingkatFilter={tingkatFilter}
          kelompokFilter={kelompokFilter}
          selectedClassId={selectedClassId}
          onTingkatChange={setTingkatFilter}
          onKelompokChange={setKelompokFilter}
          onClassChange={setSelectedClassId}
          allowAllRombel
        />

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-700">
          <div className="relative max-w-sm w-full">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama siswa, NISN, NIPD, atau rombel..."
              className="w-full pl-8 pr-3 py-2 text-xs border border-slate-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0d47a1]"
            />
          </div>

          <div className="text-xs text-slate-600 dark:text-slate-300 font-mono tabular-nums">
            Total terfilter:{' '}
            <strong className="text-slate-900 dark:text-slate-100">
              {totalFiltered.toLocaleString('id-ID')}
            </strong>{' '}
            siswa ·{' '}
            <strong className="text-[#0d47a1] dark:text-blue-400">
              {visibleClasses.length.toLocaleString('id-ID')}
            </strong>{' '}
            rombel
          </div>
        </div>
      </section>

      {/* Rombel & Wali Kelas Assignment Table */}
      <section className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <UserCheck className="w-4 h-4 text-[#0d47a1] dark:text-blue-400" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Daftar Rombel Terdeteksi &amp; Penugasan Wali Kelas ({visibleClasses.length})
            </h2>
          </div>
        </div>

        <div className="overflow-x-auto max-h-[320px] overflow-y-auto">
          <table className="w-full text-left text-xs min-w-[760px]">
            <thead className="sticky top-0 z-10 bg-slate-50 dark:bg-slate-800 shadow-[inset_0_-1px_0_0_rgba(226,232,240,1)] dark:shadow-[inset_0_-1px_0_0_rgba(51,65,85,1)]">
              <tr className="text-slate-600 dark:text-slate-300">
                <th className="py-2.5 px-4 font-semibold">Nama Rombel</th>
                <th className="py-2.5 px-4 font-semibold">Jenjang &amp; Fase</th>
                <th className="py-2.5 px-4 font-semibold">Peminatan / Konsentrasi Keahlian</th>
                <th className="py-2.5 px-4 font-semibold text-right">Siswa</th>
                <th className="py-2.5 px-4 font-semibold w-64">Wali Kelas Ditugaskan</th>
                <th className="py-2.5 px-4 font-semibold text-center w-20">Hapus</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-700/70">
              {visibleClasses.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 px-4 text-center text-slate-500 dark:text-slate-400">
                    {state.classes.length === 0
                      ? 'Belum ada rombel terdaftar. Rombel terbentuk otomatis dari kolom "Rombel Saat Ini" saat Anda mengunggah file CSV/Excel Dapodik.'
                      : 'Tidak ada rombel sesuai filter tingkat/peminatan yang dipilih.'}
                  </td>
                </tr>
              ) : (
                visibleClasses.map((cls) => {
                  const count = studentCountByClassId.get(cls.id) ?? 0;
                  return (
                    <tr key={cls.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="py-3 px-4 font-bold text-slate-900 dark:text-slate-100">
                        {cls.nama}
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-700 dark:text-slate-300">
                        {cls.jenjang} · Tingkat {cls.tingkat} · {cls.fase}
                      </td>
                      <td className="py-3 px-4 text-slate-800 dark:text-slate-200">
                        {getRombelKelompokFilterLabel(cls)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                        {count.toLocaleString('id-ID')}
                      </td>
                      <td className="py-2.5 px-4">
                        <select
                          value={cls.waliKelasId}
                          onChange={(e) => assignWaliKelas(cls.id, e.target.value)}
                          className="w-full px-2.5 py-1.5 text-xs border border-slate-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0d47a1]"
                        >
                          <option value="">-- Belum Ditugaskan --</option>
                          {teachingUsers.map((u) => (
                            <option key={u.id} value={u.id}>
                              {u.nama}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-2.5 px-4 text-center">
                        <button
                          type="button"
                          onClick={() => openRombelResetModal(cls.id)}
                          title={`Hapus data siswa & rombel ${cls.nama}`}
                          aria-label={`Hapus rombel ${cls.nama}`}
                          className="inline-flex items-center justify-center p-1.5 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50 rounded-md transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Filtered Students Directory with Sticky Header, Smooth Scroll & Pagination */}
      <section className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg overflow-hidden">
        {/* Card Header + Bulk Selection Action Bar */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <GraduationCap className="w-4 h-4 text-[#0d47a1] dark:text-blue-400" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Daftar Peserta Didik ({totalFiltered.toLocaleString('id-ID')})
            </h2>
          </div>

          {selectedStudentIds.size > 0 && (
            <div className="flex flex-wrap items-center gap-2 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/70 rounded-md px-3 py-1.5">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-800 dark:text-red-300 font-mono tabular-nums">
                <CheckSquare className="w-3.5 h-3.5" />
                {selectedStudentIds.size.toLocaleString('id-ID')} siswa terpilih
              </span>

              {totalFiltered > paginatedStudents.length &&
                selectedStudentIds.size < totalFiltered && (
                  <button
                    type="button"
                    onClick={selectAllFiltered}
                    className="text-[11px] font-semibold text-[#0d47a1] dark:text-blue-300 hover:underline cursor-pointer"
                  >
                    Pilih semua {totalFiltered.toLocaleString('id-ID')} hasil filter
                  </button>
                )}

              <button
                type="button"
                onClick={() => setConfirmBulkDeleteOpen(true)}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Hapus Terpilih ({selectedStudentIds.size.toLocaleString('id-ID')})
              </button>

              <button
                type="button"
                onClick={clearSelection}
                className="text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white px-1.5 cursor-pointer"
              >
                Batal
              </button>
            </div>
          )}
        </div>

        {/* Scrollable Table Container with Sticky Header */}
        <div className="overflow-x-auto overflow-y-auto max-h-[520px] scroll-smooth">
          <table className="w-full text-left text-xs min-w-[860px]">
            <thead className="sticky top-0 z-10 bg-slate-50 dark:bg-slate-800 shadow-[inset_0_-1px_0_0_rgba(226,232,240,1)] dark:shadow-[inset_0_-1px_0_0_rgba(51,65,85,1)]">
              <tr className="text-slate-600 dark:text-slate-300">
                <th className="py-2.5 px-3 w-10 text-center">
                  <input
                    type="checkbox"
                    checked={allOnPageSelected}
                    ref={(el) => {
                      if (el) el.indeterminate = someOnPageSelected;
                    }}
                    disabled={paginatedStudents.length === 0}
                    onChange={toggleSelectPage}
                    aria-label="Pilih semua siswa di halaman ini"
                    className="accent-[#0d47a1] w-3.5 h-3.5 cursor-pointer"
                  />
                </th>
                <th className="py-2.5 px-3 font-semibold w-12 text-center">No</th>
                <th className="py-2.5 px-4 font-semibold">Nama Peserta Didik</th>
                <th className="py-2.5 px-4 font-semibold">NIPD / NISN</th>
                <th className="py-2.5 px-3 font-semibold text-center w-12">JK</th>
                <th className="py-2.5 px-4 font-semibold">Tempat, Tgl Lahir</th>
                <th className="py-2.5 px-4 font-semibold">Rombel</th>
                <th className="py-2.5 px-4 font-semibold">Fase &amp; Kelompok</th>
                <th className="py-2.5 px-4 font-semibold text-center w-24">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-700/70">
              {paginatedStudents.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-14 px-6 text-center">
                    {state.students.length === 0 ? (
                      <div className="max-w-md mx-auto space-y-3">
                        <div className="w-11 h-11 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500 flex items-center justify-center mx-auto">
                          <GraduationCap className="w-5 h-5" />
                        </div>
                        <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                          Belum ada data peserta didik. Silakan unggah file CSV/Excel Dapodik.
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Sistem akan otomatis membaca kolom{' '}
                          <span className="font-mono">Rombel Saat Ini</span> dan memisahkan seluruh peserta didik ke masing-masing kelas.
                        </p>
                        {onNavigate && (
                          <button
                            type="button"
                            onClick={() => onNavigate('impor-dapodik')}
                            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0d47a1] hover:bg-[#09367c] rounded-md transition-colors cursor-pointer"
                          >
                            <Upload className="w-3.5 h-3.5" />
                            Unggah File CSV / Excel Dapodik
                          </button>
                        )}
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        <p className="text-slate-500 dark:text-slate-400">
                          Tidak ada peserta didik sesuai filter atau kata kunci pencarian.
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            setTingkatFilter('ALL');
                            setKelompokFilter('ALL');
                            setSelectedClassId('ALL');
                            setSearchQuery('');
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0d47a1] dark:text-blue-400 hover:underline cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          Reset Filter Pencarian
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ) : (
                paginatedStudents.map((stu, idx) => {
                  const cls = classById.get(stu.classId);
                  const isChecked = selectedStudentIds.has(stu.id);
                  const rowNumber = startIndex + idx + 1;
                  return (
                    <tr
                      key={stu.id}
                      className={`transition-colors ${
                        isChecked
                          ? 'bg-blue-50/70 dark:bg-blue-950/30'
                          : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/40'
                      }`}
                    >
                      <td className="py-2.5 px-3 text-center">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => toggleSelectOne(stu.id)}
                          aria-label={`Pilih ${stu.nama}`}
                          className="accent-[#0d47a1] w-3.5 h-3.5 cursor-pointer"
                        />
                      </td>
                      <td className="py-2.5 px-3 text-center font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        {rowNumber.toLocaleString('id-ID')}
                      </td>
                      <td className="py-2.5 px-4 font-semibold text-slate-900 dark:text-slate-100">
                        {stu.nama}
                      </td>
                      <td className="py-2.5 px-4 font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {stu.nis} / {stu.nisn}
                      </td>
                      <td className="py-2.5 px-3 text-center font-mono text-slate-700 dark:text-slate-300">
                        {stu.jenisKelamin}
                      </td>
                      <td className="py-2.5 px-4 text-slate-600 dark:text-slate-400">
                        {stu.tempatLahir}, {stu.tanggalLahir}
                      </td>
                      <td className="py-2.5 px-4 font-semibold text-[#0d47a1] dark:text-blue-400 whitespace-nowrap">
                        {cls?.nama ?? '-'}
                      </td>
                      <td className="py-2.5 px-4 text-slate-700 dark:text-slate-300">
                        {cls ? `${cls.fase} · ${getRombelKelompokFilterLabel(cls)}` : '-'}
                      </td>
                      <td className="py-2 px-4">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(stu)}
                            title={`Edit ${stu.nama}`}
                            aria-label={`Edit ${stu.nama}`}
                            className="p-1.5 text-slate-600 dark:text-slate-300 hover:text-[#0d47a1] dark:hover:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/50 rounded-md transition-colors cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmSingleDelete(stu)}
                            title={`Hapus ${stu.nama}`}
                            aria-label={`Hapus ${stu.nama}`}
                            className="p-1.5 text-red-600 dark:text-red-400 hover:text-red-700 dark:hover:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/50 rounded-md transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 dark:text-slate-300">
            <span className="font-mono tabular-nums">
              {totalFiltered === 0 ? (
                'Menampilkan 0 dari 0 siswa'
              ) : (
                <>
                  Menampilkan{' '}
                  <strong className="text-slate-900 dark:text-slate-100">
                    {(startIndex + 1).toLocaleString('id-ID')}–{endIndex.toLocaleString('id-ID')}
                  </strong>{' '}
                  dari{' '}
                  <strong className="text-slate-900 dark:text-slate-100">
                    {totalFiltered.toLocaleString('id-ID')}
                  </strong>{' '}
                  siswa
                </>
              )}
            </span>

            <label className="inline-flex items-center gap-1.5">
              <span className="text-slate-500 dark:text-slate-400">Baris:</span>
              <select
                value={pageSize}
                onChange={(e) => setPageSize(Number(e.target.value) as PageSizeOption)}
                className="px-2 py-1 text-xs font-mono border border-slate-300 dark:border-slate-600 rounded bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0d47a1]"
              >
                <option value={25}>25 / halaman</option>
                <option value={50}>50 / halaman</option>
                <option value={100}>100 / halaman</option>
              </select>
            </label>
          </div>

          <div className="flex items-center gap-1.5 self-end md:self-auto">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 hover:border-[#0d47a1] disabled:opacity-45 disabled:cursor-not-allowed rounded-md transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              Sebelumnya
            </button>

            <div className="hidden sm:flex items-center gap-1">
              {visiblePageNumbers.map((item, idx) =>
                item === 'ellipsis' ? (
                  <span
                    key={`el-${idx}`}
                    className="px-1.5 text-xs text-slate-400 dark:text-slate-500 select-none"
                  >
                    …
                  </span>
                ) : (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setCurrentPage(item)}
                    className={`min-w-[30px] h-[30px] px-2 text-xs font-mono tabular-nums rounded-md border transition-colors cursor-pointer ${
                      item === safePage
                        ? 'bg-[#0d47a1] text-white border-[#0d47a1] font-semibold'
                        : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-600 hover:border-[#0d47a1]'
                    }`}
                  >
                    {item}
                  </button>
                )
              )}
            </div>

            <span className="sm:hidden text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300 px-1.5">
              {safePage}/{totalPages}
            </span>

            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 hover:border-[#0d47a1] disabled:opacity-45 disabled:cursor-not-allowed rounded-md transition-colors cursor-pointer"
            >
              Berikutnya
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </section>

      {/* MODAL 1: EDIT PESERTA DIDIK */}
      {editingStudent && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg max-w-lg w-full overflow-hidden shadow-xl">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Pencil className="w-4 h-4 text-[#0d47a1] dark:text-blue-400" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Edit Data Peserta Didik
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingStudent(null)}
                className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3.5 text-xs max-h-[75vh] overflow-y-auto">
              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Nama Lengkap Peserta Didik
                </label>
                <input
                  type="text"
                  value={editForm.nama}
                  onChange={(e) => setEditForm((f) => ({ ...f, nama: e.target.value }))}
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0d47a1]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    NIPD / NIS
                  </label>
                  <input
                    type="text"
                    value={editForm.nis}
                    onChange={(e) => setEditForm((f) => ({ ...f, nis: e.target.value }))}
                    className="w-full px-3 py-2 font-mono border border-slate-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0d47a1]"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    NISN
                  </label>
                  <input
                    type="text"
                    value={editForm.nisn}
                    onChange={(e) => setEditForm((f) => ({ ...f, nisn: e.target.value }))}
                    className="w-full px-3 py-2 font-mono border border-slate-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0d47a1]"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Jenis Kelamin
                  </label>
                  <select
                    value={editForm.jenisKelamin}
                    onChange={(e) =>
                      setEditForm((f) => ({ ...f, jenisKelamin: e.target.value as 'L' | 'P' }))
                    }
                    className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0d47a1]"
                  >
                    <option value="L">Laki-laki (L)</option>
                    <option value="P">Perempuan (P)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Rombel / Kelas
                  </label>
                  <select
                    value={editForm.classId}
                    onChange={(e) => setEditForm((f) => ({ ...f, classId: e.target.value }))}
                    className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0d47a1]"
                  >
                    {sortedAllClasses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nama} ({c.fase})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Agama
                  </label>
                  <input
                    type="text"
                    value={editForm.agama}
                    onChange={(e) => setEditForm((f) => ({ ...f, agama: e.target.value }))}
                    className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0d47a1]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Tempat Lahir
                  </label>
                  <input
                    type="text"
                    value={editForm.tempatLahir}
                    onChange={(e) => setEditForm((f) => ({ ...f, tempatLahir: e.target.value }))}
                    className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0d47a1]"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Tanggal Lahir
                  </label>
                  <input
                    type="text"
                    value={editForm.tanggalLahir}
                    onChange={(e) => setEditForm((f) => ({ ...f, tanggalLahir: e.target.value }))}
                    placeholder="YYYY-MM-DD"
                    className="w-full px-3 py-2 font-mono border border-slate-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0d47a1]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Nama Orang Tua / Wali
                  </label>
                  <input
                    type="text"
                    value={editForm.namaOrangTua}
                    onChange={(e) => setEditForm((f) => ({ ...f, namaOrangTua: e.target.value }))}
                    className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0d47a1]"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Alamat
                  </label>
                  <input
                    type="text"
                    value={editForm.alamat}
                    onChange={(e) => setEditForm((f) => ({ ...f, alamat: e.target.value }))}
                    className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0d47a1]"
                  />
                </div>
              </div>
            </div>

            <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingStudent(null)}
                className="px-3.5 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleSaveEdit}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#0d47a1] hover:bg-[#09367c] rounded-md cursor-pointer"
              >
                Simpan Perubahan
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: KONFIRMASI HAPUS SISWA SATUAN */}
      {confirmSingleDelete && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg max-w-md w-full overflow-hidden shadow-xl">
            <div className="p-5 space-y-3">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-full bg-red-100 dark:bg-red-950/60 text-red-600 dark:text-red-400 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    Hapus Peserta Didik?
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                    Yakin ingin menghapus{' '}
                    <strong className="text-slate-900 dark:text-slate-100">
                      {confirmSingleDelete.nama}
                    </strong>{' '}
                    (NISN <span className="font-mono">{confirmSingleDelete.nisn}</span>)? Data nilai dan absensi siswa ini juga akan dihapus.
                  </p>
                </div>
              </div>
            </div>
            <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmSingleDelete(null)}
                className="px-3.5 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  deleteStudentsByIds([confirmSingleDelete.id]);
                  setConfirmSingleDelete(null);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-md cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Ya, Hapus Siswa
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 3: KONFIRMASI HAPUS TERPILIH (BULK) */}
      {confirmBulkDeleteOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg max-w-md w-full overflow-hidden shadow-xl">
            <div className="p-5 space-y-3">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-full bg-red-100 dark:bg-red-950/60 text-red-600 dark:text-red-400 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    Hapus {selectedStudentIds.size.toLocaleString('id-ID')} Peserta Didik Terpilih?
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                    Seluruh siswa yang dicentang beserta data nilai dan catatan wali kelas terkait akan dihapus permanen dari perangkat ini.
                  </p>
                </div>
              </div>
            </div>
            <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmBulkDeleteOpen(false)}
                className="px-3.5 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  deleteStudentsByIds(Array.from(selectedStudentIds));
                  clearSelection();
                  setConfirmBulkDeleteOpen(false);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-md cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Hapus {selectedStudentIds.size.toLocaleString('id-ID')} Siswa
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 4: HAPUS DATA PER ROMBEL / RESET SEMUA */}
      {rombelDeleteModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg max-w-lg w-full overflow-hidden shadow-xl">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-red-600 dark:text-red-400" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Hapus Data per Rombel / Reset Semua
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setRombelDeleteModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              {/* Mode switcher */}
              <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-md">
                <button
                  type="button"
                  disabled={sortedAllClasses.length === 0}
                  onClick={() => setRombelDeleteMode('PER_ROMBEL')}
                  className={`py-2 px-3 rounded text-xs font-semibold transition-colors cursor-pointer disabled:opacity-45 ${
                    rombelDeleteMode === 'PER_ROMBEL'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Hapus Data per Rombel
                </button>
                <button
                  type="button"
                  onClick={() => setRombelDeleteMode('RESET_ALL')}
                  className={`py-2 px-3 rounded text-xs font-semibold transition-colors cursor-pointer ${
                    rombelDeleteMode === 'RESET_ALL'
                      ? 'bg-red-600 text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Reset Semua Siswa &amp; Rombel
                </button>
              </div>

              {rombelDeleteMode === 'PER_ROMBEL' ? (
                <div className="space-y-3">
                  <div>
                    <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Pilih Rombel yang Akan Dihapus
                    </label>
                    <select
                      value={targetDeleteClassId}
                      onChange={(e) => setTargetDeleteClassId(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-red-600"
                    >
                      {sortedAllClasses.map((c) => {
                        const cnt = studentCountByClassId.get(c.id) ?? 0;
                        return (
                          <option key={c.id} value={c.id}>
                            {c.nama} — Tingkat {c.tingkat} ({cnt.toLocaleString('id-ID')} siswa)
                          </option>
                        );
                      })}
                    </select>
                  </div>

                  <label className="flex items-center gap-2 text-slate-700 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={alsoRemoveEmptyRombel}
                      onChange={(e) => setAlsoRemoveEmptyRombel(e.target.checked)}
                      className="accent-red-600"
                    />
                    <span>Sekaligus hapus nama rombel ini dari daftar kelas</span>
                  </label>

                  <div className="p-3.5 rounded-md bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/70 text-red-800 dark:text-red-300 leading-relaxed">
                    <strong>Yakin ingin menghapus data siswa pada rombel ini?</strong>
                    <p className="mt-1">
                      Rombel{' '}
                      <strong className="font-mono">{targetDeleteClassObj?.nama ?? '-'}</strong>{' '}
                      memiliki{' '}
                      <strong className="font-mono">
                        {targetDeleteClassStudentCount.toLocaleString('id-ID')} siswa
                      </strong>{' '}
                      yang akan dihapus beserta nilai dan catatan terkait.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="p-3.5 rounded-md bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/70 text-red-800 dark:text-red-300 space-y-1.5 leading-relaxed">
                  <p className="font-bold">
                    Yakin ingin mereset seluruh data peserta didik dan semua rombel?
                  </p>
                  <p>
                    Total{' '}
                    <strong className="font-mono">
                      {state.students.length.toLocaleString('id-ID')} siswa
                    </strong>{' '}
                    dan{' '}
                    <strong className="font-mono">
                      {state.classes.length.toLocaleString('id-ID')} rombel
                    </strong>{' '}
                    akan dikosongkan ke 0 sehingga Anda dapat mengunggah ulang file CSV/Excel Dapodik dengan bersih.
                  </p>
                  <p className="text-[11px] text-red-700/90 dark:text-red-300/90">
                    Catatan: Identitas sekolah, akun GTK, Master CP/TP, dan status lisensi tetap aman.
                  </p>
                </div>
              )}
            </div>

            <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setRombelDeleteModalOpen(false)}
                className="px-3.5 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={rombelDeleteMode === 'PER_ROMBEL' && !targetDeleteClassId}
                onClick={handleConfirmRombelOrReset}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 disabled:opacity-45 rounded-md cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                {rombelDeleteMode === 'PER_ROMBEL'
                  ? `Hapus Data Rombel ${targetDeleteClassObj?.nama ?? ''}`
                  : 'Ya, Reset Semua ke 0 Siswa'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
