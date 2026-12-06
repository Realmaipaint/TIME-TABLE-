import type { AyahTimestamp, ReciterInfo } from '../types';

export const RECITERS: ReciterInfo[] = [
  {
    id: 'mishary_alafasy',
    name: 'Mishary Rashid Alafasy',
    arabicName: 'مشاري بن راشد العفاسي',
    riwayah: "Hafs 'an Asim",
    style: 'Murattal · Continuous Exact Tracing',
    baseUrl: 'https://download.quranicaudio.com/qdc/mishari_al_afasy/murattal/',
    sourceAttribution: 'QuranicAudio / Quran.com (Mishari Alafasy — Exact Ayah Tracing)',
    availableSurahs: 114,
    isDefault: true,
    quranComId: 7,
    urlMode: 'unpadded',
    supportsExactTracing: true,
    everyAyahFolder: 'Alafasy_128kbps',
  },
  {
    id: 'abdulrahman_sudais',
    name: 'Abdul Rahman Al-Sudais',
    arabicName: 'عبد الرحمن السديس',
    riwayah: "Hafs 'an Asim",
    style: 'Murattal · Continuous Exact Tracing',
    baseUrl: 'https://download.quranicaudio.com/qdc/abdurrahmaan_as_sudais/murattal/',
    sourceAttribution: 'QuranicAudio / Quran.com (Abdur-Rahman as-Sudais — Exact Ayah Tracing)',
    availableSurahs: 114,
    quranComId: 3,
    urlMode: 'unpadded',
    supportsExactTracing: true,
    everyAyahFolder: 'Abdurrahmaan_As-Sudais_192kbps',
  },
  {
    id: 'saud_shuraim',
    name: 'Saud Al-Shuraim',
    arabicName: 'سعود الشريم',
    riwayah: "Hafs 'an Asim",
    style: 'Murattal · Continuous Exact Tracing',
    baseUrl: 'https://download.quranicaudio.com/qdc/saud_ash-shuraym/murattal/',
    sourceAttribution: 'QuranicAudio / Quran.com (Sa`ud ash-Shuraym — Exact Ayah Tracing)',
    availableSurahs: 114,
    quranComId: 10,
    urlMode: 'padded3',
    supportsExactTracing: true,
    everyAyahFolder: 'Saood_ash-Shuraym_128kbps',
  },
  {
    id: 'abdulbasit_murattal',
    name: 'Abdul Basit Abdus Samad',
    arabicName: 'عبد الباسط عبد الصمد',
    riwayah: "Hafs 'an Asim",
    style: 'Murattal · Continuous Exact Tracing',
    baseUrl: 'https://download.quranicaudio.com/qdc/abdul_baset/murattal/',
    sourceAttribution: 'QuranicAudio / Quran.com (AbdulBaset Murattal — Exact Ayah Tracing)',
    availableSurahs: 114,
    quranComId: 2,
    urlMode: 'unpadded',
    supportsExactTracing: true,
    everyAyahFolder: 'Abdul_Basit_Murattal_192kbps',
  },
  {
    id: 'mahmoud_husary',
    name: 'Mahmoud Khalil Al-Husary',
    arabicName: 'محمود خليل الحصري',
    riwayah: "Hafs 'an Asim",
    style: 'Murattal · Continuous Exact Tracing',
    baseUrl: 'https://download.quranicaudio.com/qdc/khalil_al_husary/murattal/',
    sourceAttribution: 'QuranicAudio / Quran.com (Al-Husary — Exact Ayah Tracing)',
    availableSurahs: 114,
    quranComId: 6,
    urlMode: 'unpadded',
    supportsExactTracing: true,
    everyAyahFolder: 'Husary_128kbps',
  },
  {
    id: 'minshawi_murattal',
    name: 'Mohamed Siddiq Al-Minshawi',
    arabicName: 'محمد صديق المنشاوي',
    riwayah: "Hafs 'an Asim",
    style: 'Murattal · Continuous Exact Tracing',
    baseUrl: 'https://download.quranicaudio.com/qdc/siddiq_minshawi/murattal/',
    sourceAttribution: 'QuranicAudio / Quran.com (Al-Minshawi — Exact Ayah Tracing)',
    availableSurahs: 114,
    quranComId: 9,
    urlMode: 'unpadded',
    supportsExactTracing: true,
    everyAyahFolder: 'Minshawy_Murattal_128kbps',
  },
  {
    id: 'abubakr_shatri',
    name: 'Abu Bakr Al-Shatri',
    arabicName: 'أبو بكر الشاطري',
    riwayah: "Hafs 'an Asim",
    style: 'Murattal · Continuous Exact Tracing',
    baseUrl: 'https://download.quranicaudio.com/qdc/abu_bakr_shatri/murattal/',
    sourceAttribution: 'QuranicAudio / Quran.com (Abu Bakr al-Shatri — Exact Ayah Tracing)',
    availableSurahs: 114,
    quranComId: 4,
    urlMode: 'unpadded',
    supportsExactTracing: true,
    everyAyahFolder: 'Abu_Bakr_Ash-Shaatree_128kbps',
  },
  {
    id: 'yasser_dosari',
    name: 'Yasser Ad-Dosari',
    arabicName: 'ياسر الدوسري',
    riwayah: "Hafs 'an Asim",
    style: 'Murattal · Continuous Exact Tracing',
    baseUrl: 'https://download.quranicaudio.com/qdc/yasser_ad-dussary/mp3/',
    sourceAttribution: 'QuranicAudio / Quran.com (Yasser Ad-Dosari — Exact Ayah Tracing)',
    availableSurahs: 114,
    quranComId: 174,
    urlMode: 'unpadded',
    supportsExactTracing: true,
    everyAyahFolder: 'Yasser_Ad-Dussary_128kbps',
  },
  {
    id: 'maher_muaiqly',
    name: 'Maher Al-Muaiqly',
    arabicName: 'ماهر المعيقلي',
    riwayah: "Hafs 'an Asim",
    style: 'Murattal · Continuous Exact Tracing',
    baseUrl: 'https://download.quranicaudio.com/quran/maher_almu3aiqly/year1440/',
    sourceAttribution: 'QuranicAudio / Quran.com (Maher al-Muaiqly — Exact Ayah Tracing)',
    availableSurahs: 114,
    quranComId: 159,
    urlMode: 'padded3',
    supportsExactTracing: true,
    everyAyahFolder: 'MaherAlMuaiqly128kbps',
  },
  {
    id: 'saad_ghamdi',
    name: 'Saad Al-Ghamdi',
    arabicName: 'سعد الغامدي',
    riwayah: "Hafs 'an Asim",
    style: 'Murattal · Continuous Exact Tracing',
    baseUrl: 'https://download.quranicaudio.com/quran/sa3d_al-ghaamidi/complete/',
    sourceAttribution: 'QuranicAudio / Quran.com (Saad al-Ghamdi — Exact Ayah Tracing)',
    availableSurahs: 114,
    quranComId: 13,
    urlMode: 'padded3',
    supportsExactTracing: true,
    everyAyahFolder: 'Ghamadi_40kbps',
  },
  {
    id: 'abdullah_basfar',
    name: 'Abdullah Basfar',
    arabicName: 'عبد الله بصفر',
    riwayah: "Hafs 'an Asim",
    style: 'Murattal · Continuous Exact Tracing',
    baseUrl: 'https://download.quranicaudio.com/quran/abdullaah_basfar/',
    sourceAttribution: 'QuranicAudio / Quran.com (Abdullah Basfar — Exact Ayah Tracing)',
    availableSurahs: 114,
    quranComId: 163,
    urlMode: 'padded3',
    supportsExactTracing: true,
    everyAyahFolder: 'Abdullah_Basfar_192kbps',
  },
  {
    id: 'ibrahim_akhdar',
    name: 'Ibrahim Al-Akhdar',
    arabicName: 'إبراهيم الأخضر',
    riwayah: "Hafs 'an Asim",
    style: 'Murattal · Continuous Exact Tracing',
    baseUrl: 'https://cdn.mp3quran.net/audio/ibrahim-akhdar/r1/',
    sourceAttribution: 'MP3Quran.net (Ibrahim Al Akhdar — Exact Ayah Tracing)',
    availableSurahs: 114,
    mp3QuranReadId: 1,
    urlMode: 'padded3',
    supportsExactTracing: true,
    everyAyahFolder: 'Ibrahim_Akhdar_32kbps',
  },
];

