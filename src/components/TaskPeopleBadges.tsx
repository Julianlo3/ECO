"use client";

import { User, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  getUserDisplayName,
  type TeamUserSummary,
} from "@/components/eco-utils";

interface TaskPeopleBadgesProps {
  assignee: TeamUserSummary | null;
  helpers?: TeamUserSummary[];
  compact?: boolean;
}

export function TaskPeopleBadges({
  assignee,
  helpers = [],
  compact = false,
}: TaskPeopleBadgesProps) {
  const maxVisibleHelpers = compact ? 2 : 3;
  const visibleHelpers = helpers.slice(0, maxVisibleHelpers);
  const hiddenCount = helpers.length - visibleHelpers.length;
  const allHelperNames = helpers.map((h) => getUserDisplayName(h)).join(", ");

  return (
    <>
      <span
        className="inline-flex items-center gap-1 text-xs text-muted-foreground"
        title={
          assignee
            ? `Responsable principal: ${getUserDisplayName(assignee)}`
            : "Responsable principal: Sin asignar"
        }
      >
        <User className="h-3 w-3 shrink-0" />
        <span>
          {assignee ? (
            <>
              <span className="font-medium text-foreground/80">Resp:</span>{" "}
              {getUserDisplayName(assignee)}
            </>
          ) : (
            "Sin asignar"
          )}
        </span>
      </span>

      {helpers.length > 0 ? (
        <span
          className="inline-flex flex-wrap items-center gap-1 text-xs text-muted-foreground"
          title={`Ayudantes: ${allHelperNames}`}
        >
          <Users className="h-3 w-3 shrink-0" />
          <span className="sr-only">Ayudantes:</span>
          {visibleHelpers.map((helper) => (
            <Badge
              key={helper._id}
              variant="secondary"
              className="h-4.5 px-1.5 text-[10px] font-normal"
            >
              {getUserDisplayName(helper)}
            </Badge>
          ))}
          {hiddenCount > 0 ? (
            <Badge
              variant="outline"
              className="h-4.5 px-1.5 text-[10px] font-normal"
            >
              +{hiddenCount}
            </Badge>
          ) : null}
        </span>
      ) : null}
    </>
  );
}
