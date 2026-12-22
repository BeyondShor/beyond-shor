import { Link } from '@/i18n/navigation';
import SignatureSeal from '@/components/design/SignatureSeal';
import { goLiveDate, type Article } from '@/lib/types';

interface Props {
  article: Article;
  locale: string;
  /** `lead` is the large first article, `row` a line in a list */
  variant?: 'lead' | 'row';
  showDescription?: boolean;
}

export function articleMeta(article: Article, locale: string): string {
  const date = goLiveDate(article);
  const formatted = date
    ? new Date(date).toLocaleDateString(locale === 'de' ? 'de-DE' : 'en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'Europe/Berlin' })
    : null;
  return [formatted, article.category?.name].filter(Boolean).join(locale === 'de' ? ', ' : ' · ');
}

export default function ArticleCard({ article, locale, variant = 'row', showDescription = false }: Props) {
  const lead = variant === 'lead';
  const seal = article.pqcSignature
    ? <SignatureSeal signature={article.pqcSignature} id={article.slug} detail={lead ? 'full' : 'small'} className={lead ? 'aspect-square w-full' : 'h-auto w-full'} />
    : <span className="block aspect-square w-full bg-pan" aria-hidden="true" />;

  return (
    <article>
      <Link
        href={{ pathname: '/blog/[slug]', params: { slug: article.slug } }}
        className={`group ${lead ? 'flex flex-col gap-[18px]' : 'grid grid-cols-[72px_minmax(0,1fr)] items-start gap-[18px] py-4'} ${!lead && showDescription ? 'sm:grid-cols-[104px_minmax(0,1fr)] sm:gap-6 sm:py-6' : ''}`}
      >
        {seal}
        <span className={lead ? 'flex flex-col gap-3' : 'block'}>
          <span className={`quiet-target block font-medium tracking-[-0.01em] ${lead ? 'text-[1.75rem] leading-[1.12] sm:text-[2.1rem]' : showDescription ? 'text-[1.35rem] leading-tight' : 'text-[1.2rem] leading-tight'}`}>
            {article.title}
          </span>
          {(lead || showDescription) && article.description && (
            <span className={lead ? 'block' : 'mt-1.5 block'}>{article.description}</span>
          )}
          <span className={`note block ${lead ? '' : 'mt-1'}`}>{articleMeta(article, locale)}</span>
        </span>
      </Link>
    </article>
  );
}
