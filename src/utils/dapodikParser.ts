import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import { Jenjang, UserRole } from '../types/erapor';
import { parseCSV } from './raporUtils';

export interface DetectedRombelMeta {
  namaRombel: string;
  tingkat: string;
  fase: string;
  jenjang: Jenjang;
  peminatan?: string;
  konsentrasiKeahlian?: string;
  kodeJurusan?: string;
  labelKelompok: string;
  recommendedSubjectIds: string[];
}

export interface ParsedDapodikStudent {
  nama: string;
  nis: string;
  nisn: string;
  jenisKelamin: 'L' | 'P';
  tempatLahir: string;
  tanggalLahir: string;
  agama: string;
  namaOrangTua: string;
  alamat: string;
  rombelNama: string;
  rombelMeta: DetectedRombelMeta;
}

export interface ParsedDapodikGTK {
  nama: string;
  nip: string;
  nuptk: string;
  jenisPtk: string;
  statusKepegawaian: string;
  role: UserRole;
  jabatan: string;
}

interface SmkJurusanEntry {
  codes: string[];
  kodeUtama: string;
  namaKonsentrasi: string;
}

const SMK_KONSENTRASI_MAP: SmkJurusanEntry[] = [
  { codes: ['TJKT', 'TKJ'], kodeUtama: 'TKJ', namaKonsentrasi: 'Teknik Komputer dan Jaringan' },
  { codes: ['PPLG', 'RPL'], kodeUtama: 'RPL', namaKonsentrasi: 'Rekayasa Perangkat Lunak' },
  { codes: ['SIJA'], kodeUtama: 'SIJA', namaKonsentrasi: 'Sistem Informasi, Jaringan, dan Aplikasi' },
  { codes: ['DKV', 'MULTIMEDIA', 'MM'], kodeUtama: 'DKV', namaKonsentrasi: 'Desain Komunikasi Visual' },
  { codes: ['AKL', 'AKUNTANSI'], kodeUtama: 'AKL', namaKonsentrasi: 'Akuntansi dan Keuangan Lembaga' },
  { codes: ['MPLB', 'OTKP', 'PERKANTORAN'], kodeUtama: 'MPLB', namaKonsentrasi: 'Manajemen Perkantoran dan Layanan Bisnis' },
  { codes: ['TKRO', 'TKR', 'OTOMOTIF'], kodeUtama: 'TKR', namaKonsentrasi: 'Teknik Kendaraan Ringan' },
  { codes: ['TBSM', 'TSM'], kodeUtama: 'TBSM', namaKonsentrasi: 'Teknik Bisnis Sepeda Motor' },
  { codes: ['KULINER', 'TATABOGA', 'BOGA', 'TBG'], kodeUtama: 'KULINER', namaKonsentrasi: 'Kuliner / Tata Boga' },
  { codes: ['PERHOTELAN', 'HOTEL', 'PH'], kodeUtama: 'PH', namaKonsentrasi: 'Perhotelan' },
  { codes: ['BUSANA', 'TATA BUSANA', 'TBS'], kodeUtama: 'BUSANA', namaKonsentrasi: 'Desain dan Produksi Busana' },
  { codes: ['BDP', 'PEMASARAN', 'BISNIS DIGITAL'], kodeUtama: 'PM', namaKonsentrasi: 'Bisnis Digital dan Pemasaran' },
  { codes: ['TITL', 'LISTRIK'], kodeUtama: 'TITL', namaKonsentrasi: 'Teknik Instalasi Tenaga Listrik' },
  { codes: ['TPM', 'PEMESINAN', 'TP'], kodeUtama: 'TP', namaKonsentrasi: 'Teknik Pemesinan' },
  { codes: ['FARMASI', 'FKK'], kodeUtama: 'FKK', namaKonsentrasi: 'Farmasi Klinis dan Komunitas' },
  { codes: ['KEPERAWATAN', 'ASKEP'], kodeUtama: 'ASKEP', namaKonsentrasi: 'Asisten Keperawatan' },
  { codes: ['ATPH', 'AGRIBISNIS'], kodeUtama: 'ATPH', namaKonsentrasi: 'Agribisnis Tanaman Pangan dan Hortikultura' },
];

