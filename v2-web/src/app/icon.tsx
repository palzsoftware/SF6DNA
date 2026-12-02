import { ImageResponse } from "next/og";

// Brand mark reused from the existing OG image (orange-bordered "6" on the dark theme). No new artwork.
export function generateImageMetadata() {
  return [
    { id: "192", size: { width: 192, height: 192 }, contentType: "image/png" },
    { id: "512", size: { width: 512, height: 512 }, contentType: "image/png" },
  ];
}

export default async function Icon({ id }: { id: Promise<string | number> | string | number }) {
  const px = Number(await id) || 192;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#0d1117" }}>
        <div style={{ width: px * 0.62, height: px * 0.62, display: "flex", alignItems: "center", justifyContent: "center", border: `${Math.max(2, px / 48)}px solid #ff6b00`, color: "#ff6b00", fontSize: px * 0.4, fontWeight: 900 }}>6</div>
      </div>
    ),
    { width: px, height: px },
  );
}
