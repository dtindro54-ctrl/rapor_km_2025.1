// Katalog Resmi Master CP, Tujuan Pembelajaran (TP) & ATP per Jenjang Pendidikan
// Kurikulum Merdeka 2025.1 Kemendikdasmen — PAUD (Fase Fondasi), SD (Fase A/B/C),
// SMP (Fase D), SMA (Fase E/F), dan SMK (Fase E/F + Kejuruan).

import { ALL_SUBJECTS, INITIAL_MASTER_CPTP } from '../data/seeder';
import { Jenjang, MasterCPTP, SubjectItem, TujuanPembelajaran } from '../types/erapor';
import { getStandardAlokasiWaktu } from './cptpAutomation';

interface CuratedSubjectTemplate {
  fase: string;
  syncedFases: string[];
  syncedTingkats: string[];
  alokasiWaktu?: string;
  cp: string;
  tps: {
    kode: string;
    elemen: string;
    deskripsi: string;
    fase: string;
    tingkats: string[];
  }[];
}

const PAUD_CATALOG: Record<string, CuratedSubjectTemplate> = {
  'mapel-pabp': {
    fase: 'Fase Fondasi',
    syncedFases: ['Fase Fondasi'],
    syncedTingkats: ['A', 'B'],
    alokasiWaktu: '900 Menit / Minggu',
    cp: 'Anak percaya kepada Tuhan Yang Maha Esa, mulai mengenal dan mempraktikkan ajaran pokok sesuai dengan agama dan kepercayaannya, berpartisipasi aktif menjaga kebersihan, kesehatan, serta menghargai sesama dan alam.',
    tps: [
      {
        kode: 'PAUD.AG.1',
        elemen: 'Nilai Agama',
        deskripsi: 'Mengenal Tuhan Yang Maha Esa dan membiasakan berdoa sebelum dan sesudah kegiatan sehari-hari',
        fase: 'Fase Fondasi',
        tingkats: ['A', 'B'],
      },
      {
        kode: 'PAUD.AG.2',
        elemen: 'Budi Pekerti & Alam',
        deskripsi: 'Menunjukkan sikap sopan santun, menyayangi teman, serta menjaga kebersihan diri dan lingkungan',
        fase: 'Fase Fondasi',
        tingkats: ['A', 'B'],
      },
    ],
  },
  'mapel-paud-jd': {
    fase: 'Fase Fondasi',
    syncedFases: ['Fase Fondasi'],
    syncedTingkats: ['A', 'B'],
    alokasiWaktu: '900 Menit / Minggu',
    cp: 'Anak mengenali, mengekspresikan, dan mengelola emosi diri serta membangun hubungan sosial secara sehat, memiliki perilaku positif terhadap diri dan lingkungan, serta menggunakan fungsi gerak untuk merawat diri.',
    tps: [
      {
        kode: 'PAUD.JD.1',
        elemen: 'Jati Diri & Sosial Emosional',
        deskripsi: 'Mengenal emosi diri, berani tampil percaya diri, dan mampu bermain bersama serta berbagi dengan teman',
        fase: 'Fase Fondasi',
        tingkats: ['A', 'B'],
      },
      {
        kode: 'PAUD.JD.2',
        elemen: 'Motorik & Kemandirian',
        deskripsi: 'Menunjukkan keterampilan motorik kasar/halus serta kemandirian dalam merawat diri dan merapikan mainan',
        fase: 'Fase Fondasi',
        tingkats: ['A', 'B'],
      },
    ],
  },
  'mapel-paud-steam': {
    fase: 'Fase Fondasi',
    syncedFases: ['Fase Fondasi'],
    syncedTingkats: ['A', 'B'],
    alokasiWaktu: '900 Menit / Minggu',
    cp: 'Anak menunjukkan kemampuan awal literasi, mengenali dan memahami berbagai informasi, mengomunikasikan perasaan dan pikiran secara lisan/tulisan, serta menunjukkan rasa ingin tahu melalui observasi dan eksplorasi STEAM.',
    tps: [
      {
        kode: 'PAUD.ST.1',
        elemen: 'Literasi Awal',
        deskripsi: 'Menyimak cerita bergambar, mengenal huruf/simbol sederhana, dan menceritakan gagasan secara lisan',
        fase: 'Fase Fondasi',
        tingkats: ['A', 'B'],
      },
      {
        kode: 'PAUD.ST.2',
        elemen: 'Pramatematika & STEAM',
        deskripsi: 'Mengelompokkan benda berdasarkan warna/bentuk, membilang benda konkret, dan bereksplorasi karya seni sederhana',
        fase: 'Fase Fondasi',
        tingkats: ['A', 'B'],
      },
    ],
  },
};

