import { useCallback, useState } from "react";
import {
	ActivityIndicator,
	Alert,
	Pressable,
	ScrollView,
	StyleSheet,
	Text,
	View,
} from "react-native";
import {
	SafeAreaView,
	useSafeAreaInsets,
} from "react-native-safe-area-context";

import { supabase } from "@/lib/supabase";
import { useAuth } from "@/providers/auth-provider";

function getInitials(email?: string | null, fullName?: string | null): string {
	const source = (fullName || email || "?").trim();
	const parts = source.split(/[\s@._-]+/).filter(Boolean);
	if (parts.length >= 2) {
		return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
	}
	return source.slice(0, 2).toUpperCase();
}

export default function ProfileScreen() {
	const { session, loading } = useAuth();
	const insets = useSafeAreaInsets();
	const [signingOut, setSigningOut] = useState(false);

	const user = session?.user;
	const email = user?.email ?? "Geen e-mailadres";
	const fullName =
		(user?.user_metadata?.full_name as string | undefined) ||
		(user?.user_metadata?.name as string | undefined) ||
		"Gebruiker";
	const createdAt = user?.created_at
		? new Date(user.created_at).toLocaleDateString("nl-BE", {
				day: "numeric",
				month: "long",
				year: "numeric",
			})
		: null;

	const handleSignOut = useCallback(async () => {
		setSigningOut(true);
		const { error } = await supabase.auth.signOut();
		setSigningOut(false);

		if (error) {
			Alert.alert("Uitloggen mislukt", error.message);
		}
	}, []);

	const confirmSignOut = useCallback(() => {
		Alert.alert("Uitloggen", "Weet je zeker dat je wilt uitloggen?", [
			{ text: "Annuleren", style: "cancel" },
			{ text: "Uitloggen", style: "destructive", onPress: handleSignOut },
		]);
	}, [handleSignOut]);

	return (
		<SafeAreaView style={styles.safeArea} edges={["top"]}>
			{loading ? (
				<View style={styles.centered}>
					<ActivityIndicator />
				</View>
			) : (
				<ScrollView
					contentContainerStyle={[
						styles.container,
						{ paddingBottom: Math.max(insets.bottom, 24) + 12 },
					]}
				>
					<View style={styles.headerCard}>
						<View style={styles.avatar}>
							<Text style={styles.avatarText}>
								{getInitials(email, fullName)}
							</Text>
						</View>
						<View style={styles.headerInfo}>
							<Text style={styles.name} numberOfLines={1}>
								{fullName}
							</Text>
							<Text style={styles.email} numberOfLines={1}>
								{email}
							</Text>
						</View>
					</View>

					<View style={styles.card}>
						<Text style={styles.label}>Accountgegevens</Text>

						<View style={styles.row}>
							<Text style={styles.rowKey}>E-mail</Text>
							<Text style={styles.rowValue} numberOfLines={1}>
								{email}
							</Text>
						</View>

						{createdAt ? (
							<View style={styles.row}>
								<Text style={styles.rowKey}>Lid sinds</Text>
								<Text style={styles.rowValue}>{createdAt}</Text>
							</View>
						) : null}

						<View style={[styles.row, styles.rowLast]}>
							<Text style={styles.rowKey}>Gebruikers-ID</Text>
							<Text style={styles.rowValueMono} numberOfLines={1}>
								{user?.id ?? "-"}
							</Text>
						</View>
					</View>

					<Pressable
						onPress={confirmSignOut}
						disabled={signingOut}
						style={({ pressed }) => [
							styles.signOutButton,
							pressed && styles.signOutButtonPressed,
							signingOut && styles.signOutButtonDisabled,
						]}
					>
						{signingOut ? (
							<ActivityIndicator color="#ffffff" />
						) : (
							<Text style={styles.signOutText}>Uitloggen</Text>
						)}
					</Pressable>
				</ScrollView>
			)}
		</SafeAreaView>
	);
}

const styles = StyleSheet.create({
	safeArea: {
		flex: 1,
		backgroundColor: "#ffffff",
	},
	centered: {
		flex: 1,
		justifyContent: "center",
		alignItems: "center",
		padding: 24,
	},
	container: {
		padding: 20,
		gap: 16,
	},
	headerCard: {
		flexDirection: "row",
		alignItems: "center",
		gap: 14,
		backgroundColor: "#f9fafb",
		borderRadius: 16,
		padding: 16,
		borderWidth: 1,
		borderColor: "#e5e7eb",
	},
	avatar: {
		width: 56,
		height: 56,
		borderRadius: 999,
		backgroundColor: "#111827",
		justifyContent: "center",
		alignItems: "center",
	},
	avatarText: {
		fontSize: 18,
		fontWeight: "700",
		color: "#ffffff",
	},
	headerInfo: {
		flex: 1,
		gap: 2,
	},
	name: {
		fontSize: 20,
		fontWeight: "700",
		color: "#111827",
	},
	email: {
		fontSize: 14,
		color: "#4b5563",
	},
	card: {
		backgroundColor: "#f9fafb",
		borderRadius: 16,
		padding: 16,
		gap: 12,
		borderWidth: 1,
		borderColor: "#e5e7eb",
	},
	label: {
		fontSize: 12,
		fontWeight: "700",
		color: "#6b7280",
		textTransform: "uppercase",
	},
	row: {
		flexDirection: "row",
		justifyContent: "space-between",
		alignItems: "center",
		gap: 12,
		paddingBottom: 10,
		borderBottomWidth: 1,
		borderBottomColor: "#e5e7eb",
	},
	rowLast: {
		paddingBottom: 0,
		borderBottomWidth: 0,
	},
	rowKey: {
		fontSize: 14,
		color: "#4b5563",
	},
	rowValue: {
		flexShrink: 1,
		fontSize: 14,
		fontWeight: "600",
		color: "#111827",
		textAlign: "right",
	},
	rowValueMono: {
		maxWidth: 180,
		fontSize: 12,
		color: "#6b7280",
		textAlign: "right",
	},
	signOutButton: {
		backgroundColor: "#dc2626",
		borderRadius: 14,
		paddingVertical: 14,
		alignItems: "center",
		justifyContent: "center",
		minHeight: 48,
	},
	signOutButtonPressed: {
		opacity: 0.88,
	},
	signOutButtonDisabled: {
		opacity: 0.6,
	},
	signOutText: {
		fontSize: 15,
		fontWeight: "700",
		color: "#ffffff",
	},
});
