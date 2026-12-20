// Parser Otomatis Akun GTK & Multi-Penugasan (CSV, Excel .xlsx/.xls, & PDF SK Pembagian Tugas)
// 100% client-side offline-first menggunakan papaparse, xlsx, dan pdfjs-dist.

import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { ClassRoom, EkskulOption, Jenjang, SubjectItem } from '../types/erapor';
import { downloadCSV } from './raporUtils';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface ParsedGtkImportRow {
  id: string;
  nama: string;
  nip: string;
  nuptk: string;
  username: string;
  defaultPin: string;
  teachingPairs: { subjectId: string; classId: string }[];
  isWaliKelas: boolean;
  waliClassId: string;
  isPembinaEkskul: boolean;
  ekskulIds: string[];
  isKoordinatorKokurikuler: boolean;
  source: 'CSV_EXCEL' | 'PDF_SK';
  rawMapelText?: string;
  rawKelasText?: string;
  notes?: string;
}

export interface GtkImportContext {
  jenjang: Jenjang;
  subjects: SubjectItem[];
  classes: ClassRoom[];
  ekskulOptions: EkskulOption[];
  existingUsernames: string[];
}

const TITLE_STOPWORDS = new Set([
  'drs',
  'dra',
  'dr',
  'prof',
  'ir',
  'hj',
  'h',
  's',
  'pd',
  'm',
  'si',
  'kom',
  'ag',
  'se',
  'st',
  'sh',
  'sos',
  'psi',
  'sn',
  'or',
  'gr',
  'mm',
  'mpd',
  'spd',
  'spdi',
  'skm',
  'skom',
  'ssi',
  'sag',
  'ssos',
  'spsi',
  'msi',
  'mkom',
  'mag',
  'mt',
  'me',
  'hum',
  'i',
  'ii',
]);

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^\w\s&/+.-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function compactKey(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, '');
}

export function generateCleanUsername(nama: string, usedSet: Set<string>): string {
  const cleaned = nama
    .replace(/,/g, ' ')
    .replace(/\./g, ' ')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((token) => token.length > 1 && !TITLE_STOPWORDS.has(token));

  const base =
    cleaned.length >= 2
      ? `${cleaned[0]}.${cleaned[1]}`
      : cleaned[0] || `guru.${Math.random().toString(36).slice(2, 6)}`;

  let candidate = base.slice(0, 24);
  let counter = 2;
  while (usedSet.has(candidate.toLowerCase())) {
    candidate = `${base.slice(0, 20)}${counter}`;
    counter++;
  }
  usedSet.add(candidate.toLowerCase());
  return candidate;
}

function generateDefaultPin(rawPin: string, nip: string, nuptk: string): string {
  const cleaned = rawPin.trim();
  if (cleaned.length >= 4) return cleaned;
  const digits = `${nip}${nuptk}`.replace(/\D/g, '');
  if (digits.length >= 6) {
    return digits.slice(-6);
  }
  return '123456';
}

function isTruthyFlag(value: string): boolean {
  const norm = value.trim().toLowerCase();
  if (!norm) return false;
  return (
    norm === 'ya' ||
    norm === 'yes' ||
    norm === 'y' ||
    norm === 'true' ||
    norm === '1' ||
    norm === 'aktif' ||
    norm === 'v' ||
    norm === '✓' ||
    norm.includes('koordinator') ||
    norm.includes('kokurikuler') ||
    norm.includes('p5')
  );
}

