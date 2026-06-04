import AsyncStorage from "@react-native-async-storage/async-storage";

import { isSupabaseConfigured, supabase } from "./supabase";

const CACHE_KEY = "castnow_translate_vi_en_v1";
const CACHE_MAX = 400;

type CacheMap = Record<string, string>;

let memoryCache: CacheMap | null = null;

async function loadCache(): Promise<CacheMap> {
  if (memoryCache) return memoryCache;
  try {
    const raw = await AsyncStorage.getItem(CACHE_KEY);
    memoryCache = raw ? (JSON.parse(raw) as CacheMap) : {};
  } catch {
    memoryCache = {};
  }
  return memoryCache;
}

async function saveCache(map: CacheMap): Promise<void> {
  const keys = Object.keys(map);
  if (keys.length > CACHE_MAX) {
    const trimmed: CacheMap = {};
    for (const k of keys.slice(-CACHE_MAX)) trimmed[k] = map[k];
    memoryCache = trimmed;
  } else {
    memoryCache = map;
  }
  await AsyncStorage.setItem(CACHE_KEY, JSON.stringify(memoryCache)).catch(() => {});
}

function cacheKey(text: string): string {
  return text.trim().slice(0, 500);
}

/** Dịch một hoặc nhiều chuỗi VI → EN (cache + Edge Function). */
export async function translateViToEn(texts: string[]): Promise<string[]> {
  const unique = [...new Set(texts.map((t) => t.trim()).filter(Boolean))];
  if (unique.length === 0) return [];

  const cache = await loadCache();
  const out = new Map<string, string>();
  const pending: string[] = [];

  for (const t of unique) {
    const hit = cache[cacheKey(t)];
    if (hit) out.set(t, hit);
    else pending.push(t);
  }

  if (pending.length > 0 && isSupabaseConfigured) {
    try {
      const { data, error } = await supabase.functions.invoke<{ translations?: string[] }>(
        "translate-content",
        { body: { texts: pending, source: "vi", target: "en" } },
      );
      if (!error && Array.isArray(data?.translations)) {
        pending.forEach((src, i) => {
          const tr = data.translations?.[i]?.trim();
          if (tr) {
            out.set(src, tr);
            cache[cacheKey(src)] = tr;
          }
        });
        await saveCache(cache);
      }
    } catch {
      // fallback: giữ nguyên
    }
  }

  return texts.map((t) => {
    const key = t.trim();
    if (!key) return t;
    return out.get(key) ?? t;
  });
}

export type JobTranslationPayload = {
  serviceTitleEn?: string;
  addressLabelEn?: string;
  addressDetailEn?: string;
  noteEn?: string;
};

/** Ghi bản dịch EN lên Supabase (sau khi đăng tin). */
export async function persistJobTranslations(
  jobId: string,
  payload: JobTranslationPayload,
): Promise<void> {
  if (!isSupabaseConfigured) return;
  const { error } = await supabase.rpc("app_update_job_translations", {
    p_job_id: jobId,
    p_service_title_en: payload.serviceTitleEn ?? null,
    p_address_label_en: payload.addressLabelEn ?? null,
    p_address_detail_en: payload.addressDetailEn ?? null,
    p_note_en: payload.noteEn ?? null,
  });
  if (error) throw error;
}

/** Dịch và lưu bản EN cho tin vừa đăng (gọi nền, không chặn UI). */
export async function ensureJobEnglishTranslations(params: {
  jobId: string;
  serviceTitleEn: string;
  addressLabel: string;
  addressDetail: string;
  note: string;
}): Promise<JobTranslationPayload> {
  const [addressLabelEn, addressDetailEn, noteEn] = await translateViToEn([
    params.addressLabel,
    params.addressDetail,
    params.note,
  ]);

  const payload: JobTranslationPayload = {
    serviceTitleEn: params.serviceTitleEn,
    addressLabelEn,
    addressDetailEn,
    noteEn: noteEn || undefined,
  };

  await persistJobTranslations(params.jobId, payload);
  return payload;
}
