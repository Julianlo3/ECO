import { ConvexError, v } from "convex/values";

export const MAX_RESOURCES = 50;

export const resourceObjectValidator = v.object({
  id: v.string(),
  title: v.string(),
  url: v.string(),
  category: v.optional(v.string()),
});

export const resourceInputValidator = v.object({
  title: v.string(),
  url: v.string(),
  category: v.optional(v.string()),
});

export type ResourceItem = {
  id: string;
  title: string;
  url: string;
  category?: string;
};

export function normalizeOptionalText(
  value: string | undefined | null,
): string | undefined {
  const trimmed = value?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : undefined;
}

export function validateResourceTitle(raw: string): string {
  const title = raw.trim();
  if (title.length === 0) {
    throw new ConvexError("El título del recurso no puede estar vacío.");
  }
  return title;
}

export function validateResourceUrl(raw: string): string {
  const trimmed = raw.trim();
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new ConvexError("La URL debe comenzar con http:// o https://.");
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new ConvexError("La URL debe comenzar con http:// o https://.");
  }
  return trimmed;
}

export function buildResourceItem(input: {
  id: string;
  title: string;
  url: string;
  category?: string | null;
}): ResourceItem {
  const title = validateResourceTitle(input.title);
  const url = validateResourceUrl(input.url);
  const category = normalizeOptionalText(input.category);

  return category
    ? { id: input.id, title, url, category }
    : { id: input.id, title, url };
}

export function mergeOrReplaceResources(
  current: ResourceItem[],
  mode: "merge" | "replace",
  rawItems: Array<{ title: string; url: string; category?: string }>,
  limitMessage: string,
): ResourceItem[] {
  const validatedIncoming = rawItems.map((item) =>
    buildResourceItem({
      id: crypto.randomUUID(),
      title: item.title,
      url: item.url,
      category: item.category,
    }),
  );

  let nextResources: ResourceItem[];
  if (mode === "replace") {
    nextResources = validatedIncoming;
  } else {
    const seenUrls = new Set(current.map((item) => item.url));
    const toAdd: ResourceItem[] = [];
    for (const item of validatedIncoming) {
      if (!seenUrls.has(item.url)) {
        seenUrls.add(item.url);
        toAdd.push(item);
      }
    }
    nextResources = [...current, ...toAdd];
  }

  if (nextResources.length > MAX_RESOURCES) {
    throw new ConvexError(limitMessage);
  }

  return nextResources;
}