const SUBJECT_ALIAS_PATTERNS: { pattern: RegExp; keywords: string[] }[] = [
  { pattern: /\b(kka|koding|coding|kecerdasan\s+artifisial)\b/i, keywords: ['koding', 'kka', 'kecerdasan'] },
  { pattern: /\b(informatika|tik|komputer)\b/i, keywords: ['informatika', 'inf'] },
  { pattern: /\b(b\.?\s*indo|bindo|bahasa\s+indonesia|b\s+indonesia)\b/i, keywords: ['bahasa indonesia', 'bin'] },
  { pattern: /\b(b\.?\s*ing|bing|bahasa\s+inggris|b\s+inggris|english)\b/i, keywords: ['bahasa inggris', 'big'] },
  { pattern: /\b(mtk|matematika\s+lanjut|mat\.?\s*lanjut)\b/i, keywords: ['matematika tingkat lanjut', 'matematika'] },
  { pattern: /\b(mtk|matematika)\b/i, keywords: ['matematika', 'mtk'] },
  { pattern: /\b(pai|pabp|pend\.?\s*agama|agama\s+islam|pendidikan\s+agama)\b/i, keywords: ['pendidikan agama', 'pabp', 'pai'] },
  { pattern: /\b(ppkn|pkn|pend\.?\s*pancasila|pendidikan\s+pancasila|pancasila)\b/i, keywords: ['pendidikan pancasila', 'pp'] },
  { pattern: /\b(pjok|penjas|penjasorkes|olahraga)\b/i, keywords: ['pjok', 'jasmani'] },
  { pattern: /\b(ipas|ilmu\s+pengetahuan\s+alam\s+dan\s+sosial)\b/i, keywords: ['ipas'] },
  { pattern: /\b(ipa|ilmu\s+pengetahuan\s+alam)\b/i, keywords: ['ilmu pengetahuan alam', 'ipa'] },
  { pattern: /\b(ips|ilmu\s+pengetahuan\s+sosial)\b/i, keywords: ['ilmu pengetahuan sosial', 'ips'] },
  { pattern: /\b(fisika|fis)\b/i, keywords: ['fisika', 'fis'] },
  { pattern: /\b(kimia|kim)\b/i, keywords: ['kimia', 'kim'] },
  { pattern: /\b(biologi|bio)\b/i, keywords: ['biologi', 'bio'] },
  { pattern: /\b(ekonomi|eko)\b/i, keywords: ['ekonomi', 'eko'] },
  { pattern: /\b(geografi|geo)\b/i, keywords: ['geografi', 'geo'] },
  { pattern: /\b(sosiologi|sos)\b/i, keywords: ['sosiologi', 'sos'] },
  { pattern: /\b(sejarah|sej)\b/i, keywords: ['sejarah', 'sej'] },
  { pattern: /\b(pkwu|prakarya|kewirausahaan)\b/i, keywords: ['prakarya', 'pkwu'] },
  { pattern: /\b(seni\s+budaya|sbk|sbdp|seni\s+rupa|seni\s+musik|seni\s+tari|seni)\b/i, keywords: ['seni', 'sbk'] },
  { pattern: /\b(mulok|muatan\s+lokal|bahasa\s+daerah|b\.?\s*sunda|b\.?\s*jawa)\b/i, keywords: ['muatan lokal', 'mulok', 'daerah'] },
  { pattern: /\b(pkl|praktik\s+kerja\s+lapangan)\b/i, keywords: ['praktik kerja lapangan', 'pkl'] },
  { pattern: /\b(dasar[\s-]+dasar\s+program|konsentrasi\s+keahlian|produktif|kejuruan)\b/i, keywords: ['konsentrasi', 'program keahlian', 'kejuruan'] },
];

