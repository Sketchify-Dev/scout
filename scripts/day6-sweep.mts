/**
 * Day 6 rehearsal: sweep leftover CELO from finished respondents back to
 * the router so it can pay settle gas (run: npx tsx scripts/day6-sweep.mts).
 * REHEARSAL ONLY: these wallets are router-funded, never scored.
 */
process.loadEnvFile('.env');

import { createPublicClient, createWalletClient, http, parseEther } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { celo } from 'viem/chains';
import { getConfig } from '../agents/router/config';

const keys = (process.env.DAY6_RESPONDENT_KEYS ?? '').split(',').map((s) => s.trim()).filter(Boolean);
if (keys.length !== 2) throw new Error('Set DAY6_RESPONDENT_KEYS.');
const amounts = [(process.env.SWEEP_AMOUNTS ?? '0.049,0.0125').split(',')];
const cfg = getConfig();
const pub = createPublicClient({ chain: celo, transport: http(cfg.rpcUrl) });

for (const [idx, key] of keys.entries()) {
  const acct = privateKeyToAccount(key as `0x${string}`);
  const w = createWalletClient({ account: acct, chain: celo, transport: http(cfg.rpcUrl) });
  const h = await w.sendTransaction({ to: cfg.payTo, value: parseEther(amounts[0][idx] ?? '0.01') });
  await pub.waitForTransactionReceipt({ hash: h });
  console.log(`swept respondent ${idx} -> router: ${h}`);
}
console.log('router CELO now:', await pub.getBalance({ address: cfg.payTo }));
