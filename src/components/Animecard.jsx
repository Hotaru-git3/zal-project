// src/components/Animecard.jsx

const PLACEHOLDER = 'https://placehold.co/225x318/f5f5f4/78716c?text=No+Image';

const posterOf = (anime) =>
  anime?.images?.webp?.large_image_url || anime?.images?.jpg?.large_image_url || PLACEHOLDER;

const onImgError = (e) => {
  e.target.onerror = null;
  e.target.src = PLACEHOLDER;
};

const Score = ({ score }) => (
  <span className="inline-flex items-center gap-1 font-semibold text-gold tabular-nums">
    <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
      <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8-2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588 1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
    </svg>
    {score ? score.toFixed(2) : 'N/A'}
  </span>
);

const Animecard = ({ anime, onCardClick, className = '' }) => (
  <button
    type="button"
    onClick={() => onCardClick(anime.mal_id)}
    className={`group min-w-0 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-lg ${className}`}
  >
    <span className="block overflow-hidden rounded-lg border border-line bg-surface transition-colors group-hover:border-accent/60">
      <img
        loading="lazy"
        decoding="async"
        src={posterOf(anime)}
        alt=""
        onError={onImgError}
        className="w-full aspect-[2/3] object-cover transition-transform duration-300 group-hover:scale-[1.03]"
      />
    </span>
    <span className="mt-2 line-clamp-2 min-h-10 text-sm font-semibold leading-snug text-ink group-hover:text-accent transition-colors">
      {anime.title}
    </span>
    <span className="mt-1 flex items-center justify-between gap-2 text-xs text-muted">
      <span className="truncate">{anime.type || 'Anime'}{anime.year && <span className="hidden min-[420px]:inline"> · {anime.year}</span>}</span>
      <span className="shrink-0"><Score score={anime.score} /></span>
    </span>
  </button>
);

export const AnimeRow = ({ anime, onCardClick, rank }) => (
  <button
    type="button"
    onClick={() => onCardClick(anime.mal_id)}
    className="group flex w-full items-center gap-4 rounded-lg border border-line bg-surface p-3 text-left transition-colors hover:border-accent/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
  >
    {rank != null && (
      <span className="w-8 shrink-0 text-center text-2xl font-extrabold tabular-nums text-faint group-hover:text-accent transition-colors">
        {rank}
      </span>
    )}
    <img
      loading="lazy"
      decoding="async"
      src={posterOf(anime)}
      alt=""
      onError={onImgError}
      className="h-20 w-14 shrink-0 rounded-md border border-line object-cover"
    />
    <span className="min-w-0 flex-1">
      <span className="block truncate text-sm font-semibold text-ink group-hover:text-accent transition-colors">
        {anime.title}
      </span>
      <span className="mt-1 block text-xs text-muted">
        {anime.type || 'Anime'}
        {anime.aired?.string ? ` · ${anime.aired.string}` : anime.year ? ` · ${anime.year}` : ''}
      </span>
      {anime.genres?.length > 0 && (
        <span className="mt-1 block truncate text-xs text-faint">
          {anime.genres.map((genre) => genre.name).join(', ')}
        </span>
      )}
    </span>
    <span className="shrink-0 text-sm">
      <Score score={anime.score} />
    </span>
  </button>
);

export default Animecard;
