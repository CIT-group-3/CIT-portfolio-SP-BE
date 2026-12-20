
import { pool } from "../db.js";

export interface MediaRow {
  id: string;
  media_type: string;
  title: string;
  is_adult: boolean;
  release_year: number | null;
  end_year: number | null;
  runtime: number | null;
  plot: string | null;
  poster: string | null;
}

export interface SimilarMovie {
  media_id: string;
  title: string;
  similarity: number;
}

export interface PopularActor {
  person_id: string;
  name: string;
  rating: number;
  number_of_votes: number;
}

export interface PaginatedTitles {
  rows: MediaRow[];
  totalItems: number;
}

const IMDB_PLATFORM_ID = 2;

export interface TitleSummaryRow {
  media_id: string;
  title: string;
  release_year: number | null;
  poster: string | null;
  rating: number | null;
}

export interface TitleSearchResult {
  items: TitleSummaryRow[];
  totalItems: number;
}

export async function findMediaById(id: string): Promise<MediaRow | undefined> {
  const result = await pool.query<MediaRow>(
    `SELECT id, media_type, title, is_adult, release_year, end_year, runtime, plot, poster
     FROM media WHERE id = $1`,
    [id],
  );
  return result.rows[0];
}

export interface TitleRatingRow {
  platform: string;
  avg_rating: number;
  num_votes: number;
  scale: number | null;
}

// The title's average rating on each platform that has rated it.
// Rows with a null average (left by the user_rating trigger when all
// ratings are deleted) are skipped.
export async function findTitleRatings(
  mediaId: string,
): Promise<TitleRatingRow[]> {
  const result = await pool.query<TitleRatingRow>(
    `SELECT rp.title AS platform, mr.avg_rating, mr.num_votes, rp.scale
     FROM media_rating mr
     JOIN rating_platform rp ON rp.id = mr.rating_platform_id
     WHERE mr.media_id = $1 AND mr.avg_rating IS NOT NULL
     ORDER BY rp.id`,
    [mediaId],
  );

  return result.rows;
}

export async function findTitleGenres(mediaId: string): Promise<string[]> {
  const result = await pool.query<{ title: string }>(
    `SELECT g.title
     FROM media_genre mg
     JOIN genre g ON g.id = mg.genre_id
     WHERE mg.media_id = $1
     ORDER BY g.title`,
    [mediaId],
  );

  return result.rows.map((row) => row.title);
}

export interface EpisodeRow extends TitleSummaryRow {
  season: number | null;
  episode: number | null;
}

// The episodes of a series, in season and episode order.
export async function findTitleEpisodes(
  seriesId: string,
  page: number,
  pageSize: number,
): Promise<{ rows: EpisodeRow[]; totalItems: number }> {
  const offset = (page - 1) * pageSize;

  const [countResult, episodesResult] = await Promise.all([
    pool.query<{ total: string }>(
      `SELECT COUNT(*)::text AS total
       FROM episode
       WHERE series_id = $1`,
      [seriesId],
    ),

    pool.query<EpisodeRow>(
      `SELECT e.media_id, m.title, m.release_year, m.poster,
              r.avg_rating AS rating, e.season, e.episode
       FROM episode e
       JOIN media m ON m.id = e.media_id
       LEFT JOIN media_rating r
         ON r.media_id = e.media_id AND r.rating_platform_id = $2
       WHERE e.series_id = $1
       ORDER BY e.season NULLS LAST, e.episode NULLS LAST, e.media_id
       LIMIT $3 OFFSET $4`,
      [seriesId, IMDB_PLATFORM_ID, pageSize, offset],
    ),
  ]);

  return {
    rows: episodesResult.rows,
    totalItems: Number(countResult.rows[0]?.total ?? 0),
  };
}

export async function findTitles(
  page: number,
  pageSize: number,
): Promise<PaginatedTitles> {
  const offset = (page - 1) * pageSize;

  const [countResult, titlesResult] = await Promise.all([
    pool.query<{ total: string }>(
      `SELECT COUNT(*)::text AS total
       FROM media`,
    ),

    pool.query<MediaRow>(
      `SELECT id, media_type, title, is_adult, release_year,
              end_year, runtime, plot, poster
       FROM media
       ORDER BY id
       LIMIT $1 OFFSET $2`,
      [pageSize, offset],
    ),
  ]);

  return {
    rows: titlesResult.rows,
    totalItems: Number(countResult.rows[0]?.total ?? 0),
  };
}

