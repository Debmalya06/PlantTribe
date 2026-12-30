# PlantTribe backend on Render

## First deployment

1. Verify the [image tags](https://hub.docker.com/r/debmalya06/planttribe-backend/tags) before deploying. Choose New → Web Service → Existing Image in [Render](https://dashboard.render.com/). Use `docker.io/debmalya06/planttribe-backend:latest`. For a private repository add a Docker Hub read-only credential in Render.
2. Choose a region close to your database. Leave build command, root directory, and Docker command overrides empty. The image starts Java itself. Spring reads Render's PORT with a local fallback of 8080. Set the health check to `/api/health`.
3. Add the backend environment variables below before starting. Local config files are deliberately excluded from the image. Spring application.properties reads Render environment variables at runtime.
4. After the first successful deploy, check the backend public URL plus `/api/health` for an OK status. Production frontend builds default to `https://planpal-backend-latest.onrender.com/api`; set `VITE_API_BASE_URL=https://<backend-host>/api` on the frontend static site to override it, then rebuild. Keep its SPA rewrite to /index.html. Test login in the hosted UI.

## Backend environment

| Name | Value |
| --- | --- |
| SPRING_PROFILES_ACTIVE | prod |
| WEB_URL | Exact frontend origin, no trailing slash; comma-separated origins are supported for CORS and account emails |
| DB_URL | jdbc:mysql://HOST:4000/planttribe?sslMode=VERIFY_IDENTITY |
| DB_USER, DB_PASSWORD | TiDB SQL credentials for the application database |
| JWT_SECRET | New random production secret with at least 32 bytes, stable across deployments |
| ADMIN_EMAIL, ADMIN_PASSWORD | Real recovery email and strong unique password for initial admin creation only. Remove after verifying login. Existing admins use Settings to change passwords. |
| PLANT_ID_API_KEY | Optional Plant.id key managed on Render |
| PLANT_ID_CREDIT_LIMIT, PLANT_ID_USER_LIMIT | Choose shared and per-user budgets. Shared defaults to zero. Both must be at least two for consented checks. |
| AI_TOKEN, AI_URL | Leave unset for Plant.id-only mode |
| LLM_PROVIDER, LLM_API_KEY, LLM_MODEL | For optional chat use openrouter, your provider key and openrouter/free |
| CLOUDINARY_URL | Optional persistent image storage |
| SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD | Required for account emails |
| FARMER_ENABLED | Set true only to enable farmer features |

Create the empty planttribe database first. Never target sys. Give the app user migration privileges within that database. Verify Flyway on a disposable TiDB database first. A successful image build does not verify TiDB compatibility. No local users or photos are copied automatically.

## GitHub Actions

In [repository Actions secrets](https://github.com/Debmalya06/PlantTribe/settings/secrets/actions) add DOCKERHUB_TOKEN for debmalya06 with read/write access. After creating the service, copy Settings → Deploy Hook from Render into RENDER_DEPLOY_HOOK_URL. Keep both secret. No Render API key is required.

The backend workflow tests pull requests. Main branch backend or workflow changes and manual runs on main test and publish latest plus a commit tag. Without the registry secret the workflow runs tests only. Without the hook it publishes without deploying. The hook requests an exact digest from the same Docker Hub repository. Check Render Events and health after the trigger. A successful trigger only confirms acceptance. For rollback select a prior sha- tag from the image repository and redeploy after checking database compatibility.

See [Render deploy hooks](https://render.com/docs/deploy-hooks) and [image deployment](https://render.com/docs/deploying-an-image).
