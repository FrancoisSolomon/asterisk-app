import { useEffect, useState } from "react";
import {
	FlatList,
	Pressable,
	StyleSheet,
	Text,
	useColorScheme,
	View,
} from "react-native";
import { BottomSheet, RNHostView } from "@expo/ui";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Colors, Fonts, Radius, Spacing } from "@/constants/theme";
import type { StudySpot } from "@/types/study-spot";

type SpotModalProps = {
	spot: StudySpot | null;
	onClose: () => void;
	onOpenDetails: (spot: StudySpot) => void;
};

type ThemePalette = (typeof Colors)[keyof typeof Colors];

type AmenityItem = {
	key: string;
	label: string;
	active: boolean;
};

function AmenitySlideCard({
	item,
	palette,
}: {
	item: AmenityItem;
	palette: ThemePalette;
}) {
	return (
		<View
			style={[
				styles.amenityCard,
				{
					backgroundColor: item.active
						? palette.primaryForeground
						: palette.backgroundElement,
					borderColor: item.active ? palette.primary : palette.border,
				},
			]}
		>
			<Text
				style={[
					styles.amenityStatus,
					{
						color: item.active ? palette.primary : palette.textSecondary,
						fontFamily: Fonts?.sans,
					},
				]}
			>
				{item.active ? "✓" : "✕"}
			</Text>
			<Text
				style={[
					styles.amenityLabel,
					{ color: palette.text, fontFamily: Fonts?.sans },
				]}
			>
				{item.label}
			</Text>
		</View>
	);
}

function StatCard({
	label,
	value,
	palette,
}: {
	label: string;
	value: string;
	palette: ThemePalette;
}) {
	return (
		<View
			style={[
				styles.statCard,
				{
					backgroundColor: palette.backgroundElement,
					borderColor: palette.border,
				},
			]}
		>
			<Text
				style={[
					styles.statValue,
					{ color: palette.text, fontFamily: Fonts?.sans },
				]}
			>
				{value}
			</Text>
			<Text
				style={[
					styles.statLabel,
					{ color: palette.textSecondary, fontFamily: Fonts?.sans },
				]}
			>
				{label}
			</Text>
		</View>
	);
}

export function SpotModal({ spot, onClose, onOpenDetails }: SpotModalProps) {
	const insets = useSafeAreaInsets();
	const scheme = useColorScheme() ?? "light";
	const palette = Colors[scheme];
	const [activeSpot, setActiveSpot] = useState<StudySpot | null>(spot);

	useEffect(() => {
		if (spot) {
			setActiveSpot(spot);
		}
	}, [spot]);

	const displaySpot = spot ?? activeSpot;
	if (!displaySpot) {
		return null;
	}

	const amenities: AmenityItem[] = [
		{ key: "power", label: "Stroom", active: displaySpot.has_power },
		{ key: "wifi", label: "Wifi", active: displaySpot.has_wifi },
		{ key: "coffee", label: "Koffie", active: displaySpot.has_coffee },
		{ key: "quiet", label: "Stiltezone", active: displaySpot.is_quiet_zone },
	];

	return (
		<BottomSheet
			isPresented={spot !== null}
			onDismiss={onClose}
			snapPoints={["half"]}
			containerColor={palette.card}
			contentPadding={{
				top: Spacing.four,
				bottom: Spacing.four,
				left: insets.left + Spacing.three,
				right: insets.right + Spacing.three,
			}}
		>
			<RNHostView>
				<View style={styles.sheetContent}>
					<View style={styles.header}>
						<View style={styles.titleGroup}>
							<Text
								style={[
									styles.eyebrow,
									{ color: palette.primary, fontFamily: Fonts?.sans },
								]}
							>
								STUDIEPLEK OVERZICHT
							</Text>
							<Text
								style={[
									styles.title,
									{ color: palette.text, fontFamily: Fonts?.sans },
								]}
							>
								{displaySpot.name}
							</Text>
							<Text
								style={[
									styles.meta,
									{ color: palette.textSecondary, fontFamily: Fonts?.sans },
								]}
							>
								{displaySpot.building} · {displaySpot.floor_or_area} ·{" "}
								{displaySpot.city}
							</Text>
						</View>
						<Pressable
							accessibilityLabel="Sluit modal"
							onPress={onClose}
							style={[
								styles.closeBtn,
								{ backgroundColor: palette.backgroundElement },
							]}
						>
							<Text
								style={[
									styles.closeBtnText,
									{ color: palette.text, fontFamily: Fonts?.sans },
								]}
							>
								✕
							</Text>
						</Pressable>
					</View>

					<View style={styles.statsGrid}>
						<StatCard
							label="Studieplaatsen"
							value={`${displaySpot.total_seats}`}
							palette={palette}
						/>
						<StatCard
							label="Verdieping / zone"
							value={displaySpot.floor_or_area}
							palette={palette}
						/>
					</View>

					<View style={styles.section}>
						<Text
							style={[
								styles.sectionTitle,
								{ color: palette.text, fontFamily: Fonts?.sans },
							]}
						>
							Voorzieningen
						</Text>
						<FlatList
							data={amenities}
							keyExtractor={(item) => item.key}
							horizontal
							nestedScrollEnabled
							showsHorizontalScrollIndicator={false}
							contentContainerStyle={styles.amenitiesList}
							renderItem={({ item }) => (
								<AmenitySlideCard item={item} palette={palette} />
							)}
						/>
					</View>

					<Pressable
						onPress={() => onOpenDetails(displaySpot)}
						style={({ pressed }) => [
							styles.detailsBtn,
							{ backgroundColor: palette.primary },
							pressed && styles.detailsBtnPressed,
						]}
					>
						<Text
							style={[
								styles.detailsBtnText,
								{ color: palette.primaryForeground, fontFamily: Fonts?.sans },
							]}
						>
							Bekijk volledige info
						</Text>
					</Pressable>
				</View>
			</RNHostView>
		</BottomSheet>
	);
}

