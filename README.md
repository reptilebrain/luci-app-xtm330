# luci-app-xtm330

[![CI](https://github.com/reptilebrain/luci-app-xtm330/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/reptilebrain/luci-app-xtm330/actions/workflows/ci.yml)
[![Latest release](https://img.shields.io/github/v/release/reptilebrain/luci-app-xtm330)](https://github.com/reptilebrain/luci-app-xtm330/releases/latest)
![Tested on OpenWrt 25.12.5](https://img.shields.io/badge/OpenWrt-25.12.5-0072bc?logo=openwrt&logoColor=white)
[![MIT License](https://img.shields.io/badge/license-MIT-238636)](LICENSE)

Monitor cooling and all seven Ethernet ports on the **WatchGuard XTM 330** in LuCI.
Add the LCD service or fan controller independently to manage the corresponding hardware.

![LuCI dashboard with seven ports, the LCD, temperature and fan history, PWM and curve](docs/images/dashboard.png)

*Status → XTM330 in LuCI, shown with sample readings.*

## Key features

- Inspect up to 24 hours of temperature and fan history alongside live PWM and alarms.
- Select a port to see speed, duplex, bridge and traffic rates without changing the network.
- Operate the physical panel, preview LCD layouts and review fan curves when the matching components are installed.

## Supported hardware and requirements

Tested on one XTM 330 (NC5AE7) with OpenWrt 25.12.5 and LuCI Bootstrap.
Requires `luci-base`, `luci-mod-status`, `rpcd-mod-ucode`, `ucode` and `ucode-mod-fs`.
Cooling readings need the W83793 driver. Neither companion service is required for monitoring.

## Quick installation

**Recommended for OpenWrt 25.12.5** · [HardHQ APK repository](https://apk.hardhq.com/)

**Firmware warning.** On this XTM 330, OpenWrt 25.12.6 lost all seven Ethernet ports. [Boot tests and recovery to 25.12.5](docs/test-report.md#boot-and-recovery-on-2026-12-14).

Back up the router first. [Verify the key and add the repository once](docs/packaging.md#install-from-hardhq).
If you installed files manually, [review migration steps](docs/packaging.md#existing-manual-installations) before proceeding.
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

Verify the HardHQ public key and signature first. [Hardware checks](docs/test-report.md#published-apks-on-2026-12-13) covered 0.8.0-r4 running alone and a reboot with all three published packages installed. The [signed upgrade from 0.8.0-r3 to 0.8.0-r4](docs/test-report.md#individual-signed-upgrade-on-2026-12-13) preserved the autostart setting in the first two trials. Clean installation remains untested. Do not install over manual files. [Verify the download and review migration steps](docs/packaging.md#download-and-verify).

### Manual alternative

1. For a fresh manual install, check the [requirements and destination files](docs/installation.md).
2. From a clean checkout, [copy the two file trees over SSH](docs/installation.md#manual-installation), reload rpcd and enable the history service.
3. Sign back in and open **Status → XTM330**. Use **System** for the optional editors.

## Documentation

| Guide | What it covers |
| --- | --- |
| [OpenWrt packages](docs/packaging.md) | Verify, install, migrate or remove an APK |
| [Compatibility and distribution](docs/distribution.md) | Tested versions, lifecycle checks and signed HardHQ repository |
| [Dashboard](docs/dashboard.md) | Read charts, port activity and live panel indicators |
| [Controls](docs/controls.md) | Configure the LCD, build menus and review a fan curve |
| [Installation and access](docs/installation.md) | Install, check permissions, troubleshoot or remove manual files |
| [Serial recovery](docs/serial-recovery.md) | Diagnose missing ports and recover 25.12.5 without Ethernet |
| [Verification and hardware trials](docs/test-report.md) | Run tests, inspect RPC responses and compare hardware results |
| [Contributing](CONTRIBUTING.md) | Run local checks and submit changes |

## Related projects

- [xtm330-lcd](https://github.com/reptilebrain/xtm330-lcd) drives the physical display, keypad and Arm/Disarm indicator.
- [xtm330-fan-control](https://github.com/reptilebrain/xtm330-fan-control) programs the W83793 fan curve for Fan 1.

## License

[MIT](LICENSE)
