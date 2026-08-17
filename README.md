# LLM Chat Agent Frontend

[![React](https://img.shields.io/badge/React-18-61dafb.svg?style=flat)](package.json)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.6-3178c6.svg?style=flat)](tsconfig.json)
[![Vite](https://img.shields.io/badge/build-Vite-646cff.svg?style=flat)](vite.config.mjs)
[![Vitest](https://img.shields.io/badge/tests-Vitest-99424f.svg?style=flat)](vite.config.mjs)

A React chat interface for the [LLM Chat Agent service](https://github.com/crimsonKn1ght/llm-app-agent-data-science_v1).
It consumes that service's NDJSON stream, so answer text and the workflow's progress
updates both appear as they are produced rather than after the whole response lands.

## What it does

- Streams `POST /api/chat/generate` as NDJSON and renders `progress`, `text`, `error` and
  `final_response` events as they arrive.
- Shows the backend's per-node progress in a side rail, so a long answer visibly moves
  through classification, retrieval and synthesis instead of sitting on a spinner.
- Renders assistant replies as GitHub-flavoured Markdown.
- Keeps the active session in `localStorage`, so a page reload resumes the conversation.
- Lets a request be aborted mid-stream.
- Browses and searches saved conversations through the backend's history endpoints.
- Toggles the backend's optional web search per conversation.
- Checks `/api/ready` on load and reports when the backend is not yet serving, or is
  unreachable, with a manual retry.

## Setup

Requires the backend running at `http://localhost:8000`.

```bash
npm install
cp .env.example .env
npm run dev
```

Vite serves on `http://localhost:5173` and proxies `/api` to `http://localhost:8000`, so
no CORS configuration is needed in development. For a deployed build, set the API origin
explicitly instead:

```env
VITE_API_BASE_URL=https://your-backend-host
```

When `VITE_API_BASE_URL` is unset the client uses same-origin relative paths.

Note that the backend restricts CORS origins through its own `URL_ALLOWED_ORIGINS`
setting, which needs to include this app's origin when the two are served separately.

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Vite dev server with the `/api` proxy |
| `npm run build` | Type-check, then produce a production build |
| `npm run preview` | Serve the production build locally |
| `npm run test` | Vitest in watch mode |
| `npm run test:run` | Vitest once, for CI |
| `npm run typecheck` | `tsc --noEmit` |

## Project layout

```text
src/
  main.tsx                      Entry point
  App.tsx                       Session wiring, stream lifecycle, abort handling
  api/
    chatClient.ts               POST /api/chat/generate, NDJSON stream consumption
    ndjson.ts                   Incremental NDJSON line parser
    historyClient.ts            History, single-conversation and search fetches
    healthClient.ts             /api/ready readiness probe
  components/
    AppShell.tsx                Page frame
    ChatHeader.tsx              Title bar and readiness indicator
    ChatHistorySidebar.tsx      Saved conversation list and search
    MessageList.tsx             Transcript
    ChatMessageBubble.tsx       Single message, including its progress items
    MarkdownMessage.tsx         Markdown rendering (react-markdown + remark-gfm)
    MessageComposer.tsx         Input box, submit and abort
    ProgressRail.tsx            Streamed progress events
    WebSearchToggle.tsx         Per-conversation web search switch
    EmptyChat.tsx               First-run state
  hooks/
    useChatSession.ts           Session state, localStorage persistence, id generation
    useChatStream.ts            Stream subscription and event reduction
  types/chat.ts                 Shared event, message and API response types
  styles/                       Global and chat-specific CSS
```

## Streaming contract

The client expects one JSON object per line:

```json
{"type":"progress","message":"Analyzing your query...","origin":"system"}
{"type":"text","text":"## Insights\n\n","origin":"insights"}
{"type":"final_response","content":"## Summary\n\n- ..."}
```

`text` events accumulate into the visible answer. A `final_response` event replaces that
accumulated text with the backend's assembled version. Malformed lines are surfaced
through a callback rather than aborting the stream.

Requests are capped at 8000 characters, matching `MAX_USER_QUERY_CHARS` in
`src/types/chat.ts`.

## Tests

Vitest with Testing Library and a jsdom environment, across five files: the NDJSON
parser, the chat client's event dispatch, Markdown rendering, the composer's input
validation and web-search toggle, and the top-level session flow.

```bash
npm run test:run
```
