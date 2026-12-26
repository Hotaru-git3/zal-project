// src/App.jsx
import { useCallback, useEffect, useRef, useState } from 'react';
import HomePage from './pages/Homepage.jsx';
import AnimeDetailPage from './pages/AnimeDetail.jsx';

// Clean routing (history API, SPA fallback serves index.html):
//   /              home
//   /?q=clannad    home with an active search
//   /anime/2167    anime detail
// Old hash links (#/anime/2167, #/?q=...) are rewritten to the clean path.
// Section navigation scrolls without touching the route, so the URL always
// reflects what is actually on screen.
const parseRoute = () => {
  const detail = window.location.pathname.match(/^\/anime\/(\d+)\/?$/);
  if (detail) return { page: 'detail', animeId: Number(detail[1]) };
  if (window.location.pathname !== '/') return { page: 'notfound' };
  const query = new URLSearchParams(window.location.search).get('q') || '';
  return { page: 'home', query };
};

const rewriteLegacyHash = () => {
  const hash = window.location.hash.replace(/^#/, '');
  if (hash.startsWith('/')) {
    window.history.replaceState(null, '', hash);
  }
};

function App() {
  const [route, setRoute] = useState(() => {
    rewriteLegacyHash();
    return parseRoute();
  });
  const homeScrollRef = useRef(0);

  useEffect(() => {
    const onPopState = () => setRoute(parseRoute());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    if (route.page === 'notfound') {
      document.title = 'Tidak ditemukan - ZidaneAnimeList';
    }
    if (route.page === 'home') {
      document.title = route.query
        ? `"${route.query}" - ZidaneAnimeList`
        : 'ZidaneAnimeList';
      if (homeScrollRef.current > 0) {
        window.scrollTo(0, homeScrollRef.current);
      }
    }
  }, [route]);

  const navigate = useCallback((path) => {
    window.history.pushState(null, '', path);
    setRoute(parseRoute());
  }, []);

  const handleCardClick = useCallback((animeId) => {
    if (parseRoute().page === 'home') {
      homeScrollRef.current = window.scrollY;
    }
    navigate(`/anime/${animeId}`);
  }, [navigate]);

  const handleBackClick = useCallback(() => {
    if (window.history.length > 1) {
      window.history.back();
    } else {
      navigate('/');
    }
  }, [navigate]);

  const handleSearchQueryChange = useCallback((query) => {
    document.title = query.trim() ? `"${query.trim()}" - ZidaneAnimeList` : 'ZidaneAnimeList';
    const target = query.trim() ? `/?q=${encodeURIComponent(query.trim())}` : '/';
    if (`${window.location.pathname}${window.location.search}` !== target) {
      window.history.replaceState(null, '', target);
    }
  }, []);

  if (route.page === 'notfound') {
    return (
      <div className="flex min-h-screen flex-col bg-paper font-sans text-ink">
        <header className="border-b border-line bg-paper">
          <div className="mx-auto flex h-14 w-full max-w-6xl items-center px-4 sm:px-6">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="rounded text-lg font-extrabold tracking-tight text-ink transition-colors hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              Zidane<span className="text-accent">Anime</span>List
            </button>
          </div>
        </header>
        <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col items-center justify-center px-4 py-16 text-center sm:px-6">
          <p className="text-5xl font-extrabold tracking-tight text-accent">404</p>
          <h1 className="mt-3 text-xl font-extrabold tracking-tight">
            Halaman tidak ditemukan
          </h1>
          <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted">
            Alamat yang lo buka tidak ada di sini. Mungkin salah ketik, atau
            animenya memang belum masuk daftar.
          </p>
          <button
            type="button"
            onClick={() => navigate('/')}
            className="mt-6 rounded-lg bg-accent px-4 py-2 text-sm font-bold text-white transition-colors hover:bg-accent-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            Balik ke beranda
          </button>
        </main>
      </div>
    );
  }

  return route.page === 'detail' ? (
    <AnimeDetailPage
      animeId={route.animeId}
      onBackClick={handleBackClick}
      onSelectAnime={handleCardClick}
    />
  ) : (
    <HomePage
      onCardClick={handleCardClick}
      initialQuery={route.query}
      onSearchQueryChange={handleSearchQueryChange}
    />
  );
}

export default App;
