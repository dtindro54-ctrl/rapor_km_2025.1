import {
  ClassRoom,
  DailyAttendanceSheet,
  EkskulPembinaAssignment,
  Jenjang,
  MasterCPTP,
  PaudNarasiRecord,
  SchoolProfile,
  Student,
  StudentPklRecord,
  StudentSubjectGrade,
  StudentWaliRecord,
  TeacherPlotting,
  UserAccount,
} from '../types/erapor';
import { buildDefaultMasterCPTPForJenjang } from './jenjangCptpCatalog';

const SAMPLE_STUDENT_POOL: { nama: string; jk: 'L' | 'P'; agama: string; ortu: string }[] = [
  { nama: 'Alya Rahmawati Putri', jk: 'P', agama: 'Islam', ortu: 'Ir. Bambang Supriyadi' },
  { nama: 'Bagas Pratama Nugroho', jk: 'L', agama: 'Islam', ortu: 'Dedi Kurniawan' },
  { nama: 'Clara Natasya Siregar', jk: 'P', agama: 'Kristen Protestan', ortu: 'Binsar Siregar' },
  { nama: 'Dimas Aditya Saputra', jk: 'L', agama: 'Islam', ortu: 'Hendra Saputra, S.E.' },
  { nama: 'Eka Lestari Wulandari', jk: 'P', agama: 'Islam', ortu: 'Asep Hidayat' },
  { nama: 'Farhan Maulana Hakim', jk: 'L', agama: 'Islam', ortu: 'Drs. Ridwan Hakim' },
  { nama: 'Gita Savitri Maharani', jk: 'P', agama: 'Islam', ortu: 'Agus Setiawan' },
  { nama: 'Hafizh Ramadhan Putra', jk: 'L', agama: 'Islam', ortu: 'Fajar Ramadhan' },
  { nama: 'Intan Permata Sari', jk: 'P', agama: 'Islam', ortu: 'Tatang Suryana' },
  { nama: 'Joko Prasetyo Wibowo', jk: 'L', agama: 'Islam', ortu: 'Slamet Wibowo' },
  { nama: 'Keisha Azzahra Putri', jk: 'P', agama: 'Islam', ortu: 'Ferry Firmansyah' },
  { nama: 'Lutfi Akbar Permana', jk: 'L', agama: 'Islam', ortu: 'Rizky Permana, S.T.' },
  { nama: 'Nabila Putri Maharani', jk: 'P', agama: 'Islam', ortu: 'Ir. Gunawan Wibowo' },
  { nama: 'Raffa Alvaro Pratama', jk: 'L', agama: 'Islam', ortu: 'Deden Firmansyah' },
  { nama: 'Salma Khoirunnisa', jk: 'P', agama: 'Islam', ortu: 'H. Ahmad Subagja' },
  { nama: 'Tegar Wijaya Kusuma', jk: 'L', agama: 'Islam', ortu: 'Budi Kusuma' },
  { nama: 'Vina Oktaviani Dewi', jk: 'P', agama: 'Katolik', ortu: 'Yohanes Santoso' },
  { nama: 'Wahyu Hidayatullah', jk: 'L', agama: 'Islam', ortu: 'Maman Hidayat' },
];

