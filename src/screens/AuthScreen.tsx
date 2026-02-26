import React, { useMemo, useState } from "react";
import { Alert, Button, StyleSheet, Text, TextInput, View } from "react-native";
import * as AuthSession from "expo-auth-session";
import * as WebBrowser from "expo-web-browser";

import { supabase } from "../lib/supabase";

function isConfigured() {
  return Boolean(process.env.EXPO_PUBLIC_SUPABASE_URL && process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY);
}

export function AuthScreen() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);

  const redirectTo = useMemo(() => AuthSession.makeRedirectUri({ scheme: "trivocab" }), []);

  const signInWithGoogle = async () => {
    if (!isConfigured()) {
      Alert.alert("설정 필요", "Supabase 환경변수가 설정되지 않았습니다. README를 확인해주세요.");
      return;
    }

    setBusy(true);
    try {
      // Expo + Supabase OAuth (PKCE)
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo,
          skipBrowserRedirect: true,
        },
      });
      if (error) throw error;
      if (!data?.url) throw new Error("OAuth URL 생성 실패");

      const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
      if (result.type !== "success" || !result.url) return;

      const u = new URL(result.url);
      const code = u.searchParams.get("code");
      if (!code) {
        Alert.alert(
          "로그인 실패",
          "인증 코드를 받지 못했습니다. Google OAuth 설정(redirect URL)과 Supabase Auth 설정을 확인해주세요."
        );
        return;
      }

      const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
      if (exchangeError) throw exchangeError;
    } catch (e: any) {
      console.warn(e);
      Alert.alert("로그인 실패", e?.message ?? "알 수 없는 오류");
    } finally {
      setBusy(false);
    }
  };

  const signInWithEmailOtp = async () => {
    if (!isConfigured()) {
      Alert.alert("설정 필요", "Supabase 환경변수가 설정되지 않았습니다. README를 확인해주세요.");
      return;
    }
    if (!email.includes("@")) {
      Alert.alert("이메일 확인", "올바른 이메일을 입력해주세요.");
      return;
    }

    setBusy(true);
    try {
      const { error } = await supabase.auth.signInWithOtp({
        email: email.trim(),
        options: {
          emailRedirectTo: redirectTo,
        },
      });
      if (error) throw error;
      Alert.alert("이메일 발송", "로그인 링크를 이메일로 보냈어요. 메일에서 링크를 열어주세요.");
    } catch (e: any) {
      console.warn(e);
      Alert.alert("로그인 실패", e?.message ?? "알 수 없는 오류");
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>트리보캡 베타</Text>
      <Text style={styles.subtitle}>매일 3문제로 단어 출석 체크</Text>

      <View style={styles.section}>
        <Button title={busy ? "처리 중..." : "Google로 로그인"} disabled={busy} onPress={signInWithGoogle} />
        <Text style={styles.hint}>
          * Google OAuth는 Supabase 대시보드 설정이 필요합니다. 설정 전에는 아래 이메일 로그인으로 테스트하세요.
        </Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.label}>이메일</Text>
        <TextInput
          value={email}
          onChangeText={setEmail}
          placeholder="you@example.com"
          autoCapitalize="none"
          keyboardType="email-address"
          style={styles.input}
        />
        <Button title={busy ? "처리 중..." : "이메일로 로그인 링크 받기"} disabled={busy} onPress={signInWithEmailOtp} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 20, justifyContent: "center", gap: 16 },
  title: { fontSize: 28, fontWeight: "700" },
  subtitle: { fontSize: 14, color: "#555" },
  section: { gap: 8, marginTop: 16 },
  label: { fontSize: 14, fontWeight: "600" },
  input: {
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  hint: { fontSize: 12, color: "#666" },
});
