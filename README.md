# FraudGPT by Meharish

**Live App (works on mobile & desktop, no install needed):** https://meharishs-macbook-pro.taild70b84.ts.net/#/login

React + Vite frontend + Spring Boot + PostgreSQL + local Ollama backend for the FraudGPT workspace.

## Requirements
- Node.js 18+
- Java/Spring Boot backend (planned API contract below)
- Ollama running locally on the machine that hosts the backend

## Run
```bash
npm install
cp .env.example .env
npm run dev
```
Open http://localhost:5173.

## Environment
`VITE_API_BASE_URL` defaults to `http://localhost:8080/api`.

## Backend API contract used by this UI
The frontend is wired for these REST routes. They are integration assumptions, not proof that the backend routes already exist.

| Method | Route | Expected purpose |
|---|---|---|
| GET | `/auth/me` | Return current user |
| POST | `/auth/login` | `{ email, password }` |
| POST | `/auth/register` | `{ name, email, password }` |
| POST | `/auth/logout` | End session |
| GET/POST | `/chats` | List/create chats |
| GET/DELETE | `/chats/:id` | Load/delete chat |
| POST | `/chats/:id/messages` | `{ content, model }`; return `messages`, `message`, or `reply` |
| GET/POST | `/projects` | List/create projects |
| DELETE | `/projects/:id` | Delete project |
| GET | `/models` | Optional list of available model names |

Suggested chat response:
```json
{
  "chat": { "id": 1, "title": "New chat" },
  "messages": [
    { "id": 1, "role": "user", "content": "Hello" },
    { "id": 2, "role": "assistant", "content": "Hi!" }
  ]
}
```

## Ollama integration
Keep Ollama behind the Spring Boot backend. The browser should call your backend; the backend should validate the selected model and send generation requests to the local Ollama service. The UI defaults to:
- `qwen3.5:4b`
- `qwen2.5-coder:1.5b`
- `qwen2.5-coder:7b`

The model list can be returned by `GET /models`. Do not expose Ollama or database credentials in frontend environment variables.

## Local Agent Mode (C1)
Agent Mode uses the selected conversation model, or the configured default model, through the backend's Ollama connection. It creates a bounded, structured plan and stores task status and events in PostgreSQL. Planning is asynchronous and can be polled; tasks can be cancelled. Plans never execute automatically: tool steps require a separate user approval.

Authenticated routes:
- `POST /api/agent/tasks` with `{ "objective": "...", "conversationId": 1 }` (the conversation ID is optional).
- `GET /api/agent/tasks` to list the user's tasks.
- `GET /api/agent/tasks/{taskId}` to retrieve status, plan, and event history.
- `POST /api/agent/tasks/{taskId}/cancel` to cancel pending planning or an active tool step.
- `POST /api/agent/tasks/{taskId}/steps/{stepIndex}/execute` to approve and execute one pending tool step.

## Tool registry and permissions (C2)
Tools are registered as backend `AgentTool` implementations and default to disabled for every user. Settings lists registered tools and grants/revokes access with `GET /api/agent/tools` and `PUT /api/agent/tools/{toolName}/permission` using `{ "enabled": true }`. Tool execution is bounded by time and argument/result size, and every plan step waits for an explicit approval. The `ableton.compose_midi` tool validates a short composition, writes a Standard MIDI File under `~/Music/FraudGPT`, and opens it in an installed Ableton Live app on macOS. It does not execute shell commands or access arbitrary files. Enabling this tool does not authorize actions without the per-step approval.

## Local tools and workflows (C3-C6)
The local tools below are registered but disabled by default. Enable them individually in Settings; every planned tool step must be explicitly approved. The workflow runner allows only one in-flight step and blocks later tool steps until earlier tool steps complete.

- `filesystem.workspace` lists, reads, and creates text files directly inside `~/Documents/FraudGPT`. It does not traverse subdirectories or overwrite existing files; reads and writes are limited to 8 KiB.
- `terminal.run_allowlisted` supports only `list_files` and `git_status` in that workspace. It does not accept shell text, arbitrary arguments, scripts, or network commands.
- `desktop.open_app` opens only Ableton Live 12 Suite, Calculator, Safari, or TextEdit on macOS.
- `browser.open_url` opens a non-local HTTPS hostname in Safari. It cannot read pages, click controls, enter credentials, or submit forms.

These are constrained local integrations, not unrestricted computer control or an autonomous terminal. A later Windows/Linux runtime will need separate platform-specific tools.

