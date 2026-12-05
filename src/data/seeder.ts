import {
  AttendanceStatus,
  ClassRoom,
  DailyAttendanceEntry,
  DailyAttendanceSheet,
  EkskulOption,
  EkskulPembinaAssignment,
  ERaporState,
  MasterCPTP,
  P5ProjectTemplate,
  PaudNarasiRecord,
  PklPartner,
  QrAttendanceSession,
  QrStudentScanRecord,
  Student,
  StudentPklRecord,
  StudentSubjectGrade,
  StudentWaliRecord,
  SubjectItem,
  TeacherPlotting,
  UserAccount,
} from '../types/erapor';
import {
  computeNilaiAkhir,
  computePklFinalScore,
  generateCapaianDeskripsi,
  generatePklDeskripsi,
} from '../utils/raporUtils';

// Clean vector data URIs for default Kop Rapor emblems (replaceable by Admin upload)
const DEFAULT_LOGO_KIRI = `data:image/svg+xml;utf8,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
    <circle cx="60" cy="60" r="54" fill="#0d47a1" stroke="#09367c" stroke-width="4"/>
    <circle cx="60" cy="60" r="45" fill="none" stroke="#ffffff" stroke-width="2" stroke-dasharray="4 3"/>
    <polygon points="60,20 71,44 97,47 78,64 83,90 60,77 37,90 42,64 23,47 49,44" fill="#fbbf24" stroke="#ffffff" stroke-width="2"/>
    <circle cx="60" cy="58" r="13" fill="#0d47a1" stroke="#ffffff" stroke-width="2"/>
    <text x="60" y="62" text-anchor="middle" fill="#ffffff" font-family="Arial,sans-serif" font-size="10" font-weight="bold">RI</text>
  </svg>`
)}`;

const DEFAULT_LOGO_KANAN = `data:image/svg+xml;utf8,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
    <path d="M60 10 L104 28 L96 82 C92 98 76 108 60 112 C44 108 28 98 24 82 L16 28 Z" fill="#ffffff" stroke="#0d47a1" stroke-width="5"/>
    <path d="M60 20 L94 34 L88 78 C85 90 73 98 60 102 C47 98 35 90 32 78 L26 34 Z" fill="#eef4fc" stroke="#0d47a1" stroke-width="2"/>
    <path d="M36 52 L60 40 L84 52 L60 64 Z" fill="#0d47a1"/>
    <path d="M44 58 L44 74 C44 78 52 82 60 82 C68 82 76 78 76 74 L76 58" fill="none" stroke="#0d47a1" stroke-width="3.5"/>
    <rect x="57" y="64" width="6" height="18" fill="#fbbf24"/>
  </svg>`
)}`;

export const ALL_SUBJECTS: SubjectItem[] = [
  { id: 'mapel-pabp', kode: 'PABP', nama: 'Pendidikan Agama dan Budi Pekerti', kelompok: 'Wajib', jenjang: ['PAUD', 'SD', 'SMP', 'SMA', 'SMK'], urutan: 1 },
  { id: 'mapel-pp', kode: 'PPKN', nama: 'Pendidikan Pancasila', kelompok: 'Wajib', jenjang: ['SD', 'SMP', 'SMA', 'SMK'], urutan: 2 },
  { id: 'mapel-bind', kode: 'BIND', nama: 'Bahasa Indonesia', kelompok: 'Wajib', jenjang: ['SD', 'SMP', 'SMA', 'SMK'], urutan: 3 },
  { id: 'mapel-mat', kode: 'MAT', nama: 'Matematika', kelompok: 'Wajib', jenjang: ['SD', 'SMP', 'SMA', 'SMK'], urutan: 4 },
  { id: 'mapel-ipas', kode: 'IPAS', nama: 'Ilmu Pengetahuan Alam dan Sosial (IPAS)', kelompok: 'Wajib', jenjang: ['SD', 'SMK'], faseTag: 'Fase E', urutan: 5 },
  { id: 'mapel-ipa', kode: 'IPA', nama: 'Ilmu Pengetahuan Alam (IPA)', kelompok: 'Wajib', jenjang: ['SMP', 'SMA'], faseTag: 'Fase E', urutan: 5 },
  { id: 'mapel-ips', kode: 'IPS', nama: 'Ilmu Pengetahuan Sosial (IPS)', kelompok: 'Wajib', jenjang: ['SMP', 'SMA'], faseTag: 'Fase E', urutan: 6 },
  { id: 'mapel-bing', kode: 'BING', nama: 'Bahasa Inggris', kelompok: 'Wajib', jenjang: ['SD', 'SMP', 'SMA', 'SMK'], urutan: 7 },
  { id: 'mapel-pjok', kode: 'PJOK', nama: 'Pendidikan Jasmani, Olahraga, dan Kesehatan', kelompok: 'Wajib', jenjang: ['SD', 'SMP', 'SMA', 'SMK'], urutan: 8 },
  { id: 'mapel-inf', kode: 'INF', nama: 'Informatika', kelompok: 'Wajib', jenjang: ['SMP', 'SMA', 'SMK'], urutan: 9 },
  { id: 'mapel-kka', kode: 'KKA', nama: 'Koding dan Kecerdasan Artifisial (KKA)', kelompok: 'Pilihan', jenjang: ['SD', 'SMP', 'SMA', 'SMK'], urutan: 10 },
  { id: 'mapel-seni', kode: 'SBD', nama: 'Seni Budaya dan Prakarya', kelompok: 'Wajib', jenjang: ['SD', 'SMP', 'SMA', 'SMK'], urutan: 11 },
  { id: 'mapel-sej', kode: 'SEJ', nama: 'Sejarah', kelompok: 'Wajib', jenjang: ['SMA', 'SMK'], urutan: 12 },
  { id: 'mapel-mulok', kode: 'MLK', nama: 'Muatan Lokal (Bahasa Daerah)', kelompok: 'Muatan Lokal', jenjang: ['SD', 'SMP', 'SMA', 'SMK'], urutan: 13 },

  // Peminatan SMA Fase F — MIPA
  { id: 'mapel-mat-ljt', kode: 'MATL', nama: 'Matematika Tingkat Lanjut', kelompok: 'Peminatan', peminatanTag: 'MIPA', faseTag: 'Fase F', jenjang: ['SMA'], urutan: 21 },
  { id: 'mapel-fis', kode: 'FIS', nama: 'Fisika', kelompok: 'Peminatan', peminatanTag: 'MIPA', faseTag: 'Fase F', jenjang: ['SMA'], urutan: 22 },
  { id: 'mapel-kim', kode: 'KIM', nama: 'Kimia', kelompok: 'Peminatan', peminatanTag: 'MIPA', faseTag: 'Fase F', jenjang: ['SMA'], urutan: 23 },
  { id: 'mapel-bio', kode: 'BIO', nama: 'Biologi', kelompok: 'Peminatan', peminatanTag: 'MIPA', faseTag: 'Fase F', jenjang: ['SMA'], urutan: 24 },

  // Peminatan SMA Fase F — IPS
  { id: 'mapel-sos', kode: 'SOS', nama: 'Sosiologi', kelompok: 'Peminatan', peminatanTag: 'IPS', faseTag: 'Fase F', jenjang: ['SMA'], urutan: 25 },
  { id: 'mapel-eko', kode: 'EKO', nama: 'Ekonomi', kelompok: 'Peminatan', peminatanTag: 'IPS', faseTag: 'Fase F', jenjang: ['SMA'], urutan: 26 },
  { id: 'mapel-geo', kode: 'GEO', nama: 'Geografi', kelompok: 'Peminatan', peminatanTag: 'IPS', faseTag: 'Fase F', jenjang: ['SMA'], urutan: 27 },
  { id: 'mapel-sej-ljt', kode: 'SEJL', nama: 'Sejarah Tingkat Lanjut', kelompok: 'Peminatan', peminatanTag: 'IPS', faseTag: 'Fase F', jenjang: ['SMA'], urutan: 28 },

  // Peminatan SMA Fase F — Bahasa
  { id: 'mapel-bsi', kode: 'BSI', nama: 'Bahasa dan Sastra Indonesia', kelompok: 'Peminatan', peminatanTag: 'Bahasa', faseTag: 'Fase F', jenjang: ['SMA'], urutan: 29 },
  { id: 'mapel-bing-ljt', kode: 'BINGL', nama: 'Bahasa Inggris Tingkat Lanjut', kelompok: 'Peminatan', peminatanTag: 'Bahasa', faseTag: 'Fase F', jenjang: ['SMA'], urutan: 30 },
  { id: 'mapel-ant', kode: 'ANT', nama: 'Antropologi', kelompok: 'Peminatan', peminatanTag: 'Bahasa', faseTag: 'Fase F', jenjang: ['SMA'], urutan: 31 },

  // Kelompok B: Mata Pelajaran Kejuruan SMK (Standar Kemendikdasmen)
  { id: 'mapel-smk-ddpk', kode: 'DDPK', nama: 'Dasar-Dasar Program Keahlian', kelompok: 'Kejuruan', faseTag: 'Fase E', jenjang: ['SMK'], urutan: 40 },
  { id: 'mapel-smk-kk', kode: 'KK', nama: 'Konsentrasi Keahlian', kelompok: 'Kejuruan', faseTag: 'Fase F', jenjang: ['SMK'], urutan: 41 },
  { id: 'mapel-smk-pkk', kode: 'PKK', nama: 'Projek Kreatif dan Kewirausahaan (PKK)', kelompok: 'Kejuruan', faseTag: 'Fase F', jenjang: ['SMK'], urutan: 42 },
  { id: 'mapel-smk-pkl', kode: 'PKL', nama: 'Praktik Kerja Lapangan (PKL)', kelompok: 'Kejuruan', faseTag: 'Fase F', jenjang: ['SMK'], urutan: 43 },

  // Fase Fondasi PAUD
  { id: 'mapel-paud-jd', kode: 'PAUD-JD', nama: 'Jati Diri (Fase Fondasi)', kelompok: 'Wajib', jenjang: ['PAUD'], urutan: 2 },
  { id: 'mapel-paud-steam', kode: 'PAUD-ST', nama: 'Dasar Literasi, Matematika, Sains & STEAM', kelompok: 'Wajib', jenjang: ['PAUD'], urutan: 3 },
];

