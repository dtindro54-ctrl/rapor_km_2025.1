// Utilitas Otomatisasi Master CP, Tujuan Pembelajaran (TP), ATP & Ekstrakurikuler
// Mendukung Auto-Mapping (Kode Mapel / Nama Mata Pelajaran / Kode Ekskul EKS-OR, EKS-SENI, EKS-ROHANI),
// deteksi otomatis Fase & Tingkat Kelas (X, XI, XII secara terpisah), Alokasi Waktu (JP/Tahun),
// pembacaan multi-sheet & smart header detection (.xlsx/.xls/.csv), serta Auto-Distribute per tingkat kelas.

import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import {
  ClassRoom,
  EkskulOption,
  EkskulPembinaAssignment,
  Jenjang,
  MasterCPTP,
  SubjectItem,
  TeacherPlotting,
  TujuanPembelajaran,
} from '../types/erapor';
import { downloadCSV } from './raporUtils';

export const ALL_SUBJECTS_EKSKUL_VALUE = '__ALL__';
export const ALL_FASE_VALUE = '__ALL_FASE__';

export interface FaseOption {
  value: string;
  label: string;
  faseBase: string;
  tingkats: string[];
}

export function getFaseOptionsForJenjang(jenjang: Jenjang): FaseOption[] {
  switch (jenjang) {
    case 'PAUD':
      return [
        {
          value: ALL_FASE_VALUE,
          label: 'Semua Fase (Kelompok A & B)',
          faseBase: 'ALL',
          tingkats: ['A', 'B'],
        },
        {
          value: 'Fase Fondasi - A',
          label: 'Fase Fondasi (Kelompok A / Usia 4–5 Thn)',
          faseBase: 'Fase Fondasi',
          tingkats: ['A'],
        },
        {
          value: 'Fase Fondasi - B',
          label: 'Fase Fondasi (Kelompok B / Usia 5–6 Thn)',
          faseBase: 'Fase Fondasi',
          tingkats: ['B'],
        },
      ];
    case 'SD':
      return [
        {
          value: ALL_FASE_VALUE,
          label: 'Semua Fase (Kelas 1–6 SD)',
          faseBase: 'ALL',
          tingkats: ['1', '2', '3', '4', '5', '6'],
        },
        {
          value: 'Fase A',
          label: 'Fase A (Kelas 1–2 SD)',
          faseBase: 'Fase A',
          tingkats: ['1', '2'],
        },
        {
          value: 'Fase B',
          label: 'Fase B (Kelas 3–4 SD)',
          faseBase: 'Fase B',
          tingkats: ['3', '4'],
        },
        {
          value: 'Fase C',
          label: 'Fase C (Kelas 5–6 SD)',
          faseBase: 'Fase C',
          tingkats: ['5', '6'],
        },
      ];
    case 'SMP':
      return [
        {
          value: ALL_FASE_VALUE,
          label: 'Semua Fase (Kelas VII, VIII, IX)',
          faseBase: 'ALL',
          tingkats: ['VII', 'VIII', 'IX'],
        },
        {
          value: 'Fase D - VII',
          label: 'Fase D (Kelas VII SMP)',
          faseBase: 'Fase D',
          tingkats: ['VII'],
        },
        {
          value: 'Fase D - VIII',
          label: 'Fase D (Kelas VIII SMP)',
          faseBase: 'Fase D',
          tingkats: ['VIII'],
        },
        {
          value: 'Fase D - IX',
          label: 'Fase D (Kelas IX SMP)',
          faseBase: 'Fase D',
          tingkats: ['IX'],
        },
      ];
    case 'SMA':
      return [
        {
          value: ALL_FASE_VALUE,
          label: 'Semua Fase (Kelas X, XI, XII)',
          faseBase: 'ALL',
          tingkats: ['X', 'XI', 'XII'],
        },
        {
          value: 'Fase E',
          label: 'Fase E (Kelas X SMA)',
          faseBase: 'Fase E',
          tingkats: ['X'],
        },
        {
          value: 'Fase F - XI',
          label: 'Fase F (Kelas XI SMA)',
          faseBase: 'Fase F',
          tingkats: ['XI'],
        },
        {
          value: 'Fase F - XII',
          label: 'Fase F (Kelas XII SMA)',
          faseBase: 'Fase F',
          tingkats: ['XII'],
        },
      ];
    case 'SMK':
      return [
        {
          value: ALL_FASE_VALUE,
          label: 'Semua Fase (Kelas X, XI, XII)',
          faseBase: 'ALL',
          tingkats: ['X', 'XI', 'XII', 'XIII'],
        },
        {
          value: 'Fase E',
          label: 'Fase E (Kelas X SMK)',
          faseBase: 'Fase E',
          tingkats: ['X'],
        },
        {
          value: 'Fase F - XI',
          label: 'Fase F (Kelas XI SMK)',
          faseBase: 'Fase F',
          tingkats: ['XI'],
        },
        {
          value: 'Fase F - XII',
          label: 'Fase F (Kelas XII SMK)',
          faseBase: 'Fase F',
          tingkats: ['XII', 'XIII'],
        },
      ];
  }
}

export function getAllTingkatsForJenjang(jenjang: Jenjang): string[] {
  const opts = getFaseOptionsForJenjang(jenjang);
  return opts[0]?.tingkats ?? ['X', 'XI', 'XII'];
}

export function getTingkatsForFaseFilter(filterValue: string, jenjang: Jenjang): string[] {
  const opts = getFaseOptionsForJenjang(jenjang);
  const found = opts.find((o) => o.value === filterValue);
  if (found) return found.tingkats;
  if (filterValue === 'Fase F') return ['XI', 'XII'];
  if (filterValue === 'Fase D') return ['VII', 'VIII', 'IX'];
  if (filterValue === 'Fase E') return ['X'];
  return opts[0]?.tingkats ?? ['X', 'XI', 'XII'];
}

export function getCanonicalFaseBase(faseValue: string, jenjang: Jenjang): string {
  const opts = getFaseOptionsForJenjang(jenjang);
  const found = opts.find((o) => o.value === faseValue);
  if (found) {
    if (found.faseBase === 'ALL') {
      if (jenjang === 'SMA' || jenjang === 'SMK') return 'Fase E / F';
      if (jenjang === 'SMP') return 'Fase D';
      if (jenjang === 'SD') return 'Fase A / B / C';
      return 'Fase Fondasi';
    }
    return found.faseBase;
  }
  if (faseValue.startsWith('Fase F')) return 'Fase F';
  if (faseValue.startsWith('Fase D')) return 'Fase D';
  if (faseValue.startsWith('Fase E')) return 'Fase E';
  return faseValue || (jenjang === 'SMP' ? 'Fase D' : jenjang === 'PAUD' ? 'Fase Fondasi' : 'Fase E');
}

export function normalizeTingkatKey(rawTingkat: string, fallbackClassName = ''): string {
  const clean = rawTingkat.trim().toUpperCase().replace(/^KELAS\s+/i, '');
  const map: Record<string, string> = {
    '13': 'XIII',
    XIII: 'XIII',
    '12': 'XII',
    XII: 'XII',
    '11': 'XI',
    XI: 'XI',
    '10': 'X',
    X: 'X',
    '9': 'IX',
    IX: 'IX',
    '8': 'VIII',
    VIII: 'VIII',
    '7': 'VII',
    VII: 'VII',
    '6': '6',
    VI: '6',
    '5': '5',
    V: '5',
    '4': '4',
    IV: '4',
    '3': '3',
    III: '3',
    '2': '2',
    II: '2',
    '1': '1',
    I: '1',
    A: 'A',
    'KELOMPOK A': 'A',
    'TK A': 'A',
    B: 'B',
    'KELOMPOK B': 'B',
    'TK B': 'B',
  };
  if (map[clean]) return map[clean];

  const probe = `${clean} ${fallbackClassName}`.toUpperCase();
  if (/\b(XIII|13)\b|XIII[-.\s]|\b13[-.\s]/.test(probe)) return 'XIII';
  if (/\b(XII|12)\b|XII[-.\s]|\b12[-.\s]/.test(probe)) return 'XII';
  if (/\b(XI|11)\b|XI[-.\s]|\b11[-.\s]/.test(probe)) return 'XI';
  if (/\b(X|10)\b|X[-.\s]|\b10[-.\s]/.test(probe)) return 'X';
  if (/\b(IX|9)\b|IX[-.\s]|\b9[-.\s]/.test(probe)) return 'IX';
  if (/\b(VIII|8)\b|VIII[-.\s]|\b8[-.\s]/.test(probe)) return 'VIII';
  if (/\b(VII|7)\b|VII[-.\s]|\b7[-.\s]/.test(probe)) return 'VII';
  if (/\bKELOMPOK\s*B\b|\bTK\s*B\b/.test(probe)) return 'B';
  if (/\bKELOMPOK\s*A\b|\bTK\s*A\b/.test(probe)) return 'A';
  const sdMatch = probe.match(/\b([1-6])\b/);
  if (sdMatch) return sdMatch[1];

  return clean || 'Umum';
}

export function getEkskulDisplayCode(ekskul: EkskulOption): string {
  if (ekskul.kode) return ekskul.kode;
  const idLower = ekskul.id.toLowerCase();
  const nameLower = ekskul.nama.toLowerCase();
  if (idLower.includes('futsal') || nameLower.includes('olahraga') || nameLower.includes('futsal')) {
    return 'EKS-OR';
  }
  if (idLower.includes('tari') || nameLower.includes('seni') || nameLower.includes('karawitan')) {
    return 'EKS-SENI';
  }
  if (
    idLower.includes('rohani') ||
    nameLower.includes('rohani') ||
    nameLower.includes('rohis') ||
    nameLower.includes('rokris')
  ) {
    return 'EKS-ROHANI';
  }
  if (idLower.includes('pramuka') || nameLower.includes('pramuka')) return 'EKS-PRAM';
  if (idLower.includes('pmr') || nameLower.includes('pmr')) return 'EKS-PMR';
  if (idLower.includes('paskibra') || nameLower.includes('paskibra')) return 'EKS-PASKIBRA';
  if (idLower.includes('kir') || nameLower.includes('ilmiah')) return 'EKS-KIR';
  if (idLower.includes('robot') || nameLower.includes('robot')) return 'EKS-ROB';
  return ekskul.wajib ? 'EKS-W' : 'EKS-P';
}

