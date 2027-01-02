# npm 发布与 DSH 安装验证

> 适用版本：0.1.0 起 · 目标包名：`dsh-everforest`（unscoped）· 目标仓库：<https://github.com/FormalistBlue/dsh-everforest>

npm 只是 **分发渠道**；DSH 用户通过插件管理器按包名安装。首次发布前请先完成 `docs/design.md` §9 的安装/覆盖/设置页验证，不建议发布未在本机验证过的版本。

## 发布记录

| 版本 | 日期 | 方式 | dist-tag | shasum | provenance |
|---|---|---|---|---|---|
| 0.1.0 | 2026-10-18 | 本地 `npm publish` + Web-OTP（账号 `shandawang`） | `latest` | `77459d903532a9618f04ba562bbea5aa6c12399d` | 无（本地发布） |
| 0.1.1 | 2026-10-18 | GitHub Actions + Trusted Publishing（tag `v0.1.1`，run `39134686583`） | `latest` | `c88740ea3be8f19e888bba9f4370dbb2d98e7af8` | 有（SLSA v1） |
| 0.1.2 | 2026-10-18 | GitHub Actions + Trusted Publishing（tag `v0.1.2`，run `39138160540`） | `latest` | `aebc8d78948f8c1bc14a52d06e4d0dddcc1a315f` | 有（SLSA v1） |
| 0.2.0 | 2026-10-19 | GitHub Actions + Trusted Publishing（tag `v0.2.0`，run `39144602213`） | `latest` | `e817afe82e57d0279c4eb7eeefcb9b281f6095b3` | 有（SLSA v1） |
| 0.2.1 | 2026-10-21 | GitHub Actions + Trusted Publishing（tag `v0.2.1`，run `39557780421`） | `latest` | `7538200c1e13a6a37a76e9cb446e63cc8f511fb1` | 有（SLSA v1） |
| 0.3.0 | 2026-10-22 | GitHub Actions + Trusted Publishing（tag `v0.3.0`，run `39721766551`） | `latest` | `e08fe50add7f16c479cc766973e1e8e92b747cce` | 有（SLSA v1） |
| 0.4.0 | 2026-10-23 | GitHub Actions + Trusted Publishing（tag `v0.4.0`，run `39910070876`） | `latest` | `96fbeac4516ad0baf63ac43141c8da239a1d1bcf` | 有（SLSA v1） |
| 1.0.0 | 2026-10-25 | GitHub Actions + Trusted Publishing（tag `v1.0.0`，run `40116912287`） | `latest` | `162d8c5946e862b809b6c473bcc28f68fc97686f` | 有（SLSA v1） |
| 1.1.0 | 2026-10-27 | GitHub Actions + Trusted Publishing（tag `v1.1.0`，run `40494550768`） | `latest` | `e0e4bae3ebc180f6e31150507404112ea5a44692` | 有（SLSA v1） |
| 1.2.0 | 2026-10-28 | GitHub Actions + Trusted Publishing（tag `v1.2.0`，run `40713360126`） | `latest` | `480aadf87f10b969c1c2cbdf16e4aec530afa60b` | 有（SLSA v1） |
| 1.3.0 | 2026-10-30 | GitHub Actions + Trusted Publishing（tag `v1.3.0`，run `41075123199`） | `latest` | `8e6bf013a39963c6976612c4c0bae1d3c8aca301` | 有（SLSA v1） |
| 1.4.0 | 2026-11-07 | GitHub Actions + Trusted Publishing（tag `v1.4.0`，run `42253364321`） | `latest` | `ec49ae73d399694e1e0f4f51641cf1fed63c8cca` | 有（SLSA v1） |
| 1.5.0 | 2026-11-08 | GitHub Actions + Trusted Publishing（tag `v1.5.0`，run `42494099760`） | `latest` | `b713cb066b4ff82d805e30d7435acb43c203155a` | 有（SLSA v1） |
| 1.6.0 | 2026-11-13 | GitHub Actions + Trusted Publishing（tag `v1.6.0`，run `43395428684`） | `latest` | `7fbcfbbbeb540a7ba4d1744a6511cc7f8fda0e63` | 有（SLSA v1） |
| 1.6.2 | 2026-11-15 | GitHub Actions + Trusted Publishing（tag `v1.6.2`，run `43730942050`） | `latest` | `342c3989605ea72a518df4242b3c7a57d2b6b459` | 有（SLSA v1） |
| 1.7.0 | 2026-11-19 | GitHub Actions + Trusted Publishing（tag `v1.7.0`，run `44537778692`） | `latest` | `5bb76608a2db125bb145d8ad9b69e19e9ec5ebed` | 有（SLSA v1） |
| 1.7.2 | 2026-11-25 | GitHub Actions + Trusted Publishing（tag `v1.7.2`，run `45639676750`） | `latest` | `c482ff617bb9fb54a8c666a6b1218501f41a3d43` | 有（SLSA v1） |
| 1.7.3 | 2026-12-02 | GitHub Actions + Trusted Publishing（tag `v1.7.3`，run `46915308017`） | `latest` | `c81cb182506386bdb93265c070da14d74c63338f` | 有（SLSA v1） |

- 新包名首次发布会进入 npm 的 **staged publishing** 队列：registry 先出现占位版本 `0.0.0-stage`（description = `Temporary package placeholder for staged publishing`），约 1 分钟后 `0.1.0` 生效并接管 `latest`。看到占位版本不要重复发布。
- 发布后安装验证要使用**空缓存**，否则发布前缓存的 404 packument 会导致 `ETARGET`：`npm install dsh-everforest@0.2.0 --registry=https://registry.npmjs.org --cache <fresh-dir>`。本机 npm 默认 registry 是 `registry.npmmirror.com`（镜像同步有延迟），验证时务必显式指定 npmjs.org。
- **发布后 registry 有分层传播**（0.2.0 实测）：版本元数据先出现（`https://registry.npmjs.org/dsh-everforest/0.2.0` 200），npm 命令在约 2 分钟内仍可能对 tarball 返回 404；直接 `GET .../-/dsh-everforest-0.2.0.tgz` 成功后再用空缓存安装即可。workflow 里的 `npm view` 校验步骤同理可能仍显示上一版，以 run 日志里的 `+ dsh-everforest@x.y.z` 为准。
- **Trusted Publishing 已配置**（2026-10-18，`id 177c86cc-8d54-450d-b06f-d38d6b18bde3`：GitHub Actions / `FormalistBlue/dsh-everforest` / `publish.yml`，permissions = publish + stage publish）。**0.1.1 / 0.1.2 / 0.2.0 / 0.3.0 / 0.4.0 / 1.0.0 / 1.1.0 / 1.2.0 / 1.3.0 / 1.4.0 / 1.5.0 / 1.6.0 / 1.6.2 均已由 CI 成功发布**（无 2FA、带 provenance）；此后按 §3 的 tag 流程发布即可。**不要补推 `v0.1.0` tag**——0.1.0 已由本地发布，tag 会触发 CI 重复发布并得到 `EPUBLISHCONFLICT`。

> **0.3.0 发布注意**（首个把强度偏好迁到 Host 配置的版本）
>
> - **升级后必须重启 DSH**：0.3.0 的 Host 半部新增 `Config`（`src/host-config.js`）并改写首帧 boot 脚本，这些在 Host 启动时装载；只刷新页面不会重载 `index.js`。重启后设置页的强度写入才落当前 profile 的 `cordis.patch.yml`。发布说明与市场条目要写清这一点（0.3.0 首次启动之后，运行时改强度不需要再重启）。
> - **迁移窗口**：0.2.1 用户升级后首次启动时，若 localStorage 有非默认强度且 Host 无用户层，会一次性播种到 Host；验收时先把旧版本留着测一次，确认重启后 Host 值已是用户此前的选择。
> - **市场冷静期**：npm 发布后 24 小时内 pnpm 的 `minimumReleaseAge` 会让市场静默装到上一个成熟版本（§8.6）；市场侧验收 / 上架条目更新要等冷静期过，别把「市场仍装 0.2.1」当成发布失败。
> - **2026-10-22 已发布**：tag `v0.3.0`（commit `d042e49`）→ publish run `39721766551` → npm `latest` = `0.3.0`（`dist.shasum` `e08fe50add7f16c479cc766973e1e8e92b747cce`，带 SLSA provenance），GitHub Release `v0.3.0` 已由 workflow 自动创建；registry 元数据传播约 1 分钟后可在 `https://registry.npmjs.org/dsh-everforest/0.3.0` 复核。

> **0.4.0 发布注意（已发布，2026-10-23）**
>
> - **升级后必须重启 DSH**：0.4.0 的 Host `Config` 增加第三个 volatile 字段 `colorMode`；Host 半部在启动时装载，刷新页面不会重载 `index.js`。重启后设置页的色彩模式开关才写进当前 profile 的 `cordis.patch.yml`。未重启时新 Client 退回 localStorage-only（开关仍生效、只是暂不写 Host）。
> - **回滚配置（2026-10-25 修正）**：0.4.0 → 0.3.0 **不需要**手动删 `everforest` 行的 `colorMode`——schemastery 的对象 schema 默认非 strict，未知键会被保留并忽略（源码 `Schema.extend("object", …)` 里 `if (!strict) merge(result, data)`；本机 1.0.0 的 profile patch 至今仍带 `colorMode: true`，插件正常工作）。2026-10-23 当时的「先删再回滚」是保守做法，不是校验硬要求。0.2.1 无 `Config`，本来就不受影响。
> - **真机验收**：2026-10-23 用户在本机 DSH（重启后）目检设置页、色彩模式开关与 6 套配色下的聊天富文本 / 会话行，确认「这次调整没什么问题了」并要求发布；release 前最后一次自动化门禁为 `node --test` 170/170 + `npm run check` 全绿。
> - **实验性口径**：市场条目文案以 2026-10-22 定稿的短文案为基础，2026-10-27 由用户重写并经 PR #9853 于 2026-10-28 上线（当前文案见 §8.2），此后功能迭代仍不追加描述；CHANGELOG / design 已注明实验性、默认开启可关闭、DSH 升级需回归。README 按用户要求保持发布版原文案不动。
> - **2026-10-23 已发布**：tag `v0.4.0`（commit `af4ec47`）→ publish run `39910070876` → npm `latest` = `0.3.0` 传播中 / 最终 `0.4.0`（`dist.shasum` `96fbeac4516ad0baf63ac43141c8da239a1d1bcf`，带 SLSA provenance，transparency log index `3412457040`），GitHub Release `v0.4.0` 已由 workflow 自动创建（2026-10-23T06:12:33Z）。registry 传播期以 `+ dsh-everforest@0.4.0` 与 tarball URL 为准。
>
> **2026-10-24 起的兼容说明（色彩模式改为默认提供、无设置开关；该批次后随 1.0.0 发布）**
>
> - 新版本的 Host `Config` 回到 `light` / `dark` 两个 volatile 字段，设置页不再有色彩模式开关；旧 profile patch 里由 0.4.0 发布版残留的 `colorMode` 键会被 schema **容忍并忽略**（schemastery 忽略未知键：校验照常通过、值不生效），**不需要手动删除**，插件也不会主动 unset；0.4.x 浏览器缓存里残留的 `colorMode` 字段同样被忽略、下次写入自然丢弃。
> - Host 半部的 schema 变化仍在 DSH 启动时装载，但旧键兼容——**不存在「为了兼容必须重启」的用例**，也不需要为这次变更改任何 patch。刷新页面即可看到新设置页；Host 侧新 schema 在下一次 DSH 启动后生效，两种状态下功能与主题都正常。

