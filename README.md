# JobTrack — Job Application Tracker

A full-stack web application that gives job seekers one place to organize their search: save opportunities, move applications through a visual board, associate resume versions, track contacts, notes, interviews, and follow-ups.

## Team Members

- Roger Galan
- Cassidy Whitehead
- Jesus Tortolero Hernandez

## Tech Stack

- **Front end:** Svelte 5, TypeScript, Vite, HTML, CSS
- **Back end:** Node.js, Express, TypeScript
- **Database:** MongoDB
- **API:** REST + JSON
- **Auth:** Better Auth with email/password authentication
- **Tools:** pnpm, Git/GitHub, Postman/Bruno
- **Deployment:** Static front-end host + Node API host + MongoDB Atlas

## Setup and Installation

### Prerequisites

- Node.js 18+
- pnpm
- MongoDB (local or Atlas)

### 1. Clone the repository

```bash
git clone https://github.com/jesustortoleroh/jobtrack.git
cd jobtrack
```

### 2. Install dependencies

The client and server are separate packages, so install each from the repository root:

```bash
pnpm --dir client install
pnpm --dir server install
```

### 3. Configure environment variables

Create `client/.env` from `client/.env.example`:

```env
VITE_BACKEND_URL=http://localhost:3000/api
```

Create `server/.env` with the following values:

```env
PORT=3000
NODE_ENV=development
MONGO_URI=mongodb://localhost:27017
DATABASE_NAME=jobtrack
BETTER_AUTH_SECRET=replace-with-a-long-random-secret
BETTER_AUTH_URL=http://localhost:3000
CLIENT_URL=http://localhost:5173
```

For MongoDB Atlas, replace `MONGO_URI` with your Atlas connection string. Do not commit either `.env` file.

For production, set `CLIENT_URL` to the frontend's exact HTTPS origin and `BETTER_AUTH_URL` to the public backend origin. When `CLIENT_URL` is HTTPS, authentication cookies are configured for cross-site requests so sessions work when the client and API use different hosts.

### 4. Start the application

Run the server in one terminal:

```bash
pnpm --dir server dev
```

Run the client in a second terminal:

```bash
pnpm --dir client dev
```

Open [http://localhost:5173](http://localhost:5173) in your browser. The API runs at [http://localhost:3000](http://localhost:3000).

## Useful Commands

Run these commands from the repository root:

| Command | Description |
| --- | --- |
| `pnpm --dir client check` | Run Svelte and TypeScript checks |
| `pnpm --dir client build` | Build the client for production |
| `pnpm --dir client preview` | Preview the production client build |
| `pnpm --dir server build` | Type-check the server |
| `pnpm --dir server lint` | Run ESLint on the server |
| `pnpm --dir server lint:fix` | Automatically fix supported ESLint issues |
| `pnpm --dir server format` | Format server files with Prettier |
| `pnpm --dir server format:check` | Check server formatting without modifying files |
| `pnpm --dir server test:ci` | Run the server test suite once |
| `pnpm --dir server init-db` | Initialize the database |