const SD_CATALOG: Record<string, CuratedSubjectTemplate> = {
  'mapel-pabp': {
    fase: 'Fase A / B / C',
    syncedFases: ['Fase A', 'Fase B', 'Fase C'],
    syncedTingkats: ['1', '2', '3', '4', '5', '6'],
    cp: 'Peserta didik memahami ajaran dasar agama, membiasakan perilaku jujur, hormat kepada orang tua dan guru, melaksanakan ibadah harian dengan tertib, serta hidup rukun dalam keberagaman.',
    tps: [
      {
        kode: 'PABP.A.1',
        elemen: 'Akhlak & Ibadah Dasar',
        deskripsi: 'Membiasakan berdoa, berperilaku santun kepada orang tua/guru, dan mengenal dasar ibadah sesuai agamanya',
        fase: 'Fase A',
        tingkats: ['1', '2'],
      },
      {
        kode: 'PABP.B.1',
        elemen: 'Ibadah & Kejujuran',
        deskripsi: 'Mempraktikkan tata cara ibadah pokok secara tertib dan menunjukkan perilaku jujur serta peduli sesama',
        fase: 'Fase B',
        tingkats: ['3', '4'],
      },
      {
        kode: 'PABP.C.1',
        elemen: 'Toleransi & Akhlak Mulia',
        deskripsi: 'Meneladani kisah keteladanan serta mempraktikkan sikap toleransi dan tanggung jawab di lingkungan sekolah',
        fase: 'Fase C',
        tingkats: ['5', '6'],
      },
    ],
  },
  'mapel-pp': {
    fase: 'Fase A / B / C',
    syncedFases: ['Fase A', 'Fase B', 'Fase C'],
    syncedTingkats: ['1', '2', '3', '4', '5', '6'],
    cp: 'Peserta didik mengenal simbol dan sila-sila Pancasila, mematuhi aturan di rumah dan sekolah, menghargai keberagaman budaya, serta menerapkan musyawarah dan gotong royong dalam kehidupan sehari-hari.',
    tps: [
      {
        kode: 'PPKN.A.1',
        elemen: 'Pancasila & Aturan',
        deskripsi: 'Mengenal lambang dan bunyi sila-sila Pancasila serta mematuhi aturan sederhana di rumah dan sekolah',
        fase: 'Fase A',
        tingkats: ['1', '2'],
      },
      {
        kode: 'PPKN.B.1',
        elemen: 'Hak, Kewajiban & Kebinekaan',
        deskripsi: 'Mengidentifikasi hak dan kewajiban sebagai anggota keluarga/sekolah serta menghargai keragaman teman',
        fase: 'Fase B',
        tingkats: ['3', '4'],
      },
      {
        kode: 'PPKN.C.1',
        elemen: 'Musyawarah & Persatuan',
        deskripsi: 'Menerapkan nilai-nilai Pancasila melalui musyawarah mufakat dan gotong royong di lingkungan masyarakat',
        fase: 'Fase C',
        tingkats: ['5', '6'],
      },
    ],
  },
  'mapel-bind': {
    fase: 'Fase A / B / C',
    syncedFases: ['Fase A', 'Fase B', 'Fase C'],
    syncedTingkats: ['1', '2', '3', '4', '5', '6'],
    cp: 'Peserta didik mengembangkan kemampuan berbahasa untuk berkomunikasi dan bernalar melalui kegiatan menyimak, membaca permulaan hingga membaca pemahaman, berbicara santun, dan menulis teks sederhana.',
    tps: [
      {
        kode: 'BIND.A.1',
        elemen: 'Membaca & Menulis Permulaan',
        deskripsi: 'Membaca kata dan kalimat sederhana dengan lancar serta menuliskan pengalaman harian dengan huruf yang rapi',
        fase: 'Fase A',
        tingkats: ['1', '2'],
      },
      {
        kode: 'BIND.B.1',
        elemen: 'Memahami Bacaan & Paragraf',
        deskripsi: 'Menemukan ide pokok dari teks bacaan anak dan menyusun paragraf cerita menggunakan ejaan yang benar',
        fase: 'Fase B',
        tingkats: ['3', '4'],
      },
      {
        kode: 'BIND.C.1',
        elemen: 'Teks Informasi & Persuasi',
        deskripsi: 'Menganalisis informasi dari teks eksplanasi/laporan serta menyampaikan pendapat lisan dan tulisan secara runtut',
        fase: 'Fase C',
        tingkats: ['5', '6'],
      },
    ],
  },
  'mapel-mat': {
    fase: 'Fase A / B / C',
    syncedFases: ['Fase A', 'Fase B', 'Fase C'],
    syncedTingkats: ['1', '2', '3', '4', '5', '6'],
    cp: 'Peserta didik memahami bilangan cacah, pecahan, operasi hitung dasar, pengukuran panjang/berat/waktu, sifat bangun datar dan bangun ruang sederhana, serta pengolahan data tabel dan piktogram.',
    tps: [
      {
        kode: 'MAT.A.1',
        elemen: 'Bilangan Cacah',
        deskripsi: 'Membilang, membandingkan, dan melakukan penjumlahan serta pengurangan bilangan cacah sampai 100',
        fase: 'Fase A',
        tingkats: ['1', '2'],
      },
      {
        kode: 'MAT.B.1',
        elemen: 'Operasi Hitung & Pecahan',
        deskripsi: 'Menyelesaikan operasi perkalian, pembagian, pecahan senilai, serta keliling dan luas bangun datar sederhana',
        fase: 'Fase B',
        tingkats: ['3', '4'],
      },
      {
        kode: 'MAT.C.1',
        elemen: 'Desimal, Rasio & Bangun Ruang',
        deskripsi: 'Menyelesaikan masalah kontekstual melibatkan pecahan/desimal, rasio, volume bangun ruang, dan diagram data',
        fase: 'Fase C',
        tingkats: ['5', '6'],
      },
    ],
  },
  'mapel-ipas': {
    fase: 'Fase B / C',
    syncedFases: ['Fase B', 'Fase C'],
    syncedTingkats: ['3', '4', '5', '6'],
    cp: 'Peserta didik menganalisis hubungan antara bentuk serta fungsi bagian tubuh makhluk hidup, wujud zat, perubahan energi, keragaman budaya, bentang alam, serta aktivitas ekonomi masyarakat Indonesia.',
    tps: [
      {
        kode: 'IPAS.B.1',
        elemen: 'Pemahaman IPAS Dasar',
        deskripsi: 'Mengidentifikasi bagian tubuh tumbuhan/hewan, siklus hidup, wujud zat, dan gaya di lingkungan sekitar',
        fase: 'Fase B',
        tingkats: ['3', '4'],
      },
      {
        kode: 'IPAS.B.2',
        elemen: 'Sosial & Lingkungan Sekitar',
        deskripsi: 'Menjelaskan keragaman budaya daerah, bentang alam setempat, dan peran masyarakat dalam kegiatan ekonomi',
        fase: 'Fase B',
        tingkats: ['3', '4'],
      },
      {
        kode: 'IPAS.C.1',
        elemen: 'Sistem Organ & Ekosistem',
        deskripsi: 'Menganalisis sistem organ manusia, rantai makanan, energi terbarukan, dan tata surya melalui pengamatan ilmiah',
        fase: 'Fase C',
        tingkats: ['5', '6'],
      },
      {
        kode: 'IPAS.C.2',
        elemen: 'Sejarah & Kondisi Geografis',
        deskripsi: 'Menjelaskan letak geografis Indonesia, perjuangan kemerdekaan, dan pelestarian lingkungan berkelanjutan',
        fase: 'Fase C',
        tingkats: ['5', '6'],
      },
    ],
  },
  'mapel-bing': {
    fase: 'Fase A / B / C',
    syncedFases: ['Fase A', 'Fase B', 'Fase C'],
    syncedTingkats: ['1', '2', '3', '4', '5', '6'],
    cp: 'Peserta didik menggunakan bahasa Inggris sederhana untuk berinteraksi dalam situasi rutin kelas dan sehari-hari melalui kosakata dasar, instruksi lisan, dan teks bergambar pendek.',
    tps: [
      {
        kode: 'BING.A.1',
        elemen: 'Listening & Speaking Dasar',
        deskripsi: 'Merespons sapaan, perkenalan diri, warna, angka, dan benda di kelas dalam bahasa Inggris sederhana',
        fase: 'Fase A',
        tingkats: ['1', '2'],
      },
      {
        kode: 'BING.B.1',
        elemen: 'Interaksi Rutin Kelas',
        deskripsi: 'Mengungkapkan aktivitas harian, hobi, dan instruksi sederhana secara lisan maupun tertulis pendek',
        fase: 'Fase B',
        tingkats: ['3', '4'],
      },
      {
        kode: 'BING.C.1',
        elemen: 'Reading & Writing Pendek',
        deskripsi: 'Memahami bacaan pendek bergambar dan menulis deskripsi sederhana tentang keluarga, sekolah, dan cita-cita',
        fase: 'Fase C',
        tingkats: ['5', '6'],
      },
    ],
  },
  'mapel-kka': {
    fase: 'Fase C',
    syncedFases: ['Fase C'],
    syncedTingkats: ['5', '6'],
    cp: 'Peserta didik mengenal berpikir komputasional (dekomposisi, pola, algoritma sederhana), menyusun blok kode visual, serta memahami pemanfaatan teknologi dan kecerdasan artifisial secara aman dan bijak.',
    tps: [
      {
        kode: 'KKA.C.1',
        elemen: 'Berpikir Komputasional Dasar',
        deskripsi: 'Mengurai langkah-langkah pemecahan masalah sehari-hari menjadi urutan algoritma yang runtut',
        fase: 'Fase C',
        tingkats: ['5', '6'],
      },
      {
        kode: 'KKA.C.2',
        elemen: 'Pemrograman Visual & Keamanan Digital',
        deskripsi: 'Membuat animasi atau permainan edukatif sederhana berbasis blok kode serta menjaga etika keamanan digital',
        fase: 'Fase C',
        tingkats: ['5', '6'],
      },
    ],
  },
  'mapel-pjok': {
    fase: 'Fase A / B / C',
    syncedFases: ['Fase A', 'Fase B', 'Fase C'],
    syncedTingkats: ['1', '2', '3', '4', '5', '6'],
    cp: 'Peserta didik mempraktikkan pola gerak dasar lokomotor, non-lokomotor, dan manipulatif, permainan olahraga sederhana, kebugaran jasmani, serta pembiasaan pola hidup bersih dan sehat.',
    tps: [
      {
        kode: 'PJOK.A.1',
        elemen: 'Gerak Dasar',
        deskripsi: 'Mempraktikkan gerak berjalan, berlari, melompat, dan menjaga kebersihan tubuh sehari-hari',
        fase: 'Fase A',
        tingkats: ['1', '2'],
      },
      {
        kode: 'PJOK.B.1',
        elemen: 'Kombinasi Gerak & Permainan',
        deskripsi: 'Mempraktikkan variasi gerak dasar dalam permainan bola kecil/besar serta latihan kebugaran jasmani',
        fase: 'Fase B',
        tingkats: ['3', '4'],
      },
      {
        kode: 'PJOK.C.1',
        elemen: 'Kebugaran & Hidup Sehat',
        deskripsi: 'Menerapkan strategi permainan olahraga beregu secara sportif dan menjaga pola hidup sehat bergizi',
        fase: 'Fase C',
        tingkats: ['5', '6'],
      },
    ],
  },
  'mapel-seni': {
    fase: 'Fase A / B / C',
    syncedFases: ['Fase A', 'Fase B', 'Fase C'],
    syncedTingkats: ['1', '2', '3', '4', '5', '6'],
    cp: 'Peserta didik mengekspresikan imajinasi melalui karya seni rupa, musik, tari, atau teater sederhana serta mengapresiasi keindahan karya seni budaya di lingkungan sekitar.',
    tps: [
      {
        kode: 'SBD.A.1',
        elemen: 'Eksplorasi Seni Dasar',
        deskripsi: 'Menggambar bentuk sederhana, menyanyikan lagu anak dengan irama tepat, dan mengenal warna dasar',
        fase: 'Fase A',
        tingkats: ['1', '2'],
      },
      {
        kode: 'SBD.B.1',
        elemen: 'Berkarya Seni',
        deskripsi: 'Menciptakan karya seni dekoratif/kerajinan sederhana dan menampilkan gerak tari atau musik daerah',
        fase: 'Fase B',
        tingkats: ['3', '4'],
      },
      {
        kode: 'SBD.C.1',
        elemen: 'Apresiasi & Pameran Karya',
        deskripsi: 'Merancang karya seni rupa/prakarya kreatif bernilai guna dan mempresentasikannya dengan percaya diri',
        fase: 'Fase C',
        tingkats: ['5', '6'],
      },
    ],
  },
};