> **1.0.0 发布注意（已发布，2026-10-25）**
>
> - **升级 0.4.0 → 1.0.0：重启一次 DSH 让 Host 侧换成两字段 schema**（不是兼容硬要求——不重启也能用，只是 Host 仍是旧的 `light` / `dark` / `colorMode` schema）。Host `Config` 从三个 volatile 字段回到 `light` / `dark`，Host 半部在 DSH 启动时装载；只刷新页面时新 Client 立即生效（主题、设置页、6 档都正常），Host 侧新 schema 在下次启动后接管。旧 profile patch 里 0.4.0 残留的 `colorMode` 键被 schemastery 忽略，**不需要手改 patch**（本机 `desktop` profile 到 2026-10-25 仍留着 `colorMode: true`，功能正常）。
> - **回滚不需要清理 patch**：1.0.0 只写 `light` / `dark`；回滚到 0.4.0 / 0.3.0 时，旧 schema 对 profile patch 里可能残留的 `colorMode` 一律忽略（schemastery 非 strict，见上方 0.4.0 回滚配置的修正），不会导致 entry 不激活。
> - **首个稳定版口径**：1.0.0 把 0.4.0 之后未发布的改动（色彩模式改为默认提供、工作区当前会话行、原生文本选区、深浅切换聚光灯、开发调试面板，以及 README / 市场截图 / 插件图标重做）作为稳定行为发布；`engines.dsh` 仍为 `>=0.2.1-rc.2 <0.3.0-0`，目标 DSH 0.2.1-rc.3 不变。
> - **2026-10-25 已发布**：tag `v1.0.0`（commit `aa3781f`）→ publish run `40116912287` → npm `latest` = `1.0.0`（`dist.shasum` `162d8c5946e862b809b6c473bcc28f68fc97686f`，SLSA provenance，由 GitHub Actions trusted publishing 完成），GitHub Release `v1.0.0` 已由 workflow 自动创建；发布前门禁 `node --test` 220/220 + `npm run check` 全绿。
> - **市场冷静期**：npm 发布后 24 小时内市场仍可能装到上一版（本次为 0.4.0，§8.6），不要当成发布失败。
> - **市场「更新内容」会被截断**：1.0.0 小节 20937 字节 / 12462 字符，市场只取前 4096 字符（实测断在「插件图标改为…」那条中间），详见 §5；下个版本可把摘要压进 4096 字符。

> **1.1.0 发布注意（已发布，2026-10-27）**
>
> - **只改 Client 半部与文档，滚动升级不需要重启 DSH**：外观设为「跟随系统」时，系统自己翻深 / 翻浅也改为聚光灯揭示（从屏幕中心圆形扩张），其余入口与软 / 中 / 硬强度切换的瞬切行为不变；README 重写「特性」文案并新增「功能实现」清单。Host 半部与 `Config` schema 未变，只刷新页面即可。
> - **升级版本必须重建 `client.js`**：`scripts/build.mjs` 把 `package.json#version` 写进 `client.js` 第一行注释，只改版本号不重建会让 `build.mjs -C` 判陈旧、`npm run check` 失败（本次已在发布提交里重建）。
> - **2026-10-27 已发布**：tag `v1.1.0`（commit `0a50324`）→ publish run `40494550768` → npm `latest` = `1.1.0`（`dist.shasum` `e0e4bae3ebc180f6e31150507404112ea5a44692`，SLSA provenance，transparency log `3514424283`），GitHub Release `v1.1.0` 已由 workflow 自动创建；发布前门禁 `node --test` 224/224 + `npm run check` 全绿。
> - **registry 传播**：发布后约 4 分钟，裸 tarball URL（`.../-/dsh-everforest-1.1.0.tgz`）仍从 CDN 返回 404，加任意查询串（如 `?cb=…`）立即 200——是边缘缓存未刷新，不是发布失败；以 packument 的 `dist-tags` / `dist.shasum` 与 `?cb=` 取到的 tarball 为准。
> - **市场冷静期**：npm 发布后 24 小时内市场仍可能装到 1.0.0（§8.6），不要当成发布失败；市场「更新内容」每日探测、约 1 天内显示本版说明（1.1.0 小节 612 字节，远低于 4096 字符截断线）。

> **1.2.0 发布注意（已发布，2026-10-28）**
>
> - **只改 Client 半部，滚动升级不需要重启 DSH**：表格边框与列宽拖动都是 `src/client-entry.js` 注入的样式表 + document 级 pointer 监听器，Host 半部与 `Config` schema 未变；插件升级后刷新页面即可（HMR 会热替换模块）。
> - **升级版本必须重建 `client.js`**：`scripts/build.mjs` 把 `package.json#version` 写进 `client.js` 第一行注释；只改版本号不重建会让 `build.mjs -C` 判陈旧、`npm run check` 失败（本次已在发布提交里重建）。
> - **验收口径**：`node --test` **239/239**；`npm run check` 全绿；`docs/design.md` §18.4 的 `scenarios.mjs` 全场景矩阵 **106/106**（真实 CDP 鼠标输入，深 / 浅两套主题，覆盖 fill / wide / 异常表 / 生命周期）+ 真机 fill / wide 复测。表格交互只在鼠标 / 触控笔上启用，触摸端不支持（§18.5）。
> - **市场「更新内容」**：1.2.0 小节 1347 字符 / 3515 字节，远低于 4096 字符截断线；市场冷静期同前（发布后 24 小时内市场可能仍装到 1.1.0，§8.6）。
> - **2026-10-28 已发布**：tag `v1.2.0`（commit `626671a`）→ publish run `40713360126` → npm `latest` = `1.2.0`（`dist.shasum` `480aadf87f10b969c1c2cbdf16e4aec530afa60b`，SLSA provenance），GitHub Release `v1.2.0` 已由 workflow 自动创建（发布说明取自 CHANGELOG 1.2.0 小节）；verify run `40713342591` 在 Linux / Windows × Node 20/22/24 全绿。发布后约 2 分钟内裸 tarball 仍 404（CDN 边缘缓存），加查询串立即 200；空缓存安装验证需等缓存刷新。

> **1.3.0 发布注意（已发布，2026-10-30）**
>
> - **只改 Client 半部，滚动升级不需要重启 DSH**：设置导航松树图标（DOM 标记 + MutationObserver）、第三方插件兼容别名桥（覆盖层多一组别名 token）、任务列表复选框重绘与表格列宽提示线都是 Client 侧；Host 半部与 `Config` schema 未变，插件升级后刷新页面即可（HMR 会热替换模块）。
> - **升级版本必须重建 `client.js`**：`scripts/build.mjs` 把 `package.json#version` 写进 `client.js` 第一行注释；只改版本号不重建会让 `build.mjs -C` 判陈旧、`npm run check` 失败（本次已在发布提交里重建）。
> - **验收口径**：`node --test` **262/262**；`npm run check`（palette / build / contrast）全绿；`docs/reference/contrast.md` 已由脚本重新生成（25 个角色色值，含新增的 `tableHandle`）。
> - **市场「更新内容」**：1.3.0 小节 295 字符 / 667 字节，远低于 4096 字符截断线；市场冷静期同前（发布后 24 小时内市场可能仍装到 1.2.0，§8.6）。
> - **2026-10-30 已发布**：tag `v1.3.0`（commit `b40b7d6`）→ publish run `41075123199` → npm `latest` = `1.3.0`（`dist.shasum` `8e6bf013a39963c6976612c4c0bae1d3c8aca301`，SLSA provenance，transparency log index `3595682972`），GitHub Release `v1.3.0` 已由 workflow 自动创建（发布说明取自 CHANGELOG 1.3.0 小节，295 字符 / 667 字节）；verify run `41075168286` 在 Linux / Windows × Node 20/22/24 全绿。工作流里 `npm view` 步骤发布瞬间仍读到上一版（1.2.0，CDN 缓存），随后 `dist-tags` 与 `GET .../1.3.0` 均已是 1.3.0。

> **1.4.0 发布注意（已发布，2026-11-07）**
>
> - **只改 Client 半部，滚动升级不需要重启 DSH**：token 映射补齐（覆盖层多 12 个 token）、设置导航图标改走官方 `settings.section.icon` 槽位、表格列宽记忆（浏览器本地缓存）与 64px 列宽下限都是 Client 侧；Host 半部与 `Config` schema 未变，插件升级后刷新页面即可（HMR 会热替换模块）。
> - **升级版本必须重建 `client.js`**：`scripts/build.mjs` 把 `package.json#version` 写进 `client.js` 第一行注释；只改版本号不重建会让 `build.mjs -C` 判陈旧、`npm run check` 失败（本次已在发布提交里重建）。
> - **设置导航图标从 DSH 0.2.2-rc.1 起才走官方槽位**：0.2.1-rc.x 宿主不声明 `settings.section.icon`，Everforest 行回退默认齿轮，主题与其它功能不受影响；`engines.dsh` 仍为 `>=0.2.1-rc.2 <0.3.0-0`，不抬高下限。
> - **验收口径**：`node --test` **295/295**；`npm run check`（palette / build / contrast）全绿；`docs/reference/token-inventory.*` 与 `docs/reference/contrast.md` 已由脚本重新生成（217 个颜色 token，提取摘要 `12f3c67b…`）。
> - **市场「更新内容」**：1.4.0 小节 223 字符 / 493 字节，远低于 4096 字符截断线；市场冷静期同前（发布后 24 小时内市场可能仍装到 1.3.0，§8.6）。
> - **2026-11-07 已发布**：tag `v1.4.0`（commit `b7b9e76`）→ publish run `42253364321` → npm `latest` = `1.4.0`（`dist.shasum` `ec49ae73d399694e1e0f4f51641cf1fed63c8cca`，SLSA provenance v1，transparency log index `3721440653`），GitHub Release `v1.4.0` 已由 workflow 自动创建（发布说明取自 CHANGELOG 1.4.0 小节，223 字符 / 493 字节）；verify run `42253398080` 在 Linux / Windows × Node 20/22/24 全绿。工作流里 `npm view` 步骤发布瞬间仍读到上一版（1.3.0，CDN 缓存），约 5 分钟后 `GET .../1.4.0` 与 `dist-tags` 均已是 1.4.0。

> **1.5.0 发布注意（已发布，2026-11-08）**
>
> - **只改 Client 半部，升级不需要重启 DSH**：绿色交互层（`statusline1` 强调色）、选中会话行 / 聊天气泡 / 目录名与标题 / 下拉选中项 / 插件更新弹窗等常驻样式表都是 Client 侧；Host 半部与 `Config` schema 未变，插件升级后刷新页面即可（HMR 会热替换模块）。
> - **升级版本必须重建 `client.js`**：`scripts/build.mjs` 把 `package.json#version` 写进 `client.js` 第一行注释；只改版本号不重建会让 `build.mjs -C` 判陈旧、`npm run check` 失败（本次已在发布提交里重建）。
> - **token / API 契约不变**：DSH 覆盖的 217 个颜色 token + 6 个辅助 token 名称与数量不变（`statusline1` 只是内部 `Foreground` 模型 18 → 19 色），`engines.dsh` 仍为 `>=0.2.1-rc.2 <0.3.0-0`，第三方插件读取的兼容别名不受影响。
> - **验收口径**：`node --test` **321/321**；`npm run check`（palette / build / contrast / release-notes）全绿；`docs/reference/contrast.md` 已由脚本重新生成（新增 G18–G20，G18 按静止 / hover 分档）。
> - **市场「更新内容」**：1.5.0 小节 434 字符 / 1,110 字节，远低于 4096 字符截断线；市场冷静期同前（发布后 24 小时内市场可能仍装到 1.4.0，§8.6）。
> - **2026-11-08 已发布**：tag `v1.5.0`（commit `acf9970`）→ publish run `42494099760` → npm `latest` = `1.5.0`（`dist.shasum` `b713cb066b4ff82d805e30d7435acb43c203155a`，SLSA provenance v1，transparency log index `3756537238`），GitHub Release `v1.5.0` 已由 workflow 自动创建（发布说明取自 CHANGELOG 1.5.0 小节，434 字符 / 1,110 字节）；verify run `42494087912` 在 Linux / Windows × Node 20/22/24 全绿。工作流里 `npm view` 步骤发布瞬间仍读到上一版（1.4.0，CDN 缓存），随后 `dist-tags` 与 `GET .../1.5.0` 均已是 1.5.0。

