/**
 * Day 6 rehearsal: single-address CELO sweep back to the router
 * (run: SWEEP_FROM=0x.. SWEEP_AMOUNT=0.012 npx tsx scripts/day6-sweep-one.mts).
 * REHEARSAL ONLY: router-funded wallet, never scored.
 */
process.loadEnvFile('.env');

import { createPublicClient, createWalletClient, http, parseEther } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { celo } from 'viem/chains';
import { getConfig } from '../agents/router/config';

const fromKey = process.env.SWEEP_FROM_KEY ?? '';
const amount = process.env.SWEEP_AMOUNT ?? '0.012';
if (!/^0x[0-9a-fA-F]{64}$/.test(fromKey)) throw new Error('Set SWEEP_FROM_KEY to the respondent private key.');
const keys = (process.env.DAY6_RESPONDENT_KEYS ?? '').split(',').map((s) => s.trim()).filter(Boolean);
const key = keys.find((k) => privateKeyToAccount(k as `0x${string}`).address.toLowerCase() === privateKeyToAccount(fromKey as `0x${string}`).address.toLowerCase());
void key;

const cfg = getConfig();
const pub = createPublicClient({ chain: celo, transport: http(cfg.rpcUrl) });
const acct = privateKeyToAccount(fromKey as `0x${string}`);
const w = createWalletClient({ account: acct, chain: celo, transport: http(cfg.rpcUrl) });
const h = await w.sendTransaction({ to: cfg.payTo, value: parseEther(amount) });
await pub.waitForTransactionReceipt({ hash: h });
console.log(`swept ${acct.address} -> router: ${h}`);
console.log('router CELO now:', (Number(await pub.getBalance({ address: cfg.payTo })) / 1e18).toFixed(6));
