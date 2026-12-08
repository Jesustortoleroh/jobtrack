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
- **Auth:** Better Auth with email/password and Google OAuth authentication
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