> **1.6.0 发布注意（已发布，2026-11-13）**
>
> - **只改 Client 半部，升级不需要重启 DSH**：会话标题去绿、新会话首屏与首页鲸鱼改绿、聊天气泡换绿底与高对比选区字、工作区名称加粗并统一文件夹图标、轨迹视图 / JSON 树 / 附件上传进度改用主题色、设置弹窗导航选中项与深色发送 / 终止图标修复，都是 Client 侧；Host 半部与 `Config` schema 未变，插件升级后刷新页面即可。
> - **升级版本必须重建 `client.js`**：`scripts/build.mjs` 把 `package.json#version` 写进 `client.js` 第一行注释；只改版本号不重建会让 `build.mjs -C` 判陈旧、`npm run check` 失败（本次已在发布提交 `292b386` 里重建，366,938 字节，md5 `31a345ce…`）。
> - **CHANGELOG 从本版起双语**：小节先 `**中文**`、后 `**English**`，GitHub Release 正文两段都带（1,276 字符 / 1,703 字节，仍远低于市场 4096 字符截断线）；「DSH 0.2.2-rc.2 适配」按发布要求排在中文段与英文段的第一条。
> - **验收口径**：`node --test` **355/355**；`npm run check`（palette / build / contrast）全绿，`contrast.md` 与 palette 无需重生成。
> - **2026-11-13 已发布**：tag `v1.6.0`（commit `292b386`）→ publish run `43395428684` → npm `latest` = `1.6.0`（`dist.shasum` `7fbcfbbbeb540a7ba4d1744a6511cc7f8fda0e63`，SLSA provenance v1，transparency log index `3850218565`），GitHub Release `v1.6.0` 已由 workflow 自动创建（正文取自 CHANGELOG 1.6.0 小节，1,276 字符 / 1,703 字节）；verify run `43395428101` 在 Linux / Windows × Node 20/22/24 全绿。发布后 `registry.npmjs.org` 边缘缓存短时仍返回 1.5.0（发布约 10 分钟后 `registry.npmjs.com/1.6.0` 已是 1.6.0、`dist-tags` 也是 `latest: 1.6.0`），复核时改用 `registry.npmjs.com` 或给请求加查询串。

> **1.6.2 发布注意（已发布，2026-11-15）**
>
> - **只改 Client 半部，升级不需要重启 DSH**：对话右侧轮次导航、运行中会话标题扫光、问题面板多选按钮三张新增常驻样式表，加上浅色 soft 档的行底色 / 行内 code、深浅两档次级文字、markdown 装饰族改绿与问答回复卡的单块表面，都是 Client 侧；Host 半部与 `Config` schema 未变，插件升级后刷新页面即可。
> - **升级版本必须重建 `client.js`**：`scripts/build.mjs` 把 `package.json#version` 写进 `client.js` 第一行注释；只改版本号不重建会让 `build.mjs -C` 判陈旧、`npm run check` 失败（本次已在发布提交 `408804d` 里重建，419,430 字节，md5 `44AAD238…`）。
> - **token / API 契约不变**：244 个颜色 token 与 `engines.dsh`（`>=0.2.1-rc.2 <0.3.0-0`）均未变；0.2.2-rc.3 复核只确认三个新样式表的锚点仍在、token 层无变化，不抬高下限（design.md §12）。
> - **验收口径**：`node --test` **385/385**；`npm run check`（palette / build / contrast）全绿；`npm pack --dry-run` 16 个文件与 §4 白名单一致。
> - **市场「更新内容」**：1.6.2 小节 1,571 字符 / 2,098 字节，远低于 4096 字符截断线；市场冷静期同前（发布后 24 小时内市场仍可能装到 1.6.0，§8.6）。
> - **2026-11-15 已发布**：tag `v1.6.2`（commit `408804d`）→ publish run `43730942050` → npm `latest` = `1.6.2`（`dist.shasum` `342c3989…`，SLSA provenance v1，transparency log index `3904987288`），GitHub Release `v1.6.2` 已由 workflow 自动创建（正文取自 CHANGELOG 1.6.2 小节，1,571 字符 / 2,098 字节）；verify run `43730937824` 在 Linux / Windows × Node 20/22/24 全绿。发布后 `npm view`（默认镜像 / npmjs）短时仍返回 1.6.0，`registry.npmjs.com/dsh-everforest/1.6.2` 与 tarball 已 200，`dist-tags` 已是 `latest: 1.6.2`。

> **1.7.0 发布注意（已发布，2026-11-19）**
>
> - **只改 Client 半部，升级不需要重启 DSH**：浅色三档的选中底色梯度、运行中会话的转圈图标、聊天气泡内的文件链接（加深蓝 + 实线下划线）与深色档任务清单勾色都是 Client 侧；Host 半部与 `Config` schema 未变，插件升级后刷新页面即可。
> - **升级版本必须重建 `client.js`**：`scripts/build.mjs` 把 `package.json#version` 写进 `client.js` 第一行注释；只改版本号不重建会让 `build.mjs -C` 判陈旧、`npm run check` 失败（本次已在发布提交 `1961bad` 里重建，432,792 字节）。
> - **token / API 契约不变**：244 个颜色 token 与 `engines.dsh`（`>=0.2.1-rc.2`，不设上限）均未变；0.2.2-rc.5 复核只确认渲染锚点仍在、token 层无变化，不抬高下限。
> - **深色档任务清单的勾**：11-18 曾改为主题白（design §48），发布前按用户要求改回画布墨（§51），相对 1.6.2 没有可见变化，因此本版发布说明不列这一条。
> - **验收口径**：`node --test` **393/393**；`npm run check`（palette / build / contrast）全绿；`release-notes --version 1.7.0 --check` 651 字节，远低于市场 4096 字符截断线。
> - **CHANGELOG 格式**：本版起新小节不写开头总述，直接从 `###` 分类的条目开始（AGENTS.md，2026-11-18 用户要求；`tests/release-notes.test.mjs` 会拦 1.6.2 之后的新小节）。
> - **2026-11-19 已发布**：tag `v1.7.0`（commit `1961bad`）→ publish run `44537778692` → npm `latest` = `1.7.0`（`dist.shasum` `5bb76608a2db125bb145d8ad9b69e19e9ec5ebed`，SLSA provenance v1），GitHub Release `v1.7.0` 已由 workflow 自动创建（正文取自 CHANGELOG 1.7.0 小节，651 字节）；verify run `44537754038` 在 Linux / Windows × Node 20/22/24 全绿。发布后 registry packument 短时仍返回 1.6.2（边缘缓存），复核时给请求加查询串或稍等传播。

> **1.7.2 发布注意（已发布，2026-11-25）**
>
> - **只改 Client 半部，升级不需要重启 DSH**：深色档会话悬停卡改用 `bg2` 纸面并给悬停卡叠 1px token 描边（新增一张常驻样式表）、浅色档通知条改为浅色卡 + 绿色动作、完全权限确认框的勾选框重绘、聊天气泡内的引用改为蓝色小卡，都是 Client 侧；Host 半部与 `Config` schema 未变，插件升级后刷新页面即可。
> - **升级版本必须重建 `client.js`**：`scripts/build.mjs` 把 `package.json#version` 写进 `client.js` 第一行注释；只改版本号不重建会让 `build.mjs -C` 判陈旧、`npm run check` 失败（本次已在发布提交 `a2efca3` 里重建，449,906 字节）。
> - **token / API 契约不变**：244 个颜色 token 与 `engines.dsh`（`>=0.2.1-rc.2`，不设上限）均未变；hovercard 四条只是取值调整（深色档从 static 解析的 `#30393d` 改为 `bg2` `#434F55` / `#3D484D` / `#374145`），继承 / 显式计数不变。
> - **1.7.1 未发布**：本次直接发 1.7.2（补丁版本，无 token/API 变化，用过的版本号不回收）。
> - **验收口径**：`node --test` **403/403**；`npm run check`（palette / build / contrast）全绿；`release-notes --version 1.7.2 --check` 818 字节（中文 + English 合计），远低于市场 4096 字符截断线；`npm pack --dry-run` 16 个文件（174.4 kB packed，583.0 kB unpacked）。
> - **2026-11-25 已发布**：tag `v1.7.2`（commit `a2efca3`）→ publish run `45639676750` → npm `latest` = `1.7.2`（`dist.shasum` `c482ff617bb9fb54a8c666a6b1218501f41a3d43`，SLSA provenance v1，transparency log index `4104976115`），GitHub Release `v1.7.2` 已由 workflow 自动创建（正文取自 CHANGELOG 1.7.2 小节，818 字节）；verify run `45639659763` 在 Linux / Windows × Node 20/22/24 全绿。发布瞬间 `npm view` 仍读到 1.7.0（CDN 缓存），用 `registry.npmjs.org/dsh-everforest/1.7.2?cb=…` 复核已 200、`dist-tags` 已是 `latest: 1.7.2`。

> **1.7.3 发布注意（已发布，2026-12-02）**
>
> - **只改 Client 半部，升级不需要重启 DSH**：浅色三档聊天气泡改为浅绿纸面 + 深石板墨，引用改为深绿凹槽 + 左右 2.5px 绿竖线，文件名改为奶油胶囊 + 海洋蓝；深色三档的引用改为向 `bg_green` 压 18% 的同极性凹槽 + 2px 森林绿双竖线 + 正文墨，文件名改为 `bg0` → `bg_blue` 30% 的暗画布洞 + palette 蓝与 aqua 图标。全部是 `src/chat-bubble.js` 的常驻样式表，Host 半部与 `Config` schema 未变，插件升级后刷新页面即可（HMR 会热替换）。1.7.3 还包含 2026-12-02 已入库未发的 bundle 精简（commit `bc7916a`），同样是 Client 侧。
> - **升级版本必须重建 `client.js`**：`scripts/build.mjs` 把 `package.json#version` 写进 `client.js` 第一行注释；只改版本号不重建会让 `build.mjs -C` 判陈旧、`npm run check` 失败（本次已在发布提交 `d9a68d8` 里重建，178,956 字节 / 5,303 行）。
> - **token / API 契约不变**：244 个颜色 token 与 `engines.dsh`（`>=0.2.1-rc.2`，不设上限）均未变；气泡内新增的 `--everforest-bubble-chip-icon` 是样式表私有变量，不进 token 层。`--dsw-specific-bubble` 仍是浅色苔纸 / 深色 `bg1` 的可读回落，未改。
> - **验收口径**：`node --test` **410/410**；`npm run check`（palette / build / contrast）全绿；`release-notes --version 1.7.3 --check` 593 字节（中文 + English 合计），远低于市场 4096 字符截断线；`npm pack` 16 个文件（83.7 kB packed，312.9 kB unpacked）。
> - **市场「更新内容」**：1.7.3 小节是按 2026-11-18 口径写的（不写开头总述、直接 `###`），Release 正文即该小节；市场冷静期同前（发布后 24 小时内市场可能仍装 1.7.2，§8.6）。
> - **registry 传播**：publish run 成功后约 2 分钟，`registry.npmjs.org/dsh-everforest/1.7.3` 与 tarball 才 200（此前版本端点也 404，不只是 tarball）；`registry.npmmirror.com` 同步更慢，复核用 npmjs.org 并加 `?cb=…`。workflow 的「Verify published version」步骤发布瞬间读到的是 1.7.2（CDN 缓存），以 run 日志里的 `+ dsh-everforest@1.7.3` 与 `dist.shasum` 为准。
> - **2026-12-02 已发布**：tag `v1.7.3`（commit `d9a68d8`）→ publish run `46915308017` → npm `latest` = `1.7.3`（`dist.shasum` `c81cb182506386bdb93265c070da14d74c63338f`，SLSA provenance v1，transparency log index `4218346587`），GitHub Release `v1.7.3` 已由 workflow 自动创建（<https://github.com/FormalistBlue/dsh-everforest/releases/tag/v1.7.3>，正文取自 CHANGELOG 1.7.3 小节，593 字节）；verify run `46915307790` 在 Linux / Windows × Node 20/22/24 全绿。

