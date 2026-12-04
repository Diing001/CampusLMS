# Docker

## Requirements

- Docker Engine with Docker Compose v2.
- A MongoDB instance reachable from the backend container.
- Backend configuration in `backend/.env`. Start with `backend/.env.example` and set at least `MONGO_URI` and `JWT_SECRET`. For Docker Desktop, MongoDB running on the host is usually reachable at `mongodb://host.docker.internal:27017/campuslms`; use the connection string for your MongoDB deployment otherwise.
- Set `CLIENT_URL` in `backend/.env` to the frontend URL (`http://localhost:8080` by default). If you change `FRONTEND_PORT`, update `CLIENT_URL` to match. For Google sign-in, set `GOOGLE_CALLBACK_URL` to `http://localhost:8080/api/auth/google/callback` (or the matching frontend origin).

## Build and run

From the repository root:

```powershell
if (-not (Test-Path backend/.env)) { Copy-Item backend/.env.example backend/.env }
# Edit backend/.env with your configuration before starting.
docker compose build backend frontend
docker compose up -d
```

The frontend is available at `http://localhost:8080` by default. To use another host port, set `FRONTEND_PORT` before starting Compose. The frontend image serves the production build and proxies `/api` requests to the backend container.

## Render backend service

For a Render service that builds the backend image, set the Root Directory to the repository root (leave it blank) and the Dockerfile Path to `backend/Dockerfile`. The build context must remain the repository root because the Dockerfile copies files from `backend/`. Deploy a commit that includes `backend/Dockerfile` and the Docker Compose changes.

To follow logs or stop the services:

```powershell
docker compose logs -f
docker compose down
```

Uploaded syllabus files persist in the `campus_uploads` volume. Use `docker compose down -v` only when you also intend to delete that uploaded data.