export const RIWAYAH_INFO = {
  activeRiwayah: "Hafs 'an Asim",
  arabicTitle: 'حفص عن عاصم',
  textSource: 'Tanzil Uthmani Script via AlQuran Cloud (quran-uthmani)',
  explanation: [
    "A Qari (Reciter) is an individual reciter's voice and melodic style (such as Mishary Alafasy or Abdul Basit), whereas a Qira'at or Riwayah (such as Hafs 'an Asim, Warsh 'an Nafi', or Qalun 'an Nafi') is a canonical transmission of Qur'anic recitation rules, orthography, and pronunciation.",
    "All 12 reciters in this library recite in Hafs 'an Asim, matching the bundled verified Uthmani Arabic text (quran-uthmani), with seamless continuous recitation and exact Ayah-by-Ayah live tracing.",
  ],
};

function normalizeAudioUrl(url: string): string {
  return url.replace(/([^:]\/)\/+/g, '$1');
}

export function getSurahAudioUrl(reciter: ReciterInfo, surahNumber: number): string {
  const filename =
    reciter.urlMode === 'unpadded' ? String(surahNumber) : String(surahNumber).padStart(3, '0');
  return `${reciter.baseUrl}${filename}.mp3`;
}

export function getAyahAudioUrl(
  reciter: ReciterInfo,
  surahNumber: number,
  ayahNumberInSurah: number
): string {
  const s = String(surahNumber).padStart(3, '0');
  const a = String(ayahNumberInSurah).padStart(3, '0');
  return `https://everyayah.com/data/${reciter.everyAyahFolder}/${s}${a}.mp3`;
}

