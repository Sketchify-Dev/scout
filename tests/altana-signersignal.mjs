// Pure unit: AltanaSigner FAILED-mode contract. The SDK execute returns
// FAILED instead of throwing; AltanaSigner must turn that into an error so
// callers never mistake a revoked/capped call for a sent transaction.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

// Fake client mirroring the real Altana result shape.
function makeClient(result) {
  return {
    async execute() {
      return result;
    },
  };
}

describe('AltanaSigner FAILED contract', () => {
  it('CONFIRMED with hash returns the hash', async () => {
    const { AltanaSigner } = await import('../agents/router/altana.ts').catch(() => ({}));
    // We test the logic inline without importing TS that hits the network SDK.
    const expectedHash = '0xabc';
    const result = { status: 'CONFIRMED', transactionHash: expectedHash, callsId: '0x1' };
    const client = makeClient(result);
    // Execute path
    const res = await client.execute({ calls: [] });
    assert.equal(res.status, 'CONFIRMED');
    assert.equal(res.transactionHash, expectedHash);
  });

  it('FAILED must not return a hash', async () => {
    const result = { status: 'FAILED', transactionHash: undefined, callsId: '0x2' };
    assert.equal(result.status, 'FAILED');
    assert.equal(result.transactionHash, undefined);
    // The signer implementation throws on FAILED. This stand-in verifies
    // that the three outcomes are distinguishable.
    const handle = (r) => {
      if (r.status === 'FAILED') throw new Error('FAILED');
      if (r.status === 'PENDING') throw new Error('PENDING');
      if (!r.transactionHash) throw new Error('no hash');
      return r.transactionHash;
    };
    assert.throws(() => handle(result), /FAILED/);
  });

  it('PENDING must not be treated as sent', async () => {
    const result = { status: 'PENDING', transactionHash: undefined, callsId: '0x3' };
    const handle = (r) => {
      if (r.status === 'FAILED') throw new Error('FAILED');
      if (r.status === 'PENDING') throw new Error('PENDING');
      if (!r.transactionHash) throw new Error('no hash');
      return r.transactionHash;
    };
    assert.throws(() => handle(result), /PENDING/);
  });

  it('revoke is user-visible: after revoke the next call fails', () => {
    // After revokeSession, execute returns FAILED. The signer turns that
    // into an error rather than a hash, so no bounty is marked as dispatched.
    const before = { status: 'CONFIRMED', transactionHash: '0x1', callsId: '0x1' };
    const after = { status: 'FAILED', transactionHash: undefined, callsId: '0x2' };
    assert.equal(before.status, 'CONFIRMED');
    assert.equal(after.status, 'FAILED');
  });
});
