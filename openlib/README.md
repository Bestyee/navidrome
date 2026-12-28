# Navidrome 沉浸播放器

基于 Navidrome v0.66.0（759695ae）官方 Web 前端，分支 `openlib/immersive-player`。定制内容集中在 `ui/src/immersive/`，其余接入点为艺人主页、底部播放器、曲目标题、个性化设置、翻译和歌词接口。官方程序和数据库均沿用原安装。此目录不包含登录凭据。

## 使用

1. 确认本机原版 http://127.0.0.1:4533/app/ 已能打开。需要时使用原有的「启动音乐服务」。
2. 按[家庭音乐库部署记录](home-network.md)配置的 Windows 主机登录后，「OpenLib 音乐服务」快捷方式启动 4533，计划任务 `OpenLib Immersive 4534` 独立启动定制前端。若 http://127.0.0.1:4534/openlib/health 无响应，可在仓库的 `.local` 目录双击「启动沉浸服务」。
3. 在浏览器打开 http://127.0.0.1:4534/app/ 。也可以用「打开沉浸播放器」在系统默认浏览器打开。新浏览器首次使用需登录原账号。若页面已开着，在方便时刷新以载入新版本。
4. 在桌面宽度的窗口中播放歌曲，点击底栏封面或歌名打开详情页。在底栏和详情页，单击歌手名打开歌手页，单击带唱片图标的专辑名打开专辑页。有独立歌手信息的合唱曲目可以逐位点击。顶部可切换黑胶唱片、专辑封面和纯歌词。右上角显示设置可以调整字体、字号、高亮颜色、动效和歌词偏移。正偏移让歌词提前显示。偏好保存在当前浏览器本地。
5. 详情页会将以全角或半角竖线分隔的外文原文和中文译文上下分行显示。同一时间戳下的两行双语歌词也会成组显示，译文字号略小。两行同步高亮，点击任一行都能跳到该句。手动浏览后约 4.5 秒自动跟随，也可以点「回到当前歌词」。没有时间戳时可手动阅读。此功能只调整显示，不修改歌词文件，也不会联网补全翻译或歌词。
6. 详情页从底栏向上滑入，停在 Navidrome 顶栏下方。点右上角全屏按钮可隐藏顶栏，退出全屏后自动恢复。全屏时鼠标静止 2.5 秒后自动隐藏顶部工具栏与底部播放栏。移动鼠标即可恢复，曲目信息和歌词保持原位。不支持系统全屏的浏览器会在当前标签页内展开，按 Esc 即可恢复顶栏。按 Esc、点左上角按钮或再点底栏封面或歌名，页面会向下滑出。关闭动效或启用系统减少动态效果后会直接切换。如已打开显示设置，Esc 先关闭设置。要恢复原操作，在头像菜单的个性化设置里选择「播放器模式 → 原版专辑页」。窄屏和电台沿用原操作。
7. 在普通或全屏详情页，双击黑胶、封面、歌名或背景空白处进入沉浸模式，也可以点击右上角的「沉浸模式」。上下栏会平滑收起，左侧显示黑胶唱片与唱臂，右侧保留歌名、歌手、专辑和多行歌词。双击黑胶、歌曲信息或歌词区以外的空白处，即可返回进入沉浸模式前的布局，并保留原有全屏状态。歌词区仍可点击定位和滚动。沉浸时歌手名与专辑名仅作展示，双击可退出沉浸。也可以按 Esc，或移动鼠标、轻点空白处后点左上角的双箭头图标退出。图标会在 2.5 秒后自动隐藏。在沉浸模式下，移动鼠标只会唤出退出图标。此模式不会改写偏好或自动进入系统全屏。

## 桌面布局和歌词字号

展开详情页后，顶栏切换到深色，播放进度条移到底栏顶部，上一首、播放和下一首始终居中。收起详情页后恢复曲库原有布局。窗口宽度小于 810 像素时沿用原版播放器。

普通窗口和播放器全屏分别记住歌词字号。旧版保存的固定字号用于普通窗口，全屏默认按可用空间自动调整。拖动字号滑块会固定当前模式的字号，点「自动字号」即可恢复自适应。沉浸模式沿用进入前的字号。

同步歌词从上方开始显示，中段跟随当前句居中，接近结尾时保留上文。播放器在浏览器内从封面提取最多两种代表色，为黑胶、封面和纯歌词模式生成深色渐变。无封面、封面无法取色或没有明显色彩时使用默认蓝灰色。

## 艺人主页

桌面播放器按歌曲的艺人署名提供链接。详情页的长名单会换行，底栏放不下时可点「…」查看所有艺人。在沉浸模式里，姓名仍为纯文字。多人合署需要曲库提供各自的艺人 ID。

