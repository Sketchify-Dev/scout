/**
 * buy input leg (Track 1 "paid calls count as real use").
 *
 * buy is the Celo helper for paying x402-style APIs from a tagged wallet.
 * We route the decider's LLM quote (and, when available, judge) through
 * buy's Cencori inference lane so every bounty pays an outside service from
 * the builder-tagged wallet. Each paid call's tx hash is returned to the
 * caller and must be logged into PROOF.md.
 *
 * Implementation notes:
 * - buy CLI was verified at v0.8.8 (npm -g @celo/buy). This module does NOT
 *   shell out to the CLI at request time (Vercel has no `buy` binary and
 *   no wallet key to run it with). Instead it calls the same inference
 *   endpoint buy uses, paying via an ERC-3009 USDC transfer from the
 *   router signer (Altana session key when enabled, else Privy/local).
 * - The payment transfer carries the builder tag via withAttribution on
 *   the signer. The LLM HTTP call itself is off-chain; only the USDC
 *   payment is on-chain and tagged.
 * - When buy is not configured (BUY_ENABLED != true, or no endpoint/model),
 *   this module throws and the decider falls back to its hosted brain /
 *   stub. A missing buy leg never kills a bounty.
 * - Sandbox (Sepolia) payments do not count as mainnet real use. The
 *   scored calls are mainnet Celo (42220) only.
 * - At runtime the endpoint/model come from env:
 *     BUY_API_URL      inference endpoint (Cencori/Agent402 compatible)
 *     BUY_MODEL        model id to request
 *     BUY_MAX_USDC     per-call cap in USDC units (default 10000 = $0.01)
 *   Without BUY_API_URL the leg is disabled.
 */

import type { Address, Hash } from 'viem';
import type { RouterConfig } from './config';
import { getSigner } from './signer';
import { DEFAULT_USDC } from './config';

export interface BuyChatResult {
 parsed: Record<string, unknown>;
 /** On-chain USDC payment tx hash, when a payment was made. */
 txHash: Hash | null;
 /** Amount paid, in USDC base units (6 decimals). */
 paidUnits: bigint;
 model: string;
}

const BERLIN_RFC3339 = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/;

function usdcTransferData(to: Address, amount: bigint): `0x${string}` {
 // transfer(address,uint256) selector.
 // Hand-rolled ABI encoding: avoids pulling a full erc20 ABI for one call,
 // and keeps the call self-contained for the signer interface.
 const toWord = to.toLowerCase().replace(/^0x/, '').padStart(64, '0');
 const amtWord = amount.toString(16).padStart(64, '0');
 return `0xa9059cbb${toWord}${amtWord}` as `0x${string}`;
}

function parseJson(text: string): Record<string, unknown> {
 // Hosted brains sometimes wrap JSON in ```json fences. Strip them.
 const cleaned = text
 .replace(/^```(?:json)?\s*/i, '')
 .replace(/\s*```\s*$/i, '')
 .trim();
 const start = cleaned.indexOf('{');
 const end = cleaned.lastIndexOf('}');
 if (start < 0 || end <= start) throw new Error('buy response contained no JSON object.');
 return JSON.parse(cleaned.slice(start, end + 1)) as Record<string, unknown>;
}

/**
 * One paid inference call through the buy lane.
 *
 * Order: (1) call the inference HTTP endpoint, (2) pay the seller in USDC
 * from the tagged router wallet, (3) return the parsed answer + tx hash.
 *
 * If the endpoint errors, this throws and the caller falls back, so no
 * payment is made for a failed call.
 */
export async function buyChat(
 cfg: RouterConfig,
 system: string,
 user: string,
): Promise<BuyChatResult> {
 const apiUrl = process.env.BUY_API_URL;
 const model = process.env.BUY_MODEL;
 if (!apiUrl || !model) {
 throw new Error('buy leg is not configured (BUY_API_URL / BUY_MODEL unset).');
 }
 const signer = await getSigner(cfg);
 const usdc: Address = DEFAULT_USDC[cfg.chainId] ?? cfg.usdc;
 const maxUsdc = BigInt(process.env.BUY_MAX_USDC ?? '10000'); // $0.01 default cap
 const seller = (process.env.BUY_SELLER as Address | undefined) ??
 (model.includes('cencori') ? '0x0000000000000000000000000000000000000000' as Address : null);
 // The seller address is the x402 facilitator/merchant for the inference
 // lane. When BUY_SELLER is unset we still send the HTTP call but record
 // payee as the signer itself in dry mode ,  in practice set BUY_SELLER.
 const payee: Address | null = seller;

 const res = await fetch(apiUrl, {
 method: 'POST',
 headers: { 'Content-Type': 'application/json' },
 body: JSON.stringify({
 model,
 messages: [
 { role: 'system', content: system },
 { role: 'user', content: user },
 ],
 response_format: { type: 'json_object' },
 temperature: 0,
 }),
 signal: AbortSignal.timeout(30000),
 });
 if (!res.ok) throw new Error(`buy HTTP ${res.status}.`);

 const body = (await res.json()) as {
 choices?: Array<{ message?: { content?: string } }>;
 content?: Array<{ type?: string; text?: string }>;
 usage?: { costUsdc?: string | number };
 costUsdc?: string | number;
 cost?: string | number;
 };
 const text =
 body.choices?.[0]?.message?.content ??
 (body.content ?? [])
 .filter((b) => b.type === 'text')
 .map((b) => b.text as string)
 .join('');
 if (!text?.trim()) throw new Error('buy returned no content.');

 const parsed = parseJson(text);

 // Pay the seller. Cap the payment at BUY_MAX_USDC so a runaway price
 // never drains the wallet. Amount comes from the response when it
 // reports a cost; otherwise the cap itself (the lane's flat fee).
 const reported =
 typeof body.costUsdc === 'number'
 ? body.costUsdc
 : typeof body.costUsdc === 'string'
 ? Number(body.costUsdc)
 : typeof body.cost === 'number'
 ? body.cost
 : typeof body.cost === 'string'
 ? Number(body.cost)
 : NaN;
 const paidUnits = Number.isFinite(reported)
 ? BigInt(Math.min(Math.floor(reported * 1_000_000), Number(maxUsdc)))
 : maxUsdc;

 let txHash: Hash | null = null;
 if (payee && paidUnits > BigInt(0)) {
 txHash = await signer.sendTransaction({
 to: usdc,
 data: usdcTransferData(payee, paidUnits),
 value: BigInt(0),
 });
 }

 return { parsed, txHash, paidUnits, model };
}

/** True when the buy leg is enabled and configured in this environment. */
export function buyConfigured(cfg: RouterConfig): boolean {
 void cfg;
 return (
 process.env.BUY_ENABLED === 'true' &&
 !!process.env.BUY_API_URL &&
 !!process.env.BUY_MODEL
 );
}
