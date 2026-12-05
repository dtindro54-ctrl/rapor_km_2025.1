import { ClassRoom, KeputusanKenaikan, PklAspectScores, TujuanPembelajaran } from '../types/erapor';
import { sanitizeCsvCell } from './securityUtils';

export const PKL_ASPECTS: {
  key: keyof PklAspectScores;
  kode: string;
  judul: string;
  deskripsi: string;
}[] = [
  {
    key: 'softSkills',
    kode: 'PKL.1',
    judul: 'Internalisasi & Penerapan Soft Skills',
    deskripsi:
      'internalisasi dan penerapan soft skills di dunia kerja meliputi etika profesi, komunikasi kerja, dan kedisiplinan',
  },
  {
    key: 'hardSkillsSpesifik',
    kode: 'PKL.2',
    judul: 'Penerapan Hard Skills Konsentrasi Keahlian',
    deskripsi:
      'penerapan hard skills pada pekerjaan spesifik sesuai Konsentrasi Keahlian',
  },
  {
    key: 'hardSkillsBaru',
    kode: 'PKL.3',
    judul: 'Pengembangan Hard Skills Baru di Industri',
    deskripsi:
      'peningkatan dan pengembangan hard skills baru yang relevan di lingkungan kerja industri',
  },
  {
    key: 'kemandirianWirausaha',
    kode: 'PKL.4',
    judul: 'Penyiapan Kemandirian Berwirausaha',
    deskripsi:
      'penyiapan kemandirian berwirausaha dan analisis peluang usaha secara mandiri',
  },
];

export function computePklFinalScore(scores: PklAspectScores): number {
  const vals = [
    scores.softSkills,
    scores.hardSkillsSpesifik,
    scores.hardSkillsBaru,
    scores.kemandirianWirausaha,
  ].map((v) => Math.min(100, Math.max(0, Number(v) || 0)));
  return Math.round(vals.reduce((a, b) => a + b, 0) / vals.length);
}

export function generatePklDeskripsi(
  scores: PklAspectScores,
  konsentrasiKeahlian?: string
): string {
  const items = PKL_ASPECTS.map((aspect) => ({
    aspect,
    score: Math.min(100, Math.max(0, Number(scores[aspect.key]) || 0)),
  }));

  const sorted = [...items].sort((a, b) => b.score - a.score);
  const highest = sorted[0];
  const lowest = sorted[sorted.length - 1];

  const expand = (text: string) =>
    konsentrasiKeahlian
      ? text.replace('Konsentrasi Keahlian', `Konsentrasi Keahlian ${konsentrasiKeahlian}`)
      : text;

  if (highest.score === lowest.score) {
    if (highest.score >= 75) {
      return `Menunjukkan penguasaan yang baik dalam ${expand(highest.aspect.deskripsi)}.`;
    }
    return `Perlu pendampingan lebih lanjut dalam ${expand(highest.aspect.deskripsi)}.`;
  }

  const highText = `Menunjukkan penguasaan yang baik dalam ${expand(highest.aspect.deskripsi)}.`;
  const lowText =
    lowest.score < 85
      ? ` Perlu pendampingan dalam ${expand(lowest.aspect.deskripsi)}.`
      : ` Perlu penguatan lanjutan dalam ${expand(lowest.aspect.deskripsi)}.`;

  return `${highText}${lowText}`;
}

export function computeNilaiAkhir(
  tpScores: Record<string, number>,
  daftarTP: TujuanPembelajaran[]
): number {
  const validValues: number[] = [];
  for (const tp of daftarTP) {
    const val = tpScores[tp.id];
    if (typeof val === 'number' && !Number.isNaN(val) && val >= 0) {
      validValues.push(Math.min(100, Math.max(0, val)));
    }
  }
  if (validValues.length === 0) return 0;
  const sum = validValues.reduce((acc, v) => acc + v, 0);
  return Math.round(sum / validValues.length);
}

export function generateCapaianDeskripsi(
  tpScores: Record<string, number>,
  daftarTP: TujuanPembelajaran[]
): string {
  const scored = daftarTP
    .map((tp) => ({
      tp,
      score: tpScores[tp.id],
    }))
    .filter((item) => typeof item.score === 'number' && !Number.isNaN(item.score));

  if (scored.length === 0) {
    return 'Belum terdapat data nilai sumatif tujuan pembelajaran.';
  }

  const sorted = [...scored].sort((a, b) => b.score - a.score);
  const highest = sorted[0];
  const lowest = sorted[sorted.length - 1];

  const cleanText = (text: string) => {
    const trimmed = text.trim().replace(/\.$/, '');
    if (!trimmed) return '';
    return trimmed.charAt(0).toLowerCase() + trimmed.slice(1);
  };

  if (scored.length === 1 || highest.score === lowest.score) {
    if (highest.score >= 75) {
      return `Menunjukkan penguasaan yang baik dalam ${cleanText(highest.tp.deskripsi)}.`;
    }
    return `Perlu pendampingan dalam ${cleanText(highest.tp.deskripsi)}.`;
  }

  const highPhrase = `Menunjukkan penguasaan yang baik dalam ${cleanText(highest.tp.deskripsi)}.`;
  const lowPhrase =
    lowest.score < 85
      ? ` Perlu pendampingan dalam ${cleanText(lowest.tp.deskripsi)}.`
      : ` Perlu penguatan lanjutan dalam ${cleanText(lowest.tp.deskripsi)}.`;

  return `${highPhrase}${lowPhrase}`;
}

