import { AppError, normalizeError } from "../../lib/errors";
import { supabase } from "../../lib/supabase";
import type { GroupData, GroupSummary } from "./types";

function isGroupData(value: unknown): value is GroupData {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<GroupData>;
  return Boolean(
    candidate.group &&
    typeof candidate.group.id === "string" &&
    typeof candidate.group.name === "string" &&
    Array.isArray(candidate.members)
  );
}

export async function fetchGroup(groupId: string): Promise<GroupData> {
  const { data, error } = await supabase.rpc("get_group", { p_group_id: groupId });
  if (error) throw normalizeError(error);
  if (!isGroupData(data)) {
    throw new AppError("internal", "This group came back in a shape we didn't recognise.");
  }
  return data;
}

export async function createGroup(input: {
  name: string;
  groupType: GroupSummary["group_type"];
  simplify: boolean;
  memberEmails: string[];
}): Promise<GroupData> {
  const { data, error } = await supabase.rpc("create_group", {
    p_name: input.name,
    p_group_type: input.groupType,
    p_simplify: input.simplify,
    p_member_emails: input.memberEmails
  });
  if (error) throw normalizeError(error);
  if (!isGroupData(data)) {
    throw new AppError("internal", "The new group came back in a shape we didn't recognise.");
  }
  return data;
}

export async function updateGroup(input: {
  groupId: string;
  name?: string;
  groupType?: GroupSummary["group_type"];
  simplify?: boolean;
}): Promise<GroupData> {
  const { data, error } = await supabase.rpc("update_group", {
    p_group_id: input.groupId,
    p_name: input.name,
    p_group_type: input.groupType,
    p_simplify: input.simplify
  });
  if (error) throw normalizeError(error);
  return data as unknown as GroupData;
}

export async function archiveGroup(groupId: string): Promise<void> {
  const { error } = await supabase.rpc("archive_group", { p_group_id: groupId });
  if (error) throw normalizeError(error);
}

export async function addGroupMember(groupId: string, email: string): Promise<GroupData> {
  const { data, error } = await supabase.rpc("add_group_member", {
    p_group_id: groupId,
    p_email: email
  });
  if (error) throw normalizeError(error);
  return data as unknown as GroupData;
}

export async function removeGroupMember(groupId: string, userId: string): Promise<void> {
  const { error } = await supabase.rpc("remove_group_member", {
    p_group_id: groupId,
    p_user_id: userId
  });
  if (error) throw normalizeError(error);
}

export async function createGroupInvite(
  groupId: string,
  email?: string
): Promise<{ token: string; url: string; expires_at: string }> {
  const { data, error } = await supabase.rpc("create_group_invite", {
    p_group_id: groupId,
    p_email: email
  });
  if (error) throw normalizeError(error);
  return data as unknown as { token: string; url: string; expires_at: string };
}

export async function acceptGroupInvite(token: string): Promise<GroupData> {
  const { data, error } = await supabase.rpc("accept_group_invite", { p_token: token });
  if (error) throw normalizeError(error);
  return data as unknown as GroupData;
}

export type JoinPreview = {
  group: {
    id: string;
    name: string;
    group_type: GroupSummary["group_type"];
    member_count: number;
    inviter_name: string;
    expires_at: string;
  };
  already_member: boolean;
};

export async function fetchJoinPreview(token: string): Promise<JoinPreview> {
  const { data, error } = await supabase.rpc("get_join_preview", { p_token: token });
  if (error) throw normalizeError(error);
  return data as unknown as JoinPreview;
}
