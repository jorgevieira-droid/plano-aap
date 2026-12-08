# Architecture rules

- Keep the authentication context object and its types in `src/contexts/auth-context.ts`, separate from the refreshable provider and hook; provider and consumers must share one context identity across hot updates.
- Teacher-evolution data comes only from `src/hooks/useEvolucaoProfessor.ts` (one adapter per scored form) and its rules from `src/lib/evolucaoProfessor.ts`; a new scored form is added there as a source with its own scale, so scales never get mixed and teacher identity stays consistent.
