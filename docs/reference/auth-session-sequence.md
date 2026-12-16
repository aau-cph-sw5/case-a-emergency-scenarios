# Auth session and socket lifecycle sequence

This document models how JWT sessions, single-session replacement, Socket.IO authentication, steward FCM push tokens, sliding-window renewal, logout, and admin account revocation interact across the API, PostgreSQL, and Socket.IO. It follows the conventions in [docs/instructions/diagrams.md](../instructions/diagrams.md) using Mermaid `sequenceDiagram` and UML sequence diagram notation.

## Scope

This diagram models:

- Login and single-active-session replacement via `POST /api/v1/auth/login`.
- Socket.IO connection authentication, room joins, and initial steward catch-up.
- Steward FCM token registration and cross-account device handoff via `PUT /api/v1/me/push-token`.
- Sliding-window JWT renewal via `POST /api/v1/auth/renew`.
- Session revocation via `POST /api/v1/auth/logout` and admin user update or deletion via `PATCH` or `DELETE /api/v1/users/:userId`.

It does not model user creation, per-endpoint role checks in [src/api/middleware/require-role.ts](../../src/api/middleware/require-role.ts), or client-side token persistence in browser storage or Expo SecureStore.

## Sequence diagram

```mermaid
sequenceDiagram
    participant Client as Client Web or Mobile
    participant Admin as Admin Web
    participant API as Express API
    participant DB as PostgreSQL
    participant IO as Socket.IO
    participant Old as Previous Socket

    Note over Client,Old: 1. Login and single-session replacement
    Client->>API: POST /api/v1/auth/login with username, password, client
    API->>DB: getUserByUsername
    API->>API: Verify bcrypt hash and client role
    alt Invalid credentials, disabled user, or wrong client role
        API-->>Client: 401 E0102
    else Valid credentials
        API->>DB: Upsert auth_sessions with new jti, expires_at +30d, revoked_at NULL, push_token NULL
        API->>IO: fetchSockets in user:userId
        API->>DB: verifyToken for each socket in user:userId
        API->>IO: Disconnect sockets with replaced jti or changed role
        IO--xOld: disconnect
        API-->>Client: 200 OK with token, role, lineGroup, expiresAt
    end

    Note over Client,Old: 2. Socket.IO handshake and room join
    Client->>IO: Connect with auth.token raw JWT
    IO->>DB: verifyToken checks JWT signature, active auth_sessions row, and active user
    alt Missing, invalid, expired, or revoked token
        IO--xClient: connect_error E0001
    else Valid session
        IO->>IO: Join user:userId and session:userId:jti
        IO->>DB: Re-verify token, then join ROLE:lineGroup
        opt Role is STEWARD
            IO->>DB: syncStationRoom joins station:activationId:station if checked in
        end
        IO-->>Client: welcome
        opt Role is STEWARD and an activation is ACTIVE
            IO-->>Client: scenario-activated with pinned scenario
        end
    end

    Note over Client,Old: 3. Steward push-token registration
    Client->>API: PUT /api/v1/me/push-token with pushToken
    API->>DB: Advisory lock on hashtext(pushToken), save on active session, clear from other users
    alt Session still active
        API-->>Client: 204 No Content
    else Session ended before write
        API-->>Client: 401 E0001
    end

    Note over Client,Old: 4. Sliding-window renewal
    Client->>API: POST /api/v1/auth/renew with Bearer JWT
    API->>DB: Load active auth_sessions row and current user account
    alt Revoked, expired, or ineligible account
        API-->>Client: 401 E0001
    else Remaining lifetime > 7 days
        API-->>Client: 204 No Content
    else Within final 7 days
        API->>DB: Extend auth_sessions.expires_at to +30d keeping same jti
        API-->>Client: 200 OK with fresh JWT using same jti
    end

    Note over Client,Old: 5. Logout or admin account revocation
    alt User logs out
        Client->>API: POST /api/v1/auth/logout
        API->>DB: Set revoked_at = NOW() and push_token = NULL for userId and jti
        API->>IO: io.in session:userId:jti disconnectSockets
        IO--xClient: disconnect
        API-->>Client: 204 No Content
    else Admin updates or deletes target user account
        Admin->>API: PATCH or DELETE /api/v1/users/:userId
        API->>DB: Update or soft-delete user, revokeAllSessionsForUser, insert administration_logs
        API->>IO: io.in user:userId disconnectSockets
        IO--xClient: disconnect target user sockets
        API-->>Admin: 200 OK or 204 No Content
    end
```

