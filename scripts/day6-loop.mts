/**
 * Day 6 end-to-end mainnet loop for Tracks 1 and 4.
 *
 * Order: x402 sale -> escrow bounty -> two answers -> verify + settle ->
 * Textile two-hop USDC->USDT->cNGN -> PROOF.md draft printout.
 *
 * Mainnet ONLY with --confirm (spends real CELO + USDC). Dry run by default:
 * every step is printed before any transaction is sent.
 *
 * Prereqs:
 * - .env has CHAIN_ID=42220, PRIVY_* set, CELO_RPC_URL reachable.
 * - Router wallet (PRIVY_WALLET_ADDRESS) holds >= $1.00 USDC (twenty $0.05 sales batch to the Textile minimum)
 * plus a little CELO for gas. A single $0.05 x402 sale cannot fund hops.
 * - DAY6_RESPONDENT_KEYS: two comma-separated private keys for the answerers.
 *   They must be INDEPENDENT wallets (named friend, own gas). Never the
 *   router key.
 *
 * Run: npx tsx scripts/day6-loop.mts --confirm (tsx is a devDependency for .mts scripts)
 * Local dev server must be running on APP_URL for the /api/ask x402 leg.
 * Note: the paid /api/ask itself creates the bounty, so set DAY6_BOUNTY_ID
 * to the id returned by the paid request.
 */
import { createPublicClient, http, createWalletClient, encodeFunctionData } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { celo } from 'viem/chains';
import { withAttribution } from '@celo/attribution-tags';
import { getConfig } from '../agents/router/config';
import { getSigner } from '../agents/router/signer';
import { verifyBountyWithEnv } from '../agents/router/verifier';

process.loadEnvFile('.env');

const args = process.argv.slice(2);
const CONFIRM = args.includes('--confirm');
const QUESTION = 'What is the current price of maize in Kisumu?';
const APP_URL = (process.env.APP_URL ?? 'http://localhost:3000').replace(/\/$/, '');

if (process.env.CHAIN_ID !== '42220') {
  throw new Error('Day 6 loop is mainnet only. Set CHAIN_ID=42220.');
}
const respondentKeys = (process.env.DAY6_RESPONDENT_KEYS ?? '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);
for (const k of respondentKeys) {
  if (!/^0x[0-9a-fA-F]{64}$/.test(k)) throw new Error(`Bad key format in DAY6_RESPONDENT_KEYS: ${k.slice(0, 10)}...`);
}

console.log('=== Day 6 loop ===');
console.log(`App: ${APP_URL}`);
console.log(`Mode: ${CONFIRM ? 'MAINNET (spends real funds)' : 'DRY RUN (prints steps, exits)'}`);

const steps = [
  `1. GET ${APP_URL}/api/ask?q=... (x402 $0.05 sale, facilitator settle, creates bounty)`,
  '2. Respondent A submits "85 KES" via submitResponse',
  '3. Respondent B submits "85 KES" via submitResponse',
  '4. verifyBounty: settleBounty (tagged)',
  '5. Textile hop 1: USDC->USDT (tagged RFQ swap)',
  '6. Textile hop 2: USDT->cNGN (tagged RFQ swap)',
  '7. cNGN transfers to both respondents (tagged)',
  '8. Print PROOF.md draft with all tx hashes',
];
console.log('\nSteps:\n' + steps.join('\n'));

if (!CONFIRM) {
  console.log('\nDry run complete. Add --confirm and DAY6_RESPONDENT_KEYS to execute.');
  process.exit(0);
}
if (respondentKeys.length !== 2) {
  throw new Error(
    'Set DAY6_RESPONDENT_KEYS to two comma-separated private keys (the two answerers). ' +
      'They must be independent wallets, not the router key.',
  );
}

const cfg = getConfig();
const pub = createPublicClient({ chain: celo, transport: http(cfg.rpcUrl) });
const signer = await getSigner(cfg);
const routerAddr = signer.address;

const balance = await pub.getBalance({ address: routerAddr });
console.log(`Router ${routerAddr} CELO: ${balance} wei`);
if (cfg.chainId === 42220 && balance <= 0n) throw new Error('Router has no CELO for gas.');

const usdcBal = (await pub.readContract({
  address: cfg.usdc,
  abi: [{ type: 'function', name: 'balanceOf', stateMutability: 'view', inputs: [{ name: 'account', type: 'address' }], outputs: [{ name: '', type: 'uint256' }] }] as const,
  functionName: 'balanceOf',
  args: [routerAddr],
})) as bigint;
console.log(`Router USDC: ${usdcBal} (need >= 1000000 = $1.00 for the two-hop Textile leg)`);
if (usdcBal < 1_000_000n) {
 console.log('WARNING: router USDC below $1.00. The two-hop Textile leg will fail the firm-quote minimum; settle more bounties first.');
}

const escrowAbi = [
  {
    type: 'function',
    name: 'submitResponse',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'bountyId', type: 'uint256' },
      { name: 'answer', type: 'string' },
    ],
    outputs: [],
  },
] as const;

