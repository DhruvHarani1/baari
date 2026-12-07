# 0006: Hospital edition, staff roles and clinical data

- Status: Accepted (December 2026)

## Context

The founder wants Baari to manage a whole hospital, not only the OPD queue: patient records, consultations and
prescriptions, lab, pharmacy, beds and admissions, and hospital billing. That means storing medical data, which the
MVP rule ("no medical data") excluded, and giving many staff types access to different parts of it.

## Decision

- **One app, more modules.** The hospital screens live in the `(clinic)` route group next to the queue; a desk
  sidebar (web, ≥ 1100 px) and a home dashboard link the modules. Queue-only clinics keep working unchanged.
- **Roles and permissions.** New member roles: admin, nurse, pharmacist, lab technician, accountant (plus owner,
  doctor, receptionist). Access is decided in Postgres by `private.can(org, permission)` and mirrored in
  `@baari/core/permissions` for showing or hiding buttons; a unit test keeps the two in sync. Owners and admins can do
  everything; clinical notes are written only by doctors; billing staff never see lab results or consultation notes.
- **Every change through database functions**, as for the queue: tables are read by RLS-checked selects or
  `SECURITY DEFINER` functions that check the permission first; each function has pgTAP tests.
- **Numbers per organisation** from `org_counters` (UHID `P-000001`, `OP-`, `IP-`, `INV-`, `LAB-`, `RX-`), so printed
  documents are readable and gap-free per hospital.
- **Money in paise** (integers). Medicine MRP includes GST; services may add GST. Refunds and cancelling bills are
  owner/admin only, and every money or stock change writes an audit row.
- **Pharmacy stock by batch** with first-expiry-first-out dispensing; expired batches are never sold.
- **Platform admins cannot read clinical data**; they see organisations and subscriptions only.

## Consequences

- Baari now holds health data, which India's DPDP Act treats as personal data needing clear consent and purpose. The
  privacy policy and the hospital agreement must say so before a real hospital uses these modules (founder action).
- Backups, access logs and data export become sales questions; owners and admins see an activity log, and reports
  download as CSV.
- Later additions follow the same rule: operation notes and emergency complaints are clinical (hidden from front
  desk, billing and pharmacy); insurance claims are billing data; analytics show diagnosis counts only, never which
  patient, and only to roles that may read clinical data.
- HR/payroll and ABHA (national health ID) linking are not built yet.
