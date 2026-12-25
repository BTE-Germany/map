/**
 * Einheitliche deutsche Zahlen-, Flächen- und Datumsformate. Frei von
 * Client-Code, damit Server- und Client-Komponenten dieselben Werte zeigen.
 */

function decimal(n: number, digits: number) {
    return n.toLocaleString("de-DE", {
        minimumFractionDigits: digits,
        maximumFractionDigits: digits,
    });
}

/**
 * Flächen wechseln die Einheit mit der Größenordnung, damit weder "0,000004 km²"
 * noch "70541570000 m²" auftaucht. Deutsche Schreibweise (Komma als Dezimal-,
 * Punkt als Tausendertrennzeichen) — bei Landesflächen im fünfstelligen
 * km²-Bereich sonst unlesbar.
 */
export function formatArea(n: number) {
    if (n >= 1_000_000) {
        const km2 = n / 1_000_000;
        return `${decimal(km2, km2 >= 1000 ? 0 : 2)} km²`;
    }
    if (n >= 10_000) return `${decimal(n / 10_000, 1)} ha`;
    return `${decimal(Math.round(n), 0)} m²`;
}

/** Kompakte Variante für Legende, Chips und Tabellenzellen. */
export function formatAreaShort(n: number) {
    if (n >= 1_000_000) {
        const km2 = n / 1_000_000;
        return `${decimal(km2, km2 >= 100 ? 0 : 1)} km²`;
    }
    if (n >= 10_000) return `${decimal(n / 10_000, 0)} ha`;
    return `${decimal(Math.round(n), 0)} m²`;
}

export function formatNumber(n: number) {
    return Math.round(n).toLocaleString("de-DE");
}

export function formatRegionCount(n: number) {
    return `${formatNumber(n)} ${n === 1 ? "Region" : "Regionen"}`;
}

/** Anteil (0–1) als Prozentwert mit einer Nachkommastelle. */
export function formatShare(share: number) {
    const percent = share * 100;
    if (percent <= 0) return "0 %";
    if (percent < 0.1) return "< 0,1 %";
    return `${decimal(percent, 1)} %`;
}

// Feste Zeitzone: sonst rendert der Server (UTC) um Mitternacht einen anderen
// Tag als der Browser und React meldet einen Hydration-Fehler.
const DATE_LONG = new Intl.DateTimeFormat("de-DE", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Europe/Berlin",
});

const DATE_SHORT = new Intl.DateTimeFormat("de-DE", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "Europe/Berlin",
});

type DateInput = Date | string | null | undefined;

/** "12. März 2024" */
export function formatDate(value: DateInput) {
    return value ? DATE_LONG.format(new Date(value)) : "–";
}

/** "12.03.2024", für Tabellenspalten */
export function formatDateShort(value: DateInput) {
    return value ? DATE_SHORT.format(new Date(value)) : "–";
}
