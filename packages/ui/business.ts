export interface BusinessConfig {
  dealershipName: string;
  cityShort: string;
  tagline: string;
  address: string;
  streetAddress: string;
  addressLocality: string;
  addressRegion: string;
  postalCode: string;
  addressCountry: string;
  phoneDigits: string;
  phoneDisplay: string;
  phoneTelHref: string;
  whatsappNumber: string;
  whatsappBaseUrl: string;
  contactPerson: string;
  managerEmail: string;
  managerInitials: string;
  mapUrl: string;
  openingHours: string;
  ratingValue: number;
  ratingCount: number;
  ratingText: string;
}

export const BUSINESS_INFO: BusinessConfig = {
  dealershipName: 'Royal Cars',
  cityShort: 'Kolathur, Chennai',
  tagline: "Kolathur's T-Board Car Specialists",
  address:
    'No 4, Ayyappa Nagar, Senthil Nagar, Kolathur, Chennai, Tamil Nadu 600099',
  streetAddress: 'No 4, Ayyappa Nagar, Senthil Nagar',
  addressLocality: 'Kolathur',
  addressRegion: 'Tamil Nadu',
  postalCode: '600099',
  addressCountry: 'IN',
  phoneDigits: '9962829559',
  phoneDisplay: '+91 99628 29559',
  phoneTelHref: 'tel:+919962829559',
  whatsappNumber: '919962829559',
  whatsappBaseUrl: 'https://wa.me/919962829559',
  contactPerson: 'Balaji N',
  managerEmail: 'balaji@royalcars.in',
  managerInitials: 'BN',
  mapUrl: 'https://maps.app.goo.gl/wtjFFQJAoXJ7vwGF6',
  openingHours: 'Open daily · Closes 8 PM',
  ratingValue: 4.4,
  ratingCount: 7,
  ratingText: '4.4 ★ (7 Google reviews)',
};
