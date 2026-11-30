/**
 * Day 6 step 4 (run: DAY6_BOUNTY_ID=15 npx tsx scripts/day6-verify-bounty.mts).
 * Answers are already on-chain; runs verifyBountyWithEnv (consensus judge,
 * tagged settleBounty, Textile two-hop to cNGN when the $1.00 batch floor
 * is met) and prints the JSON outcome for PROOF.md.
 */
process.loadEnvFile('.env');

import { verifyBountyWithEnv } from '../agents/router/verifier';

const bountyId = process.env.DAY6_BOUNTY_ID ?? '15';
const outcome = await verifyBountyWithEnv(bountyId);
console.log(JSON.stringify(outcome, null, 2));
