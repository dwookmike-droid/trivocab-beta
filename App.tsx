import "react-native-url-polyfill/auto";

import React from "react";
import { NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { AuthProvider, useAuth } from "./src/providers/AuthProvider";
import { AuthScreen } from "./src/screens/AuthScreen";
import { HomeScreen } from "./src/screens/HomeScreen";
import { QuizScreen } from "./src/screens/QuizScreen";
import { LeaderboardScreen } from "./src/screens/LeaderboardScreen";

export type RootStackParamList = {
  Auth: undefined;
  Home: undefined;
  Quiz: undefined;
  Leaderboard: undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();

function RootNavigator() {
  const { user, loading } = useAuth();

  if (loading) {
    return null;
  }

  return (
    <Stack.Navigator>
      {user ? (
        <>
          <Stack.Screen name="Home" component={HomeScreen} options={{ title: "트리보캡" }} />
          <Stack.Screen name="Quiz" component={QuizScreen} options={{ title: "오늘의 퀴즈" }} />
          <Stack.Screen name="Leaderboard" component={LeaderboardScreen} options={{ title: "리더보드" }} />
        </>
      ) : (
        <Stack.Screen name="Auth" component={AuthScreen} options={{ title: "로그인" }} />
      )}
    </Stack.Navigator>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <NavigationContainer>
          <RootNavigator />
        </NavigationContainer>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
