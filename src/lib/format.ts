import type { WeightUnit } from '../types';
import { roundTo, weightFromKg } from './units';

export function formatNumber(value: number, digits = 0): string {
  return roundTo(value, digits).toLocaleString('en-US', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

export function formatAmount(value: number): string {
  const rounded = roundTo(value, 1);
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

export function formatKcal(value: number): string {
  return `${formatNumber(value)} kcal`;
}

export function formatSignedKcal(value: number): string {
  const rounded = Math.round(value);
  if (rounded > 0) return `+${rounded.toLocaleString('en-US')} kcal`;
  if (rounded < 0) return `−${Math.abs(rounded).toLocaleString('en-US')} kcal`;
  return '0 kcal';
}

export function formatWeight(kg: number, unit: WeightUnit, digits = 1): string {
  const amount = weightFromKg(kg, unit);
  const suffix = unit === 'lb' ? 'lb' : 'kg';
  return `${formatNumber(amount, digits)} ${suffix}`;
}

export function trimNum(value: number, digits = 1): string {
  return String(roundTo(value, digits));
}
