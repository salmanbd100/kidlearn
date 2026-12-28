import type { LucideIcon } from "lucide-react";

export interface AdminStatCardProps {
  label: string;
  value: string;
  icon: LucideIcon;
}

export function AdminStatCard({
  label,
  value,
  icon: Icon,
}: AdminStatCardProps) {
  return (
    <div className="flex flex-1 flex-col gap-3 rounded-(--radius) border border-border bg-card p-5 shadow-xs">
      <div className="flex items-start justify-between gap-3">
        <p className="text-muted-foreground text-sm">{label}</p>
        <span className="flex size-9 items-center justify-center rounded-(--radius) bg-primary/10 text-primary">
          <Icon aria-hidden="true" className="size-4" />
        </span>
      </div>
      <p className="font-semibold text-3xl text-card-foreground tabular-nums tracking-tight">
        {value}
      </p>
    </div>
  );
}
