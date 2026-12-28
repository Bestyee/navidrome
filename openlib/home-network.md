# Navidrome 家庭音乐库使用与恢复

**在家听歌**　电脑保持开机、已登录 Windows 且未睡眠。手机、平板或其他电脑连到同一台中兴 F50 的主 Wi-Fi，在浏览器打开 **[http://navidrome.local/](http://navidrome.local/)**，用 Navidrome 账号登录。建议收藏这个地址。安卓和 iPhone 均已实测播放成功。

**出门听歌**　两端连接同一个 Tailscale 私人网络，在手机浏览器打开电脑的 Tailscale Serve HTTPS 地址。地址可在电脑上用下文命令查询。远程入口目前显示官方网页。

## 访问地址

| 用途 | 地址 | 页面 |
| --- | --- | --- |
| 家中首选 | [http://navidrome.local/](http://navidrome.local/) | 定制前端，自动跳转到 `/app/` |
| 家中备用 | `http://<电脑的 WLAN IPv4 地址>:4534/app/` | 定制前端，适合排查域名解析 |
| 电脑本机 | [http://127.0.0.1:4534/app/](http://127.0.0.1:4534/app/) | 定制前端，离开 F50 仍可在电脑上使用 |
| 电脑本机 | [http://127.0.0.1:4533/app/](http://127.0.0.1:4533/app/) | 官方网页，可单独检查后端 |
| 外出 | `tailscale serve status` 显示的 `https://…ts.net/` | 官方网页，限获准的 Tailscale 设备 |

不同地址可能需要分别登录，使用同一 Navidrome 账号即可共享曲库、歌单和收藏。播放器偏好保存在各浏览器中。定制前端在视口宽度小于 810 个 CSS 像素时沿用原版播放器，手机竖屏没有桌面黑胶界面是正常现象。

## 音乐走哪条路

```text
在家   手机或平板 → F50 Wi-Fi → 电脑 WLAN 地址的 TCP 80 或 TCP 4534
                       → 定制前端 (127.0.0.1:4534) → Navidrome 后端 (127.0.0.1:4533) → 曲库

外出   手机或平板 → Tailscale Serve HTTPS → Navidrome (127.0.0.1:4533) → 曲库
```

在家只使用 F50 的 Wi-Fi 和局域网转发能力，无需额外路由器、Tempo 或 VPN。局域网播放的音频不经过 F50 的移动数据出口。其他应用和后台联网仍可能使用套餐流量。要复测，可在手机上暂时关闭移动数据和 VPN，保持 Wi-Fi 连接，用域名播放一首未缓存的歌。

**保留原始 FLAC 音质。** 两个家庭入口不做音频转码。浏览器能否直接播放原文件取决于格式支持和 Navidrome 播放器设置。在用户菜单的「播放器和 API 密钥」（Players & API keys）中找到对应浏览器，转码格式和最大码率均留空。此前试用的 Tempo 单独配置了移动数据 Opus 192 kbps，不影响浏览器。若再用 Tempo，先在「设置 → 转码」中把移动数据格式和码率恢复为原始。

### 家庭网络边界

- 电脑通过 WLAN 接入 F50，使用 DHCP。初次验证时电脑为 `192.168.0.16/24`，网关为 `192.168.0.1`。没有固定为 `.88`。IP 变化后优先使用域名。
- 两个入口分别运行 `.local/f50-lan/f50.cjs`，约每 10 秒检查 WLAN、SSID、接入点 BSSID 和 `192.168.0.0/24` 网段。条件不符会停止局域网监听。更换热点、无线频段或网段后，要核对这些条件及防火墙规则。
- 域名入口通过 `@homebridge/ciao` 发布 mDNS 名称 `navidrome.local`，指向当前 WLAN IPv4。HTTP 默认使用 80 端口。两个入口各自校验 Host 和 Origin，请用上表的完整地址。电脑的 Windows 系统代理和 Clash Verge 为 `navidrome.local` 设置了直连例外。
- 家庭入口使用明文 HTTP，仅在可信的私人 Wi-Fi 使用。不要把这些端口映射到公网。Windows 仍将 F50 识别为公用网络。下列入站允许规则适用于公用和专用配置文件，均限定为指定的 Node 可执行文件、WLAN 接口和来源 `192.168.0.0/24`。

`OpenLib` 是本机存放多个开源项目的父目录名。下文按原样列出含此前缀的防火墙规则、计划任务和文件名，方便在 Windows 中查找。

| Windows 防火墙规则 | 本地端口 | 本地地址 |
| --- | --- | --- |
| `OpenLib-F50-HTTP-TCP-80` | TCP 80 | `192.168.0.0/24` |
| `OpenLib-F50-LAN-TCP-4534` | TCP 4534 | `192.168.0.0/24` |
| `OpenLib-F50-mDNS-UDP-5353` | UDP 5353 | `224.0.0.251`、`192.168.0.0/24` |

### 外出访问

Tailscale Serve 仅代理原版 `127.0.0.1:4533`。未配置公网 Funnel，手机无需选择出口节点。打开另一个 VPN 可能断开 Tailscale。远程速度受电脑所在网络的上行、手机下行以及直连或中继状况影响。

```powershell
tailscale status
tailscale serve status
```

仅在恢复时确认当前私人网络和目标设备无误、原映射缺失后，运行 `tailscale serve --bg http://127.0.0.1:4533`。按提示启用 Serve 和 HTTPS。更换 Tailscale 账号后请重新查询地址。

## Windows 启动与日常开发

主机接电时已关闭自动睡眠。锁屏不影响服务，重启后需要登录 Windows。以下进程独立于 ChatGPT 和开发终端。

| 启动项或计划任务 | 启动内容 | 本机文件 |
| --- | --- | --- |
| `shell:startup` 下的「OpenLib 音乐服务」 | 最多等待 60 秒，检查曲库、配置和程序，按需启动 4533 | `E:\音乐\管理工具\Navidrome\navidrome.exe` |
| `OpenLib Immersive 4534` | Node 运行 [server.mjs](server.mjs)，读取 `ui/build` | `.local/service-4534/OpenLib4534.vbs` |
| `OpenLib F50 LAN 4534` | 备用 IP 入口 | `.local/f50-lan/OpenLib-F50.vbs` |
| `OpenLib F50 navidrome.local` | 域名入口，向脚本传入 `--navidrome-local` | `.local/f50-lan/navidrome-local/Navidrome-local.vbs` |

三个任务均以当前用户身份在登录时运行，起始目录为仓库根目录，动作为 `wscript.exe //B //NoLogo "<启动脚本绝对路径>"`。任务不限运行时长，忽略重复启动，失败后每分钟重试一次，最多十次。Node 位于仓库上一级的 `.tools\node-v24.24.0-win-x64\node.exe`。

修改界面后按[前端构建说明](README.md#在本机重新构建)更新 `ui/build`，再刷新浏览器。改动 [server.mjs](server.mjs) 才需要重新加载 Node 服务。维护期间不要另开同端口进程。停止计划任务后可能仍有 Node 子进程，只操作核对过脚本路径的进程。尤其要区分回环地址和 WLAN 地址上的两个 4534。详细停启步骤在本机的 `.local/service-4534/README.md` 和 `.local/f50-lan/README.md`。

## 出现问题时

在电脑上的 PowerShell 中，从仓库根目录运行以下只读检查。

```powershell
Get-ScheduledTask -TaskName 'OpenLib*' | Format-Table TaskName, State
Get-NetTCPConnection -State Listen -LocalPort 80,4533,4534 |
    Format-Table LocalAddress, LocalPort, OwningProcess
Get-NetIPAddress -InterfaceAlias WLAN -AddressFamily IPv4 |
    Select-Object IPAddress, PrefixLength
Get-NetFirewallRule -Name 'OpenLib-F50-*' | Format-Table Name, Enabled, Action
curl.exe --noproxy "*" -fsS -o NUL -w "Backend %{http_code}\n" http://127.0.0.1:4533/app/
curl.exe --noproxy "*" -fsS -w "\n" http://127.0.0.1:4534/openlib/health
curl.exe --noproxy "*" -fsS -o NUL -w "Navidrome UI %{http_code}\n" http://127.0.0.1:4534/app/
curl.exe --noproxy "*" -fsSL -o NUL -w "LAN %{http_code} %{remote_ip}\n" http://navidrome.local/
Get-Content .local\f50-lan\navidrome-local\http.log -Tail 10
```

| 现象 | 优先检查 |
| --- | --- |
| 本机 4533 不通 | 确认音乐盘可用、已登录 Windows，检查启动文件夹中的快捷方式和 `navidrome.toml`。 |
| 4533 正常，4534 不通 | 运行 `Start-ScheduledTask -TaskName 'OpenLib Immersive 4534'`。健康检查应返回 `openlib-immersive-v1`，还要确认 `/app/` 返回 200。若只有健康检查成功，检查构建产物和后端。 |
| 本机正常，两种家庭地址都不通 | 检查设备是否在同一主 Wi-Fi、是否启用了客户端隔离、WLAN 地址和防火墙是否匹配。任务显示 Running 也可能只是在等待 F50。 |
| IP 能打开，域名打不开 | 保留 `http://`，确认没有自动切换到 HTTPS。检查 VPN、代理直连例外、TCP 80、mDNS 及 UDP 5353。域名日志应出现 `mDNS active` 和正确的电脑 IP。 |
| 网页能开，播放异常 | 先在本机试同一首，再看后台日志和播放设备设置。域名入口的 `http.log` 或备用入口的 `lan.log` 出现 `206 audio/flac` 表示成功返回了部分 FLAC 数据。日志只记每次启动后首次同类成功响应，不逐首记录。 |

## 换机或重装前

**单独克隆 Git 仓库无法恢复整套服务。** Git 保存定制前端源码和本文档，以下内容需另做私有备份。

1. 备份 `E:\音乐\音乐库` 和 `E:\音乐\管理工具\Navidrome`，尤其是 `navidrome.toml`、`data` 中的数据库及相关文件。做数据库文件级备份时先正常停止 Navidrome。保留可用的官方程序和 FFmpeg。当前配置每 6 小时扫描一次，允许下载，关闭外部服务和分享。
2. 备份 `.local/service-4534/`、`.local/f50-lan/`，包括启动脚本、`f50.cjs`、`announce.cjs`、npm 清单、锁文件和本地维护说明。另存启动快捷方式、计划任务定义及防火墙规则。不要把凭据、真实热点标识、私人 Tailscale 地址或数据库提交到 Git。
3. 恢复时先验证官方 4533，再按 [README](README.md) 构建定制页面，恢复本机 4534。核对 Node 路径、任务工作目录和 WLAN 条件。在 `.local/f50-lan/navidrome-local` 中用 `npm.cmd ci --ignore-scripts` 还原 mDNS 依赖，再恢复两个局域网任务、防火墙和代理例外。
4. 按上表从本机到局域网逐层验证。用安卓和 iPhone 打开域名登录、播放、切歌和拖动进度条。最后单独验证 Tailscale 远程入口。
