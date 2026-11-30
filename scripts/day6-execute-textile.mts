/**
 * Day 6 rehearsal: execute the live Textile two-hop USDC->USDT->cNGN
 * (run: npx tsx scripts/day6-execute-textile.mts).
 * Spends real USDC + CELO on mainnet. Sells 1.002 USDC so hop-1 output
 * clears the 1M firm-quote floor after the ~0.03% maker fee.
 * cNGN goes 50/50 to the two rehearsal respondents (router-funded
 * throwaways: proves the transfer mechanic, NOT scored users).
 */
process.loadEnvFile('.env');

import type { Address } from 'viem';
import { getConfig } from '../agents/router/config';
import { getSigner } from '../agents/router/signer';
import {
  executeQuote,
  requestQuote,
  transferCNGN,
  TOKENS_42220,
} from '../agents/router/textile';

const SELL = 1_002_000n; // $1.002 USDC: hop-1 output must clear 1M USDT floor
const RESPONDENTS = [
  '0x9Fa0A6E1F031609b7d97C3b7262a550b9C5CC82e',
  '0x07DDB5E553Ccdf30187Ff67a05cE0297Aae6E367',
] as Address[];

const cfg = getConfig();
const signer = await getSigner(cfg);
if (typeof (signer as { signTypedData?: unknown }).signTypedData !== 'function') {
  throw new Error('Signer lacks signTypedData; cannot build takerProof.');
}
console.log('router:', signer.address);

const q1 = await requestQuote({
  cfg,
  signer: signer as never,
  sellToken: TOKENS_42220.USDC,
  buyToken: TOKENS_42220.USDT,
  sellAmount: SELL,
});
console.log(`HOP1 quote ${q1.rfqId} buy=${q1.quote.buyAmount} expires=${q1.quote.expiresAt}`);
const h1 = await executeQuote({ cfg, signer, quote: q1, builderTag: cfg.builderTag });
console.log(`HOP1 approval=${h1.approvalTx} swap=${h1.swapTx}`);

const usdt = BigInt(h1.buyAmount);
console.log('USDT received:', usdt.toString());
const q2 = await requestQuote({
  cfg,
  signer: signer as never,
  sellToken: TOKENS_42220.USDT,
  buyToken: TOKENS_42220.cNGN,
  sellAmount: usdt,
});
console.log(`HOP2 quote ${q2.rfqId} buy=${q2.quote.buyAmount} expires=${q2.quote.expiresAt}`);
const h2 = await executeQuote({ cfg, signer, quote: q2, builderTag: cfg.builderTag });
console.log(`HOP2 approval=${h2.approvalTx} swap=${h2.swapTx}`);

const cngn = BigInt(h2.buyAmount);
const half = cngn / 2n;
for (const to of RESPONDENTS) {
  const tx = await transferCNGN({ cfg, signer, to, amount: half });
  console.log(`cNGN ${half} -> ${to}: ${tx}`);
}
console.log('TWO-HOP COMPLETE. cNGN total:', cngn.toString());
