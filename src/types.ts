export type Sex = 'male' | 'female';

export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'very';

export type GoalPace = 'maintain' | 'lose025' | 'lose05' | 'lose1' | 'gain025';

export type HeightUnit = 'cm' | 'ft';

export type WeightUnit = 'kg' | 'lb';

export type Targets = {
  bmi: number;
  bmiCategory: string;
  healthyMinKg: number;
  healthyMaxKg: number;
  bmr: number;
  tdee: number;
  adjustmentKcal: number;
  rawCalorieTarget: number;
  calorieTarget: number;
  calorieFloor: number;
  calorieFloorApplied: boolean;
  proteinG: number;
  carbsG: number;
  fatG: number;
  macrosAdjusted: boolean;
};

export type ProfileInput = {
  sex: Sex;
  age: number;
  heightCm: number;
  weightKg: number;
  activity: ActivityLevel;
  goal: GoalPace;
};

export type SavedProfile = {
  sex: Sex;
  age: number;
  heightCm: number;
  weightKg: number;
  heightUnit: HeightUnit;
  weightUnit: WeightUnit;
  activity: ActivityLevel;
  goal: GoalPace;
  targets: Targets;
  updatedAt: string;
};

export type LogSource = 'staple' | 'custom' | 'copy';

export type LogEntry = {
  id: string;
  name: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  source: LogSource;
};

export type WeightEntry = {
  id: string;
  date: string;
  weightKg: number;
};

export type Nutrition = {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
};
