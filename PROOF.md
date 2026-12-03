# Verified Verity: PROOF of live mainnet activity

Product: Verity router, an agent that buys verified human answers over x402
and pays out over Stablecoin Corridors (Textile FX USDC to cNGN).

Tracks:
- Primary: Track 1 Stablecoin Corridors / Textile FX
- Co-primary: Track 4 Altana Smart Agentic Wallets
- Supporting: x402 A2A sale, ERC-8004 identity, ERC-8021 attribution

Chain: Celo Mainnet (42220) only for scored activity.

## Canonical addresses (Celo Mainnet)

- VerityEscrow: 0xfadc702a7c7da1bc1ca0c469c859ffdb5c71f0a6
- VerityReputation: 0x29bb83558cd52dc1001dcf76706dccb42f92752f
- Bounty cleanup policy: bounties are never deleted. Expired bounties with
  zero answers stay visible as Expired (Refundable) and anyone may call
  `refundExpired` to return the full escrow to the requester.
- Router / Privy server wallet (PayTo): 0xf6C95fE38eFbcBdf2Faffa4A21b256033CA84cD5
- ERC-8004 agent id: 9971
- ERC-8004 registry: 0x8004A169FB4a3325136EB29fA0ceB6D2e539a432
- Builder tag (ERC-8021, in tx calldata before first counted action): celo_b69952d23f53
- USDC (6 decimals): 0xcebA9300f2b948710d2653dD7B07f33A8B32118C
- USDT (6 decimals): 0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e
- cNGN (6 decimals): 0xF6829D7393dAe24509eb1E52eE8e572e2E271a4f
- Deployed app: https://verity-black-gamma.vercel.app

## Day 6 rehearsal loop, bounty 15 (COMPLETE on mainnet, 2026-11-30)

Status: full loop executed on mainnet. Rehearsal respondents were
router-funded throwaways, so this run proves the pipeline but does NOT
count as independent-user activity for scoring. The scored rerun uses
faucet- or friend-funded wallets.

Question: "What is the current price of maize in Kisumu?"

| Step | Result |
|---|---|
| Bounty created (router self-funded $0.05, 2 x $0.025, 24h deadline) | 0xf098b3977765788cc636f7ac7c781b1fcad1b5eb071e0cbae9b2b233fb1a289f |
| Answer 1, "85 KES" from 0x9Fa0A6E1F031609b7d97C3b7262a550b9C5CC82e | 0x0ff723a009447a947684afff996a915bf8610a9aa4c8f5426f3c645ef9653d0d (block 84169976) |
| Answer 2, "85 KES" from 0x07DDB5E553Ccdf30187Ff67a05cE0297Aae6E367 | 0x5b307517dfbff1df8c46a0d32f46c4b8a0d317a49194576436286eaebf352f57 (block 84169981) |
| Verify + settle (StubDecider consensus 2/2, confidence 10000, tagged) | 0x59a38b7fc8f2202c3622bca13f0745a2858fb5b72bfe768315710a095465ed99 (block 84170738, 2026-11-30T20:44:56Z, success) |
| USDC escrow payout to respondent A | 0.025 USDC, confirmed by balance read |
| USDC escrow payout to respondent B | 0.025 USDC, confirmed by balance read |
| Textile two-hop conversion | PENDING, correctly deferred: $0.05 batch below $1.00 firm-quote floor, settlement stands |

Post-run balances: router holds 1.219465 USDC and ~0.017 CELO.

## Track 1: Textile two-hop corridor evidence (live probes, 2026-11-30)

- No direct USDC to cNGN corridor on 42220 (`corridor_unavailable`). Path is
  USDC to USDT (hop 1), then USDT to cNGN (hop 2), each a tagged RFQ swap.
- `/preview` accepts $0.10 but `/rfq/request` rejects it. The binding floor
  is the firm-quote minimum: minSellAmount ~= 999070 units (~$1.00).
- USDC to USDT at $0.10: REJECTED with
  `sellAmount is below the RFQ minimum (999070 atomic units)`.
- USDC to USDT at $1.00: QUOTE OK, rfq_qFs7pf12FRI17rrM, buy 999678,
  expires 2026-11-30T20:07:36Z. No funds spent (quote only).
- USDT to cNGN at $1.00: passed size validation, rejected only on wallet
  balance (router holds 0 USDT), which confirms the size is acceptable.
- Code enforces TEXTILE_MIN_SELL = 1_000_000 units ($1.00) in
  `agents/router/textile.ts`. The verifier batches settled bounties to that
  floor before converting, and reports `{ pending }` without failing
  settlement below it.

### Rehearsal two-hop execution (COMPLETE on mainnet, 2026-11-30 ~21:17Z)

Sold 1.002 USDC from the router. All six transactions success. cNGN is
6 decimals like USDC, so 1451884379 units ~= 1451.88 cNGN (~NGNpegged).

