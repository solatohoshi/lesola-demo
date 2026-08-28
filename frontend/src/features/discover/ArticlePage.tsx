import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { ArrowLeft } from 'lucide-react';
import type { NewsPost } from '../../types/domain';
import { requestApi } from '../../api/client';
import { parseRichContent } from '../../utils/rich-content';
import { formatDate } from '../../utils/media';
import { API_BASE } from '../application/api';
import { openRoutedLink } from '../application/navigation';
import { seoDescription, usePageMetadata, usePageNoIndex, useResolvedCanonical } from '../application/seo';

export function ArticlePage({ identifier, onBack }: { identifier: string; onBack: () => void }) {
  const [articleState, setArticleState] = useState<{ identifier: string; article: NewsPost | null; error: string }>({
    identifier: '',
    article: null,
    error: '',
  });
  const article = articleState.identifier === identifier ? articleState.article : null;
  const articleError = articleState.identifier === identifier ? articleState.error : '';
  usePageMetadata(
    article?.title ?? 'Sapphic Culture Article',
    seoDescription(article?.summary || article?.body || '', 'Read sapphic culture, media, and community stories from Sapphic Lists.'),
    article?.imageUrl,
    'article',
  );
  usePageNoIndex(Boolean(articleError), Boolean(articleError));
  useResolvedCanonical(article ? `/articles/${encodeURIComponent(article.slug ?? article.id)}` : '');

  useEffect(() => {
    const controller = new AbortController();
    requestApi<{ post: NewsPost }>(
      API_BASE,
      `/api/news/${encodeURIComponent(identifier)}`,
      {},
      { signal: controller.signal },
    )
      .then(({ post }) => setArticleState({ identifier, article: post, error: '' }))
      .catch((error) => {
        if (!controller.signal.aborted) {
          setArticleState({ identifier, article: null, error: error instanceof Error ? error.message : 'Unable to load this article.' });
        }
      });
    return () => controller.abort();
  }, [identifier]);

  return (
    <div className="stackPage articlePageLayout">
      <Link className="secondaryButton articleBackButton" to="/discover" onClick={(event) => openRoutedLink(event, onBack)}>
        <ArrowLeft size={16} /> Back to Discover
      </Link>
      {articleError ? (
        <section className="articlePage articlePageStatus">
          <h1>Article unavailable</h1>
          <p className="muted">{articleError}</p>
        </section>
      ) : article ? (
        <article className="articlePage">
          <header className="articlePageHeader">
            <p className="eyebrow">{article.sourceName ?? 'LESOLA editorial'} · {formatDate(article.publishedAt)}</p>
            <h1>{article.title}</h1>
            {article.summary && <p className="articleDek">{article.summary}</p>}
          </header>
          {article.imageUrl && <img className="articleHeroImage" src={article.imageUrl} alt="" />}
          <div className="articleBody" dangerouslySetInnerHTML={{ __html: parseRichContent(article.body) }} />
          {article.sourceUrl && <a className="secondaryButton articleSourceLink" href={article.sourceUrl} target="_blank" rel="noreferrer">Read original source</a>}
        </article>
      ) : (
        <section className="articlePage articlePageStatus" aria-live="polite">
          <p className="muted">Loading article…</p>
        </section>
      )}
    </div>
  );
}
