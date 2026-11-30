/**
 * Altana grant with CELO as fee token (run:
 * ALTANA_ADMIN_PRIVATE_KEY=0x.. ALTANA_SESSION_KEY=0x.. \
 * ALTANA_WALLET_ADDRESS=0x.. npx tsx scripts/altana-grant-celo.mts).
 * No USDC needed: relay fees pay in CELO, spend cap is 0.20 USDC/day on
 * the escrow allowlist. Prints session JSON for .env + Opus.
 */
process.loadEnvFile('.env');

import type { Address } from 'viem';
import { getConfig } from '../agents/router/config';
import { grantAltanaSession } from '../agents/router/altana';

const cfg = getConfig();
const adminPrivateKey = process.env.ALTANA_ADMIN_PRIVATE_KEY as `0x${string}`;
const sessionPrivateKey = process.env.ALTANA_SESSION_KEY as `0x${string}`;
const walletAddress = process.env.ALTANA_WALLET_ADDRESS as Address;
if (!/^0x[0-9a-fA-F]{64}$/.test(adminPrivateKey)) throw new Error('Set ALTANA_ADMIN_PRIVATE_KEY.');
if (!/^0x[0-9a-fA-F]{64}$/.test(sessionPrivateKey)) throw new Error('Set ALTANA_SESSION_KEY.');
if (!/^0x[0-9a-fA-F]{40}$/.test(walletAddress)) throw new Error('Set ALTANA_WALLET_ADDRESS.');

const result = await grantAltanaSession({
  cfg,
  adminPrivateKey,
  sessionPrivateKey,
  walletAddress,
  dailyCap: 200_000n, // 0.20 USDC/day
  expirySecondsFromNow: 86400 * 17,
  feeToken: '0x0000000000000000000000000000000000000000' as Address, // native CELO
});

console.log(JSON.stringify({
  walletAddress: result.walletAddress,
  keyId: result.keyId,
  transactionHash: result.transactionHash,
  altanaSessionJson: JSON.stringify(result.serialized),
}, null, 2));
