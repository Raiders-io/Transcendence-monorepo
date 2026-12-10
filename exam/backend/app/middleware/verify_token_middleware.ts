import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'
import verifyToken from '#services/verify_token_service'

declare module '@adonisjs/core/http' {
  interface HttpContext {
    userId: string
  }
}

export default class VerifyTokenMiddleware {
  async handle(ctx: HttpContext, next: NextFn) {
    const token = ctx.request.header('authorization')?.replace(/^Bearer\s+/i, '')

    if (!token) {
      return ctx.response.unauthorized({ message: 'Missing token' })
    }

    const userId = await verifyToken(token)
    if (!userId) {
      return ctx.response.unauthorized({ message: 'Invalid token' })
    }

    ctx.userId = userId
    return next()
  }
}