const EXTRA_JENJANG_CPTP: MasterCPTP[] = [
  {
    id: 'cp-ipas',
    subjectId: 'mapel-ipas',
    fase: 'Fase B / C / E',
    alokasiWaktu: '144 JP / Tahun',
    capaianPembelajaran:
      'Peserta didik menganalisis hubungan antara bentuk serta fungsi bagian tubuh makhluk hidup, siklus materi, energi, serta interaksi sosial dan geografis di lingkungan sekitar.',
    daftarTP: [
      { id: 'tp-ipas-1', kode: 'IPAS.1', elemen: 'Pemahaman IPAS', atpUrutan: 1, deskripsi: 'Mengidentifikasi wujud zat, perubahan energi, dan ekosistem makhluk hidup di lingkungan sekitar' },
      { id: 'tp-ipas-2', kode: 'IPAS.2', elemen: 'Pemahaman IPAS', atpUrutan: 2, deskripsi: 'Menjelaskan keragaman budaya, bentang alam, dan aktivitas ekonomi masyarakat setempat' },
      { id: 'tp-ipas-3', kode: 'IPAS.3', elemen: 'Keterampilan Proses', atpUrutan: 3, deskripsi: 'Melakukan pengamatan sederhana dan melaporkan hasil percobaan ilmiah secara runtut' },
    ],
  },
  {
    id: 'cp-sej',
    subjectId: 'mapel-sej',
    fase: 'Fase E / F',
    alokasiWaktu: '72 JP / Tahun',
    capaianPembelajaran:
      'Peserta didik mampu memahami konsep dasar ilmu sejarah, menganalisis dinamika perjuangan bangsa Indonesia, serta meneladani nilai kebangsaan dalam kehidupan masa kini.',
    daftarTP: [
      { id: 'tp-sej-1', kode: 'SEJ.1', elemen: 'Pemahaman Konsep', atpUrutan: 1, deskripsi: 'Menganalisis perkembangan masyarakat Nusantara dan pergerakan nasional Indonesia' },
      { id: 'tp-sej-2', kode: 'SEJ.2', elemen: 'Keterampilan Proses', atpUrutan: 2, deskripsi: 'Menyajikan hasil telaah sumber sejarah secara kronologis dan kritis' },
    ],
  },
  {
    id: 'cp-mat-ljt',
    subjectId: 'mapel-mat-ljt',
    fase: 'Fase F',
    alokasiWaktu: '180 JP / Tahun',
    capaianPembelajaran:
      'Peserta didik mampu menerapkan konsep matriks, polinomial, vektor, kalkulus dasar, dan statistika inferensial dalam pemecahan masalah sains dan rekayasa.',
    daftarTP: [
      { id: 'tp-matl-1', kode: 'MATL.F.1', elemen: 'Aljabar & Fungsi', atpUrutan: 1, deskripsi: 'Menyelesaikan operasi matriks, polinomial, dan transformasi geometri' },
      { id: 'tp-matl-2', kode: 'MATL.F.2', elemen: 'Kalkulus', atpUrutan: 2, deskripsi: 'Menerapkan limit dan turunan fungsi aljabar pada masalah optimasi' },
    ],
  },
  {
    id: 'cp-fis',
    subjectId: 'mapel-fis',
    fase: 'Fase F',
    alokasiWaktu: '180 JP / Tahun',
    capaianPembelajaran:
      'Peserta didik mampu menganalisis prinsip kinematika, dinamika, termodinamika, gelombang, dan kelistrikan melalui eksperimen dan pemodelan matematis.',
    daftarTP: [
      { id: 'tp-fis-1', kode: 'FIS.F.1', elemen: 'Pemahaman Fisika', atpUrutan: 1, deskripsi: 'Menganalisis hukum Newton, usaha, energi, dan momentum dalam gerak benda' },
      { id: 'tp-fis-2', kode: 'FIS.F.2', elemen: 'Keterampilan Proses', atpUrutan: 2, deskripsi: 'Merancang eksperimen kelistrikan dan gelombang serta mengolah data ketidakpastian' },
    ],
  },
  {
    id: 'cp-kim',
    subjectId: 'mapel-kim',
    fase: 'Fase F',
    alokasiWaktu: '180 JP / Tahun',
    capaianPembelajaran:
      'Peserta didik mampu menjelaskan struktur atom, ikatan kimia, stoikiometri, kesetimbangan, dan reaksi redoks serta penerapannya dalam kehidupan.',
    daftarTP: [
      { id: 'tp-kim-1', kode: 'KIM.F.1', elemen: 'Pemahaman Kimia', atpUrutan: 1, deskripsi: 'Menganalisis konfigurasi elektron, ikatan kimia, dan stoikiometri reaksi' },
      { id: 'tp-kim-2', kode: 'KIM.F.2', elemen: 'Keterampilan Proses', atpUrutan: 2, deskripsi: 'Melakukan titrasi asam-basa dan menyusun laporan praktikum kimia' },
    ],
  },
  {
    id: 'cp-bio',
    subjectId: 'mapel-bio',
    fase: 'Fase F',
    alokasiWaktu: '180 JP / Tahun',
    capaianPembelajaran:
      'Peserta didik mampu menganalisis bioproses sel, genetika, sistem organ manusia, dan bioteknologi modern untuk kelestarian hayati.',
    daftarTP: [
      { id: 'tp-bio-1', kode: 'BIO.F.1', elemen: 'Pemahaman Biologi', atpUrutan: 1, deskripsi: 'Menganalisis struktur sel, metabolisme, dan pewarisan sifat genetik' },
      { id: 'tp-bio-2', kode: 'BIO.F.2', elemen: 'Keterampilan Proses', atpUrutan: 2, deskripsi: 'Merancang percobaan bioteknologi sederhana dan konservasi lingkungan' },
    ],
  },
  {
    id: 'cp-eko',
    subjectId: 'mapel-eko',
    fase: 'Fase F',
    alokasiWaktu: '180 JP / Tahun',
    capaianPembelajaran:
      'Peserta didik mampu memahami mekanisme pasar, kebijakan fiskal-moneter, akuntansi dasar, dan kewirausahaan berkelanjutan.',
    daftarTP: [
      { id: 'tp-eko-1', kode: 'EKO.F.1', elemen: 'Pemahaman Konsep', atpUrutan: 1, deskripsi: 'Menganalisis pendapatan nasional, inflasi, dan kebijakan ekonomi makro' },
      { id: 'tp-eko-2', kode: 'EKO.F.2', elemen: 'Keterampilan Proses', atpUrutan: 2, deskripsi: 'Menyusun siklus akuntansi perusahaan jasa dan laporan keuangan dasar' },
    ],
  },
  {
    id: 'cp-sos',
    subjectId: 'mapel-sos',
    fase: 'Fase F',
    alokasiWaktu: '180 JP / Tahun',
    capaianPembelajaran:
      'Peserta didik mampu menganalisis struktur sosial, perubahan sosial, dan pemberdayaan komunitas berbasis penelitian sosial.',
    daftarTP: [
      { id: 'tp-sos-1', kode: 'SOS.F.1', elemen: 'Pemahaman Konsep', atpUrutan: 1, deskripsi: 'Menganalisis kelompok sosial, kesetaraan, dan harmoni sosial di masyarakat' },
      { id: 'tp-sos-2', kode: 'SOS.F.2', elemen: 'Penelitian Sosial', atpUrutan: 2, deskripsi: 'Merancang penelitian sosial sederhana mengenai fenomena perubahan sosial' },
    ],
  },
  {
    id: 'cp-geo',
    subjectId: 'mapel-geo',
    fase: 'Fase F',
    alokasiWaktu: '180 JP / Tahun',
    capaianPembelajaran:
      'Peserta didik mampu mengkaji posisi strategis Indonesia, keanekaragaman hayati, mitigasi bencana, dan penginderaan jauh SIG.',
    daftarTP: [
      { id: 'tp-geo-1', kode: 'GEO.F.1', elemen: 'Pemahaman Konsep', atpUrutan: 1, deskripsi: 'Menganalisis potensi sumber daya alam dan mitigasi bencana berbasis wilayah' },
      { id: 'tp-geo-2', kode: 'GEO.F.2', elemen: 'Keterampilan Proses', atpUrutan: 2, deskripsi: 'Memanfaatkan peta tematik dan Sistem Informasi Geografis (SIG) dasar' },
    ],
  },
  {
    id: 'cp-sej-ljt',
    subjectId: 'mapel-sej-ljt',
    fase: 'Fase F',
    alokasiWaktu: '180 JP / Tahun',
    capaianPembelajaran:
      'Peserta didik mampu menganalisis sejarah peradaban dunia, geopolitik kontemporer, dan historiografi secara kritis.',
    daftarTP: [
      { id: 'tp-sejl-1', kode: 'SEJL.F.1', elemen: 'Pemahaman Konsep', atpUrutan: 1, deskripsi: 'Menganalisis keterkaitan peristiwa sejarah dunia dengan dinamika bangsa Indonesia' },
      { id: 'tp-sejl-2', kode: 'SEJL.F.2', elemen: 'Historiografi', atpUrutan: 2, deskripsi: 'Menyusun esai historis berdasarkan kritik sumber primer dan sekunder' },
    ],
  },
  {
    id: 'cp-paud-jd',
    subjectId: 'mapel-paud-jd',
    fase: 'Fase Fondasi',
    alokasiWaktu: 'Fase Fondasi',
    capaianPembelajaran:
      'Anak mengenali, mengekspresikan, dan mengelola emosi diri serta membangun hubungan sosial secara sehat, dan menggunakan fungsi gerak untuk merawat diri.',
    daftarTP: [
      { id: 'tp-pjd-1', kode: 'PAUD.JD.1', elemen: 'Jati Diri', atpUrutan: 1, deskripsi: 'Mengenal emosi diri, berani tampil percaya diri, dan mau berbagi dengan teman' },
      { id: 'tp-pjd-2', kode: 'PAUD.JD.2', elemen: 'Motorik & Kemandirian', atpUrutan: 2, deskripsi: 'Menunjukkan keterampilan motorik kasar/halus dan kemandirian merawat diri' },
    ],
  },
  {
    id: 'cp-paud-steam',
    subjectId: 'mapel-paud-steam',
    fase: 'Fase Fondasi',
    alokasiWaktu: 'Fase Fondasi',
    capaianPembelajaran:
      'Anak menunjukkan kemampuan awal literasi, mengenali hubungan sebab-akibat, pramatematika, seni, serta rasa ingin tahu melalui eksplorasi STEAM.',
    daftarTP: [
      { id: 'tp-pst-1', kode: 'PAUD.ST.1', elemen: 'Literasi Awal', atpUrutan: 1, deskripsi: 'Menyimak cerita bergambar dan mengungkapkan gagasan sederhana secara lisan' },
      { id: 'tp-pst-2', kode: 'PAUD.ST.2', elemen: 'Pramatematika & STEAM', atpUrutan: 2, deskripsi: 'Mengelompokkan benda berdasarkan warna/bentuk dan membilang benda konkret' },
    ],
  },
  {
    id: 'cp-smk-ddpk',
    subjectId: 'mapel-smk-ddpk',
    fase: 'Fase E',
    alokasiWaktu: '432 JP / Tahun',
    capaianPembelajaran:
      'Peserta didik memahami proses bisnis industri, perkembangan teknologi kejuruan, K3LH, dan dasar teknis program keahlian.',
    daftarTP: [
      { id: 'tp-ddpk-1', kode: 'DDPK.E.1', elemen: 'Proses Bisnis & K3LH', atpUrutan: 1, deskripsi: 'Menerapkan budaya kerja industri, K3LH, dan alur proses bisnis program keahlian' },
      { id: 'tp-ddpk-2', kode: 'DDPK.E.2', elemen: 'Dasar Teknis Kejuruan', atpUrutan: 2, deskripsi: 'Mengoperasikan perangkat dan praktik dasar kejuruan sesuai prosedur operasional standar' },
    ],
  },
];

