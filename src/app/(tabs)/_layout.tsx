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
				<NativeTabs.Trigger.Label hidden />
				<NativeTabs.Trigger.Icon
					sf={{ default: "map", selected: "map.fill" }}
				/>
			</NativeTabs.Trigger>

			<NativeTabs.Trigger name="favorites">
				<NativeTabs.Trigger.Label hidden />
				<NativeTabs.Trigger.Icon
					sf={{ default: "heart", selected: "heart.fill" }}
				/>
			</NativeTabs.Trigger>

			<NativeTabs.Trigger name="search">
				<NativeTabs.Trigger.Label hidden />
				<NativeTabs.Trigger.Icon
					sf={{ default: "magnifyingglass", selected: "magnifyingglass" }}
				/>
			</NativeTabs.Trigger>

			<NativeTabs.Trigger name="profile" role="search">
				<NativeTabs.Trigger.Label hidden />
				<NativeTabs.Trigger.Icon
					sf={{ default: "asterisk.circle", selected: "asterisk.circle.fill" }}
				/>
			</NativeTabs.Trigger>
		</NativeTabs>
	);
}
