import { Stack } from "expo-router";
import { useTheme } from "@/components/settings-ui";

export default function StudySpotLayout() {
	const theme = useTheme();

	return (
		<Stack
			screenOptions={{
				headerStyle: { backgroundColor: theme.background },
				headerTintColor: theme.text,
				headerTitleStyle: { color: theme.text, fontWeight: "600" },
				headerShadowVisible: false,
			}}
		>
			<Stack.Screen
				name="[id]"
				options={{
					title: "Studieplek",
					headerBackTitle: "Terug",
					headerBackButtonDisplayMode: "minimal",
				}}
			/>
			<Stack.Screen
				name="modal"
				options={{
					presentation: "modal",
					title: "Tafel reserveren",
				}}
			/>
		</Stack>
	);
}
