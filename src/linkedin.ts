const LINKEDIN_API = "https://api.linkedin.com"
const LINKEDIN_VERSION = process.env.LINKEDIN_API_VERSION ?? "202411"

export type LinkedInConfig = {
  accessToken: string
  personUrn?: string
}

export class LinkedInError extends Error {
  status: number
  body: string

  constructor(message: string, status: number, body: string) {
    super(message)
    this.name = "LinkedInError"
    this.status = status
    this.body = body
  }
}

function requireToken(): string {
  const token = process.env.LINKEDIN_ACCESS_TOKEN?.trim()
  if (!token) {
    throw new Error(
      "LINKEDIN_ACCESS_TOKEN não configurado. Crie um app em https://www.linkedin.com/developers/apps, autorize com os escopos openid/profile/email/w_member_social e exporte o access token."
    )
  }
  return token
}

async function linkedInFetch(
  path: string,
  init: RequestInit = {},
  options?: { rest?: boolean }
): Promise<Response> {
  const token = requireToken()
  const headers = new Headers(init.headers)
  headers.set("Authorization", `Bearer ${token}`)
  headers.set("Content-Type", "application/json")

  if (options?.rest) {
    headers.set("LinkedIn-Version", LINKEDIN_VERSION)
    headers.set("X-Restli-Protocol-Version", "2.0.0")
  }

  const url = path.startsWith("http") ? path : `${LINKEDIN_API}${path}`
  const response = await fetch(url, { ...init, headers })

  if (!response.ok) {
    const body = await response.text()
    throw new LinkedInError(
      `LinkedIn API ${response.status}: ${body.slice(0, 400)}`,
      response.status,
      body
    )
  }

  return response
}

export async function getUserInfo() {
  const response = await linkedInFetch("/v2/userinfo")
  return response.json() as Promise<{
    sub: string
    name?: string
    given_name?: string
    family_name?: string
    picture?: string
    email?: string
    email_verified?: boolean
    locale?: string
  }>
}

export async function getMe() {
  const response = await linkedInFetch(
    "/v2/me?projection=(id,localizedFirstName,localizedLastName,vanityName,headline,profilePicture(displayImage~:playableStreams))"
  )
  return response.json() as Promise<{
    id: string
    localizedFirstName?: string
    localizedLastName?: string
    vanityName?: string
    headline?: string
    profilePicture?: unknown
  }>
}

export async function resolveAuthorUrn(): Promise<string> {
  if (process.env.LINKEDIN_PERSON_URN?.trim()) {
    return process.env.LINKEDIN_PERSON_URN.trim()
  }

  try {
    const me = await getMe()
    return `urn:li:person:${me.id}`
  } catch {
    const info = await getUserInfo()
    return `urn:li:person:${info.sub}`
  }
}

export async function createTextPost(input: {
  text: string
  visibility?: "PUBLIC" | "CONNECTIONS"
}) {
  const author = await resolveAuthorUrn()
  const visibility = input.visibility ?? "PUBLIC"

  const payload = {
    author,
    commentary: input.text,
    visibility,
    distribution: {
      feedDistribution: "MAIN_FEED",
      targetEntities: [],
      thirdPartyDistributionChannels: [],
    },
    lifecycleState: "PUBLISHED",
    isReshareDisabledByAuthor: false,
  }

  const response = await linkedInFetch("/rest/posts", {
    method: "POST",
    body: JSON.stringify(payload),
  }, { rest: true })

  const postId =
    response.headers.get("x-restli-id") ??
    response.headers.get("x-linkedin-id") ??
    null

  let body: unknown = null
  const text = await response.text()
  if (text) {
    try {
      body = JSON.parse(text)
    } catch {
      body = text
    }
  }

  return {
    author,
    visibility,
    postId,
    body,
  }
}

export function connectionStatus() {
  const hasToken = Boolean(process.env.LINKEDIN_ACCESS_TOKEN?.trim())
  return {
    configured: hasToken,
    hasPersonUrn: Boolean(process.env.LINKEDIN_PERSON_URN?.trim()),
    apiVersion: LINKEDIN_VERSION,
    requiredScopes: [
      "openid",
      "profile",
      "email",
      "w_member_social",
    ],
    setup: {
      apps: "https://www.linkedin.com/developers/apps",
      docs: "https://learn.microsoft.com/en-us/linkedin/consumer/integrations/self-serve/sign-in-with-linkedin-v2",
      env: [
        "LINKEDIN_ACCESS_TOKEN",
        "LINKEDIN_PERSON_URN (opcional)",
        "LINKEDIN_API_VERSION (opcional, default 202411)",
      ],
    },
  }
}
