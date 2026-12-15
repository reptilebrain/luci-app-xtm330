# Install and maintain the LuCI app

**Recommended for OpenWrt 25.12.5** · [HardHQ APK repository](https://apk.hardhq.com/)

**Firmware warning.** On this XTM 330, OpenWrt 25.12.6 lost all seven Ethernet ports. [Boot tests and recovery to 25.12.5](test-report.md#boot-and-recovery-on-2026-12-14).

Back up the router first. [Verify the key and add the repository once](packaging.md#install-from-hardhq).
If you installed files manually, [review migration steps](packaging.md#existing-manual-installations) before proceeding.
After setup, review the simulation.

```sh
apk add --simulate luci-app-xtm330
```

If the proposed changes are expected, install the package.

```sh
apk add luci-app-xtm330
```

**Alternative download from GitHub Releases**

**[Latest release](https://github.com/reptilebrain/luci-app-xtm330/releases/latest)** · [Signed APK (0.8.0-r4)](https://github.com/reptilebrain/luci-app-xtm330/releases/download/v0.8.0-r4/luci-app-xtm330-0.8.0-r4.apk) · [SHA-256](https://github.com/reptilebrain/luci-app-xtm330/releases/download/v0.8.0-r4/luci-app-xtm330-0.8.0-r4.apk.sha256) · [Public key](https://github.com/reptilebrain/luci-app-xtm330/releases/download/v0.8.0-r4/hardhq-xtm330-2026.pem) · [Release notes](https://github.com/reptilebrain/luci-app-xtm330/releases/tag/v0.8.0-r4)

Verify the HardHQ public key and signature first. [Hardware checks](test-report.md#published-apks-on-2026-12-13) covered 0.8.0-r4 running alone and a reboot with all three published packages installed. The [signed upgrade from 0.8.0-r3 to 0.8.0-r4](test-report.md#individual-signed-upgrade-on-2026-12-13) preserved the autostart setting in the first two trials. Clean installation remains untested. Do not install over manual files. [Verify the APK](packaging.md#download-and-verify) and read the [migration precautions](packaging.md#existing-manual-installations) before the [installation trial](packaging.md#clean-device-trial-unverified). The manual steps below are an alternative.

Earlier hardware results for 0.8.0-r3 include the [signed upgrade from 0.8.0-r2 to 0.8.0-r3](test-report.md#signed-apk-upgrade-on-2026-12-13), [reboot](test-report.md#signed-package-reboot-on-2026-12-13) and [removal and reinstallation](test-report.md#removal-and-reinstallation-on-2026-12-13) on one XTM 330 with both companions installed.

## Requirements

Tested on one XTM 330 running OpenWrt 25.12.5 with LuCI Bootstrap,
`luci-base`, `luci-mod-status`, `rpcd-mod-ucode`, `ucode`, `ucode-mod-fs` and the W83793 driver.
The backend checks the board name and the chip at
`/sys/bus/i2c/devices/0-002d`. The cooling dashboard does not require the separate
fan or LCD services.

## Manual installation

For a first installation, check that the [seventeen destination files](#manual-removal) are free.
From the repository root on a Linux workstation, replace ROUTER with the SSH
destination for the appliance. Use a clean checkout. The commands copy everything under the specified directories.

```sh
tar -C root -cf - usr etc | ssh ROUTER 'tar -C / -xf -'
tar -C htdocs -cf - luci-static | ssh ROUTER 'tar -C /www -xf -'
ssh ROUTER '/etc/init.d/rpcd reload && /etc/init.d/xtm330-history enable && /etc/init.d/xtm330-history restart'
```

Sign in again if required and reload LuCI. Open **Status → XTM330**
or `/cgi-bin/luci/admin/status/xtm330`. If the menu is missing, check
the ACL, the rpcd log and the LuCI menu cache. A manually copied
installation may need to be reapplied after a firmware upgrade.

The Makefile targets an OpenWrt build tree with the LuCI feed installed.
The original hardware trial used manual copies. The feed Makefile has not
been verified by that trial. The [standalone APK build](packaging.md) was tested separately.

## Access and security

Use a trusted administration network. Read-only monitoring does not require
permission to control the panel, modify UCI or apply a fan curve.

### LCD settings

The menu requires `/etc/config/xtm330-lcd` and the luci-app-xtm330-settings ACL, which
grants UCI access to the display configuration only. Dashboard and panel
control permissions remain separate.

### Live panel

The separate `luci-app-xtm330-panel` ACL grants read access to
`luci.xtm330.panel status` and write access to `control`. Grant only read
access for monitoring. The original cooling ACL remains read-only.

### Fan controller

The luci-app-xtm330-fan ACL grants status and check for read access.
Only write access adds luci.xtm330.fan apply. The service validates the
expected active curve again under a lock. No generic shell API is exposed.

## Troubleshooting

- If the panel is unavailable, check the daemon and ACLs with a fresh login. The charts continue working independently.
- If a System entry is missing, check the [component files](dashboard.md#component-detection) and your permissions.
- If the graphs are empty, [compare RPC output with the sensor files](test-report.md#verification).

## Manual removal

Run `/etc/init.d/xtm330-history disable` and
`/etc/init.d/xtm330-history stop`. For a manual installation, remove
the following files and reload rpcd.

- `/etc/init.d/xtm330-history`
- `/usr/libexec/xtm330-history`
- `/usr/share/luci/menu.d/luci-app-xtm330.json`
- `/usr/share/rpcd/acl.d/luci-app-xtm330.json`
- `/usr/share/rpcd/ucode/xtm330`
- `/usr/share/rpcd/ucode/xtm330-panel`
- `/usr/share/rpcd/acl.d/luci-app-xtm330-panel.json`
- `/usr/share/rpcd/acl.d/luci-app-xtm330-settings.json`
- `/www/luci-static/resources/view/system/xtm330.js`
- `/www/luci-static/resources/view/system/xtm330-menu.js`
- `/www/luci-static/resources/xtm330/menu.css`
- `/usr/share/rpcd/ucode/xtm330-fan`
- `/usr/share/rpcd/acl.d/luci-app-xtm330-fan.json`
- `/www/luci-static/resources/view/system/xtm330-fan.js`
- `/www/luci-static/resources/xtm330/fan.css`
- `/www/luci-static/resources/view/status/xtm330.js`
- `/www/luci-static/resources/xtm330/dashboard.css`

[Back to the documentation index](../README.md#documentation)
