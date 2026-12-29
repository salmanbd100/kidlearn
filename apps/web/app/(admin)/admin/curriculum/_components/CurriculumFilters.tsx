import { GRADE_LEVELS } from "@kidlearn/types";
import { AdminFilterChip } from "@/features/admin/ui/AdminFilterChip";
import { GRADE_LABELS } from "@/features/admin/ui/admin-labels";
import type { ClassFilter } from "./curriculum-filter";

const CLASS_FILTERS: { value: ClassFilter; label: string }[] = [
  ...GRADE_LEVELS.map((grade) => ({
    value: grade,
    label: GRADE_LABELS[grade],
  })),
  { value: "all", label: "All classes" },
];

export function CurriculumFilters({
  classFilter,
  isDraftsOnly,
  draftCount,
  onClassChange,
  onDraftsOnlyChange,
}: {
  classFilter: ClassFilter;
  isDraftsOnly: boolean;
  draftCount: number;
  onClassChange: (next: ClassFilter) => void;
  onDraftsOnlyChange: (next: boolean) => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <fieldset className="flex flex-wrap gap-2">
          <legend className="sr-only">Show content for</legend>
          {CLASS_FILTERS.map(({ value, label }) => (
            <AdminFilterChip
              key={value}
              isSelected={value === classFilter}
              onClick={() => onClassChange(value)}
            >
              {label}
            </AdminFilterChip>
          ))}
        </fieldset>
        <AdminFilterChip
          isSelected={isDraftsOnly}
          onClick={() => onDraftsOnlyChange(!isDraftsOnly)}
        >
          Drafts only ({draftCount})
        </AdminFilterChip>
      </div>
      {classFilter === "all" ? null : (
        <p className="text-muted-foreground text-xs">
          Content can belong to several classes. Editing, publishing or
          reordering it here changes it for all of them.
        </p>
      )}
    </div>
  );
}
