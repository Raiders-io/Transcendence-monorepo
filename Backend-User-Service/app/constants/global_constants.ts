export enum SortType {
  TITLE = 'title',
  CREATION_DATE = 'created_at',
  LAST_UPDATED = 'updated_at',
}

export enum SortOrder {
  ASC = 'asc',
  DESC = 'desc',
}

export const DEFAULT_PAGINATION = {
  DEFAULT_PAGE: 1,
  DEFAULT_LIMIT: 20,
  MAX_LIMIT: 50,
} as const
