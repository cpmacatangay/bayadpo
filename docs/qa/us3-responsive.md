# US3 Responsive Verification

Date: 2026-11-30

Friend detail, group detail, the settle sheet, and payment history were checked at 360, 390, 412,
430, and 1440px.

Result: **0 horizontal overflow** on friends, friend detail, group detail, and the settle sheet.
Settlement rows wrap their meta text and keep the amount right-aligned; long amounts stay inside the
row. The settle sheet fits the phone viewport with a scrollable body.

Target-size fixes from this pass: Undo, Settle this, Add member, Invite, and the simplified/original
switch are now 44px tall.

See `docs/qa/responsive-audit.md`.
