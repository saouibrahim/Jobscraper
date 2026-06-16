export type JobMarket = {
  code: string;
  country: string;
  cities: ReadonlyArray<string | { city: string; region: string }>;
};

export const jobMarkets: ReadonlyArray<JobMarket> = [
  { code: "FR", country: "France", cities: ["Paris", "Lyon", "Nantes", "Toulouse", "Lille", "Bordeaux"] },
  { code: "GB", country: "United Kingdom", cities: ["London", "Manchester", "Cambridge", "Oxford"] },
  { code: "DE", country: "Germany", cities: ["Berlin", "Munich", "Hamburg", "Frankfurt"] },
  { code: "NL", country: "Netherlands", cities: ["Amsterdam", "Rotterdam"] },
  { code: "IE", country: "Ireland", cities: ["Dublin"] },
  { code: "ES", country: "Spain", cities: ["Madrid", "Barcelona"] },
  { code: "PT", country: "Portugal", cities: ["Lisbon", "Porto"] },
  { code: "IT", country: "Italy", cities: ["Milan", "Rome"] },
  { code: "CH", country: "Switzerland", cities: ["Zurich", "Geneva", "Lausanne"] },
  { code: "BE", country: "Belgium", cities: ["Brussels"] },
  { code: "LU", country: "Luxembourg", cities: ["Luxembourg"] },
  { code: "SE", country: "Sweden", cities: ["Stockholm"] },
  { code: "DK", country: "Denmark", cities: ["Copenhagen"] },
  { code: "FI", country: "Finland", cities: ["Helsinki"] },
  { code: "PL", country: "Poland", cities: ["Warsaw", "Krakow"] },
  { code: "CZ", country: "Czech Republic", cities: ["Prague"] },
  { code: "AT", country: "Austria", cities: ["Vienna"] },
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
  },
  { code: "SG", country: "Singapore", cities: ["Singapore"] },
  { code: "JP", country: "Japan", cities: ["Tokyo", "Osaka"] },
  { code: "KR", country: "South Korea", cities: ["Seoul"] },
  { code: "IN", country: "India", cities: ["Bangalore", "Hyderabad", "Mumbai", "Pune", "Delhi NCR", "Chennai"] },
  { code: "AE", country: "United Arab Emirates", cities: ["Dubai", "Abu Dhabi"] },
  { code: "SA", country: "Saudi Arabia", cities: ["Riyadh", "Jeddah"] },
  { code: "QA", country: "Qatar", cities: ["Doha"] },
  { code: "CN", country: "China", cities: ["Shanghai", "Shenzhen", "Beijing", "Hong Kong"] },
  { code: "TW", country: "Taiwan", cities: ["Taipei"] },
  { code: "MY", country: "Malaysia", cities: ["Kuala Lumpur"] },
  { code: "TH", country: "Thailand", cities: ["Bangkok"] },
  { code: "ID", country: "Indonesia", cities: ["Jakarta"] },
  { code: "VN", country: "Vietnam", cities: ["Ho Chi Minh City", "Hanoi"] },
  { code: "PH", country: "Philippines", cities: ["Manila"] }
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
