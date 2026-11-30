import {
  createClient,
  CELO,
  CELO_SEPOLIA,
  signerFromPrivateKey,
  serializeSession,
  deserializeSession,
  type Client,
  type Session,
  type SerializedSession,
  type Wallet,
} from '@altananetwork/sdk';
import type { Address, Hash, Hex } from 'viem';
import type { RouterConfig } from './config';
import type { RouterSigner } from './signer';

export const ALTANA_USDC_MAINNET = '0xcebA9300f2b948710d2653dD7B07f33A8B32118C' as Address;

/**
 * Altana-backed signer. Implements RouterSigner so the rest of the router
 * (bounties, escrow, textile) works unchanged: the agent acts through a
 * capped, revocable session key instead of holding the wallet's admin key.
 */
export class AltanaSigner implements RouterSigner {
  readonly address: Address;
  private readonly client: Client;
  private readonly session: Session;
  private readonly chainId: number;
  private readonly feeToken?: Address;

  /** Last execute outcome, surfaced by the revoke demo route. */
  lastResult: { status: string; transactionHash?: string } | null = null;

  constructor(
    client: Client,
    session: Session,
    chainId: number,
    feeToken?: Address,
  ) {
    this.client = client;
    this.session = session;
    this.chainId = chainId;
    this.feeToken = feeToken;
    this.address = session.walletAddress;
  }

  get walletAddress(): Address {
    return this.session.walletAddress;
  }

  async sendTransaction(tx: {
    to: Address;
    data: Hex;
    value?: bigint;
  }): Promise<Hash> {
    const result = await this.client.execute({
      session: this.session,
      chainId: this.chainId,
      feeToken: this.feeToken,
      calls: [{ to: tx.to, data: tx.data, value: tx.value ?? 0n }],
    });
    this.lastResult = {
      status: result.status,
      transactionHash: result.transactionHash,
    };
    // execute FAILED returns instead of throwing. Treat it as a failure
    // so callers do not mistake a capped or revoked call for a sent tx.
    if (result.status === 'FAILED') {
      throw new Error(
        `Altana execute FAILED (callsId ${result.callsId}). The session may be revoked, expired, or outside its granted permissions.`,
      );
    }
    if (result.status === 'PENDING') {
      throw new Error(
        `Altana execute still PENDING after wait (callsId ${result.callsId}). Check the relay for the final status.`,
      );
    }
    if (!result.transactionHash) {
      throw new Error(
        `Altana execute CONFIRMED without a transactionHash (callsId ${result.callsId}).`,
      );
    }
    return result.transactionHash as Hash;
  }
}

function altanaClient(cfg: RouterConfig): Client {
  const network = cfg.chainId === 42220 ? CELO : CELO_SEPOLIA;
  // appCode puts our ERC-8021 builder tag on every Altana-path transaction
  // (grant, execute, revoke) as `altana,<builderTag>`. Without this the
  // session path bypasses the wallet-client withAttribution extension and
  // sends untagged. SDK ref: client.d.ts `appCode`, attribution.d.ts.
  return createClient({ chains: [network], defaultChainId: cfg.chainId, appCode: cfg.builderTag });
}

/**
 * Build an AltanaSigner from env config. Requires:
 * - ALTANA_ADMIN_PRIVATE_KEY: the wallet's admin key (never the session key)
 * - ALTANA_SESSION_KEY: the session key private key (grant side)
 * - ALTANA_SESSION_JSON: the serialized session from grantSession
 *
 * The admin key is only needed to deserialize the session on the agent side
 * it is kept here for the revoke path. The session structure also carries the
 * wallet address, so the admin key is not needed to reconstruct for execute;
 * the stored session JSON plus session key are sufficient. The admin key is
 * required for grant and revoke only.
 */
