import vine from '@vinejs/vine'
import { username, name, bio, avatar, background } from '#validators/shared_fields'
import { DEFAULT_PAGINATION, SortOrder, SortType } from '#constants/global_constants'
import { isUsernameAvailable } from '#services/utils_service'

export const createUserValidator = vine.create({
  username: username().unique(isUsernameAvailable),
  firstname: name(),
  lastname: name(),
  bio: bio().optional(),
  avatar: avatar().optional(),
  background: background().optional(),
})

export const updateUserValidator = vine.withMetaData<{ userId: string }>().create({
  username: username().unique(isUsernameAvailable).optional(),
  firstname: name().optional().nullable(),
  lastname: name().optional().nullable(),
  bio: bio().optional().nullable(),
  avatar: avatar().optional(),
  background: background().optional(),
})

export const searchUsersValidator = vine.create({
  query: vine.string().trim().alphaNumeric({ allowUnderscores: true }).toLowerCase().optional(),
  page: vine.number().min(1).optional(),
  limit: vine.number().min(1).max(DEFAULT_PAGINATION.MAX_LIMIT).optional(),
  sortBy: vine.enum(SortType).optional(),
  direction: vine.enum(SortOrder).optional(),
})

export const checkUsernameValidator = vine.create({
  username: username().unique(isUsernameAvailable),
})