export function getDefaultFaseForTarget(
  jenjang: Jenjang,
  subject?: SubjectItem,
  existingFase?: string
): string {
  const validOptions = getFaseOptionsForJenjang(jenjang);
  const validValues = new Set(validOptions.map((o) => o.value));

  if (existingFase) {
    if (validValues.has(existingFase)) return existingFase;
    if (existingFase === 'Fase F' && (jenjang === 'SMA' || jenjang === 'SMK')) {
      return 'Fase F';
    }
    if (existingFase === 'Fase E / F' && (jenjang === 'SMA' || jenjang === 'SMK')) {
      return 'Fase E / F';
    }
    if (existingFase === 'Fase D' && jenjang === 'SMP') {
      return 'Fase D';
    }
  }
  if (subject?.faseTag) {
    if (validValues.has(subject.faseTag)) return subject.faseTag;
    if (subject.faseTag === 'Fase F' && (jenjang === 'SMA' || jenjang === 'SMK')) {
      return 'Fase F';
    }
  }
  if (jenjang === 'SMA' || jenjang === 'SMK') return 'Fase E / F';
  if (jenjang === 'SMP') return 'Fase D';
  if (jenjang === 'SD') return 'Fase B';
  return 'Fase Fondasi';
}

/**
 * Mengembalikan tingkat kelas bawaan untuk mata pelajaran sesuai jenjang sekolah aktif
 * (mis. IPAS di SD -> Kelas 3–6 / Fase B–C, sedangkan IPAS di SMK -> Kelas X / Fase E;
 * IPA & IPS di SMP -> Kelas VII–IX / Fase D, sedangkan di SMA -> Kelas X / Fase E;
 * KKA di SD -> Kelas 5–6 / Fase C).
 */
export function getSubjectJenjangTingkats(subject: SubjectItem | undefined, jenjang: Jenjang): string[] {
  if (!subject) return getAllTingkatsForJenjang(jenjang);

  if (jenjang === 'PAUD') return ['A', 'B'];

  if (jenjang === 'SD') {
    if (subject.id === 'mapel-ipas') return ['3', '4', '5', '6'];
    if (subject.id === 'mapel-kka') return ['5', '6'];
    return ['1', '2', '3', '4', '5', '6'];
  }

  if (jenjang === 'SMP') {
    return ['VII', 'VIII', 'IX'];
  }

  if (jenjang === 'SMA') {
    if (subject.faseTag === 'Fase E') return ['X'];
    if (subject.faseTag === 'Fase F') return ['XI', 'XII'];
    return ['X', 'XI', 'XII'];
  }

  // SMK
  if (subject.faseTag === 'Fase E') return ['X'];
  if (subject.id === 'mapel-smk-pkl') return ['XII', 'XIII'];
  if (subject.faseTag === 'Fase F') return ['XI', 'XII', 'XIII'];
  return ['X', 'XI', 'XII', 'XIII'];
}

export function getDefaultTingkatsForTarget(
  jenjang: Jenjang,
  subject?: SubjectItem,
  existingRecord?: MasterCPTP
): string[] {
  if (existingRecord?.syncedTingkats && existingRecord.syncedTingkats.length > 0) {
    const validAll = new Set(getAllTingkatsForJenjang(jenjang));
    const validSynced = existingRecord.syncedTingkats.filter((t) => validAll.has(t));
    if (validSynced.length > 0) return validSynced;
  }
  const faseText = existingRecord?.fase || '';
  if (jenjang === 'SMA' || jenjang === 'SMK') {
    if (faseText === 'Fase E') return ['X'];
    if (faseText === 'Fase F - XI') return ['XI'];
    if (faseText === 'Fase F - XII') return jenjang === 'SMK' ? ['XII', 'XIII'] : ['XII'];
    if (faseText === 'Fase F') return ['XI', 'XII'];
    if (subject) return getSubjectJenjangTingkats(subject, jenjang);
    return jenjang === 'SMK' ? ['X', 'XI', 'XII', 'XIII'] : ['X', 'XI', 'XII'];
  }
  if (jenjang === 'SMP') {
    if (faseText === 'Fase D - VII') return ['VII'];
    if (faseText === 'Fase D - VIII') return ['VIII'];
    if (faseText === 'Fase D - IX') return ['IX'];
    return ['VII', 'VIII', 'IX'];
  }
  if (jenjang === 'SD') {
    if (faseText === 'Fase A') return ['1', '2'];
    if (faseText === 'Fase B') return ['3', '4'];
    if (faseText === 'Fase C') return ['5', '6'];
    if (faseText === 'Fase B / C') return ['3', '4', '5', '6'];
    if (subject) return getSubjectJenjangTingkats(subject, jenjang);
    return ['1', '2', '3', '4', '5', '6'];
  }
  if (faseText === 'Fase Fondasi - A') return ['A'];
  if (faseText === 'Fase Fondasi - B') return ['B'];
  return ['A', 'B'];
}

/**
 * Standar Alokasi Waktu (JP / Tahun) sesuai struktur Kurikulum Merdeka 2025.1 Kemendikdasmen.
 */
export function getStandardAlokasiWaktu(
  jenjang: Jenjang,
  targetId: string,
  targetName = '',
  isEkskul = false
): string {
  if (isEkskul || targetId.startsWith('eks-')) {
    return '36 JP / Tahun (Ekstrakurikuler)';
  }
  if (jenjang === 'PAUD') {
    return '900 Menit / Minggu';
  }

  const lower = `${targetId} ${targetName}`.toLowerCase();

  if (jenjang === 'SD') {
    if (lower.includes('bahasa indonesia')) return '216 JP / Tahun';
    if (lower.includes('matematika') || lower.includes('ipas')) return '180 JP / Tahun';
    if (
      lower.includes('agama') ||
      lower.includes('pancasila') ||
      lower.includes('pjok') ||
      lower.includes('seni')
    ) {
      return '108 JP / Tahun';
    }
    return '72 JP / Tahun';
  }

  if (jenjang === 'SMP') {
    if (lower.includes('bahasa indonesia')) return '180 JP / Tahun';
    if (
      lower.includes('matematika') ||
      lower.includes('ilmu pengetahuan alam') ||
      lower.includes('mapel-ipa')
    ) {
      return '144 JP / Tahun';
    }
    if (
      lower.includes('bahasa inggris') ||
      lower.includes('ilmu pengetahuan sosial') ||
      lower.includes('mapel-ips')
    ) {
      return '108 JP / Tahun';
    }
    return '72 JP / Tahun';
  }

  if (jenjang === 'SMK') {
    if (lower.includes('pkl') || lower.includes('praktik kerja')) return '792 JP / Semester';
    if (lower.includes('konsentrasi')) return '648 JP / Tahun';
    if (lower.includes('dasar-dasar') || lower.includes('program keahlian')) return '432 JP / Tahun';
    if (lower.includes('projek ipas') || lower.includes('ipas')) return '216 JP / Tahun';
    if (
      lower.includes('bahasa indonesia') ||
      lower.includes('matematika') ||
      lower.includes('bahasa inggris')
    ) {
      return '108 JP / Tahun';
    }
    return '72 JP / Tahun';
  }

  // SMA
  if (
    lower.includes('tingkat lanjut') ||
    lower.includes('fisika') ||
    lower.includes('kimia') ||
    lower.includes('biologi') ||
    lower.includes('ekonomi') ||
    lower.includes('geografi') ||
    lower.includes('sosiologi') ||
    lower.includes('antropologi')
  ) {
    return '180 JP / Tahun';
  }
  if (
    lower.includes('matematika') ||
    lower.includes('bahasa indonesia') ||
    lower.includes('bahasa inggris')
  ) {
    return '108 JP / Tahun';
  }
  return '72 JP / Tahun';
}

/**
 * Deteksi Fase Kurikulum Merdeka dari kolom Fase/Tingkat/Kelas maupun kode TP.
 */
export function detectFaseFromText(
  text: string,
  jenjang: Jenjang,
  fallbackFase: string,
  strictCellValue = ''
): string {
  const validBases = new Set<string>(
    jenjang === 'PAUD'
      ? ['Fase Fondasi']
      : jenjang === 'SD'
      ? ['Fase A', 'Fase B', 'Fase C', 'Fase A / B / C']
      : jenjang === 'SMP'
      ? ['Fase D']
      : ['Fase E', 'Fase F', 'Fase E / F']
  );

  const safeFallback = validBases.has(fallbackFase)
    ? fallbackFase
    : jenjang === 'PAUD'
    ? 'Fase Fondasi'
    : jenjang === 'SD'
    ? 'Fase B'
    : jenjang === 'SMP'
    ? 'Fase D'
    : 'Fase E / F';

  const cellNorm = strictCellValue.trim().toLowerCase();
  if (cellNorm) {
    // Combined E & F / All phases
    if (
      (jenjang === 'SMA' || jenjang === 'SMK') &&
      (/\b(semua|all|x\s*[-–/&,]\s*xii|10\s*[-–/&,]\s*12|e\s*[-–/&,]\s*f)\b/i.test(cellNorm) ||
        (cellNorm.includes('fase e') && cellNorm.includes('fase f')))
    ) {
      return 'Fase E / F';
    }

    const directMap: Record<string, string> = {
      fondasi: 'Fase Fondasi',
      'fase fondasi': 'Fase Fondasi',
      paud: 'Fase Fondasi',
      tk: 'Fase Fondasi',
      'kelompok a': 'Fase Fondasi',
      'kelompok b': 'Fase Fondasi',
      a: 'Fase A',
      'fase a': 'Fase A',
      '1': 'Fase A',
      '2': 'Fase A',
      i: 'Fase A',
      ii: 'Fase A',
      b: 'Fase B',
      'fase b': 'Fase B',
      '3': 'Fase B',
      '4': 'Fase B',
      iii: 'Fase B',
      iv: 'Fase B',
      c: 'Fase C',
      'fase c': 'Fase C',
      '5': 'Fase C',
      '6': 'Fase C',
      v: 'Fase C',
      vi: 'Fase C',
      d: 'Fase D',
      'fase d': 'Fase D',
      '7': 'Fase D',
      '8': 'Fase D',
      '9': 'Fase D',
      vii: 'Fase D',
      viii: 'Fase D',
      ix: 'Fase D',
      e: 'Fase E',
      'fase e': 'Fase E',
      '10': 'Fase E',
      x: 'Fase E',
      f: 'Fase F',
      'fase f': 'Fase F',
      '11': 'Fase F',
      '12': 'Fase F',
      '13': 'Fase F',
      xi: 'Fase F',
      xii: 'Fase F',
      xiii: 'Fase F',
      'xi-xii': 'Fase F',
      '11-12': 'Fase F',
      'xi & xii': 'Fase F',
      'xi, xii': 'Fase F',
      '11 & 12': 'Fase F',
      '11, 12': 'Fase F',
      'fase f (xi)': 'Fase F',
      'fase f (xii)': 'Fase F',
      'fase f - xi': 'Fase F',
      'fase f - xii': 'Fase F',
      'fase f (xi-xii)': 'Fase F',
    };
    if (directMap[cellNorm] && validBases.has(directMap[cellNorm])) {
      return directMap[cellNorm];
    }
  }

  const norm = `${strictCellValue} ${text}`.trim().toLowerCase();
  if (!norm) return safeFallback;

  if (
    (jenjang === 'SMA' || jenjang === 'SMK') &&
    (/\bfase\s*e\s*[/&,-]\s*f\b|\bkelas\s*x\s*[-–]\s*xii\b|\b10\s*[-–]\s*12\b|\bsemua\s*fase\b/i.test(
      norm
    ))
  ) {
    return 'Fase E / F';
  }

  const faseChecks: { regex: RegExp; fase: string }[] = [
    { regex: /\bfase\s*fondasi\b|\bpaud\b|\bkelompok\s*[ab]\b/i, fase: 'Fase Fondasi' },
    { regex: /\bfase\s*a\b|\bkelas\s*[12]\b/i, fase: 'Fase A' },
    { regex: /\bfase\s*b\b|\bkelas\s*[34]\b/i, fase: 'Fase B' },
    { regex: /\bfase\s*c\b|\bkelas\s*[56]\b/i, fase: 'Fase C' },
    { regex: /\bfase\s*d\b|\bkelas\s*(?:7|8|9|vii|viii|ix)\b|\.[d]\.\d/i, fase: 'Fase D' },
    {
      regex:
        /\bfase\s*f\b|\bkelas\s*(?:11|12|13|xi|xii|xiii)\b|\b(?:xi|xii|xiii)[-\s]?\d|\bxi\s*[-–/&,]\s*xii\b|\b11\s*[-–/&,]\s*12\b|\.[f]\.\d/i,
      fase: 'Fase F',
    },
    {
      regex: /\bfase\s*e\b|\bkelas\s*(?:10|x)\b|\bx[-\s]?\d|\.[e]\.\d/i,
      fase: 'Fase E',
    },
  ];

  for (const check of faseChecks) {
    if (check.regex.test(norm) && validBases.has(check.fase)) {
      return check.fase;
    }
  }

  return safeFallback;
}

