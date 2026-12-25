"use client";

import * as Sentry from "@sentry/nextjs";
import { useEffect } from "react";

/**
 * Greift nur, wenn das Root-Layout selbst abstürzt. Stylesheets und Schriften
 * sind dann nicht garantiert, daher ausschließlich Inline-Styles.
 */
export default function GlobalError({
  error,
}: {
  error: Error & { digest?: string };
}) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <html lang="de">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          background: "#121212",
          color: "#a3a3a3",
          fontFamily: "system-ui, sans-serif",
          textAlign: "center",
        }}
      >
        <main style={{ padding: 24, maxWidth: 440 }}>
          <h1 style={{ margin: 0, color: "#fff", fontSize: 28 }}>Da ist etwas eingestürzt</h1>
          <p style={{ lineHeight: 1.6 }}>
            Die Seite konnte nicht geladen werden. Das Kompetenzteam arbeitet bereits an einer Lösung.
          </p>
          {/* Voller Seitenaufruf statt <Link>: der Router ist hier mit abgestürzt. */}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a href="/" style={{ color: "#7dd3fc" }}>
            Zur Karte
          </a>
        </main>
      </body>
    </html>
  );
}
