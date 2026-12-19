"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { runAction, type ActionFailure } from "@/server/action";
import { requireActor } from "@/server/actor";
import { favoriteSchema, removeFavorite, saveFavorite } from "@/server/services/favorites";
import { parse } from "@/server/validate";

const toggleSchema = favoriteSchema.extend({ save: z.boolean() });

export type FavoriteResult = { ok: true; saved: boolean } | ActionFailure;

/** Saves or removes a horse or equipment item. */
export async function setFavoriteAction(input: z.infer<typeof toggleSchema>): Promise<FavoriteResult> {
  return runAction("set-favorite", async () => {
    const actor = await requireActor("favorite:manage", "Please sign in to save listings.");
    const { save, ...target } = parse(toggleSchema, input, { message: "Invalid request." });
    await (save ? saveFavorite : removeFavorite)(actor, target);
    revalidatePath("/dashboard/favorites");
    return { saved: save };
  });
}