export function normalizeRombelDisplayName(rawRombelName: string): string {
  return rawRombelName
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/\s*-\s*/g, '-');
}

export function normalizeRombelLookupKey(rawRombelName: string): string {
  return normalizeRombelDisplayName(rawRombelName).toLowerCase();
}

export function detectRombelMetadata(
  rawRombelName: string,
  fallbackJenjang: Jenjang = 'SMP'
): DetectedRombelMeta {
  const namaRombel = normalizeRombelDisplayName(rawRombelName);
  const upper = namaRombel.toUpperCase();
  const tokens = upper.split(/[\s\-_/().]+/).filter(Boolean);

  // 1. Check PAUD / TK / Kelompok A/B
  if (
    /\b(PAUD|TK|KB|PLAYGROUP|KELOMPOK|KEL)\b/.test(upper) &&
    /\b(PAUD|TK|KB|PLAYGROUP|KELOMPOK|A|B)\b/.test(upper) &&
    !/\b(10|11|12|13|X|XI|XII|XIII|VII|VIII|IX)\b/.test(upper)
  ) {
    const tingkat = /\bB\b/.test(upper) ? 'B' : 'A';
    return {
      namaRombel,
      tingkat,
      fase: 'Fase Fondasi',
      jenjang: 'PAUD',
      labelKelompok: 'Fase Fondasi (PAUD)',
      recommendedSubjectIds: ['mapel-pabp', 'mapel-paud-jd', 'mapel-paud-steam'],
    };
  }

  // 2. Detect Tingkat (order matters: XIII, XII, XI, X, IX, VIII, VII, then Arabic 13..1)
  let tingkat = '';
  let numericLevel = 0;

  const firstToken =
    tokens[0] === 'KELAS' || tokens[0] === 'KLS' ? tokens[1] ?? '' : tokens[0] ?? '';
  const leadCheck = `${firstToken} ${tokens.slice(0, 3).join(' ')}`;

  if (
    /\bXIII\b|\b13\b/.test(leadCheck) ||
    /^XIII[\-_0-9A-Z]/.test(firstToken) ||
    /^13[\-_0-9A-Z]/.test(firstToken)
  ) {
    tingkat = 'XIII';
    numericLevel = 13;
  } else if (
    /\bXII\b|\b12\b/.test(leadCheck) ||
    /^XII[\-_0-9A-Z]/.test(firstToken) ||
    /^12[\-_0-9A-Z]/.test(firstToken)
  ) {
    tingkat = 'XII';
    numericLevel = 12;
  } else if (
    /\bXI\b|\b11\b/.test(leadCheck) ||
    /^XI[\-_0-9A-Z]/.test(firstToken) ||
    /^11[\-_0-9A-Z]/.test(firstToken)
  ) {
    tingkat = 'XI';
    numericLevel = 11;
  } else if (
    /\bX\b|\b10\b/.test(leadCheck) ||
    /^X[\-_0-9A-Z]/.test(firstToken) ||
    /^10[\-_0-9A-Z]/.test(firstToken)
  ) {
    tingkat = 'X';
    numericLevel = 10;
  } else if (
    /\bIX\b|\b9\b/.test(leadCheck) ||
    /^IX[\-_0-9A-Z]/.test(firstToken) ||
    /^9[A-Z0-9]/.test(firstToken)
  ) {
    tingkat = 'IX';
    numericLevel = 9;
  } else if (
    /\bVIII\b|\b8\b/.test(leadCheck) ||
    /^VIII[\-_0-9A-Z]/.test(firstToken) ||
    /^8[A-Z0-9]/.test(firstToken)
  ) {
    tingkat = 'VIII';
    numericLevel = 8;
  } else if (
    /\bVII\b|\b7\b/.test(leadCheck) ||
    /^VII[\-_0-9A-Z]/.test(firstToken) ||
    /^7[A-Z0-9]/.test(firstToken)
  ) {
    tingkat = 'VII';
    numericLevel = 7;
  } else {
    const sdMatch = firstToken.match(/^([1-6])([A-Z0-9]*)$/);
    const romanSd = tokens.find((t) => ['I', 'II', 'III', 'IV', 'V', 'VI'].includes(t));
    if (sdMatch) {
      numericLevel = Number(sdMatch[1]);
      tingkat = String(numericLevel);
    } else if (romanSd) {
      const mapRoman: Record<string, number> = { I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6 };
      numericLevel = mapRoman[romanSd];
      tingkat = String(numericLevel);
    }
  }

  // 3. Detect SMK Konsentrasi Keahlian
  const matchedSmk = SMK_KONSENTRASI_MAP.find((entry) =>
    entry.codes.some((code) => {
      if (code.includes(' ')) return upper.includes(code);
      return tokens.includes(code);
    })
  );

  // 4. Detect SMA Peminatan (MIPA/IPA, IPS, Bahasa/IBB)
  let detectedPeminatan: 'MIPA' | 'IPS' | 'Bahasa' | undefined;
  if (tokens.includes('MIPA') || tokens.includes('IPA')) {
    detectedPeminatan = 'MIPA';
  } else if (tokens.includes('IPS') || tokens.includes('IIS')) {
    detectedPeminatan = 'IPS';
  } else if (tokens.includes('BAHASA') || tokens.includes('IBB') || tokens.includes('BHS')) {
    detectedPeminatan = 'Bahasa';
  }

  // 5. Determine Fase & Jenjang
  if (numericLevel >= 1 && numericLevel <= 6) {
    const fase = numericLevel <= 2 ? 'Fase A' : numericLevel <= 4 ? 'Fase B' : 'Fase C';
    return {
      namaRombel,
      tingkat,
      fase,
      jenjang: 'SD',
      labelKelompok: `Umum SD (${fase})`,
      recommendedSubjectIds: [
        'mapel-pabp',
        'mapel-pp',
        'mapel-bind',
        'mapel-mat',
        'mapel-ipas',
        'mapel-bing',
        'mapel-pjok',
        'mapel-seni',
        'mapel-kka',
      ],
    };
  }

  if (numericLevel >= 7 && numericLevel <= 9) {
    return {
      namaRombel,
      tingkat,
      fase: 'Fase D',
      jenjang: 'SMP',
      labelKelompok: 'Umum SMP (Fase D)',
      recommendedSubjectIds: [
        'mapel-pabp',
        'mapel-pp',
        'mapel-bind',
        'mapel-mat',
        'mapel-ipa',
        'mapel-ips',
        'mapel-bing',
        'mapel-pjok',
        'mapel-inf',
        'mapel-kka',
      ],
    };
  }

  // Kelas X, XI, XII, XIII (SMA / SMK)
  if (numericLevel >= 10 && numericLevel <= 13) {
    const fase = numericLevel === 10 ? 'Fase E' : 'Fase F';

    // SMK path
    if (matchedSmk || numericLevel === 13 || fallbackJenjang === 'SMK') {
      const konsentrasi = matchedSmk ? matchedSmk.namaKonsentrasi : 'Kejuruan Umum';
      const kodeJurusan = matchedSmk?.kodeUtama ?? 'KJR';

      const smkUmum = [
        'mapel-pabp',
        'mapel-pp',
        'mapel-bind',
        'mapel-mat',
        'mapel-sej',
        'mapel-bing',
        'mapel-pjok',
        ...(fase === 'Fase E' ? ['mapel-ipas', 'mapel-inf', 'mapel-seni'] : []),
      ];

      const smkKejuruan =
        fase === 'Fase E'
          ? ['mapel-smk-ddpk', 'mapel-kka']
          : ['mapel-smk-kk', 'mapel-smk-pkk', 'mapel-smk-pkl', 'mapel-kka'];

      return {
        namaRombel,
        tingkat,
        fase,
        jenjang: 'SMK',
        konsentrasiKeahlian: konsentrasi,
        kodeJurusan,
        labelKelompok: `${konsentrasi} (${kodeJurusan})`,
        recommendedSubjectIds: [...smkUmum, ...smkKejuruan],
      };
    }

    // SMA path
    const smaWajib = [
      'mapel-pabp',
      'mapel-pp',
      'mapel-bind',
      'mapel-mat',
      'mapel-bing',
      'mapel-sej',
      'mapel-pjok',
      'mapel-seni',
    ];

    if (fase === 'Fase E') {
      return {
        namaRombel,
        tingkat,
        fase: 'Fase E',
        jenjang: 'SMA',
        peminatan: 'Umum (Fase E)',
        labelKelompok: 'Umum Fase E',
        recommendedSubjectIds: [...smaWajib, 'mapel-ipa', 'mapel-ips', 'mapel-inf', 'mapel-kka'],
      };
    }

    if (detectedPeminatan === 'MIPA') {
      return {
        namaRombel,
        tingkat,
        fase: 'Fase F',
        jenjang: 'SMA',
        peminatan: 'MIPA',
        labelKelompok: 'Peminatan MIPA',
        recommendedSubjectIds: [
          ...smaWajib,
          'mapel-mat-ljt',
          'mapel-fis',
          'mapel-kim',
          'mapel-bio',
          'mapel-kka',
        ],
      };
    }

    if (detectedPeminatan === 'IPS') {
      return {
        namaRombel,
        tingkat,
        fase: 'Fase F',
        jenjang: 'SMA',
        peminatan: 'IPS',
        labelKelompok: 'Peminatan IPS',
        recommendedSubjectIds: [
          ...smaWajib,
          'mapel-sos',
          'mapel-eko',
          'mapel-geo',
          'mapel-sej-ljt',
          'mapel-kka',
        ],
      };
    }

    if (detectedPeminatan === 'Bahasa') {
      return {
        namaRombel,
        tingkat,
        fase: 'Fase F',
        jenjang: 'SMA',
        peminatan: 'Bahasa',
        labelKelompok: 'Peminatan Bahasa',
        recommendedSubjectIds: [
          ...smaWajib,
          'mapel-bsi',
          'mapel-bing-ljt',
          'mapel-ant',
          'mapel-kka',
        ],
      };
    }

    // SMA Kurikulum Merdeka murni tanpa peminatan (e.g., XI-1, XI-F1, XII-1)
    return {
      namaRombel,
      tingkat,
      fase: 'Fase F',
      jenjang: 'SMA',
      peminatan: 'Umum (Pilihan Fleksibel)',
      labelKelompok: 'Kurikulum Merdeka Murni (Pilihan Fleksibel)',
      recommendedSubjectIds: [...smaWajib, 'mapel-inf', 'mapel-kka', 'mapel-eko', 'mapel-fis'],
    };
  }

  // Fallback for unrecognized naming
  return {
    namaRombel,
    tingkat: tingkat || 'Umum',
    fase:
      fallbackJenjang === 'PAUD'
        ? 'Fase Fondasi'
        : fallbackJenjang === 'SD'
        ? 'Fase A'
        : fallbackJenjang === 'SMP'
        ? 'Fase D'
        : 'Fase E',
    jenjang: fallbackJenjang,
    labelKelompok: `Umum (${fallbackJenjang})`,
    recommendedSubjectIds: ['mapel-pabp', 'mapel-pp', 'mapel-bind', 'mapel-mat', 'mapel-bing', 'mapel-kka'],
  };
}

