import { createAuthClient } from "better-auth/svelte"

export const authClient = createAuthClient({
    baseURL: `${import.meta.env.VITE_BACKEND_URL}/auth`,
})