export const EKSKUL_OPTIONS: EkskulOption[] = [
  { id: 'eks-pramuka', kode: 'EKS-PRAM', nama: 'Pendidikan Kepramukaan', wajib: true },
  { id: 'eks-robotika', kode: 'EKS-ROB', nama: 'Robotika & Koding Klub', wajib: false },
  { id: 'eks-pmr', kode: 'EKS-PMR', nama: 'Palang Merah Remaja (PMR)', wajib: false },
  { id: 'eks-paskibra', kode: 'EKS-PASKIBRA', nama: 'Pasukan Pengibar Bendera (Paskibra)', wajib: false },
  { id: 'eks-futsal', kode: 'EKS-OR', nama: 'Futsal & Olahraga Prestasi', wajib: false },
  { id: 'eks-kir', kode: 'EKS-KIR', nama: 'Karya Ilmiah Remaja (KIR)', wajib: false },
  { id: 'eks-tari', kode: 'EKS-SENI', nama: 'Seni Tari & Karawitan', wajib: false },
  { id: 'eks-rohani', kode: 'EKS-ROHANI', nama: 'Kerohanian (Rohis / Rokris / Rohani)', wajib: false },
];

export const DEMO_USERS: UserAccount[] = [
  {
    id: 'usr-admin',
    username: 'admin.sekolah',
    nama: 'Drs. H. Hendra Wijaya, M.Pd.',
    nip: '197508142000121002',
    role: 'ADMIN',
    jabatan: 'Admin / Operator e-Rapor Sekolah',
  },
  {
    id: 'usr-guru-1',
    username: 'budi.santoso',
    nama: 'Budi Santoso, S.Pd., Gr.',
    nip: '198804212014021003',
    role: 'GURU',
    jabatan: 'Guru Multi-Mapel (Matematika, Informatika, KKA)',
  },
  {
    id: 'usr-wali-1',
    username: 'rina.kartika',
    nama: 'Rina Kartika, S.Pd.',
    nip: '198611092011012008',
    role: 'WALI_KELAS',
    jabatan: 'Wali Kelas VII-A & Guru Bahasa Indonesia',
    waliKelasId: 'kls-7a',
  },
  {
    id: 'usr-guru-2',
    username: 'siti.aminah',
    nama: 'Siti Aminah, M.Pd.',
    nip: '198207152009022004',
    role: 'GURU',
    jabatan: 'Guru IPA, PABP & Pendidikan Pancasila',
  },
  {
    id: 'usr-guru-3',
    username: 'ahmad.fauzi',
    nama: 'Ahmad Fauzi, S.Pd.',
    nip: '199103102019031005',
    role: 'GURU',
    jabatan: 'Guru Bahasa Inggris, IPS, PJOK & Seni',
  },
];

export const INITIAL_CLASSES: ClassRoom[] = [
  {
    id: 'kls-7a',
    nama: 'VII-A',
    tingkat: '7',
    fase: 'Fase D',
    jenjang: 'SMP',
    waliKelasId: 'usr-wali-1',
    waliKelasNama: 'Rina Kartika, S.Pd.',
    waliKelasNip: '198611092011012008',
    isFinalSentToAdmin: false,
    isLockedByAdmin: false,
  },
  {
    id: 'kls-8a',
    nama: 'VIII-A',
    tingkat: '8',
    fase: 'Fase D',
    jenjang: 'SMP',
    waliKelasId: 'usr-guru-2',
    waliKelasNama: 'Siti Aminah, M.Pd.',
    waliKelasNip: '198207152009022004',
    isFinalSentToAdmin: true,
    finalSentAt: '2025-06-18T09:30:00.000Z',
    isLockedByAdmin: false,
  },
  {
    id: 'kls-paud-b',
    nama: 'Kelompok B (Usia 5–6 Tahun)',
    tingkat: 'B',
    fase: 'Fase Fondasi',
    jenjang: 'PAUD',
    waliKelasId: 'usr-wali-1',
    waliKelasNama: 'Rina Kartika, S.Pd.',
    waliKelasNip: '198611092011012008',
    isFinalSentToAdmin: false,
    isLockedByAdmin: false,
  },
  {
    id: 'kls-12-rpl1',
    nama: 'XII RPL 1',
    tingkat: 'XII',
    fase: 'Fase F',
    jenjang: 'SMK',
    waliKelasId: 'usr-guru-1',
    waliKelasNama: 'Budi Santoso, S.Pd., Gr.',
    waliKelasNip: '198804212014021003',
    jurusan: 'Rekayasa Perangkat Lunak',
    konsentrasiKeahlian: 'Rekayasa Perangkat Lunak',
    kodeJurusan: 'RPL',
    curriculumSubjectIds: [
      'mapel-pabp',
      'mapel-pp',
      'mapel-bind',
      'mapel-mat',
      'mapel-sej',
      'mapel-bing',
      'mapel-smk-kk',
      'mapel-smk-pkk',
      'mapel-smk-pkl',
      'mapel-kka',
    ],
    isFinalSentToAdmin: true,
    finalSentAt: '2025-06-19T08:45:00.000Z',
    isLockedByAdmin: false,
  },
];

