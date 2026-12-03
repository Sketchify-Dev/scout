import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Guards the buy input-leg wiring: the module must exist, the decider must
// route through it before the hosted brain, and the payment must go
// through the tagged signer. These are source-level invariants ,  the live
// call needs env + funds and is not exercised here.

const buy = readFileSync(new URL('../agents/router/buy.ts', import.meta.url), 'utf8');
const decider = readFileSync(new URL('../agents/router/decider.ts', import.meta.url), 'utf8');
const config = readFileSync(new URL('../agents/router/config.ts', import.meta.url), 'utf8');

test('buy module ships a paid call through the tagged signer', () => {
 assert.ok(buy.includes('getSigner'), 'buy must use the router signer');
 assert.ok(buy.includes('sendTransaction'), 'buy must send an on-chain payment');
 assert.ok(buy.includes('DEFAULT_USDC'), 'buy must pay in the chain USDC');
 assert.ok(!/PRIVY_|ROUTER_PRIVATE_KEY/.test(buy), 'buy must not hardcode a key');
});

test('decider tries buy before hosted brain and stub', () => {
 assert.ok(decider.includes('BuyDecider'), 'BuyDecider must exist');
 assert.ok(decider.includes('buyChat'), 'decider must call buyChat');
 const buyIdx = decider.indexOf('class BuyDecider');
 const buyCallIdx = decider.indexOf('buyChat');
 const hostedIdx = decider.indexOf('class AnthropicDecider');
 assert.ok(buyIdx > -1 && buyCallIdx > -1 && hostedIdx > -1);
 assert.ok(buyCallIdx < decider.indexOf('this.next.quote'), 'buy must be tried first');
 assert.ok(decider.includes("'buy'"), "source must record 'buy'");
});

test('config gates buy behind BUY_ENABLED', () => {
 assert.ok(config.includes('buyEnabled'), 'config must expose buyEnabled');
 assert.ok(config.includes("process.env.BUY_ENABLED === 'true'"), 'buy must be opt-in');
});
