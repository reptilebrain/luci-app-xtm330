# luci-app-xtm330

[![CI](https://github.com/reptilebrain/luci-app-xtm330/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/reptilebrain/luci-app-xtm330/actions/workflows/ci.yml)
[![Version 0.8.0](https://img.shields.io/badge/version-0.8.0-c8102e)](Makefile)
![Tested on OpenWrt 25.12.5](https://img.shields.io/badge/OpenWrt-25.12.5-0072bc?logo=openwrt&logoColor=white)
[![MIT License](https://img.shields.io/badge/license-MIT-238636)](LICENSE)

[Build, install and remove the OpenWrt APK](packaging/README.md)

Version 0.8.0 adds a visual editor for the LCD menu. The app includes **System → XTM 330 Fan** alongside the LCD settings and **Status → XTM330**
on the WatchGuard XTM 330 (NC5AE7). Cooling data refreshes every five seconds.
Select **5 min**, **15 min**, **1 h** or **24 h**. Hover, tap or focus a
chart and use the arrow keys to inspect readings. Home and End select
the first and last samples. The timestamps use the browser's time zone.

The xtm330-history service samples both temperatures and FAN1 every five
seconds. It retains 15 minutes at this resolution and up to 24 hours at
one sample per minute. Minute samples are snapshots, so short peaks may
be missed. History lives in /tmp/xtm330-history on tmpfs, survives a page
reload and clears on reboot. Empty space before the first sample means
no data was recorded. Collection continues with the browser closed.

## Component detection

**Status → XTM330** checks the installed components every five seconds
using the existing status RPC. The seven ports and cooling charts work
independently of both optional components.

| Local files | Features |
| --- | --- |
| Executable `/usr/sbin/xtm330-lcd` | Virtual LCD, keys and indicators |
| LCD binary, executable `/etc/init.d/xtm330-lcd` and `/etc/config/xtm330-lcd` | LCD settings and menu editor |
| Executable `/etc/init.d/xtm330_fan` | Fan curve editor |

An installed LCD service that stops responding stays visible as offline.
If the binary is removed, the dashboard stops polling it. Fan detection
checks installation only. The driver readings, curve validation and access
controls still determine whether changes can be applied.

After adding or removing a component, reload LuCI to refresh the System
menu. If manual installation left stale menu entries, invalidate the LuCI
menu index cache and reload the page. A stopped service and a missing
component can be distinguished with `ubus call luci.xtm330 status` and
`ubus call luci.xtm330.panel status`.

## Ethernet ports

Select a jack on **Status → XTM330** with a click, tap or keyboard to see
its device name, bridge when present, negotiated speed, duplex and RX/TX
rates. This is a read-only display. Selecting a port leaves the network
configuration and the physical LCD unchanged.

The indicator layout follows the [XTM 330 Hardware Guide, page 5](https://www.boc.de/pub/media/documents/xtm330/25_Hardware-Guide-WatchGuard-XTM-330.pdf#page=7).

| Indicator | Meaning |
| --- | --- |
| Upper left | Yellow for link. A short blink indicates an increase in received or transmitted bytes. |
| Upper right | Yellow at 1000 Mbit/s, green at 100 Mbit/s and dark at 10 Mbit/s. |
| Both dark | Select the port to distinguish no link, disabled and unavailable states. |

The browser requests `ubus call luci.xtm330 ports` once per second.
The method reads fixed sysfs paths for port0 through port6, excluding the
CPU and inter-switch links. Switch-local physical port numbers repeat
across the two switches. The front labels use the Linux device names.

Rates use byte counter differences divided by elapsed router uptime.
RX is received by the port and TX is sent by the port. A dash means no
valid interval is available. The first sample, counter resets, detected
link or speed changes and gaps of five seconds or more reset the baseline.
Counters reflect what Linux reports and may omit hardware-offloaded traffic.
The pulse represents activity over a sample interval. Its frequency does
not measure throughput. Reduced-motion mode keeps the link light steady.

On 2026-12-13 the test device reported full duplex at 1000 Mbit/s on ports
0 and 6 and 100 Mbit/s on port 1. Ports 2 through 5 had no link. Two live
RPC samples confirmed increasing counters on all three connected ports,
including byte counts above 32 bits. The 10 Mbit/s case was simulated.

## Readings

| Display | Source | Interpretation |
| --- | --- | --- |
| Temperature 5 and 6 | temp5_input, temp6_input | Millidegrees converted to °C. Physical sensor locations are unconfirmed. |
| Fan 1 speed | fan1_input | Measured RPM. Zero triggers a warning. |
| PWM1 duty cycle | pwm1 | Rounded percentage of 255, with the raw value below the charts |
| Fan 1 alarm | fan1_alarm | Hardware alarm flag |
| Sensors mapped to PWM1 | temp5_auto_channels_pwm, temp6_auto_channels_pwm | Bit 0 of each mask |

The solid green and dashed orange temperature traces share one scale.
When the two readings match, the traces overlap. Fan speed has its own
RPM scale. PWM1 uses a fixed 0–100% meter.

The curve view reads seven configured points per sensor from the
W83793. Identical curves appear as one line. The marker uses the
highest available temperature mapped to PWM1 among sensors 5 and 6
and the actual PWM output. Connecting lines are a visual guide.
On the test unit the first four points from 30 through 50 °C all used
84/255, consistent with the measured 33% at 46 °C.

Minima and maxima refer to valid readings
in the current window. Missing measurements appear as unavailable.
The page reports connection failures and retries automatically.
The status dashboard only reads the active curves.

## Fan curve editor

Install the matching [xtm330_fan script](https://github.com/reptilebrain/xtm330-fan-control)
with check_curve and apply_curve support. Ensure it is enabled on boot and
flock is present. The editor expects the same seven SmartFanII points on
Temp 5 and Temp 6, both mapped to PWM1.

Drag a point or enter temperature and raw PWM values. The dashed line shows
the active curve at load time. The solid line previews edits. Tested curve
loads the original reference values into the draft. Discard changes returns
to the loaded values. Neither button writes to the controller.

Keep temperatures strictly increasing from 30 to 60 °C and PWM values
nondecreasing in steps of four, with a minimum of 84 on this unit. Reach at
least 88 by point 5 (54 °C or earlier) and 96 by point 6 (57 °C or earlier).
The final point is locked at 60 °C / 252. These limits reflect one unit.

Review changes checks the draft against the running controller without
writing. Only Apply and save programs both tables. With the matching 0.5.1 fan script, live changes update
one sensor at a time without forcing PWM 252. The curve itself may request
high speed. Startup and fault recovery still use PWM 252 and the fan may
take several minutes to slow down. The script verifies both channels before saving to
/etc/xtm330-fan.curve. Monitor temperatures, alarm and measured RPM after
applying. If verification fails, check hardware status before retrying.

The luci-app-xtm330-fan ACL grants status and check for read access.
Only write access adds luci.xtm330.fan apply. The service validates the
expected active curve again under a lock. No generic shell API is exposed.
Run `node tests/fan.js` for simulated editor and permission tests.

## LCD settings

Upgrade the xtm330-lcd binary and init script together before using
**System → XTM 330 LCD**. Preserve /etc/config/xtm330-lcd on upgrades.
The menu requires this file and the luci-app-xtm330-settings ACL, which
grants UCI access to the display configuration only. Dashboard and panel
control permissions remain separate.

The preview uses sample values and local keys. Try a page order or wait
for the simulated backlight timeout. Choose Skip to hide a slot. Keep
one to four distinct pages. Set rotation to zero for manual navigation.
Always on and Always off lock the live backlight control. Automatic uses
the timeout timer, with zero keeping the light on until manually turned off.

The optional automatic Arm/Disarm mode follows the Fan 1 hardware alarm
every two seconds. Green means clear, red means active and off means the
reading is missing or invalid. The preview assumes a clear alarm.
Fast (25) and Slow (100) use hardware values with unknown time units.
Browser animations approximate the rate and respect reduced motion.

Save & Apply writes the configuration and triggers a service reload.
The first enabled page appears at startup. Existing green_led settings
remain effective until led_mode is explicitly set.

Run `node tests/settings.js` to test form behavior with simulated LuCI
objects. On the device compare `uci show xtm330-lcd` with the form and
`xtm330-lcd --panel status` with the display after applying changes.

## LCD menu editor

Open **System → XTM 330 Menu** with write access to the LCD settings.
Upgrade both the xtm330-lcd binary and its init script to 0.8.0 first.
Keep the existing UCI configuration. Without a custom tree, the service
uses the built-in menu.

1. Select an item to edit it or add a screen with **+ Screen**.
2. Choose two rows from 42 presets or type custom text (20 characters per row).
3. Drag items to reorder them or use the move controls and parent selector.
   Give every submenu at least one child. The limit is 48 items over four levels.
4. Test navigation in **Preview**. Its buttons use sample data in your browser.
5. Choose **Save & Apply** to restart the LCD service with the new menu.
   Press Right on **Status → XTM330** or the physical panel to verify live values.

**Undo** steps back through local edits. **Restore defaults** followed by
**Save & Apply** removes the custom tree. Neither changes status page rotation.

Run `node tests/menu.js` for the editor tests. Supply the path to a native
xtm330-lcd executable as the first argument to also validate the generated
menus against the daemon parser.

## Virtual front panel

Install and start [xtm330-lcd](https://github.com/reptilebrain/xtm330-lcd)
with support for `--panel status`. LuCI reads the two acknowledged 20-character
rows once per second. The panel shows the last key and its source for three
seconds. The daemon owns the serial port and continues working without LuCI.

The four silver buttons below the LCD follow the hardware order (up, down, left, right).
The top indicator reflects LCD service connectivity. The middle Arm/Disarm
indicator shows the last acknowledged LED command.

The Disk indicator pulses yellow for 350 ms when the sum of the per-CPU
fsl-lbc interrupt counters in /proc/interrupts increases between one-second
samples. Hover over the indicator to check availability. The first sample,
missing data and counter resets establish a new baseline without a pulse.
The panel status RPC exposes only the aggregate as flash_irq.

This estimates local bus activity. Both NAND and NOR share the bus.
The physical disk LED is not readable through /sys/class/leds on the
tested unit. Cached reads may produce no interrupts. Several operations
can produce a single pulse. The counter cannot distinguish reads from writes.
On the XTM 330, reading 16 NAND pages from the read-only kernel partition
increased the RPC counter by 16, with stable samples before and after.

With xtm330-lcd 0.7.0, press Right on any status page to open the
main menu. Up and Down browse, Right selects and Left goes back one level.
The breadcrumb shows the current group and selection. The last status page
returns after 30 seconds without an arrow press. Refresh requests do not
extend the timer. The menu runs in the LCD daemon even when LuCI is closed.

Upgrade the daemon binary and both LuCI views together. Existing UCI
settings and panel permissions are sufficient. The local preview under
System → XTM 330 LCD still cycles through sample status pages only.
Use Status → XTM330 for live navigation.

Backlight toggles the LCD light and respects the service timeout.
Green and Red test the separate indicator for five seconds. Stop ends the
test early. These actions have a physical effect even when used remotely.

The separate `luci-app-xtm330-panel` ACL grants read access to
`luci.xtm330.panel status` and write access to `control`. Grant only read
access for monitoring. The original cooling ACL remains read-only.
If the panel is unavailable, check the daemon and ACLs with a fresh login.
The charts continue working independently.

## Requirements

Tested on one XTM 330 running OpenWrt 25.12.5 with LuCI Bootstrap,
luci-mod-status, rpcd-mod-ucode, ucode-mod-fs and the W83793 driver.
The backend checks the board name and the chip at
`/sys/bus/i2c/devices/0-002d`. The cooling dashboard does not require the separate
fan or LCD services.

## Manual installation

For a first installation, check that the seventeen destination files are free.
From this directory on a Linux workstation, replace ROUTER with the SSH
destination for the appliance. The two archives contain only the app files.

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
The hardware trial used the files directly. The package build is untested.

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

The only app method is `luci.xtm330 status`. The optional boolean
`history` includes the RAM cache as a JSON string containing recent and
minute samples. Each row holds Unix seconds, temp5, temp6 and RPM.
The method reads fixed paths. The ACL grants no writes or generic file access.
Temperature values in the response are in millidegrees Celsius.
Unavailable readings are null. A board or chip mismatch returns
`available: false`.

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
[fan-control test report](https://github.com/reptilebrain/xtm330-fan-control/blob/main/README.md#live-save-and-restore-on-2026-12-13)
includes the timing and sampling limits. Edits that increase cooling demand
at the current temperature can still raise fan speed.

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

## License

[MIT](LICENSE)

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for local tests and the pull request workflow.
