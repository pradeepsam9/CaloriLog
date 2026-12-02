import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, Card, DateSwitcher, Field, MacroBar, Notice, SectionLabel } from '../../components/ui';
import { useAppData } from '../../context/AppDataContext';
import { formatDateKey, shiftDateKey, todayKey } from '../../lib/dates';
import { confirmAction, notify } from '../../lib/dialog';
import { formatAmount } from '../../lib/format';
import { STAPLE_FOODS, scaleFood, sumNutrition, type StapleFood } from '../../lib/foods';
import { parsePositive } from '../../lib/units';
import type { LogEntry } from '../../types';
import { colors, shadow } from '../../theme';

export default function LogScreen() {
  const { profile, logs, addEntry, removeEntry, copyPreviousDay } = useAppData();
  const [date, setDate] = useState(todayKey());
  const [servings, setServings] = useState<Record<string, string>>({});
  const [copying, setCopying] = useState(false);
  const [custom, setCustom] = useState({
    name: '',
    calories: '',
    protein: '',
    carbs: '',
    fat: '',
  });
  const [customError, setCustomError] = useState<string | null>(null);

  const entries = useMemo(() => logs[date] ?? [], [logs, date]);
  const totals = useMemo(() => sumNutrition(entries), [entries]);
  const targets = profile?.targets ?? null;
  const isToday = date === todayKey();

  function servingValue(id: string): string {
    return servings[id] ?? '1';
  }

  function setServing(id: string, value: string) {
    setServings((current) => ({ ...current, [id]: value }));
  }

  function bumpServing(id: string, delta: number) {
    const current = parsePositive(servingValue(id)) ?? 1;
    const next = Math.round((current + delta) * 10) / 10;
    const clamped = Math.min(20, Math.max(0.5, next));
    setServing(id, String(clamped));
  }

  async function addFood(food: StapleFood) {
    const count = parsePositive(servingValue(food.id));
    if (count == null || count < 0.25 || count > 20) {
      notify('Check the serving', 'Enter a serving from 0.25 to 20.');
      return;
    }
    const scaled = scaleFood(food, count);
    try {
      await addEntry(date, { ...scaled, source: 'staple' });
    } catch {
      // Storage errors surface in the root banner.
    }
  }

  async function addCustom() {
    const name = custom.name.trim();
    const calories = parseMacro(custom.calories);
    const protein = parseMacro(custom.protein);
    const carbs = parseMacro(custom.carbs);
    const fat = parseMacro(custom.fat);
    if (!name) {
      setCustomError('Name this meal.');
      return;
    }
    if (name.length > 60) {
      setCustomError('Keep the name under 60 characters.');
      return;
    }
    if (calories == null || protein == null || carbs == null || fat == null) {
      setCustomError('Enter calories and macros as numbers, 0 or higher.');
      return;
    }
    if (calories === 0 && protein === 0 && carbs === 0 && fat === 0) {
      setCustomError('Add calories or at least one macro.');
      return;
    }
    if (calories > 10000 || protein > 1000 || carbs > 1000 || fat > 1000) {
      setCustomError('That entry is unusually large. Split it into smaller meals.');
      return;
    }
    setCustomError(null);
    try {
      await addEntry(date, {
        name,
        calories: Math.round(calories),
        protein,
        carbs,
        fat,
        source: 'custom',
      });
      setCustom({ name: '', calories: '', protein: '', carbs: '', fat: '' });
    } catch {
      // Storage errors surface in the root banner.
    }
  }

  function onCopy() {
    const previous = shiftDateKey(date, -1);
    const run = async () => {
      setCopying(true);
      try {
        const result = await copyPreviousDay(date);
        if (result.copied === 0) {
          notify('Nothing to copy', `No meals were logged on ${formatDateKey(previous)}.`);
        }
      } catch {
        // Storage errors surface in the root banner.
      } finally {
        setCopying(false);
      }
    };

    if (entries.length > 0) {
      confirmAction(
        'Add those meals?',
        `This day already has food logged. Copying adds ${formatDateKey(previous)} on top of it.`,
        'Copy',
        () => void run(),
      );
      return;
    }
    void run();
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        stickyHeaderIndices={[1]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Text style={styles.brand}>CaloriLog</Text>
          <Text style={styles.title}>{isToday ? 'Today' : formatDateKey(date)}</Text>
          <Text style={styles.subtitle}>Log what you eat and watch it against your saved targets.</Text>
        </View>

        <View style={styles.sticky}>
          <Card>
            <DateSwitcher date={date} onChange={setDate} />
            {!targets ? (
              <Notice tone="warn">Save a profile on the Targets tab to compare this log with a daily goal.</Notice>
            ) : null}
            <MacroBar
              label="Calories"
              consumed={totals.calories}
              target={targets?.calorieTarget ?? null}
              unit="kcal"
              color={colors.calories}
            />
            <MacroBar
              label="Protein"
              consumed={totals.protein}
              target={targets?.proteinG ?? null}
              unit="g"
              color={colors.protein}
              decimals={1}
            />
            <MacroBar
              label="Carbs"
              consumed={totals.carbs}
              target={targets?.carbsG ?? null}
              unit="g"
              color={colors.carbs}
              decimals={1}
            />
            <MacroBar
              label="Fat"
              consumed={totals.fat}
              target={targets?.fatG ?? null}
              unit="g"
              color={colors.fat}
              decimals={1}
            />
          </Card>
        </View>

        <View style={styles.block}>
          <SectionLabel>Logged</SectionLabel>
          {entries.length === 0 ? (
            <Card>
              <Text style={styles.emptyTitle}>Nothing logged for this day</Text>
              <Text style={styles.hint}>Pick a staple, add a custom meal, or copy the previous day.</Text>
            </Card>
          ) : (
            entries.map((entry) => (
              <LoggedRow
                key={entry.id}
                entry={entry}
                onRemove={() => void removeEntry(date, entry.id).catch(() => undefined)}
              />
            ))
          )}
        </View>

        <Button
          label={copying ? 'Copying…' : isToday ? "Copy Yesterday's Meals" : "Copy previous day's meals"}
          tone="secondary"
          disabled={copying}
          onPress={onCopy}
        />

        <View style={styles.block}>
          <SectionLabel>Quick picks</SectionLabel>
          <Text style={styles.hint}>
            Typical values for one serving. Change the serving, then add it. These are estimates, not a
            lab analysis of your food.
          </Text>
          {STAPLE_FOODS.map((food) => (
            <FoodRow
              key={food.id}
              food={food}
              serving={servingValue(food.id)}
              onChangeServing={(value) => setServing(food.id, value)}
              onBump={(delta) => bumpServing(food.id, delta)}
              onAdd={() => void addFood(food)}
            />
          ))}
        </View>

        <Card>
          <SectionLabel>Custom entry</SectionLabel>
          <Field
            label="Meal name"
            value={custom.name}
            onChangeText={(name) => setCustom((current) => ({ ...current, name }))}
            placeholder="Chicken salad"
            keyboard="text"
          />
          <View style={styles.split}>
            <View style={styles.splitItem}>
              <Field
                label="Calories"
                value={custom.calories}
                onChangeText={(calories) => setCustom((current) => ({ ...current, calories }))}
                suffix="kcal"
                placeholder="0"
              />
            </View>
            <View style={styles.splitItem}>
              <Field
                label="Protein"
                value={custom.protein}
                onChangeText={(protein) => setCustom((current) => ({ ...current, protein }))}
                suffix="g"
                placeholder="0"
              />
            </View>
          </View>
          <View style={styles.split}>
            <View style={styles.splitItem}>
              <Field
                label="Carbs"
                value={custom.carbs}
                onChangeText={(carbs) => setCustom((current) => ({ ...current, carbs }))}
                suffix="g"
                placeholder="0"
              />
            </View>
            <View style={styles.splitItem}>
              <Field
                label="Fat"
                value={custom.fat}
                onChangeText={(fat) => setCustom((current) => ({ ...current, fat }))}
                suffix="g"
                placeholder="0"
              />
            </View>
          </View>
          {customError ? <Text style={styles.error}>{customError}</Text> : null}
          <Button label="Add custom meal" onPress={() => void addCustom()} />
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

function parseMacro(value: string): number | null {
  if (!value.trim()) return 0;
  const parsed = parsePositive(value);
  if (parsed != null) return Math.round(parsed * 10) / 10;
  if (value.trim() === '0' || value.trim() === '0.0') return 0;
  const zero = Number(value.trim().replace(',', '.'));
  if (zero === 0) return 0;
  return null;
}

function LoggedRow({ entry, onRemove }: { entry: LogEntry; onRemove: () => void }) {
  return (
    <View style={styles.logRow}>
      <View style={styles.logText}>
        <Text style={styles.logName}>{entry.name}</Text>
        <Text style={styles.hint}>
          {Math.round(entry.calories)} kcal · P {formatAmount(entry.protein)} · C {formatAmount(entry.carbs)} ·
          F {formatAmount(entry.fat)}
        </Text>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${entry.name}`} onPress={onRemove}>
        <Text style={styles.remove}>Remove</Text>
      </Pressable>
    </View>
  );
}

function FoodRow({
  food,
  serving,
  onChangeServing,
  onBump,
  onAdd,
}: {
  food: StapleFood;
  serving: string;
  onChangeServing: (value: string) => void;
  onBump: (delta: number) => void;
  onAdd: () => void;
}) {
  const count = parsePositive(serving);
  const preview = count != null && count > 0 && count <= 20 ? scaleFood(food, count) : null;
  return (
    <View style={styles.food}>
      <View style={styles.foodTop}>
        <View style={styles.logText}>
          <Text style={styles.logName}>{food.name}</Text>
          <Text style={styles.hint}>
            {food.detail} · {food.servingLabel}
          </Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={`Add ${food.name}`} onPress={onAdd} style={styles.add}>
          <Text style={styles.addLabel}>Add</Text>
        </Pressable>
      </View>
      <View style={styles.servingRow}>
        <Pressable accessibilityRole="button" accessibilityLabel="Decrease serving" onPress={() => onBump(-0.5)} style={styles.step}>
          <Text style={styles.stepLabel}>−</Text>
        </Pressable>
        <View style={styles.servingInput}>
          <Field
            label={`${food.name} servings`}
            value={serving}
            onChangeText={onChangeServing}
            suffix="×"
            hideLabel
          />
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Increase serving" onPress={() => onBump(0.5)} style={styles.step}>
          <Text style={styles.stepLabel}>+</Text>
        </Pressable>
      </View>
      <Text style={styles.hint}>
        {preview
          ? `${preview.calories} kcal · P ${formatAmount(preview.protein)} · C ${formatAmount(preview.carbs)} · F ${formatAmount(preview.fat)}`
          : 'Enter a serving from 0.25 to 20.'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 36,
    gap: 16,
  },
  header: {
    gap: 8,
  },
  brand: {
    color: colors.accent,
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  title: {
    color: colors.ink,
    fontSize: 34,
    fontWeight: '700',
    letterSpacing: -0.8,
  },
  subtitle: {
    color: colors.muted,
    fontSize: 16,
    lineHeight: 22,
  },
  sticky: {
    backgroundColor: colors.bg,
    paddingBottom: 4,
  },
  block: {
    gap: 8,
  },
  emptyTitle: {
    color: colors.ink,
    fontSize: 18,
    fontWeight: '700',
  },
  hint: {
    color: colors.muted,
    fontSize: 13,
    lineHeight: 19,
  },
  error: {
    color: colors.danger,
    fontSize: 13,
    lineHeight: 18,
  },
  logRow: {
    backgroundColor: colors.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    ...shadow,
  },
  logText: {
    flex: 1,
    gap: 2,
  },
  logName: {
    color: colors.ink,
    fontSize: 16,
    fontWeight: '700',
  },
  remove: {
    color: colors.danger,
    fontSize: 14,
    fontWeight: '700',
  },
  food: {
    backgroundColor: colors.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 14,
    gap: 8,
  },
  foodTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  add: {
    backgroundColor: colors.ink,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  addLabel: {
    color: colors.white,
    fontSize: 14,
    fontWeight: '700',
  },
  servingRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
  },
  servingInput: {
    flex: 1,
  },
  step: {
    width: 44,
    height: 52,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFcf8',
    marginBottom: 0,
  },
  stepLabel: {
    color: colors.ink,
    fontSize: 22,
    fontWeight: '600',
  },
  split: {
    flexDirection: 'row',
    gap: 12,
  },
  splitItem: {
    flex: 1,
  },
});
