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

There was no reboot during this upgrade. Clean installation, removal
and reinstallation of the signed package remain unverified on hardware.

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

[Back to the documentation index](../README.md#documentation)
