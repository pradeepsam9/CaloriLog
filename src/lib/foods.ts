import type { Nutrition } from '../types';
import { roundTo } from './units';

export type StapleFood = Nutrition & {
  id: string;
  name: string;
  detail: string;
  servingLabel: string;
};

/** Typical values for one common serving. Scaled by the serving count the user enters. */
export const STAPLE_FOODS: StapleFood[] = [
  {
    id: 'rice',
    name: 'Cooked rice',
    detail: 'White rice',
    servingLabel: '1 cup (158 g)',
    calories: 206,
    protein: 4.3,
    carbs: 44.5,
    fat: 0.4,
  },
  {
    id: 'chicken',
    name: 'Chicken breast',
    detail: 'Cooked, skinless',
    servingLabel: '100 g',
    calories: 165,
    protein: 31,
    carbs: 0,
    fat: 3.6,
  },
  {
    id: 'eggs',
    name: 'Egg',
    detail: 'Large, whole',
    servingLabel: '1 egg (50 g)',
    calories: 72,
    protein: 6.3,
    carbs: 0.4,
    fat: 4.8,
  },
  {
    id: 'oats',
    name: 'Oats',
    detail: 'Dry rolled oats',
    servingLabel: '40 g',
    calories: 156,
    protein: 6.8,
    carbs: 26.4,
    fat: 2.8,
  },
  {
    id: 'roti',
    name: 'Roti',
    detail: 'Whole wheat',
    servingLabel: '1 roti (40 g)',
    calories: 120,
    protein: 4,
    carbs: 20,
    fat: 3,
  },
  {
    id: 'dal',
    name: 'Dal',
    detail: 'Cooked lentils',
    servingLabel: '1 cup (200 g)',
    calories: 232,
    protein: 18,
    carbs: 40,
    fat: 0.8,
  },
  {
    id: 'milk',
    name: 'Milk',
    detail: 'Whole milk',
    servingLabel: '1 cup (244 ml)',
    calories: 149,
    protein: 8,
    carbs: 12,
    fat: 8,
  },
  {
    id: 'banana',
    name: 'Banana',
    detail: 'Medium',
    servingLabel: '1 banana (118 g)',
    calories: 105,
    protein: 1.3,
    carbs: 27,
    fat: 0.4,
  },
  {
    id: 'olive-oil',
    name: 'Olive oil',
    detail: 'Any variety',
    servingLabel: '1 tbsp (14 g)',
    calories: 119,
    protein: 0,
    carbs: 0,
    fat: 13.5,
  },
  {
    id: 'yogurt',
    name: 'Greek yogurt',
    detail: 'Plain, nonfat',
    servingLabel: '170 g',
    calories: 100,
    protein: 17,
    carbs: 6,
    fat: 0.7,
  },
  {
    id: 'paneer',
    name: 'Paneer',
    detail: 'Whole milk',
    servingLabel: '100 g',
    calories: 265,
    protein: 18,
    carbs: 4,
    fat: 20,
  },
  {
    id: 'apple',
    name: 'Apple',
    detail: 'Medium, with skin',
    servingLabel: '1 apple (182 g)',
    calories: 95,
    protein: 0.5,
    carbs: 25,
    fat: 0.3,
  },
  {
    id: 'peanut-butter',
    name: 'Peanut butter',
    detail: 'Smooth',
    servingLabel: '1 tbsp (16 g)',
    calories: 94,
    protein: 4,
    carbs: 3.5,
    fat: 8,
  },
  {
    id: 'salmon',
    name: 'Salmon',
    detail: 'Cooked',
    servingLabel: '100 g',
    calories: 206,
    protein: 22,
    carbs: 0,
    fat: 12,
  },
  {
    id: 'bread',
    name: 'Whole wheat bread',
    detail: 'One slice',
    servingLabel: '1 slice (32 g)',
    calories: 81,
    protein: 4,
    carbs: 13.7,
    fat: 1.1,
  },
];

export function scaleFood(food: StapleFood, servings: number): Nutrition & { name: string } {
  const multiplier = roundTo(servings, 2);
  const name = multiplier === 1 ? food.name : `${food.name} × ${trimServing(multiplier)}`;
  return {
    name,
    calories: Math.round(food.calories * multiplier),
    protein: roundTo(food.protein * multiplier, 1),
    carbs: roundTo(food.carbs * multiplier, 1),
    fat: roundTo(food.fat * multiplier, 1),
  };
}

function trimServing(value: number): string {
  return Number.isInteger(value) ? String(value) : String(roundTo(value, 2));
}

export function sumNutrition(items: Nutrition[]): Nutrition {
  return items.reduce(
    (total, item) => ({
      calories: total.calories + item.calories,
      protein: total.protein + item.protein,
      carbs: total.carbs + item.carbs,
      fat: total.fat + item.fat,
    }),
    { calories: 0, protein: 0, carbs: 0, fat: 0 },
  );
}