export const INITIAL_STUDENTS: Student[] = [
  // Kelas VII-A
  {
    id: 'sis-01',
    nis: '242507001',
    nisn: '0124891021',
    nama: 'Alya Rahmawati Putri',
    jenisKelamin: 'P',
    tempatLahir: 'Bandung',
    tanggalLahir: '2012-03-14',
    agama: 'Islam',
    namaOrangTua: 'Ir. Bambang Supriyadi',
    alamat: 'Jl. Dipatiukur No. 42, Bandung',
    classId: 'kls-7a',
  },
  {
    id: 'sis-02',
    nis: '242507002',
    nisn: '0125618392',
    nama: 'Bagas Pratama Nugroho',
    jenisKelamin: 'L',
    tempatLahir: 'Cimahi',
    tanggalLahir: '2012-07-22',
    agama: 'Islam',
    namaOrangTua: 'Dedi Kurniawan',
    alamat: 'Jl. Setiabudi No. 118, Bandung',
    classId: 'kls-7a',
  },
  {
    id: 'sis-03',
    nis: '242507003',
    nisn: '0127304918',
    nama: 'Clara Natasya Siregar',
    jenisKelamin: 'P',
    tempatLahir: 'Medan',
    tanggalLahir: '2012-01-09',
    agama: 'Kristen Protestan',
    namaOrangTua: 'Pdt. Binsar Siregar',
    alamat: 'Jl. Cihampelas No. 65, Bandung',
    classId: 'kls-7a',
  },
  {
    id: 'sis-04',
    nis: '242507004',
    nisn: '0128492015',
    nama: 'Dimas Aditya Saputra',
    jenisKelamin: 'L',
    tempatLahir: 'Bandung',
    tanggalLahir: '2012-09-30',
    agama: 'Islam',
    namaOrangTua: 'Hendra Saputra, S.E.',
    alamat: 'Jl. Buah Batu No. 204, Bandung',
    classId: 'kls-7a',
  },
  {
    id: 'sis-05',
    nis: '242507005',
    nisn: '0129104823',
    nama: 'Eka Lestari Wulandari',
    jenisKelamin: 'P',
    tempatLahir: 'Garut',
    tanggalLahir: '2012-05-17',
    agama: 'Islam',
    namaOrangTua: 'Asep Hidayat',
    alamat: 'Jl. Antapani Lama No. 19, Bandung',
    classId: 'kls-7a',
  },
  {
    id: 'sis-06',
    nis: '242507006',
    nisn: '0123349012',
    nama: 'Farhan Maulana Hakim',
    jenisKelamin: 'L',
    tempatLahir: 'Bandung',
    tanggalLahir: '2012-11-04',
    agama: 'Islam',
    namaOrangTua: 'Drs. Ridwan Hakim',
    alamat: 'Jl. Sukajadi No. 88, Bandung',
    classId: 'kls-7a',
  },
  // Kelas VIII-A
  {
    id: 'sis-07',
    nis: '232407011',
    nisn: '0114820194',
    nama: 'Gita Savitri Maharani',
    jenisKelamin: 'P',
    tempatLahir: 'Bandung',
    tanggalLahir: '2011-04-12',
    agama: 'Islam',
    namaOrangTua: 'Agus Setiawan',
    alamat: 'Jl. Dago Asri No. 15, Bandung',
    classId: 'kls-8a',
  },
  {
    id: 'sis-08',
    nis: '232407012',
    nisn: '0116293847',
    nama: 'Hafizh Ramadhan Putra',
    jenisKelamin: 'L',
    tempatLahir: 'Jakarta',
    tanggalLahir: '2011-08-25',
    agama: 'Islam',
    namaOrangTua: 'Fajar Ramadhan',
    alamat: 'Jl. Pasteur No. 91, Bandung',
    classId: 'kls-8a',
  },
  {
    id: 'sis-09',
    nis: '232407013',
    nisn: '0119048126',
    nama: 'Intan Permata Sari',
    jenisKelamin: 'P',
    tempatLahir: 'Sumedang',
    tanggalLahir: '2011-02-19',
    agama: 'Islam',
    namaOrangTua: 'Tatang Suryana',
    alamat: 'Jl. Arcamanik Endah No. 7, Bandung',
    classId: 'kls-8a',
  },
  // Kelas PAUD Kelompok B (for Rapor Narasi Khusus PAUD)
  {
    id: 'sis-paud-1',
    nis: '24250001',
    nisn: '3194820111',
    nama: 'Nayla Azzahra Ramadhani',
    jenisKelamin: 'P',
    tempatLahir: 'Bandung',
    tanggalLahir: '2019-06-11',
    agama: 'Islam',
    namaOrangTua: 'Ferry Firmansyah',
    alamat: 'Jl. Tubagus Ismail No. 23, Bandung',
    classId: 'kls-paud-b',
  },
  {
    id: 'sis-paud-2',
    nis: '24250002',
    nisn: '3195729104',
    nama: 'Raffa Alvaro Pratama',
    jenisKelamin: 'L',
    tempatLahir: 'Bandung',
    tanggalLahir: '2019-09-03',
    agama: 'Islam',
    namaOrangTua: 'Rizky Pratama, S.T.',
    alamat: 'Jl. Cisitu Baru No. 9, Bandung',
    classId: 'kls-paud-b',
  },
  // Kelas SMK Fase F (XII RPL 1) — siap uji coba PKL & Rapor Akhir SMK
  {
    id: 'sis-smk-1',
    nis: '232412001',
    nisn: '0074192831',
    nama: 'Ardian Firmansyah',
    jenisKelamin: 'L',
    tempatLahir: 'Bandung',
    tanggalLahir: '2007-05-18',
    agama: 'Islam',
    namaOrangTua: 'H. Deden Firmansyah',
    alamat: 'Jl. Soekarno Hatta No. 312, Bandung',
    classId: 'kls-12-rpl1',
  },
  {
    id: 'sis-smk-2',
    nis: '232412002',
    nisn: '0075283914',
    nama: 'Nabila Putri Maharani',
    jenisKelamin: 'P',
    tempatLahir: 'Cimahi',
    tanggalLahir: '2007-08-09',
    agama: 'Islam',
    namaOrangTua: 'Ir. Gunawan Wibowo',
    alamat: 'Jl. Cibabat Raya No. 47, Cimahi',
    classId: 'kls-12-rpl1',
  },
  {
    id: 'sis-smk-3',
    nis: '232412003',
    nisn: '0076912048',
    nama: 'Fikri Ramadhan Hidayat',
    jenisKelamin: 'L',
    tempatLahir: 'Bandung',
    tanggalLahir: '2007-10-22',
    agama: 'Islam',
    namaOrangTua: 'Maman Hidayat',
    alamat: 'Jl. Kiaracondong No. 89, Bandung',
    classId: 'kls-12-rpl1',
  },
];

