# API

Base path: `/api/v1`. The full reference is generated from the code: start the server and open `/api/v1/openapi.json`, or load that address into any OpenAPI viewer.

## Endpoints

| Method and path | Access | Purpose |
|---|---|---|
| `GET /horses` | Public | Search horses; same filters as the marketplace page |
| `GET /horses/{slug}` | Public | One horse |
| `GET /equipment` | Public | Search equipment |
| `GET /equipment/{slug}` | Public | One item |
| `GET /me` | Anyone | Sign-in state, saved ids and unread counters |
| `PUT /favorites/{kind}/{id}` | Member | Save a listing (`kind`: `horse` or `equipment`) |
| `DELETE /favorites/{kind}/{id}` | Member | Remove a saved listing |
| `GET /conversations` | Member | Own conversations |
| `GET /conversations/{id}/messages` | Participant | Messages, oldest first |
| `POST /conversations/{id}/messages` | Participant | Send a message |
| `POST /conversations/{id}/read` | Participant | Mark as read |
| `GET /notifications` | Member | Notifications, newest first |
| `POST /notifications/read` | Member | Mark some or all as read |
| `GET /events` | Member | Live events (Server-Sent Events) |
| `GET /openapi.json` | Public | This API as an OpenAPI document |

Members are identified by the session cookie from signing in on the website. There are no API keys yet.

## Responses

```json
{ "data": [], "meta": { "page": { "number": 1, "size": 12, "count": 4, "total": 41 } } }
```

```json
{ "error": { "code": "VALIDATION", "message": "Invalid query parameters.", "requestId": "…", "details": { "page": "…" } } }
```

| Code | Status | Meaning |
|---|---|---|
| `UNAUTHENTICATED` | 401 | Not signed in, or the account is suspended |
| `FORBIDDEN` | 403 | The role doesn't allow it, or the request came from another site |
| `NOT_FOUND` | 404 | Doesn't exist, or belongs to someone else |
| `CONFLICT` | 409 | Not possible in the current state |
| `VALIDATION` | 422 | Wrong input; `details` names the fields |
| `RATE_LIMITED` | 429 | Too many requests; see `Retry-After` |
| `INTERNAL` | 500 | Our fault; quote the `requestId` |

Every response carries `X-Request-Id`. The same id appears in the server log and the audit log.

## Paging

- Searches use `?page=2` and return `meta.page`.
- Messages and notifications use a cursor. Pass `meta.nextCursor` as `before` (messages) or `cursor` (notifications). `null` means there is nothing more.

## Amounts

Prices are in minor units: `1500000` with `EUR` is €15,000. `amount` is `null` when the price is on request.

## Sending safely

Add a random UUID as `clientId` to a message. If the answer gets lost, send the same request again: the stored message comes back and no second copy is made.

## Limits

600 requests per member and 300 per address in five minutes. Messages: 30 replies per member and hour. New inquiries have a lower limit.

## Live events

`GET /events` sends `resync`, `message.created`, `message.receipt`, `notification.created` and `session.ended`. Events carry ids, never content. Load the data after `resync`, which arrives on every connect.

## Outside the version

`/api/health/live`, `/api/health/ready`, `/api/metrics`, `/api/auth/*`, `/api/stripe/webhook`, the two view counters and the development-only upload target.
