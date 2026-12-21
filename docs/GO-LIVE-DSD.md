# One DSD go-live: moving dsd.peopleaccessculture.com to the 2027 application

Owner, December 21, 2026: One DSD goes live within two weeks. On that date `dsd.peopleaccessculture.com` still served
the older build from Google Cloud Run; everything verified on December 20–21 runs on the Railway service `one-dsd-2027`.

## Prepared (December 21, 2026)

The address is attached to the Railway service `one-dsd-2027` (project `one-dhs-pac`). Railway waits for two DNS records.
The domain's DNS is hosted in Google Cloud (name servers `ns-cloud-b*.googledomains.com`).

| Record | Name | Value | Effect |
|---|---|---|---|
| TXT | `_railway-verify.dsd.peopleaccessculture.com` | `railway-verify=26cf57607d033194c1a2127173e3f6b15e64fa4f1d6077de498bee105cf0e5ca` | Proves ownership. Changes nothing for visitors; add it first. |
| CNAME | `dsd.peopleaccessculture.com` | `q8fr0hv3.up.railway.app` (today: `ghs.googlehosted.com`) | The switch. Visitors reach the 2027 application within the record's 5-minute lifetime. |

## Order

1. Add the TXT record. Wait until Railway shows ownership verified (`domain-status` for the domain).
2. Run the checks below against `https://one-dsd-2027-production.up.railway.app` the same day.
3. Change the CNAME. Railway issues the certificate (a few minutes).
4. Run the checks again against `https://dsd.peopleaccessculture.com`.

**Rollback:** set the CNAME back to `ghs.googlehosted.com`. The Cloud Run service is untouched by this change and keeps serving.

## Checks (all exist in this repository or the session receipts)

- `/api/health/index` reports `complete`.
- `npm run ask:canonical -- --base <site>` passes.
- `node scripts/one-codebase/address-checklist.mjs --base <site>`: no server errors and no off-site endings.
- Listen on a leadership module plays Kelly's recording; Ask's answer reads aloud in John's voice; a brief's introduction plays in the owner's voice.
- The landing page's two doors open the introduction and the Communities welcome.

## Not covered by this switch

`dhs.peopleaccessculture.com` stays on Google Cloud Run until the owner decides how One DHS is offered.
