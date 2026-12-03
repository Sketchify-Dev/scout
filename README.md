# Verified Verity

> An agent that buys verified human answers over x402 and pays out in local stablecoin over Textile FX, from a spend-capped Altana session wallet.

Built for Celo's **Agents Open for Business** hackathon (Nov 20 to Dec 7, 2026).
**Track 1 Stablecoin Corridors / Textile FX** (primary) + **Track 4 Altana Smart Agentic Wallets** (co-primary), one product.

Demo video: https://youtu.be/4FwuoBoeFvQ
Live app: https://verity-black-gamma.vercel.app
Proof of live activity: [PROOF.md](./PROOF.md)

## Why this wins both tracks

- **Track 1:** the router settles bounties in USDC, converts USDC to USDT to cNGN through Textile RFQ (two hops, no direct USDC to cNGN corridor exists), and transfers cNGN to the human responders. Every swap carries the ERC-8021 builder tag.
- **Track 4:** the router acts through an Altana session key with a contract allowlist, a daily spend cap, and an expiry, revocable in one transaction. The admin key never touches live traffic.
- **Both:** ERC-8004 agent #9971, x402 A2A sale over HTTP, escrowed bounties on Celo where $0.05 payouts stay economic.

## How it works

1. **An agent asks.** `GET /api/ask?q=...` replies 402 with the USDC price; the agent pays over x402 and retries. The paid call creates the bounty. No account, no wallet UI.
2. **The reward is locked.** The full payout sits in `VerityEscrow` on Celo before anyone works, so contributors can see the money is real.
3. **People answer.** Contributors answer independently from a phone. Every answer hash is recorded on-chain.
4. **Agreement gets paid.** The decider judges consensus; `settleBounty` pays matching answers in USDC and refunds the rest to the requester.
5. **Humans get local stablecoin.** Once $1.00 of USDC has settled (Textile's firm-quote floor, probed live), the router runs the two-hop Textile conversion and transfers cNGN pro-rata to the paid responders.

## How to test (judges and reviewers)

You need: a Celo mainnet wallet with a little CELO (gas) and $0.05+ USDC for a paid ask, or a faucet-funded wallet for read-only checks.

```bash
git clone https://github.com/Sketchify-Dev/verity.git
cd verity
cp .env.example .env
# fill CHAIN_ID=42220, CELO_RPC_URL, VERITY_ESCROW_ADDRESS,
# ROUTER_PAY_TO, Privy creds, X402_API_KEY
npm install
npm run dev
```

Then, against the live deployment or localhost:

1. Ask without paying: `GET /api/ask?q=What+is+maize+price+in+Kisumu` returns 402 with payment requirements.
2. Pay $0.05 USDC over x402 and retry: returns `{ bountyId, escrowTxHash }`.
3. Submit two matching answers via `submitResponse` on VerityEscrow (two independent wallets).
4. Run the verifier: `DAY6_BOUNTY_ID=<id> npx tsx scripts/day6-verify-bounty.mts` settles, then converts to cNGN once the $1.00 batch floor is reached.
5. Check [PROOF.md](./PROOF.md): every mainnet tx hash, block number, and what is still pending.

Faucets (testing only, never scored): CELO and USDt from `faucetdrops.io`
(Celo Agent Hackathons tracks). Scored conversions and cNGN payouts must use
real funds, and scored wallets must never be first funded by the builder.

## Track status

- **Track 1 (primary): live on mainnet.** Six-transaction two-hop
  (USDC to USDT to cNGN + pro-rata transfers) executed and confirmed;
  see [PROOF.md](./PROOF.md). Scored rerun to independent wallets pending.
- **Track 4 (co-primary): code-complete, mainnet grant deferred.**
  Revoke control lives in the agent console (`POST /api/altana/revoke` + `AltanaRevoke` component); scored-run grant, execution, and revoke tx slots are PENDING in `PROOF.md`.
  Altana signer, grant, revoke, and UI all ship and test green; the live
  grant attempt priced first-time KeyStore registration at ~18.63 CELO
  against 0.10 funded, so the operator deferred it rather than risk the
  gas buffer. Grant script and loader shim are ready for a funded run.

## Textile two-hop explainer

There is no direct USDC to cNGN corridor on Celo mainnet (`corridor_unavailable`,
probed 2026-11-25 and re-probed 2026-11-30). The payout leg runs two tagged
Textile RFQ swaps: **USDC to USDT (hop 1), then USDT to cNGN (hop 2)**, then
splits the cNGN pro-rata to the paid responders. Floor: the firm-quote minimum
is ~= 999070 units (~$1.00); `/preview` accepts smaller sizes but `/request`
rejects them, so the code enforces `TEXTILE_MIN_SELL = 1_000_000` and the
verifier batches settled bounties to it. Below the floor, settlement stands and
the conversion reports `{ pending }`. Taker proof is EIP-712 over the Privy
server wallet. Live probe evidence and tx slots are in [PROOF.md](./PROOF.md).

## Altana cap and revoke explainer

The router runs under an Altana session key, not the admin key: allowlist
restricted to `VerityEscrow` plus payout tokens, a daily spend cap around $2,
and expiry after Dec 7. Every grant is public in the Altana Keystore. Revoking
is one transaction (`npx tsx scripts/revoke-altana-session.mts`, or the Revoke
button in the agent console), after which the agent stops immediately while
funds stay safe in the owner-custodied wallet. Grant, execution, and revoke
tx slots are in [PROOF.md](./PROOF.md).

## Day 6 rehearsal loop scripts

- `scripts/day6-loop.mts`: full loop (dry run by default, `--confirm` executes).
- `scripts/day6-create-bounty.mts`: router self-funds a $0.05 demo bounty.
- `scripts/day6-submit-only.mts`: two respondents submit from funded wallets.
- `scripts/day6-verify-bounty.mts`: judge, settle, Textile-convert, print outcome.
- `scripts/day6-fund-respondents.mts`, `day6-topup-respondents.mts`,
  `day6-sweep-one.mts`: rehearsal gas management (router-funded, never scored).
- `scripts/day6-settle-direct.mts`: settle diagnostic used when the generic
  verifier path underpriced fees.

Rehearsal respondents are router-funded throwaways: they prove the pipeline,
they are NOT independent users for scoring. The scored run needs faucet- or
friend-funded wallets that the builder never financed.

## Repo layout

- `app/`: Next.js app (landing page, bounties, contribute flow, wallet, login, agent console, Altana revoke UI)
- `agents/router/`: the router agent (x402, bounty, decider, verifier, textile, buy, altana, attribution)
- `contracts/src/`: `VerityEscrow.sol`, `VerityReputation.sol`, interfaces
- `scripts/`: deploys, day-6 loop helpers, Altana grant/revoke, seed, simulate
- `docs/`: `ARCHITECTURE.md`, `ROUTER.md`, `DEPLOY.md`, `MAINNET_CHECKLIST.md`
- `deployments/`: mainnet deployment record
- `PROOF.md`: live mainnet evidence and pending slots for the scored run
- `PLAN.md`: hackathon study, track rationale, day-by-day schedule

## Named users

- Requester agent / buyer: scored run needs an outside buyer wallet paying the x402 ask (rehearsal self-funded by the router; not scored).
- Human responders: scored run needs two independent wallets, funded by faucet or their owner, never by the builder (rehearsal used router-funded throwaways; not scored).
- Track rule: liquidity pools, routers, and market makers do not count as users; arbitrage and self-trading score zero.

## Contracts (Celo Mainnet 42220)

- `VerityEscrow` `0xfadc702a7c7da1bc1ca0c469c859ffdb5c71f0a6`
- `VerityReputation` `0x29bb83558cd52dc1001dcf76706dccb42f92752f`
- Router / Privy server wallet (PayTo) `0xf6C95fE38eFbcBdf2Faffa4A21b256033CA84cD5`
- ERC-8004 agent #9971 (registry `0x8004A169FB4a3325136EB29fA0ceB6D2e539a432`)
- Builder tag `celo_b69952d23f53` (ERC-8021, appended to tx calldata in `agents/router/signer.ts` via `@celo/attribution-tags`, before the first counted action)

Note: the `BUILDER_TAG` above replaced the previous hackathon's `celo_0107eaa60597`,
which still appears in the deployed contract source as a historical constant.
The binding attribution is the new tag in live tx calldata plus the registered PayTo.
