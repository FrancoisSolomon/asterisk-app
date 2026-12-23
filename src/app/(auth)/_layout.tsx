import { Stack } from "expo-router";
import { useAuthTheme } from "@/hooks/use-auth-theme";

export default function AuthLayout() {
	const { c } = useAuthTheme();
	return (
		<Stack
			screenOptions={{
				headerShown: true,
				headerTransparent: true,
				headerShadowVisible: false,
				title: "",
				headerBackButtonDisplayMode: "minimal",
				headerTintColor: c.foreground,
				contentStyle: { backgroundColor: c.background },
			}}
		>
			<Stack.Screen name="onboarding" options={{ headerShown: false }} />
			<Stack.Screen name="login" options={{ headerShown: false }} />
			<Stack.Screen name="register" />
			<Stack.Screen name="forgot-password" />
		</Stack>
	);
}
