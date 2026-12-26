// src/pages/Homepage.jsx

import { useState, useEffect, useCallback, useRef } from 'react';
import { animeFetch } from '../api/animeApi';
import { useApiData } from '../hooks/useApiData';
import Animecard, { AnimeRow } from '../components/Animecard';

const ErrorDisplay = ({ section, error, onRetry }) => (
  <div className="rounded-lg border border-red-200 bg-accent-soft p-6 text-center">
    <h3 className="font-semibold text-accent-dark">
      {error?.type === 'network' ? 'Connection error'
        : error?.type === 'timeout' ? 'Request timeout' : 'Failed to load'}
    </h3>
    <p className="mt-1 text-sm text-muted">{error?.message || error}</p>
    {onRetry && (
      <button
        type="button"
        onClick={() => onRetry(section)}
        className="mt-4 rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-accent-dark focus:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
      >
        Try again
      </button>
    )}
  </div>
);

const NetworkStatus = () => {
  const [isOnline, setIsOnline] = useState(navigator.onLine);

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

  if (isOnline) return null;

  return (
    <div className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-center text-sm text-amber-900" role="status">
      No internet connection. Some features may not work.
    </div>
  );
};

const Section = ({ id, title, note, children }) => (
  <section id={id} className="mt-12 scroll-mt-28 first:mt-0">
    <div className="mb-5 flex items-baseline justify-between gap-4 border-b border-line pb-3">
      <h2 className="text-xl font-extrabold tracking-tight text-ink sm:text-2xl">{title}</h2>
      {note && <p className="shrink-0 text-sm text-muted">{note}</p>}
    </div>
    {children}
  </section>
);

const SkeletonGrid = ({ count = 12 }) => (
  <div className="grid grid-cols-3 gap-4 sm:grid-cols-4 lg:grid-cols-6" aria-hidden="true">
    {Array.from({ length: count }).map((_, i) => (
      <div key={i}>
        <div className="aspect-[2/3] animate-pulse rounded-lg bg-line" />
        <div className="mt-2 h-3 animate-pulse rounded bg-line" />
        <div className="mt-1 h-3 w-2/3 animate-pulse rounded bg-line" />
      </div>
    ))}
  </div>
);

const EmptyNote = ({ children }) => (
  <p className="py-10 text-center text-sm text-muted">{children}</p>
);

