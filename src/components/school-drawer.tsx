import { Ionicons } from "@expo/vector-icons";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
	ActivityIndicator,
	Animated,
	FlatList,
	Modal,
	Pressable,
	StyleSheet,
	Text,
	TextInput,
	useColorScheme,
	View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Colors, MaxContentWidth, Radius, Spacing } from "@/constants/theme";
import { supabase } from "@/lib/supabase";

export type SchoolOption = {
	id: string;
	name: string;
	address: string | null;
};

type SchoolDrawerProps = {
	visible: boolean;
	selectedId: string | null;
	onClose: () => void;
	onSelect: (school: SchoolOption) => void;
};

export function SchoolDrawer({
	visible,
	selectedId,
	onClose,
	onSelect,
}: SchoolDrawerProps) {
	const insets = useSafeAreaInsets();
	const isDark = useColorScheme() === "dark";
	const theme = isDark ? Colors.dark : Colors.light;

	const [schools, setSchools] = useState<SchoolOption[]>([]);
	const [query, setQuery] = useState("");
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState("");
	const [modalVisible, setModalVisible] = useState(visible);

	const backdropOpacity = useRef(new Animated.Value(0)).current;
	const sheetTranslateY = useRef(new Animated.Value(28)).current;

	const targetBackdropOpacity = isDark ? 0.58 : 0.34;

	const loadSchools = useCallback(async () => {
		setLoading(true);
		setError("");
		const { data, error: dbError } = await supabase
			.from("schools")
			.select("id, name, address")
			.order("name", { ascending: true });

		if (dbError) {
			setError("Scholen konden niet geladen worden.");
			setSchools([]);
		} else {
			setSchools((data ?? []) as SchoolOption[]);
		}
		setLoading(false);
	}, []);

	useEffect(() => {
		if (visible) {
			setModalVisible(true);
			void loadSchools();
			Animated.parallel([
				Animated.timing(backdropOpacity, {
					toValue: targetBackdropOpacity,
					duration: 200,
					useNativeDriver: true,
				}),
				Animated.timing(sheetTranslateY, {
					toValue: 0,
					duration: 220,
					useNativeDriver: true,
				}),
			]).start();
		} else if (modalVisible) {
			Animated.parallel([
				Animated.timing(backdropOpacity, {
					toValue: 0,
					duration: 160,
					useNativeDriver: true,
				}),
				Animated.timing(sheetTranslateY, {
					toValue: 28,
					duration: 160,
					useNativeDriver: true,
				}),
			]).start(({ finished }) => {
				if (finished) {
					setModalVisible(false);
				}
			});
		}
	}, [
		visible,
		modalVisible,
		backdropOpacity,
		sheetTranslateY,
		targetBackdropOpacity,
		loadSchools,
	]);

	const filtered = useMemo(() => {
		const q = query.trim().toLowerCase();
		if (!q) return schools;
		return schools.filter(
			(s) =>
				s.name.toLowerCase().includes(q) ||
				(s.address ?? "").toLowerCase().includes(q),
		);
	}, [schools, query]);

	return (
		<Modal
			visible={modalVisible}
			animationType="none"
			transparent
			statusBarTranslucent
			onRequestClose={onClose}
		>
			<View style={styles.root}>
				<Animated.View
					pointerEvents="none"
					style={[
						styles.backdrop,
						{
							backgroundColor: "#000000",
							opacity: backdropOpacity,
						},
					]}
				/>

				<Pressable style={styles.backdropFill} onPress={onClose} />

				<Animated.View
					style={[
						styles.sheet,
						{
							backgroundColor: theme.popover,
							borderColor: theme.border,
							paddingBottom: Math.max(insets.bottom, Spacing.three),
							transform: [{ translateY: sheetTranslateY }],
						},
					]}
				>
					<View style={styles.handleWrap}>
						<View
							style={[
								styles.handle,
								{ backgroundColor: theme.backgroundSelected },
							]}
						/>
					</View>

					<View style={styles.sheetHeader}>
						<Text
							style={[styles.sheetTitle, { color: theme.popoverForeground }]}
						>
							Kies je school
						</Text>
						<Pressable
							onPress={onClose}
							hitSlop={10}
							accessibilityRole="button"
							accessibilityLabel="Sluit schoollijst"
						>
							<Ionicons name="close" size={24} color={theme.mutedForeground} />
						</Pressable>
					</View>

					<View
						style={[
							styles.searchRow,
							{
								backgroundColor: theme.backgroundElement,
								borderColor: theme.border,
							},
						]}
					>
						<Ionicons
							name="search-outline"
							size={20}
							color={theme.mutedForeground}
							style={styles.searchIcon}
						/>
						<TextInput
							value={query}
							onChangeText={setQuery}
							placeholder="Zoek op naam of adres..."
							placeholderTextColor={theme.textSecondary}
							autoCorrect={false}
							style={[styles.searchInput, { color: theme.text }]}
						/>
					</View>

					{loading ? (
						<View style={styles.stateBox}>
							<ActivityIndicator color={theme.primary} />
						</View>
					) : error ? (
						<View style={styles.stateBox}>
							<Text style={[styles.stateText, { color: theme.destructive }]}>
								{error}
							</Text>
						</View>
					) : (
						<FlatList
							data={filtered}
							keyExtractor={(item) => item.id}
							keyboardShouldPersistTaps="handled"
							showsVerticalScrollIndicator={false}
							contentContainerStyle={styles.listContent}
							ListEmptyComponent={
								<View style={styles.stateBox}>
									<Text
										style={[styles.stateText, { color: theme.textSecondary }]}
									>
										Geen scholen gevonden.
									</Text>
								</View>
							}
							renderItem={({ item }) => {
								const isSelected = item.id === selectedId;
								return (
									<Pressable
										onPress={() => {
											onSelect(item);
											onClose();
										}}
										style={({ pressed }) => [
											styles.schoolRow,
											{
												backgroundColor: isSelected
													? theme.accent
													: pressed
														? theme.backgroundElement
														: "transparent",
											},
										]}
									>
										<Ionicons
											name="school-outline"
											size={22}
											color={isSelected ? theme.primary : theme.mutedForeground}
											style={styles.schoolIcon}
										/>
										<View style={styles.schoolMeta}>
											<Text
												style={[
													styles.schoolName,
													{
														color: isSelected
															? theme.accentForeground
															: theme.text,
													},
												]}
											>
												{item.name}
											</Text>
											{item.address ? (
												<Text
													style={[
														styles.schoolAddress,
														{ color: theme.textSecondary },
													]}
													numberOfLines={1}
												>
													{item.address}
												</Text>
											) : null}
										</View>
										{isSelected ? (
											<Ionicons
												name="checkmark-circle"
												size={22}
												color={theme.primary}
											/>
										) : null}
									</Pressable>
								);
							}}
						/>
					)}
				</Animated.View>
			</View>
		</Modal>
	);
}

