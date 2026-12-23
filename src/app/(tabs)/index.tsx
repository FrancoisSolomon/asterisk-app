import { memo, useCallback, useEffect, useRef, useState } from "react";
import {
	ActivityIndicator,
	Alert,
	AppState,
	type AppStateStatus,
	Image,
	Linking,
	Platform,
	Pressable,
	StyleSheet,
	Text,
	View,
} from "react-native";
import * as Location from "expo-location";
import { SymbolView } from "expo-symbols";
import { useRouter } from "expo-router";
import MapView, {
	Marker,
	PROVIDER_GOOGLE,
	type LatLng,
	type Region,
} from "react-native-maps";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { SpotsCarouselModal } from "@/components/spots-carousel-modal";
import { setSelectedSpot } from "@/lib/selected-spot-store";
import { supabase } from "@/lib/supabase";
import type { StudySpot } from "@/types/study-spot";
import { useTheme } from "@/hooks/use-theme";
import { useColorScheme } from "@/hooks/use-color-scheme";

const STUDY_PIN_LIGHT = require("../../../assets/logo/primair-logo-blauw.png");
const STUDY_PIN_DARK = require("../../../assets/logo/primair-logo-wit.png");

const RADIUS_KM = 5;
const FIT_PADDING = { top: 90, right: 50, bottom: 120, left: 50 };

function distanceKm(a: LatLng, b: LatLng): number {
	const toRad = (deg: number) => (deg * Math.PI) / 180;
	const earthRadiusKm = 6371;
	const dLat = toRad(b.latitude - a.latitude);
	const dLon = toRad(b.longitude - a.longitude);
	const lat1 = toRad(a.latitude);
	const lat2 = toRad(b.latitude);

	const h =
		Math.sin(dLat / 2) ** 2 +
		Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;

	return 2 * earthRadiusKm * Math.asin(Math.sqrt(h));
}

function regionCenteredOnUser(
	userCoord: LatLng,
	nearbySpots: StudySpot[],
): Region {
	const latRad = (userCoord.latitude * Math.PI) / 180;
	const cosLat = Math.max(Math.cos(latRad), 0.1);

	const radiusLatDelta = (RADIUS_KM / 111.32) * 2.35;
	const radiusLonDelta = (RADIUS_KM / (111.32 * cosLat)) * 2.35;

	let maxLatOffset = radiusLatDelta / 2;
	let maxLonOffset = radiusLonDelta / 2;

	for (const spot of nearbySpots) {
		maxLatOffset = Math.max(
			maxLatOffset,
			Math.abs(spot.latitude - userCoord.latitude) * 1.25,
		);
		maxLonOffset = Math.max(
			maxLonOffset,
			Math.abs(spot.longitude - userCoord.longitude) * 1.25,
		);
	}

	return {
		latitude: userCoord.latitude,
		longitude: userCoord.longitude,
		latitudeDelta: Math.min(Math.max(maxLatOffset * 2, 0.04), 1.5),
		longitudeDelta: Math.min(Math.max(maxLonOffset * 2, 0.04), 1.5),
	};
}

type SpotMarkerProps = {
	spot: StudySpot;
	onSelect: (spot: StudySpot) => void;
};

const SpotMarker = memo(function SpotMarker({
	spot,
	onSelect,
}: SpotMarkerProps) {
	const theme = useTheme();
	const scheme = useColorScheme();
	const isDark = scheme === "dark";
	const [tracksViewChanges, setTracksViewChanges] = useState(true);

	useEffect(() => {
		setTracksViewChanges(true);
	}, [isDark]);

	return (
		<Marker
			coordinate={{ latitude: spot.latitude, longitude: spot.longitude }}
			anchor={{ x: 0.5, y: 0.5 }}
			tracksViewChanges={tracksViewChanges}
			onPress={(e) => {
				e.stopPropagation();
				onSelect(spot);
			}}
		>
			<View
				style={[
					styles.pinWrapper,
				]}
			>
				<Image
					source={isDark ? STUDY_PIN_DARK : STUDY_PIN_LIGHT}
					style={styles.pinImage}
					resizeMode="contain"
					onLoadEnd={() => setTracksViewChanges(false)}
				/>
			</View>
		</Marker>
	);
});

