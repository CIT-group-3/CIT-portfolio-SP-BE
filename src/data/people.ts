
import { pool } from "../db.js";

export interface PersonRow {
  id: string;
  name: string;
  birth_year: number | null;
  death_year: number | null;
}

export interface KnownForTitle {
  id: string;
  title: string;
  media_type: string;
}

export interface CoPlayer {
  nconst: string;
  primaryname: string;
  frequency: number;
}

export interface PaginatedPeople {
  rows: PersonRow[];
  totalItems: number;
}

export interface PersonSearchResult {
  items: { person_id: string; name: string }[];
  totalItems: number;
}

// Find people with pagination.
export async function findPeople(
  page: number,
  pageSize: number,
): Promise<PaginatedPeople> {
  const offset = (page - 1) * pageSize;

  const [countResult, peopleResult] = await Promise.all([
    pool.query<{ total: string }>(
      `SELECT COUNT(*)::text AS total
       FROM person`,
    ),

    pool.query<PersonRow>(
      `SELECT id, name, birth_year, death_year
       FROM person
       ORDER BY name, id
       LIMIT $1 OFFSET $2`,
      [pageSize, offset],
    ),
  ]);

  return {
    rows: peopleResult.rows,
    totalItems: Number(countResult.rows[0]?.total ?? 0),
  };
}

// Find one person using their IMDb ID.
export async function findPersonById(
  id: string,
): Promise<PersonRow | undefined> {
  const result = await pool.query<PersonRow>(
    `SELECT id, name, birth_year, death_year
     FROM person
     WHERE id = $1`,
    [id],
  );

  return result.rows[0];
}

// Find the titles a person is known for.
export async function findPersonKnownFor(
  personId: string,
): Promise<KnownForTitle[]> {
  const result = await pool.query<KnownForTitle>(
    `SELECT m.id, m.title, m.media_type
     FROM person_known_for pkf
     JOIN media m ON m.id = pkf.media_id
     WHERE pkf.person_id = $1
     ORDER BY pkf.ordering`,
    [personId],
  );

  return result.rows;
}

// Search people using the existing SP1 database function.
// The function also records the search in the user's history.
export async function searchPeople(
  userId: number | null,
  search: string,
  page: number,
  pageSize: number,
): Promise<PersonSearchResult> {
  const offset = (page - 1) * pageSize;

  const result = await pool.query<{
    person_id: string | null;
    name: string | null;
    total_items: string;
  }>(
    `WITH matches AS MATERIALIZED (
       SELECT * FROM string_search_person($1, $2)
     )
     SELECT page.person_id, page.name, total.total_items
     FROM (
       SELECT COUNT(*) AS total_items
       FROM matches
     ) AS total
     LEFT JOIN (
       SELECT person_id, name
       FROM matches
       ORDER BY name, person_id
       LIMIT $3 OFFSET $4
     ) AS page ON TRUE
     ORDER BY page.name, page.person_id`,
    [userId, search, pageSize, offset],
  );

  const items: { person_id: string; name: string }[] = [];

  for (const row of result.rows) {
    if (row.person_id !== null && row.name !== null) {
      items.push({
        person_id: row.person_id,
        name: row.name,
      });
    }
  }

  return {
    items,
    totalItems: Number(result.rows[0]?.total_items ?? 0),
  };
}

// Find actors who appeared in movies with the given actor.
// Reuses the existing SP1 database function.
export async function findCoPlayers(
  actorName: string,
  page: number,
  pageSize: number,
): Promise<{ rows: CoPlayer[]; totalItems: number }> {
  const offset = (page - 1) * pageSize;

  const result = await pool.query<CoPlayer & { total_items: string }>(
    `SELECT nconst, primaryname, frequency::int AS frequency,
            COUNT(*) OVER()::text AS total_items
     FROM find_coplayers($1)
     ORDER BY frequency DESC, nconst
     LIMIT $2 OFFSET $3`,
    [actorName, pageSize, offset],
  );

  return {
    rows: result.rows,
    totalItems: Number(result.rows[0]?.total_items ?? 0),
  };
}
export interface PersonWord {
  word: string;
  frequency: number;
}

// Find the words most associated with a person's titles.
// Reuses the existing SP1 function; LIMIT NULL asks it for every word
// so the result can be paged here with a deterministic order.
export async function findPersonWords(
  personName: string,
  page: number,
  pageSize: number,
): Promise<{ rows: PersonWord[]; totalItems: number }> {
  const offset = (page - 1) * pageSize;

  const result = await pool.query<PersonWord & { total_items: string }>(
    `SELECT word, frequency,
            COUNT(*) OVER()::text AS total_items
     FROM person_words($1, NULL)
     ORDER BY frequency DESC, word
     LIMIT $2 OFFSET $3`,
    [personName, pageSize, offset],
  );

  return {
    rows: result.rows,
    totalItems: Number(result.rows[0]?.total_items ?? 0),
  };
}
