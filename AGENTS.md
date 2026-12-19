# AGENTS.md — Cafetería Origen

## Project context
- Express + TypeScript (strict, NO `any`) + PostgreSQL, Apollo Server 4 at POST /graphql.
- Package manager: pnpm ONLY. Never run npm/yarn install.
- Tests run inside Docker: `docker compose exec app npm test` (the `db` host only resolves there).
- `src/graphql/schema.graphql` is the single source of truth; regenerate types with `pnpm run codegen`.
- Resolvers stay thin: validate (Zod), enforce roles, call services/. Business logic never moves into resolvers.

## Mandatory workflow (SDD + TDD)
1. Every feature (the 10 functionalities and fails 25-32) gets an OpenSpec change under `openspec/changes/` BEFORE any code. The group approves it, then the agent implements.
2. TDD, visibly: commit the failing test first (`test: <feature> (red)`), then the implementation (`feat: <feature> (green)`).
3. An agent MUST NEVER modify a test to make it pass. If a test is wrong, the specification is fixed first, in its own commit.
4. Agent-assisted commits carry the agent trailer (e.g. `Co-Authored-By: GLM-5.3 <noreply@z.ai>` or the agent actually used).

## Non-negotiable rules
- No `any`, no disabling strict checks.
- Every SQL query is parameterized ($1, $2...). Never concatenate user input into SQL.
- User values always travel as GraphQL variables, never interpolated into the query text.
- Mutations validate input with Zod; a Zod failure becomes BAD_USER_INPUT with a readable Spanish message.
- Authorization is enforced in each resolver via requireAuth/requireRole (`src/graphql/authorization.ts`), never only in the front or the route.
- List queries cap at 50 rows (see docs/graphql-CONTRATOS.md).
- Client-facing error messages are in Spanish; INTERNAL_SERVER_ERROR is generic and never leaks stack, SQL or paths.
- Security rules in `src/graphql/security.ts` (depth, aliases, fields, complexity, batching) must stay enabled.

## OpenSpec in this repo
- SDD tool: OpenSpec (chosen by the group, documented in the README).
- Changes live in `openspec/changes/<name>/`; archiving moves them into `openspec/specs/`.
- Workflow: explore (optional) → propose → apply → archive.
- The rules that shape every spec live in `openspec/config.yaml`: acceptance criteria as Dado/Cuando/Entonces (CA-1, CA-2...), SDL fragment, error cases with extensions.code, and tasks each tied to its test.