const SMA_SMK_COMMON_CATALOG: Record<string, CuratedSubjectTemplate> = {
  'mapel-pabp': {
    fase: 'Fase E / F',
    syncedFases: ['Fase E', 'Fase F'],
    syncedTingkats: ['X', 'XI', 'XII'],
    cp: 'Peserta didik menganalisis nilai-nilai keimanan, etika pergaulan remaja, moderasi beragama, serta menerapkan akhlak mulia dalam kehidupan bermasyarakat, berbangsa, dan era digital.',
    tps: [
      {
        kode: 'PABP.E.1',
        elemen: 'Keimanan & Etika Remaja',
        deskripsi: 'Menganalisis prinsip keimanan, kontrol diri, dan etika pergaulan yang bertanggung jawab di era digital',
        fase: 'Fase E',
        tingkats: ['X'],
      },
      {
        kode: 'PABP.F.1',
        elemen: 'Moderasi & Peradaban',
        deskripsi: 'Menerapkan nilai moderasi beragama, toleransi, dan kontribusi sosial dalam kehidupan bermasyarakat',
        fase: 'Fase F',
        tingkats: ['XI', 'XII'],
      },
    ],
  },
  'mapel-pp': {
    fase: 'Fase E / F',
    syncedFases: ['Fase E', 'Fase F'],
    syncedTingkats: ['X', 'XI', 'XII'],
    cp: 'Peserta didik mengkaji kedudukan Pancasila sebagai ideologi terbuka, sistem hukum dan konstitusi UUD NRI 1945, demokrasi, HAM, serta peran Indonesia dalam hubungan internasional.',
    tps: [
      {
        kode: 'PPKN.E.1',
        elemen: 'Pancasila & Konstitusi',
        deskripsi: 'Menganalisis cara pandang para pendiri bangsa, hak dan kewajiban warga negara, serta norma hukum nasional',
        fase: 'Fase E',
        tingkats: ['X'],
      },
      {
        kode: 'PPKN.F.1',
        elemen: 'Demokrasi & Wawasan Global',
        deskripsi: 'Mengevaluasi praktik demokrasi konstitusional, penegakan HAM, dan peran Indonesia dalam perdamaian dunia',
        fase: 'Fase F',
        tingkats: ['XI', 'XII'],
      },
    ],
  },
  'mapel-bind': {
    fase: 'Fase E / F',
    syncedFases: ['Fase E', 'Fase F'],
    syncedTingkats: ['X', 'XI', 'XII'],
    cp: 'Peserta didik mampu mengevaluasi dan mengkreasi berbagai teks akademik, argumentatif, laporan hasil observasi, karya ilmiah, serta sastra secara kritis dan estetis.',
    tps: [
      {
        kode: 'BIND.E.1',
        elemen: 'Teks Observasi, Anekdot & Negosiasi',
        deskripsi: 'Menganalisis struktur, kaidah kebahasaan, dan menulis teks laporan hasil observasi serta negosiasi secara kritis',
        fase: 'Fase E',
        tingkats: ['X'],
      },
      {
        kode: 'BIND.F.1',
        elemen: 'Karya Ilmiah & Argumentasi',
        deskripsi: 'Menyusun teks argumentasi, proposal, karya ilmiah, dan kritik sastra berbasis sumber yang valid dan etis',
        fase: 'Fase F',
        tingkats: ['XI', 'XII'],
      },
    ],
  },
  'mapel-mat': {
    fase: 'Fase E / F',
    syncedFases: ['Fase E', 'Fase F'],
    syncedTingkats: ['X', 'XI', 'XII'],
    cp: 'Peserta didik menggeneralisasi sifat eksponen, logaritma, barisan dan deret, trigonometri, komposisi fungsi, lingkaran, statistika inferensial, dan peluang untuk pemodelan masalah nyata.',
    tps: [
      {
        kode: 'MAT.E.1',
        elemen: 'Bilangan & Aljabar Fase E',
        deskripsi: 'Menyelesaikan masalah kontekstual menggunakan sifat eksponen, logaritma, barisan, dan deret aritmetika/geometri',
        fase: 'Fase E',
        tingkats: ['X'],
      },
      {
        kode: 'MAT.E.2',
        elemen: 'Trigonometri & Statistika Fase E',
        deskripsi: 'Menerapkan perbandingan trigonometri segitiga siku-siku serta menganalisis ukuran pemusatan dan penyebaran data',
        fase: 'Fase E',
        tingkats: ['X'],
      },
      {
        kode: 'MAT.F.1',
        elemen: 'Fungsi, Lingkaran & Transformasi',
        deskripsi: 'Menganalisis komposisi fungsi, fungsi invers, persamaan lingkaran, dan transformasi geometri pada pemecahan masalah',
        fase: 'Fase F',
        tingkats: ['XI', 'XII'],
      },
      {
        kode: 'MAT.F.2',
        elemen: 'Peluang & Statistika Bivariat',
        deskripsi: 'Memodelkan regresi linear sederhana serta menghitung peluang kejadian majemuk dan bersyarat secara tepat',
        fase: 'Fase F',
        tingkats: ['XI', 'XII'],
      },
    ],
  },
  'mapel-ipa': {
    fase: 'Fase E',
    syncedFases: ['Fase E'],
    syncedTingkats: ['X'],
    cp: 'Peserta didik menerapkan metode ilmiah terpadu (Fisika, Kimia, Biologi) dalam pengukuran, energi terbarukan, struktur atom dan kimia hijau, serta keanekaragaman hayati dan perubahan iklim.',
    tps: [
      {
        kode: 'IPA.E.1',
        elemen: 'Pengukuran & Energi Terbarukan',
        deskripsi: 'Menerapkan prinsip pengukuran, ketidakpastian, dan analisis solusi energi terbarukan ramah lingkungan',
        fase: 'Fase E',
        tingkats: ['X'],
      },
      {
        kode: 'IPA.E.2',
        elemen: 'Kimia Hijau & Keanekaragaman Hayati',
        deskripsi: 'Menganalisis prinsip kimia hijau, virus/ekosistem, dan upaya mitigasi perubahan iklim secara ilmiah',
        fase: 'Fase E',
        tingkats: ['X'],
      },
    ],
  },
  'mapel-ips': {
    fase: 'Fase E',
    syncedFases: ['Fase E'],
    syncedTingkats: ['X'],
    cp: 'Peserta didik memahami konsep dasar ilmu sejarah, sosiologi, geografi, dan ekonomi secara terpadu untuk menganalisis dinamika sosial, keruangan, dan literasi keuangan di Indonesia.',
    tps: [
      {
        kode: 'IPS.E.1',
        elemen: 'Sejarah & Sosiologi Fase E',
        deskripsi: 'Menganalisis konsep dasar sejarah, interaksi sosial, dan lembaga sosial dalam masyarakat Indonesia',
        fase: 'Fase E',
        tingkats: ['X'],
      },
      {
        kode: 'IPS.E.2',
        elemen: 'Geografi & Ekonomi Fase E',
        deskripsi: 'Mengevaluasi fenomena geosfer, kelangkaan sumber daya, serta pengelolaan literasi keuangan secara bijak',
        fase: 'Fase E',
        tingkats: ['X'],
      },
    ],
  },
  'mapel-ipas': {
    fase: 'Fase E',
    syncedFases: ['Fase E'],
    syncedTingkats: ['X'],
    cp: 'Peserta didik melaksanakan projek ilmiah lintas bidang alam dan sosial (energi, zat, bumi/antariksa, interaksi sosial, dan perilaku ekonomi) yang relevan dengan bidang keahlian SMK.',
    tps: [
      {
        kode: 'IPAS.E.1',
        elemen: 'Fenomena Alam & Energi',
        deskripsi: 'Menjelaskan keterkaitan zat, perubahan energi, dan kelestarian lingkungan melalui projek terapan kejuruan',
        fase: 'Fase E',
        tingkats: ['X'],
      },
      {
        kode: 'IPAS.E.2',
        elemen: 'Interaksi Sosial & Ekonomi',
        deskripsi: 'Menganalisis konektivitas ruang, dinamika sosial, dan perilaku ekonomi produktif berbasis projek',
        fase: 'Fase E',
        tingkats: ['X'],
      },
    ],
  },
  'mapel-bing': {
    fase: 'Fase E / F',
    syncedFases: ['Fase E', 'Fase F'],
    syncedTingkats: ['X', 'XI', 'XII'],
    cp: 'Peserta didik berkomunikasi secara efektif dalam bahasa Inggris lisan, tulisan, dan multimodal untuk teks deskriptif, eksposisi analitis, diskusi, serta konteks akademik dan dunia kerja.',
    tps: [
      {
        kode: 'BING.E.1',
        elemen: 'Multimodal & Expository Text',
        deskripsi: 'Memahami dan menyusun teks recount, narrative, dan procedure bahasa Inggris sesuai konteks kehidupan remaja',
        fase: 'Fase E',
        tingkats: ['X'],
      },
      {
        kode: 'BING.F.1',
        elemen: 'Analytical Exposition & Discussion',
        deskripsi: 'Mengevaluasi gagasan serta memproduksi teks analytical exposition dan discussion secara argumentatif dan koheren',
        fase: 'Fase F',
        tingkats: ['XI', 'XII'],
      },
    ],
  },
  'mapel-inf': {
    fase: 'Fase E / F',
    syncedFases: ['Fase E', 'Fase F'],
    syncedTingkats: ['X', 'XI', 'XII'],
    cp: 'Peserta didik menerapkan berpikir komputasional tingkat lanjut, struktur data, jaringan komputer, analisis data, algoritma pemrograman, dan dampak sosial informatika.',
    tps: [
      {
        kode: 'INF.E.1',
        elemen: 'Berpikir Komputasional & Jaringan',
        deskripsi: 'Menerapkan strategi algoritmik, pengelolaan data, serta pemahaman sistem komputer dan keamanan jaringan',
        fase: 'Fase E',
        tingkats: ['X'],
      },
      {
        kode: 'INF.F.1',
        elemen: 'Algoritma Pemrograman & Analisis Data',
        deskripsi: 'Merancang program modular berstruktur data serta mengolah dataset menjadi visualisasi dan wawasan terukur',
        fase: 'Fase F',
        tingkats: ['XI', 'XII'],
      },
    ],
  },
  'mapel-kka': {
    fase: 'Fase E / F',
    syncedFases: ['Fase E', 'Fase F'],
    syncedTingkats: ['X', 'XI', 'XII'],
    cp: 'Peserta didik merancang solusi berbasis pemrograman terstruktur, memahami prinsip kerja pembelajaran mesin dan kecerdasan artifisial generatif, serta menerapkan etika AI yang bertanggung jawab.',
    tps: [
      {
        kode: 'KKA.E.1',
        elemen: 'Pemrograman & Literasi AI',
        deskripsi: 'Menyusun algoritma terstruktur dalam bahasa pemrograman serta menjelaskan prinsip dasar dan etika kecerdasan artifisial',
        fase: 'Fase E',
        tingkats: ['X'],
      },
      {
        kode: 'KKA.F.1',
        elemen: 'Rekayasa Prompt & Projek AI',
        deskripsi: 'Mengevaluasi bias/akurasi sistem AI serta membangun prototipe aplikasi berbasis koding dan kecerdasan artifisial',
        fase: 'Fase F',
        tingkats: ['XI', 'XII'],
      },
    ],
  },
  'mapel-sej': {
    fase: 'Fase E / F',
    syncedFases: ['Fase E', 'Fase F'],
    syncedTingkats: ['X', 'XI', 'XII'],
    cp: 'Peserta didik memahami konsep ilmu sejarah, asal-usul peradaban Nusantara, pergerakan nasional, proklamasi kemerdekaan, hingga dinamika bangsa Indonesia kontemporer secara diakronis dan sinkronis.',
    tps: [
      {
        kode: 'SEJ.E.1',
        elemen: 'Pengantar Ilmu Sejarah & Nusantara',
        deskripsi: 'Menganalisis konsep diakronis-sinkronis serta perkembangan kerajaan Hindu-Buddha dan Islam di Nusantara',
        fase: 'Fase E',
        tingkats: ['X'],
      },
      {
        kode: 'SEJ.F.1',
        elemen: 'Pergerakan Nasional & Reformasi',
        deskripsi: 'Mengevaluasi perjuangan mempertahankan kemerdekaan hingga dinamika politik dan ekonomi Indonesia modern',
        fase: 'Fase F',
        tingkats: ['XI', 'XII'],
      },
    ],
  },
  'mapel-pjok': {
    fase: 'Fase E / F',
    syncedFases: ['Fase E', 'Fase F'],
    syncedTingkats: ['X', 'XI', 'XII'],
    cp: 'Peserta didik merancang dan mempraktikkan taktik permainan olahraga, program latihan kebugaran jasmani mandiri, serta menerapkan gaya hidup aktif dan pencegahan risiko kesehatan remaja.',
    tps: [
      {
        kode: 'PJOK.E.1',
        elemen: 'Keterampilan Gerak & Kebugaran',
        deskripsi: 'Mempraktikkan teknik permainan olahraga beregu/individu serta mengukur tingkat kebugaran jasmani secara mandiri',
        fase: 'Fase E',
        tingkats: ['X'],
      },
      {
        kode: 'PJOK.F.1',
        elemen: 'Strategi Olahraga & Gaya Hidup Aktif',
        deskripsi: 'Merancang program latihan kebugaran personal dan mengevaluasi strategi permainan secara sportif dan aman',
        fase: 'Fase F',
        tingkats: ['XI', 'XII'],
      },
    ],
  },
  'mapel-seni': {
    fase: 'Fase E / F',
    syncedFases: ['Fase E', 'Fase F'],
    syncedTingkats: ['X', 'XI', 'XII'],
    cp: 'Peserta didik mengeksplorasi gagasan kreatif, mencipta karya seni budaya/prakarya bernilai estetis dan ekonomis, serta merefleksikan dampak karya terhadap budaya dan lingkungan.',
    tps: [
      {
        kode: 'SBD.E.1',
        elemen: 'Eksplorasi & Kreasi Seni',
        deskripsi: 'Mengeksplorasi unsur dan prinsip seni budaya untuk menciptakan karya kreatif yang orisinal',
        fase: 'Fase E',
        tingkats: ['X'],
      },
      {
        kode: 'SBD.F.1',
        elemen: 'Apresiasi, Kurasi & Kewirausahaan Seni',
        deskripsi: 'Mengkurasi, memamerkan, dan mengevaluasi karya seni/prakarya yang berdampak bagi komunitas',
        fase: 'Fase F',
        tingkats: ['XI', 'XII'],
      },
    ],
  },
  // SMA Peminatan Fase F
  'mapel-mat-ljt': {
    fase: 'Fase F',
    syncedFases: ['Fase F'],
    syncedTingkats: ['XI', 'XII'],
    cp: 'Peserta didik menerapkan konsep bilangan kompleks, polinomial, matriks, vektor, kalkulus dasar (limit, turunan, integral), dan statistika inferensial dalam pemecahan masalah sains dan rekayasa.',
    tps: [
      {
        kode: 'MATL.F.1',
        elemen: 'Aljabar, Polinomial & Matriks',
        deskripsi: 'Menyelesaikan operasi polinomial, matriks, dan vektor pada ruang dua serta tiga dimensi',
        fase: 'Fase F',
        tingkats: ['XI', 'XII'],
      },
      {
        kode: 'MATL.F.2',
        elemen: 'Kalkulus & Optimasi',
        deskripsi: 'Menerapkan limit, turunan, dan integral fungsi untuk menyelesaikan masalah optimasi dan laju perubahan',
        fase: 'Fase F',
        tingkats: ['XI', 'XII'],
      },
    ],
  },
  'mapel-fis': {
    fase: 'Fase F',
    syncedFases: ['Fase F'],
    syncedTingkats: ['XI', 'XII'],
    cp: 'Peserta didik menganalisis kinematika, dinamika, fluida, termodinamika, gelombang, listrik-magnet, dan fisika modern melalui eksperimen serta pemodelan matematis.',
    tps: [
      {
        kode: 'FIS.F.1',
        elemen: 'Mekanika & Termodinamika',
        deskripsi: 'Menganalisis hukum Newton, usaha-energi, momentum, fluida, dan hukum termodinamika secara kuantitatif',
        fase: 'Fase F',
        tingkats: ['XI', 'XII'],
      },
      {
        kode: 'FIS.F.2',
        elemen: 'Listrik, Magnet & Fisika Modern',
        deskripsi: 'Merancang eksperimen rangkaian listrik, induksi elektromagnetik, gelombang, serta mengolah data ketidakpastian',
        fase: 'Fase F',
        tingkats: ['XI', 'XII'],
      },
    ],
  },
  'mapel-kim': {
    fase: 'Fase F',
    syncedFases: ['Fase F'],
    syncedTingkats: ['XI', 'XII'],
    cp: 'Peserta didik menjelaskan struktur atom, ikatan kimia, stoikiometri, termokimia, kesetimbangan, larutan asam-basa, elektrokimia, dan senyawa organik serta penerapannya.',
    tps: [
      {
        kode: 'KIM.F.1',
        elemen: 'Stoikiometri & Termokimia',
        deskripsi: 'Menganalisis struktur atom, ikatan kimia, stoikiometri reaksi, laju reaksi, dan kesetimbangan kimia',
        fase: 'Fase F',
        tingkats: ['XI', 'XII'],
      },
      {
        kode: 'KIM.F.2',
        elemen: 'Asam-Basa, Redoks & Senyawa Organik',
        deskripsi: 'Melakukan analisis titrasi asam-basa, sel elektrokimia, dan identifikasi gugus fungsi senyawa karbon',
        fase: 'Fase F',
        tingkats: ['XI', 'XII'],
      },
    ],
  },
  'mapel-bio': {
    fase: 'Fase F',
    syncedFases: ['Fase F'],
    syncedTingkats: ['XI', 'XII'],
    cp: 'Peserta didik menganalisis bioproses sel, sistem organ manusia, metabolisme, genetika, evolusi, dan bioteknologi modern untuk kesehatan serta kelestarian hayati.',
    tps: [
      {
        kode: 'BIO.F.1',
        elemen: 'Bioproses Sel & Fisiologi',
        deskripsi: 'Menganalisis struktur dan transpor membran sel, sistem organ manusia, serta proses metabolisme enzimatis',
        fase: 'Fase F',
        tingkats: ['XI', 'XII'],
      },
      {
        kode: 'BIO.F.2',
        elemen: 'Genetika & Bioteknologi',
        deskripsi: 'Menerapkan hukum pewarisan sifat genetik dan merancang percobaan bioteknologi ramah lingkungan',
        fase: 'Fase F',
        tingkats: ['XI', 'XII'],
      },
    ],
  },
  'mapel-eko': {
    fase: 'Fase F',
    syncedFases: ['Fase F'],
    syncedTingkats: ['XI', 'XII'],
    cp: 'Peserta didik memahami badan usaha, pendapatan nasional, ketenagakerjaan, kebijakan fiskal-moneter, perdagangan internasional, serta siklus akuntansi perusahaan jasa dan dagang.',
    tps: [
      {
        kode: 'EKO.F.1',
        elemen: 'Ekonomi Makro & Kebijakan',
        deskripsi: 'Menganalisis pendapatan nasional, inflasi, kebijakan moneter-fiskal, dan kerja sama ekonomi internasional',
        fase: 'Fase F',
        tingkats: ['XI', 'XII'],
      },
      {
        kode: 'EKO.F.2',
        elemen: 'Akuntansi Dasar',
        deskripsi: 'Menyusun persamaan dasar akuntansi, jurnal, buku besar, hingga laporan keuangan perusahaan jasa dan dagang',
        fase: 'Fase F',
        tingkats: ['XI', 'XII'],
      },
    ],
  },
  'mapel-sos': {
    fase: 'Fase F',
    syncedFases: ['Fase F'],
    syncedTingkats: ['XI', 'XII'],
    cp: 'Peserta didik menganalisis kelompok sosial, permasalahan sosial, konflik dan integrasi, perubahan sosial di era globalisasi, serta merancang pemberdayaan komunitas berbasis riset sosial.',
    tps: [
      {
        kode: 'SOS.F.1',
        elemen: 'Struktur & Perubahan Sosial',
        deskripsi: 'Menganalisis dinamika kelompok sosial, kesetaraan, konflik sosial, dan dampak globalisasi di masyarakat',
        fase: 'Fase F',
        tingkats: ['XI', 'XII'],
      },
      {
        kode: 'SOS.F.2',
        elemen: 'Penelitian & Pemberdayaan Komunitas',
        deskripsi: 'Merancang penelitian sosial dan gagasan pemberdayaan komunitas berbasis kearifan lokal',
        fase: 'Fase F',
        tingkats: ['XI', 'XII'],
      },
    ],
  },
  'mapel-geo': {
    fase: 'Fase F',
    syncedFases: ['Fase F'],
    syncedTingkats: ['XI', 'XII'],
    cp: 'Peserta didik mengkaji posisi strategis Indonesia, keanekaragaman hayati, dinamika kependudukan, mitigasi bencana, tata ruang wilayah, serta penginderaan jauh dan Sistem Informasi Geografis (SIG).',
    tps: [
      {
        kode: 'GEO.F.1',
        elemen: 'Sumber Daya & Mitigasi Bencana',
        deskripsi: 'Menganalisis potensi sumber daya alam, dinamika kependudukan, dan strategi mitigasi bencana berbasis wilayah',
        fase: 'Fase F',
        tingkats: ['XI', 'XII'],
      },
      {
        kode: 'GEO.F.2',
        elemen: 'SIG & Pengembangan Wilayah',
        deskripsi: 'Memanfaatkan peta tematik, citra penginderaan jauh, dan SIG untuk menganalisis tata ruang wilayah',
        fase: 'Fase F',
        tingkats: ['XI', 'XII'],
      },
    ],
  },
  'mapel-sej-ljt': {
    fase: 'Fase F',
    syncedFases: ['Fase F'],
    syncedTingkats: ['XI', 'XII'],
    cp: 'Peserta didik menganalisis sejarah peradaban dunia, geopolitik kontemporer, serta metodologi penelitian sejarah dan historiografi secara kritis.',
    tps: [
      {
        kode: 'SEJL.F.1',
        elemen: 'Sejarah Dunia & Geopolitik',
        deskripsi: 'Menganalisis keterkaitan peristiwa sejarah dunia dengan dinamika politik dan sosial bangsa Indonesia',
        fase: 'Fase F',
        tingkats: ['XI', 'XII'],
      },
      {
        kode: 'SEJL.F.2',
        elemen: 'Historiografi',
        deskripsi: 'Menyusun tulisan sejarah kritis berdasarkan verifikasi sumber primer dan sekunder',
        fase: 'Fase F',
        tingkats: ['XI', 'XII'],
      },
    ],
  },
  'mapel-bsi': {
    fase: 'Fase F',
    syncedFases: ['Fase F'],
    syncedTingkats: ['XI', 'XII'],
    cp: 'Peserta didik mengkaji linguistik Indonesia, ragam teks sastra klasik hingga kontemporer, serta memproduksi karya sastra dan telaah kebahasaan secara mendalam.',
    tps: [
      {
        kode: 'BSI.F.1',
        elemen: 'Kajian Linguistik & Wacana',
        deskripsi: 'Menganalisis struktur semantik, pragmatik, dan retorika wacana bahasa Indonesia secara ilmiah',
        fase: 'Fase F',
        tingkats: ['XI', 'XII'],
      },
      {
        kode: 'BSI.F.2',
        elemen: 'Apresiasi & Penciptaan Sastra',
        deskripsi: 'Menelaah karya sastra Indonesia lintas angkatan serta menulis prosa, puisi, atau naskah drama orisinal',
        fase: 'Fase F',
        tingkats: ['XI', 'XII'],
      },
    ],
  },
  'mapel-bing-ljt': {
    fase: 'Fase F',
    syncedFases: ['Fase F'],
    syncedTingkats: ['XI', 'XII'],
    cp: 'Peserta didik menggunakan bahasa Inggris tingkat lanjut untuk analisis teks akademik/sastra, presentasi argumentatif, dan penulisan esai kritis sesuai standar kemahiran B2.',
    tps: [
      {
        kode: 'BINGL.F.1',
        elemen: 'Critical Reading & Academic Discourse',
        deskripsi: 'Menganalisis argumen tersirat dan gaya bahasa dalam teks akademik maupun karya sastra berbahasa Inggris',
        fase: 'Fase F',
        tingkats: ['XI', 'XII'],
      },
      {
        kode: 'BINGL.F.2',
        elemen: 'Academic Writing & Debate',
        deskripsi: 'Menyusun esai argumentatif terstruktur dan mempresentasikan pandangan kritis secara fasih',
        fase: 'Fase F',
        tingkats: ['XI', 'XII'],
      },
    ],
  },
  'mapel-ant': {
    fase: 'Fase F',
    syncedFases: ['Fase F'],
    syncedTingkats: ['XI', 'XII'],
    cp: 'Peserta didik memahami etnografi, keragaman budaya dan religi, sistem kekerabatan, serta melakukan observasi antropologis terhadap fenomena multikulturalisme Indonesia.',
    tps: [
      {
        kode: 'ANT.F.1',
        elemen: 'Etnografi & Multikulturalisme',
        deskripsi: 'Menganalisis konsep kebudayaan, etnografi, dan relasi antarbudaya dalam masyarakat multikultural',
        fase: 'Fase F',
        tingkats: ['XI', 'XII'],
      },
      {
        kode: 'ANT.F.2',
        elemen: 'Observasi Antropologis',
        deskripsi: 'Melakukan pengamatan lapangan sederhana dan menyusun laporan etnografi tentang tradisi lokal',
        fase: 'Fase F',
        tingkats: ['XI', 'XII'],
      },
    ],
  },
  // SMK Kejuruan
  'mapel-smk-ddpk': {
    fase: 'Fase E',
    syncedFases: ['Fase E'],
    syncedTingkats: ['X'],
    cp: 'Peserta didik memahami proses bisnis industri, perkembangan teknologi kejuruan, K3LH, budaya kerja 5R, dan dasar teknis program keahlian secara profesional.',
    tps: [
      {
        kode: 'DDPK.E.1',
        elemen: 'Proses Bisnis & K3LH',
        deskripsi: 'Menerapkan budaya kerja industri, keselamatan kerja (K3LH), dan alur proses bisnis program keahlian',
        fase: 'Fase E',
        tingkats: ['X'],
      },
      {
        kode: 'DDPK.E.2',
        elemen: 'Dasar Teknis Kejuruan',
        deskripsi: 'Mengoperasikan peralatan dan praktik dasar program keahlian sesuai prosedur operasional standar industri',
        fase: 'Fase E',
        tingkats: ['X'],
      },
    ],
  },
  'mapel-smk-kk': {
    fase: 'Fase F',
    syncedFases: ['Fase F'],
    syncedTingkats: ['XI', 'XII', 'XIII'],
    cp: 'Peserta didik menguasai kompetensi teknis lanjutan konsentrasi keahlian, merancang produk/layanan standar industri, serta melaksanakan pengujian kualitas dan pemeliharaan sistem.',
    tps: [
      {
        kode: 'KK.F.1',
        elemen: 'Perancangan & Produksi Kejuruan',
        deskripsi: 'Merancang dan membangun produk atau layanan teknis konsentrasi keahlian sesuai spesifikasi industri',
        fase: 'Fase F',
        tingkats: ['XI', 'XII', 'XIII'],
      },
      {
        kode: 'KK.F.2',
        elemen: 'Pengujian & Standar Mutu Industri',
        deskripsi: 'Melaksanakan pengujian kualitas, troubleshooting, dan dokumentasi kerja sesuai standar kompetensi industri',
        fase: 'Fase F',
        tingkats: ['XI', 'XII', 'XIII'],
      },
    ],
  },
  'mapel-smk-pkk': {
    fase: 'Fase F',
    syncedFases: ['Fase F'],
    syncedTingkats: ['XI', 'XII'],
    cp: 'Peserta didik menerapkan jiwa kewirausahaan, menyusun rencana usaha, memproduksi purwarupa barang/jasa berbasis kompetensi keahlian, serta melakukan pemasaran dan evaluasi usaha.',
    tps: [
      {
        kode: 'PKK.F.1',
        elemen: 'Perencanaan & Purwarupa Produk',
        deskripsi: 'Menyusun proposal usaha, analisis biaya produksi, dan merancang purwarupa produk/jasa kreatif',
        fase: 'Fase F',
        tingkats: ['XI', 'XII'],
      },
      {
        kode: 'PKK.F.2',
        elemen: 'Pemasaran & Evaluasi Usaha',
        deskripsi: 'Melaksanakan strategi pemasaran digital, layanan pelanggan, dan penyusunan laporan keuangan usaha sederhana',
        fase: 'Fase F',
        tingkats: ['XI', 'XII'],
      },
    ],
  },
  'mapel-smk-pkl': {
    fase: 'Fase F',
    syncedFases: ['Fase F'],
    syncedTingkats: ['XII', 'XIII'],
    cp: 'Peserta didik menginternalisasi soft skills dunia kerja, menerapkan norma K3LH, mengaplikasikan kompetensi teknis di dunia kerja (DUDIKA), serta mengembangkan kesiapan kemandirian berwirausaha.',
    tps: [
      {
        kode: 'PKL.F.1',
        elemen: 'Soft Skills & Budaya Kerja DUDIKA',
        deskripsi: 'Menerapkan etika kerja, disiplin, komunikasi profesional, dan K3LH di lingkungan mitra industri',
        fase: 'Fase F',
        tingkats: ['XII', 'XIII'],
      },
      {
        kode: 'PKL.F.2',
        elemen: 'Kompetensi Teknis Dunia Kerja',
        deskripsi: 'Melaksanakan pekerjaan teknis sesuai standar operasional mitra industri dan menyusun laporan hasil PKL',
        fase: 'Fase F',
        tingkats: ['XII', 'XIII'],
      },
    ],
  },
};