// Find movies for the Home Page discovery sections.
// Top rated movies require at least 1,000 IMDb votes.
// Fan favourites are ordered by the number of IMDb votes.
async function findRankedMovies(
  page: number,
  pageSize: number,
  minVotes: number,
  sortBy: "rating" | "votes",
): Promise<TitleSearchResult> {
  const offset = (page - 1) * pageSize;

  const orderBy =
    sortBy === "rating"
      ? "r.avg_rating DESC, r.num_votes DESC"
      : "r.num_votes DESC, r.avg_rating DESC";

  const [countResult, moviesResult] = await Promise.all([
    pool.query<{ total: string }>(
      `SELECT COUNT(*)::text AS total
       FROM media m
       JOIN media_rating r
         ON r.media_id = m.id
        AND r.rating_platform_id = $1
       WHERE m.media_type = 'movie'
         AND m.is_adult = FALSE
         AND r.avg_rating IS NOT NULL
         AND r.num_votes >= $2`,
      [IMDB_PLATFORM_ID, minVotes],
    ),

    pool.query<TitleSummaryRow>(
      `SELECT m.id AS media_id,
              m.title,
              m.release_year,
              m.poster,
              r.avg_rating AS rating
       FROM media m
       JOIN media_rating r
         ON r.media_id = m.id
        AND r.rating_platform_id = $1
       WHERE m.media_type = 'movie'
         AND m.is_adult = FALSE
         AND r.avg_rating IS NOT NULL
         AND r.num_votes >= $2
       ORDER BY ${orderBy}, m.title, m.id
       LIMIT $3 OFFSET $4`,
      [IMDB_PLATFORM_ID, minVotes, pageSize, offset],
    ),
  ]);

  return {
    items: moviesResult.rows,
    totalItems: Number(countResult.rows[0]?.total ?? 0),
  };
}

export function findTopRatedMovies(
  page: number,
  pageSize: number,
): Promise<TitleSearchResult> {
  return findRankedMovies(page, pageSize, 25000, "rating");
}

export function findFanFavoriteMovies(
  page: number,
  pageSize: number,
): Promise<TitleSearchResult> {
  return findRankedMovies(page, pageSize, 1, "votes");
}

// Search titles and plots using the existing SP1 database function.
// The function also records the search for the authenticated user.
export async function searchTitles(
  userId: number | null,
  search: string,
  page: number,
  pageSize: number,
): Promise<TitleSearchResult> {
  const offset = (page - 1) * pageSize;

  const result = await pool.query<{
    media_id: string | null;
    title: string | null;
    release_year: number | null;
    poster: string | null;
    rating: number | null;
    total_items: string;
  }>(
    `WITH matches AS MATERIALIZED (
       SELECT * FROM string_search($1, $2)
     )
     SELECT page.media_id, page.title, m.release_year, m.poster,
            r.avg_rating AS rating, total.total_items
     FROM (
       SELECT COUNT(*) AS total_items
       FROM matches
     ) AS total
     LEFT JOIN (
       SELECT media_id, title
       FROM matches
       ORDER BY title, media_id
       LIMIT $3 OFFSET $4
     ) AS page ON TRUE
     LEFT JOIN media m ON m.id = page.media_id
     LEFT JOIN media_rating r
       ON r.media_id = page.media_id AND r.rating_platform_id = $5
     ORDER BY page.title, page.media_id`,
    [userId, search, pageSize, offset, IMDB_PLATFORM_ID],
  );

  const items: TitleSummaryRow[] = [];

  for (const row of result.rows) {
    if (row.media_id !== null && row.title !== null) {
      items.push({
        media_id: row.media_id,
        title: row.title,
        release_year: row.release_year,
        poster: row.poster,
        rating: row.rating,
      });
    }
  }

  return {
    items,
    totalItems: Number(result.rows[0]?.total_items ?? 0),
  };
}

