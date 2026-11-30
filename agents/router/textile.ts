import { concat, encodeFunctionData, erc20Abi, type Address, type Hex } from 'viem';
import { toDataSuffix } from '@celo/attribution-tags';
import { publicClientFor } from './clients';
import type { RouterConfig } from './config';
import type { RouterSigner } from './signer';

/**
 * Textile FX payout leg for Stablecoin Corridors track.
 *
 * After verifyBounty settles in USDC, we convert to cNGN via Textile RFQ
 * and pay responders in cNGN. Textile is REST only, no SDK.
 *
 * Docs: https://fx-docs.textilecredit.com/api/v2/rfq.html
 * Base: https://api.textilecredit.com/v2
 *
 * Key constraints from research:
 * - Corridor reality (probed live 2026-11-25): there is NO direct USDC->cNGN
 * corridor on 42220. Only USDT->cNGN plus USDC->USDT exist. The payout leg
 * therefore runs two hops: USDC->USDT then USDT->cNGN (payRespondersInCNGN).
 * Small bounties cannot convert individually. We batch: accumulate
 *   settled USDC until >= $1, then convert once and split cNGN pro-rata.
 * - Quotes live ~26s (expiresAt). Client timeout must be 75s.
 * - Taker proof: EIP-712 TakerControl, nonce 32 random bytes, issuedAt ms,
 *   must be within 60s. Use local signer only (PrivateKey account can sign
 *   typed data). Privy account: need to check if createViemAccount supports
 *   signTypedData, otherwise TEXTILE requires local key on Sepolia or a
 *   Privy signing extension on mainnet.
 * - Attribution: append toDataSuffix(builderTag) to swap.data, do NOT use
 *   includeAttribution (keyless quotes return no suffix).
 * - Approval must confirm before swap (reactor pulls via Permit2, same block
 *   can revert).
 * - cNGN is 6 decimals on Celo (not 18 like wFIAT). See token table below.
 * - No Celo testnet corridor. Test on BSC testnet 97 or mainnet with small size.
 */

export const TEXTILE_API = 'https://api.textilecredit.com/v2';

export const TOKENS_42220 = {
    USDT: '0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e' as Address,
    USDC: '0xcebA9300f2b948710d2653dD7B07f33A8B32118C' as Address,
    cNGN: '0xF6829D7393dAe24509eb1E52eE8e572e2E271a4f' as Address,
};

export const TOKEN_DECIMALS: Record<string, number> = {
    USDT: 6,
    USDC: 6,
    cNGN: 6,
};

export const TEXTILE_MIN_SELL = BigInt(1_000_000); // $1.00. Probed 2026-11-30: /rfq/request rejects below minSellAmount ~= 999070 units (/preview accepts smaller sizes but is not binding). Verifier batches settled bounties to this before converting.

export interface TextileQuote {
    rfqId: string;
    claimToken: string;
    status: string;
    quote: {
        sellAmount: string;
        buyAmount: string;
        feeAmount: string;
        takerPays: string;
        rateRay: string;
        expiresAt: string;
        orderDeadline: string;
        reactor: Address;
        taker: Address;
    };
    transactions: {
        approval: { to: Address; data: Hex; value: string; chainId: number };
        swap: { to: Address; data: Hex; value: string; chainId: number };
    };
}

export interface TextilePayoutResult {
    rfqId: string;
    approvalTx: string;
    swapTx: string;
    buyAmount: string; // cNGN units (6 decimals)
    sellAmount: string;
}

const TAKER_CONTROL_TYPES = {
    TakerControl: [
        { name: 'taker', type: 'address' },
        { name: 'chainId', type: 'uint256' },
        { name: 'nonce', type: 'bytes32' },
        { name: 'issuedAt', type: 'uint256' },
    ],
} as const;

const TAKER_CONTROL_DOMAIN = {
    name: 'Textile Taker Control',
    version: '1',
    chainId: 42220,
} as const;

/**
 * Build TakerControl proof. The signer must support signTypedData.
 * PrivySigner (createViemAccount) and LocalSigner expose it. AltanaSigner
 * does not: its SDK only signs app digests via signOrderTypedData, which
 * yields an ERC-1271 wrapped signature the Textile verifier rejects.
 * Run the Textile leg under Privy, or add Altana-aware proof signing.
 */
export type TypedDataSigner = RouterSigner & { signTypedData?: Function };

