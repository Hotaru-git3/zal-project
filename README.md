# ZidaneAnimeList

Situs daftar anime pribadi, live di [anime.iamdane.me](https://anime.iamdane.me).
Data dari [Tenrai API](https://api.tenrai.org/documentation) (skema kompatibel Jikan v4),
diakses lewat antrean di `src/api/animeApi.js` yang menjaga laju request di bawah
limit publik Tenrai (4 request/detik, 120/menit per IP).

## Jalan lokal

```bash
npm install
npm run dev
```

## Build

```bash
npm run build
npm run lint
```
