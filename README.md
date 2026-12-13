# luci-app-xtm330

Version 0.1.1 adds a read-only cooling dashboard under **Status → XTM330**
on the WatchGuard XTM 330 (NC5AE7). The page polls every five seconds.
It keeps up to five minutes of readings in browser memory. Reloading the
page clears the history. No samples are written to router storage.

## Readings

| Display | Source | Interpretation |
| --- | --- | --- |
| Temperature 5 and 6 | temp5_input, temp6_input | Millidegrees converted to °C. Physical sensor locations are unconfirmed. |
| Fan 1 speed | fan1_input | Measured RPM. Zero triggers a warning. |
| PWM1 duty cycle | pwm1 | Rounded percentage of 255, with the raw value below the charts |
| Fan 1 alarm | fan1_alarm | Hardware alarm flag |
| Sensors mapped to PWM1 | temp5_auto_channels_pwm, temp6_auto_channels_pwm | Bit 0 of each mask |

Charts scale independently. Minima and maxima refer to valid readings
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

For a first installation, check that the five destination files are free.
From this directory on a Linux workstation, replace ROUTER with the SSH
destination for the appliance. The two archives contain only the app files.

```sh
tar -C root -cf - usr | ssh ROUTER 'tar -C / -xf -'
tar -C htdocs -cf - luci-static | ssh ROUTER 'tar -C /www -xf -'
ssh ROUTER '/etc/init.d/rpcd reload'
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
valid readings, missing values, zero RPM, an active
alarm, a failed request and recovery. They also check the read-only ACL.

On the router, compare the RPC output with the sensor files.

```sh
ubus -v list luci.xtm330
ubus call luci.xtm330 status
cd /sys/bus/i2c/devices/0-002d
grep . temp5_input temp6_input fan1_input pwm1 fan1_alarm
```

The only app method is `luci.xtm330 status`. It takes no parameters and
reads fixed paths. The ACL grants no writes or generic file access.
Temperature values in the response are in millidegrees Celsius.
Unavailable readings are null. A board or chip mismatch returns
`available: false`.

### Hardware trial on 2026-12-13

The installed method and the fan status script agreed on 46 °C for
both sensors, 1846 RPM and PWM1 at 84 (33%). No alarm was active.
Both sensors were mapped to PWM1. Anonymous RPC access was denied.
LuCI registered the menu entry and served the installed JS and CSS.
The LCD service remained running. Browser layout checks used the device's
Bootstrap stylesheet and simulated samples at 390 and 1280 pixels.
The authenticated LuCI page still needs a visual check.

## Manual removal

For a manual installation, remove only these files and reload rpcd.

- `/usr/share/luci/menu.d/luci-app-xtm330.json`
- `/usr/share/rpcd/acl.d/luci-app-xtm330.json`
- `/usr/share/rpcd/ucode/xtm330`
- `/www/luci-static/resources/view/status/xtm330.js`
- `/www/luci-static/resources/xtm330/dashboard.css`

## License

[MIT](LICENSE)
