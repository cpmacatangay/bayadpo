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
fixture and p95 target measurement are still future work.

## PWA

A manifest and a minimal install service worker are present. The app remains network-first; there
is no offline write queue.
