/**
 * Day 6 step 2 (run: npx tsx scripts/day6-fund-respondents.mts).
 * Generates two fresh throwaway respondent wallets, funds each with dust
 * CELO for gas from the router, and prints their addresses plus funding
 * txs. Keys are printed ONLY as env-export lines for the loop step; the
 * operator captures them into shell env, never into git.
 *
 * REHEARSAL ONLY: router-funded wallets are NOT independent users for
 * scoring. The scored run needs faucet- or friend-funded wallets.
 */
process.loadEnvFile('.env');

import { chmodSync, writeFileSync } from 'node:fs';
import { parseEther } from 'viem';
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts';
import { getConfig } from '../agents/router/config';
import { getSigner } from '../agents/router/signer';
import { publicClientFor } from '../agents/router/clients';

const cfg = getConfig();
const signer = await getSigner(cfg);
const client = publicClientFor(cfg);

const keys = [generatePrivateKey(), generatePrivateKey()];
const addrs = keys.map((k) => privateKeyToAccount(k).address);
console.log('RESPONDENT_A=' + addrs[0]);
console.log('RESPONDENT_B=' + addrs[1]);

for (const to of addrs) {
  const hash = await signer.sendTransaction({ to, data: '0x', value: parseEther('0.001') });
  await client.waitForTransactionReceipt({ hash });
  console.log(`funded ${to}: ${hash}`);
}

// Keys to /tmp only (never the repo). Operator: export them for the loop.
const keyFile = '/tmp/day6-respondent-keys';
writeFileSync(keyFile, keys.join(','), { mode: 0o600 });
chmodSync(keyFile, 0o600);
console.log('keys written to ' + keyFile + ' (chmod 600, outside repo)');
