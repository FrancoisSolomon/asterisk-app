import { NativeTabs } from "expo-router/native-tabs";
import { useColorScheme } from "react-native";

import { Colors } from "@/constants/theme";

export default function TabsLayout() {
	const scheme = useColorScheme();
	const colors = Colors[scheme === "dark" ? "dark" : "light"];

	return (
		<NativeTabs
			backgroundColor={colors.background}
			indicatorColor={colors.backgroundElement}
			labelStyle={{ selected: { color: colors.text } }}
		>
			<NativeTabs.Trigger name="index">
				<NativeTabs.Trigger.Label>Home</NativeTabs.Trigger.Label>
				<NativeTabs.Trigger.Icon
					sf={{ default: "house", selected: "house.fill" }}
				/>
			</NativeTabs.Trigger>

			<NativeTabs.Trigger name="map">
				<NativeTabs.Trigger.Label>Map</NativeTabs.Trigger.Label>
				<NativeTabs.Trigger.Icon
					sf={{ default: "map", selected: "map.fill" }}
				/>
			</NativeTabs.Trigger>

			<NativeTabs.Trigger name="favorites">
				<NativeTabs.Trigger.Label>Favorieten</NativeTabs.Trigger.Label>
				<NativeTabs.Trigger.Icon
					sf={{ default: "heart", selected: "heart.fill" }}
				/>
			</NativeTabs.Trigger>

			<NativeTabs.Trigger name="search" role="search">
				<NativeTabs.Trigger.Label>Zoeken</NativeTabs.Trigger.Label>
				<NativeTabs.Trigger.Icon
					sf={{ default: "magnifyingglass", selected: "magnifyingglass" }}
				/>
			</NativeTabs.Trigger>
		</NativeTabs>
	);
}
