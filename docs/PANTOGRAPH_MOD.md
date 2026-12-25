# Pantograph mod

[Pantograph](https://github.com/BTE-Germany/Pantograph) is a client-side Fabric mod with a map of the real world in the
game. It shows the regions of this map, and players create, reshape and delete them right there. Everything it needs is
under `/api/mod`.

## Setup

The mod logs in with Keycloak through the player's browser (authorization code flow with PKCE) and needs a client of its
own in the realm:

1. In the Keycloak admin console open the realm, **Clients → Import client**, and choose
   [`docs/keycloak/pantograph-client.json`](keycloak/pantograph-client.json).
2. If the realm stores the Minecraft UUID under another attribute than `minecraft_uuid`, change the mapper of that name
   (**Clients → pantograph → Client scopes → pantograph-dedicated**). Its claim has to be called `minecraft_uuid`.
3. If the client has another ID than `pantograph`, set `KEYCLOAK_MOD_CLIENT_ID` for this application.

The client is public: it has no secret, as anything shipped in a mod can be read by everyone. PKCE and the loopback
redirect (`http://127.0.0.1:<any port>/callback`; Keycloak ignores the port for loopback addresses) take its place.
`offline_access` keeps players logged in between sessions. They can end that in the mod, or under **Applications** in
their Keycloak account.

## Authentication

Requests that need a login carry `Authorization: Bearer <access token>`. A token is accepted if it is signed by the
realm, issued to the mod's client, and still valid. Cookies are never looked at. Roles mean the same as on the website: a
region's creator may change it, and so may everyone with the permission `regions:edit`.

## Endpoints

Polygons are `[[lat, lng], …]`, open or closed, with 3 to 1000 points.

| Request | Login | Answer |
| --- | --- | --- |
| `GET /api/mod/config` | no | `{ issuer, clientId }` for the login. |
| `GET /api/mod/me` | yes | `{ username, minecraftUuid, canCreate, canEditAll }` |
| `GET /api/mod/regions` | no | `{ regions: [{ id, type, finished, city, polygon }] }`, all regions. Has an `ETag`. |
| `POST /api/mod/regions` | yes | Creates a region from `{ polygon, force? }`: `201` with its details. |
| `GET /api/mod/regions/{id}` | optional | Details: `{ id, type, finished, city, state, address, area, buildings, description, creator, builders, polygon, canEdit }` |
| `PATCH /api/mod/regions/{id}` | yes | Changes `{ polygon?, finished?, description?, force? }`: `200` with the new details. |
| `DELETE /api/mod/regions/{id}` | yes | `204` |

The creator of a new region is the player whose Minecraft account is linked to the login. City, state, address, area,
buildings and land use are worked out here, as for `/maparea create`.

## Errors

Errors are JSON with a stable `error` code, which the mod translates:

| Status | Code | Meaning |
| --- | --- | --- |
| 400 | `INVALID_BODY` | The body isn't what the endpoint expects. |
| 400 | `INVALID_POLYGON` | Fewer than three different corners, or no area. |
| 400 | `SELF_INTERSECTING` | The outline crosses or touches itself. |
| 401 | `LOGIN_REQUIRED`, `INVALID_TOKEN` | Log in (again). |
| 403 | `MINECRAFT_NOT_LINKED` | No Minecraft account is linked to the login. |
| 403 | `FORBIDDEN` | Neither the region's creator nor allowed to edit all regions. |
| 404 | `NOT_FOUND` | There is no such region (any more). |
| 409 | `TRIAL_PLOT_CONFLICT` | Someone is building a trial plot there (`trialPlots`). Repeat with `force: true` to save anyway. |
| 503 | `LOGIN_UNAVAILABLE` | Keycloak isn't configured or doesn't answer. |
