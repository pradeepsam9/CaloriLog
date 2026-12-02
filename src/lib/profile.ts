import type {
  ActivityLevel,
  GoalPace,
  HeightUnit,
  ProfileInput,
  Sex,
  WeightUnit,
} from '../types';
import { ftInToCm, parseNonNegative, parsePositive, roundTo, weightToKg } from './units';

export type ProfileDraft = {
  sex: Sex;
  age: string;
  heightUnit: HeightUnit;
  heightCm: string;
  feet: string;
  inches: string;
  weightUnit: WeightUnit;
  weight: string;
  activity: ActivityLevel;
  goal: GoalPace;
};

export type FieldErrors = {
  age?: string;
  height?: string;
  weight?: string;
};

export type ResolvedDraft =
  | { ok: true; input: ProfileInput }
  | { ok: false; errors: FieldErrors };

export function resolveDraft(draft: ProfileDraft): ResolvedDraft {
  const errors: FieldErrors = {};
  let age: number | null = null;
  let heightCm: number | null = null;
  let weightKg: number | null = null;

  const ageText = draft.age.trim();
  if (!ageText) {
    errors.age = 'Enter your age.';
  } else if (!/^\d+$/.test(ageText)) {
    errors.age = 'Use whole years, like 34.';
  } else {
    age = Number(ageText);
    if (age < 15 || age > 100) {
      errors.age = 'Enter an age from 15 to 100.';
    }
  }

  if (draft.heightUnit === 'cm') {
    if (!draft.heightCm.trim()) {
      errors.height = 'Enter your height.';
    } else {
      const cm = parsePositive(draft.heightCm);
      if (cm == null) {
        errors.height = 'Enter height in centimeters.';
      } else if (cm < 120 || cm > 230) {
        errors.height = 'Enter a height from 120 to 230 cm.';
      } else {
        heightCm = roundTo(cm, 1);
      }
    }
  } else if (!draft.feet.trim()) {
    errors.height = 'Enter your height.';
  } else {
    const inchesText = draft.inches.trim() === '' ? '0' : draft.inches;
    const feet = parsePositive(draft.feet);
    const inches = parseNonNegative(inchesText);
    if (feet == null || inches == null || !Number.isInteger(feet)) {
      errors.height = 'Enter feet as a whole number and inches as a number.';
    } else if (inches >= 12) {
      errors.height = 'Inches should be from 0 to 11.';
    } else {
      const cm = ftInToCm(feet, inches);
      if (cm < 120 || cm > 230) {
        errors.height = 'Enter a height from about 3 ft 11 in to 7 ft 6 in.';
      } else {
        heightCm = roundTo(cm, 2);
      }
    }
  }

  if (!draft.weight.trim()) {
    errors.weight = 'Enter your weight.';
  } else {
    const weight = parsePositive(draft.weight);
    if (weight == null) {
      errors.weight = 'Enter your weight as a number.';
    } else {
      const kg = weightToKg(weight, draft.weightUnit);
      if (kg < 30 || kg > 300) {
        errors.weight =
          draft.weightUnit === 'lb'
            ? 'Enter a weight from 66 to 661 lb.'
            : 'Enter a weight from 30 to 300 kg.';
      } else {
        weightKg = roundTo(kg, 2);
      }
    }
  }

  if (age == null || heightCm == null || weightKg == null || errors.age || errors.height || errors.weight) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    input: {
      sex: draft.sex,
      age,
      heightCm,
      weightKg,
      activity: draft.activity,
      goal: draft.goal,
    },
  };
}
