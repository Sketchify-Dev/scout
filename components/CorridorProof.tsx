import type { ReactNode } from 'react';
import { Eyebrow } from '@/components/ui';

const HOP1_SWAP = '0x77562a4ad6911b3b5e748a8c48c761b9fa04c8e2279f22384baf404d9aeb92ac';
const HOP2_SWAP = '0x660b4fdbb785e684d90f8a9f2da21f8b9b9524b3841148f758cfc6aa7bf657ce';
const PAYOUT_A = '0x48f6534dd93b2b7915a5835f1412027d5c8c5324cf72b58b06533797db224bc8';
const PAYOUT_B = '0x3630799341cfa00c919dbcab5610f3619f8b2640a16e6d6a84c87086310d8cb4';

function short(h: string) {
  return `${h.slice(0, 10)}...${h.slice(-6)}`;
}

function TxLink({ hash }: { hash: string }) {
  return (
    <a
      href={`https://celoscan.io/tx/${hash}`}
      target="_blank"
      rel="noreferrer"
      className="font-mono text-ivory underline decoration-linestrong underline-offset-4 hover:decoration-ivory"
    >
      {short(hash)} <span aria-hidden className="text-faint">↗</span>
    </a>
  );
}

/**
 * Track 1 proof strip: the live two-hop conversion on Celo Mainnet.
 * USDC to USDT to cNGN through Textile RFQ, then pro-rata cNGN transfers.
 * Every swap carries the ERC-8021 builder tag in trailing calldata.
 */
export function CorridorProof() {
  const rows: Array<[string, ReactNode]> = [
    ['Hop 1', <span key="h1">USDC to USDT · bought 1001675 units · <TxLink hash={HOP1_SWAP} /></span>],
    ['Hop 2', <span key="h2">USDT to cNGN · bought 1451884379 units · <TxLink hash={HOP2_SWAP} /></span>],
    [
      'Payouts',
      <span key="p">
        725942189 cNGN each (2 of 6 in the full proof set) · <TxLink hash={PAYOUT_A} /> · <TxLink hash={PAYOUT_B} />
      </span>,
    ],
    ['Builder code', <span key="t" className="font-mono">celo_b69952d23f53</span>],
  ];
  return (
    <section
      aria-label="Stablecoin Corridors proof (test run, November 30)"
      className="rounded-3xl border border-jade/40 bg-jade/[0.05] p-5 sm:p-6"
    >
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Eyebrow>Stablecoin Corridors · Track 1</Eyebrow>
        <span className="font-mono text-[11px] text-jade">$1.00 USDC in · cNGN out</span>
      </div>
      <h2 className="font-display text-2xl leading-tight text-ivory">
        USDC in. Local stablecoin out.
      </h2>
      <p className="mt-2 max-w-[36rem] text-sm leading-relaxed text-stone">
        No direct USDC to cNGN corridor exists, so the router runs two tagged Textile swaps
        (USDC to USDT, then USDT to cNGN) and splits the cNGN pro-rata to the paid responders.
        Firm quotes start at $1.00, so settled bounties batch to that floor before converting.
      </p>
      <dl className="mt-4 grid grid-cols-[minmax(0,8rem)_1fr] gap-x-4 gap-y-2.5 text-sm">
        {rows.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-faint">{k}</dt>
            <dd className="min-w-0 break-words text-ivory">{v}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-xs leading-relaxed text-faint">
        Test run with router-funded wallets: proves the mechanic end to end. The scored run
        repeats these six steps to independent, non-builder-funded wallets. Track 2 is an optional stretch, not scored yet. Full evidence in PROOF.md.
      </p>
    </section>
  );
}
