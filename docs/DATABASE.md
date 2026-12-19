# Database

PostgreSQL through Prisma. The schema is in [`prisma/schema.prisma`](../prisma/schema.prisma). What Prisma can't express (checks, triggers, partial indexes) is in the SQL migrations.

## Main tables

```mermaid
erDiagram
  User ||--o{ Horse : sells
  User ||--o{ Equipment : sells
  User ||--o{ Stable : owns
  User ||--o{ Notification : receives
  Breed ||--o{ Horse : ""
  Country ||--o{ Horse : ""
  Horse }o--o{ Discipline : ""
  Equipment }o--o{ Discipline : ""
  Horse ||--o{ HorseMedia : ""
  Horse ||--o{ HorseVerification : "checked by staff"
  Equipment ||--o{ EquipmentMedia : ""
  Horse |o--o{ Conversation : about
  Equipment |o--o{ Conversation : about
  Conversation ||--o{ Message : ""
  Horse |o--o{ ListingReview : decisions
  Equipment |o--o{ ListingReview : decisions
  User ||--o{ Report : files
  User ||--o{ Payment : ""
  User ||--o{ Subscription : ""
```

| Group | Tables |
|---|---|
| Accounts | `User`, `Account`, `Session`, `VerificationToken`, `PasswordResetToken` |
| Catalogue | `Horse`, `Equipment`, their media, `HorseHotspot`, `HorseDocument`, `HorseVerification`, `Breed`, `Discipline`, `Country`, `Stable` |
| Members | `Favorite`, `EquipmentFavorite`, `Conversation`, `Message`, `Notification`, `Review` |
| Staff | `ListingReview`, `Report`, `AdminAction` |
| Money | `Payment`, `Subscription` |
| Platform | `AuditEvent`, `Job`, `RateLimit` |
| Other | `HorseDailyStat`, `BlogPost`, `ContactMessage` |

## Rules the database enforces

- Prices, heights, ages of stables, ratings and highlight positions stay inside sensible ranges.
- A horse has a price, or is marked "price on request".
- A conversation, a decision or a listing report is about a horse or an item, never both.
- A refused listing has a reason, a closed report has a note, and a suspended account has a date.
- One favourite per member and listing, one conversation per listing and buyer, one message per sender and `clientId`.
- `AuditEvent` rows can't be changed, deleted or truncated. The yearly clean-up switches this off for its own transaction only.

## Conventions

- Money is stored in minor units, in the seller's currency. `priceEur` is a converted copy for filtering and sorting, based on indicative rates.
- Times are UTC, as `timestamp(3)`. Raw SQL must convert its values: `${date.toISOString()}::timestamp`.
- What sellers state is kept apart from what staff checked: `HorseVerification` records which field, by whom and when.

## Search

| Object | Purpose |
|---|---|
| Configuration `horsehub` | English word forms, after removing accents (`unaccent`) |
| `searchVector` on `Horse`, `Equipment` | Weighted words, filled by triggers when text or disciplines change |
| GIN index on `searchVector`, live listings only | Full-text search |
| Index on `sellerId`, live listings only | Counting results |
| GIN trigram index on name and title (`pg_trgm`) | "Did you mean" |

Renaming a breed, discipline or country doesn't rebuild the listings that use it. Run `UPDATE "Horse" SET "searchVector" = NULL;` (and the same for `"Equipment"`) afterwards: the trigger fills it again.

## Migrations

```bash
npm run db:migrate -- --name what_changed   # create one, on a development database
npm run db:deploy                           # apply new ones; never resets anything
npm run db:check                            # schema and migrations must match
```

`prisma migrate reset` deletes all data. Never run it on a database you want to keep.

## Keeping it healthy

- Queries slower than `SLOW_QUERY_MS` (500 by default) are logged and counted.
- `/admin/system` shows connections, cache hit rate and table sizes.
- A daily job removes expired limits and reset links, finished jobs after 7 days, read notifications after 180 days, and audit events after one year.
- Back up with your provider's snapshots or `pg_dump`, and practise a restore.
