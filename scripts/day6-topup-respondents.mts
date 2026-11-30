/**
 * Day 6: fund rehearsal respondents with enough CELO for submitResponse
 * (run: npx tsx scripts/day6-topup-respondents.mts A=0x.. B=0x..).
 * Reads addresses from argv; each gets 0.035 CELO from the router.
 * Router-funded, rehearsal only, not independent users for scoring.
 */
process.loadEnvFile('.env');

import { parseEther } from 'viem';
import { getConfig } from '../agents/router/config';
import { getSigner } from '../agents/router/signer';
import { publicClientFor } from '../agents/router/clients';

const addrs = (process.env.RESPONDENTS ?? '').split(',').map((s) => s.trim()).filter(Boolean);
if (addrs.length !== 2) throw new Error('Set RESPONDENTS=0xA,0xB (two addresses).');
const cfg = getConfig();
const signer = await getSigner(cfg);
const client = publicClientFor(cfg);
for (const to of addrs) {
  const hash = await signer.sendTransaction({ to: to as `0x${string}`, data: '0x', value: parseEther('0.01') });
  await client.waitForTransactionReceipt({ hash });
  console.log(`topped up ${to}: ${hash}`);
}
