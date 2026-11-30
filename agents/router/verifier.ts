import { keccak256, stringToHex } from 'viem';
import { getConfig, type RouterConfig } from './config';
import { getDecider } from './decider';
import { getSigner } from './signer';
import {
  getBountyPrompt,
  getBountyStatus,
  getResponseTexts,
  settleBounty,
} from './bounty';

export interface VerifyOutcome {
  bountyId: string;
  result: 'settled' | 'open' | 'skip';
  reason?: string;
  summary?: string;
  verdictSource?: string;
  paid?: Array<{ responseIndex: number; responder: string }>;
  answers?: Array<{ responseIndex: number; responder: string; answer: string }>;
  confidenceBps?: number;
  settleTxHash?: string;
  builderTag?: string;
  skipped?: string;
  textile?: {
 hop1SwapTx?: string;
    rfqId: string;
    swapTx: string;
    buyAmount: string;
    transfers: Array<{ to: string; amount: string; txHash: string }>;
  } | { pending: string };
}

export async function verifyBounty(
  cfg: RouterConfig,
  id: string,
): Promise<VerifyOutcome> {
  let bountyId: bigint;
  try {
    bountyId = BigInt(id);
  } catch {
    return { bountyId: id, result: 'skip', skipped: 'Invalid bounty id.' };
  }

  const status = await getBountyStatus(cfg, bountyId);
  if (status.status !== 'Open') {
    return { bountyId: id, result: 'skip', skipped: `Bounty ${id} is ${status.status}.` };
  }
  if (status.responsesReceived === 0) {
    return { bountyId: id, result: 'open', reason: 'No responses submitted yet.' };
  }

  const { prompt } = await getBountyPrompt(cfg, bountyId);
  const answers = await getResponseTexts(cfg, bountyId);
  const byIndex = new Map(answers.map((a) => [a.responseIndex, a]));

  const decider = getDecider(cfg);
  const verdict = await decider.judge(
    prompt,
    answers.map((a) => a.answer),
  );
  const answerCards = answers.map((a) => ({
    responseIndex: a.responseIndex,
    responder: a.responder,
    answer: a.answer,
  }));
  if (verdict.consensusIndices.length === 0) {
    return {
      bountyId: id,
      result: 'open',
      reason: 'No consensus among responses. Bounty left open.',
      summary: verdict.summary,
      verdictSource: verdict.source,
      answers: answerCards,
      confidenceBps: verdict.confidenceBps,
    };
  }

  const first = byIndex.get(verdict.consensusIndices[0]);
  if (!first) {
    throw new Error('Verdict references an unknown response index.');
  }
  const consensusAnswerHash = keccak256(stringToHex(first.answer));

  const signer = await getSigner(cfg);
  const txHash = await settleBounty({
    cfg,
    signer,
    bountyId,
    consensusIndices: verdict.consensusIndices,
    confidenceBps: verdict.confidenceBps,
    consensusAnswerHash,
  });

  // Textile payout leg (Track 1). Off by default, TEXTILE_ENABLED=true to enable.
  // After escrow settles in USDC, convert USDC->cNGN and transfer to responders.
 // Firm-quote floor is $1.00 (TEXTILE_MIN_SELL, probed 2026-11-30), so settled bounties batch to the minimum.
  let textile: VerifyOutcome['textile'];
  if (cfg.textileEnabled && cfg.chainId === 42220) {
    try {
      const { payRespondersInCNGN, TOKENS_42220 } = await import('./textile');
      const paidResponders = verdict.consensusIndices
        .map((i) => byIndex.get(i)?.responder)
        .filter(Boolean) as `0x${string}`[];
      if (paidResponders.length > 0) {
        const sellAmount = BigInt(paidResponders.length) * BigInt(status.rewardPerResponse || '50000');
        if (sellAmount < cfg.textileMinBatch) {
          textile = {
 pending: `Batch below $1.00 minimum (${sellAmount} < ${cfg.textileMinBatch}). Accumulate more settled bounties then convert.`,
          };
        } else {
          const result = await payRespondersInCNGN({
            cfg,
            signer: signer as never,
            sellToken: TOKENS_42220.USDC,
            sellAmount,
            responders: paidResponders.map((to) => ({ address: to, weight: BigInt(1) })),
          });
          textile = {
            rfqId: result.conversion.rfqId,
            swapTx: result.conversion.swapTx,
 hop1SwapTx: result.hop1?.swapTx,
            buyAmount: result.conversion.buyAmount,
            transfers: result.transfers.map((t) => ({
              to: t.to,
              amount: t.amount.toString(),
              txHash: t.txHash,
            })),
          };
        }
      }
    } catch (err) {
      console.error('[textile] payout leg failed, settlement stands:', err);
      textile = { pending: err instanceof Error ? err.message : 'Textile payout leg failed.' };
    }
  }

  return {
    bountyId: id,
    result: 'settled',
    paid: verdict.consensusIndices.map((i) => ({
      responseIndex: i,
      responder: byIndex.get(i)?.responder ?? '',
    })),
    answers: answerCards,
    confidenceBps: verdict.confidenceBps,
    summary: verdict.summary,
    verdictSource: verdict.source,
    settleTxHash: txHash,
    builderTag: cfg.builderTag,
    textile,
  };
}

export async function verifyBountyWithEnv(id: string): Promise<VerifyOutcome> {
  return verifyBounty(getConfig(), id);
}
