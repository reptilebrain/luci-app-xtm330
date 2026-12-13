# OpenWrt packaging for luci-app-xtm330

Target the WatchGuard XTM 330 (NC5AE7) on OpenWrt 25.12.5.
This is a standalone APK build for a running router. A firmware image
build and an attended firmware upgrade are separate workflows.

[Component compatibility and lifecycle tests](distribution.md) · [Signing review and proposed HardHQ feed](distribution.md#signing-review)

## Verification status

On 13 December 2026, one NC5AE7 running OpenWrt 25.12.5 (APK 3.0.5)
was migrated from manual copies of all three projects. The operator backed
up the configuration, program files, boot links and saved settings, verified
the archives off-device and simulated the combined transaction first.
The migration used locally verified, unsigned APKs with dependencies
already present. The three packages owned all 20 former manual program
files. All 26 installed package files matched their hashes.

The dashboard reported both optional components and seven ports. History
sampling resumed and the four LuCI views matched the previous files.
The history restart reported an already stopped service before starting.

All three services were enabled. The router was not rebooted. Removal
was simulated on the router. A clean installation, in-place APK upgrade,
actual removal, reinstall, signed feed and firmware upgrade have not been
verified on hardware. The installation and removal examples below are for supervised testing only. As an alternative, use the [manual installation guide](installation.md) for a fresh setup.

## Download and verify

**[Latest release](https://github.com/reptilebrain/luci-app-xtm330/releases/latest)** · [OpenWrt APK (0.8.0-r2)](https://github.com/reptilebrain/luci-app-xtm330/releases/download/v0.8.0-r2/luci-app-xtm330-0.8.0-r2.apk) · [SHA-256](https://github.com/reptilebrain/luci-app-xtm330/releases/download/v0.8.0-r2/luci-app-xtm330-0.8.0-r2.apk.sha256) · [Release notes](https://github.com/reptilebrain/luci-app-xtm330/releases/tag/v0.8.0-r2)

Save both files from this release in the same directory. On a Linux workstation, run the following command and check for `OK` before transferring either file.

```sh
sha256sum -c luci-app-xtm330-0.8.0-r2.apk.sha256
```

Stop if verification fails. The release is unsigned. A matching checksum detects corruption but cannot authenticate the publisher. Review the source independently. Other builds of the same version can differ, so always use the matching checksum.

The [hardware test](#verification-status) covered migration on one device with LuCI 0.8.0-r2, LCD 0.8.0-r1 and fan 0.1.0-r1. For an existing manual installation, [review the migration precautions](#existing-manual-installations) before making changes. For a supervised package trial, follow the [clean-device procedure](#clean-device-trial-unverified). The manual guide above remains an alternative for a fresh setup. Keep the APK and checksum off the router for recovery.

## Build and verify

Use a clean checkout on x86-64 Linux with Git, curl, GNU coreutils,
findutils, Python 3, tar and zstd. Run from the repository root on a revision containing `packaging/build.sh`.

```sh
./packaging/build.sh
cd dist
sha256sum -c luci-app-xtm330-0.8.0-r2.apk.sha256
```

The script verifies the pinned OpenWrt SDK archive before extraction,
then uses its apk-tools and fakeroot. It checks ownership, exercises
installation and removal with dependency stubs and scripts disabled in
an isolated APK database, and tests the embedded hooks with mock services.
The GitHub Actions test job uploads the APK and checksum. The checksum
detects corruption. Verify the source and build independently before
trusting an unsigned package. Never install artifacts from unreviewed PRs.

For an experimental signed build, set `APK_SIGN_KEY` to an absolute path to a private APK
signing key outside the checkout. Install the matching trusted public key
on the router separately. CI builds are unsigned.

## Clean-device trial (unverified)

Required packages include `luci-base luci-mod-status rpcd-mod-ucode ucode ucode-mod-fs`.
The LCD and fan control packages are optional. Installing or removing this
app reloads rpcd and can require a new LuCI login.

Never install an APK over a manual installation. Review the [migration precautions](#existing-manual-installations) first.

If the package manager reports a non-repository package, keep a copy
off-device and use `--force-non-repository` only for the verified local APK.

Transfer the APK and matching checksum to `/tmp` over SSH. Before installing, simulate the transaction by adding `--simulate` after `apk add` in the command below. Stop on errors or unexpected changes. Check
the device model and confirm a recovery plan, then run these commands on the router for an independently verified unsigned release or local build. Omit `--allow-untrusted` for trusted
signed builds.

```sh
cd /tmp
test "$(cat /tmp/sysinfo/model)" = 'WatchGuard XTM 330 (NC5AE7)' &&
    sha256sum -c luci-app-xtm330-0.8.0-r2.apk.sha256 &&
    apk add --allow-untrusted ./luci-app-xtm330-0.8.0-r2.apk
/etc/init.d/xtm330-history status
```

The install hook enables and starts the service. To test a higher
package revision, use the same `apk add` command with the new filename.
The upgrade hook is designed to preserve the boot enable flag and restart enabled services.

## Existing manual installations

Back up existing files and service settings off the device first.
Check for unmanaged files at the package destinations. Do not force
overwrites. Stop and disable the manual service in a maintenance window
and move its program files out of the installation paths before adding
the APK. Use the [manual removal list](installation.md#manual-removal). Keep the
LCD and fan settings in place.

If installation fails, restore the backed-up files and previous service
state before rebooting.

## Removal trial (unverified on hardware)

Check the planned transaction with `apk del --simulate luci-app-xtm330` first.
Back up user data and stop if the transaction includes unrelated packages.
The behavior below describes the package hooks and simulation results.

```sh
apk del luci-app-xtm330
```

The history service stops, the app files are removed and rpcd reloads.
The other two packages and their settings are unaffected. The transient
history cache in /tmp/xtm330-history disappears at reboot.

To discard history immediately after removal, delete only the generated
files with `rm -f /tmp/xtm330-history/samples.json /tmp/xtm330-history/samples.json.new`.

## Firmware upgrades

Save the APK and user data off-device before a firmware upgrade.
Custom APKs are not available from the official OpenWrt feeds.

[Back to the documentation index](../README.md#documentation)
