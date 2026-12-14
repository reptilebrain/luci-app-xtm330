# Verification and hardware trials

Run workstation checks from the repository root. Start with the [local test prerequisites](../CONTRIBUTING.md).

## Verification

Run `node tests/dashboard.js` on a workstation with Node.js 22.
The tests cover immediate and deferred polling, overlapping requests,
all four time windows, keyboard inspection, valid readings, missing values, zero RPM, an active
alarm, a failed request and recovery. They also check both ACLs, panel navigation, offline recovery and read-only access.

On the router, compare the RPC output with the sensor files.

```sh
ubus -v list luci.xtm330
ubus call luci.xtm330 ports
ubus call luci.xtm330.panel status
ubus call luci.xtm330 status
ubus call luci.xtm330 status '{"history":true}'
/etc/init.d/xtm330-history status
cd /sys/bus/i2c/devices/0-002d
grep . temp5_input temp6_input fan1_input pwm1 fan1_alarm
```

The cooling method is `luci.xtm330 status`. The same object exposes `ports`. The optional boolean
`history` includes the RAM cache as a JSON string containing recent and
minute samples. Each row holds Unix seconds, temp5, temp6 and RPM.
The method reads fixed paths. The ACL grants no writes or generic file access.
Temperature values in the response are in millidegrees Celsius.
Unavailable readings are null. A board or chip mismatch returns
`available: false`.

## Editor checks

Run `node tests/settings.js` to test form behavior with simulated LuCI
objects. On the device compare `uci show xtm330-lcd` with the form and
`xtm330-lcd --panel status` with the display after applying changes.

Run `node tests/menu.js` for the editor tests. Supply the path to a native
xtm330-lcd executable as the first argument to also validate the generated
menus against the daemon parser.

Run `node tests/fan.js` for simulated editor and permission tests.

## Hardware observations

### Hardware trial on 2026-12-13

The installed method and the fan status script agreed on 46 °C for
both sensors, 1846 RPM and PWM1 at 84 (33%). No alarm was active.
Both sensors were mapped to PWM1. Anonymous RPC access was denied.
LuCI registered the menu entry and served the installed JS and CSS.
The LCD service remained running. Browser layout checks used the device's
Bootstrap stylesheet and a captured live response at 390 and 1280 pixels.
The operator also confirmed the updated layout in the authenticated LuCI view.

### Fan editor trial on 2026-12-13

Using **System → XTM 330 Fan** with the matching 0.5.1 script, the operator
saved PWM 92 at 54 °C and 104 at 57 °C, then restored 88 and 96 respectively.
Both Temp 5 and Temp 6 and the saved file matched each curve. At 44–45 °C
the monitored restore held PWM 84 with no Fan 1 alarm. Measured speed
stayed between 1,821 and 1,841 RPM throughout the monitoring window.

