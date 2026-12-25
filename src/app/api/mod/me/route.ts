import { NextResponse } from "next/server";
import { modRoute, NO_STORE, requireModUser } from "@/lib/modAuth";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";

export const runtime = "nodejs";

/** Who is logged in, and what they may do. */
export function GET(req: Request) {
    return modRoute(async () => {
        const user = await requireModUser(req);
        return NextResponse.json(
            {
                username: user.username ?? null,
                minecraftUuid: user.userUuid ?? null,
                canCreate: !!user.userUuid,
                canEditAll: hasPermission(user.roles, PERMISSIONS.REGIONS_EDIT),
            },
            { headers: NO_STORE },
        );
    });
}