const HomePage = ({ onCardClick, initialQuery = '', onSearchQueryChange }) => {
  const [searchResults, setSearchResults] = useState([]);
  const [searchQuery, setSearchQuery] = useState(initialQuery);
  const shelfRef = useRef(null);

  const {
    data: popularAnimeData,
    loading: popularLoading,
    error: popularError,
    refetch: retryPopular,
  } = useApiData('/top/anime?limit=20&sfw');

  const {
    data: seasonAnimeData,
    loading: seasonLoading,
    error: seasonError,
    refetch: retrySeason,
  } = useApiData('/seasons/now?limit=20&sfw');

  const {
    data: upcomingAnimeData,
    loading: upcomingLoading,
    error: upcomingError,
    refetch: retryUpcoming,
  } = useApiData('/seasons/upcoming?limit=20&sfw');

  const popularAnime = popularAnimeData || [];
  const seasonAnime = seasonAnimeData || [];
  const upcomingAnime = upcomingAnimeData || [];

  const [recommendedAnime, setRecommendedAnime] = useState([]);
  const [recommendedLoading, setRecommendedLoading] = useState(true);
  const [recommendedError, setRecommendedError] = useState(null);

  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState(null);
  const searchAbortRef = useRef(null);

  const handleSearch = useCallback(async (query) => {
    if (!query.trim()) {
      setSearchResults([]);
      setSearchError(null);
      return;
    }
    searchAbortRef.current?.abort();
    const controller = new AbortController();
    searchAbortRef.current = controller;
    setSearchLoading(true);
    setSearchError(null);
    try {
      const encodedQuery = encodeURIComponent(query.trim());
      const url = `/anime?q=${encodedQuery}&limit=20&sfw`;
      const data = await animeFetch(url, { signal: controller.signal, priority: 1 });
      if (!data || !Array.isArray(data)) {
        throw new Error('Invalid search response format');
      }
      setSearchResults(data);
    } catch (error) {
      if (error.name === 'AbortError') return;
      let errorType = 'search';
      if (error.message.includes('timeout')) errorType = 'timeout';
      if (error.message.includes('Network error')) errorType = 'network';
      setSearchError({ message: error.message, type: errorType });
      setSearchResults([]);
    } finally {
      if (!controller.signal.aborted) setSearchLoading(false);
    }
  }, []);

  useEffect(() => {
    const timeoutId = setTimeout(() => {
      onSearchQueryChange?.(searchQuery);
      if (searchQuery.trim()) {
        handleSearch(searchQuery);
      } else {
        setSearchResults([]);
        setSearchError(null);
      }
    }, 500);
    return () => clearTimeout(timeoutId);
  }, [searchQuery, handleSearch, onSearchQueryChange]);

  const scrollToSection = useCallback((id) => {
    const go = () => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
    if (searchQuery.trim()) {
      setSearchQuery('');
      setSearchResults([]);
      setSearchError(null);
      requestAnimationFrame(() => requestAnimationFrame(go));
    } else {
      go();
    }
  }, [searchQuery]);

  const scrollShelf = useCallback((direction) => {
    const shelf = shelfRef.current;
    if (shelf) shelf.scrollBy({ left: direction * shelf.clientWidth * 0.8, behavior: 'smooth' });
  }, []);

  const clearSearch = useCallback(() => {
    setSearchQuery('');
    setSearchResults([]);
    setSearchError(null);
  }, []);

  const fetchSpecificAnimeIds = useCallback(async () => {
    setRecommendedLoading(true);
    setRecommendedError(null);
    try {
      const selectedIds = [
        21, 1535, 22319, 20, 40748, 31240, 30831, 40052, 34572, 39551,
        24833, 37999, 33255, 23755, 28171, 19815, 14719, 36035, 49596, 11757,
      ];
      const data = await animeFetch(`/anime?ids=${selectedIds.join(',')}&limit=20&sfw`, { priority: -1 });
      const byId = new Map((data || []).map((anime) => [anime.mal_id, anime]));
      const ordered = selectedIds.map((id) => byId.get(id)).filter(Boolean);
      if (ordered.length === 0) {
        throw new Error('No recommended anime could be loaded');
      }
      setRecommendedAnime(ordered);
    } catch (error) {
      setRecommendedError({ message: error.message, type: 'fetch' });
      setRecommendedAnime([]);
    } finally {
      setRecommendedLoading(false);
    }
  }, []);

  const retrySection = useCallback((section) => {
    if (!navigator.onLine) return;
    if (section === 'popular') retryPopular();
    if (section === 'season') retrySeason();
    if (section === 'upcoming') retryUpcoming();
    if (section === 'recommended') fetchSpecificAnimeIds();
    if (section === 'search') handleSearch(searchQuery);
  }, [retryPopular, retrySeason, retryUpcoming, fetchSpecificAnimeIds, handleSearch, searchQuery]);

  useEffect(() => {
    if (!navigator.onLine) {
      setRecommendedError({ message: 'No internet connection', type: 'network' });
      setRecommendedLoading(false);
      return;
    }
    fetchSpecificAnimeIds();
  }, [fetchSpecificAnimeIds]);

  const searching = searchQuery.trim().length > 0;

  return (
    <div className="min-h-screen bg-paper font-sans text-ink">
      <header className="sticky top-0 z-50 border-b border-line bg-paper/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <h1 className="text-xl font-extrabold tracking-tight">
            Zidane<span className="text-accent">Anime</span>List
          </h1>
          <nav className="hidden items-center gap-1 lg:flex" aria-label="Sections">
            {[
              ['gweh-banget', 'Gweh Banget'],
              ['season-ini', 'Season Ini'],
              ['mendatang', 'Mendatang'],
              ['populer', 'Populer'],
            ].map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => scrollToSection(id)}
                className="rounded-lg px-3 py-1.5 text-sm font-medium text-muted transition-colors hover:bg-surface hover:text-accent focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                {label}
              </button>
            ))}
          </nav>
          <div className="relative w-full sm:w-80">
            <label htmlFor="anime-search" className="sr-only">Search anime</label>
            <input
              id="anime-search"
              type="text"
              placeholder="Search anime..."
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              className="w-full rounded-lg border border-line bg-surface py-2 pl-4 pr-16 text-sm text-ink placeholder:text-faint focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30"
            />
            {searchLoading && (
              <div className="absolute right-10 top-1/2 -translate-y-1/2" aria-hidden="true">
                <div className="h-4 w-4 animate-spin rounded-full border-2 border-line border-t-accent" />
              </div>
            )}
            {searchQuery && (
              <button
                type="button"
                onClick={clearSearch}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-muted transition-colors hover:bg-paper hover:text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            )}
          </div>
        </div>
        <NetworkStatus />
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10">
        {searching ? (
          <Section
            title={`Results for "${searchQuery.trim()}"`}
            note={searchLoading ? 'Searching...' : `${searchResults.length} found`}
          >
            {searchLoading ? (
              <SkeletonGrid />
            ) : searchError ? (
              <ErrorDisplay section="search" error={searchError} onRetry={retrySection} />
            ) : searchResults.length > 0 ? (
              <div className="grid grid-cols-3 gap-4 sm:grid-cols-4 lg:grid-cols-6">
                {searchResults.map((anime) => (
                  <Animecard key={`search-${anime.mal_id}`} anime={anime} onCardClick={onCardClick} />
                ))}
              </div>
            ) : (
              <EmptyNote>No anime found for "{searchQuery.trim()}". Try different keywords.</EmptyNote>
            )}
          </Section>
        ) : (
          <>
            <Section
              id="gweh-banget"
              title="Anime Gweh Banget"
              note={(
                <span className="flex items-center gap-2">
                  <span className="hidden sm:inline">Pilihan pribadi</span>
                  <button
                    type="button"
                    onClick={() => scrollShelf(-1)}
                    aria-label="Scroll shelf left"
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-surface text-muted transition-colors hover:border-accent hover:text-accent focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
                  </button>
                  <button
                    type="button"
                    onClick={() => scrollShelf(1)}
                    aria-label="Scroll shelf right"
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-surface text-muted transition-colors hover:border-accent hover:text-accent focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
                  </button>
                </span>
              )}
            >
              {recommendedLoading && recommendedAnime.length === 0 ? (
                <SkeletonGrid count={6} />
              ) : recommendedError && recommendedAnime.length === 0 ? (
                <ErrorDisplay section="recommended" error={recommendedError} onRetry={retrySection} />
              ) : recommendedAnime.length > 0 ? (
                <div ref={shelfRef} className="shelf-scrollbar -mx-4 flex snap-x scroll-px-4 gap-4 overflow-x-auto px-4 pb-3 sm:-mx-6 sm:scroll-px-6 sm:px-6">
                  {recommendedAnime.map((anime) => (
                    <Animecard
                      key={`recommended-${anime.mal_id}`}
                      anime={anime}
                      onCardClick={onCardClick}
                      className="w-36 shrink-0 snap-start sm:w-48"
                    />
                  ))}
                </div>
              ) : (
                <EmptyNote>No recommended anime available.</EmptyNote>
              )}
            </Section>

            <Section id="season-ini" title="Anime Season Ini">
              {seasonLoading ? (
                <SkeletonGrid />
              ) : seasonError ? (
                <ErrorDisplay section="season" error={seasonError} onRetry={retrySection} />
              ) : seasonAnime.length > 0 ? (
                <div className="grid grid-cols-3 gap-4 sm:grid-cols-4 lg:grid-cols-6">
                  {seasonAnime.map((anime) => (
                    <Animecard key={`season-${anime.mal_id}`} anime={anime} onCardClick={onCardClick} />
                  ))}
                </div>
              ) : (
                <EmptyNote>No season anime data available.</EmptyNote>
              )}
            </Section>

            <Section id="mendatang" title="Anime Mendatang">
              {upcomingLoading ? (
                <SkeletonGrid count={6} />
              ) : upcomingError ? (
                <ErrorDisplay section="upcoming" error={upcomingError} onRetry={retrySection} />
              ) : upcomingAnime.length > 0 ? (
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  {upcomingAnime.map((anime) => (
                    <AnimeRow key={`upcoming-${anime.mal_id}`} anime={anime} onCardClick={onCardClick} />
                  ))}
                </div>
              ) : (
                <EmptyNote>No upcoming anime data available.</EmptyNote>
              )}
            </Section>

            <Section id="populer" title="Anime Populer" note="Peringkat MyAnimeList">
              {popularLoading ? (
                <SkeletonGrid count={6} />
              ) : popularError ? (
                <ErrorDisplay section="popular" error={popularError} onRetry={retrySection} />
              ) : popularAnime.length > 0 ? (
                <ol className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  {popularAnime.map((anime, index) => (
                    <li key={`popular-${anime.mal_id}`}>
                      <AnimeRow anime={anime} onCardClick={onCardClick} rank={index + 1} />
                    </li>
                  ))}
                </ol>
              ) : (
                <EmptyNote>Gak ada anime populer yang lu cari hahay</EmptyNote>
              )}
            </Section>
          </>
        )}
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 py-6 text-sm text-muted sm:flex-row sm:px-6">
          <p>Made by <span className="font-semibold text-ink">Zidane</span></p>
          <p>
            Data dari{' '}
            <a href="https://tenrai.org" target="_blank" rel="noopener noreferrer" className="font-medium text-accent hover:underline">
              Tenrai
            </a>
          </p>
        </div>
      </footer>
    </div>
  );
};

export default HomePage;
