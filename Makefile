include $(TOPDIR)/rules.mk

LUCI_TITLE:=WatchGuard XTM 330 cooling dashboard and front panel
LUCI_DEPENDS:=+luci-base +luci-mod-status +rpcd-mod-ucode +ucode +ucode-mod-fs
PKG_VERSION:=0.8.0
PKG_RELEASE:=2
PKG_LICENSE:=MIT

include $(TOPDIR)/feeds/luci/luci.mk
