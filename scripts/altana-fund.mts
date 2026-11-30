/**
 * Fund the Altana wallet with CELO from the router (run: npx tsx scripts/altana-fund.mts).
 * Amount covers KeyStore registration + relay fees in CELO. No USDC needed:
 * the grant names CELO as fee token and the spend cap applies to the demo
 * transfer amount, not a pre-funded balance.
 */
process.loadEnvFile('.env');

import { createPublicClient, createWalletClient, http, parseEther } from 'viem';
import { celo } from 'viem/chains';
import { getConfig } from '../agents/router/config';
import { getSigner } from '../agents/router/signer';

const ALTANA_WALLET = '0xf4408c2921b39c59808385eC4D1148120B645C06' as const;
const AMOUNT = process.env.ALTANA_FUND_AMOUNT ?? '0.05';

const cfg = getConfig();
const pub = createPublicClient({ chain: celo, transport: http(cfg.rpcUrl) });
const signer = await getSigner(cfg);
const hash = await signer.sendTransaction({
  to: ALTANA_WALLET,
  data: '0x',
  value: parseEther(AMOUNT),
});
await pub.waitForTransactionReceipt({ hash });
console.log(`funded ${ALTANA_WALLET} with ${AMOUNT} CELO: ${hash}`);
console.log('altana CELO now:', (Number(await pub.getBalance({ address: ALTANA_WALLET })) / 1e18).toFixed(6));