export function matchSubjectIdsFromText(
  rawText: string,
  subjects: SubjectItem[],
  jenjang: Jenjang
): string[] {
  if (!rawText || !rawText.trim()) return [];
  const jenjangSubjects = subjects.filter((s) => s.jenjang.includes(jenjang));
  const pool = jenjangSubjects.length > 0 ? jenjangSubjects : subjects;
  const matchedIds = new Set<string>();

  const segments = rawText
    .split(/[;,|\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const checkChunk = (chunk: string) => {
    const normChunk = normalizeText(chunk);
    const compactChunk = compactKey(chunk);
    if (!normChunk) return;

    let foundInChunk = false;

    // 1. Direct match by subject full name or exact code
    for (const subj of pool) {
      const normName = normalizeText(subj.nama);
      const normKode = subj.kode.toLowerCase();
      const kodeRegex = new RegExp(`(^|[^a-z0-9])${normKode.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-z0-9]|$)`, 'i');

      if (
        normChunk.includes(normName) ||
        (normName.length >= 6 && normName.includes(normChunk) && normChunk.length >= 4) ||
        (normKode.length >= 2 && kodeRegex.test(normChunk)) ||
        (compactChunk.length >= 4 && compactKey(subj.nama) === compactChunk)
      ) {
        matchedIds.add(subj.id);
        foundInChunk = true;
      }
    }

    // 2. Alias matching for Indonesian SK abbreviations
    if (!foundInChunk) {
      for (const alias of SUBJECT_ALIAS_PATTERNS) {
        if (alias.pattern.test(chunk)) {
          const hit = pool.find((s) => {
            const lowerName = s.nama.toLowerCase();
            const lowerKode = s.kode.toLowerCase();
            return alias.keywords.some((kw) => lowerName.includes(kw) || lowerKode === kw);
          });
          if (hit) {
            matchedIds.add(hit.id);
          }
        }
      }
    }
  };

  for (const seg of segments) {
    checkChunk(seg);
  }
  if (matchedIds.size === 0) {
    checkChunk(rawText);
  }

  return Array.from(matchedIds);
}

export function matchClassIdsFromText(rawText: string, classes: ClassRoom[]): string[] {
  if (!rawText || !rawText.trim() || classes.length === 0) return [];
  const normAll = normalizeText(rawText);
  if (/\b(semua\s*kelas|seluruh\s*kelas|semua\s*rombel|all)\b/i.test(normAll)) {
    return classes.map((c) => c.id);
  }

  const matched = new Set<string>();
  // Sort longest names first to prevent X-1 matching inside X-10
  const sortedClasses = [...classes].sort((a, b) => b.nama.length - a.nama.length);

  // Direct class name matching (allowing hyphen/space flexibility like X-1, X 1, X1)
  for (const cls of sortedClasses) {
    const escaped = cls.nama.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const flexiblePattern = escaped.replace(/[\s-]+/g, '[\\s-]*');
    const regex = new RegExp(`(^|[^a-z0-9])${flexiblePattern}([^a-z0-9]|$)`, 'i');
    if (regex.test(rawText)) {
      matched.add(cls.id);
    }
  }

  // Fallback: match by grade level (e.g., "Kelas X", "Kelas XI", "Kelas 7", "Kelas 10")
  if (matched.size === 0) {
    const tingkatAliases: Record<string, string[]> = {
      '1': ['kelas 1', 'kls 1', 'i'],
      '2': ['kelas 2', 'kls 2', 'ii'],
      '3': ['kelas 3', 'kls 3', 'iii'],
      '4': ['kelas 4', 'kls 4', 'iv'],
      '5': ['kelas 5', 'kls 5', 'v'],
      '6': ['kelas 6', 'kls 6', 'vi'],
      'VII': ['kelas 7', 'kls 7', 'kelas vii', 'kls vii', 'vii'],
      'VIII': ['kelas 8', 'kls 8', 'kelas viii', 'kls viii', 'viii'],
      'IX': ['kelas 9', 'kls 9', 'kelas ix', 'kls ix', 'ix'],
      'X': ['kelas 10', 'kls 10', 'kelas x', 'kls x', 'fase e'],
      'XI': ['kelas 11', 'kls 11', 'kelas xi', 'kls xi'],
      'XII': ['kelas 12', 'kls 12', 'kelas xii', 'kls xii'],
    };

    for (const cls of classes) {
      const patterns = tingkatAliases[cls.tingkat.toUpperCase()] ?? [cls.tingkat.toLowerCase()];
      const hit = patterns.some((p) => {
        const reg = new RegExp(`(^|[^a-z0-9])${p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-z0-9]|$)`, 'i');
        return reg.test(normAll);
      });
      if (hit) {
        matched.add(cls.id);
      }
    }
  }

  return Array.from(matched);
}

export function matchEkskulIdsFromText(rawText: string, ekskulOptions: EkskulOption[]): string[] {
  if (!rawText || !rawText.trim()) return [];
  const norm = normalizeText(rawText);
  if (norm === '-' || norm === 'tidak' || norm === 'tidak ada' || norm === '0') return [];

  const matched = new Set<string>();
  const keywordsMap: { pattern: RegExp; matchers: string[] }[] = [
    { pattern: /\b(pramuka|kepramukaan|scout)\b/i, matchers: ['pramuka', 'kepramukaan'] },
    { pattern: /\b(paskibra|paskibraka)\b/i, matchers: ['paskibra'] },
    { pattern: /\b(pmr|palang\s+merah)\b/i, matchers: ['pmr', 'palang merah'] },
    { pattern: /\b(kir|karya\s+ilmiah|riset|robotik|coding\s+club)\b/i, matchers: ['kir', 'karya ilmiah', 'robotik'] },
    { pattern: /\b(basket|futsal|voli|badminton|olahraga|silat|karate)\b/i, matchers: ['basket', 'olahraga', 'futsal'] },
    { pattern: /\b(tari|paduan\s+suara|teater|musik|seni|band)\b/i, matchers: ['tari', 'seni', 'musik'] },
  ];

  for (const opt of ekskulOptions) {
    if (norm.includes(normalizeText(opt.nama))) {
      matched.add(opt.id);
    }
  }

  for (const rule of keywordsMap) {
    if (rule.pattern.test(rawText)) {
      const hit = ekskulOptions.find((opt) =>
        rule.matchers.some((m) => opt.nama.toLowerCase().includes(m) || opt.id.toLowerCase().includes(m))
      );
      if (hit) matched.add(hit.id);
    }
  }

  // If explicitly says "Pembina Ekskul" without specific name, default to first ekskul (Pramuka)
  if (matched.size === 0 && /\b(ya|pembina|ekskul|ekstrakurikuler)\b/i.test(norm)) {
    if (ekskulOptions[0]) matched.add(ekskulOptions[0].id);
  }

  return Array.from(matched);
}

/**
 * Membangun pasangan Mapel x Kelas secara cerdas:
 * Mendukung format berpasangan seperti "Informatika (X-1); Koding & KA (XI-2)"
 * maupun kolom terpisah Mapel = "Informatika, Koding & KA" dan Kelas = "X-1, X-2".
 */
function buildSmartTeachingPairs(
  mapelText: string,
  kelasText: string,
  ctx: GtkImportContext
): { subjectId: string; classId: string }[] {
  const pairMap = new Map<string, { subjectId: string; classId: string }>();

  // Check if mapelText embeds per-subject classes e.g. "Informatika (X-1, X-2); Koding & KA (XI-2)"
  const segments = mapelText
    .split(/[;\n|]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  let usedEmbeddedPairing = false;
  for (const seg of segments) {
    const parenMatch = seg.match(/^(.+?)\(([^)]+)\)/);
    if (parenMatch) {
      const segSubjects = matchSubjectIdsFromText(parenMatch[1], ctx.subjects, ctx.jenjang);
      const segClasses = matchClassIdsFromText(parenMatch[2], ctx.classes);
      if (segSubjects.length > 0 && segClasses.length > 0) {
        usedEmbeddedPairing = true;
        for (const sId of segSubjects) {
          for (const cId of segClasses) {
            pairMap.set(`${sId}::${cId}`, { subjectId: sId, classId: cId });
          }
        }
      }
    }
  }

  if (usedEmbeddedPairing && pairMap.size > 0) {
    return Array.from(pairMap.values());
  }

  const subjectIds = matchSubjectIdsFromText(mapelText, ctx.subjects, ctx.jenjang);
  let classIds = matchClassIdsFromText(kelasText || mapelText, ctx.classes);

  // If subjects found but no explicit class mentioned, attach to first class of active school
  if (subjectIds.length > 0 && classIds.length === 0 && ctx.classes[0]) {
    classIds = [ctx.classes[0].id];
  }

  for (const sId of subjectIds) {
    for (const cId of classIds) {
      pairMap.set(`${sId}::${cId}`, { subjectId: sId, classId: cId });
    }
  }

  return Array.from(pairMap.values());
}

function getColumnValue(row: Record<string, unknown>, candidates: string[]): string {
  const entries = Object.entries(row);
  for (const candidate of candidates) {
    const target = compactKey(candidate);
    for (const [key, value] of entries) {
      const normKey = compactKey(key);
      if (normKey === target || normKey.includes(target)) {
        const str = String(value ?? '').trim();
        if (str) return str;
      }
    }
  }
  return '';
}

export async function parseGtkSpreadsheetFile(
  file: File,
  ctx: GtkImportContext
): Promise<{ rows: ParsedGtkImportRow[]; warning?: string }> {
  const lowerName = file.name.toLowerCase();
  let rawObjects: Record<string, unknown>[] = [];

  const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
  const sanitizeRowObject = (row: Record<string, unknown>): Record<string, unknown> => {
    const clean = Object.create(null) as Record<string, unknown>;
    if (!row || typeof row !== 'object') return clean;
    for (const [key, value] of Object.entries(row)) {
      if (!FORBIDDEN_KEYS.has(key)) {
        clean[key] = value;
      }
    }
    return clean;
  };

  if (lowerName.endsWith('.xlsx') || lowerName.endsWith('.xls')) {
    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer, { type: 'array' });
    const firstSheetName = workbook.SheetNames[0];
    if (!firstSheetName) {
      return { rows: [], warning: 'Workbook Excel tidak memiliki sheet aktif.' };
    }
    const sheet = workbook.Sheets[firstSheetName];
    rawObjects = XLSX.utils
      .sheet_to_json<Record<string, unknown>>(sheet, { defval: '' })
      .map(sanitizeRowObject);
  } else {
    const text = await file.text();
    const parsed = Papa.parse<Record<string, unknown>>(text, {
      header: true,
      skipEmptyLines: 'greedy',
      transformHeader: (h) => h.replace(/^\uFEFF/, '').trim(),
    });
    rawObjects = (parsed.data ?? []).map(sanitizeRowObject);
  }

  if (rawObjects.length === 0) {
    return {
      rows: [],
      warning: 'Tidak ada baris data terbaca. Pastikan baris pertama berisi nama kolom (header).',
    };
  }

  const usedUsernames = new Set(ctx.existingUsernames.map((u) => u.toLowerCase()));
  const results: ParsedGtkImportRow[] = [];

  rawObjects.forEach((rawRow, idx) => {
    const nama = getColumnValue(rawRow, [
      'Nama Lengkap',
      'Nama Guru',
      'Nama GTK',
      'Nama',
      'Nama Lengkap & Gelar',
    ]);
    if (!nama || nama.length < 2) return;

    const rawNipNuptk = getColumnValue(rawRow, ['NIP/NUPTK', 'NIP', 'NUPTK']);
    const explicitNuptk = getColumnValue(rawRow, ['NUPTK']);
    const nip = rawNipNuptk.replace(/^'+/, '').trim() || '-';
    const nuptk = explicitNuptk && explicitNuptk !== nip ? explicitNuptk.replace(/^'+/, '').trim() : '';

    const rawUsername = getColumnValue(rawRow, ['Username', 'User', 'Akun', 'Login']);
    let username = rawUsername
      .toLowerCase()
      .replace(/[^a-z0-9._@-]/g, '');
    if (!username) {
      username = generateCleanUsername(nama, usedUsernames);
    } else {
      usedUsernames.add(username);
    }

    const rawPin = getColumnValue(rawRow, ['Password/PIN', 'Password', 'PIN', 'Sandi']);
    const defaultPin = generateDefaultPin(rawPin, nip, nuptk);

    const mapelText = getColumnValue(rawRow, [
      'Mapel Diampu',
      'Mata Pelajaran',
      'Mapel',
      'Tugas Mengajar',
    ]);
    const kelasText = getColumnValue(rawRow, [
      'Kelas/Rombel',
      'Kelas',
      'Rombel',
      'Kelas Mengajar',
    ]);
    const waliText = getColumnValue(rawRow, [
      'Tugas Wali Kelas',
      'Wali Kelas',
      'Kelas Binaan',
    ]);
    const ekskulText = getColumnValue(rawRow, [
      'Tugas Pembina Ekskul',
      'Pembina Ekskul',
      'Ekstrakurikuler',
      'Ekskul',
    ]);
    const koordinatorText = getColumnValue(rawRow, [
      'Koordinator Kokurikuler',
      'Koordinator P5',
      'Kokurikuler',
      'P5',
    ]);

    const teachingPairs = buildSmartTeachingPairs(mapelText, kelasText, ctx);

    const waliClassMatches = matchClassIdsFromText(waliText, ctx.classes);
    const hasWaliFlag =
      waliClassMatches.length > 0 ||
      (waliText.trim().length > 0 &&
        !/^(-|tidak|tidak ada|0|no|false)$/i.test(waliText.trim()));
    const waliClassId = waliClassMatches[0] ?? (hasWaliFlag ? ctx.classes[0]?.id ?? '' : '');

    const ekskulIds = matchEkskulIdsFromText(ekskulText, ctx.ekskulOptions);
    const isPembinaEkskul = ekskulIds.length > 0;
    const isKoordinatorKokurikuler = isTruthyFlag(koordinatorText);

    results.push({
      id: `imp-csv-${Date.now()}-${idx}`,
      nama,
      nip,
      nuptk,
      username,
      defaultPin,
      teachingPairs,
      isWaliKelas: hasWaliFlag && Boolean(waliClassId),
      waliClassId,
      isPembinaEkskul,
      ekskulIds,
      isKoordinatorKokurikuler,
      source: 'CSV_EXCEL',
      rawMapelText: mapelText,
      rawKelasText: kelasText,
    });
  });

  if (results.length === 0) {
    return {
      rows: [],
      warning:
        'Header kolom "Nama Lengkap" tidak ditemukan pada file. Unduh Template CSV agar format kolom sesuai.',
    };
  }

  return { rows: results };
}

/**
 * Mengekstrak baris teks terurut per baris (berdasarkan koordinat Y) dari seluruh halaman PDF.
 */
async function extractPdfLines(file: File): Promise<{ lines: string[]; pageCount: number }> {
  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
  const pdfDoc = await loadingTask.promise;
  const allLines: string[] = [];

  for (let pageNum = 1; pageNum <= pdfDoc.numPages; pageNum++) {
    const page = await pdfDoc.getPage(pageNum);
    const textContent = await page.getTextContent();

    interface PositionedChunk {
      str: string;
      x: number;
      y: number;
    }

    const chunks: PositionedChunk[] = [];
    for (const item of textContent.items) {
      if ('str' in item && item.str.trim().length > 0) {
        const transform = item.transform as number[];
        chunks.push({
          str: item.str.trim(),
          x: transform[4] ?? 0,
          y: transform[5] ?? 0,
        });
      }
    }

    // Sort top-to-bottom (higher Y first in PDF coordinates), then left-to-right (lower X first)
    chunks.sort((a, b) => {
      if (Math.abs(a.y - b.y) > 4) return b.y - a.y;
      return a.x - b.x;
    });

    const lineGroups: { y: number; parts: PositionedChunk[] }[] = [];
    for (const chunk of chunks) {
      const existingLine = lineGroups.find((g) => Math.abs(g.y - chunk.y) <= 4.5);
      if (existingLine) {
        existingLine.parts.push(chunk);
      } else {
        lineGroups.push({ y: chunk.y, parts: [chunk] });
      }
    }

    for (const group of lineGroups) {
      group.parts.sort((a, b) => a.x - b.x);
      const joined = group.parts
        .map((p) => p.str)
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim();
      if (joined) allLines.push(joined);
    }
  }

  return { lines: allLines, pageCount: pdfDoc.numPages };
}

const DEGREE_REGEX =
  /\b(Drs\.?|Dra\.?|Dr\.?|Prof\.?|S\.?\s*Pd\.?(?:I)?|M\.?\s*Pd\.?|S\.?\s*Si\.?|M\.?\s*Si\.?|S\.?\s*Kom\.?|M\.?\s*Kom\.?|S\.?\s*Ag\.?|M\.?\s*Ag\.?|S\.?\s*E\.?|S\.?\s*T\.?|S\.?\s*H\.?|S\.?\s*Sos\.?|S\.?\s*Or\.?|S\.?\s*Sn\.?|Gr\.?|M\.?\s*M\.?)\b/;

const SK_HEADER_NOISE =
  /^(pemerintah|dinas\s+pendidikan|keputusan\s+kepala|lampiran|tentang|menimbang|mengingat|memutuskan|menetapkan|tembusan|ditetapkan\s+di|pada\s+tanggal|kepala\s+sekolah|nomor\s*:|no\.?\s+nama\s+guru|no\.?\s+nama\s+lengkap|nip\s+mata\s+pelajaran|jumlah\s+jam|total\s+jp)/i;

function extractTeacherNameFromLine(line: string): string {
  // Remove leading row number like "1." or "12 "
  let cleaned = line.replace(/^\d{1,3}[.)\s]+/, '').trim();
  // Remove NIP/NUPTK patterns
  cleaned = cleaned.replace(/(?:NIP\.?|NUPTK\.?)\s*[:\-]?\s*[\d\s-]{8,24}/gi, ' ');
  cleaned = cleaned.replace(/\b\d{14,18}\b/g, ' ');

  // Stop at known role / subject separators if name appears before them
  const stopIdx = cleaned.search(
    /\s+(?:Wali\s+Kelas|Pembina|Koordinator|Guru\s+Mapel|Kelas\s+[X|V|I|\d]|VII|VIII|IX|XII|XI|X-\d|\d+\s*JP)\b/i
  );
  if (stopIdx > 4) {
    cleaned = cleaned.slice(0, stopIdx);
  }

  // If there is a clear degree token, keep up through the last degree token
  const degreeMatches = [...cleaned.matchAll(new RegExp(DEGREE_REGEX.source, 'g'))];
  if (degreeMatches.length > 0) {
    const lastMatch = degreeMatches[degreeMatches.length - 1];
    const endPos = (lastMatch.index ?? 0) + lastMatch[0].length;
    const candidate = cleaned.slice(0, endPos).replace(/[\s,;-]+$/, '').trim();
    if (candidate.length >= 4 && candidate.length <= 65) {
      return candidate;
    }
  }

  // Fallback: take first 2–4 capitalized words before lowercase/numeric columns
  const tokens = cleaned.split(/\s+/).filter(Boolean);
  const nameTokens: string[] = [];
  for (const tok of tokens) {
    if (/^\d+$/.test(tok)) break;
    if (nameTokens.length >= 5) break;
    nameTokens.push(tok);
  }
  return nameTokens.join(' ').replace(/[,;:\-|]+$/, '').trim();
}

export async function parseGtkPdfSkFile(
  file: File,
  ctx: GtkImportContext
): Promise<{ rows: ParsedGtkImportRow[]; pageCount: number; warning?: string }> {
  const { lines, pageCount } = await extractPdfLines(file);

  if (lines.length === 0) {
    return {
      rows: [],
      pageCount,
      warning:
        'PDF tidak memiliki lapisan teks yang dapat dibaca (kemungkinan hasil scan gambar). Gunakan PDF teks asli atau format CSV/Excel.',
    };
  }

  // Group lines into logical teacher blocks
  interface RawBlock {
    leadLine: string;
    fullText: string;
  }

  const blocks: RawBlock[] = [];
  let currentBlock: RawBlock | null = null;

  for (const line of lines) {
    if (SK_HEADER_NOISE.test(line)) {
      continue;
    }

    const hasRowNumber = /^\d{1,3}[.)\s]+[A-Z]/.test(line);
    const hasNip = /\b\d{16,18}\b/.test(line.replace(/\s+/g, ''));
    const hasDegree = DEGREE_REGEX.test(line);

    const looksLikeNewTeacher =
      (hasRowNumber && (hasDegree || hasNip || line.split(/\s+/).length >= 3)) ||
      (hasDegree && !/^(kepala|ketua|sekretaris|mengetahui|ditetapkan)/i.test(line));

    if (looksLikeNewTeacher) {
      if (currentBlock) blocks.push(currentBlock);
      currentBlock = { leadLine: line, fullText: line };
    } else if (currentBlock) {
      // Append continuation lines belonging to the same table row (max ~450 chars)
      if (currentBlock.fullText.length < 450) {
        currentBlock.fullText += ` ; ${line}`;
      }
    }
  }
  if (currentBlock) blocks.push(currentBlock);

  const usedUsernames = new Set(ctx.existingUsernames.map((u) => u.toLowerCase()));
  const seenNames = new Set<string>();
  const results: ParsedGtkImportRow[] = [];

  blocks.forEach((block, idx) => {
    const nama = extractTeacherNameFromLine(block.leadLine);
    if (!nama || nama.length < 4) return;
    if (/^(kepala\s+sekolah|mengetahui|lampiran|daftar|tabel|jumlah)/i.test(nama)) return;
    const lowerName = nama.toLowerCase();
    if (seenNames.has(lowerName)) return;
    seenNames.add(lowerName);

    // Extract NIP / NUPTK (16–18 digits, allowing spaces like "19850101 201001 2 005")
    const nipMatch = block.fullText.match(
      /(?:NIP\.?\s*[:\-]?\s*)?(\d{8}\s*\d{6}\s*\d\s*\d{3}|\d{16,18})/i
    );
    const cleanDigits = nipMatch ? nipMatch[1].replace(/\s+/g, '') : '';
    const nip = cleanDigits.length === 18 ? cleanDigits : '-';
    const nuptk = cleanDigits.length === 16 ? cleanDigits : '';

    // Remove the teacher's name and NIP from fullText before parsing subjects/roles
    const assignmentText = block.fullText
      .replace(nama, ' ')
      .replace(nipMatch?.[0] ?? '', ' ')
      .trim();

    const teachingPairs = buildSmartTeachingPairs(assignmentText, assignmentText, ctx);

    // Detect Wali Kelas mention
    const waliMatch = assignmentText.match(
      /wali\s+kelas\s*[:\-]?\s*([A-Za-z0-9\s/-]{1,22})/i
    );
    const waliClasses = waliMatch
      ? matchClassIdsFromText(waliMatch[1], ctx.classes)
      : [];
    const isWaliKelas = Boolean(waliMatch) && (waliClasses.length > 0 || ctx.classes.length > 0);
    const waliClassId = waliClasses[0] ?? (isWaliKelas ? ctx.classes[0]?.id ?? '' : '');

    // Detect Pembina Ekskul mention
    const pembinaMatch = assignmentText.match(
      /(?:pembina|ekskul|ekstrakurikuler)\s*[:\-]?\s*([A-Za-z0-9\s,&/-]{2,45})/i
    );
    const ekskulIds = matchEkskulIdsFromText(
      pembinaMatch ? pembinaMatch[0] : assignmentText,
      ctx.ekskulOptions
    );
    const isPembinaEkskul = ekskulIds.length > 0;

    // Detect Koordinator Kokurikuler / P5
    const isKoordinatorKokurikuler =
      /\b(koordinator\s+(?:p5|kokurikuler|projek)|koordinator\s+p5bk)\b/i.test(assignmentText);

    const username = generateCleanUsername(nama, usedUsernames);
    const defaultPin = generateDefaultPin('', nip, nuptk);

    results.push({
      id: `imp-pdf-${Date.now()}-${idx}`,
      nama,
      nip,
      nuptk,
      username,
      defaultPin,
      teachingPairs,
      isWaliKelas,
      waliClassId,
      isPembinaEkskul,
      ekskulIds,
      isKoordinatorKokurikuler,
      source: 'PDF_SK',
      rawMapelText: assignmentText.slice(0, 120),
      notes:
        teachingPairs.length === 0 && !isWaliKelas && !isPembinaEkskul
          ? 'Periksa penugasan mapel/kelas secara manual sebelum menyimpan.'
          : undefined,
    });
  });

  if (results.length === 0) {
    return {
      rows: [],
      pageCount,
      warning:
        'Belum ditemukan baris data guru terstruktur pada PDF SK ini. Pastikan PDF bukan hasil scan gambar atau gunakan Template CSV/Excel.',
    };
  }

  return { rows: results, pageCount };
}

export function downloadGtkImportTemplateCsv(ctx: {
  jenjang: Jenjang;
  subjects: SubjectItem[];
  classes: ClassRoom[];
  ekskulOptions: EkskulOption[];
}) {
  const { headers, rows } = buildGtkTemplateMatrix(ctx);
  downloadCSV(`Template_Import_GTK_Penugasan_${ctx.jenjang}.csv`, headers, rows);
}

function buildGtkTemplateMatrix(ctx: {
  jenjang: Jenjang;
  subjects: SubjectItem[];
  classes: ClassRoom[];
  ekskulOptions: EkskulOption[];
}) {
  const jenjangSubjects = ctx.subjects
    .filter((s) => s.jenjang.includes(ctx.jenjang))
    .sort((a, b) => a.urutan - b.urutan);

  const s1 = jenjangSubjects[0]?.nama ?? 'Matematika';
  const s2 = jenjangSubjects[1]?.nama ?? 'Bahasa Indonesia';
  const s3 =
    jenjangSubjects.find((s) => s.kode === 'KKA' || s.nama.toLowerCase().includes('koding'))
      ?.nama ??
    jenjangSubjects[2]?.nama ??
    'Informatika';
  const s4 = jenjangSubjects[3]?.nama ?? 'Pendidikan Pancasila';

  const c1 = ctx.classes[0]?.nama ?? 'X-1';
  const c2 = ctx.classes[1]?.nama ?? c1;
  const c3 = ctx.classes[2]?.nama ?? c1;
  const eks1 = ctx.ekskulOptions[0]?.nama ?? 'Pendidikan Kepramukaan';
  const eks2 = ctx.ekskulOptions[1]?.nama ?? 'Paskibra';

  const headers = [
    'Nama Lengkap',
    'NIP/NUPTK',
    'Username',
    'Password/PIN',
    'Mapel Diampu',
    'Kelas/Rombel',
    'Tugas Wali Kelas',
    'Tugas Pembina Ekskul',
    'Koordinator Kokurikuler',
  ];

  const rows: string[][] = [
    [
      'Budi Santoso, S.Pd., M.Pd.',
      '198405122010011008',
      'budi.santoso',
      '123456',
      `${s1}; ${s3}`,
      `${c1}, ${c2}`,
      c1,
      eks1,
      'Ya',
    ],
    [
      'Siti Rahmawati, S.Pd.',
      '198809212014022004',
      'siti.rahmawati',
      '123456',
      `${s2} (${c1}); ${s4} (${c2})`,
      `${c1}, ${c2}`,
      c2,
      eks2,
      'Tidak',
    ],
    [
      'Ahmad Fauzi, S.Kom., Gr.',
      '199103152019031011',
      'ahmad.fauzi',
      '123456',
      s3,
      `${c1}, ${c2}, ${c3}`,
      '',
      '',
      'Ya',
    ],
  ];

  return { headers, rows };
}

export function downloadGtkImportTemplateXlsx(ctx: {
  jenjang: Jenjang;
  subjects: SubjectItem[];
  classes: ClassRoom[];
  ekskulOptions: EkskulOption[];
}) {
  const { headers, rows } = buildGtkTemplateMatrix(ctx);
  const sheet = XLSX.utils.aoa_to_sheet([headers, ...rows]);
  sheet['!cols'] = [
    { wch: 28 },
    { wch: 22 },
    { wch: 18 },
    { wch: 14 },
    { wch: 34 },
    { wch: 20 },
    { wch: 18 },
    { wch: 24 },
    { wch: 22 },
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, sheet, `GTK_${ctx.jenjang}`);
  XLSX.writeFile(wb, `Template_Import_GTK_Penugasan_${ctx.jenjang}.xlsx`);
}
