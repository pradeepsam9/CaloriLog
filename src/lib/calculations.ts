import type { ActivityLevel, GoalPace, ProfileInput, Sex, Targets } from '../types';
import { roundTo } from './units';

/** Conventional 3,500 kcal per pound, converted to kilograms. */
export const KCAL_PER_KG = 7700;

export const CALORIE_FLOORS: Record<Sex, number> = {
  female: 1200,
  male: 1500,
};

export const PROTEIN_G_PER_KG = 1.8;
export const FAT_G_PER_KG = 0.8;
export const BMI_HEALTHY_MIN = 18.5;
export const BMI_HEALTHY_MAX = 24.9;

export const ACTIVITY_LEVELS: {
  id: ActivityLevel;
  label: string;
  hint: string;
  factor: number;
}[] = [
  { id: 'sedentary', label: 'Sedentary', hint: 'Little or no exercise', factor: 1.2 },
  { id: 'light', label: 'Lightly Active', hint: 'Exercise 1–3 days a week', factor: 1.375 },
  { id: 'moderate', label: 'Moderately Active', hint: 'Exercise 3–5 days a week', factor: 1.55 },
  { id: 'very', label: 'Very Active', hint: 'Hard exercise 6–7 days a week', factor: 1.725 },
];

export const GOAL_PACES: {
  id: GoalPace;
  label: string;
  weeklyKg: number;
}[] = [
  { id: 'lose1', label: 'Lose 1 kg/wk', weeklyKg: -1 },
  { id: 'lose05', label: 'Lose 0.5 kg/wk', weeklyKg: -0.5 },
  { id: 'lose025', label: 'Lose 0.25 kg/wk', weeklyKg: -0.25 },
  { id: 'maintain', label: 'Maintain', weeklyKg: 0 },
  { id: 'gain025', label: 'Gain 0.25 kg/wk', weeklyKg: 0.25 },
];

export function activityFactor(level: ActivityLevel): number {
  const match = ACTIVITY_LEVELS.find((item) => item.id === level);
  if (!match) {
    throw new Error(`Unknown activity level: ${level}`);
  }
  return match.factor;
}

export function weeklyKgForGoal(goal: GoalPace): number {
  const match = GOAL_PACES.find((item) => item.id === goal);
  if (!match) {
    throw new Error(`Unknown goal pace: ${goal}`);
  }
  return match.weeklyKg;
}

export function goalAdjustmentKcal(goal: GoalPace): number {
  return (weeklyKgForGoal(goal) * KCAL_PER_KG) / 7;
}

/** Mifflin–St Jeor resting energy, in kcal/day. */
export function mifflinStJeor(sex: Sex, weightKg: number, heightCm: number, age: number): number {
  const base = 10 * weightKg + 6.25 * heightCm - 5 * age;
  return sex === 'male' ? base + 5 : base - 161;
}

export function bmiCategory(bmi: number): string {
  if (bmi < BMI_HEALTHY_MIN) return 'Underweight';
  if (bmi <= BMI_HEALTHY_MAX) return 'Healthy';
  if (bmi < 30) return 'Overweight';
  return 'Obese';
}

function macroTargets(
  weightKg: number,
  calorieTarget: number,
): Pick<Targets, 'proteinG' | 'carbsG' | 'fatG' | 'macrosAdjusted'> {
  let proteinG = Math.round(PROTEIN_G_PER_KG * weightKg);
  let fatG = Math.round(FAT_G_PER_KG * weightKg);
  let macrosAdjusted = false;

  let proteinKcal = proteinG * 4;
  const fatKcalAtGoal = fatG * 9;

  if (proteinKcal + fatKcalAtGoal > calorieTarget) {
    macrosAdjusted = true;
    const fatFloorKcal = calorieTarget * 0.2;
    if (proteinKcal > calorieTarget - fatFloorKcal) {
      proteinG = Math.max(0, Math.round((calorieTarget - fatFloorKcal) / 4));
      proteinKcal = proteinG * 4;
    }
    let fatKcal = Math.max(0, calorieTarget - proteinKcal);
    fatG = Math.round(fatKcal / 9);
    fatKcal = fatG * 9;
    while (proteinKcal + fatKcal > calorieTarget && fatG > 0) {
      fatG -= 1;
      fatKcal = fatG * 9;
    }
    while (proteinKcal + fatKcal > calorieTarget && proteinG > 0) {
      proteinG -= 1;
      proteinKcal = proteinG * 4;
    }
  }

  const used = proteinG * 4 + fatG * 9;
  const carbKcal = Math.max(0, calorieTarget - used);
  let carbsG = Math.round(carbKcal / 4);
  if (used + carbsG * 4 > calorieTarget) {
    carbsG = Math.floor(carbKcal / 4);
  }

  return { proteinG, carbsG, fatG, macrosAdjusted };
}

export function calculateTargets(input: ProfileInput): Targets {
  const heightM = input.heightCm / 100;
  const heightM2 = heightM * heightM;
  const bmi = input.weightKg / heightM2;
  const bmr = mifflinStJeor(input.sex, input.weightKg, input.heightCm, input.age);
  const tdee = bmr * activityFactor(input.activity);
  const adjustment = goalAdjustmentKcal(input.goal);
  const raw = tdee + adjustment;
  const calorieFloor = CALORIE_FLOORS[input.sex];
  const calorieTarget = Math.round(Math.max(raw, calorieFloor));
  const macros = macroTargets(input.weightKg, calorieTarget);

  return {
    bmi: roundTo(bmi, 1),
    bmiCategory: bmiCategory(bmi),
    healthyMinKg: roundTo(BMI_HEALTHY_MIN * heightM2, 1),
    healthyMaxKg: roundTo(BMI_HEALTHY_MAX * heightM2, 1),
    bmr: Math.round(bmr),
    tdee: Math.round(tdee),
    adjustmentKcal: Math.round(adjustment),
    rawCalorieTarget: Math.round(raw),
    calorieTarget,
    calorieFloor,
    calorieFloorApplied: raw < calorieFloor,
    ...macros,
  };
}
