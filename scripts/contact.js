'use strict';
(function () {
  const EMAIL = 'raiseupentllc@gmail.com';
  const SOURCE = 'https://raiseupentertainmentllc.com/contact.html';
  const ENDPOINT = 'https://formsubmit.co/ajax/' + EMAIL;
  const REASONS = {
    exclusive: 'Exclusive beat license',
    beats: 'Beat or sound pack question',
    mixing: 'Mixing or mastering',
    studio: 'Studio session',
    events: 'Live event audio',
    apparel: 'Apparel or order support',
    business: 'Business or collaboration',
    general: 'Something else'
  };
  const oneLine = (value, limit) => String(value || '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, limit);
  function prefill(search, catalog, packs = []) {
    const query = new URLSearchParams(search);
    const requested = oneLine(query.get('beat'), 120);
    const beat = (catalog || []).find(item => item.id === requested);
    const reason = REASONS[query.get('reason')] || (!query.has('reason') && requested ? REASONS.exclusive : '');
    const ids = (query.get('bundle') || '').split(',').filter(Boolean);
    const bundle = ids.map(id => packs.find(pack => pack.id === id));
    if (reason === REASONS.beats && [3, 5].includes(ids.length) && new Set(ids).size === ids.length && bundle.every(Boolean)) {
      const cost = ids.length === 5 ? '$27.99' : '$17.99';
      return { reason, beat: ids.length + '-pack bundle', message: 'Hello Raise Up Entertainment,\n\nI am interested in the proposed ' + ids.length + '-pack bundle for ' + cost + '.\n\n' + bundle.map(pack => '- ' + pack.title).join('\n') + '\n\nPlease confirm the final contents, availability, and checkout link before payment.' };
    }
    return { reason, beat: beat ? beat.title : requested };
  }
  function makePayload(values) {
    const name = oneLine(values.name, 100);
    const email = oneLine(values.email, 254);
    const reason = Object.values(REASONS).includes(values.reason) ? values.reason : '';
    const message = String(values.message || '').trim().slice(0, 5000);
    const beat = [REASONS.exclusive, REASONS.beats].includes(reason) ? oneLine(values.beat, 120) : '';
    if (!name || !email || !reason || !message) throw new Error('Please complete your name, email, reason, and message.');
    if (reason === REASONS.exclusive && !beat) throw new Error('Please include the beat name for your exclusive inquiry.');
    return {
      name, email, reason, ...(beat ? { beat } : {}), message,
      _replyto: email,
      _subject: oneLine('Raise Up inquiry | ' + reason + (beat ? ' | ' + beat : ''), 220),
      _url: SOURCE, _template: 'table', _honey: oneLine(values._honey, 1000)
    };
  }
  async function deliver(values, fetcher, signal) {
    const response = await fetcher(ENDPOINT, {
      method: 'POST', credentials: 'omit',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(makePayload(values)), signal
    });
    const result = await response.json();
    if (!response.ok || !(result?.success === true || result?.success === 'true')) {
      const detail = typeof result?.message === 'string' ? oneLine(result.message, 500) : 'HTTP ' + response.status;
      throw new Error('Delivery was not confirmed. ' + detail);
    }
    return result;
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = { REASONS, prefill, makePayload, deliver };
  if (typeof document === 'undefined') return;
  const form = document.getElementById('contactForm');
  if (!form) return;
  const fields = document.getElementById('contactFields');
  const name = document.getElementById('contactName');
  const email = document.getElementById('contactEmail');
  const reason = document.getElementById('contactReason');
  const beat = document.getElementById('contactBeat');
  const message = document.getElementById('contactMessage');
  const beatField = document.getElementById('contactBeatField');
  const submit = document.getElementById('contactSend');
  const feedback = document.getElementById('contactFeedback');
  const status = document.getElementById('contactStatus');
  const another = document.getElementById('contactAnother');
  const catalog = Array.isArray(window.RAISEUP_BEATS) ? window.RAISEUP_BEATS : [];
  let sending = false;
  for (const item of catalog) {
    const option = document.createElement('option');
    option.value = item.title;
    document.getElementById('contactBeatOptions').appendChild(option);
  }
  function updateReason() {
    const exclusive = reason.value === REASONS.exclusive;
    const usesBeat = exclusive || reason.value === REASONS.beats;
    beatField.hidden = !usesBeat;
    beat.disabled = !usesBeat;
    beat.required = exclusive;
    beat.setCustomValidity('');
    document.getElementById('contactBeatLabel').textContent = exclusive ? 'Beat name' : 'Beat or sound pack name';
    document.getElementById('contactBeatOptional').textContent = exclusive ? ' (required)' : ' (optional)';
  }
  function applyPrefill() {
    const initial = prefill(window.location.search, catalog, window.RAISEUP_PACKS || []);
    if (initial.reason) reason.value = initial.reason;
    if (initial.beat) beat.value = initial.beat;
    if (initial.message) message.value = initial.message;
    updateReason();
  }
  applyPrefill();
  reason.addEventListener('change', updateReason);
  for (const field of [name, email, beat, message]) field.addEventListener('input', () => field.setCustomValidity(''));
  another.addEventListener('click', () => {
    form.reset(); fields.hidden = false; feedback.hidden = true; another.hidden = true;
    applyPrefill(); name.focus();
  });
  if (typeof window.fetch !== 'function' || typeof AbortController !== 'function') return;
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (sending) return;
    for (const field of [name, message, ...(beat.required ? [beat] : [])]) {
      field.setCustomValidity(field.value.trim() ? '' : 'Please complete this field.');
    }
    if (!form.reportValidity()) return;
    const values = Object.fromEntries(new FormData(form));
    if (values._honey) return;
    sending = true;
    fields.disabled = true;
    submit.textContent = 'Sending…';
    form.setAttribute('aria-busy', 'true');
    feedback.hidden = false; feedback.dataset.state = 'sending';
    another.hidden = true; status.textContent = 'Sending your message…';
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 25000);
    try {
      await deliver(values, window.fetch.bind(window), controller.signal);
      form.reset(); fields.hidden = true;
      feedback.dataset.state = 'success';
      status.textContent = 'Message sent. Thanks for reaching out! We’ll reply to the email address you provided.';
      another.hidden = false;
      window.RUEAnalytics?.track('contact', { detail: 'form-sent' });
    } catch (error) {
      console.warn('Contact delivery failed:', error.name, error.message);
      feedback.dataset.state = 'error';
      status.textContent = 'We couldn’t confirm that your message was sent. Your details are still here. Please try again, or email ' + EMAIL + '.';
    } finally {
      clearTimeout(timer); sending = false; fields.disabled = false;
      submit.textContent = 'Send message'; form.removeAttribute('aria-busy'); status.focus();
    }
  });
})();
