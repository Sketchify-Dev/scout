/**
 * Day 6 step 1 (run: npx tsx scripts/day6-create-bounty.mts).
 * Router self-funds a $0.05 bounty (rewardPerResponse 25000 x 2 responses)
 * with the same Dec 7 deadline as bounties 13/14 for the demo batch.
 */
process.loadEnvFile('.env');

import { parseUnits } from 'viem';
import { getConfig } from '../agents/router/config';
import { createBounty } from '../agents/router/bounty';
import { getSigner } from '../agents/router/signer';

const QUESTION = 'What is the current price of maize in Kisumu?';

const cfg = getConfig();
const signer = await getSigner(cfg);
console.log('router:', signer.address);

const total = parseUnits('0.05', 6);
const rewardPerResponse = total / 2n;
const deadline = Math.floor(Date.now() / 1000) + 86400;
const created = await createBounty({
  cfg,
  signer,
  question: QUESTION,
  rewardPerResponse,
  responsesRequired: 2,
  deadline,
});
console.log('BOUNTY_ID=' + created.bountyId);
console.log('ESCROW_TX=' + created.txHash);
