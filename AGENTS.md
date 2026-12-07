# Architecture rules

- Keep the authentication context object and its types in `src/contexts/auth-context.ts`, separate from the refreshable provider and hook; provider and consumers must share one context identity across hot updates.