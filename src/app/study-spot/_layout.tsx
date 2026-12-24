import { Platform, Pressable, useColorScheme } from "react-native";
import { Stack, router } from "expo-router";

import { Colors } from "@/constants/theme";

export default function ProfileLayout() {
	const colorScheme = useColorScheme();
	const theme = colorScheme === "dark" ? Colors.dark : Colors.light;

	return (
		<Stack>
			<Stack.Screen name="[id]" />
			<Stack.Screen
				name="modal"
				options={{
					presentation: "modal",
				}}
			/>
		</Stack>
	);
}
