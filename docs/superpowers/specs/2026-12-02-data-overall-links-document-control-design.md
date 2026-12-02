# Data Overall reads engineering from Document Control

Decided 2 Dec 2026 in conversation.

## Intent

Engineering is, in practice, documents: what is reported to the client is the
EDL. Today a planner types an engineering activity's percent in Data Overall
while the document controller records the same work document by document, so
the same progress is entered twice and the two can disagree. Document Control
becomes THE place engineering is measured; Data Overall can choose, per
activity, to read its figure from there.

In the projects as they are planned, each engineering activity (General,
Mechanical Engineering, Piping Engineering, Electrical Engineering) is the
parent of a set of documents: one activity is one Document Control group.

## Goals

- An engineering activity can be linked to ONE group of the project's EDL.
- Linked, its percent is that group's register progress (`RegisterNode.actual`,
  document weights × stage weights) for EVERY week, past weeks included
  (the user has the register data; recompute, do not freeze).
- The link can be made from either side and is shown on both: Data Overall's
  `ActivityPanel` ("Follow Document Control → pick a group") and the group in
  Document Control ("Reported in → pick an activity"). One link, seen in two
  places; that is the confirmation. Either side can remove it.
- Unlinked, the activity reads exactly what was typed before. Nothing typed is
  overwritten.

## Non-goals

- Linking VDRL to procurement (same mechanism later, not now).
- Several activities per group, or one activity reading several groups.
  Plans whose engineering activities are per deliverable (Merbau: "P&ID",
  "Alignment Sheets") under discipline-level register groups are not served
  by this; they would link a heading later, or regroup the register.
- Taking the register's own PLAN into Data Overall. The activity's plan stays
  the plan's dates; only ACTUAL comes from the register.

## Anti-goals

- A figure that changes with nothing on screen saying why: a linked activity
  always says "from Document Control · N documents".
- Two copies of one figure that can drift (see Approaches).

## Approaches

1. **Resolve on read, store nothing (CHOSEN).** Where `lib/dashboard-db.ts`
   builds each week's leaf snapshot, a `linked` leaf's percent is replaced by
   its group's register `actual` for that week. Every reader (dashboard,
   Summary, Detail, S-curve, weekly Excel, forecast, `bar-facts`) already goes
   through there. Typed figures stay in `leaf_progress` untouched, so
   unlinking is free. This is what the half-built `linked` method was designed
   for ("Nothing is copied", `setDisciplineLink`); only the read was never
   written.
2. Write-through to `leaf_progress` on every document change. No reader
   changes, but it overwrites typed figures (needs a backup column to unlink)
   and every path that touches a document (send, reply, date edit, delete)
   must remember to rewrite, or the figure goes stale silently. Rejected.

## Design

- **Storage:** existing columns. `wbs_nodes.progress_method = 'linked'`,
  `linked_category_id` = the EDL group. `linked_stage` stays null (the whole
  group, not one stage). No schema change, no `EXPECTED_COLUMNS` line.
- **Read:** one function, e.g. `registerActualByWeek(projectId)` →
  `Map<categoryId, Map<weekNo, pct>>`, built once per project per request from
  the register (reuse `getRegisterTree`'s figures; one pass, not one tree per
  week if that measures slow). `dashboard-db` applies it to linked leaves.
  `lib/progress.ts` treats `linked` as "the resolved figure", never a typed one.
- **Write:** one action `setActivityLink({ projectId, leafId, categoryId | null })`
  replacing the Gundih-only `setDisciplineLink` (name-matched, IFR/IFA/AFC
  leaves). Refuses: a leaf that is not engineering kind, a group of another
  project, a group already linked to another activity. Unlink sets the method
  back to what it was before (store it, or `lumpsum`; builder's call).
  Revalidates `/weekly` and the register.
- **Data Overall panel:** a linked activity shows the figure, "from Document
  Control · N documents", a link to that group, and Unlink. The method/steps
  editor and its Save are hidden for it. It is not "due" in the Fill-in
  worklist (`lib/worklist.ts`): nobody can fill it in here.
- **Document Control:** the group row/sheet shows "Reported in <activity>"
  or "Not reported in the plan · Link", picking from the project's
  engineering activities not linked elsewhere.
- **Before Save (either side):** say what moves, e.g. "Piping Engineering
  61.5% becomes 54.2% this week; past weeks are recomputed too".
- **Dead code:** `setDisciplineLink`, `getDisciplineLinks`'s name table and
  `components/settings/EngineeringSource.tsx` go, replaced by the above.

## Constraints (from AGENTS.md)

- Weights still come from budgets only; the link changes progress, not weight.
- Approvals keep the figure they signed; the existing drift display covers a
  recomputed past week.
- Inside `.map()` rows > ~20, native elements only (the group picker in a
  long register list is one shared menu).
- Proof: a `scripts/verify-*.ts` that links a fixture activity, asserts its
  weekly figures equal the group's register `actual` for every week, unlinks,
  and asserts the typed figures are back byte for byte.

## Left to the builder

- Exact copy and placement of the link control on both screens.
- Whether to remember the pre-link method or reset to `lumpsum`.
- Caching the per-week register figures if measurement says it is needed.
