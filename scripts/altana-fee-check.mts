/**
 * Check which fee currencies the Altana relay accepts on Celo, and what
 * the grant would cost. Read-only, sends nothing.
 */
import { createClient, CELO } from '@altananetwork/sdk';

const client = createClient({ chains: [CELO], defaultChainId: 42220 });
const fees = await client.feeCurrencies({ chainId: 42220 });
console.log(JSON.stringify(fees, (_k, v) => typeof v === "bigint" ? v.toString() : v, 2));