export const INITIAL_MASTER_CPTP: MasterCPTP[] = [
  {
    id: 'cp-mat',
    subjectId: 'mapel-mat',
    fase: 'Fase D',
    alokasiWaktu: '144 JP / Tahun',
    capaianPembelajaran:
      'Peserta didik dapat membaca, menulis, dan membandingkan bilangan bulat, bilangan rasional, menyelesaikan persamaan linier satu variabel, memahami rasio dan proporsi, serta menganalisis data statistik sederhana.',
    daftarTP: [
      { id: 'tp-mat-1', kode: 'MAT.D.1', elemen: 'Bilangan', atpUrutan: 1, deskripsi: 'Menyelesaikan operasi hitung bilangan bulat dan pecahan dalam masalah kontekstual' },
      { id: 'tp-mat-2', kode: 'MAT.D.2', elemen: 'Aljabar', atpUrutan: 2, deskripsi: 'Memodelkan dan menyelesaikan persamaan dan pertidaksamaan linear satu variabel' },
      { id: 'tp-mat-3', kode: 'MAT.D.3', elemen: 'Pengukuran & Geometri', atpUrutan: 3, deskripsi: 'Menentukan hubungan antar sudut, garis sejajar, dan luas bangun datar segiempat' },
      { id: 'tp-mat-4', kode: 'MAT.D.4', elemen: 'Analisis Data', atpUrutan: 4, deskripsi: 'Menyajikan dan menafsirkan data dalam bentuk diagram batang, garis, dan lingkaran' },
    ],
  },
  {
    id: 'cp-inf',
    subjectId: 'mapel-inf',
    fase: 'Fase D',
    alokasiWaktu: '72 JP / Tahun',
    capaianPembelajaran:
      'Peserta didik mampu menerapkan berpikir komputasional secara mandiri dalam menyelesaikan persoalan diskrit, memanfaatkan aplikasi perkantoran dan jaringan komputer, serta memahami dampak sosial informatika.',
    daftarTP: [
      { id: 'tp-inf-1', kode: 'INF.D.1', elemen: 'Berpikir Komputasional', atpUrutan: 1, deskripsi: 'Menerapkan dekomposisi, pengenalan pola, dan abstraksi untuk memecahkan masalah sehari-hari' },
      { id: 'tp-inf-2', kode: 'INF.D.2', elemen: 'TIK', atpUrutan: 2, deskripsi: 'Membuat dokumen laporan terintegrasi menggunakan pengolah kata, lembar kerja, dan presentasi' },
      { id: 'tp-inf-3', kode: 'INF.D.3', elemen: 'Sistem Komputer', atpUrutan: 3, deskripsi: 'Menjelaskan fungsi perangkat keras, sistem operasi, dan keamanan data digital' },
      { id: 'tp-inf-4', kode: 'INF.D.4', elemen: 'Dampak Sosial Informatika', atpUrutan: 4, deskripsi: 'Menerapkan etika digital, perlindungan privasi, dan verifikasi informasi di ruang siber' },
    ],
  },
  {
    id: 'cp-kka',
    subjectId: 'mapel-kka',
    fase: 'Fase D',
    alokasiWaktu: '72 JP / Tahun',
    capaianPembelajaran:
      'Peserta didik mampu merancang algoritma dan program terstruktur berbasis blok maupun teks sederhana, memahami prinsip kerja kecerdasan artifisial (AI), serta memanfaatkan AI secara etis, kritis, dan bertanggung jawab.',
    daftarTP: [
      { id: 'tp-kka-1', kode: 'KKA.D.1', elemen: 'Algoritma & Pemrograman', atpUrutan: 1, deskripsi: 'Merancang program interaktif menggunakan percabangan, perulangan, dan variabel' },
      { id: 'tp-kka-2', kode: 'KKA.D.2', elemen: 'Literasi AI', atpUrutan: 2, deskripsi: 'Menjelaskan cara kerja klasifikasi data dan pembelajaran mesin (machine learning) sederhana' },
      { id: 'tp-kka-3', kode: 'KKA.D.3', elemen: 'Rekayasa Prompt & Kolaborasi', atpUrutan: 3, deskripsi: 'Menyusun perintah (prompt) yang terstruktur dan mengevaluasi akurasi keluaran AI generatif' },
      { id: 'tp-kka-4', kode: 'KKA.D.4', elemen: 'Etika Kecerdasan Artifisial', atpUrutan: 4, deskripsi: 'Menganalisis potensi bias algoritma, hak cipta, dan penggunaan AI yang aman dan bertanggung jawab' },
    ],
  },
  {
    id: 'cp-bind',
    subjectId: 'mapel-bind',
    fase: 'Fase D',
    alokasiWaktu: '180 JP / Tahun',
    capaianPembelajaran:
      'Peserta didik memiliki kemampuan berbahasa untuk berkomunikasi dan bernalar sesuai dengan tujuan, konteks sosial, dan akademis melalui teks deskripsi, narasi, prosedur, berita, dan tanggapan.',
    daftarTP: [
      { id: 'tp-bind-1', kode: 'IND.D.1', elemen: 'Menyimak', atpUrutan: 1, deskripsi: 'Menganalisis informasi dan gagasan utama dari teks deskripsi dan berita yang disimak' },
      { id: 'tp-bind-2', kode: 'IND.D.2', elemen: 'Membaca & Memirsa', atpUrutan: 2, deskripsi: 'Mengevaluasi struktur kebahasaan teks prosedur dan cerita fantasi secara kritis' },
      { id: 'tp-bind-3', kode: 'IND.D.3', elemen: 'Menulis', atpUrutan: 3, deskripsi: 'Menulis teks tanggapan dan laporan hasil observasi sesuai kaidah EYD V' },
    ],
  },
  {
    id: 'cp-ipa',
    subjectId: 'mapel-ipa',
    fase: 'Fase D',
    alokasiWaktu: '144 JP / Tahun',
    capaianPembelajaran:
      'Peserta didik mampu melakukan pengukuran besaran fisis, mengklasifikasikan makhluk hidup dan zat, memahami interaksi ekosistem, serta merancang percobaan ilmiah sederhana.',
    daftarTP: [
      { id: 'tp-ipa-1', kode: 'IPA.D.1', elemen: 'Pemahaman IPA', atpUrutan: 1, deskripsi: 'Melakukan pengukuran besaran pokok dan turunan menggunakan alat ukur baku dengan teliti' },
      { id: 'tp-ipa-2', kode: 'IPA.D.2', elemen: 'Pemahaman IPA', atpUrutan: 2, deskripsi: 'Menganalisis klasifikasi makhluk hidup dan interaksi komponen biotik-abiotik dalam ekosistem' },
      { id: 'tp-ipa-3', kode: 'IPA.D.3', elemen: 'Keterampilan Proses', atpUrutan: 3, deskripsi: 'Merancang dan melaporkan percobaan perubahan wujud zat, suhu, dan kalor' },
    ],
  },
  {
    id: 'cp-pabp',
    subjectId: 'mapel-pabp',
    fase: 'Fase D',
    alokasiWaktu: '108 JP / Tahun',
    capaianPembelajaran:
      'Peserta didik mampu memahami ajaran agama, mempraktikkan ibadah dengan benar, serta menampilkan akhlak mulia, toleransi, dan kepedulian sosial dalam kehidupan sehari-hari.',
    daftarTP: [
      { id: 'tp-pabp-1', kode: 'PAI.D.1', elemen: 'Kitab Suci & Keimanan', atpUrutan: 1, deskripsi: 'Memahami makna ayat kitab suci tentang menuntut ilmu dan sikap rendah hati' },
      { id: 'tp-pabp-2', kode: 'PAI.D.2', elemen: 'Akhlak', atpUrutan: 2, deskripsi: 'Membiasakan perilaku jujur, amanah, dan saling menghormati antar sesama' },
      { id: 'tp-pabp-3', kode: 'PAI.D.3', elemen: 'Ibadah', atpUrutan: 3, deskripsi: 'Mempraktikkan tata cara ibadah wajib dan sunah secara tertib dan khusyuk' },
    ],
  },
  {
    id: 'cp-pp',
    subjectId: 'mapel-pp',
    fase: 'Fase D',
    alokasiWaktu: '108 JP / Tahun',
    capaianPembelajaran:
      'Peserta didik mampu menganalisis sejarah perumusan Pancasila, menerapkan norma dan UUD NRI 1945, serta menghargai keberagaman dalam bingkai Bhinneka Tunggal Ika.',
    daftarTP: [
      { id: 'tp-pp-1', kode: 'PP.D.1', elemen: 'Pancasila', atpUrutan: 1, deskripsi: 'Menganalisis sejarah kelahiran dan penerapan nilai-nilai Pancasila di lingkungan sekolah' },
      { id: 'tp-pp-2', kode: 'PP.D.2', elemen: 'UUD NRI 1945', atpUrutan: 2, deskripsi: 'Menerapkan norma kesopanan, kesusilaan, agama, dan hukum dalam kehidupan bermasyarakat' },
      { id: 'tp-pp-3', kode: 'PP.D.3', elemen: 'Bhinneka Tunggal Ika', atpUrutan: 3, deskripsi: 'Menunjukkan sikap menghargai keragaman budaya, suku, dan agama di Indonesia' },
    ],
  },
  {
    id: 'cp-ips',
    subjectId: 'mapel-ips',
    fase: 'Fase D',
    alokasiWaktu: '108 JP / Tahun',
    capaianPembelajaran:
      'Peserta didik memahami kondisi geografis Indonesia, interaksi sosial, kegiatan ekonomi masyarakat, dan pelestarian lingkungan secara berkelanjutan.',
    daftarTP: [
      { id: 'tp-ips-1', kode: 'IPS.D.1', elemen: 'Pemahaman Konsep', atpUrutan: 1, deskripsi: 'Menganalisis pengaruh letak geografis dan iklim terhadap aktivitas sosial ekonomi penduduk' },
      { id: 'tp-ips-2', kode: 'IPS.D.2', elemen: 'Keterampilan Proses', atpUrutan: 2, deskripsi: 'Menjelaskan kegiatan produksi, distribusi, dan konsumsi serta literasi finansial dasar' },
    ],
  },
  {
    id: 'cp-bing',
    subjectId: 'mapel-bing',
    fase: 'Fase D',
    alokasiWaktu: '108 JP / Tahun',
    capaianPembelajaran:
      'Peserta didik menggunakan bahasa Inggris untuk berinteraksi dan saling bertukar ide, pengalaman, minat, dan pendapat dalam teks lisan dan tulis sederhana.',
    daftarTP: [
      { id: 'tp-bing-1', kode: 'ENG.D.1', elemen: 'Listening - Speaking', atpUrutan: 1, deskripsi: 'Melakukan percakapan perkenalan diri, hobi, dan rutinitas harian dengan pelafalan jelas' },
      { id: 'tp-bing-2', kode: 'ENG.D.2', elemen: 'Reading - Writing', atpUrutan: 2, deskripsi: 'Menulis teks deskriptif pendek tentang lingkungan sekolah dan tokoh inspiratif' },
    ],
  },
  {
    id: 'cp-pjok',
    subjectId: 'mapel-pjok',
    fase: 'Fase D',
    alokasiWaktu: '108 JP / Tahun',
    capaianPembelajaran:
      'Peserta didik menunjukkan keterampilan gerak spesifik permainan bola besar, atletik, kebugaran jasmani, dan pola hidup sehat.',
    daftarTP: [
      { id: 'tp-pjok-1', kode: 'PJOK.D.1', elemen: 'Keterampilan Gerak', atpUrutan: 1, deskripsi: 'Mempraktikkan variasi gerak spesifik permainan bola basket dan bola voli secara sportif' },
      { id: 'tp-pjok-2', kode: 'PJOK.D.2', elemen: 'Pemanfaatan Gerak', atpUrutan: 2, deskripsi: 'Menerapkan latihan kebugaran jasmani dan pola makan bergizi seimbang' },
    ],
  },
];

export const INITIAL_PLOTTINGS: TeacherPlotting[] = [
  // Budi Santoso (usr-guru-1) mengampu 3 mapel di 2 kelas (Multi-Mapel!)
  { id: 'plt-1', teacherId: 'usr-guru-1', subjectId: 'mapel-mat', classId: 'kls-7a' },
  { id: 'plt-2', teacherId: 'usr-guru-1', subjectId: 'mapel-inf', classId: 'kls-7a' },
  { id: 'plt-3', teacherId: 'usr-guru-1', subjectId: 'mapel-kka', classId: 'kls-7a' },
  { id: 'plt-4', teacherId: 'usr-guru-1', subjectId: 'mapel-mat', classId: 'kls-8a' },
  { id: 'plt-5', teacherId: 'usr-guru-1', subjectId: 'mapel-kka', classId: 'kls-8a' },
  // Rina Kartika (usr-wali-1) juga mengampu Bahasa Indonesia
  { id: 'plt-6', teacherId: 'usr-wali-1', subjectId: 'mapel-bind', classId: 'kls-7a' },
  // Siti Aminah (usr-guru-2) mengampu IPA, PABP, PP
  { id: 'plt-7', teacherId: 'usr-guru-2', subjectId: 'mapel-ipa', classId: 'kls-7a' },
  { id: 'plt-8', teacherId: 'usr-guru-2', subjectId: 'mapel-pabp', classId: 'kls-7a' },
  { id: 'plt-9', teacherId: 'usr-guru-2', subjectId: 'mapel-pp', classId: 'kls-7a' },
  { id: 'plt-10', teacherId: 'usr-guru-2', subjectId: 'mapel-ipa', classId: 'kls-8a' },
  // Ahmad Fauzi (usr-guru-3) mengampu IPS, Bahasa Inggris, PJOK
  { id: 'plt-11', teacherId: 'usr-guru-3', subjectId: 'mapel-ips', classId: 'kls-7a' },
  { id: 'plt-12', teacherId: 'usr-guru-3', subjectId: 'mapel-bing', classId: 'kls-7a' },
  { id: 'plt-13', teacherId: 'usr-guru-3', subjectId: 'mapel-pjok', classId: 'kls-7a' },
];

