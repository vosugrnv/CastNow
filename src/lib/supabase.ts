import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

let supabaseEnvWarningPrinted = false;
if (!supabaseUrl || !supabaseAnonKey) {
  if (typeof __DEV__ !== "undefined" && __DEV__ && !supabaseEnvWarningPrinted) {
    supabaseEnvWarningPrinted = true;
    console.warn(
      "[supabase] Chưa có EXPO_PUBLIC_SUPABASE_URL / EXPO_PUBLIC_SUPABASE_ANON_KEY — copy .env.example thành .env và điền giá trị (ứng dụng vẫn chạy offline; chỉ báo một lần mỗi phiên Metro).",
    );
  }
}

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase = createClient(supabaseUrl ?? "https://invalid.local", supabaseAnonKey ?? "invalid", {
  auth: {
    storage: AsyncStorage as any,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
  db: {
    schema: process.env.EXPO_PUBLIC_SUPABASE_SCHEMA ?? "public",
  },
});