export function createAltanaSigner(cfg: RouterConfig): AltanaSigner {
  if (!cfg.altanaSessionKey || !cfg.altanaSessionJson) {
    throw new Error(
      'Altana signer needs ALTANA_SESSION_KEY and ALTANA_SESSION_JSON. Grant a session first with grantAltanaSession. See .env.example.',
    );
  }
  let stored: SerializedSession;
  try {
    stored = JSON.parse(cfg.altanaSessionJson) as SerializedSession;
  } catch {
    throw new Error('ALTANA_SESSION_JSON is not valid JSON. Set it to the output of serializeSession.');
  }
  const sessionSigner = signerFromPrivateKey(cfg.altanaSessionKey);
  const session = deserializeSession(stored, sessionSigner);
  const client = altanaClient(cfg);
  return new AltanaSigner(client, session, cfg.chainId, cfg.usdc);
}

/**
 * Grant a fresh capped session for the router wallet.
 * Call this once from a script or an admin route with the admin key funded
 * with CELO plus USDC. Persists are the caller's job: store the returned
 * serialized JSON and the session key you generated.
 */
export async function grantAltanaSession(opts: {
  cfg: RouterConfig;
  adminPrivateKey: `0x${string}`;
  sessionPrivateKey: `0x${string}`;
  walletAddress?: Address;
 dailyCap: bigint;
 feeToken?: Address;
  expirySecondsFromNow?: number;
}): Promise<{ walletAddress: Address; serialized: SerializedSession; keyId: string; transactionHash?: string }> {
  const { cfg } = opts;
  const client = altanaClient(cfg);
  const adminSigner = signerFromPrivateKey(opts.adminPrivateKey);
  const sessionSigner = signerFromPrivateKey(opts.sessionPrivateKey);

  // Counterfactual EIP-7702 wallet: createWallet sends nothing on-chain, it
  // just registers the address with the relay. If the caller already knows
  // the wallet address (e.g. it was created before), reuse it directly.
  const wallet: Wallet = opts.walletAddress
    ? { address: opts.walletAddress }
    : await client.createWallet({ signer: adminSigner });

  // Allowlist only the escrow and the payout token contracts. The agent
  // only ever needs to call createBounty / settleBounty / forceSettleBounty
  // on the escrow and ERC-20 transfer/approve surfaces on usdc.
  const allowedCalls = [
    { to: cfg.escrow },
    { to: cfg.usdc },
  ] as const;

  const result = await client.grantSession({
    wallet,
    signer: adminSigner,
    chainId: cfg.chainId,
    sessionSigner,
 feeToken: opts.feeToken ?? cfg.usdc,
    permissions: {
      calls: [...allowedCalls],
      spend: [{ token: cfg.usdc, limit: opts.dailyCap, period: 'day' }],
    },
    expiry: Math.floor(Date.now() / 1000) + (opts.expirySecondsFromNow ?? 86400 * 17),
  });

  if (result.status !== 'granted') {
    throw new Error('Altana grantSession returned status failed. Check result.legs for the failure reason.');
  }

  return {
    walletAddress: wallet.address,
    serialized: serializeSession(result),
    keyId: result.keyId,
    transactionHash: result.transactionHash,
  };
}

/**
 * Revoke a session. Uses the admin key. After this, the next execute from
 * the session key returns FAILED (it does not throw), so AltanaSigner will
 * surface the failure as an error and the router will stop dispatching.
 */
export async function revokeAltanaSession(opts: {
  cfg: RouterConfig;
  adminPrivateKey: `0x${string}`;
  sessionPrivateKey: `0x${string}`;
  sessionJson: string;
}): Promise<{ transactionHash?: string }> {
  const { cfg } = opts;
  const adminSigner = signerFromPrivateKey(opts.adminPrivateKey);
  const sessionSigner = signerFromPrivateKey(opts.sessionPrivateKey);
  const stored = JSON.parse(opts.sessionJson) as SerializedSession;
  const session = deserializeSession(stored, sessionSigner);
  const wallet: Wallet = { address: session.walletAddress };
  const client = altanaClient(cfg);

  const result = await client.revokeSession({
    wallet,
    signer: adminSigner,
    session,
    feeToken: cfg.usdc,
    chainId: cfg.chainId,
  });

  return { transactionHash: result.transactionHash };
}
