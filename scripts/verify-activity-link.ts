/**
 * An engineering activity that follows a Document Control group reads that
 * group's register percent in EVERY week, nothing else moves, and unlinking
 * gives back exactly what was typed (2 Dec 2026, spec
 * docs/superpowers/specs/2026-12-02-data-overall-links-document-control-design.md).
 *
 * Run: node --import ./scripts/ts-resolve.mjs scripts/verify-activity-link.ts
 */
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { copyDbFixture } from './db-fixture.ts';

const work = join(tmpdir(), `activity-link-${Date.now()}.db`);
copyDbFixture('data/report.db', work);
process.env.REPORT_DB_PATH = work;

const { sqlite } = await import('../lib/sqlite.ts');
const { buildProjectDashboardData } = await import('../lib/dashboard-db.ts');
const { registerActualByWeek, getActivityLinks } = await import('../lib/register.ts');

let failed = 0;
const check = (label: string, ok: boolean, detail = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}  ${detail}`);
  if (!ok) failed += 1;
};

// A project with both an engineering leaf and an EDL group holding documents.
const pick = sqlite.prepare(`
  select w.project_id projectId, w.id leafId, c.id categoryId, c.name categoryName
  from wbs_nodes w
  join doc_categories c on c.project_id = w.project_id and c.register = 'edl'
  where w.is_leaf = 1 and w.work_kind = 'engineering'
    and exists (select 1 from documents d where d.category_id = c.id)
  order by (select count(*) from documents d where d.category_id = c.id) desc
  limit 1`).get() as { projectId: string; leafId: string; categoryId: string; categoryName: string } | undefined;
if (!pick) throw new Error('No project with an engineering leaf and an EDL group with documents');
const { projectId, leafId, categoryId } = pick;

const figures = () =>
  buildProjectDashboardData(projectId)!.db.weeks.map((w) => ({
    week: w.week,
    data: JSON.stringify(w.leafData),
    pct: w.leafData[leafId].cumProgressPct,
  }));
const setLink = (id: string | null) =>
  sqlite.prepare('update wbs_nodes set linked_category_id = ? where id = ?').run(id, leafId);

const before = figures();

setLink(categoryId);
const expected = registerActualByWeek(projectId, [categoryId]).get(categoryId)!;
const after = figures();
check('every week reads the register',
  after.every((w) => Math.abs(w.pct - (expected.get(w.week) ?? 0)) < 1e-9),
  `${after.length} weeks, last ${after.at(-1)?.pct.toFixed(2)}%`);
check('no other leaf moved', after.every((w, i) => {
  const a = JSON.parse(w.data);
  const b = JSON.parse(before[i].data);
  delete a[leafId];
  delete b[leafId];
  return JSON.stringify(a) === JSON.stringify(b);
}));

const links = getActivityLinks(projectId);
check('both screens see the same link',
  links.links[leafId]?.categoryId === categoryId
    && links.groups.find((g) => g.id === categoryId)?.leafId === leafId
    && links.activities.find((a) => a.id === leafId)?.categoryId === categoryId);

const db = buildProjectDashboardData(projectId)!.db;
check('answered in every week, so Fill in never queues it',
  db.weeks.every((w) => db.changeLog!.some((c) => c.leafId === leafId && c.week === w.week)));
check('read as a typed percent while linked',
  db.wbsItems.find((i) => i.id === leafId)?.progressMethod === 'lumpsum');

setLink(null);
const back = figures();
check('unlinking gives back every typed figure', back.every((w, i) => w.data === before[i].data));

console.log(failed === 0 ? `\nAll passed (${pick.categoryName}).` : `\n${failed} failed.`);
process.exit(failed === 0 ? 0 : 1);
