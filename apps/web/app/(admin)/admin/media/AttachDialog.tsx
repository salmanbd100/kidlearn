"use client";

import type { AdminBadge, AdminSubject, MediaAsset } from "@kidlearn/types";
import { isContentEditable } from "@kidlearn/types";
import {
  Button,
  DialogFooter,
  Label,
  SelectMenu,
  SelectMenuContent,
  SelectMenuItem,
  SelectMenuTrigger,
} from "@kidlearn/ui";
import { useEffect, useState } from "react";
import { fetchSubjects, updateContent } from "@/features/admin/api/content-api";
import { fetchBadges, updateBadge } from "@/features/admin/api/editors-api";
import { optionValue } from "@/features/admin/ui/select-option";

type Target = "subject-character" | "badge-icon";

const TARGET_LABELS: Record<Target, string> = {
  "subject-character": "Subject character",
  "badge-icon": "Badge icon",
};

const TARGETS_BY_KIND: Record<MediaAsset["kind"], Target[]> = {
  image: ["subject-character", "badge-icon"],
  audio: [],
};

export function AttachDialog({
  asset,
  onAttached,
}: {
  asset: MediaAsset;
  onAttached: (message: string) => void;
}) {
  const available = TARGETS_BY_KIND[asset.kind];
  const [target, setTarget] = useState<Target | undefined>(available[0]);
  const [rowId, setRowId] = useState("");
  const [subjects, setSubjects] = useState<AdminSubject[]>([]);
  const [badges, setBadges] = useState<AdminBadge[]>([]);
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string>();

  useEffect(() => {
    let isCurrent = true;

    void Promise.all([fetchSubjects(), fetchBadges()]).then(
      ([subjectResult, badgeResult]) => {
        if (!isCurrent) return;
        if (subjectResult.ok) setSubjects(subjectResult.data);
        if (badgeResult.ok) setBadges(badgeResult.data);
      },
    );

    return () => {
      isCurrent = false;
    };
  }, []);

  if (available.length === 0) {
    return (
      <p className="text-muted-foreground text-sm">
        Audio is attached from inside a quiz or activity editor, where it
        belongs to one prompt in one locale — there is no single column on a
        lesson or a subject to point at it.
      </p>
    );
  }

  const rows = editableRows({ target, subjects, badges });

  async function handleAttach() {
    if (target === undefined || rowId === "") return;
    setIsBusy(true);
    setError(undefined);

    const result = await attach({ target, rowId, asset });
    setIsBusy(false);

    if (!result.ok) {
      setError(result.error.message);
      return;
    }
    onAttached(`Attached to ${TARGET_LABELS[target].toLowerCase()}.`);
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="attach-target">Attach as</Label>
        <SelectMenu
          value={target ?? ""}
          disabled={isBusy}
          onValueChange={(value) => {
            setTarget(optionValue(available, value, undefined));
            setRowId("");
          }}
        >
          <SelectMenuTrigger id="attach-target" size="sm" />
          <SelectMenuContent>
            {available.map((one) => (
              <SelectMenuItem key={one} value={one}>
                {TARGET_LABELS[one]}
              </SelectMenuItem>
            ))}
          </SelectMenuContent>
        </SelectMenu>
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="attach-row">Row</Label>
        <SelectMenu value={rowId} disabled={isBusy} onValueChange={setRowId}>
          <SelectMenuTrigger
            id="attach-row"
            size="sm"
            placeholder="Choose…"
            aria-describedby="attach-row-hint"
          />
          <SelectMenuContent>
            {rows.map((row) => (
              <SelectMenuItem key={row.id} value={row.id}>
                {row.label}
              </SelectMenuItem>
            ))}
          </SelectMenuContent>
        </SelectMenu>
        <p id="attach-row-hint" className="text-muted-foreground text-xs">
          Published rows are not listed — withdraw one to draft before changing
          what it plays.
        </p>
      </div>

      {error ? (
        <p role="alert" className="text-destructive text-sm">
          {error}
        </p>
      ) : null}

      <DialogFooter className="border-border border-t pt-4">
        <Button
          type="button"
          disabled={isBusy || rowId === ""}
          onClick={() => void handleAttach()}
        >
          Attach
        </Button>
      </DialogFooter>
    </div>
  );
}

function editableRows(input: {
  target: Target | undefined;
  subjects: AdminSubject[];
  badges: AdminBadge[];
}): Array<{ id: string; label: string }> {
  const editable = <TRow extends { status: AdminSubject["status"] }>(
    rows: TRow[],
  ) => rows.filter((row) => isContentEditable(row.status));

  if (input.target === "subject-character") {
    return editable(input.subjects).map((row) => ({
      id: row.id,
      label: row.name,
    }));
  }
  if (input.target === "badge-icon") {
    return editable(input.badges).map((row) => ({
      id: row.id,
      label: row.name,
    }));
  }
  return [];
}

function attach(input: { target: Target; rowId: string; asset: MediaAsset }) {
  if (input.target === "subject-character") {
    return updateContent("subjects", input.rowId, {
      mascotAssetId: input.asset.id,
    });
  }
  return updateBadge(input.rowId, { iconAssetId: input.asset.id });
}