function normalizeHeader(h: string): string {
  return String(h ?? '')
    .replace(/^\uFEFF/, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

function findColumnIndex(
  headers: string[],
  aliases: string[],
  excludeSubstrings: string[] = []
): number {
  const normalized = headers.map(normalizeHeader);
  const isExcluded = (h: string) =>
    excludeSubstrings.some((ex) => h.includes(normalizeHeader(ex)));

  // 1. Exact header match first
  for (const alias of aliases) {
    const normAlias = normalizeHeader(alias);
    const exactIdx = normalized.findIndex((h) => h === normAlias && !isExcluded(h));
    if (exactIdx >= 0) return exactIdx;
  }

  // 2. Partial header match
  for (const alias of aliases) {
    const normAlias = normalizeHeader(alias);
    const partialIdx = normalized.findIndex(
      (h) => h.includes(normAlias) && !isExcluded(h)
    );
    if (partialIdx >= 0) return partialIdx;
  }

  return -1;
}

function formatCellValue(cell: unknown): string {
  if (cell === null || cell === undefined) return '';
  if (cell instanceof Date && !Number.isNaN(cell.getTime())) {
    const y = cell.getFullYear();
    const m = String(cell.getMonth() + 1).padStart(2, '0');
    const d = String(cell.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  return String(cell).trim();
}

function normalizeDateCell(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '2010-01-01';
  // Excel numeric date serial (e.g., 39915 -> 2009-04-12)
  if (/^\d{5}$/.test(trimmed)) {
    const serial = Number(trimmed);
    if (serial > 20000 && serial < 60000) {
      const epoch = new Date(Date.UTC(1899, 11, 30));
      epoch.setUTCDate(epoch.getUTCDate() + serial);
      const y = epoch.getUTCFullYear();
      const m = String(epoch.getUTCMonth() + 1).padStart(2, '0');
      const d = String(epoch.getUTCDate()).padStart(2, '0');
      return `${y}-${m}-${d}`;
    }
  }
  return trimmed;
}

/**
 * Mencari baris header tabel sebenarnya pada file Excel/CSV Dapodik
 * (ekspor resmi Dapodik sering memiliki 3–6 baris judul kop di bagian atas).
 */
function findStudentHeaderRowIndex(rows: string[][]): number {
  const maxScan = Math.min(rows.length, 20);
  for (let i = 0; i < maxScan; i++) {
    const cols = rows[i];
    if (!cols || cols.length < 2) continue;
    const idxNama = findColumnIndex(
      cols,
      ['namapesertadidik', 'namasiswa', 'namalengkap', 'nama'],
      ['ayah', 'ibu', 'wali', 'orangtua', 'sekolah', 'rombel', 'dusun', 'kelurahan']
    );
    const idxRombel = findColumnIndex(cols, [
      'rombelsaatini',
      'namarombel',
      'rombel',
      'kelas',
      'kelassaatini',
    ]);
    if (idxNama >= 0 && idxRombel >= 0) {
      return i;
    }
  }
  return 0;
}

function findGtkHeaderRowIndex(rows: string[][]): number {
  const maxScan = Math.min(rows.length, 20);
  for (let i = 0; i < maxScan; i++) {
    const cols = rows[i];
    if (!cols || cols.length < 2) continue;
    const idxNama = findColumnIndex(
      cols,
      ['namaptk', 'namagtk', 'namaguru', 'namalengkap', 'nama'],
      ['ibu', 'ayah', 'sekolah', 'dusun', 'kelurahan']
    );
    const idxExtra = findColumnIndex(cols, ['nip', 'nuptk', 'jenisptk', 'statuskepegawaian', 'jabatan']);
    if (idxNama >= 0 && idxExtra >= 0) {
      return i;
    }
  }
  return 0;
}

export function parseDapodikStudentsMatrix(
  rows: string[][],
  fallbackJenjang: Jenjang = 'SMP'
): { students: ParsedDapodikStudent[]; warnings: string[] } {
  const nonEmptyRows = rows.filter((r) => r.some((cell) => String(cell ?? '').trim() !== ''));
  if (nonEmptyRows.length < 2) {
    return { students: [], warnings: ['File kosong atau hanya berisi baris header.'] };
  }

  const headerIdx = findStudentHeaderRowIndex(nonEmptyRows);
  const headers = nonEmptyRows[headerIdx];

  const idxNama = findColumnIndex(
    headers,
    ['namapesertadidik', 'namasiswa', 'namalengkap', 'nama'],
    ['ayah', 'ibu', 'wali', 'orangtua', 'sekolah', 'rombel', 'dusun', 'kelurahan']
  );
  const idxNipd = findColumnIndex(headers, ['nipd', 'nis', 'noinduk', 'nomorinduk']);
  const idxJk = findColumnIndex(headers, ['jk', 'jeniskelamin', 'kelamin', 'lp']);
  const idxNisn = findColumnIndex(headers, ['nisn']);
  const idxTempat = findColumnIndex(headers, ['tempatlahir', 'tmplahir']);
  const idxTanggal = findColumnIndex(headers, ['tanggallahir', 'tgllahir']);
  const idxRombel = findColumnIndex(headers, [
    'rombelsaatini',
    'namarombel',
    'rombel',
    'kelassaatini',
    'kelas',
  ]);
  const idxAgama = findColumnIndex(headers, ['agama']);
  const idxOrtu = findColumnIndex(headers, [
    'namaayah',
    'namaorangtua',
    'orangtua',
    'namawali',
    'wali',
    'namaibu',
  ]);
  const idxAlamat = findColumnIndex(headers, ['alamat', 'alamatjalan']);

  const warnings: string[] = [];
  if (idxNama < 0) warnings.push('Kolom "Nama" tidak ditemukan pada header file.');
  if (idxRombel < 0) {
    warnings.push('Kolom "Rombel Saat Ini" / "Kelas" tidak ditemukan pada header file.');
  }
  if (idxNama < 0 || idxRombel < 0) {
    return { students: [], warnings };
  }

  const students: ParsedDapodikStudent[] = [];
  let skippedMissingRombel = 0;

  for (let i = headerIdx + 1; i < nonEmptyRows.length; i++) {
    const cols = nonEmptyRows[i];
    const nama = (cols[idxNama] ?? '').trim();
    const rawRombel = (cols[idxRombel] ?? '').trim();

    if (!nama) continue;
    // Skip repeated subheader rows in official Dapodik Excel files (e.g., "Nama" / "1" / "2")
    const normNama = normalizeHeader(nama);
    if (normNama === 'nama' || normNama === 'namapesertadidik' || normNama === 'namasiswa') {
      continue;
    }

    if (!rawRombel) {
      skippedMissingRombel++;
      continue;
    }

    const rawJk = (idxJk >= 0 ? cols[idxJk] : 'L').trim().toUpperCase();
    const jenisKelamin: 'L' | 'P' =
      rawJk.startsWith('P') || rawJk === 'W' || rawJk.includes('PEREMPUAN') ? 'P' : 'L';

    const rawNisn = idxNisn >= 0 ? (cols[idxNisn] ?? '').trim().replace(/^'/, '') : '';
    const rawNis = idxNipd >= 0 ? (cols[idxNipd] ?? '').trim().replace(/^'/, '') : '';

    const rombelMeta = detectRombelMetadata(rawRombel, fallbackJenjang);

    students.push({
      nama,
      nis: rawNis || `2526${String(students.length + 1).padStart(4, '0')}`,
      nisn:
        rawNisn ||
        `00${Date.now().toString().slice(-5)}${String(students.length + 1).padStart(3, '0')}`,
      jenisKelamin,
      tempatLahir: (idxTempat >= 0 ? cols[idxTempat] : 'Indonesia').trim() || 'Indonesia',
      tanggalLahir: normalizeDateCell(idxTanggal >= 0 ? cols[idxTanggal] ?? '' : ''),
      agama: (idxAgama >= 0 ? cols[idxAgama] : 'Islam').trim() || 'Islam',
      namaOrangTua:
        (idxOrtu >= 0 ? cols[idxOrtu] : 'Orang Tua / Wali').trim() || 'Orang Tua / Wali',
      alamat: (idxAlamat >= 0 ? cols[idxAlamat] : '-').trim() || '-',
      rombelNama: rombelMeta.namaRombel,
      rombelMeta,
    });
  }

  if (skippedMissingRombel > 0) {
    warnings.push(
      `${skippedMissingRombel} baris dilewati karena kolom "Rombel Saat Ini" kosong.`
    );
  }

  return { students, warnings };
}

export function parseDapodikStudentsCSV(
  csvText: string,
  fallbackJenjang: Jenjang = 'SMP'
): { students: ParsedDapodikStudent[]; warnings: string[] } {
  const parsed = Papa.parse<string[]>(csvText, {
    skipEmptyLines: true,
  });
  const rows =
    parsed.data && parsed.data.length >= 2
      ? parsed.data.map((r) => r.map((c) => formatCellValue(c)))
      : parseCSV(csvText);
  return parseDapodikStudentsMatrix(rows, fallbackJenjang);
}

export async function parseDapodikStudentsFile(
  file: File,
  fallbackJenjang: Jenjang = 'SMP'
): Promise<{ students: ParsedDapodikStudent[]; warnings: string[] }> {
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.xlsx') || lower.endsWith('.xls')) {
    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer, { type: 'array', cellDates: true });
    const firstSheetName = workbook.SheetNames[0];
    if (!firstSheetName) {
      return { students: [], warnings: ['Workbook Excel tidak memiliki lembar kerja (sheet).'] };
    }
    const sheet = workbook.Sheets[firstSheetName];
    const rawMatrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
      header: 1,
      raw: false,
      defval: '',
    });
    const rows = rawMatrix.map((row) =>
      Array.isArray(row) ? row.map((cell) => formatCellValue(cell)) : []
    );
    return parseDapodikStudentsMatrix(rows, fallbackJenjang);
  }

  const text = await file.text();
  return parseDapodikStudentsCSV(text, fallbackJenjang);
}

export function parseDapodikGTKMatrix(
  rows: string[][]
): { gtkList: ParsedDapodikGTK[]; warnings: string[] } {
  const nonEmptyRows = rows.filter((r) => r.some((cell) => String(cell ?? '').trim() !== ''));
  if (nonEmptyRows.length < 2) {
    return { gtkList: [], warnings: ['File GTK kosong atau hanya berisi header.'] };
  }

  const headerIdx = findGtkHeaderRowIndex(nonEmptyRows);
  const headers = nonEmptyRows[headerIdx];

  const idxNama = findColumnIndex(
    headers,
    ['namaptk', 'namagtk', 'namaguru', 'namalengkap', 'nama'],
    ['ibu', 'ayah', 'sekolah', 'dusun']
  );
  const idxNip = findColumnIndex(headers, ['nip']);
  const idxNuptk = findColumnIndex(headers, ['nuptk', 'nik']);
  const idxJenisPtk = findColumnIndex(headers, ['jenisptk', 'jabatan', 'tugas']);
  const idxStatus = findColumnIndex(headers, ['statuskepegawaian', 'status', 'kepegawaian']);

  if (idxNama < 0) {
    return { gtkList: [], warnings: ['Kolom "Nama" tidak ditemukan pada file GTK.'] };
  }

  const gtkList: ParsedDapodikGTK[] = [];

  for (let i = headerIdx + 1; i < nonEmptyRows.length; i++) {
    const cols = nonEmptyRows[i];
    const nama = (cols[idxNama] ?? '').trim();
    if (!nama) continue;
    const normNama = normalizeHeader(nama);
    if (normNama === 'nama' || normNama === 'namaptk' || normNama === 'namagtk') continue;

    const nip = idxNip >= 0 ? (cols[idxNip] ?? '').trim().replace(/^'/, '') : '';
    const nuptk = idxNuptk >= 0 ? (cols[idxNuptk] ?? '').trim().replace(/^'/, '') : '';
    const jenisPtk =
      (idxJenisPtk >= 0 ? cols[idxJenisPtk] : 'Guru Mapel').trim() || 'Guru Mapel';
    const statusKepegawaian =
      (idxStatus >= 0 ? cols[idxStatus] : 'PNS').trim() || 'PNS';

    const upperPtk = jenisPtk.toUpperCase();
    let role: UserRole = 'GURU';
    if (upperPtk.includes('OPERATOR') || upperPtk.includes('ADMIN') || upperPtk.includes('KEPALA')) {
      role = 'ADMIN';
    } else if (upperPtk.includes('GURU KELAS') || upperPtk.includes('WALI')) {
      role = 'WALI_KELAS';
    }

    gtkList.push({
      nama,
      nip: nip || nuptk || `19900101202501${String(gtkList.length + 1).padStart(4, '0')}`,
      nuptk: nuptk || '-',
      jenisPtk,
      statusKepegawaian,
      role,
      jabatan: `${jenisPtk} (${statusKepegawaian})`,
    });
  }

  return { gtkList, warnings: [] };
}

export function parseDapodikGTKCSV(
  csvText: string
): { gtkList: ParsedDapodikGTK[]; warnings: string[] } {
  const parsed = Papa.parse<string[]>(csvText, {
    skipEmptyLines: true,
  });
  const rows =
    parsed.data && parsed.data.length >= 2
      ? parsed.data.map((r) => r.map((c) => formatCellValue(c)))
      : parseCSV(csvText);
  return parseDapodikGTKMatrix(rows);
}

export async function parseDapodikGTKFile(
  file: File
): Promise<{ gtkList: ParsedDapodikGTK[]; warnings: string[] }> {
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.xlsx') || lower.endsWith('.xls')) {
    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer, { type: 'array', cellDates: true });
    const firstSheetName = workbook.SheetNames[0];
    if (!firstSheetName) {
      return { gtkList: [], warnings: ['Workbook Excel GTK tidak memiliki sheet.'] };
    }
    const sheet = workbook.Sheets[firstSheetName];
    const rawMatrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
      header: 1,
      raw: false,
      defval: '',
    });
    const rows = rawMatrix.map((row) =>
      Array.isArray(row) ? row.map((cell) => formatCellValue(cell)) : []
    );
    return parseDapodikGTKMatrix(rows);
  }

  const text = await file.text();
  return parseDapodikGTKCSV(text);
}