export async function searchStructuredTitles(
  userId: number,
  title: string | null,
  plot: string | null,
  characters: string | null,
  personNames: string | null,
  page: number,
  pageSize: number,
): Promise<TitleSearchResult> {
  const offset = (page - 1) * pageSize;

  const result = await pool.query<{
    movie_id: string | null;
    movie_title: string | null;
    release_year: number | null;
    poster: string | null;
    rating: number | null;
    total_items: string;
  }>(
    `WITH matches AS MATERIALIZED (
       SELECT *
       FROM structured_string_search($1, $2, $3, $4, $5)
     )
     SELECT page.movie_id, page.movie_title, m.release_year, m.poster,
            r.avg_rating AS rating, total.total_items
     FROM (
       SELECT COUNT(*) AS total_items
       FROM matches
     ) AS total
     LEFT JOIN (
       SELECT movie_id, movie_title
       FROM matches
       ORDER BY movie_title, movie_id
       LIMIT $6 OFFSET $7
     ) AS page ON TRUE
     LEFT JOIN media m ON m.id = page.movie_id
     LEFT JOIN media_rating r
       ON r.media_id = page.movie_id AND r.rating_platform_id = $8
     ORDER BY page.movie_title, page.movie_id`,
    [
      userId,
      title,
      plot,
      characters,
      personNames,
      pageSize,
      offset,
      IMDB_PLATFORM_ID,
    ],
  );

  const items: TitleSummaryRow[] = [];

  for (const row of result.rows) {
    if (row.movie_id !== null && row.movie_title !== null) {
      items.push({
        media_id: row.movie_id,
        title: row.movie_title,
        release_year: row.release_year,
        poster: row.poster,
        rating: row.rating,
      });
    }
  }

  return {
    items,
    totalItems: Number(result.rows[0]?.total_items ?? 0),
  };
}

// Find popular actors associated with a title.
// Reuses the existing SP1 database function.
export async function findPopularActors(
  title: string,
  page: number,
  pageSize: number,
): Promise<{ items: PopularActor[]; totalItems: number }> {
  const offset = (page - 1) * pageSize;

  const result = await pool.query<{
    person_id: string | null;
    name: string | null;
    rating: number | null;
    number_of_votes: number | null;
    total_items: string;
  }>(
    `WITH matches AS MATERIALIZED (
       SELECT *
       FROM media_popular_actors($1)
     )
     SELECT page.person_id, page.name, page.rating,
            page.number_of_votes, total.total_items
     FROM (
       SELECT COUNT(*) AS total_items
       FROM matches
     ) AS total
     LEFT JOIN (
       SELECT person_id, name, rating, number_of_votes
       FROM matches
       ORDER BY rating DESC, name
       LIMIT $2 OFFSET $3
     ) AS page ON TRUE
     ORDER BY page.rating DESC, page.name`,
    [title, pageSize, offset],
  );

  const items: PopularActor[] = [];

  for (const row of result.rows) {
    if (
      row.person_id !== null &&
      row.name !== null &&
      row.rating !== null &&
      row.number_of_votes !== null
    ) {
      items.push({
        person_id: row.person_id,
        name: row.name,
        rating: Number(row.rating),
        number_of_votes: row.number_of_votes,
      });
    }
  }

  return {
    items,
    totalItems: Number(result.rows[0]?.total_items ?? 0),
  };
}

// Find movies similar to a given movie.
// Reuses the existing SP1 database function.
export async function findSimilarMovies(
  title: string,
  page: number,
  pageSize: number,
): Promise<{ rows: SimilarMovie[]; totalItems: number }> {
  const offset = (page - 1) * pageSize;

  const result = await pool.query<SimilarMovie & { total_items: string }>(
    `SELECT media_id, title, similarity::float8 AS similarity,
            COUNT(*) OVER()::text AS total_items
     FROM find_similar_movies($1)
     ORDER BY similarity DESC, media_id
     LIMIT $2 OFFSET $3`,
    [title, pageSize, offset],
  );

  return {
    rows: result.rows,
    totalItems: Number(result.rows[0]?.total_items ?? 0),
  };
}
