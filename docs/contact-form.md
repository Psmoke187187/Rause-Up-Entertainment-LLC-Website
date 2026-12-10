# Company contact and exclusive inquiries

The contact page uses FormSubmit to forward inquiries to raiseupentllc@gmail.com. The recipient was activated through a verification email in that business mailbox. Owner setup checks confirmed receipt of an exclusive inquiry with a beat and a studio inquiry without one, including name, customer email, reason, message, and the customer Reply-To.

## Customer flow

Primary Contact links open contact.html. Each Ask about Exclusive link passes only the public beat ID and reason; the form resolves the title from the catalog and requires it for exclusive inquiries. Custom sound-pack bundle requests pass only known public pack IDs and prefill the inquiry from the catalog. No private customer message, email, or name is placed in the URL.

The browser validates the fields, submits JSON over HTTPS, and shows success only after a successful provider response. It retains the entered details on failure, prevents duplicate sends while pending, and offers the business email as a fallback. The native POST path remains available when enhanced submission is unavailable and may show the provider's spam verification.

Submissions do not subscribe people to marketing, reserve exclusive rights, or constitute orders. Exclusive availability and the agreement are reviewed before collecting payment.

## Delivery and spam controls

- Native form: https://formsubmit.co/raiseupentllc@gmail.com
- Enhanced submission: https://formsubmit.co/ajax/raiseupentllc@gmail.com
- Customer reply address: _replyto, taken only from the submitted customer email
- Honeypot: _honey; no _cc, _autoresponse, or captcha-disabling field is configured
- Success page: https://raiseupentertainmentllc.com/contact-thanks.html

Review the actual business inbox and spam folder when diagnosing delivery. A green unit test or HTTP response alone does not establish inbox receipt. Keep the form's provider privacy disclosure current.

Provider references:
https://formsubmit.co/documentation
https://formsubmit.co/ajax-documentation
https://formsubmit.co/help
https://formsubmit.co/privacy.pdf

Validation: node --test tests/*.test.cjs
