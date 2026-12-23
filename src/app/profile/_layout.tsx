import { Pressable, useColorScheme } from "react-native";
import { Stack, router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import { Colors } from "@/constants/theme";

export default function ProfileLayout() {
	const colorScheme = useColorScheme();
	const theme = colorScheme === "dark" ? Colors.dark : Colors.light;

	return (
		<Stack
			screenOptions={{
				headerShown: true,
				headerBackVisible: false,
				headerTitleAlign: "center",
				headerTitleStyle: { fontSize: 17, fontWeight: "600" },
				headerStyle: { backgroundColor: theme.background },
				headerTintColor: theme.text,
				headerShadowVisible: false,
				contentStyle: { backgroundColor: theme.background },
				headerLeft: ({ canGoBack }) =>
					canGoBack ? (
						<Pressable
							onPress={() => router.back()}
							hitSlop={12}
							accessibilityRole="button"
							accessibilityLabel="Terug"
							style={{ paddingHorizontal: 4 }}
						>
							<Ionicons name="chevron-back" size={24} color={theme.text} />
						</Pressable>
					) : null,
			}}
		>
			<Stack.Screen name="edit" options={{ title: "Account" }} />
			<Stack.Screen name="location" options={{ title: "Voorkeur stad" }} />
			<Stack.Screen name="email" options={{ title: "E-mailadres" }} />
			<Stack.Screen
				name="password"
				options={{ title: "Wachtwoord wijzigen" }}
			/>
		</Stack>
	);
}
