import { AppError, normalizeError } from "../../lib/errors";
import { supabase } from "../../lib/supabase";
import type { FriendData } from "./types";

export async function fetchFriend(friendId: string): Promise<FriendData> {
  const { data, error } = await supabase.rpc("get_friend", { p_user_id: friendId });
  if (error) throw normalizeError(error);

  if (!data || typeof data !== "object" || !("friend" in data)) {
    throw new AppError("internal", "This friend came back in a shape we didn't recognise.");
  }

  return data as unknown as FriendData;
}

export async function addFriend(email: string): Promise<unknown> {
  const { data, error } = await supabase.rpc("add_friend", { p_email: email });
  if (error) throw normalizeError(error);
  return data;
}

export async function removeFriend(friendId: string): Promise<void> {
  const { error } = await supabase.rpc("remove_friend", { p_user_id: friendId });
  if (error) throw normalizeError(error);
}
