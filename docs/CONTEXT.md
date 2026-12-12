# docs: feature history

One job: keep the history of shipped features findable.

## Inputs
- Working (this run): none.
- Reference (every run): the records in `features/`. Each feature folder holds a CONTEXT.md, spec.md and plan.md. The files that matter:
  - `features/2026-05-12-product-reviews/spec.md`
  - `features/2026-05-12-product-reviews/plan.md`
  - `features/2026-05-29-order-management/spec.md`
  - `features/2026-05-29-order-management/plan.md`

## Process
1. To find how a feature was built, open its folder and read its `CONTEXT.md` (status and evidence commits), then `spec.md`.
2. Do not add or edit feature folders in a routine change. A new feature gets a new folder copied from the same shape: `CONTEXT.md`, `spec.md`, `plan.md`.

## Outputs
None. This folder is a read-only record.

## Check
A person confirms that each feature's `CONTEXT.md` status line matches a commit that appears in `git log`.
