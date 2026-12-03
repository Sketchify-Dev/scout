'use client';

import { useCallback, useState } from 'react';

/**
 * Track 4 session-key panel. States the live session limits (allowlist, daily
 * cap, expiry), and POST /api/altana/revoke revokes the session key: the next
 * bounty tx through the signer surfaces the FAILED result as an honest error
 * instead of a hash. The UI shows the revoke tx and explains what happens
 * next, so a judge can see the cap is real without leaving the landing page.
 */
export function AltanaRevoke() {
  const [status, setStatus] = useState<'idle' | 'revoking' | 'revoked' | 'error'>('idle');
  const [tx, setTx] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const revoke = useCallback(async () => {
    setStatus('revoking');
    setError(null);
    try {
      const res = await fetch('/api/altana/revoke', { method: 'POST' });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(body.error ?? `Request failed (${res.status}).`);
        setStatus('error');
        return;
      }
      setTx(body.transactionHash ?? null);
      setStatus('revoked');
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setStatus('error');
    }
  }, []);

  return (
    <section
      aria-label="Altana session key demo"
      className="rounded-3xl border border-linestrong bg-surface p-5 sm:p-6"
    >
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-stone">
          Altana Smart Agentic Wallet
        </p>
        <span className="font-mono text-[11px] text-faint">Track 4</span>
      </div>
      <h2 className="font-display text-2xl leading-tight text-ivory">
        The agent pays from a capped session key.
      </h2>
      <dl className="mt-4 grid grid-cols-[minmax(0,8rem)_1fr] gap-x-4 gap-y-2 text-sm">
        <div className="contents"><dt className="text-faint">Session wallet</dt><dd className="min-w-0 break-words font-mono text-[13px] text-ivory">0xf4408c2921b39c59808385eC4D1148120B645C06</dd></div>
        <div className="contents"><dt className="text-faint">Allowlist</dt><dd className="text-ivory">VerityEscrow + USDC and payout tokens</dd></div>
        <div className="contents"><dt className="text-faint">Daily cap</dt><dd className="text-ivory">Near $2</dd></div>
        <div className="contents"><dt className="text-faint">Expiry</dt><dd className="text-ivory">After Dec 7</dd></div>
        <div className="contents"><dt className="text-faint">Mainnet grant</dt><dd className="text-stone">Deferred: first-grant KeyStore registration prices near 18.63 CELO against a 0.10 balance</dd></div>
      </dl>
      <p className="mt-3 max-w-[36rem] text-sm leading-relaxed text-stone">
        The router wallet belongs to the operator. The agent only holds this session key, and the grant
        lives in the Altana KeyStore on Celo mainnet. This button revokes that session in one tx.
        The next bounty call then fails, and the failure is shown instead of a receipt.
      </p>
      <div className="mt-5 flex flex-wrap gap-3">
        <button
          type="button"
          onClick={revoke}
          disabled={status === 'revoking' || status === 'revoked'}
          className="rounded-full bg-citron px-5 py-2.5 text-sm font-medium text-obsidian disabled:opacity-50 dark:text-obsidian"
        >
          {status === 'revoking' ? 'Revoking session...' : status === 'revoked' ? 'Session revoked' : 'Revoke session key'}
        </button>
      </div>
      {tx && (
        <p className="mt-3 font-mono text-xs text-jade">
          Revoke tx: {tx}
        </p>
      )}
      {error && <p className="mt-3 text-sm text-blood">{error}</p>}
      {status === 'revoked' && (
        <p className="mt-2 text-sm text-stone">
          The next escrow call returns FAILED from the relay. AltanaSigner turns that into an error so no
          bounty is marked as dispatched. Re-grant the session to resume.
        </p>
      )}
    </section>
  );
}
