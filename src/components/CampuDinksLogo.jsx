export default function CampuDinksLogo({
  subtitle = "",
  size = 38,
  tone = "default",
}) {
  return (
    <div style={{ display: "inline-flex", alignItems: "center", gap: "11px" }}>
      <img
        src="/campudinks-logo.webp"
        alt="CampuDinks logo"
        width={size}
        height={size}
        style={{
          width: size,
          height: size,
          flex: "none",
          borderRadius: "10px",
          objectFit: "contain",
          background: "#FAF8F2",
          padding: "2px",
          boxSizing: "border-box",
          border: "1.5px solid rgba(191, 232, 0, 0.55)",
        }}
      />

      <div
        style={{ display: "flex", flexDirection: "column", lineHeight: 1.15 }}
      >
        <span
          style={{
            fontFamily: "var(--font-head)",
            fontWeight: 800,
            fontSize: "18px",
            letterSpacing: "-0.02em",
            color: tone === "light" ? "#FFFFFF" : "#002752",
            whiteSpace: "nowrap",
          }}
        >
          Campu<span style={{ color: "var(--pear)" }}>Dinks</span>
        </span>
        {subtitle && (
          <span
            style={{
              fontFamily: "var(--font-body)",
              fontWeight: 600,
              fontSize: "10.5px",
              letterSpacing: "0.03em",
              color: tone === "light" ? "#B7C7DA" : "#526174",
              textTransform: "uppercase",
              whiteSpace: "nowrap",
            }}
          >
            {subtitle}
          </span>
        )}
      </div>
    </div>
  );
}
