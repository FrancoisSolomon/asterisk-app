import { ComponentProps, ReactNode } from "react";
import {
	Pressable,
	RefreshControl,
	ScrollView,
	StyleSheet,
	Text,
	TextInput,
	TextInputProps,
	useColorScheme,
	View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { SafeAreaView } from "react-native-safe-area-context";

import { Colors, MaxContentWidth, Radius, Spacing } from "@/constants/theme";

export function useTheme() {
	return useColorScheme() === "dark" ? Colors.dark : Colors.light;
}

export function SettingsScreen({
	children,
	refreshing = false,
	onRefresh,
}: {
	children: ReactNode;
	refreshing?: boolean;
	onRefresh?: () => void | Promise<void>;
}) {
	const theme = useTheme();

	const handleRefresh = () => {
		if (!onRefresh) return;
		void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(
			() => undefined,
		);
		void onRefresh();
	};

	return (
		<SafeAreaView
			style={{ flex: 1, backgroundColor: theme.background }}
			edges={["left", "right", "bottom"]}
		>
			<ScrollView
				showsVerticalScrollIndicator={false}
				contentContainerStyle={styles.container}
				keyboardShouldPersistTaps="handled"
				refreshControl={
					onRefresh ? (
						<RefreshControl
							refreshing={refreshing}
							onRefresh={handleRefresh}
							tintColor={theme.primary}
							colors={[theme.primary]}
							progressBackgroundColor={theme.backgroundElement}
						/>
					) : undefined
				}
			>
				{children}
			</ScrollView>
		</SafeAreaView>
	);
}

export function Field({
	icon,
	label,
	placeholder,
	...props
}: TextInputProps & {
	icon: ComponentProps<typeof Ionicons>["name"];
	label: string;
	placeholder?: string;
}) {
	const theme = useTheme();
	return (
		<View style={styles.field}>
			<Text style={[styles.label, { color: theme.textSecondary }]}>
				{label}
			</Text>
			<View
				style={[styles.inputRow, { backgroundColor: theme.backgroundElement }]}
			>
				<Ionicons
					name={icon}
					size={22}
					color={theme.mutedForeground}
					style={{ opacity: 0.6 }}
				/>
				<TextInput
					accessibilityLabel={label}
					placeholder={placeholder}
					placeholderTextColor={theme.mutedForeground}
					selectionColor={theme.primary}
					style={[styles.input, { color: theme.text }]}
					{...props}
				/>
			</View>
		</View>
	);
}

export function PrimaryButton({
	title,
	onPress,
	disabled,
}: {
	title: string;
	onPress: () => void;
	disabled?: boolean;
}) {
	const theme = useTheme();

	const handlePress = () => {
		void Haptics.selectionAsync().catch(() => undefined);
		onPress();
	};

	return (
		<Pressable
			onPress={handlePress}
			disabled={disabled}
			accessibilityRole="button"
			style={({ pressed }) => [
				styles.button,
				{ backgroundColor: theme.primary },
				(pressed || disabled) && { opacity: 0.7 },
			]}
		>
			<Text style={[styles.buttonText, { color: theme.primaryForeground }]}>
				{title}
			</Text>
		</Pressable>
	);
}

const styles = StyleSheet.create({
	container: {
		padding: 20,
		gap: Spacing.three,
		width: "100%",
		maxWidth: MaxContentWidth,
		alignSelf: "center",
	},
	field: { gap: Spacing.two },
	label: { fontSize: 14, paddingHorizontal: Spacing.one },
	inputRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: 12,
		paddingHorizontal: 14,
		borderRadius: Radius.base + 4,
	},
	input: { flex: 1, fontSize: 16, paddingVertical: 14 },
	button: {
		borderRadius: Radius.base + 4,
		paddingVertical: 15,
		alignItems: "center",
		marginTop: Spacing.two,
	},
	buttonText: { fontSize: 16, fontWeight: "600" },
});
