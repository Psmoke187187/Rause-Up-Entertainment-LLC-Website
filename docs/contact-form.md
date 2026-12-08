# Website contact form

`contact.html` accepts a name, email address, reason, message, and a beat or sound pack name when relevant. An exclusive inquiry requires a beat name. Catalog links can prefill the form with `contact.html?reason=exclusive&beat=<catalog-id>`.

## Email delivery

- Recipient: `raiseupentllc@gmail.com`.
- Provider: Web3Forms, through its documented HTTPS JSON endpoint. The free plan allows 250 submissions per month. Native form POST remains available when JavaScript is disabled or Fetch is unavailable.
- The sender's email is supplied in `email` and `replyto`, so the owner can use Reply to respond to the customer.
- The form does not subscribe visitors to marketing, reserve beat rights, accept payment, or send an automatic response to a customer.
- No mailbox credentials or private API keys are included in the public site. The provider’s public form access key is an email destination alias, intended for client-side forms. Customer data is sent by POST and is not stored in browser storage or analytics.
- A hidden honeypot supplements the provider's spam filtering. The provider also applies its spam filtering.

The owner created the Web3Forms form and supplied its public access key on December 8, 2026. Live sending is paused until the provider's recipient is corrected and delivery to `raiseupentllc@gmail.com` is verified. The fields, exclusive-beat selection, and Reply-To header passed two real submission tests. The destination still requires correction in the owner's Web3Forms account. The first provider’s test failed with a network error and has been replaced in this draft. Do not publish the new navigation links until the replacement service accepts a live submission and the corresponding message arrives in the business inbox. Never put a login or email verification URL in this repository.

## Verification

Run `node --test tests/contact-form.test.cjs`. Confirm the live form's required fields, selected-beat prefilling, sending feedback, received email, and Reply-To address before replacing the existing contact links.

The local sparse checkout omits sound-preview files; the full GitHub Actions suite checks those assets in its complete checkout. Do not remove or weaken preview checks for a contact-form change.
