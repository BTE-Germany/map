import { NextResponse } from "next/server";
import { ModApiError, modClientId, modIssuer, modRoute } from "@/lib/modAuth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Where and as which client the Pantograph mod logs in. */
export function GET() {
    return modRoute(async () => {
        const issuer = modIssuer();
        if (!issuer) throw new ModApiError(503, "LOGIN_UNAVAILABLE");
        return NextResponse.json({ issuer, clientId: modClientId() });
    });
}
