import { ImageResponse } from "next/og";

export const alt = "Campi — Open-Source Barcamp Voting & Scheduling";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 72px",
          backgroundColor: "#FAFAFA",
          color: "#09090B",
          fontFamily: "system-ui, -apple-system, BlinkMacSystemFont, sans-serif",
        }}
      >
        {/* Top brand row */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
            <div
              style={{
                width: 56,
                height: 56,
                borderRadius: 14,
                backgroundColor: "#2563EB",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <svg
                width="32"
                height="32"
                viewBox="0 0 24 24"
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M3.5 21 14 3" />
                <path d="M20.5 21 10 3" />
                <path d="M15.5 21 12 15l-3.5 6" />
                <path d="M2 21h20" />
              </svg>
            </div>
            <span style={{ fontSize: 36, fontWeight: 800, letterSpacing: "-0.03em" }}>
              Campi
            </span>
          </div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              padding: "10px 20px",
              borderRadius: 999,
              border: "1px solid #E4E4E7",
              backgroundColor: "#FFFFFF",
              fontSize: 20,
              fontWeight: 600,
              color: "#52525B",
            }}
          >
            campi.fyi · MIT Open Source
          </div>
        </div>

        {/* Main headline */}
        <div style={{ display: "flex", flexDirection: "column", gap: 20, maxWidth: 960 }}>
          <div
            style={{
              fontSize: 64,
              fontWeight: 800,
              lineHeight: 1.08,
              letterSpacing: "-0.035em",
              color: "#09090B",
            }}
          >
            Barcamp scheduling, sorted by your crowd.
          </div>
          <div style={{ fontSize: 28, lineHeight: 1.4, color: "#52525B" }}>
            Collect session proposals, let attendees vote via QR code, and match
            the most requested talks to your largest rooms.
          </div>
        </div>

        {/* Bottom feature pills */}
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          {["QR Code Voting", "Room-Size Matching", "Projector Mode", "Session Feedback"].map(
            (item) => (
              <div
                key={item}
                style={{
                  display: "flex",
                  padding: "12px 22px",
                  borderRadius: 12,
                  backgroundColor: "#FFFFFF",
                  border: "1px solid #E4E4E7",
                  fontSize: 20,
                  fontWeight: 600,
                  color: "#18181B",
                }}
              >
                {item}
              </div>
            )
          )}
        </div>
      </div>
    ),
    { ...size }
  );
}