/**
 * Deteksi daftar tingkat kelas secara eksplisit (mis. 'Fase F' atau 'XI-XII' -> ['XI', 'XII']
 * agar terdistribusi ke rombel Kelas 11 dan Kelas 12 secara terpisah).
 */
export function detectTingkatsFromText(
  strictFaseOrKelasCell: string,
  extraText: string,
  detectedFase: string,
  jenjang: Jenjang
): string[] {
  const cell = strictFaseOrKelasCell.trim().toLowerCase();
  const full = `${cell} ${extraText}`.trim().toLowerCase();

  if (jenjang === 'SMA' || jenjang === 'SMK') {
    // 1. Explicit ALL / X-XII / Fase E-F
    if (
      /\b(semua|all|x\s*[-–/&,]\s*xii|10\s*[-–/&,]\s*12|e\s*[-–/&,]\s*f|fase\s*e\s*[/&,]\s*f)\b/i.test(
        cell
      ) ||
      detectedFase === 'Fase E / F'
    ) {
      return ['X', 'XI', 'XII'];
    }

    // 2. Explicit XI & XII combined -> distribute to BOTH Kelas 11 and Kelas 12 separately
    if (
      /\b(xi\s*[-–/&,]\s*xii|11\s*[-–/&,]\s*12|xi\s+dan\s+xii|11\s+dan\s+12)\b/i.test(full)
    ) {
      return ['XI', 'XII'];
    }

    // 3. Explicit individual grade detection from dedicated cell or TP code/text
    const found: string[] = [];
    if (
      /\b(kelas\s*10|kelas\s*x|fase\s*e)\b/i.test(full) ||
      /^(10|x|e)$/i.test(cell) ||
      /\bx[-\s]?\d|\b10[-\s]?\d|\.e\.\d/i.test(full)
    ) {
      found.push('X');
    }
    if (
      /\b(kelas\s*11|kelas\s*xi|fase\s*f\s*[-–(]\s*xi)\b/i.test(full) ||
      /^(11|xi)$/i.test(cell) ||
      /\bxi[-\s]?\d|\b11[-\s]?\d/i.test(full)
    ) {
      found.push('XI');
    }
    if (
      /\b(kelas\s*12|kelas\s*xii|fase\s*f\s*[-–(]\s*xii)\b/i.test(full) ||
      /^(12|xii)$/i.test(cell) ||
      /\bxii[-\s]?\d|\b12[-\s]?\d/i.test(full)
    ) {
      found.push('XII');
    }
    if (found.length > 0) {
      return Array.from(new Set(found));
    }

    // 4. Fallback from detectedFase: Fase F -> BOTH ['XI', 'XII'] separately!
    if (detectedFase === 'Fase E') return ['X'];
    if (detectedFase === 'Fase F') return ['XI', 'XII'];
    return ['X', 'XI', 'XII'];
  }

  if (jenjang === 'SMP') {
    const found: string[] = [];
    if (/\b(kelas\s*7|kelas\s*vii|vii)\b/i.test(cell) || /^(7|vii)$/i.test(cell)) found.push('VII');
    if (/\b(kelas\s*8|kelas\s*viii|viii)\b/i.test(cell) || /^(8|viii)$/i.test(cell)) found.push('VIII');
    if (/\b(kelas\s*9|kelas\s*ix|ix)\b/i.test(cell) || /^(9|ix)$/i.test(cell)) found.push('IX');
    return found.length > 0 ? Array.from(new Set(found)) : ['VII', 'VIII', 'IX'];
  }

  if (jenjang === 'SD') {
    if (/\b(b\s*[/&,-]\s*c|3\s*[-–]\s*6)\b/i.test(cell) || detectedFase === 'Fase B / C') {
      return ['3', '4', '5', '6'];
    }
    if (/\b(semua|all|1\s*[-–]\s*6|a\s*[/&,-]\s*c)\b/i.test(cell) || detectedFase === 'Fase A / B / C') {
      return ['1', '2', '3', '4', '5', '6'];
    }
    const found: string[] = [];
    if (/\b(kelas\s*1|kls\s*1)\b/i.test(cell) || /^(1|i)$/i.test(cell)) found.push('1');
    if (/\b(kelas\s*2|kls\s*2)\b/i.test(cell) || /^(2|ii)$/i.test(cell)) found.push('2');
    if (/\b(kelas\s*3|kls\s*3)\b/i.test(cell) || /^(3|iii)$/i.test(cell)) found.push('3');
    if (/\b(kelas\s*4|kls\s*4)\b/i.test(cell) || /^(4|iv)$/i.test(cell)) found.push('4');
    if (/\b(kelas\s*5|kls\s*5)\b/i.test(cell) || /^(5|v)$/i.test(cell)) found.push('5');
    if (/\b(kelas\s*6|kls\s*6)\b/i.test(cell) || /^(6|vi)$/i.test(cell)) found.push('6');
    if (found.length > 0) return Array.from(new Set(found));
    if (detectedFase === 'Fase A') return ['1', '2'];
    if (detectedFase === 'Fase B') return ['3', '4'];
    if (detectedFase === 'Fase C') return ['5', '6'];
    return ['1', '2', '3', '4', '5', '6'];
  }

  // PAUD
  const paudFound: string[] = [];
  if (/\b(kelompok\s*a|tk\s*a)\b/i.test(cell) || /^a$/i.test(cell)) paudFound.push('A');
  if (/\b(kelompok\s*b|tk\s*b)\b/i.test(cell) || /^b$/i.test(cell)) paudFound.push('B');
  return paudFound.length > 0 ? Array.from(new Set(paudFound)) : ['A', 'B'];
}

export function detectAlokasiFromText(text: string, fallbackJp: string): string {
  const trimmed = text.trim();
  if (!trimmed) return fallbackJp;
  const jpMatch = trimmed.match(/(\d{2,4})\s*(jp|jam\s*pelajaran)(?:\s*\/\s*(tahun|semester|minggu))?/i);
  if (jpMatch) {
    const unit = jpMatch[3]
      ? jpMatch[3].charAt(0).toUpperCase() + jpMatch[3].slice(1).toLowerCase()
      : 'Tahun';
    return `${jpMatch[1]} JP / ${unit}`;
  }
  const pureNum = trimmed.match(/^(\d{2,4})$/);
  if (pureNum) {
    return `${pureNum[1]} JP / Tahun`;
  }
  return trimmed;
}

/**
 * Mengecek apakah sebuah Tujuan Pembelajaran (TP) cocok dengan filter dropdown Fase/Tingkat aktif.
 */
export function doesTpMatchFaseFilter(
  tp: TujuanPembelajaran,
  record: MasterCPTP | undefined,
  filterValue: string,
  jenjang: Jenjang,
  subject?: SubjectItem,
  isEkskul = false
): boolean {
  if (!filterValue || filterValue === ALL_FASE_VALUE) return true;
  const targetTingkats = getTingkatsForFaseFilter(filterValue, jenjang);

  // 1. Explicit per-TP tingkats (most accurate, set on CSV/Excel import or editor)
  if (tp.tingkats && tp.tingkats.length > 0) {
    return tp.tingkats.some((t) => targetTingkats.includes(normalizeTingkatKey(t)));
  }

  // 2. Per-TP fase tag
  if (tp.fase) {
    const tpTingkats = detectTingkatsFromText(tp.fase, tp.kode, tp.fase, jenjang);
    return tpTingkats.some((t) => targetTingkats.includes(t));
  }

  // 3. Ekskul applies across all tingkats unless restricted on TP
  if (isEkskul) return true;

  // 4. Record-level syncedTingkats / fase or subject.faseTag
  const recTingkats = getDefaultTingkatsForTarget(jenjang, subject, record);
  return recTingkats.some((t) => targetTingkats.includes(normalizeTingkatKey(t)));
}

/**
 * Mengecek apakah Mata Pelajaran / Ekstrakurikuler relevan untuk ditampilkan pada filter dropdown Fase/Tingkat aktif.
 */
export function doesTargetMatchFaseFilter(
  subject: SubjectItem | undefined,
  isEkskul: boolean,
  record: MasterCPTP | undefined,
  filterValue: string,
  jenjang: Jenjang
): boolean {
  if (!filterValue || filterValue === ALL_FASE_VALUE) return true;
  if (isEkskul) return true;

  // If this subject has any TP matching the selected Fase/Tingkat, always show it
  if (record && record.daftarTP.length > 0) {
    const anyTpMatches = record.daftarTP.some((tp) =>
      doesTpMatchFaseFilter(tp, record, filterValue, jenjang, subject, false)
    );
    if (anyTpMatches) return true;
  }

  const targetTingkats = getTingkatsForFaseFilter(filterValue, jenjang);

  // Use jenjang-aware subject tingkat mapping (fixes SD IPAS/KKA, SMP IPA/IPS, SMA Peminatan, SMK Kejuruan)
  if (subject) {
    const subjTingkats = getSubjectJenjangTingkats(subject, jenjang);
    return subjTingkats.some((t) => targetTingkats.includes(t));
  }

  return true;
}

/**
 * Mengambil daftar Tujuan Pembelajaran (TP) yang spesifik berlaku untuk suatu rombel/kelas
 * berdasarkan tingkat kelas & fase (sehingga Guru Kelas X hanya menilai TP Fase E,
 * Guru Kelas XI menilai TP Kelas XI/Fase F, Guru SD Kelas 2 menilai TP Fase A, dst.).
 * Jika belum ada TP yang bertag tingkat spesifik, fallback aman mengembalikan seluruh daftar TP.
 */
export function getApplicableTPsForClass(
  masterCP: MasterCPTP | undefined,
  cls: ClassRoom | undefined,
  jenjang: Jenjang,
  subject?: SubjectItem
): TujuanPembelajaran[] {
  if (!masterCP || masterCP.daftarTP.length === 0) return [];
  if (!cls) return masterCP.daftarTP;

  const classTingkat = normalizeTingkatKey(cls.tingkat, cls.nama);
  const classFase = cls.fase;

  const matched = masterCP.daftarTP.filter((tp) => {
    if (tp.tingkats && tp.tingkats.length > 0) {
      return tp.tingkats.some((t) => normalizeTingkatKey(t) === classTingkat);
    }
    if (tp.fase) {
      const tpTingkats = detectTingkatsFromText(tp.fase, tp.kode, tp.fase, jenjang);
      if (tpTingkats.includes(classTingkat)) return true;
      if (classFase && tp.fase.toLowerCase().includes(classFase.toLowerCase())) return true;
      return false;
    }
    return true;
  });

  // Safe fallback if a legacy record has TPs tagged differently than the class
  void subject;
  return matched.length > 0 ? matched : masterCP.daftarTP;
}

/**
 * Menentukan seluruh rombel/kelas dan guru mapel/pembina yang otomatis menerima sinkronisasi TP
 * berdasarkan Mapel/Ekskul, Fase, dan Tingkat Kelas (Kelas X, XI, XII dipetakan terpisah).
 */
export function resolveSyncedTargetsForMaster(params: {
  targetId: string;
  isEkskul: boolean;
  fases: string[];
  tingkats?: string[];
  filterFaseValue?: string;
  jenjang: Jenjang;
  classes: ClassRoom[];
  plottings: TeacherPlotting[];
  ekskulPlottings: EkskulPembinaAssignment[];
  subject?: SubjectItem;
}): {
  matchedClasses: ClassRoom[];
  matchedTeacherIds: string[];
  classesByTingkat: Record<string, ClassRoom[]>;
} {
  const {
    targetId,
    isEkskul,
    fases,
    tingkats,
    filterFaseValue,
    jenjang,
    classes,
    plottings,
    ekskulPlottings,
    subject,
  } = params;

  const filterTingkats =
    filterFaseValue && filterFaseValue !== ALL_FASE_VALUE
      ? new Set(getTingkatsForFaseFilter(filterFaseValue, jenjang))
      : null;

  const groupByTingkat = (list: ClassRoom[]): Record<string, ClassRoom[]> => {
    const grouped: Record<string, ClassRoom[]> = {};
    for (const cls of list) {
      const tk = normalizeTingkatKey(cls.tingkat, cls.nama);
      if (!grouped[tk]) grouped[tk] = [];
      grouped[tk].push(cls);
    }
    return grouped;
  };

  if (isEkskul) {
    const relevantPlottings = ekskulPlottings.filter((e) => e.ekskulId === targetId);
    const nonPaud = classes.filter((c) => c.jenjang !== 'PAUD');
    const classIdSet = new Set<string>();
    const teacherByClassId = new Map<string, Set<string>>();

    for (const assign of relevantPlottings) {
      let scopedClasses: ClassRoom[] = [];
      if (assign.scopeType === 'ALL_NON_PAUD') {
        scopedClasses = nonPaud;
      } else if (assign.scopeType === 'TINGKAT' && assign.tingkat) {
        const assignTk = normalizeTingkatKey(assign.tingkat);
        scopedClasses = nonPaud.filter(
          (c) => normalizeTingkatKey(c.tingkat, c.nama) === assignTk
        );
      } else if (assign.scopeType === 'CLASSES' && assign.classIds?.length) {
        scopedClasses = nonPaud.filter((c) => assign.classIds.includes(c.id));
      }
      for (const cls of scopedClasses) {
        classIdSet.add(cls.id);
        if (!teacherByClassId.has(cls.id)) teacherByClassId.set(cls.id, new Set());
        teacherByClassId.get(cls.id)!.add(assign.teacherId);
      }
    }

    let matchedClasses =
      classIdSet.size > 0
        ? nonPaud.filter((c) => classIdSet.has(c.id))
        : nonPaud.filter((c) => c.jenjang === jenjang);

    if (tingkats && tingkats.length > 0) {
      const allowedTk = new Set(tingkats.map((t) => normalizeTingkatKey(t)));
      matchedClasses = matchedClasses.filter((c) =>
        allowedTk.has(normalizeTingkatKey(c.tingkat, c.nama))
      );
    }

    if (filterTingkats) {
      matchedClasses = matchedClasses.filter((c) =>
        filterTingkats.has(normalizeTingkatKey(c.tingkat, c.nama))
      );
    }

    const teacherIds = filterTingkats
      ? Array.from(
          new Set(
            matchedClasses.flatMap((c) => Array.from(teacherByClassId.get(c.id) ?? []))
          )
        )
      : Array.from(new Set(relevantPlottings.map((e) => e.teacherId)));

    return {
      matchedClasses,
      matchedTeacherIds: teacherIds,
      classesByTingkat: groupByTingkat(matchedClasses),
    };
  }

  // Derive target tingkats from explicit tingkats OR fases
  const derivedTingkatSet = new Set<string>();
  if (tingkats && tingkats.length > 0) {
    tingkats.forEach((t) => derivedTingkatSet.add(normalizeTingkatKey(t)));
  } else {
    for (const f of fases) {
      if (!f) continue;
      if (f === 'Fase E / F' || f === ALL_FASE_VALUE) {
        getAllTingkatsForJenjang(jenjang).forEach((t) => derivedTingkatSet.add(t));
      } else {
        detectTingkatsFromText(f, '', f, jenjang).forEach((t) => derivedTingkatSet.add(t));
      }
    }
  }

  const faseBaseSet = new Set(
    fases
      .flatMap((f) =>
        f === 'Fase E / F'
          ? ['Fase E', 'Fase F']
          : f === 'Fase A / B / C'
          ? ['Fase A', 'Fase B', 'Fase C']
          : [getCanonicalFaseBase(f, jenjang)]
      )
      .filter(Boolean)
  );

  const plottedForSubject = plottings.filter((p) => p.subjectId === targetId);
  const plottedClassIds = new Set(plottedForSubject.map((p) => p.classId));

  const jenjangClasses = classes.filter((c) => c.jenjang === jenjang);
  const candidateClasses = jenjangClasses.length > 0 ? jenjangClasses : classes;

  const matchedMap = new Map<string, ClassRoom>();

  // 1. Include classes where a teacher is explicitly plotted for this subject
  for (const cls of candidateClasses) {
    if (plottedClassIds.has(cls.id)) {
      matchedMap.set(cls.id, cls);
    }
  }

  // 2. Auto-match all classes matching the detected Tingkat(s) (X, XI, XII separately!) or Fase(s)
  for (const cls of candidateClasses) {
    const clsTk = normalizeTingkatKey(cls.tingkat, cls.nama);
    const matchesByTingkat = derivedTingkatSet.size > 0 && derivedTingkatSet.has(clsTk);
    const matchesByFase =
      derivedTingkatSet.size === 0 &&
      (faseBaseSet.size === 0 || faseBaseSet.has(cls.fase));

    if (!matchesByTingkat && !matchesByFase) continue;

    // For SMA Peminatan subjects (MIPA/IPS/Bahasa), respect class peminatan if set on classes
    if (subject?.peminatanTag) {
      const hasTaggedClasses = candidateClasses.some(
        (c) =>
          (derivedTingkatSet.size === 0 ||
            derivedTingkatSet.has(normalizeTingkatKey(c.tingkat, c.nama))) &&
          Boolean(c.peminatan)
      );
      if (hasTaggedClasses && cls.peminatan && cls.peminatan !== subject.peminatanTag) {
        continue;
      }
    }

    matchedMap.set(cls.id, cls);
  }

  let matchedClasses = Array.from(matchedMap.values());

  // Apply dropdown filter (e.g. only Kelas XI or only Kelas XII)
  if (filterTingkats) {
    matchedClasses = matchedClasses.filter((c) =>
      filterTingkats.has(normalizeTingkatKey(c.tingkat, c.nama))
    );
  }

  const matchedClassIdSet = new Set(matchedClasses.map((c) => c.id));
  const matchedTeacherIds = Array.from(
    new Set(
      plottedForSubject
        .filter((p) => !filterTingkats || matchedClassIdSet.has(p.classId))
        .map((p) => p.teacherId)
    )
  );

  return {
    matchedClasses,
    matchedTeacherIds,
    classesByTingkat: groupByTingkat(matchedClasses),
  };
}

export interface ParsedCpTpTargetBatch {
  targetId: string;
  targetName: string;
  targetKode: string;
  isEkskul: boolean;
  fase: string;
  fases: string[];
  tingkats: string[];
  alokasiWaktu: string;
  capaianPembelajaran: string;
  daftarTP: TujuanPembelajaran[];
}

function compactKey(v: string): string {
  return v.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function readCellExactFirst(row: Record<string, unknown>, candidates: string[]): string {
  const entries = Object.entries(row);
  // Pass 1: exact normalized match
  for (const cand of candidates) {
    const target = compactKey(cand);
    for (const [k, v] of entries) {
      if (compactKey(k) === target) {
        const str = String(v ?? '').trim();
        if (str) return str;
      }
    }
  }
  // Pass 2: contains match (only for candidates >= 4 chars to avoid 'kode' matching 'kode_tp')
  for (const cand of candidates) {
    const target = compactKey(cand);
    if (target.length < 4) continue;
    for (const [k, v] of entries) {
      const nk = compactKey(k);
      if (nk.includes(target)) {
        const str = String(v ?? '').trim();
        if (str) return str;
      }
    }
  }
  return '';
}

const SUBJECT_ALIAS_TO_ID: Record<string, string[]> = {
  'mapel-pabp': ['pabp', 'pai', 'pak', 'pab', 'agama', 'pendidikanagama', 'agamaislam', 'budipekerti'],
  'mapel-pp': ['ppkn', 'pkn', 'pp', 'pancasila', 'pendidikanpancasila', 'kewarganegaraan'],
  'mapel-bind': ['bind', 'bindo', 'bin', 'ind', 'bi', 'bahasaindonesia', 'bhsindonesia', 'bhsindo'],
  'mapel-mat': ['mat', 'mtk', 'matematika', 'math', 'matematikawajib', 'matematikaumum'],
  'mapel-mat-ljt': ['matl', 'mtkl', 'matematikalanjut', 'matematikatingkatlanjut', 'matematikapeminatan'],
  'mapel-ipas': ['ipas', 'projekipas', 'ilmupengetahuanalamdansosial'],
  'mapel-ipa': ['ipa', 'ilmupengetahuanalam', 'sains'],
  'mapel-ips': ['ips', 'ilmupengetahuansosial'],
  'mapel-bing': ['bing', 'big', 'eng', 'ing', 'bahasainggris', 'bhsinggris', 'english'],
  'mapel-bing-ljt': ['bingl', 'bigl', 'bahasainggrislanjut', 'bahasainggristingkatlanjut'],
  // Note: standalone 'olahraga' is reserved for Ekskul OLAHRAGA (EKS-OR); PJOK uses pjok/penjas/jasmani
  'mapel-pjok': ['pjok', 'penjas', 'penjaskes', 'penjasorkes', 'jasmani', 'pendidikanjasmani'],
  'mapel-inf': ['inf', 'tik', 'informatika', 'komputer'],
  'mapel-kka': ['kka', 'koding', 'coding', 'kecerdasanartifisial', 'kodingka', 'kodingdanai', 'kodingdankecerdasanartifisial'],
  // Note: standalone 'seni' is reserved for Ekskul SENI (EKS-SENI); Seni Budaya uses sbd/sbk/senibudaya/prakarya
  'mapel-seni': ['sbd', 'sbk', 'sbdp', 'senibudaya', 'senirupa', 'senimusik', 'seniteater', 'prakarya', 'senibudayadanprakarya', 'senidanbudaya'],
  'mapel-sej': ['sej', 'sejarah', 'sejarahindonesia', 'sejarahwajib'],
  'mapel-sej-ljt': ['sejl', 'sejarahlanjut', 'sejarahtingkatlanjut', 'sejarahpeminatan'],
  'mapel-mulok': ['mlk', 'mulok', 'muatanlokal', 'bahasadaerah', 'bhsdaerah', 'bahasasunda', 'bahasajawa', 'bahasabali'],
  'mapel-fis': ['fis', 'fisika'],
  'mapel-kim': ['kim', 'kimia'],
  'mapel-bio': ['bio', 'biologi'],
  'mapel-sos': ['sos', 'sosiologi'],
  'mapel-eko': ['eko', 'ekonomi'],
  'mapel-geo': ['geo', 'geografi'],
  'mapel-bsi': ['bsi', 'sastraindonesia', 'bahasadansastraindonesia'],
  'mapel-ant': ['ant', 'antropologi'],
  'mapel-smk-ddpk': ['ddpk', 'dasardasarprogramkeahlian', 'dasarprogramkeahlian', 'dasarkejuruan'],
  'mapel-smk-kk': ['kk', 'konsentrasikeahlian', 'produktif', 'kejuruan'],
  'mapel-smk-pkk': ['pkk', 'kwu', 'kewirausahaan', 'projekkreatifdankewirausahaan', 'produkkreatif'],
  'mapel-smk-pkl': ['pkl', 'prakerin', 'praktikkerjalapangan'],
  'mapel-paud-jd': ['paudjd', 'jatidiri'],
  'mapel-paud-steam': ['paudst', 'steam', 'literasisteam', 'dasarliterasi'],
};

const EKSKUL_ALIAS_TO_ID: Record<string, string[]> = {
  'eks-pramuka': ['ekspram', 'ekspramuka', 'pramuka', 'kepramukaan', 'pendidikankepramukaan'],
  'eks-futsal': [
    'eksor',
    'eksolahraga',
    'eksfutsal',
    'olahraga',
    'olahragaprestasi',
    'ekskulolahraga',
    'ekstrakurikulerolahraga',
    'futsal',
    'futsaldanolahragaprestasi',
    'basket',
    'voli',
    'badminton',
    'sepakbola',
  ],
  'eks-tari': [
    'eksseni',
    'ekstari',
    'seni',
    'ekskulseni',
    'ekstrakurikulerseni',
    'kesenian',
    'senitari',
    'karawitan',
    'senitaridankarawitan',
    'paduansuara',
    'band',
    'tari',
  ],
  'eks-rohani': [
    'eksrohani',
    'eksrohis',
    'eksrokris',
    'rohani',
    'kerohanian',
    'ekskulrohani',
    'ekstrakurikulerrohani',
    'rohis',
    'rokris',
    'rokat',
    'rokhis',
    'keagamaan',
    'kerohanianislam',
    'kerohaniankristen',
    'btq',
    'tahfidz',
  ],
  'eks-pmr': ['ekspmr', 'pmr', 'palangmerah', 'palangmerahremaja'],
  'eks-paskibra': ['ekspaskibra', 'paskibra', 'paskib', 'pasukanpengibarbendera'],
  'eks-kir': ['ekskir', 'kir', 'karyailmiah', 'karyailmiahremaja'],
  'eks-robotika': ['eksrob', 'eksrobotika', 'robotika', 'robotik', 'kodingklub', 'robotikadankodingklub'],
};

function matchEkskulTarget(
  cleaned: string,
  norm: string,
  comp: string,
  ekskulOptions: EkskulOption[]
): { id: string; nama: string; kode: string; isEkskul: true } | null {
  // 1. Exact ID / Kode / Nama match
  for (const e of ekskulOptions) {
    const eKode = getEkskulDisplayCode(e);
    if (
      e.id.toLowerCase() === norm ||
      eKode.toLowerCase() === norm ||
      compactKey(eKode) === comp ||
      e.nama.toLowerCase() === norm ||
      compactKey(e.nama) === comp
    ) {
      return { id: e.id, nama: e.nama, kode: eKode, isEkskul: true };
    }
  }

  // 2. Alias dictionary match (covers OLAHRAGA/EKS-OR, SENI/EKS-SENI, ROHANI/EKS-ROHANI, PRAMUKA, PMR, etc.)
  for (const e of ekskulOptions) {
    const aliases = EKSKUL_ALIAS_TO_ID[e.id];
    if (aliases && aliases.includes(comp)) {
      return { id: e.id, nama: e.nama, kode: getEkskulDisplayCode(e), isEkskul: true };
    }
  }

  // 3. Keyword regex fallback for OLAHRAGA, SENI, ROHANI, PRAMUKA
  if (/\b(eks[-_\s]?or|olahraga|futsal|basket|voli)\b/i.test(norm) && !/\b(pjok|penjas|jasmani)\b/i.test(norm)) {
    const hit = ekskulOptions.find(
      (e) => e.id === 'eks-futsal' || e.kode === 'EKS-OR' || e.nama.toLowerCase().includes('olahraga')
    );
    if (hit) return { id: hit.id, nama: hit.nama, kode: getEkskulDisplayCode(hit), isEkskul: true };
  }
  if (/\b(eks[-_\s]?rohani|rohani|kerohanian|rohis|rokris|rokat|tahfidz|btq)\b/i.test(norm)) {
    const hit = ekskulOptions.find(
      (e) =>
        e.id === 'eks-rohani' ||
        e.kode === 'EKS-ROHANI' ||
        e.nama.toLowerCase().includes('rohani') ||
        e.nama.toLowerCase().includes('rohis')
    );
    if (hit) return { id: hit.id, nama: hit.nama, kode: getEkskulDisplayCode(hit), isEkskul: true };
  }
  if (
    /\b(eks[-_\s]?seni|seni\s*tari|karawitan|ekskul\s*seni|ekstrakurikuler\s*seni)\b/i.test(norm) ||
    comp === 'seni'
  ) {
    const hit = ekskulOptions.find(
      (e) => e.id === 'eks-tari' || e.kode === 'EKS-SENI' || e.nama.toLowerCase().includes('tari')
    );
    if (hit) return { id: hit.id, nama: hit.nama, kode: getEkskulDisplayCode(hit), isEkskul: true };
  }
  if (/\b(pramuka|kepramukaan)\b/i.test(norm)) {
    const pram = ekskulOptions.find((e) => e.nama.toLowerCase().includes('pramuka'));
    if (pram) return { id: pram.id, nama: pram.nama, kode: getEkskulDisplayCode(pram), isEkskul: true };
  }

  // 4. Substring match on ekskul names
  for (const e of ekskulOptions) {
    const eNorm = e.nama.toLowerCase();
    const eComp = compactKey(e.nama);
    if (
      (comp.length >= 4 && eComp.includes(comp)) ||
      (eComp.length >= 4 && comp.includes(eComp)) ||
      (norm.length >= 4 && eNorm.includes(norm)) ||
      (eNorm.length >= 4 && norm.includes(eNorm))
    ) {
      return { id: e.id, nama: e.nama, kode: getEkskulDisplayCode(e), isEkskul: true };
    }
  }

  void cleaned;
  return null;
}

function resolveTargetFromName(
  rawName: string,
  jenjangSubjects: SubjectItem[],
  ekskulOptions: EkskulOption[],
  preferEkskul = false
): { id: string; nama: string; kode: string; isEkskul: boolean; subject?: SubjectItem } | null {
  const cleaned = rawName.trim();
  if (!cleaned) return null;
  const norm = cleaned.toLowerCase();
  const comp = compactKey(cleaned);

  // 0. If row explicitly indicates Ekstrakurikuler or starts with EKS- / matches OLAHRAGA / SENI / ROHANI ekskul codes
  const looksLikeEkskulCode =
    preferEkskul ||
    comp.startsWith('eks') ||
    comp === 'olahraga' ||
    comp === 'seni' ||
    comp === 'rohani' ||
    comp === 'rohis' ||
    comp === 'rokris' ||
    comp === 'kerohanian';

  if (looksLikeEkskulCode) {
    const eksHit = matchEkskulTarget(cleaned, norm, comp, ekskulOptions);
    if (eksHit) return eksHit;
  }

  // 1. Exact ID / Kode / Nama match against active jenjang subjects
  for (const s of jenjangSubjects) {
    if (
      s.id.toLowerCase() === norm ||
      s.kode.toLowerCase() === norm ||
      compactKey(s.kode) === comp ||
      s.nama.toLowerCase() === norm ||
      compactKey(s.nama) === comp
    ) {
      return { id: s.id, nama: s.nama, kode: s.kode, isEkskul: false, subject: s };
    }
  }

  // 2. Alias dictionary match (handles BIN/MTK/BIG/PAI/PKN/TIK/KKA/FIS/KIM/etc.)
  for (const s of jenjangSubjects) {
    const aliases = SUBJECT_ALIAS_TO_ID[s.id];
    if (aliases && aliases.includes(comp)) {
      return { id: s.id, nama: s.nama, kode: s.kode, isEkskul: false, subject: s };
    }
  }

  // 3. Check Ekskul options before broad subject substring matching so OLAHRAGA/SENI/ROHANI aren't hijacked by PJOK/Seni Budaya
  const eksMatch = matchEkskulTarget(cleaned, norm, comp, ekskulOptions);
  if (eksMatch) return eksMatch;

  // 4. Substring / partial match on subjects (longest subject name checked first)
  const subjectsByLength = [...jenjangSubjects].sort((a, b) => b.nama.length - a.nama.length);
  for (const s of subjectsByLength) {
    const sNorm = s.nama.toLowerCase();
    const sComp = compactKey(s.nama);
    if (
      (comp.length >= 4 && sComp.includes(comp)) ||
      (sComp.length >= 4 && comp.includes(sComp)) ||
      (norm.length >= 4 && sNorm.includes(norm)) ||
      (sNorm.length >= 4 && norm.includes(sNorm))
    ) {
      return { id: s.id, nama: s.nama, kode: s.kode, isEkskul: false, subject: s };
    }
  }

  // 5. Keyword regex fallback for common abbreviations embedded in longer strings
  if (/\b(kka|koding|kecerdasan\s+artifisial)\b/i.test(norm)) {
    const kka = jenjangSubjects.find(
      (s) => s.kode === 'KKA' || s.nama.toLowerCase().includes('koding')
    );
    if (kka) return { id: kka.id, nama: kka.nama, kode: kka.kode, isEkskul: false, subject: kka };
  }
  if (/\b(agama|pabp|pai)\b/i.test(norm)) {
    const pabp = jenjangSubjects.find((s) => s.id === 'mapel-pabp');
    if (pabp) return { id: pabp.id, nama: pabp.nama, kode: pabp.kode, isEkskul: false, subject: pabp };
  }
  if (/\b(pjok|penjas|jasmani)\b/i.test(norm)) {
    const pjok = jenjangSubjects.find((s) => s.id === 'mapel-pjok');
    if (pjok) return { id: pjok.id, nama: pjok.nama, kode: pjok.kode, isEkskul: false, subject: pjok };
  }
  if (/\b(seni\s+budaya|prakarya|sbd|sbk|seni\s+rupa|seni\s+musik)\b/i.test(norm)) {
    const seni = jenjangSubjects.find((s) => s.id === 'mapel-seni');
    if (seni) return { id: seni.id, nama: seni.nama, kode: seni.kode, isEkskul: false, subject: seni };
  }
  if (/\b(mulok|muatan\s+lokal|bahasa\s+daerah)\b/i.test(norm)) {
    const mulok = jenjangSubjects.find((s) => s.id === 'mapel-mulok');
    if (mulok) return { id: mulok.id, nama: mulok.nama, kode: mulok.kode, isEkskul: false, subject: mulok };
  }

  return null;
}

/**
 * Mengonversi array 2D (AOA) dari sheet Excel / CSV menjadi daftar objek baris,
 * dengan deteksi otomatis baris header agar baris judul kop/keterangan di atas tabel tidak merusak parsing.
 */
function aoaToRowObjects(aoa: unknown[][]): Record<string, unknown>[] {
  if (!aoa || aoa.length === 0) return [];

  const headerKeywords = [
    'mapel',
    'matapelajaran',
    'kodemapel',
    'kodetp',
    'tujuanpembelajaran',
    'deskripsitp',
    'deskripsi',
    'fase',
    'elemen',
    'capaian',
    'ekskul',
    'alokasi',
    'atp',
  ];

  let headerRowIdx = 0;
  let bestScore = -1;
  const maxScan = Math.min(12, aoa.length);

  for (let r = 0; r < maxScan; r++) {
    const row = aoa[r] ?? [];
    let score = 0;
    for (const cell of row) {
      const ck = compactKey(String(cell ?? ''));
      if (!ck) continue;
      if (headerKeywords.some((kw) => ck === kw || ck.includes(kw))) {
        score += 2;
      }
    }
    if (score > bestScore && score >= 2) {
      bestScore = score;
      headerRowIdx = r;
    }
  }

  const rawHeaders = (aoa[headerRowIdx] ?? []).map((cell, i) => {
    const cleaned = String(cell ?? '').replace(/^\uFEFF/, '').trim();
    return cleaned || `Kolom_${i + 1}`;
  });

  const rows: Record<string, unknown>[] = [];
  for (let r = headerRowIdx + 1; r < aoa.length; r++) {
    const rawRow = aoa[r] ?? [];
    const hasAnyValue = rawRow.some((c) => String(c ?? '').trim().length > 0);
    if (!hasAnyValue) continue;
    const obj: Record<string, unknown> = {};
    rawHeaders.forEach((h, idx) => {
      obj[h] = rawRow[idx] ?? '';
    });
    rows.push(obj);
  }

  return rows;
}

export async function parseCpTpSpreadsheetFile(
  file: File,
  ctx: {
    selectedTargetId: string;
    jenjang: Jenjang;
    jenjangSubjects: SubjectItem[];
    ekskulOptions: EkskulOption[];
    currentFase: string;
    existingMaster: MasterCPTP[];
  }
): Promise<{
  batches: ParsedCpTpTargetBatch[];
  totalTPCount: number;
  unmatchedLabels: string[];
  warning?: string;
}> {
  const lowerName = file.name.toLowerCase();
  const sheetInputs: { sheetName: string; rows: Record<string, unknown>[] }[] = [];

  if (lowerName.endsWith('.xlsx') || lowerName.endsWith('.xls')) {
    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer, { type: 'array' });
    if (workbook.SheetNames.length === 0) {
      return {
        batches: [],
        totalTPCount: 0,
        unmatchedLabels: [],
        warning: 'File Excel tidak memiliki sheet aktif.',
      };
    }
    for (const sheetName of workbook.SheetNames) {
      const sheet = workbook.Sheets[sheetName];
      if (!sheet) continue;
      const aoa = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '' });
      const rows = aoaToRowObjects(aoa);
      if (rows.length > 0) {
        sheetInputs.push({ sheetName, rows });
      }
    }
  } else {
    const text = await file.text();
    const parsed = Papa.parse<string[]>(text, {
      header: false,
      skipEmptyLines: 'greedy',
    });
    const rows = aoaToRowObjects(parsed.data ?? []);
    if (rows.length > 0) {
      sheetInputs.push({ sheetName: file.name.replace(/\.[^.]+$/, ''), rows });
    }
  }

  if (sheetInputs.length === 0) {
    return {
      batches: [],
      totalTPCount: 0,
      unmatchedLabels: [],
      warning: 'File CSV/Excel kosong atau tidak memiliki baris data TP.',
    };
  }

  const batchMap = new Map<string, ParsedCpTpTargetBatch>();
  const unmatchedSet = new Set<string>();
  const isAllMode = ctx.selectedTargetId === ALL_SUBJECTS_EKSKUL_VALUE;

  const selectedSubject = ctx.jenjangSubjects.find((s) => s.id === ctx.selectedTargetId);
  const selectedEkskul = ctx.ekskulOptions.find((e) => e.id === ctx.selectedTargetId);
  const singleModeFallback = selectedSubject
    ? {
        id: selectedSubject.id,
        nama: selectedSubject.nama,
        kode: selectedSubject.kode,
        isEkskul: false,
        subject: selectedSubject,
      }
    : selectedEkskul
    ? {
        id: selectedEkskul.id,
        nama: selectedEkskul.nama,
        kode: getEkskulDisplayCode(selectedEkskul),
        isEkskul: true,
      }
    : null;

  let totalTPCount = 0;
  let globalRowIdx = 0;

  for (const { sheetName, rows } of sheetInputs) {
    const sheetTargetHint = resolveTargetFromName(
      sheetName,
      ctx.jenjangSubjects,
      ctx.ekskulOptions
    );

    for (const row of rows) {
      globalRowIdx++;

      const deskripsi =
        readCellExactFirst(row, [
          'Deskripsi_Tujuan_Pembelajaran',
          'Deskripsi Tujuan Pembelajaran',
          'Tujuan_Pembelajaran',
          'Tujuan Pembelajaran',
          'Rumusan_TP',
          'Rumusan TP',
          'Deskripsi_TP',
          'Deskripsi TP',
          'Indikator_Capaian',
          'Indikator Capaian',
          'Target_Capaian',
          'Target Capaian',
          'Deskripsi',
          'TP',
        ]) ||
        String(Object.values(row)[Object.values(row).length - 1] ?? '').trim();

      if (!deskripsi || deskripsi.length < 3) continue;

      const rawKodeMapel = readCellExactFirst(row, [
        'Kode_Mapel',
        'Kode Mapel',
        'Kd_Mapel',
        'Kd Mapel',
        'Kode_Mata_Pelajaran',
        'Kode Mata Pelajaran',
        'Kode_Subjek',
        'Kode_Ekskul',
        'Kode Ekskul',
      ]);

      const rawNamaMapel = readCellExactFirst(row, [
        'Nama_Mata_Pelajaran',
        'Nama Mata Pelajaran',
        'Mapel_atau_Ekskul',
        'Mapel atau Ekskul',
        'Mata_Pelajaran',
        'Mata Pelajaran',
        'Nama_Mapel',
        'Nama Mapel',
        'Mapel',
        'Ekstrakurikuler',
        'Ekskul',
        'Subject',
      ]);

      const rawKategori = readCellExactFirst(row, ['Kategori', 'Jenis', 'Kelompok']);
      const rawKodeTp = readCellExactFirst(row, ['Kode_TP', 'Kode TP', 'Kode']);
      const rawFaseCol = readCellExactFirst(row, [
        'Fase',
        'Fase_Kurikulum',
        'Fase Kurikulum',
      ]);
      const rawKelasCol = readCellExactFirst(row, [
        'Tingkat',
        'Kelas',
        'Tingkat_Kelas',
        'Tingkat Kelas',
      ]);
      const rawAlokasiCol = readCellExactFirst(row, [
        'Alokasi_Waktu',
        'Alokasi Waktu',
        'JP',
        'Jam_Pelajaran',
        'Jam Pelajaran',
      ]);
      const rawCpCol = readCellExactFirst(row, [
        'Capaian_Pembelajaran',
        'Capaian Pembelajaran',
        'CP',
      ]);
      const rawElemen = readCellExactFirst(row, ['Elemen', 'Domain', 'Dimensi', 'Materi', 'Lingkup Materi']);
      const rawUrutan = readCellExactFirst(row, ['Urutan_ATP', 'Urutan ATP', 'ATP', 'Urutan', 'No']);

      const preferEkskul =
        /ekskul|ekstrakurikuler/i.test(`${rawKategori} ${rawAlokasiCol} ${sheetName}`) ||
        /^eks[-_.\s]/i.test(rawKodeTp) ||
        /^eks[-_.\s]/i.test(rawKodeMapel);

      // Priority auto-mapping: Kode Mapel -> Nama Mata Pelajaran -> Kode TP prefix -> Sheet Name -> Single-Mode Target
      let resolvedTarget =
        (rawKodeMapel
          ? resolveTargetFromName(
              rawKodeMapel,
              ctx.jenjangSubjects,
              ctx.ekskulOptions,
              preferEkskul
            )
          : null) ??
        (rawNamaMapel
          ? resolveTargetFromName(
              rawNamaMapel,
              ctx.jenjangSubjects,
              ctx.ekskulOptions,
              preferEkskul
            )
          : null);

      if (!resolvedTarget && rawKodeTp) {
        const prefix = rawKodeTp.split(/[.:\s/]/)[0]?.trim();
        if (prefix && prefix.length >= 2) {
          resolvedTarget = resolveTargetFromName(
            prefix,
            ctx.jenjangSubjects,
            ctx.ekskulOptions,
            preferEkskul
          );
        }
      }

      if (!resolvedTarget && sheetTargetHint) {
        resolvedTarget = sheetTargetHint;
      }

      if (!resolvedTarget) {
        if (!isAllMode && singleModeFallback && !rawKodeMapel && !rawNamaMapel) {
          resolvedTarget = singleModeFallback;
        } else if (!rawKodeMapel && !rawNamaMapel && ctx.jenjangSubjects[0]) {
          resolvedTarget = {
            id: ctx.jenjangSubjects[0].id,
            nama: ctx.jenjangSubjects[0].nama,
            kode: ctx.jenjangSubjects[0].kode,
            isEkskul: false,
            subject: ctx.jenjangSubjects[0],
          };
        } else {
          unmatchedSet.add(rawNamaMapel || rawKodeMapel || 'Tidak Dikenal');
          continue;
        }
      }

      const existingRec = ctx.existingMaster.find((m) => m.subjectId === resolvedTarget!.id);
      const fallbackFaseBase =
        ctx.currentFase && ctx.currentFase !== ALL_FASE_VALUE
          ? getCanonicalFaseBase(ctx.currentFase, ctx.jenjang)
          : getDefaultFaseForTarget(ctx.jenjang, resolvedTarget.subject, existingRec?.fase);

      const strictFaseKelas = `${rawFaseCol} ${rawKelasCol}`.trim();
      const detectedFase = detectFaseFromText(
        `${sheetName} ${rawKodeTp} ${deskripsi}`,
        ctx.jenjang,
        fallbackFaseBase,
        strictFaseKelas
      );

      // Detect exact tingkat(s): 'Fase F' / 'XI-XII' -> ['XI', 'XII'] separately!
      const detectedTingkats = detectTingkatsFromText(
        strictFaseKelas,
        `${sheetName} ${rawKodeTp}`,
        detectedFase,
        ctx.jenjang
      );

      const defaultJp = getStandardAlokasiWaktu(
        ctx.jenjang,
        resolvedTarget.id,
        resolvedTarget.nama,
        resolvedTarget.isEkskul
      );
      const detectedAlokasi = detectAlokasiFromText(
        rawAlokasiCol,
        existingRec?.alokasiWaktu || defaultJp
      );

      let batch = batchMap.get(resolvedTarget.id);
      if (!batch) {
        batch = {
          targetId: resolvedTarget.id,
          targetName: resolvedTarget.nama,
          targetKode: resolvedTarget.kode,
          isEkskul: resolvedTarget.isEkskul,
          fase: detectedFase,
          fases: [detectedFase],
          tingkats: [...detectedTingkats],
          alokasiWaktu: detectedAlokasi,
          capaianPembelajaran:
            rawCpCol ||
            existingRec?.capaianPembelajaran ||
            (resolvedTarget.isEkskul
              ? `Capaian pembinaan ${resolvedTarget.nama} jenjang ${ctx.jenjang} dalam membentuk karakter, disiplin, kolaborasi, dan keterampilan peserta didik.`
              : `Capaian Pembelajaran ${resolvedTarget.nama} (${detectedFase}) jenjang ${ctx.jenjang} sesuai standar Kurikulum Merdeka 2025.1.`),
          daftarTP: [],
        };
        batchMap.set(resolvedTarget.id, batch);
      } else {
        if (!batch.fases.includes(detectedFase)) {
          batch.fases.push(detectedFase);
        }
        for (const tk of detectedTingkats) {
          if (!batch.tingkats.includes(tk)) {
            batch.tingkats.push(tk);
          }
        }
        if (rawCpCol && !batch.capaianPembelajaran) {
          batch.capaianPembelajaran = rawCpCol;
        }
      }

      const nextSeq = batch.daftarTP.length + 1;
      batch.daftarTP.push({
        id: `tp-imp-${resolvedTarget.id}-${Date.now()}-${globalRowIdx}`,
        kode: rawKodeTp || `${resolvedTarget.kode}.${nextSeq}`,
        elemen:
          rawElemen ||
          (resolvedTarget.isEkskul ? 'Pembinaan Karakter & Keterampilan' : 'Pemahaman Konsep'),
        atpUrutan: Number(rawUrutan) > 0 ? Number(rawUrutan) : nextSeq,
        deskripsi,
        fase: detectedFase,
        tingkats: detectedTingkats,
      });
      totalTPCount++;
    }
  }

  const batches = Array.from(batchMap.values());
  const unmatchedLabels = Array.from(unmatchedSet);

  if (batches.length === 0) {
    return {
      batches: [],
      totalTPCount: 0,
      unmatchedLabels,
      warning:
        unmatchedLabels.length > 0
          ? `Kolom Mata Pelajaran/Ekskul tidak cocok dengan jenjang ${ctx.jenjang}: ${unmatchedLabels.slice(0, 5).join(', ')}.`
          : 'Tidak ditemukan baris Tujuan Pembelajaran valid pada file yang diunggah.',
    };
  }

  return { batches, totalTPCount, unmatchedLabels };
}

