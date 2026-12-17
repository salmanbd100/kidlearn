import type { LabelledImageSpec } from "@kidlearn/types";
import Image from "next/image";
import { formatDiagramNumber } from "../describe-diagram";
import type { DiagramProps } from "./diagram-props";

const IMAGE_PX = 640;

/** A library picture with numbered callouts, and the labels as real text beneath it — never baked into the image. */
export function LabelledImage({
  spec,
  locale,
  label,
}: DiagramProps<LabelledImageSpec>) {
  return (
    <figure className="flex w-full flex-col gap-3">
      <div role="img" aria-label={label} className="relative w-full">
        <Image
          src={spec.image.url}
          alt=""
          width={IMAGE_PX}
          height={IMAGE_PX}
          sizes="(min-width: 768px) 50vw, 100vw"
          className="h-auto max-h-[55dvh] w-full rounded-md object-contain"
        />
        {spec.labels.map((callout, index) => (
          <span
            // biome-ignore lint/suspicious/noArrayIndexKey: a callout is numbered by its position.
            key={index}
            aria-hidden="true"
            data-callout={index + 1}
            className="absolute flex size-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-pill border-2 border-foreground bg-accent font-body text-lg font-bold text-foreground"
            style={{ left: `${callout.x * 100}%`, top: `${callout.y * 100}%` }}
          >
            {formatDiagramNumber(index + 1, locale)}
          </span>
        ))}
      </div>
      <ol
        aria-hidden="true"
        className="flex flex-wrap gap-x-4 gap-y-1 font-body text-lg text-foreground"
      >
        {spec.labels.map((callout, index) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: a label is numbered by its position.
          <li key={index} className="flex items-center gap-2">
            <span className="font-bold">
              {formatDiagramNumber(index + 1, locale)}
            </span>
            {callout.text[locale]}
          </li>
        ))}
      </ol>
    </figure>
  );
}