function buildRecordFromTemplate(
  subj: SubjectItem,
  jenjang: Jenjang,
  tpl: CuratedSubjectTemplate
): MasterCPTP {
  const tingkatsForJenjang =
    jenjang === 'SMA'
      ? tpl.syncedTingkats.filter((t) => t !== 'XIII')
      : tpl.syncedTingkats;

  const daftarTP: TujuanPembelajaran[] = tpl.tps.map((tp, idx) => ({
    id: `tp-${jenjang.toLowerCase()}-${subj.id}-${idx + 1}`,
    kode: tp.kode,
    elemen: tp.elemen,
    atpUrutan: idx + 1,
    deskripsi: tp.deskripsi,
    fase: tp.fase,
    tingkats: jenjang === 'SMA' ? tp.tingkats.filter((t) => t !== 'XIII') : tp.tingkats,
  }));

  return {
    id: `cp-${jenjang.toLowerCase()}-${subj.id}`,
    subjectId: subj.id,
    fase: tpl.fase,
    alokasiWaktu: tpl.alokasiWaktu || getStandardAlokasiWaktu(jenjang, subj.id, subj.nama, false),
    capaianPembelajaran: tpl.cp,
    daftarTP,
    syncedFases: tpl.syncedFases,
    syncedTingkats: tingkatsForJenjang,
  };
}

