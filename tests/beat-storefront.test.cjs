'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const createPreviewMetrics = require('../scripts/preview-metrics.js');

function runtime(duration = 120) {
  const catalogScope = { window: {} };
  vm.runInNewContext(fs.readFileSync('scripts/catalog.js', 'utf8'), catalogScope);
  const beats = catalogScope.window.RAISEUP_BEATS;
  const events = {}, tracked = [], navigations = [], formEvents = {};
  let now = 0;
  const grid = { innerHTML: '', querySelectorAll: () => [] };
  const selects = Array.from({ length: 3 }, () => ({ value: '', add() {} }));
  const message = { textContent: '' };
  const audio = {
    duration, currentTime: 0, paused: true, ended: false, seeking: false,
    addEventListener: (type, callback) => { events[type] = callback; },
    play() { this.paused = false; return Promise.resolve(); },
    pause() { if (!this.paused) { this.paused = true; events.pause?.(); } }
  };
  const elements = {
    audio, beatGrid: grid, playerTitle: { textContent: '' },
    playerBtn: { textContent: '', setAttribute() {}, addEventListener() {} },
    beatBundle: {
      querySelectorAll: () => selects,
      addEventListener: (type, callback) => { formEvents[type] = callback; }
    },
    bundleMessage: message
  };
  const scope = {
    window: {
      RAISEUP_BEATS: beats, createPreviewMetrics, addEventListener() {},
      RUEAnalytics: { track(type, data) { tracked.push({ type, ...data }); return true; } },
      location: { assign: url => navigations.push(url) }
    },
    document: { getElementById: id => elements[id] || null },
    performance: { now: () => now * 1000 },
    URL, URLSearchParams, Option: function(text, value) { this.text = text; this.value = value; },
    setTimeout, clearTimeout
  };
  vm.runInNewContext(fs.readFileSync('scripts/app.js', 'utf8'), scope);
  return {
    audio, grid, beats, tracked, selects, navigations, message,
    submit() { formEvents.submit({ preventDefault() {} }); },
    listen(seconds) {
      scope.playBeat(beats[0]);
      events.playing();
      audio.currentTime = 0; now = 0; events.timeupdate();
      for (let i = 1; i <= seconds; i++) { now = i; audio.currentTime = i; events.timeupdate(); }
    },
    end() { audio.ended = true; audio.paused = true; events.ended(); }
  };
}

test('full-length preview events report actual duration: 30 of 120 seconds is 25 percent', () => {
  const r = runtime(120);
  r.listen(30);
  r.audio.pause();
  r.end();
  for (const type of ['beat_listen', 'beat_pause', 'beat_complete']) {
    const event = r.tracked.filter(e => e.type === type).at(-1);
    assert.equal(event.percent, 25, type);
  }
});

test('missing or invalid audio duration never emits an inflated or non-finite percentage', () => {
  for (const duration of [NaN, Infinity, 0, -1]) {
    const r = runtime(duration); r.listen(5); r.audio.pause(); r.end();
    for (const e of r.tracked.filter(e => 'percent' in e)) assert.equal(e.percent, 0);
  }
  const r = runtime(2); r.listen(5); r.audio.pause(); r.end();
  for (const e of r.tracked.filter(e => 'percent' in e)) assert.ok(e.percent >= 0 && e.percent <= 100);
});

test('each rendered Standard checkout identifies its beat for consented checkout analytics', () => {
  const r = runtime();
  const links = [...r.grid.innerHTML.matchAll(/class="buy-row"><a href="([^"]+)" data-beat-id="([^"]+)">/g)];
  assert.equal(links.length, r.beats.length);
  assert.deepEqual(links.map(m => m[2]).sort(), Array.from(r.beats, b => b.id).sort());
  for (const link of links) assert.equal(new URL(link[1]).hostname, 'buy.stripe.com');
  assert.equal(links.find(m => m[2] === 'club')[1], 'https://buy.stripe.com/cNi5kC7aPfzi47nf7rcs81c');
});

test('Pick Any 3 retains the three exact beat IDs at checkout and blocks duplicate selections', () => {
  const r = runtime();
  r.selects.forEach(s => { s.value = 'club'; });
  r.submit();
  assert.equal(r.navigations.length, 0);
  assert.equal(r.message.textContent, 'Choose three different beats.');
  const ids = ['club', 'dark-detroit', 'motovation'];
  r.selects.forEach((s, i) => { s.value = ids[i]; });
  r.submit();
  const destination = new URL(r.navigations[0]);
  assert.equal(destination.origin + destination.pathname, 'https://buy.stripe.com/eVqeVcdzdfzi33j1gBcs81w');
  assert.equal(destination.searchParams.get('client_reference_id'), 'pick3__' + ids.join('__'));
  assert.equal([...destination.searchParams].length, 1);
});
