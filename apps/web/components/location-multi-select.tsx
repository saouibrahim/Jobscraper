"use client";

import { MapPin, Search, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useState } from "react";

import {
  jobMarkets,
  localizedMarketLocationLabel,
  marketCityLabel,
  marketCityValue,
  marketLocationValues,
  type JobMarket
} from "@/lib/job-markets";

export function LocationMultiSelect({
  name,
  defaultValues
}: {
  name: string;
  defaultValues: string[];
}) {
  const locale = useLocale();
  const t = useTranslations("Preferences");
  const [selected, setSelected] = useState(() => new Set(defaultValues));
  const [query, setQuery] = useState("");
  const regionNames = useMemo(() => new Intl.DisplayNames([locale], { type: "region" }), [locale]);
  const normalizedQuery = normalize(query);
  const selectedValues = [...selected];
  const catalogValues = useMemo(
    () => new Set(jobMarkets.flatMap((market) => marketLocationValues(market))),
    []
  );
  const legacyValues = selectedValues.filter((value) => !catalogValues.has(value));
  const markets = useMemo(
    () =>
      jobMarkets
        .map((market) => ({
          market,
          label: regionNames.of(market.code) ?? market.country,
          cities: market.cities.filter((city) =>
            normalize(`${marketCityLabel(city)} ${market.country}`).includes(normalizedQuery)
          )
        }))
        .filter(({ market, label, cities }) =>
          !normalizedQuery ||
          normalize(`${label} ${market.country}`).includes(normalizedQuery) ||
          cities.length > 0
        )
        .sort((left, right) => left.label.localeCompare(right.label, locale)),
    [locale, normalizedQuery, regionNames]
  );

  function toggleCountry(market: JobMarket) {
    setSelected((current) => {
      const next = new Set(current);
      const values = marketLocationValues(market);
      const shouldSelect = !next.has(market.country);
      values.forEach((value) => next.delete(value));
      if (shouldSelect) {
        next.add(market.country);
      }
      return next;
    });
  }

  function toggleCity(market: JobMarket, value: string) {
    setSelected((current) => {
      const next = new Set(current);
      next.delete(market.country);
      if (next.has(value)) {
        next.delete(value);
      } else {
        next.add(value);
      }
      return next;
    });
  }

  function remove(value: string) {
    setSelected((current) => {
      const next = new Set(current);
      next.delete(value);
      return next;
    });
  }

  return (
    <fieldset id="target_locations_group" className="grid gap-3 md:col-span-2">
      <legend className="text-sm font-medium">
        {t("targetLocations")}<span className="text-danger"> *</span>
      </legend>
      <p className="text-sm leading-6 text-muted-foreground">{t("targetLocationsHelp")}</p>

      {selectedValues.length ? (
        <div className="flex flex-wrap gap-2">
          {selectedValues.map((value) => (
            <span
              key={value}
              className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-primary/25 bg-primary/10 px-3 text-sm font-medium text-primary"
            >
              <MapPin className="h-4 w-4" aria-hidden="true" />
              {localizedMarketLocationLabel(value, locale)}
              <button
                type="button"
                onClick={() => remove(value)}
                className="flex h-7 w-7 items-center justify-center rounded-md hover:bg-primary/10"
                aria-label={t("removeLocation", {
                  location: localizedMarketLocationLabel(value, locale)
                })}
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </span>
          ))}
          <button
            type="button"
            onClick={() => setSelected(new Set())}
            className="min-h-10 rounded-lg px-3 text-sm font-semibold text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            {t("clearLocations")}
          </button>
        </div>
      ) : null}

      {selectedValues.map((value) => (
        <input key={value} type="hidden" name={name} value={value} />
      ))}

      <div className="overflow-hidden rounded-lg border border-border bg-background">
        <label className="relative block border-b border-border">
          <Search className="pointer-events-none absolute start-3 top-3.5 h-4 w-4 text-muted-foreground" aria-hidden="true" />
          <span className="sr-only">{t("searchLocations")}</span>
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t("searchLocations")}
            className="h-11 w-full bg-transparent ps-10 pe-3 text-sm outline-none focus:bg-primary/5"
          />
        </label>

        <div className="max-h-[30rem] overflow-y-auto p-3">
          <div className="grid gap-3 lg:grid-cols-2">
            {markets.map(({ market, label, cities }) => {
              const countrySelected = selected.has(market.country);
              const selectedCityCount = market.cities.filter((city) =>
                selected.has(marketCityValue(market, city))
              ).length;
              return (
                <details
                  key={market.code}
                  open={normalizedQuery ? true : undefined}
                  className="rounded-lg border border-border bg-card"
                >
                  <summary className="cursor-pointer list-none px-3 py-3">
                    <div className="flex items-center justify-between gap-3">
                      <span className="font-semibold">{label}</span>
                      <span className="text-xs text-muted-foreground">
                        {countrySelected
                          ? t("wholeCountrySelected")
                          : selectedCityCount
                            ? t("citiesSelected", { count: selectedCityCount })
                            : t("chooseCountryOrCities")}
                      </span>
                    </div>
                  </summary>
                  <div className="border-t border-border p-3">
                    <label className="flex min-h-10 cursor-pointer items-center gap-3 rounded-lg px-2 hover:bg-muted">
                      <input
                        type="checkbox"
                        checked={countrySelected}
                        onChange={() => toggleCountry(market)}
                        className="h-4 w-4 accent-primary"
                      />
                      <span className="text-sm font-semibold">{t("wholeCountry", { country: label })}</span>
                    </label>
                    <div className="mt-2 grid gap-1 sm:grid-cols-2">
                      {cities.map((city) => {
                        const value = marketCityValue(market, city);
                        return (
                          <label key={value} className="flex min-h-10 cursor-pointer items-center gap-3 rounded-lg px-2 hover:bg-muted">
                            <input
                              type="checkbox"
                              checked={selected.has(value)}
                              onChange={() => toggleCity(market, value)}
                              className="h-4 w-4 accent-primary"
                            />
                            <span className="text-sm">{marketCityLabel(city)}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                </details>
              );
            })}
          </div>
          {legacyValues.length ? (
            <p className="mt-3 text-xs text-muted-foreground">{t("legacyLocationsKept")}</p>
          ) : null}
          {!markets.length ? (
            <p className="p-6 text-center text-sm text-muted-foreground">{t("noLocationsFound")}</p>
          ) : null}
        </div>
      </div>
    </fieldset>
  );
}

function normalize(value: string) {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}
