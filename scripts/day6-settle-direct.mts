process.loadEnvFile(".env");
import { createPublicClient, http, encodeFunctionData, keccak256, stringToHex } from 'viem';
import { celo } from 'viem/chains';
import { getConfig } from '../agents/router/config';
import { getSigner } from '../agents/router/signer';

const cfg = getConfig();
const pub = createPublicClient({ chain: celo, transport: http(cfg.rpcUrl) });
const signer = await getSigner(cfg);
const data = encodeFunctionData({
  abi: [{ type: 'function', name: 'settle', stateMutability: 'nonpayable',
    inputs: [{ name: 'bountyId', type: 'uint256' }, { name: 'consensusIndices', type: 'uint256[]' },
      { name: 'confidenceBps', type: 'uint16' }, { name: 'consensusAnswerHash', type: 'bytes32' }] }],
  functionName: 'settle',
  args: [15n, [0n, 1n], 10000, keccak256(stringToHex('85 KES'))],
});

// Fee history first: is Forno's base fee spiking?
const fh = await pub.getFeeHistory({ blockCount: 3, rewardPercentiles: [50] });
console.log('baseFee:', fh.baseFeePerGas.map((b) => (Number(b) / 1e9).toFixed(1) + ' gwei').join(', '));
console.log('router CELO:', (Number(await pub.getBalance({ address: signer.address })) / 1e18).toFixed(6));

// Estimate gas, then send WITHOUT pre-eip1559 params and let Privy fill.
const gas = await pub.estimateGas({ account: signer.address, to: cfg.escrow, data });
console.log('settle gas estimate:', gas.toString());
console.log('sending via PrivySigner.sendTransaction (no manual fee params)...');
const h = await signer.sendTransaction({ to: cfg.escrow, data });
console.log('SETTLE_TX=' + h);
await pub.waitForTransactionReceipt({ hash: h });
console.log('settle confirmed');
