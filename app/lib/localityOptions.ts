export type CountryOption = {
  code: string;
  name: string;
  dial: string;
  nationality: string;
};

/** Common countries for phone dial + nationality selection */
export const COUNTRY_OPTIONS: CountryOption[] = [
  { code: 'MY', name: 'Malaysia', dial: '+60', nationality: 'Malaysian' },
  { code: 'SG', name: 'Singapore', dial: '+65', nationality: 'Singaporean' },
  { code: 'ID', name: 'Indonesia', dial: '+62', nationality: 'Indonesian' },
  { code: 'TH', name: 'Thailand', dial: '+66', nationality: 'Thai' },
  { code: 'PH', name: 'Philippines', dial: '+63', nationality: 'Filipino' },
  { code: 'VN', name: 'Vietnam', dial: '+84', nationality: 'Vietnamese' },
  { code: 'BN', name: 'Brunei', dial: '+673', nationality: 'Bruneian' },
  { code: 'IN', name: 'India', dial: '+91', nationality: 'Indian' },
  { code: 'CN', name: 'China', dial: '+86', nationality: 'Chinese' },
  { code: 'JP', name: 'Japan', dial: '+81', nationality: 'Japanese' },
  { code: 'KR', name: 'South Korea', dial: '+82', nationality: 'South Korean' },
  { code: 'AU', name: 'Australia', dial: '+61', nationality: 'Australian' },
  { code: 'NZ', name: 'New Zealand', dial: '+64', nationality: 'New Zealander' },
  { code: 'GB', name: 'United Kingdom', dial: '+44', nationality: 'British' },
  { code: 'US', name: 'United States', dial: '+1', nationality: 'American' },
  { code: 'CA', name: 'Canada', dial: '+1', nationality: 'Canadian' },
  { code: 'DE', name: 'Germany', dial: '+49', nationality: 'German' },
  { code: 'FR', name: 'France', dial: '+33', nationality: 'French' },
  { code: 'AE', name: 'United Arab Emirates', dial: '+971', nationality: 'Emirati' },
  { code: 'SA', name: 'Saudi Arabia', dial: '+966', nationality: 'Saudi' },
  { code: 'QA', name: 'Qatar', dial: '+974', nationality: 'Qatari' },
  { code: 'OTHER', name: 'Other', dial: '+', nationality: 'Other' },
];

export function findCountry(code: string) {
  return COUNTRY_OPTIONS.find((c) => c.code === code) || COUNTRY_OPTIONS[0];
}
