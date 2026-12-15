# Publishing the extension

How a new version of the RetractorDB RQL extension (`michalwidera.rql`) gets to the [Visual Studio Marketplace](https://marketplace.visualstudio.com/items?itemName=michalwidera.rql). This file is for maintainers; it is not part of the extension package.

## Accounts

- Marketplace publisher: `michalwidera` (shown as "Michal Widera"), management page <https://marketplace.visualstudio.com/manage/publishers/michalwidera>.
- The publisher belongs to the author's **personal Microsoft account**. Sign in to the Marketplace management page with that account; a work or school account shows an empty page without the publisher.
- Azure DevOps organization of the same account: `widera` (`https://widera.visualstudio.com`). It is needed only for Personal Access Tokens (PATs).

## Release procedure (Trusted Publishing, recommended)

Publishing runs in GitHub Actions ([.github/workflows/publish.yml](.github/workflows/publish.yml)) with Marketplace Trusted Publishing: GitHub issues a short-lived OpenID Connect token, the Marketplace exchanges it for a credential valid for 15 minutes, and no secret is stored anywhere.

For each release:

1. Raise `version` in `package.json` (e.g. `0.1.1`).
2. Add a section for that version at the top of `CHANGELOG.md`.
3. Run the unit tests: `npm test`.
4. Optionally check the package contents: `npx @vscode/vsce ls`.
5. Commit, push `main`, then tag and push the tag:
   ```bash
   git tag -a v0.1.1 -m "rql-vscode 0.1.1"
   git push origin refs/tags/v0.1.1:refs/tags/v0.1.1
   ```
6. The `Publish` workflow starts on the tag. It stops if the tag is not `v` + the `package.json` version, runs the tests, builds the package and publishes it. Check the run in the repository's Actions tab.
7. The Marketplace verifies a new version before showing it; this takes from a few minutes to about half an hour. The status is on the publisher's management page.

The workflow can also be started by hand (Actions → Publish → Run workflow); it then publishes the version in `package.json` of the selected branch. Publishing a version that already exists fails.

## One-time setup of Trusted Publishing

Done once, before the first release through the workflow:

1. Sign in to <https://marketplace.visualstudio.com/manage> with the personal Microsoft account.
2. Open the publisher `michalwidera`.
3. Select **Trusted Publishing**.
4. Expand **Create** and enter:
   - **Policy name**: `Release workflow`
   - **Repository owner**: `michalwidera`
   - **Repository**: `rql-vscode`
   - **Workflow**: `publish.yml`
   - **Environment**: leave empty (the workflow uses no GitHub environment)
5. Select **Create**.

The policy is bound to the workflow file name. Renaming `publish.yml`, moving the repository or adding a GitHub environment to the job needs a matching change of the policy.

## Fallback: publishing from a terminal with a PAT

Until **January 27, 2027** a PAT scoped to *All accessible organizations* still works. After that date Azure DevOps no longer supports such global PATs, and this route stops working; use Trusted Publishing.

1. In `https://widera.visualstudio.com/_usersSettings/tokens` create a token: **Organization** = *All accessible organizations*, **Scopes** = *Custom defined* → *Show all scopes* → **Marketplace: Manage**. Copy it; it is shown once.
2. In the repository:
   ```bash
   npx @vscode/vsce login michalwidera   # paste the token
   npx @vscode/vsce publish
   ```
   Without a system credential store (e.g. in WSL) `vsce` saves the token as plain text in `~/.vsce`. To avoid that, skip `login` and pass the token for one command only: `VSCE_PAT='<token>' npx @vscode/vsce publish`.

Never put a token into a file of this repository.

## Building a package without publishing

- `npx @vscode/vsce package` builds `rql-<version>.vsix` (the same tool the workflow uses).
- `python3 build.py` builds an equivalent package without Node.js.

## Release history

| Version | Date | Route |
|---|---|---|
| 0.1.0 | 2026-12-15 | first Marketplace release, `vsce publish` from a terminal with a global PAT; tag `v0.1.0` |

## References

- Publishing extensions, including Trusted Publishing: <https://code.visualstudio.com/api/working-with-extensions/publishing-extension>
- Retirement of global PATs in Azure DevOps: <https://devblogs.microsoft.com/devops/retirement-of-global-personal-access-tokens-in-azure-devops/>
