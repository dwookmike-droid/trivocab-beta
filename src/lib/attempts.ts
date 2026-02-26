import { supabase } from "./supabase";

export async function logAttempt(params: {
  userId: string;
  entryId: string | number;
  promptEn: string;
  targetWord: string;
  userAnswerKo: string;
  correctAnswerKo: string;
  isCorrect: boolean;
  awardedPoints: number;
}) {
  const { error } = await supabase.from("vocab_attempts").insert({
    user_id: params.userId,
    entry_id: params.entryId,
    prompt_en: params.promptEn,
    target_word: params.targetWord,
    prompt_ko: "", // reserved
    user_answer_ko: params.userAnswerKo,
    correct_answer_ko: params.correctAnswerKo,
    is_correct: params.isCorrect,
    awarded_points: params.awardedPoints,
  });
  if (error) throw error;
}
