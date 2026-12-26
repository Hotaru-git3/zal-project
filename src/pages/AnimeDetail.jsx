// src/pages/AnimeDetail.jsx

import { useState, useEffect, useMemo } from 'react';
import { useApiData } from '../hooks/useApiData';

const PLACEHOLDER = 'https://placehold.co/225x318/f5f5f4/78716c?text=No+Image';

const Img = ({ src, alt = '', className }) => (
  <img
    loading="lazy"
    decoding="async"
    src={src || PLACEHOLDER}
    alt={alt}
    className={className}
    onError={(e) => {
      e.target.onerror = null;
      e.target.src = PLACEHOLDER;
    }}
  />
);

const ErrorMessage = ({ message, onRetry }) => (
  <div className="rounded-lg border border-red-200 bg-accent-soft p-4 text-center">
    <p className="text-sm font-medium text-accent-dark">{message}</p>
    {onRetry && navigator.onLine && (
      <button
        type="button"
        onClick={onRetry}
        className="mt-3 rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-accent-dark focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
      >
        Try again
      </button>
    )}
  </div>
);

const SectionTitle = ({ children }) => (
  <h3 className="mb-4 border-b border-line pb-2 text-lg font-extrabold tracking-tight text-ink">
    {children}
  </h3>
);

const Panel = ({ title, children, loading, error, onRetry }) => (
  <section className="rounded-lg border border-line bg-surface p-5">
    <h3 className="mb-4 text-sm font-extrabold tracking-tight text-ink">{title}</h3>
    {loading ? (
      <div className="space-y-2" aria-hidden="true">
        <div className="h-3 animate-pulse rounded bg-line" />
        <div className="h-3 w-4/5 animate-pulse rounded bg-line" />
        <div className="h-3 w-3/5 animate-pulse rounded bg-line" />
      </div>
    ) : error ? (
      <ErrorMessage message={error.message} onRetry={onRetry} />
    ) : (
      children
    )}
  </section>
);

const InfoRow = ({ label, children }) => (
  <div className="flex items-baseline justify-between gap-4 py-1.5 text-sm">
    <dt className="shrink-0 text-muted">{label}</dt>
    <dd className="text-right font-medium text-ink">{children}</dd>
  </div>
);

const CharacterCard = ({ character }) => {
  const japaneseVA = useMemo(
    () => character.voice_actors?.find((actor) => actor.language === 'Japanese'),
    [character.voice_actors],
  );
  return (
    <div className="flex items-center gap-3 rounded-lg border border-line bg-surface p-3">
      <Img
        src={character.character.images?.webp?.image_url || character.character.images?.jpg?.image_url}
        className="h-14 w-11 shrink-0 rounded-md border border-line object-cover"
      />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-ink">{character.character.name}</p>
        <p className="text-xs capitalize text-muted">{character.role}</p>
      </div>
      {japaneseVA && (
        <>
          <div className="min-w-0 flex-1 text-right">
            <p className="truncate text-sm font-medium text-ink">{japaneseVA.person.name}</p>
            <p className="text-xs text-muted">Voice actor</p>
          </div>
          <Img
            src={japaneseVA.person.images?.webp?.image_url || japaneseVA.person.images?.jpg?.image_url}
            className="h-14 w-11 shrink-0 rounded-md border border-line object-cover"
          />
        </>
      )}
    </div>
  );
};

const StaffCard = ({ staffMember }) => (
  <div className="flex items-center gap-3 rounded-lg border border-line bg-surface p-3">
    <Img
      src={staffMember.person.images?.webp?.image_url || staffMember.person.images?.jpg?.image_url}
      className="h-14 w-11 shrink-0 rounded-md border border-line object-cover"
    />
    <div className="min-w-0">
      <p className="truncate text-sm font-semibold text-ink">{staffMember.person.name}</p>
      <p className="truncate text-xs text-muted">{staffMember.positions.join(', ')}</p>
    </div>
  </div>
);

