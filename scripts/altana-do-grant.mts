/**
 * Altana grant execution (Track 4, code-complete, mainnet grant deferred).
 *
 * Generates fresh admin + session keys, grants a capped session on the
 * funded wallet with CELO fees. Keys print BEFORE any network call, so a
 * failed grant never strands funds under lost keys.
 *
 * Run with native Node (tsx cannot load the SDK's CJS graph):
 *   node --experimental-strip-types --loader ./scripts/ts-resolve-shim.mjs scripts/altana-do-grant.mts
 *
 * Mainnet status (2026-12-01): first-grant KeyStore registration costs
 * ~18.63 CELO, far above the funded 0.10 CELO. Grant deferred until funded.
 * Nothing is written to disk or git.
 */
process.loadEnvFile('.env');

import { getConfig } from '../agents/router/config';
import { grantAltanaSession } from '../agents/router/altana';
import { generatePrivateKey } from 'viem/accounts';
import type { Address } from 'viem';

const WALLET = (process.env.ALTANA_WALLET_ADDRESS ?? '') as Address;
if (!/^0x[0-9a-fA-F]{40}$/.test(WALLET)) throw new Error('Set ALTANA_WALLET_ADDRESS.');

const adminPrivateKey = generatePrivateKey();
const sessionPrivateKey = generatePrivateKey();
console.log('ADMIN_KEY=' + adminPrivateKey);
console.log('SESSION_KEY=' + sessionPrivateKey);

const cfg = getConfig();
const result = await grantAltanaSession({
  cfg,
  adminPrivateKey,
  sessionPrivateKey,
  walletAddress: WALLET,
  dailyCap: 200_000n, // 0.20 USDC/day
  expirySecondsFromNow: 86400 * 17,
  feeToken: '0x0000000000000000000000000000000000000000' as Address, // native CELO
});

console.log('WALLET=' + result.walletAddress);
console.log('KEY_ID=' + result.keyId);
console.log('GRANT_TX=' + (result.transactionHash ?? 'none (relay-sponsored)'));
console.log('SESSION_JSON=' + JSON.stringify(result.serialized));
