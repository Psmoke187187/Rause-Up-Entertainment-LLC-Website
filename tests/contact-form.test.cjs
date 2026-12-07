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
    const app = fs.readFileSync(path.join(__dirname, '../scripts/app.js'), 'utf8');
    const definition = app.match(/^const exclusiveRequest = .*;$/m)?.[0];
    assert.ok(definition, 'the actual beat-card link builder is present');
    const exclusiveRequest = vm.runInNewContext(definition + '\nexclusiveRequest;', { URLSearchParams });
    const link = new URL(exclusiveRequest(beat), 'https://raiseupentertainmentllc.com/');
    assert.equal(link.pathname, '/contact.html');
    const query = link.searchParams;
    assert.deepEqual(prefill(query.toString(), catalog), { reason: REASONS.exclusive, beat: beat.title });
    assert.equal(query.has('email'), false);
    assert.equal(query.has('message'), false);
  }
  assert.equal(prefill('?reason=not-a-topic&beat=unknown', catalog).reason, '');
});

test('exclusive requests need a beat and the owner can reply directly to the submitted customer email', () => {
  assert.throws(() => makePayload({ ...inquiry, beat: ' ' }), /beat name/);
  assert.throws(() => makePayload({ ...inquiry, access_key: '' }), /setup is not complete/);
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

test('delivery uses the business inbox through POST and never includes message data in the URL', async () => {
  let request;
  await deliver(inquiry, async (url, options) => {
    request = { url, options };
    return { ok: true, json: async () => ({ success: 'true' }) };
  });
  assert.equal(request.url, 'https://api.web3forms.com/submit');
  assert.equal(request.options.method, 'POST');
  assert.equal(request.options.credentials, 'omit');
  const body = JSON.parse(request.options.body);
  assert.equal(body.access_key, inquiry.access_key);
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

test('primary website contact links lead to the form', () => {
  for (const page of ['index.html', 'beats.html', 'packs.html', 'apparel.html', 'licensing.html', 'success.html', 'privacy.html']) {
    const html = fs.readFileSync(path.join(__dirname, '..', page), 'utf8');
    assert.match(html, /href="contact.html">Contact<\/a>/, page);
    assert.doesNotMatch(html, /href="mailto:[^"]+">Contact<\/a>/, page);
  }
});
