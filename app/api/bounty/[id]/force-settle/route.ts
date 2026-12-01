import type { NextRequest } from 'next/server';
import { getConfig } from '@/agents/router/config';
import { getSigner } from '@/agents/router/signer';
import { forceSettleBounty, getBountyStatus } from '@/agents/router/bounty';
import { SETTLEMENT_GRACE_SECONDS } from '@/lib/verity';

/**
 * POST /api/bounty/<id>/force-settle - the liveness backstop.
 *
 * A bounty whose deadline passed without enough answers to form a consensus
 * can never gain more: the contract rejects responses at or after the
 * deadline. Once the grace window is up, anyone may settle it, paying every
 * responder at zero confidence and refunding the unfilled slots. Without this
 * the escrow would strand forever.
 *
 * Deliberately permissionless, matching the contract. The guard here is
 * eligibility, not identity.
 */
export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    let bountyId: bigint;
    try {
      bountyId = BigInt(id);
    } catch {
      return Response.json({ error: 'Invalid bounty id.' }, { status: 400 });
    }

    const cfg = getConfig();
    const status = await getBountyStatus(cfg, bountyId);

    if (status.status !== 'Open') {
      return Response.json(
        { error: `Bounty ${id} is ${status.status}.` },
        { status: 409 },
      );
    }
    if (status.responsesReceived === 0) {
      return Response.json(
        {
          error: 'Nobody answered this bounty, so there is nothing to pay out.',
          hint: 'refundExpired returns the whole escrow to the requester.',
        },
        { status: 409 },
      );
    }
    const unlockAt = status.deadline + SETTLEMENT_GRACE_SECONDS;
    const now = Math.floor(Date.now() / 1000);
    if (now < unlockAt) {
      return Response.json(
        {
          error: 'The grace window has not elapsed yet.',
          hint: 'Force-settling is available after the deadline plus 3 days, so the verifier gets first move.',
          unlocksAt: unlockAt,
        },
        { status: 409 },
      );
    }

    const signer = await getSigner(cfg);
    const settleTxHash = await forceSettleBounty({ cfg, signer, bountyId });

    return Response.json({
      settled: true,
      forced: true,
      bountyId: id,
      settleTxHash,
      confidenceBps: 0,
      paidCount: status.responsesReceived,
      builderTag: cfg.builderTag,
    });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : 'Unknown force-settle error.' },
      { status: 500 },
    );
  }
}
