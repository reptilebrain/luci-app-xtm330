# Recovering an XTM 330 over the serial console

On 14 December 2026 one WatchGuard XTM 330 (NC5AE7, mpc85xx/p2020)
lost all seven Ethernet ports after installing the official OpenWrt
25.12.6 squashfs sysupgrade image. We recovered OpenWrt 25.12.5 through
**OpenWrt failsafe** on the serial console. JP1 stayed in its normal
position. We left the EEPROM, bootloader and saved U-Boot environment alone.

**Keep a working 25.12.5 installation while evaluating a replacement.**
This is a supervised recovery record. Use a known-good backup for your
own device. Flashing can destroy data or leave the router inaccessible.
Arrange local console access and cooling before any firmware change.

## Recognize the two failures

| Check | 25.12.6 | Restored 25.12.5 |
| --- | --- | --- |
| Kernel | 6.12.112 | 6.12.94 |
| Switch probe | Two Marvell 88E6171 rev 2 | Same two switches |
| PHY connection failures | Nine, including both internal links | Zero in the rollback log |
| External interfaces | All seven missing in failsafe | `port0` through `port6` present |

The log contained `validation of gmii`, `failed to connect to PHY` and
`-EOPNOTSUPP` before configuration restore. This matches
[OpenWrt issue 26029](https://github.com/openwrt/openwrt/issues/26029).
[PR 26544](https://github.com/openwrt/openwrt/pull/26544) merged into
`openwrt-25.12` on 5 December. The
[driver change](https://github.com/openwrt/openwrt/commit/447d1e810f4e60cf6c80cf18039eed11ef8903cd)
returns NULL for ports that need no PCS. We have not tested a patched
image on this device. Check the exact build before retrying.

A second issue affected **both** firmware versions. Our custom backup
included directory entries with mode 0700, including `etc/`. Boot stopped
at `procd: - ubus -`. After correcting the archive on 25.12.5, startup
completed. This result cannot establish that the correction would fix
Ethernet on 25.12.6.

## Prepare before maintenance

1. Save a standard `sysupgrade -b` archive off-device. Inspect its contents
   with `tar tvzf`. Save package versions, settings hashes, service state,
   the fan curve, SSH access files, the verified HardHQ public key and all
   three signed APKs separately. The default backup omitted the HardHQ key.
   Keep archives private. Do not copy a private signing key to the router.
2. Keep the [official 25.12.5 target files](https://downloads.openwrt.org/releases/25.12.5/targets/mpc85xx/p2020/)
   off-device. Verify the signed checksum list using a trusted OpenWrt
   release key and match the exact XTM 330 image. This trial used
   `openwrt-25.12.5-mpc85xx-p2020-watchguard_xtm330-squashfs-sysupgrade.bin`
   with SHA-256 `06e96678840f9a9ffe37b20617f7376ed8eceb2d310291e7674ed37347e766ee`.
3. Connect the serial console at **115200 8N1** and confirm readable boot
   output. Have the transfer method ready before flashing. Keep power
   stable. If the console goes quiet, establish whether a write is in
   progress before considering a power cycle.
4. [Plan cooling](https://github.com/reptilebrain/xtm330-fan-control/blob/main/docs/installation.md#safety-warning).
   A stock image can lack the fan control service. Our temporary startup
   script used a separate copy of the verified controller's stop action to
   select manual PWM1 252 when automatic control was unavailable. That
   script was local to the test. It cannot protect the system before init
   runs. Monitor actual RPM, alarm and temperatures throughout.

## Recover without Ethernet

1. Allow normal U-Boot startup. At the OpenWrt preinit prompt press
   **f**, then Enter. Confirm the [failsafe shell](https://openwrt.org/docs/guide-user/troubleshooting/failsafe_and_factory_reset)
   and check `cat /tmp/sysinfo/model`, `ls /sys/class/net` and `df -h /tmp`.
   Do not select a factory reset. During this run only `lo`, `eth0` and
   `eth1` were present. Loading `w83793` let us check both sensors at
   34 °C, fan 1 at 10,384 RPM and alarm 0.
2. Transfer the verified image and matching configuration archive to
   RAM as `/tmp/restore.bin` and `/tmp/restore.tgz`. We used a temporary
   PowerPC receiver compiled with the 25.12.5 SDK. We sent the compressed
   receiver as Base64 chunks decoded by ucode, verified its SHA-256, then
   used raw serial transfers in 8 KiB blocks with acknowledgements and
   retries. Both files passed without retries. Allow about 15 minutes.
   This custom transfer tool is not included in the APKs. A terminal
   alone cannot perform that protocol. For an alternative RAM boot see
   the [original TFTP notes](https://www.hardhq.com/blog/old-watchguard-openwrt-router).
3. Confirm `echo "$FAILSAFE"` prints `1`. Compare both hashes with the
   off-device copies. Inspect directory and file permissions in the
   archive. Preserve individual secret file modes. Stop on any discrepancy.

   ```sh
   sha256sum /tmp/restore.bin /tmp/restore.tgz
   tar tvzf /tmp/restore.tgz
   sysupgrade -T -f /tmp/restore.tgz /tmp/restore.bin
   ```

4. Only after validation succeeds and the archive has been reviewed,
   the command below **writes flash and restarts the router**. The test
   validates image acceptance. It cannot detect every permission or
   driver problem. Never force an incompatible image.

   ```sh
   sysupgrade -f /tmp/restore.tgz /tmp/restore.bin
   ```

5. Follow the console through NAND writing and reboot. In this case the
   log confirmed `sysupgrade successful`. When startup stalled again,
   we entered failsafe, ran `mount_root` and found the pending archive
   at `/sysupgrade.tgz`. We compared its hash with the backup, unpacked
   it in private RAM storage and matched the 12 directory modes to the
   original image (0755 for these specific directories). We repacked it,
   unpacked it again, checked 44 file hashes and the startup symlink,
   then atomically replaced the pending archive, synced and rebooted.
   Do not apply recursive permission changes to a live configuration.

## Verify the restored system

Check SSH host identity, WAN, the LAN bridge and the seven port names.
Verify the HardHQ key against the trusted copy, then use the
[package checks](packaging.md#download-and-verify) and each project's
installation guide. We simulated each offline transaction, installed fan
control first and verified both active tables against the saved curve.
We installed LCD and LuCI next. We removed the temporary cooling script
only after confirming automatic control.

All 17 configuration files, 26 package files and both public keys matched
their original hashes. All three services were enabled, LCD RPC was online,
history advanced and WAN was up. Fan 1 settled near 1,790 RPM at PWM 84
with no alarm. This was recovery from a firmware failure. It does not
demonstrate automatic APK rollback or a successful forward upgrade.

For a read-only check after reinstall, compare the following results with
your own baseline. Query history twice several seconds apart.

```sh
ubus call system board
ls /sys/class/net
ubus call luci.xtm330 ports
ubus call luci.xtm330 status '{"history":true}'
ubus call luci.xtm330.panel status
/etc/init.d/xtm330_fan status
cat /sys/bus/i2c/devices/0-002d/fan1_alarm
apk list --installed | sort
```

### Package versions after rollback

The same 174 package names were present, but 46 versions differed.
The changes covered 15 LuCI packages, 11 ucode packages including
libucode, five rpcd packages, two uHTTPd packages and 13 other packages
related to networking, TLS, certificates, CGI and firmware management.
The three XTM package versions matched. Review the version inventory
before returning a recovered system to service. In particular,
`libmbedtls21` went from 3.6.7-r1 to 3.6.6-r2. Review the
[3.6.7 security fixes](https://github.com/Mbed-TLS/mbedtls/releases/tag/mbedtls-3.6.7)
against the distribution patches and enabled features. We did not
assess exposure or bulk-upgrade the restored system.

### Package updates after recovery

On 2026-12-14, the operator updated packages in stages on the recovered
25.12.5 system. These counts describe the observed transactions on one
device. They are not a general upgrade procedure.

| Stage | Packages changed |
| --- | ---: |
| Mbed TLS, CA bundle and dnsmasq | 3 |
| rpcd, uHTTPd and CGI support | 8 |
| BusyBox, libubox and libblobmsg-json | 3 |
| LuCI (15) and ucode (11) | 26 |
| zlib, jshn, libjson-script, px5g-mbedtls and owut | 5 |
| PPP and Wi-Fi packages | 7 |
| netifd and odhcp6c | 2 |

The final inventory included `libmbedtls21` 3.6.8-r1. The 54 version
changes count from the restored baseline and include updates beyond
the rollback differences. Updating user space did not replace the
firmware or test the Ethernet driver fix.

See the [final reboot checks](test-report.md#openwrt-package-updates-on-2026-12-14)
for the scope of file verification and the outstanding IPv6 limitation.

[Back to the documentation index](../README.md#documentation)
