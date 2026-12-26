/**
 * Service TMDB pour GOMACASCADE
 * Gère la récupération des films et séries TV.
 * La clé API vient de la variable d'environnement VITE_TMDB_API_KEY.
 * Si la clé manque ou ne marche pas, on affiche le catalogue de secours.
 */
import { FALLBACK_MOVIES, FALLBACK_SERIES } from '@/data/catalog';

const TMDB_API_KEY = import.meta.env.VITE_TMDB_API_KEY as string | undefined;
const TMDB_BASE_URL = 'https://api.themoviedb.org/3';
const TMDB_IMAGE_BASE_URL = 'https://image.tmdb.org/t/p/w500';
const FALLBACK_POSTER =
  'https://images.unsplash.com/photo-1485846234645-a62644f84728?q=80&w=500&auto=format&fit=crop';

export interface TmdbMedia {
  id: number;
  title?: string;
  name?: string;
  poster_path: string | null;
  vote_average: number;
}

const fetchList = async (path: string, fallback: TmdbMedia[]): Promise<TmdbMedia[]> => {
  if (!TMDB_API_KEY) return fallback;
  try {
    const response = await fetch(
      `${TMDB_BASE_URL}${path}?api_key=${TMDB_API_KEY}&language=fr-FR`
    );
    if (!response.ok) {
      return fallback;
    }
    const data = await response.json();
    const results = Array.isArray(data.results) ? data.results : [];
    return results.length > 0 ? results : fallback;
  } catch (error) {
    console.error('Erreur TMDB:', error);
    return fallback;
  }
};

export const tmdbService = {
  /**
   * Récupère les films tendances
   */
  getTrendingMovies: async (): Promise<TmdbMedia[]> => {
    return fetchList('/trending/movie/week', FALLBACK_MOVIES);
  },

  /**
   * Récupère les séries TV tendances
   */
  getTrendingTV: async (): Promise<TmdbMedia[]> => {
    return fetchList('/trending/tv/week', FALLBACK_SERIES);
  },

  /**
   * Récupère les détails d'un film ou d'une série
   */
  getDetails: async (type: 'movie' | 'tv', id: number) => {
    if (!TMDB_API_KEY) return null;
    try {
      const response = await fetch(
        `${TMDB_BASE_URL}/${type}/${id}?api_key=${TMDB_API_KEY}&language=fr-FR&append_to_response=videos`
      );
      return await response.json();
    } catch (error) {
      console.error('Erreur TMDB Details:', error);
      return null;
    }
  },

  /**
   * Retourne l'URL complète d'une image
   */
  getImageUrl: (path: string | null) => {
    return path ? `${TMDB_IMAGE_BASE_URL}${path}` : FALLBACK_POSTER;
  },
};
