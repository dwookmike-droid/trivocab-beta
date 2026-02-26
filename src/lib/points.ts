import AsyncStorage from "@react-native-async-storage/async-storage";
import { daysBetween, todayKey } from "./date";

const STREAK_KEY = "trivocab.streak";

export type StreakState = {
  lastCompletedDateKey: string | null;
  streakDays: number;
};

export const POINTS = {
  correct: 10,
  streakBonusPerDay: 2,
  streakBonusCap: 10,
  attendanceBonus: 5,
};

export async function getStreakState(): Promise<StreakState> {
  const raw = await AsyncStorage.getItem(STREAK_KEY);
  if (!raw) return { lastCompletedDateKey: null, streakDays: 0 };
  try {
    return JSON.parse(raw) as StreakState;
  } catch {
    return { lastCompletedDateKey: null, streakDays: 0 };
  }
}

export async function markQuizCompletedToday(): Promise<{ newState: StreakState; streakBonus: number }> {
  const now = new Date();
  const today = todayKey(now);
  const prev = await getStreakState();

  let streakDays = 1;
  if (prev.lastCompletedDateKey) {
    const [y, m, d] = prev.lastCompletedDateKey.split("-").map(Number);
    const prevDate = new Date(y, (m ?? 1) - 1, d ?? 1);
    const diff = daysBetween(prevDate, now);
    if (diff === 0) streakDays = prev.streakDays; // already marked today
    else if (diff === 1) streakDays = prev.streakDays + 1;
    else streakDays = 1;
  }

  const next: StreakState = { lastCompletedDateKey: today, streakDays };
  await AsyncStorage.setItem(STREAK_KEY, JSON.stringify(next));

  const streakBonus = Math.min(POINTS.streakBonusCap, streakDays * POINTS.streakBonusPerDay);
  return { newState: next, streakBonus };
}
