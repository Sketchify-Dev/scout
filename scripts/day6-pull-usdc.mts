/**
 * Day 6 rehearsal: consolidate the two $0.025 USDC payouts back to the
 * router so the batch can attempt the Textile floor (run:
 * DAY6_RESPONDENT_KEYS=... npx tsx scripts/day6-pull-usdc.mts).
 * REHEARSAL ONLY: these wallets are router-funded throwaways whose keys we
 * hold in /tmp/day6-respondent-keys (chmod 600, never committed). The
 * scored run pays independent wallets and never pulls funds back.
 */
process.loadEnvFile('.env');

import { createPublicClient, createWalletClient, encodeFunctionData, erc20Abi, http } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { celo } from 'viem/chains';
import { getConfig } from '../agents/router/config';

const keys = (process.env.DAY6_RESPONDENT_KEYS ?? '').split(',').map((s) => s.trim()).filter(Boolean);
if (keys.length !== 2) throw new Error('Set DAY6_RESPONDENT_KEYS to the two respondent keys.');

const cfg = getConfig();
const pub = createPublicClient({ chain: celo, transport: http(cfg.rpcUrl) });

for (const [idx, key] of keys.entries()) {
  const acct = privateKeyToAccount(key as `0x${string}`);
  const bal = (await pub.readContract({
    address: cfg.usdc, abi: erc20Abi, functionName: 'balanceOf', args: [acct.address],
  })) as bigint;
  console.log(`respondent ${idx} ${acct.address} USDC: ${bal}`);
  if (bal === 0n) { console.log('nothing to pull, skipping'); continue; }
  const w = createWalletClient({ account: acct, chain: celo, transport: http(cfg.rpcUrl) });
  const data = encodeFunctionData({
    abi: erc20Abi, functionName: 'transfer', args: [cfg.payTo, bal],
  });
  const h = await w.sendTransaction({ to: cfg.usdc, data });
  await pub.waitForTransactionReceipt({ hash: h });
  console.log(`pulled ${bal} USDC -> router: ${h}`);
}
console.log('router USDC now:', await pub.readContract({
  address: cfg.usdc, abi: erc20Abi, functionName: 'balanceOf', args: [cfg.payTo],
}));
