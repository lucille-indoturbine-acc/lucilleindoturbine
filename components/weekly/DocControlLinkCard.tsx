'use client';

import Link from 'next/link';
import { useState, useTransition } from 'react';
import { m } from 'framer-motion';
import { Files } from 'lucide-react';

import { setActivityLink } from '@/lib/doc-actions';
import type { ActivityLinks } from '@/lib/register-shared';
import { pressMotion } from '@/components/motion/Press';

const pill =
  'flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg bg-primary/6 px-3.5 text-[13px] font-medium text-primary transition-colors duration-200 ease-ios hover:bg-primary hover:text-primary-foreground active:bg-primary/85 active:text-primary-foreground disabled:opacity-40';

/**
 * Where an engineering activity's figure comes from: typed here, or one
 * Document Control group (2 Dec 2026). Document Control holds every document;
 * this row only carries the group's percent, recounted for every week from the
 * documents' dates. The same link shows on the group in Document Control.
 */
export default function DocControlLinkCard({
  leafId,
  week,
  projectId,
  links,
}: {
  leafId: string;
  week: number;
  projectId: string | null;
  links: ActivityLinks;
}) {
  const link = links.links[leafId] ?? null;
  const free = links.groups.filter((g) => g.leafId === null);
  const [picked, setPicked] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const write = (categoryId: string | null) =>
    start(async () => {
      if (!projectId) return;
      setError(null);
      const r = await setActivityLink({ projectId, leafId, categoryId });
      if (!r.ok) setError(r.error);
      else setPicked('');
    });

  return (
    <div className="mb-4 rounded-xl border border-input bg-card py-1.5 pl-3.5 pr-1.5">
      {link ? (
        <div className="flex min-h-11 items-center gap-3">
          <Files className="h-4 w-4 shrink-0 text-primary" strokeWidth={1.75} aria-hidden="true" />
          <span className="min-w-0 flex-1">
            <span className="block text-[11px] text-muted-foreground">Follows Document Control</span>
            <Link
              href={`/dokumen/${week}/data`}
              className="block truncate text-[14px] font-medium text-foreground underline-offset-2 hover:underline"
            >
              {link.label} · {link.documents} document{link.documents === 1 ? '' : 's'}
            </Link>
          </span>
          <m.button {...pressMotion} type="button" disabled={pending} onClick={() => write(null)} className={pill}>
            {pending ? 'Unlinking…' : 'Unlink'}
          </m.button>
        </div>
      ) : (
        <div className="py-1">
          <span className="block text-[11px] text-muted-foreground">Document Control</span>
          {free.length === 0 ? (
            <p className="py-1.5 pr-2 text-[13px] text-muted-foreground">
              {links.groups.length === 0
                ? 'This project has no Document Control groups yet.'
                : 'Every Document Control group already reports in another activity.'}
            </p>
          ) : (
            <div className="mt-1 flex items-center gap-2">
              <select
                aria-label="Document Control group"
                value={picked}
                onChange={(e) => setPicked(e.target.value)}
                className="h-11 min-w-0 flex-1 rounded-lg border border-input bg-card px-2.5 text-[14px] text-foreground outline-none focus-visible:border-ring"
              >
                <option value="">Typed here</option>
                {free.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.label} · {g.documents} doc{g.documents === 1 ? '' : 's'}
                  </option>
                ))}
              </select>
              <m.button
                {...pressMotion}
                type="button"
                disabled={!picked || pending}
                onClick={() => write(picked)}
                className={pill}
              >
                {pending ? 'Linking…' : 'Follow'}
              </m.button>
            </div>
          )}
          {picked && (
            <p className="mt-1.5 pr-2 text-[12.5px] leading-snug text-muted-foreground">
              Every week of this activity, past ones too, is recounted from that group&apos;s documents.
              What was typed here is kept, and comes back if you unlink.
            </p>
          )}
        </div>
      )}
      {error && <p className="mt-1 pr-2 pb-1 text-[12.5px] text-bad">{error}</p>}
    </div>
  );
}
