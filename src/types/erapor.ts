export type Jenjang = 'PAUD' | 'SD' | 'SMP' | 'SMA' | 'SMK';

export type UserRole = 'ADMIN' | 'GURU' | 'WALI_KELAS';

export type Semester = 'Ganjil' | 'Genap';

export type PredikatEkskul = 'Sangat Baik' | 'Baik' | 'Cukup' | 'Kurang';

export type NilaiP5 = 'MB' | 'SB' | 'BSH' | 'SAB';

export type KeputusanKenaikan =
  | 'Belum Ditetapkan'
  | 'Naik Kelas'
  | 'Tinggal Kelas'
  | 'Lulus'
  | 'Tidak Lulus';

export type SignatureMode = 'QR_DIGITAL' | 'MANUAL_BASAH';

export interface SchoolProfile {
  jenjang: Jenjang;
  namaPemda: string;
  dinasPendidikan: string;
  namaSekolah: string;
  npsn: string;
  alamat: string;
  kelurahan: string;
  kecamatan: string;
  kotaKabupaten: string;
  provinsi: string;
  kodePos: string;
  telepon: string;
  website: string;
  email: string;
  kepalaSekolah: string;
  nipKepalaSekolah: string;
  tahunAjaran: string;
  semester: Semester;
  tanggalRapor: string;
  logoKiri: string;
  logoKanan: string;
  signatureMode?: SignatureMode;
}

export interface UserAccount {
  id: string;
  username: string;
  email?: string;
  nama: string;
  nip: string;
  nuptk?: string;
  jenisPtk?: string;
  statusKepegawaian?: string;
  role: UserRole;
  jabatan: string;
  waliKelasId?: string;
  isWaliKelas?: boolean;
  isPembinaEkskul?: boolean;
  isKoordinatorKokurikuler?: boolean;
  pinHash?: string;
}

export interface SubjectItem {
  id: string;
  kode: string;
  nama: string;
  kelompok: 'Wajib' | 'Pilihan' | 'Peminatan' | 'Muatan Lokal' | 'Kejuruan';
  peminatanTag?: 'MIPA' | 'IPS' | 'Bahasa';
  faseTag?: 'Fase E' | 'Fase F';
  jenjang: Jenjang[];
  urutan: number;
}

export interface ClassRoom {
  id: string;
  nama: string;
  tingkat: string;
  fase: string;
  jenjang: Jenjang;
  waliKelasId: string;
  waliKelasNama: string;
  waliKelasNip: string;
  jurusan?: string;
  peminatan?: string;
  konsentrasiKeahlian?: string;
  kodeJurusan?: string;
  curriculumSubjectIds?: string[];
  isFinalSentToAdmin: boolean;
  finalSentAt?: string;
  isLockedByAdmin: boolean;
  lockedAt?: string;
}

export interface Student {
  id: string;
  nis: string;
  nisn: string;
  nama: string;
  jenisKelamin: 'L' | 'P';
  tempatLahir: string;
  tanggalLahir: string;
  agama: string;
  namaOrangTua: string;
  alamat: string;
  classId: string;
}

export interface TujuanPembelajaran {
  id: string;
  kode: string;
  deskripsi: string;
  atpUrutan: number;
  elemen: string;
  fase?: string;
  tingkats?: string[];
}

export interface MasterCPTP {
  id: string;
  subjectId: string;
  fase: string;
  capaianPembelajaran: string;
  alokasiWaktu: string;
  daftarTP: TujuanPembelajaran[];
  syncedFases?: string[];
  syncedTingkats?: string[];
  syncedClassIds?: string[];
}

export interface TeacherPlotting {
  id: string;
  teacherId: string;
  subjectId: string;
  classId: string;
}

export interface StudentSubjectGrade {
  id: string;
  studentId: string;
  subjectId: string;
  classId: string;
  tpScores: Record<string, number>;
  nilaiAkhir: number;
  deskripsiOtomatis: string;
  deskripsiCustom?: string;
  syncedToWali: boolean;
  syncedAt?: string;
  updatedAt: string;
}

export interface EkskulOption {
  id: string;
  kode?: string;
  nama: string;
  wajib: boolean;
}

export type EkskulPembinaScope = 'ALL_NON_PAUD' | 'TINGKAT' | 'CLASSES';

export interface EkskulPembinaAssignment {
  id: string;
  teacherId: string;
  ekskulId: string;
  scopeType: EkskulPembinaScope;
  tingkat?: string;
  classIds: string[];
  assignedAt: string;
}

export interface StudentEkskulRecord {
  ekskulId: string;
  namaEkskul: string;
  wajib: boolean;
  predikat: PredikatEkskul;
  keterangan: string;
  pembinaId?: string;
  pembinaNama?: string;
  syncedFromPembinaAt?: string;
}

export interface P5ProjectTemplate {
  id: string;
  tema: string;
  judul: string;
  deskripsi: string;
  dimensi: {
    id: string;
    dimensi: string;
    elemen: string;
    subElemen: string;
    targetCapaian: string;
  }[];
}

export interface StudentP5Assessment {
  projectId: string;
  nilaiDimensi: Record<string, NilaiP5>;
  catatanProses: string;
}

export type AttendanceStatus = 'H' | 'S' | 'I' | 'A';

export interface DailyAttendanceEntry {
  status: AttendanceStatus;
  catatan?: string;
}