export async function buildTakerProof(signer: TypedDataSigner) {
 if (typeof signer.signTypedData !== 'function') {
 throw new Error(
 'Textile takerProof requires signTypedData on the signer. ' +
 'PrivySigner and LocalSigner provide it. AltanaSigner does not: ' +
 'its SDK signs only app digests via signOrderTypedData, which produces ' +
 'an ERC-1271 wrapped signature the Textile verifier rejects. ' +
 'Run the Textile leg under Privy, or add Altana-aware proof signing.',
 );
 }
    const nonce = Buffer.alloc(32);
    crypto.getRandomValues(nonce);
    const issuedAt = BigInt(Date.now());
    const signature = await signer.signTypedData({
        domain: TAKER_CONTROL_DOMAIN,
        types: TAKER_CONTROL_TYPES,
        primaryType: 'TakerControl',
        message: {
            taker: signer.address,
            chainId: BigInt(42220),
            nonce: `0x${nonce.toString('hex')}` as `0x${string}`,
            issuedAt,
        },
    });
    return { nonce: `0x${nonce.toString('hex')}`, issuedAt: Number(issuedAt), signature };
}

/**
 * Request a firm RFQ quote. Keyless, wallet only.
 * Client timeout 75s per docs (shorter discards quote).
 */
export async function requestQuote(opts: {
    cfg: RouterConfig;
    signer: TypedDataSigner;
    sellToken: Address;
    buyToken: Address;
    sellAmount: bigint;
}): Promise<TextileQuote> {
    const { cfg, signer, sellToken, buyToken, sellAmount } = opts;
    const takerProof = await buildTakerProof(signer);

    const res = await fetch(`${TEXTILE_API}/rfq/request`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
            chainId: 42220,
            sellToken,
            buyToken,
            sellAmount: sellAmount.toString(),
            taker: signer.address,
            takerProof,
        }),
        signal: AbortSignal.timeout(75_000),
    });

    if (!res.ok) {
        const text = await res.text();
        throw new Error(`Textile RFQ failed ${res.status}: ${text}`);
    }
    const json = await res.json();
    if (json.data?.status === 'no_quote') {
        throw new Error('Textile returned no_quote (no maker liquidity at this size).');
    }
    return json.data as TextileQuote;
}

/**
 * Execute a quoted swap: approve then swap, with ERC-8021 tag on swap.data.
 * Approves quote.takerPays (fee inclusive). Waits for approval confirm
 * before sending swap (Permit2 pull can revert same block).
 */
export async function executeQuote(opts: {
    cfg: RouterConfig;
    signer: RouterSigner;
    quote: TextileQuote;
    builderTag: string;
}): Promise<TextilePayoutResult> {
    const { cfg, signer, quote, builderTag } = opts;
    const client = publicClientFor(cfg);

    // Re-check expiry before sending anything.
    if (Date.now() > Date.parse(quote.quote.expiresAt) - 5000) {
        throw new Error('Textile quote expired before execution. Request a fresh quote.');
    }

    const approvalTx = await signer.sendTransaction({
        to: quote.transactions.approval.to,
        data: quote.transactions.approval.data,
    });
    await client.waitForTransactionReceipt({ hash: approvalTx });

    if (Date.now() > Date.parse(quote.quote.expiresAt) - 3000) {
        throw new Error('Textile quote expired after approval. Do not send swap.');
    }

    const taggedSwapData = concat([
        quote.transactions.swap.data,
        toDataSuffix(builderTag),
    ]) as Hex;

    const swapTx = await signer.sendTransaction({
        to: quote.transactions.swap.to,
        data: taggedSwapData,
        value: BigInt(quote.transactions.swap.value),
    });
    await client.waitForTransactionReceipt({ hash: swapTx });

    // Optional: submit tx hash to Textile (idempotent).
    try {
        await fetch(`${TEXTILE_API}/rfq/${quote.rfqId}/submit`, {
            method: 'POST',
            headers: {
                'content-type': 'application/json',
                'X-Rfq-Claim': quote.claimToken,
            },
            body: JSON.stringify({ txHash: swapTx }),
        });
    } catch {
        // Submit is best effort, swap already settled on chain.
    }

    return {
        rfqId: quote.rfqId,
        approvalTx,
        swapTx,
        buyAmount: quote.quote.buyAmount,
        sellAmount: quote.quote.sellAmount,
    };
}

/**
 * Transfer cNGN (6 decimals) to a recipient. Uses the same signer, so
 * ERC-8021 attribution via withAttribution applies automatically.
 */