export const INITIAL_P5_PROJECTS: P5ProjectTemplate[] = [
  {
    id: 'p5-1',
    tema: 'Gaya Hidup Berkelanjutan',
    judul: 'Bank Sampah Digital & Pengelolaan Limbah Organik Sekolah',
    deskripsi:
      'Peserta didik merancang sistem pemilahan sampah berbasis pencatatan digital sederhana dan mengolah sampah organik kantin menjadi kompos ramah lingkungan.',
    dimensi: [
      {
        id: 'p5-1-d1',
        dimensi: 'Beriman, Bertakwa Kepada Tuhan YME, dan Berakhlak Mulia',
        elemen: 'Akhlak kepada Alam',
        subElemen: 'Menjaga Lingkungan Alam Sekitar',
        targetCapaian: 'Mewujudkan rasa syukur dengan berinisiatif menyelesaikan permasalahan lingkungan alam sekitar.',
      },
      {
        id: 'p5-1-d2',
        dimensi: 'Bergotong Royong',
        elemen: 'Kolaborasi',
        subElemen: 'Kerja Sama',
        targetCapaian: 'Menyelaraskan tindakan sendiri dengan tindakan orang lain untuk melaksanakan kegiatan kelompok.',
      },
      {
        id: 'p5-1-d3',
        dimensi: 'Bernalar Kritis',
        elemen: 'Memperoleh dan Memproses Informasi',
        subElemen: 'Mengidentifikasi, Mengklarifikasi, dan Mengolah Informasi',
        targetCapaian: 'Mengidentifikasi dan mengolah data volume sampah harian sekolah secara akurat.',
      },
    ],
  },
  {
    id: 'p5-2',
    tema: 'Rekayasa dan Teknologi',
    judul: 'Prototipe Kebun Cerdas Hemat Air Berbasis Sensor',
    deskripsi:
      'Peserta didik berkolaborasi merancang purwarupa penyiraman tanaman otomatis sederhana yang efisien dalam penggunaan air dan energi.',
    dimensi: [
      {
        id: 'p5-2-d1',
        dimensi: 'Kreatif',
        elemen: 'Menghasilkan Karya dan Tindakan yang Orisinal',
        subElemen: 'Eksplorasi Solusi Teknologi',
        targetCapaian: 'Mengeksplorasi dan mengekspresikan pikiran dalam bentuk prototipe teknologi tepat guna.',
      },
      {
        id: 'p5-2-d2',
        dimensi: 'Mandiri',
        elemen: 'Regulasi Diri',
        subElemen: 'Menunjukkan Inisiatif dan Bekerja Secara Mandiri',
        targetCapaian: 'Mengkritisi efektivitas dirinya dalam bekerja secara mandiri untuk mencapai target projek.',
      },
    ],
  },
];

function buildGrade(
  studentId: string,
  subjectId: string,
  classId: string,
  scores: number[],
  syncedToWali: boolean
): StudentSubjectGrade {
  const cp = INITIAL_MASTER_CPTP.find((c) => c.subjectId === subjectId);
  const tpScores: Record<string, number> = {};
  if (cp) {
    cp.daftarTP.forEach((tp, idx) => {
      tpScores[tp.id] = scores[idx] ?? scores[0] ?? 82;
    });
  }
  const nilaiAkhir = cp ? computeNilaiAkhir(tpScores, cp.daftarTP) : scores[0] ?? 82;
  const deskripsiOtomatis = cp ? generateCapaianDeskripsi(tpScores, cp.daftarTP) : '';
  return {
    id: `grd-${studentId}-${subjectId}`,
    studentId,
    subjectId,
    classId,
    tpScores,
    nilaiAkhir,
    deskripsiOtomatis,
    syncedToWali,
    syncedAt: syncedToWali ? '2025-06-15T10:15:00.000Z' : undefined,
    updatedAt: '2025-06-15T10:15:00.000Z',
  };
}

function buildInitialGrades(): StudentSubjectGrade[] {
  const grades: StudentSubjectGrade[] = [];
  const kls7aStudents = ['sis-01', 'sis-02', 'sis-03', 'sis-04', 'sis-05', 'sis-06'];

  // Score profiles per student for realistic varied ranking
  const matScores: Record<string, number[]> = {
    'sis-01': [92, 88, 95, 90],
    'sis-02': [82, 76, 85, 80],
    'sis-03': [95, 92, 90, 94],
    'sis-04': [78, 72, 80, 75],
    'sis-05': [86, 84, 88, 82],
    'sis-06': [88, 90, 84, 86],
  };

  const infScores: Record<string, number[]> = {
    'sis-01': [94, 92, 88, 95],
    'sis-02': [88, 85, 82, 90],
    'sis-03': [90, 94, 91, 92],
    'sis-04': [84, 80, 78, 86],
    'sis-05': [85, 88, 84, 87],
    'sis-06': [92, 90, 94, 89],
  };

  // KKA left as Draft (syncedToWali: false) so user can immediately test Guru -> Sync ke Wali Kelas!
  const kkaScores: Record<string, number[]> = {
    'sis-01': [95, 90, 96, 92],
    'sis-02': [86, 82, 88, 84],
    'sis-03': [92, 94, 90, 91],
    'sis-04': [80, 76, 84, 79],
    'sis-05': [88, 85, 90, 87],
    'sis-06': [94, 92, 95, 90],
  };

  const otherSubjectScores: Record<string, Record<string, number[]>> = {
    'mapel-pabp': {
      'sis-01': [92, 94, 90],
      'sis-02': [85, 86, 84],
      'sis-03': [94, 92, 95],
      'sis-04': [82, 80, 84],
      'sis-05': [90, 88, 92],
      'sis-06': [88, 90, 87],
    },
    'mapel-pp': {
      'sis-01': [90, 88, 93],
      'sis-02': [84, 82, 86],
      'sis-03': [92, 90, 94],
      'sis-04': [79, 82, 80],
      'sis-05': [87, 89, 85],
      'sis-06': [86, 88, 85],
    },
    'mapel-bind': {
      'sis-01': [93, 91, 95],
      'sis-02': [83, 80, 85],
      'sis-03': [91, 93, 90],
      'sis-04': [80, 78, 82],
      'sis-05': [89, 91, 88],
      'sis-06': [86, 84, 88],
    },
    'mapel-ipa': {
      'sis-01': [91, 94, 89],
      'sis-02': [81, 84, 79],
      'sis-03': [93, 90, 95],
      'sis-04': [77, 80, 76],
      'sis-05': [86, 88, 84],
      'sis-06': [90, 88, 92],
    },
    'mapel-ips': {
      'sis-01': [89, 92],
      'sis-02': [84, 82],
      'sis-03': [90, 93],
      'sis-04': [81, 78],
      'sis-05': [88, 86],
      'sis-06': [85, 87],
    },
    'mapel-bing': {
      'sis-01': [94, 92],
      'sis-02': [82, 80],
      'sis-03': [96, 94],
      'sis-04': [78, 81],
      'sis-05': [85, 88],
      'sis-06': [89, 87],
    },
    'mapel-pjok': {
      'sis-01': [88, 90],
      'sis-02': [92, 90],
      'sis-03': [87, 89],
      'sis-04': [90, 88],
      'sis-05': [86, 88],
      'sis-06': [91, 93],
    },
  };

  for (const sid of kls7aStudents) {
    grades.push(buildGrade(sid, 'mapel-mat', 'kls-7a', matScores[sid], true));
    grades.push(buildGrade(sid, 'mapel-inf', 'kls-7a', infScores[sid], true));
    grades.push(buildGrade(sid, 'mapel-kka', 'kls-7a', kkaScores[sid], false));
    for (const [subjId, map] of Object.entries(otherSubjectScores)) {
      grades.push(buildGrade(sid, subjId, 'kls-7a', map[sid], true));
    }
  }

  // Kelas VIII-A sample grades
  const kls8aStudents = ['sis-07', 'sis-08', 'sis-09'];
  kls8aStudents.forEach((sid, idx) => {
    grades.push(buildGrade(sid, 'mapel-mat', 'kls-8a', [88 - idx * 2, 85, 90 - idx, 87], true));
    grades.push(buildGrade(sid, 'mapel-kka', 'kls-8a', [92 - idx, 89, 91, 88], true));
    grades.push(buildGrade(sid, 'mapel-ipa', 'kls-8a', [86 + idx, 88, 85], true));
  });

  // Kelas XII RPL 1 (SMK Fase F) sample grades — Umum & Kejuruan
  const smkStudents = ['sis-smk-1', 'sis-smk-2', 'sis-smk-3'];
  const smkSubjects: { id: string; base: number; desc: string }[] = [
    { id: 'mapel-pabp', base: 90, desc: 'Menunjukkan penguasaan yang baik dalam menerapkan etika profesi dan akhlak mulia di lingkungan kerja maupun sekolah.' },
    { id: 'mapel-pp', base: 88, desc: 'Menunjukkan penguasaan yang baik dalam mengamalkan nilai Pancasila, kesadaran hukum, dan sikap kolaboratif.' },
    { id: 'mapel-bind', base: 89, desc: 'Menunjukkan penguasaan yang baik dalam menyusun laporan teknis dan presentasi proyek perangkat lunak secara sistematis.' },
    { id: 'mapel-mat', base: 87, desc: 'Menunjukkan penguasaan yang baik dalam pemodelan logika matematika, matriks, dan analisis data statistik.' },
    { id: 'mapel-sej', base: 86, desc: 'Menunjukkan penguasaan yang baik dalam menganalisis perkembangan sejarah nasional serta kontribusinya bagi kemandirian bangsa.' },
    { id: 'mapel-bing', base: 91, desc: 'Menunjukkan penguasaan yang baik dalam memahami dokumentasi teknis berbahasa Inggris dan komunikasi profesional.' },
    { id: 'mapel-smk-kk', base: 93, desc: 'Menunjukkan penguasaan yang baik dalam merancang arsitektur aplikasi web full-stack, manajemen basis data relasional, serta pengujian perangkat lunak.' },
    { id: 'mapel-smk-pkk', base: 90, desc: 'Menunjukkan penguasaan yang baik dalam menyusun rencana bisnis produk digital, prototipe MVP, dan strategi pemasaran kreatif.' },
    { id: 'mapel-smk-pkl', base: 92, desc: 'Menunjukkan penguasaan yang baik dalam penerapan hard skills Rekayasa Perangkat Lunak dan etika kerja selama Praktik Kerja Lapangan di industri.' },
    { id: 'mapel-kka', base: 94, desc: 'Menunjukkan penguasaan yang baik dalam pengembangan modul berbasis kecerdasan artifisial dan integrasi API secara etis.' },
  ];

  smkStudents.forEach((sid, sIdx) => {
    smkSubjects.forEach((subj, mIdx) => {
      const score = Math.min(98, subj.base - sIdx * 2 + (mIdx % 2));
      grades.push({
        id: `grd-${sid}-${subj.id}`,
        studentId: sid,
        subjectId: subj.id,
        classId: 'kls-12-rpl1',
        tpScores: {},
        nilaiAkhir: score,
        deskripsiOtomatis: subj.desc,
        syncedToWali: true,
        syncedAt: '2025-06-18T11:00:00.000Z',
        updatedAt: '2025-06-18T11:00:00.000Z',
      });
    });
  });

  return grades;
}

