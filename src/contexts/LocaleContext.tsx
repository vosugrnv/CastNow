import AsyncStorage from "@react-native-async-storage/async-storage";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

import { translate } from "../i18n/translate";
import type { AppLocale, TranslationValues } from "../i18n/types";
import { DEFAULT_LOCALE, LOCALE_STORAGE_KEY } from "../i18n/types";

type LocaleContextValue = {
  locale: AppLocale;
  hasChosenLocale: boolean;
  isReady: boolean;
  setLocale: (next: AppLocale) => Promise<void>;
  t: (key: string, values?: TranslationValues) => string;
};

const LocaleContext = createContext<LocaleContextValue | undefined>(undefined);

function parseStoredLocale(raw: string | null): AppLocale | null {
  if (raw === "vi" || raw === "en") return raw;
  return null;
}

export function LocaleProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<AppLocale>(DEFAULT_LOCALE);
  const [hasChosenLocale, setHasChosenLocale] = useState(false);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    let mounted = true;
    AsyncStorage.getItem(LOCALE_STORAGE_KEY)
      .then((raw) => {
        if (!mounted) return;
        const stored = parseStoredLocale(raw);
        if (stored) {
          setLocaleState(stored);
          setHasChosenLocale(true);
        }
      })
      .finally(() => {
        if (mounted) setIsReady(true);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const setLocale = useCallback(async (next: AppLocale) => {
    setLocaleState(next);
    setHasChosenLocale(true);
    await AsyncStorage.setItem(LOCALE_STORAGE_KEY, next).catch(() => {});
  }, []);

  const t = useCallback(
    (key: string, values?: TranslationValues) => translate(locale, key, values),
    [locale],
  );

  const value = useMemo(
    () => ({ locale, hasChosenLocale, isReady, setLocale, t }),
    [locale, hasChosenLocale, isReady, setLocale, t],
  );

  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

export function useLocale(): LocaleContextValue {
  const ctx = useContext(LocaleContext);
  if (!ctx) {
    throw new Error("useLocale must be used within LocaleProvider");
  }
  return ctx;
}
