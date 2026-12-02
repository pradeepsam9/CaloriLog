import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { shiftDateKey } from '../lib/dates';
import { createId } from '../lib/id';
import { loadLogs, loadProfile, loadWeights, saveLogs, saveProfile, saveWeights } from '../lib/storage';
import type { LogEntry, SavedProfile, WeightEntry } from '../types';

type AppData = {
  ready: boolean;
  error: string | null;
  profile: SavedProfile | null;
  logs: Record<string, LogEntry[]>;
  weights: WeightEntry[];
  saveProfileData: (profile: SavedProfile) => Promise<void>;
  addEntry: (date: string, entry: Omit<LogEntry, 'id'>) => Promise<void>;
  removeEntry: (date: string, id: string) => Promise<void>;
  copyPreviousDay: (date: string) => Promise<{ copied: number }>;
  saveWeight: (date: string, weightKg: number) => Promise<'created' | 'updated'>;
  removeWeight: (id: string) => Promise<void>;
};

const AppDataContext = createContext<AppData | null>(null);

export function AppDataProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [profile, setProfile] = useState<SavedProfile | null>(null);
  const [logs, setLogs] = useState<Record<string, LogEntry[]>>({});
  const [weights, setWeights] = useState<WeightEntry[]>([]);
  const logsRef = useRef(logs);
  const weightsRef = useRef(weights);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [storedProfile, storedLogs, storedWeights] = await Promise.all([
          loadProfile(),
          loadLogs(),
          loadWeights(),
        ]);
        if (cancelled) return;
        logsRef.current = storedLogs;
        weightsRef.current = storedWeights;
        setProfile(storedProfile);
        setLogs(storedLogs);
        setWeights(storedWeights);
      } catch {
        if (!cancelled) setError('Could not read saved data on this device.');
      } finally {
        if (!cancelled) setReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const fail = useCallback((message: string) => {
    setError(message);
  }, []);

  const saveProfileData = useCallback(
    async (next: SavedProfile) => {
      try {
        await saveProfile(next);
        setProfile(next);
        setError(null);
      } catch {
        fail('Could not save your profile on this device.');
        throw new Error('save-profile-failed');
      }
    },
    [fail],
  );

  const addEntry = useCallback(
    async (date: string, entry: Omit<LogEntry, 'id'>) => {
      const item: LogEntry = { ...entry, id: createId() };
      const next = {
        ...logsRef.current,
        [date]: [...(logsRef.current[date] ?? []), item],
      };
      logsRef.current = next;
      setLogs(next);
      try {
        await saveLogs(next);
        setError(null);
      } catch {
        fail('Could not save this meal on this device.');
        throw new Error('save-log-failed');
      }
    },
    [fail],
  );

  const removeEntry = useCallback(
    async (date: string, id: string) => {
      const remaining = (logsRef.current[date] ?? []).filter((entry) => entry.id !== id);
      const next = { ...logsRef.current };
      if (remaining.length === 0) delete next[date];
      else next[date] = remaining;
      logsRef.current = next;
      setLogs(next);
      try {
        await saveLogs(next);
        setError(null);
      } catch {
        fail('Could not update today’s log on this device.');
        throw new Error('delete-log-failed');
      }
    },
    [fail],
  );

  const copyPreviousDay = useCallback(
    async (date: string) => {
      const previous = shiftDateKey(date, -1);
      const source = logsRef.current[previous] ?? [];
      if (source.length === 0) return { copied: 0 };
      const clones: LogEntry[] = source.map((entry) => ({
        ...entry,
        id: createId(),
        source: 'copy',
      }));
      const next = {
        ...logsRef.current,
        [date]: [...(logsRef.current[date] ?? []), ...clones],
      };
      logsRef.current = next;
      setLogs(next);
      try {
        await saveLogs(next);
        setError(null);
      } catch {
        fail('Could not copy meals on this device.');
        throw new Error('copy-log-failed');
      }
      return { copied: clones.length };
    },
    [fail],
  );

  const saveWeight = useCallback(
    async (date: string, weightKg: number) => {
      const existing = weightsRef.current.find((entry) => entry.date === date);
      const next = existing
        ? weightsRef.current.map((entry) => (entry.date === date ? { ...entry, weightKg } : entry))
        : [...weightsRef.current, { id: createId(), date, weightKg }];
      weightsRef.current = next;
      setWeights(next);
      try {
        await saveWeights(next);
        setError(null);
      } catch {
        fail('Could not save this check-in on this device.');
        throw new Error('save-weight-failed');
      }
      return existing ? 'updated' : 'created';
    },
    [fail],
  );

  const removeWeight = useCallback(
    async (id: string) => {
      const next = weightsRef.current.filter((entry) => entry.id !== id);
      weightsRef.current = next;
      setWeights(next);
      try {
        await saveWeights(next);
        setError(null);
      } catch {
        fail('Could not update weight history on this device.');
        throw new Error('delete-weight-failed');
      }
    },
    [fail],
  );

  const value = useMemo<AppData>(
    () => ({
      ready,
      error,
      profile,
      logs,
      weights,
      saveProfileData,
      addEntry,
      removeEntry,
      copyPreviousDay,
      saveWeight,
      removeWeight,
    }),
    [
      ready,
      error,
      profile,
      logs,
      weights,
      saveProfileData,
      addEntry,
      removeEntry,
      copyPreviousDay,
      saveWeight,
      removeWeight,
    ],
  );

  return <AppDataContext.Provider value={value}>{children}</AppDataContext.Provider>;
}

export function useAppData(): AppData {
  const value = useContext(AppDataContext);
  if (!value) {
    throw new Error('useAppData must be used within AppDataProvider');
  }
  return value;
}
