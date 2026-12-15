# XTM 330 package compatibility and distribution

## What works together

On 2026-12-13 all three published APKs started together after reboot.
The installed package IDs matched [LuCI 0.8.0-r4](https://github.com/reptilebrain/luci-app-xtm330/releases/tag/v0.8.0-r4),
[LCD 0.8.0-r3](https://github.com/reptilebrain/xtm330-lcd/releases/tag/v0.8.0-r3)
and [fan control 0.5.2-r2](https://github.com/reptilebrain/xtm330-fan-control/releases/tag/v0.5.2-r2).
Together with earlier pair tests, the [single-component checks](test-report.md#published-apks-on-2026-12-13)
cover all seven nonempty combinations across the tested revisions.
Only the complete set was rebooted on 13 December. The [next five boots](#supervised-boots-on-14-december-2026) tested individual packages and disabled services.

### Original migration

The evidence below covers one WatchGuard XTM 330 (NC5AE7), OpenWrt 25.12.5 and APK 3.0.5. It does not establish support for other boards, OpenWrt releases or firmware upgrades.

| Component | Package used in the migration | Integration boundary |
| --- | --- | --- |
| [LuCI](https://github.com/reptilebrain/luci-app-xtm330/releases/tag/v0.8.0-r2) | 0.8.0-r2, noarch | Monitoring can run alone. Panel and fan controls depend on detection of their respective services. |
| [LCD](https://github.com/reptilebrain/xtm330-lcd/releases/tag/v0.8.0-r1) | 0.8.0-r1, powerpc_8548 | Owns /dev/ttyS1 and serves the local panel API. No LuCI or fan package dependency. |
| [Fan 1](https://github.com/reptilebrain/xtm330-fan-control/releases/tag/v0.1.0-r1) | 0.1.0-r1, noarch | Programs the W83793. LuCI is optional. FAN2 control is unverified. |

These versions were migrated **together** from manual files with prerequisites already present. LuCI detected both services and seven ports. History resumed, the LCD reported online and its menu and settings were unchanged. The two fan tables, mappings and saved curve matched the backup. See each project's packaging guide for the transient restart messages and fan speed excursion.

Versions are independent. The suffix `-rN` denotes a packaging revision. Fan **0.5.1-r1** adopts the controller guide's live-update version. The old package already included this behavior. The script has no independent version constant. The new build matched the old packaged file hashes, permissions, dependencies and service hooks in the SDK comparison. Only the old combination above has migration evidence on hardware. No upgrade is needed solely to obtain the live-update behavior.

## Signed upgrade

On 13 December 2026 the same device upgraded all three local APKs together.
The starting fan package was the locally built 0.5.2-r1 candidate.

| Component | Before | Signed release | Hardware report |
| --- | --- | --- | --- |
| LuCI | 0.8.0-r2 | [0.8.0-r3](https://github.com/reptilebrain/luci-app-xtm330/releases/tag/v0.8.0-r3) | [History, ports and views](test-report.md#signed-apk-upgrade-on-2026-12-13) |
| LCD | 0.8.0-r1 | [0.8.0-r2](https://github.com/reptilebrain/xtm330-lcd/releases/tag/v0.8.0-r2) | [Daemon and panel RPC](https://github.com/reptilebrain/xtm330-lcd/blob/main/docs/test-report.md#signed-apk-upgrade-on-2026-12-13) |
| Fan 1 | 0.5.2-r1 | [0.5.2-r2](https://github.com/reptilebrain/xtm330-fan-control/releases/tag/v0.5.2-r2) | [Temperatures, fan speed and curves](https://github.com/reptilebrain/xtm330-fan-control/blob/main/docs/test-report.md#signed-apk-upgrade-on-2026-12-13) |

The operator verified an off-device backup, the release checksums and the
[public PEM fingerprint](packaging.md#download-and-verify). Before enrollment,
`apk verify` reported all three signatures as untrusted. After adding
`hardhq-xtm330-2026.pem` to `/etc/apk/keys/`, all three passed with default
trust settings. The OpenWrt key was unchanged. This persistent enrollment
also affects future APK transactions. The isolated key directory in the
installation guide limits trust to the individual commands.

The operator simulated the local transaction and then ran
`apk --no-network add` with the same three files. APK warned about missing
cached repository indexes. All dependencies were present. All three upgrade
hooks completed without force options or a trust bypass. No other packages
changed. The 17 configuration files and 26 package files matched their
pre-upgrade hashes. Boot links were unchanged. The boot ID stayed the same.
This test did not use a package feed.

## Supervised boots on 14 December 2026

One NC5AE7 running OpenWrt 25.12.5 used the three releases above.
All five boot IDs changed. After each boot all 17 configuration files
and both APK keys matched the backup. Fan 1 reported no alarm at sampling.

| Installed XTM packages | Observed service state | PWM1 | Fan 1 RPM |
| --- | --- | ---: | ---: |
| All three, LCD and history disabled | Both inactive, SmartFanII active | 84 | 2,903 |
| Fan control alone | Both automatic mappings active | 84 | 2,884 |
| LCD alone | Daemon running, socket menu responded | 252 | 11,250 |
| LuCI alone | History running, samples returned by RPC | 252 | 11,157 |
| All three, fan autostart disabled | LCD and history running, manual cooling | 252 | 11,157 |

**The last three boots used a temporary independent cooling script.**
These trials do not establish safe unattended cooling without fan control.
The readings are snapshots. The [serial recovery guide](serial-recovery.md)
covers the separate 25.12.6 failure and the return to 25.12.5.

## Lifecycle evidence and remaining tests

On 13 December 2026 the three original release downloads matched the migration backups and passed checksum and SDK archive verification. The host trial used a temporary powerpc_8548 APK database, dependency stubs, no network and disabled service scripts. Separate hook tests used mock services. Neither test runs the PowerPC daemon on a router.

| Scenario | Evidence | Limits and follow-up |
| --- | --- | --- |
| Clean installation | Each APK installed alone in the isolated database. | Untested on clean hardware and outside this test plan. Restoring settings does not qualify. |
| Boot | Services were enabled after migration. Earlier reboots with unsigned packages restored history, LCD and fan control. A [separate reboot with all three signed packages](test-report.md#signed-package-reboot-on-2026-12-13) confirmed automatic startup. | Single-component boots and disabled services passed under supervision on 14 December. No unprotected cooling trial. |
| Upgrade | Fan 0.1.0-r1 to 0.5.1-r1 passed in isolation. Enabled and disabled hooks passed with stubs. The [combined signed upgrade](#signed-upgrade) passed on hardware. [LuCI 0.8.0-r3 to 0.8.0-r4](test-report.md#individual-signed-upgrade-on-2026-12-13) and [LCD 0.8.0-r2 to 0.8.0-r3](https://github.com/reptilebrain/xtm330-lcd/blob/main/docs/test-report.md) each passed separate signed upgrades with the service running and enabled, then stopped and disabled. | Both also started from stopped with autostart enabled on 14 December. Defer the individual signed fan upgrade until a newer signed release exists. |
| Persistence | Migration retained LCD settings and the fan curve. Sentinel files survived isolated transactions. All 17 settings files survived the signed upgrade and subsequent reboot. The 26 package files, both APK public keys and startup links also matched after reboot. All these checks passed after each reinstall. | Restoration to 25.12.5 passed. Forward upgrade to 25.12.6 failed. History in /tmp is transient. |
| Removal and reinstall | After isolated host trials and router simulations, each signed APK was removed and reinstalled separately on 2026-12-13 without rebooting. See [LuCI](test-report.md#removal-and-reinstallation-on-2026-12-13), [LCD](https://github.com/reptilebrain/xtm330-lcd/blob/main/docs/test-report.md) and [fan control](https://github.com/reptilebrain/xtm330-fan-control/blob/main/docs/test-report.md). | APK ownership matched all 26 files after the boot trials (18 LuCI, five LCD, three fan). Repeat browser and physical controls after recovery. |
| Independence | No sibling dependency. Host database tests covered standalone and combined installs. Each component ran alone and all three pairs continued operating on hardware. LuCI RPC reflected removal and return of each companion. | Verify the visible controls in an authenticated session. |
| Failed transaction | Isolated APK 3.0.5 tests rejected missing dependencies for each package. Script launch failures (exit 127) left packages listed as installed. Removal and reinstall with scripts disabled restored files in the SDK copy. | On a spare device, test missing dependencies and failed hooks, then verify recovery and cooling before any reboot. |

Before a trial, record package versions, hashes, boot flags, service state and a cooling baseline. Keep known-good APKs, manual files, configuration and a recovery image off-device. Arrange console access and supervised cooling. Check the planned transaction with `apk add --simulate` using the same options and local file as the intended install. Stop on unexpected removals or file conflicts.

After a failure, keep console access and cooling available. Check the APK database, actual file owners, service state and logs before retrying. A failed hook may leave files installed. Restore a consistent known-good package set and matching configuration, or restore the prepared image if the database cannot be reconciled. Never mix manual files with APK-owned paths. Confirm access, history, LCD and fan control before leaving the unit. No automatic rollback has been demonstrated.

## Signing review

HardHQ signs GitHub Release APKs starting with LuCI 0.8.0-r3, LCD
0.8.0-r2 and fan 0.5.2-r2. These are packaging revisions. Hardware results
for earlier builds do not verify signed installs. Older assets remain
unsigned. See the [key and verification procedure](packaging.md#download-and-verify).

CI uses disposable keys for positive and negative tests. The release key
is file-protected on a separate signing host. Anyone with access to the
signing account can use it. The publisher compares the CI payload with a
local build, signs it with APK Tools 3 and verifies the result in an isolated
key directory. The SDK's trust bypass is confined to processing unsigned
inputs and isolated tests. No production key is supplied to GitHub.

## HardHQ APK repository

[HardHQ](https://apk.hardhq.com/) is the recommended source for stable packages
on the tested XTM 330 running 25.12.5. [Configure the repository once](packaging.md#install-from-hardhq)
and install only the components you need. GitHub Releases remains available for
pinned downloads. Keep experimental builds out of the stable feed.

On 2026-12-15, APK Tools 3.0.5 on one physical XTM 330 listed the three versions
[above](#what-works-together) from HardHQ. The router already trusted the verified
key. It downloaded all three packages through the public HTTPS endpoint, verified
the signed index and packages and matched the SHA-256 manifest. The installed
package list and 22 previously recorded files were unchanged. No reboot, fresh
installation or upgrade from the feed took place. An isolated client also
rejected unknown keys and modified downloads.

### Publisher checklist

These recommendations include untested procedures for key rotation and disaster recovery.

1. Qualify a HardHQ HTTPS static host with read-only public access, restricted publishing, logs and snapshot retention. Use separate paths for OpenWrt release, target and ABI, starting with 25.12.5, mpc85xx/p2020 and powerpc_8548. Include the two noarch packages in that tested set. Keep kernel dependencies in the matching OpenWrt feeds.
2. Build from reviewed, protected tags in an unprivileged job. Record commit, toolchain, dependencies and hashes. Require a second approval before a separate signer accepts a manifest. Never expose signing keys to PRs, Git, public hosting, build logs or artifacts. Restrict signing to the three package names and keep encrypted offline recovery material.
3. Sign final APKs and generate a signed `packages.adb` index using the matching SDK. Generate checksums **after** signing. Verify all signatures in a clean trust store and reject unknown keys, altered files, stale indexes and mismatched versions. Publish immutable files first and switch the index atomically. Keep previous snapshots and audit records.
4. Distribute the public key fingerprint through an independent authenticated channel. Verify it before enrolling the key. Test trust scope, repository selection and upgrades on a spare device without `--allow-untrusted`. Do not assume a trusted key is limited to one feed. Avoid unattended cooling updates.
5. Rotate keys with a verified overlap period and rebuild the index. On compromise freeze publication, revoke client trust, replace the key out of band and re-sign reviewed packages. Rehearse rollback and stale mirror recovery before resuming publication.

References: [OpenWrt APK guide](https://openwrt.org/docs/guide-user/additional-software/apk) and [OpenWrt package index build](https://github.com/openwrt/openwrt/blob/main/package/Makefile).

[Package guide](packaging.md) · [Documentation index](../README.md#documentation)
