import { BUSINESS_INFO, formatINR } from '@royal-cars/ui';
import type { FuelType, ShowroomSettings } from './types';

export const DEFAULT_SETTINGS: ShowroomSettings = {
  dealershipName: BUSINESS_INFO.dealershipName,
  contactPerson: BUSINESS_INFO.contactPerson,
  phone: BUSINESS_INFO.phoneDisplay,
  address: BUSINESS_INFO.address,
  whatsappNumber: BUSINESS_INFO.whatsappNumber,
  openingHours: BUSINESS_INFO.openingHours,
  mapUrl: BUSINESS_INFO.mapUrl,
  autoHideSoldDays: 30,
};

export function formatFuelLabel(fuel: FuelType | string): string {
  if (fuel === 'Diesel+CNG') return 'Diesel + CNG';
  if (fuel === 'Petrol+CNG') return 'Petrol + CNG';
  return fuel;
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

export function buildGoogleMapsHref(mapUrl?: string): string {
  return mapUrl || BUSINESS_INFO.mapUrl;
}