export function downloadCSV(filename: string, headers: string[], rows: (string | number)[][]) {
  const csvLines = [
    headers.map(sanitizeCsvCell).join(','),
    ...rows.map((row) => row.map(sanitizeCsvCell).join(',')),
  ];

  // Add UTF-8 BOM so Indonesian Excel opens cleanly
  const blob = new Blob(['\uFEFF' + csvLines.join('\r\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function parseCSV(text: string): string[][] {
  const cleaned = text.replace(/^\uFEFF/, '').trim();
  if (!cleaned) return [];

  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentCell = '';
  let inQuotes = false;

  for (let i = 0; i < cleaned.length; i++) {
    const char = cleaned[i];
    const nextChar = cleaned[i + 1];

    if (inQuotes) {
      if (char === '"' && nextChar === '"') {
        currentCell += '"';
        i++;
      } else if (char === '"') {
        inQuotes = false;
      } else {
        currentCell += char;
      }
    } else {
      if (char === '"') {
        inQuotes = true;
      } else if (char === ',' || char === ';') {
        currentRow.push(currentCell.trim());
        currentCell = '';
      } else if (char === '\r' && nextChar === '\n') {
        currentRow.push(currentCell.trim());
        rows.push(currentRow);
        currentRow = [];
        currentCell = '';
        i++;
      } else if (char === '\n') {
        currentRow.push(currentCell.trim());
        rows.push(currentRow);
        currentRow = [];
        currentCell = '';
      } else {
        currentCell += char;
      }
    }
  }

  if (currentCell.length > 0 || currentRow.length > 0) {
    currentRow.push(currentCell.trim());
    rows.push(currentRow);
  }

  return rows.filter((r) => r.some((cell) => cell.length > 0));
}

export function formatTanggalIndonesia(isoOrText: string): string {
  if (!isoOrText) return '-';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoOrText)) return isoOrText;
  const bulan = [
    'Januari',
    'Februari',
    'Maret',
    'April',
    'Mei',
    'Juni',
    'Juli',
    'Agustus',
    'September',
    'Oktober',
    'November',
    'Desember',
  ];
  const [y, m, d] = isoOrText.split('-').map(Number);
  return `${d} ${bulan[m - 1] ?? ''} ${y}`;
}

export function getDefaultKenaikanForClass(cls?: Pick<ClassRoom, 'jenjang' | 'tingkat'>): {
  keputusan: KeputusanKenaikan;
  tujuanTingkat: string;
} {
  if (!cls) {
    return { keputusan: 'Naik Kelas', tujuanTingkat: 'Tingkat Berikutnya' };
  }
  const t = (cls.tingkat || '').trim().toUpperCase();

  if (cls.jenjang === 'SD') {
    if (t === '1' || t === 'I') return { keputusan: 'Naik Kelas', tujuanTingkat: 'II (Dua)' };
    if (t === '2' || t === 'II') return { keputusan: 'Naik Kelas', tujuanTingkat: 'III (Tiga)' };
    if (t === '3' || t === 'III') return { keputusan: 'Naik Kelas', tujuanTingkat: 'IV (Empat)' };
    if (t === '4' || t === 'IV') return { keputusan: 'Naik Kelas', tujuanTingkat: 'V (Lima)' };
    if (t === '5' || t === 'V') return { keputusan: 'Naik Kelas', tujuanTingkat: 'VI (Enam)' };
    if (t === '6' || t === 'VI') return { keputusan: 'Lulus', tujuanTingkat: '' };
  }

  if (cls.jenjang === 'SMP') {
    if (t === '7' || t === 'VII') return { keputusan: 'Naik Kelas', tujuanTingkat: 'VIII (Delapan)' };
    if (t === '8' || t === 'VIII') return { keputusan: 'Naik Kelas', tujuanTingkat: 'IX (Sembilan)' };
    if (t === '9' || t === 'IX') return { keputusan: 'Lulus', tujuanTingkat: '' };
  }

  if (cls.jenjang === 'SMA' || cls.jenjang === 'SMK') {
    if (t === '10' || t === 'X') return { keputusan: 'Naik Kelas', tujuanTingkat: 'XI (Sebelas)' };
    if (t === '11' || t === 'XI') return { keputusan: 'Naik Kelas', tujuanTingkat: 'XII (Dua Belas)' };
    if (t === '12' || t === 'XII' || t === '13' || t === 'XIII') {
      return { keputusan: 'Lulus', tujuanTingkat: '' };
    }
  }

  return { keputusan: 'Naik Kelas', tujuanTingkat: 'Tingkat Berikutnya' };
}
