/**
 * Revoke the router's Altana session. After this the next execute from the
 * session key returns FAILED (it does not throw separately), which surfaces
 * as an error in AltanaSigner.sendTransaction and stops dispatch.
 *
 * Usage:
 *   ALTANA_ADMIN_PRIVATE_KEY=0x... ALTANA_SESSION_KEY=0x... \
 *   ALTANA_SESSION_JSON='...' node scripts/revoke-altana-session.mts
 */
import { getConfig } from '../agents/router/config';
import { revokeAltanaSession } from '../agents/router/altana';

const cfg = getConfig();

const adminPrivateKey = (process.env.ALTANA_ADMIN_PRIVATE_KEY ?? '') as `0x${string}`;
const sessionPrivateKey = (process.env.ALTANA_SESSION_KEY ?? '') as `0x${string}`;
const sessionJson = process.env.ALTANA_SESSION_JSON ?? '';

if (!/^0x[0-9a-fA-F]{64}$/.test(adminPrivateKey)) {
  throw new Error('ALTANA_ADMIN_PRIVATE_KEY must be a 0x-prefixed 32-byte hex key.');
}
if (!/^0x[0-9a-fA-F]{64}$/.test(sessionPrivateKey)) {
  throw new Error('ALTANA_SESSION_KEY must be a 0x-prefixed 32-byte hex key.');
}
if (!sessionJson) throw new Error('ALTANA_SESSION_JSON is required.');

const result = await revokeAltanaSession({
  cfg,
  adminPrivateKey,
  sessionPrivateKey,
  sessionJson,
});

console.log(JSON.stringify({
  revoked: true,
  transactionHash: result.transactionHash,
}, null, 2));
console.log('The next Altana execute will return FAILED. AltanaSigner surfaces that as an error.');
