# Dashboard and virtual front panel

Open **Status → XTM330**. Cooling data refreshes every five seconds.
Select **5 min**, **15 min**, **1 h** or **24 h**. Hover, tap or focus a
chart and use the arrow keys to inspect readings. Home and End select
the first and last samples. The timestamps use the browser's time zone.

The `xtm330-history` service samples both temperatures and Fan 1 every five
seconds. It retains 15 minutes at this resolution and up to 24 hours at
one sample per minute. Minute samples are snapshots, so short peaks may
be missed. History lives in `/tmp/xtm330-history` on tmpfs, survives a page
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

Minima and maxima refer to valid readings
in the current window. Missing measurements appear as unavailable.
The page reports connection failures and retries automatically.
The status dashboard only reads the active curves.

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

With xtm330-lcd 0.7.0 or later, press Right on any status page to open the
main menu. Up and Down browse, Right selects and Left goes back one level.
The breadcrumb shows the current group and selection. The last status page
returns after 30 seconds without an arrow press. Refresh requests do not
extend the timer. The menu runs in the LCD daemon even when LuCI is closed.

Upgrade the daemon binary and both LuCI views together. Existing UCI
settings and panel permissions are sufficient. The local preview under
**System → XTM 330 LCD** still cycles through sample status pages only.
Use **Status → XTM330** for live navigation.

Backlight toggles the LCD light and respects the service timeout.
Green and Red test the separate indicator for five seconds. Stop ends the
test early. These actions have a physical effect even when used remotely.

For write access, review the [permissions](installation.md#access-and-security).
The [settings and menu previews](controls.md) use sample values. The live panel sends commands to the appliance.

[Back to the documentation index](../README.md#documentation)
