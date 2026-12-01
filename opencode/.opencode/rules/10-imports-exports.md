# 10 — Imports & Exports

## Exports

- Named exports everywhere.
- **Framework entry points:** Next.js page, layout, loading, error, and not-found components use the required default export. Route handlers use named HTTP method exports. PAI route handlers export only `GET`, as specified in `07-api-routes.md`.
- Never mix default + named exports in the same non-Next.js file.

## Imports

- Always use the `@/` path alias. No relative `../../../` chains, ever.

  ```ts
  import { UserAvatar } from "@/components/shared/user-avatar";
  import type { User, UserAvatarProps } from "@/types/user.type";
  import { getUserAction } from "@/actions/user.action";
  ```

- Import order: external packages → `@/` internal → `import type` → (relative only if same folder, rare).
