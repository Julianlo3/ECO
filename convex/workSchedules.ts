import { ConvexError, v } from "convex/values";
import { mutation, query } from "./_generated/server";
import {
  getSeedAdminEmail,
  normalizeEmail,
  requireAllowedUser,
} from "./lib/permissions";
import { normalizeOptionalText } from "./lib/resources";

const ORDERED_DAYS = [
  "mon",
  "tue",
  "wed",
  "thu",
  "fri",
  "sat",
  "sun",
] as const;

type DayKey = (typeof ORDERED_DAYS)[number];

const TIME_PATTERN = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

const dayValidator = v.union(
  v.literal("mon"),
  v.literal("tue"),
  v.literal("wed"),
  v.literal("thu"),
  v.literal("fri"),
  v.literal("sat"),
  v.literal("sun"),
);

const scheduleDayValidator = v.object({
  day: dayValidator,
  enabled: v.boolean(),
  start: v.string(),
  end: v.string(),
});

type ScheduleDayInput = {
  day: DayKey;
  enabled: boolean;
  start: string;
  end: string;
};

function validateAndNormalizeDays(
  rawDays: ScheduleDayInput[],
): ScheduleDayInput[] {
  if (rawDays.length !== ORDERED_DAYS.length) {
    throw new ConvexError(
      "El horario debe incluir exactamente los 7 días de la semana (Lun–Dom).",
    );
  }

  const byDay = new Map<DayKey, ScheduleDayInput>();
  for (const item of rawDays) {
    if (byDay.has(item.day)) {
      throw new ConvexError(
        "No se pueden repetir días dentro del horario semanal.",
      );
    }

    const start = item.start.trim();
    const end = item.end.trim();
    if (!TIME_PATTERN.test(start) || !TIME_PATTERN.test(end)) {
      throw new ConvexError(
        "Las horas deben usar el formato 24h HH:MM (ej. 08:00).",
      );
    }

    if (item.enabled && start >= end) {
      throw new ConvexError(
        "La hora de inicio debe ser menor que la hora de fin en los días activos.",
      );
    }

    byDay.set(item.day, {
      day: item.day,
      enabled: item.enabled,
      start,
      end,
    });
  }

  return ORDERED_DAYS.map((day) => {
    const entry = byDay.get(day);
    if (!entry) {
      throw new ConvexError(
        "El horario debe incluir exactamente los 7 días de la semana (Lun–Dom).",
      );
    }
    return entry;
  });
}

export const listTeamSchedules = query({
  args: {},
  handler: async (ctx) => {
    const { user: currentUser } = await requireAllowedUser(ctx);

    const [allowedEntries, users] = await Promise.all([
      ctx.db.query("allowedUsers").take(100),
      ctx.db.query("users").take(100),
    ]);

    const allowedEmails = new Set<string>();
    for (const entry of allowedEntries) {
      const normalized = normalizeEmail(entry.email);
      if (normalized) {
        allowedEmails.add(normalized);
      }
    }

    const seedAdminEmail = getSeedAdminEmail();
    if (seedAdminEmail) {
      allowedEmails.add(seedAdminEmail);
    }

    const teamUsers = users.filter((member) => {
      if (!member.email) return false;
      return allowedEmails.has(normalizeEmail(member.email));
    });

    const entries = await Promise.all(
      teamUsers.map(async (member) => {
        const schedule = await ctx.db
          .query("workSchedules")
          .withIndex("by_user", (q) => q.eq("userId", member._id))
          .unique();

        return {
          user: {
            _id: member._id,
            name: member.name ?? null,
            email: member.email ?? null,
            image: member.image ?? null,
          },
          isMe: member._id === currentUser._id,
          schedule: schedule
            ? {
                timezone: schedule.timezone ?? null,
                note: schedule.note ?? null,
                days: schedule.days,
                updatedAt: schedule.updatedAt,
              }
            : null,
        };
      }),
    );

    entries.sort((a, b) => Number(b.isMe) - Number(a.isMe));
    return entries;
  },
});

export const upsertMine = mutation({
  args: {
    timezone: v.optional(v.union(v.string(), v.null())),
    note: v.optional(v.union(v.string(), v.null())),
    days: v.array(scheduleDayValidator),
  },
  handler: async (ctx, args) => {
    const { user } = await requireAllowedUser(ctx);
    const days = validateAndNormalizeDays(args.days);
    const updatedAt = Date.now();

    const existing = await ctx.db
      .query("workSchedules")
      .withIndex("by_user", (q) => q.eq("userId", user._id))
      .unique();

    const timezone =
      args.timezone !== undefined
        ? normalizeOptionalText(args.timezone)
        : existing?.timezone;
    const note =
      args.note !== undefined ? normalizeOptionalText(args.note) : existing?.note;

    if (existing) {
      await ctx.db.patch("workSchedules", existing._id, {
        timezone,
        note,
        days,
        updatedAt,
      });
      return null;
    }

    await ctx.db.insert("workSchedules", {
      userId: user._id,
      timezone,
      note,
      days,
      updatedAt,
    });
    return null;
  },
});