## Sources

- [ADR 0009](../adr/0009-use-revocable-30-day-jwt-sessions.md) and [ADR 0014](../adr/0014-push-steward-notifications-through-fcm.md).
- [src/api/routes/auth-routes.ts](../../src/api/routes/auth-routes.ts) and [src/api/controllers/auth-controller.ts](../../src/api/controllers/auth-controller.ts).
- [src/api/services/auth-service.ts](../../src/api/services/auth-service.ts) and [src/api/repositories/auth-session-repository.ts](../../src/api/repositories/auth-session-repository.ts).
- [src/api/realtime/socket-server.ts](../../src/api/realtime/socket-server.ts).
- [src/api/controllers/user-controller.ts](../../src/api/controllers/user-controller.ts) and [src/api/services/user-service.ts](../../src/api/services/user-service.ts).
- [src/shared/auth/client-access.ts](../../src/shared/auth/client-access.ts) and [src/shared/auth/renewal.ts](../../src/shared/auth/renewal.ts).

## Implementation notes

### Client role gating

`isRoleAllowedForClient()` in [client-access.ts](../../src/shared/auth/client-access.ts) restricts login by client type:

- `web` permits `OPERATOR`, `ADMIN`, and `ANALYST`.
- `mobile` permits `STEWARD`.

The `client` field does not prove which physical device sent the request. Protected routes always check the user's database role through `requireAuth` and `requireRole`.

### Single active session per user

`auth_sessions.user_id` is the primary key in [database-er-model.md](database-er-model.md). `startSession()` upserts on `user_id`, replaces `jti`, resets `revoked_at` to `NULL`, and clears `push_token` to `NULL`. `postLogin()` then calls `disconnectInvalidUserSockets()`, which inspects sockets in `user:<userId>` and disconnects any socket whose token is no longer active or whose role changed.

### Push-token handoff across shared phones

Because stewards may share handheld devices, `savePushToken()` takes `pg_advisory_xact_lock(hashtext(pushToken))`, writes the token onto the caller's active `(userId, jti)` row, and sets `push_token = NULL` on any other user's session that previously held the same token. Only the steward currently logged in on that phone receives FCM alerts.

### Idempotent sliding renewal

`renew()` extends a session only within `RENEWAL_WINDOW_MS`, which is 7 days before `expiresAt`. The update keeps the same `jti` so retrying a renewal after a lost response does not invalidate the newly extended session. When two renewal requests race, the second request detects that `expiresAt` is already outside the 7-day window and returns a freshly signed JWT with the extended expiry.

### Socket room cleanup on revocation

- `postLogout()` disconnects `session:<userId>:<jti>` so only the logged-out session closes.
- `editUser()` and `removeUser()` revoke all sessions inside the database transaction and disconnect `user:<userId>` immediately after committing.

## Assumptions and open questions

- **Natural expiry on open sockets.** No server timer disconnects a socket that stays connected past the 30-day `expiresAt`. The server rejects the expired session on the next HTTP call or socket reconnect.
- **Unused `last_seen_at` column.** `auth_sessions.last_seen_at` exists in the PostgreSQL schema in [database-er-model.md](database-er-model.md), but [auth-session-repository.ts](../../src/api/repositories/auth-session-repository.ts) does not populate it.
- **Single-instance Socket.IO adapter.** Disconnecting sockets in `user:<userId>` and `session:<userId>:<jti>` assumes one API process with the default in-memory Socket.IO adapter. Scaling to multiple instances requires a shared adapter.