> **1.7.5 发布注意（已发布，2026-12-13）**
>
> - **只改 Client 半部，升级不需要重启 DSH**：本版把两批已入库未发的 Client 侧改动一起发出——① DSH 0.3.0-rc 适配（token 契约 247、外观选中态与放映舞台三条新 token、复选框单勾、token 清单与对比度报告重生成、rc.1 资源表解码）；② 时间线面板强调色改主题绿（新增常驻样式表 `src/timeline-panel.js`，只在 `.dsh-timeline` / `.timeline-dock` 作用域内重指 `--dsw-alias-link` 与 `--dsw-alias-chart-messages`）、运行中会话标题在 hover 跑马灯下不再消失（扫光改写到 `MarqueeText` 内层墨层）、运行中状态环改按 `[data-state="ongoing"]` 命中（rc.1 的 `<svg>` 换成 `<span>` 后旧选择器落空、环退回灰色）。Host 半部（`index.js` / `src/host-config.js`）与 `Config` schema 未变，刷新页面即可（HMR 会热替换 `client.js`）。
> - **升级版本必须重建 `client.js`**：`scripts/build.mjs` 把 `package.json#version` 写进 `client.js` 第一行注释；只改版本号不重建会让 `build.mjs -C` 判陈旧、`npm run check` 失败（本次已在发布提交 `306b010` 里重建，189,101 字节 / 5,583 行）。
> - **token / API 契约**：颜色 token 由 244 变为 **247**（82 static + 141 alias + 13 specific + 11 shiki，+3 / −0 / 改值 0），三条新 token 已显式接管（外观选中填充 / 描边、放映舞台固定 `#1E2326`）；`engines.dsh` 仍是 `>=0.2.1-rc.2`（不设上限），2026-12-13 复核 0.3.0-rc.1 满足该下限、未抬高下限。插件 API / 加载契约 / profile patch 语义均未变。
> - **1.7.4 未发布**：0.3.0-rc 适配完成后用户要求直接发 1.7.5（补丁版本，用过的版本号不回收，同 1.7.1 → 1.7.2 的先例）。
> - **验收口径**：`node --test` **420/420**（新增 `tests/timeline-panel.test.mjs` 6 例）；palette / build / contrast / token-inventory 四项 `--check` 全绿；`release-notes --version 1.7.5 --check` 1,025 字节（中文 + English 合计），远低于市场 4096 字符截断线；`npm pack --dry-run` 16 个文件（86.3 kB packed，324.9 kB unpacked），`src/` 下仍只有白名单的 5 个运行期文件（`timeline-panel.js` 已打进 `client.js`，不进 tarball）。
> - **真机复核**：0.3.0-rc.1 桌面取色画布 `#FFFBEF` / 侧栏 `#F9F6E6` / 选中行 `#93B259` / 正文 `#5C6A72`（light·hard）；两处 Bug 的根因与修法见 [design.md](design.md) §60，复现与验收 harness 在 `.tmp/r2/`（本地留档、不入库）。
> - **2026-12-13 已发布**：tag `v1.7.5`（commit `306b010`）→ publish run `49080519172` → npm `latest` = `1.7.5`（`dist.shasum` `04eb58b0ea97c6dfc939fbee9870cf83f46f0982`，与本地 `npm pack` 一致；SLSA provenance v1，transparency log index `4373227229`），GitHub Release `v1.7.5` 已由 workflow 自动创建（<https://github.com/FormalistBlue/dsh-everforest/releases/tag/v1.7.5>，正文取自 CHANGELOG 1.7.5 小节，1,025 字节）；verify run `49080519240` 在 Linux / Windows × Node 20/22/24 全绿。发布瞬间 packument 仍返回 1.7.3（CDN 缓存），用 `registry.npmjs.org/dsh-everforest/1.7.5?cb=…` 复核已 200、`dist-tags` 已是 `latest: 1.7.5`。市场「更新内容」按 §5 的链路每天探测一次，冷静期同前（发布后 24 小时内市场可能仍装 1.7.3）。

> **1.7.6 发布注意（已发布，2026-12-26）**
>
> - **只改 Client 半部，升级不需要重启 DSH**：本版发布 DSH 0.4.0-alpha.1 适配（文件预览改用 CodeMirror 后，语法高亮回到 Everforest 调色板，新增常驻样式表 `src/code-viewer.js` 并已打进 `client.js`），并在插件详情页的「设置」页签内联同一套配色设置（新增 `plugins.bundle.config` 注册；原 `settings.section` 与设置图标保留，组件行的「配置 Everforest」入口也还在）。Host 半部（`index.js` / `src/host-config.js`）与 `Config` schema 未变，刷新页面即可（HMR 会热替换 `client.js`）。
> - **升级版本必须重建 `client.js`**：`scripts/build.mjs` 把 `package.json#version` 写进 `client.js` 第一行注释；只改版本号不重建会让 `build.mjs -C` 判陈旧、`npm run check` 失败（本次已在发布提交 `f8cc578` 里重建，191,946 字节 / 5,677 行）。
> - **token / API 契约不变**：颜色 token 仍为 247 条（82 static + 141 alias + 13 specific + 11 shiki），`sourceSha256` `5d34c3bd…` 与清单一致；`engines.dsh` 仍为 `>=0.2.1-rc.2`（不设上限），2026-12-26 复核 0.4.0-alpha.1 满足该下限、未抬高。`plugins.bundle.config` 是 DSH 0.4 的可选槽：`slots.inject` 会等待槽声明，旧宿主没有该槽时只保留设置入口。
> - **验收口径**：`node --test` **425/425**；palette / build / contrast / token-inventory 四项 `--check` 全绿；`release-notes --version 1.7.6 --check` 351 字节（中文 + English 合计）；`npm pack --dry-run` 16 个文件（86,821 字节 packed / 335,115 字节 unpacked）。真机（DSH 0.4.0-alpha.1）复核插件详情「设置」页签直接显示 6 档配色，设置 → Everforest 仍存在，两处共用同一个 store。
> - **2026-12-26 已发布**：tag `v1.7.6`（commit `f8cc578`）→ publish run `51906540316` → npm `latest` = `1.7.6`（`dist.shasum` `be44c89b0b152e0d0fe5d364491a871015cc7304`；SLSA provenance v1，transparency log index `4591814869`），GitHub Release 已由 workflow 自动创建（<https://github.com/FormalistBlue/dsh-everforest/releases/tag/v1.7.6>，正文取自 CHANGELOG 1.7.6 小节，351 字节）；verify run `51906530572` 成功。registry 传播约 2 分钟（期间 `npm view` 仍显示 1.7.5），之后 `latest` 更新为 1.7.6。

> **1.7.7 发布注意（已发布，2026-12-27）**
>
> - **只改 Client 半部，升级不需要重启 DSH**：本版修复 DSH 0.4.0-rc.1 下文件预览语法高亮失效——rc.1 把 `dsh-client-ui-code-viewer` 拆成按需加载的 chunk 后，CodeMirror `StyleModule` 计数漂移，`src/code-viewer.js` 的 light 生成类名由 `ͼ5..ͼf` 改为 `ͼo..ͼy`、dark 由 `ͼj..ͼt` 改为 `ͼ12..ͼ1c`（测试与 `client.js` 同步更新）。Host 半部（`index.js` / `src/host-config.js`）与 `Config` schema 未变，刷新页面即可（HMR 会热替换 `client.js`）。
> - **升级版本必须重建 `client.js`**：`scripts/build.mjs` 把 `package.json#version` 写进 `client.js` 第一行注释；本次已在发布提交 `1a466a3` 里重建（191,957 字节 / 5,677 行）。
> - **token / API 契约不变**：颜色 token 仍为 247 条（82 static + 141 alias + 13 specific + 11 shiki），`sourceSha256` `5d34c3bd…` 与安装包 0.4.0-rc.1 的提取结果一致；`engines.dsh` 仍为 `>=0.2.1-rc.2`（不设上限），2026-12-27 复核 0.4.0-rc.1 满足该下限、未抬高。
> - **验收口径**：`node --test` **425/425**；palette / build / contrast / token-inventory 四项 `--check` 全绿；`release-notes --version 1.7.7 --check` 180 字节（中文 + English 合计）；`npm pack --dry-run` 16 个文件（86,826 字节 packed / 335,126 字节 unpacked）。真机（DSH 0.4.0-rc.1）确认主题配色、插件配置行与设置页 slot 正常，并用 rc.1 实际 `client.code-viewer.js` 在浏览器 harness 复核生成类名。
> - **2026-12-27 已发布**：tag `v1.7.7`（commit `1a466a3`，修复 commit `0d85aa0`）→ publish run `52068273855` → npm `latest` = `1.7.7`（`dist.shasum` `bb4067f803f8c9045485d7b360a890fdd5247f9a`；SLSA provenance v1，transparency log index `4595634242`），GitHub Release 已由 workflow 自动创建（<https://github.com/FormalistBlue/dsh-everforest/releases/tag/v1.7.7>，正文取自 CHANGELOG 1.7.7 小节，180 字节，与本地 `release-notes` 输出逐字节一致）；verify run `52068269074` 在 Ubuntu / Windows × Node 20/22/24 六格全绿。registry 传播约 2 分半（期间 `1.7.7` 查询短暂 not found、`latest` 仍为 1.7.6），之后 `latest` 更新为 1.7.7。

