import type { WeightUnit } from '../types';

const LB_PER_KG = 2.2046226218;
const CM_PER_INCH = 2.54;

export function roundTo(value: number, digits: number): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

export function kgToLb(kg: number): number {
  return kg * LB_PER_KG;
}

export function lbToKg(lb: number): number {
  return lb / LB_PER_KG;
}

export function ftInToCm(feet: number, inches: number): number {
  return (feet * 12 + inches) * CM_PER_INCH;
}

export function cmToFtIn(cm: number): { feet: number; inches: number } {
  const totalInches = cm / CM_PER_INCH;
  let feet = Math.floor(totalInches / 12);
  let inches = Math.round(totalInches - feet * 12);
  if (inches === 12) {
    feet += 1;
    inches = 0;
  }
  return { feet, inches };
}

export function parsePositive(value: string): number | null {
  const trimmed = value.trim().replace(',', '.');
  if (!trimmed) return null;
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed) || parsed <= 0) return null;
  return parsed;
}

export function parseNonNegative(value: string): number | null {
  const trimmed = value.trim().replace(',', '.');
  if (!trimmed) return null;
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed) || parsed < 0) return null;
  return parsed;
}

export function weightToKg(value: number, unit: WeightUnit): number {
  return unit === 'lb' ? lbToKg(value) : value;
}

export function weightFromKg(kg: number, unit: WeightUnit): number {
  return unit === 'lb' ? kgToLb(kg) : kg;
}

export function parseBodyWeight(
  text: string,
  unit: WeightUnit,
): { ok: true; kg: number } | { ok: false; message: string } {
  if (!text.trim()) {
    return { ok: false, message: 'Enter a weight.' };
  }
  const value = parsePositive(text);
  if (value == null) {
    return { ok: false, message: 'Enter a weight as a number.' };
  }
  const kg = weightToKg(value, unit);
  if (kg < 30 || kg > 300) {
    return {
      ok: false,
      message:
        unit === 'lb'
          ? 'Enter a weight from 66 to 661 lb.'
          : 'Enter a weight from 30 to 300 kg.',
    };
  }
  return { ok: true, kg: roundTo(kg, 2) };
}
