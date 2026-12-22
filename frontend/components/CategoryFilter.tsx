import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { blogHref } from './Pagination';

interface Props {
  categories: { id: number; slug: string; name: string }[];
  activeCategory: string | null;
}

/** Topics as links, so every filtered list has its own address and works without JavaScript. */
export default async function CategoryFilter({ categories, activeCategory }: Props) {
  const t = await getTranslations('blog');
  const items = [{ slug: null, name: t('categoryAll') }, ...categories];
  return (
    <nav aria-label={t('categoryFilter')}>
      <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
        {items.map(({ slug, name }) => (
          <li key={slug ?? 'all'}>
            <Link
              href={blogHref(1, slug)}
              aria-current={activeCategory === slug ? 'true' : undefined}
              className={`inline-flex min-h-11 items-center border-2 border-ink px-4 ${activeCategory === slug ? 'bg-ink text-bg-base' : 'hover:underline hover:underline-offset-4'}`}
            >
              {name}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
