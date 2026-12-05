import React, { useEffect, useMemo, useState } from 'react';
import {
  UserPlus,
  KeyRound,
  Trash2,
  Search,
  Eye,
  EyeOff,
  Check,
  ShieldCheck,
  Plus,
  X,
  Pencil,
  BookOpenCheck,
  Users,
  Compass,
  Award,
} from 'lucide-react';
import { ERaporStore } from '../../store/useERaporStore';
import { EkskulPembinaScope, UserAccount } from '../../types/erapor';
import { AdminGtkAutoImportPanel } from './AdminGtkAutoImportPanel';

interface AdminGtkAccountsProps {
  store: ERaporStore;
}

interface TeachingPair {
  subjectId: string;
  classId: string;
}

const INPUT_CLASS =
  'w-full px-3 py-2 text-xs border border-slate-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0d47a1]';

export function AdminGtkAccounts({ store }: AdminGtkAccountsProps) {
  const {
    state,
    currentUser,
    saveGtkAccountAndAssignments,
    updateGtkAccountPin,
    deleteGtkAccount,
  } = store;

  // Subjects & classes strictly synced to active school jenjang
  const jenjangSubjects = useMemo(
    () =>
      state.subjects
        .filter((s) => s.jenjang.includes(state.school.jenjang))
        .sort((a, b) => a.urutan - b.urutan),
    [state.subjects, state.school.jenjang]
  );

  const activeClasses = state.classes;
  const nonPaudClasses = useMemo(
    () => state.classes.filter((c) => c.jenjang !== 'PAUD'),
    [state.classes]
  );

  // Create / Edit Mode
  const [editingUserId, setEditingUserId] = useState<string | null>(null);

  // Identity & Credentials
  const [nama, setNama] = useState<string>('');
  const [username, setUsername] = useState<string>('');
  const [email, setEmail] = useState<string>('');
  const [nip, setNip] = useState<string>('');
  const [nuptk, setNuptk] = useState<string>('');
  const [personalPin, setPersonalPin] = useState<string>('');
  const [showPin, setShowPin] = useState<boolean>(false);

  // Multi-Mapel x Kelas Pair Builder
  const [draftSubjectIds, setDraftSubjectIds] = useState<string[]>([]);
  const [draftClassIds, setDraftClassIds] = useState<string[]>(
    activeClasses[0] ? [activeClasses[0].id] : []
  );
  const [teachingAssignments, setTeachingAssignments] = useState<TeachingPair[]>([]);

  // Multi-Jabatan Checkboxes
  const [isWaliKelas, setIsWaliKelas] = useState<boolean>(false);
  const [waliClassId, setWaliClassId] = useState<string>(activeClasses[0]?.id ?? '');

  const [isPembinaEkskul, setIsPembinaEkskul] = useState<boolean>(false);
  const [selectedEkskulIds, setSelectedEkskulIds] = useState<string[]>([
    state.ekskulOptions[0]?.id ?? 'eks-pramuka',
  ]);
  const [ekskulScope, setEkskulScope] = useState<EkskulPembinaScope>('ALL_NON_PAUD');
  const [ekskulClassIds, setEkskulClassIds] = useState<string[]>([]);

  const [isKoordinatorKokurikuler, setIsKoordinatorKokurikuler] = useState<boolean>(false);
  const [isAdminRole, setIsAdminRole] = useState<boolean>(false);

  const [formError, setFormError] = useState<string>('');
  const [saving, setSaving] = useState<boolean>(false);

  // Table search & inline actions
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [editingPinUserId, setEditingPinUserId] = useState<string | null>(null);
  const [editPinValue, setEditPinValue] = useState<string>('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Keep selected class IDs valid if school jenjang changes
  useEffect(() => {
    const validClassSet = new Set(state.classes.map((c) => c.id));
    setDraftClassIds((prev) => {
      const kept = prev.filter((id) => validClassSet.has(id));
      return kept.length > 0 ? kept : state.classes[0] ? [state.classes[0].id] : [];
    });
    if (!validClassSet.has(waliClassId)) {
      setWaliClassId(state.classes[0]?.id ?? '');
    }
  }, [state.classes, waliClassId]);

  const resetForm = () => {
    setEditingUserId(null);
    setNama('');
    setUsername('');
    setEmail('');
    setNip('');
    setNuptk('');
    setPersonalPin('');
    setDraftSubjectIds([]);
    setDraftClassIds(activeClasses[0] ? [activeClasses[0].id] : []);
    setTeachingAssignments([]);
    setIsWaliKelas(false);
    setWaliClassId(activeClasses[0]?.id ?? '');
    setIsPembinaEkskul(false);
    setSelectedEkskulIds([state.ekskulOptions[0]?.id ?? 'eks-pramuka']);
    setEkskulScope('ALL_NON_PAUD');
    setEkskulClassIds([]);
    setIsKoordinatorKokurikuler(false);
    setIsAdminRole(false);
    setFormError('');
  };

  const handleStartEdit = (user: UserAccount) => {
    setEditingUserId(user.id);
    setNama(user.nama);
    setUsername(user.username);
    setEmail(user.email ?? '');
    setNip(user.nip === '-' ? '' : user.nip);
    setNuptk(user.nuptk ?? '');
    setPersonalPin('');
    setFormError('');

    // Load current Mapel x Kelas assignments
    const userPlottings = state.plottings
      .filter((p) => p.teacherId === user.id)
      .map((p) => ({ subjectId: p.subjectId, classId: p.classId }));
    setTeachingAssignments(userPlottings);
    setDraftSubjectIds([]);

    // Load Wali Kelas status
    const ownedClass = state.classes.find((c) => c.waliKelasId === user.id);
    const hasWali = Boolean(user.isWaliKelas || user.role === 'WALI_KELAS' || ownedClass);
    setIsWaliKelas(hasWali);
    setWaliClassId(ownedClass?.id ?? user.waliKelasId ?? activeClasses[0]?.id ?? '');

    // Load Pembina Ekskul status
    const userEkskuls = state.ekskulPlottings.filter((e) => e.teacherId === user.id);
    const hasEkskul = userEkskuls.length > 0 || Boolean(user.isPembinaEkskul);
    setIsPembinaEkskul(hasEkskul);
    setSelectedEkskulIds(
      userEkskuls.length > 0
        ? Array.from(new Set(userEkskuls.map((e) => e.ekskulId)))
        : [state.ekskulOptions[0]?.id ?? 'eks-pramuka']
    );
    const firstEk = userEkskuls[0];
    setEkskulScope(firstEk?.scopeType === 'CLASSES' ? 'CLASSES' : 'ALL_NON_PAUD');
    setEkskulClassIds(firstEk?.classIds ?? []);

    // Load Koordinator Kokurikuler & Admin
    setIsKoordinatorKokurikuler(Boolean(user.isKoordinatorKokurikuler));
    setIsAdminRole(user.role === 'ADMIN');

    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const toggleInArray = (arr: string[], id: string): string[] =>
    arr.includes(id) ? arr.filter((x) => x !== id) : [...arr, id];

  const handleAddTeachingPairs = () => {
    if (draftSubjectIds.length === 0 || draftClassIds.length === 0) {
      setFormError('Pilih minimal 1 Mata Pelajaran dan 1 Kelas terlebih dahulu sebelum menambahkan.');
      return;
    }
    setFormError('');
    setTeachingAssignments((prev) => {
      const map = new Map<string, TeachingPair>();
      for (const item of prev) {
        map.set(`${item.subjectId}::${item.classId}`, item);
      }
      for (const subjectId of draftSubjectIds) {
        for (const classId of draftClassIds) {
          map.set(`${subjectId}::${classId}`, { subjectId, classId });
        }
      }
      return Array.from(map.values());
    });
    setDraftSubjectIds([]);
  };

  const handleRemoveTeachingPair = (subjectId: string, classId: string) => {
    setTeachingAssignments((prev) =>
      prev.filter((p) => !(p.subjectId === subjectId && p.classId === classId))
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!nama.trim()) {
      setFormError('Nama Lengkap & Gelar wajib diisi.');
      return;
    }

    // Merge any checked draft subjects + classes automatically so Admin doesn't lose selections if they forget clicking "+ Tambahkan"
    const combinedMap = new Map<string, TeachingPair>();
    for (const pair of teachingAssignments) {
      combinedMap.set(`${pair.subjectId}::${pair.classId}`, pair);
    }
    if (draftSubjectIds.length > 0 && draftClassIds.length > 0) {
      for (const subjectId of draftSubjectIds) {
        for (const classId of draftClassIds) {
          combinedMap.set(`${subjectId}::${classId}`, { subjectId, classId });
        }
      }
    }
    const finalTeaching = Array.from(combinedMap.values());

    if (isWaliKelas && !waliClassId && activeClasses.length > 0) {
      setFormError('Pilih Rombel / Kelas Binaan untuk tugas Wali Kelas.');
      return;
    }

    if (isPembinaEkskul && selectedEkskulIds.length === 0) {
      setFormError('Pilih minimal 1 Ekstrakurikuler yang dibina.');
      return;
    }
    if (isPembinaEkskul && ekskulScope === 'CLASSES' && ekskulClassIds.length === 0) {
      setFormError('Pilih minimal 1 kelas cakupan untuk Pembina Ekstrakurikuler.');
      return;
    }

    setSaving(true);
    const res = await saveGtkAccountAndAssignments({
      editingUserId: editingUserId ?? undefined,
      nama,
      username,
      email,
      nip,
      nuptk,
      personalPin,
      isAdmin: isAdminRole,
      teachingAssignments: finalTeaching,
      isWaliKelas,
      waliClassId: isWaliKelas ? waliClassId : undefined,
      isPembinaEkskul,
      ekskulAssignments: isPembinaEkskul
        ? selectedEkskulIds.map((id) => ({
            ekskulId: id,
            scopeType: ekskulScope,
            classIds: ekskulScope === 'CLASSES' ? ekskulClassIds : [],
          }))
        : [],
      isKoordinatorKokurikuler,
    });
    setSaving(false);

    if (!res.ok) {
      setFormError(res.error ?? 'Gagal menyimpan akun GTK.');
      return;
    }

    resetForm();
  };

  const handleSavePin = async (userId: string) => {
    const res = await updateGtkAccountPin(userId, editPinValue);
    if (res.ok) {
      setEditingPinUserId(null);
      setEditPinValue('');
    }
  };

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return state.users;
    return state.users.filter(
      (u) =>
        u.nama.toLowerCase().includes(q) ||
        u.nip.toLowerCase().includes(q) ||
        (u.nuptk ?? '').toLowerCase().includes(q) ||
        (u.email ?? '').toLowerCase().includes(q) ||
        u.jabatan.toLowerCase().includes(q) ||
        u.username.toLowerCase().includes(q)
    );
  }, [state.users, searchQuery]);

  const totalWali = state.users.filter(
    (u) =>
      u.role === 'WALI_KELAS' ||
      u.isWaliKelas ||
      state.classes.some((c) => c.waliKelasId === u.id)
  ).length;
  const totalPembina = new Set(state.ekskulPlottings.map((e) => e.teacherId)).size;
  const totalKoordinatorP5 = state.users.filter((u) => u.isKoordinatorKokurikuler).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-[#0d47a1] dark:text-blue-400">
            Modul Admin / Operator · {state.school.namaSekolah} (Jenjang {state.school.jenjang})
          </p>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100 tracking-tight mt-1">
            Manajemen Akun GTK &amp; Penugasan
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Kelola akun Guru/GTK dengan penugasan Multi-Mapel &amp; Multi-Jabatan (Wali Kelas, Pembina Ekskul, Koordinator Kokurikuler). Seluruh menu dashboard guru menyesuaikan otomatis saat login satu pintu.
          </p>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Total Akun GTK &amp; Admin</p>
          <p className="text-xl font-bold text-slate-900 dark:text-slate-100 mt-1 font-mono tabular-nums">
            {state.users.length} Akun
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            {state.plottings.length} pasangan mapel-kelas aktif
          </p>
        </div>

        <div className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Wali Kelas Ditugaskan</p>
          <p className="text-xl font-bold text-slate-900 dark:text-slate-100 mt-1 font-mono tabular-nums">
            {totalWali} Wali
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            Dari {state.classes.length} rombel Jenjang {state.school.jenjang}
          </p>
        </div>

        <div className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Pembina Ekskul &amp; P5</p>
          <p className="text-xl font-bold text-slate-900 dark:text-slate-100 mt-1 font-mono tabular-nums">
            {totalPembina} Ekskul · {totalKoordinatorP5} P5
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            Multi-jabatan pada 1 akun guru
          </p>
        </div>

        <div className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Kurikulum Jenjang Aktif</p>
          <p className="text-xl font-bold text-slate-900 dark:text-slate-100 mt-1 font-mono tabular-nums">
            {state.school.jenjang} · {jenjangSubjects.length} Mapel
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
            {state.school.namaSekolah}
          </p>
        </div>
      </div>

      {/* Panel Import Otomatis GTK & Multi-Penugasan (CSV/Excel & PDF SK) */}
      <AdminGtkAutoImportPanel store={store} />

      {/* Form Tambah / Edit Akun GTK & Multi-Penugasan */}
      <form
        onSubmit={handleSubmit}
        className={`bg-white dark:bg-[#1e293b] border rounded-lg p-6 space-y-6 ${
          editingUserId
            ? 'border-[#0d47a1] dark:border-blue-500'
            : 'border-slate-200 dark:border-slate-700'
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-700">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-md bg-[#e8f0fe] dark:bg-blue-950/60 text-[#0d47a1] dark:text-blue-400 flex items-center justify-center shrink-0">
              {editingUserId ? <Pencil className="w-4 h-4" /> : <UserPlus className="w-4 h-4" />}
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {editingUserId
                  ? `Edit Akun & Penugasan: ${nama || 'GTK'}`
                  : 'Buat Akun GTK Baru & Atur Multi-Penugasan'}
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Satu akun dapat diberikan beberapa pasangan Mata Pelajaran &amp; Kelas sekaligus tugas tambahan (Wali Kelas, Pembina Ekskul, Koordinator Kokurikuler).
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {editingUserId && (
              <button
                type="button"
                onClick={resetForm}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-md transition-colors whitespace-nowrap cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                Batal Edit
              </button>
            )}
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0d47a1] hover:bg-[#09367c] disabled:opacity-60 rounded-md transition-colors whitespace-nowrap cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              {saving
                ? 'Menyimpan...'
                : editingUserId
                ? 'Simpan Perubahan Akun'
                : 'Simpan Akun & Penugasan'}
            </button>
          </div>
        </div>

        {/* Bagian 1: Identitas & Kredensial Login */}
        <div className="space-y-3">
          <h3 className="text-xs font-semibold text-slate-800 dark:text-slate-200">
            1. Identitas &amp; Kredensial Login Satu Pintu
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Nama Lengkap &amp; Gelar <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                value={nama}
                onChange={(e) => {
                  setNama(e.target.value);
                  setFormError('');
                }}
                placeholder="Contoh: Dra. Siti Rahmawati, M.Pd."
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Username Login
              </label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Otomatis dari nama jika kosong"
                className={`${INPUT_CLASS} font-mono`}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                NIP (Opsional)
              </label>
              <input
                type="text"
                value={nip}
                onChange={(e) => setNip(e.target.value)}
                placeholder="198501012010012005"
                className={`${INPUT_CLASS} font-mono`}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Email / NUPTK (Opsional)
              </label>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Email guru"
                  className={INPUT_CLASS}
                />
                <input
                  type="text"
                  value={nuptk}
                  onChange={(e) => setNuptk(e.target.value)}
                  placeholder="NUPTK"
                  className={`${INPUT_CLASS} font-mono`}
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Password / PIN Login {editingUserId ? '(Kosongkan jika tetap)' : '(Opsional, min. 4)'}
              </label>
              <div className="relative">
                <input
                  type={showPin ? 'text' : 'password'}
                  value={personalPin}
                  onChange={(e) => setPersonalPin(e.target.value)}
                  placeholder={editingUserId ? 'Isi hanya jika ingin ganti PIN' : 'Contoh: 123456'}
                  className={`${INPUT_CLASS} font-mono pr-9`}
                />
                <button
                  type="button"
                  onClick={() => setShowPin((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                  aria-label={showPin ? 'Sembunyikan PIN' : 'Tampilkan PIN'}
                >
                  {showPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Bagian 2: Tugas Mengajar (Multi-Mapel & Kelas) */}
        <div className="pt-5 border-t border-slate-200 dark:border-slate-700 space-y-3.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                <BookOpenCheck className="w-4 h-4 text-[#0d47a1] dark:text-blue-400" />
                2. Tugas Mengajar — Multi-Mapel &amp; Kelas (Jenjang {state.school.jenjang})
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Centang 1 atau lebih mata pelajaran beserta kelas yang diampu lalu klik &ldquo;Tambahkan Pasangan&rdquo;. Ulangi bila mata pelajaran berbeda diampu pada kelas yang berbeda (misal: Informatika Kelas X-1 &amp; Koding/KA Kelas XI-2).
              </p>
            </div>
            <button
              type="button"
              onClick={handleAddTeachingPairs}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0d47a1] dark:text-blue-300 bg-[#e8f0fe] dark:bg-blue-950/60 border border-[#0d47a1]/30 dark:border-blue-700 hover:bg-blue-100 dark:hover:bg-blue-900/60 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Tambahkan Pasangan ({draftSubjectIds.length} Mapel × {draftClassIds.length} Kelas)
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="border border-slate-200 dark:border-slate-700 rounded-md p-3.5 bg-slate-50/40 dark:bg-slate-900/30">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  Pilih Mata Pelajaran ({state.school.jenjang})
                </span>
                <span className="text-[11px] font-mono tabular-nums text-[#0d47a1] dark:text-blue-400">
                  {draftSubjectIds.length} dicentang
                </span>
              </div>
              <div className="max-h-44 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-1.5 pr-1">
                {jenjangSubjects.map((subj) => {
                  const checked = draftSubjectIds.includes(subj.id);
                  return (
                    <label
                      key={subj.id}
                      className={`flex items-center gap-2 px-2.5 py-1.5 rounded border text-xs cursor-pointer transition-colors ${
                        checked
                          ? 'bg-[#e8f0fe] dark:bg-blue-950/50 border-[#0d47a1]/50 dark:border-blue-600 text-slate-900 dark:text-slate-100 font-medium'
                          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => setDraftSubjectIds((prev) => toggleInArray(prev, subj.id))}
                        className="accent-[#0d47a1] rounded shrink-0"
                      />
                      <span className="truncate">{subj.nama}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="border border-slate-200 dark:border-slate-700 rounded-md p-3.5 bg-slate-50/40 dark:bg-slate-900/30">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  Pilih Rombel / Kelas ({activeClasses.length} Rombel)
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setDraftClassIds(
                      draftClassIds.length === activeClasses.length
                        ? []
                        : activeClasses.map((c) => c.id)
                    )
                  }
                  className="text-[11px] font-medium text-[#0d47a1] dark:text-blue-400 hover:underline cursor-pointer"
                >
                  {draftClassIds.length === activeClasses.length ? 'Kosongkan' : 'Pilih Semua'}
                </button>
              </div>
              <div className="max-h-44 overflow-y-auto grid grid-cols-2 sm:grid-cols-3 gap-1.5 pr-1">
                {activeClasses.map((cls) => {
                  const checked = draftClassIds.includes(cls.id);
                  return (
                    <label
                      key={cls.id}
                      className={`flex items-center gap-2 px-2.5 py-1.5 rounded border text-xs cursor-pointer transition-colors ${
                        checked
                          ? 'bg-[#e8f0fe] dark:bg-blue-950/50 border-[#0d47a1]/50 dark:border-blue-600 text-slate-900 dark:text-slate-100 font-medium'
                          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => setDraftClassIds((prev) => toggleInArray(prev, cls.id))}
                        className="accent-[#0d47a1] rounded shrink-0"
                      />
                      <span className="truncate">{cls.nama}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Daftar Pasangan Mapel x Kelas yang Sudah Ditambahkan */}
          <div className="border border-slate-200 dark:border-slate-700 rounded-md p-3.5 bg-white dark:bg-slate-900/40">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                Daftar Tugas Mengajar Tersimpan pada Akun Ini ({teachingAssignments.length} pasangan)
              </span>
              {teachingAssignments.length > 0 && (
                <button
                  type="button"
                  onClick={() => setTeachingAssignments([])}
                  className="text-[11px] text-red-600 dark:text-red-400 hover:underline cursor-pointer"
                >
                  Hapus Semua Pasangan
                </button>
              )}
            </div>
            {teachingAssignments.length === 0 ? (
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Belum ada pasangan Mapel &amp; Kelas ditambahkan. Anda dapat mencentang Mapel &amp; Kelas di atas lalu klik &ldquo;Tambahkan Pasangan&rdquo; (atau biarkan kosong jika akun khusus Admin/Pembina).
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {teachingAssignments.map((pair) => {
                  const subj = state.subjects.find((s) => s.id === pair.subjectId);
                  const cls = state.classes.find((c) => c.id === pair.classId);
                  return (
                    <div
                      key={`${pair.subjectId}::${pair.classId}`}
                      className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                          {subj?.nama ?? pair.subjectId}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          Kelas {cls?.nama ?? pair.classId}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveTeachingPair(pair.subjectId, pair.classId)}
                        className="p-1 text-slate-400 hover:text-red-600 dark:hover:text-red-400 shrink-0 cursor-pointer"
                        title="Hapus pasangan"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Bagian 3: Tugas Tambahan / Multi-Jabatan (Checkbox Sekaligus) */}
        <div className="pt-5 border-t border-slate-200 dark:border-slate-700 space-y-3.5">
          <div>
            <h3 className="text-xs font-semibold text-slate-800 dark:text-slate-200">
              3. Tugas Tambahan / Jabatan (Bisa Mencentang Lebih Dari Satu Sekaligus)
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              Seluruh menu terkait (Wali Kelas, Cetak Rapor, Input Nilai Pramuka/Ekskul, Kokurikuler P5) akan otomatis muncul di sidebar akun saat guru ini login.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Checkbox Wali Kelas */}
            <div
              className={`border rounded-md p-4 space-y-3 transition-colors ${
                isWaliKelas
                  ? 'border-[#0d47a1] dark:border-blue-500 bg-[#e8f0fe]/35 dark:bg-blue-950/25'
                  : 'border-slate-200 dark:border-slate-700 bg-slate-50/40 dark:bg-slate-900/30'
              }`}
            >
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isWaliKelas}
                  onChange={(e) => setIsWaliKelas(e.target.checked)}
                  className="mt-0.5 accent-[#0d47a1] rounded"
                />
                <div>
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-slate-100">
                    <Users className="w-3.5 h-3.5 text-[#0d47a1] dark:text-blue-400" />
                    Tugaskan sebagai Wali Kelas
                  </span>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Membuka menu Monitoring Kelengkapan, Absensi &amp; Kenaikan, Leger, serta Cetak Rapor &amp; SKL.
                  </p>
                </div>
              </label>

              {isWaliKelas && (
                <div className="pl-6">
                  <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Pilih Rombel / Kelas Binaan ({state.school.jenjang})
                  </label>
                  <select
                    value={waliClassId}
                    onChange={(e) => setWaliClassId(e.target.value)}
                    className={INPUT_CLASS}
                  >
                    {activeClasses.map((cls) => (
                      <option key={cls.id} value={cls.id}>
                        Kelas {cls.nama} ({cls.fase} · Wali saat ini: {cls.waliKelasNama})
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {/* Checkbox Pembina Ekstrakurikuler */}
            <div
              className={`border rounded-md p-4 space-y-3 transition-colors ${
                isPembinaEkskul
                  ? 'border-[#0d47a1] dark:border-blue-500 bg-[#e8f0fe]/35 dark:bg-blue-950/25'
                  : 'border-slate-200 dark:border-slate-700 bg-slate-50/40 dark:bg-slate-900/30'
              }`}
            >
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isPembinaEkskul}
                  onChange={(e) => setIsPembinaEkskul(e.target.checked)}
                  className="mt-0.5 accent-[#0d47a1] rounded"
                />
                <div>
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-slate-100">
                    <Compass className="w-3.5 h-3.5 text-[#0d47a1] dark:text-blue-400" />
                    Tugaskan sebagai Pembina Ekstrakurikuler
                  </span>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Membuka menu Input Nilai Kepramukaan / Ekskul yang tersinkron otomatis ke Wali Kelas &amp; Rapor.
                  </p>
                </div>
              </label>

              {isPembinaEkskul && (
                <div className="pl-6 space-y-2.5">
                  <div>
                    <span className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Ekstrakurikuler yang Dibina
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      {state.ekskulOptions.map((eks) => {
                        const checked = selectedEkskulIds.includes(eks.id);
                        return (
                          <label
                            key={eks.id}
                            className="flex items-center gap-1.5 text-[11px] text-slate-700 dark:text-slate-300 cursor-pointer"
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                setSelectedEkskulIds((prev) => toggleInArray(prev, eks.id))
                              }
                              className="accent-[#0d47a1] rounded shrink-0"
                            />
                            <span className="truncate">
                              {eks.nama} {eks.wajib ? '(Wajib)' : ''}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Cakupan Rombel Binaan
                    </label>
                    <select
                      value={ekskulScope}
                      onChange={(e) => setEkskulScope(e.target.value as EkskulPembinaScope)}
                      className={INPUT_CLASS}
                    >
                      <option value="ALL_NON_PAUD">
                        Seluruh Rombel Aktif ({nonPaudClasses.length} Kelas)
                      </option>
                      <option value="CLASSES">Pilih Rombel Tertentu</option>
                    </select>
                  </div>

                  {ekskulScope === 'CLASSES' && (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 pt-1">
                      {nonPaudClasses.map((cls) => (
                        <label
                          key={cls.id}
                          className="flex items-center gap-1.5 text-[11px] text-slate-700 dark:text-slate-300 cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={ekskulClassIds.includes(cls.id)}
                            onChange={() =>
                              setEkskulClassIds((prev) => toggleInArray(prev, cls.id))
                            }
                            className="accent-[#0d47a1] rounded shrink-0"
                          />
                          <span className="truncate">{cls.nama}</span>
                        </label>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Checkbox Koordinator Kokurikuler (P5) */}
            <div
              className={`border rounded-md p-4 transition-colors ${
                isKoordinatorKokurikuler
                  ? 'border-[#0d47a1] dark:border-blue-500 bg-[#e8f0fe]/35 dark:bg-blue-950/25'
                  : 'border-slate-200 dark:border-slate-700 bg-slate-50/40 dark:bg-slate-900/30'
              }`}
            >
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isKoordinatorKokurikuler}
                  onChange={(e) => setIsKoordinatorKokurikuler(e.target.checked)}
                  className="mt-0.5 accent-[#0d47a1] rounded"
                />
                <div>
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-slate-100">
                    <Award className="w-3.5 h-3.5 text-[#0d47a1] dark:text-blue-400" />
                    Tugaskan sebagai Koordinator Kokurikuler (Projek P5)
                  </span>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Membuka akses penilaian &amp; catatan proses dimensi Profil Pelajar Pancasila (Kokurikuler P5) pada dashboard akun guru ini.
                  </p>
                </div>
              </label>
            </div>

            {/* Checkbox Akses Operator / Admin Sekolah */}
            <div
              className={`border rounded-md p-4 transition-colors ${
                isAdminRole
                  ? 'border-[#0d47a1] dark:border-blue-500 bg-[#e8f0fe]/35 dark:bg-blue-950/25'
                  : 'border-slate-200 dark:border-slate-700 bg-slate-50/40 dark:bg-slate-900/30'
              }`}
            >
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isAdminRole}
                  onChange={(e) => setIsAdminRole(e.target.checked)}
                  className="mt-0.5 accent-[#0d47a1] rounded"
                />
                <div>
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-slate-100">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#0d47a1] dark:text-blue-400" />
                    Berikan Hak Akses Admin / Operator Sekolah
                  </span>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Opsional. Centang hanya jika akun ini juga bertugas mengelola data master sekolah, kunci nilai, dan akun GTK.
                  </p>
                </div>
              </label>
            </div>
          </div>
        </div>

        {formError && (
          <p className="text-xs font-medium text-red-600 dark:text-red-400">{formError}</p>
        )}
      </form>

      {/* Daftar Akun GTK & Penugasan Aktif */}
      <section className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg overflow-hidden">
        <div className="p-5 border-b border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Daftar Akun GTK &amp; Rincian Multi-Penugasan
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Klik &ldquo;Edit &amp; Penugasan&rdquo; pada akun mana pun untuk menambah/mengubah mapel, kelas binaan, atau jabatan tambahan.
            </p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama, username, NIP..."
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-md text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0d47a1]"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60 text-slate-600 dark:text-slate-300">
                <th className="py-3 px-4 font-semibold">Nama GTK &amp; Kredensial</th>
                <th className="py-3 px-4 font-semibold">Tugas Mengajar (Mapel &amp; Kelas)</th>
                <th className="py-3 px-4 font-semibold">Tugas Tambahan / Jabatan</th>
                <th className="py-3 px-4 font-semibold">Proteksi PIN</th>
                <th className="py-3 px-4 font-semibold text-right">Tindakan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredUsers.map((user) => {
                const userPlottings = state.plottings.filter((p) => p.teacherId === user.id);
                const ekskulList = state.ekskulPlottings
                  .filter((e) => e.teacherId === user.id)
                  .map(
                    (e) =>
                      state.ekskulOptions.find((opt) => opt.id === e.ekskulId)?.nama ??
                      'Ekstrakurikuler'
                  );
                const waliClasses = state.classes
                  .filter((c) => c.waliKelasId === user.id)
                  .map((c) => c.nama);

                const isSelf = currentUser?.id === user.id;
                const isEditingPin = editingPinUserId === user.id;

                return (
                  <tr
                    key={user.id}
                    className={`hover:bg-slate-50/70 dark:hover:bg-slate-800/40 align-top ${
                      editingUserId === user.id ? 'bg-[#e8f0fe]/40 dark:bg-blue-950/30' : ''
                    }`}
                  >
                    <td className="py-3 px-4">
                      <p className="font-semibold text-slate-900 dark:text-slate-100">
                        {user.nama}{' '}
                        {isSelf && (
                          <span className="text-[11px] font-medium text-[#0d47a1] dark:text-blue-400">
                            (Aktif)
                          </span>
                        )}
                      </p>
                      <p className="text-[11px] font-mono text-[#0d47a1] dark:text-blue-400 mt-0.5">
                        Username: {user.username}
                      </p>
                      <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                        NIP: {user.nip || '-'}
                        {user.email ? ` · ${user.email}` : ''}
                      </p>
                    </td>

                    <td className="py-3 px-4 text-slate-700 dark:text-slate-300 max-w-xs">
                      {userPlottings.length > 0 ? (
                        <ul className="space-y-0.5 text-[11px]">
                          {userPlottings.slice(0, 4).map((p) => {
                            const subjName =
                              state.subjects.find((s) => s.id === p.subjectId)?.nama ??
                              p.subjectId;
                            const clsName =
                              state.classes.find((c) => c.id === p.classId)?.nama ?? p.classId;
                            return (
                              <li key={p.id} className="truncate">
                                <span className="font-medium text-slate-800 dark:text-slate-200">
                                  {subjName}
                                </span>{' '}
                                <span className="text-slate-500 dark:text-slate-400">
                                  ({clsName})
                                </span>
                              </li>
                            );
                          })}
                          {userPlottings.length > 4 && (
                            <li className="text-[#0d47a1] dark:text-blue-400 font-medium font-mono">
                              +{userPlottings.length - 4} penugasan lainnya
                            </li>
                          )}
                        </ul>
                      ) : (
                        <span className="text-[11px] text-slate-400">Belum ada tugas mengajar</span>
                      )}
                    </td>

                    <td className="py-3 px-4 space-y-1 text-[11px]">
                      {user.role === 'ADMIN' && (
                        <p className="font-semibold text-slate-900 dark:text-slate-100">
                          Admin / Operator Sekolah
                        </p>
                      )}
                      {waliClasses.length > 0 && (
                        <p className="font-medium text-emerald-700 dark:text-emerald-400">
                          Wali Kelas: {waliClasses.join(', ')}
                        </p>
                      )}
                      {ekskulList.length > 0 && (
                        <p className="font-medium text-[#0d47a1] dark:text-blue-400">
                          Pembina: {ekskulList.join(', ')}
                        </p>
                      )}
                      {user.isKoordinatorKokurikuler && (
                        <p className="font-medium text-amber-700 dark:text-amber-400">
                          Koordinator Kokurikuler (P5)
                        </p>
                      )}
                      {user.role !== 'ADMIN' &&
                        waliClasses.length === 0 &&
                        ekskulList.length === 0 &&
                        !user.isKoordinatorKokurikuler && (
                          <span className="text-slate-400">Guru Mata Pelajaran</span>
                        )}
                    </td>

                    <td className="py-3 px-4">
                      {isEditingPin ? (
                        <div className="flex items-center gap-1.5">
                          <input
                            type="password"
                            value={editPinValue}
                            onChange={(e) => setEditPinValue(e.target.value)}
                            placeholder="PIN baru (kosong=hapus)"
                            className="w-32 px-2 py-1 text-[11px] font-mono bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded"
                          />
                          <button
                            type="button"
                            onClick={() => void handleSavePin(user.id)}
                            className="p-1 text-white bg-[#0d47a1] hover:bg-[#09367c] rounded cursor-pointer"
                            title="Simpan PIN"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingPinUserId(null);
                              setEditPinValue('');
                            }}
                            className="p-1 text-slate-500 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                            title="Batal"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <span
                          className={`inline-flex items-center gap-1 text-[11px] font-medium ${
                            user.pinHash
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {user.pinHash ? (
                            <>
                              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                              PIN Aktif (SHA-256)
                            </>
                          ) : (
                            'Tanpa PIN Pribadi'
                          )}
                        </span>
                      )}
                    </td>

                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleStartEdit(user)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-[#0d47a1] dark:text-blue-300 bg-[#e8f0fe] dark:bg-blue-950/50 hover:bg-blue-100 dark:hover:bg-blue-900/60 rounded transition-colors cursor-pointer"
                        >
                          <Pencil className="w-3 h-3" />
                          Edit &amp; Penugasan
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setEditingPinUserId(user.id);
                            setEditPinValue('');
                          }}
                          className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded transition-colors cursor-pointer"
                        >
                          <KeyRound className="w-3 h-3" />
                          PIN
                        </button>

                        {!isSelf &&
                          (confirmDeleteId === user.id ? (
                            <span className="inline-flex items-center gap-1 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 rounded px-2 py-0.5">
                              <button
                                type="button"
                                onClick={() => {
                                  deleteGtkAccount(user.id);
                                  setConfirmDeleteId(null);
                                  if (editingUserId === user.id) resetForm();
                                }}
                                className="text-[11px] font-semibold text-red-700 dark:text-red-300 hover:underline cursor-pointer"
                              >
                                Hapus
                              </button>
                              <span className="text-slate-300">|</span>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="text-[11px] text-slate-600 dark:text-slate-300 cursor-pointer"
                              >
                                Batal
                              </button>
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(user.id)}
                              className="p-1.5 text-slate-400 hover:text-red-600 dark:hover:text-red-400 rounded transition-colors cursor-pointer"
                              title="Hapus akun GTK"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          ))}
                      </div>
                    </td>
                  </tr>
                );
              })}

              {filteredUsers.length === 0 && (
                <tr>
                  <td
                    colSpan={5}
                    className="py-8 text-center text-xs text-slate-500 dark:text-slate-400"
                  >
                    Tidak ditemukan akun GTK yang cocok dengan pencarian &ldquo;{searchQuery}&rdquo;.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
