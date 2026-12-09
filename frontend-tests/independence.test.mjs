import { test } from 'node:test';
import assert from 'node:assert/strict';
globalThis.window = { location: { protocol: 'http:', hostname: 'localhost' } };
const auth = await import('../src/authApi.js');
const player = await import('../src/playerApi.js');
const admin = await import('../src/adminApi.js');
function failPath(t, path) {
  t.mock.method(globalThis, 'fetch', async url => {
    const failed = new URL(url).pathname === path;
    return new Response(JSON.stringify(failed ? {detail:'Unavailable'} : []), {
      status: failed ? 503 : 200, headers: {'content-type':'application/json'}
    });
  });
}
test('authentication failure does not block public schedule API', async t => {
  failPath(t, '/api/auth/me');
  await assert.rejects(auth.getCurrentUser(), e => e.status === 503);
  assert.deepEqual(await player.getPublicCourts(), []);
  assert.deepEqual(await player.getPublicScheduleAll('2027-01-10'), []);
});
test('payment failure does not block cancellation or equipment API', async t => {
  failPath(t, '/api/admin/payments/pending');
  const results = await Promise.allSettled([admin.getPendingPayments(),admin.getPendingCancellations(),admin.adminGetEquipment()]);
  assert.deepEqual(results.map(r=>r.status), ['rejected','fulfilled','fulfilled']);
  assert.equal(results[0].reason.status,503);
});
test('cancellation failure does not block payment or refund API', async t => {
  failPath(t, '/api/admin/cancellations/pending');
  const results = await Promise.allSettled([admin.getPendingCancellations(),admin.getPendingPayments(),admin.getPendingRefunds()]);
  assert.deepEqual(results.map(r=>r.status), ['rejected','fulfilled','fulfilled']);
  assert.equal(results[0].reason.status,503);
});