function buildInitialWaliRecords(): StudentWaliRecord[] {
  const records: StudentWaliRecord[] = [
    {
      studentId: 'sis-01',
      classId: 'kls-7a',
      ekskul: [
        {
          ekskulId: 'eks-pramuka',
          namaEkskul: 'Pendidikan Kepramukaan',
          wajib: true,
          predikat: 'Sangat Baik',
          keterangan: 'Aktif dalam kegiatan latihan rutin, terampil dalam tali-temali, dan menunjukkan jiwa kepemimpinan regu yang unggul.',
          pembinaId: 'usr-guru-1',
          pembinaNama: 'Budi Santoso, S.Pd., Gr.',
          syncedFromPembinaAt: '2026-05-15T10:00:00.000Z',
        },
        {
          ekskulId: 'eks-robotika',
          namaEkskul: 'Robotika & Koding Klub',
          wajib: false,
          predikat: 'Sangat Baik',
          keterangan: 'Mampu merakit dan memprogram robot line-follower dengan presisi tinggi serta aktif membimbing anggota baru.',
        },
      ],
      p5: [
        {
          projectId: 'p5-1',
          nilaiDimensi: { 'p5-1-d1': 'SAB', 'p5-1-d2': 'SAB', 'p5-1-d3': 'BSH' },
          catatanProses: 'Alya menunjukkan inisiatif tinggi saat merancang lembar pencatatan digital bank sampah dan konsisten mengajak teman memilah sampah.',
        },
        {
          projectId: 'p5-2',
          nilaiDimensi: { 'p5-2-d1': 'SAB', 'p5-2-d2': 'BSH' },
          catatanProses: 'Sangat kreatif dalam pengujian sensor kelembaban tanah serta teliti mendokumentasikan hasil uji coba prototipe.',
        },
      ],
      sakit: 1,
      izin: 0,
      alpa: 0,
      catatanWali: 'Pertahankan prestasi akademik dan semangat kolaborasi yang luar biasa. Terus kembangkan minat di bidang teknologi dan literasi.',
      keputusan: 'Naik Kelas',
      tujuanTingkat: 'VIII (Delapan)',
    },
    {
      studentId: 'sis-02',
      classId: 'kls-7a',
      ekskul: [
        {
          ekskulId: 'eks-pramuka',
          namaEkskul: 'Pendidikan Kepramukaan',
          wajib: true,
          predikat: 'Baik',
          keterangan: 'Mengikuti kegiatan kepramukaan secara tertib, disiplin, dan mampu bekerja sama dalam regu dengan baik.',
          pembinaId: 'usr-guru-1',
          pembinaNama: 'Budi Santoso, S.Pd., Gr.',
          syncedFromPembinaAt: '2026-05-15T10:00:00.000Z',
        },
        {
          ekskulId: 'eks-futsal',
          namaEkskul: 'Futsal & Olahraga Prestasi',
          wajib: false,
          predikat: 'Sangat Baik',
          keterangan: 'Menunjukkan sportivitas tinggi, stamina prima, dan kontribusi taktik tim yang solid.',
        },
      ],
      p5: [
        {
          projectId: 'p5-1',
          nilaiDimensi: { 'p5-1-d1': 'BSH', 'p5-1-d2': 'SAB', 'p5-1-d3': 'BSH' },
          catatanProses: 'Bagas berperan aktif dalam kerja bakti pengomposan dan menjaga kekompakan tim selama kegiatan projek berlangsung.',
        },
        {
          projectId: 'p5-2',
          nilaiDimensi: { 'p5-2-d1': 'BSH', 'p5-2-d2': 'SB' },
          catatanProses: 'Mampu menyelesaikan rangkaian pipa irigasi sederhana dengan baik dan mulai mandiri dalam pembagian tugas.',
        },
      ],
      sakit: 2,
      izin: 1,
      alpa: 0,
      catatanWali: 'Bagas memiliki semangat kerja tim yang sangat baik. Tingkatkan ketelitian dalam menyelesaikan soal latihan Matematika dan IPA.',
      keputusan: 'Naik Kelas',
      tujuanTingkat: 'VIII (Delapan)',
    },
    {
      studentId: 'sis-03',
      classId: 'kls-7a',
      ekskul: [
        {
          ekskulId: 'eks-pramuka',
          namaEkskul: 'Pendidikan Kepramukaan',
          wajib: true,
          predikat: 'Sangat Baik',
          keterangan: 'Sangat disiplin, menguasai sandi semaphore dan P3K dengan sangat baik, serta menjadi teladan bagi anggota regu.',
          pembinaId: 'usr-guru-1',
          pembinaNama: 'Budi Santoso, S.Pd., Gr.',
          syncedFromPembinaAt: '2026-05-15T10:00:00.000Z',
        },
        {
          ekskulId: 'eks-kir',
          namaEkskul: 'Karya Ilmiah Remaja (KIR)',
          wajib: false,
          predikat: 'Sangat Baik',
          keterangan: 'Mampu menyusun proposal penelitian sederhana dengan sistematika penulisan ilmiah yang rapi.',
        },
      ],
      p5: [
        {
          projectId: 'p5-1',
          nilaiDimensi: { 'p5-1-d1': 'SAB', 'p5-1-d2': 'BSH', 'p5-1-d3': 'SAB' },
          catatanProses: 'Clara sangat kritis dalam menganalisis data pengurangan limbah plastik sekolah dan mempresentasikan laporan dengan lugas.',
        },
        {
          projectId: 'p5-2',
          nilaiDimensi: { 'p5-2-d1': 'SAB', 'p5-2-d2': 'SAB' },
          catatanProses: 'Mandiri dan konsisten dalam menyusun dokumentasi teknis serta menguji efisiensi air pada prototipe kebun cerdas.',
        },
      ],
      sakit: 0,
      izin: 1,
      alpa: 0,
      catatanWali: 'Capaian akademik dan sikap belajar sangat membanggakan. Terus jaga konsistensi belajar dan keaktifan dalam berorganisasi.',
      keputusan: 'Naik Kelas',
      tujuanTingkat: 'VIII (Delapan)',
    },
  ];

  // Fill remaining students in 7A and 8A with clean defaults
  const existingIds = new Set(records.map((r) => r.studentId));
  for (const stu of INITIAL_STUDENTS) {
    if (stu.classId === 'kls-paud-b' || existingIds.has(stu.id)) continue;
    records.push({
      studentId: stu.id,
      classId: stu.classId,
      ekskul: [
        {
          ekskulId: 'eks-pramuka',
          namaEkskul: 'Pendidikan Kepramukaan',
          wajib: true,
          predikat: 'Baik',
          keterangan: 'Berpartisipasi aktif dalam kegiatan kepramukaan rutin dan menunjukkan sikap disiplin serta gotong royong.',
          pembinaId: 'usr-guru-1',
          pembinaNama: 'Budi Santoso, S.Pd., Gr.',
          syncedFromPembinaAt: '2026-05-15T10:00:00.000Z',
        },
        {
          ekskulId: 'eks-pmr',
          namaEkskul: 'Palang Merah Remaja (PMR)',
          wajib: false,
          predikat: 'Baik',
          keterangan: 'Memahami prinsip dasar pertolongan pertama dan sigap membantu kegiatan UKS sekolah.',
        },
      ],
      p5: [
        {
          projectId: 'p5-1',
          nilaiDimensi: { 'p5-1-d1': 'BSH', 'p5-1-d2': 'BSH', 'p5-1-d3': 'SB' },
          catatanProses: 'Berpartisipasi aktif dalam pengumpulan data sampah kelas dan bekerja sama dengan baik dalam kelompok.',
        },
        {
          projectId: 'p5-2',
          nilaiDimensi: { 'p5-2-d1': 'BSH', 'p5-2-d2': 'BSH' },
          catatanProses: 'Menunjukkan rasa ingin tahu yang baik saat merakit sistem penyiraman otomatis bersama tim.',
        },
      ],
      sakit: 1,
      izin: 1,
      alpa: 0,
      catatanWali: 'Terus tingkatkan kedisiplinan belajar dan keberanian menyampaikan pendapat di kelas. Potensi akademik terus berkembang positif.',
      keputusan: 'Naik Kelas',
      tujuanTingkat: stu.classId === 'kls-7a' ? 'VIII (Delapan)' : 'IX (Sembilan)',
    });
  }

  return records;
}

