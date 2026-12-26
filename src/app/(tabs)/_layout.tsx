import { Ionicons } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import { useColorScheme } from "react-native";

import { Colors } from "@/constants/theme";

export default function TabsLayoutFallback() {
	const scheme = useColorScheme();
	const colors = Colors[scheme === "dark" ? "dark" : "light"];

	return (
		<Tabs
			screenOptions={{
				headerShown: false,
				tabBarShowLabel: false,
				tabBarActiveTintColor: colors.text,
				tabBarInactiveTintColor: colors.textSecondary,
				tabBarStyle: {
					backgroundColor: colors.background,
					borderTopColor: colors.backgroundElement,
				},
			}}
		>
			<Tabs.Screen
				name="index"
				options={{
					title: "Home",
					tabBarIcon: ({ color, focused }) => (
						<Ionicons
							name={focused ? "map" : "map-outline"}
							size={24}
							color={(color as string | undefined) ?? colors.text}
						/>
					),
				}}
			/>

			<Tabs.Screen
				name="favorites"
				options={{
					title: "Favorieten",
					tabBarIcon: ({ color, focused }) => (
						<Ionicons
							name={focused ? "heart" : "heart-outline"}
							size={24}
							color={(color as string | undefined) ?? colors.text}
						/>
					),
				}}
			/>

			<Tabs.Screen
				name="search"
				options={{
					title: "Zoeken",
					tabBarIcon: ({ color, focused }) => (
						<Ionicons
							name={focused ? "search" : "search-outline"}
							size={24}
							color={(color as string | undefined) ?? colors.text}
						/>
					),
				}}
			/>

			<Tabs.Screen
				name="profile"
				options={{
					title: "Profiel",
					tabBarIcon: ({ color, focused }) => (
						<Ionicons
							name={focused ? "cog" : "cog-outline"}
							size={24}
							color={(color as string | undefined) ?? colors.text}
						/>
					),
				}}
			/>
		</Tabs>
	);
}
