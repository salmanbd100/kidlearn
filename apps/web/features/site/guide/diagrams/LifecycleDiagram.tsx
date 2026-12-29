import { DiagramArrow } from "./DiagramArrow";
import { DiagramBox } from "./DiagramBox";
import { DiagramFrame } from "./DiagramFrame";
import { DiagramLabel } from "./DiagramLabel";

const KEY_PREFIX = "diagrams.lifecycle";

export function LifecycleDiagram() {
  return (
    <DiagramFrame
      titleKey={`${KEY_PREFIX}.title`}
      captionKey={`${KEY_PREFIX}.caption`}
      viewBox="0 0 380 196"
    >
      <DiagramBox
        x={20}
        y={10}
        width={160}
        height={50}
        labelKey={`${KEY_PREFIX}.draft`}
      />
      <DiagramArrow d="M100 60 V130" />
      <DiagramLabel x={112} y={100} labelKey={`${KEY_PREFIX}.publish`} />

      <DiagramBox
        x={20}
        y={130}
        width={160}
        height={56}
        labelKey={`${KEY_PREFIX}.published`}
        captionKey={`${KEY_PREFIX}.publishedCaption`}
        tone="mint"
      />
      <DiagramArrow d="M180 158 H270 V35 H180" />
      <DiagramLabel x={280} y={100} labelKey={`${KEY_PREFIX}.unpublish`} />
    </DiagramFrame>
  );
}
