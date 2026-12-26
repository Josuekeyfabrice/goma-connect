export interface XtreamConfig {
  url: string;
  username: string;
  password: string;
}

export interface XtreamLiveChannel {
  stream_id: number | string;
  name: string;
  stream_icon?: string;
  category_id?: string;
}

// Les identifiants IPTV viennent du fichier .env (jamais dans le code).
// VITE_IPTV_SERVERS contient la liste des serveurs (JSON encode en base64).
// Sinon on utilise VITE_IPTV_URL, VITE_IPTV_USERNAME et VITE_IPTV_PASSWORD.
const readServers = (): XtreamConfig[] => {
  const rawList = import.meta.env.VITE_IPTV_SERVERS as string | undefined;
  if (rawList) {
    try {
      const parsed = JSON.parse(atob(rawList));
      if (Array.isArray(parsed)) {
        return parsed.filter(
          (s): s is XtreamConfig =>
            !!s && typeof s.url === 'string' && typeof s.username === 'string' && typeof s.password === 'string'
        );
      }
    } catch (error) {
      console.warn('Liste des serveurs IPTV illisible', error);
    }
  }

  const IPTV_URL = import.meta.env.VITE_IPTV_URL as string | undefined;
  const IPTV_USERNAME = import.meta.env.VITE_IPTV_USERNAME as string | undefined;
  const IPTV_PASSWORD = import.meta.env.VITE_IPTV_PASSWORD as string | undefined;
  return IPTV_URL && IPTV_USERNAME && IPTV_PASSWORD
    ? [{ url: IPTV_URL, username: IPTV_USERNAME, password: IPTV_PASSWORD }]
    : [];
};

export const IPTV_SERVERS: XtreamConfig[] = readServers();

export const iptvService = {
  // Obtenir l'URL de streaming pour une chaîne Xtream Codes
  getStreamUrl: (config: XtreamConfig, streamId: string, extension: string = 'm3u8') => {
    return `${config.url}/live/${config.username}/${config.password}/${streamId}.${extension}`;
  },

  // Liste des chaînes en direct du serveur Xtream (délai max 8 secondes)
  fetchLiveChannels: async (config: XtreamConfig, limit: number = 120): Promise<XtreamLiveChannel[]> => {
    const url =
      `${config.url}/player_api.php?username=${encodeURIComponent(config.username)}` +
      `&password=${encodeURIComponent(config.password)}&action=get_live_streams`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    try {
      const response = await fetch(url, { signal: controller.signal });
      if (!response.ok) {
        throw new Error(`Serveur IPTV indisponible (${response.status})`);
      }
      const data = await response.json();
      if (!Array.isArray(data) || data.length === 0) {
        throw new Error('Aucune chaîne disponible');
      }
      return data.slice(0, limit) as XtreamLiveChannel[];
    } finally {
      clearTimeout(timer);
    }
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