> **1.7.8 发布注意（已发布，2026-12-29）**
>
> - **只改 Client 半部，升级不需要重启 DSH**：本版发布 Issue #1 方案 B——按工作区树模式下，折叠工作区保留主状态整行底色并显示待确认 / 运行中 / 已完成未读三个分类计数，运行中会话行铺绿底；随后按方案 1 把计数改为统一画布小托盘（数字用 label-primary，仅圆点 / 转圈用状态色），并在「按工作区」平铺模式追加同样的计数托盘（只在工作区收起时显示，只统计该工作区自己的会话，不铺行底、不改运行中会话行）；「单列表」保持原样。改动集中在 `src/workspace-tree.js`、`src/client-entry.js`、`src/color-mode.js`、`src/running-title.js` 与对比度门禁；Host 半部（`index.js` / `src/host-config.js`）与 `Config` schema 未变，刷新页面即可（HMR 会热替换 `client.js`）。
> - **升级版本必须重建 `client.js`**：`scripts/build.mjs` 把 `package.json#version` 写进 `client.js` 第一行注释；本次已在发布提交 `dfef0d9` 里重建（230,458 字节 / 6,686 行）。
> - **token / API 契约不变**：颜色 token 清单（247 条）与 `engines.dsh`（`>=0.2.1-rc.2`，不设上限）均未变；新增的 `rowOngoing` / `rowOngoingHover` 与工作区计数配色是 Everforest 内部角色，不改 DSH token 清单；计数标记是私有的 `data-everforest-*` 属性和 `<html>` 上的 `data-everforest-workspace-tree` / `data-everforest-workspace-flat` 作用域。真机（DSH 0.4.0-rc.1）验证了树模式折叠 / 展开与平铺模式收起才显示计数，切模式互不串样式。
> - **验收口径**：`node --test` **441/441**；palette / build / contrast 三项 `--check` 全绿；`release-notes --version 1.7.8 --check` 475 字节（中文 + English 合计）；`npm pack --dry-run` 16 个文件（95.3 kB packed / 373,627 字节 unpacked，shasum `da40e8cfa97aec79fe143dd978acaa40fd08b2fc`）。真机（DSH 0.4.0-rc.1）实测：树模式 `test2` 折叠显示托盘 + `rgb(220, 236, 233)` 行底、展开隐藏；平铺模式下展开的四个工作区托盘均 `display: none`，收起 `intest1` / `test2` 后托盘恢复且行底保持透明；「单列表」下工作区标记与托盘为 0；`test1` 与子工作区 `intest1` 在平铺时各自只显示自己的计数。
> - **2026-12-29 已发布**：tag `v1.7.8`（commit `dfef0d9`，功能 commit `92ec6f8` / `2fe3572` / `8705240` / `de7a2fe`）→ publish run `52525722384` → npm `latest` = `1.7.8`（`dist.shasum` `da40e8cfa97aec79fe143dd978acaa40fd08b2fc`，与本地 `npm pack` 一致；SLSA provenance v1，transparency log index `4627534452`），GitHub Release 已由 workflow 自动创建（<https://github.com/FormalistBlue/dsh-everforest/releases/tag/v1.7.8>，正文取自 CHANGELOG 1.7.8 小节，475 字节，与本地 `release-notes` 输出一致）；verify run `52525712871` 成功（Ubuntu / Windows × Node 20/22/24 六格）。registry 传播约 4 分钟：发布瞬间 `1.7.8` 版本端点短暂 404、`latest` 仍为 1.7.7，约 13:03 UTC 复核 `latest: 1.7.8`、`dist.shasum` 与本地一致。

> **1.7.9 发布注意（已发布，2026-12-30）**
>
> - **只改 Client 半部，升级不需要重启 DSH**：本版把 1.7.8 之后的三批 Client 侧改动一起发出——① 适配 DSH 0.4.1-alpha.1（token 契约 247 → 248、新增 `markdown-quote-bar` 引用条并显式接管，引用条 / 外链配色随新 token 调整，胶囊与圆点恢复圆润形状）；② 侧边工作区仅当前会话所在路径保持绿色加粗，其余工作区退回正常样式；③ 「按工作区」平铺模式下折叠的工作区行也铺黄 / 绿 / 蓝状态底色与行墨（托盘逻辑不变，运行中会话行底色仍只作用于树模式）。Host 半部（`index.js` / `src/host-config.js`）与 `Config` schema 未变，刷新页面即可（HMR 会热替换 `client.js`）。
> - **升级版本必须重建 `client.js`**：`scripts/build.mjs` 把 `package.json#version` 写进 `client.js` 第一行注释；本次已在发布提交 `b59e589` 里重建（238,085 字节 / 6,875 行）。
> - **token / API 契约变化**：颜色 token 由 247 变为 **248**（82 static + 142 alias + 13 specific + 11 shiki，新增 `--dsw-alias-markdown-quote-bar`，与旧清单比对 +1 / −0 / 改值 0），`reference/token-inventory.*` 与 `reference/contrast.md` 已重新生成；`engines.dsh` 仍为 `>=0.2.1-rc.2`（不设上限），2026-12-30 复核 0.4.1-alpha.1 满足该下限、未抬高。平铺折叠行新增的 12 个行变量与 `--everforest-wt-current-warning-ink` 都是路径私有的样式表变量，不改 DSH token 清单；工作区标记仍是 `data-everforest-*` 私有属性。
> - **验收口径**：`node --test` **448/448**；palette / build / contrast 三项 `--check` 全绿；`release-notes --version 1.7.9 --check` 510 字节（中文 + English 合计）；`npm pack --dry-run` 16 个文件（96,908 字节 packed / 381,602 字节 unpacked，shasum `e0b12a14de7a16a23047d1f7f959c4613c8ac5a9`）。
> - **2026-12-30 已发布**：tag `v1.7.9`（commit `b59e589`，功能 commit `b878aad` / `33efe2c` / `74ed2d6`）→ publish run `52692846562` → npm `latest` = 1.7.9（`dist.shasum` `e0b12a14de7a16a23047d1f7f959c4613c8ac5a9`，与本地 `npm pack` 一致；SLSA provenance v1，transparency log index `4644432346`），GitHub Release 已由 workflow 自动创建（<https://github.com/FormalistBlue/dsh-everforest/releases/tag/v1.7.9>，正文取自 CHANGELOG 1.7.9 小节，510 字节，与本地 `release-notes` 输出一致）；verify run `52692846211` 成功（Ubuntu / Windows × Node 20/22/24 六格）。registry 传播约 2 分钟：发布瞬间 `1.7.9` 版本端点短暂 404、`latest` 仍为 1.7.8，约 06:15 UTC 复核 `latest: 1.7.9`、`dist.shasum` 与本地一致，tarball 200。

> **1.8.0 发布注意（已发布，2026-12-31）**
>
> - **只改 Client 半部，升级不需要重启 DSH**：本版修复① 工作区状态胶囊预览：展开的叶子 / 平铺胶囊可正常悬停与点击预览且不再折叠行，父行展开隐藏胶囊时预览关闭，分组模式切换后预览列表与跳转立即使用新模式；② 设置页表格预览列宽拖动不再超过 100%（第 4 列保底 14%）；③ 深色 soft 失败行 hover 恢复可见提亮，并修正 CHANGELOG 与状态跳转条注释。Host 半部（`index.js` / `src/host-config.js`）与 `Config` schema 未变，刷新页面即可（HMR 会热替换 `client.js`）。
> - **升级版本必须重建 `client.js`**：`scripts/build.mjs` 把 `package.json#version` 写进 `client.js` 第一行注释；本次已在发布提交 `ba5365c` 里重建（344,314 字节 / 9,916 行）。
> - **token / API 契约不变**：颜色 token 仍为 **248** 条（82 static + 142 alias + 13 specific + 11 shiki），`docs/reference/contrast.md` 因 dark·soft `rowError` 由 `#674c52` 调为 `#624a50` 重新生成；`engines.dsh` 仍为 `>=0.2.1-rc.2`（不设上限）。
> - **验收口径**：`node --test` **508/508**；palette / build / contrast 三项 `--check` 全绿；`release-notes --version 1.8.0 --check` 1,378 字节（中文 + English 合计）；`npm pack --dry-run` 17 个文件（119.8 kB packed / 497.1 kB unpacked，shasum `d4124b5a8fa7b954bcf35ab1f246153b1c16cc54`）。
> - **2026-12-31 已发布**：tag `v1.8.0`（commit `ba5365c`，功能 commit `d092e7d`）→ publish run `52992908937` → npm `latest` = 1.8.0（`dist.shasum` `d4124b5a8fa7b954bcf35ab1f246153b1c16cc54`，与本地 `npm pack` 一致；SLSA provenance v1，transparency log index `4672871920`），GitHub Release 已由 workflow 自动创建（<https://github.com/FormalistBlue/dsh-everforest/releases/tag/v1.8.0>，正文取自 CHANGELOG 1.8.0 小节，1,378 字节，与本地 `release-notes` 输出一致）；verify run `52992889693` 成功（Ubuntu / Windows × Node 20/22/24 六格）。registry 传播约 4 分钟：发布瞬间 `1.8.0` 版本端点短暂 404、`latest` 仍为 1.7.9，约 15:47 UTC 复核 `latest: 1.8.0`、`dist.shasum` 与本地一致，tarball 200。

> **1.8.1 发布注意（已发布，2027-01-01）**
>
> - **只改 Client 半部，升级不需要重启 DSH**：本版发布 1.8.0 之后的 Client 侧修复——① 适配 DSH 0.4.1-alpha.2：`UserMessageBubble` 的 `fit` 模式改画 `.bubble.fitted > .lines` 表面，用户气泡与回复卡恢复主题配色，fitted 回复卡的 `dl` 不再被裁剪；② 侧栏工作区统计、全局状态跳转条与工作区悬停预览排除 `deletingSessionIds`（永久删除中的会话），不再把 DSH 已隐藏的会话计入；③ 修复调整窗口大小后主题卡片不显示、工作区预览卡片内滚动自动关闭、主题切换聚光灯影响其他视图动画，并优化侧栏状态同步与表格监听性能。Host 半部（`index.js` / `src/host-config.js`）与 `Config` schema 未变，刷新页面即可（HMR 会热替换 `client.js`）。
> - **升级版本必须重建 `client.js`**：`scripts/build.mjs` 把 `package.json#version` 写进 `client.js` 第一行注释；本次已在发布提交 `38656fc` 里重建（356,340 字节 / 10,218 行）。
> - **token / API 契约不变**：颜色 token 仍为 **248** 条（82 static + 142 alias + 13 specific + 11 shiki），`ui-theme` 提取 SHA 与 0.4.1-alpha.1 相同；`engines.dsh` 仍为 `>=0.2.1-rc.2`（不设上限），2027-01-01 复核 0.4.1-alpha.2 满足该下限；DSH 0.4.1-alpha.2 的 `WorkspaceSnapshot.deletingSessionIds` 与 `UserMessageBubble` 类名已适配。
> - **验收口径**：`node --test` **524/524**；`npm run check`（palette / build / contrast）全绿；`release-notes --version 1.8.1 --check` 780 字节（中文 + English 合计）；`npm pack --dry-run` 17 个文件（122.4 kB packed / 509.1 kB unpacked，shasum `b69df61dbf2210419422492f7981432260b78b29`）。
> - **2027-01-01 已发布**：tag `v1.8.1`（commit `38656fc`，兼容修复 commit `527da5c` / `8c04bf4`）→ publish run `53161109062` → npm `latest` = 1.8.1（`dist.shasum` `b69df61dbf2210419422492f7981432260b78b29`，与本地 `npm pack` 一致；SLSA provenance v1，transparency log index `4695922182`），GitHub Release 已由 workflow 自动创建（<https://github.com/FormalistBlue/dsh-everforest/releases/tag/v1.8.1>，正文取自 CHANGELOG 1.8.1 小节，与本地 `release-notes` 输出一致，780 字节）；verify run `53161109052` 成功（Ubuntu / Windows × Node 20/22/24 六格）。