/**
 * Membangun katalog Master CP, TP & ATP yang 100% sesuai dengan jenjang sekolah aktif
 * (PAUD Fase Fondasi, SD Fase A/B/C, SMP Fase D, SMA Fase E/F, SMK Fase E/F + Kejuruan)
 * agar materi antar jenjang tidak pernah saling tertukar saat registrasi maupun ganti jenjang.
 */
export function buildDefaultMasterCPTPForJenjang(jenjang: Jenjang): MasterCPTP[] {
  const jenjangSubjects = ALL_SUBJECTS.filter((s) => s.jenjang.includes(jenjang));
  const smpSeedMap = new Map(INITIAL_MASTER_CPTP.map((m) => [m.subjectId, m]));

  return jenjangSubjects.map((subj) => {
    // 1. PAUD — Fase Fondasi
    if (jenjang === 'PAUD') {
      const tpl = PAUD_CATALOG[subj.id];
      if (tpl) return buildRecordFromTemplate(subj, jenjang, tpl);
    }

    // 2. SD — Fase A (Kelas 1-2), Fase B (Kelas 3-4), Fase C (Kelas 5-6)
    if (jenjang === 'SD') {
      const tpl = SD_CATALOG[subj.id];
      if (tpl) return buildRecordFromTemplate(subj, jenjang, tpl);
      const isCOnly = subj.id === 'mapel-kka';
      const defaultTingkats = isCOnly ? ['5', '6'] : ['1', '2', '3', '4', '5', '6'];
      const defaultFases = isCOnly ? ['Fase C'] : ['Fase A', 'Fase B', 'Fase C'];
      return {
        id: `cp-sd-${subj.id}`,
        subjectId: subj.id,
        fase: isCOnly ? 'Fase C' : 'Fase A / B / C',
        alokasiWaktu: getStandardAlokasiWaktu('SD', subj.id, subj.nama, false),
        capaianPembelajaran: `Peserta didik mampu memahami konsep dasar dan menerapkan keterampilan ${subj.nama} jenjang SD sesuai Kurikulum Merdeka 2025.1.`,
        daftarTP: [
          {
            id: `tp-sd-${subj.id}-1`,
            kode: `${subj.kode}.A.1`,
            elemen: 'Pemahaman Dasar',
            atpUrutan: 1,
            deskripsi: `Mengenal konsep dasar ${subj.nama} melalui kegiatan konkret sehari-hari`,
            fase: 'Fase A',
            tingkats: ['1', '2'],
          },
          {
            id: `tp-sd-${subj.id}-2`,
            kode: `${subj.kode}.B.1`,
            elemen: 'Penerapan',
            atpUrutan: 2,
            deskripsi: `Menerapkan keterampilan ${subj.nama} secara mandiri di lingkungan sekolah dan keluarga`,
            fase: 'Fase B',
            tingkats: ['3', '4'],
          },
          {
            id: `tp-sd-${subj.id}-3`,
            kode: `${subj.kode}.C.1`,
            elemen: 'Pengembangan & Karya',
            atpUrutan: 3,
            deskripsi: `Menyajikan hasil proyek sederhana ${subj.nama} dengan runtut dan percaya diri`,
            fase: 'Fase C',
            tingkats: ['5', '6'],
          },
        ],
        syncedFases: defaultFases,
        syncedTingkats: defaultTingkats,
      };
    }

    // 3. SMP — Fase D (Kelas VII, VIII, IX)
    if (jenjang === 'SMP') {
      const seedRec = smpSeedMap.get(subj.id);
      if (seedRec) {
        return {
          ...seedRec,
          fase: 'Fase D',
          alokasiWaktu: seedRec.alokasiWaktu || getStandardAlokasiWaktu('SMP', subj.id, subj.nama, false),
          daftarTP: seedRec.daftarTP.map((tp) => ({
            ...tp,
            fase: 'Fase D',
            tingkats: ['VII', 'VIII', 'IX'],
          })),
          syncedFases: ['Fase D'],
          syncedTingkats: ['VII', 'VIII', 'IX'],
        };
      }
      return {
        id: `cp-smp-${subj.id}`,
        subjectId: subj.id,
        fase: 'Fase D',
        alokasiWaktu: getStandardAlokasiWaktu('SMP', subj.id, subj.nama, false),
        capaianPembelajaran: `Peserta didik mampu memahami, menganalisis, dan menerapkan kompetensi mata pelajaran ${subj.nama} Fase D (Kelas VII–IX SMP) sesuai Kurikulum Merdeka 2025.1.`,
        daftarTP: [
          {
            id: `tp-smp-${subj.id}-1`,
            kode: `${subj.kode}.D.1`,
            elemen: 'Pemahaman Konsep',
            atpUrutan: 1,
            deskripsi: `Memahami dan menganalisis konsep utama mata pelajaran ${subj.nama} pada Fase D`,
            fase: 'Fase D',
            tingkats: ['VII', 'VIII', 'IX'],
          },
          {
            id: `tp-smp-${subj.id}-2`,
            kode: `${subj.kode}.D.2`,
            elemen: 'Penerapan & Keterampilan',
            atpUrutan: 2,
            deskripsi: `Menerapkan keterampilan ${subj.nama} dalam proyek kontekstual secara kolaboratif`,
            fase: 'Fase D',
            tingkats: ['VII', 'VIII', 'IX'],
          },
        ],
        syncedFases: ['Fase D'],
        syncedTingkats: ['VII', 'VIII', 'IX'],
      };
    }

    // 4. SMA & SMK — Fase E (Kelas X) & Fase F (Kelas XI & XII / XIII)
    const tpl = SMA_SMK_COMMON_CATALOG[subj.id];
    if (tpl) return buildRecordFromTemplate(subj, jenjang, tpl);

    const isFaseFOnly = subj.faseTag === 'Fase F';
    const isFaseEOnly = subj.faseTag === 'Fase E';
    const fallbackFases = isFaseFOnly ? ['Fase F'] : isFaseEOnly ? ['Fase E'] : ['Fase E', 'Fase F'];
    const fallbackTingkats = isFaseFOnly
      ? ['XI', 'XII']
      : isFaseEOnly
      ? ['X']
      : ['X', 'XI', 'XII'];

    return {
      id: `cp-${jenjang.toLowerCase()}-${subj.id}`,
      subjectId: subj.id,
      fase: isFaseFOnly ? 'Fase F' : isFaseEOnly ? 'Fase E' : 'Fase E / F',
      alokasiWaktu: getStandardAlokasiWaktu(jenjang, subj.id, subj.nama, false),
      capaianPembelajaran: `Peserta didik mampu menganalisis dan menerapkan kompetensi ${subj.nama} jenjang ${jenjang} (${fallbackFases.join(' & ')}) sesuai Kurikulum Merdeka 2025.1.`,
      daftarTP: isFaseFOnly
        ? [
            {
              id: `tp-${jenjang.toLowerCase()}-${subj.id}-1`,
              kode: `${subj.kode}.F.1`,
              elemen: 'Pemahaman Konsep',
              atpUrutan: 1,
              deskripsi: `Menganalisis konsep lanjutan ${subj.nama} pada Fase F secara sistematis`,
              fase: 'Fase F',
              tingkats: ['XI', 'XII'],
            },
            {
              id: `tp-${jenjang.toLowerCase()}-${subj.id}-2`,
              kode: `${subj.kode}.F.2`,
              elemen: 'Penerapan & Proyek',
              atpUrutan: 2,
              deskripsi: `Menyajikan hasil proyek dan evaluasi terapan ${subj.nama} secara kritis`,
              fase: 'Fase F',
              tingkats: ['XI', 'XII'],
            },
          ]
        : isFaseEOnly
        ? [
            {
              id: `tp-${jenjang.toLowerCase()}-${subj.id}-1`,
              kode: `${subj.kode}.E.1`,
              elemen: 'Pemahaman Dasar Fase E',
              atpUrutan: 1,
              deskripsi: `Memahami prinsip inti dan penerapan dasar ${subj.nama} pada Fase E (Kelas X)`,
              fase: 'Fase E',
              tingkats: ['X'],
            },
          ]
        : [
            {
              id: `tp-${jenjang.toLowerCase()}-${subj.id}-1`,
              kode: `${subj.kode}.E.1`,
              elemen: 'Pemahaman Konsep Fase E',
              atpUrutan: 1,
              deskripsi: `Memahami konsep utama dan konteks budaya/lokal pada mata pelajaran ${subj.nama} (Kelas X)`,
              fase: 'Fase E',
              tingkats: ['X'],
            },
            {
              id: `tp-${jenjang.toLowerCase()}-${subj.id}-2`,
              kode: `${subj.kode}.F.1`,
              elemen: 'Pengembangan & Apresiasi Fase F',
              atpUrutan: 2,
              deskripsi: `Mengembangkan karya dan penerapan lanjutan ${subj.nama} secara kreatif (Kelas XI–XII)`,
              fase: 'Fase F',
              tingkats: ['XI', 'XII'],
            },
          ],
      syncedFases: fallbackFases,
      syncedTingkats: fallbackTingkats,
    };
  });
}
