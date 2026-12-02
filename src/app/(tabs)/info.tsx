import { useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { Button, Card, DateSwitcher, Field, Notice, Screen, SectionLabel } from '../../components/ui';
import { useAppData } from '../../context/AppDataContext';
import {
  ACTIVITY_LEVELS,
  BMI_HEALTHY_MAX,
  BMI_HEALTHY_MIN,
  CALORIE_FLOORS,
  FAT_G_PER_KG,
  GOAL_PACES,
  KCAL_PER_KG,
  PROTEIN_G_PER_KG,
  goalAdjustmentKcal,
} from '../../lib/calculations';
import { formatDateKey, todayKey } from '../../lib/dates';
import { confirmAction } from '../../lib/dialog';
import { formatSignedKcal, formatWeight, trimNum } from '../../lib/format';
import { parseBodyWeight, weightFromKg } from '../../lib/units';
import type { WeightEntry, WeightUnit } from '../../types';
import { colors } from '../../theme';

export default function InfoScreen() {
  const { profile, weights, saveWeight, removeWeight } = useAppData();
  const unit: WeightUnit = profile?.weightUnit ?? 'kg';
  const [date, setDate] = useState(todayKey());
  const [weightText, setWeightText] = useState('');
  const [error, setError] = useState<string | undefined>(undefined);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const loadedKey = useRef<string | null>(null);

  const existing = weights.find((entry) => entry.date === date);

  useEffect(() => {
    const key = `${date}|${unit}`;
    if (loadedKey.current === key) return;
    loadedKey.current = key;
    const match = weights.find((entry) => entry.date === date);
    setWeightText(match ? trimNum(weightFromKg(match.weightKg, unit)) : '');
    setError(undefined);
    setMessage(null);
  }, [date, unit, weights]);

  const history = useMemo(() => {
    const sorted = [...weights].sort((a, b) => a.date.localeCompare(b.date));
    return sorted
      .map((entry, index) => {
        const previous = sorted[index - 1];
        return {
          ...entry,
          deltaKg: previous ? entry.weightKg - previous.weightKg : null,
        };
      })
      .reverse();
  }, [weights]);

  const chronological = useMemo(
    () => [...weights].sort((a, b) => a.date.localeCompare(b.date)),
    [weights],
  );
  const trend = chronological.slice(-14);
  const first = chronological[0];
  const latest = chronological[chronological.length - 1];
  const sinceStart = first && latest && first.id !== latest.id ? latest.weightKg - first.weightKg : null;

  async function onSave() {
    const parsed = parseBodyWeight(weightText, unit);
    if (!parsed.ok) {
      setError(parsed.message);
      setMessage(null);
      return;
    }
    setSaving(true);
    try {
      const result = await saveWeight(date, parsed.kg);
      setError(undefined);
      setMessage(result === 'updated' ? 'Updated this check-in.' : 'Check-in saved on this device.');
    } catch {
      setMessage(null);
    } finally {
      setSaving(false);
    }
  }

  function onRemove(entry: WeightEntry) {
    confirmAction(
      'Remove check-in?',
      `${formatDateKey(entry.date)} will be deleted from this phone.`,
      'Remove',
      () => void removeWeight(entry.id).catch(() => undefined),
      true,
    );
  }

  return (
    <Screen
      title="Info"
      subtitle="Weigh in when you want, then read how the calorie math is done."
    >
      <Card>
        <SectionLabel>Weight check-in</SectionLabel>
        <DateSwitcher date={date} onChange={setDate} />
        <Field
          label="Weight"
          value={weightText}
          onChangeText={setWeightText}
          suffix={unit}
          placeholder={unit === 'kg' ? '62.0' : '136.7'}
          error={error}
        />
        <Button
          label={saving ? 'Saving…' : existing ? 'Update check-in' : 'Save check-in'}
          onPress={() => void onSave()}
          disabled={saving}
        />
        {message ? <Notice tone="info">{message}</Notice> : null}
        <Text style={styles.hint}>
          Check-ins are a history. Change Current Weight on the Targets tab when you want new calorie
          targets. Units follow the profile, or kilograms until you save one.
        </Text>
      </Card>

      <Card>
        <SectionLabel>Trend</SectionLabel>
        {latest == null ? (
          <Text style={styles.hint}>No check-ins yet. Your first one will start the history.</Text>
        ) : (
          <>
            <View style={styles.summaryRow}>
              <SummaryStat label="Latest" value={formatWeight(latest.weightKg, unit)} />
              <SummaryStat
                label="Since first"
                value={sinceStart == null ? '—' : signedWeight(sinceStart, unit)}
              />
              <SummaryStat label="Entries" value={String(chronological.length)} />
            </View>
            {trend.length < 2 ? (
              <Text style={styles.hint}>Add another check-in to see the trend.</Text>
            ) : (
              <Trend entries={trend} />
            )}
          </>
        )}
      </Card>

      <View style={styles.block}>
        <SectionLabel>History</SectionLabel>
        {history.length === 0 ? (
          <Card>
            <Text style={styles.emptyTitle}>Nothing saved yet</Text>
            <Text style={styles.hint}>Each date keeps one weight. Saving again on the same day updates it.</Text>
          </Card>
        ) : (
          history.map((entry) => (
            <View key={entry.id} style={styles.historyRow}>
              <View style={styles.historyText}>
                <Text style={styles.historyDate}>{formatDateKey(entry.date)}</Text>
                <Text style={styles.historyWeight}>{formatWeight(entry.weightKg, unit)}</Text>
              </View>
              <Text style={styles.delta}>{entry.deltaKg == null ? 'First' : signedWeight(entry.deltaKg, unit)}</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Remove check-in from ${formatDateKey(entry.date)}`}
                onPress={() => onRemove(entry)}
              >
                <Text style={styles.remove}>Remove</Text>
              </Pressable>
            </View>
          ))
        )}
      </View>

      <Card>
        <SectionLabel>How it is calculated</SectionLabel>
        <Text style={styles.body}>
          Maintenance calories use the Mifflin–St Jeor equation. Resting burn, called BMR, is:
        </Text>
        <Text style={styles.formula}>Women: 10×kg + 6.25×cm − 5×age − 161</Text>
        <Text style={styles.formula}>Men: 10×kg + 6.25×cm − 5×age + 5</Text>
        <Text style={styles.body}>
          Daily maintenance, often called TDEE, multiplies that BMR by an activity factor:
        </Text>
        {ACTIVITY_LEVELS.map((level) => (
          <Text key={level.id} style={styles.listItem}>
            {level.label} × {level.factor} — {level.hint}
          </Text>
        ))}
        <Text style={styles.body}>
          Goal pace shifts maintenance by about {KCAL_PER_KG.toLocaleString('en-US')} kcal per kilogram of
          body weight (the usual 3,500 kcal per pound), spread across 7 days:
        </Text>
        {GOAL_PACES.map((goal) => (
          <Text key={goal.id} style={styles.listItem}>
            {goal.label}: {formatSignedKcal(goalAdjustmentKcal(goal.id))} per day
          </Text>
        ))}
        <Text style={styles.body}>
          The daily target never goes below {CALORIE_FLOORS.female.toLocaleString('en-US')} kcal for women or{' '}
          {CALORIE_FLOORS.male.toLocaleString('en-US')} kcal for men. If the pace would land lower, CaloriLog
          raises it to that floor.
        </Text>
        <Text style={styles.body}>
          Healthy weight range uses BMI {BMI_HEALTHY_MIN}–{BMI_HEALTHY_MAX}: weight in kilograms = BMI ×
          height in meters squared.
        </Text>
        <Text style={styles.body}>
          Protein is {PROTEIN_G_PER_KG} g per kg of the weight you entered. Fat is {FAT_G_PER_KG} g per kg.
          Carbohydrates fill the remaining calories, using 4 kcal per gram of protein and carbs and 9 kcal
          per gram of fat. If protein and fat would exceed the calorie target, fat is reduced first (kept
          near 20% of calories when it fits) and protein is lowered only after that. Grams are rounded to
          the nearest whole number.
        </Text>
      </Card>

      <Card style={styles.disclaimer}>
        <SectionLabel>Disclaimer</SectionLabel>
        <Text style={styles.body}>
          CaloriLog is for general fitness and educational tracking only. Every number in this app is an
          estimate, not a measurement of your metabolism. It is not medical, dietetic, or nutritional
          advice, and it is not a diagnosis or a treatment plan. Talk with a qualified clinician before
          changing how you eat, especially if you are pregnant, under 18, managing an illness, or have a
          history of disordered eating.
        </Text>
      </Card>
    </Screen>
  );
}

function SummaryStat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.summaryStat}>
      <Text style={styles.summaryLabel}>{label}</Text>
      <Text style={styles.summaryValue}>{value}</Text>
    </View>
  );
}

function Trend({ entries }: { entries: WeightEntry[] }) {
  const values = entries.map((entry) => entry.weightKg);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = Math.max(max - min, 0.4);
  return (
    <View>
      <View style={styles.chart}>
        {entries.map((entry, index) => {
          const height = 18 + ((entry.weightKg - min) / span) * 78;
          const last = index === entries.length - 1;
          return (
            <View key={entry.id} style={styles.barSlot}>
              <View style={[styles.bar, { height, backgroundColor: last ? colors.accent : '#F0B48A' }]} />
            </View>
          );
        })}
      </View>
      <View style={styles.chartLabels}>
        <Text style={styles.hint}>{formatDateKey(entries[0].date)}</Text>
        <Text style={styles.hint}>{formatDateKey(entries[entries.length - 1].date)}</Text>
      </View>
    </View>
  );
}

function signedWeight(deltaKg: number, unit: WeightUnit): string {
  const amount = weightFromKg(Math.abs(deltaKg), unit);
  const rounded = Math.round(amount * 10) / 10;
  const text = Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
  const suffix = unit === 'lb' ? 'lb' : 'kg';
  if (rounded === 0) return `0 ${suffix}`;
  return `${deltaKg > 0 ? '+' : '−'}${text} ${suffix}`;
}

const styles = StyleSheet.create({
  hint: {
    color: colors.muted,
    fontSize: 13,
    lineHeight: 19,
  },
  body: {
    color: colors.ink,
    fontSize: 15,
    lineHeight: 22,
  },
  formula: {
    color: colors.ink,
    fontSize: 13,
    lineHeight: 20,
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
    backgroundColor: colors.track,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    overflow: 'hidden',
  },
  listItem: {
    color: colors.ink,
    fontSize: 14,
    lineHeight: 20,
  },
  disclaimer: {
    backgroundColor: '#FFF7ED',
    borderColor: '#FED7AA',
  },
  block: {
    gap: 8,
  },
  emptyTitle: {
    color: colors.ink,
    fontSize: 18,
    fontWeight: '700',
  },
  summaryRow: {
    flexDirection: 'row',
    gap: 8,
  },
  summaryStat: {
    flex: 1,
    backgroundColor: '#FFFcf8',
    borderRadius: 14,
    padding: 10,
    gap: 4,
  },
  summaryLabel: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  summaryValue: {
    color: colors.ink,
    fontSize: 14,
    fontWeight: '700',
  },
  chart: {
    height: 110,
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 6,
  },
  barSlot: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  bar: {
    borderRadius: 7,
    minHeight: 8,
  },
  chartLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  historyRow: {
    backgroundColor: colors.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  historyText: {
    flex: 1,
    gap: 2,
  },
  historyDate: {
    color: colors.muted,
    fontSize: 13,
  },
  historyWeight: {
    color: colors.ink,
    fontSize: 16,
    fontWeight: '700',
  },
  delta: {
    color: colors.ink,
    fontSize: 13,
    fontWeight: '600',
  },
  remove: {
    color: colors.danger,
    fontSize: 14,
    fontWeight: '700',
  },
});
