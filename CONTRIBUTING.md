# Contributing to luci-app-xtm330

## Local checks

Use Node.js 22 and Python 3 from the repository root.

```sh
for file in root/usr/share/luci/menu.d/*.json root/usr/share/rpcd/acl.d/*.json; do
    python3 -m json.tool "$file" > /dev/null || exit 1
done
node tests/dashboard.js
node tests/settings.js
node tests/menu.js
node tests/fan.js
```

These tests simulate LuCI. For changes to row IDs or menu encoding,
build the matching native LCD daemon and run
`node tests/menu.js ../xtm330-lcd/xtm330-lcd` with sibling checkouts.
Link the companion PR and describe compatibility with the deployed daemon.

For UI changes, include a redacted screenshot and check narrow screens.
For RPC changes, test read-only access and document any new permissions.
Distinguish browser previews from settings applied on hardware.

## Pull request workflow

1. Start from an up-to-date main branch with `git switch main` and
   `git pull --ff-only origin main`.
2. Create a focused branch, for example `git switch -c fix/menu-navigation`.
3. Add a regression test for behavior changes. Update English documentation
   and run the local checks. Review the staged diff with `git diff --cached --check`.
4. Commit, push with `git push -u origin HEAD` and open a PR against main.
   Link related issues and describe any upgrade or rollback steps.
5. Review the diff and wait for CI to pass before merging through GitHub.
   After merging, switch back to main and pull with `--ff-only`.

Use PRs for all changes, including documentation. CI runs on PRs and
updates to main. It has read-only repository access and never deploys.
Remove credentials, addresses and identifying details from examples and logs.
