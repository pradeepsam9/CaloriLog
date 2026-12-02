import { ReactNode } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { formatDateKey, shiftDateKey, todayKey } from '../lib/dates';
import { colors, shadow } from '../theme';

export function Screen({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Text style={styles.brand}>CaloriLog</Text>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.subtitle}>{subtitle}</Text>
        </View>
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function SectionLabel({ children }: { children: string }) {
  return <Text style={styles.sectionLabel}>{children}</Text>;
}

export function Field({
  label,
  value,
  onChangeText,
  suffix,
  error,
  placeholder,
  keyboard = 'decimal',
  hideLabel = false,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  suffix?: string;
  error?: string;
  placeholder?: string;
  keyboard?: 'decimal' | 'text';
  hideLabel?: boolean;
}) {
  return (
    <View style={styles.fieldWrap}>
      {hideLabel ? null : <Text style={styles.fieldLabel}>{label}</Text>}
      <View style={[styles.fieldBox, error ? styles.fieldBoxError : null]}>
        <TextInput
          value={value}
          onChangeText={onChangeText}
          keyboardType={keyboard === 'text' ? 'default' : 'decimal-pad'}
          placeholder={placeholder}
          placeholderTextColor="#A8A29E"
          style={styles.fieldInput}
          accessibilityLabel={label}
        />
        {suffix ? <Text style={styles.suffix}>{suffix}</Text> : null}
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  accessibilityLabel,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  accessibilityLabel: string;
}) {
  return (
    <View style={styles.segment} accessibilityRole="tablist" accessibilityLabel={accessibilityLabel}>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            onPress={() => onChange(option.value)}
            style={[styles.segmentItem, selected && styles.segmentItemOn]}
          >
            <Text style={[styles.segmentLabel, selected && styles.segmentLabelOn]}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Button({
  label,
  onPress,
  disabled,
  tone = 'primary',
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  tone?: 'primary' | 'secondary' | 'ghost';
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        tone === 'primary' && styles.buttonPrimary,
        tone === 'secondary' && styles.buttonSecondary,
        tone === 'ghost' && styles.buttonGhost,
        disabled && styles.buttonDisabled,
        pressed && !disabled && styles.buttonPressed,
      ]}
    >
      <Text
        style={[
          styles.buttonLabel,
          tone === 'primary' && styles.buttonLabelPrimary,
          tone === 'secondary' && styles.buttonLabelSecondary,
          tone === 'ghost' && styles.buttonLabelGhost,
          disabled && styles.buttonLabelDisabled,
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function MacroBar({
  label,
  consumed,
  target,
  unit,
  color,
  decimals = 0,
}: {
  label: string;
  consumed: number;
  target: number | null;
  unit: string;
  color: string;
  decimals?: number;
}) {
  const hasTarget = target != null && target > 0;
  const ratio = hasTarget ? consumed / target : 0;
  const over = hasTarget && consumed > target;
  const width = hasTarget ? Math.min(Math.max(ratio, consumed > 0 ? 0.03 : 0), 1) * 100 : 0;
  const fill = over ? colors.danger : color;
  const consumedLabel = formatBar(consumed, decimals);
  const targetLabel = hasTarget ? formatBar(target, decimals) : '—';

  return (
    <View
      style={styles.barBlock}
      accessibilityRole="progressbar"
      accessibilityLabel={`${label}, ${consumedLabel} of ${targetLabel} ${unit}`}
      accessibilityValue={
        hasTarget ? { min: 0, max: target, now: Math.min(consumed, target) } : undefined
      }
    >
      <View style={styles.barHeader}>
        <Text style={styles.barLabel}>{label}</Text>
        <Text style={[styles.barValue, over && styles.barValueOver]}>
          {consumedLabel}
          <Text style={styles.barTarget}>
            {' '}
            / {targetLabel} {unit}
          </Text>
        </Text>
      </View>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${width}%`, backgroundColor: fill }]} />
      </View>
    </View>
  );
}

function formatBar(value: number, decimals: number): string {
  if (decimals === 0) return Math.round(value).toLocaleString('en-US');
  const rounded = Math.round(value * 10) / 10;
  return Number.isInteger(rounded) ? rounded.toLocaleString('en-US') : rounded.toFixed(1);
}

export function DateSwitcher({
  date,
  onChange,
}: {
  date: string;
  onChange: (date: string) => void;
}) {
  const isToday = date === todayKey();
  return (
    <View style={styles.dateRow}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Previous day"
        onPress={() => onChange(shiftDateKey(date, -1))}
        style={styles.dateArrow}
      >
        <Text style={styles.dateArrowLabel}>‹</Text>
      </Pressable>
      <View style={styles.dateCenter}>
        <Text style={styles.dateLabel}>{isToday ? 'Today' : formatDateKey(date)}</Text>
        {isToday ? <Text style={styles.dateSub}>{formatDateKey(date)}</Text> : null}
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Next day"
        onPress={() => onChange(shiftDateKey(date, 1))}
        style={styles.dateArrow}
      >
        <Text style={styles.dateArrowLabel}>›</Text>
      </Pressable>
      {isToday ? null : (
        <Pressable accessibilityRole="button" onPress={() => onChange(todayKey())} style={styles.todayChip}>
          <Text style={styles.todayChipLabel}>Today</Text>
        </Pressable>
      )}
    </View>
  );
}

export function Notice({ tone, children }: { tone: 'info' | 'warn'; children: string }) {
  return (
    <View style={[styles.notice, tone === 'warn' ? styles.noticeWarn : styles.noticeInfo]}>
      <Text style={[styles.noticeText, tone === 'warn' ? styles.noticeTextWarn : styles.noticeTextInfo]}>
        {children}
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
    gap: 6,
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
  card: {
    backgroundColor: colors.card,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 16,
    gap: 12,
    ...shadow,
  },
  sectionLabel: {
    color: colors.muted,
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  fieldWrap: {
    gap: 6,
  },
  fieldLabel: {
    color: colors.ink,
    fontSize: 14,
    fontWeight: '600',
  },
  fieldBox: {
    minHeight: 52,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: '#FFFcf8',
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  fieldBoxError: {
    borderColor: colors.danger,
  },
  fieldInput: {
    flex: 1,
    color: colors.ink,
    fontSize: 17,
    paddingVertical: 12,
  },
  suffix: {
    color: colors.muted,
    fontSize: 15,
    fontWeight: '600',
  },
  error: {
    color: colors.danger,
    fontSize: 13,
    lineHeight: 18,
  },
  segment: {
    flexDirection: 'row',
    backgroundColor: colors.track,
    borderRadius: 14,
    padding: 4,
    gap: 4,
  },
  segmentItem: {
    flex: 1,
    minHeight: 40,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  segmentItemOn: {
    backgroundColor: colors.card,
    ...shadow,
  },
  segmentLabel: {
    color: colors.muted,
    fontSize: 14,
    fontWeight: '600',
  },
  segmentLabelOn: {
    color: colors.ink,
  },
  button: {
    minHeight: 52,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  buttonPrimary: {
    backgroundColor: colors.ink,
  },
  buttonSecondary: {
    backgroundColor: colors.accentSoft,
  },
  buttonGhost: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: colors.line,
  },
  buttonDisabled: {
    backgroundColor: '#E7E5E4',
    borderColor: '#E7E5E4',
  },
  buttonPressed: {
    opacity: 0.85,
  },
  buttonLabel: {
    fontSize: 16,
    fontWeight: '700',
  },
  buttonLabelPrimary: {
    color: colors.white,
  },
  buttonLabelSecondary: {
    color: colors.accent,
  },
  buttonLabelGhost: {
    color: colors.ink,
  },
  buttonLabelDisabled: {
    color: '#A8A29E',
  },
  barBlock: {
    gap: 6,
  },
  barHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    gap: 12,
  },
  barLabel: {
    color: colors.ink,
    fontSize: 14,
    fontWeight: '700',
  },
  barValue: {
    color: colors.ink,
    fontSize: 14,
    fontWeight: '700',
  },
  barValueOver: {
    color: colors.danger,
  },
  barTarget: {
    color: colors.muted,
    fontWeight: '500',
  },
  track: {
    height: 8,
    borderRadius: 99,
    backgroundColor: colors.track,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 99,
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dateArrow: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateArrowLabel: {
    color: colors.ink,
    fontSize: 24,
    lineHeight: 28,
    fontWeight: '500',
  },
  dateCenter: {
    flex: 1,
    alignItems: 'center',
  },
  dateLabel: {
    color: colors.ink,
    fontSize: 16,
    fontWeight: '700',
  },
  dateSub: {
    color: colors.muted,
    fontSize: 13,
  },
  todayChip: {
    borderRadius: 999,
    backgroundColor: colors.accentSoft,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  todayChipLabel: {
    color: colors.accent,
    fontSize: 13,
    fontWeight: '700',
  },
  notice: {
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  noticeInfo: {
    backgroundColor: colors.goodSoft,
  },
  noticeWarn: {
    backgroundColor: colors.accentSoft,
  },
  noticeText: {
    fontSize: 14,
    lineHeight: 20,
  },
  noticeTextInfo: {
    color: colors.good,
  },
  noticeTextWarn: {
    color: '#9A3412',
  },
});
