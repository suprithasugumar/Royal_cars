import { formatINR } from '@royal-cars/ui';
import type { FuelType, ShowroomSettings } from './types';

export const DEFAULT_SETTINGS: ShowroomSettings = {
  dealershipName: 'Royal Cars',
  phone: '+91 98400 72190',
  address:
    'No. 42, Paper Mills Road, Near Retteri Junction, Kolathur, Chennai, Tamil Nadu 600099',
  whatsappNumber: '919840072190',
  openingHours: 'Open all 7 days: 9:30 AM – 8:30 PM',
  mapLat: 13.1246,
  mapLng: 80.2095,
  autoHideSoldDays: 30,
};

export function formatFuelLabel(fuel: FuelType | string): string {
  return fuel === 'Diesel+CNG' ? 'Diesel + CNG' : fuel;
}

/**
 * Computes an indicative monthly EMI assuming 15% down payment, 10.5% p.a., 60 months.
 */
export function computeMonthlyEmi(priceInr: number): number {
  const principal = priceInr * 0.85;
  const monthlyRate = 0.105 / 12;
  const months = 60;
  const factor = Math.pow(1 + monthlyRate, months);
  return Math.round((principal * monthlyRate * factor) / (factor - 1));
}

export function formatEmiHint(priceInr: number): string {
  return `EMI from ${formatINR(computeMonthlyEmi(priceInr))}/mo`;
}

export function formatMonthYear(dateIso: string | null | undefined): string | null {
  if (!dateIso) return null;
  const d = new Date(dateIso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString('en-IN', {
    month: 'short',
    year: 'numeric',
  });
}

export function isFutureDate(dateIso: string | null | undefined): boolean {
  if (!dateIso) return false;
  const d = new Date(dateIso);
  return !Number.isNaN(d.getTime()) && d.getTime() > Date.now();
}

export function buildTelHref(phone: string): string {
  const cleaned = phone.replace(/[^\d+]/g, '');
  return `tel:${cleaned}`;
}

export function buildWhatsAppHref(whatsappNumber: string, message: string): string {
  const digits = whatsappNumber.replace(/\D/g, '');
  const normalized = digits.length === 10 ? `91${digits}` : digits;
  return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
}

export function buildGoogleMapsHref(lat: number, lng: number): string {
  return `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
}
