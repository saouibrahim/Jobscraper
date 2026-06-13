"use client";

import { Languages } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { isAppLocale, localeCookieName, locales } from "@/i18n/config";

export function LanguageSwitcher({ dark = false }: { dark?: boolean }) {
  const locale = useLocale();
  const t = useTranslations("Language");
  const router = useRouter();
  const [isChanging, setIsChanging] = useState(false);

  function changeLocale(value: string) {
    if (!isAppLocale(value) || value === locale) {
      return;
    }
    setIsChanging(true);
    document.cookie = `${localeCookieName}=${value}; Path=/; Max-Age=31536000; SameSite=Lax`;
    document.documentElement.lang = value;
    document.documentElement.dir = value === "ar" ? "rtl" : "ltr";
    router.refresh();
    window.setTimeout(() => setIsChanging(false), 500);
  }

  return (
    <label
      className={`relative inline-flex h-10 shrink-0 items-center rounded-lg border max-sm:w-10 ${
        dark ? "border-white/15 bg-white/5 text-white" : "border-border bg-card text-foreground"
      }`}
      title={t("label")}
    >
      <Languages className="pointer-events-none absolute start-2.5 h-4 w-4" aria-hidden="true" />
      <span className="sr-only">{t("label")}</span>
      <select
        value={locale}
        onChange={(event) => changeLocale(event.target.value)}
        disabled={isChanging}
        className="h-full appearance-none bg-transparent ps-8 pe-6 text-xs font-semibold outline-none disabled:opacity-60 max-sm:w-10 max-sm:px-0 max-sm:text-transparent"
        aria-label={t("label")}
      >
        {locales.map((item) => (
          <option key={item} value={item} className="bg-card text-card-foreground">
            {t(item)}
          </option>
        ))}
      </select>
    </label>
  );
}
