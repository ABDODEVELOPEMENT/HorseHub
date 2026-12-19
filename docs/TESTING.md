# Testing

```bash
npm run check           # lint, types, unit and integration tests
npm test                # unit and integration tests
npm run test:watch      # the same, again on every change
npm run test:coverage   # with a report in coverage/index.html
npm run test:e2e        # browser tests
```

Nothing has to be installed first except Google Chrome. None of these commands touches the database in `.env`.

## Levels

| Level | Folder | Runs against | Covers |
|---|---|---|---|
| Unit | `tests/unit` | Nothing | Permissions, listing states, parsing, file signatures, environment check |
| Integration | `tests/integration` | PostgreSQL 18, one copy per file | Accounts, marketplace and equipment workflows, messages, moderation, search, jobs, limits, audit log, payments |
| API | `tests/integration/api.test.ts` | The real route files | Every endpoint against its contract: access, origin, shape of the answer |
| Browser | `e2e` | Own database, build and servers | Workflows, two people online at once, sessions, security policy, every sitemap page and internal link, phone layout |

## Browser tests

`npm run test:e2e` starts a fresh database with the sample data, builds into `.next-e2e`, and runs everything against that production build. The listing workflow uploads photos, which production only allows with Cloudinary, so it runs against `next dev` afterwards.

| Option | Effect |
|---|---|
| `-- --only=messages` | One spec file |
| `-- --skip-build` | Use the build of the last run |
| `E2E_WORKERS=4` | More spec files side by side (default 2) |

After a failure, `e2e/.report/production/index.html` has a screenshot and a step-by-step trace.

## Writing tests

- Use the factories in `tests/support/factory.ts`. They create valid rows.
- `signInAs(user)` decides who makes the next API call.
- Where two requests can arrive together, send both with `Promise.all` and count the winners.
- Test what a caller sees: the result, the stored row, the error code. Don't test that a function called another one.

## Not covered

- Real calls to Stripe, Cloudinary and Resend. They need accounts. What happens around them is tested: signatures, refusals, retries.
- Safari and Firefox. The browser tests use Chrome, also for the phone layout.
- Load with many visitors at once. `npm run perf:http` measures one request at a time on a large data set.

## Measuring

```bash
npm run build && npm run perf:http -- --label name      # 50,000 horses in a throwaway database
npm start -- --port 3100                                # in another terminal, then:
npm run perf:lighthouse -- --label name
```

Results are stored in [`docs/performance`](performance).