const styles = StyleSheet.create({
	sheetContent: {
		gap: Spacing.four,
		paddingTop: Spacing.two,
	},
	header: {
		flexDirection: "row",
		justifyContent: "space-between",
		alignItems: "flex-start",
		gap: Spacing.three,
	},
	titleGroup: {
		flex: 1,
		gap: Spacing.half,
	},
	eyebrow: {
		fontSize: 11,
		fontWeight: "700",
		letterSpacing: 0.6,
	},
	title: {
		fontSize: 24,
		fontWeight: "700",
	},
	meta: {
		fontSize: 14,
	},
	closeBtn: {
		width: Spacing.five,
		height: Spacing.five,
		borderRadius: Radius.base * 1.6,
		alignItems: "center",
		justifyContent: "center",
	},
	closeBtnText: {
		fontSize: 15,
		fontWeight: "600",
	},
	statsGrid: {
		flexDirection: "row",
		gap: Spacing.two + Spacing.half,
	},
	statCard: {
		flex: 1,
		padding: Spacing.three,
		borderRadius: Radius.base * 1.4,
		borderWidth: 1,
		gap: Spacing.one,
	},
	statValue: {
		fontSize: 20,
		fontWeight: "700",
	},
	statLabel: {
		fontSize: 12,
	},
	section: {
		gap: Spacing.two,
	},
	sectionTitle: {
		fontSize: 15,
		fontWeight: "700",
	},
	amenitiesList: {
		gap: Spacing.two,
		paddingVertical: Spacing.half,
	},
	amenityCard: {
		flexDirection: "row",
		alignItems: "center",
		paddingVertical: Spacing.two,
		paddingHorizontal: Spacing.three,
		borderRadius: Radius.base * 1.4,
		borderWidth: 1,
		gap: Spacing.one + Spacing.half,
	},
	amenityStatus: {
		fontSize: 15,
		fontWeight: "700",
	},
	amenityLabel: {
		fontSize: 14,
		fontWeight: "600",
	},
	detailsBtn: {
		paddingVertical: Spacing.three,
		borderRadius: Radius.base * 1.4,
		alignItems: "center",
	},
	detailsBtnPressed: {
		opacity: 0.88,
	},
	detailsBtnText: {
		fontSize: 16,
		fontWeight: "600",
	},
});
