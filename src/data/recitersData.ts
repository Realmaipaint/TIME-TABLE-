import type { AyahTimestamp, ReciterInfo } from '../types';

export const RECITERS: ReciterInfo[] = [
  {
    id: 'mishary_alafasy',
    name: 'Mishary Rashid Alafasy',
    arabicName: 'مشاري بن راشد العفاسي',
    riwayah: "Hafs 'an Asim",
    style: 'Murattal · Exact Ayah Tracing',
    baseUrl: 'https://download.quranicaudio.com/qdc/mishari_al_afasy/murattal/',
    sourceAttribution: 'QuranicAudio / Quran.com QDC (Mishari Alafasy — Exact Ayah Timestamps)',
    availableSurahs: 114,
    isDefault: true,
    quranComId: 7,
    urlMode: 'unpadded',
    supportsExactTracing: true,
  },
  {
    id: 'abdulrahman_sudais',
    name: 'Abdul Rahman Al-Sudais',
    arabicName: 'عبد الرحمن السديس',
    riwayah: "Hafs 'an Asim",
    style: 'Murattal · Exact Ayah Tracing',
    baseUrl: 'https://download.quranicaudio.com/qdc/abdurrahmaan_as_sudais/murattal/',
    sourceAttribution: 'QuranicAudio / Quran.com QDC (Abdur-Rahman as-Sudais — Exact Ayah Timestamps)',
    availableSurahs: 114,
    quranComId: 3,
    urlMode: 'unpadded',
    supportsExactTracing: true,
  },
  {
    id: 'saud_shuraim',
    name: 'Saud Al-Shuraim',
    arabicName: 'سعود الشريم',
    riwayah: "Hafs 'an Asim",
    style: 'Murattal · Exact Ayah Tracing',
    baseUrl: 'https://download.quranicaudio.com/qdc/saud_ash-shuraym/murattal/',
    sourceAttribution: 'QuranicAudio / Quran.com QDC (Sa`ud ash-Shuraym — Exact Ayah Timestamps)',
    availableSurahs: 114,
    quranComId: 10,
    urlMode: 'padded3',
    supportsExactTracing: true,
  },
  {
    id: 'abdulbasit_murattal',
    name: 'Abdul Basit Abdus Samad',
    arabicName: 'عبد الباسط عبد الصمد',
    riwayah: "Hafs 'an Asim",
    style: 'Murattal · Exact Ayah Tracing',
    baseUrl: 'https://download.quranicaudio.com/qdc/abdul_baset/murattal/',
    sourceAttribution: 'QuranicAudio / Quran.com QDC (AbdulBaset Murattal — Exact Ayah Timestamps)',
    availableSurahs: 114,
    quranComId: 2,
    urlMode: 'unpadded',
    supportsExactTracing: true,
  },
  {
    id: 'mahmoud_husary',
    name: 'Mahmoud Khalil Al-Husary',
    arabicName: 'محمود خليل الحصري',
    riwayah: "Hafs 'an Asim",
    style: 'Murattal · Exact Ayah Tracing',
    baseUrl: 'https://download.quranicaudio.com/qdc/khalil_al_husary/murattal/',
    sourceAttribution: 'QuranicAudio / Quran.com QDC (Al-Husary — Exact Ayah Timestamps)',
    availableSurahs: 114,
    quranComId: 6,
    urlMode: 'unpadded',
    supportsExactTracing: true,
  },
  {
    id: 'minshawi_murattal',
    name: 'Mohamed Siddiq Al-Minshawi',
    arabicName: 'محمد صديق المنشاوي',
    riwayah: "Hafs 'an Asim",
    style: 'Murattal · Exact Ayah Tracing',
    baseUrl: 'https://download.quranicaudio.com/qdc/siddiq_minshawi/murattal/',
    sourceAttribution: 'QuranicAudio / Quran.com QDC (Al-Minshawi — Exact Ayah Timestamps)',
    availableSurahs: 114,
    quranComId: 9,
    urlMode: 'unpadded',
    supportsExactTracing: true,
  },
  {
    id: 'abubakr_shatri',
    name: 'Abu Bakr Al-Shatri',
    arabicName: 'أبو بكر الشاطري',
    riwayah: "Hafs 'an Asim",
    style: 'Murattal · Exact Ayah Tracing',
    baseUrl: 'https://download.quranicaudio.com/qdc/abu_bakr_shatri/murattal/',
    sourceAttribution: 'QuranicAudio / Quran.com QDC (Abu Bakr al-Shatri — Exact Ayah Timestamps)',
    availableSurahs: 114,
    quranComId: 4,
    urlMode: 'unpadded',
    supportsExactTracing: true,
  },
  {
    id: 'yasser_dosari',
    name: 'Yasser Ad-Dosari',
    arabicName: 'ياسر الدوسري',
    riwayah: "Hafs 'an Asim",
    style: 'Murattal · Exact Ayah Tracing',
    baseUrl: 'https://download.quranicaudio.com/quran/yasser_ad-dussary/',
    sourceAttribution: 'QuranicAudio / Quran.com QDC (Yasser Ad-Dosari — Exact Ayah Timestamps)',
    availableSurahs: 114,
    quranComId: 97,
    urlMode: 'padded3',
    supportsExactTracing: true,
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
    urlMode: 'padded3',
    supportsExactTracing: false,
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
    urlMode: 'padded3',
    supportsExactTracing: false,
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
    urlMode: 'padded3',
    supportsExactTracing: false,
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
    urlMode: 'padded3',
    supportsExactTracing: false,
  },
];

