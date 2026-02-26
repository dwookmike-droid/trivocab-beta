import React, { useEffect, useState } from "react";
import { Alert, Button, StyleSheet, Text, TextInput, View } from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";

import type { RootStackParamList } from "../../App";
import { useAuth } from "../providers/AuthProvider";
import { getOrCreateProfile, applyInviteCode, type UserProfile } from "../lib/profile";

type Props = NativeStackScreenProps<RootStackParamList, "Home">;

export function HomeScreen({ navigation }: Props) {
  const { user, signOut } = useAuth();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [inviteInput, setInviteInput] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!user) return;
    setBusy(true);
    getOrCreateProfile(user.id)
      .then(setProfile)
      .catch((e) => {
        console.warn(e);
        Alert.alert("오류", e?.message ?? "프로필을 불러오지 못했어요.");
      })
      .finally(() => setBusy(false));
  }, [user]);

  const onApplyInvite = async () => {
    if (!user) return;
    if (!inviteInput.trim()) return;
    setBusy(true);
    try {
      await applyInviteCode(user.id, inviteInput);
      const updated = await getOrCreateProfile(user.id);
      setProfile(updated);
      Alert.alert("완료", "초대 코드가 적용됐어요.");
    } catch (e: any) {
      console.warn(e);
      Alert.alert("실패", e?.message ?? "초대 코드 적용 실패");
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>오늘도 3문제!</Text>
      <Text style={styles.subtitle}>문장(영어)을 보고, 단어의 한국어 뜻을 맞춰요.</Text>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>내 초대 코드</Text>
        <Text style={styles.code}>{profile?.invite_code ?? (busy ? "불러오는 중..." : "-")}</Text>
        <Text style={styles.hint}>친구가 회원가입 후 이 코드를 입력하면, 리더보드에 같이 보여요.</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>초대 코드 입력</Text>
        <TextInput
          value={inviteInput}
          onChangeText={setInviteInput}
          placeholder="예: 8K2PZQ"
          autoCapitalize="characters"
          style={styles.input}
        />
        <Button title={busy ? "처리 중..." : "적용하기"} onPress={onApplyInvite} disabled={busy} />
        <Text style={styles.hint}>* 한 번만 입력할 수 있게 제한하는 건 SQL에서 강하게 걸어두는 걸 권장합니다(README 참고).</Text>
      </View>

      <View style={styles.actions}>
        <Button title="오늘의 퀴즈 시작" onPress={() => navigation.navigate("Quiz")} />
        <Button title="리더보드" onPress={() => navigation.navigate("Leaderboard")} />
        <Button title="로그아웃" onPress={() => signOut()} color="#b00020" />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 20, gap: 14 },
  title: { fontSize: 24, fontWeight: "700" },
  subtitle: { fontSize: 13, color: "#555" },
  card: { borderWidth: 1, borderColor: "#ddd", borderRadius: 14, padding: 14, gap: 10 },
  cardTitle: { fontSize: 14, fontWeight: "700" },
  code: { fontSize: 26, fontWeight: "800", letterSpacing: 2 },
  input: { borderWidth: 1, borderColor: "#ccc", borderRadius: 10, padding: 10 },
  hint: { fontSize: 12, color: "#666" },
  actions: { gap: 10, marginTop: 8 },
});
