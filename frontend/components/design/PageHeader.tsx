import type { ReactNode } from 'react';

/** Title on the left, introduction on the right; stacked on a phone. */
export default function PageHeader({ title, children }: { title: ReactNode; children?: ReactNode }) {
  return (
    <header className="grid items-end gap-x-16 gap-y-5 pb-12 lg:grid-cols-2">
      <h1 className="hyphens-auto lg:hyphens-manual text-[clamp(2.4rem,5.4vw,4.25rem)] leading-none tracking-[-0.035em]">{title}</h1>
      {children && <div className="flex flex-col gap-3">{children}</div>}
    </header>
  );
}
