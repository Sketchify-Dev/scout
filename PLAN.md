# Verified Verity - PLAN for Agents Open for Business (Celo, Nov 20 to Dec 7)

## Decision locked

Rebuild Verity, do not start fresh. Enter **Track 1 Stablecoin Corridors (Textile FX, $2,000)** as primary and **Track 4 Altana Smart Agentic Wallets ($1,000 + XP)** as co-primary, from one product. Add **Track 2 Agent Vault ($1,000)** only if time remains after Track 1 and 4 ship. Skip **Track 3 Self Agent ID** entirely.

## Why this, and why not the others

### Why rebuild Verity

Verity already has what won last time and what this hackathon requires:

- x402 selling over HTTP (`GET /api/ask`, 402 then paid retry, settle before bounty).
- `VerityEscrow` live on Celo mainnet (`0xfadc702a7c7da1bc1ca0c469c859ffdb5c71f0a6`) with bounty, response hashes, consensus settle, force settle, and a `humanRegistry` seam.
- ERC-8004 identity registered (agent #9971, `deployments/erc8004-42220.json`).
- ERC-8021 attribution wired at the wallet client (`agents/router/signer.ts`, `withAttribution`), proven on chain.
- Live demo at verity-black-gamma.vercel.app, demo video, honest trust model docs.
- Human payout flow for about $0.05, which is exactly the micro payout that only works on Celo.

Starting fresh would throw away the escrow, identity, attribution proof, and demo, and force a rebuild of the hardest parts (x402 settlement, escrow, attribution) in 12 days.

### Why Track 1 (Textile) is primary

- Biggest prize: $1,000 / $600 / $400.
- Best fit: Verity already pays humans. The only change is paying them in local stablecoin (cNGN) via a Textile FX conversion instead of USDC. That is the track's core example (freelancer payouts, household bill pay in naira) with minimal new code.
- The requirement is concrete and checkable: at least one tagged Textile conversion on mainnet in the product flow, plus a local stable payment reaching a recipient outside the team, plus ERC-8004 (already done).
- The user is in Nigeria, cNGN is the listed corridor, and a friend counts as an outside recipient if their wallet is not funded by the team (see Independent users below).

### Why Track 4 (Altana) is co-primary

- Verity's router wallet pays out of one wallet. Altana governs exactly that: a wallet the owner keeps custody of, with a session key that has a spend cap, contract allowlist, and expiry, enforced on chain and revocable in one tx, with every grant in the public Keystore.
- The Altana integration is a wallet and permissions swap, not a product rewrite: fund an Altana wallet, grant the router a session key limited to `VerityEscrow` with a daily cap, pay bounties from it.
- Judged 25/25/25/25 (execution, value prop, traction, named user), same shape as Track 1, so one demo serves both.
- Altana XP is on chain verified and counts for the Prezenti Frontier grant record (applications close Dec 29). Review XP (5,000 each, up to 10 per team) is nearly free additional income, see Day 8.

### Why Track 3 (Self Agent ID) is skipped, with proof

- The builder has no chip passport and cannot get one before Dec 7. Self mainnet requires an NFC e-passport. NIN card and voter's card are not accepted.
- Confirmed in the hackathon Telegram: a Nigerian solo builder asked the same question, the mod confirmed Self Agent ID is required **only** for the Verified Agent Payments track, and pointed to the supported countries page. So Track 3 is out, but the other tracks are not affected.
- The escrow's `humanRegistry` seam stays at zero (gate off). Do not wire Self into the product. Document this in the README so judges do not assume a missing integration.

### Why Track 2 (Agent Vault) is optional third

- The mod also confirmed the Self Agent ID form field is no longer required for Agent Vault. The Agent Vault track needs: sign in or check out on one regular website through Agent Vault, one x402 payment via Celo facilitator, a spending limit in Agent Vault with the demo showing what happens at the limit, agent never sees card or password, ERC-8004, and a public X post tagging @selfxyz and @Celo.
- Verity does not browse websites today, so this is new work (Playwright SDK or MCP integration). Only do it if Track 1 and 4 are live and tagged before Dec 1. A sign in flow alone satisfies the website requirement, no card checkout needed.

## Product definition (one sentence)

Verity lets an agent hire a verified human to look at something for five cents, and pays that human in naira (cNGN) on Celo from a capped Altana wallet, so a Nigerian micro earner gets paid in the money they actually spend.

## The named user

First named user: a friend in Nigeria who answers bounties from a phone and receives cNGN. Second named user (buyer side): one real buyer agent, a friend's agent or a public x402 client, that pays $0.05 over x402 for a verified local price check (example: maize price in a Nigerian market, the exact use case in the current router docs). Both are outside the team. Name them in the submission with wallet addresses and how they were reached, because the FAQ says new users are welcome if you say who they are and how you reached them.

## Architecture after rebuild

```
Buyer agent --x402 USDC--> Verity router (/api/ask) --createBounty--> VerityEscrow (mainnet)
                                                          |                 ^
                                                          |                 | answers
                                                          v                 |
                                              human responders (phone) ----
                                                          |
                                                          v
                              Textile FX conversion USDt/USDC -> cNGN (tagged swap.data)
                                                          |
                                                          v
                                              cNGN payout to responder wallet
                                                          |
                                                          v
                              Altana session key pays router txs under daily cap + allowlist
```

New pieces on top of existing Verity:

1. **Textile payout leg** (`agents/router/textile.ts`): RFQ quote with wallet only (no API key, so the builder's tag is the only attribution on `transactions.swap.data`), execute swap, then transfer cNGN to the responder. wFIAT and cNGN use 18 decimals, USDt/USDC use 6. Handle decimals per token, never assume 6.
2. **Altana wallet leg** (`agents/router/altana.ts`): router signs through an Altana session key. Allowlist is `VerityEscrow` plus the cNGN/USDC token contracts the payout touches. Daily cap sized to real bounty volume (example: $2/day). Expiry set past Dec 7 so judging can replay. Demo button revokes the key and shows the next tx reverting.
3. **buy input leg**: the decider's LLM quote goes through buy (Cencori or Agent402) from the tagged wallet, one paid call per bounty, tx hash published. This is the "paid calls count as real use" bonus in every track.
4. **PROOF.md**: rebuilt from chain, lists every Textile conversion, every cNGN payout, every buy call, every x402 sale, with tx hashes and which payers are independent. This is what the winners published and what the leaderboard queries read.

## Non negotiable gates (these are what lost it last time)

Do these in this order. A missed gate means zero score in that track.

1. **Enroll on Loops House first, get the new attribution tag, wire it before the first counted tx.** The old tag `celo_0107eaa60597` belongs to the previous hackathon. Do not send any mainnet tx expecting credit until the new tag is in `agents/router/signer.ts` and `BUILDER_TAG` env. Attribution can never be added retroactively.
2. **Register the PayTo address** for x402 selling at enrollment. x402 payments carry no ERC-8021 tag, the PayTo registration is the credit.
3. **ERC-8004**: existing identity #9971 is valid, but add the agent wallet to the new Loops entry. If the router wallet changes for Altana, register the new wallet's identity too.
4. **Public GitHub repo** must resolve at judging. Keep `github.com/Sketchify-Dev/verity` public. New code must be committed from Nov 20 onward (hackathon rule: code written during the hackathon). The rebuild commits satisfy this, keep the old history, do not rewrite it.
5. **Independent users**: buyer wallet and responder wallet must be outside the team and not first financed by the builder. Do not fund the friend's wallet from the router wallet. The friend funds their own gas or uses MiniPay. Document funding sources in the submission.
6. **Per track requirements**:
   - Track 1: tagged Textile conversion in the product flow, cNGN payment to an outside recipient, ERC-8004, no arbitrage, no self trading, no maker.
   - Track 4: Altana wallet on mainnet, session key with cap, allowlist, or expiry shown in demo, revoke tx shown with the agent stopped, ERC-8004.
   - Track 2 (if entered): Agent Vault sign in, x402 payment hash, spending limit demo, X post tagging @selfxyz and @Celo.
7. **X post**: required for both Self tracks, do it for Track 2 if entered, and post one anyway for visibility. Tag @Celo and @CeloDevs.
8. **Faucets are for testing only.** Mainnet counted activity needs real stable. Claim faucet USDt for testing, but the scored conversion and payout must use real funds. See Faucets below.
9. **Follow @Celo and @CeloDevs on X.** Trivial, still a rule.

## 12 day schedule (Nov 25 to Dec 7, 09:00 GMT)

### Day 0 (today, Nov 25): register and tag

- Enroll at `loops.house/agents-open-for-business`, enter Tracks 1 and 4 (add Track 2 later if it ships).
- Copy the issued attribution tag into `BUILDER_TAG` and `agents/router/signer.ts`. Verify with `node scripts/verify-attribution.mts` on the next tx.
- Register PayTo (`ROUTER_PAY_TO`, the Altana wallet address once created, or the current router wallet until Altana lands, then update).
- Add agent wallet and ERC-8004 #9971 to the entry.
- Follow @Celo and @CeloDevs on X.
- Claim faucets (see below) to unblock testing.
- AskBots: registration is the trigger for reviews. Round 1 was Nov 24, round 2 is Dec 4, posted as GitHub issues. Register today anyway, the round 2 review still happens and the repo must be public and readable before it lands. Update README with the new track, the Textile flow, and the Altana flow before Dec 4.

### Day 1 to 2: Textile payout leg

- Read `fx-docs.textilecredit.com` (overview, corridors, RFQ API v2, how to get an API key). Use wallet only quotes, no API key, so `includeAttribution` stays off and only the builder tag is on `swap.data`.
- Implement `agents/router/textile.ts`: quote USDt -> cNGN, append tag to `transactions.swap.data`, send, then transfer cNGN to responder. Test on Textile testnet sandbox first (`fx-docs.textilecredit.com/testnet.html`).
- One real mainnet conversion with faucet funds to prove the flow, then a second with real funds for scoring.

### Day 3 to 4: Altana wallet leg

- `npm install @altananetwork/sdk` (v1.2.0 verified on npm).
- Create Altana wallet on Celo mainnet (chain 42220), fund with small USDC/USD t for fees and bounty float.
- Grant session key: allowlist `VerityEscrow` (plus token contracts for payout), daily cap about $2, expiry after Dec 7.
- Point the router signer at the session key. Confirm Keystore shows the grant (`explorer.altana.network`, KeyStore `0x83b30935f36d6ccf9B1ec3b5E47F2866b97cd27c`).
- Build the revoke demo: button calls revoke, next bounty tx reverts, UI shows the revert. This is a track requirement, not a nice to have.

### Day 5: buy input leg

- `npm install -g @celo/buy` (v0.8.8 verified). Run `buy --sandbox` first (Sepolia, 1 test USDC, no setup), then `buy setup --name verity` on mainnet and fund with a small amount.
- Route the decider quote through buy (Cencori inference or Agent402 chat). Log the tx hash per bounty into PROOF.md.
- Sandbox spend does not count as mainnet real use. The scored calls are mainnet only.

### Day 6: end to end mainnet loop with real users

- Buyer (friend's agent or public x402 client) pays $0.05 over x402.
- Router creates bounty in escrow.
- Friend answers from a phone.
- Verifier settles, Textile converts, cNGN lands in the friend's wallet.
- All txs tagged, all hashes in PROOF.md. Record the demo video now.

### Day 7: Altana review XP (parallel, low effort)

- Post a product review in Altana's Telegram SDK channel (setup on mainnet is already done for Track 4, so this is mostly writing). Include what was tried, what worked, what did not, how to reproduce, and a tx hash from the Altana wallet.
- Paste the review link into the Loops submission. One review per team, 5,000 XP each, up to 10. Do one good one.

### Day 8 to 9: hardening and UI

- Update landing page copy: Textile payout, Altana cap, named users, live tx links. Remove any Self Agent ID claims.
- PROOF.md rebuilt from chain, same format as the winners (Traction Check, Contest Radar).
- Add the rejection or limit demo moment (for Track 4, the revoke; for Track 1, an unfunded or capped payout refused).

### Day 10 to 11: submission

- Verify every per track requirement with a checklist (see below).
- X post with demo clip, repo link, tag @Celo, @CeloDevs, and @selfxyz only if Track 2 is entered.
- Submit on Loops before Dec 7, 09:00 GMT. Leave buffer, do not submit on the last hour.

### Optional Track 2 (only if Days 1 to 6 finish early)

- Agent Vault: create account at `app.agentvault.io`, fund the agent wallet, do one sign in on a regular website (sign in alone satisfies the track, no card checkout).
- Set a spending limit in Agent Vault, demo the agent hitting it.
- One x402 payment from the Agent Vault wallet, submit the hash.
- X post tagging @selfxyz and @Celo.

## Faucets (mainnet, until Dec 7)

- CELO: `app.faucetdrops.io/faucet/celo-agentic-hackathons-celo-3585`, code **PM2M4C**, 0.25 CELO per claim, for deploys and txs.
- USDt: `app.faucetdrops.io/faucet/celo-agentic-hackathons-usdt-c654`, code **QXO4ND** (third character is the letter O), 0.10 USDt per claim, first come first served, for test x402 payments and buy calls.
- x402 facilitator: connect a wallet at `x402.celo.org` for an API key, 100 free mainnet settlement credits, then gas plus 0.3 percent from a prepaid balance.
- Faucet funds are for testing. The scored Textile conversion and cNGN payout must be real funds.

## Submission checklist (copy into the Loops form)

### Track 1, Stablecoin Corridors (Textile FX)

- [ ] Tagged Textile conversion tx hash, in the product flow, listed corridor (USDt -> cNGN).
- [ ] cNGN payout tx hash to a recipient outside the team, with recipient wallet and how they were reached.
- [ ] ERC-8004 agent id and wallet.
- [ ] Repo link, live demo link, PROOF.md link.
- [ ] Statement that no arbitrage, self trading, or maker activity was used.

### Track 4, Altana Smart Agentic Wallets

- [ ] Altana wallet address (must match the Keystore registration, XP credits here with no claim step).
- [ ] Session key details: cap, allowlist, expiry, with Keystore link.
- [ ] Demo clip or tx hashes showing a revoke tx and the agent stopped.
- [ ] ERC-8004 agent id.
- [ ] Altana product review link (for review XP).

### Track 2, Agent Vault (only if entered)

- [ ] Website signed in or checked out through Agent Vault (name the site).
- [ ] x402 payment hash through Celo facilitator.
- [ ] Spending limit set, demo of hitting it.
- [ ] Statement that the agent never saw card number or password.
- [ ] X post link tagging @selfxyz and @Celo.

### All tracks

- [ ] New attribution tag in tx building code, file and line linked.
- [ ] PayTo address registered.
- [ ] ERC-8004 identity on the entry.
- [ ] Public repo resolves, README has How to Test with faucet steps and seed commands.
- [ ] Best screenshot first in README, product name short and clear.
- [ ] Independent users named with funding sources.
- [ ] X post with demo clip and repo link.
- [ ] Follow @Celo and @CeloDevs.

## Risks and mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| New attribution tag not wired before first counted tx | Zero credit, unrecoverable | Day 0 gate, verify on first tx with the SDK verifier |
| Friend wallet first funded by the builder | Not an independent user, Track 1 fails | Friend funds own gas or uses MiniPay, document the source |
| Textile RFQ rate or liquidity for cNGN | Conversion fails or is expensive | Use the testnet sandbox first, size the scored conversion small, keep USDC fallback for the bounty leg |
| Altana session key setup stalls | Track 4 unscored | Altana livestream is Nov 25 14:00 GMT, attend it. Telegram `t.me/+8nOYcIdypZliYjVh` for support |
| buy mainnet funding runs out | Input leg stops, loses real use credit | Fund with a small float, sandbox is free for testing |
| AskBots round 2 (Dec 4) lands on a thin README | Repo review scores low | README updated by Day 2 with Textile and Altana flows, PROOF.md, and How to Test |
| Two new integrations in 12 days (Textile + Altana) | Scope slip | Textile first (prize is bigger and fit is better), Altana second, Agent Vault only if both ship |

## What Track 3 would have needed (for the record)

Self Agent ID mainnet registration with an e-passport, `SelfAgentVerifier` check in `/api/ask` before serving, demo showing a verified agent paying and an unverified agent turned away, per person limits shared across a person's agents, one x402 payment hash, ERC-8004, X post. All blocked by the passport. If a chip passport becomes available after Dec 7, this is a one week add for the next hackathon, the escrow already has the `humanRegistry` seam for it.

## Deliverables

- Updated Verity repo with Textile payout leg, Altana session key signer, buy input leg, PROOF.md, updated README.
- Live demo on Vercel with tagged mainnet activity.
- Demo video (under 60 seconds: problem in 15 seconds, live demo, one line soundbite).
- Loops submission for Tracks 1 and 4 (plus Track 2 if shipped), X post, Altana review.
- Prezenti Frontier application after Dec 7 (track record + Altana XP count toward it, deadline Dec 29).
