import { createAuthClient } from "better-auth/svelte"

const backendBaseURL = (import.meta.env.VITE_BACKEND_URL ?? "http://localhost:3000/api").replace(
    /\/$/,
    "",
)

export const authClient = createAuthClient({
    baseURL: `${backendBaseURL}/auth`,
const baseURL = (import.meta.env.VITE_BACKEND_URL ?? "http://localhost:3000/api").replace(
  /\/$/,
  "",
);

export const authClient = createAuthClient({
  baseURL: `${baseURL}/auth`,
})
