import { ImageResponse } from "next/og";
import { CalendarDays } from "lucide-react";

export function budgetIcon(size: number) {
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#347442", color: "#fff" }}>
      <CalendarDays size={Math.round(size * 0.52)} strokeWidth={1.65} />
    </div>,
    { width: size, height: size },
  );
}
