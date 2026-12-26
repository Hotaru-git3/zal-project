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
