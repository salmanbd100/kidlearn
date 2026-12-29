"use client";

import {
  closestCenter,
  DndContext,
  type DragEndEvent,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import type { ContentStatusValue } from "@kidlearn/types";
import { Button, cn } from "@kidlearn/ui";
import { cva } from "class-variance-authority";
import { StatusChip } from "@/features/admin/ui/StatusChip";

export interface ColumnItem {
  id: string;
  label: string;
  status: ContentStatusValue;
  /** A quiet second line, such as how much is inside. */
  detail?: string;
}

export interface ContentColumnProps {
  title: string;
  items: ColumnItem[];
  selectedId?: string;
  onSelect: (id: string) => void;
  onCreate: () => void;
  onReorder?: (orderedIds: string[]) => void;
  emptyHint: string;
  isDisabled?: boolean;
}

const contentRowVariants = cva(
  // 44px, the parent-surface minimum target (design.md §7).
  "flex min-h-11 w-full items-center gap-2 rounded-(--radius) border px-2 py-1.5 transition-colors",
  {
    variants: {
      isSelected: {
        true: "border-primary bg-primary/10",
        false: "border-border hover:bg-muted",
      },
      state: {
        idle: "",
        dragging: "opacity-60",
        over: "border-primary",
      },
    },
    defaultVariants: { isSelected: false, state: "idle" },
  },
);

export function ContentColumn({
  title,
  items,
  selectedId,
  onSelect,
  onCreate,
  onReorder,
  emptyHint,
  isDisabled = false,
}: ContentColumnProps) {
  const sensors = useSensors(
    // Tighter than the kid surface: a hold-to-drag delay reads as lag with a mouse. The keyboard
    // sensor stays so reordering works without a pointer (NFR-A11Y-06).
    useSensor(MouseSensor, { activationConstraint: { distance: 4 } }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 150, tolerance: 8 },
    }),
    useSensor(KeyboardSensor),
  );

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || !onReorder || active.id === over.id) return;

    const from = items.findIndex((item) => item.id === active.id);
    const to = items.findIndex((item) => item.id === over.id);
    if (from === -1 || to === -1) return;

    const next = items.map((item) => item.id);
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    onReorder(next);
  }

  return (
    <section className="flex min-w-0 flex-1 flex-col gap-3 rounded-(--radius) border border-border bg-card p-4">
      <header className="flex items-center justify-between gap-2">
        <h2 className="font-semibold text-card-foreground text-sm">{title}</h2>
        <Button
          type="button"
          variant="outline"
          disabled={isDisabled}
          onClick={onCreate}
        >
          New
        </Button>
      </header>

      {items.length === 0 ? (
        <p className="py-6 text-center text-muted-foreground text-xs">
          {emptyHint}
        </p>
      ) : (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={handleDragEnd}
        >
          {/* Scrolls on its own from `lg`, so a long list never pushes the detail panel off the screen;
              the padding keeps focus rings from being clipped. */}
          <ul className="-m-1 flex flex-col gap-1.5 p-1 lg:max-h-[55dvh] lg:overflow-y-auto">
            {items.map((item) => (
              <ContentRow
                key={item.id}
                item={item}
                isSelected={item.id === selectedId}
                isDraggable={onReorder !== undefined}
                onSelect={onSelect}
              />
            ))}
          </ul>
        </DndContext>
      )}
    </section>
  );
}

function ContentRow({
  item,
  isSelected,
  isDraggable,
  onSelect,
}: {
  item: ColumnItem;
  isSelected: boolean;
  isDraggable: boolean;
  onSelect: (id: string) => void;
}) {
  const draggable = useDraggable({ id: item.id, disabled: !isDraggable });
  const droppable = useDroppable({ id: item.id, disabled: !isDraggable });

  return (
    <li ref={droppable.setNodeRef}>
      <div
        ref={draggable.setNodeRef}
        // Only `transform` moves — no layout property is animated (design.md §5).
        style={
          draggable.transform
            ? {
                transform: `translate3d(${draggable.transform.x}px, ${draggable.transform.y}px, 0)`,
              }
            : undefined
        }
        className={cn(
          contentRowVariants({
            isSelected,
            state: draggable.isDragging
              ? "dragging"
              : droppable.isOver
                ? "over"
                : "idle",
          }),
        )}
      >
        <button
          type="button"
          onClick={() => onSelect(item.id)}
          aria-current={isSelected ? "true" : undefined}
          className="flex min-h-11 min-w-0 flex-1 items-center justify-between gap-2 rounded-(--radius) px-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1"
        >
          <span className="flex min-w-0 flex-col">
            <span className="truncate text-foreground text-sm">
              {item.label}
            </span>
            {item.detail ? (
              <span className="truncate text-muted-foreground text-xs">
                {item.detail}
              </span>
            ) : null}
          </span>
          <StatusChip status={item.status} />
        </button>

        {/* Only when the column reorders: dnd-kit's `attributes` always carry `aria-disabled`,
            which announced every row of a fixed column as dimmed. */}
        {isDraggable ? (
          <button
            type="button"
            ref={draggable.setActivatorNodeRef}
            aria-label={`Reorder ${item.label}`}
            className="flex size-11 shrink-0 cursor-grab items-center justify-center rounded-(--radius) text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1"
            {...draggable.attributes}
            {...draggable.listeners}
          >
            <GripIcon />
          </button>
        ) : null}
      </div>
    </li>
  );
}

function GripIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      className="size-4"
      fill="currentColor"
    >
      <circle cx="6" cy="3" r="1.4" />
      <circle cx="10" cy="3" r="1.4" />
      <circle cx="6" cy="8" r="1.4" />
      <circle cx="10" cy="8" r="1.4" />
      <circle cx="6" cy="13" r="1.4" />
      <circle cx="10" cy="13" r="1.4" />
    </svg>
  );
}
