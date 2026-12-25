import { supabase } from '@/integrations/supabase/client';

export interface XtreamConfig {
  url: string;
  username: string;
  password: string;
}

// Les identifiants IPTV viennent du fichier .env (jamais dans le code).
// Exemple: VITE_IPTV_URL, VITE_IPTV_USERNAME, VITE_IPTV_PASSWORD
const IPTV_URL = import.meta.env.VITE_IPTV_URL as string | undefined;
const IPTV_USERNAME = import.meta.env.VITE_IPTV_USERNAME as string | undefined;
const IPTV_PASSWORD = import.meta.env.VITE_IPTV_PASSWORD as string | undefined;

export const IPTV_SERVERS: XtreamConfig[] =
  IPTV_URL && IPTV_USERNAME && IPTV_PASSWORD
    ? [{ url: IPTV_URL, username: IPTV_USERNAME, password: IPTV_PASSWORD }]
    : [];

export const iptvService = {
  // Obtenir l'URL de streaming pour une chaîne Xtream Codes
  getStreamUrl: (config: XtreamConfig, streamId: string, extension: string = 'm3u8') => {
    return `${config.url}/live/${config.username}/${config.password}/${streamId}.${extension}`;
  },

  // Source principale: autoembed (très fiable et mise à jour)
  getVidFastMovieUrl: (tmdbId: string | number) => {
    return `https://player.autoembed.cc/embed/movie/${tmdbId}`;
  },

  getVidFastTVUrl: (tmdbId: string | number, season: number, episode: number) => {
    return `https://player.autoembed.cc/embed/tv/${tmdbId}/${season}/${episode}`;
  },

  // Alternative 1: multiembed
  getMultiEmbedMovieUrl: (tmdbId: string | number) => {
    return `https://multiembed.mov/?video_id=${tmdbId}&tmdb=1`;
  },

  getMultiEmbedTVUrl: (tmdbId: string | number, season: number, episode: number) => {
    return `https://multiembed.mov/?video_id=${tmdbId}&tmdb=1&s=${season}&e=${episode}`;
  },

  // Alternative 2: embed.su
  getEmbedSuMovieUrl: (tmdbId: string | number) => {
    return `https://embed.su/embed/movie/${tmdbId}`;
  },

  getEmbedSuTVUrl: (tmdbId: string | number, season: number, episode: number) => {
    return `https://embed.su/embed/tv/${tmdbId}/${season}/${episode}`;
  },

  // Alternative 3: vidsrc.cc
  getVidSrcCCMovieUrl: (tmdbId: string | number) => {
    return `https://vidsrc.cc/v2/embed/movie/${tmdbId}`;
  },

  getVidSrcCCTVUrl: (tmdbId: string | number, season: number, episode: number) => {
    return `https://vidsrc.cc/v2/embed/tv/${tmdbId}/${season}/${episode}`;
  }
};
