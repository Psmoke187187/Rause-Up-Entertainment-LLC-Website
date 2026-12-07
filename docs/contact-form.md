# Website contact form

`contact.html` accepts a name, email address, reason, message, and a beat or sound pack name when relevant. An exclusive inquiry requires a beat name. Catalog links can prefill the form with `contact.html?reason=exclusive&beat=<catalog-id>`.

## Email delivery

- Recipient: `raiseupentllc@gmail.com`.
- Provider: FormSubmit, through its documented HTTPS AJAX endpoint. Native form POST remains available when JavaScript is disabled or Fetch is unavailable.
- The sender's email is supplied in `email` and `_replyto`, so the owner can use Reply to respond to the customer.
- The form does not subscribe visitors to marketing, reserve beat rights, accept payment, or send an automatic response to a customer.
- No email credentials or API keys are included in the public site. Customer data is sent by POST and is not stored in browser storage or analytics.
- A hidden honeypot supplements the provider's spam filtering. The native submission path retains the provider's default verification.

The recipient must complete FormSubmit's email verification for this form. Keep the existing public contact links unchanged until activation and a real submission have been verified in the business inbox. Never put an activation URL in this repository.

## Verification

Run `node --test tests/contact-form.test.cjs`. Confirm the live form's required fields, selected-beat prefilling, sending feedback, received email, and Reply-To address before replacing the existing contact links.

The local sparse checkout omits sound-preview files; the full GitHub Actions suite checks those assets in its complete checkout. Do not remove or weaken preview checks for a contact-form change.
