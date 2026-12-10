import env from '#start/env'

type VerifyTokenResponse = {
  data?: {
    userId?: string | number
  }
}

export default async function verifyToken(token: string): Promise<string | null> {
  const authServiceUrl = env.get('AUTH_SERVICE_URL').replace(/\/+$/, '')

  try {
    const response = await fetch(`${authServiceUrl}/api/v1/auth/verify`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    })

    if (!response.ok) {
      return null
    }

    const body = (await response.json()) as VerifyTokenResponse
    const userId = body.data?.userId

    return userId === undefined || userId === null ? null : String(userId)
  } catch {
    return null
  }
}