export function downloadCpTpTemplateCsv(ctx: {
  selectedTargetId: string;
  jenjang: Jenjang;
  jenjangSubjects: SubjectItem[];
  ekskulOptions: EkskulOption[];
  activeFase: string;
}) {
  const isAll = ctx.selectedTargetId === ALL_SUBJECTS_EKSKUL_VALUE;
  const resolvedFaseSample =
    ctx.activeFase === ALL_FASE_VALUE
      ? ctx.jenjang === 'SMA' || ctx.jenjang === 'SMK'
        ? 'Fase E'
        : getDefaultFaseForTarget(ctx.jenjang)
      : getCanonicalFaseBase(ctx.activeFase, ctx.jenjang);

  if (isAll) {
    const s1 = ctx.jenjangSubjects[0];
    const s2 =
      (ctx.jenjang === 'SMA'
        ? ctx.jenjangSubjects.find((s) => s.kode === 'FIS' || s.faseTag === 'Fase F')
        : ctx.jenjang === 'SMK'
        ? ctx.jenjangSubjects.find((s) => s.kode === 'KK' || s.faseTag === 'Fase F')
        : ctx.jenjangSubjects[1]) ?? s1;

    const getSampleFaseAndKelas = (subj: SubjectItem | undefined) => {
      const tingkats = getSubjectJenjangTingkats(subj, ctx.jenjang);
      if (ctx.jenjang === 'PAUD') return { fase: 'Fase Fondasi', kelas: 'A-B', tag: 'PAUD' };
      if (ctx.jenjang === 'SD') {
        if (tingkats.every((t) => ['5', '6'].includes(t))) {
          return { fase: 'Fase C', kelas: '5-6', tag: 'C' };
        }
        if (tingkats.every((t) => ['3', '4', '5', '6'].includes(t))) {
          return { fase: 'Fase B', kelas: '3-4', tag: 'B' };
        }
        return { fase: 'Fase A', kelas: '1-2', tag: 'A' };
      }
      if (ctx.jenjang === 'SMP') return { fase: 'Fase D', kelas: 'VII-IX', tag: 'D' };
      if (subj?.faseTag === 'Fase F') return { fase: 'Fase F', kelas: 'XI-XII', tag: 'F' };
      return { fase: 'Fase E', kelas: 'X', tag: 'E' };
    };

    const meta1 = getSampleFaseAndKelas(s1);
    const meta2 = getSampleFaseAndKelas(s2);
    const allKelasLabel = getAllTingkatsForJenjang(ctx.jenjang).join('-');

    const rows: (string | number)[][] = [
      [
        s1?.kode ?? 'MAT',
        s1?.nama ?? 'Matematika',
        meta1.fase,
        meta1.kelas,
        getStandardAlokasiWaktu(ctx.jenjang, s1?.id ?? '', s1?.nama ?? ''),
        `Capaian Pembelajaran ${s1?.nama ?? 'Mapel'} (${meta1.fase}) Jenjang ${ctx.jenjang}.`,
        `${s1?.kode ?? 'TP'}.${meta1.tag}.1`,
        'Pemahaman Konsep',
        1,
        'Menganalisis konsep dasar dan menerapkannya pada pemecahan masalah kontekstual.',
      ],
    ];

    if (s2 && s2.id !== s1?.id) {
      rows.push([
        s2.kode,
        s2.nama,
        meta2.fase,
        meta2.kelas,
        getStandardAlokasiWaktu(ctx.jenjang, s2.id, s2.nama),
        `Capaian Pembelajaran ${s2.nama} (${meta2.fase}) Jenjang ${ctx.jenjang}.`,
        `${s2.kode}.${meta2.tag}.1`,
        'Analisis & Penerapan',
        1,
        'Menerapkan konsep dan menyajikan hasil proyek pembelajaran secara sistematis.',
      ]);
    }

    if (ctx.jenjang !== 'PAUD' && ctx.ekskulOptions.length > 0) {
      const eksOr = ctx.ekskulOptions.find((e) => e.id === 'eks-futsal');
      const eksSeni = ctx.ekskulOptions.find((e) => e.id === 'eks-tari');
      const eksRohani = ctx.ekskulOptions.find((e) => e.id === 'eks-rohani');

      if (eksOr) {
        rows.push([
          getEkskulDisplayCode(eksOr),
          eksOr.nama,
          'Semua Fase',
          allKelasLabel,
          '36 JP / Tahun (Ekstrakurikuler)',
          'Capaian pembinaan olahraga prestasi dalam mengembangkan sportivitas dan kebugaran.',
          'EKS-OR.1',
          'Sportivitas & Kebugaran',
          1,
          'Menunjukkan sportivitas, disiplin latihan, dan kerja sama tim dalam kegiatan olahraga.',
        ]);
      }
      if (eksSeni) {
        rows.push([
          getEkskulDisplayCode(eksSeni),
          eksSeni.nama,
          'Semua Fase',
          allKelasLabel,
          '36 JP / Tahun (Ekstrakurikuler)',
          'Capaian pembinaan seni dalam menumbuhkan kreativitas dan apresiasi budaya.',
          'EKS-SENI.1',
          'Ekspresi & Apresiasi Seni',
          1,
          'Menampilkan karya seni tari/musik secara ekspresif dan menjaga pelestarian budaya.',
        ]);
      }
      if (eksRohani) {
        rows.push([
          getEkskulDisplayCode(eksRohani),
          eksRohani.nama,
          'Semua Fase',
          allKelasLabel,
          '36 JP / Tahun (Ekstrakurikuler)',
          'Capaian pembinaan kerohanian dalam memperkuat keimanan, akhlak mulia, dan toleransi.',
          'EKS-ROHANI.1',
          'Keimanan & Akhlak Mulia',
          1,
          'Aktif berpartisipasi dalam kegiatan kerohanian dengan sikap santun dan toleran.',
        ]);
      }
    }

    downloadCSV(
      `Template_Master_CP_TP_Semua_Mapel_${ctx.jenjang}.csv`,
      [
        'Kode_Mapel',
        'Nama_Mata_Pelajaran',
        'Fase',
        'Kelas',
        'Alokasi_Waktu',
        'Capaian_Pembelajaran',
        'Kode_TP',
        'Elemen',
        'Urutan_ATP',
        'Deskripsi_Tujuan_Pembelajaran',
      ],
      rows
    );
    return;
  }

  const subj = ctx.jenjangSubjects.find((s) => s.id === ctx.selectedTargetId);
  const eks = ctx.ekskulOptions.find((e) => e.id === ctx.selectedTargetId);
  const targetName = subj?.nama ?? eks?.nama ?? 'Mata Pelajaran';
  const targetKode = subj?.kode ?? (eks ? getEkskulDisplayCode(eks) : 'TP');
  const jp = getStandardAlokasiWaktu(ctx.jenjang, ctx.selectedTargetId, targetName, Boolean(eks));

  downloadCSV(
    `Template_Master_TP_${targetKode}_${ctx.jenjang}.csv`,
    [
      'Kode_Mapel',
      'Nama_Mata_Pelajaran',
      'Fase',
      'Kelas',
      'Alokasi_Waktu',
      'Kode_TP',
      'Elemen',
      'Urutan_ATP',
      'Deskripsi_Tujuan_Pembelajaran',
    ],
    [
      [
        targetKode,
        targetName,
        resolvedFaseSample,
        getTingkatsForFaseFilter(ctx.activeFase, ctx.jenjang).join('-'),
        jp,
        `${targetKode}.1`,
        eks ? 'Kedisiplinan & Karakter' : 'Pemahaman Konsep',
        1,
        eks
          ? `Aktif berpartisipasi dalam latihan rutin ${targetName} dengan sikap disiplin dan kerja sama.`
          : `Memahami dan menerapkan konsep utama ${targetName} dalam menyelesaikan persoalan kontekstual.`,
      ],
      [
        targetKode,
        targetName,
        resolvedFaseSample,
        getTingkatsForFaseFilter(ctx.activeFase, ctx.jenjang).join('-'),
        jp,
        `${targetKode}.2`,
        eks ? 'Keterampilan & Kolaborasi' : 'Penerapan & Analisis',
        2,
        eks
          ? `Menunjukkan keterampilan teknis dan kepemimpinan yang baik pada kegiatan ${targetName}.`
          : `Mengevaluasi dan mempresentasikan hasil proyek pembelajaran ${targetName} secara sistematis.`,
      ],
    ]
  );
}

