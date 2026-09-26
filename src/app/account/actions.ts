"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireProfile } from "@/lib/current-user";

export async function updateNickname(formData: FormData) {
  const profile = await requireProfile();
  const supabase = await createClient();

  const nickname = String(formData.get("nickname") ?? "").trim() || null;

  const { error } = await supabase.from("profiles").update({ nickname }).eq("id", profile.id);

  if (error) throw new Error(error.message);

  revalidatePath("/account");
  revalidatePath("/events");
}
