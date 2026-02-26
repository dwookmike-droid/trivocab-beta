import React, { useEffect, useMemo, useState } from "react";
import { Alert, Button, FlatList, StyleSheet, Text, View } from "react-native";

import { useAuth } from "../providers/AuthProvider";
import { getOrCreateProfile } from "../lib/profile";
import { supabase } from "../lib/supabase";

type Row = { user_id: string; points: number };

export function LeaderboardScreen() {
  const { user } = useAuth();
  const [rows, setRows] = useState<Row[]>([]);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    if (!user) return;
    setBusy(true);
    try {
      // Ensure profile exists
      await getOrCreateProfile(user.id);

      // invited users (direct invites only, MVP)
      const { data: invited, error: invErr } = await supabase
        .from("user_profiles")
        .select("user_id")
        .eq("invited_by", user.id)
        .limit(100);
      if (invErr) throw invErr;

      const userIds = [user.id, ...(invited ?? []).map((x) => x.user_id)];

      const { data: attempts, error: aErr } = await supabase
        .from("vocab_attempts")
        .select("user_id, awarded_points")
        .in("user_id", userIds)
        .limit(5000);
      if (aErr) throw aErr;

      const map = new Map<string, number>();
      for (const uid of userIds) map.set(uid, 0);
      for (const a of attempts ?? []) {
        map.set(a.user_id, (map.get(a.user_id) ?? 0) + (a.awarded_points ?? 0));
      }

      const list: Row[] = Array.from(map.entries()).map(([user_id, points]) => ({ user_id, points }));
      list.sort((x, y) => y.points - x.points);
      setRows(list);
    } catch (e: any) {
      console.warn(e);
      Alert.alert("오류", e?.message ?? "리더보드를 불러오지 못했어요.");
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const title = useMemo(() => (rows.length ? "초대한 친구들과 리더보드" : "리더보드"), [rows.length]);

  return (
    <View style={styles.container}>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.hint}>* MVP: 내 초대로 가입한 사용자(직계)만 집계합니다.</Text>

      <Button title={busy ? "새로고침 중..." : "새로고침"} onPress={load} disabled={busy} />

      <FlatList
        data={rows}
        keyExtractor={(item) => item.user_id}
        contentContainerStyle={{ paddingTop: 12, gap: 10 }}
        renderItem={({ item, index }) => (
          <View style={styles.row}>
            <Text style={styles.rank}>{index + 1}</Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.user}>{item.user_id === user?.id ? "나" : item.user_id.slice(0, 8) + "..."}</Text>
            </View>
            <Text style={styles.points}>{item.points}p</Text>
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 20, gap: 12 },
  title: { fontSize: 20, fontWeight: "800" },
  hint: { fontSize: 12, color: "#666" },
  row: { flexDirection: "row", alignItems: "center", borderWidth: 1, borderColor: "#ddd", borderRadius: 14, padding: 12 },
  rank: { width: 28, fontWeight: "800" },
  user: { fontSize: 14, fontWeight: "700" },
  points: { fontSize: 14, fontWeight: "800" },
});
