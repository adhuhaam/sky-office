import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { setBaseUrl } from "@leo/api-client-react";
import { Stack, useRouter, useSegments, type Href } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { useEffect } from "react";
import { Text } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { LoadingSplash } from "@/components/LoadingSplash";
import { useAppFonts } from "@/hooks/useAppFonts";
import { ThemeProvider } from "@/hooks/useTheme";
import { AuthProvider, useAuth } from "@/lib/auth";
import { getApiBaseUrl } from "@/lib/config";

SplashScreen.preventAutoHideAsync();

const apiBaseUrl = getApiBaseUrl();
if (apiBaseUrl) {
  setBaseUrl(apiBaseUrl);
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, staleTime: 10_000 },
  },
});

function AuthGate({ children }: { children: React.ReactNode }) {
  const { isLoading, isAuthed } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (isLoading) return;
    const onLogin = String(segments[0]) === "login";
    if (!isAuthed && !onLogin) {
      router.replace("/login" as Href);
    } else if (isAuthed && onLogin) {
      router.replace("/(tabs)" as Href);
    }
  }, [isLoading, isAuthed, segments, router]);

  return <>{children}</>;
}

function RootNavigator() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="login" />
      <Stack.Screen name="(tabs)" />
    </Stack>
  );
}

function AppReadyGate({ children }: { children: React.ReactNode }) {
  const [fontsLoaded] = useAppFonts();
  const { isLoading: authLoading } = useAuth();
  const ready = fontsLoaded && !authLoading;

  useEffect(() => {
    if (ready) {
      void SplashScreen.hideAsync();
    }
  }, [ready]);

  useEffect(() => {
    if (!fontsLoaded) return;
    const TextWithDefaults = Text as typeof Text & {
      defaultProps?: { style?: object | object[] };
    };
    TextWithDefaults.defaultProps = TextWithDefaults.defaultProps ?? {};
    TextWithDefaults.defaultProps.style = [
      { fontFamily: "Inter_400Regular" },
      TextWithDefaults.defaultProps.style,
    ].flat();
  }, [fontsLoaded]);

  if (!ready) {
    return fontsLoaded ? <LoadingSplash /> : null;
  }

  return <>{children}</>;
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <GestureHandlerRootView style={{ flex: 1 }}>
          <ThemeProvider>
            <AuthProvider>
              <AppReadyGate>
                <AuthGate>
                  <RootNavigator />
                </AuthGate>
              </AppReadyGate>
            </AuthProvider>
          </ThemeProvider>
        </GestureHandlerRootView>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
