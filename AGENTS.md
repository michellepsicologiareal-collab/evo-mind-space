# Project architecture
 
- Generate patient attendance statements from paginated owner-scoped full session history, grouping with the shared series resolver and keeping forecast separate from billable pending totals; exports must not change financial records.
- Reuse the same full-history loader and statement builder for the patient-file session summary, on-screen statement and PDF so their totals and package boundaries stay consistent.
- Keep homework checklist validation in a shared non-React module to avoid circular imports between the homework list and form.

- Resolve treatment series from the full owner-scoped patient history before month filtering, using group IDs or legacy numbering restarts; cross-month billing must not merge distinct series or change their payment modality.

- Keep patient financial panels separate from the Finance page and reuse shared billing predicates and existing payment/WhatsApp actions, so financial rules remain consistent across views.
- Date edits in patient financial panels update only the chosen session's scheduled_at and refresh shared session data, preserving time and financial/package fields.

- Keep therapist self-care thought records in an owner-only table separate from patient TCC records, because personal reflections must never appear in patient charts or supervision views.
- Reuse the shared RPD form and serialization for therapist and patient flows, because the cognitive model and graphs must remain consistent.- Patient self-reported mood is stored in patient_progress with wellbeing_source='patient_self_report' via token RPCs on the RPD invite, so patient and therapist series share one table and can be crossed.
