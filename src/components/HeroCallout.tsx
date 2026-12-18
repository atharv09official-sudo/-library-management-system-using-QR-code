import { TegakiRenderer } from "tegaki/react";
import caveat from "tegaki/fonts/caveat";

export default function HeroCallout() {
  return (
    <TegakiRenderer font={caveat} style={{ fontSize: "32px", color: "#e63946" }}>
      Scan. Borrow. Discover.
    </TegakiRenderer>
  );
}