export async function transferCNGN(opts: {
    cfg: RouterConfig;
    signer: RouterSigner;
    to: Address;
    amount: bigint;
}): Promise<string> {
    const { cfg, signer, to, amount } = opts;
    const data = encodeFunctionData({
        abi: erc20Abi,
        functionName: 'transfer',
        args: [to, amount],
    });
    const txHash = await signer.sendTransaction({
        to: TOKENS_42220.cNGN,
        data,
    });
    await publicClientFor(cfg).waitForTransactionReceipt({ hash: txHash });
    return txHash;
}

/**
 * Full payout: quote (sell USDC/USDT -> buy cNGN), execute swap with tag,
 * then split buyAmount pro-rata to responders and transfer each share.
 *
 * Caller must ensure sellAmount >= TEXTILE_MIN_SELL (1 USDT).
 * For $0.05 bounties, accumulate settled USDC in the router wallet until
 * the batch reaches $1, then call this once.
 */
export async function payRespondersInCNGN(opts: {
    cfg: RouterConfig;
    signer: TypedDataSigner;
    sellToken: Address;
    sellAmount: bigint;
    responders: Array<{ address: Address; weight: bigint }>; // weight = share of total
}): Promise<{
    conversion: TextilePayoutResult;
 hop1?: TextilePayoutResult;
    transfers: Array<{ to: Address; amount: bigint; txHash: string }>;
}> {
    const { cfg, signer, sellToken, sellAmount, responders } = opts;

    if (sellAmount < TEXTILE_MIN_SELL) {
        throw new Error(
            `Textile min sell is 1.00 token (1000000 units). Got ${sellAmount}. ` +
            'Batch settled bounties until the total reaches $1 before converting.',
        );
    }

 // Two-hop when the caller sells USDC: no USDC->cNGN corridor exists on
 // 42220 (probed 2026-11-25, USDC->cNGN returns corridor_unavailable).
 // USDC->USDT then USDT->cNGN, each with its own tagged RFQ.
 if (sellToken.toLowerCase() === TOKENS_42220.USDC.toLowerCase()) {
 const hop1Quote = await requestQuote({
 cfg,
 signer,
 sellToken: TOKENS_42220.USDC,
 buyToken: TOKENS_42220.USDT,
 sellAmount,
 });
 const hop1 = await executeQuote({
 cfg,
 signer,
 quote: hop1Quote,
 builderTag: cfg.builderTag,
 });
 const usdtAmount = BigInt(hop1.buyAmount);
 if (usdtAmount < TEXTILE_MIN_SELL) {
 throw new Error(
 `Hop 1 (USDC->USDT) yielded only ${usdtAmount} USDT units, below the ` +
 '1.00 USDT minimum for hop 2 (USDT->cNGN). Fund a larger batch.',
 );
 }
 const hop2Quote = await requestQuote({
 cfg,
 signer,
 sellToken: TOKENS_42220.USDT,
 buyToken: TOKENS_42220.cNGN,
 sellAmount: usdtAmount,
 });
 const conversion = await executeQuote({
 cfg,
 signer,
 quote: hop2Quote,
 builderTag: cfg.builderTag,
 });
 const totalWeight = responders.reduce((s2, r) => s2 + r.weight, BigInt(0));
 const buyAmount = BigInt(conversion.buyAmount);
 const transfers: Array<{ to: Address; amount: bigint; txHash: string }> = [];
 for (const r of responders) {
 const amount = (buyAmount * r.weight) / totalWeight;
 if (amount === BigInt(0)) continue;
 const txHash = await transferCNGN({ cfg, signer, to: r.address, amount });
 transfers.push({ to: r.address, amount, txHash });
 }
 return {
 conversion: { ...conversion, sellAmount: sellAmount.toString() },
 hop1: { rfqId: hop1.rfqId, approvalTx: hop1.approvalTx, swapTx: hop1.swapTx, buyAmount: hop1.buyAmount, sellAmount: hop1.sellAmount },
 transfers,
 };
 }


    const quote = await requestQuote({
        cfg,
        signer,
        sellToken,
        buyToken: TOKENS_42220.cNGN,
        sellAmount,
    });

    const conversion = await executeQuote({
        cfg,
        signer,
        quote,
        builderTag: cfg.builderTag,
    });

    const totalWeight = responders.reduce((s, r) => s + r.weight, BigInt(0));
    const buyAmount = BigInt(conversion.buyAmount);
    const transfers: Array<{ to: Address; amount: bigint; txHash: string }> = [];

    for (const r of responders) {
        const amount = (buyAmount * r.weight) / totalWeight;
        if (amount === BigInt(0)) continue;
        const txHash = await transferCNGN({ cfg, signer, to: r.address, amount });
        transfers.push({ to: r.address, amount, txHash });
    }

    return { conversion, transfers };
}