> **1.8.2 发布注意（已发布，2027-01-02）**
>
> - **Client 新功能 + 新增两个 Host 开关字段**：本版发布 1.8.1 之后的两个功能与设置页预览改进——① 输入框弹性拖尾光标动画（`src/cursor-animation.js`，四角弹簧拖尾，覆盖单行 / 多行输入，选中文字时仍保留光标；关闭开关恢复原生光标）；② 工作区树形竖向连线（`src/workspace-guides.js`，文件夹与会话按 16px 层级缩进、当前会话路径绿色高亮，关闭后连线干净移除）；③ 设置页光标动画预览升级为多行实时巡游，支持点击与拖动选中，并调整功能预览文案、文件夹图标与巡游节奏。`index.js` / `src/host-config.js` 源码未改，但 `src/features.js` 新增 `workspaceTreeGuides` / `cursorAnimation` 两个默认开启的开关，Host 的 `Config` schema 由它生成；**刷新页面即可使用新功能与开关**（新 Client 立即生效，Host 未重启时新增开关只写当前浏览器 localStorage），**要让新开关写入 profile patch、跨浏览器与重启保持，需重启一次 DSH** 让 Host 加载新字段。
> - **升级版本必须重建 `client.js`**：`scripts/build.mjs` 把 `package.json#version` 写进 `client.js` 第一行注释；本次已在发布提交 `0ac0ebf` 里重建（465,541 字节 / 13,347 行）。
> - **token / API 契约不变**：颜色 token 仍为 **248** 条（82 static + 142 alias + 13 specific + 11 shiki），树形连线与光标动画不新增 DSH token；`engines.dsh` 仍为 `>=0.2.1-rc.2`（不设上限），未抬高下限；`THIRD_PARTY_NOTICES.md` 已补 `vscode-neovide-cursor`（MIT）署名。
> - **验收口径**：`node --test` **546/546**；`npm run check`（palette / build / contrast）全绿；`release-notes --version 1.8.2 --check` 819 字节（中文 + English 合计）；`npm pack --dry-run` 17 个文件（145.5 kB packed / 619.1 kB unpacked，shasum `bf7578c5a0a6e2f1272c1aac71490ed70478a69d`）。
> - **2027-01-02 已发布**：tag `v1.8.2`（commit `0ac0ebf`）→ publish run `53273926802` → npm `latest` = 1.8.2（`dist.shasum` `bf7578c5a0a6e2f1272c1aac71490ed70478a69d`，与本地 `npm pack` 一致；SLSA provenance v1，transparency log index `4700727876`），GitHub Release 已由 workflow 自动创建（<https://github.com/FormalistBlue/dsh-everforest/releases/tag/v1.8.2>，正文取自 CHANGELOG 1.8.2 小节，819 字节，与本地 `release-notes` 输出一致）；verify run `53273919069` 成功（Ubuntu / Windows × Node 20/22/24 六格）。registry 传播约 1.5 分钟：发布瞬间 `npm view` 仍显示 1.8.1，08:46 UTC 复核 `1.8.2` 版本端点 200、`dist-tags` 已是 `latest: 1.8.2`、tarball 200。

## 0. 发布前必须确认

- npm 账号已注册并**验证邮箱**；为账号启用 **2FA**（发布时要求 OTP 或使用自动化 token）。
- 包名：**首次发布前**确认 `npm view dsh-everforest version` 返回 404（本仓库 0.1.0 已占用，后续版本跳过此项）。包名 **发布后不能改名**，且必须与 Client 模块 id 一致（`window.__ModuleLoader__.load({ id: 'dsh-everforest', … })`），所以先定死。
- `package.json` 存在且字段完整（见 §4），`client.js` 已构建并入库。
- 本机没有全局 node/npm，可用以下任一 Node（都自带 npm）：
  - fnm 安装的 Node：`C:\Users\formalistBlue\AppData\Roaming\fnm\node-versions\v24.17.0\installation`（node v24.17.0 / npm 11.13.0）；
  - DSH Desktop 自带运行时：`C:\Users\formalistBlue\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`（该发行版**不含 npm**，只能跑脚本，不能 publish；publish 用上一项的 npm 或 `pnpm`）。

## 1. 首次发布：两条路线（0.1.0 已完成，保留供新包参考）

npm 的 **Trusted Publishing（OIDC）要求包在 registry 上已经存在**，所以新包第一次发布必须先走 token/OTP，之后才能交给 CI。

### 路线 A：本地发布 0.1.0（推荐，最快）

在仓库目录，用 fnm 的 npm：

```powershell
$node = 'C:\Users\formalistBlue\AppData\Roaming\fnm\node-versions\v24.17.0\installation'
& "$node\npm.cmd" login            # 浏览器完成登录，之后 publish 会要 OTP
& "$node\npm.cmd" whoami

# 测试用 devDependency（运行时零依赖；Host 的 @deepseek-ai/schemastery 由 DSH 自带，
# 只有 node --test 需要从 node_modules 解析它）。不写 lockfile，也不跑依赖的安装脚本。
& "$node\npm.cmd" install --no-package-lock --ignore-scripts --no-audit --no-fund

# 构建 + 检查包内容（prepack 只做 `build.mjs -C` 新鲜度校验，不会重新生成产物）
& "$node\npm.cmd" run build
& "$node\npm.cmd" pack --dry-run    # 核对打印出的文件清单（见 §4）

# 发布（unscoped 默认 public；显式写 --access public 更稳）
& "$node\npm.cmd" publish --access public
```

发布成功后立刻做 §5 的 npm 侧验证，然后按 §3 配置 Trusted Publishing，后续用 CI 发布。

> 如果不想用 fnm 的 npm，也可用本机 pnpm 11.28.5 发布（同样支持 `--otp` / `--access public` / `--tag`）：
> `node C:\Users\formalistBlue\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\pnpm\bin\pnpm.cjs publish --access public`。
> pnpm 不生成 npm 的 provenance 证明；provenance 交给 §3 的 CI。

### 路线 B：先发 0.0.0 stub 占名，再全程 OIDC（可选）

如果担心包名在开发期间被占用，可以先发一个最小 stub，然后配置 trusted publishing，0.1.0 直接由 CI 发布：

```powershell
pnpm dlx setup-trusted-publishing --access public
```

该工具会发布 `0.0.0` stub（只含 package.json/index.js/README）并在 npm 上建好包页面；随后到 npmjs.com 配置 §3，0.1.0 用 CI 覆盖为正式版本。注意 stub 会短暂占据 `latest`，正式版发布后自动前移。

## 2. 用 token / OTP 发布（备用）

- **交互式**：`npm login` 后用 OTP 发布（上面路线 A）。
- **CI 用 token**：npmjs.com → Access Tokens → 生成 **Granular Access Token**（限定 `dsh-everforest`、读写、勾选 bypass 2FA 的自动化用途），在 GitHub 仓库 Secrets 里存为 `NPM_TOKEN`，workflow 里用 `NODE_AUTH_TOKEN: ${{ secrets.NPM_TOKEN }}`。token 不要提交进仓库，也不要写进 `.npmrc`。

## 3. 配置 Trusted Publishing（已完成，后续免 token / 免 2FA）

前提：包已在 npm 上存在（首次发布完成后）且 GitHub 仓库**公开**（私有仓库请继续用 token）。

**当前已配置（2026-10-18）**，可用 `npm trust list dsh-everforest` 复核：

```text
type: github
id: 177c86cc-8d54-450d-b06f-d38d6b18bde3
file: publish.yml
repository: FormalistBlue/dsh-everforest
permissions: publish, stage publish
```

配置方式（CLI，需 npm >= 11.15；本机 fnm 自带的 npm 11.13.0 低于该版本，配置时临时用 npm 12.2.0 执行）：

```powershell
npm trust github dsh-everforest `
  --file publish.yml `
  --repository FormalistBlue/dsh-everforest `
  --allow-publish `
  --registry=https://registry.npmjs.org
```

- 旧版 npm（<= 11.14.x）的 `npm trust` 不发送 permissions 字段，registry 会返回无 body 的 `400 Bad Request`；npm 11.15+ 要求显式 `--allow-publish`（允许正式发布）或 `--allow-stage-publish`（允许 staged 发布）。
- 网页等价路径：`https://www.npmjs.com/package/dsh-everforest/access` → Trusted publishers → Add a publisher（GitHub Actions；Workflow filename 只写 `publish.yml`；Environment 留空）。
- 仓库里已有 [`.github/workflows/publish.yml`](../.github/workflows/publish.yml)，它用 `permissions: id-token: write`（provenance）+ `contents: write`（建 GitHub Release）并跑 `npm publish --provenance`，不需要任何 npm token；发布前会先安装 devDependency（`npm install --no-package-lock --ignore-scripts --no-audit --no-fund`，只有 `@deepseek-ai/schemastery`，运行时零依赖）再跑 `node --test` 与 `npm run check`（与 [`.github/workflows/ci.yml`](../.github/workflows/ci.yml) 相同），任一失败即中止；`workflow_dispatch` 手动发布只允许在 `v<version>` 标签对应的提交上运行（`fetch-depth: 0` + `git tag --points-at HEAD` 校验）；
- 之后发布：改版本 → 提交 → 在 `CHANGELOG.md` 写当前版本的小节 `## [X.Y.Z]` → 打 tag `vX.Y.Z` → `git push origin main --tags`，CI 自动发布并生成 provenance；发布前会先跑 `node scripts/release-notes.mjs --version X.Y.Z --check`，该版本小节缺失或为空即中止（此时 npm 尚未发布）；发布成功后按 tag 自动创建 GitHub Release，正文就是该小节（`gh release create --notes-file`，预发布版本自动加 `--prerelease`，已存在的 Release 会跳过）。市场「更新内容」读的正是这个正文，所以小节要写成能独立阅读的版本说明（见 §5）。

