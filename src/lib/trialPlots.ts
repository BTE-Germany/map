/**
 * §8.7 bidirectional reservation: before `/maparea create` stores a region, ask the trial-plot system whether an
 * applicant is building there right now. Failures never block region creation (the map stays usable on its own).
 */
export interface TrialConflict {
    id: number;
    status: string;
    city: string | null;
}

export async function trialPlotConflicts(latLngRing: [number, number][]): Promise<TrialConflict[]> {
    const url = process.env.TRIALPLOTS_API_URL;
    const token = process.env.TRIALPLOTS_API_TOKEN;
    if (!url || !token) return [];
    const ring = latLngRing.map(([lat, lng]) => [lng, lat]);
    if (ring.length && (ring[0][0] !== ring[ring.length - 1][0] || ring[0][1] !== ring[ring.length - 1][1])) ring.push(ring[0]);
    try {
        const res = await fetch(`${url}/api/internal/trials/intersects`, {
            method: "POST",
            headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
            body: JSON.stringify({ type: "Polygon", coordinates: [ring] }),
            signal: AbortSignal.timeout(3000),
        });
        if (!res.ok) return [];
        return ((await res.json()) as TrialConflict[]).map(({ id, status, city }) => ({ id, status, city }));
    } catch {
        return [];
    }
}
