import { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  Printer,
  Download,
  QrCode,
  Search,
  Scissors,
  CheckSquare,
  Square,
} from 'lucide-react';
import { ERaporStore } from '../../store/useERaporStore';
import { RombelFilterBar } from '../common/RombelFilterBar';
import { buildStudentQrPayload } from '../../utils/qrAttendanceUtils';
import { Student } from '../../types/erapor';

interface CetakKartuQrSiswaProps {
  store: ERaporStore;
}

export function CetakKartuQrSiswa({ store }: CetakKartuQrSiswaProps) {
  const { state, currentUser, pushToast } = store;

  const defaultClassId =
    currentUser?.waliKelasId && state.classes.some((c) => c.id === currentUser.waliKelasId)
      ? currentUser.waliKelasId
      : state.classes[0]?.id ?? '';

  const [tingkatFilter, setTingkatFilter] = useState<string>('ALL');
  const [kelompokFilter, setKelompokFilter] = useState<string>('ALL');
  const [selectedClassId, setSelectedClassId] = useState<string>(defaultClassId);

  useEffect(() => {
    if (!state.classes.some((c) => c.id === selectedClassId)) {
      setSelectedClassId(defaultClassId);
    }
  }, [state.classes, selectedClassId, defaultClassId]);

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedIds, setSelectedIds] = useState<Record<string, boolean>>({});
  const [qrMap, setQrMap] = useState<Record<string, string>>({});

  const activeClass = state.classes.find((c) => c.id === selectedClassId);

  const classStudents = useMemo(
    () => state.students.filter((s) => s.classId === selectedClassId),
    [state.students, selectedClassId]
  );

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return classStudents;
    return classStudents.filter(
      (s) =>
        s.nama.toLowerCase().includes(q) ||
        s.nisn.toLowerCase().includes(q) ||
        s.nis.toLowerCase().includes(q)
    );
  }, [classStudents, searchQuery]);

  // Select all students in class by default whenever class changes
  useEffect(() => {
    const next: Record<string, boolean> = {};
    for (const s of classStudents) {
      next[s.id] = true;
    }
    setSelectedIds(next);
  }, [classStudents]);

  // Generate crisp real QR code data URLs for all students in the active class
  useEffect(() => {
    let cancelled = false;
    const className = activeClass?.nama ?? '';

    async function generateAll() {
      const entries = await Promise.all(
        classStudents.map(async (stu) => {
          const payload = buildStudentQrPayload(stu, className);
          const dataUrl = await QRCode.toDataURL(payload, {
            width: 240,
            margin: 1,
            errorCorrectionLevel: 'M',
            color: {
              dark: '#0f172a',
              light: '#ffffff',
            },
          });
          return [stu.id, dataUrl] as const;
        })
      );
      if (!cancelled) {
        setQrMap(Object.fromEntries(entries));
      }
    }

    if (classStudents.length > 0) {
      generateAll().catch(() => {});
    } else {
      setQrMap({});
    }

    return () => {
      cancelled = true;
    };
  }, [classStudents, activeClass?.nama]);

  const printableStudents = useMemo(
    () => filteredStudents.filter((s) => selectedIds[s.id] !== false),
    [filteredStudents, selectedIds]
  );

  const allSelected =
    filteredStudents.length > 0 &&
    filteredStudents.every((s) => selectedIds[s.id] !== false);

  const toggleAll = () => {
    const next: Record<string, boolean> = { ...selectedIds };
    const targetVal = !allSelected;
    for (const s of filteredStudents) {
      next[s.id] = targetVal;
    }
    setSelectedIds(next);
  };

  const toggleOne = (studentId: string) => {
    setSelectedIds((prev) => ({ ...prev, [studentId]: prev[studentId] === false }));
  };

  const handleDownloadCardPng = async (student: Student) => {
    const qrUrl = qrMap[student.id];
    if (!qrUrl || !activeClass) return;

    const canvas = document.createElement('canvas');
    canvas.width = 760;
    canvas.height = 460;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Crisp white card background
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Outer frame
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 4;
    ctx.strokeRect(8, 8, canvas.width - 16, canvas.height - 16);

    // Top school header band
    ctx.fillStyle = '#0d47a1';
    ctx.fillRect(8, 8, canvas.width - 16, 94);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.fillText(state.school.namaSekolah.toUpperCase(), 32, 46);
    ctx.font = '14px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.fillStyle = '#dbeafe';
    ctx.fillText(
      `KARTU ABSENSI DIGITAL QR CODE · TA ${state.school.tahunAjaran} (${state.school.semester})`,
      32,
      74
    );

    // Left student identity
    ctx.fillStyle = '#64748b';
    ctx.font = 'bold 13px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.fillText('NAMA PESERTA DIDIK', 32, 145);

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 26px "Plus Jakarta Sans", Arial, sans-serif';
    const nameLines = student.nama.length > 26
      ? [student.nama.slice(0, 26), student.nama.slice(26, 52)]
      : [student.nama];
    nameLines.forEach((line, i) => {
      ctx.fillText(line.trim(), 32, 178 + i * 32);
    });

    const baseY = nameLines.length > 1 ? 255 : 230;
    ctx.fillStyle = '#64748b';
    ctx.font = 'bold 13px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.fillText('NISN / NIS', 32, baseY);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 20px "IBM Plex Mono", monospace';
    ctx.fillText(`${student.nisn} / ${student.nis}`, 32, baseY + 28);

    ctx.fillStyle = '#64748b';
    ctx.font = 'bold 13px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.fillText('ROMBEL / FASE', 32, baseY + 70);
    ctx.fillStyle = '#0d47a1';
    ctx.font = 'bold 20px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.fillText(
      `Kelas ${activeClass.nama} (${activeClass.fase})`,
      32,
      baseY + 98
    );

    // Footer instruction
    ctx.fillStyle = '#475569';
    ctx.font = '13px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.fillText(
      'Pindai saat Check-In (Awal Jam) & Check-Out (Akhir Jam Pelajaran)',
      32,
      422
    );

    // QR Code on right
    const qrImg = new Image();
    qrImg.onload = () => {
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 2;
      ctx.strokeRect(486, 126, 236, 236);
      ctx.drawImage(qrImg, 494, 134, 220, 220);

      ctx.fillStyle = '#334155';
      ctx.font = 'bold 13px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`NISN ${student.nisn}`, 604, 388);

      const link = document.createElement('a');
      link.download = `Kartu_QR_${activeClass.nama.replace(/\s+/g, '_')}_${student.nisn}.png`;
      link.href = canvas.toDataURL('image/png');
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      pushToast(
        'success',
        `Kartu QR ${student.nama} diunduh`,
        'File PNG beresolusi tinggi siap dicetak atau dibagikan ke siswa.'
      );
    };
    qrImg.src = qrUrl;
  };

  return (
    <div className="space-y-6">
      {/* Header Controls (No-Print) */}
      <div className="no-print flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#0d47a1] dark:text-blue-400">
            Absensi Digital QR Code · {state.school.namaSekolah}
          </p>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100 tracking-tight mt-1">
            Cetak Kartu QR Absensi Siswa
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Setiap peserta didik otomatis memiliki QR Code unik berisi NISN, Nama, dan Rombel. Cetak dalam format kartu siap potong (A4) atau unduh sebagai gambar PNG.
          </p>
        </div>

        <button
          type="button"
          disabled={printableStudents.length === 0}
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#0d47a1] hover:bg-[#09367c] disabled:opacity-50 rounded-md whitespace-nowrap shrink-0 cursor-pointer transition-colors"
        >
          <Printer className="w-4 h-4" />
          Cetak Kartu QR ({printableStudents.length} Siswa)
        </button>
      </div>

      {/* Filter Bar (No-Print) */}
      <section className="no-print bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg p-4 space-y-4">
        <RombelFilterBar
          classes={state.classes}
          tingkatFilter={tingkatFilter}
          kelompokFilter={kelompokFilter}
          selectedClassId={selectedClassId}
          onTingkatChange={setTingkatFilter}
          onKelompokChange={setKelompokFilter}
          onClassChange={setSelectedClassId}
          compact
        />

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-700/70">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama siswa atau NISN..."
              className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0d47a1]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <button
              type="button"
              onClick={toggleAll}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:text-[#0d47a1] dark:hover:text-blue-400 cursor-pointer whitespace-nowrap"
            >
              {allSelected ? (
                <CheckSquare className="w-4 h-4 text-[#0d47a1] dark:text-blue-400" />
              ) : (
                <Square className="w-4 h-4 text-slate-400" />
              )}
              {allSelected ? 'Batalkan Pilih Semua' : 'Pilih Semua Siswa'}
            </button>
            <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">
              ·
            </span>
            <span className="text-slate-500 dark:text-slate-400 inline-flex items-center gap-1">
              <Scissors className="w-3.5 h-3.5" />
              Garis putus-putus sebagai panduan gunting saat cetak A4
            </span>
          </div>
        </div>
      </section>

      {/* Printable Cut-Out Student QR Cards Grid */}
      <div className="print-only-container">
        {filteredStudents.length === 0 ? (
          <div className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 rounded-lg p-12 text-center">
            <QrCode className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
              Tidak ada peserta didik ditemukan
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Pilih rombel lain atau ubah kata kunci pencarian.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 print:grid-cols-2 print:gap-3">
            {filteredStudents.map((stu) => {
              const isChecked = selectedIds[stu.id] !== false;
              const qrUrl = qrMap[stu.id];

              return (
                <div
                  key={stu.id}
                  className={`avoid-break relative rounded-lg border-2 border-dashed p-1.5 transition-opacity ${
                    isChecked
                      ? 'border-slate-300 dark:border-slate-600 print:border-slate-500'
                      : 'no-print border-slate-200 dark:border-slate-700 opacity-50'
                  }`}
                >
                  {/* Physical ID Card Canvas (Always crisp white paper style for instant print fidelity) */}
                  <div className="bg-white text-slate-900 rounded-md border border-slate-300 overflow-hidden shadow-xs print:shadow-none">
                    {/* Card Header */}
                    <div className="bg-[#0d47a1] text-white px-3.5 py-2.5 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        {state.school.logoKanan && (
                          <img
                            src={state.school.logoKanan}
                            alt="Logo Sekolah"
                            className="w-7 h-7 rounded bg-white p-0.5 object-contain shrink-0"
                          />
                        )}
                        <div className="min-w-0">
                          <p className="text-[11px] font-bold tracking-tight truncate uppercase">
                            {state.school.namaSekolah}
                          </p>
                          <p className="text-[10px] text-blue-100 truncate">
                            Kartu Absensi Digital QR · TA {state.school.tahunAjaran}
                          </p>
                        </div>
                      </div>

                      <label className="no-print inline-flex items-center gap-1 text-[10px] text-blue-100 cursor-pointer shrink-0">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => toggleOne(stu.id)}
                          className="rounded border-blue-200 cursor-pointer"
                        />
                        Cetak
                      </label>
                    </div>

                    {/* Card Body */}
                    <div className="p-3.5 flex items-center justify-between gap-3">
                      <div className="min-w-0 flex-1 space-y-2">
                        <div>
                          <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-wide">
                            Nama Peserta Didik
                          </p>
                          <p className="text-sm font-bold text-slate-900 leading-snug">
                            {stu.nama}
                          </p>
                        </div>

                        <div className="grid grid-cols-2 gap-2 text-[11px]">
                          <div>
                            <p className="text-[10px] text-slate-500">NISN</p>
                            <p className="font-mono font-bold text-slate-900 tabular-nums">
                              {stu.nisn}
                            </p>
                          </div>
                          <div>
                            <p className="text-[10px] text-slate-500">NIS / JK</p>
                            <p className="font-mono font-semibold text-slate-800 tabular-nums">
                              {stu.nis} · {stu.jenisKelamin}
                            </p>
                          </div>
                        </div>

                        <div>
                          <p className="text-[10px] text-slate-500">Rombel / Fase</p>
                          <p className="text-xs font-bold text-[#0d47a1]">
                            Kelas {activeClass?.nama} ({activeClass?.fase})
                            {activeClass?.kodeJurusan ? ` · ${activeClass.kodeJurusan}` : ''}
                          </p>
                        </div>
                      </div>

                      {/* Scannable QR Image */}
                      <div className="shrink-0 flex flex-col items-center">
                        <div className="w-[104px] h-[104px] border border-slate-200 rounded p-1 bg-white flex items-center justify-center">
                          {qrUrl ? (
                            <img
                              src={qrUrl}
                              alt={`QR Absensi ${stu.nama}`}
                              className="w-full h-full object-contain"
                            />
                          ) : (
                            <QrCode className="w-8 h-8 text-slate-300" />
                          )}
                        </div>
                        <span className="text-[9px] font-mono text-slate-500 mt-1 tabular-nums">
                          {stu.nisn}
                        </span>
                      </div>
                    </div>

                    {/* Card Footer */}
                    <div className="px-3.5 py-2 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-2">
                      <p className="text-[10px] text-slate-600">
                        Pindai saat Check-In Awal & Check-Out Akhir Jam
                      </p>
                      <button
                        type="button"
                        onClick={() => handleDownloadCardPng(stu)}
                        className="no-print inline-flex items-center gap-1 text-[11px] font-semibold text-[#0d47a1] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Download className="w-3 h-3" />
                        Simpan PNG
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