| Step | Tx | Block |
|---|---|---|
| Hop 1 approval (USDC to Textile reactor) | 0xaca321d2a68e8dcf2ebab261e7baf5b66549d61b39d6b05bbfd44944c1482bd4 | 84172546 |
| Hop 1 swap USDC to USDT, tagged (rfq_Tfe67jMkjzKbSHG6, bought 1001675 USDT units) | 0x77562a4ad6911b3b5e748a8c48c761b9fa04c8e2279f22384baf404d9aeb92ac | 84172549 |
| Hop 2 approval (USDT to Textile reactor) | 0x09aa161101faa6e9094090636d189760795b8bb12307f9cdf577d159f573a801 | 84172554 |
| Hop 2 swap USDT to cNGN, tagged (rfq_Sco3KD9eEs_aK9Al, bought 1451884379 cNGN units) | 0x660b4fdbb785e684d90f8a9f2da21f8b9b9524b3841148f758cfc6aa7bf657ce | 84172557 |
| cNGN 725942189 to 0x9Fa0A6E1F031609b7d97C3b7262a550b9C5CC82e | 0x48f6534dd93b2b7915a5835f1412027d5c8c5324cf72b58b06533797db224bc8 | 84172562 |
| cNGN 725942189 to 0x07DDB5E553Ccdf30187Ff67a05cE0297Aae6E367 | 0x3630799341cfa00c919dbcab5610f3619f8b2640a16e6d6a84c87086310d8cb4 | 84172565 |

Caveat: both cNGN recipients are the router-funded rehearsal wallets, so
this proves the full mechanic (quote, tagged swaps, pro-rata transfers)
but does NOT yet count as payout to independent users. The scored rerun
repeats the same six steps to faucet- or friend-funded wallets.

### Scored-run Textile slots (to fill)

- Hop 1 + hop 2 + cNGN transfers to independent responders: PENDING
  (mechanic proven above; needs independent wallets + $1.00 settled batch)

## Track 1: buy leg (paid inference from tagged wallet)

- Status: code-complete (`agents/router/buy.ts`, capped by BUY_MAX_USDC),
  not yet executed on mainnet.
- Scored-run slots: buy API call receipt + tagged USDC transfer tx: PENDING.

## Track 4: Altana Smart Agentic Wallets

- Status: code-complete and mainnet-attempted. Signer, grant, revoke, and
  the landing-page Revoke button are implemented (`agents/router/altana.ts`,
  `scripts/altana-do-grant.mts`, `scripts/revoke-altana-session.mts`,
  `app/api/altana/revoke` + `components/AltanaRevoke.tsx`); 4/4 Altana unit
  tests pass. SDK pinned at 1.2.0 per the track update.
- Mainnet attempt (2026-12-01): wallet
  0xf4408c2921b39c59808385eC4D1148120B645C06 funded with 0.10 CELO
  (0x51078acd..., block 84175949, plus a 0.05 top-up). Grant failed with a
  priced error from the relay: first-time KeyStore registration needs about
  18.63 CELO, wallet holds 0.10. Nothing was spent on the failed attempt.
- Tooling fix kept: tsx cannot load the SDK's CJS graph
  (`ERR_PACKAGE_PATH_NOT_EXPORTED`); `scripts/ts-resolve-shim.mjs` resolves
  extensionless TS imports under native
  `node --experimental-strip-types --loader`, and the grant script prints
  keys before any network call so funds can never strand under lost keys.
- Scored-run slots: grant tx, capped session execution tx, revoke tx:
  PENDING (needs ~18.7 CELO funding; deferred by operator decision, Track 1
  submission proceeds without further CELO risk).

## x402 sale (A2A leg)

- `GET /api/ask?q=...` returns 402 without payment and 400 without `q`
  (verified live on the deployed app).
- The paid x402 leg that creates a bounty from an outside buyer is PENDING
  for the scored run (needs an external buyer wallet; router self-funded
  bounty 15 for the rehearsal instead).

## How to verify everything above

1. Look up bounty 15 on VerityEscrow
   (0xfadc702a7c7da1bc1ca0c469c859ffdb5c71f0a6): status Settled,
   2 responses received, requester = router.
2. Check each tx hash in the table on a Celo block explorer.
3. Read USDC balances of the two respondent addresses: 0.025 each.
4. Re-run the quote probe (costs nothing, no funds move):
   `node --import tsx scripts/day6-settle-direct.mts` is the settle path;
   quote probes live in `/tmp/day6-hop1-probe.mts` style one-off scripts.
5. Confirm attribution: tx calldata ends with the ERC-8021 suffix for
   `celo_b69952d23f53` (via `@celo/attribution-tags`), and PayTo equals
   the router wallet registered for x402 deals.

## Remaining for the scored run

- [ ] Top up router CELO via faucet (settle costs ~0.06 to 0.07 CELO at
      current 200+ gwei fees; router holds ~0.017).
- [ ] Two independent wallets (faucet- or friend-funded, never router-funded).
- [ ] Paid x402 `/api/ask` from an outside buyer to create the scored bounty.
- [ ] Settle from the router wallet (onlyVerifier = router).
- [ ] Accumulate $1.00 settled USDC (about twenty $0.05 bounties), then run
      the Textile two-hop and cNGN transfers.
- [ ] `TEXTILE_ENABLED=true` on Opus (already true locally).
- [ ] Altana grant, capped execution, and revoke on mainnet.
- [ ] Fill the PENDING slots above with real tx hashes.
