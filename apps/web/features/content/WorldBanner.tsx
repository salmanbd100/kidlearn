import type { WorldSummaryResponse } from "@kidlearn/types";
import { cn } from "@kidlearn/ui";
import Image from "next/image";
import { worldGradientStyle } from "./worlds";

const MASCOT_PX = 160;

/** The world's name and mascot over its own colours, so the child sees they arrived where they tapped. */
export function WorldBanner({ world }: { world: WorldSummaryResponse }) {
  const style = worldGradientStyle(world.palette);

  return (
    <header
      className={cn(
        "flex min-w-0 flex-1 items-center gap-3 rounded-xl border-2 border-border p-4 shadow-md sm:gap-6 sm:px-8 short:px-4 short:py-1",
        style === undefined && "bg-card",
      )}
      style={style}
    >
      {world.mascot === null ? null : (
        <Image
          src={world.mascot.url}
          alt=""
          width={MASCOT_PX}
          height={MASCOT_PX}
          className="size-20 shrink-0 object-contain drop-shadow-lg sm:size-32 short:size-14"
        />
      )}
      {/* On its own plate, as on `WorldCard`: the gradient is content data and may not contrast with text. */}
      <h1 className="min-w-0 rounded-2xl bg-card px-3 py-2 font-display text-2xl text-card-foreground leading-tight sm:px-5 sm:text-4xl short:text-2xl">
        {world.name}
      </h1>
    </header>
  );
}
