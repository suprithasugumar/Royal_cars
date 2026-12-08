import { clsx, type ClassValue } from 'clsx';

/**
 * Merge conditional class names cleanly.
 */
export function cn(...inputs: ClassValue[]): string {
  return clsx(inputs);
}

/**
 * Format an integer INR amount using Indian digit grouping (e.g. 585000 -> "₹5,85,000").
 */
export function formatINR(amount: number): string {
  if (!Number.isFinite(amount)) {
    return '₹0';
  }
  const rounded = Math.round(amount);
  const isNegative = rounded < 0;
  const digits = Math.abs(rounded).toString();

  if (digits.length <= 3) {
    return `${isNegative ? '-' : ''}₹${digits}`;
  }

  const lastThree = digits.slice(-3);
  const remaining = digits.slice(0, -3);
  const grouped = remaining.replace(/\B(?=(\d{2})+(?!\d))/g, ',') + ',' + lastThree;

  return `${isNegative ? '-' : ''}₹${grouped}`;
}

/**
 * Format odometer kilometres using Indian digit grouping (e.g. 42500 -> "42,500 km").
 */
export function formatKm(km: number): string {
  if (!Number.isFinite(km)) {
    return '0 km';
  }
  const digits = Math.max(0, Math.round(km)).toString();
  if (digits.length <= 3) {
    return `${digits} km`;
  }
  const lastThree = digits.slice(-3);
  const remaining = digits.slice(0, -3);
  const grouped = remaining.replace(/\B(?=(\d{2})+(?!\d))/g, ',') + ',' + lastThree;
  return `${grouped} km`;
}
