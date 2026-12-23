import * as ImagePicker from "expo-image-picker";
import { supabase } from "@/lib/supabase";

const AVATAR_BUCKET = "avatars";
const MAX_AVATAR_BYTES = 5 * 1024 * 1024;

function mimeToExt(mime?: string | null): "jpg" | "png" | "webp" {
	if (mime === "image/png") return "png";
	if (mime === "image/webp") return "webp";
	return "jpg";
}

export function extractAvatarPath(publicUrl?: string | null): string | null {
	if (!publicUrl) return null;
	const marker = `/object/public/${AVATAR_BUCKET}/`;
	const idx = publicUrl.indexOf(marker);
	if (idx === -1) return null;

	const rawPath = publicUrl.slice(idx + marker.length).split("?")[0];
	if (!rawPath) return null;

	return decodeURIComponent(rawPath);
}

export async function pickAvatarAsset(): Promise<ImagePicker.ImagePickerAsset | null> {
	const current = await ImagePicker.getMediaLibraryPermissionsAsync();
	const permission = current.granted
		? current
		: await ImagePicker.requestMediaLibraryPermissionsAsync();

	if (!permission.granted) {
		throw new Error(
			permission.canAskAgain
				? "Geef toegang tot je fotobibliotheek om een avatar te kiezen."
				: "Toegang tot je fotobibliotheek is uitgeschakeld. Schakel dit in via de toestemmingen van je toestel.",
		);
	}

	const result = await ImagePicker.launchImageLibraryAsync({
		mediaTypes: ["images"],
		allowsEditing: true,
		aspect: [1, 1],
		quality: 0.85,
	});

	if (result.canceled || !result.assets[0]) return null;

	const asset = result.assets[0];
	if (typeof asset.fileSize === "number" && asset.fileSize > MAX_AVATAR_BYTES) {
		throw new Error("De gekozen afbeelding is groter dan 5 MB.");
	}

	return asset;
}

export async function uploadAvatar(
	userId: string,
	asset: ImagePicker.ImagePickerAsset,
): Promise<string> {
	const ext = mimeToExt(asset.mimeType);
	const contentType =
		ext === "png" ? "image/png" : ext === "webp" ? "image/webp" : "image/jpeg";

	const filePath = `${userId}/avatar-${Date.now()}.${ext}`;

	const response = await fetch(asset.uri);
	if (!response.ok) {
		throw new Error("Kon de gekozen afbeelding niet lezen.");
	}
	const arrayBuffer = await response.arrayBuffer();

	if (arrayBuffer.byteLength > MAX_AVATAR_BYTES) {
		throw new Error("De gekozen afbeelding is groter dan 5 MB.");
	}

	const { error: uploadError } = await supabase.storage
		.from(AVATAR_BUCKET)
		.upload(filePath, arrayBuffer, {
			contentType,
			upsert: false,
		});

	if (uploadError) throw uploadError;

	const { data } = supabase.storage.from(AVATAR_BUCKET).getPublicUrl(filePath);
	return data.publicUrl;
}

export async function removeAvatarByUrl(
	publicUrl?: string | null,
): Promise<void> {
	const path = extractAvatarPath(publicUrl);
	if (!path) return;

	const { error } = await supabase.storage.from(AVATAR_BUCKET).remove([path]);
	if (error) throw error;
}

export async function removeAvatarFiles(userId: string): Promise<void> {
	const { data, error } = await supabase.storage
		.from(AVATAR_BUCKET)
		.list(userId);

	if (error || !data?.length) return;
	const paths = data.map((item) => `${userId}/${item.name}`);
	const { error: removeError } = await supabase.storage
		.from(AVATAR_BUCKET)
		.remove(paths);
	if (removeError) throw removeError;
}
