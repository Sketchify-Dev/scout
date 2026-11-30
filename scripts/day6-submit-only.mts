/**
 * Day 6 step 2-3 only (run: DAY6_BOUNTY_ID=15 npx tsx scripts/day6-submit-only.mts).
 * Respondents submit "85 KES" from their own funded wallets. Needs no
 * router CELO. Settle comes later via day6-verify-bounty.mts.
 */
process.loadEnvFile('.env');

import { createPublicClient, createWalletClient, encodeFunctionData, http } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { celo } from 'viem/chains';
import { withAttribution } from '@celo/attribution-tags';
import { getConfig } from '../agents/router/config';

const bountyId = process.env.DAY6_BOUNTY_ID ?? '15';
const keys = (process.env.DAY6_RESPONDENT_KEYS ?? '').split(',').map((s) => s.trim()).filter(Boolean);
if (keys.length !== 2) throw new Error('Set DAY6_RESPONDENT_KEYS to two comma-separated private keys.');

const cfg = getConfig();
const pub = createPublicClient({ chain: celo, transport: http(cfg.rpcUrl) });
const escrowAbi = [
  {
    type: 'function',
    name: 'submitResponse',
    stateMutability: 'nonpayable',
    inputs: [{ name: 'bountyId', type: 'uint256' }, { name: 'answer', type: 'string' }],
    outputs: [],
  },
] as const;

for (const [idx, key] of keys.entries()) {
  const acct = privateKeyToAccount(key as `0x${string}`);
  const bal = await pub.getBalance({ address: acct.address });
  console.log(`respondent ${idx} ${acct.address} CELO: ${bal}`);
  const w = createWalletClient({ account: acct, chain: celo, transport: http(cfg.rpcUrl) }).extend(
    withAttribution(cfg.builderTag),
  );
  const data = encodeFunctionData({ abi: escrowAbi, functionName: 'submitResponse', args: [BigInt(bountyId), '85 KES'] });
  const h = await w.sendTransaction({ to: cfg.escrow, data });
  await pub.waitForTransactionReceipt({ hash: h });
  console.log(`answer ${idx + 1} submitted: ${h}`);
}
console.log('Both answers on-chain. Next: DAY6_BOUNTY_ID=' + bountyId + ' npx tsx scripts/day6-verify-bounty.mts (needs router CELO for settle).');
