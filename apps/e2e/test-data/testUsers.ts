const supportedCountries = ['UK', 'DE', 'US', 'CN', 'PL', 'ES', 'FR'] as const;

type SupportedCountry = (typeof supportedCountries)[number];

function environmentCountry(value: string | undefined): SupportedCountry {
  const country = value ?? 'UK';
  if ((supportedCountries as readonly string[]).includes(country)) {
    return country as SupportedCountry;
  }
  throw new Error(`E2E_CUSTOMER_COUNTRY must be one of: ${supportedCountries.join(', ')}`);
}

/** Defaults match the isolated local seed; environment values support deployed test targets. */
export const customerCredentials = Object.freeze({
  email: process.env.E2E_CUSTOMER_EMAIL ?? 'alice@example.com',
  password: process.env.E2E_CUSTOMER_PASSWORD ?? 'Password123!',
  country: environmentCountry(process.env.E2E_CUSTOMER_COUNTRY),
});
