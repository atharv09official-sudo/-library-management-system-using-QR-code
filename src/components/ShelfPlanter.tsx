import type { CSSProperties } from "react";
import plantSvg from "../assets/plant.svg";

interface ShelfPlanterProps {
  side: "left" | "right";
  style?: CSSProperties;
}

/**
 * Renders the animated desk plant SVG from assets on the left and right of the bookshelf.
 */
export function ShelfPlanter({ side, style }: ShelfPlanterProps) {
  return (
    <div
      className={`shelf-pot ${side === "left" ? "shelf-pot-left" : "shelf-pot-right"}`}
      aria-hidden="true"
      style={style}
    >
      <img
        src={plantSvg}
        alt=""
        draggable={false}
        style={{
          width: "100%",
          height: "100%",
          objectFit: "contain",
          display: "block",
          transform: side === "right" ? "scaleX(-1)" : undefined,
        }}
      />
    </div>
  );
}
