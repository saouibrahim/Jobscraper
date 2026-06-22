export type JobMarket = {
  code: string;
  country: string;
  cities: ReadonlyArray<string | { city: string; region: string }>;
};

export const jobMarkets: ReadonlyArray<JobMarket> = [
  { code: "FR", country: "France", cities: ["Paris", "Lyon", "Nantes", "Toulouse", "Lille", "Bordeaux"] },
  { code: "GB", country: "United Kingdom", cities: ["London", "Manchester", "Cambridge", "Oxford"] },
  {
    code: "US",
    country: "United States",
    cities: [
      { city: "San Francisco", region: "California" },
      { city: "San Jose", region: "California" },
      { city: "Los Angeles", region: "California" },
      { city: "San Diego", region: "California" },
      { city: "New York City", region: "New York" },
      { city: "Seattle", region: "Washington" },
      { city: "Austin", region: "Texas" },
      { city: "Dallas", region: "Texas" },
      { city: "Houston", region: "Texas" },
      { city: "Boston", region: "Massachusetts" },
      { city: "Chicago", region: "Illinois" },
      { city: "Denver", region: "Colorado" },
      { city: "Boulder", region: "Colorado" },
      { city: "Atlanta", region: "Georgia" },
      { city: "Miami", region: "Florida" },
      { city: "Raleigh", region: "North Carolina" },
      { city: "Charlotte", region: "North Carolina" },
      { city: "Arlington", region: "Virginia" },
      { city: "McLean", region: "Virginia" }
    ]
  }
];

export function marketCityValue(market: JobMarket, city: JobMarket["cities"][number]) {
  if (typeof city === "string") {
    return `${city}, ${market.country}`;
  }
  return `${city.city}, ${city.region}, ${market.country}`;
}

export function marketCityLabel(city: JobMarket["cities"][number]) {
  return typeof city === "string" ? city : `${city.city}, ${city.region}`;
}

export function marketLocationValues(market: JobMarket) {
  return [
    market.country,
    ...market.cities.map((city) => marketCityValue(market, city))
  ];
}

export function localizedMarketLocationLabel(value: string, locale: string) {
  const market = jobMarkets.find(
    (candidate) =>
      value === candidate.country ||
      value.endsWith(`, ${candidate.country}`)
  );
  if (!market) {
    return value;
  }
  const countryLabel =
    new Intl.DisplayNames([locale], { type: "region" }).of(market.code) ??
    market.country;
  return value === market.country
    ? countryLabel
    : `${value.slice(0, -market.country.length)}${countryLabel}`;
}
