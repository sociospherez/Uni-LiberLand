# Production deployment — Issue #3

Deployed and verified on **13 December 2026 at 21:01 UTC**.

- Website: https://universityofliberland.land
- Deployed source commit: `22be21e86bb690c6d01d1c885fca939a8b3acbdd`
- Asset update: `20261213-210112-premium-assets-01f3b085`
- Public verification marker: https://universityofliberland.land/atlas-premium-assets.json
- IIS site: `UOLedu`; backend task: `LiberlandAtlas-UOLedu`; port: 3100.
- Existing backend release retained: `20261125-121035-catalogue-93be55d4`.

## Completed checks

All 19 deployment files downloaded from the pinned source commit with matching
SHA-256 hashes. Windows PowerShell 5.1 parsing and the `-WhatIf` preflight passed.
The publisher's exact file replacement function was exercised on temporary
Windows files for replacement, new-file creation and restoration before publishing.

The production file backup was verified, then images, CSS and renderer were
published without restarting the backend. Every one of the 19 public files
passed SHA-256 verification over HTTPS. The complete 35-course API response and
public account/payment configuration remained unchanged. Home, account portal,
checkout and payment-return pages returned HTTP 200.

Independent public HTTPS checks confirmed the update marker, source commit and
unchanged sandbox payment configuration. A live browser check verified all eight
programme illustrations load from their expected SVG paths and retain correct
enrolment destinations, including the descriptive analytics Python mapping.
The live Excel hero was also visually inspected. The existing logo remains
byte-for-byte identical to the supplied logo.

The original 13-test suite and desktop/tablet/mobile light/dark browser matrix
passed before deployment; results and visual previews are in this directory.
No production accounts were created and no external Stripe charge was submitted.
IIS bindings, certificates, private environment, account data and backend task
were retained. LaunchPad's disabled production controls were not enabled.

## Backup and rollback

Verified rollback record:

```text
C:\Apps\LiberlandAtlas\private\backups\20261213-210112-premium-assets-01f3b085\rollback.json
```

On the IIS server, from the downloaded reviewed publisher:

```powershell
& 'C:\Deploy\Atlas-PremiumAssets-64f6115\deploy\Publish-PremiumAssets.ps1' `
  -Mode Rollback `
  -RollbackRecord 'C:\Apps\LiberlandAtlas\private\backups\20261213-210112-premium-assets-01f3b085\rollback.json'
```

Rollback validates the active update marker and backup checksums, restores the
original public files and removes newly introduced assets. It does not change
account data or payments. Production rollback was not needed; restoration of
temporary files was tested on the Windows host.