export default function MapScreen() {
	const router = useRouter();
	const mapRef = useRef<MapView | null>(null);
	const openedSettingsRef = useRef(false);
	const fitTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
	const flyTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
	const insets = useSafeAreaInsets();

	const [initialRegion, setInitialRegion] = useState<Region | null>(null);
	const [mapReady, setMapReady] = useState(false);
	const [spots, setSpots] = useState<StudySpot[]>([]);
	const [locationGranted, setLocationGranted] = useState<boolean | null>(null);
	const [activeModalSpotId, setActiveModalSpotId] = useState<string | null>(
		null,
	);
	const [bounceKey, setBounceKey] = useState(0);
	const [locating, setLocating] = useState(false);

	const flyToSpot = useCallback(async (coord: LatLng) => {
		if (flyTimeoutRef.current) {
			clearTimeout(flyTimeoutRef.current);
		}

		try {
			const camera = await mapRef.current?.getCamera();
			const currentCenter = camera?.center;

			const dist = currentCenter ? distanceKm(currentCenter, coord) : 1;

			if (dist > 0.35) {
				mapRef.current?.animateCamera(
					{
						center: {
							latitude: currentCenter
								? (currentCenter.latitude + coord.latitude) / 2
								: coord.latitude,
							longitude: currentCenter
								? (currentCenter.longitude + coord.longitude) / 2
								: coord.longitude,
						},
						zoom: Math.max((camera?.zoom ?? 15) - 2.5, 10.5),
					},
					{ duration: 680 },
				);

				flyTimeoutRef.current = setTimeout(() => {
					mapRef.current?.animateToRegion(
						{
							latitude: coord.latitude,
							longitude: coord.longitude,
							latitudeDelta: 0.015,
							longitudeDelta: 0.015,
						},
						1150,
					);
				}, 560);
				return;
			}
		} catch {
			// Fallback naar directe vloeiende animatie als getCamera faalt
		}

		mapRef.current?.animateToRegion(
			{
				latitude: coord.latitude,
				longitude: coord.longitude,
				latitudeDelta: 0.015,
				longitudeDelta: 0.015,
			},
			900,
		);
	}, []);

	const scheduleFitCoords = useCallback(
		(coords: LatLng[], animated: boolean) => {
			if (coords.length === 0) return;

			if (fitTimeoutRef.current) {
				clearTimeout(fitTimeoutRef.current);
			}

			fitTimeoutRef.current = setTimeout(() => {
				if (coords.length === 1) {
					mapRef.current?.animateToRegion(
						{
							latitude: coords[0].latitude,
							longitude: coords[0].longitude,
							latitudeDelta: 0.03,
							longitudeDelta: 0.03,
						},
						animated ? 900 : 0,
					);
					return;
				}

				mapRef.current?.fitToCoordinates(coords, {
					edgePadding: FIT_PADDING,
					animated,
				});
			}, 200);
		},
		[],
	);

	const scheduleCenterRegion = useCallback(
		(targetRegion: Region, animated: boolean) => {
			if (fitTimeoutRef.current) {
				clearTimeout(fitTimeoutRef.current);
			}

			fitTimeoutRef.current = setTimeout(() => {
				mapRef.current?.animateToRegion(targetRegion, animated ? 900 : 0);
			}, 200);
		},
		[],
	);

	useEffect(() => {
		return () => {
			if (fitTimeoutRef.current) {
				clearTimeout(fitTimeoutRef.current);
			}
			if (flyTimeoutRef.current) {
				clearTimeout(flyTimeoutRef.current);
			}
		};
	}, []);

	const loadSpots = useCallback(async (): Promise<StudySpot[]> => {
		const { data, error } = await supabase
			.from("study_spots")
			.select(
				"id, name, building, floor_or_area, address, city, description, has_power, has_wifi, has_coffee, is_quiet_zone, opening_hours, total_seats, latitude, longitude",
			)
			.not("latitude", "is", null)
			.not("longitude", "is", null);

		if (error) {
			setSpots([]);
			return [];
		}

		const validSpots = (data ?? []).filter(
			(row): row is StudySpot =>
				typeof row.latitude === "number" && typeof row.longitude === "number",
		);
		setSpots(validSpots);
		return validSpots;
	}, []);

	const promptOpenSettings = useCallback(() => {
		Alert.alert(
			"Locatie uitgeschakeld",
			"Je hebt geen locatietoegang gedeeld. Wil je naar Instellingen gaan om locatie in te schakelen?",
			[
				{ text: "Annuleren", style: "cancel" },
				{
					text: "Open Instellingen",
					onPress: () => {
						openedSettingsRef.current = true;
						void Linking.openSettings();
					},
				},
			],
		);
	}, []);

	const syncLocationAndSpots = useCallback(
		async (options: {
			animate: boolean;
			askSettingsWhenDenied: boolean;
			centerOnScope?: boolean;
		}) => {
			setLocating(true);
			setBounceKey((k) => k + 1);

			try {
				const loadedSpots = await loadSpots();
				const allSpotCoords: LatLng[] = loadedSpots.map((spot) => ({
					latitude: spot.latitude,
					longitude: spot.longitude,
				}));

				const { status } = await Location.requestForegroundPermissionsAsync();

				if (status !== "granted") {
					setLocationGranted(false);

					if (allSpotCoords.length > 0) {
						setInitialRegion(
							(prev) =>
								prev ?? {
									latitude: allSpotCoords[0].latitude,
									longitude: allSpotCoords[0].longitude,
									latitudeDelta: 0.12,
									longitudeDelta: 0.12,
								},
						);
						scheduleFitCoords(allSpotCoords, options.animate);
					}

					if (options.askSettingsWhenDenied) {
						promptOpenSettings();
					}
					return;
				}

				setLocationGranted(true);

				const current = await Location.getCurrentPositionAsync({
					accuracy: Location.Accuracy.Balanced,
				});

				const userCoord: LatLng = {
					latitude: current.coords.latitude,
					longitude: current.coords.longitude,
				};

				const nearbySpots = loadedSpots.filter(
					(spot) =>
						distanceKm(userCoord, {
							latitude: spot.latitude,
							longitude: spot.longitude,
						}) <= RADIUS_KM,
				);

				const centeredRegion = regionCenteredOnUser(userCoord, nearbySpots);
				setInitialRegion((prev) => prev ?? centeredRegion);

				if (options.animate || options.centerOnScope) {
					scheduleCenterRegion(centeredRegion, options.animate);
				} else {
					const coordsToFit =
						nearbySpots.length > 0
							? [
									userCoord,
									...nearbySpots.map((spot) => ({
										latitude: spot.latitude,
										longitude: spot.longitude,
									})),
								]
							: [userCoord];
					scheduleFitCoords(coordsToFit, false);
				}
			} catch {
				const loadedSpots = await loadSpots();
				const allSpotCoords: LatLng[] = loadedSpots.map((spot) => ({
					latitude: spot.latitude,
					longitude: spot.longitude,
				}));

				setLocationGranted(false);

				if (allSpotCoords.length > 0) {
					setInitialRegion(
						(prev) =>
							prev ?? {
								latitude: allSpotCoords[0].latitude,
								longitude: allSpotCoords[0].longitude,
								latitudeDelta: 0.12,
								longitudeDelta: 0.12,
							},
					);
					scheduleFitCoords(allSpotCoords, options.animate);
				}

				if (options.askSettingsWhenDenied) {
					promptOpenSettings();
				}
			} finally {
				setLocating(false);
			}
		},
		[loadSpots, promptOpenSettings, scheduleCenterRegion, scheduleFitCoords],
	);

	useEffect(() => {
		void syncLocationAndSpots({
			animate: false,
			askSettingsWhenDenied: false,
			centerOnScope: false,
		});
	}, [syncLocationAndSpots]);

	useEffect(() => {
		const handleAppStateChange = (nextAppState: AppStateStatus) => {
			if (nextAppState === "active" && openedSettingsRef.current) {
				openedSettingsRef.current = false;
				void syncLocationAndSpots({
					animate: true,
					askSettingsWhenDenied: false,
					centerOnScope: true,
				});
			}
		};

		const subscription = AppState.addEventListener(
			"change",
			handleAppStateChange,
		);

		return () => {
			subscription.remove();
		};
	}, [syncLocationAndSpots]);

	const handleScopePress = useCallback(() => {
		if (locationGranted === false) {
			promptOpenSettings();
			return;
		}
		void syncLocationAndSpots({
			animate: true,
			askSettingsWhenDenied: true,
			centerOnScope: true,
		});
	}, [locationGranted, promptOpenSettings, syncLocationAndSpots]);

	const handleSelectSpot = useCallback(
		(spot: StudySpot) => {
			setSelectedSpot(spot);
			setActiveModalSpotId(spot.id);
			void flyToSpot({ latitude: spot.latitude, longitude: spot.longitude });
		},
		[flyToSpot],
	);

	const handleCarouselSelectSpot = useCallback(
		(spot: StudySpot) => {
			setSelectedSpot(spot);
			setActiveModalSpotId(spot.id);
			void flyToSpot({ latitude: spot.latitude, longitude: spot.longitude });
		},
		[flyToSpot],
	);

	const navigatingRef = useRef(false);

	const handleCloseModal = useCallback(() => {
		setActiveModalSpotId(null);
	}, []);

	const handleOpenDetails = useCallback(
		(spot: StudySpot) => {
			if (navigatingRef.current) return;
			navigatingRef.current = true;

			setSelectedSpot(spot);
			setActiveModalSpotId(null);

			if (flyTimeoutRef.current) {
				clearTimeout(flyTimeoutRef.current);
				flyTimeoutRef.current = null;
			}

			requestAnimationFrame(() => {
				setTimeout(() => {
					router.push({
						pathname: "/study-spot/[id]",
						params: { id: spot.id },
					});
					navigatingRef.current = false;
				}, 60);
			});
		},
		[router],
	);

	if (!initialRegion && spots.length === 0) {
		return (
			<View style={styles.centered}>
				<ActivityIndicator />
				<Text style={styles.statusText}>Locatie en studieplekken laden...</Text>
			</View>
		);
	}

	return (
		<View style={styles.container}>
			<MapView
				ref={mapRef}
				style={styles.map}
				provider={Platform.OS === "android" ? PROVIDER_GOOGLE : undefined}
				initialRegion={initialRegion ?? undefined}
				showsUserLocation={locationGranted === true}
				showsMyLocationButton={false}
				toolbarEnabled={false}
				onMapReady={() => {
					setMapReady(true);
					if (locationGranted === false && spots.length > 0) {
						scheduleFitCoords(
							spots.map((s) => ({
								latitude: s.latitude,
								longitude: s.longitude,
							})),
							false,
						);
					}
				}}
			>
				{mapReady &&
					spots.map((spot) => (
						<SpotMarker key={spot.id} spot={spot} onSelect={handleSelectSpot} />
					))}
			</MapView>

			<View style={[styles.overlay, { top: insets.top + 12 }]}>
				<Pressable
					accessibilityLabel={
						locationGranted === false
							? "Open locatie-instellingen"
							: "Centreer op mijn locatie"
					}
					onPress={handleScopePress}
					disabled={locating}
					style={({ pressed }) => [
						styles.scopeButton,
						pressed && styles.scopeButtonPressed,
					]}
				>
					<SymbolView
						key={bounceKey}
						name={{ ios: "scope", android: "my_location", web: "my_location" }}
						size={22}
						tintColor={locationGranted === false ? "#6B7280" : "#111827"}
						animationSpec={{
							repeatCount: 1,
							effect: {
								type: "bounce",
								direction: "up",
							},
						}}
					/>
				</Pressable>
			</View>

			<SpotsCarouselModal
				spots={spots}
				activeSpotId={activeModalSpotId}
				onClose={handleCloseModal}
				onSelectSpot={handleCarouselSelectSpot}
				onOpenDetails={handleOpenDetails}
			/>
		</View>
	);
}

const styles = StyleSheet.create({
	container: { flex: 1 },
	map: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0 },
	centered: {
		flex: 1,
		justifyContent: "center",
		alignItems: "center",
		gap: 10,
		padding: 24,
	},
	statusText: { fontSize: 15, textAlign: "center" },
	overlay: {
		position: "absolute",
		left: 16,
		right: 16,
		gap: 8,
		alignItems: "flex-end",
	},
	scopeButton: {
		width: 44,
		height: 44,
		borderRadius: 12,
		backgroundColor: "rgba(255, 255, 255, 0.94)",
		alignItems: "center",
		justifyContent: "center",
		shadowColor: "#000",
		shadowOpacity: 0.16,
		shadowRadius: 8,
		shadowOffset: { width: 0, height: 3 },
		elevation: 4,
	},
	scopeButtonPressed: { transform: [{ scale: 0.96 }] },
	pinWrapper: {
		width: 32,
		height: 32,
		shadowOpacity: 0.2,
		shadowRadius: 4,
		shadowOffset: { width: 0, height: 2 },
		elevation: 5,
	},
	pinImage: {
		width: "100%",
		height: "100%",
	},
});
