import { Ionicons } from "@expo/vector-icons";
import { ReactNode, useState } from "react";
import {
	KeyboardAvoidingView,
	Platform,
	Pressable,
	ScrollView,
	Text,
	TextInput,
	TextInputProps,
	View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuthTheme } from "@/hooks/use-auth-theme";

export function AuthScreen({
	title,
	children,
}: {
	title: string;
	children: ReactNode;
}) {
	const { c, font, space } = useAuthTheme();
	const insets = useSafeAreaInsets();
	return (
		<KeyboardAvoidingView
			style={{ flex: 1, backgroundColor: c.background }}
			behavior={Platform.OS === "ios" ? "padding" : "height"}
		>
			<ScrollView
				showsVerticalScrollIndicator={false}
				keyboardShouldPersistTaps="handled"
				contentContainerStyle={{
					flexGrow: 1,
					justifyContent: "center",
					gap: space.md,
					paddingHorizontal: space.lg,
					paddingTop: insets.top + space.lg,
					paddingBottom: insets.bottom + space.lg,
				}}
			>
				<Text
					accessibilityRole="header"
					style={{
						color: c.foreground,
						fontFamily: font,
						fontSize: 28,
						fontWeight: "700",
						marginBottom: space.md,
					}}
				>
					{title}
				</Text>
				{children}
			</ScrollView>
		</KeyboardAvoidingView>
	);
}

export function Field({
	label,
	secure,
	...props
}: TextInputProps & { label: string; secure?: boolean }) {
	const { c, font, radius, space } = useAuthTheme();
	const [hidden, setHidden] = useState(true);
	const [focused, setFocused] = useState(false);
	return (
		<View
			style={{
				flexDirection: "row",
				alignItems: "center",
				minHeight: 52,
				paddingHorizontal: space.md,
				backgroundColor: c.card,
				borderRadius: radius.base,
				borderWidth: 1,
				borderColor: focused ? c.foreground : c.border,
			}}
		>
			<TextInput
				autoCapitalize="none"
				{...props}
				style={{
					flex: 1,
					color: c.foreground,
					fontFamily: font,
					fontSize: 16,
					paddingVertical: space.sm,
				}}
				placeholder={label}
				placeholderTextColor={c.mutedForeground}
				accessibilityLabel={label}
				secureTextEntry={secure && hidden}
				onFocus={() => setFocused(true)}
				onBlur={() => setFocused(false)}
			/>
			{secure && (
				<Pressable
					onPress={() => setHidden(!hidden)}
					hitSlop={12}
					accessibilityRole="button"
					accessibilityLabel={hidden ? `${label} tonen` : `${label} verbergen`}
				>
					<Ionicons
						name={hidden ? "eye-off-outline" : "eye-outline"}
						size={20}
						color={c.mutedForeground}
					/>
				</Pressable>
			)}
		</View>
	);
}

export function PrimaryButton({
	label,
	onPress,
	disabled = false,
}: {
	label: string;
	onPress: () => void | Promise<void>;
	disabled?: boolean;
}) {
	const { c, font } = useAuthTheme();
	return (
		<Pressable
			onPress={onPress}
			disabled={disabled}
			accessibilityRole="button"
			accessibilityLabel={label}
			accessibilityState={{ disabled }}
			style={({ pressed }) => ({
				minHeight: 54,
				borderRadius: 999,
				alignItems: "center",
				justifyContent: "center",
				backgroundColor: c.primary,
				opacity: disabled ? 0.5 : pressed ? 0.8 : 1,
			})}
		>
			<Text
				style={{
					color: c.primaryForeground,
					fontFamily: font,
					fontSize: 16,
					fontWeight: "700",
				}}
			>
				{label}
			</Text>
		</Pressable>
	);
}

export function TextLink({
	label,
	prefix,
	onPress,
}: {
	label: string;
	prefix?: string;
	onPress: () => void;
}) {
	const { c, font } = useAuthTheme();
	return (
		<Pressable
			onPress={onPress}
			hitSlop={12}
			accessibilityRole="link"
			accessibilityLabel={label}
		>
			<Text
				style={{
					color: c.mutedForeground,
					fontFamily: font,
					textAlign: "center",
				}}
			>
				{prefix ? `${prefix} ` : ""}
				<Text style={{ color: c.foreground, fontWeight: "700" }}>{label}</Text>
			</Text>
		</Pressable>
	);
}

export function ErrorText({ message }: { message: string }) {
	const { c, font } = useAuthTheme();
	return message ? (
		<Text
			accessibilityLiveRegion="polite"
			style={{ color: c.destructive, fontFamily: font }}
		>
			{message}
		</Text>
	) : null;
}

export const isEmail = (value: string) => /^\S+@\S+\.\S+$/.test(value.trim());
