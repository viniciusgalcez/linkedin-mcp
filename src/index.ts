#!/usr/bin/env node
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js"
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js"
import { z } from "zod"
import {
  connectionStatus,
  createTextPost,
  getMe,
  getUserInfo,
  LinkedInError,
} from "./linkedin.js"

function asText(data: unknown) {
  return {
    content: [
      {
        type: "text" as const,
        text: typeof data === "string" ? data : JSON.stringify(data, null, 2),
      },
    ],
  }
}

function asError(error: unknown) {
  if (error instanceof LinkedInError) {
    return {
      isError: true,
      content: [
        {
          type: "text" as const,
          text: JSON.stringify(
            {
              error: error.message,
              status: error.status,
              body: error.body,
            },
            null,
            2
          ),
        },
      ],
    }
  }

  const message = error instanceof Error ? error.message : String(error)
  return {
    isError: true,
    content: [{ type: "text" as const, text: message }],
  }
}

const server = new McpServer({
  name: "linkedin-mcp",
  version: "0.1.0",
})

server.tool(
  "linkedin_connection_status",
  "Verifica se o MCP está configurado com token LinkedIn e lista escopos necessários.",
  async () => asText(connectionStatus())
)

server.tool(
  "linkedin_get_profile",
  "Busca o perfil LinkedIn do membro autenticado (nome, headline, vanity name).",
  async () => {
    try {
      const [me, userinfo] = await Promise.allSettled([getMe(), getUserInfo()])
      return asText({
        me: me.status === "fulfilled" ? me.value : { error: String(me.reason) },
        userinfo:
          userinfo.status === "fulfilled"
            ? userinfo.value
            : { error: String(userinfo.reason) },
      })
    } catch (error) {
      return asError(error)
    }
  }
)

server.tool(
  "linkedin_get_userinfo",
  "Retorna o userinfo OpenID Connect do LinkedIn (sub, name, email, picture).",
  async () => {
    try {
      return asText(await getUserInfo())
    } catch (error) {
      return asError(error)
    }
  }
)

server.tool(
  "linkedin_create_text_post",
  "Publica um post de texto no feed do membro autenticado. Requer escopo w_member_social.",
  {
    text: z
      .string()
      .min(1)
      .max(3000)
      .describe("Conteúdo do post (texto puro)"),
    visibility: z
      .enum(["PUBLIC", "CONNECTIONS"])
      .optional()
      .describe("Visibilidade do post. Default: PUBLIC"),
  },
  async ({ text, visibility }) => {
    try {
      const result = await createTextPost({ text, visibility })
      return asText({
        ok: true,
        message: "Post criado no LinkedIn",
        ...result,
      })
    } catch (error) {
      return asError(error)
    }
  }
)

async function main() {
  const transport = new StdioServerTransport()
  await server.connect(transport)
}

main().catch((error) => {
  console.error("linkedin-mcp failed to start:", error)
  process.exit(1)
})