export interface DailyAttendanceSheet {
  id: string;
  classId: string;
  tanggal: string; // YYYY-MM-DD
  entries: Record<string, DailyAttendanceEntry>;
  recordedBy?: string;
  updatedAt: string;
}

export type QrScanMode = 'CHECK_IN' | 'CHECK_OUT';

export type QrSessionStatus =
  | 'HADIR_PENUH'
  | 'TIDAK_CHECKOUT'
  | 'SAKIT'
  | 'IZIN'
  | 'ALPA'
  | 'BELUM_SCAN';

export interface QrStudentScanRecord {
  studentId: string;
  checkInTime?: string; // HH:MM:SS
  checkOutTime?: string; // HH:MM:SS
  durationMinutes?: number;
  manualStatus?: 'S' | 'I' | 'A';
  catatan?: string;
  updatedAt: string;
}

export interface QrAttendanceSession {
  id: string;
  classId: string;
  subjectId: string;
  tanggal: string; // YYYY-MM-DD
  guruId: string;
  guruNama: string;
  records: Record<string, QrStudentScanRecord>;
  finalizedToRapor?: boolean;
  updatedAt: string;
}

export interface StudentWaliRecord {
  studentId: string;
  classId: string;
  ekskul: StudentEkskulRecord[];
  p5: StudentP5Assessment[];
  sakit: number;
  izin: number;
  alpa: number;
  attendanceManualOverride?: boolean;
  catatanWali: string;
  keputusan: KeputusanKenaikan;
  tujuanTingkat?: string;
}

export interface PaudNarasiRecord {
  studentId: string;
  agamaBudiPekerti: string;
  jatiDiri: string;
  literasiSteam: string;
  projekP5Paud: string;
  beratBadanKg: number;
  tinggiBadanCm: number;
  lingkarKepalaCm: number;
  kondisiPenglihatan: string;
  kondisiPendengaran: string;
  kondisiGigi: string;
  sakit: number;
  izin: number;
  alpa: number;
  refleksiOrangTua: string;
  tanggalDiperbarui: string;
}

export interface PklPartner {
  id: string;
  namaMitra: string;
  bidangUsaha: string;
  lokasi: string;
  instrukturDefault: string;
  telepon?: string;
}

export interface PklAspectScores {
  softSkills: number;
  hardSkillsSpesifik: number;
  hardSkillsBaru: number;
  kemandirianWirausaha: number;
}

export interface StudentPklRecord {
  id: string;
  studentId: string;
  classId: string;
  partnerId?: string;
  namaMitra: string;
  lokasi: string;
  lamaBulan: number;
  instrukturIndustri: string;
  guruPembimbingId: string;
  guruPembimbingNama: string;
  aspekScores: PklAspectScores;
  nilaiAkhirPkl: number;
  deskripsiOtomatis: string;
  deskripsiCustom?: string;
  catatanInstruktur: string;
  sakitPkl: number;
  izinPkl: number;
  alpaPkl: number;
  updatedAt: string;
}

export interface SchoolSecurityConfig {
  schoolLockEnabled: boolean;
  hideDemoQuickSwitch: boolean;
  idleTimeoutMinutes: number; // 0 = nonaktif, default 30 menit
  adminPinHash?: string;
  guruPinHash?: string;
  waliPinHash?: string;
  updatedAt?: string;
}

export type SyncQueueItemType =
  | 'GURU_NILAI_MAPEL'
  | 'GURU_NILAI_EKSKUL'
  | 'GURU_QR_ABSENSI'
  | 'WALI_FINAL_KELAS'
  | 'WALI_ABSENSI_HARIAN';

export type SyncQueueStatus = 'PENDING' | 'SYNCED';

export interface SyncQueueItem {
  id: string;
  type: SyncQueueItemType;
  title: string;
  detail: string;
  classId?: string;
  subjectId?: string;
  ekskulId?: string;
  sessionId?: string;
  actorId: string;
  actorNama: string;
  actorRole: UserRole;
  queuedAt: string;
  syncedAt?: string;
  status: SyncQueueStatus;
  payloadCount: number;
  integritySha256?: string;
}

export type SyncPacketType = 'PAKET_GURU' | 'PAKET_WALI_KELAS' | 'PAKET_MASTER_SEKOLAH';

export interface SyncTransferLog {
  id: string;
  direction: 'AUTO_SYNC' | 'EXPORT_PACKET' | 'IMPORT_PACKET';
  packetType: string;
  summary: string;
  actorNama: string;
  timestamp: string;
  integritySha256: string;
  verified: boolean;
}

export interface ERaporState {
  school: SchoolProfile;
  users: UserAccount[];
  subjects: SubjectItem[];
  ekskulOptions: EkskulOption[];
  classes: ClassRoom[];
  students: Student[];
  masterCPTP: MasterCPTP[];
  plottings: TeacherPlotting[];
  ekskulPlottings: EkskulPembinaAssignment[];
  grades: StudentSubjectGrade[];
  waliRecords: StudentWaliRecord[];
  p5Projects: P5ProjectTemplate[];
  paudRecords: PaudNarasiRecord[];
  pklPartners: PklPartner[];
  pklRecords: StudentPklRecord[];
  dailyAttendances: DailyAttendanceSheet[];
  qrAttendanceSessions: QrAttendanceSession[];
  security?: SchoolSecurityConfig;
  syncQueue?: SyncQueueItem[];
  syncLogs?: SyncTransferLog[];
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'info' | 'warning' | 'error';
  title: string;
  description?: string;
}