## Dedicated execution sandbox (C7)
`terminal.run_allowlisted` runs inside a local Docker container using the image built from `backend/sandbox/Dockerfile`. Build it from the repository root with `docker build --pull -t fraudgpt-agent-sandbox:1 -f backend/sandbox/Dockerfile backend/sandbox`. Tool execution uses `--pull=never`, requires a local Unix-socket Docker context, and fails closed when Docker or the image is unavailable. The container runs as an unprivileged user with a read-only root filesystem, no network, no Linux capabilities, no-new-privileges, bounded memory/CPU/process count, a read-only workspace mount, and a small no-exec `/tmp`.

The Docker daemon is a privileged host service; only run the backend with a Docker context you trust. This sandbox currently isolates terminal commands, not native macOS app/browser launches. Those remain fixed, per-action-approved host integrations; this local C7 implementation is not a multi-tenant production isolation boundary.

## Voice interaction (Phase F)
The frontend uses the browser's SpeechRecognition API for dictation when available; the browser may send audio to its speech service. Recognition language follows the browser language. In Agent Mode, recognized speech is submitted as a planning task when recognition ends. In Chat Mode, it is placed in the composer for review before sending. Voice commands support switching modes, starting a new chat, stopping listening, and cancelling an active agent plan. Assistant messages can be read aloud through the device/browser speech synthesizer; available voices and their processing vary by platform.

FraudGPT supports `ta-IN` Tamil voice recognition and `ta-IN` Tamil text-to-speech through the browser APIs. The selected voice language and optional browser voice name are persisted in user settings. Hands-free Agent Mode keeps recognition active and submits final Tamil/English dictation as a planning objective. Browser recognition and remote speech-service availability vary by platform; audio and generated voice processing may be handled by the browser provider. Automatic spoken responses can be enabled from Settings.

## Settings and personalisation (Phase E)
Authenticated users can persist their display name, default Ollama model, dark/light theme, voice language, preferred browser voice, hands-free Agent Mode, automatic response speech, and account password in Settings. The runtime status panel reports local Ollama, Docker, and sandbox-image availability. Agent tool grants remain separate per-user approvals and are listed alongside personalisation settings.

On startup, `UserPreferencesSchemaMigration` idempotently adds preference columns, backfills existing users, and only then applies non-null defaults. This supports databases that predate Phase E without requiring destructive schema recreation.

## Storage and security notes
- PostgreSQL remains the source of truth for users, projects, chats, and messages.
- Backend secrets belong in the ignored root `.env` file; see [`backend/.env.example`](backend/.env.example). Never commit `.env` or expose these values as `VITE_` variables.
- Authentication uses a `Secure`/`HttpOnly`/`SameSite=Strict` JWT cookie with a CSRF token for unsafe methods. Local development uses a non-Secure cookie on localhost; production requires HTTPS and a same-site frontend/API deployment.
- Set `FRAUDGPT_CORS_ALLOWED_ORIGINS` to exact frontend origins. Wildcards, paths, and credentials in origins are rejected; credentialed CORS is restricted to that allowlist.
- Start production with `SPRING_PROFILES_ACTIVE=prod`. It requires `DATABASE_URL`, `DB_USERNAME`, `DB_PASSWORD`, `FRAUDGPT_JWT_SECRET`, and `FRAUDGPT_CORS_ALLOWED_ORIGINS`, disables Hibernate schema mutation, and disables all local agent tools until a per-user isolated runtime is deployed. Ensure the database schema is provisioned before startup.
- Project selection currently provides a clear UI placeholder; project-specific chat filtering needs a project-chat API route before it can be wired fully.

## Document intelligence (Phase D)
Authenticated users can upload PDF, DOCX, and TXT files and attach them to a conversation. The backend validates file size and format signatures, extracts bounded text locally, stores original files outside the source tree under `~/.fraudgpt/documents/user-<id>/`, and exposes metadata, previews, downloads, and deletion through `/api/documents`. Files are owner-restricted and documents are removed when their conversation is deleted.

For chat and Agent planning requests, extracted document text is added as document context. Document text is treated as untrusted content and is explicitly prevented from changing system instructions. PDF extraction uses Apache PDFBox, DOCX extraction uses Apache POI, and plain text is size/bind-limited before storage and context inclusion. Maximum upload size is 10 MB and extracted context is capped at 200,000 characters per file.