- 「歌曲」显示该艺人署名的单曲和合唱曲。点击一行从这首开始播放。「播放全部」和「随机播放」使用所有页的署名歌曲。热门歌曲与电台沿用官方逻辑。
- 「专辑」显示该艺人担任专辑艺人的作品，共同署名的专辑也在这里。「参与专辑」仅显示该艺人有署名歌曲、但没有专辑艺人署名的其他专辑。无内容的分类自动隐藏。
- 前端从原有歌曲和专辑列表接口取得该艺人的关联记录，按 ID 区分署名，再按每页 48 项显示。不会改写标签。作品特别多的艺人首次加载可能较慢。

两套页面使用同一个账号、歌单和音乐文件。收藏、修改歌单及实际播放记录都会由原服务器处理。`openlib/server.mjs` 只监听本机。家中其他设备通过单独部署的局域网入口访问 [navidrome.local](http://navidrome.local/)。

## 管理登录自启

按 Win + R，输入 `shell:startup` 并回车。移出「OpenLib 音乐服务」快捷方式只会取消 4533 下次登录时的自启，不停止当前服务。定制前端和两个局域网入口分别由 Windows 任务计划程序管理。快捷方式、计划任务和本机启动脚本都需要单独备份，详见[家庭音乐库部署记录](home-network.md)。

## 在本机重新构建

以下 PowerShell 命令从仓库根目录运行。已安装 Node.js 24 和 npm 时可跳过第一行。已构建的版本无需重复安装。官方前端的安装脚本依赖 POSIX shell，因此单独用 build.mjs 复制 Workbox 并调用 Vite。重建期间请暂停使用 4534。

```powershell
$env:Path = "$PWD\..\.tools\node-v24.24.0-win-x64;$env:Path"
Set-Location -LiteralPath .\ui
npm.cmd ci --ignore-scripts --no-audit --no-fund
node ..\openlib\build.mjs
node node_modules/vitest/vitest.mjs run --maxWorkers=4
# 仅在未配置计划任务且本机 4534 未启动时手动运行，Ctrl+C 停止
node ..\openlib\server.mjs
```

## 同步官方版本

[个人 fork](https://github.com/Bestyee/navidrome) 的默认分支 `master` 保留官方历史。[openlib/immersive-player](https://github.com/Bestyee/navidrome/tree/openlib/immersive-player) 保存定制播放器，日常修改和推送都在这个分支进行。GitHub 上的 **Sync fork** 只用于 `master`。同步源码不会升级正在运行的程序。

本地 `origin` 指向个人 fork，`upstream` 指向 [Navidrome 官方仓库](https://github.com/navidrome/navidrome)。重新克隆时在 GitHub 选择定制分支，或使用以下命令：

```powershell
git clone -b openlib/immersive-player https://github.com/Bestyee/navidrome.git
Set-Location navidrome
git remote add upstream https://github.com/navidrome/navidrome.git
git remote set-url --push upstream DISABLED
git config remote.pushDefault origin
```

### 更新官方基线

在仓库根目录、当前分支为 `openlib/immersive-player` 时运行。以下操作只快进本地和个人 fork 的 `master`，不切换工作目录。任何一步报错都应暂停检查，避免强制推送。

```powershell
git fetch upstream refs/heads/master:refs/heads/master
git push origin master:master
git log --oneline HEAD..upstream/master
```

### 将稳定版合入定制分支

先提交自己的修改，确认 `git status` 干净，并从[官方发布页](https://github.com/navidrome/navidrome/releases)选择与后端匹配的正式版。用实际标签替换下方的 `vX.Y.Z`。先在单独的工作目录合并，当前播放器继续使用原有构建。

```powershell
$version = 'vX.Y.Z'
$trial = ".local/test-$version"
git fetch upstream tag $version
git worktree add -b "openlib/test-$version" $trial openlib/immersive-player
git -C $trial merge --signoff --no-edit $version
```

如有冲突，在测试目录逐个解决并提交，或用 `git -C $trial merge --abort` 取消。合并成功后，用上节的 Node 环境在测试目录的 `ui` 下安装依赖、构建并运行测试。不要重复启动占用 4534 的服务。核对原版首页模板、登录、切歌、歌词同步、进度跳转和艺人页。验证通过后，回到原仓库根目录执行：

```powershell
git switch openlib/immersive-player
git merge --ff-only "openlib/test-$version"
git push origin openlib/immersive-player
```

构建产物不随 Git 合并。按上节步骤在主目录重新构建并按需重启 4534。4533 的官方后端需要单独升级，若页面模板或接口不兼容，可暂时使用官方页面。

## 本机文件

`.local/` 存放本机的快捷方式、验收截图、测试数据、日志和最初的 `openlib-v0.66.0.patch` 备份。补丁只对应初版，后续以 Git 历史为准。此目录不会随克隆下载。上一级目录的 `.tools/` 供多个项目共享，移动工具时需同步更新本机快捷方式和 Git 的凭据助手路径。
