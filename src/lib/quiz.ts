import AsyncStorage from "@react-native-async-storage/async-storage";
import { supabase } from "./supabase";
import { todayKey } from "./date";

export type VocabEntry = {
  id: string | number;
  word_en?: string | null;
  target_word?: string | null;
  context_en?: string | null;
};

export type VocabMeaning = {
  id: string | number;
  entry_id: string | number;
  meaning_ko: string;
  source?: string | null; // e.g. 'context' | 'dict'
  is_context?: boolean | null;
};

export type QuizQuestion = {
  entry: VocabEntry;
  promptEn: string;
  targetWord: string;
  correctKo: string;
  choicesKo: string[]; // length 4, shuffled
};

export type DailyQuizState = {
  dateKey: string;
  entryIds: Array<string | number>;
  currentIndex: number;
  correctCount: number;
  totalAwardedPoints: number;
  completed: boolean;
};

const STORAGE_KEY = "trivocab.dailyQuiz";

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function uniq(arr: string[]): string[] {
  return [...new Set(arr)];
}

function pickCorrectMeaning(meanings: VocabMeaning[]): VocabMeaning {
  const byContext = meanings.find((m) => m.is_context === true) ?? meanings.find((m) => m.source === "context");
  return byContext ?? meanings[0];
}

function pickDictMeaning(meanings: VocabMeaning[]): VocabMeaning | null {
  return meanings.find((m) => m.source === "dict") ?? null;
}

export async function loadOrCreateDailyQuiz(): Promise<DailyQuizState> {
  const dateKey = todayKey();
  const raw = await AsyncStorage.getItem(STORAGE_KEY);
  if (raw) {
    const parsed = JSON.parse(raw) as DailyQuizState;
    if (parsed.dateKey === dateKey) return parsed;
  }

  // Create new daily quiz: choose 3 random entries
  const { data: entries, error } = await supabase
    .from("vocab_entries")
    .select("id, word_en, target_word, context_en")
    .limit(200);

  if (error) throw error;
  if (!entries || entries.length < 3) throw new Error("vocab_entries 데이터가 부족합니다.");

  const chosen = shuffle(entries).slice(0, 3);
  const state: DailyQuizState = {
    dateKey,
    entryIds: chosen.map((e) => e.id),
    currentIndex: 0,
    correctCount: 0,
    totalAwardedPoints: 0,
    completed: false,
  };

  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  return state;
}

export async function saveDailyQuizState(state: DailyQuizState): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export async function buildQuestion(entryId: string | number): Promise<QuizQuestion> {
  // Fetch entry
  const { data: entry, error: entryErr } = await supabase
    .from("vocab_entries")
    .select("id, word_en, target_word, context_en")
    .eq("id", entryId)
    .single();
  if (entryErr) throw entryErr;

  // meanings for this entry
  const { data: meanings, error: mErr } = await supabase
    .from("vocab_meanings")
    .select("id, entry_id, meaning_ko, source, is_context")
    .eq("entry_id", entryId);
  if (mErr) throw mErr;
  if (!meanings || meanings.length === 0) throw new Error("vocab_meanings 데이터가 없습니다.");

  const correct = pickCorrectMeaning(meanings);
  const dict = pickDictMeaning(meanings);

  // Pull additional meanings for distractors
  const { data: allMeanings, error: allErr } = await supabase
    .from("vocab_meanings")
    .select("meaning_ko, entry_id")
    .limit(500);
  if (allErr) throw allErr;

  const otherPool = (allMeanings ?? [])
    .filter((m) => m.entry_id !== entryId)
    .map((m) => m.meaning_ko)
    .filter(Boolean);

  const distractors: string[] = [];
  if (dict && dict.meaning_ko !== correct.meaning_ko) distractors.push(dict.meaning_ko);

  // two from other entries
  distractors.push(...shuffle(otherPool).slice(0, 4));

  const choices = uniq([correct.meaning_ko, ...distractors]).slice(0, 4);
  if (choices.length < 4) {
    // pad with random from pool
    const padded = uniq([...choices, ...shuffle(otherPool)]).slice(0, 4);
    while (padded.length < 4) padded.push(correct.meaning_ko);
    return {
      entry,
      promptEn: entry.context_en ?? entry.word_en ?? "",
      targetWord: entry.target_word ?? entry.word_en ?? "",
      correctKo: correct.meaning_ko,
      choicesKo: shuffle(padded),
    };
  }

  return {
    entry,
    promptEn: entry.context_en ?? entry.word_en ?? "",
    targetWord: entry.target_word ?? entry.word_en ?? "",
    correctKo: correct.meaning_ko,
    choicesKo: shuffle(choices),
  };
}
