import { test } from 'node:test';
import assert from 'node:assert/strict';
globalThis.window={location:{protocol:'http:',hostname:'localhost'}};
const auth=await import('../src/authApi.js');
const player=await import('../src/playerApi.js');
const admin=await import('../src/adminApi.js');
const items=await import('../src/itemApi.js');
const {request}=await import('../src/apiClient.js');
function stub(t,body={},status=200){return t.mock.method(globalThis,'fetch',async()=>new Response(JSON.stringify(body),{status,headers:{'content-type':'application/json'}}));}
test('login preserves JSON and session cookie',async t=>{const f=stub(t);await auth.login({email:'test@example.com',password:'test'});const [url,o]=f.mock.calls[0].arguments;assert.ok(url.endsWith('/api/auth/login'));assert.equal(o.credentials,'include');assert.equal(o.method,'POST');assert.equal(o.headers['Content-Type'],'application/json');assert.equal(JSON.parse(o.body).password,'test');});
test('guest token stays in header',async t=>{const f=stub(t);await player.getGuestBooking(3,'token');const [url,o]=f.mock.calls[0].arguments;assert.ok(url.endsWith('/api/guest/bookings/3'));assert.equal(o.headers.Authorization,'Bearer token');});
test('history and cancellation paths',async t=>{const f=stub(t);await player.getMyBookings();await player.requestBookingCancellation(4,'test');assert.ok(f.mock.calls[0].arguments[0].endsWith('/api/bookings/my-bookings'));assert.ok(f.mock.calls[1].arguments[0].endsWith('/api/bookings/4/cancellation'));});
test('admin refund path and method',async t=>{const f=stub(t);await admin.completeRefund(5);assert.ok(f.mock.calls[0].arguments[0].endsWith('/api/admin/payments/5/refund'));assert.equal(f.mock.calls[0].arguments[1].method,'PUT');});
test('item API independent',async t=>{const f=stub(t);await items.deleteItem(2);assert.ok(f.mock.calls[0].arguments[0].endsWith('/api/items/2'));assert.equal(f.mock.calls[0].arguments[1].method,'DELETE');});
test('server error and status preserved',async t=>{stub(t,{detail:'Conflict'},409);await assert.rejects(request('/test'),e=>e.status===409&&e.message==='Conflict');});
test('JSON response preserved',async t=>{stub(t,{ok:true});assert.deepEqual(await request('/test'),{ok:true});});
