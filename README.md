# luci-app-xtm330

Version 0.2.0 adds a read-only cooling dashboard under **Status → XTM330**
on the WatchGuard XTM 330 (NC5AE7). The page polls every five seconds.
Select **5 min**, **15 min**, **1 h** or **24 h**. Hover, tap or focus a
chart and use the arrow keys to inspect readings. Home and End select
the first and last samples. The timestamps use the browser's time zone.

The xtm330-history service samples both temperatures and FAN1 every five
seconds. It retains 15 minutes at this resolution and up to 24 hours at
one sample per minute. Minute samples are snapshots, so short peaks may
be missed. History lives in /tmp/xtm330-history on tmpfs, survives a page
reload and clears on reboot. Empty space before the first sample means
no data was recorded. Collection continues with the browser closed.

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
No fan curve, PWM setting, LED or LCD state is changed.

## Requirements

Tested on one XTM 330 running OpenWrt 25.12.5 with LuCI Bootstrap,
luci-mod-status, rpcd-mod-ucode, ucode-mod-fs and the W83793 driver.
The backend checks the board name and the chip at
`/sys/bus/i2c/devices/0-002d`. The app does not require the separate
fan or LCD services.

## Manual installation

For a first installation, check that the seven destination files are free.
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
alarm, a failed request and recovery. They also check the read-only ACL.

On the router, compare the RPC output with the sensor files.

```sh
ubus -v list luci.xtm330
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

## Manual removal

Run `/etc/init.d/xtm330-history disable` and
`/etc/init.d/xtm330-history stop`. For a manual installation, remove
the following files and reload rpcd.

- `/etc/init.d/xtm330-history`
- `/usr/libexec/xtm330-history`
- `/usr/share/luci/menu.d/luci-app-xtm330.json`
- `/usr/share/rpcd/acl.d/luci-app-xtm330.json`
- `/usr/share/rpcd/ucode/xtm330`
- `/www/luci-static/resources/view/status/xtm330.js`
- `/www/luci-static/resources/xtm330/dashboard.css`

## License

[MIT](LICENSE)
