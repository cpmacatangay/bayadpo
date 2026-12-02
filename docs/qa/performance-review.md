# Performance Review

Date: 2026-11-30

## Bundle

Production build after vendor chunking:

| Chunk                                |       Raw |      Gzip |
| ------------------------------------ | --------: | --------: |
| `ui` (React, Radix, UI dependencies) | 332.08 kB | 105.33 kB |
| `supabase`                           | 221.09 kB |  58.29 kB |
| `router`                             |  92.72 kB |  31.41 kB |
| `query`                              |  36.86 kB |  10.79 kB |
| app entry                            |  22.72 kB |   7.78 kB |
| composer (lazy)                      |  26.00 kB |   7.72 kB |
| group detail (lazy)                  |  15.78 kB |   5.14 kB |
| dashboard (lazy)                     |  12.12 kB |   3.74 kB |
| expense detail (lazy)                |  10.71 kB |   3.58 kB |

No chunk triggers Vite's 500 kB warning. The earlier single 630 kB entry was caused by a circular
`react`/`vendor` split; the current split keeps React and its dependants in one `ui` chunk.

With `VITE_SENTRY_DSN` set, Sentry adds about 94 kB raw / 32 kB gzip to the `ui` chunk
(425.84 kB raw / 137.60 kB gzip). Without a DSN, Vite tree-shakes Sentry out of the build.

## Loading

- Every feature route is lazy-loaded through `src/app/routes.tsx`.
- Dashboard, group, friend, and expense lists share cached query keys.
- Dashboard, group, and friend reads use a 2-second visible-tab refetch so another member's save
  appears without a manual refresh.
- Writes invalidate dashboard, group, friend, activity, expenses, and the edited expense.

## Database

`EXPLAIN ANALYZE` on the seeded three-person group:

- `group_net` for Baguio Trip: **1.7 ms** execution.
- `dashboard_totals` for Ada: **8.3 ms** execution.

Both are function scans over indexed tables. The current seed is small; the 20-member/500-expense
fixture result is recorded below.

## T146 fixture - 20 members / 500 expenses (2026-12-02)

Command: `npm run perf:fixture` against local Supabase, 30 sequential samples per call.

| Call | p50 | p95 | p99 | min | max |
| --- | ---: | ---: | ---: | ---: | ---: |
| `get_dashboard` | 431.0 ms | 458.1 ms | 466.1 ms | 359.0 ms | 466.1 ms |
| `get_group` | 44.1 ms | 70.8 ms | 81.9 ms | 33.8 ms | 81.9 ms |

The dashboard is the hot path: one `get_dashboard` takes roughly a quarter of the 2-second polling
interval at the planned ceiling. The dashboard now computes counterparty nets once per group instead
of once per person; the remaining cost is the per-counterparty `is_friend_of`/shared-group reads and
the group projections. This is usable for the current small-group target, but it is the first place to
optimize if concurrent tabs grow. The fixture leaves a `Perf <timestamp>` group; run
`npx supabase db reset && npm run seed:demo` afterwards.

## PWA

A manifest and a minimal install service worker are present. The app remains network-first; there
is no offline write queue.
