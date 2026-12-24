import { supabase } from "@/lib/supabase";

export async function isStudySpotFavorite(
	userId: string,
	studySpotId: string,
): Promise<boolean> {
	const { data, error } = await supabase
		.from("favorite_study_spots")
		.select("study_spot_id")
		.eq("user_id", userId)
		.eq("study_spot_id", studySpotId)
		.maybeSingle();

	if (error) throw error;
	return Boolean(data);
}

export async function setStudySpotFavorite(
	userId: string,
	studySpotId: string,
	shouldFavorite: boolean,
): Promise<void> {
	if (shouldFavorite) {
		const { error } = await supabase
			.from("favorite_study_spots")
			.upsert(
				{ user_id: userId, study_spot_id: studySpotId },
				{ onConflict: "user_id,study_spot_id", ignoreDuplicates: true },
			);
		if (error) throw error;
		return;
	}

	const { error } = await supabase
		.from("favorite_study_spots")
		.delete()
		.eq("user_id", userId)
		.eq("study_spot_id", studySpotId);

	if (error) throw error;
}
