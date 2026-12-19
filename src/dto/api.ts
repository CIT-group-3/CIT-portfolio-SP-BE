// Shared API contract between the backend (SP-BE) and the frontend (SP-FE).
// The routes use these types for every JSON response, and the frontend
// keeps an unchanged copy of this file in src/types/api.ts.
// Keep it types only and without imports so it compiles in both projects.

// ---------- Common ----------

export interface Pagination {
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  previous: string | null;
  next: string | null;
}

// Every paged list response.
export interface Page<Item> {
  items: Item[];
  pagination: Pagination;
}

export interface ValidationIssue {
  field: string;
  message: string;
}

// Body of every error response.
export interface ErrorResponse {
  error: {
    status: number;
    code: string;
    message: string;
    details?: ValidationIssue[];
  };
}

export interface ApiInfoDto {
  message: string;
  documentation: string;
}

// ---------- Titles ----------

export interface TitleDto {
  uri: string;
  type: string;
  title: string;
  releaseYear: number | null;
  endYear: number | null;
  runtime: number | null;
  plot: string | null;
  poster: string | null;
}

// One platform's rating of a title, e.g. IMDb or this application's users.
export interface TitleRatingDto {
  platform: string;
  average: number;
  votes: number;
  scale: number | null;
}

// /titles/:id
export interface TitleDetailsDto extends TitleDto {
  genres: string[];
  ratings: TitleRatingDto[];
}

// Short form of a title for lists, e.g. /titles/search and
// /titles/structured-search. `rating` is the IMDb average.
export interface TitleSummaryDto {
  uri: string;
  title: string;
  releaseYear: number | null;
  poster: string | null;
  rating: number | null;
}

// Item in /titles/:id/episodes.
export interface EpisodeDto extends TitleSummaryDto {
  season: number | null;
  episode: number | null;
}

export interface PopularActorDto {
  uri: string;
  name: string;
  rating: number;
  numberOfVotes: number;
}

export interface SimilarTitleDto {
  uri: string;
  title: string;
  similarity: number;
}

// ---------- People ----------

// Item in /people.
export interface PersonDto {
  uri: string;
  name: string;
  birthYear: number | null;
  deathYear: number | null;
}

export interface KnownForTitleDto {
  uri: string;
  title: string;
  type: string;
}

// /people/:id
export interface PersonDetailsDto extends PersonDto {
  knownFor: KnownForTitleDto[];
}

// Item in /people/search.
export interface PersonSearchResultDto {
  uri: string;
  name: string;
}

export interface CoPlayerDto {
  uri: string;
  name: string;
  frequency: number;
}

export interface PersonWordDto {
  word: string;
  frequency: number;
}

// ---------- Users and authentication ----------

export interface UserDto {
  uri: string;
  username: string;
}

export interface RegistrationRequest {
  username: string;
  password: string;
}

export type LoginRequest = RegistrationRequest;

export interface UsernameUpdateRequest {
  username: string;
}

export interface PasswordChangeRequest {
  currentPassword: string;
  newPassword: string;
}

export interface LogoutResponse {
  message: string;
}

// ---------- Bookmarks ----------

export interface TitleBookmarkDto {
  uri: string;
  title: {
    uri: string;
    name: string;
    type: string;
  };
  bookmarkedAt: string;
}

export interface PersonBookmarkDto {
  uri: string;
  person: {
    uri: string;
    name: string;
  };
  bookmarkedAt: string;
}

export interface TitleBookmarkRequest {
  mediaId: string;
}

export interface PersonBookmarkRequest {
  personId: string;
}

export interface TitleBookmarkCreatedDto {
  uri: string;
  title: { uri: string };
}

export interface PersonBookmarkCreatedDto {
  uri: string;
  person: { uri: string };
}

// ---------- Ratings ----------

export interface RatingDto {
  uri: string;
  title: {
    uri: string;
    name: string;
    type: string;
  };
  rating: number;
  review: string | null;
  ratedAt: string;
}

export interface RatingRequest {
  mediaId: string;
  rating: number;
}

export interface RatingUpdateRequest {
  rating: number;
}

export interface RatingCreatedDto {
  uri: string;
  title: { uri: string };
  rating: number;
  averageRating: number | null;
}

// ---------- Search history ----------

export interface SearchHistoryEntryDto {
  uri: string;
  query: string | null;
  searchedAt: string | null;
}
