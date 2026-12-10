'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { REASONS, prefill, makePayload, deliver } = require('../scripts/contact.js');
const scope = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../scripts/catalog.js'), 'utf8'), scope);
const catalog = scope.window.RAISEUP_BEATS;
const inquiry = { access_key: '00000000-0000-4000-8000-000000000000', name: 'Website Test', email: 'raiseupentllc@gmail.com', reason: REASONS.exclusive, beat: 'The Next Hit', message: 'This is a form-delivery setup test, not a customer order.' };

test('every catalog beat can prefill an exclusive inquiry, with no customer data in the link', () => {
  assert.ok(catalog.length >= 20);
  for (const beat of catalog) {
    const query = new URLSearchParams({ reason: 'exclusive', beat: beat.id });
    assert.deepEqual(prefill(query.toString(), catalog), { reason: REASONS.exclusive, beat: beat.title });
    assert.equal(query.has('email'), false);
    assert.equal(query.has('message'), false);
  }
  assert.equal(prefill('?reason=not-a-topic&beat=unknown', catalog).reason, '');
});

test('exclusive requests need a beat and the owner can reply directly to the submitted customer email', () => {
  assert.throws(() => makePayload({ ...inquiry, beat: ' ' }), /beat name/);
  const payload = makePayload({ ...inquiry, name: ' Customer Name ', email: 'customer@example.com', beat: 'The Next Hit\r\nAnother header' });
  assert.equal(payload.name, 'Customer Name');
  assert.equal(payload.replyto, 'customer@example.com');
  assert.equal(payload.email, 'customer@example.com');
  assert.equal(/[\r\n]/.test(payload.subject), false);
  assert.equal(payload.form_page, 'https://raiseupentertainmentllc.com/contact.html');
  assert.equal(payload.ccemail, undefined);
  assert.equal(payload.autoresponse, undefined);
  assert.equal(makePayload({ ...inquiry, reason: REASONS.apparel }).beat, undefined);
});

test('the submission uses POST, keeps message data out of the URL, and sets the customer reply address', async () => {
  let request;
  await deliver(inquiry, async (url, options) => {
    request = { url, options };
    return { ok: true, json: async () => ({ success: 'true' }) };
  });
  assert.equal(request.url, 'https://api.web3forms.com/submit');
  assert.equal(request.options.method, 'POST');
  assert.equal(request.options.credentials, 'omit');
  const body = JSON.parse(request.options.body);
  assert.equal(body.message, inquiry.message);
  assert.equal(body.beat, inquiry.beat);
  assert.equal(body.replyto, inquiry.email);
});

test('provider rejection, HTTP errors, and lost responses never count as confirmed delivery', async () => {
  const original = { ...inquiry };
  for (const response of [
    { ok: true, json: async () => ({ success: 'false' }) },
    { ok: false, json: async () => ({ success: true }) },
    { ok: true, json: async () => ({ message: 'Pending' }) }
  ]) await assert.rejects(deliver(inquiry, async () => response), /not confirmed/);
  await assert.rejects(deliver(inquiry, async () => { throw new Error('Network failed'); }), /Network failed/);
  assert.deepEqual(inquiry, original);
});

test('the form has native validation, a no-JavaScript POST path, and required privacy and spam controls', () => {
  const html = fs.readFileSync(path.join(__dirname, '../contact.html'), 'utf8');
  assert.match(html, /action="https:\/\/api.web3forms.com\/submit" method="POST"/);
  for (const id of ['contactName', 'contactEmail', 'contactReason', 'contactMessage']) {
    assert.match(html, new RegExp('<(?:input|select|textarea)[^>]*id="' + id + '"[^>]*required'));
  }
  assert.match(html, /name="botcheck"/);
  assert.match(html, /privacy.html#contact-inquiries/);
  assert.doesNotMatch(html, /name="_captcha" value="false"/);
});
