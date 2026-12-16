import { z } from "zod";
import type { Json } from "@/integrations/supabase/types";

// Zod schema — canonical shape for a checklist item
export const actionItemSchema = z.object({
  text: z.string().trim().min(1).max(500),
  done: z.boolean(),
});
export const actionsSchema = z.array(actionItemSchema).max(50);
export type ActionItem = { text: string; done: boolean };

/**
 * Validates and normalizes `actions` coming from the database (or legacy formats).
 * Accepts: null, array of strings, array of {text, done?}. Anything invalid is dropped.
 */
export function normalizeActions(raw: Json | null | undefined): ActionItem[] {
  if (!Array.isArray(raw)) return [];
  const coerced = raw
    .map((a: any) => {
      if (typeof a === "string") return { text: a.trim(), done: false };
      if (a && typeof a === "object") {
        return { text: String(a.text ?? "").trim(), done: !!a.done };
      }
      return null;
    })
    .filter((a): a is ActionItem => a !== null && a.text.length > 0);
  const parsed = actionsSchema.safeParse(coerced);
  return parsed.success ? (parsed.data as ActionItem[]) : [];
}

/** Serializes `actions` for persistence; returns `null` when empty or invalid. */
export function serializeActions(items: ActionItem[]): Json | null {
  const parsed = actionsSchema.safeParse(items);
  if (!parsed.success || parsed.data.length === 0) return null;
  return parsed.data as unknown as Json;
}