// Heavy sections (cast can be megabytes) only fetch once the reader
// scrolls near them, instead of on page load.
const useNearViewport = () => {
  // Callback ref: the section only mounts after the main data loads,
  // so the observer must attach when the node appears, not on mount.
  const [node, setNode] = useState(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    if (near || !node) return undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        // Fire within the rootMargin band below the viewport, and also
        // when a fast scroll jumped the sentinel above it. The band must
        // be in the condition: an entry already inside the expanded root
        // on observe gets no second callback while scrolling through it.
        if (entries.some((entry) => entry.boundingClientRect.top < window.innerHeight + 1500)) {
          setNear(true);
        }
      },
      { rootMargin: '1500px 0px' },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [node, near]);
  return [setNode, near];
};

const AnimeDetailPage = ({ animeId, onBackClick, onSelectAnime }) => {
  const [isOnline, setIsOnline] = useState(navigator.onLine);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [animeId]);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const {
    data: animeData,
    loading,
    error,
    refetch: retryMain,
  } = useApiData(`/anime/${animeId}/full`, { priority: 1 });

  const [castRef, castNear] = useNearViewport();
  const [sideRef, sideNear] = useNearViewport();
  const [reviewsRef, reviewsNear] = useNearViewport();

  const {
    data: characters,
    loading: charactersLoading,
    error: charactersError,
    refetch: retryCharacters,
  } = useApiData(`/anime/${animeId}/characters`, { priority: 1, enabled: castNear });

  const {
    data: staff,
    loading: staffLoading,
    error: staffError,
    refetch: retryStaff,
  } = useApiData(`/anime/${animeId}/staff`, { enabled: castNear });

  const {
    data: statistics,
    loading: statisticsLoading,
    error: statisticsError,
    refetch: retryStatistics,
  } = useApiData(`/anime/${animeId}/statistics`, { priority: -1, enabled: sideNear });

  const {
    data: reviews,
    loading: reviewsLoading,
    error: reviewsError,
    refetch: retryReviews,
  } = useApiData(`/anime/${animeId}/reviews`, { priority: -1, enabled: reviewsNear });

  const {
    data: pictures,
    loading: picturesLoading,
    error: picturesError,
    refetch: retryPictures,
  } = useApiData(`/anime/${animeId}/pictures`, { priority: -1, enabled: reviewsNear });

  useEffect(() => {
    if (animeData?.title) document.title = `${animeData.title} - ZidaneAnimeList`;
  }, [animeData?.title]);

  const mainImage = animeData?.images?.webp?.large_image_url || animeData?.images?.jpg?.large_image_url;
  const trailerUrl = animeData?.trailer?.embed_url;
  const chips = animeData
    ? [...(animeData.genres || []), ...(animeData.themes || []), ...(animeData.demographics || [])]
    : [];

  const header = (
    <header className="sticky top-0 z-50 border-b border-line bg-paper/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
        <button
          type="button"
          onClick={onBackClick}
          className="inline-flex items-center gap-1 rounded-lg border border-line bg-surface px-3 py-1.5 text-sm font-semibold text-ink transition-colors hover:border-accent hover:text-accent focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
          Back
        </button>
        <p className="text-lg font-extrabold tracking-tight">
          Zidane<span className="text-accent">Anime</span>List
        </p>
      </div>
      {!isOnline && (
        <div className="border-t border-amber-200 bg-amber-50 px-4 py-2 text-center text-sm text-amber-900" role="status">
          No internet connection.
        </div>
      )}
    </header>
  );

  if (loading) {
    return (
      <div className="min-h-screen bg-paper font-sans text-ink">
        {header}
        <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6" aria-busy="true">
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-[220px_1fr]">
            <div className="aspect-[2/3] w-full animate-pulse rounded-lg bg-line" />
            <div>
              <div className="h-9 w-2/3 animate-pulse rounded bg-line" />
              <div className="mt-3 h-4 w-1/3 animate-pulse rounded bg-line" />
              <div className="mt-6 h-4 w-full animate-pulse rounded bg-line" />
              <div className="mt-2 h-4 w-5/6 animate-pulse rounded bg-line" />
              <div className="mt-2 h-4 w-4/6 animate-pulse rounded bg-line" />
            </div>
          </div>
          <p className="mt-8 text-sm text-muted">Sabar, lagi loading...</p>
        </main>
      </div>
    );
  }

  if (error || !animeData) {
    return (
      <div className="min-h-screen bg-paper font-sans text-ink">
        {header}
        <main className="mx-auto max-w-md px-4 py-16 text-center">
          <h2 className="text-2xl font-extrabold tracking-tight">Failed to load anime</h2>
          <div className="mt-4">
            <ErrorMessage message={error?.message || 'Anime data not found'} onRetry={isOnline ? retryMain : null} />
          </div>
          <button
            type="button"
            onClick={onBackClick}
            className="mt-6 w-full rounded-lg bg-accent px-6 py-3 font-semibold text-white transition-colors hover:bg-accent-dark focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            Back to list
          </button>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-paper font-sans text-ink">
      {header}

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10">
        {/* Hero */}
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-[220px_1fr] sm:gap-8">
          <Img
            src={mainImage}
            alt={animeData.title}
            className="aspect-[2/3] w-full rounded-lg border border-line object-cover"
          />
          <div className="min-w-0">
            <h2 className="text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              {animeData.title}
            </h2>
            {animeData.title_english && animeData.title_english !== animeData.title && (
              <p className="mt-1 text-lg text-muted">{animeData.title_english}</p>
            )}
            {animeData.title_japanese && (
              <p className="mt-0.5 text-sm text-faint">{animeData.title_japanese}</p>
            )}
            <p className="mt-4 text-sm text-muted">
              {[
                animeData.type,
                animeData.year,
                animeData.status,
                animeData.studios?.[0]?.name,
                animeData.episodes ? `${animeData.episodes} episodes` : null,
              ].filter(Boolean).join(' · ')}
            </p>
            {chips.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-2">
                {chips.map((genre) => (
                  <span
                    key={`${genre.mal_id}-${genre.name}`}
                    className="rounded-full border border-line bg-surface px-3 py-1 text-xs font-semibold text-ink"
                  >
                    {genre.name}
                  </span>
                ))}
              </div>
            )}
            <dl className="mt-6 flex flex-wrap gap-x-10 gap-y-4 border-t border-line pt-5">
              <div>
                <dt className="text-xs font-semibold text-muted">Score</dt>
                <dd className="mt-0.5 text-2xl font-extrabold tabular-nums text-gold">
                  {animeData.score ? animeData.score.toFixed(2) : 'N/A'}
                </dd>
                {animeData.scored_by && (
                  <dd className="text-xs text-faint">{animeData.scored_by.toLocaleString()} users</dd>
                )}
              </div>
              <div>
                <dt className="text-xs font-semibold text-muted">Rank</dt>
                <dd className="mt-0.5 text-2xl font-extrabold tabular-nums">
                  {animeData.rank ? `#${animeData.rank}` : 'N/A'}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold text-muted">Popularity</dt>
                <dd className="mt-0.5 text-2xl font-extrabold tabular-nums">
                  {animeData.popularity ? `#${animeData.popularity}` : 'N/A'}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold text-muted">Members</dt>
                <dd className="mt-0.5 text-2xl font-extrabold tabular-nums">
                  {animeData.members ? animeData.members.toLocaleString() : 'N/A'}
                </dd>
              </div>
            </dl>
          </div>
        </div>

        <div className="mt-12 grid gap-10 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="min-w-0 space-y-12">
            {animeData.synopsis && (
              <section>
                <SectionTitle>Synopsis</SectionTitle>
                <p className="max-w-prose leading-relaxed text-ink/90">{animeData.synopsis}</p>
                {animeData.background && (
                  <p className="mt-4 max-w-prose text-sm leading-relaxed text-muted">{animeData.background}</p>
                )}
              </section>
            )}

            {trailerUrl && (
              <section>
                <SectionTitle>Trailer</SectionTitle>
                <div className="relative aspect-video w-full overflow-hidden rounded-lg border border-line bg-ink">
                  <iframe
                    src={trailerUrl}
                    title={`${animeData.title} trailer`}
                    className="absolute inset-0 h-full w-full"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  />
                </div>
              </section>
            )}

            {animeData.relations?.length > 0 && (
              <section>
                <SectionTitle>Related Anime</SectionTitle>
                <div className="space-y-5">
                  {animeData.relations.map((group) => (
                    <div key={group.relation}>
                      <h4 className="mb-2 text-sm font-semibold text-muted">{group.relation}</h4>
                      <div className="flex flex-wrap gap-3">
                        {group.entry.map((entry) => {
                          const card = (
                            <>
                              <Img
                                src={entry.images?.webp?.image_url || entry.images?.jpg?.image_url}
                                className="h-14 w-10 shrink-0 rounded-md border border-line object-cover"
                              />
                              <span className="min-w-0 text-left">
                                <span className="block text-sm font-semibold leading-snug text-ink">
                                  {entry.name}
                                </span>
                                <span className="block text-xs capitalize text-muted">
                                  {entry.media_type || entry.type}
                                </span>
                              </span>
                            </>
                          );
                          const className =
                            'flex max-w-full items-center gap-3 rounded-lg border border-line bg-surface p-2 pr-4 transition-colors hover:border-accent/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent';
                          return entry.type === 'anime' ? (
                            <button
                              key={`${entry.type}-${entry.mal_id}`}
                              type="button"
                              onClick={() => onSelectAnime(entry.mal_id)}
                              className={className}
                            >
                              {card}
                            </button>
                          ) : (
                            <a
                              key={`${entry.type}-${entry.mal_id}`}
                              href={entry.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className={className}
                            >
                              {card}
                            </a>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {(animeData.theme?.openings?.length > 0 || animeData.theme?.endings?.length > 0) && (
              <section>
                <SectionTitle>Theme Songs</SectionTitle>
                <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                  {[['Openings', animeData.theme.openings], ['Endings', animeData.theme.endings]].map(
                    ([label, songs]) =>
                      songs?.length > 0 && (
                        <div key={label}>
                          <h4 className="mb-2 text-sm font-semibold text-muted">{label}</h4>
                          <ol className="space-y-1.5 text-sm leading-relaxed text-ink/90">
                            {songs.slice(0, 5).map((song) => (
                              <li key={song}>{song}</li>
                            ))}
                          </ol>
                          {songs.length > 5 && (
                            <details className="mt-2">
                              <summary className="cursor-pointer text-sm font-semibold text-accent hover:underline">
                                Show {songs.length - 5} more
                              </summary>
                              <ol className="mt-1.5 space-y-1.5 text-sm leading-relaxed text-ink/90">
                                {songs.slice(5).map((song) => (
                                  <li key={song}>{song}</li>
                                ))}
                              </ol>
                            </details>
                          )}
                        </div>
                      ),
                  )}
                </div>
              </section>
            )}

            <section>
              <div ref={castRef}>
                <SectionTitle>Cast</SectionTitle>
              </div>
              {charactersLoading ? (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2" aria-hidden="true">
                  {Array.from({ length: 6 }).map((_, i) => (
                    <div key={i} className="h-20 animate-pulse rounded-lg bg-line" />
                  ))}
                </div>
              ) : charactersError ? (
                <ErrorMessage message={`Failed to load character data: ${charactersError.message}`} onRetry={retryCharacters} />
              ) : characters?.length > 0 ? (
                <>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {characters.slice(0, 8).map((character) => (
                      <CharacterCard key={character.character.mal_id} character={character} />
                    ))}
                  </div>
                  {characters.length > 8 && (
                    <p className="mt-3 text-sm text-muted">
                      Showing 8 of {characters.length.toLocaleString()} characters
                    </p>
                  )}
                </>
              ) : (
                <p className="py-6 text-sm text-muted">No character data available.</p>
              )}
            </section>

            <section>
              <SectionTitle>Staff</SectionTitle>
              {staffLoading ? (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2" aria-hidden="true">
                  {Array.from({ length: 6 }).map((_, i) => (
                    <div key={i} className="h-20 animate-pulse rounded-lg bg-line" />
                  ))}
                </div>
              ) : staffError ? (
                <ErrorMessage message={`Failed to load staff data: ${staffError.message}`} onRetry={retryStaff} />
              ) : staff?.length > 0 ? (
                <>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {staff.slice(0, 8).map((staffMember) => (
                      <StaffCard key={staffMember.person.mal_id} staffMember={staffMember} />
                    ))}
                  </div>
                  {staff.length > 8 && (
                    <p className="mt-3 text-sm text-muted">
                      Showing 8 of {staff.length.toLocaleString()} staff members
                    </p>
                  )}
                </>
              ) : (
                <p className="py-6 text-sm text-muted">No staff data available.</p>
              )}
            </section>
          </div>

          <aside className="space-y-5">
            <Panel title="Information">
              <dl>
                <InfoRow label="Type">{animeData.type || 'N/A'}</InfoRow>
                <InfoRow label="Episodes">{animeData.episodes || 'N/A'}</InfoRow>
                <InfoRow label="Status">{animeData.status || 'N/A'}</InfoRow>
                <InfoRow label="Aired">{animeData.aired?.string || 'N/A'}</InfoRow>
                {animeData.broadcast?.string && (
                  <InfoRow label="Broadcast">{animeData.broadcast.string}</InfoRow>
                )}
                <InfoRow label="Studio">{animeData.studios?.map((s) => s.name).join(', ') || 'N/A'}</InfoRow>
                <InfoRow label="Source">{animeData.source || 'N/A'}</InfoRow>
                <InfoRow label="Duration">{animeData.duration || 'N/A'}</InfoRow>
                <InfoRow label="Rating">{animeData.rating || 'N/A'}</InfoRow>
              </dl>
            </Panel>

            <div ref={sideRef}>
            <Panel title="Statistics" loading={statisticsLoading} error={statisticsError} onRetry={retryStatistics}>
              {statistics && (
                <dl>
                  <InfoRow label="Members">{animeData.members?.toLocaleString() || 'N/A'}</InfoRow>
                  <InfoRow label="Favorites">{animeData.favorites?.toLocaleString() || 'N/A'}</InfoRow>
                  <InfoRow label="Watching">{statistics.watching?.toLocaleString() || 'N/A'}</InfoRow>
                  <InfoRow label="Completed">{statistics.completed?.toLocaleString() || 'N/A'}</InfoRow>
                  <InfoRow label="Plan to watch">{statistics.plan_to_watch?.toLocaleString() || 'N/A'}</InfoRow>
                </dl>
              )}
            </Panel>

            </div>

            {animeData.moreinfo && (
              <Panel title="More Info">
                <p className="text-sm leading-relaxed text-ink/90">{animeData.moreinfo}</p>
              </Panel>
            )}

            <div ref={reviewsRef}>
            <Panel title="Reviews" loading={reviewsLoading} error={reviewsError} onRetry={retryReviews}>
              {reviews?.length > 0 ? (
                <div>
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="text-sm font-semibold text-ink">{reviews[0].user?.username || 'Anonymous'}</p>
                    <p className="text-sm font-semibold tabular-nums text-gold">
                      {reviews[0].score || 'N/A'}/10
                    </p>
                  </div>
                  <p className="mt-2 line-clamp-6 text-sm leading-relaxed text-muted">
                    {reviews[0].review}
                  </p>
                  <p className="mt-3 text-xs text-faint">
                    {reviews.length} review{reviews.length > 1 ? 's' : ''} on MyAnimeList
                  </p>
                </div>
              ) : (
                <p className="text-sm text-muted">No reviews available.</p>
              )}
            </Panel>

            <Panel title="Gallery" loading={picturesLoading} error={picturesError} onRetry={retryPictures}>
              {pictures?.length > 0 ? (
                <>
                  <div className="grid grid-cols-3 gap-2">
                    {pictures.slice(0, 6).map((pic, index) => (
                      <Img
                        key={index}
                        src={pic.webp?.image_url || pic.jpg?.image_url}
                        alt={`${animeData.title} gallery ${index + 1}`}
                        className="aspect-[2/3] w-full rounded-md border border-line object-cover"
                      />
                    ))}
                  </div>
                  {pictures.length > 6 && (
                    <p className="mt-3 text-xs text-faint">Showing 6 of {pictures.length} images</p>
                  )}
                </>
              ) : (
                <p className="text-sm text-muted">No pictures available.</p>
              )}
            </Panel>
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
};

export default AnimeDetailPage;