Monitoring began one second after the first save. The
[fan-control test report](https://github.com/reptilebrain/xtm330-fan-control/blob/5edcd7d64dea887467f9caf92357ad5fddfecb9d/README.md#live-save-and-restore-on-2026-12-13)
includes the timing and sampling limits. Edits that increase cooling demand
at the current temperature can still raise fan speed.

### Network ports

On 2026-12-13 the test device reported full duplex at 1000 Mbit/s on ports
0 and 6 and 100 Mbit/s on port 1. Ports 2 through 5 had no link. Two live
RPC samples confirmed increasing counters on all three connected ports,
including byte counts above 32 bits. The 10 Mbit/s case was simulated.

### Flash activity and cooling

On the XTM 330, reading 16 NAND pages from the read-only kernel partition
increased the RPC counter by 16, with stable samples before and after.

On the test unit the first four points from 30 through 50 °C all used
84/255, consistent with the measured 33% at 46 °C.

See the [APK migration results](packaging.md#verification-status) for the later package trial.

## Signed APK upgrade on 2026-12-13

One WatchGuard XTM 330 (NC5AE7) running OpenWrt 25.12.5 and APK 3.0.5
upgraded `luci-app-xtm330` from **0.8.0-r2** to **0.8.0-r3** in a
[combined three-package transaction](distribution.md#signed-upgrade).
The router rejected all three signatures before the verified HardHQ
public key was added to `/etc/apk/keys/`. Its default trust store then
accepted all three. The operator simulated the offline upgrade first.
No trust bypass or force options were used.

The history service was running and the RPC feed returned new samples.
LuCI detected both companion services. All seven ports kept their link
states and speeds. The web server returned the login form and all four
JavaScript views matched the installed files. This check did not include
an authenticated browser session or edits through the UI.

The upgrade itself did not include a reboot or removal. Clean installation
remains unverified on hardware.

## Signed package reboot on 2026-12-13

A separate normal reboot on the same XTM 330 (NC5AE7, OpenWrt 25.12.5)
confirmed automatic startup with LuCI 0.8.0-r3, LCD 0.8.0-r2 and fan
control 0.5.2-r2 installed together. The boot ID changed and SSH
returned after 42 seconds. No manual service restart was needed.

The package inventory and startup links were unchanged. All 17
configuration files, 26 package files and both APK public keys matched
their pre-reboot SHA-256 hashes.

The history service started automatically and returned new samples.
LuCI detected both companion services. Link states and speeds matched
across all seven ports. The unauthenticated HTTP request returned the
login form (403), and all four served JavaScript files matched their
installed copies. No authenticated browser session was tested.

## Removal and reinstallation on 2026-12-13

On one WatchGuard XTM 330 (NC5AE7) running OpenWrt 25.12.5, the operator
backed up the system, simulated each transaction and removed only
`luci-app-xtm330` 0.8.0-r3. The other two packages in the signed set
(LuCI 0.8.0-r3, LCD 0.8.0-r2, fan control 0.5.2-r2) stayed installed.
The same signed APK passed default trust verification and was reinstalled
offline without force options or a trust bypass. APK warned about missing
cached indexes. The boot ID did not change.

The application files and history startup links disappeared. The history
process stopped and the XTM RPC objects disappeared. The transient
`samples.json` cache remained. Four direct LCD socket reads showed an
online panel with two populated rows. The page changed from 2 to 1
without a daemon restart. Both fan curves and mappings stayed active.
PWM remained at 84, temperatures were 43–44 °C and speed was 2,922–2,954 RPM.

After reinstallation the history feed advanced, all three RPC objects
returned and LuCI detected both companions. The panel was online. All
four JavaScript files and three stylesheets served over HTTP matched disk.
The combined log included a `ubus service delete` warning (`Not found`)
for `xtm330-history`. This is consistent with stopping an absent service
during restart. The log does not identify which hook emitted it.

All seven port link states and speeds matched. No fan alarm appeared in
32 samples about one second apart. Shorter transients cannot be excluded.
After reinstallation the package inventory, APK world file, startup link
targets and hashes of 17 configuration files, 26 package files and both
APK public keys matched the backup. This test did not cover standalone
operation, an authenticated browser session or physical panel checks.

## Direct start on reinstallation

On 2026-12-13, after a verified backup, the operator removed `luci-app-xtm330`
0.8.0-r3 and installed a locally signed 0.8.0-r4 candidate offline on one
XTM 330 running OpenWrt 25.12.5. Both transactions were simulated first.
APK accepted the signature with the existing trust store. The install hook
used `start` instead of `restart`. No missing-service warning appeared.
APK still warned about missing cached indexes.

The history feed advanced after installation and again after the LCD test.
The 17 configuration files, 26 package files, two public keys, startup
links and active fan curves matched the backup. No reboot, in-place
upgrade, authenticated browser session or physical panel test was performed.
The packaged hook also propagated a simulated start failure in host tests.

## Published APKs on 2026-12-13

One WatchGuard XTM 330 (NC5AE7) on OpenWrt 25.12.5 ran LuCI 0.8.0-r4,
LCD 0.8.0-r3 and fan control 0.5.2-r2 individually on an existing system.
The operator simulated each transaction and installed the downloaded
GitHub Release APKs offline using the default trust store. No force
options or signature bypass were used. Only offline index warnings
appeared. Each single-package state retained 172 packages and all 17
configuration files. Only the two companions were absent.

With only LuCI installed, the LCD, settings and fan flags were false.
Panel RPC reported offline. Sensor readings remained available and
the latest history sample advanced by 10 seconds. The dashboard and fan
JavaScript files served over HTTP matched disk. All seven ports kept
their link states and speeds.

### Reboot with all three published packages

The installed APK identifiers and registered hook IDs matched the
release downloads. The boot ID changed and SSH returned after 42 seconds.
No manual service restart was needed. All 174 packages, APK world entries,
startup link targets and hashes of 26 package files, 17 configuration
files and both public keys matched the pre-reboot backup.

History resumed and both companions were detected. Seven port link
states and speeds matched. The unauthenticated HTTP request returned
the login form (403). All four JavaScript files and three stylesheets
served over HTTP matched their installed copies.

These checks did not cover a clean image, boot with only one component,
an authenticated browser session or physical panel interaction.

## Individual signed upgrade on 2026-12-13

On one WatchGuard XTM 330 (NC5AE7) running OpenWrt 25.12.5, the operator
backed up the system and tested `luci-app-xtm330` 0.8.0-r3 to 0.8.0-r4
twice. Before each trial, only this package was downgraded to 0.8.0-r3.
Each offline transaction was simulated first. The published APKs passed
SHA-256 and signature checks with the router's default trust store.
No package removal, force option, signature bypass or reboot was needed.
APK reported only missing offline index warnings.

| State of `xtm330-history` before upgrade | Observed after upgrade |
| --- | --- |
| Running, autostart enabled | The process restarted with a new ID and autostart remained enabled. The history feed returned new samples. |
| Stopped, autostart disabled | Both checks found no process and autostart remained disabled. The history timestamp stayed fixed. |

The LCD daemon kept the same process ID and remained online.
The operator then manually enabled and started `xtm330-history`.
All 17 configuration hashes matched at every checkpoint. No unrelated
package changed.

After both packages returned to normal operation, history advanced and
the panel changed pages. The 174-package inventory, APK world entries,
hook IDs, 26 package file hashes, public keys, startup links, seven port
link states and speeds, and both fan tables matched the baseline.
PWM stayed at 84 with no alarm at the sampled checkpoints.

These trials did not cover a stopped service with autostart enabled,
an authenticated browser session, physical keypad checks or an individual
fan package upgrade.

## Boot and recovery on 2026-12-14

On one WatchGuard XTM 330 (NC5AE7) with OpenWrt 25.12.5 and luci-app-xtm330 0.8.0-r4,
the history service started with only the LuCI package installed. RPC returned fresh samples. History stayed inactive when disabled at boot.

The separate signed 0.8.0-r3 to 0.8.0-r4 upgrade started the stopped history service because autostart was enabled. The companion process ID stayed unchanged.

Five supervised boots covered each package alone, history and LCD
disabled together, and fan autostart disabled separately. The 17 settings
files and two public keys matched after each boot. **A temporary cooling
script selected manual PWM1 252 when fan control was absent or disabled.**
Do not rely on an earlier hardware setting surviving a reboot.

The official 25.12.6 image lost all seven Ethernet ports during PHY setup.
After serial failsafe recovery to 25.12.5 and signed offline reinstall,
the 17 settings files, both keys and all 26 XTM package files matched
the original hashes. History advanced and WAN was up.

[Serial recovery and firmware limits](serial-recovery.md) covers the separate archive permissions issue,
the 46 other package version changes and the driver fix awaiting testing.
Clean installation, interactive browser and keypad checks after recovery,
and recovery from a failed APK hook on hardware remain unverified.

## OpenWrt package updates on 2026-12-14

One WatchGuard XTM 330 (NC5AE7) stayed on OpenWrt 25.12.5
(`r33051-f5dae5ece4`). Comparing the recovered system before the first
update with the final reboot showed 54 version changes across the same
174 installed packages. The earlier count of 46 compares the inventories
immediately before and after firmware recovery. All three XTM packages
kept their versions throughout the updates.

After a verified backup and a simulation, the final transaction upgraded
only `netifd` (2026.02.26~cbb83a18-r1 to r2) and `odhcp6c`
(2026.06.20~07d324ee-r1 to 2026.06.27~10a52220-r3). After a serial-monitored
reboot, the binaries and both DHCP scripts matched the staged files.
SHA-256 checks matched the pre-transaction baseline for 20 settings,
key and APK state files and 23 files from the XTM package lists.
The earlier recovery check covered 26 XTM files.

With `luci-app-xtm330` 0.8.0-r4, the LuCI login form loaded and the four
XTM JavaScript assets served over HTTP matched their saved hashes. The
status, ports and LCD panel RPC calls returned data. No authenticated
browser session or settings changes were tested in this check.

[Update sequence and inventory](serial-recovery.md#package-updates-after-recovery)

All seven Ethernet ports retained their link states. IPv4 WAN and LAN
addresses were unchanged and DNS resolution worked. WAN6 remained
pending without a global IPv6 address, as before the update. After
refreshing the configured feeds, `apk list --upgradable` returned no
entries at the time of the check. OpenWrt 25.12.6 was not retested.

[Back to the documentation index](../README.md#documentation)
