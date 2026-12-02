import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button, Card, Field, Notice, Screen, SectionLabel, Segmented } from '../../components/ui';
import { useAppData } from '../../context/AppDataContext';
import {
  ACTIVITY_LEVELS,
  CALORIE_FLOORS,
  GOAL_PACES,
  calculateTargets,
} from '../../lib/calculations';
import { formatKcal, formatSignedKcal, formatWeight, trimNum } from '../../lib/format';
import { resolveDraft, type ProfileDraft } from '../../lib/profile';
import { cmToFtIn, parsePositive, weightFromKg } from '../../lib/units';
import type { HeightUnit, Sex, WeightUnit } from '../../types';
import { colors } from '../../theme';

const EMPTY_DRAFT: ProfileDraft = {
  sex: 'female',
  age: '',
  heightUnit: 'cm',
  heightCm: '',
  feet: '',
  inches: '',
  weightUnit: 'kg',
  weight: '',
  activity: 'moderate',
  goal: 'maintain',
};

export default function TargetsScreen() {
  const { profile, saveProfileData } = useAppData();
  const [draft, setDraft] = useState<ProfileDraft>(EMPTY_DRAFT);
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const hydrated = useRef(false);

  useEffect(() => {
    if (hydrated.current || !profile) return;
    hydrated.current = true;
    const next: ProfileDraft = {
      sex: profile.sex,
      age: String(profile.age),
      heightUnit: profile.heightUnit,
      heightCm: '',
      feet: '',
      inches: '',
      weightUnit: profile.weightUnit,
      weight: trimNum(weightFromKg(profile.weightKg, profile.weightUnit)),
      activity: profile.activity,
      goal: profile.goal,
    };
    next.heightCm = trimNum(profile.heightCm);
    if (profile.heightUnit === 'ft') {
      const height = cmToFtIn(profile.heightCm);
      next.feet = String(height.feet);
      next.inches = String(height.inches);
    }
    setDraft(next);
  }, [profile]);

  const resolved = useMemo(() => resolveDraft(draft), [draft]);
  const targets = resolved.ok ? calculateTargets(resolved.input) : null;

  const savedMatch =
    profile != null &&
    resolved.ok &&
    profile.sex === resolved.input.sex &&
    profile.age === resolved.input.age &&
    profile.activity === resolved.input.activity &&
    profile.goal === resolved.input.goal &&
    profile.heightUnit === draft.heightUnit &&
    profile.weightUnit === draft.weightUnit &&
    Math.abs(profile.heightCm - resolved.input.heightCm) < 0.05 &&
    Math.abs(profile.weightKg - resolved.input.weightKg) < 0.05 &&
    profile.targets.calorieTarget === targets?.calorieTarget &&
    profile.targets.proteinG === targets?.proteinG &&
    profile.targets.carbsG === targets?.carbsG &&
    profile.targets.fatG === targets?.fatG;

  function patch(partial: Partial<ProfileDraft>) {
    setDraft((current) => ({ ...current, ...partial }));
  }

  function changeHeightUnit(next: HeightUnit) {
    if (next === draft.heightUnit) return;
    if (next === 'ft' && resolved.ok) {
      const height = cmToFtIn(resolved.input.heightCm);
      patch({
        heightUnit: next,
        feet: String(height.feet),
        inches: String(height.inches),
        heightCm: trimNum(resolved.input.heightCm),
      });
      return;
    }
    if (next === 'cm') {
      const storedCm = parsePositive(draft.heightCm);
      if (storedCm != null) {
        const rounded = cmToFtIn(storedCm);
        const feet = Number(draft.feet);
        const inches = draft.inches.trim() === '' ? 0 : Number(draft.inches);
        if (feet === rounded.feet && inches === rounded.inches) {
          patch({ heightUnit: next, heightCm: trimNum(storedCm) });
          return;
        }
      }
      if (resolved.ok) {
        patch({ heightUnit: next, heightCm: trimNum(resolved.input.heightCm) });
        return;
      }
    }
    patch({ heightUnit: next });
  }

  function changeWeightUnit(next: WeightUnit) {
    if (next === draft.weightUnit) return;
    if (resolved.ok) {
      patch({
        weightUnit: next,
        weight: trimNum(weightFromKg(resolved.input.weightKg, next)),
      });
      return;
    }
    patch({ weightUnit: next });
  }

  async function onSave() {
    setSubmitted(true);
    if (!resolved.ok || !targets) return;
    setSaving(true);
    try {
      await saveProfileData({
        sex: resolved.input.sex,
        age: resolved.input.age,
        heightCm: resolved.input.heightCm,
        weightKg: resolved.input.weightKg,
        heightUnit: draft.heightUnit,
        weightUnit: draft.weightUnit,
        activity: resolved.input.activity,
        goal: resolved.input.goal,
        targets,
        updatedAt: new Date().toISOString(),
      });
    } catch {
      // The provider surfaces a banner when storage fails.
    } finally {
      setSaving(false);
    }
  }

  const ageError = fieldError(resolved, 'age', draft.age.trim().length > 0, submitted);
  const heightError = fieldError(
    resolved,
    'height',
    draft.heightUnit === 'cm' ? draft.heightCm.trim().length > 0 : draft.feet.trim().length > 0,
    submitted,
  );
  const weightError = fieldError(resolved, 'weight', draft.weight.trim().length > 0, submitted);

  return (
    <Screen
      title="Targets"
      subtitle="A profile and calorie calculator that stays on this phone. Nothing is uploaded."
    >
      <Card>
        <SectionLabel>Sex</SectionLabel>
        <Segmented
          accessibilityLabel="Sex"
          value={draft.sex}
          onChange={(sex) => patch({ sex })}
          options={[
            { value: 'female', label: 'Female' },
            { value: 'male', label: 'Male' },
          ]}
        />
        <Text style={styles.hint}>
          Mifflin–St Jeor publishes separate equations for female and male. The safe calorie floor is{' '}
          {CALORIE_FLOORS.female.toLocaleString('en-US')} kcal for women and{' '}
          {CALORIE_FLOORS.male.toLocaleString('en-US')} kcal for men.
        </Text>
        <Field
          label="Age"
          value={draft.age}
          onChangeText={(age) => patch({ age })}
          suffix="years"
          placeholder="34"
          error={ageError}
        />
      </Card>

      <Card>
        <View style={styles.labelRow}>
          <SectionLabel>Height</SectionLabel>
          <View style={styles.unitSwitch}>
            <Segmented
              accessibilityLabel="Height unit"
              value={draft.heightUnit}
              onChange={changeHeightUnit}
              options={[
                { value: 'cm', label: 'cm' },
                { value: 'ft', label: 'ft/in' },
              ]}
            />
          </View>
        </View>
        {draft.heightUnit === 'cm' ? (
          <Field
            label="Height"
            value={draft.heightCm}
            onChangeText={(heightCm) => patch({ heightCm })}
            suffix="cm"
            placeholder="165"
            error={heightError}
          />
        ) : (
          <View style={styles.split}>
            <View style={styles.splitItem}>
              <Field
                label="Feet"
                value={draft.feet}
                onChangeText={(feet) => patch({ feet })}
                suffix="ft"
                placeholder="5"
                error={heightError}
              />
            </View>
            <View style={styles.splitItem}>
              <Field
                label="Inches"
                value={draft.inches}
                onChangeText={(inches) => patch({ inches })}
                suffix="in"
                placeholder="5"
              />
            </View>
          </View>
        )}
      </Card>

      <Card>
        <View style={styles.labelRow}>
          <SectionLabel>Current weight</SectionLabel>
          <View style={styles.unitSwitch}>
            <Segmented
              accessibilityLabel="Weight unit"
              value={draft.weightUnit}
              onChange={changeWeightUnit}
              options={[
                { value: 'kg', label: 'kg' },
                { value: 'lb', label: 'lb' },
              ]}
            />
          </View>
        </View>
        <Field
          label="Current weight"
          value={draft.weight}
          onChangeText={(weight) => patch({ weight })}
          suffix={draft.weightUnit}
          placeholder={draft.weightUnit === 'kg' ? '62' : '137'}
          error={weightError}
        />
      </Card>

      <View style={styles.block}>
        <SectionLabel>Activity level</SectionLabel>
        {ACTIVITY_LEVELS.map((level) => {
          const selected = draft.activity === level.id;
          return (
            <Pressable
              key={level.id}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => patch({ activity: level.id })}
              style={[styles.choice, selected && styles.choiceOn]}
            >
              <View style={styles.choiceText}>
                <Text style={styles.choiceTitle}>{level.label}</Text>
                <Text style={styles.choiceHint}>{level.hint}</Text>
              </View>
              <Text style={[styles.choiceMeta, selected && styles.choiceMetaOn]}>× {level.factor}</Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.block}>
        <SectionLabel>Goal pace</SectionLabel>
        <View style={styles.chips}>
          {GOAL_PACES.map((goal) => {
            const selected = draft.goal === goal.id;
            return (
              <Pressable
                key={goal.id}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                onPress={() => patch({ goal: goal.id })}
                style={[styles.chip, selected && styles.chipOn]}
              >
                <Text style={[styles.chipLabel, selected && styles.chipLabelOn]}>{goal.label}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {targets && resolved.ok ? (
        <Results
          targets={targets}
          weightUnit={draft.weightUnit}
          sex={resolved.input.sex}
        />
      ) : (
        <Card>
          <Text style={styles.emptyTitle}>Your targets will show up here</Text>
          <Text style={styles.hint}>
            Add age, height, and weight. Maintenance calories, a daily target, and protein, carb, and fat
            grams update as you type.
          </Text>
        </Card>
      )}

      <Button
        label={saving ? 'Saving…' : savedMatch ? 'Saved on this device' : 'Save profile & targets'}
        onPress={() => void onSave()}
        disabled={saving || savedMatch}
      />
      {profile ? (
        <Text style={styles.savedAt}>
          Last saved {new Date(profile.updatedAt).toLocaleString()}
        </Text>
      ) : null}
    </Screen>
  );
}

function Results({
  targets,
  weightUnit,
  sex,
}: {
  targets: ReturnType<typeof calculateTargets>;
  weightUnit: WeightUnit;
  sex: Sex;
}) {
  return (
    <Card>
      <SectionLabel>Calculated targets</SectionLabel>
      <View style={styles.statGrid}>
        <Stat label="BMI" value={targets.bmi.toFixed(1)} detail={targets.bmiCategory} />
        <Stat
          label="Healthy range"
          value={`${formatWeight(targets.healthyMinKg, weightUnit, 1)} – ${formatWeight(targets.healthyMaxKg, weightUnit, 1)}`}
          detail="BMI 18.5–24.9"
        />
      </View>
      <View style={styles.statGrid}>
        <Stat label="Maintenance" value={formatKcal(targets.tdee)} detail={`BMR ${formatKcal(targets.bmr)}`} />
        <Stat label="Goal change" value={formatSignedKcal(targets.adjustmentKcal)} detail="From maintenance" />
      </View>
      <View style={styles.targetHero}>
        <Text style={styles.targetCaption}>Daily calorie target</Text>
        <Text style={styles.targetValue}>{targets.calorieTarget.toLocaleString('en-US')}</Text>
        <Text style={styles.targetUnit}>kcal</Text>
      </View>
      {targets.calorieFloorApplied ? (
        <Notice tone="warn">
          {`The pace you chose comes out to ${targets.rawCalorieTarget.toLocaleString('en-US')} kcal. It was raised to the ${targets.calorieFloor.toLocaleString('en-US')} kcal floor for ${sex === 'female' ? 'women' : 'men'}.`}
        </Notice>
      ) : null}
      <View style={styles.macroRow}>
        <MacroPill label="Protein" value={`${targets.proteinG} g`} color={colors.protein} />
        <MacroPill label="Carbs" value={`${targets.carbsG} g`} color={colors.carbs} />
        <MacroPill label="Fat" value={`${targets.fatG} g`} color={colors.fat} />
      </View>
      {targets.macrosAdjusted ? (
        <Text style={styles.hint}>
          Protein starts at 1.8 g/kg and fat at 0.8 g/kg. They were reduced so the grams fit inside this
          calorie target. Carbs fill whatever is left.
        </Text>
      ) : (
        <Text style={styles.hint}>
          Protein is 1.8 g per kg of body weight, fat is 0.8 g per kg, and carbs fill the remaining
          calories. Grams are rounded.
        </Text>
      )}
    </Card>
  );
}

function Stat({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statDetail}>{detail}</Text>
    </View>
  );
}

function MacroPill({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <View style={styles.pill}>
      <View style={[styles.pillDot, { backgroundColor: color }]} />
      <Text style={styles.pillLabel}>{label}</Text>
      <Text style={styles.pillValue}>{value}</Text>
    </View>
  );
}

function fieldError(
  resolved: ReturnType<typeof resolveDraft>,
  key: 'age' | 'height' | 'weight',
  hasValue: boolean,
  submitted: boolean,
): string | undefined {
  if (resolved.ok) return undefined;
  const message = resolved.errors[key];
  if (!message) return undefined;
  if (submitted || hasValue) return message;
  return undefined;
}

const styles = StyleSheet.create({
  hint: {
    color: colors.muted,
    fontSize: 13,
    lineHeight: 19,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  unitSwitch: {
    width: 148,
  },
  split: {
    flexDirection: 'row',
    gap: 12,
  },
  splitItem: {
    flex: 1,
  },
  block: {
    gap: 8,
  },
  choice: {
    backgroundColor: colors.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  choiceOn: {
    borderColor: colors.accent,
    backgroundColor: colors.accentSoft,
  },
  choiceText: {
    flex: 1,
    gap: 2,
  },
  choiceTitle: {
    color: colors.ink,
    fontSize: 16,
    fontWeight: '700',
  },
  choiceHint: {
    color: colors.muted,
    fontSize: 13,
  },
  choiceMeta: {
    color: colors.muted,
    fontSize: 13,
    fontWeight: '700',
  },
  choiceMetaOn: {
    color: colors.accent,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.card,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  chipOn: {
    backgroundColor: colors.ink,
    borderColor: colors.ink,
  },
  chipLabel: {
    color: colors.ink,
    fontSize: 14,
    fontWeight: '600',
  },
  chipLabelOn: {
    color: colors.white,
  },
  emptyTitle: {
    color: colors.ink,
    fontSize: 18,
    fontWeight: '700',
  },
  statGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  stat: {
    flex: 1,
    backgroundColor: '#FFFcf8',
    borderRadius: 14,
    padding: 12,
    gap: 2,
  },
  statLabel: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  statValue: {
    color: colors.ink,
    fontSize: 16,
    fontWeight: '700',
  },
  statDetail: {
    color: colors.muted,
    fontSize: 12,
  },
  targetHero: {
    alignItems: 'center',
    paddingVertical: 8,
    gap: 2,
  },
  targetCaption: {
    color: colors.muted,
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  targetValue: {
    color: colors.ink,
    fontSize: 56,
    fontWeight: '700',
    letterSpacing: -1.5,
    lineHeight: 62,
  },
  targetUnit: {
    color: colors.muted,
    fontSize: 16,
    fontWeight: '600',
  },
  macroRow: {
    flexDirection: 'row',
    gap: 8,
  },
  pill: {
    flex: 1,
    borderRadius: 14,
    backgroundColor: colors.track,
    padding: 10,
    gap: 2,
  },
  pillDot: {
    width: 8,
    height: 8,
    borderRadius: 99,
    marginBottom: 4,
  },
  pillLabel: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: '600',
  },
  pillValue: {
    color: colors.ink,
    fontSize: 16,
    fontWeight: '700',
  },
  savedAt: {
    color: colors.muted,
    fontSize: 13,
    textAlign: 'center',
    marginTop: -8,
  },
});
