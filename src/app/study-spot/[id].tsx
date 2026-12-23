import { ComponentProps, ReactNode, useEffect, useState } from "react";
import {
	ActivityIndicator,
	ScrollView,
	StyleSheet,
	Text,
	View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Stack, useLocalSearchParams } from "expo-router";
import {
	SafeAreaView,
	useSafeAreaInsets,
} from "react-native-safe-area-context";

import { useTheme } from "@/components/settings-ui";
import { MaxContentWidth, Radius, Spacing } from "@/constants/theme";
import { getSelectedSpot } from "@/lib/selected-spot-store";
import { supabase } from "@/lib/supabase";
import type { DayKey, OpeningHours, StudySpot } from "@/types/study-spot";

type IconName = ComponentProps<typeof Ionicons>["name"];
type Theme = ReturnType<typeof useTheme>;

const DAY_LABELS: { key: DayKey; label: string }[] = [
	{ key: "mon", label: "Ma" },
	{ key: "tue", label: "Di" },
	{ key: "wed", label: "Wo" },
	{ key: "thu", label: "Do" },
	{ key: "fri", label: "Vr" },
	{ key: "sat", label: "Za" },
	{ key: "sun", label: "Zo" },
];

function formatWeeklyOpeningHours(
	openingHours: OpeningHours | null | undefined,
): string | null {
	if (!openingHours) return null;

	const lines = DAY_LABELS.map(({ key, label }) => {
		const entry = openingHours[key];
		if (!entry || entry.closed || !entry.open || !entry.close) {
			return `${label}: Gesloten`;
		}
		return `${label}: ${entry.open}–${entry.close}`;
	});

	return lines.join("\n");
}

function SectionTitle({ title, theme }: { title: string; theme: Theme }) {
	return (
		<Text style={[styles.sectionTitle, { color: theme.textSecondary }]}>
			{title}
		</Text>
	);
}

function DetailRow({
	theme,
	icon,
	label,
	value,
	right,
	multiline = false,
}: {
	theme: Theme;
	icon: IconName;
	label: string;
	value?: string;
	right?: ReactNode;
	multiline?: boolean;
}) {
	return (
		<View
			style={[styles.row, { borderBottomColor: theme.border ?? "transparent" }]}
		>
			<View style={styles.rowHeader}>
				<Ionicons
					name={icon}
					size={18}
					color={theme.mutedForeground}
					style={styles.icon}
				/>

				<Text
					style={[styles.rowLabel, { color: theme.text }]}
					numberOfLines={1}
				>
					{label}
				</Text>

				{right}
			</View>

			{value ? (
				<View style={styles.rowContent}>
					<Text
						style={[
							styles.rowValue,
							{ color: theme.textSecondary },
							multiline && styles.rowValueMultiline,
						]}
						numberOfLines={multiline ? undefined : 2}
					>
						{value}
					</Text>
				</View>
			) : null}
		</View>
	);
}

function AmenityPill({
	label,
	active,
	theme,
}: {
	label: string;
	active: boolean;
	theme: Theme;
}) {
	return (
		<View
			style={[
				styles.pill,
				{
					backgroundColor: active
						? theme.backgroundSelected
						: theme.backgroundElement,
				},
			]}
		>
			<Ionicons
				name={active ? "checkmark" : "close"}
				size={16}
				color={active ? theme.primary : theme.destructive}
			/>
			<Text
				style={[
					styles.pillText,
					{ color: active ? theme.text : theme.mutedForeground },
				]}
			>
				{label}
			</Text>
		</View>
	);
}

