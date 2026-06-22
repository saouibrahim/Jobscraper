import { cookies, headers } from "next/headers";
import { getRequestConfig } from "next-intl/server";

import { defaultLocale, isAppLocale, localeCookieName } from "@/i18n/config";

export default getRequestConfig(async () => {
  const cookieStore = await cookies();
  const savedLocale = cookieStore.get(localeCookieName)?.value;
  const locale = isAppLocale(savedLocale)
    ? savedLocale
    : preferredLocale((await headers()).get("accept-language"));
  const messages = (await import(`../messages/${locale}.json`)).default;
  const extendedMessages = (
    await import(`../messages/extended/${locale}.json`)
  ).default;

  return {
    locale,
    messages: {
      ...messages,
      ...extendedMessages
    }
  };
});

function preferredLocale(acceptLanguage: string | null) {
  for (const item of acceptLanguage?.split(",") ?? []) {
    const language = item.split(";")[0]?.trim().toLowerCase().split("-")[0];
    if (isAppLocale(language)) {
      return language;
    }
  }
  return defaultLocale;
}
