# Deployment status — Issue #3

Implementation and local regression testing completed on 13 December 2026.
Production deployment is pending; no production files have been changed.

Desktop Commander initially reported WIN-VVI80VJUMEG offline. After reconnection,
read-only inspection confirmed:

- IIS site `UOLedu` is started.
- Active release: `C:\Apps\LiberlandAtlas\releases\20261125-121035-catalogue-93be55d4`.
- Task `LiberlandAtlas-UOLedu` is running under `AtlasCampusSvc` from that release.
- Node version is v24.21.0; the remote session is elevated.
- Public account data is isolated from the older deployment defaults. LaunchPad
  production operations are disabled, so they will not be re-enabled for this task.

The connection subsequently stopped responding, including to a read-only date
check. No deployment, activation, database change or rollback was attempted.

Public HTTPS checks before implementation confirmed HTTP 200 for the homepage,
35 catalogue entries, and sandbox payment mode with checkout configured and ready.
The public release marker still identified `20261125-121035-catalogue-93be55d4`.
These observations do not indicate that Premium V3 assets were deployed.

When the server connection is available, use the reviewed
`deploy/Publish-PremiumAssets.ps1` with its manifest. Run PowerShell's parser and
`-WhatIf` preflight on Windows first. The script's actual IIS/filesystem behavior
has not yet been exercised on the server. Preserve its printed rollback record,
then independently check the public marker, asset hashes and visual course routes.
The backup path will be recorded here after a successful publish.
