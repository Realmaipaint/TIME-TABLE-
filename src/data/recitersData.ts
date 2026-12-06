import type { ReciterInfo } from '../types';

export const RECITERS: ReciterInfo[] = [
  {
    id: 'mishary_alafasy',
    name: 'Mishary Rashid Alafasy',
    arabicName: 'مشاري بن راشد العفاسي',
    riwayah: "Hafs 'an Asim",
    style: 'Murattal',
    baseUrl: 'https://download.quranicaudio.com/quran/mishaari_raashid_al_3afaasee/',
    sourceAttribution: 'QuranicAudio.com (Mishari Alafasy — Publicly accessible Surah MP3 archive)',
    availableSurahs: 114,
    isDefault: true,
  },
  {
    id: 'abdulrahman_sudais',
    name: 'Abdul Rahman Al-Sudais',
    arabicName: 'عبد الرحمن السديس',
    riwayah: "Hafs 'an Asim",
    style: 'Murattal',
    baseUrl: 'https://download.quranicaudio.com/quran/abdurrahmaan_as-sudays/',
    sourceAttribution: 'QuranicAudio.com (Abdur-Rahman as-Sudais — Surah MP3 archive)',
    availableSurahs: 114,
  },
  {
    id: 'saud_shuraim',
    name: 'Saud Al-Shuraim',
    arabicName: 'سعود الشريم',
    riwayah: "Hafs 'an Asim",
    style: 'Murattal',
    baseUrl: 'https://download.quranicaudio.com/quran/sa3ood_al-shuraym/',
    sourceAttribution: 'QuranicAudio.com (Sa`ud ash-Shuraym — Surah MP3 archive)',
    availableSurahs: 114,
  },
  {
    id: 'maher_muaiqly',
    name: 'Maher Al-Muaiqly',
    arabicName: 'ماهر المعيقلي',
    riwayah: "Hafs 'an Asim",
    style: 'Murattal (256 kbps)',
    baseUrl: 'https://download.quranicaudio.com/quran/maher_256/',
    sourceAttribution: 'QuranicAudio.com (Maher al-Muaiqly — Surah MP3 archive)',
    availableSurahs: 114,
  },
  {
    id: 'abdulbasit_murattal',
    name: 'Abdul Basit Abdus Samad',
    arabicName: 'عبد الباسط عبد الصمد',
    riwayah: "Hafs 'an Asim",
    style: 'Murattal',
    baseUrl: 'https://download.quranicaudio.com/quran/abdul_basit_murattal/',
    sourceAttribution: 'QuranicAudio.com (AbdulBaset AbdulSamad Murattal — Surah MP3 archive)',
    availableSurahs: 114,
  },
  {
    id: 'saad_ghamdi',
    name: 'Saad Al-Ghamdi',
    arabicName: 'سعد الغامدي',
    riwayah: "Hafs 'an Asim",
    style: 'Murattal',
    baseUrl: 'https://download.quranicaudio.com/quran/sa3d_al-ghaamidi/complete/',
    sourceAttribution: 'QuranicAudio.com (Saad al-Ghamdi — Surah MP3 archive)',
    availableSurahs: 114,
  },
  {
    id: 'abdullah_basfar',
    name: 'Abdullah Basfar',
    arabicName: 'عبد الله بصفر',
    riwayah: "Hafs 'an Asim",
    style: 'Murattal',
    baseUrl: 'https://download.quranicaudio.com/quran/abdullaah_basfar/',
    sourceAttribution: 'QuranicAudio.com (Abdullah Basfar — Surah MP3 archive)',
    availableSurahs: 114,
  },
  {
    id: 'ibrahim_akhdar',
    name: 'Ibrahim Al-Akhdar',
    arabicName: 'إبراهيم الأخضر',
    riwayah: "Hafs 'an Asim",
    style: 'Murattal',
    baseUrl: 'https://download.quranicaudio.com/quran/ibrahim_al_akhdar/',
    sourceAttribution: 'QuranicAudio.com (Ibrahim Al Akhdar — Surah MP3 archive)',
    availableSurahs: 114,
  },
];

export const RIWAYAH_INFO = {
  activeRiwayah: "Hafs 'an Asim",
  arabicTitle: 'حفص عن عاصم',
  textSource: 'Tanzil Uthmani Script via AlQuran Cloud (quran-uthmani)',
  explanation: [
    "A Qari (Reciter) is an individual reciter's voice and melodic style (such as Mishary Alafasy or Abdul Basit), whereas a Qira'at or Riwayah (such as Hafs 'an Asim, Warsh 'an Nafi', or Qalun 'an Nafi') is a canonical transmission of Qur'anic recitation rules, orthography, and pronunciation.",
    "All eight reciters in this library recite in the Riwayah of Hafs 'an Asim, which matches the bundled verified Uthmani Arabic text (quran-uthmani). Other Riwayat are intentionally not labeled unless matching verified text and audio are both provided.",
  ],
};

export function getSurahAudioUrl(reciter: ReciterInfo, surahNumber: number): string {
  const padded = String(surahNumber).padStart(3, '0');
  return `${reciter.baseUrl}${padded}.mp3`;
}
