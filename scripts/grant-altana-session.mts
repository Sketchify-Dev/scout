/**
 * Grant a capped Altana session for the Verity router wallet.
 *
 * Usage:
 *   ALTANA_ADMIN_PRIVATE_KEY=0x... ALTANA_SESSION_KEY=0x... \
 *   DAILY_CAP=2000000 node scripts/grant-altana-session.mts
 *
 * Prints ALTANA_SESSION_JSON to persist. The wallet address is derived
 * counterfactually from the admin key; fund it with CELO + USDC before
 * granting (first grant pays KeyStore registration twice, in CELO).
 */
import { getConfig } from '../agents/router/config';
import { grantAltanaSession } from '../agents/router/altana';

const cfg = getConfig();

const adminPrivateKey = (process.env.ALTANA_ADMIN_PRIVATE_KEY ?? '') as `0x${string}`;
const sessionPrivateKey = (process.env.ALTANA_SESSION_KEY ?? '') as `0x${string}`;
const dailyCap = BigInt(process.env.ALTANA_DAILY_CAP ?? '2000000'); // 2 USDC

if (!/^0x[0-9a-fA-F]{64}$/.test(adminPrivateKey)) {
  throw new Error('ALTANA_ADMIN_PRIVATE_KEY must be a 0x-prefixed 32-byte hex key.');
}
if (!/^0x[0-9a-fA-F]{64}$/.test(sessionPrivateKey)) {
  throw new Error('ALTANA_SESSION_KEY must be a 0x-prefixed 32-byte hex key.');
}

const result = await grantAltanaSession({
  cfg,
  adminPrivateKey,
  sessionPrivateKey,
  dailyCap,
});

console.log(JSON.stringify({
  walletAddress: result.walletAddress,
  keyId: result.keyId,
  transactionHash: result.transactionHash,
  altanaSessionJson: JSON.stringify(result.serialized),
}, null, 2));