export const INITIAL_PAUD_RECORDS: PaudNarasiRecord[] = [
  {
    studentId: 'sis-paud-1',
    agamaBudiPekerti:
      'Ananda Nayla telah mampu memimpin doa sebelum dan sesudah belajar dengan sikap tertib. Ananda membiasakan mengucap salam, terima kasih, tolong, dan maaf kepada guru maupun teman sebaya, serta menunjukkan kepedulian dengan merawat tanaman di taman sekolah setiap pagi.',
    jatiDiri:
      'Ananda Nayla menunjukkan kepercayaan diri saat tampil bercerita di depan kelas. Ananda mampu mengenali dan mengungkapkan perasaan senang atau sedih secara verbal, mandiri dalam memakai sepatu dan merapikan bekal makan siang, serta terampil melompat dan menjaga keseimbangan tubuh saat senam pagi.',
    literasiSteam:
      'Ananda Nayla menunjukkan ketertarikan tinggi pada buku cerita bergambar dan mampu menceritakan kembali alur cerita dengan kalimat runtut. Dalam kegiatan STEAM, ananda dapat mengelompokkan benda berdasarkan warna, ukuran, dan pola AB-AB, membilang 1–20 dengan benda konkret, serta membangun jembatan balok yang seimbang.',
    projekP5Paud:
      'Pada projek bertema "Aku Sayang Bumi — Kebun Sayur Mini", ananda antusias menanam benih bayam, menyiram secara bergiliran bersama teman, dan mengamati pertumbuhan daun setiap pekan.',
    beratBadanKg: 18.5,
    tinggiBadanCm: 112,
    lingkarKepalaCm: 50.5,
    kondisiPenglihatan: 'Baik / Normal',
    kondisiPendengaran: 'Baik / Normal',
    kondisiGigi: 'Bersih dan Sehat',
    sakit: 1,
    izin: 1,
    alpa: 0,
    refleksiOrangTua:
      'Di rumah Nayla semakin mandiri merapikan mainan sendiri dan sering menceritakan kegiatan berkebun di sekolah. Kami berharap kemampuan literasi awalnya terus berkembang melalui membaca bersama setiap malam.',
    tanggalDiperbarui: '2025-06-18',
  },
  {
    studentId: 'sis-paud-2',
    agamaBudiPekerti:
      'Ananda Raffa terbiasa berdoa sebelum makan dan bermain, serta senang berbagi alat mewarnai dengan teman sebaya. Ananda perlu terus didampingi agar semakin konsisten menjaga kebersihan meja setelah berkegiatan.',
    jatiDiri:
      'Ananda Raffa memiliki energi motorik kasar yang sangat baik, lincah saat bermain estafet bola, dan mampu bekerja sama dalam permainan kelompok. Ananda sedang berlatih mengelola rasa kecewa ketika gilirannya menunggu antrean.',
    literasiSteam:
      'Ananda Raffa mengenal huruf vokal dan konsonan awal namanya sendiri, antusias bereksperimen mencampur warna primer menggunakan cat air, serta mampu merangkai balok geometri menjadi menara bertingkat dengan stabil.',
    projekP5Paud:
      'Pada projek "Aku Cinta Indonesia — Pasar Tradisional Mini", ananda berperan sebagai penjual buah yang ramah dan berlatih berhitung sederhana menggunakan uang mainan.',
    beratBadanKg: 19.2,
    tinggiBadanCm: 114,
    lingkarKepalaCm: 51.0,
    kondisiPenglihatan: 'Baik / Normal',
    kondisiPendengaran: 'Baik / Normal',
    kondisiGigi: 'Baik (terdapat 1 gigi susu goyang)',
    sakit: 2,
    izin: 0,
    alpa: 0,
    refleksiOrangTua:
      'Terima kasih kepada Ibu Guru atas pendampingannya. Raffa kini lebih sabar menunggu giliran saat bermain bersama adiknya di rumah.',
    tanggalDiperbarui: '2025-06-18',
  },
];

export const INITIAL_PKL_PARTNERS: PklPartner[] = [
  {
    id: 'dudi-1',
    namaMitra: 'PT Telkom Indonesia Tbk — Divisi Digital Service Bandung',
    bidangUsaha: 'Telekomunikasi & Pengembangan Perangkat Lunak',
    lokasi: 'Jl. Gegerkalong Hilir No. 47, Kota Bandung',
    instrukturDefault: 'Ir. Bagus Wicaksono, M.T.',
    telepon: '(022) 4571200',
  },
  {
    id: 'dudi-2',
    namaMitra: 'PT Len Industri (Persero) — Unit Sistem Informasi',
    bidangUsaha: 'Elektronika Pertahanan & Rekayasa Sistem',
    lokasi: 'Jl. Soekarno Hatta No. 442, Kota Bandung',
    instrukturDefault: 'Rudi Hartono, S.Kom.',
    telepon: '(022) 5202682',
  },
  {
    id: 'dudi-3',
    namaMitra: 'CV Nusantara Kreatif Solusi Digital',
    bidangUsaha: 'Software House & Integrasi AI',
    lokasi: 'Jl. Dago Pakar Barat No. 18, Bandung',
    instrukturDefault: 'Dimas Pradipta, S.T.',
    telepon: '(022) 2531904',
  },
];

function buildInitialPklRecords(): StudentPklRecord[] {
  const entries = [
    {
      studentId: 'sis-smk-1',
      partner: INITIAL_PKL_PARTNERS[0],
      lamaBulan: 6,
      aspekScores: {
        softSkills: 95,
        hardSkillsSpesifik: 94,
        hardSkillsBaru: 90,
        kemandirianWirausaha: 86,
      },
      catatanInstruktur:
        'Ananda Ardian sangat disiplin, komunikatif dalam daily stand-up tim engineering, dan berhasil menyelesaikan modul REST API layanan internal tepat waktu.',
      sakitPkl: 1,
      izinPkl: 0,
      alpaPkl: 0,
    },
    {
      studentId: 'sis-smk-2',
      partner: INITIAL_PKL_PARTNERS[1],
      lamaBulan: 6,
      aspekScores: {
        softSkills: 93,
        hardSkillsSpesifik: 91,
        hardSkillsBaru: 94,
        kemandirianWirausaha: 88,
      },
      catatanInstruktur:
        'Ananda Nabila cepat beradaptasi dengan standar pengujian otomatis (QA) dan desain antarmuka responsif. Sikap profesionalisme sangat membanggakan.',
      sakitPkl: 0,
      izinPkl: 1,
      alpaPkl: 0,
    },
    {
      studentId: 'sis-smk-3',
      partner: INITIAL_PKL_PARTNERS[2],
      lamaBulan: 6,
      aspekScores: {
        softSkills: 88,
        hardSkillsSpesifik: 90,
        hardSkillsBaru: 85,
        kemandirianWirausaha: 82,
      },
      catatanInstruktur:
        'Ananda Fikri menunjukkan ketekunan tinggi dalam debugging aplikasi klien dan mampu bekerja kolaboratif. Terus asah inisiatif perencanaan proyek mandiri.',
      sakitPkl: 2,
      izinPkl: 1,
      alpaPkl: 0,
    },
  ];

  return entries.map((e) => ({
    id: `pkl-${e.studentId}`,
    studentId: e.studentId,
    classId: 'kls-12-rpl1',
    partnerId: e.partner.id,
    namaMitra: e.partner.namaMitra,
    lokasi: e.partner.lokasi,
    lamaBulan: e.lamaBulan,
    instrukturIndustri: e.partner.instrukturDefault,
    guruPembimbingId: 'usr-guru-1',
    guruPembimbingNama: 'Budi Santoso, S.Pd., Gr.',
    aspekScores: e.aspekScores,
    nilaiAkhirPkl: computePklFinalScore(e.aspekScores),
    deskripsiOtomatis: generatePklDeskripsi(e.aspekScores, 'Rekayasa Perangkat Lunak'),
    catatanInstruktur: e.catatanInstruktur,
    sakitPkl: e.sakitPkl,
    izinPkl: e.izinPkl,
    alpaPkl: e.alpaPkl,
    updatedAt: '2025-06-18T11:30:00.000Z',
  }));
}

