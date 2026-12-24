import { useEffect, useRef, useState } from "react";
import { DarkTheme, DefaultTheme, ThemeProvider } from "expo-router";
import * as Notifications from "expo-notifications";
import { Stack, useRouter, useSegments } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { useColorScheme } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { AnimatedSplashOverlay } from "@/components/animated-icon";
import {
	configureReservationNotificationHandler,
	CURRENT_RESERVATIONS_ROUTE,
} from "@/lib/reservation-notifications";
import { AuthProvider, useAuth } from "@/providers/auth-provider";

SplashScreen.preventAutoHideAsync();

function useReservationNotificationNavigation() {
	const router = useRouter();
	const segments = useSegments();
	const { session, loading } = useAuth();
	const [pendingTarget, setPendingTarget] = useState<string | null>(null);
	const navigatingRef = useRef(false);

	useEffect(() => {
		configureReservationNotificationHandler();

		const extractTarget = (
			response: Notifications.NotificationResponse | null | undefined,
		) => {
			const data = response?.notification.request.content.data as
				| { url?: string }
				| undefined;
			if (data?.url === CURRENT_RESERVATIONS_ROUTE) {
				setPendingTarget(CURRENT_RESERVATIONS_ROUTE);
			}
		};

		void Notifications.getLastNotificationResponseAsync()
			.then(extractTarget)
			.catch(() => {});

		const subscription =
			Notifications.addNotificationResponseReceivedListener(extractTarget);

		return () => subscription.remove();
	}, []);

	useEffect(() => {
		if (loading || !session || !pendingTarget || navigatingRef.current) return;
		if (!segments[0]) return;

		navigatingRef.current = true;
		const target = pendingTarget;

		const timer = setTimeout(() => {
			setPendingTarget(null);
			router.push(target as never);
			void Notifications.clearLastNotificationResponseAsync?.().catch(() => {});
			navigatingRef.current = false;
		}, 120);

		return () => {
			clearTimeout(timer);
			navigatingRef.current = false;
		};
	}, [loading, pendingTarget, router, segments, session]);
}

function RootNavigator() {
	const colorScheme = useColorScheme();
	const { session, loading } = useAuth();
	const segments = useSegments();
	const router = useRouter();

	const lastRedirectRef = useRef<string | null>(null);
	const splashHiddenRef = useRef(false);

	useReservationNotificationNavigation();

	useEffect(() => {
		if (loading) return;

		if (!splashHiddenRef.current) {
			splashHiddenRef.current = true;
			SplashScreen.hideAsync().catch(() => {});
		}

		const firstSegment = segments[0];
		if (!firstSegment) return;

		const inAuthGroup = firstSegment === "(auth)";
		const inOnboarding = (segments as string[]).includes("onboarding");

		if (!session && !inAuthGroup) {
			if (lastRedirectRef.current !== "to-login") {
				lastRedirectRef.current = "to-login";
				router.replace("/(auth)/login");
			}
			return;
		}

		if (session && inAuthGroup && !inOnboarding) {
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
				<Stack.Screen name="profile" />
				<Stack.Screen name="study-spot/[id]" />
			</Stack>
		</ThemeProvider>
	);
}

export default function RootLayout() {
	return (
		<GestureHandlerRootView style={{ flex: 1 }}>
			<SafeAreaProvider>
				<AuthProvider>
					<RootNavigator />
				</AuthProvider>
			</SafeAreaProvider>
		</GestureHandlerRootView>
	);
}
