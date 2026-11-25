import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Source invariants for the Day 6 fixes: Privy signTypedData is wired
// through RouterSigner, and the Textile payout runs two hops because
// no direct USDC->cNGN corridor exists on 42220 (probed 2026-11-25).
const signer = readFileSync(new URL('../agents/router/signer.ts', import.meta.url), 'utf8');
const textile = readFileSync(new URL('../agents/router/textile.ts', import.meta.url), 'utf8');
const verifier = readFileSync(new URL('../agents/router/verifier.ts', import.meta.url), 'utf8');

test('RouterSigner exposes optional signTypedData', () => {
 assert.ok(signer.includes('signTypedData?'), 'signer interface must expose signTypedData');
 assert.ok(signer.includes('SignTypedDataParameters'), 'must type via viem SignTypedDataParameters');
});

test('PrivySigner plumbs createViemAccount signTypedData', () => {
 assert.ok(signer.includes('account.signTypedData'), 'PrivySigner must pass the account signTypedData through');
 assert.ok(signer.includes('this.signTypedData = signTypedData'), 'PrivySigner must store it');
});

test('Textile leg documents the missing USDC to cNGN corridor', () => {
 assert.ok(textile.includes('corridor_unavailable'), 'must document the probed corridor gap');
 assert.ok(textile.includes('USDC->USDT then USDT->cNGN'), 'must describe the two-hop path');
});

test('payRespondersInCNGN runs USDC to USDT hop first', () => {
 assert.ok(textile.includes('hop1Quote'), 'two-hop must request the USDC->USDT quote');
 assert.ok(textile.includes('buyToken: TOKENS_42220.USDT'), 'hop 1 must buy USDT');
 assert.ok(textile.includes('sellToken: TOKENS_42220.USDT'), 'hop 2 must sell USDT');
 assert.ok(textile.includes('usdtAmount < TEXTILE_MIN_SELL'), 'must guard hop 2 minimum');
});

test('verifier surfaces the hop 1 swap tx', () => {
 assert.ok(verifier.includes('hop1SwapTx'), 'verifier outcome must carry hop1SwapTx');
 assert.ok(verifier.includes('result.hop1?'), 'verifier must read result.hop1');
});

test('Textile error names Privy as the supported path', () => {
 assert.ok(textile.includes('PrivySigner and LocalSigner provide it'), 'error must name the supported signers');
 assert.ok(textile.includes('Run the Textile leg under Privy'), 'error must point at the Privy path');
});