export function downloadDapodikStudentTemplateXlsx(jenjang: Jenjang): void {
  const rombelSamples: Record<Jenjang, [string, string, string]> = {
    PAUD: ['Kelompok A', 'Kelompok B', 'Kelompok B'],
    SD: ['I-A', 'IV-A', 'VI-A'],
    SMP: ['VII-A', 'VIII-A', 'IX-A'],
    SMA: ['X-1', 'XI-1', 'XII-1'],
    SMK: ['X RPL 1', 'XI TKJ 1', 'XII RPL 1'],
  };
  const [r1, r2, r3] = rombelSamples[jenjang] ?? ['X-1', 'XI-1', 'XII-1'];

  const headers = [
    'Nama',
    'NIPD',
    'JK',
    'NISN',
    'Tempat Lahir',
    'Tanggal Lahir',
    'Rombel Saat Ini',
    'Agama',
    'Nama Orang Tua',
    'Alamat',
  ];

  const rows = [
    headers,
    ['Contoh Siswa 1', '25260001', 'L', '0091000001', 'Bandung', '2009-05-12', r1, 'Islam', 'Nama Orang Tua 1', 'Jl. Pendidikan No. 1'],
    ['Contoh Siswa 2', '25260002', 'P', '0081000002', 'Bandung', '2008-08-20', r2, 'Islam', 'Nama Orang Tua 2', 'Jl. Pendidikan No. 2'],
    ['Contoh Siswa 3', '25260003', 'L', '0071000003', 'Bandung', '2007-11-04', r3, 'Islam', 'Nama Orang Tua 3', 'Jl. Pendidikan No. 3'],
  ];

  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws['!cols'] = [
    { wch: 28 },
    { wch: 14 },
    { wch: 6 },
    { wch: 16 },
    { wch: 18 },
    { wch: 15 },
    { wch: 18 },
    { wch: 12 },
    { wch: 24 },
    { wch: 30 },
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Peserta Didik');
  XLSX.writeFile(wb, `Template_Dapodik_Siswa_${jenjang}.xlsx`);
}

export function getRombelKelompokFilterLabel(cls: {
  jenjang: Jenjang;
  peminatan?: string;
  konsentrasiKeahlian?: string;
  kodeJurusan?: string;
  fase: string;
}): string {
  if (cls.konsentrasiKeahlian) {
    return cls.kodeJurusan
      ? `${cls.konsentrasiKeahlian} (${cls.kodeJurusan})`
      : cls.konsentrasiKeahlian;
  }
  if (cls.peminatan) {
    return cls.peminatan;
  }
  return `Umum (${cls.jenjang} · ${cls.fase})`;
}
