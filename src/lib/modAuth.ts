import { createRemoteJWKSet, errors as joseErrors, jwtVerify } from "jose";
import { NextResponse } from "next/server";
import { getErrorMessage } from "@/lib/errors";
import type { SessionContext } from "@/lib/guards";
import { normalizeMinecraftUuid } from "@/lib/minecraftUuid";

/**
 * Authentication of the Pantograph mod (docs/PANTOGRAPH_MOD.md). Players log in with Keycloak in their browser; the mod
 * then sends the access token of its own, public client as a bearer token. It is checked here against the realm's keys,
 * with no session or cookie involved: a website the player visits can't make requests in their name.
 */

/** The Keycloak client the mod logs in with. Tokens of any other client are refused. */
export function modClientId(): string {
    return process.env.KEYCLOAK_MOD_CLIENT_ID || "pantograph";
}

/** The realm's issuer URL, without a trailing slash. */
export function modIssuer(): string {
    return (process.env.KEYCLOAK_URL ?? "").replace(/\/+$/, "");
}

/** An answer the mod can act on: `code` is stable, the mod translates it. */
export class ModApiError extends Error {
    constructor(
        readonly status: number,
        readonly code: string,
        readonly details: Record<string, unknown> = {},
    ) {
        super(code);
    }
}

// The realm signs with one of these. Listing them keeps out HMAC, which Keycloak uses for refresh tokens.
const ALGORITHMS = ["RS256", "RS384", "RS512", "PS256", "PS384", "PS512", "ES256", "ES384", "ES512", "EdDSA"];

let keys: { issuer: string; set: ReturnType<typeof createRemoteJWKSet> } | null = null;

function keySet(issuer: string) {
    if (keys?.issuer !== issuer) {
        keys = { issuer, set: createRemoteJWKSet(new URL(`${issuer}/protocol/openid-connect/certs`)) };
    }
    return keys.set;
}

/** Who sent this request, or `null` without an `Authorization` header. A token that isn't valid is an error. */
export async function modUser(req: Request): Promise<SessionContext | null> {
    const header = req.headers.get("authorization");
    if (!header) return null;
    const token = /^Bearer ([^\s]+)$/i.exec(header.trim())?.[1];
    const issuer = modIssuer();
    if (!token) throw new ModApiError(401, "INVALID_TOKEN");
    if (!issuer) throw new ModApiError(503, "LOGIN_UNAVAILABLE");

    try {
        const { payload } = await jwtVerify(token, keySet(issuer), {
            issuer,
            algorithms: ALGORITHMS,
            clockTolerance: 10,
        });
        // ID tokens carry the same signature; only access tokens ("Bearer") are meant to be sent to an API.
        if (payload.typ !== "Bearer" || payload.azp !== modClientId()) throw new ModApiError(401, "INVALID_TOKEN");

        const roles = (payload.realm_access as { roles?: unknown } | undefined)?.roles;
        const uuid = payload.minecraft_uuid;
        return {
            roles: Array.isArray(roles) ? roles.filter((r): r is string => typeof r === "string") : [],
            userUuid: (typeof uuid === "string" && normalizeMinecraftUuid(uuid)) || undefined,
            username: typeof payload.preferred_username === "string" ? payload.preferred_username : undefined,
        };
    } catch (err) {
        if (err instanceof ModApiError) throw err;
        // Not the player's fault, and logging in again wouldn't help.
        if (
            err instanceof joseErrors.JWKSTimeout ||
            !(err instanceof joseErrors.JOSEError) ||
            err.code === "ERR_JOSE_GENERIC"
        ) {
            console.error("[mod] could not load the Keycloak keys:", getErrorMessage(err));
            throw new ModApiError(503, "LOGIN_UNAVAILABLE");
        }
        throw new ModApiError(401, "INVALID_TOKEN");
    }
}

/** As {@link modUser}, but refuses requests without a login. */
export async function requireModUser(req: Request): Promise<SessionContext> {
    const user = await modUser(req);
    if (!user) throw new ModApiError(401, "LOGIN_REQUIRED");
    return user;
}

/** Runs a handler and turns what it throws into a JSON answer. */
export async function modRoute(handler: () => Promise<Response>): Promise<Response> {
    try {
        return await handler();
    } catch (err) {
        if (err instanceof ModApiError) {
            return NextResponse.json({ error: err.code, ...err.details }, { status: err.status, headers: NO_STORE });
        }
        console.error("[mod] request failed:", err);
        return NextResponse.json({ error: "INTERNAL" }, { status: 500, headers: NO_STORE });
    }
}

export const NO_STORE = { "Cache-Control": "no-store" };