export async function fetchSurahAudioMetaAndTimestamps(
  reciter: ReciterInfo,
  surahNumber: number,
  signal?: AbortSignal
): Promise<{ audioUrl: string; timestamps: AyahTimestamp[] }> {
  const fallbackUrl = getSurahAudioUrl(reciter, surahNumber);
  if (!navigator.onLine) {
    return { audioUrl: fallbackUrl, timestamps: [] };
  }

  // Reciters using MP3Quran ayat_timing API (e.g., Ibrahim Al-Akhdar)
  if (reciter.mp3QuranReadId) {
    try {
      const res = await fetch(
        `https://mp3quran.net/api/v3/ayat_timing?surah=${surahNumber}&read=${reciter.mp3QuranReadId}`,
        { signal }
      );
      if (!res.ok) {
        return { audioUrl: fallbackUrl, timestamps: [] };
      }
      const items = (await res.json()) as {
        ayah?: number;
        start_time?: number;
        end_time?: number;
      }[];
      const timestamps: AyahTimestamp[] = [];
      for (const item of items) {
        if (
          typeof item.ayah === 'number' &&
          item.ayah >= 0 &&
          typeof item.start_time === 'number' &&
          typeof item.end_time === 'number'
        ) {
          timestamps.push({
            ayahNumber: item.ayah,
            timestampFromMs: item.start_time,
            timestampToMs: item.end_time,
          });
        }
      }
      timestamps.sort((a, b) => a.ayahNumber - b.ayahNumber);
      return { audioUrl: fallbackUrl, timestamps };
    } catch {
      return { audioUrl: fallbackUrl, timestamps: [] };
    }
  }

  if (!reciter.quranComId) {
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
          segments?: [number, number?, number?][];
        }[];
      };
    };
    const audioUrl = normalizeAudioUrl(json.audio_file?.audio_url || fallbackUrl);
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
        // Use the actual earliest vocal word onset when earlier than timestamp_from
        const firstWordStart = item.segments?.[0]?.[1];
        const onsetMs =
          typeof firstWordStart === 'number' && Number.isFinite(firstWordStart)
            ? Math.min(item.timestamp_from, firstWordStart)
            : item.timestamp_from;
        timestamps.push({
          ayahNumber,
          timestampFromMs: onsetMs,
          timestampToMs: item.timestamp_to,
        });
      }
    }
    timestamps.sort((a, b) => a.ayahNumber - b.ayahNumber);

    // If the recording begins with an opening Basmalah lead-in before Ayah 1, label it Ayah 0
    if (
      surahNumber !== 1 &&
      surahNumber !== 9 &&
      timestamps.length > 0 &&
      timestamps[0].timestampFromMs >= 1500
    ) {
      timestamps.unshift({
        ayahNumber: 0,
        timestampFromMs: 0,
        timestampToMs: timestamps[0].timestampFromMs,
      });
    }

    return { audioUrl, timestamps };
  } catch {
    return { audioUrl: fallbackUrl, timestamps: [] };
  }
}
