# 💼 JobTrack

JobTrack is a full-stack job application tracker that helps job seekers manage their search in one place. Keep track of applications and their progress, interviews and follow-ups, resume versions, recruiter and company contacts, and notes—without scattering information across spreadsheets, calendars, and documents.

## 👥 Team Members

- Roger Galan
- Cassidy Whitehead
- Jesus Tortolero Hernandez

## ✨ Features

- Organize applications by status: Wishlist, Applied, Interviewing, Offer, and Closed.
- Track job details, next actions, deadlines, and application notes.
- Maintain resume records and associate a resume version with an application.
- Save contacts and connect them with applications.
- Schedule interviews and follow-ups.
- Sign in with email and password; Google sign-in is available when configured.

## 🧰 Tech Stack

- **Frontend:** Svelte 5, TypeScript, Vite
- **Backend:** Node.js, Express, TypeScript
- **Database:** MongoDB Atlas
- **Authentication:** Better Auth
- **Package management:** pnpm
- **Testing:** Vitest and Playwright

## 🌐 Live Demo

- **Frontend:** [jobtrack-client.netlify.app](https://jobtrack-client.netlify.app)
- **Backend API:** [jobtrack-server-hivd.onrender.com](https://jobtrack-server-hivd.onrender.com)
- **Swagger UI:** [API documentation](https://jobtrack-server-hivd.onrender.com/api-docs)

## 🚀 Setup and Installation

### Prerequisites

- Node.js 20.19+ or 22.12+
- pnpm 10.x
- A MongoDB Atlas connection URI

### 1. Clone the repository

```bash
git clone https://github.com/Jesustortoleroh/jobtrack.git
cd jobtrack
```

### 2. Install dependencies

JobTrack is organized as a pnpm monorepo with separate root, client, and server package manifests and lockfiles. Install the root and application package dependencies from the repository root:

```bash
pnpm install
pnpm --dir client install
pnpm --dir server install
```

### 3. Configure environment variables

Create `client/.env` and `server/.env`. The client includes a starter file at `client/.env.example`; copy it to `client/.env` and adjust the backend URL if needed. Do not commit environment files or put server secrets in the client environment.

#### Client (`client/.env`)

| Variable | Required | Description |
| --- | --- | --- |
| `VITE_BACKEND_URL` | No | API base URL. Defaults to `http://localhost:3000/api`. |

Example:

```dotenv
VITE_BACKEND_URL=http://localhost:3000/api
```

#### Server (`server/.env`)

| Variable | Required | Description |
| --- | --- | --- |
| `MONGO_URI` | Yes | MongoDB Atlas connection string. |
| `BETTER_AUTH_SECRET` | Yes for deployments | Secret used by Better Auth to sign/encrypt authentication data. Use a long, unique secret. |
| `BETTER_AUTH_URL` | No | Public base URL of the auth server; defaults to `http://localhost:3000`. |
| `CLIENT_URL` | No | Frontend origin allowed by CORS; defaults to `http://localhost:5173`. |
| `GOOGLE_CLIENT_ID` | No | Google OAuth client ID. Configure it together with the secret to enable Google sign-in. |
| `GOOGLE_CLIENT_SECRET` | No | Google OAuth client secret. Configure it together with the ID. |
| `DATABASE_NAME` | No | MongoDB database name; defaults to `jobtrack`. |
| `PORT` | No | API server port; defaults to `3000`. |

Example local server configuration:

```dotenv
MONGO_URI=mongodb+srv://<username>:<password>@<cluster>/<database>
BETTER_AUTH_SECRET=<a-long-random-secret>
BETTER_AUTH_URL=http://localhost:3000
CLIENT_URL=http://localhost:5173
# Optional: set both values to enable Google sign-in.
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
```

For production, set `BETTER_AUTH_URL` to the deployed API origin and `CLIENT_URL` to the deployed frontend origin. Keep credentials private and never commit real secrets.

### 4. Run the development servers

Start each application in its own terminal from the repository root:

```bash
pnpm --dir server dev
```

```bash
pnpm --dir client dev
```

The client runs on Vite's local development URL (typically `http://localhost:5173`), and the API runs on `http://localhost:3000`.

## 📚 API Documentation

The backend API is documented with Swagger/OpenAPI. Explore available endpoints and schemas in the [live Swagger UI](https://jobtrack-server-hivd.onrender.com/api-docs).

## 🧪 Testing and Checks

Run the client Svelte/TypeScript checks and the server Vitest suite from the repository root:

```bash
pnpm --dir client check
pnpm --dir server test:ci
```

The server test suite includes integration and service tests. E2E tests are written with Playwright. `client/tests/e2e/full-flow.spec.ts` covers account registration, creating an application, and verifying it appears on the applications board.

To run the E2E suite, install the root dependencies and Playwright's Chromium browser:

```bash
pnpm install
pnpm exec playwright install chromium
pnpm test:e2e
```

The Playwright config starts the client dev server automatically. The E2E flow also requires the Express server to be running with a working MongoDB connection; start it in a separate terminal with `pnpm --dir server dev`.

## 🔭 Future Features

Potential improvements from the project proposal and team roadmap include:

- Resume document uploads to cloud storage.
- Email or in-app reminders for interviews, deadlines, and overdue follow-ups.
- LinkedIn OAuth sign-in as a possible extension; Google OAuth is the currently supported social sign-in provider.
- Application analytics, a calendar view and `.ics` export, and CSV import/export.
- Tags and saved filters, a job-posting snapshot, and a browser workflow for saving job listings.
- Drag-and-drop board updates, with an accessible keyboard alternative.