/**
 * Mengunduh Template Excel (.xlsx) Master CP/TP multi-mapel & ekstrakurikuler
 * sesuai jenjang sekolah aktif menggunakan SheetJS (xlsx).
 */
export function downloadCpTpTemplateXlsx(ctx: {
  selectedTargetId: string;
  jenjang: Jenjang;
  jenjangSubjects: SubjectItem[];
  ekskulOptions: EkskulOption[];
  activeFase: string;
}) {
  const headers = [
    'Kode_Mapel',
    'Nama_Mata_Pelajaran',
    'Fase',
    'Kelas',
    'Alokasi_Waktu',
    'Capaian_Pembelajaran',
    'Kode_TP',
    'Elemen',
    'Urutan_ATP',
    'Deskripsi_Tujuan_Pembelajaran',
  ];

  const isAll = ctx.selectedTargetId === ALL_SUBJECTS_EKSKUL_VALUE;
  const rows: (string | number)[][] = [];

  if (isAll) {
    const sampleSubjects = ctx.jenjangSubjects.slice(0, 4);
    if (ctx.jenjang === 'SMA' || ctx.jenjang === 'SMK') {
      const faseFSample = ctx.jenjangSubjects.find((s) => s.faseTag === 'Fase F');
      if (faseFSample && !sampleSubjects.some((s) => s.id === faseFSample.id)) {
        sampleSubjects.push(faseFSample);
      }
    }

    for (const s of sampleSubjects) {
      const tingkats = getSubjectJenjangTingkats(s, ctx.jenjang);
      let f = getDefaultFaseForTarget(ctx.jenjang, s);
      let kelasCol = tingkats.join('-');
      if (ctx.jenjang === 'PAUD') {
        f = 'Fase Fondasi';
        kelasCol = 'A-B';
      } else if (ctx.jenjang === 'SD') {
        f =
          tingkats.every((t) => ['5', '6'].includes(t))
            ? 'Fase C'
            : tingkats.every((t) => ['3', '4', '5', '6'].includes(t))
            ? 'Fase B / C'
            : 'Fase A / B / C';
        kelasCol = tingkats.length === 6 ? '1-6' : `${tingkats[0]}-${tingkats[tingkats.length - 1]}`;
      } else if (ctx.jenjang === 'SMP') {
        f = 'Fase D';
        kelasCol = 'VII-IX';
      } else {
        f = s.faseTag === 'Fase F' ? 'Fase F' : 'Fase E';
        kelasCol = f === 'Fase F' ? 'XI-XII' : 'X';
      }

      const jp = getStandardAlokasiWaktu(ctx.jenjang, s.id, s.nama, false);
      rows.push([
        s.kode,
        s.nama,
        f,
        kelasCol,
        jp,
        `Capaian Pembelajaran ${s.nama} (${f}) Jenjang ${ctx.jenjang} sesuai Kurikulum Merdeka 2025.1.`,
        `${s.kode}.1`,
        'Pemahaman Konsep',
        1,
        `Menganalisis konsep utama ${s.nama} dan menerapkannya pada permasalahan kontekstual.`,
      ]);
      rows.push([
        s.kode,
        s.nama,
        f,
        kelasCol,
        jp,
        `Capaian Pembelajaran ${s.nama} (${f}) Jenjang ${ctx.jenjang} sesuai Kurikulum Merdeka 2025.1.`,
        `${s.kode}.2`,
        'Penerapan & Keterampilan',
        2,
        `Menyajikan hasil proyek dan evaluasi pembelajaran ${s.nama} secara runtut dan mandiri.`,
      ]);
    }

    if (ctx.jenjang !== 'PAUD' && ctx.ekskulOptions.length > 0) {
      const sampleEkskuls = ctx.ekskulOptions.filter((e) =>
        ['eks-pramuka', 'eks-futsal', 'eks-tari', 'eks-rohani'].includes(e.id)
      );
      for (const e of sampleEkskuls) {
        const eksKode = getEkskulDisplayCode(e);
        rows.push([
          eksKode,
          e.nama,
          'Semua Fase',
          getAllTingkatsForJenjang(ctx.jenjang).join('-'),
          '36 JP / Tahun (Ekstrakurikuler)',
          `Capaian pembinaan ${e.nama} jenjang ${ctx.jenjang} untuk penguatan karakter, disiplin, dan bakat peserta didik.`,
          `${eksKode}.1`,
          'Karakter & Kemandirian',
          1,
          `Menunjukkan kedisiplinan, tanggung jawab, dan kerja sama aktif selama kegiatan ${e.nama}.`,
        ]);
      }
    }
  } else {
    const subj = ctx.jenjangSubjects.find((s) => s.id === ctx.selectedTargetId);
    const eks = ctx.ekskulOptions.find((e) => e.id === ctx.selectedTargetId);
    const targetName = subj?.nama ?? eks?.nama ?? 'Mata Pelajaran';
    const targetKode = subj?.kode ?? (eks ? getEkskulDisplayCode(eks) : 'TP');
    const jp = getStandardAlokasiWaktu(ctx.jenjang, ctx.selectedTargetId, targetName, Boolean(eks));
    const faseSample =
      ctx.activeFase === ALL_FASE_VALUE
        ? getDefaultFaseForTarget(ctx.jenjang, subj)
        : getCanonicalFaseBase(ctx.activeFase, ctx.jenjang);
    const kelasSample = getTingkatsForFaseFilter(ctx.activeFase, ctx.jenjang).join('-');
    const cpSample = eks
      ? `Capaian pembinaan ${targetName} jenjang ${ctx.jenjang} untuk pengembangan karakter dan keterampilan peserta didik.`
      : `Capaian Pembelajaran ${targetName} (${faseSample}) Jenjang ${ctx.jenjang} sesuai Kurikulum Merdeka 2025.1.`;

    rows.push([
      targetKode,
      targetName,
      faseSample,
      kelasSample,
      jp,
      cpSample,
      `${targetKode}.1`,
      eks ? 'Kedisiplinan & Karakter' : 'Pemahaman Konsep',
      1,
      eks
        ? `Aktif mengikuti latihan rutin ${targetName} dengan sikap disiplin dan kerja sama tim.`
        : `Memahami dan menerapkan konsep inti ${targetName} dalam menyelesaikan persoalan kontekstual.`,
    ]);
    rows.push([
      targetKode,
      targetName,
      faseSample,
      kelasSample,
      jp,
      cpSample,
      `${targetKode}.2`,
      eks ? 'Keterampilan & Kolaborasi' : 'Penerapan & Analisis',
      2,
      eks
        ? `Menunjukkan keterampilan teknis dan kepemimpinan yang baik pada kegiatan ${targetName}.`
        : `Mengevaluasi dan mempresentasikan hasil praktik/proyek ${targetName} secara sistematis.`,
    ]);
  }

  const sheet = XLSX.utils.aoa_to_sheet([headers, ...rows]);
  sheet['!cols'] = [
    { wch: 14 },
    { wch: 30 },
    { wch: 14 },
    { wch: 12 },
    { wch: 24 },
    { wch: 48 },
    { wch: 14 },
    { wch: 24 },
    { wch: 12 },
    { wch: 52 },
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, sheet, `CP_TP_${ctx.jenjang}`);
  const fileSuffix = isAll
    ? `Semua_Mapel_Ekskul_${ctx.jenjang}`
    : `${ctx.jenjangSubjects.find((s) => s.id === ctx.selectedTargetId)?.kode ?? 'EKS'}_${ctx.jenjang}`;
  XLSX.writeFile(wb, `Template_Master_CP_TP_${fileSuffix}.xlsx`);
}
