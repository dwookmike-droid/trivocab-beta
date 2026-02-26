import { supabase } from "./supabase";

export type UserProfile = {
  user_id: string;
  invite_code: string;
  invited_by: string | null;
};

function randomCode(len = 6) {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < len; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

export async function getOrCreateProfile(userId: string): Promise<UserProfile> {
  const { data: existing, error } = await supabase
    .from("user_profiles")
    .select("user_id, invite_code, invited_by")
    .eq("user_id", userId)
    .maybeSingle();

  if (error) throw error;
  if (existing) return existing as UserProfile;

  // Try a few times to avoid invite_code collision
  for (let i = 0; i < 5; i++) {
    const invite_code = randomCode(6);
    const { data, error: upsertErr } = await supabase
      .from("user_profiles")
      .insert({ user_id: userId, invite_code })
      .select("user_id, invite_code, invited_by")
      .single();

    if (!upsertErr && data) return data as UserProfile;
  }

  throw new Error("프로필 생성에 실패했습니다. 잠시 후 다시 시도해주세요.");
}

export async function applyInviteCode(userId: string, code: string): Promise<void> {
  const cleaned = code.trim().toUpperCase();

  const { data: inviter, error: invErr } = await supabase
    .from("user_profiles")
    .select("user_id")
    .eq("invite_code", cleaned)
    .single();

  if (invErr) throw invErr;
  if (!inviter?.user_id) throw new Error("초대 코드를 찾을 수 없습니다.");
  if (inviter.user_id === userId) throw new Error("본인 초대 코드는 사용할 수 없습니다.");

  const { error: updErr } = await supabase
    .from("user_profiles")
    .update({ invited_by: inviter.user_id })
    .eq("user_id", userId);

  if (updErr) throw updErr;
}