function getDefaultFaseForJenjang(jenjang: Jenjang): string {
  switch (jenjang) {
    case 'PAUD':
      return 'Fase Fondasi';
    case 'SD':
      return 'Fase A / B / C';
    case 'SMP':
      return 'Fase D';
    case 'SMA':
      return 'Fase E / F';
    case 'SMK':
      return 'Fase E / F';
  }
}

export interface JenjangWorkspaceResult {
  schoolPatch: Partial<SchoolProfile>;
  users: UserAccount[];
  classes: ClassRoom[];
  students: Student[];
  masterCPTP: MasterCPTP[];
  plottings: TeacherPlotting[];
  ekskulPlottings: EkskulPembinaAssignment[];
  grades: StudentSubjectGrade[];
  waliRecords: StudentWaliRecord[];
  paudRecords: PaudNarasiRecord[];
  pklRecords: StudentPklRecord[];
  dailyAttendances: DailyAttendanceSheet[];
  adminUserId: string;
}

export const SAMPLE_DEMO_STUDENT_NAMES = new Set<string>(
  SAMPLE_STUDENT_POOL.map((s) => s.nama.toLowerCase())
);

export function buildJenjangWorkspaceData(params: {
  jenjang: Jenjang;
  namaSekolah: string;
  npsn: string;
  kotaKabupaten: string;
  namaAdmin: string;
  nipAdmin?: string;
  existingAdminUser?: UserAccount;
}): JenjangWorkspaceResult {
  const { jenjang } = params;
  const namaSekolah = params.namaSekolah.trim();
  const npsn = params.npsn.trim() || '00000000';
  const kota = params.kotaKabupaten.trim() || 'Indonesia';
  const slugSchool =
    namaSekolah
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '')
      .slice(0, 20) || 'sekolah';
  const cleanNpsn = npsn.replace(/[^a-zA-Z0-9]/g, '') || 'sekolah';
  const ts = Date.now().toString(36);

  const adminUser: UserAccount = params.existingAdminUser
    ? {
        ...params.existingAdminUser,
        jabatan: `Admin / Operator ${namaSekolah}`,
      }
    : {
        id: `usr-admin-${ts}`,
        username: `admin_${cleanNpsn}`,
        nama: params.namaAdmin.trim(),
        nip: params.nipAdmin?.trim() || '-',
        role: 'ADMIN',
        jabatan: `Admin / Operator ${namaSekolah}`,
      };

  // Sekolah baru dimulai 100% bersih (0 guru contoh, 0 rombel contoh, 0 siswa contoh)
  const users: UserAccount[] = [adminUser];
  const classes: ClassRoom[] = [];
  const students: Student[] = [];

  // Build Master CP/TP & ATP 100% sesuai jenjang aktif (PAUD/SD/SMP/SMA/SMK)
  const masterCPTP: MasterCPTP[] = buildDefaultMasterCPTPForJenjang(jenjang);

  const schoolPatch: Partial<SchoolProfile> = {
    jenjang,
    namaPemda: `PEMERINTAH DAERAH ${kota.toUpperCase()}`,
    dinasPendidikan:
      jenjang === 'SMA' || jenjang === 'SMK'
        ? 'DINAS PENDIDIKAN PROVINSI'
        : 'DINAS PENDIDIKAN',
    namaSekolah,
    npsn,
    alamat: `Jl. Pendidikan Utama, ${kota}`,
    kelurahan: '-',
    kecamatan: '-',
    kotaKabupaten: kota,
    provinsi: 'Indonesia',
    kodePos: '-',
    telepon: '-',
    website: `www.${slugSchool}.sch.id`,
    email: `admin@${slugSchool}.sch.id`,
    kepalaSekolah: `Kepala ${namaSekolah}`,
    nipKepalaSekolah: '-',
  };

  return {
    schoolPatch,
    users,
    classes,
    students,
    masterCPTP,
    plottings: [],
    ekskulPlottings: [],
    grades: [],
    waliRecords: [],
    paudRecords: [],
    pklRecords: [],
    dailyAttendances: [],
    adminUserId: adminUser.id,
  };
}

/**
 * Mengembalikan daftar Rombel kosong (0 rombel contoh) saat lisensi diaktifkan Super Admin (ACTIVE),
 * sehingga operator dapat langsung mengunggah file CSV/Excel Dapodik tanpa bentrok rombel contoh.
 */
export function buildCleanProductionClassesForJenjang(_jenjang: Jenjang): ClassRoom[] {
  return [];
}