function buildInitialDailyAttendances(): DailyAttendanceSheet[] {
  // 10 hari efektif sekolah pada semester berjalan agar rekap kehadiran realistis
  const schoolDates = [
    '2026-05-04',
    '2026-05-05',
    '2026-05-06',
    '2026-05-07',
    '2026-05-08',
    '2026-05-11',
    '2026-05-12',
    '2026-05-13',
    '2026-05-14',
    '2026-05-15',
  ];

  // Susun jadwal ketidakhadiran yang jumlah S/I/A-nya persis sama dengan waliRecords & paudRecords awal
  const waliInitial = buildInitialWaliRecords();
  const targetMap = new Map<string, { sakit: number; izin: number; alpa: number }>();
  for (const r of waliInitial) {
    targetMap.set(r.studentId, { sakit: r.sakit, izin: r.izin, alpa: r.alpa });
  }
  for (const p of INITIAL_PAUD_RECORDS) {
    targetMap.set(p.studentId, { sakit: p.sakit, izin: p.izin, alpa: p.alpa });
  }

  const sheets: DailyAttendanceSheet[] = [];

  for (const cls of INITIAL_CLASSES) {
    const classStudents = INITIAL_STUDENTS.filter((s) => s.classId === cls.id);
    if (classStudents.length === 0) continue;

    // Pre-assign absent statuses to distinct dates per student deterministically
    const studentSchedule = new Map<string, Map<number, DailyAttendanceEntry>>();

    classStudents.forEach((stu, sIdx) => {
      const counts = targetMap.get(stu.id) ?? { sakit: 0, izin: 0, alpa: 0 };
      const dateMap = new Map<number, DailyAttendanceEntry>();
      let cursor = (sIdx * 2) % schoolDates.length;

      const assignNext = (status: AttendanceStatus, catatan: string) => {
        let attempts = 0;
        while (dateMap.has(cursor) && attempts < schoolDates.length) {
          cursor = (cursor + 1) % schoolDates.length;
          attempts++;
        }
        dateMap.set(cursor, { status, catatan });
        cursor = (cursor + 2) % schoolDates.length;
      };

      for (let i = 0; i < counts.sakit; i++) {
        assignNext(
          'S',
          i === 0 ? 'Demam, melampirkan surat keterangan orang tua' : 'Istirahat pemulihan kesehatan di rumah'
        );
      }
      for (let i = 0; i < counts.izin; i++) {
        assignNext('I', 'Izin keperluan keluarga (surat orang tua diterima)');
      }
      for (let i = 0; i < counts.alpa; i++) {
        assignNext('A', 'Tidak hadir tanpa keterangan');
      }

      studentSchedule.set(stu.id, dateMap);
    });

    schoolDates.forEach((tanggal, dIdx) => {
      const entries: Record<string, DailyAttendanceEntry> = {};
      for (const stu of classStudents) {
        const special = studentSchedule.get(stu.id)?.get(dIdx);
        entries[stu.id] = special ?? { status: 'H' };
      }

      sheets.push({
        id: `att-${cls.id}-${tanggal}`,
        classId: cls.id,
        tanggal,
        entries,
        recordedBy: cls.waliKelasNama || 'Wali Kelas',
        updatedAt: `${tanggal}T08:15:00.000Z`,
      });
    });
  }

  return sheets;
}

function buildInitialQrSessions(): QrAttendanceSession[] {
  const makeRec = (
    studentId: string,
    checkInTime?: string,
    checkOutTime?: string,
    durationMinutes?: number,
    manualStatus?: 'S' | 'I' | 'A',
    catatan?: string
  ): QrStudentScanRecord => ({
    studentId,
    checkInTime,
    checkOutTime,
    durationMinutes,
    manualStatus,
    catatan,
    updatedAt: '2026-05-15T09:05:00.000Z',
  });

  return [
    {
      id: 'qr-kls-7a-mapel-mat-2026-05-15',
      classId: 'kls-7a',
      subjectId: 'mapel-mat',
      tanggal: '2026-05-15',
      guruId: 'usr-guru-1',
      guruNama: 'Budi Santoso, S.Pd., Gr.',
      finalizedToRapor: true,
      updatedAt: '2026-05-15T08:50:00.000Z',
      records: {
        'sis-01': makeRec('sis-01', '07:14:18', '08:45:10', 91),
        'sis-02': makeRec('sis-02', '07:16:05', '08:46:12', 90),
        'sis-03': makeRec('sis-03', '07:15:32', '08:44:50', 89),
        'sis-04': makeRec(
          'sis-04',
          '07:18:44',
          undefined,
          undefined,
          undefined,
          'Terdeteksi belum melakukan scan Check-Out akhir jam'
        ),
        'sis-05': makeRec('sis-05', '07:15:02', '08:45:30', 90),
        'sis-06': makeRec(
          'sis-06',
          undefined,
          undefined,
          undefined,
          'S',
          'Demam, surat keterangan orang tua diterima'
        ),
      },
    },
    {
      id: 'qr-kls-7a-mapel-kka-2026-05-14',
      classId: 'kls-7a',
      subjectId: 'mapel-kka',
      tanggal: '2026-05-14',
      guruId: 'usr-guru-1',
      guruNama: 'Budi Santoso, S.Pd., Gr.',
      finalizedToRapor: true,
      updatedAt: '2026-05-14T11:10:00.000Z',
      records: {
        'sis-01': makeRec('sis-01', '09:30:11', '11:00:25', 90),
        'sis-02': makeRec('sis-02', '09:31:40', '11:01:12', 89),
        'sis-03': makeRec(
          'sis-03',
          undefined,
          undefined,
          undefined,
          'I',
          'Izin mengikuti lomba olimpiade literasi tingkat kota'
        ),
        'sis-04': makeRec('sis-04', '09:32:04', '11:00:48', 89),
        'sis-05': makeRec('sis-05', '09:29:50', '11:02:15', 92),
        'sis-06': makeRec('sis-06', '09:31:15', '11:01:02', 90),
      },
    },
    {
      id: 'qr-kls-12-rpl1-mapel-smk-konsentrasi-2026-05-15',
      classId: 'kls-12-rpl1',
      subjectId: 'mapel-smk-konsentrasi',
      tanggal: '2026-05-15',
      guruId: 'usr-guru-1',
      guruNama: 'Budi Santoso, S.Pd., Gr.',
      finalizedToRapor: true,
      updatedAt: '2026-05-15T10:35:00.000Z',
      records: {
        'sis-smk-1': makeRec('sis-smk-1', '07:30:05', '10:30:18', 180),
        'sis-smk-2': makeRec('sis-smk-2', '07:31:22', '10:31:04', 180),
        'sis-smk-3': makeRec('sis-smk-3', '07:32:10', '10:29:55', 178),
      },
    },
  ];
}

export const INITIAL_EKSKUL_PLOTTINGS: EkskulPembinaAssignment[] = [
  {
    id: 'eksp-guru1-pramuka',
    teacherId: 'usr-guru-1',
    ekskulId: 'eks-pramuka',
    scopeType: 'ALL_NON_PAUD',
    classIds: [],
    assignedAt: '2025-07-15T08:00:00.000Z',
  },
  {
    id: 'eksp-guru1-robotika',
    teacherId: 'usr-guru-1',
    ekskulId: 'eks-robotika',
    scopeType: 'CLASSES',
    classIds: ['kls-7a', 'kls-12-rpl1'],
    assignedAt: '2025-07-15T08:05:00.000Z',
  },
];

export const DEFAULT_SECURITY_CONFIG = {
  schoolLockEnabled: false,
  hideDemoQuickSwitch: false,
  idleTimeoutMinutes: 30,
};

export function createInitialSeedState(): ERaporState {
  return {
    school: {
      jenjang: 'SMP',
      namaPemda: 'PEMERINTAH DAERAH KOTA BANDUNG',
      dinasPendidikan: 'DINAS PENDIDIKAN',
      namaSekolah: 'SMP NEGERI 5 NUSANTARA BANDUNG',
      npsn: '20219384',
      alamat: 'Jl. Merdeka Pendidikan No. 17',
      kelurahan: 'Babakan Ciamis',
      kecamatan: 'Sumur Bandung',
      kotaKabupaten: 'Kota Bandung',
      provinsi: 'Jawa Barat',
      kodePos: '40117',
      telepon: '(022) 4231890',
      website: 'www.smpn5nusantara.sch.id',
      email: 'info@smpn5nusantara.sch.id',
      kepalaSekolah: 'Dr. Hj. Ratna Kusuma Dewi, M.Pd.',
      nipKepalaSekolah: '197005121995122001',
      tahunAjaran: '2025/2026',
      semester: 'Genap',
      tanggalRapor: '2026-06-20',
      logoKiri: DEFAULT_LOGO_KIRI,
      logoKanan: DEFAULT_LOGO_KANAN,
      signatureMode: 'QR_DIGITAL',
    },
    users: DEMO_USERS,
    subjects: ALL_SUBJECTS,
    ekskulOptions: EKSKUL_OPTIONS,
    classes: INITIAL_CLASSES,
    students: INITIAL_STUDENTS,
    masterCPTP: INITIAL_MASTER_CPTP,
    plottings: INITIAL_PLOTTINGS,
    ekskulPlottings: INITIAL_EKSKUL_PLOTTINGS,
    grades: buildInitialGrades(),
    waliRecords: buildInitialWaliRecords(),
    p5Projects: INITIAL_P5_PROJECTS,
    paudRecords: INITIAL_PAUD_RECORDS,
    pklPartners: INITIAL_PKL_PARTNERS,
    pklRecords: buildInitialPklRecords(),
    dailyAttendances: buildInitialDailyAttendances(),
    qrAttendanceSessions: buildInitialQrSessions(),
    security: { ...DEFAULT_SECURITY_CONFIG },
    syncQueue: [],
    syncLogs: [],
  };
}