export const RIWAYAH_INFO = {
  activeRiwayah: "Hafs 'an Asim",
  arabicTitle: 'حفص عن عاصم',
  textSource: 'Tanzil Uthmani Script via AlQuran Cloud (quran-uthmani)',
  explanation: [
    "A Qari (Reciter) is an individual reciter's voice and melodic style (such as Mishary Alafasy or Abdul Basit), whereas a Qira'at or Riwayah (such as Hafs 'an Asim, Warsh 'an Nafi', or Qalun 'an Nafi') is a canonical transmission of Qur'anic recitation rules, orthography, and pronunciation.",
    "All reciters in this library recite in the Riwayah of Hafs 'an Asim, matching the bundled verified Uthmani Arabic text (quran-uthmani). Reciters marked Exact Ayah Tracing provide live millisecond-synced verse highlighting across every ayah.",
  ],
};

export function getSurahAudioUrl(reciter: ReciterInfo, surahNumber: number): string {
  const filename =
    reciter.urlMode === 'unpadded' ? String(surahNumber) : String(surahNumber).padStart(3, '0');
  return `${reciter.baseUrl}${filename}.mp3`;
}

export async function fetchSurahAudioMetaAndTimestamps(
  reciter: ReciterInfo,
  surahNumber: number,
  signal?: AbortSignal
): Promise<{ audioUrl: string; timestamps: AyahTimestamp[] }> {
  const fallbackUrl = getSurahAudioUrl(reciter, surahNumber);
  if (!reciter.quranComId || !navigator.onLine) {
    return { audioUrl: fallbackUrl, timestamps: [] };
  }

  try {
    const res = await fetch(
      `https://api.quran.com/api/v4/chapter_recitations/${reciter.quranComId}/${surahNumber}?segments=true`,
      { signal }
    );
    if (!res.ok) {
      return { audioUrl: fallbackUrl, timestamps: [] };
    }
    const json = (await res.json()) as {
      audio_file?: {
        audio_url?: string;
        timestamps?: {
          verse_key?: string;
          timestamp_from?: number;
          timestamp_to?: number;
        }[];
      };
    };
    const audioUrl = json.audio_file?.audio_url || fallbackUrl;
    const rawTs = json.audio_file?.timestamps || [];
    const timestamps: AyahTimestamp[] = [];
    for (const item of rawTs) {
      const ayahStr = item.verse_key?.split(':')[1];
      const ayahNumber = Number(ayahStr);
      if (
        Number.isFinite(ayahNumber) &&
        ayahNumber > 0 &&
        typeof item.timestamp_from === 'number' &&
        typeof item.timestamp_to === 'number'
      ) {
        timestamps.push({
          ayahNumber,
          timestampFromMs: item.timestamp_from,
          timestampToMs: item.timestamp_to,
        });
      }
    }
    timestamps.sort((a, b) => a.ayahNumber - b.ayahNumber);
    return { audioUrl, timestamps };
  } catch {
    return { audioUrl: fallbackUrl, timestamps: [] };
  }
}
