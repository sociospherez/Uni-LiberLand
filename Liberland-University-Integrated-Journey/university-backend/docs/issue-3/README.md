# Issue #3 — Atlas Premium V3 assets

Eight unchanged SVG masters and their supplied PNG fallbacks are integrated into
certificate cards and programme heroes. The existing Premium V3 CSS, navigation,
course catalogue, fees, durations, calls to action, authentication and payments
remain in place. No marketing banner, LinkedIn export or editable template is
served by the website. Artwork stays on its original ivory canvas in both themes,
with its full 16:9 composition and an HTML “Illustration · sample data” caption.
The images are decorative (`alt=""`); the course facts and actions remain HTML.

The supplied logo already matches `images/cropped-liberland-512x512-1.png`
byte for byte: SHA-256
`bf0d30f606afbc65ecf4f5697a31099fb019f7f9ea8dddd4f8242207c964de46`.
No logo replacement, recreation or filter is applied.

| Existing course slug | Supplied master | Duration | Tuition |
| --- | --- | --- | --- |
| excel | excel | 16 hours | £150.00 |
| descriptive-analytics-data-pre-processing-using-python | python | 24 hours | £250.00 |
| hr-analytics | hr | 24 hours | £250.00 |
| marketing-analytics | marketing | 24 hours | £250.00 |
| dashboarding-storytelling-using-tableau | tableau | 24 hours | £250.00 |
| forecasting | forecasting | 24 hours | £250.00 |
| social-media | social | 24 hours | £250.00 |
| power-bi | power-bi | 24 hours | £250.00 |

Mapping uses exact website course IDs (`cert-` + slug). In particular, the pack's
`python` label is descriptive analytics; it must not be assigned to the distinct
`python` programming certificate. No course is mapped by list position. The
remaining 27 certificates retain their existing rendering. Fees and durations
above were checked against the live `/api/courses` response on 13 December 2026;
the pack's catalogue is not imported into the application.

## Validation and previews

- `npm test`: 13 tests, covering the original account/access/enquiry/persistence,
  payment, hosting, learning and demo regressions, plus artwork mapping, PNG/SVG
  availability and original logo bytes.
- Chromium browser matrix: all eight illustrations on cards and programme heroes,
  all 35 catalogue entries, at 320, 390, 768 and 1440px, in light and dark themes.
  Checks include HTML titles, fees and duration, correct enrolment destinations,
  account/enquiry pages, checkout/return routes, full image proportions, PNG fallback,
  JavaScript errors and comparison with the unchanged baseline for overflow.
- `previews/browser-results.json` records the browser matrix. The screenshots in
  `previews/` show desktop cards and desktop/mobile course heroes in both themes.
- `git diff --check` and JavaScript syntax checks pass.

Reproduce using Node 24+, `npm ci --ignore-scripts`, `npm test` and a Playwright
installation available to Node. Set `CHROMIUM_PATH` to your Chromium executable:

```sh
CHROMIUM_PATH=/path/to/chromium node test/artwork-browser.cjs
CHROMIUM_PATH=/path/to/chromium node test/artwork-previews.cjs
```

The browser scripts start an isolated temporary backend/database and remove it
when finished. They never register students or submit payments to production.
The existing automated payment suite uses its test gateway. A new external Stripe
card payment is not part of this asset update.

### Review observations

The supplied graphics are vector dashboard illustrations, not photography. Data
inside them is synthetic. No campus or accreditation claim is introduced. PNG
exports use the supplied substitute fonts; the Excel PNG's minus glyph displays
as a box in the supplied file. Primary SVG masters retain the original text and
font stacks. All original artwork bytes are preserved.

A pre-existing mobile header overflows by about 55px at both 320px and 390px.
The unchanged baseline exhibits the same overflow; the new images introduce no
additional overflow. This update does not redesign the header. Artwork captions
use #666A6E on #F7F6F2 (approximately 5:1 contrast), independent of theme.

## IIS production deployment

The active IIS site is `UOLedu`, backend port 3100, installation
`C:\Apps\LiberlandAtlas`. The release observed before this update is
`20261125-121035-catalogue-93be55d4`. Production has a later isolated account-data
configuration than the original `Publish-Iis.ps1` defaults, and LaunchPad disables
its production activation actions. Do not reset account data or enable LaunchPad
production operations to deploy this artwork.

`deploy/Publish-PremiumAssets.ps1` is a narrow static-asset adaptation of the
existing backup/check/rollback routine. It changes only the two public rendering
files, the supplied public images and an asset deployment marker. The existing
backend, Task Scheduler registration, private environment, database, IIS bindings,
certificates and application pool are retained; no backend restart is needed.
It rejects unexpected changes to active rendering files or the approved catalogue,
verifies source and backup checksums, publishes images before the renderer, then
checks every deployed public file by SHA-256 over HTTPS. Public account/payment
configuration and the complete course response must remain unchanged. Failed
verification restores the original files automatically.

From a ZIP of the reviewed full commit (avoids Windows Git line-ending changes),
run in elevated Windows PowerShell 5.1 on the IIS server:

```powershell
Set-Location '<reviewed checkout>\Liberland-University-Integrated-Journey\university-backend'
.\deploy\Publish-PremiumAssets.ps1 -SourceCommit '<full reviewed SHA>' -WhatIf
.\deploy\Publish-PremiumAssets.ps1 -SourceCommit '<full reviewed SHA>'
```

Save the printed rollback-record path. For manual rollback, using the same
reviewed source:

```powershell
.\deploy\Publish-PremiumAssets.ps1 -Mode Rollback -RollbackRecord '<printed rollback.json>'
```

Rollback checks the active update marker and backup hashes, restores the original
public files, and removes newly added files. Account data and payments are retained.
After publish or rollback, inspect the catalogue and the eight programme links at
`https://universityofliberland.land/index.html?programme=<course-slug>`.
Deployment status and live verification evidence are recorded separately in
`DEPLOYMENT.md`; this implementation report alone is not evidence of deployment.
