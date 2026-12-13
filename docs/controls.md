# LCD and fan settings

The [dashboard](dashboard.md#component-detection) detects each optional service independently.
Use **Status → XTM330** for live readings. The settings previews stay in the browser.

## LCD settings

Upgrade the xtm330-lcd binary and init script together before using
**System → XTM 330 LCD**. Preserve `/etc/config/xtm330-lcd` on upgrades.
See [LCD permissions](installation.md#access-and-security).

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

## LCD menu editor

![Menu editor showing the Overview screen with sample values](images/menu.png)

LuCI app 0.8.0 introduced the visual menu editor. Open **System → XTM 330 Menu** with write access to the LCD settings.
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

## Fan curve editor

Open **System → XTM 330 Fan**. Keep the appliance under observation while applying changes.
A software check cannot establish a safe minimum speed for a different fan.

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

**Review changes** checks the draft against the running controller without
writing. Only **Apply and save** programs both tables. With the matching 0.5.1 fan script, live changes update
one sensor at a time without forcing PWM 252. The curve itself may request
high speed. Startup and fault recovery still use PWM 252 and the fan may
take several minutes to slow down. The script verifies both channels before saving to
`/etc/xtm330-fan.curve`. Monitor temperatures, alarm and measured RPM after
applying. If verification fails, check hardware status before retrying.

See [hardware observations and sampling limits](test-report.md#fan-editor-trial-on-2026-12-13).

[Back to the documentation index](../README.md#documentation)