const styles = StyleSheet.create({
	root: {
		flex: 1,
		justifyContent: "flex-end",
	},
	backdrop: {
		...StyleSheet.absoluteFill,
	},
	backdropFill: {
		...StyleSheet.absoluteFill,
	},
	sheet: {
		maxHeight: "78%",
		width: "100%",
		maxWidth: MaxContentWidth,
		alignSelf: "center",
		borderTopLeftRadius: Radius.base * 2,
		borderTopRightRadius: Radius.base * 2,
		borderWidth: StyleSheet.hairlineWidth,
		paddingHorizontal: Spacing.two,
	},
	handleWrap: { alignItems: "center", paddingTop: Spacing.two },
	handle: { width: 40, height: 4, borderRadius: 2 },
	sheetHeader: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		paddingHorizontal: 12,
		paddingVertical: Spacing.three,
	},
	sheetTitle: { fontSize: 18, fontWeight: "700" },
	searchRow: {
		flexDirection: "row",
		alignItems: "center",
		minHeight: 46,
		paddingHorizontal: 12,
		borderRadius: Radius.base,
		borderWidth: StyleSheet.hairlineWidth,
		marginBottom: Spacing.two,
	},
	searchIcon: { marginRight: 10, opacity: 0.7 },
	searchInput: { flex: 1, fontSize: 16, paddingVertical: 10 },
	listContent: { paddingBottom: Spacing.three, gap: Spacing.one },
	schoolRow: {
		flexDirection: "row",
		alignItems: "center",
		paddingHorizontal: 12,
		paddingVertical: 12,
		borderRadius: Radius.base,
	},
	schoolIcon: { width: 24, marginRight: 12 },
	schoolMeta: { flex: 1, gap: 2 },
	schoolName: { fontSize: 16, fontWeight: "600" },
	schoolAddress: { fontSize: 13 },
	stateBox: { paddingVertical: Spacing.five, alignItems: "center" },
	stateText: { fontSize: 15 },
});
