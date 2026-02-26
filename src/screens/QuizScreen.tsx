import React, { useEffect, useMemo, useState } from "react";
import { Alert, Button, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";

import type { RootStackParamList } from "../../App";
import { useAuth } from "../providers/AuthProvider";
import { buildQuestion, loadOrCreateDailyQuiz, saveDailyQuizState, type DailyQuizState, type QuizQuestion } from "../lib/quiz";
import { logAttempt } from "../lib/attempts";
import { markQuizCompletedToday, POINTS } from "../lib/points";

type Props = NativeStackScreenProps<RootStackParamList, "Quiz">;

function HighlightedSentence({ sentence, target }: { sentence: string; target: string }) {
  const idx = sentence.toLowerCase().indexOf(target.toLowerCase());
  if (!sentence) return <Text style={styles.sentence}>-</Text>;
  if (idx < 0 || !target) return <Text style={styles.sentence}>{sentence}</Text>;
  const before = sentence.slice(0, idx);
  const mid = sentence.slice(idx, idx + target.length);
  const after = sentence.slice(idx + target.length);
  return (
    <Text style={styles.sentence}>
      {before}
      <Text style={styles.highlight}>{mid}</Text>
      {after}
    </Text>
  );
}

export function QuizScreen({ navigation }: Props) {
  const { user } = useAuth();
  const [state, setState] = useState<DailyQuizState | null>(null);
  const [question, setQuestion] = useState<QuizQuestion | null>(null);
  const [busy, setBusy] = useState(false);

  const progressText = useMemo(() => {
    if (!state) return "";
    return `${state.currentIndex + 1}/3`;
  }, [state]);

  const load = async () => {
    setBusy(true);
    try {
      const s = await loadOrCreateDailyQuiz();
      setState(s);
      if (s.completed) {
        setQuestion(null);
        return;
      }
      const entryId = s.entryIds[s.currentIndex];
      const q = await buildQuestion(entryId);
      setQuestion(q);
    } catch (e: any) {
      console.warn(e);
      Alert.alert("오류", e?.message ?? "퀴즈를 불러오지 못했어요.");
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const answer = async (choiceKo: string) => {
    if (!user || !state || !question) return;

    setBusy(true);
    try {
      const isCorrect = choiceKo === question.correctKo;
      const awarded = isCorrect ? POINTS.correct : 0;

      await logAttempt({
        userId: user.id,
        entryId: question.entry.id,
        promptEn: question.promptEn,
        targetWord: question.targetWord,
        userAnswerKo: choiceKo,
        correctAnswerKo: question.correctKo,
        isCorrect,
        awardedPoints: awarded,
      });

      let next: DailyQuizState = {
        ...state,
        currentIndex: state.currentIndex + 1,
        correctCount: state.correctCount + (isCorrect ? 1 : 0),
        totalAwardedPoints: state.totalAwardedPoints + awarded,
      };

      // Completed all 3
      if (next.currentIndex >= 3) {
        const { streakBonus } = await markQuizCompletedToday();
        const attendanceBonus = POINTS.attendanceBonus;

        // Log bonuses as separate "attempt" rows? MVP: add to local total only.
        next = {
          ...next,
          totalAwardedPoints: next.totalAwardedPoints + streakBonus + attendanceBonus,
          completed: true,
        };
        await saveDailyQuizState(next);
        setState(next);
        setQuestion(null);

        Alert.alert(
          "완료!",
          `오늘의 출석 끝!\n정답: ${next.correctCount}/3\n획득 포인트: ${next.totalAwardedPoints}`
        );
        navigation.goBack();
        return;
      }

      await saveDailyQuizState(next);
      setState(next);

      const q = await buildQuestion(next.entryIds[next.currentIndex]);
      setQuestion(q);
    } catch (e: any) {
      console.warn(e);
      Alert.alert("오류", e?.message ?? "처리 중 오류가 발생했어요.");
    } finally {
      setBusy(false);
    }
  };

  if (!state) {
    return (
      <View style={styles.container}>
        <Text>불러오는 중...</Text>
      </View>
    );
  }

  if (state.completed) {
    return (
      <View style={styles.container}>
        <Text style={styles.title}>오늘의 퀴즈 완료</Text>
        <Text style={styles.subtitle}>내일 다시 와주세요.</Text>
        <Button title="홈으로" onPress={() => navigation.goBack()} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.progress}>진행: {progressText}</Text>
      <Text style={styles.title}>이 단어의 뜻은?</Text>

      {question ? (
        <>
          <View style={styles.promptBox}>
            <HighlightedSentence sentence={question.promptEn} target={question.targetWord} />
          </View>

          <View style={styles.choices}>
            {question.choicesKo.map((c) => (
              <TouchableOpacity key={c} style={styles.choiceBtn} disabled={busy} onPress={() => answer(c)}>
                <Text style={styles.choiceText}>{c}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={styles.hint}>* 문장은 영어로만 표시됩니다.</Text>
        </>
      ) : (
        <Text>문제를 준비 중...</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 20, gap: 12 },
  progress: { fontSize: 12, color: "#666" },
  title: { fontSize: 20, fontWeight: "800" },
  subtitle: { fontSize: 14, color: "#666" },
  promptBox: { borderWidth: 1, borderColor: "#ddd", borderRadius: 14, padding: 14 },
  sentence: { fontSize: 16, lineHeight: 22 },
  highlight: { backgroundColor: "#fff3b0", fontWeight: "800" },
  choices: { marginTop: 10, gap: 10 },
  choiceBtn: { borderWidth: 1, borderColor: "#ccc", borderRadius: 14, padding: 14 },
  choiceText: { fontSize: 16, fontWeight: "600" },
  hint: { fontSize: 12, color: "#666" },
});
