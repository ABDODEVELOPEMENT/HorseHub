# 0003: Server-Sent Events instead of WebSockets

**Status:** accepted, 18 December 2026

## Situation

Open pages should show new messages, receipts and notifications without a reload. The brief asked for WebSockets or Socket.IO "if justified by the current architecture".

## Decision

Server-Sent Events (SSE) at `/api/v1/events`. Sending stays a normal `POST`.

| | SSE | WebSockets / Socket.IO |
|---|---|---|
| Fits Next.js | A normal route handler | Needs a custom server or a second service |
| Sign-in, rate limits, logs | The same code as every other request | A separate path to secure |
| Reconnecting | Built into browsers | Built by hand or by the library |
| Direction | Server to browser | Both ways |

HorseHub only needs the server-to-browser direction. Typing indicators or calls would need the other one.

Events carry ids, never message text. The page then loads the data through the API, so permissions are checked in one place and a missed event loses nothing: the server sends `resync` on every connect.

Between server processes, events travel through `LISTEN/NOTIFY` (`REALTIME_DRIVER=postgres`). One process can use memory.

## Consequences

- Each visible tab of a signed-in member holds one connection. Hidden tabs close theirs.
- The hosting platform must allow long responses. Serverless functions with short limits are a poor fit.
- `LISTEN` needs a direct database connection, not one through a transaction pooler.

## Look again when

A feature needs frequent messages from the browser, or NOTIFY becomes a bottleneck (one queue per database).