const hashes: Record<string, string> = {};

console.log('\n--- Step 1: x402 sale (manual check) ---');
console.log(`Buyer must GET ${APP_URL}/api/ask?q=${encodeURIComponent(QUESTION)} and pay $0.05 over x402.`);
console.log('NOTE: the paid /api/ask itself creates the bounty. Re-fetching /api/ask here would double-charge.');
console.log('If the sale above already created bounty #N, pass DAY6_BOUNTY_ID and skip creation.');

let bountyId = process.env.DAY6_BOUNTY_ID ?? '';

if (!bountyId) {
  console.log('No DAY6_BOUNTY_ID set. This script cannot create a bounty without a paid x402 sale.');
  console.log('Complete the x402 sale in step 1, then re-run with DAY6_BOUNTY_ID set.');
  const latest = await pub.getBlockNumber();
  console.log(`Current block: ${latest}`);
  process.exit(1);
}
console.log(`Using bounty ${bountyId}`);

for (const [idx, key] of respondentKeys.entries()) {
  const acct = privateKeyToAccount(key as `0x${string}`);
  const w = createWalletClient({ account: acct, chain: celo, transport: http(cfg.rpcUrl) }).extend(withAttribution(cfg.builderTag));
  const data = encodeFunctionData({ abi: escrowAbi, functionName: 'submitResponse', args: [BigInt(bountyId), '85 KES'] });
  const h = await w.sendTransaction({ to: cfg.escrow, data });
  await pub.waitForTransactionReceipt({ hash: h });
  hashes[`answer${idx + 1}`] = h;
  console.log(`Answer ${idx + 1} from ${acct.address}: ${h}`);
}

console.log('\n--- Steps 4-7: verify + settle + Textile ---');
const outcome = await verifyBountyWithEnv(bountyId);
console.log(JSON.stringify(outcome, null, 2));

console.log('\n--- PROOF.md draft ---');
console.log('## Day 6 mainnet loop');
console.log(`- Bounty: ${bountyId}`);
console.log(`- Router: ${routerAddr}`);
for (const [k, v] of Object.entries(hashes)) console.log(`- ${k}: ${v}`);
if (outcome.settleTxHash) console.log(`- settle: ${outcome.settleTxHash}`);
if (outcome.textile && 'swapTx' in outcome.textile) {
  console.log(`- textile hop2 swap: ${outcome.textile.swapTx}`);
  if ('hop1SwapTx' in outcome.textile && outcome.textile.hop1SwapTx) console.log(`- textile hop1 swap: ${outcome.textile.hop1SwapTx}`);
  for (const t of outcome.textile.transfers) console.log(`- cNGN payout to ${t.to}: ${t.amount} (${t.txHash})`);
}
console.log('Save this output as the PROOF.md draft for submission.');
