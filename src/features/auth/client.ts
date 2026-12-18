import { createAuthClient } from "better-auth/client";

export const authClient = createAuthClient({ basePath: "/api/v1/auth" });
