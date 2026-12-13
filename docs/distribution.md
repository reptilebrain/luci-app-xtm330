# XTM 330 package compatibility and distribution

## What works together

The evidence below covers one WatchGuard XTM 330 (NC5AE7), OpenWrt 25.12.5 and APK 3.0.5. It does not establish support for other boards, OpenWrt releases or firmware upgrades.

| Component | Package used in the migration | Integration boundary |
| --- | --- | --- |
| [LuCI](https://github.com/reptilebrain/luci-app-xtm330/releases/tag/v0.8.0-r2) | 0.8.0-r2, noarch | Monitoring can run alone. Panel and fan controls depend on detection of their respective services. |
| [LCD](https://github.com/reptilebrain/xtm330-lcd/releases/tag/v0.8.0-r1) | 0.8.0-r1, powerpc_8548 | Owns /dev/ttyS1 and serves the local panel API. No LuCI or fan package dependency. |
| [Fan 1](https://github.com/reptilebrain/xtm330-fan-control/releases/tag/v0.1.0-r1) | 0.1.0-r1, noarch | Programs the W83793. LuCI is optional. FAN2 control is unverified. |

These versions were migrated **together** from manual files with prerequisites already present. LuCI detected both services and seven ports. History resumed, the LCD reported online and its menu and settings were unchanged. The two fan tables, mappings and saved curve matched the backup. See each project's packaging guide for the transient restart messages and fan speed excursion.

Versions are independent. The suffix `-rN` denotes a packaging revision. Fan **0.5.1-r1** adopts the controller guide's live-update version. The old package already included this behavior. The script has no independent version constant. The new build matched the old packaged file hashes, permissions, dependencies and service hooks in the SDK comparison. Only the old combination above has migration evidence on hardware. No upgrade is needed solely to obtain the live-update behavior.

## Lifecycle evidence and remaining tests

On 13 December 2026 the three original release downloads matched the migration backups and passed checksum and SDK archive verification. The host trial used a temporary powerpc_8548 APK database, dependency stubs, no network and disabled service scripts. Separate hook tests used mock services. Neither test runs the PowerPC daemon on a router.

| Scenario | Evidence | Still required on supervised hardware |
| --- | --- | --- |
| Clean installation | Each APK installed alone in the isolated database. | Install each on a clean image with real dependencies. Check ownership, permissions and first start. |
| Boot | All services enabled after migration. | With approval, boot once with services enabled and again with selected services disabled. Confirm history sampling, LCD state and fan mappings and RPM. |
| Upgrade | Fan 0.1.0-r1 to 0.5.1-r1 passed in isolation. Upgrade hooks tested enabled and disabled with stubs. | Upgrade each package separately. Check settings, enable flags and current behavior with real services. |
| Persistence | Migration retained the LCD settings and fan curve. Sentinel files survived isolated transactions. | Compare actual configuration and menu before and after upgrade, removal, reinstall and boot. History in /tmp is transient. |
| Removal and reinstall | Removal simulated on the router. Each package removed and reinstalled in isolation while the other two stayed installed. | Check file ownership, service cleanup, restored settings and optional controls after reinstall. |
| Independence | No sibling dependency. Host database tests covered standalone and combined installs. | Exercise all subsets, including LuCI alone. Check detection, missing controls and continued operation of remaining services. |
| Failed transaction | Recovery procedure only. | On a spare device, test missing dependencies and failed hooks, then verify recovery and cooling before any reboot. |

Before a trial, record package versions, hashes, boot flags, service state and a cooling baseline. Keep known-good APKs, manual files, configuration and a recovery image off-device. Arrange console access and supervised cooling. Check the planned transaction with `apk add --simulate` using the same options and local file as the intended install. Stop on unexpected removals or file conflicts.

After a failure, keep console access and cooling available. Check the APK database, actual file owners, service state and logs before retrying. A failed hook may leave files installed. Restore a consistent known-good package set and matching configuration, or restore the prepared image if the database cannot be reconciled. Never mix manual files with APK-owned paths. Confirm access, history, LCD and fan control before leaving the unit. No automatic rollback has been demonstrated.

## Signing review

Public APKs are unsigned. SHA-256 detects changed bytes, but a checksum from the same release cannot authenticate its author. Each build script passes an optional `APK_SIGN_KEY` path to `apk mkpkg --sign-key`. The scripts do not enforce where this file lives. Keep it outside the checkout. Their internal `--allow-untrusted` checks validate package structure without requiring a trusted signer.

In isolated source copies, the SDK built each package with a disposable RSA key. Separate `apk verify` checks with an explicit key directory and **without** a trust bypass accepted the matching key and rejected a different key for all three builds. Temporary keys were discarded. No production key, signed public package, router trust bootstrap or feed was tested.

## Proposed HardHQ feed

**Design only.** GitHub Releases remains the download channel. No HardHQ endpoint or key is provisioned. A feed would simplify dependency resolution and updates, at the cost of operating a trusted publisher and maintaining a compatible package set.

1. Qualify a HardHQ HTTPS static host with read-only public access, restricted publishing, logs and snapshot retention. Use separate paths for OpenWrt release, target and ABI, starting with 25.12.5, mpc85xx/p2020 and powerpc_8548. Include the two noarch packages in that tested set. Keep kernel dependencies in the matching OpenWrt feeds.
2. Build from reviewed, protected tags in an unprivileged job. Record commit, toolchain, dependencies and hashes. Require a second approval before a separate signer accepts a manifest. Never expose signing keys to PRs, Git, public hosting, build logs or artifacts. Restrict signing to the three package names and keep encrypted offline recovery material.
3. Sign final APKs and generate a signed `packages.adb` index using the matching SDK. Generate checksums **after** signing. Verify all signatures in a clean trust store and reject unknown keys, altered files, stale indexes and mismatched versions. Publish immutable files first and switch the index atomically. Keep previous snapshots and audit records.
4. Distribute the public key fingerprint through an independent authenticated channel. Verify it before enrolling the key. Test trust scope, repository selection and upgrades on a spare device without `--allow-untrusted`. Do not assume a trusted key is limited to one feed. Avoid unattended cooling updates.
5. Rotate keys with a verified overlap period and rebuild the index. On compromise freeze publication, revoke client trust, replace the key out of band and re-sign reviewed packages. Rehearse rollback and stale mirror recovery before opening the feed.

References: [OpenWrt APK guide](https://openwrt.org/docs/guide-user/additional-software/apk) and [OpenWrt package index build](https://github.com/openwrt/openwrt/blob/main/package/Makefile).

[Package guide](packaging.md) · [Documentation index](../README.md#documentation)
