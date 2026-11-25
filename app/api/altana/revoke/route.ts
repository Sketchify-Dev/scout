import type { NextRequest } from 'next/server';
import { getConfig } from '@/agents/router/config';
import { revokeAltanaSession } from '@/agents/router/altana';

/**
 * POST /api/altana/revoke - Track 4 demo: revoke the router's session key.
 * After this the next execute returns FAILED, which AltanaSigner turns into
 * an error. This is the user-visible proof that the session cap is real.
 *
 * Body: none. Requires ALTANA_ADMIN_PRIVATE_KEY server-side.
 */
export async function POST(_request: NextRequest) {
  try {
    const cfg = getConfig();
    const adminPrivateKey = cfg.altanaAdminPrivateKey;
    const sessionKey = cfg.altanaSessionKey;
    const sessionJson = cfg.altanaSessionJson;
    if (!adminPrivateKey || !sessionKey || !sessionJson) {
      return Response.json(
        { error: 'Altana not configured for revoke. Set ALTANA_ADMIN_PRIVATE_KEY, ALTANA_SESSION_KEY, ALTANA_SESSION_JSON.' },
        { status: 500 },
      );
    }
    const result = await revokeAltanaSession({
      cfg,
      adminPrivateKey,
      sessionPrivateKey: sessionKey,
      sessionJson,
    });
    return Response.json(
      {
        revoked: true,
        transactionHash: result.transactionHash,
        note: 'The next Altana execute call will return FAILED. AltanaSigner surfaces that as an error, stopping dispatch.',
      },
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return Response.json({ error: message }, { status: 500 });
  }
}
