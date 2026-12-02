import AsyncStorage from '@react-native-async-storage/async-storage';

import type {
  ActivityLevel,
  GoalPace,
  HeightUnit,
  LogEntry,
  LogSource,
  SavedProfile,
  Sex,
  Targets,
  WeightEntry,
  WeightUnit,
} from '../types';

const PROFILE_KEY = 'calorilog.profile.v1';
const LOGS_KEY = 'calorilog.logs.v1';
const WEIGHTS_KEY = 'calorilog.weights.v1';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isSex(value: unknown): value is Sex {
  return value === 'male' || value === 'female';
}

function isActivity(value: unknown): value is ActivityLevel {
  return value === 'sedentary' || value === 'light' || value === 'moderate' || value === 'very';
}

function isGoal(value: unknown): value is GoalPace {
  return (
    value === 'maintain' ||
    value === 'lose025' ||
    value === 'lose05' ||
    value === 'lose1' ||
    value === 'gain025'
  );
}

function isHeightUnit(value: unknown): value is HeightUnit {
  return value === 'cm' || value === 'ft';
}

function isWeightUnit(value: unknown): value is WeightUnit {
  return value === 'kg' || value === 'lb';
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isLogSource(value: unknown): value is LogSource {
  return value === 'staple' || value === 'custom' || value === 'copy';
}

function isTargets(value: unknown): value is Targets {
  if (!isRecord(value)) return false;
  return (
    isFiniteNumber(value.bmi) &&
    typeof value.bmiCategory === 'string' &&
    isFiniteNumber(value.healthyMinKg) &&
    isFiniteNumber(value.healthyMaxKg) &&
    isFiniteNumber(value.bmr) &&
    isFiniteNumber(value.tdee) &&
    isFiniteNumber(value.adjustmentKcal) &&
    isFiniteNumber(value.rawCalorieTarget) &&
    isFiniteNumber(value.calorieTarget) &&
    isFiniteNumber(value.calorieFloor) &&
    typeof value.calorieFloorApplied === 'boolean' &&
    isFiniteNumber(value.proteinG) &&
    isFiniteNumber(value.carbsG) &&
    isFiniteNumber(value.fatG) &&
    typeof value.macrosAdjusted === 'boolean'
  );
}

function isProfile(value: unknown): value is SavedProfile {
  if (!isRecord(value)) return false;
  return (
    isSex(value.sex) &&
    isFiniteNumber(value.age) &&
    isFiniteNumber(value.heightCm) &&
    isFiniteNumber(value.weightKg) &&
    isHeightUnit(value.heightUnit) &&
    isWeightUnit(value.weightUnit) &&
    isActivity(value.activity) &&
    isGoal(value.goal) &&
    isTargets(value.targets) &&
    typeof value.updatedAt === 'string'
  );
}

function isLogEntry(value: unknown): value is LogEntry {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === 'string' &&
    typeof value.name === 'string' &&
    isFiniteNumber(value.calories) &&
    isFiniteNumber(value.protein) &&
    isFiniteNumber(value.carbs) &&
    isFiniteNumber(value.fat) &&
    isLogSource(value.source)
  );
}

function isWeightEntry(value: unknown): value is WeightEntry {
  if (!isRecord(value)) return false;
  return typeof value.id === 'string' && typeof value.date === 'string' && isFiniteNumber(value.weightKg);
}

async function readJson(key: string): Promise<unknown> {
  const raw = await AsyncStorage.getItem(key);
  if (!raw) return null;
  return JSON.parse(raw) as unknown;
}

export async function loadProfile(): Promise<SavedProfile | null> {
  try {
    const parsed = await readJson(PROFILE_KEY);
    return isProfile(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export async function saveProfile(profile: SavedProfile): Promise<void> {
  await AsyncStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
}

export async function loadLogs(): Promise<Record<string, LogEntry[]>> {
  try {
    const parsed = await readJson(LOGS_KEY);
    if (!isRecord(parsed)) return {};
    const logs: Record<string, LogEntry[]> = {};
    for (const [date, entries] of Object.entries(parsed)) {
      if (!Array.isArray(entries)) continue;
      const valid = entries.filter(isLogEntry);
      if (valid.length > 0) logs[date] = valid;
    }
    return logs;
  } catch {
    return {};
  }
}

export async function saveLogs(logs: Record<string, LogEntry[]>): Promise<void> {
  await AsyncStorage.setItem(LOGS_KEY, JSON.stringify(logs));
}

export async function loadWeights(): Promise<WeightEntry[]> {
  try {
    const parsed = await readJson(WEIGHTS_KEY);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isWeightEntry);
  } catch {
    return [];
  }
}

export async function saveWeights(weights: WeightEntry[]): Promise<void> {
  await AsyncStorage.setItem(WEIGHTS_KEY, JSON.stringify(weights));
}
