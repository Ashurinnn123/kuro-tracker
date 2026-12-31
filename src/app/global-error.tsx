"use client"

// Last-resort boundary: replaces the root layout when it (or the providers
// around it) throws, so the theme CSS variables may not exist here. Use
// explicit colors from the Kuro dark palette.
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#0c1321",
          color: "#dce2f6",
          fontFamily: "system-ui, -apple-system, Segoe UI, sans-serif",
          padding: "24px",
        }}
      >
        <div style={{ maxWidth: 440, textAlign: "center" }}>
          <p
            style={{
              fontFamily: "ui-monospace, monospace",
              fontSize: 11,
              letterSpacing: "0.2em",
              textTransform: "uppercase",
              color: "#ffb4ab",
              margin: "0 0 12px",
            }}
          >
            Critical error
          </p>
          <h1 style={{ fontFamily: "Georgia, serif", fontStyle: "italic", fontSize: 28, margin: "0 0 12px" }}>
            Kuro hit a problem
          </h1>
          <p style={{ color: "#c1c7d3", fontSize: 14, lineHeight: 1.6, margin: "0 0 20px" }}>
            The app failed to start. Reloading usually fixes it; your data stays saved in your
            account.
            {error?.digest ? ` (ref: ${error.digest})` : ""}
          </p>
          <div style={{ display: "flex", gap: 8, justifyContent: "center", flexWrap: "wrap" }}>
            <button
              onClick={() => reset()}
              style={{
                background: "#60a5fa",
                color: "#00315d",
                border: "none",
                borderRadius: 6,
                padding: "10px 18px",
                fontFamily: "ui-monospace, monospace",
                fontSize: 12,
                letterSpacing: "0.12em",
                textTransform: "uppercase",
                cursor: "pointer",
              }}
            >
              Try again
            </button>
            <button
              onClick={() => window.location.assign("/")}
              style={{
                background: "transparent",
                color: "#dce2f6",
                border: "1px solid #414751",
                borderRadius: 6,
                padding: "10px 18px",
                fontFamily: "ui-monospace, monospace",
                fontSize: 12,
                letterSpacing: "0.12em",
                textTransform: "uppercase",
                cursor: "pointer",
              }}
            >
              Home
            </button>
          </div>
        </div>
      </body>
    </html>
  )
}
