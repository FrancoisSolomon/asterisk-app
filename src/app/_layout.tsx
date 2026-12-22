import { useEffect, useRef } from "react";
import {
	DarkTheme,
	DefaultTheme,
	ThemeProvider,
} from "expo-router";
import { Stack, useRouter, useSegments } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { useColorScheme } from "react-native";

import { AnimatedSplashOverlay } from "@/components/animated-icon";
import { AuthProvider, useAuth } from "@/providers/auth-provider";

SplashScreen.preventAutoHideAsync();

function RootNavigator() {
	const colorScheme = useColorScheme();
	const { session, loading } = useAuth();
	const segments = useSegments();
	const router = useRouter();

	const lastRedirectRef = useRef<string | null>(null);
	const splashHiddenRef = useRef(false);

	useEffect(() => {
		if (loading) return;

		if (!splashHiddenRef.current) {
			splashHiddenRef.current = true;
			SplashScreen.hideAsync().catch(() => {});
		}

		const firstSegment = segments[0];
		if (!firstSegment) return;

		const inAuthGroup = firstSegment === "(auth)";

		if (!session && !inAuthGroup) {
			if (lastRedirectRef.current !== "to-login") {
				lastRedirectRef.current = "to-login";
				router.replace("/(auth)/login");
			}
			return;
		}

		if (session && inAuthGroup) {
			if (lastRedirectRef.current !== "to-tabs") {
				lastRedirectRef.current = "to-tabs";
				router.replace("/(tabs)");
			}
			return;
		}

		lastRedirectRef.current = null;
	}, [session, loading, segments, router]);

	return (
		<ThemeProvider value={colorScheme === "dark" ? DarkTheme : DefaultTheme}>
			<AnimatedSplashOverlay />
			<Stack screenOptions={{ headerShown: false }}>
				<Stack.Screen name="(tabs)" />
				<Stack.Screen name="(auth)" />
				<Stack.Screen name="study_spot/[id]" options={{ headerShown: true }} />
			</Stack>
		</ThemeProvider>
	);
}

export default function RootLayout() {
	return (
		<AuthProvider>
			<RootNavigator />
		</AuthProvider>
	);
}