以 [npm Trusted publishing 文档](https://docs.npmjs.com/trusted-publishers) 为准。

## 4. 发布前检查清单（本仓库专属）

`package.json` 至少包含：`name` / `version` / `description` / `type: module` / `license` / `author` / `repository` / `homepage` / `bugs` / `keywords` / `icon` / `engines.dsh` / `exports` / `files` / `dsh.bundle.patch` / `dsh.client` / `publishConfig.access: "public"`。

`files` 白名单必须覆盖运行时文件：

- `index.js`（Host 半部：bundle 行 + `Config` 注册 + 首帧调色板注入）
- `client.js`（Browser 半部构建产物）
- `src/palette.js` / `src/color.js` / `src/tokens.js` / `src/state.js` / `src/host-config.js`（Host 半部运行时
  import；缺一个 Host 半部会加载失败，首帧注入与插件行一起消失）
- `cordis.patch.yml`（bundle patch；entry id `everforest` 同时是 Client `ctx.configForms.get('everforest')` 的键）
- `locale/*.json`（插件管理页标题/描述，`meta.title` / `meta.description`）
- `icon.svg`、`README.md`、`LICENSE`、`THIRD_PARTY_NOTICES.md`（`README.en.md` 不在 `files` 里，但 npm 会自动打包所有 `README*`，1.0.0 的 tarball 里就有）

> `@deepseek-ai/schemastery` 只写在 `devDependencies`：Host 半部在 DSH 进程里 import 时由宿主从自己的安装解析，
> 若写进 `dependencies` 会装出第二份实例；它进不了 tarball（`files` 白名单不含 `node_modules`），测试前用
> `npm install --no-package-lock --ignore-scripts --no-audit --no-fund` 安装即可。

> 客户端入口是 `src/client-entry.js`，**不要改回 `src/index.js`**：npm 11 的 packlist 在根 `main` 为 `index.js` 且 `files` 含嵌套文件时会把嵌套的 `src/index.js` 误打进 tarball（2026-10-19 实测）；改名后 `npm pack` 与白名单一致。

检查：

```powershell
& "$node\npm.cmd" pack --dry-run
```

要看到上述文件，外加 npm 自动带入的 `package.json`、`README.md` / `README.en.md`、`LICENSE`（当前版本共 16 个文件）；`src/` 下**只**出现白名单里的 5 个文件——`src/client-entry.js`、`src/color-mode.js`、`src/settings-page.js`、`src/dev-panel.js` 等 Client 侧模块已打进 `client.js`，`scripts/`、`docs/`、`.github/`、`node_modules/` 不得出现（由 `files` 控制）。重点确认 `client.js` 在清单里——缺它插件能装上但 Client 半部加载失败。

另外核对：

- `engines.dsh` = `>=0.2.1-rc.2`（**不设上限**；安装前与装载 profile 时都会校验；2026-11-18 去掉 `<0.3.0-0` 上限；2026-10-24 复核 0.2.1-rc.3、2026-10-30 复核 0.2.1-rc.5、2026-11-06 复核 0.2.2-rc.1、2026-11-13 复核 0.2.2-rc.2、2026-11-15 复核 0.2.2-rc.3、2026-12-13 复核 0.3.0-rc.1、2026-12-26 复核 0.4.0-alpha.1、2026-12-30 复核 0.4.1-alpha.1 均满足该下限，未抬高下限）；
- 版本号与 git tag 一致（`v0.1.0` ↔ `0.1.0`）；预发布版本只能发到非 `latest` 的 dist-tag（例如 `--tag next`）；
- `CHANGELOG.md` 有当前版本对应的 `## [<version>]` 小节且非空（`node scripts/release-notes.mjs --check`；`node --test` 与 publish 都会拦）。它是 GitHub Release 正文、也就是市场「更新内容」的唯一来源，不要再依赖 `--generate-notes` 从 commit/PR 自动生成；小节按「只写改了什么、有什么效果」的口径写（见 §5 的写法约定）；
- `npm publish` 前工作区干净（`git status` 无输出），发布 commit 已推送。

## 5. 发布后验证

npm 侧：

```powershell
& "$node\npm.cmd" view dsh-everforest version
& "$node\npm.cmd" view dsh-everforest dist-tags
& "$node\npm.cmd" view dsh-everforest dist.attestations   # 走 trusted publishing 时应有 provenance
```

> 刚发布后 `npm view` 可能短时命中 CDN 旧缓存（仍显示上一版）。用 `https://registry.npmjs.org/dsh-everforest/<version>` 或 packument 的 `?write=true` 直接复核；0.1.1 发布时就遇到过约 1 分钟的缓存滞后。

GitHub / CI 侧：

- `verify` workflow 在 `main` 的最近推送与 PR 上应全绿（6 格矩阵：Ubuntu / Windows × Node 20 / 22 / 24）；
- Releases 页应出现 `v<version>`，正文取自 `CHANGELOG.md` 的对应小节（`--notes-file`，不再是 `--generate-notes`）。若 `Create GitHub Release` 一步失败，npm 包其实已经发布成功，本地补一条即可，不用重跑发布：

```powershell
# 已发布但 Release 缺失：用同一份 CHANGELOG 小节补建（tag 换成实际版本）
node scripts/release-notes.mjs --version 0.4.0 --out notes.md
gh release create v0.4.0 --verify-tag --notes-file notes.md
# Release 已存在、只是正文不对（例如 0.4.0 的旧 --generate-notes 产物；0.4.0 截至 2026-10-25 仍未回填）：
# gh release edit v0.4.0 --notes-file notes.md
```

> **市场「更新内容」的链路**（dsh-market 1.66.x）：市场不读 `CHANGELOG.md`、也不读 README。awesome-dsh-plugin 每天探测一次每个仓库**最新一个正式 Release 的正文**（跳过 draft / prerelease），发布成 npm 包 `dsh-plugin-updates` 与 <https://awesome-dsh-plugin.com/updates.json>；dsh-market 拉取后显示在更新行的「更新内容」弹窗里，**最多取前 4096 个字符**（探测脚本 `probe-updates.mjs` 用 `body.length` 截断——变量名虽叫 `MAX_BODY_BYTES`，实际按 UTF-16 code unit 计，中文约合 12 KB 字节，截断处补 `…`）。没有 Release 才退到最近 5 条 commit 的首行（每条最多 200 字符），纯 npm 安装退到版本发布时间。1.0.0 的旧正文实测 20937 字节 / 12462 字符，市场弹窗在 4096 字符处断在「插件图标改为…」那条中间（2026-10-25 已按精简口径回填为 1947 字节）；`scripts/release-notes.mjs` 的「4 KB」提醒按字节算，会比实际截断更早触发。所以：小节要写成能独立阅读的版本说明，最重要的改动放开头、正文尽量压进 4096 字符；标题用 `###`（Release 正文不含 `##` 标题）；改完 Release 后市场最多约 1 天（探测每日 + 市场缓存 1 小时）才刷新。

> **CHANGELOG 双语格式（2026-11-13 起）**：每个 `## [X.Y.Z]` 小节先写 `**中文**` 段（直接从 `###` 分类下的条目开始，不写开头总述），隔一条 `---` 再写 `**English**` 段，两段逐条对应、英文不额外加内容；小节里除 `##` 标题外可以有 `###` 与 `---`，提取脚本照单全收。两种语言合起来算整段正文，所以 4096 字符上限是**两段之和**（当前 1.5.0 小节 1,889 字符、Unreleased 1,166 字符）；历史小节（如 1.2.0）本来就长，双语后会超过上限，但它们早已发布、不会再进市场弹窗，不用回头压缩。
>
> **CHANGELOG 写法（2026-10-25 起）**：每条只回答两个问题——改了什么、用户能感知到什么效果。不写文件名 / 函数 / token 值 / 测试数量 / 实现原理 / 原因与取舍（这些记 `docs/design.md`，验收记录记 `docs/assessment.md`）；同一次发布里的同类改动合并成一条，**不写开头总述 / 引言**（「本轮统一了……」这类一句话概括，2026-11-18 用户要求；`tests/release-notes.test.mjs` 会拦 1.6.2 之后的新小节），最重要的条目放最前。整版小节控制在 4096 字符内，市场弹窗才能完整显示；1.6.2 及更早的小节保留旧总述、不回改。2026-10-25 已按此口径重写全部历史小节（1.0.0 从 12462 字符压到 835 字符），原文留在 git 历史里；v1.0.0 的 Release 正文已同步回填为精简版，v0.4.0 仍是旧的 `--generate-notes` 产物。

DSH 侧（本机 profile = `desktop`）：

1. 插件管理页搜 `dsh-everforest` 安装，或由 Agent 调用 `plugin_manager` 的 `install_bundle`（target 为 `dsh-everforest` / `dsh-everforest@1.2.0`）；
2. 期望：`application: applied`；插件列表出现标题/描述/图标（来自 `locale/*.json` 与 `icon.svg`）；
3. `cordis_inspect_query`（Client `Theme.listTokens`）出现覆盖 token；`Slots.listSubTree` 根 `settings.section` 出现 `id: everforest`；
4. Settings → Everforest 可见，切换即时生效。**0.3.0 起强度写进当前 profile 的 `cordis.patch.yml`（`everforest` 行的 `config.light` / `config.dark`），同一 profile 换浏览器 / 重启 DSH 后仍在**；清掉本浏览器 localStorage 也不影响强度（localStorage 只是首帧缓存）。
5. **升级 / 回滚涉及 Host 半部时要重启 DSH**：Host 半部（`index.js` / `src/host-config.js`）在 Host 启动时装载，刷新页面不会重载。只更新 npm 包但没重启时，若 Host 半部仍是**没有 `Config` 的旧版**（≤0.2.1），新 Client 会退回 localStorage-only（选择仍生效、只是暂不写 Host），重启 DSH 后第一次加载会把本地缓存一次性播种到 Host；若旧 Host 已有 `Config`（0.3.0+），写入照常落 patch，只是 schema 版本要等重启后才换（1.0.0 的 0.4.0 → 1.0.0 即属此类）。0.2.1 → 0.3.0 的首次启动会自动把旧 localStorage 的非默认强度一次性播种到 Host（前提是 Host 尚无用户配置），升级验收请用旧版本留下非默认强度后重启确认。
6. **写入被拒时回读 Host**：home patch / `--patch` 覆盖等场景以 `mutate` 返回 `false`（`response.ok=false`）表现——settings 服务回读，Client 以 Host 值为准并 warn 一次，设置页不弹错；旧宿主（无 settings 服务 / schemastery 无 `volatile()`）下表单不出现，强度退回 localStorage（按 origin），设置页不报错。正常 profile 不应出现该降级。
7. 停用插件后 `body` 内联 `--dsw-*` 消失，回到原生配色；profile patch 里的 `everforest` 行 `config` 会随卸载/停用保留（下次启用继续用）。
8. 首帧：Web 刷新 / 新开标签时 loading 页（含 spinner 环与进度弧）即为当前配色（本浏览器缓存优先、Host 值兜底，见 `design.md` §5）；Desktop 完全退出后重启，原生色最多 1 帧。**Host 半部（`index.js`）改动必须重启 Host 进程**——Web 每次 index 渲染都会重新收集首帧 row（运行中改强度对新打开的页面即时生效），Desktop 则只在 Host ready 时采集一次、之后窗口重载沿用冻结副本（靠 localStorage 缓存兜底）；单纯刷新页面不会重载 `index.js`，只换 `client.js` 也不会更新它。

> **2026-10-22 真机目检**：0.3.0 已按本节清单由用户确认通过（导航与设置页、跨浏览器共享 / 重启保持、0.2.1 迁移播种、首帧、停用清理与「升级需重启 Host」）；未逐项留存截图，细节以本节为准。

## 6. 撤销与回滚

- npm 政策允许在发布后 **72 小时**内 `npm unpublish dsh-everforest@版本`（整个包 unpublish 后包名 24 小时内不能再发布）；**用过的 `package@version` 永久不可复用**，撤稿后也要改版本号重发；超过 72 小时用 `npm deprecate dsh-everforest@版本 "message"` 标记。
- 发布内容错误优先“发新补丁版本 + deprecate 旧版本”，不要依赖 unpublish。
- 回滚到 Host 半部不同的版本（0.2.1 ↔ 0.3.0）**同样需要重启 DSH** 才生效；0.3.0 写入 profile patch 的
  `config` 对 0.2.1 无害（0.2.1 没有 `Config` 导出、`apply` 不读第二个参数），但会被忽略、强度退回 localStorage；
  需要时可手动删除该行 `config`。
- **2026-10-24 起（色彩模式已无设置开关）**：本版本不再声明 `colorMode`，profile patch 里残留的旧键无需处理
  （schema 容忍并忽略，见上方「0.4.0 发布注意」的兼容说明）；回滚到 0.3.0 也不需要先清理该字段——同一条
  schemastery 规则，未知键被保留并忽略，不会让 entry 不激活（2026-10-25 复核）。
- CI 失败时先看 npm 的错误码：`EPUBLISHCONFLICT`（版本已存在）、`404 PUT`（trusted publisher 配置与 workflow/仓库不匹配）、`OTP required`（账号 2FA 但未用 OIDC/automation token）。

## 7. 常见坑

| 现象 | 原因 / 处理 |
|---|---|
| `E404` 首次配置 trusted publisher 找不到包 | 新包必须先发布一次（路线 A 或 B），之后才能配置 |
| `npm trust github` 返回无 body 的 `400 Bad Request` | npm <= 11.14.x 不发送 trusted-publishing permissions 字段；升级到 npm >= 11.15（本机用 12.2.0）并加 `--allow-publish`（或 `--allow-stage-publish`） |
| `404 PUT` / `is not in this registry` | trusted publisher 的 owner/repo/workflow 文件名与运行时 OIDC claims 不一致；workflow 只写 basename |
| `OTP required` | 账号开了 2FA 但没用 OIDC 或 automation token；本地交互发布需要 OTP |
| 包名冲突 | 发布前 `npm view dsh-everforest version`；发布后不能改名，只能新包名 + 同步改 `dsh.client` id |
| 安装后主题不生效 | tarball 里缺 `client.js`、`exports["./client"]` 错误，或 `dsh.client.platform` 不是 `web` |
| DSH 提示不兼容 | `engines.dsh` 与运行时版本不匹配（本机 0.2.2-rc.2；兼容区间自 rc.2 起） |
| 发布后本地仍装旧版 | 插件管理器安装会锁定版本；升级用 `plugin_manager` update/重装，替换已运行的包需重启 |
| 升级后强度只在当前浏览器生效、patch 里没有 `config` | 只更新了 npm 包但没重启 DSH，且 Host 半部仍是**没有 `Config` 的旧版**（≤0.2.1）：新 Client 退回 localStorage-only；重启 DSH 后首启会把本地缓存一次性播种到 Host。旧 Host 已有 `Config` 时（0.3.0+）写入照常落 patch，不属此类（见「1.0.0 发布注意」） |
| 手改 profile patch 成非法强度 | 运行中：volatile-only 更新解析失败被捕获 → Host warning、entry 保持 ACTIVE（旧配色不丢），改回合法值热恢复；冷启动 / 重挂：entry 不激活（无主题），改回合法值或删除 `config` 后重启恢复 |
| publish 停在 `Prepare release notes from CHANGELOG.md` | `CHANGELOG.md` 缺当前版本 `## [X.Y.Z]` 小节，或小节为空；补写后重新提交再发。tag 已推时：`git tag -f vX.Y.Z` + `git push --force origin vX.Y.Z` 重跑——该检查在 `npm publish` 之前，此时还没发版，不会撞版本号 |
| 市场「更新内容」只有一条 `Full Changelog` 链接 / 显示「该插件未提供更新说明」 | 该 Release 是旧的 `--generate-notes` 产物（如 v0.4.0 / v0.2.1；v0.2.0 / v0.3.0 是手写的正常说明）；用 §5 的 `gh release edit --notes-file` 回填；市场每日探测，约 1 天内生效（弹窗只取前 4096 字符） |

## 8. DSH 生态上架：awesome-dsh-plugin 目录（dshmarket.com 的数据源）

npm 发布只解决“可安装”。[dshmarket.com](https://dshmarket.com/)、[awesome-dsh-plugin.com](https://awesome-dsh-plugin.com/)、dsh-market 插件市场的 **Themes Tab**，以及 dsh 0.2.1+ 的 **Plugins → Discover** 索引，读的都是同一个策展目录 [awesome-dsh-plugin](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin)。**上架 = 向该仓库提一个只新增一个 YAML 文件的 PR**；`dsh-market` 仓库只收市场 App 代码，不收插件条目（见其 README 的 “Submit your plugin”）。本插件已于 **2026-10-19 上架**（PR #8096），§8.3 / §8.5 保留当时的流程供以后改条目参考。

### 8.1 一次 PR 覆盖的入口

- `data/plugins/<owner>__<repo>.yml` → 自动生成两个 README（**禁止手改**）→ 站点构建 → `plugins.json`；
- 站点：[awesome-dsh-plugin.com](https://awesome-dsh-plugin.com/) 与 [dshmarket.com](https://dshmarket.com/)；
- npm 包 `dsh-plugin-catalog`（每日 CI 发布）：dsh 0.2.1+ Discover 索引 / `plugin_market` 工具；
- dsh-market App：`category: theme` 的条目自动进入 **Themes Tab**（一键安装 / 切换 / 卸载）。

### 8.2 条目文件（2026-10-18 起草；2026-10-27 用户重写描述，2026-10-28 上线；此后功能迭代不追加描述）

路径 `data/plugins/FormalistBlue__dsh-everforest.yml`（文件名 = owner__repo）：

```yaml
url: https://github.com/FormalistBlue/dsh-everforest
name: FormalistBlue/dsh-everforest
category: theme
description:
  en: 'An Everforest colour theme for DeepSeek Harness, for both web and desktop. Forest tones, with six dark and light palettes. Chat content (headings, code, links, tables and more) is restyled with independent colours, and every tone and saturation level is tuned individually for a warm, gentle, easy-on-the-eyes experience.'
  zh: '为 DeepSeek Harness 提供 Everforest 配色主题，同时支持网页和桌面端。以森林为色调，深色与浅色共 6 档配色。对聊天内容（标题、代码、链接、表格等）样式优化，独立着色，所有色调及饱和度都已逐一调校，提供温暖柔和的护眼体验。'
```

> **描述文案以 2026-10-27 用户重写版为准（PR #9853，2026-10-28 01:03 合并上线）**：市场条目一律使用上面这段文案；
> 除非用户明确要求修改，否则插件功能迭代（Host 持久化、accent、表格列宽等）之后**不要**更新或追加描述内容，
> 也不要顺手改回 2026-10-19 的长版或 2026-10-22 的旧短版。英文槽位是中文文案的同义直译；改动代码 / README 时
> 不需要同步这段文案。

**线上现状（2026-10-28 核对）**：catalog 的 `data/plugins/FormalistBlue__dsh-everforest.yml` 已由 PR
[#9853](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin/pull/9853) 改为上面这条文案（2026-10-28 01:03
合并），站点、`plugins.json` 与 npm 目录包 `dsh-plugin-catalog` 均已带上新文案；市场 App（中国区优先读 npm
目录包）在夜间构建发布 + 镜像收敛后可见。以后再改描述仍走「只改这一行的 PR」，不影响本仓库发版。

条目字段白名单是 `url` / `name` / `category` / `description`（必填 `url` / `name` / `category` / `description.en`），
可选 `icon` 与 `tarball`；`file` 由加载器注入、不要手写。`icon` 必须是 GitHub 托管的位图
（`png` / `jpg` / `jpeg` / `webp`，约 96px 方形最稳），SVG 与第三方图床会被拒；不写则市场回退作者头像
（当前条目未设置）。多写 `npm:` / `author:` / `screenshots:` 会被校验直接拒——截图只走仓库根的
`screenshots.json`（§8.4）。`description.en` 必须、单行、以句号结尾、**必须与代码相符**（评审会数描述里的数字与 API 名），`zh` 可选。描述里含 `: ` 时必须加引号。

### 8.3 上架状态与前置条件

**已上架（2026-10-19）**：PR [#8096](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin/pull/8096) 只新增
`data/plugins/FormalistBlue__dsh-everforest.yml` 一个文件，2026-10-19 17:21 UTC 合并（merge commit `5304455`）。
下表是当时的上架门槛与 2026-10-25 的复核状态，留作以后重审 / 新条目参考：

| 条件 | 状态 |
|---|---|
| `package.json#dsh.bundle` + 根 `cordis.patch.yml`（只声明 `dsh.client` 是第一大被拒原因） | 已有 |
| 仓库公开、LICENSE | MIT，public |
| 仓库创建满 1 天（CI 自动检查） | 创建于 `2026-10-18 07:07 UTC`，最早 2026-10-19 15:07（HK）可提 PR；实际 PR 于 2026-10-19 17:21 UTC 合并 |
| GitHub topic `dsh-plugin` | 已添加（当前 topics：`deepseek-harness` / `dsh-plugin` / `everforest` / `theme`） |
| `screenshots.json` | 已加（仓库根，见 §8.4） |
| npm 映射（市场快速安装 / 下载量） | 自动：读仓库 HEAD 的 `package.json#name`，并要求已发布包的 `repository` 指回本仓库；`dsh-everforest@1.2.0` 已发布（2026-10-28）且 `repository` 指向本仓库，满足，**不要**在 yml 里写包名 |

### 8.4 截图（仓库根 `screenshots.json`）

市场优先读插件仓库根的 `screenshots.json`：1–8 张，路径相对该文件、不能跳出插件目录，或 GitHub 托管的 https 绝对地址（第三方图床被拒）；仓库没有声明时才回退到 README 里的图片。当前 4 张（真机完整窗口截图：默认深色 Soft / 浅色 Hard 的聊天排版与表格问答各一张，1515×1114 未裁剪）：

```json
[
  ".github/assets/everforest-dark-soft.png",
  ".github/assets/everforest-light-hard.png",
  ".github/assets/everforest-dark-soft-conversation.png",
  ".github/assets/everforest-light-hard-conversation.png"
]
```

换图推本仓库即可，下一轮构建生效，不用回目录仓库改。`screenshots.json` 不进 npm `files` 白名单（市场从仓库读，不随包安装）。

### 8.5 上架经过与维护

1. **已完成（2026-10-19）**：PR [#8096](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin/pull/8096) 只新增 `data/plugins/FormalistBlue__dsh-everforest.yml` 一个文件，2026-10-19 17:21 UTC 合并；fork 分支 `FormalistBlue/add-dsh-everforest` 保留作以后改条目用。
2. 当时的 PR 前检查：给仓库加 `dsh-plugin` topic；本仓库 `git status` 干净；先 `npm install --no-package-lock --ignore-scripts --no-audit --no-fund`，再跑 `node --test` 与 `npm run check` 全绿（本 sandbox 下 `node --test` 会因 `spawn EPERM` 失败，需在普通终端跑）。
3. CI 检查（按当前 `contributing.md`）：条目数 ≤3 → 仓库 HEAD 的 `package.json#dsh.bundle` → 仓库年龄 ≥1 天 → `awesome-lint` + README 一致性 + 站点构建（含截图校验）。只提交 yml、不跑 README 生成也可以（合并后由 `sync-readme.yml` 在 main 上重新生成）；若一起提交生成的 README，必须与数据源一致。
4. 合并后站点自动重建；`dsh-plugin-catalog` 每日发 npm；市场 App 下次打开即拉到最新目录（通常 1 天内出现）。
5. **以后更新条目**：只改 catalog 侧那一个 yml（描述、分类、`icon` 等）并开新 PR；别动别人的条目、别手改两个 README。本仓库代码 / README 改动不需要同步该条目（§8.2）。

### 8.6 常见打回 / 注意

- 描述夸大（数字、命令名、API 名会被逐条核对）是“本来合格却被拒”的首要原因——只写能力；
- 缺 `dsh.bundle`、仓库年龄不足、缺 `dsh-plugin` topic、占位/空壳仓库；
- 收录不等于安全审查；
- 刚发 npm 版本 24 小时内，pnpm 的 `minimumReleaseAge` 会让市场静默装到上一个成熟版本——上架时先发最终版并过一个冷静期（2026-10-19 上架时的经验，仍适用）；
- 市场更新弹窗的「更新内容」= **最新 GitHub Release 的正文**（每日探测、只取前 4096 个字符、跳过 prerelease），也就是 `CHANGELOG.md` 对应小节；发版时漏写小节会先被 publish 门禁拦下（§4 / §5）；
- `engines.dsh`（当前 `>=0.2.1-rc.2`，不设上限）决定市场卡片的“宿主要求”与兼容过滤：低于它的用户可能被隐藏，放宽下限前需在旧宿主验证 token 覆盖；0.2.1-rc.3 / rc.5、0.2.2-rc.1 / rc.2 / rc.3 与 0.3.0-rc.1、0.4.0-alpha.1、0.4.1-alpha.1 均已满足该下限（2026-10-24 / 2026-10-30 / 2026-11-06 / 2026-11-13 / 2026-11-15 / 2026-12-13 / 2026-12-26 / 2026-12-30 复核），不抬高下限以免隐藏仍用 rc.2 的用户。0.3.0-rc.1 复核结论：token 契约扩到 247、CSS 投递改为按包资源表，主题功能不受影响（design.md §12）；0.4.0-alpha.1 复核结论：token 仍为 247、主题契约不变，新增 CodeMirror 文件预览语法高亮（design.md §12 / §61）；0.4.1-alpha.1 复核结论：token 扩到 248（新增 `markdown-quote-bar`），补引用条 / 外链颜色与胶囊圆角（design.md §12）；后续 0.3.x / 0.4.x 升级仍逐版本复核，2026-11-18 起不再预先封版。