export default function StudySpotDetailScreen() {
	const { id } = useLocalSearchParams<{ id: string }>();
	const insets = useSafeAreaInsets();
	const theme = useTheme();

	const cached = getSelectedSpot();
	const initialSpot = cached && cached.id === id ? cached : null;

	const [spot, setSpot] = useState<StudySpot | null>(initialSpot);
	const [loading, setLoading] = useState(!initialSpot);
	const [errorMsg, setErrorMsg] = useState<string | null>(null);

	useEffect(() => {
		if (!id) return;

		let active = true;
		const hasCachedForId = spot?.id === id;

		(async () => {
			if (!hasCachedForId) {
				setLoading(true);
			}

			const { data, error } = await supabase
				.from("study_spots")
				.select(
					"id, name, building, floor_or_area, address, city, description, has_power, has_wifi, has_coffee, is_quiet_zone, opening_hours, total_seats, latitude, longitude",
				)
				.eq("id", id)
				.single();

			if (!active) return;

			if (error) {
				if (!hasCachedForId) {
					setErrorMsg(error.message);
				}
				setLoading(false);
				return;
			}

			setSpot(data as StudySpot);
			setErrorMsg(null);
			setLoading(false);
		})();

		return () => {
			active = false;
		};
	}, [id]); // eslint-disable-line react-hooks/exhaustive-deps

	const weeklyHours = formatWeeklyOpeningHours(spot?.opening_hours);
	const coordinates =
		spot?.latitude != null && spot?.longitude != null
			? `${spot.latitude.toFixed(5)}, ${spot.longitude.toFixed(5)}`
			: null;

	return (
		<SafeAreaView
			style={[styles.screen, { backgroundColor: theme.background }]}
			edges={["left", "right", "bottom"]}
		>
			<Stack.Screen
				options={{
					headerShown: true,
					headerTransparent: false,
					headerBlurEffect: "systemMaterial",
					headerShadowVisible: false,
					headerStyle: { backgroundColor: theme.background },
					headerTintColor: theme.text,
					headerTitleStyle: { color: theme.text, fontWeight: "600" },
					title: spot?.name ?? "Studieplek",
					headerBackTitle: "Terug",
					headerBackButtonDisplayMode: "minimal",
				}}
			/>

			{loading ? (
				<View style={styles.centered}>
					<ActivityIndicator color={theme.primary} />
				</View>
			) : !spot ? (
				<View style={styles.centered}>
					<Text style={[styles.errorText, { color: theme.textSecondary }]}>
						{errorMsg ?? "Studieplek niet gevonden."}
					</Text>
				</View>
			) : (
				<ScrollView
					style={{ backgroundColor: theme.background }}
					contentContainerStyle={[
						styles.container,
						{ paddingBottom: Math.max(insets.bottom, 24) + Spacing.four },
					]}
				>
					<View
						style={[
							styles.hero,
							{ borderBottomColor: theme.border ?? "transparent" },
						]}
					>
						<View
							style={[
								styles.heroIcon,
								{ backgroundColor: theme.backgroundElement },
							]}
						>
							<Ionicons
								name="library-outline"
								size={24}
								color={theme.primary}
							/>
						</View>
						<View style={styles.heroText}>
							<Text style={[styles.title, { color: theme.text }]}>
								{spot.name}
							</Text>
							<Text style={[styles.subtitle, { color: theme.textSecondary }]}>
								{spot.building} · {spot.floor_or_area} · {spot.city}
							</Text>
						</View>
					</View>

					<SectionTitle title="Overzicht" theme={theme} />
					{spot.address ? (
						<DetailRow
							theme={theme}
							icon="location-outline"
							label="Adres"
							value={spot.address}
						/>
					) : null}
					<DetailRow
						theme={theme}
						icon="people-outline"
						label="Capaciteit"
						value={`${spot.total_seats} studieplaatsen`}
					/>
					{weeklyHours ? (
						<DetailRow
							theme={theme}
							icon="time-outline"
							label="Openingstijden"
							value={weeklyHours}
							multiline
						/>
					) : null}
					{coordinates ? (
						<DetailRow
							theme={theme}
							icon="compass-outline"
							label="Coördinaten"
							value={coordinates}
						/>
					) : null}

					<SectionTitle title="Voorzieningen" theme={theme} />
					<View style={styles.pills}>
						<AmenityPill label="Stroom" active={spot.has_power} theme={theme} />
						<AmenityPill label="Wifi" active={spot.has_wifi} theme={theme} />
						<AmenityPill
							label="Koffie"
							active={spot.has_coffee}
							theme={theme}
						/>
						<AmenityPill
							label="Stiltezone"
							active={spot.is_quiet_zone}
							theme={theme}
						/>
					</View>

					{spot.description ? (
						<>
							<SectionTitle title="Beschrijving" theme={theme} />
							<DetailRow
								theme={theme}
								icon="document-text-outline"
								label="Toelichting"
								value={spot.description}
								multiline
							/>
						</>
					) : null}
				</ScrollView>
			)}
		</SafeAreaView>
	);
}

const styles = StyleSheet.create({
	screen: { flex: 1 },
	centered: {
		flex: 1,
		justifyContent: "center",
		alignItems: "center",
		padding: Spacing.four,
	},
	errorText: { fontSize: 15, textAlign: "center" },
	container: {
		paddingHorizontal: Spacing.two,
		width: "100%",
		maxWidth: MaxContentWidth,
		alignSelf: "center",
	},
	hero: {
		flexDirection: "row",
		alignItems: "center",
		gap: Spacing.three,
		paddingHorizontal: 12,
		paddingVertical: Spacing.four,
		borderBottomWidth: StyleSheet.hairlineWidth,
	},
	heroIcon: {
		width: 48,
		height: 48,
		borderRadius: 24,
		justifyContent: "center",
		alignItems: "center",
	},
	heroText: { flex: 1, gap: Spacing.half },
	title: { fontSize: 22, fontWeight: "700", letterSpacing: -0.3 },
	subtitle: { fontSize: 15 },
	sectionTitle: {
		fontSize: 14,
		paddingHorizontal: 12,
		marginTop: Spacing.four,
		marginBottom: Spacing.two,
	},
	row: {
		minHeight: 50,
		paddingHorizontal: 12,
		paddingVertical: Spacing.two,
		borderRadius: Radius.base,
		borderBottomWidth: StyleSheet.hairlineWidth,
		flexDirection: "column",
		alignItems: "stretch",
		gap: 4,
	},
	icon: {
		width: 20,
		marginRight: 4,
		opacity: 0.7,
	},
	rowHeader: {
		flexDirection: "row",
		alignItems: "center",
		minHeight: 26,
	},
	rowLabel: {
		flex: 1,
		fontSize: 16,
		fontWeight: "500",
	},
	rowContent: {
		flexDirection: "row",
		alignItems: "flex-start",
		width: "100%",
	},
	rowValue: {
		fontSize: 14,
		lineHeight: 20,
		textAlign: "left",
		width: "100%",
	},
	rowValueMultiline: {
		marginTop: 2,
	},
	pills: {
		flexDirection: "row",
		flexWrap: "wrap",
		gap: Spacing.two,
		paddingHorizontal: 12,
	},
	pill: {
		flexDirection: "row",
		alignItems: "center",
		gap: 6,
		paddingHorizontal: 12,
		paddingVertical: 7,
		borderRadius: 999,
	},
	pillText: {
		fontSize: 14,
		fontWeight: "500",
	},
});
