import React from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { AuthProvider, useAuth } from './AuthContext';
import * as sharedContext from './auth-context';

vi.mock('@/integrations/supabase/client', () => ({ supabase: {} }));
vi.mock('@/hooks/usePersistedState', () => ({ clearPersistedFilters: vi.fn() }));
vi.mock('@/lib/landingRedirect', () => ({ resetLandingRedirect: vi.fn() }));

describe('authentication context', () => {
  function ExistingConsumer() {
    const auth = useAuth();
    return <span>{String(auth.isLoading)}</span>;
  }

  it('provides authentication state to consumers', () => {
    expect(renderToString(<AuthProvider><ExistingConsumer /></AuthProvider>))
      .toBe('<span>true</span>');
  });

  it('still rejects a consumer without a provider', () => {
    expect(() => renderToString(<ExistingConsumer />))
      .toThrow('useAuth must be used within an AuthProvider');
  });

  it('keeps existing consumers connected when the provider module is reloaded', async () => {
    // HMR re-evaluates the provider while unchanged dependencies and consumers
    // can still use the previous module version.
    vi.resetModules();
    vi.doMock('./auth-context', () => sharedContext);
    try {
      const refreshed = await import('./AuthContext');
      expect(refreshed.AuthProvider).not.toBe(AuthProvider);
      expect(renderToString(
        <refreshed.AuthProvider><ExistingConsumer /></refreshed.AuthProvider>,
      )).toBe('<span>true</span>');

      function RefreshedConsumer() {
        const auth = refreshed.useAuth();
        return <span>{String(auth.isLoading)}</span>;
      }
      expect(renderToString(<AuthProvider><RefreshedConsumer /></AuthProvider>))
        .toBe('<span>true</span>');
    } finally {
      vi.doUnmock('./auth-context');
    }
  });
});