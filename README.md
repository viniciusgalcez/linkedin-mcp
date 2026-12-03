# LinkedIn MCP

MCP server para conectar agentes ao LinkedIn — perfil, userinfo e publicação de posts.

## Ferramentas

| Tool | Descrição |
| --- | --- |
| `linkedin_connection_status` | Checa se o token está configurado e lista escopos |
| `linkedin_get_profile` | Perfil do membro autenticado |
| `linkedin_get_userinfo` | OpenID userinfo (nome, e-mail, foto) |
| `linkedin_create_text_post` | Publica um post de texto no feed |

## Setup LinkedIn

1. Crie um app em [LinkedIn Developers](https://www.linkedin.com/developers/apps).
2. Em **Products**, habilite **Sign In with LinkedIn using OpenID Connect** e **Share on LinkedIn** (quando disponível).
3. Autorize o app com os escopos:
   - `openid`
   - `profile`
   - `email`
   - `w_member_social`
4. Exporte o access token:

```bash
export LINKEDIN_ACCESS_TOKEN="seu_token"
# opcional, se souber o URN:
export LINKEDIN_PERSON_URN="urn:li:person:XXXX"
```

## Rodar

```bash
npm install
npm run build
npm start
```

Desenvolvimento:

```bash
npm run dev
```

## Cursor / Claude Desktop

Exemplo de config MCP (stdio):

```json
{
  "mcpServers": {
    "linkedin": {
      "command": "node",
      "args": ["/caminho/absoluto/linkedin-mcp/dist/index.js"],
      "env": {
        "LINKEDIN_ACCESS_TOKEN": "seu_token"
      }
    }
  }
}
```

## Notas

- Sem `LINKEDIN_ACCESS_TOKEN`, as tools de leitura/post retornam erro explicando o setup; `linkedin_connection_status` continua útil.
- A API de posts usa o endpoint REST `/rest/posts` com header `LinkedIn-Version`.
- Tokens LinkedIn expiram; renove no fluxo OAuth do seu app.
