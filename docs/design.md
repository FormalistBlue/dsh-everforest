# 实施方案

> 配套：[`assessment.md`](assessment.md)（为什么这样做）· [`reference/palette.md`](reference/palette.md)（配色数据与来源）· 目标环境：DSH 0.4.1-alpha.1（兼容范围自 0.2.1-rc.2 起） · 状态：**已实现（v0.2.0，2026-10-19 增加首帧 Host boot 注入与系统跟随/文档收尾；2026-10-21 并入 0.2.1 的 P1 打磨；2026-10-22 0.3.0 落地 Host 侧持久化；2026-10-23 0.4.0 增加实验性色彩模式，含参考 Enchanted 的富文本扩展，见 §13；2026-10-24 复核 0.2.1-rc.3：token 集合 / 色彩模式锚点 / 集成点均无变化，见 §12；2026-10-24 色彩模式改为默认提供、移除设置开关（§13.9），同日落地工作区当前会话行（§15）、原生文本选区（§16.2）、dev-only 调试面板（§14）与深浅切换聚光灯（§17）；2026-10-25 追加「跟随系统」OS 翻转也走聚光灯（§17.1）；2026-10-25 发布 1.0.0 首个稳定版，含「鲸鱼 + 山脊松树」图标与 2 张真机截图，见 §10；2026-10-27 发布 1.1.0（OS 跟随翻转聚光灯 + README 重写）；2026-10-28 发布 1.2.0：聊天表格细边框与列宽拖动 / 宽表 Element 表格式滚动，见 §18；2026-10-30 复核 0.2.1-rc.5：token / 渲染层锚点 / 集成点均无变化，见 §12；同日实现任务列表复选框重绘（§13.1）、列宽提示线改用 header_aqua 并加长（§18.2）、设置导航松树图标（§19）与第三方插件兼容别名桥（§20）；2026-10-31 增加表格列宽记忆（本地缓存，§18.6）；2026-11-06 复核 0.2.2-rc.1：token 扩到 217 并补 illustration / done 映射（§4 / §12）、设置导航图标改走官方 `settings.section.icon` 槽位（§19）；2026-11-07/08 交互强调色改为上游 `statusline1`、选中会话行改实色绿底（§15 / §21 / §23）、聊天气泡改苔纸底与派生墨（§12）、新增目录名称 / 标题与下拉选中项 / 插件更新弹窗 / 聊天气泡等常驻样式表（§12 / §22–§25），插件图标改为透明底鲸鱼；2026-11-09 修复设置导航与侧栏面板列表选中项没有高亮（§26），同日按用户要求撤掉会话标题的文字绿、标题回到 DSH 原生 `label-primary`（§27）；同日按用户要求把新会话首屏的鲸鱼标志与「探索未至之境」标题改为文字绿（§28）；2026-11-13 复核 0.2.2-rc.2：token 契约扩到 244，补 JSON 树 / 附件上传槽映射、19 项声明由 static 层继承（§4 / §12），删掉 rc.2 已不存在的 `selectedFill` 规则（§21），并修复 token / asar 两个提取脚本对 rc.2 产物格式的支持；2026-11-15 按用户逐处走查落下一整轮视觉调整：轮次导航加粗改绿（§33）、light·soft 的状态行 / 行内 code / 问答复卡（§34–§37）、次级文字提一档（§38）、问答回复卡的问题「纸条」（§39 / §40）、多选按钮改主题绿（§41）、运行中会话标题扫光（§42）、markdown 装饰族由 aqua 改绿（§43），并按复核修掉轮次导航的 reduced-motion 失效（§44）；复核 0.2.2-rc.3：token 与渲染锚点无破坏性变化（§12），同日晚间撤回强调层深墨与问答卡纸条（§45 / §46）；2026-11-18 浅色选区改为同色相三档梯度（§47）、深色档任务清单勾改主题白（§48）、运行中会话的转圈图标改文字绿（§49）、深色档任务清单勾改回画布墨（§51）；2026-12-13 复核 0.3.0-rc.1：token 契约扩到 247 并显式接管外观选中态 / 放映舞台，复选框改单勾（§4 / §12）；2026-12-26 复核 0.4.0-alpha.1：token 契约未变，新增 CodeMirror 文件预览语法高亮（§12 / §61）；2026-12-30 复核 0.4.1-alpha.1：token 契约扩到 248 并显式接管 markdown 引用条，补引用条 / 外链颜色与胶囊圆角（§4 / §12））**；实现实况见 [`reference/token-inventory.md`](reference/token-inventory.md) 与 [`reference/contrast.md`](reference/contrast.md)

## 1. 目标与非目标

**目标**

1. 6 套 Everforest 调色板：`dark-hard` / `dark-medium` / `dark-soft` / `light-hard` / `light-medium` / `light-soft`；**默认配对对齐 Everforest Enchanted**（深色 soft、浅色 hard）。
2. 全站改色：背景、文字、边框、品牌、状态、侧栏、菜单/浮层、diff、代码高亮。
3. 设置页可选强度，切换即时生效；强度保存在**当前 profile 的 Host 配置**，同一 profile 的所有浏览器共享、重启后保持（见 §7）。
4. 可用 npm 安装。DSH 版本不匹配时给出可读结果：安装前被插件管理器拒绝（`engines.dsh`，可读错误）；已安装后升级 DSH 导致不兼容时，该 bundle 在装载 profile 时被跳过并在启动诊断里打印警告（不会白屏）。
5. 冷启动首帧使用当前配色：Host 半部经 `webserver/index-inject` 在 Client 加载前写入 boot 调色板（loading 页底色、文字、spinner 环与进度弧）。强度按 **B 方案**解析：本浏览器缓存优先 → Host 配置兜底 → 默认最后；解析结果经 `window.__EVERFOREST_BOOT__` 交给 Client 首帧。Web 首帧即为 Everforest；Desktop 窗口在 load 后才显示、注入行由页面侧异步应用，最多残留 1 帧原生色（2026-10-19 决策接受）。
6. **色彩模式**（0.4.0 引入；2026-10-24 起默认提供、没有设置开关，见 §13.9）：把调色板中尚未上场的强调色用到聊天 Markdown 内容与工作区会话记录状态行。首版（2026-10-23 用户目检后确认）为 h1–h3 标题、列表 marker、引用条 / 分隔线、表格表头色带 / 隔行斑马纹、任务列表 checkbox，以及会话记录「待确认 / 已完成未查看」的行底色与状态点（2026-10-24 重制：行底直接取 palette1 的 `bg_yellow` / `bg_green`；当日后续把待确认行改黄，见 §13.8.1）；用户验收初版后，参考 Obsidian Everforest Enchanted 的 markdown 配色扩展为完整富文本角色——h1–h6 六色标题、strong + em 紫、行内 code 蓝、内部文件链接 aqua、删除线与已完成任务淡化、引用块淡底、表头色带 / 斑马纹 / 行 hover、复选框（浅色绿 / 深色蓝，见 §13.1）。**token 层零差异**：模式只额外注入一段作用域 CSS，不改 token 层、色值固定；设置页不再有开关（见 §13 / §13.9）。

7. **内容 / 交互层（0.4.0 → 1.0.0）**：色彩模式默认提供（§13）；工作区当前会话行（§15）、原生文本选区（§16.2）、深浅切换聚光灯（§17）是 1.0.0 的稳定行为；dev 调试面板只存在于 `npm run build:dev` 的产物（§14）。

**非目标（0.x）**

- 不替换 DSH 的 Appearance 开关（light / dark / system 仍由 DSH 决定）；设置页只提供等价的快捷控制（见 §6），写入同一份全局偏好。
- 不接管终端 ANSI 16 色、brand mark、macOS 专用渐变。
- ~~不写 DSH 设置文档里的强度偏好~~ **已于 0.3.0 落地（2026-10-22）**：强度偏好改走官方 settings / `configForms` 通道写入当前 profile 的 `cordis.patch.yml`（见 §7），不再是「localStorage 唯一持久化」。**Appearance 偏好**仍归 DSH：点色卡或设置页外观控制会通过 `ctx.theme.setTheme` 写入（见 §2 / §6，已决策），本插件不接管其存储格式与 UI。
- 不做 Enchanted 的**全量**逐级标题彩色（h1–h6 各一色）作为**默认**行为：DSH 没有逐级标题颜色 token，改写组件选择器违背「只走 token」的原则。**0.4.0 的例外**：色彩模式（作用域 CSS；2026-10-24 起默认提供、无开关）在用户验收初版后从 h1–h3 扩展到 h1–h6 与完整富文本角色；默认层（token 层）标题仍是单色（见 §13 / §13.9）。

## 2. 总体架构

```
┌────────────────────────── Browser（Client 半部 client.js）──────────────────────────┐
│                                                                                     │
│  apply(ctx)                                                                         │
│   ├─ export const inject = ['theme']（configForms / slots / locale 用 ctx.inject 软等待）│
│   ├─ 首帧状态 = window.__EVERFOREST_BOOT__（Host boot 脚本发布；缓存→Host→默认）     │
│   ├─ ctx.effect(() => ctx.theme.overrideTokens(PACKAGE_ID, tokensFor(state)))        │
│   ├─ ctx.inject(['configForms'], formsCtx => formsCtx.configForms.get('everforest')) │
│   │    ├─ 订阅快照：就绪后以 Host 文档为准，与内存不同 → adopt（重建覆盖层 /          │
│   │    │   刷新设置页 / 把 Host 值写回 localStorage 缓存）；其他浏览器写入即广播      │
│   │    ├─ 迁移：本地缓存是真选择 + Host 无用户层 → 一次性 mutate 播种                │
│   │    └─ 表单就绪前的用户选择先排队（queuedWrite），绑定后补写                     │
│   ├─ ctx.effect(() => ctx.locale.register(NS, { zh, en }))（en/zh 是内置 locale id）  │
│   └─ ctx.slots.inject('settings.section', () => ctx.slots.register({ id: 'everforest', … }))│
│                                                                                     │
│  EverforestSection                                                                  │
│   ├─ 外观 3 卡片：浅色 / 深色 / 跟随系统（DSH AppearanceRow 样式）→ setPreference      │
│   ├─ 深色组 3 张卡 / 浅色组 3 张卡                                                   │
│   └─ onClick: select → 更新内存 + 写缓存 + configForms.mutate 写 Host → 替换覆盖层   │
│       → ctx.theme.setTheme(scheme)（已决策）                                         │
└─────────────────────────────────────────────────────────────────────────────────────┘
                                        │
                     DSH ThemeRuntime + ui-layout ThemePresenter
                     （body 内联变量；theme/change 广播；卸载自动还原）
                                        │
┌────────────────────── Host（index.js + src/host-config.js）─────────────────────────┐
│  export { Config }                                                                  │
│   = Schema.object({ light: union(STRENGTHS).default(…).volatile(),                  │
│                     dark:  同上 })                                                  │
│   → settings 服务投影为以 profile entry id `everforest` 为键的 configForms 表单      │
│   → 写入落当前 profile 的 cordis.patch.yml，同一 profile 的所有浏览器共享            │
│                                                                                     │
│  apply(ctx, config)                                                                 │
│   ├─ settings.configure({ auto: false })（可选）：声明本插件自己渲染设置页，         │
│   │   DSH 不再生成重复的自动表单；settings 服务缺失时静默跳过                        │
│   └─ ctx.on('webserver/index-inject', table => table.push({                          │
│        kind: 'script', placement: 'body', text: createBootScript(hostState(config))  │
│      }))                                                                             │
│       // 首帧 B：脚本执行时先读 localStorage 缓存，缺失/非法时逐字段回退到 emit 时    │
│       // 嵌入的 Host 值，再回退默认；结果写 window.__EVERFOREST_BOOT__，并给 body    │
│       // 写 boot 调色板内联变量（见 §5「首帧注入」）                                  │
└─────────────────────────────────────────────────────────────────────────────────────┘
```

> Host 半部不直接读写表单：它只声明 `Config` schema（settings 服务据此投影表单），并在每次 `webserver/index-inject` emit 时用 `hostState(config)` 把 volatile 引用读成当前值、嵌入首帧脚本作为 Host 兜底值。ui-theme 也监听同一事件并 `prepend` 自己的 boot rows（`:root{color-scheme}` + body `background-color:#fff/#151517` + `data-ds-theme-source` / `data-ds-dark-theme`），所以本插件的 row 一定排在它之后，脚本里能读到已解析的 scheme。

生命周期要点：

- **覆盖层必须由插件自己的 effect 持有**：`overrideTokens` 返回的 disposer 不会随插件 fiber 自动调用（层存在 root 级 `ThemeRuntime` 里），所以必须 `ctx.effect(() => ctx.theme.overrideTokens(...))` 或把返回的 disposer 挂进 effect；否则插件停用后会残留到页面重载。`ctx.locale.register` 同理需要 `ctx.effect`；`ctx.slots.register` / `ctx.slots.inject` 由 slot service 代挂调用者 fiber，可省略。
- 选强度不重建插件，只替换同一 source 的覆盖层（`overrideTokens` 语义：同 source 整体替换并重新置顶，旧 disposer 变为 no-op）；替换后发 `theme/change`，presenter 同步重新应用。
- 深浅色切换不需要插件做任何事：覆盖层里每个 token 同时带 `light` 与 `dark`，presenter 按当前 `active.colorScheme` 取值。**1.0.0 起有例外**：跨深浅切换由 `src/theme-spotlight.js` 包住 `ctx.theme.setTheme`，以 View Transition 圆形揭示过渡（见 §17）；**2026-10-25 追加**：`system` 跟随下 OS 翻深/翻浅也走同一揭示（包 `ThemeRuntime.publish`，见 §17.1）；同深浅内的强度切换、会改变偏好的跨窗口广播仍是瞬切。
- **强度真源是 Host 文档**（0.3.0）：Client 不直接写 `cordis.patch.yml`，只调用配置表单的写操作（选择 = 一次 `mutate` 里 set 两个字段，恢复默认 = 一次 `mutate` 里 unset 两个字段）；settings 服务负责落盘并在同一 profile 的所有浏览器间广播。表单通过**软注入** `ctx.inject(['configForms'], …)` 等待（不写进模块级 `inject`，否则旧宿主会把整个 Client 插件挂起）；Client 拿到 Host 快照后以它收敛内存与首帧缓存，本机缓存只在首帧与旧宿主降级时被读取（§7）。
- **升级 / 回滚需要重启 DSH**：Host 半部（`Config` 注册与 boot 脚本）在 Host 启动时装载，刷新页面不会重载 `index.js`；0.3.0 之后运行中改强度走 settings 通道，不需要重启。**只换 npm 包不重启时**，新 Client 会因 Host 半部仍是旧版而退回 localStorage-only（选择仍生效、只是暂不写 Host）；重启 DSH 后首次加载会把本地缓存一次性播种到 Host。`mutate` 被拒（`response.ok` 为 false / revision 冲突）时回读 Host 值、以 Host 为准并 warn 一次；代码保留 `writable` 守卫只是防御——0.2.1-rc.2 / rc.3 / rc.5 的 native settings provider 恒报告 `writable: true`，实际不可达。
- **首帧（Client 加载前）**：Host 半部的 boot row 写入 8 个 token（`bg-base`、三级 label、代码块底、`sidebar-fill`、`border-l2`、`brand-primary`），值来自同一份 `tokensFor()`；强度按 B 方案在脚本执行时解析（缓存 → Host → 默认），并把结果发布到 `window.__EVERFOREST_BOOT__` 供 Client 首帧沿用。Client ThemePresenter 首次 apply 用同名 body 内联变量覆盖，因此不会残留。若 Client 半部加载失败，boot 调色板保留到本页结束（可接受的降级）。
- 设置页点另一深浅色组的色卡会调用 `ctx.theme.setTheme(scheme)` 立即预览；**这会真实写入 DSH 的全局 Appearance 偏好**（Host 设置文档，所有已认证浏览器共享），并把「跟随系统」改成固定深浅色。页面顶部的「跟随系统 / 深色 / 浅色」控制写同一份偏好，可随时恢复 `system`（已决策，2026-10-18；外观控制为后续补充）。
- **内容层与交互层（0.4.0 / 1.0.0 / 1.2.0 / 2026-10-30 起）**：token 层之外另有**十九张常驻**样式表——色彩模式（§13）、原生文本选区（§16.2）、工作区当前会话行（§15）、设置导航选中行（§26）、工作区目录名称（§22.3）、下拉选中项（§25）、表格列宽交互（§18）、聚光灯过渡（§17）、插件更新弹窗（§24）、聊天气泡（§12）、新会话首屏鲸鱼 + 标题（§28）、工作步骤行（§29）、首页鲸鱼动画墨色（§32）、对话轮次导航（§33）、运行中会话标题（§42）、运行中会话转圈图标（§49）、问题面板多选按钮（§41）、表单勾选框（§52）、悬停卡描边（§53）；设置 UI 挂载时再加设置页样式表（§19 的导航图标自 2026-11-06 起走官方槽位，不再注入样式表），全部生效时共 20 张。全部由 `src/client-entry.js` 的独立 `ctx.effect` 注入、与 `configForms` 解耦（设置 UI 不可用时除设置页外的样式仍生效）。dev 监听面板只在 `--dev` 构建里挂 `shell.overlay`（§14）。

## 3. 数据模型

### 3.1 调色板（6 套）

完整数据表与来源见 [`reference/palette.md`](reference/palette.md)（官方 palette.md + Everforest Enchanted，均记录 commit 快照）。模型把「背景」与「前景」拆开：

```js
/** 每个变体 = 一套背景色阶（hard/medium/soft × dark/light，来自官方 palette.md） */
/** @typedef {{ bgDim,bg0,bg1,bg2,bg3,bg4,bg5,
 *  bgVisual,bgRed,bgYellow,bgGreen,bgBlue,bgPurple }} BackgroundRamp */
/** 前景 / 强调 / header 色按 scheme 共享（官方语义：强调色不随对比度变化） */
/** @typedef {{ fg, red,orange,yellow,green,aqua,blue,purple, grey0,grey1,grey2,statusline1,
 *  headerRed,headerOrange,headerYellow,headerGreen,headerAqua,headerBlue,headerPurple }} Foreground */
```

- **变体只切换背景色阶**：`dark-hard / dark-medium / dark-soft / light-hard / light-medium / light-soft`，共 6 套；前景、强调、`header-*` 色在同一 scheme 内保持不变。这样选强度只改「底」，语义色（链接、状态、品牌）始终是同一套 Everforest 色。
- **默认配对对齐 Everforest Enchanted**：深色 = `soft`、浅色 = `hard`。Enchanted 的背景值严格等于官方这两套，所以默认观感与其一致；另外四套作为可选的强度档。
- **`header-*` 自定义色**也来自 Enchanted（比 `fg-*` 更沉稳）；2026-10-24 起品牌 / 链接 / 深潜 / 危险 hover 等 UI 强调改用官方 accent（2026-11-07 起品牌 / 交互强调定为绿色；2026-11-08 第三轮起该绿精确取上游 `statusline1`：dark `#A7C080`、light `#93B259`，链接仍 `fg.blue`，见 §21 / §23），`header-*` 只保留给 onboarding 渐变 stops、shiki link 与色彩模式内部链接 / 表格列宽提示线（`headerAqua`）；浅色气泡已改用 `bg_green` → `bg5` 苔纸，不再用 `header-*`。light 的文档选中色采用 Enchanted 的 `#DED8DB` 修正——该修正上游只在 light · hard 上出现，本插件外推到 light · medium / soft（见 `reference/palette.md` §3 注）。
- 数据由 `scripts/palette.mjs` 生成 `src/palette.js`，单元测试固定期望值，避免手抄漂移。

### 3.2 用户状态

**真源 = 当前 profile 的 Host 配置**（0.3.0 起）。当前 active profile 的 `cordis.patch.yml` 里，本插件行带 `config`：

```yaml
- id: everforest            # = ENTRY_ID（src/host-config.js 与 src/durable.js），也是 configForms 的键
  name: dsh-everforest
  config:
    light: hard
    dark: soft
    # 0.4.0 发布版的 colorMode 键已不再是 schema 字段（2026-10-24 起）；旧 patch 里若残留，
    # schemastery 会忽略未知键：校验通过、值不生效、也不会被主动 unset（无需手改）。
```

```js
// Host 半部 src/host-config.js（2026-10-24 起：只有两个强度）
export const Config = Schema.object({
  light: Schema.union(STRENGTHS).default(DEFAULT_STATE.light).volatile(),
  dark:  Schema.union(STRENGTHS).default(DEFAULT_STATE.dark).volatile(),
})
```

- **`Config`** 由 DSH settings 服务扫描活跃 profile 条目后投影成表单，表单键 = entry id（`everforest`）；`.volatile()` 让 Loader 把新值写进运行中的引用而不重挂插件。非法值在校验期被拒：**冷启动 / 重挂**时 entry 不激活（无主题）；**运行中**的 volatile-only 更新失败被 Loader 捕获、保留旧值（entry 保持 ACTIVE，见 §7）。`light` / `dark` 是两个 volatile 叶子字段，写入时**一次原子提交**。旧 patch 里残留的 `colorMode` 键不属于 schema：schemastery 忽略未知键，因此校验照常通过、该值被忽略，插件也不会主动把它删掉（2026-10-24 移除开关时的兼容口径，见 §13.9）。
- **Client** 通过 `ctx.inject(['configForms'], …)` 软等待服务，再 `formsCtx.configForms.get('everforest')` 读（`status` / `value` / `base` / `user` / `revision` / `writable` + `subscribe`）与写（`mutate(ops)`）；entry id 必须与 `cordis.patch.yml` 的 `id` 一致（Client 的 `src/durable.js` 与 Host 的 `src/host-config.js` 各持一份常量，测试把两者与 patch 行一起钉住）。Client 侧纯逻辑（`hasUserLayer` / `shouldSeed` / `stateFromHost` / `statesEqual` / `stateToSetOps` / `stateToUnsetOps` / `bootHintState`）集中在 `src/durable.js`，随 `build.mjs` 打进 `client.js`（不进 `files`）。
- **首帧缓存（不是真源）**：`localStorage['dsh-everforest/v1']`，内容是 `{ version: 1, light, dark }`。**`STATE_VERSION` 保持 1**：0.3.x 缓存同形、直接沿用；0.4.x 带 `colorMode` 字段的旧缓存仍合法——多出的字段在读取时被忽略、下次写入自然丢弃，**不触发修复重写**（见 §13.9）。
- **首帧 boot payload 只有两个强度**：Host boot 行只画首帧需要的 8 个 token，色彩模式 CSS 在 Client 挂载后才有意义（首帧还没有聊天 / 会话 DOM），因此 `__EVERFOREST_BOOT__` 是 `{ version: 1, light, dark }`、`hostState()` 是 `{ light, dark }`，强度部分与 0.3.0 逐字节一致。
- **解析顺序**：首帧 = 缓存 → Host 值 → 默认；运行期 = Host 文档为权威。读取失败 / 缓存非法 / 版本不认识 → 逐字段回退，最终回退默认状态 `{ light: 'hard', dark: 'soft' }`，不抛错。

```js
/** 首帧缓存 / 旧宿主降级结构（localStorage: 'dsh-everforest/v1'） */
{
  version: 1,
  light: 'hard' | 'medium' | 'soft',   // 默认 'hard'（对齐 Enchanted 的 Light 主题）
  dark:  'hard' | 'medium' | 'soft',   // 默认 'soft'（对齐 Enchanted 的 Dark 主题）
  // 0.4.x 的 colorMode 字段已废弃：旧 payload 仍合法，读取时忽略、下次写入丢弃（不重写修复）
}
```

### 3.3 覆盖层

```js
/** Record<cssVariableName, { light: string, dark: string }> */
tokensFor(state) → {
  '--dsw-alias-bg-base': { light: lightRamp.bg0, dark: darkRamp.bg0 },
  '--dsw-alias-brand-primary': { light: lightFg.statusline1, dark: darkFg.statusline1 },
  '--dsw-static-neutral-bluish-1000': { light: lightFg.fg, dark: darkFg.fg },
  '--shiki-token-keyword': { light: lightFg.blue, dark: darkFg.blue },
  …
}
```

## 4. token 映射策略（三层）

> **2026-10-18 实现前审计修正**（证据：DSH 0.2.1-rc.2 的 `@deepseek-ai/dsh-client-ui-theme` 8 张样式表；与本机 asar 交叉）：
>
> - 统计口径：403 个 `--dsw-*` 是 **ui-theme 单包 8 张 sheet 的唯一名合计**（不是四个包）；颜色类 77 static + 107 alias + 11 specific = 195 ✔；107 alias = 101 design-platform + 2 settings-card + 4 onboarding；dark 侧 alias 重定义为 **101**（旧文档写 105 有误）；「11 个 `--shiki-token-*`」实为 **9 个 token 变量 + `--shiki-foreground` + `--shiki-background`**。
> - light 侧 112 条 alias/specific 声明（101 alias + 11 specific）：74 条直接 `var(--dsw-static-*)` + 5 条 color-mix（内含 static）可跟随；**28 条字面量 + 5 条 alias 间引用**需要显式处理。
> - **static 色阶不能「按明度顺序一一映射」**：DSH 的 blue 12 步、neutral-bluish 19 步，Everforest 同色相只有 3–5 档。实现时先写映射公式（分段线性插值 + 明度端点锚定，必要时 `color-mix`），再用对比度检查验证，不能逐条手抄。
> - **必须显式覆盖的新增项**（旧文档未提）：`border-inverted*`、`label-primary-foreground` / `brand-text`（品牌实底上的前景）、`button-primary-hover` / `-dimmed`、`markdown-inline-code`（默认引用中性 static，只改 static 会变中性；DSH 实际用作背景，映射见下文修正）、4 个带 alpha 的 static（`green-500-a08/a12`、`red-400-a12`、`red-600-a08`）、`menu-surface-fill` / `menu-group-header-fill` / `button-tool-bar-*`、遮罩族、`linear-gradient-think*`（Windows 可见）、onboarding 7 个 token、`tooltip-key-bg`。
> - **文档选中色保留 40% 透明语义**：`--dsw-alias-bg-document-selection` 给 `color-mix(in srgb, bg_visual 40%, transparent)`，不要直接给实色（否则文档预览选区会盖住底图）。**原生文本选区**不走这个 token（DSH 样式表根本没有消费它），由 `src/selection.js` 注入 `::selection`，取实色 `bg_visual` 并 `color: inherit`（见 §16.2）。
> - **shiki 必须显式**：`shiki.css` 在 `:root` 声明 light 值，且 `--shiki-background` / `--shiki-foreground` 在 `:root` 引用的是 body 级 alias（级联上属 guaranteed-invalid），不能靠 alias 继承。
> - **明确不覆盖**：字体 / 圆角 / 阴影 / `--dsw-focus-ring-color` / `--dsw-focus-ring-width` / `--dsw-menu-backdrop-filter` / `--dsw-mask-blur` / `--dsw-elevation-*`（5 条）/ `--dsw-corner-shape` / `--dsh-*`（覆盖层的 `TOKEN_COVERAGE.uncovered` 共 17 条）/ 终端 ANSI 16 色 / brand mark 与文件图标 artwork / macOS darwin 渐变。boot 首帧色已改由 Host 半部的 `index-inject` row 覆盖（见 §5「首帧注入」与 §12），不再属于不覆盖项。未覆盖的 alias 保持 DSH 原值，并在 `src/tokens.js` 顶部登记清单。

> **2026-10-18 视觉走查修正（inline code 芯片）**（证据：`dsh-web-frontend/dist/assets/index-*.css`：`.markdown :not(pre) > code { background-color: var(--dsw-alias-markdown-inline-code); border: .5px solid var(--dsw-alias-border-l1) }`；native light = `static-neutral-50`、dark = `static-neutral-800`，两侧都是**背景**中性色）：
>
> - 旧方案把该 token 映射成 `p.fg.blue`，误把 Enchanted 的前景变量 `--code-inline`（蓝色**文字**）当成了 DSH 的背景语义。实际渲染是「饱和蓝色块 + 继承的 `label-primary` 深色字」：`label-primary` 对该底的对比度 light 仅 **1.65:1**、dark **1.29:1**，既抢眼又难读（浅色主题下最明显）。
> - 修正：映射为 Everforest 的 `bg_blue` 芯片表面（`inlineCodeSurface`，取调色板里「蓝色背景」角色：light 淡薄荷、dark 灰蓝），文案仍继承 `label-primary`；并把该 token 加入 `scripts/check-contrast.mjs` 的文本承载表面硬门槛，6 档 ≥ 4.5:1。
> - 结果：light-hard 芯片 `#ECF5ED`（5.01:1）、light-soft `#E6E8DA`（4.50:1）、dark-hard `#384B55`（5.39:1）、dark-soft `#3F5764`（4.51:1）；芯片比 `bg0` 略深（light）/ 略浅（dark），只是一个安静的代码底，不再是前景强调色。**深色两档已被下方 2026-10-24 修正取代**（现行 dark-hard `#21262a`、dark-soft `#2c343a`；light 档不变）。

> **2026-10-24 视觉修正（深色 inline code 芯片）**（用户截图对比 Everforest Enchanted 的行内代码）：
>
> - dark 侧由 `bg_blue` 改为 `bg_dim`。`bg_blue` 在深色下比 `bg0` 高一档（dark·soft `#3F5865`，画布 `#333C43`），芯片读成「抬起的灰蓝色块」；Enchanted 的行内代码底色是 `bg_dim`（截图实测 `#293136`，即本调色板 dark·soft 的 `bgDim`），比画布更深、呈凹陷的代码底。
> - 修正分两步：先取 Enchanted 的行内代码底 `bg_dim`（dark·soft `#293136`），真机目检偏深（用户二次反馈「有点太深」）；最终以 `bg_dim` 为起点向 `bg0` 提亮 30%（`DARK_INLINE_CHIP_LIFT = 0.3`），dark·soft 芯片变为 `#2C343A`，比画布 `#333C43` 只略深（1.13:1），仍是凹陷的代码底，但不再和代码块同底。
> - 蓝色语义由色彩模式的行内 code 前景（`--everforest-color-inline-code`）承担；浅色档保持 `bg_blue`（淡薄荷）。`label-primary` 对芯片 6 档仍 ≥ 4.5:1、色彩模式 `inlineCode` 蓝字对芯片 ≥ 3:1，数值由 `docs/reference/contrast.md` 重新生成。

> **2026-10-24 视觉修正（深色边框可见度）**（用户反馈「深色模式下设置界面里面的各种边框线条有点不明显」；证据：`@deepseek-ai/dsh-client-ui-settings-*` 的 `client.js` 内联 CSS —— `.qgYWUG_card` / `.jrmgQW_rowCard` / `_6qcDqa_card` 都是 `border:.5px solid var(--dsw-alias-settings-card-stroke)` + `background:var(--dsw-alias-settings-card-fill)`，设置页出现最多的边框 token 依次是 `border-l2` 13 处 / `border-l3` 10 / `border-l4` 5 / `settings-card-stroke` 4）：
>
> - 两层原因：① Everforest 深色 ramp 压缩，`bg0` → `bg5` 只有约 2.0:1（浅色 1.56:1），同一 alpha 在深色下天生更弱；② DSH 深色表面比 Obsidian 浅、层次更平，卡片描边（`bg5` 60%）压在自己的 `bg2` 填充上只有 **1.29:1**，融进卡片。
> - 修正：深色边框墨色由 `bg5` 向 `grey1` 提亮 20%（`DARK_BORDER_LIFT = 0.2`），并把每档 alpha 抬高一档 —— `l1/l2/l3/l4` = **60/78/90/100%**、`border-l2-darkmode-thin` 30→45%；浅色档保持 Enchanted 的 45/60/75/90% 不动（用户只反馈深色）。
> - 效果（dark·soft）：`border-l2` 对 `bg0` 1.52 → **1.91:1**、对 `bg1` 1.40 → **1.70:1**；设置卡片描边对自己的填充 1.29 → **1.52:1**、对页面底 1.73 → **2.08:1**；`border-l4` 到 100%（Enchanted 的边框本来就接近不透明的 `bg5`）。
> - 连带：`settings-card-stroke` / `button-ghost-active-border` / `onboarding-checkbox-border` 改为复用 `l2` / `l3` / `l1` 档位，避免三套数值漂移；`tests/tokens.test.mjs` 钉住 6 档色值，并新增「卡片描边 / 填充 ≥ 1.45:1、描边 / 页面 ≥ 1.8:1」两道回归下限。

> **2026-10-18 视觉走查修正（侧栏边界）**（证据：`@deepseek-ai/dsh-client-ui-layout` 的 `AppFrame.module.css`、`dsh-client-ui-sidebar` 的 `SidebarRoot.module.css`；用户截图对比）：
>
> - DSH 用 `--dsw-specific-sidebar-fill` 画三处：侧栏列（`.sidebarCol`）、Windows 标题栏条（`[data-windows-titlebar] .frame:before`）以及内容卡背后的 frame；内容卡本身是 `--dsw-alias-bg-base`（bg0）+ 16px 左上圆角（`[data-windows-titlebar] .centerCol`）。native 两侧本就不同（light 侧栏 `#f9fafb` / 内容 `#fff`，dark `#1b1b1c` / `#151517`），所以能看出边界。
> - 旧方案把两者都映射成 `bg0`（Enchanted 平铺风格），整条边界消失 —— 用户报告「Everforest 全部用的同一个颜色，没法区分边界线了」。
> - 修正：`--dsw-specific-sidebar-fill` = `mix(bg0, bg1, 80%)` 再经 `readableSurface` 守卫（light 更深、dark 更浅，方向与 native 侧栏一致）；6 档边界对比度 1.03–1.12（native 1.045 / 1.060，观感同级）。light·soft 受正文 4.5:1 上限约束，实际取 `#eee7ce`（守卫后的最大步长）。该 token 已加入 `scripts/check-contrast.mjs` 的文本承载表面，并新增「侧栏边界 ≥ 1.02:1」硬门槛（`contrast.md` §2c/§3）。
> - 连带：该 token 同时是桌面端 Windows 原生标题栏（DWM caption）的取色来源（`preload-app.cjs` 探针），标题栏会与自绘标题栏条同色；`settings-general` 的设置导航（`sidebar-nav-item-*`）位于内容区 `bg-base` 上，不受影响。

> **2026-10-25 复核修正（token 计数与分类口径）**（证据：`src/tokens.js` 的 `AUXILIARY_TOKENS` / `TOKEN_COVERAGE`、`docs/reference/token-inventory.json` 的 `counts` 与逐 token 形态、本次 import 实测）：
>
> - **`tokensFor()` 实际输出 212 条** = 206 个颜色 token（77 static + 107 alias + 11 specific + 11 shiki）+ **6 个辅助 token**（`--dsw-gradient-onboarding-violet/blue/cyan-stops`、`--dsw-linear-gradient-think`、`--dsw-linear-think-select`、`--dsw-menu-surface-fill`）。`reference/token-inventory.md` §5 只把 206 个颜色 token 计入覆盖清单、把 202 个非颜色 token 列为保留，这 6 个辅助 token 单列。本文件把它写进「菜单 / 浮层材质」等 alias 层的地方（如 `menu-surface-fill`）按「辅助层」理解。
> - **alias / specific 118 条的 light 侧形态**（inventory 统计）：**76 var-static + 7 color-mix + 29 literal + 6 alias 间引用 = 118**。旧写的「74 var-static + 5 color-mix + 28 literal + 5 alias-ref = 112」是 `design-platform.css` 单 sheet 的拆分；差 6 条来自 `base.css`（2 alias-ref）与 `onboarding.css`（1 literal + 1 var-static + 2 color-mix），覆盖结论不变。因此第 2 层「33 个字面量 alias」修正为 **35 条必须显式给值（29 字面量 + 6 alias 间引用）**。
> - **dark 侧**：107 个 alias 中 **104 个**有 `body[data-ds-dark-theme]` 重定义（28 literal / 5 alias-ref / 65 var-static / 6 color-mix），3 个 missing（`onboarding-accent`、`settings-card-fill`、`settings-card-stroke`，按级联沿用 light 声明；插件两侧仍显式给值）。旧写「dark 侧 alias 重定义为 101」是本次复核前的数字。
> - **未覆盖清单**：`TOKEN_COVERAGE.uncovered` 共 **17 条**，除下文明列的字体 / 圆角 / 阴影 / 焦点环 / `menu-backdrop-filter` 外，还包括 `--dsw-mask-blur`、`--dsw-elevation-*`（5 条）、`--dsw-corner-shape` 与 `--dsh-*`。另有 `SELF_CHECK_TOKENS` 5 个探针（`--dsw-focus-ring-width`、`--dsw-menu-backdrop-filter`、`--dsw-shadow-lv1`、`--dsw-mask-blur`、`--dsw-elevation-stroke-color`），启动后检查一次、缺失只 warn。

> **2026-11-06 复核修正（0.2.2-rc.1 token 契约扩展）**（证据：安装包 `@deepseek-ai/dsh-client-ui-theme/lib/client.js` 重新提取，`node scripts/extract-theme-tokens.mjs --from <rc.1 client.js>` 输出）：
>
> - **颜色 token 206 → 217**：82 static（+5：`neutral-bluish-55/90/310`、`violet-400/600`）+ 114 alias（+7：`illustration-background/backing/detail/inset/shadow/surface`、`state-done-primary`）+ 10 specific（−1：`--dsw-specific-sidebar-nav-item-hover` 上游不再声明）+ 11 shiki。`tokensFor()` 共 **223 条**（217 颜色 + 6 辅助），`reference/token-inventory.*` 已重新生成（SHA-256 `12f3c67b…`）。
> - **映射**：illustration 六项按 DSH 声明值的「绝对亮度锚定」落在各 scheme 的中性 ramp 上（light：background < surface < backing/detail；dark：detail < surface < backing < background，保留插图的明暗层次；`inset` / `shadow` 按 DSH 语义 light 取 surface、dark 取 backing）；`state-done-primary` = Everforest purple（DSH 的 done 用紫色，与 success 绿区分）；violet static 只有 400/600 两档，用显式 `positions` 放在纯色相附近，而不是被索引拉伸到 tint → shade 两端。
> - **消费方**：新增 token 在已发布包里只被 `dsh-client-ui-schedule` 的 `ScheduleEmptyIllustration`（自动化任务页空态插图）与实验性 `forge` 插件引用；核心 UI 无其它引用，所以不补也不会崩，只是插图不跟随主题。
> - **删除的 token**：`--dsw-specific-sidebar-nav-item-hover` 在 0.2.2 不再声明（设置导航 hover 改用既有 `interactive-bg-hover` 等 token），插件从映射表移除；旧 inventory 中的历史值不再输出。

> **2026-11-13 复核修正（0.2.2-rc.2 token 契约 217 → 244）**（证据：安装包 `@deepseek-ai/dsh-client-ui-theme/lib/client.js` 重新提取，`node scripts/extract-theme-tokens.mjs --from <rc.2 client.js>`；与旧 inventory 逐项比对：+27 / −0 / 改值 0）：
>
> - **颜色 token 217 → 244**：82 static + 138 alias（+24）+ 13 specific（+3）+ 11 shiki。新增 27 项覆盖卡片、图表、悬停卡片、通知 / tooltip 文字、JSON 树、附件上传槽、侧栏指南 hero 与侧栏闪动 —— 对应上游 release notes「改善自定义主题对通知、卡片、计划和任务等界面颜色的覆盖」。`tokensFor()` 共 **232 条**（226 颜色 + 6 辅助，其中 9 条为显式新增：JSON 树 7 + 上传槽 1 + 下方补记的 `label-on-color` 1）；剩余 **18 条**（`INHERITED_TOKEN_NAMES`）声明值只引用已覆盖的 static / alias，按继承得到主题色。（后续改动会增减这两组计数，当前值以 `tests/tokens.test.mjs` 为准；hovercard 的 4 条与通知条 `toast-action` 的 1 条于 2026-11-25 改为显式，见 §53 / §54。）
> - **显式新增 8 条（rc.2 批次）**（2026-11-13 用户逐项选定，语法角色与 Shiki 层一致）：`json-tree-keyword` = `fg.blue`、`json-tree-number` = `fg.purple`、`json-tree-property` = `fg.aqua`、`json-tree-string` = `fg.yellow`、`json-tree-punctuation` / `-icon` = `fg.grey1`、`json-tree-hover` = `alpha(fg.grey1, 0.08)`；`--dsw-specific-file-upload-track` = `alpha(ramp.bg5, 0.45)`。
> - **继承 18 条**：卡片 / 图表 / hovercard / `toast-action` / `tooltip-label` / `trajectory-accent` / `guide-hero` / `sidebar-right-flash`。它们的声明是 `var(--dsw-static-*)`、`color-mix(static)` 或 alias 间引用，static 层改写后即为主题色（真机 light·hard 实测：`card-fill #faf7ea`、`hovercard-bg #616f75`、`sidebar-right-flash #93B259`、`guide-hero #e4e5d6`）。测试按 `INHERITED_TOKEN_NAMES` 校验「契约 = 显式 + 继承」，上游把任一项改成字面量会直接失败。（`label-on-color` 原属此类，2026-11-13 因深色图标变成土黄改为显式字面白，见下条补记；hovercard 的 `bg` 与三个 `label-*` 于 2026-11-25 改为显式，见 §53；`toast-action` 同日改为显式文字绿、`toast-bg` / `toast-label` 一并分档，见 §54。）
> - **消费方**：`dsh-client-ui-deliverables` / `-plan` / `-schedule`（card-*）、`-conversation`（chart-*、`label-on-color` 的发送 / 终止按钮）、`-workspace` / `-schedule`（hovercard-*）、`-sidebar-right`（guide-hero、sidebar-right-flash）、`-attachment`（file-upload-track、`label-on-color` 的失败删除按钮）、`-agent-preset`（border-selected）、`-trajectory`（json-tree-*、trajectory-accent）、`-theme`（tooltip-label、toast-action）。
> - **工具链**：rc.2 的 `ui-theme/lib/client.js` 不再输出 `//#region … dsh-inline-css:`，8 张样式表改为 `var <name>_css_default = ...` 模板字符串；`scripts/extract-theme-tokens.mjs` 已同时支持两种编码。新版 `app.asar` 的 header JSON 后带 NUL padding，`scripts/extract-asar-package.mjs` 已剔除后再 `JSON.parse`。
> - **删除的规则**：`MENU_SELECTED_FILL` / `MENU_SELECTED_FILL_RADIO`（`selectedFill` 子元素）在 rc.2 整包 0 处；选中项改为在 `_selected_` 行上直接画底，规则与导出删除后颜色不变（真机实测底 `#93B259`、字 `#FFFBEF`）。
>
> **2026-11-13 补充修正（发送 / 终止按钮图标）**（用户反馈「黑夜模式，怎么看到这个发送和终止的按钮里面的图标变色了，帮我还是改成白色」；截图取色实测图标是 `#D3C6AA`，即深色档的 `fg`，对按钮绿底 `#A7C080` 仅 1.18:1，几乎看不见）：
>
> - **成因**：DSH 0.2.2-rc.2 把 composer 主按钮的图标色改成 `--dsw-alias-label-on-color`（`ui-conversation` 的 `InputBar.module.css`：`.primary { color: var(--dsw-alias-label-on-color) }`，注释「the arrow stays white on the blue fill in both themes」；发送箭头与终止方块共用同一圆钮）。上游声明值是 `var(--dsw-static-neutral-bluish-00)`，本层原先按「继承」处理；但 static 层的亮度锚定把白端映射到各 scheme 的最亮墨（light = 画布 `bg0`、深色档 = `fg`），深色档因此把图标画成 `#D3C6AA`。
> - **修法**：`--dsw-alias-label-on-color` 改为显式 token，两种 scheme 都取 DSH 的字面白 `#FFFFFF`（`src/tokens.js` 的 `ON_COLOR_INK`），并从 `INHERITED_TOKEN_NAMES` 移除；它不进调色板 —— 「饱和实底上的白墨」是 DSH 的语义常量（与遮罩色同样保留字面值），不是背景 / 前景色阶的一档。契约计数随之变为显式 226 / 继承 18 / `tokensFor()` 232 条。附件上传失败按钮（`-attachment` 的 `.removeFailed`，红底）同样受益：此前深色档也是土黄字。
> - **对比度**：白字对强调绿 light 2.40 / dark 2.00（hover 1.94–2.10），低于 3:1 的图形门槛，但这是 DSH 原生配对（native 白字压品牌蓝同样约 2:1，按钮靠实底色块与留白辨识），也是用户明确要求的颜色；`reference/contrast.md` 的 G22 钉住「字面白 + 对实底 / hover ≥ 1.9」，防止图标再次退回主题色。

> **2026-12-13 复核修正（0.3.0-rc.1 token 契约 244 → 247 + 三个新界面适配）**（证据：安装包 `@deepseek-ai/dsh-client-ui-theme/lib/client.js` 重新提取，`node scripts/extract-theme-tokens.mjs --from <rc.1 client.js>`；与旧 inventory 逐项比对：**+3 / −0 / 改值 0**）：
>
> - **颜色 token 244 → 247**：82 static + 141 alias（+3）+ 13 specific + 11 shiki。新增 `--dsw-alias-appearance-selected-fill`（两侧 `var(--dsw-alias-button-ghost-active-fill)`）、`--dsw-alias-appearance-selected-border`（light `bluish-700` / dark `bluish-500`）、`--dsw-alias-bg-presentation-stage`（两侧 `var(--dsw-static-neutral-1000)`）。`reference/token-inventory.*` 用 rc.1 产物重新生成（SHA-256 `5d34c3bd…`）；契约变为**显式 234 / 继承 13**，`tokensFor()` 240 条（234 颜色 + 6 辅助）。dark 覆盖选择器仍是 `body[data-ds-dark-theme]`，8 张表没有 `@layer`，`--dsh-*` / `--ds-*` / `--shiki-*` 三族 0 增删改。
> - **消费方**：前两条只被 `dsh-client-ui-theme` 自己的 `src/client/AppearanceRow.module.css:57-60`（设置 → 通用 → 外观三色块选中态）使用；`bg-presentation-stage` 只被 `dsh-client-ui-office-frame-forwarding` 的放映播放态使用。
> - **为什么显式给值**：按继承时 `appearance-selected-fill` 与未选中 `bg-module-platform` 在 Everforest 里解析成同一个 `surface(p,2)`（选中 vs 未选中对比 **1.00**，选中态只剩描边），`bg-presentation-stage` 经 static 亮度锚定后在浅色档变成中灰 `#5c6a72`（原生纯黑）。因此：选中填充 = light `surface(p,2)` / dark `surface(p,1)`（深色档向画布退一档，与 DSH 原生「选中更深」方向一致；浅色档受 4.5:1 文本上限约束不再加深），选中描边 = `interactionAccent(p)`（与主题自己的外观色块、侧栏选中行同一套「选中 = 强调绿」语义，§21），舞台 = 语义常量 `STAGE_BACKDROP` `#1E2326`（两侧同值，保持放映背景深色）。
> - **工具链**：rc.1 的 8 张样式表改为 Client 构建产物的 `meta().stylesheets` 资源表（`{"src/styles/x.css":{"text":context=>\`…\`}}`）；`scripts/extract-theme-tokens.mjs` 增加第三种解码分支，并滤掉同一张表里的 `*.module.css` 组件样式；`EXPECTED_COUNTS` 改 247。
> - **门禁**：`--dsw-alias-appearance-selected-fill` 进 `TEXT_SURFACES`（label-primary ≥ 4.5:1，实测 5.21 / 4.94 / 4.52 / 7.11 / 6.40 / 5.75）；`reference/contrast.md` 重新生成（覆盖 240 个 token），硬门槛全绿。
> - **同轮视觉修正（0.3.0-rc.1 邻居变化）**：共享 `Checkbox` 不再靠 `accent-color` 而是 `appearance:none` + 自带 12px SVG 勾（`dsh-client-ui-primitives` 的 `Checkbox.tsx` / `Checkbox.module.css`），插件原先自绘的 `::after` 会与它叠成双勾（§12 的 2026-12-13 真机复核）；现隐藏 DSH 的 `_mark` 只保留一条勾，并在 `forced-colors` 下把控件交还系统。

> **2026-12-30 复核修正（0.4.1-alpha.1 token 契约 247 → 248）**（证据：安装包 `@deepseek-ai/dsh-client-ui-theme/lib/client.js` 重新提取，`node scripts/extract-theme-tokens.mjs --from <0.4.1-alpha.1 client.js>`；与旧 inventory 逐项比对：**+1 / −0 / 改值 0**）：
>
> - **颜色 token 247 → 248**：82 static + 142 alias（+1）+ 13 specific + 11 shiki。新增 `--dsw-alias-markdown-quote-bar`（light `var(--dsw-static-neutral-bluish-300)` / dark `var(--dsw-static-neutral-bluish-700)`）；`--dsw-alias-markdown-inline-code` 的上游声明值从 `neutral-50` / `neutral-800` 改为 `neutral-150` / `neutral-700`，本插件显式映射不受影响。`reference/token-inventory.*` 用 0.4.1-alpha.1 产物重新生成（SHA-256 `1cbfdcde…`）；契约变为**显式 235 / 继承 13**，`tokensFor()` 241 条（235 颜色 + 6 辅助）。
> - **映射**：`--dsw-alias-markdown-quote-bar` 显式取 palette `fg.green`（token 层；color-mode 的 markdown 作用域再用受守卫的 `quote` 角色覆盖 `blockquote::before`）。只继承 static 层会在 light / dark 落到很淡的中性灰（`#d4d7c6` / `#4f5b59`），丢掉主题绿引用条。
> - **DSH 0.4.1 的 Markdown 变化**：引用条从 `blockquote { border-left }` 改为 `blockquote::before { background: var(--dsw-alias-markdown-quote-bar) }`，旧 `border-left-color` 规则保留作旧宿主兼容；新增 `blockquote::before` 的 `background-color` 规则指向 `--everforest-color-quote`。链接改为 `color: inherit` + 下划线后不再读 `--dsw-alias-link`；color-mode 新增 `linkExternal` 角色（`fg.blue` 按所有 markdown 表面守卫到 ≥3:1，与 h5 同值）与 `a:not([class*="fileLink"])` 规则恢复外链主题蓝；`fileLink` 仍走 `linkInternal` aqua。
> - **全局圆角**：0.4.1 的 `corner-shape.css` 给 `*, *::before, *::after` 加 `corner-shape: superellipse(1.5)` 并用 `--dsw-corner-radius-scale` 缩放 radius token；插件自绘的胶囊 / 圆点（`999px` / `9999px` / `50%`：聊天气泡 pill、回答勾、工作区计数岛与状态点、设置页色点、dev 面板圆点 / FAB、轮次导航条）补 `corner-shape: round`，普通 radius token / 小圆角不改，继续跟随 DSH 超椭圆。
### 第 1 层：派生映射（契约 248 个颜色 token，显式覆盖 235 个）

`src/tokens.js` 用「角色 / 表达式」描述，而不是逐条写死六份颜色：

```js
export const TOKEN_MAP = {
  // 背景 / 表面
  '--dsw-alias-bg-base':               r => r.bg0,
  '--dsw-alias-bg-layer-1':            r => r.bg1,
  '--dsw-alias-bg-layer-2':            r => r.bg2,
  '--dsw-alias-bg-layer-3':            r => r.bg3,
  '--dsw-alias-bg-overlay':            r => r.bg2,
  // 侧栏 = bg0 向 bg1 混 80% + 对比度守卫：与 bg-base 拉开可辨边界（见上方修正）
  '--dsw-specific-sidebar-fill':       r => sidebarSurface(r),
  // 气泡 = 浅色苔纸（bg_green → bg5 22%，light·soft 抬起）；深色 token 保持 bg1。2026-11-10 起两个 scheme 的实际绘制都由常驻样式表画成侧栏选中绿底：深色配画布墨、浅色配派生深墨（token 仅作失效回落，见 §12）
  '--dsw-specific-bubble':             r => bubbleSurface(r),
  '--dsw-alias-markdown-code-block':   r => r.bgDim,
  // 文字 / 边框
  '--dsw-alias-label-primary':         r => r.fg,
  // 2026-11-15：三档次级文字混入 30% 的 `fg`（`mutedInk`，见 §38）
  '--dsw-alias-label-secondary':       r => mutedInk(r, r.grey1),
  '--dsw-alias-label-tertiary':        r => mutedInk(r, r.grey0),
  '--dsw-alias-border-l1':             r => border(r, 'l1'),
  '--dsw-alias-border-l3':             r => border(r, 'l3'),
  // 强调 / 状态（Enchanted 语义；品牌 / 链接 2026-10-24 起改用官方 accent，见 §16.1）
  '--dsw-alias-brand-primary':         r => r.green,
  '--dsw-alias-link':                  r => r.blue,
  '--dsw-alias-state-success-primary': r => r.green,
  '--dsw-alias-state-warn-primary':    r => r.yellow,
  '--dsw-alias-state-error-primary':   r => r.red,
  '--dsw-alias-state-business-primary':r => r.blue,
  '--dsw-alias-state-idle-primary':    r => r.grey0,
  …
}
```

DSH 概念 → Everforest 角色的基线映射（细节在实现时展开）：

| DSH | Everforest | 依据 |
|---|---|---|
| `bg-base` | `bg0` | 主背景 |
| `bg-layer-1/2/3` | `bg1` / `bg2` / `bg3` | 输入框、行 hover、菜单、嵌套层 |
| `bg-overlay` | `bg2` | 浮层 / popover |
| `specific-sidebar-fill` | `bg0` → `bg1` 的 80% 混合（对比度守卫） | 侧栏列 / Windows 标题栏条与内容卡（`bg-base` + 16px 圆角）之间需要可辨边界；平铺 `bg0` 会让边界消失（见上方 2026-10-18 修正） |
| `specific-bubble` | 浅色：`bg_green` → `bg5` 22% 的苔纸，按 `label-primary` 4.5:1 守卫（hard `#e7ead0`、medium `#e7e9cd`）；light·soft 因文本上限改为白 → 同一苔纸 40% 的淡苔纸（`#f1f2e5`）。深色：`bg1`（对比度守卫）。2026-11-10 起两个 scheme 的实际绘制都由常驻样式表改成侧栏选中绿底 + 画布墨：浅色 `#93B259` + `#FFFBEF` / `#FDF6E3` / `#F3EAD3`（2.32 / 2.22 / 2.00:1，强调层奶油墨上限），深色 `#A7C080` + `#272E33` / `#2D353B` / `#333C43`（6.88 / 6.23 / 5.62:1，AA）；token 保持不变，作为样式表失效时的可读回落 | DSH 用户消息气泡；2026-10-19 修正：旧映射 `bg1` 与 `bg0` 仅 1.02–1.06，浅色下与画布融为一体；2026-10-21：light·soft 不再用近白卡片；2026-11-08：用户从六方案 demo 选「苔纸 / 只换字色」；2026-11-10：用户要求气泡与侧栏选中行同色对（先深色后浅色），长文本曾试深墨后换回奶油白（见 §12） |
| `specific-bubble-highlight` | 浅色 / 深色均 `surface(p, 2)` | 气泡高亮态（当前 chat 未使用，保留最近层级语义） |
| `markdown-code-block` | `bg_dim` | Enchanted 代码底 |
| `markdown-inline-code` | 深色 `bg_dim` 向 `bg0` 提亮 30% / 浅色 `bg_blue`（芯片表面） | DSH 用作 inline code 的**背景**（文字继承 `label-primary`）；Enchanted `--code-inline` 是前景色，不可复用；深色 2026-10-24 先由 `bg_blue` 改为 `bg_dim`、再向 `bg0` 提亮 30%（芯片对画布 1.11–1.13:1 的凹陷，见上方修正） |
| `label-primary/secondary/tertiary` | `fg` / `grey1` / `grey0` | — |
| `border-l1..l4` | 浅色 `bg5` 的 45/60/75/90% alpha；深色 `bg5` 向 `grey1` 提亮 20% 后 60/78/90/100%（2026-10-24，见上方修正） | Enchanted 边框 = `bg5`；深色因 ramp 压缩 + DSH 表面更平而抬高 |
| `brand-primary`（主按钮、选中、交互强调） | `statusline1`（上游「Menu Selection Background / Tab Line Label Background (active)」；dark `#A7C080` = `green`，light `#93B259`；2026-10-24 起先试 `aqua`、2026-11-07 按官方参考图定为 `green`、2026-11-08 第三轮换成 statusline1，见 §16.1 / §21 / §23；`button-info-fill` / `state-business-*` / `label-primary-bluish` / `label-deep-diving` 同色；实底取原值、不再微深） | 上游拿 statusline1 绿色画菜单选中 / 当前标签 / statusline，`interactive-accent` 的替代 |
| `link` | `blue`（官方 accent；2026-10-24 起，见 §16.1） | Enchanted 外部链接 / `text-accent` 的替代；文本 / 信息角色保留蓝色（2026-11-07 起，见 §21） |
| `state-success / warn / error / idle` | `green` / `yellow` / `red` / `grey0` | Enchanted 语义 + 状态可读性（idle 随 A9 改用 `grey0`） |
| `state-business`（DSH 的 DeepSeek 品牌蓝角色：活动 / 选中 / 焦点环） | `statusline1`（2026-11-07 起为绿色，2026-11-08 第三轮精确到 statusline1，见 §21 / §23；原为 `blue`） | 上游拿品牌蓝画交互强调，本主题按交互语义归绿 |
| `bg-document-selection` | `bg_visual`（light 用三档生效值，见 §47） | Enchanted 选区修正；原生文本选区另见 §16.2 |
| `file-diff-*` / `code-diff-*` | `file-diff-*` = `bg_green` / `bg_red` 底（light 向 `bg0` 混 45%，dark 40%，再按 `label-primary` 4.5:1 守卫）；`code-diff-*` = `green` / `red` 标记色 10% alpha；`green` / `red` 作 gutter 与标记 | Everforest diff 语义（2026-10-21 可读性修正，见 §12） |
| `bg-mask-1/2/3`、`bg-mask-photo`、`bg-mask-drop`、`bg-skeleton` | 保持黑白高透明，仅按变体微调 | 遮罩语义 |
| `menu-surface-fill`、`alias-menu-group-header-fill`、`button-tool-bar-*` | `bg2` + 原不透明度 alpha | 浮层 / 工具栏材质 |
| `border-inverted` / `border-inverted2` | `bg5` alpha（浅色低透明度、深色约白 6%） | 反向边框 |
| `label-primary-foreground` / `brand-text` | `bg0`（品牌 / 主按钮实色底上的前景） | 避免青绿底配白字对比不足 |
| `label-on-color` | 字面 `#FFFFFF`（两种 scheme，2026-11-13 起） | DSH 的「饱和实底上的白墨」（发送 / 终止按钮图标、附件删除失败按钮）；继承时 static 亮度锚定把 `neutral-bluish-00` 解析成深色档 `fg` `#D3C6AA`，图标发土黄（1.18:1），见上方补充修正与 contrast G22 |
| `button-primary-hover` / `button-primary-dimmed` | `accentFill` 向亮端提亮 18%（hover）/ 降低饱和（dimmed；2026-10-24 起，2026-11-07 hover 由 `blue` 改为强调色，见 §21） | 主按钮状态，默认引用中性 static |
| `interactive-bg-active` / `-hover` / `-hover-accent` / `-hover-danger` | 上游无 hover 角色、`bg5` 未使用：`-active` / `-hover` 为 `bg4` 的 80% / 50% 半透明叠层（2026-11-08 A7）；`-hover-accent` = `statusline1` 16%、`-hover-danger` = `red` 12% | 交互反馈 |
| `linear-gradient-think`、`linear-think-select` | `bg0` → `bg1` 渐隐 | 思考过程渐隐（Windows 可见） |
| onboarding（accent + 3 渐变 stops + card/secondary/checkbox 边框） | accent = `statusline1`（2026-11-08 第三轮；此前 2026-11-07 为 `green`、2026-10-24 至 11-07 为 `aqua`）；3 个渐变 stops 仍用 `header-*`（装饰）/ `bg_*` 派生 | 首登页，7 个 token |
| `brand-primary-new-color` | `statusline1`（2026-11-08 第三轮，见 §23；此前 `green` / `aqua`） | 品牌强调（light 侧是字面量） |
| `tooltip-key-bg` | tooltip 深色底向亮端 `mix(…, 25%)`（实现修正，原写 `bg3`） | 键帽 |
| `toast-bg` / `toast-label` / `toast-action` | 浅色：`surface(p, 2)`（`#fcf8eb` / `#faf3df` / `#f0e7d0`）+ `fg` + 文字绿 `green`；深色：`bgDim` + `fg` + 同一支 `green`。tooltip 仍保持反色（见 §6.4） | DSH 浮动通知条；上游在两个 scheme 下都是深色块 + 品牌蓝动作，2026-11-25 用户要求浅色档用浅色卡、动作改绿（§54） |
| `focus-ring`（不覆盖） | 走 `state-business-primary` 派生 | 焦点环跟随状态色，不单独覆盖 |

- **static 色阶**（82）：把 DSH 的 `neutral-bluish-00…1000`、`neutral-*`、`deepseek-*`、`blue-*`、`green/red/amber-*` 各自映射到 Everforest 对应色相当量。**不能按明度顺序一一对应**（两边步数不同）：以「最暗 = bg5、最亮 = bg0」为端点做分段线性插值，中间按目标色相的明度分布取档；4 个带 alpha 的 static（`green-500-a08/a12`、`red-400-a12`、`red-600-a08`）单独给 rgba。使所有 `var(--dsw-static-*)` 引用自动跟随。
- **alias / specific**（2026-10-25 口径 118 = 107 alias + 11 specific；2026-11-06 起 124 = 114 alias + 10 specific；2026-11-13 起 **151 = 138 alias + 13 specific**）：97 条直接 static var + 8 条含 static 的 color-mix 自动跟随；**37 条字面量 + 9 条 alias 间引用 = 46 条**必须显式给值（见第 2 层；其中 13 条由 `INHERITED_TOKEN_NAMES` 走 static / alias 继承，其余 33 条显式给值，2026-11-13 新增 9 条字面量，含同日改为显式的 `label-on-color`；2026-11-25 的悬停卡 4 条与通知条 1 条（§53 / §54）也转显式）。
- 保底规则：任何没有显式映射、且不引用被覆盖 static 的 `--dsw-alias-*` 不覆盖（保持 DSH 值），避免误伤；在 `src/tokens.js` 顶部列出「未覆盖清单」，便于逐版本核对。

### 第 2 层：46 个字面量 / alias 间引用（必须显式给值）

| 分类 | 例子 | 处理 |
|---|---|---|
| 边框透明度 | `border-l1/l2/l3/l4`、`border-l2-darkmode-thin` | 用 `bg5` 的 alpha 重算（`color-mix` 或 8 位 hex），保持「边框 = bg5、hover 边框 = bg3」的 Enchanted 语义；深色档墨色向 `grey1` 提亮 20%、每档 alpha 抬高一档（2026-10-24，见上方修正） |
| 交互叠层 | `interactive-bg-active` / `-hover` | `bg5` 退出交互层：改为 `bg4` 的 80% / 50% 半透明叠层；菜单选中项另由 `ui-accents` 画 `statusline1` 实底（2026-11-08 A7，见 §25） |
| 反向边框 | `border-inverted`、`border-inverted2`（旧文档漏） | `bg5` alpha：浅色低透明度、深色约白 6% |
| 遮罩 | `bg-mask-1/2/3`、`bg-mask-photo`、`bg-mask-drop`、`bg-skeleton` | 保持黑色/白色高透明，仅按变体微调 |
| 菜单 / 浮层材质 | `menu-surface-fill`、`alias-menu-group-header-fill`、`button-tool-bar-*` | `bg2` + 45%–94% alpha，保持原不透明度语义 |
| diff | `file-diff-added/deleted-{bg,gutter,marker}`、`code-diff-*` | `file-diff-*` 用 `bg_green` / `bg_red` 作底（向 `bg0` 收 40–45% 并守卫）；`code-diff-*` 用 `green` / `red` 10% alpha 标记色，`green` / `red` 作 gutter 与标记 |
| 选区 | `bg-document-selection`（原生是 blue-500 40%） | `color-mix(in srgb, bg_visual 40%, transparent)`；light 用三档生效值的 40%（见 §47） |
| 品牌 / 主按钮 | `brand-primary-new-color`、`label-primary-foreground`、`brand-text`、`button-primary-hover` / `-dimmed` | `statusline1` + `bg0` 前景；hover 用 `accentFill` 向亮端提亮 18%（2026-11-07 起，见 §21 / §23） |
| 思考渐隐 | `linear-gradient-think`、`linear-think-select` | `bg0` → `bg1` 渐变（Windows 可见） |
| 首登页 | `onboarding-accent`、`gradient-onboarding-{violet,blue,cyan}-stops`、`onboarding-card-fill` / `secondary-fill` / `checkbox-border` | accent = `statusline1`（2026-11-08 第三轮，§23）；3 个渐变 stops 仍用 `header-*` / `bg1` / `bg2` 派生（7 个 token） |
| 其它 | `label-deep-diving*`、`label-shimmer`、`tooltip-key-bg` | 按语义取 accent / 半透明叠加 |

### 第 3 层：代码高亮（11 个）

`--shiki-token-constant / string / comment / keyword / parameter / function / string-expression / punctuation / link` 以及 `--shiki-foreground` / `--shiki-background`。映射沿用 Enchanted 的代码语义：

| shiki token | 取值 | Enchanted 对应 |
|---|---|---|
| `foreground` | `fg` | `--code-normal` |
| `background` | `bg_dim` | `--code-background` |
| `comment` | `grey1` | `--code-comment` |
| `punctuation` | `grey1` | `--code-punctuation` |
| `function` | `green` | `--code-function` |
| `keyword` | `blue` | `--code-keyword` |
| `parameter` | `orange` | `--code-operator` |
| `string` / `string-expression` | `yellow` | `--code-string` |
| `constant` | `purple` | `--code-value` |
| `link` | `header-blue`（代码链接保持 Enchanted 色，不随 UI accent 切换） | 链接色 |

两套 scheme 各一份值。**11 个全部显式覆盖**（9 个 `--shiki-token-*` + `--shiki-background` + `--shiki-foreground`）：`shiki.css` 在 `:root` 声明 light 值，且 foreground/background 在 `:root` 引用 body 级 alias（级联上 guaranteed-invalid），不能依赖 alias 继承。`--dsw-alias-markdown-inline-code`（不属 shiki 层）也必须显式：DSH 把它用作 inline code 的 `background-color`，映射为芯片表面（浅色 `bg_blue` / 深色 `bg_dim`）并受对比度守卫（见上文「视觉走查修正」），不沿用 Enchanted 的 `--code-inline` 前景蓝。

### 焦点环与派生变量

`--dsw-focus-ring-color` 走 `--dsw-alias-state-business-primary`（DSH 默认蓝），所以映射 `state-business-*` 即自动换色；**不要覆盖 `--dsw-focus-ring-color` 本身**（pointer 模态靠它置 transparent 来消隐焦点环），也不要覆盖 `--dsw-focus-ring-width`。

## 5. 应用流程（伪代码，0.3.0 持久化口径；1.0.0 的接线增量见本节末）

```js
export const inject = ['theme']   // 模块导出只写硬依赖；configForms 用 ctx.inject 软等待，slots / locale 用 ctx.get + ctx.inject 兜底

const PACKAGE_ID = 'dsh-everforest'
const ENTRY_ID = 'everforest'     // = cordis.patch.yml 的 id，也是 configForms 的键

export function apply(ctx) {
  // 0) 首帧状态：先读 Host boot 脚本发布的 B 方案结果（缓存→Host→默认）；
  //    没有 boot 行（旧宿主 / 非 index 页面）时退回 localStorage 缓存 / 默认配对。
  let state = bootHintState(window.__EVERFOREST_BOOT__) ?? readState()

  // 1) token 覆盖层 + 词典 + 跨 origin 兜底同步（同 0.2.1 的效果）
  ctx.effect(() => {
    applyLayer()
    return () => { layerDispose?.(); layerDispose = null }
  }, 'everforest: token layer')
  ctx.effect(() => locale.register(NS, { zh, en }), 'everforest: dictionaries')
  ctx.effect(() => subscribeStorageSync(onStorage), 'everforest: cross-window sync')

  // 2) Host 真源（0.3.0）：configForms 软等待。模块级 inject 只写 'theme'——
  //    旧宿主没有该服务时，写进数组会让整个 Client 插件永久挂起。
  let form = null
  let seedCompleted = false
  let queuedWrite = null
  ctx.inject(['configForms'], (formsCtx) => {
    form = formsCtx.configForms.get(ENTRY_ID)
    const off = form.subscribe(syncFromHost)
    syncFromHost()
    return () => { off?.(); form = null }
  })

  function syncFromHost() {
    const snapshot = form.getSnapshot()          // { status, value, base, user, revision, writable }
    if (snapshot.status !== 'ready') return      // idle / loading / unavailable（旧宿主）→ 保持 localStorage
    if (queuedWrite !== null) return flushQueuedWrite(snapshot)
    if (hasUserLayer(snapshot.user)) {           // Host 有用户选择 → 以它为权威
      seedCompleted = true
      return adoptHostPair(stateFromHost(snapshot.value))
    }
    if (!seedCompleted && shouldSeed(snapshot.user, readStoredState())) {
      seedCompleted = true                       // 0.2.1 迁移：真缓存 + 无 Host 用户层 → 一次性播种
      return writeToHost(stateToSetOps(state), '迁移失败时保留本地缓存', snapshot.revision)
    }
    seedCompleted = true
    adoptHostPair(stateFromHost(snapshot.value)) // 无用户层且缓存无真选择 → 采纳 Host 默认配对
  }

  function persistChoice() {
    const snapshot = form?.getSnapshot()
    if (!snapshot || snapshot.status !== 'ready') { queuedWrite = 'set'; return } // 就绪前的选择先排队
    if (snapshot.writable === false) return      // 防御：native settings provider 恒为 true
    writeToHost(stateToSetOps(state), '写入未被接受时以 Host 为准')
  }

  function persistReset() {
    const snapshot = form?.getSnapshot()
    if (!snapshot || snapshot.status !== 'ready') { queuedWrite = 'unset'; return }
    if (snapshot.writable === false || !hasUserLayer(snapshot.user)) return
    writeToHost(stateToUnsetOps(state), '写入未被接受时以 Host 为准')
  }

  // 3) 设置页
  function select(scheme, strength) {
    state = { ...state, [scheme]: strength }
    writeState(state)                            // 首帧缓存同步写（Host 慢或被拒也不丢本次选择）
    applyLayer(); notify()
    persistChoice()                              // 一次 mutate 原子写两个字段
    // 已决策：点另一深浅色卡立即预览；会持久写 DSH 全局 Appearance 偏好（system → 固定）
    if (ctx.theme.getTheme().active.colorScheme !== scheme) ctx.theme.setTheme(scheme)
  }

  function reset() {
    const next = { ...DEFAULT_STATE }
    const changed = !statesEqual(next, state)
    state = next; writeState(state)
    if (changed) applyLayer()
    notify()
    persistReset()                               // 一次 mutate 里 unset 两个字段（清 user 层）
  }

  function writeToHost(ops, message, expectedRevision) {
    Promise.resolve(form.mutate(ops, expectedRevision))
      .then((accepted) => { if (!accepted) { warnRefusedOnce(); syncFromHost() } })
      .catch((error) => console.warn(message, error))
  }
}
```

- 覆盖层在 client 半部物化时同步建立，不等待网络；Client 加载前的 loading 页 / 首帧由 Host 半部的 `index-inject` row 着色（见下「首帧注入」）。
- **首帧与运行期分界**：首帧用 `window.__EVERFOREST_BOOT__`（Host 脚本解析好的 B 方案结果），Client 挂载后不再把缓存当权威；`configForms` 快照就绪后以 Host 文档为准，内存 / 覆盖层 / 设置页 / 缓存一起收敛。正常路径下三者一致，唯一可见变化是「本浏览器缓存已过期」时首帧先画缓存、随后一次切到 Host 值（之后收敛，不反复）。
- 页面内「当前」指示从 `ctx.theme.getTheme()` + 本地 `state` 推导（`active.colorScheme` 是 system 解析后的实际深浅色；`preference === 'system'` 时不要把它当成用户选择）；`theme/change` 只用于刷新指示（字号/字体变化也会触发，监听者必须幂等），不重建覆盖层。
- `configForms` / `slots` / `locale` 缺失时只降级持久化方式或设置页，主题仍生效（`theme` 是唯一硬依赖）。**三者都用 `ctx.inject` 软等待**：`configForms` 单独一个软注入（旧宿主不提供也不能挂起插件）；`slots` / `locale` 用「`ctx.get` 立即挂载 + `ctx.inject(['slots','locale'])` 延迟等待」的混合策略，两者都不可用才跳过设置页并 console.warn。表单就绪前的用户选择进 `queuedWrite` 队列，绑定后补写一次（用户手速快于 Host 时不会静默丢失）。
- 所有注册走 `ctx.effect` / slot 的注入回调，插件停用时回到原生主题；`form` 的订阅随 effect 释放。

### 首帧注入（Host 半部，v0.2.0；0.3.0 改为 B 方案）

- **入口**：Host 半部 `apply(ctx, config)` 监听 `webserver/index-inject`，向表格追加一条 `{ kind: 'script', placement: 'body', text }`。同一张 rows 表有两个消费端：Web 由 `dsh-host-frontend-static` 在每次 index 渲染时调用 `webServer.renderIndex()` 写进 HTML；Desktop 由 `dsh-desktop-host` 在 Host ready 时 `collectIndexInjections()`，经 IPC（`DESKTOP_IPC.boot`）交给主进程、再由页面侧 boot 内核在加载插件 roster 之前应用。`webServer.tapIndex` 只是 raw HTML escape hatch，不是这条路径。
- **顺序**：ui-theme 用 `{ prepend: true }` 注册自己的 listener，所以它的 style/script rows 永远在前；本插件的 row 排在其后，脚本里能读到 `data-ds-theme-source`（已解析偏好）与 `data-ds-dark-theme`（实际 scheme）。
- **读什么**：scheme 取自 ui-theme 的 boot 属性（**不要**用裸 `prefers-color-scheme`，否则「固定浅色 + OS 深色」首帧会错；ui-theme 缺失时才退回 `matchMedia`）。强度按 **B 方案**在脚本执行时解析：先读本浏览器 `localStorage['dsh-everforest/v1']`，校验 `version` 与两个 strength，逐字段覆盖；缓存缺失 / 版本不符 / 字段非法时逐字段回退到 **emit 时嵌入的 Host 值**（`hostState(config)` 从 volatile 引用 `.get()` 读出并再校验一次），再回退默认配对。解析结果写入 `window.__EVERFOREST_BOOT__ = { version, light, dark }`，供 Client 首帧沿用。
- **为什么缓存优先**：Desktop 的 boot payload 在 Host ready 时只采集一次、之后不刷新；缓存由选择操作同步写入，永远至少与它一样新。Host 值兜底覆盖「新浏览器 / 清过缓存 / Web 每次随机端口」这些没有缓存的场景。
- **写什么**：`BOOT_TOKENS` = `--dsw-alias-bg-base`、`--dsw-alias-label-primary/secondary/tertiary`、`--dsw-alias-markdown-code-block`、`--dsw-specific-sidebar-fill`、`--dsw-alias-border-l2`、`--dsw-alias-brand-primary`（共 8 个；后两个是 boot 页 spinner 的环与进度弧，见 §12 2026-10-21 记录）。全部是 `tokensFor()` 也会输出的 token，所以 presenter 首次 apply 会用同名的 body 内联变量覆盖它们；**不要**用 `<style>` + `!important`（那会压过 presenter 的内联值，把配色冻在启动态）。
- **值从哪来**：Host 半部 import `src/tokens.js` / `src/palette.js` / `src/state.js` / `src/host-config.js`（普通 ESM；`@deepseek-ai/schemastery` 由 DSH 运行时解析），启动时用 `tokensFor()` 生成 6 个变体的值表，再拼成脚本文本；Web 每次 index 渲染重新 emit（Host 值实时），Desktop 只采集一次。`package.json#files` 必须包含这些 `src` 运行时模块（见 §8）。测试 `tests/host-boot.test.mjs` 断言脚本写入值与 Client token 层逐项相等、B 方案各分支与 `__EVERFOREST_BOOT__` 发布行为，防止两边漂移。
- **安全/健壮**：row 是纯 JSON 字符串（要过 IPC 与 HTML 文本），脚本文本里不能出现 `</script`；Host 值先按 `STRENGTHS` 枚举再校验一次，嵌入走 JSON + `<` / U+2028 / U+2029 转义；脚本包 try/catch（storage 被禁、`document.body` 不存在都不报错）。
- **残余**：Desktop 上窗口在 `loadURL` resolve 后才 `show()`，rows 由页面侧在 IPC 之后应用 → 理论上最多 1 帧原生色（2026-10-19 决策接受，需冷启动录屏实测）；loading 动效的 spinner / 边框已由 boot token 覆盖（2026-10-21，见 §12）；插件停用后 row 要等 Host 重启 / 下次 index 渲染才消失（运行中的本页会保留最后一次注入的底色）；本浏览器缓存过期时首帧可能短暂显示旧值（随后一次切到 Host 值，见 §7）。

### 1.0.0 起的接线增量（与上面伪代码的差异）

上面伪代码保留 0.3.0 的持久化主流程（Host 表单 → 覆盖层 → 设置页），仍是现行骨架；0.4.0 / 1.0.0 之后 `src/client-entry.js` 又叠了下列独立段，每段各有自己的 `ctx.effect`，与设置 UI 完全解耦：

1. **主题聚光灯**（§17）：`createThemeSpotlight()` → 卸载时 `dispose()`；注入 `data-plugin-css="dsh-everforest/theme-spotlight"` 样式表；`spotlight.trackOrigin()` 记录最后一次 `pointerdown`；包装 `ctx.theme.setTheme`（仅跨深浅走 `spotlight.run`，卸载按「原方法是否自有属性」还原）。见 `src/client-entry.js` L212–274。
2. **token 层与状态属性**：`applyLayer()` = `overrideTokens`（pair 未变时不重栈）+ `applyStateAttributes()`（写 `data-everforest-color-mode` / `-light` / `-dark` 三个属性）。
3. **常驻样式表（十九张）**：色彩模式（§13）、文本选区（§16.2）、当前会话行（§15）、设置导航选中行（§26）、工作区目录名称（§22.3）、下拉选中项（§25）、表格列宽（§18.3）、聚光灯（§17）、插件更新弹窗（§24）、聊天气泡（§12）、新会话首屏鲸鱼 + 标题（§28）、工作步骤行（§29）、首页鲸鱼动画墨色（§32）、对话轮次导航（§33）、运行中会话标题（§42）、运行中会话转圈图标（§49）、问题面板多选按钮（§41）、表单勾选框（§52）、悬停卡描边（§53），各为 `<style data-plugin="dsh-everforest" data-plugin-css="dsh-everforest/<name>">`，cleanup 里 `tag.remove()`；不依赖 slots / locale / configForms（设置页样式表另行挂载）。
4. **表单胶水**（把 §7 落到代码）：`queuedWrite`、`hasUserLayer`、`shouldSeed`、`seedHost(snapshot)`（播种时才带 `snapshot.revision`）、`adoptHostState()`、`writeToHost(ops, failureMessage)`（不带 revision）、`warnRefusedOnce()`、`writesInFlight` + `beginWrite()` / `flushQueuedWrite()`。`select()` 的跨深浅分支把 `applyLayer() + ctx.theme.setTheme(scheme)` 一起包进 `spotlight.run()`，同深浅分支只重栈（瞬切），`notify()` 在切换之后；`reset()` 先回默认状态，`persistReset()` 在 `writesInFlight > 0` 时把 unset 排到在途写入之后。
5. **其它**：`setPreference()`（外观三卡 → `ctx.theme.setTheme(preference)`，写 DSH 全局偏好，不进本插件持久化）；`theme/change → notify()`（幂等，字号/字体变化也会触发）；`storage` 事件比对两个强度后 `applyLayer() + notify()`；启动后 `setTimeout(runSelfCheck, 0)` 用 `SELF_CHECK_TOKENS` 检查 DSH 是否改名/删除 token（缺失只 warn 一次）；dev 构建额外挂 `shell.overlay` 面板（§14）。

## 6. 设置页

- **插槽**：`settings.section`（list），在 `ctx.slots.inject(...)` 回调内注册 `{ name: 'settings.section', id: 'everforest', order: 25, label: thunk, locale: NS, inject: () => ({ t, store }) }`；owner props 提供 `close`（本页不使用）。`label` thunk 每次投影重读，locale 切换不必重注册；`locale` / `inject` 面与 `dshmarket` 的注册方式一致。
- **布局**（2026-10-23 用户截图复核后精简，见 §6.1）：
  - 标题「Everforest」——标题下不再有说明段落。
  - 外观控制：`浅色` / `深色` / `跟随系统` 三张卡片，样式、顺序、图标与尺寸对齐 DSH 自带的 Appearance row（`themeCube`：`flex: 180px`、`.5px` 描边 + `--dsw-radius-xl` 圆角、`--dsw-alias-border-l4` 边框；图标用 DSH 同款 16×16 SVG path，stroke 1.3；选中卡片用 `--dsw-alias-brand-primary` 描边 + `--dsw-alias-bg-module-platform` 底色）。选中态没有额外说明文字。
  - `深色` 分组：3 张卡（Hard / Medium / Soft，默认 Soft），每张含 5 段色带（`bg0`、`bg1`、`bg2`、`fg`、`green`；第 5 段 2026-11-07 起用交互强调绿，见 §21）。
  - `浅色` 分组：同上（默认 Hard）。
  - ~~色彩模式区块（0.4.0）~~ **2026-10-24 已移除**（色彩模式改为默认提供、无开关，见 §13.9）：原区块位于两个强度分组之后、当前选择行之前，含标题 + 一行说明 + `role="switch"` 开关 + 当前 scheme 的 5 个强调色装饰片；现在整块不存在，设置页也不再渲染任何色彩模式文案。
  - 当前生效行：「深色 Soft · 浅色 Hard」+ 当前实际 scheme（`active.colorScheme`；偏好为 `system` 时注明「跟随系统」）；右侧「恢复默认」（**只恢复 Enchanted 默认配对的两个强度，不改外观偏好**，2026-10-21 用户确认保持；2026-10-24 起色彩模式已无开关，重置也不再涉及它）。该行是 `role="group"` + `aria-label` 的有名分组。
  - 页面末尾不再有 `hint.scheme` / `hint.storage` 说明列表。
- **交互**：点击卡片 → 立即应用；写入顺序是「内存 + 首帧缓存 → `configForms.mutate`（一次原子写两个字段：`light` / `dark`，落 profile patch）」，若该卡属于另一个 scheme，再调用 `ctx.theme.setTheme(scheme)` 让用户马上看到效果（**已决策**；1.0.0 起这一步包在聚光灯过渡回调里，见 §17）。写入被拒 / revision 冲突时由 settings 服务回读，Client 以 Host 值为准（设置页不弹错、不静默丢掉用户选择）；「恢复默认」先回默认状态并写缓存，再 `unset` Host 的两个字段（清掉 user 层，回到 base 默认）。外观卡片调用 `ctx.theme.setTheme(preference)`（`system` 恢复跟随 OS，`light` / `dark` 固定）；它与 DSH 自带 Appearance 写的是同一份全局偏好（所有已认证浏览器共享）。
- **i18n**：命名空间 `settings.everforest`，内置 locale id 是 **`zh` / `en`**（`{ zh: zhDict, en: enDict }`；`zh-CN` 只是 `<html lang>` 的映射，不是注册键）；键共 **18 个**：`nav.title`、`appearance.title/label/light/dark/system`、`group.dark/light`、`strength.hard/medium/soft`、`current.label/summary/active/system`、`reset`、`aria.card/group`。2026-10-23 删除 `intro`、`appearance.systemActive/fixed`、`colorMode.experimental`、`hint.scheme`、`hint.storage`（用户要求不再显示这些解释性文案）；2026-10-24 再删 `colorMode.title/desc/on/off/switch`（随色彩模式区块移除，键集 23 → 18，中英同步）。
- **样式**：全部用 `--dsw-alias-*` token；类名前缀 `.everforest-*`。**不能用 `styles.insert`**（那是模型动态 Cordis 包的闭包内建，npm 安装的 client bundle 没有）；在 factory 内创建 `<style>`，打 `data-plugin="dsh-everforest"` / `data-plugin-css` 标记，并在 `ctx.effect` 的 cleanup 里移除（照抄 ui-theme `installThemeStyles` 的写法；module 系统只会在物化期自动认领无标记 style，停用清理仍靠自己）。强度卡外观参照 DSH 设置卡片；外观三张卡片直接对齐 DSH `AppearanceRow` 的 `themeCube` 规则（`docs/design.md` §6.1 记录唯一偏差：选中描边改用主题强调色 `--dsw-alias-brand-primary`，因为 DSH 原生的 `--dsw-static-neutral-bluish-400` 在 Everforest 浅色下与未选中边框几乎同色，会看不出选中）。
- **无障碍**：`aria-pressed`、键盘可达、`:focus-visible` 用 DSH 焦点环；色卡附文本标签，不只靠颜色区分；`aria-label` 只挂在有命名 role 的元素上（当前行 `role="group"`，裸 `<div>` 的 `aria-label` 不进无障碍树）。
- **降级**：`ctx.get('slots'/'locale')` 立即不可用时用 `ctx.inject` 等待再挂载；等待也不可用时跳过页面注册（主题仍生效），并在控制台留一条带前缀的警告。
- **已知限制**：① `settings.section` 仍没有 `icon` 字段，第三方页在设置导航里显示 DSH 默认齿轮图标——2026-10-30 起本插件只给自己那一行改用 DOM 标记 + MutationObserver 画松树图标（同 `dshmarket` / `dsh-notify-me`，见 §19），其它第三方页不受影响；② DSH 不会在 Plugins 页给本插件再生成一份自动表单——Host 半部用 `settings.configure({ auto: false })` 声明设置页由本插件自己渲染，所以强度只能在本页修改（插件详情页没有可编辑的强度卡片）。

### 6.1 2026-10-23 设置页文案精简与外观控件对齐 DSH

用户对 0.4.0 设置页截图复核后提出两点：①红框中的解释性文字全部去掉；②「外观」按 DSH 默认设置页的样式显示。落地：

- **删除的文案**（中英同步删键）：标题下的 `intro` 说明；外观控制下方的 `appearance.systemActive` / `appearance.fixed` 当前状态说明；色彩模式开关下方的 `colorMode.experimental` 实验性提示；页尾 `hint.scheme` / `hint.storage` 两条说明（Host 配置 / 首帧缓存 / 重启口径改由 README 与设计文档承载）。页面只保留：标题、外观三卡、两个强度分组、色彩模式标题 + 一行功能说明 + 开关、当前生效行 + 恢复默认。
- **外观控件改 DSH 同款**：直接对齐 DSH `ui-theme` 包 `AppearanceRow.module.css` 的 `themeCube` 规则与 `AppearanceRow.js` 的顺序/图标——顺序 `浅色 / 深色 / 跟随系统`，16×16 内联 SVG（Light / Dark / Follows-system 的 path 原样复制，`stroke-width` 1.3、`currentColor`），卡片 `flex: 180px; padding: 20px 32px; gap: 4px; border: .5px solid --dsw-alias-border-l4; border-radius: --dsw-radius-xl; 14px/22px`，hover 用 `--dsw-alias-interactive-bg-hover`，选中底色 `--dsw-alias-bg-module-platform`。
- **唯一偏差**：选中描边用 `--dsw-alias-brand-primary`（Everforest 交互强调绿），不用 DSH 的 `--dsw-static-neutral-bluish-400`。理由：该 token 在本主题的映射是 `#b8c0ae`（light）/ `#83887c`（dark），light 下与未选中边框 `--dsw-alias-border-l4`（`#bec5b2`）几乎同色，选中态不可辨；用主题强调色同时与插件自己的强度卡 / 色彩模式开关选中态保持一致。
- **验证**：`tests/settings-page.test.mjs` 覆盖新顺序、图标 path 数、`aria-pressed`、被删文案不再渲染；`.tmp/settings-preview/` 用真实 `SETTINGS_STYLES` + `tokensFor()` 渲染 dark-soft / light-hard 两档截图目检（选中态在浅色档可见）。
- **未改**：README（用户要求保持原文案）、色彩模式的行为与持久化路径、Host `Config` 字段。

> 注：本节记录的「色彩模式标题 + 说明 + 开关」区块已在 2026-10-24 随「默认提供、无开关」一起移除（见 §13.9）；本节其余内容（文案精简、外观控件样式、选中描边偏差）仍是现状。

### 6.2 2026-10-24 边框宽度统一

用户截图反馈「everforest 里面的 border 宽度没有统一」。窗口截图逐像素实测：选中强度卡的描边是 **2px** —— 1px `border` 之外又叠了一层 `box-shadow: inset 0 0 0 1px var(--dsw-alias-brand-primary)`；未选中卡片、外观三卡、色卡条、开关、恢复按钮都是 1px（`.5px` 在 DPR 1 上像素对齐成 1px 实色，与 1px 同宽）。**当时的色彩模式开关行同日随后随设置页区块移除（§13.9）**，其余控件的边框规则不变。

- 修正：`.everforest-page` 定义唯一宽度变量 `--everforest-border-width: .5px`，页面内 6 处 solid `border`（外观卡 / 强度卡 / 色带条 / 恢复按钮 + 当前行上下两条）全部引用它，另 1 处 `border: 0` 属 sr-only（与 DSH 自带的 `.5px solid` 设置卡片 / 输入框 / 描边按钮一致）；选中态只改 `border-color`，删除 inset box-shadow。
- 回归：`tests/settings-page.test.mjs` 新增断言——所有 solid 边框必须引用该变量、页面只声明一次宽度、禁止 `box-shadow`。
- 未改：颜色层级（外观卡 `border-l4`、强度卡 `settings-card-stroke` / `l2`、hover `l3`、选中 `brand-primary`）、圆角与焦点环。

## 7. 持久化（0.3.0 起：Host 侧持久化；2026-10-24 起只有两个强度）

强度选择的真源是**当前 profile 的 Host 配置**；`localStorage` 降级为「首帧缓存 + 旧宿主兜底」。Appearance（light / dark / system）仍归 DSH 自己的全局偏好，不在本节范围。色彩模式自 2026-10-24 起是默认功能、没有开关，不参与任何持久化（见 §13.9）。

| 项 | 方案 |
|---|---|
| 真源 | 当前 active profile 的 `~/.dsh/profiles/<profile>/cordis.patch.yml` 中本插件行的 `config`（`light` / `dark`）；由 DSH settings 服务写入并在同一 profile 的所有已认证浏览器间广播。0.3.x 的 patch 只有这两个字段；0.4.0 / 0.4.x 写入过的 `colorMode` 键会被当前版本的 schema 忽略（未知键不报错、值不生效），插件既不会读它也不会主动 unset，**无需手改 patch**。 |
| 声明 | Host 半部 `src/host-config.js` 导出 `Config = Schema.object({ light, dark })`：两个强度是 `union(STRENGTHS).default(...).volatile()`（两个叶子字段各自挂 `.volatile()`，不可嵌在已 volatile 的对象里）；settings 服务只把挂 `.volatile()` 的活跃 profile 条目投影成表单。入口 id 常量在两处各持一份——Host 的 `src/host-config.js` 与 Client 的 `src/durable.js`（bundle 不能 import Host 模块）——都必须等于 patch 行的 `id`（configForms 按 entry id 寻址；改名会静默退化为 localStorage-only，测试把三者钉住）。 |
| Client 读 | `ctx.inject(['configForms'], …)` 软等待服务（服务缺失 = 旧宿主，永不挂起插件），再 `formsCtx.configForms.get('everforest')` → `{ status, value, base, user, revision, writable }` + `subscribe(listener)`；就绪（`status: 'ready'`）后以 Host 值为权威：与内存不同则 adopt（重建覆盖层 / 刷新设置页 / 把 Host 值写回 localStorage 缓存）。`unavailable`（旧宿主 / 条目未被 serve）时保持 localStorage 行为；快照变化（其他浏览器写入的广播）走同一 adopt 路径。 |
| Client 写 | 选择色卡：一次 `mutate([{ op: 'set', path: ['light'], value }, { op: 'set', path: ['dark'], value }])` 原子写两个字段（用户写不带 `expectedRevision`，以 settings 服务的最新 revision 为准）；恢复默认：一次 `mutate` 里 `unset` 两个字段，若上一次写还在途（镜像快照尚未 fold、`user` 仍为 `{}`），用 `writesInFlight` 判断后把 `unset` 排在表单控制器的串行写队列之后，避免被后到的 `set` 覆盖。表单就绪前的选择排队（`queuedWrite`）后补写；`mutate` 被拒（`response.ok` 为 false / revision 冲突）时服务回读，Client adopt 远端值并 warn 一次（不把未被接受的值留在本地）。`writable: false` 的守卫只是防御——0.2.1-rc.2 / rc.3 / rc.5 的 native settings provider 恒为 `true`，实际不可达。 |
| 首帧 | B 方案（§5「首帧注入」）：boot 脚本读 `localStorage['dsh-everforest/v1']` 缓存，缺失 / 版本不符 / 字段非法时逐字段回退 emit 时嵌入的 Host 值，再回退默认；解析结果发布到 `window.__EVERFOREST_BOOT__`，Client 首帧直接沿用。Web 每次 index 渲染重算，Desktop 在 Host ready 时采集一次。**boot payload 只有两个强度**：首帧没有聊天 / 会话 DOM，色彩模式 CSS 在 Client 挂载后才生效；payload 与 0.3.0 逐字节一致（见 §13）。已知取舍：本浏览器缓存过期（另一浏览器改过而它没收到广播）时首次打开先画缓存旧值、随后一次 adopt Host 值，之后收敛。 |
| 缓存 | `localStorage` 保留为「首帧缓存 + 旧宿主兜底」，key 不变（`dsh-everforest/v1`），payload 为 `{ version: 1, light, dark }`（**`STATE_VERSION` 保持 1**：0.3.x 缓存同形、直接沿用；0.4.x 带 `colorMode` 的旧缓存仍合法，多出的字段读取时忽略、下次写入自然丢弃，**不触发修复重写**）。每次选择 / adopt 后同步写（adopt 即使值相同也写，保证新浏览器下一次 reload 有首帧缓存）。同一 origin 的 `storage` 事件同步保留（Host 广播覆盖不到时的兜底），比较只含两个强度。 |
| 迁移 | 0.2.1 → 0.3.0 / 0.3.0 → 0.4.x：启动时若（a）Host 文档**无用户层**（`user` 非空才算有；空对象 `{}` 也是无）且（b）`readStoredState()` 读到的是**真实选择**（存在，且非默认状态——即两个强度不全是默认配对）→ 把缓存值一次性播种到 Host（一次 `mutate` set 两个字段，带观察到的 `revision` 作栅栏）。播种后本地保留该值；Host 已有用户层时以 Host 为准，不覆盖。旧 patch 里只残留 `colorMode` 的 user 层同样算「有用户层」（不播种），此时两个强度取 schema 默认值，与宿主解析结果一致。 |
| 迁移 / 重置取舍 | **已知取舍**：浏览器 A「恢复默认」清掉 Host override 后，若另一个从未升级/打开的浏览器 B 仍持有旧的缓存，B 下次加载会把这个旧值当作待迁移值**重新播种回 Host 一次**；之后 B 的缓存与 Host 收敛，不会反复。0.3.0 接受该取舍（一次性迁移只以「Host 无用户层」为条件，无法区分「从未选择」与「刚被重置」）。 |
| 旧宿主降级 | 没有 settings 服务 / schemastery 无 `volatile()`（< 3.18.3）/ `configForms` 软注入永不送达 / 表单 `status: 'unavailable'` → 无表单，Client 继续用 localStorage（只含两个强度），主题、色彩模式与设置页不受影响，也不会因为等待服务而挂起插件。**只换 npm 包不重启 DSH** 即属于这一类：选择仍生效、只是暂不写 Host；重启后首启会播种。 |
| 写入被拒 | home patch / `--patch` 覆盖等场景以 `mutate` 的 `response.ok === false` 表现：settings 服务回读后返回 `false` → Client adopt 远端值并 warn 一次，设置页不弹错（未被接受的值不会留在本地）。代码里的 `writable: false` 守卫只是防御；native settings provider 恒为 `true`，不要把 writable 当成可达主路径。 |
| 范围 | 按 profile 隔离：同一 profile 的所有浏览器 / 窗口共享；不同 profile 各存各的。 |
| 非法值 | 手改 patch 的 `config.light` / `dark` 为枚举外值：**冷启动 / 重挂**时 `Config` 校验失败 → entry 不激活（无主题），改回合法值或删除 `config` 后重启恢复；**运行中**的 volatile-only 变更由 Loader 的 `_commitVolatile` 捕获解析错误 → Host 记 warning、保留旧引用、entry 保持 **ACTIVE**（主题不丢），改回合法值即可热恢复，不必重启。残留的 `colorMode` 键不是 schema 字段、不参与校验（`true` / `false` 都不会导致校验失败）。 |
| 升级 / 回滚 | Host 半部（Config 注册、boot 脚本）在 Host 启动时装载，改动需**重启 DSH**（刷新页面不会重载 `index.js`）；0.3.0 之后运行中改强度走 settings 通道，不需要重启。只换包不重启 DSH → 新 Client 退回 localStorage-only（旧宿主降级），重启后首启补播种。0.4.0 → 0.3.0 回滚（**历史口径，针对 0.4.0 发布版**）：0.3.0 的 `Config` 不认识 `colorMode` 字段，若 profile patch 里已写入该字段，回滚前应先删除再重启；0.2.1 没有 `Config` 导出，不受影响。**2026-10-24 起的版本**不再声明 `colorMode`：旧 patch 里残留的键被当前 schema 忽略、无需手动清理，插件也不会写它或删它。 |

> 为什么这样取舍：`localStorage` 是同步的、per-origin 的（Web 端口每次随机、换浏览器就丢）；DSH 的 settings 文档本来就是跨浏览器共享的 profile 级真源，但它异步、可被 home patch 覆盖、且换 Host 半部要重启。组合成「Host 真源 + 本地首帧缓存 + 失败降级」后，正常路径得到跨浏览器一致与重启保持，首帧又不等待网络；代价是首帧与 Host 可能短暂不一致（缓存过期的那一次，见 §5「残余」）。

## 8. 清单与构建

```jsonc
// package.json（1.5.0 发布后更新；本快照随版本维护，发版时核对）
{
  "name": "dsh-everforest",
  "version": "1.5.0",
  "description": "Everforest color themes (Dark/Light × Hard/Medium/Soft) for DeepSeek Harness Web/Desktop.",
  "type": "module",
  "main": "index.js",
  "icon": "icon.svg",
  "license": "MIT",
  "author": "FormalistBlue",
  "publishConfig": { "access": "public" },
  "repository": { "type": "git", "url": "git+https://github.com/FormalistBlue/dsh-everforest.git" },
  "homepage": "https://github.com/FormalistBlue/dsh-everforest#readme",
  "bugs": { "url": "https://github.com/FormalistBlue/dsh-everforest/issues" },
  "keywords": ["deepseek", "harness", "dsh", "dsh-plugin", "plugin", "theme", "everforest", "dark-theme", "light-theme"],
  "engines": { "node": ">=20", "dsh": ">=0.2.1-rc.2" },
  "exports": {
    ".": "./index.js",
    "./client": "./client.js",
    "./locale/*.json": "./locale/*.json",
    "./icon": "./icon.svg",
    "./package.json": "./package.json"
  },
  "files": [
    "index.js", "client.js",
    "src/palette.js", "src/color.js", "src/tokens.js", "src/state.js", "src/host-config.js",
    "cordis.patch.yml", "locale/*.json", "icon.svg", "README.md", "LICENSE", "THIRD_PARTY_NOTICES.md"
  ],
  "dsh": {
    "manifestVersion": 1,
    "bundle": { "patch": "./cordis.patch.yml" },
    "client": {
      "platform": "web",
      "inject": ["@deepseek-ai/dsh-client-ui-theme", "@deepseek-ai/dsh-client-locale", "@deepseek-ai/dsh-client-ui-settings"]
    }
  },
  "scripts": {
    "generate": "node scripts/palette.mjs",
    "build": "node scripts/build.mjs",
    "build:dev": "node scripts/build.mjs --dev",
    "test": "node --test",
    "check": "node scripts/palette.mjs --check && node scripts/build.mjs --check && node scripts/check-contrast.mjs --check",
    "prepack": "node scripts/build.mjs -C"
  },
  "devDependencies": {
    "@deepseek-ai/schemastery": "^3.18.5"
  }
}
```

```yaml
# cordis.patch.yml
- insert:
    - id: everforest        # = ENTRY_ID（host-config.js / durable.js），也是 Client configForms 的键
      name: dsh-everforest
```

- **运行时零依赖、无 peerDependencies**：Host 半部 `import '@deepseek-ai/schemastery'` 由 DSH 进程从自身安装解析（写进 `dependencies` 会装出第二份实例）；仓库只声明一个 devDependency 供测试 / CI 从 `node_modules` import，测试前执行 `npm install --no-package-lock --ignore-scripts --no-audit --no-fund`。`dsh.client.inject` 只影响**浏览器 bundle 的到达顺序**，不是服务注入——真正的服务门是模块导出 `export const inject = ['theme']`。`<pkg>/client` 与裸包名归一化到同一模块。
- **Host 半部不打包**：`index.js` 直接从包目录 import `src/palette.js` / `src/color.js` / `src/tokens.js` / `src/state.js` / `src/host-config.js`（普通 ESM；唯一的 bare import 由 DSH 运行时解析），所以这五个文件必须进 `files`；`scripts/build.mjs` 只产出 `client.js`。`tests/integration.test.mjs` 会遍历 Host 半部的相对 import，核对 `files` 覆盖它们。Client 侧模块（`src/durable.js`、`src/color-mode.js`、`src/locale.js`、`src/settings-page.js`、`src/client-entry.js`，以及 1.0.0 起的 `src/selection.js`、`src/active-session.js`、`src/theme-spotlight.js`、1.2.0 的 `src/table-resize.js` / `src/table-scrollbar.js`、1.3.0 的 `src/colwidth-store.js` 与 2026-11-08 的 `src/chat-bubble.js` / `src/workspace-labels.js` / `src/ui-accents.js` / `src/plugin-update.js`）被 `client.js` 打包，不需要进 `files`；`src/dev-panel.js` 只在 `--dev` 构建里打包。
- **entry id 是双半部契约**：`cordis.patch.yml` 的 `id: everforest` 必须等于 Host（`src/host-config.js`）与 Client（`src/durable.js`）各自持有的 `ENTRY_ID`——settings 服务按 entry id 投影表单，Client 也按它 `get`；测试把三者钉在一起。Host 半部还调用 `settings.configure({ auto: false })`（可选接线）声明设置页由 Client 渲染，避免 DSH 再生成一份重复表单。
- `dsh.client.immediately`：本版本只用于 **prefetch** bundle（前端 `manifest.plugins.filter(p => p.immediately)` 预取），不改变 apply 时机，减不了首帧；`platform: 'web'` 是必需字段，package 必须导出 `./client`。
- `scripts/build.mjs`：零依赖 Node，把 `src/*.js` 合成 `client.js` 并包成
  `window.__ModuleLoader__.load({ id: 'dsh-everforest', factory(require) { … } })`（id 必须等于包名）；产物提交入库，安装/运行不执行构建脚本（`prepack` 只在发布前**校验**产物是否最新，即 `build.mjs -C`，不会重新生成；改动 `src/` 后必须本地 `npm run build` 并提交 `client.js`）。另有只供本地调试的 `--dev`（`npm run build:dev`）：额外打包 `src/dev-panel.js`、保留 `// @dev-only:` 标记段内容，并在产物首行标注 `DEVELOPMENT BUILD`；`--check` / CI / `prepack` 仍只认生产组合，遇到开发产物会报错要求先 `npm run build`（见 §14）。
- **客户端入口文件名是 `src/client-entry.js`，不要改回 `src/index.js`**：npm 11 的 packlist 在根 `main` 为 `index.js` 且 `files` 含嵌套文件时，会把嵌套的 `src/index.js` 误打进 tarball（2026-10-19 实测；改名后 `npm pack` 只含白名单）。
- `tests/host-boot.test.mjs` 用 `node:vm` 执行 boot 脚本文本，断言它与 Client token 层同值、scheme 解析与回退分支、B 方案（缓存优先 / Host 兜底 / 非法值回退）与 `window.__EVERFOREST_BOOT__` 发布正确；`tests/durable.test.mjs` 覆盖 Client 持久化胶水的纯函数（用户层判定、播种条件、set / unset 操作、归一化、boot hint），`tests/integration.test.mjs` 用假 configForms 覆盖生命周期。不依赖真机即可守住首帧与迁移不漂移。
- 调色板提取脚本（开发期可重复）：按 [`reference/palette.md`](reference/palette.md) 的表格生成 `src/palette.js`（6 套背景色阶 + 两套前景/强调/header 色；light `bg_visual` 使用注记的三档生效值 `#DED8DB` / `#D9D4D6` / `#CFC9CC`，见 §47）。
- **仓库根另有非 npm 产物**：`screenshots.json`（市场预览清单，2026-11-15 起为 4 张真机截图：默认深色 Soft / 浅色 Hard 的聊天排版 `everforest-dark-soft.png` / `everforest-light-hard.png` 与表格问答 `everforest-dark-soft-conversation.png` / `everforest-light-hard-conversation.png`，1515×1114 未裁剪；路径相对该文件、不能跳出插件目录，见 [`releasing.md`](releasing.md) §8.6）与 `icon.svg`（自包含 SVG；2026-11-08 起为透明底的绿色鲸鱼，填充 `#93B259`，仅单个鲸鱼图形、无山脊 / 松树，约 2.0 KB）。`screenshots.json` 与 `.github/assets/` 不进 `files`；`icon.svg` 在 `files` 与 `exports["./icon"]` 里。

## 9. 验证计划

| 步骤 | 通过标准 |
|---|---|
| 安装 | `plugin_manager.install_bundle` 返回 `application: applied`；Plugin Manager 显示标题/描述/图标 |
| 覆盖生效 | Client `Theme.listTokens` 出现本插件注册的覆盖 token 名（内置 14 个推荐 token + 动态注册/覆盖 token 都会列出）；`document.body.style.getPropertyValue('--dsw-alias-bg-base')` 等于当前调色板；**不要用首帧阶段 body 的字面背景色校验**（首帧由 Host boot row 写内联 token，Client 生效后 presenter 覆盖同名变量） |
| 设置页 | `Slots.listSubTree` 根 `settings.section` 出现 `id: everforest, order: 25`；页面可见、切换即时生效、中英文案随 locale 切换；Plugins 页**不应**出现重复的自动强度表单（`settings.configure({ auto: false })`） |
| 持久化 | 选择 Hard → patch 的 `everforest` 行出现 `config.light: hard`；**换一个浏览器 / 清掉 localStorage 打开同一 profile** → 仍是 Hard；**重启 DSH（或重启 Host）** → 仍是 Hard；「恢复默认」后 `config` 字段被清掉、回到深色 Soft / 浅色 Hard。localStorage 清空不再影响强度（只影响首帧缓存） |
| 迁移 | 从 0.2.1 升级：旧 localStorage 留非默认强度、Host 无用户层 → 首次启动后 Host 出现该值（一次播种），之后清 localStorage 仍在；Host 已有用户层时以 Host 为准、不会被本地缓存覆盖 |
| Host 写入失败 | home patch / `--patch` 覆盖等场景 → `mutate` 返回 `false`（`response.ok=false`），Client 以回读的 Host 值为准并 warn 一次，设置页不弹错、主题正常；旧宿主 / 无表单时退回 localStorage（按 origin） |
| 非法配置 | 分两种情况验证：①**运行中**把 patch 的 `config.light` 改成 `nope` → Host 记 warning、entry 保持 ACTIVE、旧配色不丢，改回合法值热恢复（不必重启）；②**冷启动**时 patch 已是非法值 → entry 不激活（无主题、启动诊断可见），改回合法值 / 删除 `config` 后重启恢复 |
| 深浅色 | 用 DSH 自带 Appearance、设置页外观控制或插件色卡切到 light/dark/system，主题自动使用对应调色板；**跨深浅切换走聚光灯**：新主题从最后一次 `pointerdown` 位置以 `circle()` 扩张揭示 400ms（无指针记录时从视口中心），旧主题快照留底层，浅→深结束不闪白；同深浅内的强度切换与跨窗口广播为瞬切；`system` 跟随下 OS 翻深/翻浅同样走揭示（无点击位置，从视口中心扩张）；`prefers-reduced-motion: reduce` / 无 View Transitions 一律瞬切（§17）；`system` 下改 OS 深浅色应实时跟随（聊天区、设置页「当前」行、Windows 标题栏都要变）；点另一 scheme 色卡后 Appearance 偏好被改写（设计如此），可用设置页「跟随系统」恢复；点同侧色卡不得改偏好 |
| 代码高亮 | 三处代码块（聊天气泡 fenced code / 工具输出 / 右侧文件预览）的 token 色与块底正确；diff 的 add/del 底色与 marker 来自 `--dsw-alias-file-diff-*` / `code-diff-*`（diff 没有语法高亮，**不要**按 shiki 验收） |
| 聊天气泡 | 两个 scheme 都绘制成交互强调绿底 + 画布墨（与选中会话行 / 选中导航项 / 发送键同色对）：浅色 `#93B259` + 画布奶油墨 `#FFFBEF` / `#FDF6E3` / `#F3EAD3`（2.32 / 2.22 / 2.00:1，已记录的强调层上限）、深色 `#A7C080` + `#272E33` / `#2D353B` / `#333C43`（6.88 / 6.23 / 5.62:1，AA）；token 保留苔纸 / `bg1` 作为样式表失效时的可读回落（`src/chat-bubble.js` 常驻样式表；2026-10-19 / 2026-10-21 / 2026-11-08 / 2026-11-10，见 §12；2026-11-15 曾短暂改用深松墨，当日按要求撤回，见 §45） |
| 对话轮次导航（§33） | 对话右侧竖排目录：未选中为中性细条（`border-l4`）、当前轮为文字绿胶囊（22×3px）、悬停提亮到 `statusline1`、运行中 1.7s 呼吸；键盘聚焦保留 DSH 焦点环且横条满长；`prefers-reduced-motion` 下无过渡与呼吸；容器窄于 900px 时 DSH 自行隐藏（`src/turn-rail.js` 常驻样式表，2026-11-15） |
| 聊天表格（1.2.0，§18） | 6 档下中性 `border-l3` 外框 + `border-l2` 列线可见（浅色档贴对比度门槛，属已接受）；首 / 末列 16px 内边距、末行无叠加下边框；表头色带 / 斑马纹 / 行 hover 不变。表头右缘 6px 命中：fill 表（<4 列）拖动相邻两列重分配、总宽不变、无幽灵滚动条；宽表（≥4 列）拖哪列只改哪列、表格总宽跟随列宽之和、**最后一列右边框也是拖动柄**、放不下时底部常驻 5px 横向滚动条（10px 条位、hover 时带 160ms 过渡长成 10px 便于按住，2026-10-29）且右缘不越过正文列；双击边缘复位、拖动中 Esc 取消、单列最小 64px；锁定宽表窗口变窄保持列宽只滚动。§18.4 的 106 项全场景矩阵与真机 fill / wide 复测为自动化证据 |
| 停用 | 关闭插件 → 回到 DSH 原生配色，`body` 内联 `--dsw-*` 消失（验证 disposer 挂在 effect 上的清理）；重启 Host 后 boot row 消失；patch 里的 `config` 保留，重新启用后继续生效 |
| 首帧 | Web：首屏 / loading 页即为 Everforest（DevTools 首帧截图，无 `#fff` / `#151517` 帧，spinner 环与进度弧同色系）；强度分别验证「有缓存」「无缓存但 Host 有值」「两者都缺」三条路径与 `window.__EVERFOREST_BOOT__` 的值；Desktop：完全退出应用后冷启动录屏，原生色 ≤ 1 帧（2026-10-19 接受）；loading 动效的 spinner / 边框随 boot token 一起着色（2026-10-21） |
| 视觉走查 | 聊天区 / 代码块 / diff / 菜单 / 设置 / 侧栏 / composer / hover / 选中态 / 状态色；侧栏与内容卡边界（`sidebar-fill` ≠ `bg-base`，Windows 标题栏条同色）；深色边框可见度（设置卡片 / 行 / 输入框的 `.5px` 描边对自己的填充 ≥ 1.45:1、对页面底 ≥ 1.8:1，2026-10-24）；1.0.0 新增层：选中会话行 vs hover vs 待确认黄底 / 已完成蓝底三色可辨（§15 / §22）、文本选区六档底色（§16.2）、跨深浅聚光灯无闪色（§17）；记录已知缺口 |
| 色彩模式（0.4.0 引入；2026-10-24 起默认提供、无设置开关） | 设置页**没有**色彩模式区块（无标题 / 说明 / 开关 / 色片）；默认即生效：聊天 h1–h6 六色标题、strong + em 紫、行内 code 蓝、内部文件链接 aqua、删除线 / 已完成任务淡化、引用块淡底、列表 marker / 引用条 / 分隔线、表头色带 / 斑马纹 / 行 hover、checkbox，以及会话列表「待确认 / 已完成未查看」行底色与状态点变色（行底取 palette1 自带的状态背景色，见 §13.8 / §13.8.1；hover 再深一档）；`<html>` 上恒有 `data-everforest-color-mode="on"`（作用域锚点，不再表示开关状态）与两个强度属性，切换强度 / 深浅色时按 6 个变体块 × 25 个变量自动切换；色彩模式本身不改 token 层（与同版本 token 层一致；0.4.0 当时与 0.3.0 逐字节一致，后续强调色评审已更新 token 值）；选中行不覆盖选中态、hover 有加深；浅色档特别是 light·soft 的表格色带 / 「待确认」行底会被压成极淡甚至不可辨（见 §13.3），属已接受的「淡彩」取舍（「已完成」行 2026-11-15 起在 light·soft 改用 `fg.blue` 淡染，见 §34）；DSH 升级后若选择器失效，模式静默退回单色且控制台无报错 |
| 聚光灯（1.0.0，§17；2026-10-25 追加跟随系统 OS 翻转） | 跨深浅切换：新主题从点击点圆形扩张 400ms，无灰峰（颜色插值中途仅 1.01:1）、浅→深结束无闪白；DSH Appearance 行 / 插件色卡 / 设置页外观控件三个入口都走揭示；`system` 偏好下 OS 翻转也走揭示（从视口中心扩张、不建立第二段过渡）；跨窗口广播、同深浅强度切换、reduced-motion、无 View Transitions 均瞬切；插件卸载后 `ctx.theme.setTheme` 与 `publish` 都恢复原方法；常驻样式表共 9 张（含 `dsh-everforest/theme-spotlight`），`<html>` 上无 `data-everforest-transition` |
| 当前会话行（1.0.0，§15 / §22 / §23） | 选中会话行（`[role="treeitem"][data-row-key^="session:"][aria-selected="true"]`）恒为交互强调色 `statusline1` 实色底 + 方案画布 `bg0` 文字（2026-11-08 第三轮起：dark `#A7C080` / light `#93B259`；原为 `bg_blue` 蓝底 → 2026-11-07 绿色强调底 → 同日第二轮 `fg.green`），行内 tertiary 灰（状态槽 / 时间 / pin / 操作按钮 / spinner）**显式**写成墨色（时间嵌在 `rowResting` 内且父级自带 `label-tertiary`，`inherit` 会被截断），状态点保留语义色；与「待确认」黄底 /「已完成」蓝底并排可一眼区分；6 档实测见 §15 表格（深色 5.62–6.88:1；浅色 2.00–2.32:1，已记录的强调层上限，见 §2g）；hover 其他行不再与选中态混淆；卸载后样式表移除；**无行首竖条**（2026-11-08 移除） |
| 工作区目录名称（§22.3 / §25） | 侧栏工作区（项目）行的标题（`[role="treeitem"][data-row-key^="workspace:"] [class*="projectText"]`）为**文字绿 `green` 600 字重**（dark `#A7C080` / light `#8DA101`，原值不做守卫；上游把 `green` 当前景文字色、`statusline1` 当背景色，两者在浅色档差一档）；2026-11-08 用户两次要求绿色，A7 曾短暂撤回 `label-primary`，同日复核后恢复；**2026-11-13 用户要求名称加粗，并让「有当前打开会话」的工作区文件夹图标（`[class*="folderActive"]`）也变成同一文字绿**——浅色档图标由 DSH 的 business 强调绿 `#93B259` 改为 `#8DA101`，深色档两者同值无变化；静止行深色 5.00–6.17:1（AA）、A7 的 50% `bg4` hover 叠加底 4.01–4.98:1，浅色 2.35–2.68 / 2.13–2.47:1（见 `contrast.md` §2h）；卸载后样式表移除 |
| 下拉选中项（§25 / §27） | 下拉列表选中项（`menuitem` / `menuitemradio`）以 `statusline1`（浅色 `#93B259`）实底 + 画布 `bg0` 文字与勾勾，选中项内的前导图标与次要文字（`--dsw-alias-menu-icon`、`label-*` 族：模式选项的标题 / 说明、工作区路径后缀、快捷键）同样取该墨色（2026-11-08 追加）：深色档墨色 5.62–6.88:1（AA），浅色档 2.00–2.32:1（画布 `bg0`，已记录的 1.95 下限，`contrast.md` §2i）；会话标题曾取文字绿 `green`（2026-11-08 – 11-09），现回到 DSH 原生 `label-primary`（§27）；卸载后样式表移除 |
| 新会话首屏鲸鱼 + 标题（§28） | 欢迎页 `HeroShell` 的鲸鱼标志与「探索未至之境」标题取**文字绿 `green`**（dark `#A7C080` / light `#8DA101`，与目录名称同角色，6 档 5.62–6.88 / 2.42–2.81:1）；`[class*="headline"]:has([class*="fishHitbox"])` 结构锚点只命中首屏 headline、不误伤上下文弹层的 `A6Bq1a_headline`，鲸鱼单独重墨（`.fish` 自带 `color`）；「预览版」角标保持 `statusline1`；卸载后样式表移除 |
| 首页鲸鱼动画墨色（§32） | 空白新会话首页点击空白处播放的官方「像素鲸鱼」取**文字绿 `green`**（light `#8DA101` / dark `#A7C080`），两种填充（圆点 / 代码字母）同色；官方 `.canvas { filter: grayscale(1) }` 被本表取消，否则任何墨色都会渲染成灰；锚点 `canvas[data-home-whale]`；层不透明度改为 0.3（官方 0.18 的 5/3）；卸载后样式表移除 |
| 文本选区（1.0.0，§16.2） | 六档 `::selection` 底色 = 各变体 `bg_visual`（light 三档 `#DED8DB` / `#D9D4D6` / `#CFC9CC`，见 §47；dark `#4C3743` / `#543A48` / `#5C3F4F`），`color: inherit` 保留元素自身颜色（h2 / strong / 行内 code 选中后仍是原色）；与色彩模式解耦、常驻；不改变 `user-select` 与复制行为 |
| dev 调试面板（1.0.0，§14） | `npm run build:dev` 后主界面出现浮动面板，可切换外观与两套强度、拖动、折叠成 38×38 圆钮且折叠 / 展开态都保留样式与内联兜底；`npm run build` 后消失；`--check` / CI / `prepack` 拒绝停留在开发产物；生产 `client.js` 无面板代码 |
| 图标与 README 截图（1.0.0；2026-11-15 刷新） | `icon.svg` 为自包含 SVG（无脚本 / 无外链，约 3.1 KB）：绿色鲸鱼 + 远景山脊 `#4D5960` / 森林山脊 `#A7C080` / 两棵松 `#293136`，36px 下均可辨；`README.md` / `README.en.md` 各 4 张真机截图（默认深色 Soft / 浅色 Hard 的聊天排版与表格问答，1515×1114 未裁剪，每张一行满宽显示），仓库根 `screenshots.json` 4 项与 README 引用逐项一致，README / 图标断言通过 |
| 发布 | `npm pack --dry-run` 文件清单齐全（`files` 与 `exports` 对齐）；`engines.dsh` 校验生效；包名 `dsh-everforest` 仍可用 |

**改动生效方式（开发循环）**：`client.js` 内容改动 → Plugins 页停用/启用该插件（Host 重新快照 bundle，浏览器经 HMR 换模块）或重启 Host；`package.json` / `cordis.patch.yml` 改动 → HMR 即时重组合；单纯刷新页面不会换 bundle 字节。

无浏览器控制能力时：自动项按上表验证，视觉项请用户目检并回传截图。

## 10. 里程碑与验收

| 版本 | 交付 | 验收 |
|---|---|---|
| 0.1.0 | 6 套调色板、覆盖层、设置页、持久化、本机可安装 | 安装 / 覆盖 / 设置页 / 持久化 / 深浅色 / 停用 / 首帧记录逐项通过（当时按本节表格顺序，序号与现行表不同） |
| 0.2.0 | 对比度与全页走查、shiki / diff 口径与目检、i18n、图标、README 截图、**首帧 Host boot 注入**、系统跟随收尾、npm 发布 | 走查无阻断问题；Web 首帧即 Everforest，Desktop 冷启动原生色 ≤ 1 帧；npm 包可安装并生效；中英文案与图标经检查 |
| 0.3.0 | **Host 侧持久化（`configForms`）**、首帧 B 方案（缓存优先 / Host 兜底）、0.2.1 旧值一次性播种、localStorage 降级为缓存 + 旧宿主兜底、文案 / CI / 发布元数据同步 | 跨浏览器共享与重启保持落 profile patch；旧值迁移；写入被拒 / 旧宿主降级；其余人工目检见 §9 |
| 0.4.0 | **实验性色彩模式（中彩）**：初版为聊天 h1–h3 / marker / 引用条 / 分隔线 / checkbox / 表格表头色带与斑马纹、会话「待确认 / 已完成未查看」行底与状态点；验收后按 Enchanted 扩展为 h1–h6 六色标题与完整富文本角色（strong / em、行内 code、内部链接、删除线、引用块淡底、行 hover）；Host `Config` 增第三个 volatile 字段 `colorMode`（2026-10-24 已移除，见 §13.9）；token 层零差异；门禁 G9–G16（24 个角色） | 色彩模式用例 12 → 17 项（次日扩到 19 项，见 §13.5）；`node scripts/check-contrast.mjs --check` 全绿；全量 `node --test`（170 项，现 329）与 `npm run check` 由最终门禁复核；样张一致性；关闭零差异；真机目检已于 2026-10-23 由用户完成（见下方证据条） |
| 1.0.0 | **首个稳定版**：把 0.4.0 之后未发布的改动全部转正——色彩模式默认提供、无开关（§13.9）；工作区当前会话行（§15）；原生文本选区（§16.2）；深浅切换聚光灯（§17）；dev-only 调试面板及其折叠态样式回归修复（§14）；「待确认」行改黄（§13.8.1）；UI 强调色改用官方 palette accent（§16.1）；设置页边框宽度统一（§6.2）与深色边框 / 行内 code 芯片修正（§4）；插件图标改为「鲸鱼 + 山脊松树」（`icon.svg` 约 3.1 KB）；README / 市场预览换成 2 张真机截图；`engines.dsh`（`>=0.2.1-rc.2 <0.3.0-0`）与 token 层不变 | `node --test` **220/220** + `npm run check` 全绿（palette / build / contrast）；聚光灯用例 9 项、集成样式表 4/5 张断言；发布 tag `v1.0.0` → run `40116912287`（SLSA provenance）；真机目检见下方 1.0.0 证据条 |
| 1.1.0 | **跟随系统的 OS 翻转也走聚光灯**：外观为「跟随系统」时，系统翻深 / 翻浅从视口中心圆形扩张揭示，其余入口与软 / 中 / 硬切换行为不变；README 重写「特性」文案并新增「功能实现」清单（中英同步）；Host 半部与 `Config` schema 未变 | `node --test` **224/224** + `npm run check` 全绿；发布 tag `v1.1.0` → run `40494550768`（SLSA provenance，transparency log `3514424283`）；用户目检通过（见 §17.1） |
| 1.2.0 | **聊天表格边框与列宽拖动**（§18）：中性色阶外框 + 列分隔线；表头右缘 6px 拖动调列宽，fill 表相邻两列重分配、宽表（≥4 列）逐列独立改宽且表格总宽跟随列宽之和、最后一列右边框也可拖；宽表重新装箱为 Element 表格式固定视口（容器收在正文列内、列宽保持自然长度、放不下底部常驻横向滚动条）；双击复位、Esc 取消、64px 下限；2026-10-28 代码梳理（删 `dblclick` 死路径、合并锁定状态、统一拖动提交）；README 表格特性压成一句话 | `node --test` **239/239** + `npm run check` 全绿；`scenarios.mjs` 全场景矩阵 **106/106**（真实 CDP 鼠标输入，深 / 浅两套主题，含 fill / wide / 异常表 / 生命周期）；真机 fill + wide 复测见 §18.4；发布 tag `v1.2.0` → publish run `40713360126`（SLSA provenance），verify run `40713342591` 在 Linux / Windows × Node 20/22/24 全绿 |
| 1.3.0 | **设置导航松树图标与第三方插件配色**：设置导航里的本插件行改用 DOM 标记 + MutationObserver 画松树图标（DSH 仍无 `icon` 字段，失效回退默认齿轮，§19）；新增 41 个猜测式 `--dsw-alias-*` 别名桥，让第三方插件页面跟随主题配色（不进官方 token 契约，启动探测让位宿主，§20）；任务列表复选框重绘（浅色绿 / 深色蓝、去掉多余圆点，§13.1）；表格列宽提示线改用 `header_aqua` 并加长到整列高（§18.2）。Host 半部与 `Config` schema 未变 | `node --test` **262/262** + `npm run check` 全绿（palette / build / contrast；`contrast.md` 已重新生成，25 个角色色值）；发布 tag `v1.3.0` → publish run `41075123199`（SLSA provenance），verify run `41075168286` 在 Linux / Windows × Node 20/22/24 全绿 |
| 1.4.0 | **DSH 0.2.2-rc.1 适配与表格列宽记忆**：token 契约 206 → 217，补 illustration 六项与 `state-done-primary` 的映射、移除上游不再声明的 `--dsw-specific-sidebar-nav-item-hover`（§4 / §12）；设置导航图标改走官方 `settings.section.icon` 槽位，删除 DOM 标记 + MutationObserver 与导航图标样式表（§19，样式表回到 6 张）；聊天表格拖动后的列宽写入浏览器本地缓存，刷新 / 切换会话后恢复、双击边缘仍复位（§18.6）；表格最小列宽从 100px 降到 64px，与拖动下限对齐（§18.1）。Host 半部与 `Config` schema 未变 | `node --test` **295/295** + `npm run check` 全绿（palette / build / contrast；`contrast.md` 已重新生成）；发布 tag `v1.4.0` → publish run `42253364321`（SLSA provenance），verify run `42253398080` 在 Linux / Windows × Node 20/22/24 全绿 |
| 1.5.0 | **绿色交互层与上游 `statusline1` 对齐**：交互强调色统一取上游 `statusline1`（浅色 `#93B259` / 深色 `#A7C080`），会话标题与目录名称改用文字绿 `green`（浅色 `#8DA101`）；选中会话行改为实色强调底 + 画布墨色，并补齐行内灰字 / 加载 spinner / 按钮 hover（§15 / §22 / §23）；下拉选中项与插件更新弹窗改为绿色强调（§24 / §25）；聊天气泡改为苔纸底 + 派生墨（§12）；A7 / A9 上游语义对齐（`bg4` hover 叠层、`grey0` 弱化文字族）；图标改为透明底鲸鱼。Host 半部与 `Config` schema 未变 | `node --test` **321/321** + `npm run check` 全绿（palette / build / contrast / release-notes）；发布 tag `v1.5.0` → publish run `42494099760`（SLSA provenance），verify run `42494087912` 在 Linux / Windows × Node 20/22/24 全绿 |

> **1.2.0 验收证据（2026-10-28，已发布）**：`node --test` **239/239**（1.1.0 的 224 项 + 本批 15 项，新增 `table-resize` 14 项与 `tests/support/css.mjs` 公共解析器）；`npm run check` 全绿（palette / build / contrast）；`client.js` 重建为 v1.2.0（md5 `b8d9adac…`）并同步 desktop profile；§18.4 的 `scenarios.mjs` 全场景矩阵 **106/106**（真实 CDP 鼠标输入，深 / 浅两套主题，覆盖 fill / wide / 异常表 / 生命周期）+ 真机 fill / wide 复测（fill `203.64 / 541.8 → 243.64 / 501.8`、表格 `745.44px` 不变；wide 最后一列 `353 → 232.5`、表格 `1192.47 → 1072px`，逐列拖窄到 `511px` 无滚动条，双击复位）；发布 tag `v1.2.0` → publish run `40713360126` → npm `latest` = 1.2.0（`dist.shasum` `480aadf8…`，SLSA provenance），GitHub Release `v1.2.0` 自动创建；verify run `40713342591`（Linux / Windows × Node 20/22/24）全绿。

> **1.3.0 验收证据（2026-10-30，已发布）**：`node --test` **262/262**（1.2.0 的 239 项 + 未发布批次的 13 项 + 本批 10 项：`nav-icon` 6、`tokens` / `color-mode` / `integration` / `table-resize` 各 1）；`npm run check` 全绿（palette / build / contrast，`contrast.md` 重新生成，25 个角色色值）；`client.js` 重建为 v1.3.0（249,605 字节，md5 `d96e3661…`）并随发布提交入库；发布 tag `v1.3.0` → publish run `41075123199` → npm `latest` = 1.3.0（`dist.shasum` `8e6bf013…`，SLSA provenance，transparency log `3595682972`），GitHub Release `v1.3.0` 自动创建（正文取自 CHANGELOG 1.3.0 小节，295 字符 / 667 字节，远低于市场 4096 字符截断线）；verify run `41075168286`（Linux / Windows × Node 20/22/24）全绿。

> **1.4.0 验收证据（2026-11-07，已发布）**：`node --test` **295/295**（1.3.0 的 262 项 + 列宽记忆批次 34 项 = 296，导航图标用例随重写由 6 项减为 4 项、`tokens` 新增 1 项后为 295；`nav-icon` 4、`tokens` 23、`integration` 44）；`npm run check` 全绿（palette / build / contrast，`contrast.md` 重新生成）；`docs/reference/token-inventory.*` 重新生成（217 个颜色 token，提取摘要 `12f3c67b…`）；`client.js` 重建为 v1.4.0（276,941 字节，md5 `806fb167…`）并随发布提交入库；`npm pack --dry-run` 清单 16 个文件（118.4 kB）；发布 tag `v1.4.0`（commit `b7b9e76`）→ publish run `42253364321` → npm `latest` = 1.4.0（`dist.shasum` `ec49ae73…`，SLSA provenance v1，transparency log `3721440653`），GitHub Release `v1.4.0` 自动创建（正文取自 CHANGELOG 1.4.0 小节，223 字符 / 493 字节，远低于市场 4096 字符截断线）；verify run `42253398080`（Linux / Windows × Node 20/22/24）全绿。

> **1.5.0 验收证据（2026-11-08，已发布）**：`node --test` **321/321**（1.4.0 的 295 项 + 绿色交互层 / 气泡 / 新增样式表 / 门禁批次 26 项：`active-session` / `color-mode` / `integration` / `palette` / `settings-page` / `tokens` 更新，新增 `chat-bubble` / `plugin-update` / `ui-accents` / `workspace-labels` 与阈值钉死用例）；`npm run check` 全绿（palette / build / contrast / release-notes，`contrast.md` 重新生成并新增 G18–G20）；`client.js` 重建为 v1.5.0（316,822 字节，md5 `45455eb4…`）并随发布提交入库；`npm pack --dry-run` 清单 16 个文件（131.9 kB）；发布 tag `v1.5.0`（commit `acf9970`）→ publish run `42494099760` → npm `latest` = 1.5.0（`dist.shasum` `b713cb06…`，SLSA provenance v1，transparency log `3756537238`），GitHub Release `v1.5.0` 自动创建（正文取自 CHANGELOG 1.5.0 小节，434 字符 / 1,110 字节，远低于市场 4096 字符截断线）；verify run `42494087912`（Linux / Windows × Node 20/22/24）全绿。

> **1.6.0 验收证据（2026-11-13，已发布）**：`node --test` **355/355**（1.5.0 发布时为 321 项，其后三次提交新增 34 项）；`npm run check` 全绿（palette / build / contrast，`contrast.md` 无需重生成）；`client.js` 重建为 v1.6.0（366,938 字节，md5 `31a345ce…`）并随发布提交 `292b386` 入库；`npm pack --dry-run` 清单 16 个文件（147.3 kB，解包 492.6 kB）；发布 tag `v1.6.0` → publish run `43395428684` → npm `latest` = 1.6.0（`dist.shasum` `7fbcfbbb…`，SLSA provenance v1，transparency log `3850218565`），GitHub Release `v1.6.0` 自动创建（正文取自 CHANGELOG 1.6.0 小节，1,276 字符 / 1,703 字节，中英双语）；verify run `43395428101`（Linux / Windows × Node 20/22/24）全绿。

> **1.0.0 验收证据（2026-10-25，已发布）**：`node --test` **220/220**（14 个测试文件，含 `theme-spotlight` 9、`active-session` 8、`selection` 4、`dev-panel` 16、`color-mode` 19、`integration` 41 等）；`npm run check` 全绿（palette / build / contrast，`docs/reference/contrast.md` 由脚本重新生成）；`npm pack --dry-run` 清单含 `icon.svg`（约 3.1 KB，`tests/integration.test.mjs` 断言其自包含且在尺寸上限内）；两份 README 的预览图与仓库图一致、`screenshots.json` 与 README 引用逐项相同；npm `latest` = 1.0.0（`dist.shasum` `162d8c59…`，publish run `40116912287`，见 [`releasing.md`](releasing.md) 发布记录）。聚光灯 / 当前会话行 / 文本选区 / dev 面板的真机验收分别见 §17 / §15 / §16.2 / §14。

> **0.4.0 验收证据（截至 2026-10-23）**：色彩模式用例 `tests/color-mode.test.mjs` 12 → **17 项**并全部通过（次日扩到 19 项，见 §13.5）；`node scripts/check-contrast.mjs --check` 全绿（G9–G16，报告 `docs/reference/contrast.md` 已重新生成）；6 变体 × 24 个角色 = **144 个派生色值**由测试逐值钉住（初版 15 个角色与方案 0 样张快照一致，扩展的 9 个角色按 Enchanted 映射公式固定）；全部 **34 条** CSS 规则以 `html[data-everforest-color-mode="on"]` 开头、无 `!important`，关闭时零匹配（现行 54 条，见 §13.2）。全量 `node --test`（170 项，现 329）与 `npm run check`（palette / build / contrast）由最终门禁复核。**真机目检已于 2026-10-23 完成**：用户在本机 DSH（重启后）按 §9「色彩模式」行与 §13.6 目检 6 套配色、富文本角色与关闭零差异，确认「这次调整没什么问题了」并要求发布（见 [`releasing.md`](releasing.md) 0.4.0 段）。

> **0.3.0 验收证据**：`node --test` 144/144 通过（Node 22；含 `host-boot.test.mjs` 的 Config 与 B 方案、`durable.test.mjs` 的纯函数、`integration.test.mjs` 的假 configForms 生命周期），`npm run check` 全绿（palette / build / contrast，`client.js` 已重建为 v0.3.0），`npm pack --dry-run` 清单齐全（含 `src/host-config.js`）；跨浏览器共享（两个浏览器 / 清 localStorage）、Desktop 与 Web 首帧、升级迁移与「Host 半部需重启」等人工项已于 2026-10-22 由用户真机目检确认通过（按 [`releasing.md`](releasing.md) §5）。

> **0.2.0 验收证据**：构建 / 单测（含 `tests/host-boot.test.mjs` 的首帧调色板一致性断言）/ 集成 / 对比度 / 安装 / 停用清理为自动化项；首帧目检（Web 首帧截图、Desktop 冷启动录屏）、三处代码块与 diff、全站视觉走查、系统跟随仍为人工目检项。

> **0.1.0 验收证据**：构建 / 单测 / 集成 / 对比度 / 安装 / 停用清理为自动化项，证据见 [`reference/contrast.md`](reference/contrast.md)、[`reference/token-inventory.md`](reference/token-inventory.md) 与测试套件；持久化跨重启、深浅色与 system 切换、首帧记录、全站视觉走查仍为人工目检项（交付时如实标注）。

## 11. 开放问题

1. DSH 的 token 集合是否随版本扩展（新增 alias 未覆盖时会保留原生色）——以 `src/tokens.js` 的未覆盖清单跟踪。
2. 设置页文案只做 `zh` / `en`（内置 locale id），其余语言回退英文；是否要随 DSH 语言包扩展再议。
3. ~~是否需要在 Appearance 行旁增加「Everforest」快捷入口~~ **已决策（2026-10-22 用户确认）：不做**，保留独立设置页。补充核对：`settings.general.item` 是 ui-settings-general 声明的官方列表槽（ui-theme 的外观 / 字号行用它，General 自己的开发者工具 / 版本号行也用它），但 General 行拿不到「跳转另一个设置分区」的官方 API（设置 shell 的 store 未 provide 成服务），快捷入口只能做成行内嵌控件，与独立设置页重复；收益仅是发现性，不值得维护两处控件。
4. 非默认的 4 个变体沿用 Enchanted 的 `header-*` 常量值：若硬/软档的对比度检查不通过，需要按背景亮度做小幅修正，并回写 `docs/reference/palette.md`。
5. ~~侧栏是否要保留 Enchanted 的「平铺背景」~~ **已决策（2026-10-18 视觉走查）**：不保留 —— 侧栏改为 `bg0` → `bg1` 的 80% 混合 + 对比度守卫；平铺时 Windows 下侧栏 / 标题栏 / 内容卡同色，边界完全消失（并新增边界 ≥ 1.02:1 硬门槛）。
6. ~~冷启动首帧（loading 页 / 首帧底色是 Host 字面 CSS）是否接受；若要消除，需要评估首帧注入在 Electron `dsh-app://` 窗口是否可用~~ **已解决（2026-10-19）**：官方 `webserver/index-inject` 结构化 rows 同时服务 Web（`renderIndex`）与 Desktop（Host ready 时 `collectIndexInjections()` → `DESKTOP_IPC.boot` → 页面侧 boot 内核在插件 roster 前应用），与 `tapIndex` 无关；Host 半部追加一条 body script row 即可。Desktop 上窗口在 load 后才 show、rows 在页面侧 IPC 后应用，因此接受「最多 1 帧原生色」；loading 动效的灰 spinner / 边框在 2026-10-21 由 boot token 6→8 覆盖（见 §5 / §12）。
7. ~~是否值得为设置导航项做自定义图标~~ **已决策（2026-10-22 用户确认）：标为待做，等 DSH 官方给 `settings.section` 加 icon 字段**。现状核对：导航图标由 ui-settings-general 的 `navIcon(id)` 按 section id 硬编码（`account` / `models` / `agent-presets` / `plugins` / `archived-sessions`），未知 id 一律回退默认齿轮；注册项只有 `id` / `order` / `label`。**2026-10-30 更新：改为已实现**——DSH 仍没有 icon 字段，本插件改用 `dshmarket` / `dsh-notify-me` 的 DOM 标记 + MutationObserver 给自己那一行画松树图标（只认本插件 section label、不动 shell 结构；DSH 将来若加 icon 字段即删除该模块，见 §19）。**2026-11-06 更新：DSH 0.2.2 新增官方 `settings.section.icon` 槽位（注册 id 等于 section id，组件收 `{ size, active }`），本插件已迁移并删除 DOM hack / 样式表 / observer；旧宿主回退默认齿轮（见 §19）。**
8. `--dsw-token` 自检策略：启动时读取若干关键 token 的 computed 值判断是否缺失/改名；缺失时降级（保留原生值）并 console.warn，是否要暴露到设置页「诊断」区。
9. ~~Host 侧强度持久化何时重启~~ **已解决（2026-10-22，0.3.0）**：确认第三方 Host entry 导出的 `Config`（volatile 叶子字段）会被 settings 服务投影为 `ctx.configForms.get('<entry id>')` 表单，写入落当前 profile 的 `cordis.patch.yml` 并跨浏览器广播；localStorage 已降级为「首帧缓存 + 旧宿主兜底」，0.2.1 旧值一次性播种。遗留：旧宿主（无 settings / schemastery 无 `volatile()`）降级路径与多 profile 边界见 §7。
10. 首帧注入的降级边界：插件停用 / Client 半部加载失败时 boot 调色板保留到本页结束；本机缓存与 Host 值都不可用时回退默认配对。是否需要在设置页暴露「首帧注入是否生效」诊断（读取 index 里是否存在本插件 row / `window.__EVERFOREST_BOOT__`）——0.x 不做。
11. 缓存与 Host 短暂不一致（另一个浏览器刚改过、本窗口未收到广播）时，首帧先画缓存、随后一次切到 Host 值；是否需要给用户「已同步」提示或强制 `settings.describe` 重读——0.x 不做（用户无感，收敛后不再变化）。
12. **一次性迁移与跨浏览器重置的取舍**：浏览器 A「恢复默认」清掉 Host override 后，若另一个从未升级打开的浏览器 B 仍持有 0.2.1 的非默认缓存，B 下次加载会把旧值当迁移**重新播种回 Host 一次**（之后 B 的缓存与 Host 收敛，不反复）。0.3.0 接受该取舍——一次性迁移只以「Host 无用户层」为条件，无法区分「从未选择」与「刚被重置」；将来若要消除，需要给播种加 per-browser 一次性标记或按版本 / 时间戳判定。

## 12. 实现记录（v0.2.0 首帧注入起）

**决策（用户确认）**

| 项 | 结论 |
|---|---|
| shiki / diff 文档口径 | 接受修正：shiki 只覆盖**代码块**三处（聊天气泡 / 工具输出 / 文件预览）；diff 走 `--dsw-alias-file-diff-*` / `code-diff-*`，没有语法高亮 |
| Desktop 首帧 | 接受「最多 1 帧原生色」，不追求绝对 0 帧 |
| Host 侧偏好持久化 | **暂缓**，先不做（路线与 spike 条件见 §7 / §11 #9）；2026-10-22 已由 0.3.0 落地，见 §12 末节 |
| 点另一组色卡固定全局外观 | 保留现有 UX（`ctx.theme.setTheme(scheme)`），「跟随系统」按钮可恢复 |

**机制证据**（DSH 0.2.1-rc.2 / rc.3，安装包源码；抽取副本仅用于只读分析；2026-10-24 对照 rc.3 安装包复核，下列相关包 rc.2→rc.3 无实现差异）

- `dsh-host-webserver`：结构化 row 类型 `IndexInjection`（`global` / `script` / `script-src` / `script-preload` / `style` / `html`，script/html 带 `placement: head | body`）；`collectIndexInjections()` 每次 emit `webserver/index-inject`，`renderIndex()` 先渲染 rows 再跑 `tapIndex`。运行时 inspect 的 Host Event 契约与此一致。
- `dsh-host-frontend-static`：Web 的 index 响应调用 `ctx.webServer.renderIndex(...)`。
- `dsh-desktop-host`：Host ready 时把 `ctx.webServer.collectIndexInjections()` 随 `ready` IPC 发给 Electron 主进程；主进程经 `DESKTOP_IPC.boot` 交给页面。
- `dsh-web-frontend`：页面 boot 内核把 `style` rows append 到 `<head>`、`script` rows 作为 inline script 依次执行（`placement` 决定 head/body），全部在 `__DSH_BOOT_READY__` resolve、插件 roster 加载之前。主窗口在 `loadURL` resolve 后才 `show()`。
- `dsh-client-ui-theme`：Host 半部用 `{ prepend: true }` 推 boot rows——head style 写 `:root{color-scheme}` + `body{background-color:#fff/#151517;--dsh-boot-bg}`，body script 写 `data-ds-theme-source` / `data-ds-dark-theme`。boot 页 CSS 用 `var(--dsw-alias-bg-base, var(--dsh-boot-bg, Canvas))` 与 `var(--dsw-alias-label-*, var(--dsh-boot-label-*))`。
- `dsh-client-ui-layout` 的 `ThemePresenter` 与 Windows preload 的 caption 探针：presenter 用 body 内联变量落地 token；探针读 `--dsw-specific-sidebar-fill` / `--dsw-alias-label-primary`，并监听 body 属性/style 变化后通过 `windowsAppearance` IPC 更新原生标题栏（OS 翻转时也会重跑）。

**实现**

- `index.js`（Host 半部）：`ctx.on('webserver/index-inject', table => table.push({ kind: 'script', placement: 'body', text }))`；`createBootScript()` 从 `tokensFor()` 生成 6 变体的值表（`BOOT_TOKENS` 8 个 token，2026-10-21 起含 spinner 环与进度弧），脚本文本读 ui-theme 解析后的 scheme + localStorage 强度并写 body 内联变量。
- `tests/host-boot.test.mjs`：row 形状 / JSON 安全 / 无 `!important` / 全部 6×6 组合与 `tokensFor()` 同值 / 默认与损坏存储回退 / 固定深浅色 + 相反 OS / ui-theme 缺失回退 / storage 抛错 / 幂等 / 8 个 boot token（含 spinner 环与进度弧）。
- `package.json`：版本 0.2.0；`files` 增加 Host 半部运行时 import 的 `src/palette.js` / `src/color.js` / `src/tokens.js` / `src/state.js`（集成测试遍历 import 核对）。
- README（中英）与 `assessment.md` 更新首帧/代码高亮口径；`src/tokens.js` 顶部注释同步。

### 2026-10-19 视觉修正（聊天气泡）

- **问题**：用户消息气泡 `--dsw-specific-bubble` 旧映射 `surface(p, 1)`，light 下 `#FDFAEE` 对画布 `#FFFBEF` 仅 1.02:1；用户报告「浅色模式下聊天气泡和背景融为一体，区分不出来」。DSH native light 气泡是 `static-deepseek-50` 冷色 tint（≈1.08），不是中性色阶。
- **做法**：light 改为 `mix(bg0, header-aqua, 16%)` 的 sage 纸面，经 **向白** 的 `readableToward` 守卫（不能向暖色 bg0 回退，否则 tint 消失）。light·hard / medium 边界 1.17 / 1.14、气泡文字 4.61 / 4.53；light·soft 的 `bg0` 已只有 4.66:1 文本余量，不能压暗，改用近白冷调「抬起卡片」（`#ffffff` + 4% `header-aqua`，边界 1.15、文字 5.37）；两个方向由代码按实际边界对比度自动择大。dark 保持 `bg1`（1.15–1.16）。
- **验收**：新增硬门槛「气泡 vs `bg-base` ≥ 1.10:1（6 档）」+ 既有文本承载表面 4.5:1；单测固定在 `tests/tokens.test.mjs`，报告见 [`reference/contrast.md`](reference/contrast.md) §2d / §6.8。
- **未动**：`--dsw-specific-bubble-highlight`（当前 chat 未使用，保持 `surface(p, 2)`）。

### 2026-10-21 light·soft 聊天气泡：近白卡片 → 淡鼠尾草纸

- **问题（用户走查）**：「浅色 soft 模式下，聊天气泡框变成白色的了」。light·soft 的 `bg0` 已只有 4.66:1 文本余量，2026-10-19 的方案把气泡翻到抬起方向，用近白冷调（`#ffffff` + 4% `header-aqua`）——在暖色奶油画布上像一块白卡片，与 Everforest 纸感不搭。
- **做法**：抬起方向不再从纯白出发，而是白 → `fg.green` 13% 的淡鼠尾草纸 `#f0f3de`；气泡文字 4.94:1，对画布明度差 1.06:1。明度差达不到 1.10（再压暗就会牺牲气泡正文的 AA），改由绿 vs 暖奶油的色相差异承担可辨识性，气泡边界门槛对该档放宽到 **1.05**（`BUBBLE_BOUNDARY_MIN_BY_VARIANT`）。
- **影响范围**：仅 light·soft 的 `--dsw-specific-bubble`；light·hard / medium 的 sage tint（1.17 / 1.14，文字 4.61 / 4.53）与深色 `bg1` 不变。
- **验收**：`reference/contrast.md` §2d / §6.8 重新生成；单测气泡边界按变体阈值（soft 1.05、其余 1.10）+ 文字 ≥4.5；真机目检 light·soft 聊天区。

### 2026-11-08 聊天气泡：苔纸底色 + 派生墨（用户选定）

- **背景**：用户反馈聊天里「气泡框背景和文字颜色不太好看」。先做了六方案对比页（`.tmp/bubble-demo`，按真实 token 现算 + 每档现状对照），用户选定 **light C「苔纸」/ dark F「只换字色」**。
- **做法（token）**：light 由 palette `bg_green` 向 `bg5` 混 22% 成苔纸，经 `readableSurface` 守卫保证官方 `label-primary` 仍 ≥4.5:1（hard `#e7ead0` 4.54、medium `#e7e9cd` 4.50）；light·soft 的 `bg0` 没有正文余量，改走抬起方向——白 → 同一苔纸 40% 的淡苔纸 `#f1f2e5`（文字 4.94:1，对画布 1.06:1，门槛仍 1.05）。dark 保持 `bg1` 不变。
- **做法（字色）**：DSH 把气泡文字写死为 `label-primary`，token 层无法单独换色，新增常驻样式表 `src/chat-bubble.js`（`<style data-plugin-css="dsh-everforest/chat-bubble">`）用 `[class*="_userStack"] [class*="_bubble"]` 覆盖：light 深松 `#3E5647`、dark 淡鼠尾草 `#DAE2C7`，六档实测 6.45–8.98:1。`userStack` 祖先把 tooltip 的 `_bubble` 排除在外；选择器失效时回落官方墨仍满足 AA。
- **验收**：`tests/tokens.test.mjs` 钉 light 三档底色；新增 `tests/chat-bubble.test.mjs` 钉派生墨与回落覆盖率；`tests/integration.test.mjs` 钉第 9 张常驻样式表（含设置页第 10 张）；`reference/contrast.md` 重新生成（§2d / §6.8）。

### 2026-11-10 聊天气泡：改侧栏选中绿底 + 画布墨

- **背景**：深色气泡的 `bg1` 底色对画布只有 1.15–1.16:1，用户报告「深色模式下的聊天气泡颜色有点淡了」，随后直接指定方向：「试试直接改成侧边栏选中那种绿色和文字颜色」；同日又补充浅色：「浅色气泡的也和侧边栏颜色保持一致」。
- **做法**：两个 scheme 的气泡都改成与选中会话行 / 选中导航项 / 发送键相同的强调色对——交互强调 `statusline1` 实底 + 画布墨 `bg0`：浅色 `#93B259` + `#FFFBEF` / `#FDF6E3` / `#F3EAD3`（2.32 / 2.22 / 2.00:1），深色 `#A7C080` + `#272E33` / `#2D353B` / `#333C43`（6.88 / 6.23 / 5.62:1）。深色仍是 AA；浅色沿用强调层既有的「奶油墨 on statusline1」上限（与选中行 / 发送键同一取舍，见 `reference/contrast.md` §2i），按用户要求保持与侧栏一致，属明示取舍。绘制只写进 `src/chat-bubble.js` 的作用域样式表（六条规则，并把 `--dsw-alias-state-business-primary` 重指向带墨色，气泡内的会话引用 chip 跟着换色）；`--dsw-specific-bubble` token 仍是苔纸 / 守卫后的 `bg1`：气泡回落文字是 `label-primary`，绿底进 token 会让样式表失效时变成不可读色块；token 保持不变则失效时回到苔纸 / `bg1` + `label-primary` 的可读组合。
- **长文本试验（当天回退）**：用户用重复长文本实测整段效果后要求浅色气泡「文字帮我改成深墨色试试」；实现为保留 `#93B259` 底、字改派生深墨 `#2F3B33`（4.88:1，AA，测试与真机均验证过）。随后用户又要求「文字还是换回白色吧」，最终交付回到奶油白（与侧栏选中行完全同色对），深墨方案只保留在记录里，不进入 token 或最终样式表。
- **验收**：`tests/chat-bubble.test.mjs` 钉两个 scheme 的绿底 / 画布墨 / 六条规则 / 引用 chip token / 浅色 2.00–2.32 与深色 5.62–6.88 的实测值 / 「失效回落」覆盖；`tests/integration.test.mjs` 钉 `#93B259` + `#FFFBEF` + `#A7C080` 与效果标签；`reference/contrast.md` §2d / §6.8 口径同步；真机窗口采样：浅色 light·hard 气泡底 `#93B259`、字 `#FFFBEF`，与同窗口选中会话行完全一致；深色此前实测 `#A7C080` + `#333C43`。

### 2026-10-21 P1 打磨（并入 0.2.1）

**决策（用户确认）**

| 项 | 结论 |
|---|---|
| 「恢复默认」范围 | 只重置深浅强度，不连带把外观偏好改回 `system`（Appearance 是 DSH 的全局偏好，插件页的重置不应改写它） |

**实现**

- **loading spinner / 边框**：装包 `dsh-web-frontend@0.2.1-rc.2` 的 boot CSS 里，spinner 环是 `var(--dsw-alias-border-l2, …)`、进度弧是 `var(--dsw-alias-brand-primary, …)`，字面量只是 fallback；把这两个 token 加入 `BOOT_TOKENS`（6→8）即让首帧 spinner 着色。旧结论「`.boot` 局部字面变量、不可覆盖」作废（README / assessment / releasing 同步修正）。
- **跨窗口同步**：`client-entry.js` 在 `ctx.effect` 内监听 `window` 的 `storage` 事件，按 `STORAGE_KEY` 过滤（`key === null` 是另一窗口调了 `clear()`）；状态有变化才重建覆盖层并 `notify()`，卸载时移除监听。写入窗口自己收不到该事件是浏览器语义，天然无回环。
- **设置页失败重试**：`settingsUiMounted` 只在 `slots.inject → slots.register` 返回后置位；`settingsUiPrepared` 保证重试不重复注册字典 / 样式表。首次 setup 抛异常时 `ctx.inject` 兜底得以继续，而不是整段跳过。
- **无障碍**：「当前选择」行改为 `role="group"` + `aria-label`（裸 `<div>` 的 `aria-label` 会被忽略）；测试新增「所有 `aria-label` 必须有命名 role」的通用断言。
- **构建守卫**：`build.mjs` 拒绝一条语句多个绑定的 `export const a = 1, b = 2`（原实现只导出 `a`，其余静默丢失），并导出 `parseModule` 供负向测试；CLI 行为不变（`build: …` + exit 1）。
- **测试**：新增 storage 同步（含忽略无关 key、`clear()` 回默认、卸载后失效）、设置页失败重试、构建多绑定拒绝、boot spinner token 断言；卸载用例补 locale 字典与 storage 监听清理断言。
- **文档**：README 中英、`assessment.md`、`releasing.md`、CHANGELOG 同步 spinner 与跨窗口口径。

### 2026-10-21 diff 行底色可读性修正（FileDiff）

- **问题（用户走查，两次）**：
  - dark·soft（默认深色）看代码 diff 时「浅绿色的背景配白色的文字，看不清」——`FileDiff` 用 `--dsw-alias-file-diff-*-bg` 画 added/deleted 行底、文字继承 `label-primary`；原映射直接取 `bg_green` = `#48574e`，对近白 `#d3c6aa` 只有 4.52:1，行号 gutter 又是向亮端 lift 的 `#797e6e`（marker `#a7c080` 仅 2.09:1）。
  - 切到浅色档后「绿色背景太不明显，看不出来」——原 light 映射 `bg0` → `bg_green` 混 45% 后已接近画布，与 `markdown-code-block` 只有 1.001–1.007:1（light·hard / medium / soft 全部如此），added / deleted 行与普通代码没有区别。
- **做法**：
  - dark：diff 底向 `bg0` 混合 40%（`#48574e` → `#404d4a`，文字 5.23:1）。
  - light：把 `bg0` 向 `fg.green` / `fg.red` 压到「`label-primary` 仍 ≥4.5」的极限（`lightDiffSurface()`），实际 light·hard `#eaebc4`、light·medium `#edeac3`，与代码画布的明度差 1.15 / 1.10（deleted 1.14 / 1.11）——绿 / 红条清晰可辨，文字仍 4.56+。
  - light·soft 特例：它的代码画布本身已卡在 4.5:1 文本门槛，4.5:1 的行底与画布仍然同色（用户二次走查「soft 还是偏浅」）。该档允许行底文字降到 **4.1:1**（`#e5e0b6` / `#f4d8c4`），换来对画布 1.09 / 1.10 的明度差，与 medium 观感同级——2026-10-21 用户确认的可见性取舍。
  - gutter 沿 scheme 纵深方向退一步：light 向 `bg0` 提亮 35%、dark 向 `bgDim` 压暗 35%（对齐 native：light `#edf7ed` on `#e6f4e7`、dark `#132016` on `#1f3124`），dark 行号对比度从 2.09:1 提到 3.97–6.30:1。
- **门槛 / 报告**：diff 行底按文本承载表面硬门槛（默认 `label-primary` ≥ 4.5，light·soft 例外 4.1，见 `docs/reference/contrast.md` §2e）；marker on gutter 加入 §4 报告项；单测断言浅色各档行底与代码画布 ≥1.08:1。`--dsw-alias-code-diff-added/deleted`（聊天 diff 卡片底色）未动。
- **验证**：`node --test`、`npm run check`；`docs/reference/contrast.md` 重新生成。真机验收：浅色 / 深色档各打开一次文件 diff（Review / 右侧文件预览），added 行为清晰的低饱和绿条、deleted 行为红条，代码文字与行号都清楚。

### 2026-10-22 0.3.0：Host 侧持久化（`configForms`）

**决策**

| 项 | 结论 |
|---|---|
| 强度真源 | 当前 profile 的 Host 配置（`cordis.patch.yml` 的 `everforest` 行 `config`）；同一 profile 所有浏览器共享 |
| localStorage | 降级为「首帧缓存 + 旧宿主兜底」，key / 格式不变、不删除；换 origin / 换浏览器由 Host 兜底 |
| 首帧 | **B 方案**：缓存优先 → Host 值兜底 → 默认；解析结果经 `window.__EVERFOREST_BOOT__` 交给 Client 首帧 |
| 迁移 | 0.2.1 localStorage 有非默认强度 + Host 无用户层 → 启动时一次性播种到 Host；Host 已有用户层不覆盖。已知取舍：浏览器 A 恢复默认后，仍持有旧缓存的浏览器 B 下次加载会把它再播种回 Host 一次（之后收敛，不反复） |
| DSH 重启 | Host 半部改动（含本版本升级）必须重启 DSH；运行中改强度经 settings 通道，不需重启。只换包不重启 → 新 Client 退回 localStorage-only（选择仍生效、暂不写 Host），重启后首启补播种 |
| 写入被拒 | 以 `mutate` 的 `response.ok === false` 为准：回读后返回 `false` → adopt 远端值，warn 一次、不弹错；`writable: false` 守卫只是防御（native settings provider 恒为 true） |
| 非法值 | 冷启动 / 重挂时 `Config` 校验失败 → entry 不激活（无主题）；运行中 volatile-only 变更解析失败 → `_commitVolatile` 捕获、Host warning、保留旧引用、entry 保持 ACTIVE，改回合法值热恢复 |
| 设置页位置 | 仍只有本插件 `settings.section` 一页；`settings.configure({ auto: false })` 明确不生成 DSH 自动表单 |

**机制证据**（DSH 0.2.1-rc.2 源码；抽取副本仅用于只读分析）

- `dsh-settings` / loader：`Config` 中挂 `.volatile()` 的叶子字段会被投影进表单；「仅 config 变化」走 volatile-only 更新——把新值原地 commit 到运行中的引用，不重挂插件（`entry.ts` 的 `volatileOnly` / `commitVolatile` 路径）；该路径解析失败被捕获 → Host 记 warning、保留旧引用、entry 保持 ACTIVE（热恢复）。改 Host 半部代码（`index.js`）仍是启动期装载，必须重启；冷启动校验失败才会让 entry 不激活。
- `dsh-client-ui-settings`：`ConfigForms.get(entryId)` 返回 `ConfigFormController`（`getSnapshot` / `subscribe` / `set` / `unset` / `mutate(ops, expectedRevision)`），快照含 `status` / `value` / `base` / `user` / `revision` / `writable`；写入被拒 / revision 冲突会回读（`recover`）并以 `false` 返回。`settings.configure({ auto: false }, ctx.fiber)` 声明该 entry 的自动表单由插件自己渲染。
- 仓库 `src/host-config.js` 的能力守卫：schemastery 无 `volatile()`（< 3.18.3）时 schema 只是普通 union，服务不投影表单 → Client 降级 localStorage。

**实现**

- `src/host-config.js`：`ENTRY_ID` / `SCHEMES` / `Config` / `hostState(config)`（emit 时读 `.get()` 并按枚举再校验）；`index.js` 重新导出 `Config`、改为 `apply(ctx, config)`，boot 脚本把 Host 值作为兜底嵌入；`settings.configure({ auto: false })` 为可选接线（settings 服务缺失时静默跳过）。
- Client：新增 `src/durable.js` 纯逻辑（`hasUserLayer` / `shouldSeed` / `stateFromHost` / `statesEqual` / `stateToSetOps` / `stateToUnsetOps` / `bootHintState`）；`src/state.js` 增加 `readStoredState()` 区分「有真实缓存选择」与「无 / 默认」；`client-entry.js` 用 `ctx.inject(['configForms'], …)` 软等待表单，订阅快照后 adopt / 播种 / 写，`mutate` 被拒（`response.ok=false`）warn 一次并回读（`writable` 守卫留作防御），表单就绪前的选择排队补写；首帧优先读 `window.__EVERFOREST_BOOT__`；跨 origin 的 `storage` 监听保留为兜底。
- 文案：`locale/*/meta.description` 与 `src/locale.js#hint.storage` 改为 profile 级 Host 持久化口径（键集不变）；README / design / assessment / releasing / CHANGELOG 同步。
- 构建 / 发布：`package.json` 0.3.0、`files` 增 `src/host-config.js`、devDependency（`@deepseek-ai/schemastery`）；CI / publish 在 Test 前 `npm install --no-package-lock --ignore-scripts --no-audit --no-fund`。

**验证**

- 自动化：`tests/host-boot.test.mjs`（Config 导出且 light/dark 均 volatile、默认 hard/soft、非法值被 schema 拒绝、`hostState()` 在 emit 时读取、`settings.configure` 失败不致命、B 方案各分支与 `__EVERFOREST_BOOT__` 发布）、`tests/durable.test.mjs`（用户层判定 / 播种条件 / set-unset ops / 归一化 / `bootHintState`）、`tests/integration.test.mjs`（假 configForms 生命周期：采纳 / 播种 / 选择 / 恢复默认 / 写入被拒 / 旧宿主降级 / 延迟到达 / 广播 / 排队补写 / 卸载清理 / manifest 与 Host import 守卫）、`tests/state.test.mjs`（`readStoredState`）；本机 Node 22 实测 `node --test` **144/144 通过**、`npm run check` 全绿（`client.js` 重建为 v0.3.0 头）、`npm pack --dry-run` 清单齐全（含 `src/host-config.js`）。
- 人工（待发布前）：跨浏览器共享、清 localStorage、重启保持、0.2.1 → 0.3.0 迁移播种、写入被拒回读、非法值冷启动 / 运行中两种表现、首帧三路径、Desktop 冷启动 ≤1 帧；见 §9 与 [`assessment.md`](assessment.md) §13。

**§12 整体残余与人工项**：Web 首帧截图、Desktop 冷启动录屏（≤1 帧）、三处代码块与 diff 目检、系统跟随全链路走查（OS 切换 / DSH Appearance / 插件按钮 / Windows 标题栏）、浅色气泡在 light·soft 下的目检；0.3.0 追加的跨浏览器 / 重启 / 迁移 / 写入被拒降级 / 首帧 B 三路径真机目检——以上已由用户于 2026-10-22 确认通过（未逐项留存截图，细节见 [`releasing.md`](releasing.md) §5）。见 §9 与 [`assessment.md`](assessment.md) §13。Desktop 的欢迎 / 登录窗口是 shell 自己的文档（`dsh-app://shell/...`），只跟随 light/dark，不走 `index-inject`，0.x 不覆盖（可接受边界）。

### 2026-10-24 rc.3 复核（无实现改动）

DSH Desktop 自动更新到 `0.2.1-rc.3`（安装包 `@deepseek-ai/dsh` / `dsh-desktop` 均为 rc.3）。逐项复核结论：

- **token 层不变**：从安装包 `@deepseek-ai/dsh-client-ui-theme/lib/client.js` 重新提取仍是 8 张样式表 / 206 个颜色 token（77 static + 107 alias + 11 specific + 11 shiki），SHA-256 `882ea20f…` 与 `reference/token-inventory.json` 一致；rc.3 源码 `packages/client/ui-theme` 仅版本号变化。
- **rc.3 新增引用仅 3 个既有 token**（`--dsw-alias-interactive-bg-hover` / `--dsw-alias-label-secondary` / `--dsw-alias-state-business-primary`），均已在覆盖层内；新增的「更多」菜单（`ui-entry-customization`）与侧栏 / 右侧栏面板 pin 只用既有 menu / interactive / label token，无新 token、无新自定义属性。
- **色彩模式锚点保持**：`[class*="markdown"]`（rc.3 构建类名仍含 `markdown` 子串）、`[class*="fileLink"]`、`[role="treeitem"][data-row-key^="session:"]` 与 `data-state=warning/done` 均未变（`ui-workspace` / `ui-primitives` 该部分 rc.2→rc.3 无 diff）；`body[data-ds-dark-theme]` 仍由 boot 脚本 + ThemePresenter 写入。
- **首帧与 spinner**：boot 页 6 个 `--dsw-*` 全在 `BOOT_TOKENS` 内（含 spinner 环 `border-l2`、进度弧 `brand-primary`），rc.3 构建 CSS 与 rc.2 逐字节相同；`webserver/index-inject` row 形状、ui-theme `{prepend:true}` 顺序与 presenter 覆盖机制未变。
- **Host 集成未变**：`Config` / `configForms`（volatile 投影、`mutate` / `snapshot`、`writable`）、`locale`、`slots`（`settings.section` / `shell.overlay`）与 HMR 传输在 rc.3 均无变化；`engines.dsh` 区间无需调整（rc.3 满足，见 [assessment.md](assessment.md) 2026-10-24 注记）。
- **已知上游小瑕疵（非阻塞）**：rc.3 新右侧栏「更多工具」图标（`ui-sidebar-right/.../GuideMoreIcon.tsx`）硬编码 `stroke="#A6B2C7"`，浅色档对比仅 1.76–2.04:1；这是 DSH 自身字面量、不走 token，上游改 `currentColor` 即消失，插件暂不做 DOM 特例。

### 2026-10-30 rc.5 复核（无实现改动）

DSH Desktop 自动更新到 `0.2.1-rc.5`（`app.asar` 内 `dsh-desktop-runtime` 与全部 `@deepseek-ai/*` 包均为 rc.5；Node 24.21.0 / pnpm 11.28.5）。上游 release notes：rc.3→rc.4 只有「ACP 模式诊断输出混入 stdout」修复，rc.4→rc.5 只有「优化对话中思考内容的展示效果」（`ui-chat` 的 `ReasoningRow` 剥离 `<signature>` 块）。逐项复核结论：

- **token 层逐字节不变**：安装包 `@deepseek-ai/dsh-client-ui-theme/lib/client.js` 的 SHA-256 `acaf3e03…` 与 rc.3 安装包完全相同（仍是 8 张样式表 / 206 个颜色 token）；`node scripts/extract-theme-tokens.mjs --from <rc.5 client.js> --check` 通过，`reference/token-inventory.*` 无需重生成。
- **渲染层 bundle 逐字节不变**：`dsh-web-frontend/dist/assets/index-BXV-oxvX.js`（SHA-256 `0f3fc6b8…`）与 `index-BNYAYEM7.css` 和 rc.3 相同，`markdown` 容器（含 `data-markdown-variant`）、`[class*="tableScroll"]` / `_tableScroll_*` 与 `.md-table-wide` 的 DOM 形状不变；真机进程实际加载的就是这两个文件（`dsh-app://app/assets/…`）。`dsh-client-ui-chat` 的 diff 只有 rc.5 的 reasoning 文本处理，表格 / markdown 样式未动。
- **会话行锚点不变**：`[role="treeitem"][data-row-key^="session:"]` 的树行（`dsh-client-ui-workspace/lib/client.js` 与 rc.3 逐字节相同，SHA-256 `bafd2d6e…`，`_time` / `_iconButton` / `_pinIndicator` 后缀都在）、`data-state` 状态点与 `_dot_*`（在逐字节相同的 web-frontend bundle 里）均未变。真机 25 行会话实测：`done` 行底色 = `bg_green`、状态点 = `green`，选中行 = `bg_blue`（§15），与 1.2.0 行为一致。
- **集成点未变**：`theme.overrideTokens`（rc.5 的 ui-theme 与 rc.3 逐字节相同）、`configForms`（`dsh-settings` / `dsh-client-ui-settings` 只有版本号变化）、`slots` 的 `settings.section` / `shell.overlay`、`locale.register` 与 `webserver/index-inject`（`dsh-host-webserver` / `dsh-desktop-host` / `dsh-host-frontend-static` 未变）均在；`@deepseek-ai/schemastery` 仍为 3.18.5、`cordis` 4.0.5。设置页 client bundle 的差异是 CSS-modules 哈希重排、版本号与一处 developer-tools 开关埋点；插件管理页新增 `pluginNavigation.openList`；均不涉及本插件用到的接口。
- **真机复核**：Desktop 窗口（rc.5）body 内联 token 生效（`--dsw-alias-bg-base #333C43`、`--dsw-alias-label-primary #D3C6AA`、`--dsw-alias-brand-primary #83C092`，dark·soft），6 张 `<style data-plugin-css>` 样式表全部挂载（settings / color-mode / selection / active-session / table-resize / theme-spotlight）；`window.__EVERFOREST_BOOT__ = { version: 1, light: 'hard', dark: 'soft' }`，boot 脚本读取的 `html[data-ds-theme-source]` / `body[data-ds-dark-theme]` 仍在原位；控制台无插件报错。
- **`engines.dsh` 无需调整**：`>=0.2.1-rc.2 <0.3.0-0` 已覆盖 rc.5，不抬高下限。
- **既有上游瑕疵（非本次新增）**：若干组件引用了 ui-theme 未声明的别名（如 `--dsw-alias-fill-l1` / `--dsw-alias-bg-layer-4` / `--dsw-alias-label-quaternary`），rc.3 的 web-frontend 里已如此，属 DSH 自身未定义的自定义属性，不走覆盖层、插件不做特例。

### 2026-11-06 0.2.2-rc.1 复核（token 扩展 + 导航图标迁移）

DSH Desktop 已升级到 `0.2.2-rc.1`（`app.asar` 根与全部 `@deepseek-ai/*` 包均为 rc.1；npm 11-04 发布，本机 11-04 17:30 安装）。上游 release notes 与插件相关的有：手机 / 平板适配、聊天文本引用、统一右键菜单、**插件设置页导航图标 API**、设置导航深色 hover 修复、桌面更新提示改为窗内视图、侧栏拖动预览、新语言、插件管理页富文本 / 更新、Trajectory 改造等。逐项复核结论：

- **token 层扩展（唯一契约变化）**：安装包 `@deepseek-ai/dsh-client-ui-theme/lib/client.js` 重新提取为 8 张样式表 / **217** 个颜色 token（82 static + 114 alias + 10 specific + 11 shiki；rc.5 为 206）。新增 12 个：`--dsw-static-neutral-bluish-55/90/310`、`--dsw-static-violet-400/600`、`--dsw-alias-illustration-background/backing/detail/inset/shadow/surface`、`--dsw-alias-state-done-primary`；删除 `--dsw-specific-sidebar-nav-item-hover`。已补映射并重生成 `reference/token-inventory.*`（提取 SHA-256 `12f3c67bbd1643eade93e6cc8ece4257b7d458f098d465c4c79f351fd16e79b5`），计数口径见 §4 的 2026-11-06 修正。
- **新增 token 的实际消费方**：`dsh-client-ui-schedule` 的 `ScheduleEmptyIllustration`（自动化任务页空态插图，6 个 illustration token）与实验性 `forge` 插件（violet-400 / state-done-primary）；核心 UI 没有其它引用。
- **设置导航行结构变化（本次唯一必须改的 UI 集成）**：0.2.2 的 `ui-settings-general` 把导航行改成 `button > span.navIcon > svg` + `span.navLabel`，并新增官方槽位 `settings.section.icon`（`kind: list`、`scope: root`、`inline: true`；注册项 `id` 必须等于目标 section id，组件收 `{ size, active }`）。旧 DOM hack 的 `[marker] > svg` 只匹配直接子级，导致齿轮与松树同时显示（真机截图：Everforest / 插件市场 / 通知提醒三行都是双图标）。已改为注册官方槽位（`src/nav-icon.js` 只保留组件，接线在 `src/client-entry.js`），DOM hack、样式表与 observer 删除。
- **渲染层 bundle 变化**：`dsh-web-frontend/dist/assets/index-BgUyXZcc.js` / `index-lh_YM6sT.css`（rc.5 为 `index-BXV-oxvX.js` / `index-BNYAYEM7.css`）均重新构建；逐项确认 `[class*="markdown"]` / `data-markdown-variant`、`[class*="tableScroll"]` / `.md-table-wide` / `tableFill`、`[class*="fileLink"]`、`task-list-item`、`[data-state="done"/"warning"]` 与 `data-chat-node-key` / `data-conversation-session` 锚点仍在。
- **会话行 / 聊天**：`ui-workspace` 的 `_time` / `_iconButton` / `_pinIndicator` 后缀、`[role="treeitem"][data-row-key^="session:"]` 与 `ui-chat` 的 `data-chat-node-key` 均在；新增的右键菜单、聊天引用、文件预览等 UI 只用既有 token（右键菜单真机实测为 Everforest 配色）。
- **集成点未变**：`theme.overrideTokens` / `getTheme` / `setTheme` / `publish` / `theme/change`、`configForms`、`settings.configure({ auto: false })`、`locale.register`、`slots` 的 `settings.section` / `shell.overlay`、`webserver/index-inject` 行形状均在；`engines.dsh` 区间 `>=0.2.1-rc.2 <0.3.0-0` 仍覆盖 0.2.2-rc.1，不抬高下限。
- **真机复核**：Desktop（0.2.2-rc.1）token 生效（`--dsw-alias-bg-base #FFFBEF`、`--dsw-alias-label-primary #5C6A72`、`--dsw-alias-brand-primary #35A77C`，light·hard；该值属 2026-11-06 当时口径，现行品牌色为 `statusline1`），5 张常驻样式表 + 设置页样式表（当时共 6 张）挂载，`window.__EVERFOREST_BOOT__ = { version: 1, light: 'hard', dark: 'soft' }`，设置页 6 档色卡正常，控制台无插件报错；修复后设置导航行只剩松树（§19）。
- **升级影响**：主题层无需改动；token 补齐与导航图标迁移属于本次适配。`engines.dsh` 不变，旧宿主（0.2.1-rc.x）仍可用主题，只是设置导航回退默认齿轮。

### 2026-11-13 0.2.2-rc.2 复核（token 244 + JSON 树 / 上传槽映射 + 提取器修复）

DSH Desktop 已升级到 `0.2.2-rc.2`（`resources/app.asar` 的 `dsh/package.json` 与全部 `@deepseek-ai/*` 均为 rc.2）。上游 release notes 与插件相关的有：自定义主题对卡片 / 计划 / 任务的配色覆盖、菜单定位与浮层、暗色文件树浮层、侧栏共用滚动区、右键菜单、聊天代码差异着色、会话首页动画等。逐项复核结论：

- **token 层扩展（唯一契约变化）**：244 颜色 token（82 static + 138 alias + 13 specific + 11 shiki），与 rc.1 的 217 逐项比对为 **+27 / −0 / 改值 0**。已显式补 9 条（JSON 树 7 + 附件上传槽 1 + 2026-11-13 补的 composer `label-on-color` 1），其余 18 条按 `INHERITED_TOKEN_NAMES` 继承；`reference/token-inventory.*` 用 rc.2 产物重新生成（SHA-256 `fdfc460e70de24a188c4ef357634357ae8cf69b15fe0a58595fcbf4b5e1a89e8`），`contrast.md` 重新生成（覆盖 232 条 = 226 颜色 + 6 辅助）。映射细节见 §4 的 2026-11-13 修正。
- **渲染层锚点未变**：`[class*="tableScroll"]`（实测 `_tableScroll_13jw0_199 _tableFill_13jw0_252`）、`[class*="markdown"]`、`data-chat-node-key`、菜单 `selected`、设置导航 `[data-shortcut-modal="settings"]` + `nav button[aria-current="true"]`、`_userStack` / `_bubble`、`headline` / `fishHitbox`、`projectText` / `folderActive` 均仍在；`settings.section.icon` 槽位、`shell.overlay`、`settings.general.item`、`webserver/index-inject`、`theme.overrideTokens` / `publish` / `theme/change` 未变。新出现的 `_tableFill_*` 只是表格底色填充，不影响既有规则。
- **rc.2 不再渲染 `selectedFill`**：菜单选中项改为在行上直接画底（实测 `_item_70kcw_173 _selected_70kcw_308`，底 `#93B259`、字 `#FFFBEF`，`_itemIcon_` / `_itemLabel_` 也被 `MENU_INK_TOKENS` 改对）。两条子元素规则与导出删除，颜色不变（§21）。
- **新增 token 的消费方**：`deliverables` / `plan` / `schedule`（card-*）、`conversation`（chart-*、`label-on-color` 的发送 / 终止按钮）、`workspace` / `schedule`（hovercard-*）、`sidebar-right`（guide-hero / sidebar-right-flash）、`attachment`（file-upload-track / `label-on-color` 的失败删除按钮）、`agent-preset`（border-selected）、`trajectory`（json-tree-* / trajectory-accent）、`theme`（tooltip-label / toast-action）。
- **2026-11-13 补记（composer 发送 / 终止按钮图标）**：用户反馈深色档「发送和终止的按钮里面的图标变色了」，截图取色实测图标 `#D3C6AA`（深色档 `fg`）对绿底 `#A7C080` 仅 1.18:1。原因是 `--dsw-alias-label-on-color` 原本继承 `var(--dsw-static-neutral-bluish-00)`，而 static 层把它锚定成各 scheme 的最亮墨；该 token 已改为显式字面白 `#FFFFFF`（详见 §4 的 2026-11-13 补充修正与 §12 之后的门槛 G22）。
- **工具链**：`scripts/extract-theme-tokens.mjs` 同时支持 rc.2 的模板字符串编码与旧的 region + JSON 编码；`scripts/extract-asar-package.mjs` 先剔除 asar header 的 NUL padding 再 `JSON.parse`。`node --test` 全绿，palette / build / contrast 三项 `--check` 全绿。
- **真机复核**：Desktop（0.2.2-rc.2）13 张 `dsh-everforest/*` 样式表挂载，`window.__EVERFOREST_BOOT__ = { version: 1, light: 'hard', dark: 'soft' }`，控制台只有 favicon 404；会话表格边框、设置导航选中行（`#93B259` / `#FFFBEF`）、菜单选中、聊天气泡（`#93B259`）、首页鲸鱼与标题、工作区目录名均为主题色；右侧栏新面板面板底 `#FFFBEF`、栏底 `#F9F6E6`，与主区口径一致。
- **升级影响**：`engines.dsh` 不变（`>=0.2.1-rc.2 <0.3.0-0` 覆盖 rc.2）；主题主体无需改动，token 补齐与死规则清理属于本次适配。

### 2026-11-15 0.2.2-rc.3 复核（token / 锚点均无破坏性变化）

DSH Desktop 已升级到 `0.2.2-rc.3`（`window.__DSH_BOOT__.release.version` = `0.2.2-rc.3`、`commit` `6b729fe`）。本轮新增的三个样式表按 rc.3 产物校准，逐项复核结论：

- **token 层未变**：`node scripts/extract-theme-tokens.mjs --from <rc.3 的 ui-theme/lib/client.js> --check` 通过，仍是 244 个颜色 token，`reference/token-inventory.*` 无需重生成。
- **三个新样式表的锚点在 rc.3 都在**：`[data-conversation-scroll]` 与 `markBusy` / `markUnloaded`（`ui-chat` 的 `ChatView.module.css` / `TurnNavigator.module.css`）、`data-state="ongoing"`（会话行 `StateDot`）、`[data-question-key]` / `[data-option-row]` / `_checkboxChecked`（`ui-user-questions` 的 `QuestionComposer`）、`[data-question-reply]`（`QuestionReplyView`）。
- **`[data-command-input]` 在 rc.3 找不到**：包源码与 web-frontend bundle 都没有这个属性（运行时 DOM 只有 `data-composer-input`），`src/chat-bubble.js` 的第三条锚点在 rc.3 命不中；该规则不产生任何样式，保留作后备，但不再当作已验证的契约。
- **真机复核**：Desktop（0.2.2-rc.3）16 张常驻样式表挂载（设置页未打开，其样式表按需挂载，全部生效共 17 张），`window.__EVERFOREST_BOOT__ = { version: 1, light: 'hard', dark: 'soft' }`，聊天气泡实测 `#93B259` + `#FFFBEF`，token 覆盖层生效。
- **升级影响**：`engines.dsh` 不变（`>=0.2.1-rc.2 <0.3.0-0` 覆盖 rc.3）；旧宿主仍可用，新锚点命不中时只是没有对应样式。

### 2026-12-13 0.3.0-rc.1 复核（token 247 + 三处新界面适配 + 复选框单勾；同日晚补记时间线与两处标记漂移，见 §60）

DSH Desktop 已从 0.2.2-rc.5 跨到 **0.3.0-rc.1**（`cordis_inspect` 的 Host `Runtime.getVersion` = `0.3.0-rc.1`；`app.asar` 内全部 `@deepseek-ai/*` 包均为 rc.1，共 390 个，含 src/）。这是 0.2.x → 0.3.0 的 minor 升级，客户端架构换了一代，但主题层没有破坏性变更。逐项结论：

- **契约变化只有 token 计数**：颜色 token **244 → 247**（82 static + 141 alias + 13 specific + 11 shiki，+3 / −0 / 改值 0），新增 `--dsw-alias-appearance-selected-fill/-border` 与 `--dsw-alias-bg-presentation-stage`。三条按继承会落到「选中与未选中同色」（1.00）和浅色档中灰舞台（`#5c6a72`），因此按 §4 的 2026-12-13 修正显式接管（选中描边 = 强调绿，舞台 = `#1E2326`）。`reference/token-inventory.*` 用 rc.1 产物重新生成（SHA-256 `5d34c3bd…`），`reference/contrast.md` 覆盖 240 个 token。
- **CSS 投递机制换代（对第三方插件是加法式）**：rc.1 的 Web 前端从「单 bundle + 静态 CSS」改为「按包 `lib/client.js` + `meta().stylesheets` 资源表」，由 `dsh-client-ui-renderer` 的 `DocumentStyles` 统一安装（`<style data-plugin data-path>`），前端外壳 CSS 从 92 KB 降到 4.2 KB。第三方插件的 `document.head.appendChild(<style>)` **仍受支持**（`meta` 可选、渲染器只管理自有节点、`__unstable_enable_client_isolation` 默认关闭且只作用于 `meta.stylesheets`），本插件 6~17 张手挂样式表的路径不变；唯一机制风险是 DSH 主题 8 张表的安装时机从「各模块激活时」变为「全部插件 apply 之后」，等特异性规则的层叠顺序反转 —— token 覆盖走 `body` 内联不受影响，元素规则以真机取色复核（见下）。
- **渲染锚点全部存活**：`src/css-utils.js` 的 26 个 `DSH_ANCHORS`、内联 `data-*` 契约（`data-chat-node-key` / `data-question-key` / `data-question-reply` / `data-option-row` / `data-conversation-scroll` / `data-shortcut-modal="settings"` / `data-row-key` / `data-plugin-update` / `data-market-entry` 等）与 24 个 `[class*="…"]` 片段在 rc.1 全部命中；CSS-module 生成格式仍是 `Hash_localName`，部分组件迁入新包 `dsh-client-ui-primitives` 后哈希前缀变了，但插件从不钉前缀。新增的 slot root（`[data-slot-factory]` / `[data-slot-item]` / `[data-slot-children]`）统一 `display:contents`，逐条核对的 7 条直接子 / 兄弟链（更新弹窗、`tableScroll > table`、市场卡片、会话行标题、选中行 span、悬停卡 `:has()`）**无一被插层**。
- **语义破点一：共享 `Checkbox` 改自绘**（0.3.0-rc.1 起 `appearance:none` + `<span class="_mark">` 里的 12px SVG 勾）。插件 `src/form-checkbox.js` 自绘的 `::after` 与它叠成双勾，且插件的 `appearance:none` 会盖掉 DSH 的 `@media (forced-colors: active)` 原生回退。已改为隐藏 `_mark`（用多一个属性选择器提升特异性，不用 `!important`）、保留自有单勾，并在 `forced-colors` 下把自己切回 `appearance:auto` 且隐藏自绘勾；0.2.x 宿主没有 `_mark` 时行为不变。
- **语义破点二 / 三：真机复核补记（同日晚）**——本轮初版只核对了「类片段存活」，漏掉两处**标记形态**变更，由用户的两张真机截图暴露，见 §60：① 会话标题改为 `MarqueeText`、hover 时给内层 span 加 `transform`，把 §42 打在标题单元上的 `background-clip: text` 扫光裁成空，标题在 hover 时整块透明；② 运行中状态环从 `<svg data-state="ongoing">` 改成 `<span data-state="ongoing">`，§49 的 `svg[…]` 选择器落空、环退回中性灰。同时新增的 `dsh-timeline` 面板用 `--dsw-alias-link` 与 `--dsw-alias-chart-messages` 两个 token 画强调（本主题都解析成蓝），已按 §60 在面板作用域内改指主题绿。教训：升级复核要看**元素类型 / 属性**而不只是类名片段，动画类改写（marquee、transform）会改变 CSS 的裁切 / 层叠语义。
- **新界面盘点**：Client 包 70 → 85（+17 / −2）。其中 `ui-primitives` / `ui-slots` / `ui-dockkit` / `ui-react` 只是从静态链接改为 `immediately` 动态包（不是新 UI）；真正的**新界面 8 个**（连接器、连接器账号徽标、执行主机、Office 只读预览、朗读、会话面板、远程连接设置、slots 检查器）里 **7 个 100% 走 `--dsw-*`**，自动跟随主题；唯一例外是 `dsh-client-remote-connection` 的**匿名登录 / 配对页**（独立文档、25 处写死 `light-dark(#…)`、不加载 Client boot），主题 Client 半部够不到，属 DSH 自身登录墙，记为**接受边界**。删除的 `ui-settings-plugins` / `ui-settings-plugin-inventory` 已并入 `ui-plugin-manager`（`settings.section.view` Factory），插件对这两页没有任何选择器假设。
- **官方升级指南已读**：rc.1 把 `docs/upgrade-guide/` 打进 npm 包与 Desktop asar（`dsh/node_modules/@deepseek-ai/dsh/docs/`，不是 `dsh/docs/`），rc.5 → rc.1 跨 6 个版本目录共 **92 条**。与主题强相关的 12 条逐条核对：React 19（插件只用 `createElement`/`useState`/`useEffect`/`useRef`/`useSyncExternalStore`，不受影响）、新增 `useTheme` 标准 prop（插件是主题提供方，不注入私有主题源）、三种 slot DOM root（无插层）、`contextMenu.button`/`hero.brand.mark` 去 `className`（插件不用）、通用设置行 slot 迁移（插件用自己的 `settings.section`）、面板 indicator 插槽移除、chat node `usePresentation`、`ui-rewind` 移除、`ctx.emit` 错误聚合 —— **0 条造成主题失效**。
- **加载契约 / 清单 / API 未变**：`window.__ModuleLoader__.load({id, factory})` 旧写法有效（新增可选 `deps/meta/provides`）；`dsh.client.platform: "web"` 仍是必需值，`dsh.client.inject` 仍是裸包名（不能带 `/client`，缺失名静默忽略），现有 `ui-theme / locale / ui-settings` 三行有效；`manifestVersion: 1` 运行期不校验；`cordis.patch.yml` 的 `insert / id / name` 语义未变（`id: everforest` 仍是 settings 命名空间）；`settings.configure({auto:false}, ctx.fiber)`、`webserver/index-inject` 行形状、`ctx.theme`（overrideTokens / getTheme / setTheme / theme/change）、`configForms`、`slots`、`locale` 在两版逐字节 / 语义一致。rc.1 的 `require` 静态基线变化（`react` 改由 `dsh-client-ui-react` 行提供）不影响默认组合。
- **`engines.dsh` 不变且已通过**：判定用 `semver.satisfies(..., { includePrerelease: true })`，实测 `>=0.2.1-rc.2` 对 `0.3.0-rc.1` 为 true（2026-11-18 去掉的 `<0.3.0-0` 上限若还在会拒绝 rc.1，说明该决定正确）。
- **真机复核**（0.3.0-rc.1 Desktop）：Host 行 `include:everforest`（`status: "schema"`）已挂载；Client slot 树里 `settings.section` 的 occupant `{ registrant: "dsh-everforest", id: "everforest", order: 25, active: true }`；`Theme.listTokens` 列出插件 overlay + 兼容别名；窗口截图取色画布 `#FFFBEF`、侧栏 `#F9F6E6`、选中行 `#93B259`、正文 `#5C6A72`、气泡纸 `#E9EECC`（light·hard 口径），与设计值逐项吻合。
- **升级影响**：主题主体无需改动；本轮适配 = token 247（含 3 条新 token 的显式取值）+ 复选框单勾 + 清单/文档/工具链。`engines.dsh` 不变，0.2.1-rc.x 仍可用（新 token 与新界面退回 DSH 原生色 / 原生复选框）。
- **门禁**：`node --test` 414/414；palette / build / contrast / token-inventory 四项 `--check` 全绿。
- **未验证 / 接受边界**：① 层叠顺序反转对「等特异性元素规则」的可见影响未逐屏目检（主界面已取色）；② 主题设置页是否也以「第二个宿主」出现在 Plugins → dsh-everforest 详情（`settings.section.view` 是「wherever a surface shows it」）待实测；③ 匿名登录页拿不到主题 token；④ 官方 92 条中其余 80 条仅按索引摘要分流（属 Host / 会话 / 模型 / CUA / Forge，与本插件无关）。

### 2026-12-26 0.4.0-alpha.1 复核（token 与锚点不变；补 CodeMirror 文件预览语法高亮）

DSH Desktop 已从 0.3.0-rc.1 跨到 **0.4.0-alpha.1**（`cordis_inspect` 的 Host `Runtime.getVersion` = `0.4.0-alpha.1`；`@deepseek-ai/*` 共 389 个包）。读取安装包自带四段升级指南（`v0.3.0-rc.1` → `v0.3.0-rc.2` → `v0.3.0-rc.3` → `v0.3.0-rc.4`，共 30 条）：没有一条涉及主题 token、`settings.section`、slots、locale、`configForms` 或 `webserver/index-inject`；Cordis 监听选项改对象的条目未命中（插件只传 handler）。

- **token 契约未变**：从 0.4.0-alpha.1 的 `ui-theme` 提取仍是 247 条（82 static + 141 alias + 13 specific + 11 shiki），`sourceSha256` `5d34c3bd…` 与清单一致，`extract-theme-tokens --check` 通过；`ui-theme` 的 `client.js` / `index.js` 与 rc.1 文本一致（除换行符）。`theme` API 与主题 DOM presenter 未变。
- **锚点 / 接口仍全在**：`DSH_ANCHORS` 的每个属性 / 类片段、内联 `data-*` 与 `[class*="…"]` 片段在新构建里仍命中；`settings.section` / `settings.section.icon` 两个 slot 的 occupant 为 `active: true`，Host `include:everforest` 的 Config schema 仍在；`configForms.get` / `subscribe` / `getSnapshot` / `mutate`、`settings.configure`、`webserver/index-inject` 行形状与 `schemastery.volatile()` 未变。`engines.dsh >=0.2.1-rc.2` 仍满足（判定带 `includePrerelease: true`）。
- **新界面**：新增 `dsh-client-ui-code-viewer`（CodeMirror 只读文件预览）、`dsh-client-ui-worktree` 等；全仓源码引用的 `--dsw-*` / `--shiki-*` token 名集合与 rc.1 完全相同（无新增 token 缺口）。删掉的 workflow / Ralph 等与本插件无关。
- **唯一需要补样式的地方**：文件预览切换到 CodeMirror 6 后，其 `HighlightStyle` 是写死的 GitHub Light / Dark Default 配色，不读 `--shiki-*`。已新增常驻样式表 `src/code-viewer.js`，把 11 类语法 span 改回 Everforest 色板；类名、映射与验收见 §61。
- **验收**：`node --test` 424/424；palette / build / contrast / token-inventory 四项 `--check` 全绿。`Theme.listTokens` 281 条 = 覆盖 240 + 兼容别名 41，集合相等；浏览器 harness 用真实 `ui-theme` + `code-viewer` bundle 读到 light / dark 的 11 类 computed color 全部等于调色板值。
- **未验证 / 范围**：没有整窗截图取色（0.4.0-alpha.1 的 Web 端 Chrome 需要登录，cua 授权超时）；验证以运行时 inspect + 浏览器 harness 计算值为准，未逐屏回归 0.4.0-alpha.1 的新界面。

### 2026-12-30 0.4.1-alpha.1 复核（token 247 → 248；引用条 / 外链 / 圆角三处适配）

DSH Desktop 已从 0.4.0-rc.2 升到 **0.4.1-alpha.1**（`cordis_inspect` 的 Host `Runtime.getVersion` = `0.4.1-alpha.1`）。读取安装包升级指南 `v0.4.1-alpha.1` 共 17 条：Cordis bail / FiberError / fiber liveness / file creation mode / inbox admitting / session modes / cua-preset-tools / DeepSeekAccount 凭据 / pi-ai 模型目录等，没有一条命中本插件源码（插件未使用 `bail` / `serial`、`CordisError`、`fiber.uid` / `assertActive`、`agentPresets`、`SessionSnapshot` 或 Remote 二进制结果）。

- **token 契约 247 → 248**：新增 `--dsw-alias-markdown-quote-bar`（light `neutral-bluish-300` / dark `neutral-bluish-700`）；`--dsw-alias-markdown-inline-code` 的上游声明值从 `neutral-50` / `neutral-800` 改为 `neutral-150` / `neutral-700`，本插件本就显式映射，不受影响。`--dsw-alias-markdown-quote-bar` 显式映射为 palette `fg.green`，`EXPECTED_COUNTS` 改为 248（alias 142），`token-inventory.*` 重新生成（SHA-256 `1cbfdcde…`）。
- **引用条**：DSH 0.4.1 把引用条从 `blockquote { border-left: 2px solid label-caption }` 改为 `blockquote::before`（3px 圆角条，`background: var(--dsw-alias-markdown-quote-bar)`）；`src/color-mode.js` 增加 `blockquote::before { background-color: var(--everforest-color-quote) }`，旧 `border-left-color` 规则保留兼容旧宿主。
- **Markdown 外链**：DSH 0.4.1 的 `.markdown a` 改为 `color: inherit` + 实线下划线（不读 `--dsw-alias-link`）；color-mode 新增受守卫的 `linkExternal` 角色（`fg.blue`，全 markdown 表面 ≥3:1，与 h5 同值）及 `a:not([class*="fileLink"])` 规则，外链恢复主题链接蓝；`fileLink` / `fileMention` 在 0.4.1 渲染为 `button`，继续由 `linkInternal` 的 aqua 规则处理。
- **圆角**：0.4.1 的 `ui-theme` 新增 `corner-shape.css`（`*, *::before, *::after { corner-shape: superellipse(1.5) }`，`--dsw-corner-radius-scale: 1.3889`）并改写 `--dsw-radius-*` 为缩放后的值；插件自绘的胶囊 / 圆点 / 药丸形状补 `corner-shape: round`，共 9 处（chat-bubble 3、workspace-tree 3、settings-page 1、dev-panel 2、turn-rail 1）。
- **锚点与集成点**：`DSH_ANCHORS` 各选择器在 0.4.1-alpha.1 的对应包里均仍命中；新增的 `data-inbox-admitting` / `data-loose` 等标记不破坏现有规则；CodeMirror 的 11+11 个语法类名未变（`ui-code-viewer` 的差异只有 CSS module 哈希）；`ui-theme` 的 `overrideTokens` / `theme/change` 语义未变。
- **验收**：`node --test` 441/441；palette / build / contrast / token-inventory 四项 `--check` 全绿；对比演示页（`.tmp/dsh-0411-demo/`）用 1.7.8 真实 token / color-mode 输出验证了引用条、圆角与外链的当前 / 修改后效果。

## 13. 2026-10-23 0.4.0：色彩模式（中彩；2026-10-24 起默认提供、无开关）

> 前置：方案 0 样张（`.tmp/color-mode-preview/`，四列「关闭 / 轻彩 / 中彩 / 浓彩」× 6 变体，用真实 token 值复刻聊天区与会话列表）于 2026-10-23 经用户目检，选定**中彩**一档并确认初版范围。初版（h1–h3 + 表格 + 会话行）落地后用户验收反馈「还行」，随即要求把标题扩展到 h1–h6、并参考 Obsidian **Everforest Enchanted**（[FireIsGood/obsidian-everforest-enchanted](https://github.com/FireIsGood/obsidian-everforest-enchanted) 的 `theme.css` @ `bdd7ac7`，MIT）补齐富文本角色；扩展轮与初版同日完成。评估、参考与取舍过程见 [`assessment.md`](assessment.md) §14 / §15；样张截图见 `.tmp/color-mode-preview/shots/`（初版）；富文本扩展的预览页与截图在同一目录下另行生成（`rich.mjs` / `shots-rich/`，均为本地留档、不入库）。

> **2026-10-24 更新（口径变更）**：色彩模式改为**默认提供、没有设置开关**——设置页的色彩模式区块（标题 / 说明 / `role="switch"` 开关 / 5 个强调色装饰片）全部移除，状态与 Host `Config` 回到两个强度，`<html>` 上的 `data-everforest-color-mode` 恒为 `on`（仅作作用域锚点）。本章 13.1 / 13.4 / 13.6 中「实验性 / 设置页开关 / `colorMode` 字段 / 关闭零差异」等表述是 0.4.0 发布时的史实，**现行契约以 §13.9 为准**；13.2 / 13.3 / 13.7 / 13.8 里的 CSS 规则、角色色值与对比度门槛不受影响（token 层与色值零改动）。

### 13.1 范围（2026-10-23 用户确认，两轮）

**初版（第一轮，用户目检后确认）**

| 项 | 结论 |
|---|---|
| 标题 | 只做 h1–h3 分级色；h4–h6 暂不做 |
| 特殊格式 | 加粗 / 斜体 / 链接 / 行内 code 文字 / 引用文字 / 代码块保持单色（链接与行内 code 芯片本来就是彩色 token） |
| 表格 | 做表头色带 + 隔行斑马纹；彩色边框不做（彩色边框要达到 3:1 会被压成灰绿，失去意义）；2026-10-27 起补中性色阶的外框 + 列分隔线（§18） |
| 列表 / 引用 / 分隔线 / checkbox | 做（marker、引用左条、hr、checkbox accent 用 aqua） |
| 会话记录 | 「待确认」行（含待审批 / 计划待审 / 待回答）与「已完成未查看」行给**整行淡色底** + 状态点换色；「运行中」不上色 |
| 浅色档 | 接受被对比度守卫压暗的「淡彩」 |
| 定位 | 实验性增强，默认开启（可在设置页关闭）；DSH 升级后需回归 |

**扩展轮（用户验收初版「还行」后追加，参考 Enchanted）**

| 项 | 结论 |
|---|---|
| 标题 | h1–h6 依次 `red` / `orange` / `yellow` / `green` / `blue` / `purple`（Enchanted 的逐级标题语义；h1–h4 是大号 / 加粗文本按 3:1，h5–h6 与强调文字同档，见 13.3） |
| strong + em | `purple`，两者同色（与 Enchanted 的强调语义一致）；标题内的 strong / em 用 `color: inherit` 保持标题色 |
| 行内 code 文字 | `blue`，落在 DSH 的蓝底 inline-code 芯片上，按芯片底色单独守卫 |
| 内部文件链接 | `aqua`（`[class*="fileLink"]`）；外链继续用官方 `--dsw-alias-link` token（header-blue） |
| 删除线 / 已完成任务 | `label-tertiary`（`del` 与 `li.task-list-item:has(input[type=checkbox]:checked)`）；刻意弱化，不参与对比度门槛 |
| 引用块 | 左边框仍 aqua，另加 aqua 8% 淡底 + 右侧 12px padding / 右圆角（给淡底留白）；2026-11-15 起条与淡底都改主题绿（§43） |
| 表格 | 表头绿色带 14%、斑马纹 6%、行 hover 10%，权重都按 `label-primary` ≥4.5:1 反推 |
| 复选框 | 深色档 `blue`（`#7FBBB3`，与行内 code / h5 同色系）；浅色档 `aqua` 绿（`#3f9779` 起，与列表 marker 同族；2026-10-30 用户目检后「深色的还行，浅色的用绿色试试」，试过「浅底深勾」后用户改口「还是用这种吧」，定回实心绿 + canvas 色勾）。DSH 的任务项复选框恒为 `disabled`，而 Chromium 对禁用控件忽略 `accent-color`、直接画原生灰框（2026-10-30 实测），所以改成重绘：选中为实心 accent + canvas 色勾，未选中为 accent 描边 + 淡底；同时去掉任务项多余的列表圆点（DSH 同时画 marker 与 checkbox）。2026-11-15 起深浅档统一取主题绿（§43） |
| 未扩展 | fenced code 块与外部链接保持既有 token 颜色；「运行中」仍不上色 |
| 定位 | 不变：实验性、默认开启（可关闭）、DSH 升级后需回归 |

> 两轮「定位」是 2026-10-23 当时的实验性口径：0.4.0 发布后同日曾把默认值改为开启；2026-10-24 又按用户要求**移除设置开关**，改为默认提供（见 §13.9）。

### 13.2 架构：token 层零差异 + 一段作用域 CSS

色彩模式**不改变任何 token**：`tokensFor(state)` 的输出与 0.3.0 逐字节一致，boot payload 也不变。新增的是客户端的一段样式与三个 `<html>` 属性：

- **`src/color-mode.js`**（纯 ESM，无 DOM / storage）：
  - `COLOR_MODE_ATTRS`：`data-everforest-color-mode`（本版恒为 `on`，只作样式表作用域锚点）、`data-everforest-light`、`data-everforest-dark`（各自 scheme 的强度）。
  - `colorModeRoles()`：6 变体 × **25 个角色色值**（2026-10-30 新增列宽提示线 `tableHandle`，直接取 `headerAqua`、不做文本守卫），全部由 `tokensFor()` 的表面值（`bg-base`、`sidebar-fill`、`label-primary`、`label-tertiary`、行内 code 芯片、代码块表面）+ `resolvePalette()` 的强调色实算并做对比度守卫（见 13.3）。
  - `colorModeDataset(state)`：Client 写到 `document.documentElement` 的属性映射。
  - `colorModeStyles()`：静态样式表 = 6 个自定义属性块 + **49 条元素规则**（27 条变量驱动 + 22 条字面规则：标题内强调色 `inherit`、引用块右内边距 / 圆角、§13.8.1 的 6 条深色 warn 反相，2026-10-27 的 8 条表格框与 2026-10-29 的 2 条表格滚动条 literal 规则（§18.1 / §18.3），2026-10-30 的 3 条任务列表复选框字面规则：去圆点、重绘方框、`::after` 勾，2026-11-10 的 1 条宽表滚动条下沿线规则（§18.1）），共 **55 条**规则（0.4.0 时为 40 条），全部以 `html[data-everforest-color-mode="on"]` 开头；深浅色由 `body[data-ds-dark-theme]` 区分（DSH ui-theme 在 boot row 写 body 属性），强度由 `<html>` 上的两个 data 属性选择。
- **`src/client-entry.js`**：`applyLayer()` 在 token 层之外同步 `<html>` 属性（色彩模式没有开关，不再有「切换模式」动作；CSS 与 token 层彻底解耦）；一个独立的 `ctx.effect` 注入 `<style data-plugin="dsh-everforest" data-plugin-css="dsh-everforest/color-mode">`，与设置页样式 / slots / locale 完全解耦（设置 UI 不可用时色彩模式仍生效）。
- **作用域选择器**：
  - 聊天 Markdown：`[class*="markdown"]:not([data-markdown-variant="compact"])`（DSH 的容器类名是 CSS modules 哈希，但 `markdown` 子串保留；排除 compact 推理变体）。DSH 0.2.1-rc.2 / rc.3 / rc.5 的 markdown 正文容器**没有稳定 data 锚点**（rc.3 / rc.5 构建类名仍含 `markdown` 子串），这是本功能最脆弱的依赖（见 13.7）。
  - 富文本元素：h1–h6、`strong`、`em`、`del`、`:not(pre) > code`（行内 code）、`[class*="fileLink"]`（内部文件链接）、`li::marker`、`blockquote`（左边框 + 淡底）、`hr`、`thead th`、`tbody tr:nth-child(even) > td`（斑马纹）、`tbody tr:hover > td`（行 hover）、`ul.contains-task-list > li.task-list-item`（去掉多余圆点）、`input[type="checkbox"]`（重绘的复选框：accent 描边 / 淡底 + 勾，勾取 token `--dsw-alias-bg-base`：浅色档画布奶油、深色档深板岩，§51）、`li.task-list-item:has(input[type=checkbox]:checked)`（已完成任务淡化）。
  - 状态点：`[data-state="warning"]` / `[data-state="done"]`（StateDot 的语义属性，稳定）。
  - 会话行：`[role="treeitem"][data-row-key^="session:"]:has([data-state="warning"|"done"]):not([aria-selected="true"])`（`data-row-key` / `role` / `data-state` 都是稳定锚点；选中行不覆盖，hover 用单独规则加深）。**2026-10-24 晚更新**：选中行改由常驻的 `src/active-session.js` 上 `bg_blue` 底（不再「完全交还 DSH」），见 §15；本条 `:not([aria-selected="true"])` 保持不变，避免状态色盖掉当前行。

### 13.3 中彩取值与门槛

所有值都是**派生值**（守卫混合），不是上游调色板原值；默认层仍原样使用官方色。记 `ink = fg.fg`、`bg = bg-base`、`sidebar = sidebar-fill`、`chip = 行内 code 芯片底色`；markdown 文字面 = `[bg, band, zebra, tableHover, quoteBg]`（一段文字可能落到的每一个表面）。

| 角色 | 公式 | 门槛 |
|---|---|---|
| h1 / h2 / h3 / h4 | `guard(fg.red / orange / yellow / green, bg, 3)` | 大号 / 加粗彩色标题 ≥ 3:1（G9） |
| h5 / h6 | `guard(fg.blue / purple, markdown 文字面, 3)` | 强调文字 ≥ 3:1（G16） |
| strong + em（emphasis） | `guard(fg.purple, markdown 文字面, 3)`，标题内 `inherit` | 强调文字 ≥ 3:1（G16） |
| 行内 code 文字 | `guard(fg.blue, chip, 3)` | 对芯片底色 ≥ 3:1（G16） |
| 内部文件链接 | `guard(fg.headerAqua, markdown 文字面, 3)` | 强调文字 ≥ 3:1（G16） |
| 删除线 / 已完成任务（faint） | 直接取 `label-tertiary` | 刻意弱化，不设门槛 |
| marker / quote / hr | `guard(fg.aqua, bg, 3)` | 装饰（非文本）≥ 3:1（G10） |
| checkbox accent | 深色档 `guard(fg.blue, 文字面, 3)`；浅色档 `guard(fg.aqua, 文字面, 3)` | 装饰 ≥ 3:1（G10） |
| 列宽提示线（`tableHandle`） | 直接取 `headerAqua`（6 档同值 `#569D79`） | 不参与 G9–G16 文本门槛；`tests/color-mode.test.mjs` 钉住对表头色带 ≥ 2.5:1（2px 装饰线，见 §18.2） |
| 表格表头色带 | `safeTint(bg, fg.green, 0.14)` | 表头上的 `label-primary` ≥ 4.5:1（G11） |
| 隔行斑马纹 / 行 hover | `safeTint(bg, fg.green, 0.06 / 0.10)` | `label-primary` ≥ 4.5:1（G12） |
| 引用块淡底 | `safeTint(bg, fg.aqua, 0.08)` | `label-primary` ≥ 4.5:1（G12） |
| 「待确认」行底 | 浅色档：`readableRowFill(palette.bgYellow, palette.bg0, ink)`，再按 `ROW_WARN_SEPARATION = 3.5` 向 `fg.yellow` 加深；深色档：`mix(fg.yellow, bgDim, 0.22)` 的亮琥珀 + 深色对比墨（2026-10-24 两轮改色见 §13.8.1） | 行内 `label-primary` ≥ 4.5:1（G13） |
| 「已完成」行底 | 同上，取 `palette.bgBlue`（2026-11-08 起；此前为 `bgGreen`，见 §22），再向 `fg.blue` 加深到距侧栏 4.5 L* 或 4.5:1 门槛为止 | 同上 ≥ 4.5:1（G13） |
| 行底 hover | `readableRowFill(mix(fill, fg.yellow / fg.green, 0.16), palette.bg0, ink)`（向对应强调色混一档再守卫） | 同上 ≥ 4.5:1（G13） |
| 待确认 / 已完成状态点 | `guard(fg.orange / fg.green, [bg, sidebar], 3)` | 对内容底与侧栏底都 ≥ 3:1（G14） |

**为什么强调文字是 3:1（G16），不是 4.5:1**：浅色档的 Everforest 强调色本身达不到 4.5:1——以 light·soft 为例，`fg.purple` 对画布只有 2.55:1，按 4.5 守卫会把紫 / 蓝 / aqua 全部混成 `#5C6A72`（即墨色，颜色消失）；Enchanted 自身在浅色下同类文本也只有约 **2.6:1**。本实现把强调文字抬到 **3:1** 并保留色相（深色档本来就直接通过 4.5:1，守卫只在浅色档生效），同时**所有正文 `label-primary` 仍保持 4.5:1**（彩色表面按此反推权重）。这是「保留颜色」与「可读性」之间明确的一次取舍；被否决的两个极端见 [`assessment.md`](assessment.md) §15。

`safeTint` 从给定权重开始逐 1% 下调，直到表面上的 `label-primary` 满足 4.5:1；因此**浅色档的实际权重会低于深色档**。两个可观测后果（已知边界，非缺陷）：light·soft 的表格表头 / 斑马纹 / 行 hover 三种绿染收敛到同一档 `#efe7cb`；light·soft 的表格绿染仍接近画布。会话行底取 palette1 的 `bg_yellow` / `bg_blue`（done 2026-11-08 起由 `bg_green` 改为 `bg_blue`，见 §22.2），再经 `readableRowFill` + `liftRowFill` 按可见性下限向对应 `fg` 加深（warn 3.5 L* / done 4.5 L*，均为距侧栏步长；见 §13.8 / §13.8.1），hover 重新守卫，因此 light·soft 保住了黄 / 蓝底相；浅色档的明度差仍受 4.5:1 门槛压缩。light 三档的实测值全部贴着门槛（3.00–3.43），浅色档标题 / 强调文字因此明显偏 muted（h3 可能是橄榄色），属目检已接受的「淡彩」。

对比度由 `scripts/check-contrast.mjs` 的 **G9–G16** 硬门槛逐变体锁定；`docs/reference/contrast.md` §2f 有完整色值表与逐项实测值（G16 最弱项实测 3.00–3.03）。样张与实现共用同一组公式：`tests/color-mode.test.mjs` 把 6 变体 × 25 角色 = 150 个色值逐字节钉住（初版 15 角色来自 `.tmp/color-mode-preview/spec.json` 快照，扩展的 9 个角色按上表公式固定；2026-10-24 的四个会话行角色按 §13.8 重算并重钉）。

### 13.4 持久化与状态（2026-10-24 起：两字段口径）

> 0.4.0 发布时这里是「三字段」口径（state / Host `Config` / 缓存都带 `colorMode`）；2026-10-24 移除开关后回到两个强度，现行契约见 §7，变更记录见 §13.9。

- **Host `Config`**：只有 `light` / `dark` 两个 volatile 字段。旧 patch 里残留的 `colorMode` 键不是 schema 字段：schemastery 忽略未知键 → 校验通过、值不生效，插件也不会主动 unset（无需手改，见 §13.9）。
- **localStorage**：payload 为 `{ version: 1, light, dark }`，**`STATE_VERSION` 保持 1**；0.3.x 缓存同形沿用，0.4.x 带 `colorMode` 的旧缓存仍合法（多出的字段忽略、下次写入丢弃，不触发修复重写）。默认状态 `{ light: 'hard', dark: 'soft' }`。
- **写入**：选择强度一次原子写两个字段；「恢复默认」unset 两个字段；表单就绪前的选择排队补写；广播 / storage 事件 / 迁移播种都只含两个强度。
- **迁移**：`shouldSeed` 的「真实选择」判定为「非默认配对」（只比两个强度）；播种一次写两个字段。
- **首帧**：boot payload / `hostState()` / `__EVERFOREST_BOOT__` 只含两个强度（首帧没有聊天 / 会话 DOM，模式 CSS 在挂载后才生效），与 0.3.0 一致。
- **兼容**：0.4.x 的 JSON 缓存里多出来的 `colorMode` 既不报错也不影响解析；Host snapshot 的 `user` 层若只含该旧键，仍被视为「有用户层」（不播种），两个强度解析为默认值，与宿主结果一致。
- **回滚**：0.4.0 → 0.3.0 的历史注意事项见 §7「升级 / 回滚」；当前版本不再声明 `colorMode`，旧键被当前 schema 忽略。

### 13.5 实现清单

- 新增 `src/color-mode.js`（24 角色实算 + 40 条规则的作用域样式）、`tests/color-mode.test.mjs`（12 → 17 项；2026-10-24 重制后 19 项）。
- 修改 `src/state.js` / `src/durable.js` / `src/host-config.js` / `src/locale.js` / `src/settings-page.js` / `src/client-entry.js`，以及对应的 5 个测试文件（初版轮）。
- 修改 `scripts/build.mjs`（SOURCES 增 `color-mode.js`，位置在 `tokens.js` 之后）、`scripts/check-contrast.mjs`（G9–G16 + 报告 §2f）、`package.json`（0.4.0；1.0.0 发布时已随版本号更新）。
- 富文本扩展轮只改 `src/color-mode.js` / `tests/color-mode.test.mjs` / `scripts/check-contrast.mjs` 与生成物；状态、持久化与设置页不变——开关与写入路径和初版完全一致。
- 生成物：`client.js`、`docs/reference/contrast.md`。

### 13.6 验证

- 自动化：`tests/color-mode.test.mjs` **19/19 通过**（初版 12 项 + 富文本 5 项 + 2026-10-24 行重制 2 项：24 角色快照、G16 多表面守卫、字面规则、规则总数、CSS 作用域）；`node scripts/check-contrast.mjs --check` 全绿（报告与 G9–G16 一致）。全量 `node --test`（0.4.0 时 170 项，现 329 项）与 `npm run check` 由最终门禁复核。
- 样张一致性：初版 15 角色与方案 0 样张 `spec.json` 逐字节一致；扩展的 9 个角色（h4–h6、emphasis、inlineCode、linkInternal、faint、tableHover、quoteBg）按 13.3 公式固定并由测试逐值钉住。
- 富文本预览目检（2026-10-23）：用 `colorModeStyles()` 的真实输出 + `tokensFor()` 的真实表面值渲染 6 个变体（`.tmp/color-mode-preview/rich.mjs`，截图在 `shots-rich/`）。dark 三档与 light·hard / light·medium 下 h1–h6、加粗 / 斜体、行内 code、内部链接、删除线、引用块淡底、表格三档、复选框、已完成任务淡化、会话行底与状态点均清晰可辨；light·soft 除已记录的「表格三档同色」外，标题与强调文字仍保留色相（会话行底在 2026-10-24 palette 版改为可见的淡黄 / 淡绿）。样张与实现同源，不能替代真机目检。
- 复选框重绘目检（2026-10-30）：`.tmp/preview/` 用真实 DSH 样式 + `tokensFor()` token 层 + `colorModeStyles()` 输出同页渲染 6 个变体，确认六档下选中框为实心 accent + canvas 勾（浅色档绿、深色档蓝）、未选框为 accent 描边 / 淡底，任务项的列表圆点已去掉；`tests/color-mode.test.mjs` 21/21、`node scripts/build.mjs --check` 与 `check-contrast.mjs --check` 全绿。样张与实现同源，但**真机目检仍待用户确认**（点击一次的复选框在真机里同样是 `disabled`，样式表重绘，不需要交互态）。
- 最低对比度实测（`contrast.md` §2f）：G9 大号标题 3.01（light·soft h1）、G10 装饰 3.00、G11–G13 彩色表面正文 4.50–4.51、G14 状态点 3.01、G16 强调文字 3.00–3.03——全部贴着门槛通过，浅色档没有余量。
- 零匹配口径（0.4.0 当时的验证方式；2026-10-24 起属性恒为 `on`、开关已移除，规则与色值不变）：全部 **40 条** CSS 规则都以 `html[data-everforest-color-mode="on"]` 开头（无 `!important`）；token 层与 boot payload 未改。
- **人工（0.4.0 发布时；后于 2026-10-23 由用户真机目检确认）**：真实 DSH 需要**重启**才能加载当时的 Host `Config`；重启后（当时需在设置页开启色彩模式）目检 6 套配色下的 h1–h6 / strong / em / 行内 code / 内部链接 / 删除线 / 引用块 / 表格色带与 hover / checkbox / 会话行；重点看 light·soft 的淡彩与「会话行底不可见」是否符合预期。本仓库测试环境无法替代这一步。

### 13.7 已知风险与边界

1. **选择器脆弱性（最高）**：DSH 的组件类名是 CSS modules 哈希，markdown 正文容器没有稳定 data 锚点，只能依赖 `[class*="markdown"]` 子串；富文本扩展进一步依赖 `[class*="fileLink"]` / `:not(pre) > code` / `li.task-list-item` 等结构。DSH 升级若重命名容器 / 改变结构，色彩模式可能**静默失效**（颜色不生效，但 token 层与页面不会坏）。会话行锚点（`data-row-key` / `role=treeitem` / `data-state`）稳定得多。
2. **违背官方主题契约**：DSH 官方扩展点是 alias token 覆盖（「token 样式表是颜色值的唯一权威来源」），选择器注入是本项目为内容层色彩做的**实验性例外**；不承诺跨 DSH 版本的兼容。
3. **强调文字低于正文门槛**：h5/h6、strong/em、内部链接、行内 code 对画布 3:1（正文 `label-primary` 仍 4.5:1），浅色档尤其 muted；这是为保住色相而接受的取舍（G16，见 13.3）。
4. **浅色档彩色表面接近不可辨**：light·soft 的表格三档绿染收敛为同一色；会话行底自 2026-10-24 palette 版起改为可见的淡黄 / 淡蓝（light·soft warn `#F2E6C9`；done 2026-11-08 起改蓝，2026-11-15 起 light·soft 改取 `fg.blue` 淡染 `#dcecf5` / hover `#d8eaf3`，见 §34，warn 仍为 palette 淡黄）。light 三档全部贴着 3:1 门槛，进一步加深会跌破门槛。已由用户接受为「淡彩」，但真机目检要确认可辨识度。（2026-11-15 后续：light·soft 的 warn 由 §37 加深到 `#f0dfb5` / `#efdcad`。）
5. **视觉噪音**：6 色标题 + 富文本 + 表格 + 会话行同时上色，信息密度高的会话可能显得花。0.4.0 曾用设置页开关作为「一键关闭」的退路；**2026-10-24 起开关已按用户要求移除**——目前没有单独关闭色彩模式的入口，若要退回单色内容层只能停用整个插件（会同时失去配色主题），该取舍见 §13.9。
6. **维护面**：每次 DSH 升级（尤其主题 / Markdown 渲染 / 会话列表相关）都要检查选择器是否仍命中；`check-contrast` 只能守住色值门槛，守不住 DOM。

### 13.8 2026-10-24 会话状态行重制（palette 实色底）

> 2026-11-08 更新：「已完成未读」行底由 `bg_green` 改回 palette1 `bg_blue`（绿色让给当前会话行，见 §22）；
> 本节及 §13.8.1 中关于 done 行的 `bg_green` 描述保留为当时记录，现行值以 §22 与 `tests/color-mode.test.mjs` 为准。

> 触发：用户反馈「工作区根据状态变色的功能观感不是很理想，再调整一版新样式」。三轮迭代后才定为最终形态：
> ①「左锚渐层洗色 + 2px 左轨」被用户否决（**不要渐变色、不要最左边的 border 效果**）；
> ② 回到整行实色底、行底由强调色在 OKLab 里派生——用户反馈「深色模式下的绿色和红色都感觉有点不好看」；
> ③ **最终**：行底直接取 Everforest 官方 palette（sainnhe/everforest `palette.md`）palette1 的 `bg_red` / `bg_green`，
> 不再自行推导。评估用真实 DSH 行 CSS（`@deepseek-ai/dsh-client-ui-workspace` 的 `Rows` 模块；已核对真机 DOM：
> 行高 32、圆角 12、`wnFoaW_sessionRow` / `wnFoaW_time` 类名）+ 真实 token + `colorModeStyles()` 输出渲染样张
> （`.tmp/status-preview.mjs`）。**只改 `src/color-mode.js` 的会话行取值**：规则集合不变（仍是 4 条
> `background-color`），markdown 角色、token 层、持久化与设置页均未动。

**为什么行底改为 palette 原色**

- 0.4.0 的 `safeTint(sidebar, accent, 0.12)` 在 sRGB 里把浅橙 / 浅绿混进深色侧栏，色相被亮度抵消：`dark·soft`
  的「待确认」行底实测 `#4E4E4F`（OKLab chroma ≈ 0.001），读起来像 hover / 选中态。
- 2026-10-24 第二版改在 OKLab 里派生（`#52423B` / `#42463D`），仍有「绿色和红色都不好看」的反馈——派生色
  终究不是 Everforest 自己的表面色。
- palette1 的 `bg_red` / `bg_green` 就是上游为状态 / 语义内容准备的背景色，直接使用不会偏色，也天然与
  `bg0..bg5` 全部 ramp 同一套明度关系。

**取值与守卫**

| 项 | 规则 |
|---|---|
| 底色 | `readableRowFill(palette.ramp.bgRed | bgGreen, palette.ramp.bg0, ink)`：先取 palette 原色，若 `label-primary` 不足 4.5:1 再沿 `bg0` 方向 2% 一档微调（dark 变暗、light 变亮，方向自适应）。**2026-10-24 后续**：warn 改 `bgYellow` 并加可见性下限，见 §13.8.1，本表其余行仍适用 |
| 实测值 | dark：hard `#493B40` / `#3C4841`、medium `#514045` / `#425047`、soft `#59464C` / `#48574E`（soft 绿从 `#48584E` 微调 1）；light：hard `#FFE7DE` / `#F3F5D9`、medium `#FDE3DA` / `#F0F1D2`、soft `#F6E4D2` / `#EBE8CB`（**本表是 bg_red 时代的 warn 值，已被同日 §13.8.1 的 `bg_yellow` 口径取代**：warn 现为 dark `#B19A6B` / `#B39C6D` / `#B49D6F`、light `#FBEAC0` / `#F8E6BB` / `#F2E6C9`；done 行当时不变，2026-11-08 起改 `bg_blue`（§22.2）） |
| hover | `readableRowFill(mix(fill, fg.red / fg.green, 0.16), bg0, ink)`：向对应强调色混一档再重新守卫；dark·soft 的 done 行因底色已贴 4.5:1，hover 会被守卫压回几乎同色（已知边界，不另做弹层） |
| 状态点 | 不变：`guard(fg.orange / fg.green, [bg, sidebar], 3)`（橙色 warning 点 / 绿色 done 点）；**2026-11-08 起** done 点随行底改为守卫后的 `fg.blue`（§22） |
| 选中行 | 仍用 `:not([aria-selected="true"])` 排除；**2026-10-24 晚起**选中态由常驻的 `src/active-session.js` 画成强调色底（2026-11-07 曾为森林绿，**2026-11-08 起为上游 `statusline1` 实色底 + `bg0` 文字**，§15 / §22），不再交给 DSH 的 `interactive-bg-hover` |

**落点**：`ColorModeRoles` 仍为 24 个角色（`rowWarn` / `rowWarnHover` / `rowDone` / `rowDoneHover` 改取 palette 值）；
规则集合（6 个属性块 + 26 条变量规则 + 8 条字面规则 = **40 条**；其中 6 条字面规则是 §13.8.1 的深色 warn 反相，另 2 条是标题内强调色 `inherit` 与引用块内边距）；新增 `readableRowFill()` 守卫，
OKLab 辅助函数已随派生方案一起移除。门禁 G13 覆盖 base + hover 四种底色上的正文 4.5:1；测试新增
「行底来自 palette 的 bg_red / bg_green（hard / medium 逐值相等；soft 只在 accent→bg0 连线上微调）」
「dark 行底保持红 / 绿方向」两项。（§13.8.1 之后 warn 改为 `bg_yellow`：来源校验改为 `bg_yellow → bg0 / fg.yellow` + 可见性下限，方向校验改为「暖黄 / 绿」。）

**边界**：light·soft 的表格绿染仍接近画布（旧边界，未动）；dark·soft 的 done hover 因 4.5:1 无余量而几乎不变；
样张与真机共用同一份 CSS，但不能替代真机目检。

### 13.8.1 2026-10-24 后续：待确认 / 待审批行改为黄色（`bg_yellow`）

> 触发：用户反馈「待回答或者待审批的背景色可以改成黄色吗？现在感觉红色就像是报错了一样」。

**问题**：§13.8 把「待确认」行底定为 palette1 的 `bg_red`。红底 + 橙点在工作区里读起来像错误 / 失败状态，
而这一行的语义只是「等你处理」。用户要求换成黄色。

**方案**：`ROW_RAMP.warn` 改为 `{ fill: 'bgYellow', accent: 'yellow' }`：

- 浅色档：底色取 palette `bg_yellow`；它与暖奶油画布几乎同明度（约 1 L*），所以新增 **可见性下限**
  `ROW_WARN_SEPARATION = 3.5`——向 `fg.yellow` 以 1% 步长加深，到 3.5 L* 或正文 4.5:1 门槛先到为止
  （`liftWarnFill()`）；该守卫只作用于 warning 行，done 行保持 §13.8 的取值；状态点仍是 `fg.orange`；
- 深色档（同日晚第二轮，用户看过浅色档后反馈「深色档再亮/更黄一点」）：palette 的 `bg_yellow`
  （`#45443C`/`#4D4C43`/`#55544A`）是低饱和橄榄色，在浅色 `label-primary` 下亮度已到 4.5:1 上限，
  再亮就会压到门槛以下。深色档因此**反相**：底色用 `mix(fg.yellow, bgDim, 0.22)` 的亮琥珀，
  行内文字改用方案的深色对比墨 `--dsw-alias-label-primary-inverted`（= `bgDim`），并由 6 条深色作用域规则
  让行本体 / 标题 / 尾标（`[class*="_time"]`）/ 状态点 / 行尾控件（第三轮补 `_iconButton` / `_pinIndicator`）一起继承；浅色档完全不反相（仍是深墨 + 淡黄底）。

**实测**（`colorModeRoles()`）：

| 变体 | 行底 | 行内文字色 | L* vs 侧栏 | 文字对比度 |
|---|---|---|---:|---:|
| light-hard | `#FBEAC0` | `label-primary` `#5C6A72` | 3.64 | 4.69 |
| light-medium | `#F8E6BB` | `label-primary` | 3.25（文本门槛先到） | 4.53 |
| light-soft | `#F2E6C9` | `label-primary` | 0.04（画布已贴门槛，只保留色相） | 4.51 |
| dark-hard | `#B19A6B`（亮琥珀） | `inverted` `#1E2326` | 31.8 | 5.82 |
| dark-medium | `#B39C6D`（亮琥珀） | `inverted` `#232A2E` | 29.8 | 5.47 |
| dark-soft | `#B49D6F`（亮琥珀） | `inverted` `#293136` | 27.7 | 5.04 |

hover 在行底基础上向 `fg.yellow` 混 16% 后重新守卫（light `#F9E6B5` / `#F8E6B9` / `#F2E6C7`；
dark `#B89F6E` / `#B9A170` / `#BAA272`，深墨对比度 6.21 / 5.82 / 5.36）。

> 2026-11-15 后续：light·soft 一档不再按 4.5:1 停步，改为沿 `bg_yellow` → `fg.yellow` 加深到该档自己的
> 4.2 / 4.1 下限，行底 `#F0DFB5` / hover `#EFDCAD`（ΔL* −2.4 / −3.4）；上表该行与本节「不能更黄」的
> 结论只对当时六档中的其余五档有效，见 §37。

**为什么浅色档不能更黄**：`label-primary` 已贴着 4.5:1（light·medium 4.53、light·soft 4.51），再深就把行内正文
压到门槛以下；这是 §13.7 记录的浅色边界，与 active-session（§15）同源。深色档的 `bg_yellow` 本身就是低饱和
橄榄黄——Everforest 的深色背景都压过 chroma，这正是第一轮「黄但不够亮」的原因；第二轮用反相（亮底 + 深墨）
把亮度上限从「浅色文字能读」换到「深色文字能读」，才得到真正的黄色。两档语义因此统一为
「黄色表面 + 深色字」，只是深色档的黄色比 palette 的 `bg_yellow` 更亮。

**验证**：浅色档用真机热替换后的 DOM 探针取色（探针读取后移除，不改界面）：warning 行底色
`rgb(251,234,192)` = `#FBEAC0`，done 行当时仍是 `rgb(243,245,217)` = `#F3F5D9`（2026-11-08 起改为 `bg_blue` 派生的淡蓝，§22），warning + 选中行显示
active-session 的**当时**蓝色底 `rgb(220,236,233)`（选中态优先；2026-11-07 改为绿色强调底、2026-11-08 起为 `statusline1` 实色绿底，§15）。深色档在用户把外观切到深色后同样在真机 DOM 里探针取色（dark·soft，
探针读取后移除）：warning 行底 `rgb(180,157,111)` = `#B49D6F`（亮琥珀），行文字 / 尾标 / 状态点
均为 `rgb(41,49,54)` = `#293136`（`label-primary-inverted`），与「真实 token + 真实 DSH 行 CSS」的
Chrome 渲染样张一致（样张见 `.tmp/active-row-shots/warn-final-*.png`、前后对照
`warn-dark-before-after.png`）；Light 档的探针结果与第一轮相同。

**hover 图标（2026-10-24 第三轮，用户反馈「hover 上去的时候后面的 icon 有点看不见」）**：DSH 会话行在 hover 时
展开行尾操作（「…」菜单 / 归档 / 置顶），这些按钮用 `label-tertiary` / `label-primary` 上色，在琥珀底上会消失。
深色反相规则因此一并覆盖行尾控件：`[class*="_iconButton"]`（含 `:hover`）与 `[class*="_pinIndicator"]`
也改用 `label-primary-inverted`。真机（dark·soft）探针：图标 / 置顶颜色由原 `rgb(157,169,160)` 变为
`rgb(41,49,54)`，与行底 `rgb(180,157,111)` 对比 5.0:1。

**落点与门禁**：改动都在 `src/color-mode.js`（`ROW_RAMP`、`ROW_WARN_SEPARATION`、`ROW_WARN_AMBER`、
`liftWarnFill()` / `readableDeepInk()`、`DARK_WARN_ROW` 三条深色作用域规则；import `labLightness`），
`token 层与 24 个角色数量不变`（深色 warn 只是取值改为琥珀）。`tests/color-mode.test.mjs` 更新快照
（warn / hover 六档）、来源校验（done 走 `bg_blue → bg0 / fg.blue`（2026-11-08 起；此前为 `bg_green → bg0`）；light warn 走 `bg_yellow → bg0 / fg.yellow`；
dark warn 走 `fg.yellow → bgDim` 且深色文字 4.5:1）、方向校验（dark warn 由「橄榄」改为「红>绿>蓝的琥珀」）、
字面规则校验（8 条字面规则：2 条基础 + 6 条深色反相）与「深色 warn 必须反相」断言；`scripts/check-contrast.mjs` 的 G13 按 scheme
选择文字色（light `label-primary`、dark `label-primary-inverted`）继续守 4.5:1；
`docs/reference/contrast.md` §2f 重新生成。

### 13.9 2026-10-24 色彩模式改为默认提供（移除设置开关）

**用户要求**：把设置里的「色彩模式」选项去掉，作为默认提供的功能（同日早先的口径是「实验性、默认开启、可在设置页关闭」，见 [`assessment.md`](assessment.md) §16）。

**变更**

| 项 | 0.4.0（发布时） | 2026-10-24 起 |
|---|---|---|
| 开关 | 设置页「色彩模式」区块：标题 + 说明 + `role="switch"` + 5 个强调色装饰片 | 整块删除；设置页只剩标题、外观三卡、两个强度分组、当前选择行 + 恢复默认 |
| locale | 23 键（含 `colorMode.title/desc/on/off/switch`） | 18 键（5 个 `colorMode.*` 键中英同步删除） |
| 客户端状态 | `{ light, dark, colorMode }` | `{ light, dark }` |
| Host `Config` | 三个 volatile 字段（多一个 `colorMode` 布尔） | 只有 `light` / `dark` 两个 volatile 字段 |
| 首帧缓存 | `{ version, light, dark, colorMode? }` | `{ version: 1, light, dark }`（`STATE_VERSION` 仍为 1） |
| boot payload | 只含两个强度 | 只含两个强度（不变） |
| `<html>` 属性 | `data-everforest-color-mode` = `on` / `off` | 恒为 `on`，仅作 CSS 作用域锚点（不再表示开关状态） |
| dev 面板 | 含色彩模式开关行 + 页脚「色彩模式 开/关」 | 两者删除（面板保留外观 + 两个强度分组 + 当前摘要 / 恢复默认 / DEV 构建页脚） |

**明确不变**：本次变更不动 token 层（`tokensFor()` 输出与之前逐字节一致），也不动 `src/color-mode.js` 的 24 个角色色值、40 条作用域 CSS 规则、取值公式与 G9–G16 门槛——只把「模式是否启用」从开关改成恒开；CSS 选择器前缀与 `data-everforest-*` 属性名不变（锚点保留，若将来需要恢复开关可零改动启用）。

**兼容性（旧缓存 / 旧 patch）**

- 0.4.x 的 localStorage 缓存里多出的 `colorMode` 字段：读取时忽略（`{ version: 1, light, dark, colorMode }` 仍合法），不触发修复重写，下次写入自然丢弃。
- profile patch 里残留的 `colorMode` 键：当前 `Config` schema 不认识它，schemastery 忽略未知键 → 校验通过、值被忽略；插件既不会读它，也不会主动 unset（**无需手改 patch**）。
- 迁移（seed）/ `isDefaultState` / 「恢复默认」都只涉及两个强度；0.3.x 旧缓存继续按老规则播种。
- Host snapshot 的 `user` 层若只含旧 `colorMode` 键，仍按「有用户层」处理（不播种），两个强度取 schema 默认值，与宿主解析结果一致。

**取舍**：不保留「隐藏入口 / 高级设置 / 环境变量开关」——用户明确要求设置里不出现该选项。移除开关后没有单独关闭色彩模式的入口，若不想内容层着色只能停用插件（会同时失去配色主题），见 §13.7 第 5 条。当时版本号保持 0.4.0、未发布；这批改动最终随 **1.0.0（2026-10-25）** 发布，`CHANGELOG.md` 记为 `## [1.0.0]`（随该版一起还发布当前会话行 / 文本选区 / 聚光灯 / dev 面板，见 §14–§17）。

**实现清单**：`src/settings-page.js`（删区块与相关 store 动作）、`src/locale.js`（删 5 键，23 → 18）、`src/state.js`（state / 缓存 / 默认值两字段化，旧字段兼容读取）、`src/durable.js`（Host / cache 归一化与播种只看两个强度）、`src/host-config.js`（`Config` 两字段）、`src/client-entry.js`（不再有 `setColorMode`，`<html>` 属性恒写）、`src/dev-panel.js`（删开关行与页脚状态行）；对应测试同步。文档：本文件 §1 / §2 / §3.2 / §6 / §7 / §9 / §13.4 / §13.9 / §14 / §15 / §16.2、[`assessment.md`](assessment.md) §18、`CHANGELOG.md`（该批改动最终记入 `[1.0.0]`）、`README.md` / `README.en.md`、[`releasing.md`](releasing.md)、[`reference/palette.md`](reference/palette.md)、`scripts/check-contrast.mjs` 报告文案与重新生成的 [`reference/contrast.md`](reference/contrast.md)。

**验证**：`node scripts/check-contrast.mjs --check` 通过（`docs/reference/contrast.md` 由脚本重新生成）；设置页 / state / durable / host-boot / integration / dev 面板测试同步覆盖本次变更（键集 18、旧缓存与旧 patch 的兼容读取、dev 面板无开关行）。全量门禁由 Lead 在 src 全部落定后复核。

## 14. 2026-10-24 开发期调试面板（dev-only 构建）

**问题**：调 6 套配色与外观时必须反复打开 Settings → Everforest，每次切换都打断主界面上的调试。

**方案**：一块挂在主界面的浮动面板，复用设置页的同一个 store，**只存在于 `npm run build:dev` 的产物**。

- **入口**：`src/dev-panel.js`（新增，仅开发构建打包）+ `src/client-entry.js` 中两处 `// @dev-only:` 标记段（`import` 与挂载）。生产构建把标记段内容与整个模块一起剥掉，发布产物里没有面板代码、没有额外 DOM、也没有新增 locale 条目。
- **落点**：`shell.overlay`——DSH 的 frame-wide 浮动层（`slots.register({ name: 'shell.overlay', id: 'everforest-dev', order: 100 }, DevPanel)`）。该层本身 click-through，面板在自己的根节点上开 `pointer-events: auto`；`order: 100` 排在已发布 toast 之后。
- **内容**：外观（浅色 / 深色 / 跟随系统，顺序与设置页一致）、深色与浅色各 3 档强度（色块取自 `RAMPS[scheme][strength].bg0` + `FOREGROUNDS[scheme].fg`，只作色卡装饰）、当前状态摘要与「恢复默认」。面板用标题栏拖动、可折叠成 38px 圆钮，位置与折叠状态存 `localStorage`（键 `dsh-everforest/dev-panel/v1`，非法/不可读时回退右下角默认位置）。
- **零新状态、零新持久化**：所有操作走设置页的同一个 store（`select` / `reset` / `setPreference`），因此 Host 配置写入、首帧缓存、跨窗口广播、Appearance 写 DSH 全局偏好的行为与设置页完全一致，不存在第二套真源。
- **构建门禁**：`scripts/build.mjs` 新增 `--dev`（`npm run build:dev`）：开发组合多出 `dev-panel.js` 与标记段内容，并在产物首行加 `DEVELOPMENT BUILD` 注释；`stripDevBlocks()` 负责生产构建的剥离，标记不成对（多一个 start / end、嵌套）直接构建失败。`--check` 只校验生产组合，若 `client.js` 是开发产物则报错并提示先 `npm run build`；`--check --dev` 直接拒绝。因此 `npm run check`、CI 与 `prepack` 都会拦住误提交 / 误发布。
- **热替换**：DSH 的 Client HMR 轮询 bundle 产物（`dsh-client-hmr`，~500ms），`npm run build:dev` 后无需刷新页面，面板即出现在主界面；`npm run build` 后自动移除。
- **测试**：`tests/dev-panel.test.mjs`（16 项：面板渲染、交互、折叠 / 拖动持久化、坏 `localStorage` 兜底、标记剥离、两种组合的内容与语法、生产产物无面板、`--check` 拒绝开发构建）；`tests/integration.test.mjs` 新增 dev-bundle 用例（注册 `shell.overlay`、渲染面板、点色卡重栈 token 层）。
- **真机验收（2026-10-24，Desktop 1294×857，dark·soft）**：HMR 热替换后面板出现；用 Windows UI Automation 驱动面板点击：`深色硬` → 面板状态 `深色 硬` 且 Host `cordis.patch.yml` 写 `dark: hard`；`关闭色彩模式` → `colorMode: false`（该开关行与页脚「色彩模式 开/关」已于同日晚随设置页区块一起移除，见 §13.9）；`浅色中` → `light: medium` 且整体外观切到 light；`恢复默认` → Host 覆盖行被 unset；`深色外观` → `ui-theme` 的 `preference: dark` 复原。窗口采样像素 dark·soft `#333C43` → dark·hard `#272E33` → 复原 `#333C43`，证明面板驱动的是真实 token 层。
- **折叠态样式回归修复（2026-10-24，用户反馈「点最小化后跑到最左上角、点不出来」）**：`<style>` 原先只随展开树渲染，折叠时被一起卸载 → 圆钮退回无样式 `<button>`，落进 click-through 的 `shell.overlay` 文档流左上角，并继承 `pointer-events: none`，鼠标无法命中（UIA 的 Invoke 仍可用，表现为「看得见/看不见但点不到」）。修复：① 样式表在两种状态都渲染（组件返回 `[<style>, 面板或圆钮]`）；② `position: fixed` / `left` / `top` / `z-index` / `pointer-events: auto` 作为内联兜底，任何一次缺样式都不再逃逸或失去点击；③ 折叠位置同样走视口 clamp。`tests/dev-panel.test.mjs` 增加回归断言（折叠态仍有样式表与内联结构性样式）。真机鼠标走通：展开 → 折叠（38×38 圆形留在原位置）→ 再展开。

### 14.1 已知边界

- 面板只存在于开发构建；若另一并行会话在同一工作树里重建 `client.js`（发布构建），热替换后圆钮/面板会消失，需要再 `npm run build:dev` 一次。
- 圆钮/面板位置按 `left/top` 还原；窗口大幅缩小后由 clamp 拉回可见区，但不会自动重新贴靠右下角。
- **约束**：开发产物不可提交（`--check` / CI / `prepack` 会拦）；面板文案不经过 locale 服务（开发者工具，避免给发布产物增字典，且 locale 挂载失败时仍要能渲染）；改动 `src/` 后开发期间必须先 `npm run build:dev` 才看得到面板。

## 15. 2026-10-24 工作区当前会话行（active-session；2026-11-08 改为实色强调绿）

> 触发：用户反馈「工作区里选中的 tab 激活显示效果不明显，深色模式和浅色模式下都不明显；同时要和『已完成 / 待回答』状态下的颜色区分开」。
> **2026-11-08 更新（现行行为，第三轮）**：用户先贴 Everforest 官方 Neovim 活动 tab 裁图，要求「选中的不需要左边的边框显示，直接绿色显示，不改变绿色的透明度了」；
> 同日第二轮又要求「浅色目录名称还是用原绿色」「发送按钮的绿色感觉也有点不一样」——全部绿色 UI 曾收敛到 `fg.green`；
> 同日第三轮用户再贴浅色裁图（`#93B259` 底）指出「浅色模式的绿色不对…绿色应该是浅绿色」，于是**现行**取值 = 上游交互绿 `statusline1`
> （dark `#A7C080` / light `#93B259`），选中行与发送按钮 / 角标 / 下拉选中项共用它；目录名称另取文字绿 `green`（浅色 `#8DA101`、深色同值，见 §25.6；会话标题 2026-11-09 起回 `label-primary`，见 §27）。3px 行首竖条与「先守卫再可见」的混色算法一并移除；
> 「已完成未读」行改回 palette1 `bg_blue` 蓝底（§22.2），绿色只属于当前会话与交互强调。第三轮细节（含时间 / 图标不可见的 bug）见 §23。

**问题**：`@deepseek-ai/dsh-client-ui-workspace` 的 `Rows` CSS 模块把「选中」与 hover 合并成同一条规则：
`.wnFoaW_sessionRow:hover,.wnFoaW_sessionRow.wnFoaW_selected{background:var(--dsw-alias-interactive-bg-hover)}`
（0.2.1-rc.3 / 0.2.2-rc.1 安装包与真机 DOM 均核对过）。该 token 只是 `bg5` 的 16% alpha overlay，对侧栏只有约 2.6 L* 的
步长；打开中的会话既难找到、又与 hover 完全等价（§13.8 当时把选中行「完全交还 DSH」，本版按用户新反馈改回）。

**方案**：`src/active-session.js`（纯 ESM，无 DOM / 无状态），由 `src/client-entry.js` 安装一张**常驻**
`<style>`（与 `src/selection.js` 同一注入模式，`data-plugin-css="dsh-everforest/active-session"`）。选择器只用稳定锚点：
`[role="treeitem"][data-row-key^="session:"][aria-selected="true"]`（`role` / `data-row-key` / `aria-selected` 都是
DSH 的 a11y 契约，不用 CSS modules 哈希类名）。不使用 `!important`；特异性高于上游 `:hover` / `.selected` 规则，
因此选中行恒为实色绿底（hover / 菜单打开 / 拖拽插入标记都不受影响）。

**取值**（`activeSessionRoles()`，6 档 = 两个 palette 值，零推导）：

| 项 | 取值 | 说明 |
|---|---|---|
| 行底 | 该 scheme 的 `statusline1`：dark `#A7C080`、light `#93B259` | 与发送按钮 / 下拉选中项同一个交互强调色；目录名称用文字绿 `green`（§25.6；标题自 2026-11-09 起回 `label-primary`，§27）；实色、不混色、不设透明度 |
| 文字 | 该变体的 `ramp.bg0`：light `#FFFBEF` / `#FDF6E3` / `#F3EAD3`，dark `#272E33` / `#2D353B` / `#333C43` | 强调实底 + 画布墨的既定配对（按钮 / 角标同款），也是上游参考 tab 的配对 |
| 行内灰字 | 规则把行内直接子 `span`、`[class*="time"]`、`[class*="pinIndicator"]`、`[class*="iconButton"]`、`button`、`svg:not([data-state])`、`[data-state="ongoing"]` **显式**写成墨色（不是 `inherit`） | DSH 给状态槽 / 时间 / pin / hover 操作按钮都写了 `label-tertiary` / `label-caption`，在实色绿底上只剩 1.2–1.6:1；`rowResting` / `rowActions` 自己带灰，`inherit` 会被那一层截断（2026-11-08 第三轮修复，见 §23.2）；运行中的加载 spinner 是中性灰（`label-tertiary`，不是语义色），一并改成墨色（第四轮，见 §23.6） |
| 状态点 | 保持语义色（未被覆盖） | 状态点是独立图形、不是绿底上的文字；选中行通常是已读状态，点本身多为空。例外：`data-state="ongoing"` 的加载 spinner 是中性环（DSH 用 `label-tertiary`），已改为行墨色（§23.6） |

实测（2026-11-08 第三轮，现行）：

| 变体 | fill | ink | 墨色对比度 | 与侧栏 L* 步长 | 门槛 |
|---|---|---|---:|---:|---:|
| light-hard | `#93B259` | `#FFFBEF` | 2.32 | 28.1 | 1.95 |
| light-medium | `#93B259` | `#FDF6E3` | 2.22 | 26.4 | 1.95 |
| light-soft | `#93B259` | `#F3EAD3` | 2.00 | 23.0 | 1.95 |
| dark-hard | `#A7C080` | `#272E33` | 6.88 | 52.5 | 4.5 |
| dark-medium | `#A7C080` | `#2D353B` | 6.23 | 49.4 | 4.5 |
| dark-soft | `#A7C080` | `#333C43` | 5.62 | 46.4 | 4.5 |

**为什么是实色 `statusline1`**：2026-11-07 的强调色归位已把品牌 / 交互强调统一到绿色（§21）；2026-11-08 用户先按参考图要求
选中行「直接绿色显示、不要透明度、不要左边框」，第三轮又指出浅色档「绿色应该是浅绿色」——而参考图里 tab 底正是上游 `statusline1`
（`palette.md`：Menu Selection Background / Tab Line Label Background (active)）。因此选中行与发送按钮 / 角标 /
下拉选中项共用 `statusline1` 原值：dark `#A7C080`（与 `green` 同值）、light `#93B259`；目录名称另取文字绿 `green`（浅色 `#8DA101`，§25.6；标题自 2026-11-09 起回 DSH 的 `label-primary`，§27）。**不再**混入画布制造「淡绿」，也不再加 3px 竖条。

**对比度取舍**：深色三档是 WCAG AA 配对（5.62–6.88:1）。浅色三档是上游参考 tab 的同一配对——浅色调色板里最亮的墨色就是画布
`bg0`，与 `statusline1` 只有 2.00–2.32:1，没有任何更深的浅色墨可用。G17 因此按 scheme 分开：深色要求 ≥4.5:1，浅色固定 1.95 的**已记录下限**
（`docs/reference/contrast.md` §2g）。这是为「全部绿色 UI 使用同一 accent」接受的偏差；若以后要求浅色也达 AA，只能改用不属于浅色调色板的深墨，
或放弃实色绿底。

**与色彩模式的关系**：**常驻**、与色彩模式无关（色彩模式自 2026-10-24 起也没有设置开关）——导航可见性不属于
「内容着色」，与 `selection.js` 同级。2026-11-08 同批改动把「已完成未读」行改回蓝色（§22.2），所以绿色不再与状态行撞色。
因此 0.4.0 文档里「色彩模式关闭 = 与 0.3.0 逐字节一致」的表述在本版不再成立：token 层与 markdown 内容仍与基线一致，
但选中会话行、目录名称与下拉选中项是本版新增的常驻样式（会话标题的绿色已于 2026-11-09 按用户要求撤掉，见 §27）。

**边界**：浅色三档 2.00–2.32:1 的墨色对比是统一 accent 的取舍（上游参考 tab 也是同一配对）；选中行同时带 warning / done 状态时，状态行底仍被
`:not([aria-selected="true"])` 排除、显示绿底，状态由状态点表达；`aria-selected` 是唯一的选中锚点，若未来 DSH 改用它表示别的含义需要复核。

**落点与门禁**：`src/active-session.js`（`activeSessionRoles()` 返回 `{ fill, ink }`，规则 = 每个变体 3 条，共 18 条：实色底 + 行内显式墨色 + 操作按钮 hover/focus 薄雾）；
`src/client-entry.js` 的注入段注释同步。测试 `tests/active-session.test.mjs`（8 项：6 档 fill/ink 钉死、fill/ink 必须等于 palette 原值、
深色 ≥4.5 与浅色 1.95 记录值、无竖条 / 无混色 / 无透明度、与 color-mode 蓝 / 黄行拉开距离、每变体 3 条规则 + 选择器回归（7 条墨色选择器含 `[data-state="ongoing"]`、每条只出现一次行锚点、无 `color: inherit`、hover 薄雾 = 墨色 16% 且不含实底 token）、
加载 spinner 取墨色而语义状态点不被覆盖、无 `!important` 且不受色彩模式门控）；`scripts/check-contrast.mjs` 的 **G17** 按 scheme 判定并写入报告 §2g。

**真机验收（2026-10-24 晚，Desktop 1294×857，light·hard 与 dark·soft）**：`npm run build:dev` 热替换后，
在真实 DSH 窗口确认选中会话行底色为当时 §2g 的表格值（light·hard `#DCECE9`、dark·soft `#3F5764`，当时是蓝色方案），与
「待回答」黄底 / 「已完成」绿底并排时可一眼区分，hover 其他行不再与选中态混淆；样张见 `.tmp/active-row-shots/`。
**2026-11-07 更新**：随强调色归位改为绿色强调底（light·hard `#E9EAC2`、dark·soft `#4B564F`）。
**2026-11-08 更新（第三轮，现行）**：改为实色 `statusline1`（light `#93B259`、dark `#A7C080`）+ 画布 `bg0` 文字，移除 3px 竖条；
同日第二轮曾补上时间单元格的墨色继承，但选择器拼接 bug 让 `[class*="time"]` 等规则一条都没生效；第三轮改成显式墨色 + 单次作用域前缀（§23.2）。
见 `.tmp/accent-preview/` 的对照样张。
**注**：本工作树可能同时被另一并行会话构建，热替换以最终 `npm run build` 的产物为准。

## 16. 2026-10-24 UI 强调色切换与文本选区

### 16.1 UI 强调色改用官方 palette accent

> 2026-11-07 更新：品牌 / 交互强调当日改为 `fg.green`（参考官方 Everforest 截图里的 statusline1 / green 家族），见 §21；2026-11-08 第三轮起再改为上游 `statusline1`（§23）。本节保留 2026-10-24 的 aqua 决策记录。

**背景**：0.2.x 起 UI 强调色（品牌 / 主按钮 / 链接 / 深潜标签 / 危险 hover）沿用 Enchanted 的
`header-aqua` / `header-blue` 中间调——比官方 accent 更闷，但在深浅两套背景上都能用。2026-10-24 的
对照样张（`.tmp/palette-review/`，5 组可调整项）经用户目检后选定「官方 fg accent」一版，
`header-*` 的使用面收起，只保留给 onboarding 渐变、shiki link 与浅色气泡染色。

**改动**（`src/tokens.js`，15 个 token；`src/settings-page.js` 色卡同步）：

| 用途 | token | 原值 | 现值 |
|---|---|---|---|
| 品牌 / 主按钮 | `brand-primary`、`brand-primary-new-color`（实际 CSS 变量名带上游重复后缀：`--dsw-alias-brand-primary-new-colorprimary-new-color`）、`button-primary-fill` | `header-aqua` | `aqua` |
| 主按钮 dimmed | `button-primary-dimmed` | `mix(header-aqua, surface(2), 45%)` | `mix(aqua, surface(2), 45%)` |
| 主按钮 hover / info | `button-primary-hover`、`button-info-fill` / `-hover` | `header-blue` | `blue`（hover 向亮端提亮 18%） |
| 链接 / 文本强调 | `link`、`label-primary-bluish`、`label-deep-diving`(+shimmer) | `header-blue` | `blue` |
| 交互 | `interactive-bg-hover-accent`、`sidebar-nav-item-active-accent` | `alpha(headerAqua, …)` | `alpha(aqua, …)` |
| 危险交互 | `interactive-bg-hover-danger` | `alpha(headerRed, 12%)` | `alpha(red, 12%)` |
| Onboarding | `onboarding-accent` | `header-aqua` | `aqua`（3 个渐变 stops 仍是 `header-*` 装饰） |
| 设置页色卡 | 第 5 段 | `header-aqua` | `aqua`（预览与真实强调一致） |

**对比度**（官方 accent 两套固定）：dark `aqua #83C092` / `blue #7FBBB3` / `red #E67E80`；light
`aqua #35A77C` / `blue #3A94C5` / `red #F85552`。品牌前景 `bg0` on 品牌底：dark 5.31、light 2.91
（原 headerAqua 3.48 / 3.13），仍高于 G4 的 2.5:1 门槛；链接类对比度反而提高（dark blue on bg0 5.17，
原 3.28）。**浅色品牌按钮文字 2.91:1 是这轮唯一负向变化**，用户目检接受，不再保留 header 版本。

**门禁**：`tests/tokens.test.mjs`（brand / link 断言）、`tests/integration.test.mjs`（token 值快照与样式表计数）、
`tests/settings-page.test.mjs`（色卡第 5 段）同步更新；`docs/reference/contrast.md` 重新生成
（品牌前景行 3.13 → 2.91），`npm run check` 全绿。

### 16.2 原生文本选区（`::selection`）

**问题**：DSH ui-theme 声明了 `--dsw-alias-bg-document-selection`，但安装包 176 张样式表里没有任何
`::selection` 规则消费它（2026-10-24 用 DevTools 逐表核对，0 匹配），所以聊天 / 代码里的文字选中一直是
浏览器原生蓝底白字——token 层改不到它（用户报告「选中的文字还是蓝底白字」）。

**方案**：新增 `src/selection.js`（纯 ESM，无 DOM / 状态），由 `src/client-entry.js` 在 token 层后注入
一条常驻 `<style data-plugin-css="dsh-everforest/selection">`，六档各一条规则：

```css
html[data-everforest-light="hard"] body:not([data-ds-dark-theme]) ::selection {
  background-color: #DED8DB;   /* 各档 bg_visual；light hard 是 Enchanted 修正值，medium / soft 见 §47 */
  color: inherit;              /* 保留元素自身颜色 */
}
```

- 底色取各变体的 `bg_visual`：light hard / medium / soft 依次 `#DED8DB` / `#D9D4D6` / `#CFC9CC`（同色相、
  对各自 `bg0` 同为 1.36:1，见 §47）；dark hard / medium / soft 依次
  `#4C3743` / `#543A48` / `#5C3F4F`。强度跟随 `<html>` 上的 `data-everforest-light/dark`，深浅由
  `body[data-ds-dark-theme]` 区分；与色彩模式无关（该功能自 2026-10-24 起已无开关），与 `src/active-session.js` 同级常驻。
- **`color: inherit` 是用户反馈后的修正**：第一版写死 `color: <fg>`，选中后代码语法色 / 链接色 / 色彩模式
  标题色全部变成同一种墨色（用户：「选中的文字颜色全部变成一样的」）。改为 `inherit` 后每个元素保留自身颜色，
  与 Enchanted 的行为一致；真机用 `getComputedStyle(el, '::selection').color` 在 h2 / strong / 行内 code 上
  核对均等于元素自身颜色（如 light h2 `rgb(216,121,52)`、行内 code `rgb(58,148,197)`）。
- `--dsw-alias-bg-document-selection` 的 40% 透明语义**未改**，仍只服务文档预览；原生选区是另一个入口。
- 构建：`scripts/build.mjs` 的 `SOURCES` 在 `color-mode.js` 之后增加 `selection.js`；新增
  `tests/selection.test.mjs`（4 项：六档规则与底色、`color: inherit`、light 三档生效值、与色彩模式解耦）；
  `tests/integration.test.mjs` 的样式表计数同步为常驻 4 张 / 含设置页 5 张（2026-11-08 起常驻 6 / 含设置页 7，见 §22），并断言 selection 样式表注入。
- 边界：`::selection` 只改选区底色 / 文字颜色，不动 `user-select` 与复制行为；若 DSH 将来自己声明
  `::selection`，本规则的 `html[...] body[...]` 作用域优先级更高；当前安装包内未发现其他作者选区样式。

## 17. 2026-10-24/25 深浅切换聚光灯（theme-spotlight）

> 触发：2026-10-24 用户要求「先做一个出来看看效果」；同日四轮收敛——①先交付可目检原型、②改为聚光灯式圆形揭示、③修掉浅→深结束闪白、④去掉同色系软/硬切换的渐变。**2026-10-25 追加第⑤轮**：用户问「跟随系统自动切换时会有这个效果吗」，于是把 `system` 跟随下的 OS 翻转也接进同一揭示（§17.1）。原型阶段按用户要求只记 `CHANGELOG.md`，本节是验收后补的正式记录（`CHANGELOG.md` 的 1.0.0 / Unreleased 段）。

**问题**

深浅切换原先只是整套 token 的瞬换（`ThemePresenter.apply()` 一次性替换 body 内联变量）。要过渡观感，但两条直觉做法都不可接受：

1. **颜色插值**（每个颜色从旧值渐到新值）：深浅互换中途文字与画布等亮度，实测 50% 处仅 **1.01:1**，整页发灰（`src/theme-spotlight.js` L23–27）。
2. **镜像揭示**（旧主题快照放上层、向点击点收缩）：View Transition 拆除快照时，clip 动画结束与伪元素移除之间会产生无裁剪的一帧，旧快照整帧露出；浅→深时旧快照正是浅色页，结束瞬间闪白——真机 screencast **5 次复现 4 次**（`src/theme-spotlight.js` L10–21；`CHANGELOG.md` 1.0.0「主题切换过渡」段）。

**方案：View Transitions + `clip-path: circle()`，「新主题在上层」**

- 控制器 `createThemeSpotlight()`（`src/theme-spotlight.js` L149–300）：在 `document.startViewTransition(change)` 内执行真正的换色；`transition.ready` 后对 `documentElement` 做 Web Animations 的 `clip-path` 动画，从点击点 `circle(0px at X Y)` 扩张到覆盖最远角的半径 `hypot(max(x, W-x), max(y, H-y))`。
- **只裁新快照**：动画挂在 `pseudoElement: '::view-transition-new(root)'`。旧快照留在底层且永不参与动画——即使结束掉一帧裁剪，露出的也是目标主题，结构上不会闪错色。
- 一张常驻样式表关掉 UA 默认 cross-fade（cross-fade 同样经过灰色中点）：`::view-transition-old/new(root){animation:none; mix-blend-mode:normal}`，层级固定 `old: z-index 1` / `new: z-index 9999`；由 `src/client-entry.js` 在 token 层之前注入，`data-plugin-css="dsh-everforest/theme-spotlight"`（`src/client-entry.js` L218–229）。
- 实现同 rspress 的外观切换（`web-infra-dev/rspress#1270`）。

**为什么不用镜像做法 / 不用颜色插值**

- 镜像：View Transition 拆卸快照与 clip 结束不同步，旧快照会被无裁剪画一帧 → 浅→深闪白；所以揭示方向统一为「**新**主题从点击点扩张」，浅→深与深→浅共用同一套层级（`tests/theme-spotlight.test.mjs` 断言两个方向的 `pseudoElement` 都是 new）。
- 插值：1.01:1 发灰（见上）；圆形揭示只在移动边缘混合像素，正文全程可读。
- 单靠 `fill: 'forwards'` 不够：Chromium 仍可能在 fill 生效前画一帧未裁剪快照，修复点是层级而非 fill 模式。

**覆盖范围（哪些入口有动画）**

| 入口 | 接线 | 证据 |
|---|---|---|
| 插件自己的色卡（跨深浅切换） | `select()` 在 `spotlight.run()` 里同时做 token 重栈与 `ctx.theme.setTheme(scheme)`，一次过渡覆盖换色与 Appearance 写入 | `src/client-entry.js` L651–683 |
| 设置页外观控制（浅色/深色/跟随系统） | `setPreference()` → `ctx.theme.setTheme(preference)`，命中下面包装后的服务方法 | 同文件 L703–714 |
| DSH 自带 Appearance 行 | 在 ThemeRuntime 实例上包装 `setTheme`：仅 `light/dark/system` 且目标 scheme ≠ 当前 scheme 时进 `spotlight.run`，其余原样透传；同 scheme 写偏好短路、不建过渡；卸载时按「原方法是否自有属性」还原或删除 | 同文件 L244–279；`tests/integration.test.mjs` |
| OS 深浅色翻转（`system` 跟随） | 包装实例上的 `publish`：仅「旧快照偏好与新偏好都是 `system`、且解析出的 scheme 与当前不同」时进 `spotlight.run`（原点固定视口中心）；其余 publish（字体/字号、token 重栈、广播改偏好）原样透传；`spotlight.running` 时直通，不叠第二段过渡；卸载时同样还原 | 同文件 L281–323；`src/theme-spotlight.js` L123–139；`tests/integration.test.mjs` |
| 跨窗口广播（Host 配置变更） | 会改偏好（如 `dark → system`）的广播不满足「旧快照偏好也是 `system`」，保持瞬切 | 同上 |
| 同深浅内的强度切换（soft/medium/hard） | **瞬切**：原地 `applyLayer()`，不建过渡 | `src/client-entry.js` L671–675 |

**17.1 `system` 跟随下的 OS 翻转（2026-10-25 追加）**

- **为什么必须换钩子**：OS 深浅翻转不经过 `setTheme`。当前安装的 DSH 0.2.1-rc.5 里（ui-theme bundle 与 rc.3 逐字节相同），`ThemeRuntime` 在构造期持有 `matchMedia('(prefers-color-scheme: dark)')`，其 `change` 监听在偏好为 `system` 时直接调 `this.publish()`（`dsh-client-ui-theme/lib/client.js` 的监听 L1666–1680、`publish` L1877–1881，bundle 内）。包装 `setTheme` 看不到这次变更；等 `theme/change` 到达时旧帧已被 presenter 抹掉，无法再拍快照。
- **接缝 = 包装 `publish`**：`publish()` 内部才重建快照并同步 `emit('theme/change')`，而 `ThemePresenter.apply()` 就挂在这个 emit 上（`dsh-client-ui-layout/lib/client.js` L700–710）。把 `publish` 包进 `startViewTransition` 回调，就把整次重绘放进「旧帧已拍、新帧未拍」的窗口里——这是唯一够深的接缝。包装/还原手法与 `setTheme` 相同（类方法在原型上，删实例属性即恢复）。
- **窄门**：`shouldRevealSystemFlip(previous, preference)` 只在「偏好是 `system`、旧快照偏好也是 `system`、且解析出的 scheme 与旧帧不同」时放行；`spotlight.running` 时直通。于是字体/字号 publish、同深浅 token 重栈、以及**会改偏好**的 Host 广播（`dark → system`）都保持瞬切——与 1.0.0 的口径一致。点「跟随系统」若真的换色本来就由 `setTheme` 包装负责，`publish` 在 `running` 中不会再包一层。
- **原点**：OS 翻转没有点击，最后一次 `pointerdown` 可能是几分钟前的，因此显式 `run(change, { origin: 'center' })` 从视口中心扩张；`run()` 默认仍是指针原点，原有入口不受影响。
- **兜底与边界**：`prefers-reduced-motion` / 无 View Transitions / `resolveSchemePreference` 无法回答时 `run()` 同步执行，和原来一样瞬切；揭示进行中再翻一次 OS 会直通（与连点行为一致），结束后直接落在最新状态。
- **风险**：`publish` 是 DSH 内部方法（不在文档化 API 里），比 `setTheme` 更贴实现；DSH 升级若改名或改结构，`typeof` 守卫会让包装装不上 → 只有 OS 翻转退回瞬切，其余三个入口不受影响，也不会报错。

**瞬切兜底口径**（任何情况下都不丢用户操作）

- 不支持 View Transitions（`startViewTransition` 非函数）/ 没有 `Element.animate` / `prefers-reduced-motion: reduce` → `run()` 同步执行 `change()` 并返回 `false`。
- 重入（上一次揭示仍在跑）→ 同步执行，不叠加第二个 view transition。
- `startViewTransition` 抛错 / `ready` 不可用 → 同步执行，或由 `durationMs + 240` 的定时器收尾。
- 无 DOM（SSR / 单测）→ no-op 控制器。

**时长 / 原点**

- 时长 `SPOTLIGHT_DURATION_MS = 400`，缓动 `ease-in`；收尾定时器 400+240ms。
- 原点 = 最后一次 `pointerdown` 的 client 坐标，document 捕获阶段监听，插件自己的控件与 DSH Appearance 行都自动覆盖；无指针记录时从视口中心出发。
- OS 翻转没有点击位置（上一次 `pointerdown` 可能已过去很久），显式 `run(change, { origin: 'center' })` 忽略指针、从视口中心扩张。
- 终点半径取「点击点到最远角」的距离，保证整页覆盖。

**已知取舍**

1. 设置弹窗也参与快照；弹窗内的选中描边要等揭示结束后随 React 重渲染才更新。
2. Windows 原生标题栏 / 终端由页面快照覆盖，但原生窗口框架在揭示**开始**时就切色。
3. 只有「跨深浅」有动画：插件色卡、设置页外观控制、DSH 自带 Appearance 行，以及 `system` 跟随下的 OS 翻转；同深浅强度切换、会改偏好的跨窗口广播、reduced-motion、无 View Transitions 全部瞬切。
4. 旧的颜色渐变实现已整体删除：`src/theme-transition.js` 及其样式表、prepended `theme/change` 监听器、结束后的同值 token 重放、首屏动画守卫；`src/` 下已无该文件，`tests/integration.test.mjs` 断言只剩一个非 prepend 的 `theme/change` 监听器、`<html>` 上无 `data-everforest-transition`。
5. 键盘 / 无指针路径没有真实点击位置，揭示从视口中心开始。
6. OS 翻转的真机验收要手动切系统深浅色；自动化只能验证到「`publish` 被包住 → `startViewTransition` 启动 → 换色发生在回调内 → 从中心扩张」（§17.1、两个测试文件）。

**文件与测试清单**

- 新增 `src/theme-spotlight.js`（301 行：样式表 + 控制器 + `run()` 的 `origin` 选项 + 指针原点 + `resolveSchemePreference` + `shouldRevealSystemFlip`）。
- `src/client-entry.js`：import 与 5 段接线（卸载 `spotlight.dispose()`、样式表、原点跟踪、`setTheme` 包装与 `publish` 包装各自还原）、`select()`、`setPreference()`。
- `scripts/build.mjs` 的 `SOURCES` 已含 `theme-spotlight.js`（本轮未改）；`client.js` 已重新构建入库。
- `tests/theme-spotlight.test.mjs`（11 项：样式表禁用 cross-fade 与 z-order、`resolveSchemePreference`、`shouldRevealSystemFlip` 的窄门六分支、无 View Transitions 兜底、reduced motion、快照→换色→揭示顺序与中心原点/半径、两方向都从指针点扩张、`origin: 'center'` 忽略旧指针、重入、dispose、无 DOM）；`tests/integration.test.mjs` 覆盖同深浅瞬切、无 prepend 监听、无 `data-everforest-transition`、服务包装在无 View Transitions 时瞬切与卸载还原，以及本轮新增的「OS 翻转走揭示」与「其他 publish 仍瞬切 / setTheme 只揭示一次」两项。
- 常驻样式表共 4 张（含 `dsh-everforest/theme-spotlight`），含设置页样式共 5 张；2026-10-27 新增表格列宽样式表后为 5 / 6 张（§18）；2026-10-30 曾为设置导航图标加过一张样式表（5 / 7 张），2026-11-06 改走官方 `settings.section.icon` 槽位后删除，回到 5 / 6 张（§19）；2026-11-08 新增工作区目录名称样式表后为常驻 6 张 / 含设置页 7 张（§22）；同日插件更新弹窗与下拉选中项样式表后为 8 / 9 张，A7 删除目录名样式表后为 7 / 8 张，复核恢复后回到 8 / 9 张（§25）；同日聊天气泡样式表加入后为常驻 9 张 / 含设置页 10 张；2026-11-09 设置导航选中行（§26）与新会话首屏（§28）各加一张，**现行常驻 11 张 / 含设置页 12 张**（§12）。

**门禁**：`node --test` 全量 **224/224**（2026-10-25 追加跟随系统 OS 翻转后）与 `npm run check`（palette / build / contrast）全绿；本轮只动 Client 侧接线，token 层、24 个角色色值与 6 档强度均未改动。

## 18. 2026-10-27 表格边框与列宽拖动

**触发**：用户 2026-10-27 提出「优化一下聊天内容中的表格样式，比如加上边框，提供拖动表头边框控制列宽度的功能」。这推翻了 §13.1「表格边框不动」的旧口径，但**只推翻结论、不推翻理由**：当时否决的是**彩色**边框（彩色要 3:1 会被压成灰绿），本次外框与列线全部取中性 `border-l1..l3` 色阶，与 DSH 自己的 cell 分隔线同源，因此不触碰 §13.1 的取舍。

### 18.1 样式：中性色阶画框；fill 表框在滚动容器上，宽表框在 table 上

- **fill 表（<4 列）**：外框画在 `_tableScroll` 滚动包装层，不画在 `<table>` 上。DSH 的表格是 `border-collapse: collapse`，collapsed table 无法画圆角外框；包装层本身是 `overflow-x` 滚动容器，`border-radius` 会连带裁剪内容。
- **宽表（≥4 列，`md-table-wide`）**：DSH 的 `AssistantMarkdown.module.css` 给宽表包装层一条**出血（bleed）布局**：`width: calc(100% + lead + spare)`、`margin-left: calc(-1 * lead)`、`padding-left: lead`——包装层横跨整个聊天滚动区，负外边距把它左移，等量左内边距再把表格内容推回正文列左缘。包装层同时是横向滚动容器（DSH 默认 rest 隐藏、hover 才切成 `overflow-x: scroll`）。我们把它**重新装箱（re-box）**成 Element 表格式的固定视口：`width: max-content`（放得下时贴合表格）、`max-width: 100%`（右缘固定在正文列右缘，不伸进聊天区右侧留白）、`margin-left: 0`、`padding-left: 0`、`overflow-x: auto`、`padding-bottom: 0`。宽度 / 左外边距 / 左内边距**必须一起改**：只改 width 会把表格挤出正文列（见下的 2026-10-27 修正）。列宽保持 DSH 的自然长度，放不下时由包装层横向滚动（滚动条常驻在表格底部），而不是换行或裁到屏幕外。框仍然画在 `<table>` 自己身上（包装层画框会画出一个横跨出血区的空框）：框宽天然贴合表格、表格内容仍与正文列对齐；代价是宽表没有圆角（collapsed table 无法圆角），横向滚动时框的右边线会随内容滚出视口。
- **三层线宽/色阶**：外框 `.5px solid var(--dsw-alias-border-l3)`、列分隔 `.5px solid var(--dsw-alias-border-l2)`、行分隔沿用 DSH 自己的 `th` `.5px` `border-l3` / `td` `.5px` `border-l2`。外框比内线高一档，让表格在色带/斑马纹上仍有轮廓。DPR 1 下 `.5px` 栅格化为 1px 实色（与 DSH 现有细线一致）；DPR 2 下正好 1 设备像素。
- **收口**：`tbody tr:last-child > td` 去掉下边框，避免与外框叠成双线；最后一列去掉右线（外框负责）；恢复 DSH 为「无边框观感」删掉的首/末列 16px 内边距，文字不再贴框。
- **不选彩色**：理由见上，`border-l*` 是主题为边框准备的中性可读色，深色档已按 §4 提亮（`border-l3` dark = 90% 灰阶），浅色档为 `bg5` 75%。
- **滚动条改成常显（Element 表格式）**：DSH 原本在 rest 时给包装层 `padding-bottom: 5px` 的条位预留、hover 才切 `overflow-x: scroll`；2026-10-28 用户要求「显示不下就在下面出滚动条滚动」，因此重新装箱时固定 `overflow-x: auto` + `padding-bottom: 0`：表格放得下时不占高度也没有条，放不下时 5px 滚动条常驻在表格底部（不依赖 hover），两种情况高度都自然。条本身沿用 DSH/主题的滚动条配色（`::-webkit-scrollbar` 5px）。
- **2026-10-29 横向滚动条 hover 加粗 + 过渡动画**：先收到「当 hover 滚动条的时候，让滚动条稍微变粗一点，让用户更容易选中」，随后收到「加上变化的时候的过渡动画效果」。落地分两层——
  - **形状（样式表）**：条位（track）固定 10px，`::-webkit-scrollbar-thumb` 用 `border-bottom: var(--everforest-table-scrollbar-inset, 5px) solid transparent` + `background-clip: content-box` 把可见圆角条内缩成紧贴表格底边的 5px（位置与 1.2.0 完全一致）。track 高度恒定，所以任何时刻都**不产生布局位移**：表格、包装层高度、下方内容在 5px / 10px 两态逐像素相同。
  - **过渡（`src/table-scrollbar.js`）**：Chromium **不会**在滚动条伪元素上运行 CSS transition / animation——2026-10-29 探针给 `::-webkit-scrollbar-thumb` 写了 10s 的 `transition`，计算值显示已生效，但 `getAnimations()` 为空、像素上直接跳到终态。所以改由控制器逐帧写 inset：指针在原生滚动条上时事件仍派发给滚动条所属元素（document 级 `pointermove` 的 `target` 就是包装层），而写在包装层上的自定义属性会被该元素的滚动条伪元素继承，于是每帧把 inset 从 5px 缓动到 0（ease-out cubic，160ms），thumb 向下长满 10px；移开再反向收回。Blink 会把滚动条部件的边框宽取整到整 CSS 像素，DPR 1 下的过渡就是 5 → 4 → 3 → 2 → 1 → 0 六个绘制态（pill 5 → 10px）——平台能画的最细粒度，时长只决定这六步的间隔。
  - **否决的写法**：`::-webkit-scrollbar:hover` 在 Chromium 不匹配（指针停在 5px 条上条高不变）；`包装层:hover::-webkit-scrollbar` 会在鼠标经过表格任意位置时就加粗、并让包装层与下方内容跳 5px；在样式表里保留 `::-webkit-scrollbar-thumb:hover` 改 border 会瞬间跳变、把动画掐掉。`prefers-reduced-motion: reduce` 时控制器直接跳到终态；颜色始终是 DSH 的主题滚动条 token（`--dsh-scrollbar-thumb(-hover)`），控制器只动 inset，`background-clip: content-box` 由样式表兜住（防止主题给 thumb 加边框时把透明带画上颜色）。
  - **代价 / 边界**：可滚动表格的包装层比 1.2.0 高 5px（多出来的 5px 是可见条下方的透明轨道），表格之后的正文整体下移 5px；不可滚动 / fill 表不出现条，完全不受影响。非 Chromium（Firefox）走 DSH 的 `scrollbar-width: thin` 兜底，不会加粗（见 §18.5 第 7 条）。
- **2026-11-10 宽表滚动条下沿补线**：宽表外框按 §18.1 画在 `<table>` 上，滚动条在框外，所以条下方没有线；fill 表外框本来就在包装层上、滚动条已被框住，不需要改。用户要求滚动条下方也带边框，落地只加一条规则：`[class*="tableScroll"].md-table-wide::-webkit-scrollbar-track { border-bottom: .5px solid var(--dsw-alias-border-l3) }`。选择 track 边框而不是包装层边框 / 伪元素：track 只在表格真的溢出时存在，线因此与滚动条同生灭，不需要 JS 判定或观察器，也不占布局（不可滚动宽表完全没有变化）；`.5px` 边框与插件其它细线同一栅格化行为（DPR 1 → 1px 实色，DPR 2 → 1 设备像素）。实测 `background-image` 的 `.5px` 渐变停止点在 DPR 1 完全不绘制（2026-11-10 离线预览逐像素采样），所以用 border 不用渐变。thumb 的透明下内缩（静止可见 5px 的 pill）让线在静止状态下从条下方透出；hover 画满 10px 时线被 thumb 覆盖属预期。
- **2026-10-27 修正（用户反馈「表格错位」）**：第一版为了让宽表框贴住表格，给 `.md-table-wide` 覆盖了 `width: max-content; max-width: 100%`，但没动 DSH 的 `margin-left` / `padding-left`。结果包装层被压成 100% 宽（748px）、又被 `margin-left` 左移 `lead`（真机实测 389px）、内容区再被 `padding-left` 占掉后只剩约 360px：表格从右侧被裁掉（4 列只显示 3 列）、整个框左移——就是用户截图里的「错位」（截图实测：框 298→1046，表格从 683 开始、被裁在 1046）。修法：宽表框改画在 `<table>` 上，并加回归测试挡住「只覆盖宽度」这类半套改动。
- **2026-10-27 第二次修正（用户反馈「表格的下滚动条超出左边的位置」）**：上一版把 DSH 的 bleed 布局原样保留，宽表 hover 时的横向滚动条就落在包装层的 border box 上——包装层左缘在聊天滚动区左缘（正文列左缘再左移 `lead`），滚动条于是从表格左边 130+px 的地方开始（用户截图里条左端明显在框左缘之外）。修法即上面的重新装箱：包装层左缘 = 表格左缘，滚动条因此正好落在表格自己的宽度内（表格不超宽时与框等宽）。右侧额度当时先保留为 DSH 的出血量，第三次 / 第四次修正再逐步收紧到正文列右缘。回归测试改为钉住重新装箱的 4 条声明，并禁止其它规则再碰这四个属性；fill 表的包装层仍不得改动。
- **2026-10-27 第三次修正（用户反馈「很长的表格右边又超出显示范围」）**：DSH 给宽表设的是 `width: max-content`，所以表格比可用宽度还宽时保持自然宽度、被包装层在右缘裁掉，既看不到最后一列也看不到外框右边线。修法：给 `.md-table-wide > table` 加 `max-width: 100%`——放得下的宽表仍是自然宽度，放不下的把列内容换行收进可用宽度；锁定了列宽的宽表由 `onWrapperResize` 按「包装层宽 − 表格自身边框」重排并写回内联宽度。
- **2026-10-27 第四次修正（用户反馈「表格右边超出聊天内容最右边的显示区域」）**：第三次修正把上限放在「正文列 + 右侧留白」——真机 1280 窗口实测正文列右缘 1150.22px，表格右缘 1240.98px（超出 90.77px，4 列表格也超出 17.33px）。修法：包装层的 `max-width` 从 `calc(100% + var(--dsh-table-spare))` 收紧为 `100%`（表格的 `max-width: 100%` 不变）；同时给宽表单元格加 `min-width: 0`——DSH 的 `min-width: 100px` 再加 32px 内边距意味着 6 列最少要 792px，不解除这个下限，收紧后的上限对 6 列以上表格仍然无效（会再次被裁或滚动）。收紧后真机复测：4 张宽表右缘都不超过 1150.22（5 列 747.44px、右缘 1150.22，差值 0；4 列 733.44 / 747.44），`scrollWidth == clientWidth`，单元格 `min-width: 0`。
- **2026-10-28 第五次修正（用户反馈：要 Element 表格那样，列保持原长度、放不下出横向滚动条）**：第四次的「收窄换行 + 去掉 min-width 下限」会让窄列挤扁、行高变大，用户明确要列宽保持自然长度、容器固定在正文列内、超出时横向滚动。修法：撤掉表格的 `max-width: 100%` 与单元格 `min-width: 0`（恢复 DSH 的自然列宽 / 100px 下限），包装层固定 `overflow-x: auto` + `padding-bottom: 0`——放不下时出现常驻横向滚动条，可滚到所有列。真机 1280 窗口复测：4 张宽表的包装层都是 `747.44px`、右缘 `1150.22`（与正文右缘差值 0，不再伸进留白），表格保持自然宽 `1056.22 / 764.77 / 1192.47 / 1048.09px`，`scrollWidth > clientWidth` 且条高 5px，页面无横向溢出（`innerWidth 1280`）；列宽分配沿用 DSH 原有度量。
- **2026-11-04 最小列宽回调（用户反馈「第一列这种内容很少的列也占据了很长的宽度」）**：DSH 给每个 `th/td` 设的 `min-width: 100px` 是内容盒，加上插件自己的 12/16px 左右内边距，任何列的最小占位约 128px——`#` 这种一两字符的列也被撑到同样宽。修法：通用单元格规则里把下限换成插件自己的 64px 边框盒下限（`min-width: calc(64px - 12px - 16px)`，与拖拽的 64px 下限一致，拖窄列不会先跳宽），DSH 的长文本上限 `max-width: min(30vw, 320px)` 保持原样，换行位置不动。离线高保真预览（真实 DSH 表格 DOM/CSS，1200 宽，10 列样表）实测：总宽 1333 → 934px、`#` 列 129 → 65px、其余短列收到 64px 下限；fill 表与宽表的滚动行为不变。

### 18.2 交互：document 级指针事件，首次拖动才锁定列宽

DSH 的 Markdown 渲染器（`MarkdownText`）是 memo 化的 mdast switch，没有表格渲染扩展点（见 §17 之外的 2026-10-26 结论），所以交互不能做成 React 组件。`src/table-resize.js` 只做 DOM 侧接线：

- **命中区**：表头单元格右缘 6px（`EDGE_ZONE`，`thead th` 内、≤12 列）。内部分界线始终响应；**最后一列的右缘只在宽表响应**——那是表格自身的右边框，拖它改最后一列的宽、表格总宽跟着变（fill 表的右边框属于 100% 宽的包装层，拖了没有效果，保持不响应，见 `isResizeBoundary`）。鼠标进入命中区时给 th 加 `data-everforest-edge`，右侧画 2px 提示线（2026-10-30 起用 `--everforest-color-table-handle`，取调色板 `headerAqua` `#569D79`，不再是偏亮的强调色 `brand-primary`；提示线也从上下各让 25% 改为整列高 `top: 0; bottom: 0`，更容易看见），光标变 `col-resize`；离开即消失。**不加任何 DOM 节点**（命中区靠指针坐标算，提示线是 `th::after`）。宽表最后一列的提示线改成 `right: 0`，否则会被裁在滚动包装层外、只剩一半。
- **首次拖动才锁定**：pointerdown 时才量各列 `getBoundingClientRect().width`，写 `data-everforest-resizable="N"` + `--everforest-col-1..N`（px），并切 `table-layout: fixed`。锁定同时给 cell 加 `box-sizing: border-box`——否则量到的 border-box 宽度会按 content-box 写回去，每列被 padding（10px 16px）撑宽 32px，表格整体变宽（离线验证实测 998→1096px，已修复并纳入回归）。
- **锁定宽度向下取整到 0.5px 网格**：`normalizeWidths` 的目标宽度取 `floor(可用宽度 × 2) / 2`，保证各列 px 之和 **不超过** 容器内容宽。表格是 `width: 100%` + `table-layout: fixed`，列和一旦比内容宽多半像素，表格就被撑大、`scrollWidth` 取整 +1，底部会出现一条「能看见但滚不动」的横向滚动条（2026-10-27 用户反馈：内容宽 747.44px，列和 747.5px → `scrollWidth` 748）。向下取整后列和 747px，表格仍是 747.44px、`scrollWidth` 747，滚动条消失；0.5px 的对齐网格不变。
- **拖动 = fill 表在相邻两列重分配、宽表只改被拖的那一列**：fill 表（`<4` 列，宽度 100%）用 `clampSpan` 保持两列宽度和不变，因此**表格总宽不变**；宽表（`md-table-wide`）宽度自由，用 `resizeColumn` 只改被拖的列、其余列不动，**表格总宽 = 列宽之和**，每次拖动都同步写 `table.style.width`。指针坐标从拖动起点算（不是累加），+60px 实测列宽 +60。两种表都保持单列最小 64px（`MIN_COLUMN_WIDTH`）。pointer 事件挂在 `document` 上，指针移出单元格甚至表格仍可继续拖。
- **2026-10-28 第六次修正（用户反馈：宽表最后一列拖不窄、所有列都调小也调不小）**：根因有两条——(1) 最后一列的右缘（表格自身右边框）被 `edgeHit` 排除（`index >= cells.length - 1` 直接返回 null），所以最后一列没有自己的拖动柄；(2) 拖动只做相邻两列重分配、表格总宽恒定，于是把各列调窄时多出来的宽度只会一路推给最后一列，而最后一列既不能把宽度传出去（它是最后一列）也没有外侧手柄。表现就是「始终有一列宽度没法变小」。修法：宽表改为每列独立改宽、表格总宽 = 列宽之和（拖完即刷新 `table.style.width`，`width: max-content` 的包装层随之变宽/变窄，放不下继续出滚动条、放下滚动条消失），`edgeHit` 对宽表放行最后一列右缘（`isResizeBoundary`），并给最后一列的提示线补 `right: 0`。fill 表仍是原来的一对两列重分配（它的总宽必须等于容器宽，不能改）。
- **复位**：双击边缘 → 移除属性/变量，回到 DSH 自动布局；拖动中按 Esc → 恢复拖动前宽度。双击不是用 `dblclick` 事件，而是「同一列边界、两次 press 间隔 ≤500ms、两次坐标差 ≤8px、且上一次 press 没有真的拖动过」——`pointerdown` 里的 `preventDefault()` 会抑制 Chromium 的兼容鼠标事件，`dblclick` 不保证送达；「上一次没有拖动」保证拖完立刻再按同一处分界不会误复位。2026-10-28 梳理时删掉了 `dblclick` 监听：实测原生 `dblclick` 从不送达（`pointerdown` 的 `preventDefault()` 已把它抑制掉），那条兜底路径是死代码（见 §18.3）。
- **拖动期视觉状态**：`data-everforest-col-resize` 打在表格的滚动包装层（不是 `<html>`），拖动期间的 `cursor: col-resize` / 禁止选中只作用于这张表的子树。第一版为求「全窗口都是 resize 光标」把状态放在 `<html>` 并用 `html[data-…] *` 选择器，真机实测每次按下 / 松开要 **~260ms**（整页样式失效重算，聊天窗口明显卡顿）；改为包装层后同一操作 **~2ms**（首帧测量：down 1–3ms、up 2ms、拖动中 0.4–4ms）。光标只在表内变成 resize 是接受的取舍。
- **跟随列宽**：`<4` 列的 fill 表宽度是 100%，锁定后用 `ResizeObserver` 观察包装层，聊天列宽变化时按比例重排各列（保持总和=容器宽）；宽表（`md-table-wide`）锁定后是显式像素宽（内容宽 + 自身 1px 外框），**不跟随容器**：窗口变窄时保持列宽、由包装层横向滚动（Element 表格式），窗口变宽也不自动撑回去。未锁定的宽表同样按 DSH 的自然列宽排版、放不下就滚动。
- **状态以表格元素为准**（attribute + CSS 变量是当前页面的真源）；2026-10-31 起另有一份**浏览器本地列宽缓存**（§18.6：独立 localStorage key、不进 Host），在表格被重挂载时用来恢复。table 元素不是 MarkdownText 管理 `style`/`class` 的对象，因此内联属性和变量不会被 React 覆盖。
- **边界**：触摸不启用——2026-10-31 评估后**决定不做**（mouse/pen only）：手指拖表头会与宽表的横向滚动抢手势，且触摸端没有 hover、拖动柄不可发现；评估与代价见 [assessment.md](assessment.md) §24。>12 列不响应拖动；fill 表拖动只在相邻两列间重分配、不改表格总宽（它必须等于容器宽），宽表拖动改表格总宽（可以一路拖窄到放进正文列，或拖宽到溢出后滚动）；`md-table-wide` 是 rc.3 的字面工具类（不是 CSS modules 哈希），和 `_tableScroll` 一样属于 DSH 升级时要复查的选择器面。

### 18.3 实现清单

- 新增 `src/table-resize.js`（512 行：样式表 + 控制器 + 纯函数 `clampSpan` / `resizeColumn` / `nextColumnWidths` / `normalizeWidths` / `isResizeBoundary` + 常量契约）、`tests/table-resize.test.mjs`（14 项：属性契约、样式表作用域/规则/生成列宽、drag 态、纯函数数学（含「列和不得超过可用宽度」「宽表最后一列可拖动、fill 表不可」「fill 重分配 / 宽表单列改宽」回归）、无 DOM 与 listener 生命周期）。
- `src/table-resize.js`（2026-10-28 第六次修正）：新增 `resizeColumn`（宽表单列改宽）与 `isResizeBoundary`（内部分界线始终响应、最后一列只对宽表响应）；宽表拖动时同步写 `table.style.width`（列宽之和），`lock` / 拖动 / Esc 恢复统一走 `applyWidths`；resize 样式表新增 1 条「宽表最后一列提示线 `right: 0`」规则（18 → 19 条）。
- `src/table-resize.js`（2026-10-28 梳理，522 → 512 行，行为不变）：删掉从未送达的 `dblclick` 监听与 `onDoubleClick` 死路径（double-click 复位只靠两次 press 的检测）；合并 `tables` Map 与 `locked` Set 两套锁定状态（Set 冗余，dispose 直接遍历 Map 的键）；`paintWidths` 并入唯一的写入口 `applyWidths`；`onPointerMove` 的两条分支收敛成 `nextColumnWidths`（fill 动相邻两列 / 宽表只动被拖列），提交路径只剩一份；`onPointerUp` 不再重复 touch 判断（touch 根本不会进入拖动）；抽 `isWideTable()` 消除三处重复的 `parentElement.classList.contains('md-table-wide')`。`tests/color-mode.test.mjs` / `tests/table-resize.test.mjs` 里重复的 CSS 解析 helper 抽到 `tests/support/css.mjs`（36 行，两边共用）。
- `src/color-mode.js`：`MARKDOWN_SCOPE` 改为导出（resize 样式表复用同一作用域）、新增 `TABLE_FRAME` 与 **8 条**表框 literal 规则（宽表包装层重新装箱 + 常驻横向滚动、fill 表外框 + 圆角、宽表 `<table>` 边框、列线、末列、末行、首列/末列内边距）。
- `src/color-mode.js`（2026-10-29）：滚动条部分只留 **2 条** literal 规则——`::-webkit-scrollbar { height: 10px }`（固定轨道）与 `::-webkit-scrollbar-thumb { border-top: 0; border-bottom: var(--everforest-table-scrollbar-inset, 5px) solid transparent; background-clip: content-box }`（静止画 5px，inset 留给控制器逐帧改写）。**没有** `:hover` 规则：滚动条伪元素不能过渡，hover 态改由 `src/table-scrollbar.js` 动画驱动。color-mode 样式表 **48 → 50 条**，字面规则 16 → 18 条。
- 新增 `src/table-scrollbar.js`（约 260 行：常量契约 `SCROLLBAR_INSET_VARIABLE` / `REST_SCROLLBAR_INSET` / `HOVER_SCROLLBAR_INSET` / `SCROLLBAR_GROW_MS` + 纯函数 `scrollbarInsetAt` / `isScrollbarPoint` + `installTableScrollbarHover` 控制器）、`tests/table-scrollbar.test.mjs`（12 项：常量、缓动与钳制、命中几何、listener 生命周期、逐帧 inset 序列、重复 pointermove 不重启、中途反向从当前值重算、触摸 / 非滚动 / compact 排除、reduced-motion 与无 rAF 瞬切、pointerleave / blur 收起、切换目标表时旧表复位、dispose 清理）。
- `src/client-entry.js`：新增 1f effect（`installTableScrollbarHover({ document, window })`；安装失败只 warn、动画缺失但样式与 rest 态不受影响）；`scripts/build.mjs` 的 `SOURCES` 在 `table-resize.js` 之后插入 `table-scrollbar.js`，`client.js` 重建。
- `tests/color-mode.test.mjs`（2026-10-29）：literal 规则表改 2 条（10px 轨道、var 内缩 thumb）；「10px 轨道 / 5px inset pill」用例断言两条规则、无 `::-webkit-scrollbar` 的 `:hover` 规则、且样式表里只有这两条 `::-webkit-scrollbar` 选择器（不得出现未加作用域的条规则，否则会改到全应用的滚动条）。
- `src/color-mode.js`（2026-11-10，§18.1）：滚动条 literal 规则 2 → **3 条**，新增 `${TABLE_FRAME}.md-table-wide::-webkit-scrollbar-track { border-bottom: .5px solid var(--dsw-alias-border-l3) }`（宽表下沿补线）。color-mode 样式表 54 → 55 条、字面规则 21 → 22 条。`tests/color-mode.test.mjs` 同步：literal 规则表加 1 条、滚动条白名单改为 3 条，并新增「track 规则必须限定在 `.md-table-wide`、fill 表不得出现该规则」与边框值断言。
- `src/client-entry.js`：新增 1e effect（注入 `dsh-everforest/table-resize` 样式表 + `installColumnResize({document, window})`，cleanup 先 dispose 再移除样式表）。
- `scripts/build.mjs`：`SOURCES` 增 `table-resize.js`（`color-mode.js` 之后、`client-entry.js` 之前）；`client.js` 重建。
- `src/table-resize.js`：`onWrapperResize` 只服务 fill 表（宽表保持列宽、由包装层滚动，不观察容器）。
- `tests/color-mode.test.mjs`：literal 规则表更新为上面的 8 条并补 `border-l1..l3` 外部变量白名单；宽表回归测试钉住重新装箱的 6 条声明（`width/max-content`、`max-width/100%`、`margin-left/padding-left: 0`、`overflow-x/auto`、`padding-bottom/0`），并断言表格不得再被 `max-width` 收窄、单元格不得改 `min-width`、**其它**规则不得再碰重新装箱的属性、fill 表包装层不得改动、宽表框必须落在 `> table` 上。`tests/integration.test.mjs`：常驻样式表 5 → 6 张、新增 table-resize 样式表断言。
- 常驻样式表 5 张（color-mode / table-resize / selection / active-session / theme-spotlight），含设置页样式共 6 张；2026-10-30 曾另有导航图标样式表（共 7 张），2026-11-06 改走官方 `settings.section.icon` 槽位后删除，当时回到 6 张（§19；现行 11 / 12 张，见 §12 / §26 / §28）。
- 2026-10-31（§18.6）：新增 `src/colwidth-store.js` 与 `tests/colwidth-store.test.mjs`；`src/table-resize.js` 增加列宽记忆（`memoryWidths` / `tableMemoryKey` / 首帧扫描 + MutationObserver / 拖动结束写 / 双击删）；`src/client-entry.js` 1e effect 接线；`scripts/build.mjs` 的 `SOURCES` 插入 `colwidth-store.js`；`client.js` 重建。

### 18.4 验证

- **自动化**：`node --test` 全量 **296/296**（1.3.0 的 262 项 + 2026-10-31 列宽记忆 34 项：`tests/colwidth-store.test.mjs` 21 + `tests/table-resize.test.mjs` 新增 13，后者含拖动写记忆 / Esc 不写 / 双击删条目 / MutationObserver 晚挂载与 dispose / 无 memory 等价 / 卸载表释放等事件路径）；`npm run check`（palette / build / contrast）全绿。color-mode 样式表 50 条规则、resize 样式表 19 条规则、滚动条动画的命中几何与逐帧序列由测试逐条钉住；列宽记忆的 key / 签名 / TTL / 300 条淘汰 / 坏数据与坏 storage 由 `tests/colwidth-store.test.mjs` 钉住。
- **性能（2026-10-31，Chromium 156 实测，import 真实 `src/colwidth-store.js` + 真实 `localStorage`，封顶 300 条）**：写入（拖动松手，读整包+改一条+剪枝+写回）现实最坏 0.72 ms / 理论最坏（300×160 字符 key×32 列，118 KB payload）1.00 ms；双击删除 0.28 / 0.40 ms；单表恢复（getItem+parse+normalize+prune）0.24 / 0.40 ms（常见 20 条 2 KB payload 为 0.011 ms）；20 张表同批恢复 4.65 / 7.92 ms；`localStorage.setItem` 118 KB 为 0.09 ms（`getItem` 由 Chromium 内存缓存，0.2 µs 量级）；TTL/上限剪枝 0.11 / 0.20 ms；`headerSignature` / `tableWidthKey` 0.0004 / 0.0001 ms。`MutationObserver` 回调只遍历新增节点，未发现表时不读存储（微秒级）。真实会话量级（几十条、几 KB、单页 2–5 张表）各环节都在 0.01–1 ms，远低于一帧预算；极端封顶场景（20+ 张表同批恢复）约 8 ms，仍在单帧内。（如需进一步压低，现成杠杆是「一批只解析一次 payload」，但会引入缓存失效逻辑，当前不值得。）
- **真实浏览器（2026-10-31，共享调试 Chromium）**：独立 harness 页加载**真实** `src/table-resize.js` / `src/colwidth-store.js`，53 项检查全部通过（`.tmp/colwidth-memory/verify/results.json`）。关键读数：fill 表恢复列和 `746` = 容器内容宽 `746`、`scrollWidth == clientWidth == 746`、`maxScrollLeft 0`、条高 `0`（无幽灵条）；宽表恢复 `[200, 250, 300, 350]`、`tableWidth 1101`（列和 1100 + 1px 外框）、`max-width: none`、可滚动；表头签名 / 列数不符 → 保持自动布局；双击后条目被删、回到自动布局；真实拖动后存储宽度与屏幕逐像素一致（`338.5 / 407.5`）；301 次写入后保留 300 条、最久未写被淘汰（payload 22,224 B）；TTL / 未知版本 / 坏 JSON / 坏条目都被丢弃；`MutationObserver` 晚挂载的表被恢复；console 零错误。注：早前一轮 `scrollWidth 747 / clientWidth 746` 的失败已定位为 harness 自己给单元格加四边 `.5px` 边框的近似 CSS 造成（真实 DSH 的 fill 表 `<table>` 无水平外边框），修正 harness 后 `746/746`。
- **离线预览（高保真）**：`.tmp/table-preview/`（`gen.mjs` 用真实 `tokensFor()` + `colorModeStyles()` + 真实 DSH rc.3 样式表/真实 token 变量/真实表格 DOM 生成 6 档页面；`serve.mjs` 只读静态服务；截图在 `shots/`）。DPR 1 下实测外框/列线各 1px 实色，th 13px/500、td 13px/400（与 rc.3 `--dsw-font-markdown-table*` 一致）。
- **交互实测（真实浏览器，synthetic PointerEvent + 真实 DOM）**：hover 边缘 → `th[data-everforest-edge]` 出现；pointerdown → 锁定、`--everforest-col-1..3` = 332/333.5/332.5；+60px → 332/393.5/272.5（列对和 666 不变）；表格宽 998 不变、锁定后各列 rect 与锁定前一致（box-sizing 修复后）；双击 → 属性/变量清空、回到自动布局；Esc → 恢复拖动前宽度；console 零错误/零警告。
- **真实鼠标事件（CDP `Input.dispatchMouseEvent`，不是合成事件）**：在预览页上用真实 hover → press → move → release 复跑：hover 提示线 `2px rgb(131,192,146)` 出现；press 后列宽 332/333.5/332.5、表格 998 不变；move +60 → 332/393.5/272.5；release 保持；**双击（两次真实 press）在绝对边缘复位成功** → `data-everforest-resizable` 为空、`table-layout: auto`、列宽回到 332.23/333.5/332.27。双击必须用「两次 press 的间隔检测」而不是 `dblclick`：`pointerdown` 里的 `preventDefault()` 会抑制 Chromium 的兼容鼠标事件，`dblclick` 不一定送达（实测反例即由此发现）。Esc 取消同样通过；宽表 rest / hover 包装层高度 266 / 266（滚动条补偿成立）。
- **真机（2026-10-27）**：把重建后的 `client.js` 放入 desktop profile 由 HMR 热替换（统计到的 bundle mtime 变化 → `clientModules.rebuilt` → 页面热换模块，无需刷新），随后在真实 DSH 窗口里用 `evaluate_script` 做**隐藏探针**（容器 `position:fixed; left:-20000px`，挂载后即移除，不改变用户可见界面）：
  - 样式落地：`style[data-plugin-css="dsh-everforest/table-resize"]` 存在；color-mode 样式表含 `tableScroll`；真实 rc.3 DOM 上实测 wrapper `1px solid rgba(101,115,109,0.9)`（l3）、radius 8px、`th` 右线 `rgba(...,0.78)`（l2）、首列 padding-left 16px、末列 padding-right 16px、末行 `border-bottom: 0`；th 字体 `500 13px/22px`。
  - 交互（真实窗口的真实 document 监听器）：合成 pointer 事件在 `_markdown_1ypvv_5` 容器里 hover 到 `th` 右缘 → edge 属性出现、`::after` 2px `rgb(131,192,146)`；press → 锁定 3 列、表格宽 898 不变；+60 → 299/360/239（列对和 599 不变）；release 保持；真实边界上的第二次 press（双击）→ 属性/变量清空、`table-layout: auto`；Esc → 恢复。ResizeObserver：容器宽 898 → 698 后列宽自动重排为 232.5/233/232.5（和 698）。
  - console 里没有 everforest 相关错误/警告（仅有本机既存的 `ws://127.0.0.1:9230/ingest` 观测服务失败，与本插件无关）。
  - 说明：真机探针的表格是「真实 DOM + 真实样式 + 真实插件监听器」但由脚本挂载；真实 React 渲染路径（MarkdownText 流式输出）无法在不污染当前会话的前提下注入，交给用户目检与后续会话自然覆盖。
- **真机回归（2026-10-27 用户反馈：拖动一点点后表格底部出现一条无法滚动的横向滚动条）**：在真实聊天的 3 列表格上复现——锁定后列和 747.5px 比容器内容宽 747.44px 多 0.06px，`table-layout: fixed` 把表格撑到 747.5px，`wrapper.scrollWidth` 取整为 748 > `clientWidth` 747，出现滚动条但可滚距离不足 1px。修复（预算向下取整到 0.5px）后在同一张真实表格上复测：锁定列和 747px、表格仍 747.44px、`scrollWidth` 747 = `clientWidth`，无滚动条；+2px 与 +80px 拖动后列和保持 747px、均无滚动条；双击复位回到自动布局。`normalizeWidths` 增加「列和不得超可用宽」的参数化回归用例。
- **真机回归（2026-10-27 用户反馈：宽表「错位」、右侧列被裁）**：截图实测外框 `298→1046`、表格从 `683` 开始、在 `1046` 被裁（4 列只显示 3 列），与「包装层 100% 宽 + DSH 的 `margin-left:-389 / padding-left:389` 仍在」的几何完全吻合。根因：我们的 `width: max-content; max-width: 100%` 覆盖了 DSH 的 bleed 宽度却没覆盖它的 margin/padding。修复后用真实 assistant 消息体里的隐藏探针复测：包装层 `border:none`、`width:1517px`（= 聊天滚动区内容宽）、`margin-left:-388.78px`、`padding-left:388.78px`（DSH bleed 原样）；`<table>` 有 `1px solid rgba(101,115,109,0.9)` 边框，表格左缘与消息正文左缘对齐（差值 0），4 列自然宽 `133/133/353/261` 全部可见，`scrollWidth == clientWidth`；锁定该宽表后 `data-everforest-resizable=4`、`table-layout: fixed`、表格宽 879px 不变。离线预览同步补齐了 DSH 的聊天层级与 bleed 规则，并加入复刻「分镜」消息的 4 列长文本回归表。
- **真机 + 离线复测（2026-10-27，滚动条越出表格左边 / 表格右边超过正文列）**：重新装箱后包装层左缘 = 表格左缘（差值 0）；真机 1280 窗口正文列 747.44px、右缘 1150.22，收紧到正文列后宽表右缘不再超出；HMR 热替换（color-mode 样式表已更新、不再引用 `--dsh-table-spare`）与锁定列宽行为同时得到验证，最终形态见下一条。
- **Element 表格式复测（2026-10-28 用户反馈：列保持原长度、放不下出横向滚动条）**：离线（1200px 窗口，7 张表）：宽表包装层一律 `748px`、右缘 `971.5`（= 正文列右缘，差值 0），表格保持自然宽 `753.34 / 799 / 1325.27 / 914.61px`，4 张溢出表的 `scrollWidth > clientWidth` 且 `offsetHeight − clientHeight = 5px`（常驻横向滚动条）；`overflow-x: auto`、`padding-bottom: 0`、rest 与 hover 一致；锁定后表格保持 `1325px`（inline `1324px` + 1px 外框）、+40px 拖动相邻两列 `171.5→211.5 / 353→313`（列和不变）、`scrollLeft` 可到 577（= 1325 − 748），双击复位回自然宽；页面 `scrollWidth 1195 = 视口内容宽`。真机（dsh-app MCP，1280 窗口，session「代码生成视频工具推荐」，HMR 热替换后）：4 张宽表的包装层都是 `747.44px`、右缘 `1150.22`（与正文右缘差值 0，不再伸进右侧留白），表格自然宽 `1056.22 / 764.77 / 1192.47 / 1048.09px`，滚动条高 5px，页面无横向溢出（`innerWidth 1280`）；截图 `.tmp/lead/live-element.png`。
- **宽表最后一列复测（2026-10-28 用户反馈：最后一列拖不小、所有列都调小也调不小）**：离线（1200px 窗口，Element-scroll 5 列表，`.tmp/table-preview/drive-wide-input.mjs` 走真实 CDP 鼠标事件）：最后一列右缘 hover 出 2px 提示线（`right: 0`、`cursor: col-resize`），真实拖动 −120px 后该列 `155.5 → 64`（触底 64）、其余四列 `291 / 171.5 / 353 / 353` 不变、表格 `1325 → 1233.5`；随后逐列拖到 100px：列和 `1041.5 → 970 → 717 → 464`、表格 `465px`、包装层 `465px`（`max-content` 贴合）、`scrollWidth == clientWidth == 465`（无滚动条）、页面无横向溢出；最后一列再拖宽 +400px → 表格 `865px`、滚动条回来（5px）；双击复位回自然宽 `1325.27`、`table-layout: auto`。fill 表（3 列）外缘 hover 不出现提示线、内部分界线正常。真机（`.tmp/lead/drive-live-wide.mjs` 用 CDP `Input.dispatchMouseEvent` 直接驱动 dsh-app 窗口，1280 窗口，session「代码生成视频工具推荐」，HMR 热替换后）：4 列宽表自然宽 `1192.47px`、包装层 `747.44px`；最后一列右缘 hover 出提示线（`col-resize`、`right: 0`），真实拖动 −120px → 最后一列 `353 → 232.5`、其余 `314 / 171.5 / 353` 不变、表格 `1192.47 → 1072`、`scrollWidth 1192 → 1072`；逐列拖窄后列和 `877 → 825.5 → 592.5 → 510`、表格 `511px`、包装层贴合 `511px`、无滚动条、页面无横向溢出；双击复位回 `1192.47px`、`table-layout: auto`。截图 `shots/last-column-handle-dark-soft.png`、`shots/last-column-shrunk-dark-soft.png`、`shots/last-column-fitted-dark-soft.png`。
- **全场景自测（2026-10-28 代码梳理后）**：离线高保真页（`.tmp/table-preview/scenarios.mjs`，走真实 CDP `Input.dispatchMouseEvent`，不是合成 PointerEvent）**106/106 项通过**，报告 `.tmp/table-preview/scenarios-report.json`。覆盖：样式表安装 + 19 条规则 + 最后一列提示线规则；fill 表（2 / 3 列）hover 提示线 / 光标 / 颜色、press 锁定、相邻两列重分配与总宽不变、无幽灵横向滚动条、指针移出表格继续拖、Esc 取消、两次 press 复位、64px 下限、右键不响应、文本列 `748 → 520 → 748` 时 ResizeObserver 重排；宽表（4 / 5 列）自然列宽、右缘对齐正文列、5px 常驻滚动条、内部边界拖拽只改被拖列而表格总宽跟随、最后一列右边框可拖（提示线 `right: 0`）、逐列拖窄到放进正文列后滚动条消失且无幽灵条、再拖宽滚动条回来、Esc 恢复表格宽、双击复位、锁定后窗口变窄保持像素宽只滚动；异常表（2 列、12 列上限、13 列、无表头、compact 变体、markdown 容器外、单列表）全部静默不响应；生命周期（两张表同时锁定互不影响、`window` blur 结束拖动、dispose 移除样式表并还原所有锁定表、reload 后重新安装）；深 / 浅两套主题各跑一遍，console 零错误。
- **真机复测（2026-10-28 梳理后，`client.js` md5 `fd328693…`，HMR 热替换后，CDP 真实鼠标输入）**：fill 表（2 列）：hover 提示线 2px、press 锁定、+40px 后列宽 `203.64 / 541.8 → 243.64 / 501.8`、表格 `745.44px` 不变、`scrollWidth == clientWidth`、双击复位；宽表（4 列，session「代码生成视频工具推荐」）：最后一列右边框 hover 出 2px 提示线（`right: 0`），拖 −120px → 最后一列 `353 → 232.5`、其余三列不动、表格 `1192.47 → 1072px`，逐列拖窄到 `511px` 后容器贴合、滚动条消失、页面无横向溢出，双击复位回 `1192.47px`；验证后已切回原会话，未留下锁定表。
- **滚动条机制探针（2026-10-29，共享调试 Chromium / DPR 1）**：在独立探针页上逐条验证——① `::-webkit-scrollbar:hover` 不匹配：真实指针停在 5px 条上，条高仍是 5px（`offsetHeight − clientHeight = 5`）；② `包装层:hover::-webkit-scrollbar` 匹配，但指针在元素内任意位置就触发，且 5 → 10px 时包装层 `offsetHeight 9 → 14`（+5px 布局位移），语义也不对；③ **CSS 过渡 / 动画在滚动条伪元素上不运行**：给 `::-webkit-scrollbar-thumb` 写 10s 的 `transition`，计算值显示已生效，但 `getAnimations({subtree:true})` 为空、10s 后与 0s 的像素一致（直接是终态）——所以过渡不能用 CSS 写；④ 指针在原生滚动条上时事件仍到页面：document 级 capture 监听到 `pointermove`，`target` 正是滚动条所属的包装层，坐标落在条内（`y 123.25`，条 `119.25–129.25`）；⑤ 包装层的自定义属性能被子滚动条伪元素继承：包装层 inline 写 `--probe-inset: 2.5px` 后 `getComputedStyle(el, '::-webkit-scrollbar-thumb').borderBottomWidth` 读回 `2px`，页面截图里 thumb 由 5px 画成 8px（10 − 2）——逐帧改 inset 会真实重绘，这也是动画方案成立的关键。
- **离线高保真预览（2026-10-29，`.tmp/scrollbar-preview/build.mjs`）**：用真实 rc.3 web-frontend 表格 CSS + 真实 `dsh-client-ui-theme` 全局滚动条样式表 + 真实 `tokensFor()` 六个月色 token + 真实 `colorModeStyles()` 生成 before / after 两页（before = 插件样式表里扣掉 2 条滚动条规则；after 规则数 48 → 50），1280 视口、正文列 747.44px、dark·soft。after：宽表包装层 `747.44 × 189.22`、条高 **10px**、thumb 静止可见 5px（像素行 `256–260`，与 before 的 `256–260` 完全同一位置）、表格自然宽 `1385.63px`、表格底边 `256.41` 两版一致、表格后内容 `267.41 → 272.41`（+5px）、页面 `scrollWidth == clientWidth`（1275）；fill 表（3 列）两版一致（不出现条）。
- **滚动条过渡实测（2026-10-29，`animate.html` / `animate-slow.html`）**：把**真实 `src/table-scrollbar.js`** 内联进上面同一套真实 CSS，用「一行 1px 高、容器中心正好落在条上」的表让 MCP 的真实指针对准滚动条。静止：`inlineInset` 为空、computed border `5px`、像素上 thumb 5 行（`54–58`）；hover 后：`inlineInset 0px`、computed border `0px`、颜色切到 hover 色、像素上 thumb 10 行（`54–63`）。把动画时长放慢到 4s 后逐 50ms 采样，`inlineInset` 走 `4.88 → 4.70 → 4.52 → … → 2.98` 的缓动序列，computed border 逐档 `5px → 4px → 3px → 2px → 1px`（**逐帧动画真的在跑，每次都是滚动条重绘**）；hover 全程包装层高 13px、表格底边与下方内容逐像素不动（**过渡不产生布局位移**）。note：元素级截图会临时切到 overlay 滚动条（页面后续报告 `thickness 0`），刷新即恢复，属截图工具副作用、不是 CSS 问题；视口截图不受影响。
- **滚动条下沿补线离线预览（2026-11-10，`.tmp/scroll-border-preview/`）**：真实 `.tmp/installed-web.css`（当前 DSH web-frontend）+ ui-theme 全局滚动条样式表 + 真实 `tokensFor()` + `colorModeStyles()`，440px 正文列、5 列溢出宽表 / 2 列 fill 表，视口截图逐行采样。宽表：条位 10px、静止 thumb 仍是 5px pill 且位置不变；新规则在条位最下一行画出 1px `border-l3` 线（DPR 1，与表格底框同色），before 版无此行；`.5px` 渐变停止点写法在 DPR 1 完全不绘制 → 改用 `border-bottom`。fill 表与不溢出的宽表无任何变化。
- **残余（人工项）**：本轮没有真机读数——共享调试 Chrome 打不开需要 token 的 Web GUI（`dsh web authentication required`），本会话也没有桌面 app 的 MCP 通道；改动是 Client 半部（样式表 + 控制器），`client.js` 重建后刷新页面即生效，真实窗口的 hover 手感目检留给用户（见 §18.5 第 7 条）。

### 18.5 已知风险

1. **选择器面**：`[class*="tableScroll"]`、`.md-table-wide`、`thead th`、document 级 pointer 事件，DSH 升级改 Markdown 渲染结构时交互会静默失效（样式仍在）；与 §13.7 的选择器风险同源。
2. **依赖 DSH 的表格度量**：重新装箱依赖 DSH 的 `.md-table-wide` 类名与 `.body` 布局；包装层不再读 `--dsh-table-spare`。列宽由 DSH 的单元格度量（`padding`、`max-width: min(30vw, 320px)`）与插件下调后的 64px 最小列宽共同决定（2026-11-04 起覆盖了 DSH 的 `min-width: 100px`，见 §18.1），DSH 改 padding / max-width 会改变列宽与换行位置。fill 表包装层仍完全不碰。
3. **宽表框形态**：宽表框画在 `<table>` 上，因此没有圆角；表格比正文列宽时列宽保持自然长度、由包装层横向滚动（10px 条位、静止可见条 5px、hover 画满 10px，2026-10-29），横向滚动时框的右边线随内容移出视口。
4. **重挂载不再丢列宽，但依赖 DSH 内部锚点**：宽度由 §18.6 的本地缓存恢复；缓存靠 `data-conversation-session` / `data-chat-node-key` 两个 DSH 内部属性（无公开契约），升级改名则恢复静默失效、退化为自动布局（不报错），与本节第 1 条同源。
5. **触摸端不做**（2026-10-31 决定，非待办：手势与宽表横向滚动冲突、无 hover 可发现性；见 [assessment.md](assessment.md) §24）；>12 列不提供拖动；列宽现在**跨刷新 / 切会话保留**（§18.6 的本地缓存），但只在同一浏览器同一 origin 有效：Desktop 的 `dsh-app://app` 固定、跨重启保留；用浏览器打开 DSH Web GUI 时端口每次随机，换一次启动就是新 origin（不保留）。
6. **fill 表不能改总宽，宽表可以**：`<4` 列的 fill 表宽度必须等于容器宽，拖动只在相邻两列间重分配；宽表拖动改被拖的那一列、表格总宽 = 列宽之和（因此可以一路拖窄到放进正文列，也可以拖宽到溢出后横向滚动），但拖宽超过正文列后最后几列要横向滚动才能看到；最后一列的拖动柄在表格右边框上，表格溢出时它只在滚动到最右端时可见。
7. **滚动条过渡依赖 Chromium 的事件与私有伪元素行为**：`::-webkit-scrollbar` / `::-webkit-scrollbar-thumb` 的尺寸、命中与「伪元素能否继承自定义属性」都是 Blink 行为（2026-10-29 在共享调试 Chromium 实测）；CSS 过渡 / 动画在滚动条伪元素上不会运行，因此过渡由 `src/table-scrollbar.js` 用 `pointermove` + `requestAnimationFrame` 驱动——若某版本不再把指针在原生滚动条上的事件派发给所属元素，hover 就不再加粗（静止 5px 不变，样式表本身不依赖 JS），若 rAF 不可用或 `prefers-reduced-motion: reduce` 则退化为瞬切。Blink 把滚动条部件的边框宽取整到整 CSS 像素，DPR 1 下只有 5 → 4 → 3 → 2 → 1 → 0 六个绘制态（DPR 2 有半像素档）。Firefox 等非 Chromium 引擎走 DSH 的 `scrollbar-width: thin` 兜底，条不会加粗。可滚动表格的包装层比 1.2.0 高 5px（多出来的是透明条位，位于可见条下方），表格之后的正文整体下移 5px，属预期；不可滚动 / fill 表不受影响。若 DSH / 主题改了全局 thumb 的 `background-clip` 或给 thumb 加边框，插件已重新声明 `background-clip: content-box`，但升级后仍建议目检一次条的形状。2026-11-10 起宽表条位还多一条 `.5px` 下边框（画在 `::-webkit-scrollbar-track` 上，§18.1），同样属于 Blink 私有伪元素行为：Firefox 会忽略该规则（宽表条下沿无这条线，其余不变）；Chromium 升级后一并目检这条线的栅格化与位置。
8. **列宽记忆的失效面**（§18.6）：DSH 改聊天锚点 → 记不住（静默）；retry / 重新生成复用 turn/step → 由表头签名 + 列数拦截；会话 fork 不继承父会话；Web 随机端口不跨重启；多标签 last-write-wins；本地缓存上限 300 条 / 180 天 TTL。

### 18.6 2026-10-31 列宽记忆（localStorage）

**触发**：用户提出「表格修改列宽增加记忆功能」。评估结论（见 [assessment.md](assessment.md) §23）：可做，代价中等偏小；确认方案「localStorage + 300 条上限 + 最久未写淘汰 + 双击删除 + 180 天 TTL」后实现。

**为什么需要**：DSH 聊天行没有虚拟化——滚动、折叠、搜索隐藏、流式输出、向上翻页都**不会卸载**表格 DOM（隐藏只是 `hidden`/`until-found` 属性，表格块用源码偏移量 key 在 frozen/tail/settle 三态间 reconcile），这些场景列宽本来就不丢。真正会丢的只有两处：**切会话再切回**（session 作用域 slot 用 generation key 强制 remount）与**刷新 / 重开**；另外向上翻页新挂载的旧消息也没有宽度。记忆只补这几种重挂载。

**表身份（key = `sessionId|nodeKey|ordinal`）**：
- `sessionId`：`table.closest('[data-conversation-session]')`，ui-conversation 写在会话内容根上；
- `nodeKey`：`table.closest('[data-chat-node-key]')`，ui-chat 的 ChatNodeSeat 写在消息行上；assistant 形如 `14:assistant-step<turn>:<step>`，由事件日志确定性推导，**刷新重放 / 切会话 / 流式输出全程不变**（user 消息是 `13:input-message<uuid>`）；
- `ordinal`：该 node 内「本模块可锁定的 markdown 表」序号（compact 推理变体排除，与拖动作用域一致）。一条消息可渲染多张表（真实样本 2–3 张），必须用序号区分；真实数据里不同会话存在同名表头，所以**不跨会话共享**。
- 两个锚点都是 DSH 内部实现属性（无公开契约），集中成 `SESSION_ATTR` / `NODE_ATTR` 两个常量（`src/table-resize.js`）；拿不到 = 不记忆（退化），绝不报错。来源：rc.5 安装包 `dsh-client-ui-chat` / `dsh-client-ui-conversation` 的 JSX，真实 session journal 实测 40 个会话 / 58 个含表节点（详见 `.tmp/colwidth-memory/dom-anchor.md`）。

**存储**（`src/colwidth-store.js`，独立 key `dsh-everforest/colwidths/v1`）：
- **不进** `dsh-everforest/v1`：强度缓存每次写入只序列化 `{version, light, dark}`，会丢掉列宽；boot 脚本每页解析那份 payload。
- **不进** Host 配置：`cordis.patch.yml` 是用户可读配置，一次写入 = 整份 patch 重写 + profile recompose，和强度偏好共用 revision、每次写都广播给所有浏览器——列宽是 per-browser 布局结果，广播语义本身就是错的；冷启动 schema 校验失败还会让整个插件条目不激活。
- 条目 `{ w, c, h, t }`：半像素网格列宽 / 列数 / 表头 FNV-1a 8 位签名 / 最后写入时间；约 90 B/条。
- 上限 `MAX_COLWIDTH_ENTRIES = 300`（约 27 KB），写入时按 `t` 淘汰最久未写的；`COLWIDTH_TTL_MS = 180 天`，过期条目读时过滤、下一次写入时持久删除；`COLWIDTH_VERSION = 1`，版本不符整包丢弃（cache 语义，不迁移）。读写永不 throw。
- 写入时机：**拖动结束且真的移动过**（`finishDrag` 的 `moved`）写一次；Esc 取消不写；**双击复位 = 删除该条**。恢复前校验 `c === 当前列数` 且 `h === 当前表头签名`（retry 复用 turn/step 时旧宽度不得套到新内容），不符直接丢弃。

**存储硬化与容量**（2026-10-31 复核）：
- key 用 `|` 连接，id 内含 `|` 的表直接不记忆（否则 `a|b` + `c` 与 `a` + `b|c` 会别名同一份条目）；key 超过 160 字符不截断、直接不记忆。
- 表头签名把分隔符与转义字符各自转义成自定界编码（引号 / 反斜杠 / 换行 / U+0001 / 孤立代理都不会让两个不同表头得到同一输入），单格文本上限 512 字符；不含这两个控制字符的普通表头哈希与上一版一致，已写入的条目不需要重新拖动。
- payload 读取前先看长度：超过 `MAX_COLWIDTH_PAYLOAD_LENGTH = 262,144` 字符整包当空、不 `JSON.parse`（防手改 / 损坏值让每次恢复都解析大字符串）。写路径上限有界：300 条 × 160 字符 key × 32 列 = 118,224 字符；真实最坏（key 101、12 列）约 64,524 字符 ≈ 129 KB 配额，离 5 MiB 很远。
- 条目集合放在 null-prototype 对象上，`__proto__` / `constructor` 等键只当普通条目；读写永不 throw，quota 写失败返回 false、旧 payload 保持可读。
- 会话切换后旧会话已锁定的表在下一批 `MutationObserver` 里 `release()`（`pruneDetached`），`tables` Map 不长期持有已卸载 DOM（否则每切一次会话就留一份旧 chat 子树）。

**恢复**：
- 安装时扫一遍 `[class*="tableScroll"] > table`；之后用 `MutationObserver`（`documentElement`，`childList + subtree`）处理后挂载的表：切会话整棵子树替换、`loadEarlier` 前插、流式渲染新建的表。**不监听 scroll**（行不卸载，滚动不是恢复时机）。
- 宽度按表型修复：fill 表用 `normalizeWidths(saved, 当前容器内容宽, 64)` **按比例重排**（列和不得超容器，防幽灵滚动条）；宽表保持绝对像素宽（表宽 = 列和、包装层横向滚动）；容器宽为 0（隐藏 / 折叠）时先套像素，等 ResizeObserver 在显示后重排。
- 恢复走与拖动相同的 `lock()` 路径，因此样式表规则、双击、Esc、ResizeObserver 行为不变；隐藏组里的表也恢复（容器宽为 0 时先按保存像素套上，显示后由 ResizeObserver 重排）。
- `memory` 缺失时行为与 1.3.0 完全一致（无观察器、无存储调用）；记忆读写抛错只影响本次记忆，不影响拖动与样式。

**实现清单**：新增 `src/colwidth-store.js`（纯逻辑：key / 签名 / 校验 / 剪枝 / 读写 / never-throw）与 `tests/colwidth-store.test.mjs`（21 项）；`src/table-resize.js` 增加 `memoryWidths`、`tableMemoryKey`、首帧扫描 + `MutationObserver`、`finishDrag` 写记忆、双击删条（+约 250 行，512 → 759）；`src/client-entry.js` 1e effect 传入 `memory: createColumnWidthMemory()`；`scripts/build.mjs` 的 `SOURCES` 在 `table-resize.js` 前插入 `colwidth-store.js`；`client.js` 重建。`tests/table-resize.test.mjs` +13 项（锚点契约、`memoryWidths` 几何、key/序号/compact、fake DOM 恢复接线、宽表恢复、坏 memory 容错、拖动写记忆、Esc 不写、双击删条目、MutationObserver 晚挂载与 dispose、无 memory 等价、会话切换后卸载表释放）。

**已知边界**：会话 fork 不继承父会话记忆（新 sessionId）；retry 后 node key 变化 → 旧条目成孤儿、由 TTL/上限自然清理；Web 随机端口不跨重启（Desktop `dsh-app://app` 固定）；多标签 last-write-wins（每次写是「读最新 → 改本条 → 写」）；窗口 / 字体 / DPI 变化后 fill 表按比例缩放、宽表保持像素宽。

## 19. 设置导航松树图标（settings-nav-icon；2026-11-06 起走官方槽位）

**触发**：用户要求「设置导航里 Everforest 有了自己的松树图标」。DSH 0.2.1 的 `settings.section` 注册项只有 `id` / `order` / `label`，没有 icon 字段（§11 第 7 条）：ui-settings-general 的 `navIcon(id)` 只认内置 section id，其它一律回退默认齿轮。2026-10-30 先用 DOM hack 实现（与 `dshmarket` / `dsh-notify-me` 同法）：`MutationObserver` 认领文本等于本插件 label 的 `[role="dialog"] nav button`，打 `data-everforest-nav-icon` 标记，再用 `::before` + `mask-image` 藏掉 shell 齿轮并画单色松树。

**2026-11-06 迁移（0.2.2-rc.1）**：0.2.2 新增官方槽位 `settings.section.icon`，同时把导航行改成 `button > span.navIcon > svg` + `span.navLabel`——旧规则 `[marker] > svg` 只匹配直接子级，齿轮没被藏掉，Everforest 行出现「松树 + 齿轮」双图标（`dshmarket` / `dsh-notify-me` 同受影响）。迁移后：

- **只保留组件**（`src/nav-icon.js`）：`createSettingsNavIcon({ h })` 返回一个 React 组件，按 `{ size, active }` 画 16px 方形 SVG（`viewBox="0 0 16 16"`、`fill="currentColor"`、`aria-hidden`），松树 path 是 nav-icon.js 的内置常量 `NAV_GLYPH_PATH`（沿用旧包图标的 glyph；2026-11-08 图标改为鲸鱼后仍保留）；`NAV_ICON_SLOT` 导出槽位名，`NAV_GLYPH_PATH` 导出 path。
- **注册**（`src/client-entry.js` 的 `setupSettingsUi()`）：`slots.inject('settings.section.icon', () => slots.register({ name, id: ENTRY_ID, order: 25 }, SettingsNavIcon))`；**id 必须等于 `settings.section` 的 id**（`ENTRY_ID = 'everforest'`），shell 才会在该行渲染它并替换默认齿轮。slot 声明由 settings shell 在挂载时给出，`slots.inject` 会等待。
- **旧宿主**：0.2.1-rc.x 不声明该槽位，`slots.inject` 不触发，设置导航回退默认齿轮；主题与其它功能不受影响（不再需要 DOM hack，也不再注入 `everforest/settings-nav-icon` 样式表，当时设置 UI 挂载时共 6 张样式表；现行 11 / 12 张，见 §12 / §26 / §28）。
- **验证**：`tests/nav-icon.test.mjs` 4 项（槽位名与松树 path 契约、按 size 画 currentColor SVG、默认 16px 与非法 size 回退、缺少 `h` 时报错）；`tests/integration.test.mjs` 断言注册项 `{ name: 'settings.section.icon', id: 'everforest', order: 25 }`、组件返回 `svg`、以及 dev 包 `slotInjectKeys` 顺序为 `settings.section` → `settings.section.icon` → `shell.overlay`。真机：设置对话框 Everforest 行只剩松树，normal / hover / 选中随行 `currentColor`。

## 20. 2026-10-30 第三方插件兼容别名桥（compat aliases）

**触发**：用户要求「第三方插件页面跟随主题配色」。排查本机已安装的 UI 插件发现，不少插件不直接用 DSH 的真实 token（`--dsw-alias-label-primary` 等），而是**猜**别名命名（`--dsw-alias-text-primary`、`--dsw-alias-bg-primary`、`--dsw-alias-separator-primary`、`--dsw-alias-state-error-primary` …）。DSH 不声明这些名字，插件代码里的 fallback 字面量生效（`var(--dsw-alias-bg-primary, #fff)` → 深色主题下仍是白卡），页面就停在浅色。

**方案**（`src/tokens.js` + `src/client-entry.js`）：

- `COMPAT_ALIASES`：41 个观测到的猜测名 → 最接近的真实 token 的静态映射（文本 / 表面 / 边框 / 交互 / 品牌 / 语义状态六组，见源码注释）；`COMPAT_ALIAS_NAMES` 供启动探测。
- `compatAliasesFor(overlay, isDeclared)`：每个别名**直接拷贝目标 token 的 `{ light, dark }` 值**（不是 `var()` 间接），因此别名与真实 token 一样跟随 6 档强度与深浅；目标必须由 `tokensFor()` 输出，否则抛错。
- 叠加点只有一处：`src/client-entry.js` 的 `applyLayer()` 把 `tokensFor()` + `compatAliasesFor()` 一起交给 `ctx.theme.overrideTokens()`；**不进** `TOKEN_COVERAGE` / token-inventory / 官方 217 token 契约，便于上游修好后一处删除。
- **宿主声明优先**：第一次 apply 时用 `getComputedStyle(document.body)` 探测每个别名 DSH 是否已声明（在我们的覆盖层生效之前），已声明的跳过——未来 DSH 采纳某个同名 token 时不会被我们的内联值遮蔽。
- **准入规则**：别名必须是 DSH 未声明的名字（`tests/tokens.test.mjs` 用 `docs/reference/token-inventory.json` 钉住「不得与真实 token 重名」）；只收实际观测到的名字，优先推动上游插件修复，不主动扩大表。

**边界**：这是猜测名桥，不是万能适配——插件若用别的猜名或硬编码颜色，页面仍不跟随；只影响使用这些自定义属性的第三方页面，DSH 自身 UI 与本插件不受影响；DSH 升级若新增同名 token，启动探测会自动让位。

**验证**：`tests/tokens.test.mjs`（别名与真实 token 不冲突、目标存在、值跟随 6 档）、`tests/integration.test.mjs` 两项——`apply()` 的覆盖层包含别名且等于目标值、「compat alias layer drops names DSH already declares」（模拟宿主声明 `--dsw-alias-bg-primary` 时该别名被丢弃）。全量 `node --test` **262/262**，`npm run check`（palette / build / contrast）全绿。

## 21. 2026-11-07 交互强调色：blue → aqua → green（accent-role split）

**触发**：用户先拿首页截图提问「许多强调色都是蓝色（预览版角标 / 活动工作区文件夹 / 发送按钮），按 Everforest 的配色是不是应该用绿色？」；改完后又贴出官方 Everforest（sainnhe/everforest）Neovim 参考图：「我看到的参考图中的绿色是这样的，感觉和现在的效果不太一样」。

**事实核对**（像素 + 安装包 CSS 双向确认）：

- 首页那三处都是官方 Everforest `fg.blue`（dark·soft = `#7FBBB3`），不是 DSH 默认蓝（`#4176e6` / `#4D6BFE` 系）漏映射；整张贴图里没有 DSH 品牌蓝的像素。
- 它们各自的真实来源（DSH 0.2.2-rc.1 组件 CSS）：
  - 发送按钮：`.GRgSLq_primary{background:var(--dsw-alias-button-info-fill)}`（`ui-conversation` 的 `InputBar`）；DSH 默认该 token = `--dsw-static-deepseek-500`（`#4176e6`，DeepSeek 品牌蓝）。
  - 活动工作区文件夹：`.wnFoaW_folderActive{color:var(--dsw-alias-state-business-primary)}`（`ui-workspace` 的 `Rows`）；深色档默认 = `deepseek-400/500`，浅色 = `deepseek-500`。
  - 「预览版」角标：`.WOwLGG_previewBadge{background:var(--dsw-alias-state-business-tertiary);color:var(--dsw-alias-label-primary-bluish)}`（`ui-conversation` 的 `HeroShell`）；默认 = `deepseek-100/800` + `blue-900 / neutral-bluish-50`。
  - 另外 `state-business-primary` 同时是 DSH 焦点环的 fallback（`focus.css`）与活动 / 选中态（安装包 40+ 个内置 UI 包共 225 处引用），`label-deep-diving` 是聊天里「运行中」状态标签。
- 参考图是官方 Everforest Light · medium（code bg = `#FDF6E3`）：其中占面积最大的绿是 **`statusline1` `#93B259`**（active tab 底、补全浮窗标题条、statusline 段），语法绿是 **`green` `#8DA101`**，`aqua` `#35A77C` 只在少量语法位置出现。也就是说参考图的「UI 绿」是上游的 statusline1 / green 家族，而不是 aqua。

**判断**：`blue` 是 Everforest 官方色，但上游职责是 **Info Messages / Identifiers**；DSH 却拿同一支 DeepSeek 品牌蓝来画主操作 / 活动 / 选中 / 焦点——按 token 名直译成 palette blue 就把整支交互强调染蓝了。第一版改成 `fg.aqua`（Enchanted `interactive-accent` 口径）；对照官方截图后用户确认要的是参考图的绿，**最终改为 `fg.green`**：深色档 `#A7C080` 与参考图 statusline1 完全同值，浅色档用 palette `green #8DA101`（参考图浅色 UI 条是浅一档的 `#93B259`，但那支会让品牌前景掉到 2.32:1、破本项目的 2.5:1 门槛，因此仍用 `green`）。

**改动**（`src/tokens.js`；用户从 4 个方向里选定绿色方案，深浅两档样张见 `.tmp/accent-preview/`）：

| 用途 | token | 旧值 | 新值 |
|---|---|---|---|
| 主发送按钮 / info 实底 | `button-info-fill` | `fg.blue` | `accentFill`（= `fg.green`，light·soft 微深） |
| 上述 hover | `button-info-hover` | `lift(blue, 18%)` | `lift(accentFill, 18%)` |
| 主按钮 hover（不再跳蓝） | `button-primary-hover` | `fg.blue` | `lift(accentFill, 18%)` |
| 品牌 / 主按钮实底 | `brand-primary`、`brand-primary-new-color`、`button-primary-fill` | `fg.blue` / `fg.aqua` | `accentFill` |
| 活动 / 选中 / 焦点环 | `state-business-primary` | `fg.blue` | `fg.green` |
| 上述软底（角标 / info 底） | `state-business-tertiary` | `tint(blue, 85%)` | `tint(green, 85%)` |
| 角标文字 | `label-primary-bluish` | `fg.blue` | `fg.green` |
| 运行中状态标签（+ shimmer） | `label-deep-diving` / `-shimmer` | `fg.blue` / 40% 透明 | `fg.green` / 40% 透明 |
| 交互 hover / 导航选中底 | `interactive-bg-hover-accent`、`sidebar-nav-item-active-accent` | `alpha(aqua, …)` | `alpha(green, …)` |
| Onboarding | `onboarding-accent` | `fg.aqua` | `fg.green` |
| 当前会话行底 | `src/active-session.js` 起点 | palette1 `bg_blue` | `mix(bg0, fg.green, 22%)` + 原守卫（2026-11-07 同日二次调整，见 §15） |

**浅色档的 `accentFill`**：brand / 填充按钮要配 `bg0` 墨色（`label-primary-foreground`），palette `green` 在 light·soft 只有 2.42:1，低于本项目 2.5:1 的已接受门槛，因此 `accentFill()` 仅在品牌前景不足 2.5:1 时向 `fg` 微调（light·soft → `#8a9e08`，2.51:1；其余五档保持原色，light·hard 2.81:1 / dark·soft 5.62:1）。这是有意的派生值，`tests/tokens.test.mjs` 的「brand foreground on brand …」钉住该门槛。

**保留蓝色**（文本 / 信息 / 内容层，不与交互混淆）：`link`、`--shiki-token-keyword`、色彩模式的行内 code 文字 / h5、`--dsw-static-blue-*` 与 `deepseek-*` 兼容色阶（第三方插件用的静态家族仍在 blue 色相上）。checkbox 不属于纯蓝：2026-11-15 起深浅档统一用 `green`（此前浅色 `aqua` / 深色 `blue`，见 §43）。**aqua 的去向**：token 层不再用它做交互强调；色彩模式曾用 `fg.aqua` 画列表 marker / 引用左条 / 分隔线，2026-11-15 这一族也改成了 `green`（§43），aqua 只剩内部文件链接与表格列宽提示线（`headerAqua`）。

**影响面**：焦点环（不经 token 覆盖、跟随 `state-business-primary`）、DSH 全部内置 UI 包的 active / selected 态、第三方插件读取的 `state-business-primary`；对比度上 `state-business` on bg0：dark 6.88 / 6.23 / 5.62:1，light 2.81 / 2.69 / 2.42:1（语义色，report-only，见 `contrast.md` §2b）；品牌前景 2.81（light·hard）~ 5.62（dark·soft），light·soft 由 `accentFill` 抬到 2.51:1。当前会话行 6 档 fill 与对比度见 §15。

**验证**：`tests/tokens.test.mjs` 的 brand / 交互强调 / 语义状态断言 + 新增「interaction emphasis follows the green accent」；`tests/active-session.test.mjs` 6 档取值钉死 + 派生线 + 两道可见性守卫 + 0.02 L* 下限；`tests/integration.test.mjs` 的 `#8DA101` / `#A7C080` 断言；`node --test` **297/297**、`npm run check`（palette / build / contrast）全绿，`client.js` 已重建。

**已知边界（本轮不处理）**：发送按钮图标由 DSH 硬编码 `color:#fff`，深色档 `#A7C080` 上只有 2.00:1（浅色档 2.90:1），低于 3:1 图形门槛；要真正改善需注入作用域 CSS 把图标改成 bg0 墨色。参考图的浅色 UI 条 `#93B259`（statusline1）当时未采纳——需要把 statusline1 加进 palette 模型并接受品牌前景 2.32:1（破 2.5:1 门槛）。**2026-11-08 第二轮**按「浅色也用原绿色 / 各处绿色一致」统一回 `fg.green`；**同日第三轮**用户拿新的浅色裁图指出「绿色应该是浅绿色」，遂把 `statusline1` 纳入模型并把品牌门槛放宽到 1.95:1，浅色档采用 `#93B259`（现行值见 §23）。

## 22. 2026-11-08 绿色交互层收敛：选中行实色绿、「已完成未读」回蓝、目录 / 标题 / 下拉选中项绿色

> 触发：用户贴出 Everforest 官方 Neovim 的活动 tab 两枚裁图（深色 `#A7C080` 底 + 深色字；浅色 `#93B259` 底 + 奶油色字），
> 提出「选中的不需要左边的边框显示，直接绿色显示，不改变绿色的透明度了」「把 已完成未读 改成之前的蓝色模式」「工作区的每个目录名称也用绿色显示」；
> 同一天第二轮又提出「浅色目录名称还是用原绿色」「绿色选中后的时间看不清楚」「发送按钮的绿色感觉也有点不一样」
> 「上面标题的名称也改为绿色」「模型选择，推理强度、权限等下拉选项打开后，选中的内容文字和勾勾也改为绿色」。
> 两轮合并后的行为（第二轮口径，第三轮见上）：**所有交互 / 选中绿 = palette `fg.green` 原值**（dark `#A7C080` / light `#8DA101`），绿色只服务「当前 / 选中」语义。
>
> **2026-11-08 第三轮（现行，见 §23）**：用户再贴浅色裁图（`#93B259` 底）指出「浅色模式的绿色不对…绿色应该是浅绿色」，
> 同时报告选中行的时间 / 图标仍看不清 —— 浅色档交互绿因此改为上游 `statusline1` `#93B259`（dark 仍 `#A7C080`），
> `statusline1` 纳入 Foreground 模型（19 色），并修掉 active-session 的选择器拼接 bug（时间 / pin / 图标此前压根没拿到墨色）。
> §22 以下保留第二轮的过程记录，现行值以 §23 为准。
>
> **2026-11-09 更新**：会话标题的文字绿已按用户要求撤掉（「标题不需要绿色显示了」，见 §27），§22 / §25.6 里「标题改绿」的记录只作历史；侧栏目录名称仍为文字绿 `green`。

### 22.1 选中会话行：实色 `fg.green` 底 + 画布墨色

第一轮按参考图用了浅色档的 `statusline1`（`#93B259`）；第二轮用户要求浅色档回到原绿色并保持各处一致，于是统一为 `fg.green`：

- 行底 = 该 scheme 的 `fg.green`（第二轮取值；第三轮改为 `statusline1`）：dark `#A7C080`、light `#8DA101`；
- 文字 = 该变体的 `ramp.bg0`（与品牌实底 / 发送按钮 / 角标同一「强调实底 + 画布墨」配对）；
- 行内 tertiary 灰（状态槽、时间、pin、hover 操作按钮、加载 spinner）由规则重新 `color: inherit`；状态点保留语义色；
- 时间在 DSH 0.2.2-rc.1 里是 `rowResting` 单元格内的**嵌套** `span._time`，仅靠「直接子 span」覆盖不到（首轮漏掉，用户看到时间几乎不可见）——
  规则追加 `[class*="time"]` 命中；其余嵌套灰（pin / 图标按钮 / spinner）一并覆盖；
- 3px 竖条、`readableFill` / `separatedFill` / `visibleFill` 三道混色守卫全部删除。

墨色对比度：深色 6.88 / 6.23 / 5.62:1（AA）；浅色 2.81 / 2.69 / 2.42:1 —— 浅色调色板没有更深的墨，G17 按 scheme 分开
（深色 ≥4.5、浅色固定 2.3 已记录下限，`contrast.md` §2g），属统一 accent 的取舍而非漏检。

### 22.2 「已完成未读」行：回到 palette1 `bg_blue`

绿色既然专属当前会话行，完成未读行不能再用绿底。用户要求「改成之前的蓝色模式」——即 2026-10-24 蓝色选中行的观感：

- `ROW_RAMP.done` 改为 `{ fill: 'bgBlue', accent: 'blue' }`，`dotDone` 改为守护后的 `fg.blue`；
- 行底先走 `readableRowFill(bgBlue, bg0, labelPrimary)`，再用新的 `liftRowFill()`（原 `liftWarnFill` 泛化，目标 `ROW_DONE_SEPARATION = 4.5`）
  向 `fg.blue` 加深到「距侧栏 4.5 L*」或「4.5:1 门槛先到」；hover 再混 16% `fg.blue` 并重新守卫；
- 实测：dark-soft `#3f5764`、light-hard `#dcece9`，与 10-24 蓝色选中行同值；light·soft 因 4.5:1 无余量只剩极淡色（与 §13.7 记录的浅色限制同源，状态点仍是蓝的）。**2026-11-15 更新**：light·soft 改为 `fg.blue` 淡染（`#dcecf5` / hover `#d8eaf3`，见 §34），其余五档不变。

### 22.3 工作区目录名称：`fg.green` 原值 + 600 字重（第三轮改为 `statusline1`，复核后回到 `fg.green`）

新增 `src/workspace-labels.js` + 常驻样式表（`data-plugin-css="dsh-everforest/workspace-labels"`）：

- 选择器 `[role="treeitem"][data-row-key^="workspace:"] [class*="projectText"]`（`data-row-key` 是 DSH 的项目行契约，`projectText` 是 CSS-module 稳定后缀）；
- 颜色 = 该档文字绿 `fg.green` **原值、不做对比度守卫**（第三轮一度改为 `statusline1`，复核后回到 `green`；第一版曾守卫到 3:1，浅色档变成 `#7f9122`–`#768736` 的橄榄色，用户要求「还是用原绿色」所以去掉）；
- 深色档 `#A7C080`（5.0–6.2:1）；浅色档第二轮为 `#8DA101`（2.35–2.68:1），第三轮按「绿色应该是浅绿色」改为 `statusline1` `#93B259`（1.94–2.21:1，hover 底最弱 1.82:1），与选中行 / 发送按钮完全同色；**2026-11-08 复核**：用户对照上游配色指出「纯文字的绿色和选中的背景块绿色不是同一种，文字的更深」，确认上游的 `green`（前景文字色）与 `statusline1`（背景色）在浅色档本就是两种绿，于是文字回到 `fg.green`（浅色 `#8DA101`，2.35–2.68 / hover 2.13–2.47:1），选中块仍取 `statusline1`（§25.6）。
- **2026-11-13 追加（本轮）**：用户要求「帮我把文字加粗吧，如果是选中的打开了工作区下的对话，那么这个工作区的图标也变成全绿色」——
  ① 名称规则加 `font-weight: 600`（标题 14px/20px，字重不改变行高，34px 项目行与缩进不变）；
  ② 新增活动工作区图标规则 `[role="treeitem"][data-row-key^="workspace:"] [class*="folderActive"]`（DSH 的 `active = containsCurrentDescendant || expanded && containsCurrent`，即「该工作区下有当前打开的会话」），颜色取同一文字绿：浅色档 `#8DA101`、深色档 `#A7C080`。DSH 原生 `.folderActive` 取 business 强调色 `statusline1`，浅色档是更浅的 `#93B259`，本轮因此只改浅色档的图标观感（深色档两者同值，零变化），让「加粗名称 + 文件夹图标」读成同一种绿；
  ③ 规则总数 6 → **12**（6 条名称 + 6 条活动图标）；G18 仍只量文字（图标是装饰性标记，不单独设门槛，颜色与文字同值）。

### 22.4 会话标题与下拉选中项：`fg.green`（第三轮改为 `statusline1`）

新增 `src/ui-accents.js` + 常驻样式表（`data-plugin-css="dsh-everforest/ui-accents"`）。两处 DSH 原生都是 `label-primary`：

- **会话标题**：`ui-conversation` 头部当前面包屑 `crumbCurrent`（安装包内为 `_<hash>_crumbCurrent`），选择器 `[class*="crumbCurrent"]`；
- **下拉选中项**：`[role="menu"]` 内的 `[role="menuitem"][class*="selected"]`（Menu 的 check / fill 选择模式，权限选择器即此）
  以及 `[role="menuitemradio"][aria-checked="true"]`（模型、推理强度列表）；勾勾是它们的 `[class*="check"]` 子元素，单独覆盖；
- **选中项内部**（2026-11-08 追加）：DSH 不给每个部件继承 `color`，而是各自写死 token —— 前导图标 `_itemIcon_` 取 `--dsw-alias-menu-icon`、
  模式选项的标题 / 说明 `_itemName_` / `_itemDesc_` 取 `label-primary` / `label-caption`、工作区路径后缀 `pathSuffix` 取 `label-secondary`;
  于是选中项规则把这些 token（`MENU_INK_TOKENS`：`menu-icon` + `label-primary/secondary/tertiary/caption/dimmed`）
  在选中项的子树内一并重指为画布墨色（用户反馈「第一个图中 icon 颜色不对，第二个图中文字的颜色不对」）；未选中行保持中性色；
- 颜色 = 标题取**文字绿 `fg.green`**（复核后：dark `#A7C080`、light `#8DA101`），选中项实底取背景绿 `statusline1`（dark `#A7C080`、light `#93B259`）。深色档标题 5.62–6.88:1（AA）、菜单卡 4.28–5.32:1；
  浅色档标题 2.36–2.81:1、菜单卡 2.36–2.73:1，选中项墨色 2.00–2.32:1 —— G19 记录门槛（深色 4.0、浅色标题 2.3 / 墨色 1.95，`contrast.md` §2i）。

### 22.5 落点与门禁

- `src/active-session.js` 重写（18 条规则：6 条实色底 + 6 条行内墨色 + 6 条按钮 hover/focus 薄雾，含 `[class*="time"]`）；`src/color-mode.js` 的 `ROW_RAMP` / `dotDone` / `liftRowFill`；
- 新增 `src/workspace-labels.js`（6 条名称规则；2026-11-13 追加 6 条活动图标规则 = 12 条）与 `src/ui-accents.js`（6 变体 × 4 条规则 = 24 条；25.6 复核加回标题规则），`scripts/build.mjs` 的 `SOURCES`、`client-entry.js` 当时第 7 / 8 张常驻样式表；
- `Foreground` 模型第二轮保持 18 色；**第三轮加入 `statusline1` 变 19 色**（交互强调色，§23.1），`statusline2` / `statusline3` 仍只作上游留档；
- `scripts/check-contrast.mjs`：G4 品牌前景下限 1.95；G17 按 scheme 判定（深色 4.5 / 浅色 1.95）；G18 目录名称按静止 / hover 分档（深色静止 4.5、hover 4.0；浅色静止 2.3、hover 2.1）；**G19** 标题深 4.0（另检查标题本身 ≥4.5 的 AA）/ 浅 2.3，选中项墨色深 4.5 / 浅 1.95；重新生成 `contrast.md` §2g / §2h / §2i（2026-11-08 复核后：目录名 / 标题改文字绿 `green`，见 §25.6）；
- 测试：`tests/active-session.test.mjs`、`tests/color-mode.test.mjs`、新增 `tests/workspace-labels.test.mjs` 与 `tests/ui-accents.test.mjs`、`tests/integration.test.mjs`（当时 8 张样式表）；
- 结果：`node --test` **304/304**、`npm run check`（palette / build / contrast）全绿，`client.js` 已重建。
- 边界：浅色档选中行 2.42–2.81:1、浅色目录名称 2.2–2.7:1、浅色标题 / 菜单 2.36–2.81:1 —— 均为「统一原绿 + 不做守卫」的第二轮取舍，**第三轮已按 §23 换成 `statusline1`（2.0–2.3:1）**；2026-11-08 复核后文字绿（目录名 / 标题）回到 `fg.green`，浅色档 2.13–2.81:1，选中块仍是 `statusline1`（见 §25.6）；light·soft 完成行「极淡」一项已于 2026-11-15 由 `fg.blue` 淡染解决（§34）；
  发送按钮图标仍由 DSH 硬编码 `color:#fff`（深色档 2.00:1），两轮都未改。

## 23. 2026-11-08 第三轮：浅色交互绿改用上游 `statusline1` + 修掉选中行时间 / 图标不可见

> 触发：用户贴两枚裁图 —— ① 官方 Everforest 浅色活动 tab（浅色 soft 画布 `#F3EAD3` 中，标签底是 `#93B259`，文字是浅奶油色）；
> ② 本插件浅色侧栏（选中行 `#8DA101` 底、时间 / pin 几乎看不见，红框标出 `29分钟`）。原话：
> 「浅色模式的绿色不对，不是要这个颜色，去参考 https://github.com/sainnhe/everforest 上面的，绿色应该是浅绿色」
> 「现在还是看不清楚后面的时间和图标」。

### 23.1 浅色交互绿 = 上游 `statusline1`

上游 `palette.md` 对 `statusline1` 的用途写得很明确：**Menu Selection Background、Tab Line Label Background (active)、Status Line Mode Indicator** ——
就是「选中 / 当前」表面的颜色（dark `#A7C080` 与 `green` 同值，light `#93B259`）。用户裁图里的 tab 底正是它，因此：

- `statusline1` 纳入 `Foreground` 模型（18 → 19 色，`scripts/palette.mjs` / `docs/reference/palette.md` §4 / `tests/palette.test.mjs` 同步；`statusline2` / `statusline3` 仍只作上游数据留档）；
- token 层新增 `interactionAccent(p) = p.fg.statusline1`，所有**交互 / 选中**角色改读它：`accentFill`（品牌 / 主按钮 / info 实底 + hover）、`state-business-*`、`label-primary-bluish`（预览版角标）、`label-deep-diving`（+ shimmer）、`onboarding-accent`、`interactive-bg-hover-accent`、`sidebar-nav-item-active-accent`；
- `accentFill` 不再向 `fg` 微深（旧实现为了让品牌前景达到 2.5:1，把 light·soft 抬到 `#8a9e08`）——用户要的就是参考色原值，品牌前景门槛随之放宽到 **1.95:1**（G4）；
- **语义绿不动**：`state-success-*`、`file-diff-*` / `code-diff-*`、色彩模式 h4 / 表头绿染 / 斑马纹、`shiki-token-function` 仍取 `green`；h1–h6 是六色（red / orange / yellow / green / blue / purple），checkbox 浅色档 `aqua`、深色档 `blue`，浅色气泡是 `bg_green`→`bg5` 22% 苔纸（不再用 `fg.green` 13%）；
- `src/active-session.js`（选中会话行）与 `src/ui-accents.js` 的选中项实底取 `statusline1`；`src/workspace-labels.js`（目录名称）与 `src/ui-accents.js` 的标题取文字绿 `green`（浅色档 `#8DA101`、深色同值），因此浅色档「选中行 / 发送按钮 / 角标 / 下拉选中项 = 一个浅绿，目录名称 / 标题 = 更深一档的文字绿」（§25.6）。

### 23.2 选中行时间 / 图标不可见：选择器拼接 bug

第二轮把墨色规则写成「每条选择器重新拼一遍作用域前缀」：

```js
[`${row} > span`, `${row} [class*="time"]`, …].join(`,\n${row} `)
```

结果第二条起变成 `row row [class*="time"]`（作用域出现两次），**一条都不匹配** —— 只有 `> span`（标题 / 时间单元格的父级）拿到墨色，
而 `rowResting` 里的 `span._time`、`pinIndicator`、`rowActions` 里的 `iconButton` 仍是 DSH 的 `label-tertiary` 灰（浅色档在绿底上约 1.4:1，红框里那就是「看不清」）。
另外 `color: inherit` 也不够：`rowResting` / `rowActions` 自己写了 `color: label-tertiary`，继承链在那里就断了。

修法：作用域只拼一次（`suffixes.map(s => `${row} ${s}`)`），并且**显式写入墨色**而不是 `inherit`；
命中 `> span`、`[class*="time"]`、`[class*="pinIndicator"]`、`[class*="iconButton"]`、`button`、`svg:not([data-state])`（`svg` 排除 `[data-state]`，状态点的语义色仍归色彩模式；§23.6 再补上中性的 `[data-state="ongoing"]` 加载 spinner）。
`tests/active-session.test.mjs` 增加了回归断言：墨色规则必须是 6 条选择器（§23.6 追加 spinner 后为 7 条）、每条只出现一次行锚点、且不含 `color: inherit`。

**定位方式**：用安装包里的 `ui-workspace` CSS（`.wnFoaW_sessionRow` / `.rowResting` / `.time` 真实规则）+ 本插件的样式表在共享 Chrome 里搭了一个
同构 DOM 复现（`.tmp/ref/ink-harness.html`），先复现出 `time = rgb(130,145,129)`（= light `grey2` `#829181`，与用户截图同值），再修好后复测为 `rgb(255,251,239)`。

### 23.3 6 档实测（`contrast.md` §2g–§2i）

| 变体 | 选中行底 | 墨 / 时间 / 图标 | 墨对比度 | 目录名称（侧栏 / hover 底） | 标题 | 菜单卡 | 品牌实底 |
|---|---|---|---|---|---:|---:|---:|
| light-hard | `#93B259` | `#FFFBEF` | 2.32 | 2.21 / 2.06 | 2.32 | 2.26 | 2.32 |
| light-medium | `#93B259` | `#FDF6E3` | 2.22 | 2.12 / 1.98 | 2.22 | 2.17 | 2.22 |
| light-soft | `#93B259` | `#F3EAD3` | 2.00 | 1.94 / 1.82 | 2.00 | 1.95 | 2.00 |
| dark-hard | `#A7C080` | `#272E33` | 6.88 | 6.17 / 5.66 | 6.88 | 5.32 | 6.88 |
| dark-medium | `#A7C080` | `#2D353B` | 6.23 | 5.56 / 5.08 | 6.23 | 4.78 | 6.23 |
| dark-soft | `#A7C080` | `#333C43` | 5.62 | 5.00 / 4.56 | 5.62 | 4.28 | 5.62 |

> 注：本表是第三轮（`statusline1` 时代）的当时值；§25.6 复核后目录名称 / 标题改用文字绿 `green`，现行值见 `contrast.md` §2h / §2i。

### 23.4 落点与门禁

- `scripts/palette.mjs`（`FOREGROUND_KEYS` / `FOREGROUNDS` / typedef）→ 重新生成 `src/palette.js`（19 色）；`docs/reference/palette.md` §4 表 + §5 语义行 + 偏差 9；
- `src/tokens.js`：新增 `interactionAccent()`，`accentFill()` 去掉守卫，`BRAND_INK_CONTRAST` 常量删除（门槛由 G4 把关）；
- `src/active-session.js`（fill = `statusline1`，墨色规则重写）、`src/workspace-labels.js`、`src/ui-accents.js`；
- `scripts/check-contrast.mjs`：G4 阈值 2.5 → 1.95，G17 浅色下限 2.3 → 1.95，G18 分档（深色静止 4.5 / hover 4.0、浅色静止 2.3 / hover 2.1），G19 标题深 4.0（另查 AA 4.5）/ 浅 2.3，重新生成 `contrast.md` §2g / §2h / §2i；
- 测试：`tests/active-session.test.mjs`（fill / 墨色值 + 6 档对比度 + 选择器回归）、`tests/palette.test.mjs`（19 色 + 文档表）、`tests/tokens.test.mjs`（brand / 交互强调 / 语义状态 / 品牌前景下限）、`tests/workspace-labels.test.mjs`、`tests/ui-accents.test.mjs`、`tests/integration.test.mjs`；
- 结果（第三轮当时）：`node --test` **304/304**、`npm run check`（palette / build / contrast）全绿，`client.js` 已重建（8 张样式表）；现行全量 **336/336**、常驻 11 张 / 含设置页 12 张（§12）。
- **边界**：浅色档墨色 2.00–2.32:1、目录名称 1.94–2.21:1、菜单卡 1.95–2.26:1 —— 这是上游参考 tab 本身的配对（奶油墨 on `statusline1`），
  浅色调色板没有更深的墨；发送按钮图标仍是 DSH 硬编码 `#fff`（浅色档 2.90:1、深色档 2.00:1），本轮未改。
  > 2026-11-15 复核曾据此试过「浅色档墨色改深松墨 `#2F3B33`（4.88:1）」，用户看并排 demo 后要求撤回，
  > 强调层仍用画布奶油墨（§45 记录了这次撤回）。发送按钮的白图标与目录名称的绿色不受影响。

### 23.5 选中行操作按钮的 hover / focus：换成墨色薄雾

> 追加反馈（2026-11-08）：「这个铃铛 hover 的时候显示还有点问题」。裁图里选中行右侧的提醒（铃铛）按钮悬停时出现一块**深灰实底方块**
> （dark·soft 实测 `#434F55` = `surface(2)`，浅色档同理是浅灰实底），而按钮图标已经被 23.2 的规则改成行墨色 —— 深底 + 墨图上几乎看不见。

**原因**：DSH 的 ghost / icon 按钮 hover 用的是**实底 surface token**，设计前提是「普通行底色」（`--dsw-alias-button-ghost-active-fill` /
`--dsw-alias-interactive-bg-hover-solid` = `bg2`；行内自带的 `.wnFoaW_iconButton` 本身只改字色、不加底色）。放到实色绿带上，
这块实底就成了不透明灰方块，并且吃掉墨色图标；第三方插件注入的行内动作（如提醒）也走同一 token。

**做法**：每个变体多加一条规则（第 3 条，共 18 条）：

```css
row button:hover,
row button:focus-visible {
  background-color: <行墨色 16% alpha>;  /* 8 位 hex，由 color.js 的 alpha() 生成 */
  outline-color: <行墨色>;               /* DSH 焦点环默认用 accent 绿，在绿底上不可见 */
}
```

- 薄雾用**行墨色**而非固定灰：深色档是深墨在绿底上压暗一层，浅色档是奶油墨提亮一层，两档都像「按了一层雾」；
- 16% 与 DSH 自己的 hover 叠加语义一致（`interactive-bg-hover` 也是 16%）；
- 焦点环改墨色（宽度仍取 `--dsw-focus-ring-width`），键盘导航在绿底上才看得见；
- 实现验证：在装了**真实安装包 CSS**（`.wnFoaW_sessionRow` / `.wnFoaW_iconButton`）的共享 Chrome 页面里放一枚「ghost 按钮 + `background:var(--dsw-alias-button-ghost-active-fill)` 的 hover 规则」，
  真实鼠标悬停后计算值 = `rgba(255,251,239,0.16)`（light·hard）/ 图标仍为墨色 —— 我们的选择器（6–7 个属性级）稳定压过该实底规则；
- 边界：薄雾 16% 在绿底上的可见度约 1.10–1.13:1（与 DSH 原生 hover 同量级），只作「可点击」提示，不承担对比度职责。

### 23.6 选中行的转圈图标（运行中 spinner）：`label-tertiary` 灰 → 行墨色

> 追加反馈（2026-11-08）：「整块高亮的时候，前面这个转圈的图标显示不明显，调整一下」。裁图是选中行左端的状态槽，
> 运行中的加载环几乎融进实色绿底，只剩一个影子。

**原因**：会话行首的状态槽由 `SessionStatusDots` 渲染，运行中那一档是 ui-primitives 的
`StateDot({ state: 'ongoing' })` —— 安装包里的真实标记是 `<svg data-state="ongoing" class="_spinner_…">`，
环与弧都用 `currentColor` 描边，而 `<svg>` 自己写着 `color: var(--dsw-alias-label-tertiary)`（安装包 CSS
`._spinner_1i3xo_37{flex:none;color:var(--dsw-alias-label-tertiary)}` 已核对）。它和文字不同：不是语义色，只是一个中性灰。
§23.2 的墨色规则用 `svg:not([data-state])` 刻意放过所有 `[data-state]` 图形（保住 done / warning / error 状态点的语义色），
于是 spinner 落在规则之外，在绿底上只剩 **1.22–1.39:1**（`grey2` `#9DA9A0` / `#829181` vs `statusline1`）——
比文字（1.2–1.6 的同批灰）更容易被当成「空槽」，因为环本身只有 2px 描边、轨道还有 25% 透明度。

**做法**：墨色选择器增加一条 `[data-state="ongoing"]`（第 7 条），颜色仍取该变体的行墨色 `bg0`；不碰其他 `[data-state]`：

```css
row [data-state="ongoing"] { color: <行墨色 bg0>; }
```

- `ongoing` 是 ui-primitives 里**唯一**的「非圆点」状态（`done` / `warning` / `error` / `idle` 是实心点、带语义色），
  而且是中性加载环，所以改写它不丢语义、也不会和色彩模式的状态点规则打架；
- 轨道仍保持 DSH 的 25% 透明度（只换色相），弧继续保持 1.5s dash 动画；`prefers-reduced-motion` 下静态环同样取墨色；
- 规则总数不变（每变体 3 条，共 18 条），只是墨色规则从 6 条选择器变 7 条。

**验证**（共享 Chrome，装了真实安装包 CSS + 真实 `StateDot` 标记的复现页 `.tmp/accent-preview/v8-*.html`，2× 截图）：

| 变体 | 改前 spinner 计算色 | 对绿底 | 改后 spinner 计算色 | 对绿底 |
|---|---|---:|---:|---:|
| dark·soft | `rgb(157,169,160)` = `grey2` `#9DA9A0` | 1.22 | `rgb(51,60,67)` = `bg0` `#333C43` | 5.62 |
| light·hard | `rgb(130,145,129)` = `grey2` `#829181` | 1.39 | `rgb(255,251,239)` = `bg0` `#FFFBEF` | 2.32 |

- 同一页里未选中的同款 spinner 仍是 `rgb(157,169,160)`（规则只在选中行作用域内），证明没有波及普通行；
- 状态点（`done` / `warning`）计算色不变，墨色规则没有任何 `[data-state="done"|"warning"|"error"|"idle"]` 选择器；
- `tests/active-session.test.mjs` 新增 1 项：6 档都含 `[data-state="ongoing"]`、且整张表不出现其他 `data-state` 状态；
- **边界**：浅色档 spinner 与文字同一配对（2.00–2.32:1），是「统一 accent」的既定取舍（§23.3），不是漏检；转圈图标的可读性由色相（灰 → 墨）解决，不改 DSH 的环宽 / 动画；语义状态点（`warning` 琥珀 / `done` 绿 / `error` 红）在绿带上仍是原语义色 —— 若以后也看不清，再单独给它们加墨色描边（本轮未动）。
- 结果：`node --test` **309/309**（新增 1 项）、`npm run check`（palette / build / contrast）全绿，`client.js` 已重建（6935 行）。

## 24. 2026-11-08 插件更新弹窗：步骤文字改绿、勾选徽标改实底

> 触发：用户贴「更新 dsh-ops」完成弹窗裁图（dark·soft）并反馈：「这个更新界面的配色感觉不好看，打勾的图标颜色太淡了，
> 还有文字为什么是蓝色显示的？为什么不用绿色？你看看怎么帮我调整一下。」

### 24.1 弹窗结构与实测颜色

DSH `ui-plugin-manager` 的 `UpdateDialog`（安装包 0.2.2-rc.1 已核对）把更新过程渲染成：

- 外层 body：`<div data-plugin-update="done">`（阶段即 `confirm` / `running` / `done`）；
- 结果行：`<div role="status">` + 32px 圆形容器 `[data-tone="success"]`（勾）+ 标题 / 说明；
- 步骤列表：`<ol>` 里每个 `<li data-state="done|failed|running|unknown">`，子元素是 20px 圆点（`span`）和纯文字标签（`span`）。

安装包 CSS 只给完成态圆点 `background: color-mix(success 12%, transparent); color: success`，**步骤文字没有任何显式颜色**；
用户裁图的实测值：弹窗底 / 步骤面板 `#434F55`（dark·soft `bg2`）、标题与结果标题 `#D3C6AA`（`fg`）、说明 `#9DA9A0`（`grey2`）、
步骤文字 `#7FBBB3`（= 本主题 `--dsw-alias-link` 的 dark 值，即 Everforest 的信息蓝），完成圆点底 `#4F5C5A`（12% `#A7C080` 叠在 `#434F55` 上）。
也就是说：**步骤文字落在了信息蓝上而不是成功绿**，而 12px 的细线勾在 12% 淡底上只有约 3.6:1，观感发灰。

### 24.2 调整

新增常驻样式表 `src/plugin-update.js`（与 §15 / §22 / §23 的 chrome 层同构，6 档 × 5 条规则，作用域用 `html[data-everforest-*]` + `body[data-ds-dark-theme]`）：

| 表面 | 规则 | 颜色 |
|---|---|---|
| 步骤文字（默认 / running / unknown） | `[data-plugin-update] [data-state] > span:last-child` | 方案 `fg`（`label-primary`） |
| 完成步骤文字 | 同上 `[data-state="done"]` | 交互强调色 `statusline1`（dark `#A7C080` / light `#93B259`） |
| 失败步骤文字 | 同上 `[data-state="failed"]` | 语义红 `fg.red` |
| 完成步骤圆点（20px） | `[data-plugin-update] [data-state="done"] > span:first-child` | **实底** `statusline1` + 方案画布 `bg0` 墨色勾 |
| 结果行大图标（32px） | `[data-plugin-update] > [role="status"] > [data-tone="success"]` | 同上：实底绿 + `bg0` 墨色勾 |

- **为什么用交互强调色 `statusline1`**：2026-11-08 同日追加反馈——浅色模式下弹窗里的绿是 `#8DA101`（语义绿），
  而同一个弹窗右下角的「完成」按钮是 `#93B259`（`statusline1`），用户要求统一到 `#93B259` 这一档。
  于是完成步骤文字 / 实底圆点 / 结果大图标都改用交互强调色：dark 取 `#A7C080`（与语义绿同值，观感不变），
  light 取 `#93B259`，与「完成」按钮、选中会话行、下拉选中项同一个 `statusline1` 绿；会话标题 / 目录名称用文字绿 `green`（浅色 `#8DA101`，§25.6；§21 / §23）。
  失败步骤仍用语义红 `fg.red`；`state-success-*` 等语义绿 token 不动（§23.1）。
- **为什么勾选改实底**：淡底细线的观感问题不在色相而在明度差（3.6:1）。实底绿 + 画布墨把勾选变成高对比徽标：
  dark 5.62–6.88:1；light 是调色板同一配对（`bg0` on `statusline1` = 2.00–2.32:1，与品牌实底 §23.3 同级的已记录取舍）。
- **选择器只用稳定钩子**：`data-plugin-update`（DSH 自己写在 body 上的数据钩子）、`data-state`、`role="status"`、`data-tone`，
  不依赖 `V7pFBG_` 这类 CSS-module 哈希前缀；颜色全部由调色板算出（无手调 hex），不写 `!important`。
- 只改这两类表面：弹窗标题 / 说明 / 结果标题、失败圆点、running 的 `StateDot` 全部保持 DSH 原样。

### 24.3 落点与门禁

- `src/plugin-update.js`（新）、`src/client-entry.js`（1g 常驻样式表 + 卸载移除）、`tests/plugin-update.test.mjs`（4 项：6 档角色值 / 对比度下限 / 30 条规则结构 / 无门控无 `!important`）；
- `scripts/build.mjs` 的 `SOURCES` 增一项；`tests/integration.test.mjs` 的常驻样式表断言当时 8 → 9（含设置页），并补 `plugin-update` owner 断言；
- `scripts/check-contrast.mjs` 新增 **G20**：深色档步骤文字 ≥ 4.0:1、实底徽标墨色 ≥ 4.5:1；浅色档固定 1.9 / 1.95 的已记录下限；失败步骤的语义红文字只测量 / 打印、不设门槛；重新生成 `contrast.md` §2j；
- 6 档实测（`contrast.md` §2j）：dark 步骤文字 4.22–5.24、徽标 5.62–6.88；light 步骤文字 1.95–2.26、徽标 2.00–2.32；失败步骤红字 2.66–3.82（仅报告，无门槛）；
- 结果（插件更新弹窗轮当时）：`node --test` **313/313**、`npm run check`（palette / build / contrast）全绿，`client.js` 已重建（7107 行；当时常驻样式表 8 张、含设置页 9 张）；现行全量 **336/336**、常驻 11 张 / 含设置页 12 张（§12）。
- 验证：共享 Chrome 里用安装包真实 CSS（`ui-plugin-manager` 的 `V7pFBG_*` + 壳层 Modal / Button）+ 同构 DOM 复现弹窗（`.tmp/update-dialog-preview.html`）：
  改前步骤文字计算值 `rgb(127,187,179)`（= `#7FBBB3`，与用户截图同值）、圆点底 `color(srgb .65 .75 .50 / .12)`、勾 `rgb(167,192,128)`；
  改后步骤文字 `rgb(167,192,128)`（交互强调色）、圆点底实色 `rgb(167,192,128)`、勾 `rgb(51,60,67)`（dark·soft 5.62:1）；前 / 后对照截图见 `.tmp/update-dialog-preview.png`。
  浅色档（light·hard，`.tmp/update-dialog-light-preview.html`）：改前步骤文字 / 圆点 / 结果图标计算值 `rgb(141,161,1)`（= `#8DA101`），而同一弹窗「完成」按钮是 `rgb(147,178,89)`（= `#93B259`）；
  改后四者统一为 `rgb(147,178,89)`（`#93B259`），对照截图见 `.tmp/update-dialog-light-preview.png`。


## 25. 2026-11-08 上游 `palette.md` 语义对齐：A7 / A9（A8 仅登记）

> 触发：`docs/reference/palette.md` 对照 sainnhe/everforest `palette.md` 的符合性评估（见 Obsidian 笔记 `02-上游palette规范符合性评估-2026-11-08`）后，用户逐条拍板：A7 修改、A8 只登记 Diff Changed 语义、A9 修改、§5 文档失真确认后修正。

### 25.1 A7：选中项 = 背景色（`statusline1`），标题 / 目录名回默认文字色

- 上游把 `statusline1` 定义为**背景**色（Menu Selection Background / 活动 tab 底 / statusline 模式块），`bg5` 标注「Not currently used」。
- `src/ui-accents.js` 重写：A7 当下先把会话标题、菜单文字的染色撤掉，只给下拉菜单 / 单选列表的**选中项**染色——`statusline1` 实色底 + 方案画布 `bg0` 文字与勾勾，粒度 6 档 × 3 条规则（25.6 复核时按用户要求把标题规则加回，变为 6 档 × 4 条规则）。命中的稳定钩子：`[role="menu"] [role="menuitem"][class*="selected"]`、`[role="menu"] [role="menuitemradio"][aria-checked="true"]`，以及 DSH 菜单的 `[class*="selectedFill"]` 填充子元素与 `[class*="check"]` 勾勾。
- `src/workspace-labels.js` 与 `dsh-everforest/workspace-labels` 常驻样式表在本轮删除，工作区目录名称、会话标题回到 DSH 原生 `label-primary`（`client-entry.js` 常驻样式表 8 → 7 张、含设置页 9 → 8 张）；25.6 复核时按用户要求恢复（8 / 9 张）；聊天气泡样式表随后加入为 10 / 11 张；2026-11-09 新会话首屏样式表加入后现行 11 / 12 张（§12 / §26 / §28）。
- `src/tokens.js`：`interactive-bg-hover` / `-active` 从 `bg5` 的 16% / 28% 改为 `bg4` 的 50% / 80% 半透明叠层（上游没有 hover 角色；`bg5` 退出交互层，边框仍按 Enchanted 语义取 `bg5`，见 §4）。
- 对比度：深色档画布墨 on `statusline1` = 5.62–6.88:1（AA）；浅色档 2.00–2.32:1，是调色板奶油墨的自身上限（上游参考 tab 同配对），G19 记 1.95 下限并新增「对菜单卡 ≥ 0.02 L* 步长」检查。

### 25.2 A9：弱化文字族改用 `grey0`

- 上游灰阶分工：`grey0` = 行号 / 折叠列 / 隐藏文字 / 前景 UI 元素；`grey2` = 光标行号 / 非活动 tab 标签。
- `src/tokens.js` 的 `label-tertiary` / `label-caption` / `label-dimmed` / `state-idle-primary` 从 `grey2` 改为 `grey0`；DSH 用 `label-tertiary` 画代码行号，因此行号 / 折叠列 / 「⋯ 展开」等一并落到上游角色。
- 可读性取舍：`grey0` 在浅色档对 `bg0` 约 1.9–2.2:1（`contrast.md` §4 label-tertiary 实测 2.17 / 2.08 / 1.88；上游本就把它当非正文），弱化文字会明显变淡；`label-secondary` 仍是 `grey1`，正文与注释不受影响。色彩模式的 `faint`（删除线 / 已完成任务）跟随 `label-tertiary`，逐值由 `tests/color-mode.test.mjs` 更新。

### 25.3 A8：`bg_blue` 的 Diff Changed 只登记语义

- 上游 `bg_blue` = Diff Changed Line Background / Info Highlights；DSH 0.2.2 的 diff 只有 added / deleted 行（`_add_` / `_del_` / `_context_`），没有 changed 行表面与 token（已核对安装包 CSS / JS 与 217 token 清单）。
- 因此在 `docs/reference/palette.md` §5 偏差 11 登记该角色，不新增无消费者 token，也不改动现有 diff 配色（`bg_blue` 继续用于「已完成未读」行底与浅色行内 code 芯片，info 高亮仍取 `statusline1` 淡染）。

### 25.4 §5 文档失真修正（评估表 1–6、9）

- `palette.md` §5：表格三色淡染、搜索高亮无落点、运算符 / tag / 属性映射、tag = `bg3` alpha 面、checkbox 浅色 aqua / 深色 blue、`header-*` 实际使用面、`label-tertiary` 由 `grey0` 派生——按实现改写；新增偏差 10 / 11。
- `tests/palette.test.mjs`：补 `statusline2` / `statusline3` 的文档取值校验（上游 `#D3C6AA`/`#708089`、`#E67E80`/`#E66868`），并断言它们不进 Foreground 模型——补上评估里「改错不会失败」的门禁缺口。

### 25.5 落点与门禁

- 代码：`src/ui-accents.js`（重写，25.6 复核后加回标题规则）、`src/tokens.js`（交互叠层 + 灰阶）、`src/client-entry.js`（常驻样式表合并，25.6 复核后恢复目录名样式表）。
- 测试：`tests/ui-accents.test.mjs` 重写（fill / ink / 6 档对比度 / 规则结构，25.6 复核后加标题规则）、`tests/workspace-labels.test.mjs` 在 A7 删除、25.6 复核时恢复、`tests/integration.test.mjs` 样式表数量（当时 8 → 9；10 → 11（§26 后），见 §12）、`tests/tokens.test.mjs` 灰阶期望、`tests/color-mode.test.mjs` faint 期望、`tests/palette.test.mjs` 新增档案色校验。
- 脚本：`scripts/build.mjs` SOURCES（A7 去掉 `workspace-labels.js`、25.6 复核后加回）；`scripts/check-contrast.mjs` 删除 G18、重写 G19（25.6 复核后恢复 G18 并扩展 G19：标题 + 选中项两张表），报告 §2h 恢复、§2i 重写，重新生成 `contrast.md`。
- 验证：`node --test`（A7 阶段 308/308；25.6 复核后 314/314；现行 329/329）、`npm run check`（palette / build / contrast）全绿、`client.js` 已重建。
### 25.6 复核：按用户要求恢复「标题 / 目录名称」绿色

- 用户看完 A7 效果后要求「侧边栏中，工作区的名称还是改为绿色，标题的名称也改为绿色显示」，并明确「标题」指对话区上方的当前会话标题（不是侧栏会话列表每一行）。
- `src/workspace-labels.js` 恢复：侧栏项目行标题（`[role="treeitem"][data-row-key^="workspace:"] [class*="projectText"]`，6 档 × 1 条规则，不做对比度守卫）；`src/ui-accents.js` 加回标题规则（`[class*="crumbCurrent"]`），6 档 × 4 条规则：标题文字 / 选中项实底 / 填充子元素 / 勾勾。
- **复核修正（同日）**：恢复的第一版让文字也取 `statusline1`，用户对照上游配色指出「纯文字的绿色，和选中的背景块绿色不是同一种，文字的好像更深」。查 `palette.md`：上游 `green` 是前景色（Function Names / Strings / Search Highlights 等），`statusline1` 是背景色（Menu Selection Background / 活动 tab 底）——浅色档 `#8DA101` vs `#93B259`，深色档两者同为 `#A7C080`。于是文字（标题、目录名）改用 `fg.green`，选中块实底仍取 `statusline1`；深色档无变化，浅色档文字明显加深，同时也把浅色档的实测对比度从 1.94–2.32:1 抬到 2.13–2.81:1。
- 对比度：A7 把 hover 叠加层换成 `bg4` 50%，目录名在 hover 行最强弱——深色静止 5.00–6.17:1 / hover 4.01–4.98:1，浅色静止 2.35–2.68:1 / hover 2.13–2.47:1；G18 下限因此定为深色静止 4.5 / hover 4.0、浅色静止 2.3 / hover 2.1（实测值见 `contrast.md` §2h），G19 标题门槛保持深 4.0（另要求标题本身 ≥4.5:1 的 AA）/ 浅 2.3，选中项墨色仍为深 4.5 / 浅 1.95。
- 落点：常驻样式表当时回到 8 张（含设置页 9 张），聊天气泡样式表加入后为 10 / 11 张（现行 11 / 12，§12 / §26 / §28）、`tests/integration.test.mjs` 样式表数量当时 7 → 8 / 8 → 9（现行断言 11 / 12）、`tests/workspace-labels.test.mjs` 恢复（期望值改为 `green`）、`tests/ui-accents.test.mjs` 改为 4 条规则并新增标题对比度断言（文字绿 ≠ 选中块绿）、`scripts/check-contrast.mjs` 恢复 G18 并扩展 G19（标题取 `green`、选中底取 `statusline1`）、`contrast.md` §2h 恢复 + §2i 重写；`palette.md` 偏差 10 / §5 表同步。
- **2026-11-09 撤回（现行）**：用户贴出对话区标题截图要求「这里调整一下，标题不需要绿色显示了」，会话标题规则（`[class*="crumbCurrent"]`）删除，标题回到 DSH 原生 `label-primary`；`ui-accents` 由 6 档 × 4 条规则收缩为 6 档 × 3 条（标题 / 选中项实底 / 填充子元素 / 勾勾 → 后三条），G19 只剩选中项一张表。详见 §27。

## 26. 2026-11-09 选中导航行高亮（nav-accent）

> 触发（两轮）：用户先贴设置弹窗截图（红框标出左侧导航的 Everforest 行）：「设置这里，选中某一项过后，目录栏的高亮显示没有了」；
> 随后贴侧栏面板列表截图（深色档，红框标出「自动化任务」行）：「帮我把这里也加上选中变色」。

### 26.1 两个表面的根因

1. **设置弹窗导航**（`ui-settings-general`）：`.panel { background: var(--dsw-alias-bg-layer-2) }`、
   `.navCell.active { background: var(--dsw-specific-sidebar-nav-item-active) }`、
   `.navCell:hover { background-color: var(--dsw-alias-interactive-bg-hover) }`。上游取值为
   `sidebar-nav-item-active` 浅色 = `neutral-bluish-100`（白面板上一档灰）、深色 = `neutral-bluish-750`（比面板亮两档）；
   但本插件 token 层（`src/tokens.js`）把 `--dsw-alias-bg-layer-2` 与 `--dsw-specific-sidebar-nav-item-active`
   **都映射到 `surface(p, 2)`**，选中行被涂成面板同色 → 只有 hover 可见，点中即「消失」。该映射自 0.1.0 起存在。
2. **侧栏面板列表**（`ui-sidebar`，插件市场 / 自动化任务 / 上下文洞察 / Todoist …）：`SidebarRoot.module.css` 的
   `.panelRow.panelActive { background-color: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary) }`
   —— 选中行直接复用了 **hover token**，既没有专属选中 token，也和 hover 完全同色（实测 dark·soft：
   sidebar `#39444A` 上叠 50% `bg4` = `#475258`；用户截图里红框行正是这个中性灰）。

### 26.2 为什么不由 token 层单独修

- 设置弹窗：面板在 `bg-layer-2` 上，浅色档 `label-primary` 在面板上只有 4.53–5.26:1（light·soft 只剩 0.03 余量），
  任何「深到看得见」的填充都会把导航文字压到 4.5:1 以下；反过来亮到能保住 AA 的填充离面板只有 1–2 L*，仍看不出。
  `surface(p,3)` 实测浅色档只有 0.1–0.8 L* 差，深色档同理越亮越糊。
- 侧栏面板列表：上游根本没有选中 token，DSH 的规则把 hover 当选中。
- 因此两个表面都改用主题既有的**交互式凭据**：chrome 里所有「选中 / 当前」都是 `statusline1` 实底 + 画布 `bg0` 墨
  （选中会话行、下拉选中项、发送键、预览角标）。设置导航的 token 层维持原值不动（回落时文字仍可读，只是没有高亮；
  token 的 4.5:1 文字表面门禁保持有效）。

### 26.3 做法

- 常驻样式表 `src/nav-accent.js`（`<style data-plugin-css="dsh-everforest/nav-accent">`），6 档 × 2 条规则：
  ① 两条选中行选择器共用的 `statusline1` 实底 + 画布墨；② 两条选中行的 `:focus-visible { outline-color: <ink> }`
  （DSH 焦点环默认取 accent 绿，在 accent 带上不可见——选中会话行同款处理）。

```css
html[data-everforest-light="hard"] body:not([data-ds-dark-theme])
  [data-shortcut-modal="settings"] nav button[aria-current="true"],
html[data-everforest-light="hard"] body:not([data-ds-dark-theme])
  [data-slot="sidebar"] nav button[aria-current="page"] {
  background-color: #93B259;  /* statusline1 */
  color: #FFFBEF;             /* bg0 */
}
```

- 锚点只用 DSH 契约，不用 CSS-module 哈希：
  - 设置弹窗 = `[data-shortcut-modal="settings"]`（快捷层 modal id）+ `nav button[aria-current="true"]`；
  - 侧栏面板行 = `[data-slot="sidebar"]`（layout 声明的 `sidebar` 槽位，渲染器给每个 slot outlet 的
    `display:contents` 包裹层写 `data-slot`）+ `nav button[aria-current="page"]`。
  - 注意 layout 的 `data-sidebar-collapsed` 只在折叠时存在，不能用来限定展开态；`aria-current` 的值两边不同
    （设置 `"true"`、面板行 `"page"`），互不误伤。0.2.2-rc.1 / 0.2.1-rc.5 均核对过。
- 规则特异性高于上游 `.navCell:hover` / `.navCell.active` / `.panelRow:hover` / `.panelRow.panelActive`，
  选中行 hover 时不会退回半透明 hover 洗色；按钮 `color` 由 `navLabel` / `navIcon` / `panelTitle` 继承，
  松树、dshmarket 的 `MarketLogo`、dsh-context 等 glyph 都用 `currentColor`，同为画布墨。
- 取值（`navAccentRoles()` = palette 原值，零推导）：

| 变体 | fill（statusline1） | ink（bg0） | 墨对比度 | 与设置面板对比 | 与侧栏中性洗色对比 |
|---|---|---|---:|---:|---:|
| light-hard | `#93B259` | `#FFFBEF` | 2.32 | 2.26 | 2.04 |
| light-medium | `#93B259` | `#FDF6E3` | 2.22 | 2.17 | 1.92 |
| light-soft | `#93B259` | `#F3EAD3` | 2.00 | 1.95 | 1.76 |
| dark-hard | `#A7C080` | `#272E33` | 6.88 | 5.24 | 4.98 |
| dark-medium | `#A7C080` | `#2D353B` | 6.23 | 4.70 | 4.47 |
| dark-soft | `#A7C080` | `#333C43` | 5.62 | 4.22 | 4.01 |

  浅色三档的 2.00–2.32:1 与选中会话行 / 下拉选中项是同一对（上游参考 tab 的配对，`contrast.md` §2g 已记录）；
  深色三档为 WCAG AA。侧栏洗色对比 = 实底 vs 「`interactive-bg-hover` 叠在 `sidebar-fill` 上」的旧选中外观。

### 26.4 落点与门禁

- 代码：`src/nav-accent.js`（新增，`navAccentRoles()` / `navAccentStyles()`；上一轮的 `settings-nav.js` 并入并改名）、
  `src/client-entry.js`（1e 常驻样式表）、`scripts/build.mjs`（SOURCES 增加 `nav-accent.js`）；
  token 层零改动，`contrast.md` 无需重生成。
- 测试：`tests/nav-accent.test.mjs`（8 项）——6 档 fill / ink 钉死为 palette 原值、墨色对比度分档门禁、
  设置带与面板 / 选中 token 的可见性下限（≥1.9:1，并钉住「token 仍等于面板」这一根因）、
  侧栏带与旧中性洗色的可见性下限（浅 ≥1.7 / 深 ≥4.0，实测值钉死）、锚点契约（两条 `aria-current`、
  不含 `AnXs9G` / `wtg9ga` / 类名）、每档两条规则（band + focus）且选择器精确、无 `!important`、hover 不丢底色；
  `tests/integration.test.mjs` 的常驻样式表断言 10 / 11 张并新增本样式表。
- 验证：`node --test` **329/329**、`npm run check`（palette / build / contrast）全绿，`client.js` 已重建；
  **DOM 实测**：用安装包真实的 `SettingsRoot` / `SidebarRoot` CSS + `tokensFor()` token 层 + `navAccentStyles()`
  输出搭同构页面（`data-shortcut-modal` / `[data-slot="sidebar"]` / `aria-current` / `data-ds-dark-theme` /
  `<html>` 强度属性齐全），共享调试 Chrome 六档读数：两条选中行背景 = `statusline1`、文字 / glyph = `bg0`、
  面板与侧栏保持原色、非选中行不变；CDP `CSS.forcePseudoState('hover')` 下选中行仍是实底（特异性生效）。
- **边界**：`[data-shortcut-modal="settings"]` / `[data-slot="sidebar"]` 是 DSH 内部标识（modal id / slot 名，
  后者属公开槽位契约），未来改名会让对应规则静默失效 → 回落到现状（设置行无高亮 / 面板行中性洗色，文字仍可读）；
  `aria-current` 是 a11y 契约，风险更低。真机窗口目检仍待用户确认（桌面 app 未开 CDP、Web GUI 需 token，
  与会话内既有约束一致）。

## 27. 2026-11-09 会话标题去掉绿色（ui-accents 收缩）

> 触发：用户贴出对话区头部截图（红框标出当前会话标题「修复目录栏选中高亮」）：「这里调整一下，标题不需要绿色显示了」。

### 27.1 表面与决策

- 会话标题是 `ui-conversation` 头部的当前 crumb：`ConversationRoot` 的 `conversation.session.header` 渲染
  `span.crumb.crumbCurrent`（ancestry 最后一段），上游 CSS 是
  `.crumbCurrent { color: var(--dsw-alias-label-primary); cursor: default; font-weight: 500 }`
  （0.2.2-rc.1 安装包 `@deepseek-ai/dsh-client-ui-conversation/lib/client.js` 核对；同一类名在
  `ui-input-trigger` 的菜单面包屑里也出现，但那是 11px 的菜单触发器，本规则此前一并命中）。
- 2026-11-08 用户要求标题改文字绿（§22 / §25.6），`src/ui-accents.js` 用 `[class*="crumbCurrent"]` 覆盖成
  `fg.green`；G19 另有「标题对标题表面 / 菜单卡」两项对比度检查。
- 决策：**删除标题规则**，标题回到 DSH 自己的 `label-primary`（token 层映射为本主题 `fg`：浅色 `#5C6A72`、
  深色 `#D3C6AA`）。理由：① 标题是「位置」信息，不是「选中 / 当前操作」语义，绿色在本主题里专属于交互强调
  （§15 / §23）；② 浅色档文字绿对奶油底只有 2.42–2.81:1，作为常驻标题是一块亮色，页面一打开就抢注意力
  （用户截图红框标出的正是这一点）。
- **否决**：改用别的强调色（同样抢眼，且破坏「绿色 = 当前 / 选中」的既定分工）；给标题加粗 / 加底色
  （超出「去掉绿色」的范围，属另一轮设计）。**保留**：侧栏工作区目录名称仍是文字绿 `green`
  （`src/workspace-labels.js`，2026-11-08 的独立用户要求，本轮截图只针对对话标题）。

### 27.2 落点

- `src/ui-accents.js`：删除 `HEADER_TITLE` 导出、`UI_ACCENT_DARK_CONTRAST` / `UI_ACCENT_LIGHT_CONTRAST`
  两个标题门槛常量以及每档的标题规则；`uiAccentRoles()` 由 `{ green, fill, ink }` 收缩为 `{ fill, ink }`，
  样式表 6 档 × **3 条规则**（选中项实底 / 填充子元素 / 勾勾）。常量只剩 `UI_ACCENT_DARK_INK_CONTRAST`（4.5）与
  `UI_ACCENT_LIGHT_INK_CONTRAST`（1.95）。常驻样式表数量与顺序不变（仍 10 张 / 含设置页 11 张，§12）。
- `src/client-entry.js`：1g 注释同步（不再描述标题规则）。
- `scripts/check-contrast.mjs`：G19 收缩为「下拉选中项」单表——删除标题合法色、标题对标题表面 / 菜单卡两项检查与
  `titleThreshold`，只保留选中项 fill / ink 合法性、墨色阈值与对菜单卡的 L* 步长；§1 门槛 19、§2g / §2i 文案同步，
  `contrast.md` 重新生成（§2i 由两张表变一张，标题表删除）。
- `tests/ui-accents.test.mjs`：去掉 `HEADER_TITLE` / `EXPECTED_GREEN` / 标题对比度用例与两条标题门槛；规则数 4 → 3；
  新增「会话标题不由本样式表染色」回归断言（`!css.includes('crumbCurrent')`，并钉住 `projectText` 不在本表）。
  `tests/integration.test.mjs`：`ui-accents` 样式表断言由「包含 `crumbCurrent`」反转为「不包含」。
- 未改：token 层、`src/workspace-labels.js`、其它常驻样式表；`client.js` 随本轮重建（7511 行 / 325,332 字节）。

### 27.3 验证与边界

- `node --test` **329/329**（`ui-accents` 仍 7 项：删一条标题对比度、加一条「标题不染色」，总数不变）、
  `npm run check` 全绿（palette / build / contrast），`contrast.md` 已重生成。
- DOM 实测（2026-11-09）：用安装包真实的 `ConversationRoot.module.css`（`header` / `titleCluster` / `crumbs` /
  `crumbSeg` / `crumb` / `crumbCurrent`）+ `tokensFor()` 六档 token 层 + `uiAccentStyles()` 输出搭同构页面，
  共享调试 Chrome 读数（light / dark 各三档，用 `data-everforest-*` 属性切档）：
  - 标题 `color` = `rgb(92,106,114)` `#5C6A72`（浅色三档）/ `rgb(211,198,170)` `#D3C6AA`（深色三档），即本变体
    `label-primary`；`font-weight` 仍为上游的 500。
  - 灵敏度对照：在页面里注入已删除的旧规则（`[class*="crumbCurrent"] { color: #8DA101 }`）后标题立刻变成
    `rgb(141,161,1)`，移除即回到 `#5C6A72` —— 说明测量能抓住旧行为，修复后的中性色不是「规则没命中」。
  - 下拉选中项未受影响：底 = `rgb(147,178,89)` `#93B259`（浅）/ `rgb(167,192,128)` `#A7C080`（深），
    文字 / 勾勾 / 前导图标 = 该档画布 `bg0`（2026-11-13 rc.2 复核：选中项已不再渲染 `selectedFill` 子元素，
    子元素规则随之删除，见 §12）。未选中行透明。
- 边界：`[class*="crumbCurrent"]` 是 CSS-module 本地名（哈希前缀后保留），本轮删除后不再依赖它；若以后又要标题绿色，
  恢复一条规则 + G19 标题检查即可。桌面 app 未开 CDP、Web GUI 需 token（§26.4 同一约束），真机窗口目检仍需用户
  刷新页面确认。

## 28. 2026-11-09 新会话首屏：鲸鱼标志 + 标题改绿（hero-title）

> 触发：用户贴出新会话欢迎页截图（红框标出鲸鱼标志 +「探索未至之境」标题）：「帮我把这里的也改成绿色，我看看效果」。

### 28.1 表面与决策

- 首屏标题是 `ui-conversation` 的 `HeroShell`（0.2.2-rc.1 安装包 `@deepseek-ai/dsh-client-ui-conversation/lib/client.js` 的
  `HeroShell.module.css` 核对）：`.headline { color: var(--dsw-alias-label-primary) }`、`.titleGroup > span`
  （标题文字继承 headline 墨色）、`.fish { color: var(--dsw-alias-label-primary) }`（鲸鱼 SVG path 用
  `fill="currentColor"`）、「预览版」角标 `.previewBadge { color: var(--dsw-alias-label-primary-bluish);
  background: var(--dsw-alias-state-business-tertiary) }` —— 即鲸鱼与标题共用 `label-primary`（本主题 `fg`：
  浅色 `#5C6A72`、深色 `#D3C6AA`）；角标已有自己的主题色。
- 决策：鲸鱼 + 标题取调色板**文字绿 `green`**（浅色 `#8DA101` / 深色 `#A7C080`），与侧栏目录名称（§22.3）同一角色；
  不用背景绿 `statusline1`（浅色 `#93B259` 更浅，26px 大字上像一层水洗）。「预览版」角标不动。
- **否决**：把 `label-primary` 全局改绿（会连带所有正文）；改用 `conversation.hero.brand.mark` 槽位换插件自己的鲸鱼图标
  （用户要的是颜色，不是换图形；占用槽位还会盖掉 DSH 的 hover 游动动效）。

### 28.2 做法

- 常驻样式表 `src/hero-title.js`（`<style data-plugin-css="dsh-everforest/hero-title">`），6 档 × 1 条规则：
  选择器 = `[class*="headline"]:has([class*="fishHitbox"])` 及其下的 `[class*="fish"]`。
  为什么不裸用 `[class*="headline"]`：同一个安装包里上下文用量弹层也有 `.A6Bq1a_headline`（`label-tertiary`），
  而首屏 headline 是唯一含 `fishHitbox`（`conversation.hero.brand.mark` 槽的包裹层）的那个 —— 这是结构锚点，
  不依赖 CSS-module 哈希。鲸鱼单独写一条选择器，是因为 DSH 在 `.fish` 上重述了 `color`，不继承 headline 的墨色。
- 取值：`heroTitleRoles()` = palette `fg.green` 原值，零推导。

| 变体 | 鲸鱼 + 标题 | 画布（bg-base） | 对比度 |
|---|---:|---:|---:|
| light-hard | `#8DA101` | `#FFFBEF` | 2.81 |
| light-medium | `#8DA101` | `#FDF6E3` | 2.69 |
| light-soft | `#8DA101` | `#F3EAD3` | 2.42 |
| dark-hard | `#A7C080` | `#272E33` | 6.88 |
| dark-medium | `#A7C080` | `#2D353B` | 6.23 |
| dark-soft | `#A7C080` | `#333C43` | 5.62 |

  深色三档是 WCAG AA；浅色三档 2.42–2.81:1 是调色板文字绿对奶油画布的自身上限（与目录名称同一取舍），不做对比度守卫，
  门槛由 `tests/hero-title.test.mjs` 分档钉死（深色 ≥4.5、浅色 ≥2.3）。

### 28.3 落点与门禁

- 代码：`src/hero-title.js`（新增，`heroTitleRoles()` / `heroTitleStyles()`）、`src/client-entry.js`（1j 常驻样式表，
  其后表列编号顺延）、`scripts/build.mjs`（SOURCES 增加 `hero-title.js`）；token 层零改动。
- 测试：`tests/hero-title.test.mjs`（7 项）——6 档颜色钉死为 palette 文字绿、深 / 浅分档对比度门禁、常量字面量、
  每档一条规则且两条选择器各带一次作用域、结构锚点（含 `:has(` / `fishHitbox`，不含 `WOwLGG` 哈希 / `crumbCurrent`）、
  无 `!important` / 不挂色彩模式；`tests/integration.test.mjs` 的常驻样式表断言 11 / 12 张并新增本表。
- 验证：`node --test` **336/336**、`npm run check`（palette / build / contrast）全绿，`client.js` 已重建
  （7667 行 / 331,730 字节）；**DOM 实测**：用安装包真实的 `HeroShell.module.css` + `tokensFor()` 六档 token 层 +
  `heroTitleStyles()` 输出搭同构页面（`.headline` / `.fishHitbox` / `.fish` / `.titleGroup` / `.previewBadge`
  类名与 DSH 一致，六档 `<html>` 强度属性齐全），共享调试 Chrome 读数：改后标题与鲸鱼 = `rgb(141,161,1)` `#8DA101`
  （浅色三档）/ `rgb(167,192,128)` `#A7C080`（深色三档）；改前 = `label-primary`（`#5C6A72` / `#D3C6AA`）；
  「预览版」角标保持 `statusline1`（`#93B259` / `#A7C080`）—— 说明选择器命中且未误伤角标。
- 边界：`:has()` 需 Chromium ≥105（桌面端 Electron 39 / Chromium 142，Web GUI 同内核）；依赖 `fishHitbox` 这个
  CSS-module 本地名，DSH 若重命名会静默失效、回落到 `label-primary`（文字仍可读，只是不绿）。真机窗口目检需用户刷新
  页面（桌面 app 未开 CDP、Web GUI 需 token，§26.4 / §27.3 同一约束）。

## 29. 2026-11-10 工作步骤文字提到正文下一档（work-steps）

> 触发：用户贴出会话「工作步骤」列表截图（`正在分析请求` / `思考` / `读取` / `运行命令` / `工具调用` 等行）：
> 「把这些文字的颜色调整一下，现在颜色太浅了，看不清楚，改成和正常文字差不多的深浅」。同日第二轮（本轮的最终值）：
> 「改稍微浅一点点，和正文形成差距，但还是要比改之前深。包括展开的内容的文字颜色，也同样处理」。

### 29.1 表面与决策

- 「工作步骤」列表在 `ui-chat` 里：单步行走 ui-primitives 的 `DisclosureRow`（安装包 `dsh-web-frontend` 的
  index CSS：`._row_l4nv8_26 { color: var(--dsw-alias-label-tertiary) }`，`:hover` 回 `label-secondary`），
  折叠分组头是 `ChatGroupSeat` 的 `.title`，整轮过程的收起摘要行是 `TurnProcessNodeView` 的 `.root`
  （两个模块 CSS 同为 `label-tertiary`）。展开的思考正文走 `MarkdownText` 的 compact 变体
  （`._compact_rve47_351 { color: var(--dsw-alias-label-tertiary) }`；安装包里 `variant: "compact"` 只有
  `ReasoningContent` 一处使用，即推理正文）——五处因此共用同一个 muted grey。
- 本主题把 `label-tertiary` 映射成上游 `grey0`（浅色 `#A6B0A0` / 深色 `#7A8478`），在主题画布上只有 1.88–3.54:1；
  DSH 原生 tertiary 是在近黑画布上选的，搬到 Everforest 的浅色画布后「原生弱化」变成「看不清」。用户截图逐像素实测：
  行文字 `#7A8478`、展开正文 `#7A8478`、画布 `#333C43`（dark·soft），即 2.89:1。
- 决策（第二轮定稿）：五处统一用「正文墨色向画布混 15%」的派生墨 `mix(fg, bg0, 0.15)`（`WORK_STEP_DIM`）——
  比正文低一档（CIE L* 差 7.8–8.8）、清晰可读，且明显深于改前的 grey0。深色三档保持 WCAG AA（5.29–6.33:1）；
  浅色三档 3.52–3.93:1，低于 AA——浅色档正文本身只剩 4.66–5.40:1 余量，任何可见的层级差都必然跌破 4.5，
  用户明确要求「和正文形成差距」，因此钉住实测 3.5 下限（仍是旧 tertiary 的近两倍对比度），在 `contrast.md`
  之外的 §29 与测试里记录为有意取舍。
- **否决**：直接用 `label-primary`（第一轮做法，用户随后要求「稍微浅一点点、和正文形成差距」）；用 token
  `label-primary-dimmed`（= 混 35%，dark·soft 仅 3.80:1，比目标「稍微浅」暗太多）；直接改 `label-tertiary` token
  （会连带代码行号、设置提示、占位符等所有 muted 文字，远超本次范围，也会抹平层级）；只提一档到
  `label-secondary`（`grey1` 与 `grey0` 只差约 0.3–0.5:1，截图基本看不出变化）。

### 29.2 做法

- 常驻样式表 `src/work-steps.js`（`<style data-plugin-css="dsh-everforest/work-steps">`），6 档 × 1 条规则，
  选择器列表 = 行 + 分组头 + 收起摘要 + 展开正文：
  - 行：`[data-chat-flow-key] [data-disclosure-row]`（`data-chat-flow-key` 是 ChatView / ChatGroupSeat 的布局契约
    属性，`data-disclosure-row` 是 `DisclosureRow` primitive 渲染的行元素）；
  - 分组头：`[data-chat-flow-key] [data-process-activity]`（`ChatGroupSeat` 的折叠按钮）；
  - 收起摘要：`[data-chat-flow-key] [data-turn-process]`（`TurnProcessNodeView` 的折叠按钮）；
  - 展开正文：`[data-chat-flow-key] [data-markdown-variant="compact"]`（`MarkdownText` 的 compact 变体，
    DSH 在该变体里让标题 / 链接 / 代码都 `color: inherit`，所以一条规则即可改完整段推理正文，且不碰语法高亮）。
  均为 DSH 自己的结构 / 布局锚点，不钉 CSS-module 哈希；作用域沿用其它常驻表的
  `html[data-everforest-light|dark="<强度>"] body[:not]([data-ds-dark-theme])`。
- 取值：`workStepRoles()` = `mix(palette.fg.fg, palette.ramp.bg0, WORK_STEP_DIM)`，`WORK_STEP_DIM = 0.15`，
  即 `label-primary` 向 `bg-base` 混 15%，零手写色值。
- hover / 展开态保持同一墨色：DSH 的 `DisclosureRow` hover 规则会把文字降回 `label-secondary`，本表选择器特异性更高，
  hover 时不会「变暗闪回」；hover 反馈仍由图标 → chevron 的切换承担（harness 实测两种 scheme 的 hover 均保持该墨色）。

| 变体 | 步骤墨色（最终） | 画布（bg-base） | 对画布对比度 | 改前（`label-tertiary`） | 正文（`label-primary`） |
|---|---:|---:|---:|---:|---:|
| light-hard | `#748085` | `#FFFBEF` | 3.93 | 2.17 | 5.40 |
| light-medium | `#747f83` | `#FDF6E3` | 3.81 | 2.08 | 5.18 |
| light-soft | `#737d81` | `#F3EAD3` | 3.52 | 1.88 | 4.66 |
| dark-hard | `#b9af98` | `#272E33` | 6.33 | 3.54 | 8.15 |
| dark-medium | `#bab099` | `#2D353B` | 5.79 | 3.21 | 7.38 |
| dark-soft | `#bbb19b` | `#333C43` | 5.29 | 2.89 | 6.65 |

### 29.3 落点与门禁

- 代码：`src/work-steps.js`（新增，`workStepRoles()` / `workStepStyles()`）、`src/client-entry.js`（1m 常驻样式表，
  卸载移除）、`scripts/build.mjs`（SOURCES 增加 `work-steps.js`）；token 层零改动，`check-contrast.mjs` 不需要新门槛
  （派生墨不是正文 token；深色档的 AA 与浅色档的 3.5 取舍由测试钉住）。
- 测试：`tests/work-steps.test.mjs`（7 项）——6 档墨色钉死为 `mix(fg, bg0, 0.15)`、`WORK_STEP_DIM` 字面量
  0.15、每档「深于旧 tertiary 且浅于正文」且层级差 ≥6 CIE L*、深色 ≥4.5 / 浅色 ≥3.5 的门槛字面量、每档一条
  规则且四条选择器各带一次作用域、结构锚点（`data-chat-flow-key` / `data-disclosure-row` /
  `data-process-activity` / `data-turn-process` / `data-markdown-variant="compact"`，不含模块哈希）、
  无 `!important` / 不挂色彩模式；`tests/integration.test.mjs` 的常驻样式表断言 12 / 13 张并新增本表。
- 验证：`node --test` **343/343**、`npm run check`（palette / build / contrast）全绿，`client.js` 已重建
  （7895 行 / 342,689 字节）。
  - **DOM 实测**：用安装包真实 CSS（`DisclosureRow` 的 `root/header/row/leading/title` 规则 + `ReasoningRow` /
    `ToolRow` / `ChatGroupSeat` / `TurnProcessNodeView` 模块 + compact markdown 的 `_rve47_` 规则）+
    `tokensFor()` 六档 token + `workStepStyles()` 输出搭同构页面，共享调试 Chrome 读数：改前行 / 展开正文 /
    工具行 / 分组头 / 收起摘要全部 = `rgb(166,176,160)`（浅三档）/ `rgb(122,132,120)`（深三档），改后 =
    `rgb(116,128,133)`（light-hard，其余按表）/ `rgb(185,175,152)`（dark-hard，其余按表）；chat flow 之外的
    `DisclosureRow` 对照组保持 DSH 灰（没有过宽命中）；hover 仍为派生墨（未被 `label-secondary` 覆盖）。
  - **真机窗口**：第一轮（正文同色版）在 DSH Desktop（dark·soft）抓到 19:45（`#7A8478`）→ 20:03 / 20:12
    （`#D3C6AA`）的同窗口对照，HMR 无需手动刷新即可换色。第二轮 20:34 的抓图里，运行中的分组头
    （`正在分析请求`）文字像素为 `#BBB19B`（`rgb(187,177,155)`；TextShimmer 扫光的高亮像素
    `rgb(194,183,159)`），即第二轮 dim 值已在真机生效；展开正文的同构页面读数见上一条。
- 边界：`data-chat-flow-key` / `data-disclosure-row` / `data-process-activity` / `data-turn-process` /
  `data-markdown-variant` 是 DSH 的布局 / 渲染契约属性，若未来 DSH 重命名会静默失效、回落到 `label-tertiary`
  （文字仍可读，只是回到旧观感）；若上游把行墨色改成非 token 值，本表仍以显式颜色覆盖（只是不再是正文同源的派生值）。
  浅色档 3.5 的对比度是用户选定的层级取舍，不是漏检。

## 30. 2026-11-13 聊天气泡内文字选区（chat-bubble 补 `::selection`）

### 30.1 背景

浅色档用户报告：「现在选中文字的颜色是浅灰色的，在绿色气泡中白色文字和浅灰色一起看起来不容易区分」。
选区来自 2026-10-24 的全局常驻样式表 `src/selection.js`：六档取各变体 `bg_visual`（浅色三档 `#DED8DB`、
深色 hard / medium / soft 依次 `#4C3743` / `#543A48` / `#5C3F4F`；2026-11-18 起浅色改为同色相三档梯度，
见 §47）+ `color: inherit`。这套底色是为画布
（深字压浅米）设计的；2026-11-10 起的聊天气泡是 accent 绿底 + 反向墨（浅色奶油字、深色画布墨），
同一底色不再成立：真机复现浅色奶油字在 `#DED8DB` 上只有 **1.17–1.36:1**，深色气泡字在深梅色选区上
只有 **1.22–1.27:1**。一个全局色也救不了两边：对「奶油字 on 中绿」与「深字 on 浅米」两侧同时保底，
最优折中是中间调（实测 `#B8B2A6` 气泡只有 1.76–2.04:1，同时画布正文从 3.98 掉到 2.65:1），
数学上限约 2.3:1。

### 30.2 方案（两轮：先分色，后统一底色只改字色）

第一版（同日早先）按用户从四方案 demo 的选择落地：浅色「A 同色系加深」`#5B7043` 底 + 原奶油墨、
深色「C 反相取词」`#2F3B33` 底 + `#FFFBEF` 字——气泡内选区带与全局不同。用户看后要求
「保持勾选颜色各处都统一」，于是改为第二版并最终交付：

- **选区底色不再改动**：所有表面（含气泡）都沿用全局 `::selection` 的 `bg_visual`（浅色三档 `#DED8DB` /
  `#D9D4D6` / `#CFC9CC`，2026-11-18 起为三档梯度，见 §47；深色硬 / 中 / 软 `#4C3743` / `#543A48` / `#5C3F4F`）。
- **只改气泡内选中文字颜色**（方案 C 的墨色）：

| scheme | 选区底色（全局 bg_visual） | 选中文字 | 文字对比度 | 选区 vs 气泡底 |
|---|---|---|---|---|
| light | `#DED8DB` / `#D9D4D6` / `#CFC9CC` | `#2F3B33`（深松墨） | 8.33 / 7.99 / 7.18:1 | 1.71 / 1.64 / 1.47:1 |
| dark | `#4C3743` / `#543A48` / `#5C3F4F` | `#FFFBEF`（奶油） | 10.49 / 9.78 / 8.91:1 | 5.42 / 5.06 / 4.61:1 |

- 取舍：浅色档全局灰带压在绿气泡上只有 1.47–1.71:1（第一版气泡专属底色是 2.28:1），块面感变弱，但整个 UI
  的选区底色严格一致；可读性交给深松墨 7.09–8.33:1（原奶油字只有 1.17–1.36:1）。
- 画布 / 代码块 / 侧栏：气泡外仍 `color: inherit`，各元素保持自身颜色；只有气泡内文字在选中时统一成
  上述墨色（与第一版一致）。

### 30.3 落点与门禁

- 代码：`src/chat-bubble.js` 新增 `CHAT_BUBBLE_SELECTION_INK`（light `#2F3B33`、dark `#FFFBEF`）与
  `bubbleSelectionRule()`；`chatBubbleStyles()` 每档在 accent 绘制规则后追加一条气泡作用域 `::selection`，
  规则**只写 `color`、不写 `background-color`**（选择器仍用 `[class*="_userStack"] [class*="_bubble"]`，
  比全局选区表更具体，只影响气泡内文字）。`src/selection.js` 只加注释、行为不变；token 层零改动。
- 门槛：`scripts/check-contrast.mjs` 新增 **G21**（选中文字 ≥4.5:1、选区带对气泡底 ≥1.6:1、色值合法），
  报告新增 §2k 与结论第 21 条。
- 测试：`tests/chat-bubble.test.mjs` 增加选区一组——钉住墨色、确认表内没有 `background-color`、每档一条
  `::selection`、六档文字 ≥4.5 与选区带 ≥1.45（浅色）/ ≥4.5（深色），并钉住实测字面量。
- 文档：`docs/reference/contrast.md` 由脚本重新生成；`docs/reference/palette.md` §5 的「选中」行注明
  气泡只覆盖文字颜色（底色仍是 `bg_visual`）。

### 30.4 验证

- `node --test` **355/355** 通过；`npm run check`（palette / build / contrast）三项全绿，`client.js` 已重建。
- 真机（共享调试 Chrome，安装包实际加载的 `client.js`）：浅色 hard 气泡选区底色 = 全局
  `rgb(222, 216, 219)`（`#DED8DB`）、选中文字 `rgb(47, 59, 51)`（`#2F3B33`）；深色 soft 选区底色 =
  `rgb(92, 63, 79)`（`#5C3F4F`）、选中文字 `rgb(255, 251, 239)`；画布正文选区与其文字颜色均未变化，
  确认气泡规则只改字色、没有溢出到其他表面。

### 30.5 边界

- `::selection` 只改气泡内选中文字；不改变用户复制行为与 `user-select`，也不动选区底色。
- 若 DSH 改掉气泡 DOM 片段（`_userStack` / `_bubble`）或自带 `::selection`，字色规则会失效并回落到全局
  `color: inherit`（浅色气泡上的奶油字会重新变成低对比，属已知回落），与其余常驻样式表同一风险口径。
- 深色档选中时字色会从深墨翻成奶油白，这是用户选定的「方案 C 只改字色」效果，不是漏改。

## 32. 2026-11-13 首页鲸鱼动画改用文字绿（home-whale）

### 32.1 表面与决策

- 触发：本会话用户先问「我刚刚新增对话的时候看到这里有一个 ASCII 制作的鲸鱼在跳动，帮我查查代码」。
  定位结果是 DSH 官方插件 `@deepseek-ai/dsh-client-ui-brand-official`（0.2.2-rc.2，随 Web / Desktop 组合默认
  加载）的 `pixel-whale`：挂在 `conversation.hero.frame` 槽位，空白首页左键点空白处播放一次 5.7s「跃出水面」，
  连续完成的点击在「圆点」与「代码字母」两种填充间交替（先圆点）；代码字用 7px 的固定代码标语（`// Everything
  is a plugin`、`ctx.plugin(Agent)`、`await agent.run()` 等）铺满轮廓；动作来自打包帧图 `breach-atlas.webp`
  （192×108 格、137 帧、24fps，取自官方展示视频）。随后用户问「可以把这个改个颜色吗？」，从给出的选项里选定
  **文字绿**，并选择「保持 0.18 不变」。
- 官方画布规则（`PixelWhale.module.css` 的 `.canvas`）：`--home-whale-code-ink: var(--dsw-alias-label-primary)`
  （代码字母）、`color: var(--dsw-alias-label-secondary)`（圆点）、`filter: grayscale(1)`、`opacity: 0.18`。
  渲染器在 resize 时分别读 canvas 的 computed `color`（圆点 `fillStyle`）与 `--home-whale-code-ink`（代码字母），
  主题切换（`body[data-ds-dark-theme]` / `<html>` style 变化）会触发它重读。**`grayscale(1)` 会把任何墨色压成
  灰**，所以只改墨色无效，必须同时取消滤镜。
- 决策：两种填充统一取调色板**文字绿 `green`**（light `#8DA101` / dark `#A7C080`）——与首屏鲸鱼标志、
  「探索未至之境」标题（§28）同一角色。官方「代码字母比圆点略强」的层次来自渲染器自己的不透明度系数
  （代码 ≈0.975、圆点 ≈0.52），不需要用颜色制造。层不透明度首轮按用户选项保持官方 0.18；同日追问
  「有点太淡了，稍微把透明度调高一点试试」后改为 **0.3**（= 5/3 × 官方值）。
- **否决**：只改 `--home-whale-code-ink` / canvas `color`（被 `grayscale(1)` 吃掉，仍是灰鲸鱼）；改
  `label-primary` / `label-secondary` token（会连带正文与次级文字）；首轮「提高不透明度」（用户当时选了保持
  0.18，随后改主意）；自己占用 `conversation.hero.frame` 重画动画（超出「改颜色」的范围，等于重写官方装饰）。

### 32.2 做法

- 常驻样式表 `src/home-whale.js`（`<style data-plugin-css="dsh-everforest/home-whale">`），6 档 × 1 条规则：

  ```css
  html[data-everforest-light|dark="<强度>"] body[:not]([data-ds-dark-theme]) canvas[data-home-whale] {
    filter: none;
    opacity: 0.3;
    color: <green>;
    --home-whale-code-ink: <green>;
  }
  ```

- 锚点是 canvas 自己的 `data-home-whale` 属性（类名是 CSS-module 哈希，不钉）；自定义属性声明在 canvas
  元素上（与官方同元素），靠属性选择器的更高特异性胜出，不需要 `!important`；作用域沿用其它常驻表的
  `<html>` 强度属性 + `body[data-ds-dark-theme]`。
- 只写颜色、`filter` 与 `opacity`：不碰尺寸 / `z-index` / `pointer-events`，鲸鱼仍是「画在内容之下、不接收
  指针、点击由 frame 层判定」的背景纹理。

| 变体 | 鲸鱼墨色（改后） | 改前 | 层不透明度 |
|---|---|---|---|
| light-hard / medium / soft | `#8DA101` | 代码字 `label-primary`、圆点 `label-secondary`，经 `grayscale(1)` 渲染为中性灰 | 0.3（官方 0.18） |
| dark-hard / medium / soft | `#A7C080` | 同上 | 0.3（官方 0.18） |

### 32.3 落点与门禁

- 代码：`src/home-whale.js`（新增：`HOME_WHALE_CANVAS` / `HOME_WHALE_CODE_INK` / `HOME_WHALE_OFFICIAL_FILTER` /
  `HOME_WHALE_OFFICIAL_OPACITY` / `HOME_WHALE_OPACITY` / `homeWhaleRoles()` / `homeWhaleStyles()`）、
  `src/client-entry.js`（1n 常驻样式表，卸载移除）、`scripts/build.mjs`（SOURCES 增加 `home-whale.js`）；
  token 层零改动，`check-contrast.mjs` 不需要新门槛（0.3 不透明度的装饰层，不是正文 token）。
- 测试：`tests/home-whale.test.mjs`（7 项）——6 档墨色钉死为 `fg.green`（`#8DA101` / `#A7C080` 字面量）、
  每档一条规则且「取消 grayscale + 提高不透明度 + 两种填充同色」、`HOME_WHALE_OFFICIAL_OPACITY = 0.18` 与
  `HOME_WHALE_OPACITY = 0.3` 双字面量钉死（且 0.18 < 0.3 < 0.5）、样式表不写尺寸 / 动效、锚点只用
  `data-home-whale`（不含模块哈希）、无 `!important` / 不挂色彩模式、`grayscale(1)` 只出现在「被取消」的
  常量里；`tests/integration.test.mjs` 的常驻样式表断言 13 / 14 张并新增本表。
- 验证：`node --test` **355/355**（含同轮其它会话在途的气泡选区改动）、`npm run check`
  （palette / build / contrast）全绿，`client.js` 已重建（本轮收尾时 8395 行 / 366,938 字节，含同轮其它
  会话的改动）。
  - **真机 DOM**（Desktop 0.2.2-rc.2，dark·soft）：新开 / 刷新页面即加载新 bundle，`dsh-everforest/home-whale`
    样式表挂载；空白首页 canvas 计算样式 `filter: none`、`opacity: 0.3`、`color: rgb(167, 192, 128)`、
    `--home-whale-code-ink: #A7C080`；两次点击分别播放圆点 / 代码字母，canvas 最高不透明度处像素
    `rgb(167, 193, 128)` ≈ `#A7C080`（改前经 grayscale 为中性灰）。浅色档由测试钉住 `#8DA101`（同一份
    规则文本，只有作用域与取值不同）。
- 边界：若官方改掉 `data-home-whale` 或改用别的墨色来源，本表静默失效、回落成灰色鲸鱼（动画本身不受影响）；
  `filter: none` 只取消去饱和、`opacity: 0.3` 只抬高整层存在感，都不改变 canvas 的层叠位置与可读性；
  0.3 是用户从「太淡」反馈后选定的「背景纹理」强度，再往上就会开始和标题 / 输入卡片抢注意力。

## 33. 对话面板右侧的轮次导航（2026-11-15）

### 33.1 现状与决定

DSH 的聊天视图在对话区右缘画一条竖排目录：每一横条是一轮对话，点它跳到那一轮，悬停出预览卡（`@deepseek-ai/dsh-client-ui-chat` 0.2.2-rc.3 的 `TurnNavigator`，不是滚动条）。它完全由 token 上色：未选中 `border-l4`、悬停 `label-tertiary`、当前轮 `label-primary`（浅色 `#BEC5B2` / `#A6B0A0` / `#5C6A72`）；条形 20×2px、圆角 2px，未选中 `scaleX(.6)`、悬停 `.9`、当前 `1`，状态切换 `.14s ease`；运行中的一轮用 1s 的 `opacity 1 → .35` 闪烁。

用户贴出裁图问「这里的样式可以调整吗？」，随后要求「颜色要改为主题绿，形状也要调整，现在感觉线条太细了，动画也不够优雅」。2026-11-15 的四方案对照页（`.tmp/turn-rail-demo.html`，A 现状 / B 柔绿 / C 胶囊加粗 / D 双色）选定 **D**：未选中保持中性（`border-l4` 不改），当前轮用文字绿 `green`；条形改成 3×22px 胶囊，未选中 14px（`scaleX(.64)`）、悬停 19px（`.86`）、当前 22px（`1`）；切换放慢到 `240ms cubic-bezier(.22, 1, .36, 1)`（起步快、收尾长）；悬停把未选中的横条提亮到背景绿 `statusline1`；运行中从闪烁改成 `1.7s` 呼吸（`opacity 1 → .5`）。

### 33.2 规则与落点

| 状态 | 选择器（都在 `[data-conversation-scroll] nav` 下） | 颜色（light / dark） | 几何 |
|---|---|---|---|
| 未选中 | `button[data-index]::before` | `border-l4`（不改） | 22×3px、`999px` 胶囊、`scaleX(.64)` |
| 未加载 | `[class*="markUnloaded"]::before` | 继承未选中 | `opacity .6`、`scaleX(.44)` |
| 悬停 | `:hover::before` | `statusline1`（`#93B259` / `#A7C080`） | `scaleX(.86)` |
| 键盘聚焦 | `:focus-visible::before` | DSH 焦点环色 | `scaleX(1)` |
| 当前轮 | `[aria-current="true"]::before` | `green`（`#8DA101` / `#A7C080`） | `scaleX(1)` |
| 运行中 | `[class*="markBusy"]::before` | 继承 | `everforest-turn-breathe 1.7s` |

- 锚点：DSH 把 `data-conversation-scroll` 写在 `ConversationRoot` 的滚动容器上，聊天视图的 `nav` 是其中唯一的 `nav`，每根横条是 `button[data-index]`；不依赖 `SNx2jG_` 这类构建哈希。两个没有属性契约的状态类用本地名后缀命中（`markBusy` / `markUnloaded`），与 §22.3 的 `projectText` / `folderActive` 同一手法。
- 级联顺序：`:hover` 与 `[aria-current="true"]` 同权重，当前轮规则放在悬停之后，悬停当前轮时不会退回亮绿；`:focus-visible` 夹在两者之间恢复满长横条。
- `prefers-reduced-motion`：DSH 自己的降级块（`.SNx2jG_mark:before`）权重低于本表，本表为每一档各写一条 reduce 规则取消 transition 与呼吸动画，并且**重复该档的完整作用域**——无作用域的 `[data-conversation-scroll] nav …`（2 class + 3 元素）比重更高的一条档规则（4 class + 4 元素）低，写进表里永远不会生效（2026-11-15 复核实测：呼吸与 240ms 过渡在 reduce 下仍在跑，见 §44）。
- 颜色分工与 §22.3 一致：当前轮取前景文字绿 `green`，悬停取背景绿 `statusline1`；深色档两值相同（`#A7C080`），差异只在浅色档。

### 33.3 验证与边界

- 代码：`src/turn-rail.js`（`TURN_RAIL_*` 常量 / `turnRailRoles()` / `turnRailStyles()`）、`src/client-entry.js`（1o 常驻样式表，卸载移除）、`scripts/build.mjs`（SOURCES 增加 `turn-rail.js`）；token 层零改动。
- 测试：`tests/turn-rail.test.mjs`（9 项）——6 档色值钉死为字面量、几何常量钉死、锚点不含模块哈希、每档 6 条规则、悬停 → 聚焦 → 当前轮的级联顺序、keyframes / reduce 各一次、当前轮对画布 ≥ 2.4:1（浅色·soft 实测 2.42，深色 5.62–6.88）、无 `!important` / 不挂色彩模式；`tests/integration.test.mjs` 的常驻样式表断言改为 14 / 15 张并新增本表。
- 验证：`node --test` 364/364、`npm run check`（palette / build / contrast）全绿；用安装包里真实的 `TurnNavigator.module.css` + 本表在 Chromium 里合成同一 DOM（`[data-conversation-scroll]` → `nav` → `button[data-index]`），计算样式读到 22×3px、`scaleX(.64)`、当前轮 `#8DA101` / 深色 `#A7C080`、`markUnloaded` `.6` / `scaleX(.44)`、`markBusy` `everforest-turn-breathe 1.7s`，并确认容器窄于 900px 时 DSH 自己隐藏导航。
- 边界：`[class*="markBusy"]` / `[class*="markUnloaded"]` 依赖 DSH 保留本地类名（哈希前缀会变）；若 DSH 改掉 `data-conversation-scroll` 或 `button[data-index]`，本表静默失效、回到原生细线，不影响布局；10px 行距 / 420px 高度上限 / 28px 点击区写死在 DSH 的虚拟列表里，CSS 不碰。

## 34. 2026-11-15 浅色 soft 档「已完成未读」行：改取 `fg.blue` 淡染

> 触发：用户贴侧栏裁图（light·soft，侧栏 `#eee7ce`）：「浅色soft模式下，这个蓝色的已完成的蓝色背景颜色有点不显眼，需要调整一下」。
> 裁图里该行实测底色 `#e6e8da`，与侧栏 `#eee7ce` 的 L* 差只有 **0.08**、对比度 **1.00:1** —— 等于没有底色。

### 34.1 原因：`bg_blue` 在奶油侧栏上没有明度余量

- light `bg_blue` `#E1E7DD` 对 `label-primary` `#5C6A72` 只有 **4.44:1**，`readableRowFill()` 必须把它沿 `bg0`（`#F3EAD3`，暖奶油）方向提亮到 4.5:1；
  混出来的 `#e6e8da` 是薄荷 + 奶油的中和色，色相几乎消失、明度又贴着侧栏，所以既不像蓝色也看不出底色。
- 沿 `fg.blue` 继续加深（`liftRowFill` 的 4.5 L* 目标）会被 4.5:1 文本门槛在第一步就挡住：light·hard 的 `#dcece9`（4.58:1）已接近上限，
  light·soft 的 4.5:1 余量为 0。**在保持 `label-primary` ≥ 4.5:1 的前提下，靠明度差做不出可见的完成行**。

### 34.2 方案：让色相承载状态，而不是明度

| 方案 | 结果 | 结论 |
|---|---|---|
| A 现状（`bg_blue` → `bg0` 守卫） | `#e6e8da`，ΔL* 0.08 | 不可辨（本次问题） |
| B 放宽行底文字门槛到 4.1:1（沿用 §13.7 diff 行底先例） | `#d4e0db`，ΔL* 3.4，标题 4.12:1 | 可见但读作灰绿，且破了 AA |
| C 白锚 + `fg.blue` 淡染（**采用**） | `#dcecf5` / hover `#d8eaf3`，标题 4.62 / 4.52:1 | 明度几乎不变、色相变蓝，全部对比度原地不动 |
| D 现状 + 1px 描边 | 底色仍不可见，只多一圈边 | 用户要的是「底色」，否决 |

- 底色 = 白锚 → `fg.blue` 的淡染（`fg.blue` `#3A94C5` 是状态点的蓝，渲染时守卫成 `#408cb6`），由 `safeTint()` 按 4.5:1 反推权重：20% `#d8eaf3`（4.52:1）。
- resting 再留 0.1 的对比度余量（4.6:1 目标）取 18% `#dcecf5`（4.62:1），hover 才能在同一道门槛上再走一步到 20% `#d8eaf3`（4.52:1）——
  与 light·hard 的 4.58 / 4.52 同一配对关系。
- 关键点：`#d8eaf3` 与侧栏 `#eee7ce` 的 **WCAG 对比度仍是 1.00:1**，但 CIELAB ΔE 约 **19.6**（侧栏是暖黄、行底是冷蓝）。
  一行 32px 的底色靠色相就足够被看见，而 resting 行上标题 4.62:1、状态点 3.08:1、尾标 1.86:1（改前 `#e6e8da` 为 4.50 / 3.00 / 1.81）——
  **没有一处可读性下降**。
- 只改 light·soft：light·hard 用 palette 淡染已能到 4.55 L*、medium 3.35 L*（用户未反馈），继续沿 `bg_blue` 斜坡；
  深色三档 ΔL* 7.5–8.8，不动。

### 34.3 落点与门禁

- 代码：`src/color-mode.js` —— `safeTint()` 增加可选对比度下限、新增 `doneRowTint()` 与 `ROW_DONE_TINT_START` / `ROW_DONE_TINT_MARGIN`，
  `rowFill()` 在 `light + soft` 的 done 分支改走淡染；`ROW_DONE_SEPARATION` / 其余五档公式不变。
- 测试：`tests/color-mode.test.mjs` 的 6 档色值表更新 light·soft 两项，`session-row fills come from the palette background accents`
  为 light·soft 增加「落在白 → `fg.blue` 线上」「蓝通道 − 红通道 ≥ 20」「resting 比 hover 高（同一道门槛上的两级）」三条断言。
- 门禁：G13 `row-done / label-primary` 仍是 4.5:1 硬门槛，实测 light·soft **4.62 / 4.52:1**（改前 4.50 / 4.51），
  G14 状态点对 `bg-base` / `sidebar-fill` 3.01 / 3.00:1 不变（行底上是 3.08:1）；`docs/reference/contrast.md` §2f 重新生成。
  > 2026-11-15 同日后续：用户认为这版底色仍「稍微有点亮」，§35.1 把这一对加深到 4.39 / 4.25:1 并给出该档自己的 4.2 下限，
  > 本节「仍是 4.5:1 硬门槛」的记录只对当次交付有效。
- 验证：用真实 DSH 会话行几何（268 × 32、`.wnFoaW_sessionRow` / `.wnFoaW_title` / `.wnFoaW_rowResting`）+ 本模块的 `colorModeStyles()`
  在 Chromium 里合成 row（`data-state="done"`、未选中），计算样式读到行底 `rgb(220,236,245)`、标题 `rgb(92,106,114)`、尾标 `rgb(166,176,160)`；
  鼠标移入后行底变 `rgb(216,234,243)`（hover 规则确实命中）；选中行因 `:not([aria-selected="true"])` 不匹配、保持原样。
- 边界：「已完成」与「待确认」的淡黄仍是 light·soft 的已知弱项（`#f2e6c9`，ΔL* 0.04），本轮未动；若同样改淡染，黄底会变成琥珀淡彩，需要用户单独确认。
  > 2026-11-15 同日后续：「待确认」一项已在 §37 处理（`#f0dfb5` / `#efdcad`），淡染方向经样张比对后被否决。

## 35. 2026-11-15 浅色 soft 的三个蓝面：完成行加深、行内 code 抬起、问答复卡回到强调绿

> 触发：§34 交付后用户连问三处（侧栏裁图 + 一张米色聊天气泡裁图）：
> 「light soft 中的其他 bg_blue 都一起调整了吧」「图1中这个蓝色我感觉稍微有点亮了，把改成稍微深色一点」
> 「图2是回答问题过后的聊天气泡，颜色为什么是这样？能调整一下吗？」
> 三处都在 light·soft：该档的画布 `#F3EAD3` 已经贴着正文 4.5:1 的上限，任何「更明显」的诉求都会撞上同一道门槛。

### 35.1 「已完成」行：再深一档（4.39 / 4.25），并给该档一个已记录下限

- §34 的 `#dcecf5` 标题 4.62:1，对侧栏 ΔL* **+0.90** —— 色相已经变蓝，但明度仍比侧栏**亮**，
  观感是一层很淡的冷白，用户读作「有点亮」。
- 在 4.5:1 门槛内再深一步只剩 0.12 的对比度：白 → `fg.blue` 线上最深只到 `#dae9f5`（4.51:1，ΔL* 0.00、对侧栏 1.000:1），
  也就是说**视觉上一步都走不动**。
- 同明度提高饱和度（如 `#c9ecff`，4.50:1，C 0.045）虽然更「蓝」，但蓝通道拉满、观感更**亮**，与「深色一点」相反，否决。
- 采用：把这一对从 4.5 门槛上放下来，沿同一条白 → `fg.blue` 线按 4.35 / 4.25 的目标反推权重，落点：

| 状态 | 改前（§34） | 改后 | 标题对比度 | 对侧栏 ΔL* | 对侧栏对比度 |
|---|---|---|---|---|---|
| resting | `#dcecf5` | `#d4e7f2` | 4.62 → **4.39** | +0.90 → −1.01 | 1.024 → 1.027 |
| hover | `#d8eaf3` | `#cee4f1` | 4.52 → **4.25** | +0.06 → −2.21 | 1.002 → 1.060 |

- 低于 4.5:1 的文本承载表面在该档已有先例（diff 行底 4.1:1，§13.7），因此 G13 改成「按档取阈值」：
  light·soft 4.2，其余五档仍是 4.5。这是显式记录的让步，不是漏检。
- 否决「同时把行内标题墨加深以保住 4.5」：需要在行子树里重定义 `--dsw-alias-label-primary`，
  成功与否取决于 DSH 是否用 `var()` 取色，在当前安装里无法验证（Electron 调试端口没有开），而且同一列会出现两种标题墨色。

### 35.2 行内 code 芯片：软档改为「抬起」，不再被压成中性色

- `inlineCodeSurface()` 是 `bg_blue` 的另一个消费者。light·soft 的旧值 `#e6e8da` 正是 §34 那张「看不见的完成行」的颜色：
  对画布 **1.036:1**（hard 1.077 / medium 1.075），且 label 4.50、行内 code 文字 3.00 **两对都卡在门槛上** ——
  既不能加深（两对立刻破线），也不能维持（看不出来）。
- 采用：白锚 → `fg.blue` 8%，`#eff6fa`。这是 light·soft 一贯的「抬起」方向（气泡、代码画布同理）：

| | 芯片 | 对画布 | label-primary | 行内 code 文字 |
|---|---|---|---|---|
| 改前 | `#e6e8da` | 1.036:1 | 4.50:1 | 3.00:1（守卫到 `#408cb5`） |
| 改后 | `#eff6fa` | **1.098:1** | **5.12:1** | **3.09:1**（`#3A94C5` 原色即可过线） |

- hard / medium 不动（1.077 / 1.075，用户未反馈）；深色三档走 `bg_dim` 提亮，与本轮无关。
- 副作用：`inlineCode` 角色色从被守卫的 `#408cb5` 回到调色板原色 `#3A94C5` —— 芯片变亮后原色本身就过 3:1，不必再向墨色混合。

### 35.3 问答复卡：不是配色问题，是锚点漏了一处

- 用户看到的米色气泡是 DSH 的**问答回复卡**（`QuestionReplyView`：标题 / 问题 / 回答三行那一条）。
  0.2.2 的渲染结构是 `div[data-question-reply] > div(bubbleWidth) > UserMessageBubble`，
  **不在** `_userStack` 里；而常驻样式表的气泡锚点只有 `[class*="_userStack"] [class*="_bubble"]`，
  于是这张卡回落到 token 的苔纸 `--dsw-specific-bubble`（light·soft `#f1f2e5`）+ `label-primary` —— 就是裁图里的米色。
  该结构是从安装版 `app.asar` 的编译产物里读出来的（`QuestionReplyBubble`），不是猜的。
- 同一个图元在 0.2.2 还有第三处：`/goal` 命令回显（`rhSLKq_bubble`，DSH 自己的注释写着「the command echo is a user message」），同样漏掉。
- 采用：三个锚点**各自**带一次作用域（写成逗号列表时作用域只作用于第一个选择器，是这类规则最容易踩的坑）：

  ```css
  /* 作用域前缀要重复到每个选择器上，逗号列表本身不会继承前缀 */
  html[data-everforest-color-mode="on"][data-everforest-light="soft"] body:not([data-ds-dark-theme]) [class*="_userStack"] [class*="_bubble"],
  html[data-everforest-color-mode="on"][data-everforest-light="soft"] body:not([data-ds-dark-theme]) [data-question-reply] [class*="_bubble"],
  html[data-everforest-color-mode="on"][data-everforest-light="soft"] body:not([data-ds-dark-theme]) [data-command-input] [class*="_bubble"] {
    background: #93B259;
    color: #F3EAD3;
  }
  ```

- 卡片里还有一行会被底色否掉：问题行 `dl > div > .question` 由 DSH 写成 `color: var(--dsw-alias-label-secondary)`（`#939F91`），
  在苔纸上只有 2.44:1，放到强调绿底上约 1.2:1 —— 只换底色会让问题行消失。因此 paint 规则在气泡子树里把
  `--dsw-alias-label-secondary` 一并重指向气泡墨色（与既有的 `--dsw-alias-state-business-primary` 同一手法），
  问题行 / 答案行统一奶油墨（2.00:1，§2i 的 accent 上限）。
- 兜底不变：样式表若丢失，卡片回到苔纸 + `label-primary`（4.94:1），即用户这次看到的样子 —— 可读，只是不绿。
  > 2026-11-15 同日第二次走查：这条锚点还顺带命中了复卡的 `_bubbleWidth` 包装盒，把绿底画在方角外盒上，
  > 圆角因此消失；问题与回答也还同色。两处都在 §36 修正。

### 35.4 落点与验证

- 代码：`src/color-mode.js`（`ROW_DONE_TINT_TARGET` / `ROW_DONE_HOVER_TARGET`，`doneRowTint()` 改为按目标对比度反推）、
  `src/tokens.js`（`INLINE_CHIP_RAISED_MIX` + soft 分支）、
  `src/chat-bubble.js`（`CHAT_BUBBLE_SELECTORS` 三条锚点、`scopedBubbles()`、问题行墨色 token）。
- 测试：`tests/color-mode.test.mjs`（light·soft 两个值 + 4.2 按档下限）、`tests/tokens.test.mjs`（抬起芯片的三条断言）、
  `tests/chat-bubble.test.mjs`（三条锚点各出现 12 次、问题行墨色每档一条、`label-secondary` 在强调底上确实不可读）。
- 门禁：`node scripts/check-contrast.mjs` 全绿（G13 按档 4.5 / 4.2；G16 行内 code 3.09），`docs/reference/contrast.md` 重新生成。
- 验证：用安装版 0.2.2 的真实类名 / 属性（`LOmM4q_userStack`、`_bubble_1sgyj_1`、`BfLV8a_*`、`data-question-reply`）
  和 DSH 自己的两条样式表（`._bubble_1sgyj_1`、`.BfLV8a_*`）+ 本模块的 `colorModeStyles()` / `chatBubbleStyles()`，
  在 Chromium 里合成普通气泡、问答复卡、行内芯片与完成行，读计算样式核对：
  普通气泡与复卡底同为 `rgb(147,178,89)`、墨色同为 `rgb(243,234,211)`；卡片问题行（DSH 的 `label-secondary`）
  也被重指向成 `rgb(243,234,211)`，卡片外的 `13:58` / 复制按钮仍是 `rgb(166,176,160)`；
  芯片底 `rgb(239,246,250)`、code 文字 `rgb(58,148,197)`；完成行 `rgb(212,231,242)` + 标题 `rgb(92,106,114)`。
  hover 值由 `--everforest-color-row-done-hover`（`#cee4f1`）单独提供，Chromium MCP 无法强制 `:hover` 伪类，
  这一对由 `tests/color-mode.test.mjs` 与 `docs/reference/contrast.md` 的实测值钉住。
- 边界：「待确认」黄底 `#f2e6c9`（ΔL* 0.04）是本档同一原因的最后一个弱项，本轮未动 —— 要改同样得离开 4.5:1，需用户单独确认。
  > 2026-11-15 同日后续：用户确认后由 §37 加深到 `#f0dfb5` / hover `#efdcad`（4.2 / 4.1:1）。

## 36. 2026-11-15 问答回复卡：方角回归与问题 / 回答分色

> 触发：§35 交付后用户贴回复卡裁图：「1.现在看到回复卡是方的，圆边框没了。2.给问题和回答分成两个颜色，好区分一点。」

### 36.1 方角是选择器的锅，不是配色

- 复卡的 DOM 是 `row > bubbleWidth > UserMessageBubble > dl`，而 `bubbleWidth` 的类名 `BfLV8a_bubbleWidth`
  **也包含 `_bubble` 片段**。§35.3 的锚点 `[data-question-reply] [class*="_bubble"]` 因此同时命中了那个方角、满宽的包装盒：
  绿底画在外盒上，里面的圆角气泡和它同色，20px 圆角就"消失"了 —— 用户看到的方角其实是外盒。
- 修法：锚点加 `:not([class*="_bubbleWidth"])`（`bubbleWidth` 是 DSH 的 CSS module 类名，片段稳定）。
  实测：包装盒 `rgba(0, 0, 0, 0)` / 半径 0，气泡 `rgb(147,178,89)` / 20px 圆角。

### 36.2 问题与回答分两色：问题块加深色底带

- 底色统一成强调绿后两行都是奶油色，"哪句是问题、哪句是我答的"只剩字号（13px header）和间距在区分，
  用户要求再分一层。候选：

| 方案 | 结果 | 结论 |
|---|---|---|
| A 问题块加深色底带（**采用**） | 底带对气泡底 1.23:1；问题墨色 light·soft 2.00 → 2.46:1 | 两色清晰，且问题更好读 |
| B 只压暗问题文字（奶油 86%） | 2.00 → ~1.6:1 | 更看不清，否决 |
| C 问题文字换深松绿 `#2F3B33` | 绿底上 4.8:1 | 可读，但整块绿底里出现深色字，像另一个组件 |
| D 回答改纯白 | 2.31:1，与奶油的差距太小 | 分不出来，否决 |

- 采用值：`background: rgba(0, 0, 0, 0.1)`、`border-radius: var(--dsw-radius-md, 12px)`、
  `margin: 0 -10px 6px`、`padding: 5px 10px`。负边距吃掉气泡 16px 内边距中的 10px，问题文字与下方回答左对齐；
  12px 圆角落在气泡 20px 圆角之内，看起来是一块内嵌的引用带。
- 深色档的方向相反但可接受：黑色叠加让底带更暗、深墨对比度略降（dark·hard 6.88 → **5.59:1**，仍 AA），
  底带对气泡底仍是 1.23:1。底带值与变体无关，因此只在 color-mode 锚点下输出**一条**规则，不复制 6 份。

### 36.3 落点与验证

- 代码：`src/chat-bubble.js` —— 锚点的 `:not([class*="_bubbleWidth"])`、新增 `CHAT_BUBBLE_QUESTION_BAND` /
  `CHAT_BUBBLE_QUESTION_SELECTOR`、`chatBubbleStyles()` 增加一条常驻底带规则。
- 测试：`tests/chat-bubble.test.mjs` —— 锚点断言排除 `_bubbleWidth`；规则总数 12 → 13（6 档 × 2 + 底带）；
  底带只出现一次、值为 `rgba(0, 0, 0, 0.1)`、负边距保留；6 档底带分离度 ≥ 1.2，浅色档墨色变好、深色档 ≥ 4.5。
- 验证：真实 DOM（`dt` 内两个 `span`、`--dsw-radius-xl: 20px`）渲染后读计算样式：包装盒 `rgba(0,0,0,0)`、
  气泡 `rgb(147,178,89)` + `border-radius: 20px`、问题块 `rgba(0,0,0,0.1)` + `border-radius: 12px` + 左边缘距气泡 6px、
  回答文字与问题文字左边缘同为 x=138。

## 37. 2026-11-15 浅色 soft 档「待回答」行：沿 `bg_yellow` → `fg.yellow` 加深

> 触发：§36 交付后用户贴侧栏裁图（light·soft，侧栏 `#eee7ce`）：「浅色soft这个模式下，待回答的会话的背景黄色太不明显了，需要调整一下」。
> 裁图里该行实测底色 `#f2e6c9`，与侧栏的 L* 差 **0.04**、对比度 **1.00:1**、彩度 15.6 / 13.1 —— 同色相、同明度，等于没有底色。
> §34.3 / §35.4 已把这个色登记为「本档最后一个弱项」，本次即该弱项。

### 37.1 原因：黄色既没有明度余量，也没有色相可用

- light `bg_yellow` `#F1E4C5` 对 `label-primary` `#5C6A72` 只有 **4.43:1**，`readableRowFill()` 必须先沿 `bg0`（`#F3EAD3`，暖奶油）把它提亮到 4.5:1 → `#f2e6c9`（4.51:1）；
  这一步把彩度从 16.7 压到 15.6，落点又正好压在侧栏的 L* 上。
- `liftRowFill()` 的 3.5 L* 目标在**第一步**就被 4.5:1 拦住（沿 `fg.yellow` 走 1% 立刻破线），所以 light·soft 一直停在 ΔL* 0.04。
- 与 §34 的蓝行不同，这次连「换色相」都借不到：侧栏与行底同为黄系（h 98 / 92），可用的只有明度与彩度，而明度被 4.5:1 锁死。
  §34.2 的白锚淡染本质是**换色相**（冷蓝 on 暖奶油，ΔE ≈ 19.6），对黄色不成立 —— 白锚只会得到更亮的奶白。

### 37.2 候选（真实侧栏 + 真实 DSH 行几何、Chromium 渲染比对）

| 方案 | 结果 | 结论 |
|---|---|---|
| A 现状（`bg_yellow` → `bg0` 守卫） | `#f2e6c9`，ΔL* 0.04，彩度 15.6 | 不可辨（本次问题） |
| B 白锚 + `fg.yellow` 淡染（照搬 §34） | `#faf1d9`（白 + 15%），ΔL* **+3.7**、标题 4.96:1 | 正文反而更好读，但行底比侧栏**亮**、读作「更亮的奶油白」而不是黄色，且与另两档的加深方向相反，否决 |
| C 按完成行的 4.35 / 4.25 门槛加深 | `#f1e2be` / `#f1e1bb`，ΔL* −1.4 / −1.7，彩度 19.5 | 蓝行靠色相就够（ΔE ≈ 20），黄行同色系，1.4 L* 仍读不出来 |
| D 加深到本档自己的 4.2 / 4.1（**采用**） | `#f0dfb5` / `#efdcad`，ΔL* −2.4 / −3.4，彩度 **22.7 / 25.5** | 黄色带明确，标题 4.24 / 4.13:1 |

- 为什么比完成行更深：蓝行的可见性由色相承担，黄行只能由明度 + 彩度承担，因此需要更大的 L* 步子；两者都是本档显式记录的让步
  （diff 行底 4.1:1、完成行 4.39 / 4.25:1，§13.7 / §35），G13 继续按档取阈值。
- 同时在 4.5:1 上做不出来：该门槛下沿 `bg_yellow` → `fg.yellow` 最深只到 `#F1E4C5` 本身（4.43:1，未过线），
  也就是说「过 4.5:1 的可见黄带」在本档不存在。

### 37.3 落点与门禁

- 代码：`src/color-mode.js` —— 新增 `ROW_WARN_TINT_TARGET`（4.2）/ `ROW_WARN_HOVER_TARGET`（4.1）与 `warnRowTint()`
  （从 palette `bg_yellow` 沿 `fg.yellow` 按 1% 步进，保留最后一个仍过门槛的步子，与 `readableRowFill` / `liftRowFill` 同一构造，只是门槛更低）；
  `rowFill()` 增加 `light + soft` 的 warn 分支；`ROW_WARN_SEPARATION`（3.5 L*）继续只约束 hard / medium，其余五档公式不变。
- 测试：`tests/color-mode.test.mjs` 的 6 档色值表更新 light·soft 两项；新增 `ROW_WARN_TEXT_FLOOR`（4.1）与 `ROW_WARN_RESTING_FLOOR`（4.2）
  两个按档下限，「could still be deepened」断言只对 hard / medium 生效，light·soft 改由「对侧栏 ≥ 2 L*」「hover 比 resting 更深」「resting 落在自己的门槛上」三条钉住。
- 门禁：G13 的 `rowWarn` / `rowWarnHover` 改为按档取阈值（light·soft 4.1，其余 4.5），实测 **4.24 / 4.13:1**；G14 不变
  （状态点仍对 `bg-base` / `sidebar-fill` ≥ 3:1）；`docs/reference/contrast.md` §2f 重新生成。
- 验证：用本模块的 `colorModeStyles()`（light=soft 的六档块 + 元素规则）套真实 DSH 行结构
  （`[role="treeitem"][data-row-key^="session:"] :has([data-state="warning"])`）在 Chromium 里渲染并读计算样式：
  待回答行 `rgb(240, 223, 181)`（= `#f0dfb5`）、同列普通行为 `rgba(0, 0, 0, 0)`、选中行因 `:not([aria-selected="true"])` 不匹配保持透明；
  hover 值由 `--everforest-color-row-warn-hover`（`#efdcad`）单独提供，Chromium MCP 无法强制 `:hover`，这一对由测试与本报告的值钉住。
- 边界：尾标 `label-tertiary`（`#A6B0A0`）在该底色上 1.81 → **1.71:1**，状态点 `#b67545` 3.01 → **2.83:1** —— 两者都是语义弱化色，
  本来就不走文本门槛（G14 只测 `bg-base` / `sidebar-fill`），且行底本身已经承担了状态提示；加深只带来 0.1–0.2 的下降，作为已记录代价接受。

## 38. 2026-11-15 次级文字：muted 灰向正文混 30%（先深色，后补浅色）

> 触发：用户贴深色（dark·soft）问答面板截图，框住三个选项描述：「深色模式下，这些次级重要的文字颜色太浅了…看着太不明显了，能不能稍微把颜色加深一点？先出几个 demo 我看看修改的效果再决定」。

### 38.1 实测：面板里其实是三档灰

- 卡片底 `--dsw-specific-input-major` = `surface(1)` = `#3A464C`，序号块底 `--dsw-alias-bg-overlay` `#434F55` —— 与截图逐像素取色一致（截图来自运行中的桌面端）。
- 截图里描述与左上「口味」小标题的峰值色 `#7A8478`（`grey0`）、序号与「1/3」`#859289`（`grey1`）、占位符 `#68726B`，分别对应 `label-tertiary` / `label-secondary` / `label-caption`。
- 对卡片底只有 **2.50 / 2.99 / 1.95:1**：13px 描述与占位符都在 AA 之外，是上游 muted 语义在深色层叠表面上的既有落点。
- 这些颜色不是插件自己的选择器：DSH 的 `QuestionComposer.module.css` 里 `.description` / `.eyebrow` 取 `label-tertiary`、`.number` / `.progress` 取 `label-secondary`、`.fieldInput::placeholder` 取 `label-caption`，插件只决定 token 值。

### 38.2 候选（demo：深色 soft 1:1 还原面板 + 1.4× 放大对照）

| 方案 | secondary | tertiary | caption | 对卡片底（ter） | 结论 |
|---|---|---|---|---|---|
| 现状 | `#859289` | `#7A8478` | `#68726B` | 2.50 | 本次问题 |
| A 四级灰向正文混 30%（**采用**） | `#9CA293` | `#959887` | `#888B7E` | 3.30 | 描述清楚可读，层级仍在 |
| B 混 45% | `#A8A998` | `#A2A28F` | `#989887` | 3.75 | 更清楚，但已接近正文观感 |
| C 灰阶上移一档（`grey2` 起跳，冷灰） | `#ADB2A5` | `#9DA9A0` | `#859289` | 3.99 | 强度够，占位符只到 2.99 |
| D 只改问题面板 | 同 B（卡片内） | 同 B | 同 B | 3.75 | 要靠 hash 类名锚定，长期不稳定 |

- 用户选 A：「用方案A调整吧」；随后在同一次问答里追加「浅色也提一档」—— 同一套 +30% 规则，两个 scheme 一起生效。
- 也试过反方向（把灰压暗，`#6B7468` ≈ 2.0:1）：只会更难读，所以两档都是「向正文混」。

### 38.3 落点

- `src/tokens.js` 新增 `MUTED_INK_LIFT = 0.3` 与 `mutedInk(p, color)`：两个 scheme 都把传入的灰向 `fg` 混 30%（`MUTED_DARK_LIFT` 是浅色追加前那一版的名字，已并入 `MUTED_INK_LIFT`）。
- 应用到 `--dsw-alias-label-secondary`（`grey1`）、`--dsw-alias-label-tertiary`（`grey0`）、`--dsw-alias-label-caption`（`grey0` 与 `bg0` 的 25% 混色）三处。
- `label-dimmed` 刻意不动：它只画禁用字形（1.41:1），那是「不可用」该有的样子；`label-document-preview` / `menu-icon` / json-tree 的 `grey1` 也不动，图标不属于本次反馈。
- 浅色档走同一条 `mutedInk()`：向 `fg`（`#5C6A72`）混 30% 得到更深的墨，而不是 `lift()` 的「向 `bg0` 提亮」——后者在浅色档只会更淡，方向相反。

### 38.4 落点值（两档共用 `grey0` / `grey1`，只有 caption 随 `bg0` 微差）

| token | dark-hard | dark-medium | dark-soft | 旧值（dark） |
|---|---|---|---|---|
| `label-secondary` | `#9CA293` | `#9CA293` | `#9CA293` | `#859289` |
| `label-tertiary` | `#959887` | `#959887` | `#959887` | `#7A8478` |
| `label-caption` | `#86897B` | `#878A7D` | `#888B7E` | `#656F67` / `#677069` / `#68726B` |

| token | light-hard | light-medium | light-soft | 旧值（light） |
|---|---|---|---|---|
| `label-secondary` | `#838F88` | `#838F88` | `#838F88` | `#939F91` |
| `label-tertiary` | `#909B92` | `#909B92` | `#909B92` | `#A6B0A0` |
| `label-caption` | `#9FA8A0` | `#9FA89E` | `#9DA69B` | `#BCC3B4` |

对 `bg-base` 画布 —— dark：tertiary 4.67 / 4.23 / 3.81，caption 3.85 / 3.54 / 3.23；
light：tertiary 2.78 / 2.67 / 2.40，caption 2.36 / 2.27 / 2.10（旧值 2.17 / 2.08 / 1.88、1.75 / 1.69 / 1.58）。

### 38.5 影响面

- `label-tertiary` 是 DSH 全部次级文字的默认墨色：会话 / 工作区行的静止态、时间、meta、行内图标按钮；工具调用行摘要；聊天里的引用摘要、上下文压缩提示、重试行、错误码、文件元信息；队列停靠栏；问答复卡；设置页描述；代码块行号。全部同一方向：可读性上升、层级不变。
- `src/color-mode.js` 的 `faint`（删除线 / 已完成任务）直接取 `label-tertiary`，随之变亮：dark 2.50 → 3.30，light 2.17 → 2.78 —— 仍是各档最弱的一档，弱化语义保留。
- 选中会话行的绿底不受影响：`src/active-session.js` 把该行子元素显式重绘成画布墨，不读 token 值。
- `src/work-steps.js` 的六个档位是独立取值；`tests/work-steps.test.mjs` 的「比 `label-tertiary` 更好读」断言仍成立（基线从 2.50 升到 3.30，档位值远在其上）。
- 插件自己的组件（`dev-panel` / `settings-page` / 问答回复卡的问题墨）取 `label-secondary` / `label-tertiary`，同样变亮一档。

### 38.6 门禁与验证

- `docs/reference/contrast.md` 重新生成：`label-secondary` / `label-tertiary` 报告行与 §2f 的 `faint` 一行随新值更新；`REPORT_PAIRS` 只报告、不设文本门槛，硬门槛无变化，全部仍 `pass`。
- `tests/color-mode.test.mjs` 的六档角色快照改 `faint`（dark `#7A8478` → `#959887`，light `#A6B0A0` → `#909B92`）；`tests/tokens.test.mjs` 的 label 断言改为按 `mix(grey, fg, 0.3)` 推导，两档都钉住。
- 实测（运行中的桌面端，深色档）：body 上 `--dsw-alias-label-tertiary` / `-secondary` / `-caption` 读到 `#959887` / `#9CA293` / `#888B7E`；浅色档由同一个 `mutedInk()` 产出，`tokensFor` 计算为 `#909B92` / `#838F88` / `#9FA8A0`，并用 light·hard 的 1:1 面板页在 Chromium 里渲染核对（改前 / 改后同屏对照）。
- `node --test` 376 项通过，`palette --check` / `build --check` / `check-contrast --check` 三者一致。

## 39. 2026-11-15 问答回复卡：问题块换成每档自己的「纸条」

> 2026-11-15：本节的「纸条」已被 §46 撤回 —— 用户判「不好看」，改回单块表面 + 浅一档的问题墨；
> `CHAT_BUBBLE_QUESTION_INK` / `chatBubbleQuestionPaper()` / `CHAT_BUBBLE_QUESTION_SELECTOR` 均已删除。

> 触发：§36 的分色被用户判定「效果不太好」，并附了一张自己涂的 mock —— 绿气泡里放三块奶油纸条（`#E5E6C5`，即 light·soft 的 `bg_green`）、
> 纸上深墨、纸条之间留回答。原话：「还是按这种方案帮我修改出一个demo吧，不要青绿色了」。
> 中间还试过一版青绿条 `#569D79`（内嵌 / 通栏、单条 / 三条各出了 demo），用户否决。

### 39.1 为什么放弃前两版

| 方案 | 纸条对气泡底 | 问题字 | 结论 |
|---|---|---|---|
| A `rgba(0,0,0,.1)` 压深（§36，已上线） | 1.23 | light·soft 2.46 / dark·hard 5.59 | 用户：分得不够；深色档反而把墨色压下去 |
| B 青绿 `#569D79` | 1.35 / 1.62 | 2.70 / 3.48 | 用户：不要青绿色 |
| C 青绿加深 `#4A8168` + 奶油字 | 1.89 / 2.27 | 3.78 | 数字更好，但仍是「青绿」 |
| D 该档自己的 `bg_green` 纸条（**采用**） | light 1.88–2.16 / dark 3.77–4.78 | light 9.17–10.52 / dark 6.30–7.98 | 用户 mock 的同一个色；纸色永远来自调色板 |

- 用户的 mock 里那块 `#E5E6C5` 正是 light·soft 的 `bg_green`，所以「纸条」不是新颜色，而是 diff 新增行已经在用的那一档；
  每档各自取自己的纸色（light `#F3F5D9` / `#F0F1D2` / `#E5E6C5`，dark `#3C4841` / `#425047` / `#48584E`），不写死跨档常量。
- 墨色取该 scheme 的深端：浅色深松墨 `#2F3B33`（气泡选区已经在用的同一个值），深色奶油 `#F3EAD3`。
  没有取 `label-secondary`：它在纸条上只有 light 4.38 / dark 4.47，正好卡在 4.5 之下。

### 39.2 几何：沿用内嵌，不改 DSH 的节奏

- 纸条仍是 `border-radius: var(--dsw-radius-md, 12px)`、`margin: 0 -10px 6px`、`padding: 5px 10px`：
  负边距吃掉气泡 16px 内边距中的 10px，问题文字与下方回答左边缘都落在距气泡 16px 处。
- 多轮问答（一次 `ask_user_question` 多个问题 → 同一个气泡里 `dl > div×N`）实测：每条 `dt` 各带一张纸条，
  纸条与自己的 `dd` 相距 4px（两 4px margin 折叠），上一条回答到下一条纸条是 DSH 自己的 12px（`BfLV8a_details>div+div`），
  分组关系正确；最后一条回答距气泡底 10px，纸条不会压到 20px 底角。
- 通栏版（纸条贴到气泡两侧、首条 20px 顶角、后续方角）也做了 demo：单条像卡片标题、三条像分节，但用户 mock 是内嵌，先按内嵌落地；
  要换只需把 `margin` 改成 `0 -16px 4px`、首条加 `border-radius: var(--dsw-radius-xl) var(--dsw-radius-xl) 0 0` 与 `margin-top: -10px`。

### 39.3 落点与验证

- 代码：`src/chat-bubble.js` —— 删除 `CHAT_BUBBLE_QUESTION_BAND`，新增 `CHAT_BUBBLE_QUESTION_INK`
  （`{ light: '#2F3B33', dark: '#F3EAD3' }`）与 `chatBubbleQuestionPaper(scheme, strength)`（取 `ramp.bgGreen`）；
  纸条规则从「与变体无关的一条」变成「每档一条」，`chatBubbleStyles()` 每档输出 纸条 + 气泡 + 选区 三条。
- 测试：`tests/chat-bubble.test.mjs` —— 规则总数 13 → 18（6 档 × 3）；纸条色等于该档 `bg_green`、墨色按 scheme；
  6 档纸条 / 气泡底 ≥ 1.85、问题字 ≥ 4.5 且必须优于裸绿底。
- 门槛：`scripts/check-contrast.mjs` 新增 G23（纸条 ≥ 1.8、问题字 ≥ 4.5），`docs/reference/contrast.md` 重新生成出 §2m。
- 验证：真实 DOM（`dl > div×3`、`--dsw-radius-xl: 20px`）读计算样式 —— 纸条 `rgb(229,230,197)` / 12px / 距气泡 6px，
  问题字 `rgb(47,59,51)`，回答字 `rgb(243,234,211)`，三段左边缘同为 16px；`build --check` 与 `check-contrast` 均通过。

## 40. 2026-11-15 深色档的问题纸条：先试奶油，最后定在「提亮橄榄」

> 2026-11-15：本轮定下的 `#5D6E56` 纸条随 §46 一起撤掉（卡片回到单块表面，问题只退墨色）。

### 40.1 为什么改

- 用户当天回看深色档：「深色模式下的深绿色看着颜色太深了」。深色档的卡片底是亮绿 `#A7C080`（`statusline1`），
  本档 `bg_green` 却是比 `bg1` 只高一步的橄榄（`#3C4841` / `#425047` / `#48584E`，L* 28–36），压在亮绿卡上像在卡上打了个洞。
- 第一轮六个候选（同一张真实样式表，只覆盖纸条两行声明）：

  | 候选 | 纸条 / 气泡底 | 问题字 / 纸条 | 结论 |
  |---|---|---|---|
  | A 深色 `bg_green` `#48584E` + 奶油字 | 3.77 | 6.30 | 用户：太深 |
  | B 提亮橄榄 `#5D6E56` + 奶油字 | 2.74 | 4.57 | 奶油字的亮度天花板：再亮一档问题字就掉到 4.5 以下 |
  | C 用户 mock 的奶油 `#E5E6C5` + 深松墨 | 1.57 | 9.17 | 深色卡片比浅色卡更亮，同一块奶油反而比浅色档更糊，低于 1.8 门槛 |
  | D 浅色画布奶油 `#FDF6E3` + 深松墨 | 1.86 | 10.85 | 过门槛，但深色页面上出现一整块浅色 |
  | E 卡片本身压深到 `#93B259` + C 的纸条 | 1.88 | 9.17 | 最接近 mock，但要改卡片底色，与同屏普通用户气泡不一致 |

- 先落了 D，用户否掉：「深色模式下最好不要用大块范围的浅色」—— 深色页面里卡片本来已经是最亮的面，纸条再亮就成主角。
- 第二轮只做深色块，九个方案：四个换色相（暖褐 `bg_yellow`、蓝灰 `bg_blue`、深紫 `bg_purple`、炭灰 `bg2`），
  三个换结构（挖空到页面色 + 1px 内描边、通栏深色带、深底 + 3px 强调绿左竖条），外加 A / B 两档绿色。
  深色档这边能调的只有色相与结构 —— 明度被两端夹死：奶油字要求块足够暗（4.5），块相对卡片又要 ≥ 1.8，
  比 `bg_green` 亮一档的 `#63755B` 只有 4.15，所以「深色块」这条线的上限就是 B。
- 用户从九个里选了 B（提亮橄榄 `#5D6E56` + 奶油字）：绿色系留在卡片同一族里，块比 `bg_green` 亮一档，不再像洞；
  4.57 是这套纸能过的 AA 下限，也正好是「深色块」这一侧能到的最高亮度。

### 40.2 落点

- `CHAT_BUBBLE_QUESTION_INK` 保持 per-scheme 记录：浅色深松墨 `#2F3B33`（9.17–10.52）、深色奶油 `#F3EAD3`（4.57）。
- 新增 `CHAT_BUBBLE_QUESTION_PAPER_DARK = '#5D6E56'`：把本档橄榄向强调绿提一档的取色，写死为审阅过的十六进制
  （不在运行时混色，避免调色板调整把纸色悄悄推过门槛）。浅色仍取本档 `bg_green`；几何、圆角、间距一行未动。

### 40.3 验证

- 真实 DOM（深色 soft）读计算样式：纸条 `rgb(93,110,86)`、墨 `rgb(243,234,211)`、`12px` 圆角、距气泡 6px；
  纸条到自己那条回答 6px、对上一条回答 12px、问题与回答文字左边缘同在 16px；三条问答那张卡不压底角。
- 浅色档回归不变（纸条 `rgb(229,230,197)`、墨 `rgb(47,59,51)`）。
- `tests/chat-bubble.test.mjs` 钉住 `#5D6E56` 与墨色记录；纸条下限回到 1.85（浅色 1.88 仍是最紧的一对），
  并且「纸比绿底好读」这条只在浅色档断言 —— 深色块的墨色天然比卡片上的画布色暗，那不是它的目标。
- 376 个测试、G23（深色 2.74 / 4.57）、`build --check` 全过；`docs/reference/contrast.md` §2m 重新生成。

## 41. 2026-11-15 问题面板的多选按钮改主题绿（question-choices）

### 41.1 为什么改

- 用户截图圈出 `ask_user_question` 卡片里的多选方框：「对话中提问的时候，多选按钮的样式可以调整一下吗？按主题的绿色调整」。
- 这些方框是 DSH 自己画的：`QuestionComposer` 的 `.checkbox::before` 是 14×14、圆角 4、`0.5px solid var(--dsw-alias-border-l4)`；
  选中态 `.checkboxChecked::before` 用 `label-primary` 实底 + `label-primary-foreground` 勾 —— 浅色档是「深炭方框 + 奶油勾」，
  深色档反过来。它读得懂「已选」，但和这个主题的其它选中面（会话行、下拉选中项、发送键、聊天气泡）不是一套颜色。

### 41.2 方案

- 直接沿用主题里唯一的那套强调配对：`statusline1` 实底 + 方案画布 `bg0` 勾色（浅色 `#93B259`、深色 `#A7C080`），
  与 `src/ui-accents.js`（G19）、`src/plugin-update.js`（G20）、`src/chat-bubble.js` 完全同值，不新增颜色。
- 对比度：深色档 5.62–6.88:1（AA）；浅色档 2.00–2.32:1 —— `statusline1` 上奶油墨的调色板上限（contrast.md §2i 已记录的取舍），
  与选中行 / 气泡 / 发送键同一档。方框本身对卡片底 1.98–2.29（浅色）/ 4.86–6.01（深色）。
- 未选中的方框保留 DSH 的中性描边：五个框全描绿会把选项列表变成一片绿框，而这次要调的是「按钮」的选中态；
  行 hover 时（`:hover` 落在 `[data-option-row]`）把描边提到强调绿，预览它即将变成的颜色，已选中的框边框本来就是绿色、不受影响。

### 41.3 落点与验证

- 代码：新增 `src/question-choices.js`（`questionChoiceRoles()` / `questionChoiceStyles()`，每档 3 条规则：勾色、实底、hover 描边），
  `src/client-entry.js` 以 1q 挂成常驻样式表 `dsh-everforest/question-choices`；`scripts/build.mjs` 的 `SOURCES` 加入该模块。
- 锚点全部是 DSH 契约，不碰构建哈希：`[data-question-key]`（卡片）、`[data-option-row]`（选项行）、
  `[class*="_checkbox"]` / `[class*="_checkboxChecked"]`（本地类名后缀，实测编译后为 `wnLwla_checkbox`）。
- 测试：`tests/question-choices.test.mjs` 钉住六档配色、勾色 ≥4.5（深）/≥1.95（浅）、方框对卡片 ≥1.9、规则数与锚点；
  `tests/integration.test.mjs` 把常驻样式表数量 16→17、并断言标签内容与挂载 label。
- 验证：用安装包里的**真实编译 CSS**（`wnLwla_*` 全量样式表）＋真实 token ＋已构建样式表，在 Chromium 里按
  `html[data-everforest-*]` / `body[data-ds-dark-theme]` 真实作用域渲染，浅色 medium / 深色 soft 各出「改前 / 改后」对照：
  选中框分别变成 `#93B259` + 奶油勾与 `#A7C080` + 画布勾，勾形、方框几何与行 hover 均未被改动。384 个测试全过，`build --check` 通过。

## 42. 2026-11-15 运行中会话标题：文字绿 + 光影扫光（running-title）

> 触发：用户贴出侧栏截图，「给正在进行中的对话的左侧工作区里面的对话标题增加一下样式，文字颜色改为主题绿，
> 并且带有光影动画，先出几个demo我看看效果」。看完 A–F 六档对比后：「就用方案B吧，但是浅色模式的需要调整一下，
> 白光会让文字看不清楚」。

### 42.1 表面与命中条件

- 侧栏会话行（`ui-workspace` `Rows.tsx` 的 `SessionRow`）在「运行中」时，行首状态槽渲染的是
  `StateDot(state="ongoing")`——安装包里的真实标记是 `<svg data-state="ongoing">` 的灰色转圈；标题是行的第二个直接子
  `<span class="_title">`（265×32 的行内 14px / 20px）。DSH 给它的颜色是 `label-primary`。
- 命中条件：`[role="treeitem"][data-row-key^="session:"]:has([data-state="ongoing"]):not([aria-selected="true"]) > span[class*="title"]`。
  四个锚点全是契约——`role` / `data-row-key` 前缀 / `aria-selected` / `data-state`，以及 CSS-module 的本地名 `title`
  （哈希前缀不参与），与 `src/color-mode.js` 判「待确认 / 已完成」行用的是同一套 `:has()` 写法。
- 为什么排除选中行：当前打开的会话行是 `statusline1` 实色底 + 画布墨（§15 / §23），绿字压绿底等于看不见。
  为什么不会误伤别的行：待审批 / 待回答的行首是 `warning` 点、已完成是 `done` 点，都不含 `ongoing`。
- 与 §27 不冲突：§27 撤的是**对话区头部**的当前会话 crumb（`crumbCurrent`）绿色；这里是**侧栏行标题**，两者不是同一个表面。

### 42.2 方案：光带永远背离画布

- 六档 demo（`.tmp/running-title/`，真实行 + 真实 token）：A 常亮绿 / B 单道扫光 2.4s / C 宽光呼吸 4.8s /
  D 明暗呼吸 3.2s / E 双道流光 3.6s / F 反方向对照。用户选 B。
- 写法：标题取与工作区目录名同一个文字绿 `green`（§22 / §25.6 的既有角色），叠一条 260% 宽的绿色渐变
  （绿 0 / 36% → 光带 44–54% → 绿 62% / 100%），`background-clip: text` 把渐变裁进字形，`background-position`
  从 100% 走到 0%，在一轮 2.4s 里用 45%（≈1.08s）扫过，其余 55% 停在盒外。只动背景与颜色，不动字号、行高、截断。
- **本轮重点是方向**：第一版浅色档把绿提亮到近白（`#CCD384` / `#DBDEA3`，峰值 1.29–1.46:1），白光直接把字打掉，
  用户退回（「白光会让文字看不清楚」）。定稿改成「光带永远朝背离侧栏画布的方向走」：
  浅色档把绿压深 28%（`#8DA101` → `#667401`，2.35–2.68 → **4.17–4.76:1**），
  深色档把绿提亮 50%（`#A7C080` → `#D3E0C0`，5.00–6.17 → **7.24–8.94:1**）。
  两种方向都让局部比静止时更清楚；hover 叠加底上光带也不低于静止（3.79–4.40 / 5.81–7.21），所以悬停时同样掉不了档。
- 否决：① `text-shadow` 辉光——标题是 20px 高、`overflow: hidden` 的裁切盒，阴影上下会被切掉一截；
  ② 浅色档继续用白光（用户已否）；③ 选中行也上色（绿底绿字）；④ 借机加粗 / 改字号（超出本次范围，且会动截断）。

### 42.3 落点

- `src/running-title.js`：`RUNNING_SESSION_ROW` / `RUNNING_SESSION_TITLE`、`runningTitleRoles()`（六档 `{ rest, band }`）、
  `runningTitleStyles()`——每档 3 条规则（常亮绿兜底 / `@supports ((-webkit-background-clip: text) or (background-clip: text))`
  内的扫光 / `prefers-reduced-motion: reduce` 退回常亮绿）＋ 1 段共享 `@keyframes everforest-running-title`（6×3+1）。
  `color: transparent` 只写在 `@supports` 里，宿主不支持文字裁切时标题仍是普通绿字。
- `src/client-entry.js` 以 1p 挂成常驻样式表 `dsh-everforest/running-title`（与色彩模式无关：这是导航状态，不是正文配色）；
  `scripts/build.mjs` 的 `SOURCES` 把它排进 `workspace-labels.js` 之后。
- 测试：`tests/running-title.test.mjs` 9 项——六档配色钉死、`rest`＝palette `green`、band 的混合比例、方向不变量
  （浅色更暗 / 深色更亮）、四道对比度下限（2.3 / 4.1 / 4.5 / 7.0）与「光带不低于静止」、每档 3 条 + keyframes、
  2.4s / 45% / 260% 的节奏、锚点与「不设任何布局属性 / 无 `text-shadow` / 无 `!important`」、常驻且不被色彩模式门控。
  `tests/integration.test.mjs` 把常驻样式表数量 +1（15 → 16，同一晚 question-choices 并入后为 17 张）并断言标签内容与命中片段。
- `scripts/check-contrast.mjs` 新增硬门槛 **G24**（含方向不变量），`docs/reference/contrast.md` 重生成出 §2n 表。

### 42.4 验证与边界

- `node --test` **384/384**；`palette / build / contrast` 三项 check 全绿，`client.js` 已重建（9399 行）。
- 浏览器实测：安装包真实行 CSS + 真实 token + 已构建样式表，在共享调试 Chromium 里按
  `html[data-everforest-light|dark="soft"]` / `body[data-ds-dark-theme]` 真实作用域渲染（浅色 soft / 深色 soft 即本机配置）：
  选择器 `matches()` 命中；定格到峰值时 `background-position: 50%`、渐变色正好是 `#667401`（浅）/ `#D3E0C0`（深）；
  行仍是 265×32、标题 194–195×20、`line-height: 20px`、省略号与 `overflow: hidden` 均未变。
  把 `prefers-reduced-motion` 块临时改成 `@media all` 后读数为 `#8DA101`、`background-image: none`、`animation: none`，
  说明减弱动画的兜底真的生效，不是「规则写了但没命中」。
- 边界：`:has()` 不支持的宿主整条选择器失效，标题退回 DSH 原生 `label-primary`（无副作用）；浅色档峰值 4.17:1 仍低于 AA
  的 4.5（light·soft 最紧），这与目录名的既有取舍同源（§2h），按本仓习惯记录在 §2n 而不是再调色；
  动画只影响那条扫光带，选中行 / 待确认行 / 已完成行完全不受影响。



## 43. 2026-11-15 markdown 装饰色改主题绿：列表符号 / 编号、分隔线、引用条、勾选框

### 43.1 为什么改

- 用户截图圈出对话里三处：无序列表的圆点、有序列表的编号、任务清单的方块，并说「对话中的 markdown 格式内容的颜色，
  分隔线，勾选框，还有 list 前面的符号或者数字，都改为使用主题的绿色」。
- 当时这套装饰取的是 `fg.aqua`：深色档 `#83C092`、浅色档 `#37a47c` —— 在 Everforest 里 aqua 是「蓝绿」角色，
  12px 的圆点 / 编号落在深色画布上肉眼读作青色；复选框更是分档（浅色 aqua、深色蓝 `#7FBBB3`），
  和主题里那套黄绿（发送键 / 选中行 / 目录名 / 运行中标题的 `#A7C080`）不是同一个绿。

### 43.2 方案

- 整套装饰角色（`marker` / `quote` / `hr` / `check`）改取 palette 的 `green`，并复用 h4 的守卫
  `guardTo(fg.green, [bg], 3:1, label-primary)`：深色三档正好是 `#A7C080`（＝品牌绿，与发送键 / 选中行同值，5.62–6.88:1）；
  浅色三档 `#889b0d` / `#849715` / `#7d8f25`（与 h4 同值，3.01–3.03:1）。装饰的 3:1 门槛（G10）不变。
- `check`（复选框）与 marker 同一支绿，但按「文字能落到的表面」守卫（画布 / 表头带 / 斑马纹 / 行 hover / 引用底），
  浅色档因此比 marker 再深一档（`#7e9024` / `#7b8d2a` / `#7a8c2c`），深色档两者同值。勾仍是画布色，14px 方块几何未动。
- 引用底色 `quoteBg` 从 aqua 淡染（8%）换成绿色淡染：引用条变绿而底色留青，会把这个面板拆成两种色系。
  表格列宽提示线（`headerAqua`）、内部链接（aqua）、行内 code（蓝）、加粗 / 斜体（紫）不动 —— 它们不是这次点名的装饰。

### 43.3 落点与验证

- 代码：`src/color-mode.js`——`marker` / `check` 的取色、`quoteBg` 的 tint 色相、角色 JSDoc 与文件头映射说明。
  元素规则（`li::marker` / `hr` / `blockquote` / checkbox 四条）一条没改，改的只是喂给它们的变量。
- 测试：`tests/color-mode.test.mjs` 钉死六档 `marker` / `check` / `quoteBg`；新增不变量「`marker` === `h4`
  且 `g > b + 20`」「`check` 两档同族绿」；装饰 3:1 断言沿用。
- 报告：`scripts/check-contrast.mjs` §2f 的映射说明同步，`docs/reference/contrast.md` 重生成。
- 浏览器实测：安装包里真实的 `_markdown_13jw0_5` 全量 CSS ＋ 真实 token（写在 `<body style>` 上，与 `overrideTokens`
  的运行期落点一致）＋ 已构建样式表，按 `html[data-everforest-*]` / `body[data-ds-dark-theme]` 真实作用域渲染：
  深色 soft 档 `li::marker` 的 `::marker` 计算色为 `rgb(167,192,128)`（圆点 / 嵌套 circle / square / 有序编号全部命中，
  `hr` 背景、引用条、已选框实底同值）；浅色 hard 档为 `rgb(136,155,13)`，勾选框 `rgb(126,144,36)`、勾为画布色 `#FFFBEF`；
  引用底色 `#3C4748` / `#F6F4DC` 随档变化。
- 边界：浅色档没有直接用 `statusline1`（`#93B259`，2.13:1）—— 装饰的 3:1 门槛是既有契约，守卫后的 `fg.green`
  才是 h4 已经带的那支绿；宿主不支持 `:has()` 时只有「去掉任务项多余圆点」「已完成项淡化」两条失效（任务项会同时显示
  圆点和方框），方框自身的绿色不受影响（重绘规则本身不带 `:has()`）。

## 44. 2026-11-15 复核：reduced-motion 失效与一轮文档对齐

> 触发：整轮视觉调整后做整体复核（「最近调整了各处的配色和样式…帮我整体评估一下」），
> 用 Chromium + CDP 强制 `prefers-reduced-motion: reduce` 逐张样式表读计算样式，并逐处比对代码与文档。

### 44.1 轮次导航的 reduced-motion 块从来没生效

- §33 的降级块写成了**无作用域**的 `[data-conversation-scroll] nav button[data-index]::before`（2 class + 3 元素），
  而它要压过的档规则是 `html[…] body[…] [data-conversation-scroll] nav button[data-index]::before`（4 class + 4 元素）。
- 实测（CDP `Emulation.setEmulatedMedia` + `getComputedStyle(::before)`）：reduce 下 `animationName` 仍是
  `everforest-turn-breathe`、`transitionDuration` 仍是 `0.24s, 0.24s` —— 呼吸与过渡都还在跑，等于对
  减弱动效的用户完全失效；DSH 自己的降级块（`.SNx2jG_mark:before`，1 class）本来就压不过这层。
- `tests/turn-rail.test.mjs` 当时只断言「末尾有这段文本、含这两条声明」，不校验选择器权重，所以测试仍然是绿的。
- 修法：降级块改为**每档一条**并重复该档完整作用域（与 `src/running-title.js` 的 `@media` 写法一致），
  放在 keyframes 之后；测试改为「六档各有一条带作用域的降级块，且不存在任何无作用域的 reduce 块」。
- 复核：同一 harness 再跑，reduce 下 `transition: none/0s`、`animation: none`；不模拟 reduce 时
  仍然是 `240ms` 过渡 + `1.7s` 呼吸，正常路径未受影响。

### 44.2 问题面板多选按钮：去掉多余的颜色模式门控

- `src/question-choices.js` 的作用域带了 `html[data-everforest-color-mode="on"]`，是 16 张常驻样式表里唯一这样做的一张
  （该属性当前恒为 `on`，所以没有观感差异，但语义上它是交互 chrome，不是 markdown 内容；它的测试也称「un-gated」却断言了这个门控）。
- 改为与 `turn-rail` / `running-title` 一致的「强度属性 + `body[data-ds-dark-theme]`」，测试断言反向
  （`!css.includes('data-everforest-color-mode')`）。

### 44.3 文档对齐（代码已改、说明滞后的六处）

| 位置 | 原文 | 改为 |
|---|---|---|
| `design.md` §2 / §6.1 | 十四张常驻 / 共 15 张 | **十六张 / 共 17 张**，补 `running-title`（§42）与 `question-choices`（§41） |
| `design.md` §4 摘录 | `label-secondary: r => r.grey1`、`label-tertiary: r => r.grey0` | 两条都走 `mutedInk(...)`（§38） |
| `design.md` §38.3 | `MUTED_DARK_LIFT`、light 原样返回 | `MUTED_INK_LIFT`，两档都混 30% |
| `src/color-mode.js` 文件头 | 引用块淡底 aqua tint | 绿色淡染（§43） |
| `reference/palette.md` §6 | 引用块淡底 = aqua 8%；「7 个强调色全部在内容层有角色」 | 引用块 8% 绿色；aqua 已退出内容层（只余 json-tree 的 token 角色） |
| `assessment.md` 角色表 | 引用块 aqua 左边框 + aqua 淡底 | `fg.green` 左边框 + green 8% 淡底 |

另外 `reference/contrast.md` §6.8 的气泡偏差记录补了 2026-11-15 的三条锚点与问题纸条（§39–§40），
`design.md` 开头的状态行补齐这一整轮（§33–§43）。

### 44.4 验证

- `node --test` **385/385**；`palette --check` / `build --check` / `check-contrast --check` 三者一致
  （`contrast.md` 因 §6.8 补充而重生成）。
- 真机（Desktop，暗色 soft）：17 张样式表齐全；全页 409 个可见文本节点的最低对比度 **2.86:1**（12px 键帽，DSH 原生语义），
  其余次级文字 3.30–3.81，无不可读文本；`label-secondary` / `-tertiary` / `-caption` 分别为 `#9CA293` / `#959887` / `#888B7E`。
- 未改动的取舍（记录在案，等用户决定）：light·soft 三处低于 4.5:1 的行底、运行中标题静止绿 2.35–2.68:1。
  两处取舍（浅色强调层的奶油墨、未选中任务框的绿描边）在同轮 demo 后曾改过一版，当日即按要求撤回，见 §45。

## 45. 2026-11-15 撤回：强调层墨色与任务框描边退回原值

> 触发：§44 复核把两处取舍摆成并排 demo（浅色强调层的奶油墨 vs 深松墨；任务清单未勾选框的绿描边 vs 中性描边）。
> 用户先拍板「全换深墨 #2F3B33」＋「改为中心描边」，又追加「深色模式下，选中的多选框，中间的勾勾 icon 用浅色」；
> 三处落地后当日被判「效果都不太好」，要求全部还原。所以本节不是取值定稿，而是**撤回记录**：
> 这三处已经被试过、被否过一次，除非下面「前提」那条变了，不要再次提议。

### 45.1 试过又退回的三处

| 位置 | 曾改为 | 已退回 |
|---|---|---|
| 浅色强调层墨（选中会话行 / 气泡 / 下拉选中项 / 多选框 / 更新弹窗徽标） | 深松墨 `#2F3B33`（对 `#93B259` 三档同为 4.88:1） | 画布奶油 `bg0`：`#FFFBEF` / `#FDF6E3` / `#F3EAD3`（2.32 / 2.22 / 2.00:1） |
| 未勾选的任务框 | DSH 中性 `border-l4` 细描边 + 透明底 | 同一支 `check` 绿的 68% 描边 + 10% 淡底 |
| 勾（任务清单 + 问题面板多选框） | 浅色 `#2F3B33`（3.13–3.29 / 4.88:1）、深色 `#FFFBEF`（1.93:1） | 两档都取 token 的 `--dsw-alias-bg-base`（深色 6.88 / 6.23 / 5.62:1） |

深色档那支浅勾当时量过四个候选：方案亮墨 `fg` `#D3C6AA` 1.18:1、淡绿 `#D3E0C0` 1.45:1、
奶油 `#F3EAD3` 1.67:1、主题最白的 `#FFFBEF` 1.93:1 —— 深色档的绿实底本身就是该 scheme 最亮的面，
任何浅色勾都必然掉到 2:1 上下。这个数字关系不因撤回而改变，留在这里是为了下次讨论时不用重测。

### 45.2 撤回后的落点

- `src/color-mode.js`：删除 `ACCENT_INK_LIGHT` / `CHECK_TICK_DARK` 与 `checkTick` 角色（角色数回到 **25**），
  未勾选框回到 `color-mix()` 的 68% 描边 / 10% 淡底，勾色改读 token `--dsw-alias-bg-base`。
- 五个消费者（`active-session` / `chat-bubble` / `ui-accents` / `question-choices` / `plugin-update`）的墨色统一回到
  `palette.ramp.bg0`；`CHAT_BUBBLE_LIGHT_INK` 恢复成按强度分档的对象（三档各自的 `bg0`）。
- 门禁：G25 与 `contrast.md` §2o 一并删除；G17 / G19 / G20 的浅色下限从 4.5 回到 **1.95**（深色仍 4.5）。
  测试里的钉值 / 下限同步回到 §44 口径，`node --test` **385/385**，三项 check 全绿。
- 未撤回的部分：§43 的绿色装饰族（marker / quote / hr / check）、§44.2 的问题面板门控修正；§39 / §40 的问题纸条于次日被 §46 撤回。
- 前提：浅色强调层 2.00–2.32:1 是这套调色板的已知上限 —— 浅色调色板里没有比 `bg0` 更浅、又不落在 `statusline1`
  同一明度带的中性墨。要再动它，先解决这个前提（换墨的色相 / 换实底），而不是重复一次深松墨。

## 46. 2026-11-15 问答回复卡去掉纸条：单块表面 + 浅一档的问题墨

> 触发：用户贴 light·hard 与深色档的卡片裁图（图1 是当时的线上样式，另两张是默认主题的同一段对话作参考）：
> 「这个问答过后的聊天气泡显示需要调整一下，显示样式如图1，感觉不好看，不想要两个不同颜色的块来做显示，
> 参考默认主题，帮我调整一下，问题用浅一点的文字稍微弱化显示就行了。」

### 46.1 被否的不是配色，是「用底色分色」这个结构

- 纸条是 §36 → §39 → §40 三轮的产物，方向一直是「问题与回答分成两个颜色」。线上效果是绿卡里嵌着两块奶油纸
  （light·hard 实测纸 `#F3F5D9` 占 48% 像素、绿底 `#93B259` 占 34%），用户判定整体「不好看」。
- 默认主题里同一张卡片只有**一块**底色，层次全在墨色上：DSH 的 `QuestionReplyView.module.css` 写的是
  `.question { color: var(--dsw-alias-label-secondary) }`（`dt`）、`.answer { margin: 4px 0 0 }`（`dd` 继承气泡墨色），
  没有第二个 surface。本节的方案就是把结构还给 DSH：一块强调色卡片，`dt` 退一档、`dd` 是气泡墨。
- 记在案的否决：这块卡片以后不要再引入第二块底色（纸条 / 深色带 / 青绿条都已试过并被否），要分层次就只动墨色。

### 46.2 取值：问题墨 = 气泡墨向气泡底移动 6 L*

- `chatBubbleQuestionInk(scheme, strength)` 在「气泡墨 → 气泡底」的混合线上按 1% 步进走，取第一格亮度差 ≥ 6 L* 的颜色。
  方向永远是「更软」：浅色档的墨比底亮，于是问题墨变深；深色档的墨比底暗，于是问题墨变亮。
- **为什么按 L* 而不按对比度**：浅色三档的奶油墨压在 `statusline1` 上本来只有 2.00–2.32:1，按比例压一档（例如 90%）
  在 light·soft 会掉到 1.6 上下，观感像被禁用；按亮度差取，深色档同样是 6.0–6.4 L* 的一步，却仍稳稳在 AA 之上。

| 变体 | 问题墨 | 回答墨 | 气泡底 | 问题 / 底 | 回答 / 底 | L* 差 | 混合比例 |
|---|---|---|---:|---:|---:|---:|---:|
| light·hard | `#e9ecd1` | `#FFFBEF` | `#93B259` | 1.99 | 2.32 | 6.1 | 20% |
| light·medium | `#e6e7c5` | `#FDF6E3` | `#93B259` | 1.90 | 2.22 | 6.2 | 22% |
| light·soft | `#dbdcb5` | `#F3EAD3` | `#93B259` | **1.70** | 2.00 | 6.0 | 25% |
| dark·hard | `#343d3b` | `#272E33` | `#A7C080` | 5.59 | 6.88 | 6.4 | 10% |
| dark·medium | `#3a4443` | `#2D353B` | `#A7C080` | 5.03 | 6.23 | 6.3 | 11% |
| dark·soft | `#404b4a` | `#333C43` | `#A7C080` | 4.52 | 5.62 | 6.2 | 11% |

- 对照：DSH 自己的 `label-secondary` 压在强调绿上只有 1.40:1（浅色 `#838f88`）/ 1.31:1（深色 `#9ca293`），所以这一档必须由样式表给；
  但也不能给成回答墨色 —— 那正是 §35 初版的「两行同色」。6 L* 就是这两者之间那一格。
- 否决：4 L*（demo 里两行几乎仍是同一个声音，4.1 L* 的档位要盯着看才分得出）；8 L* 以上（问题开始像禁用态，
  light·soft 会掉到 1.6 以下）；改字号 / 字重 / 加边框（用户只要「浅一点的文字」，
  动字重会牵连 13px header 与行高，加边框又会回到「第二种块」）。
- 不按档位另调：六档都取同一个 6 L*，不因为 light·soft 余量小就少退一档 —— 同一张卡在六档之间的层次感一致，
  而 light·soft 的 1.70:1 与它自己回答墨的 2.00:1 是同一条已记录的上限（§2i / §6.8），不是新一轮让步。

### 46.3 落点与验证

- 代码：`src/chat-bubble.js` —— 删除 `CHAT_BUBBLE_QUESTION_INK` / `CHAT_BUBBLE_QUESTION_PAPER_DARK` /
  `CHAT_BUBBLE_QUESTION_SELECTOR` / `chatBubbleQuestionPaper()` 与每档那条纸条规则，新增
  `CHAT_BUBBLE_QUESTION_INK_STEP = 6` 与 `chatBubbleQuestionInk()`；paint 规则把 `--dsw-alias-label-secondary`
  指向问题墨。每档规则数 **3 → 2**（paint + `::selection`），全表 18 → 12 条。
- 门槛：G23 重写为四道 —— 亮度差 ≥ 4 且 ≤ 8、问题必须比回答淡、浅色 ≥ 1.65:1、深色 ≥ 4.4:1；
  `docs/reference/contrast.md` §2m 重新生成（问题墨 / 回答墨 / L* 差三列）。
- 测试：`tests/chat-bubble.test.mjs` —— 六档取色与实测对比度逐个钉死、亮度差落在 5.5–7、方向朝气泡底、
  取色必须落在「墨 → 底」混合线上且比例 ≤ 30%、问题墨色不进回答墨色、`_question` 选择器与纸条几何不得回归、
  每档 2 条规则、`label-secondary` 每档一条重指向。
- 浏览器实测：安装包真实规则（`._bubble_1sgyj_1` / `.BfLV8a_*`）+ 真实 token + 已构建样式表，在共享调试 Chromium 里
  按 `html[data-everforest-light|dark]` / `body[data-ds-dark-theme]` 真实作用域渲染 light·hard 与 dark·soft：
  问题块 `background: rgba(0,0,0,0)`、`padding: 0`、`margin: 0`、`border-radius: 0`（纸条的几何确实没了）；
  气泡 `rgb(147,178,89)` / `rgb(167,192,128)`、20px 圆角、`10px 16px` 内边距；问题字 `rgb(233,236,209)` / `rgb(64,75,74)`；
  回答字 `rgb(255,251,239)` / `rgb(51,60,67)`；问题与回答左边缘同为 x=152，问题 → 回答 4px、回答 → 下一条问题 12px；
  卡片外的时间与复制键仍是 `label-tertiary`。
- 边界：浅色三档的问题字低于回答一档，**light·soft 1.70:1 是本轮最紧的一对**（回答墨本身 2.00:1 已是这套调色板在
  `statusline1` 上的上限）；深色档全部 ≥ 4.52:1。样式表失效时卡片回到 token 苔纸底 + `label-primary`，
  问题行重新吃 DSH 自己的 `label-secondary`（可读，只是不绿、也不再分两档）。

## 47. 2026-11-18 浅色选区（`bg_visual`）改为同色相三档梯度

### 47.1 背景

浅色三档自 0.4.0 起一律使用 Enchanted 在 **light · hard** 上的可见性修正值 `#DED8DB`（medium / soft 属本项目外推，见 [`reference/palette.md`](reference/palette.md) §3）。问题是这个单值把「选区带对各自纸面」的强度差拉开了：

| 档位 | 纸面 `bg0` | 选区带（原） | 选区带对 `bg0` |
|---|---|---|---|
| light · hard | `#FFFBEF` | `#DED8DB` | 1.36:1 |
| light · medium | `#FDF6E3` | `#DED8DB` | 1.30:1 |
| light · soft | `#F3EAD3` | `#DED8DB` | **1.17:1** |

即越软的纸面越浅、选区带越看不见；而深色三档的选区带对 `bg0` 是 1.22–1.27:1，本来就基本一致。上游官方 light `bg_visual`（`#F0F2D4` / `#EAEDC8` / `#E1E4BD`）也确是三档各一值（相对 `bg0` 的 Lab 明度差 3.4–4.3），只是绝对值太小（1.09–1.12:1）才被 Enchanted 修正。**结论：单值抹平了上游的强度梯度，代价落在 light · soft。**

### 47.2 方案

hard 保留 Enchanted 的 `#DED8DB` 不动；medium / soft 取**同一色相**、把 Lab 明度下压到「对各自 `bg0` 同为 1.36:1」：

| 档位 | 表里官方值 | 生效值 | 对 `bg0` | 对绿气泡（G21） | 选中文字 `#2F3B33` |
|---|---|---|---|---|---|
| light · hard | `#F0F2D4` | `#DED8DB`（上游修正） | 1.36:1 | 1.71:1 | 8.33:1 |
| light · medium | `#EAEDC8` | `#D9D4D6`（本项目派生） | 1.36:1 | 1.64:1 | 7.99:1 |
| light · soft | `#E1E4BD` | `#CFC9CC`（本项目派生） | 1.36:1 | 1.47:1 | 7.18:1 |

- 不变式用**对比度**（不是 Lab 明度差）：对比度既是 `scripts/check-contrast.mjs` 的度量，也是深色三档已经在用的口径；三档落在 1.3576 / 1.3577 / 1.3603。
- **代价**：`G21` 的「选区带 vs 亮绿气泡」下限从 1.6:1 改为 **1.45:1**（浅色；下限即 light · soft 的 1.47:1），深色不变（≥ 4.5:1）。理由：把 soft 的选区带压到更可见，必然更贴近 `statusline1` 绿气泡的亮度；带子本来就靠色相（灰紫 vs 绿）与 7.18:1 的深松墨共同辨识，1.45 仍高于「消失」。
- **否决**：①只改 soft（三档不成梯度，medium 的 1.30 仍偏弱）；②直接用上游三值（1.09–1.12:1，官方值在浅色下就是看不见）；③按上游的相对明度差等比放大（medium 会到 1.40:1、soft 到 1.31:1，三档强弱反而更不齐）。

### 47.3 落点与验证

- 数据：`scripts/palette.mjs` 的 `EFFECTIVE_LIGHT_BG_VISUAL` 改为三档映射 → 重新生成 `src/palette.js`；[`reference/palette.md`](reference/palette.md) §2 / §3 注（新增三档表）与 §5「选中」行同步。
- 测试：`tests/palette.test.mjs` 钉死三值，并新增「三档对各自 `bg0` 对比度一致（容差 0.01）+ 明度递减」的不变式；`tests/selection.test.mjs` 改为逐档校验；`tests/chat-bubble.test.mjs` 的 G21 下限按 scheme 分开并钉住 7.18:1。
- 门槛：`scripts/check-contrast.mjs` 的 G21 改为按 scheme 取下限（light 1.45 / dark 4.5），`docs/reference/contrast.md` §2k 重新生成；`src/selection.js` / `src/chat-bubble.js` / `src/client-entry.js` 的注释同步。
- 验证：`node --test` **386/386** 通过；`npm run check`（palette / build / contrast）全绿；`client.js` 已重建；浏览器实测三档选区带（真实 token 管线渲染）：light · hard 仍是 `rgb(222,216,219)`，medium / soft 依次加深，`::selection` 与文档预览选区（40% alpha）同步变化，`light · hard` 的既有取值未变。

## 48. 2026-11-18 深色档任务清单的勾改为主题白

> 触发：用户贴出深色档（dark · soft）任务清单三行的裁图（两行已勾、一行未勾，标签被裁到只剩 `Ins…` / `Poi…` / `Rui…`）：
> 「帮我把深色模式里面的黑色的勾勾改成白色的」。

### 48.1 裁图读出来的事实

裁图里可量到的颜色把对象钉死在 **markdown 任务清单的复选框**（`src/color-mode.js` 的 `TASK_CHECKBOX`），不是问题面板的多选框：

| 像素 | 色值 | 对应实现 |
|---|---|---|
| 画布 | `#333C43` | dark · soft 的 `bg0` |
| 已勾选框实底 | `#A7C080` | 同档 `check` 角色（= `statusline1`） |
| 未勾选框内部 | `#3F4949` | `check` 的 10% 淡底压在 `#333C43` 上，**任务框独有**的重绘（问题面板的未选框是透明底 + 细描边） |
| 未勾选框描边 | `#85996E` | `check` 的 68% 混色 |
| 已勾选框的勾 | `rgb(52,62,67)` | token `--dsw-alias-bg-base`，即该档画布色 |
| 行文字 | `#959887` | 同档 `label-primary` |

也就是说勾一直取的是「方案画布色」：浅色档是奶油（`#FFFBEF` / `#FDF6E3` / `#F3EAD3`），深色档是画布本身（`#272E33` / `#2D353B` / `#333C43`）。深色档的画布是深板岩，压在绿色实底上自然就是一条「黑勾」。

### 48.2 取值：深色三档勾色改为主题白 `#FFFBEF`

- 新增 `CHECK_TICK_DARK = '#FFFBEF'`（主题最白，即 light · hard 的画布 `bg0`），深色三档统一取它；浅色三档仍取各自的画布奶油，未勾选框的 68% 描边 / 10% 淡底、方框几何、`::after` 的 4×8 边框对全部不动。
- 对比度 **1.93:1**（`#FFFBEF` on `statusline1` `#A7C080`）。这低于图形元素 3:1 的建议值，但已是本调色板在绿实底上的上限：§45 已量过四个浅色候选（`fg` `#D3C6AA` 1.18、淡绿 `#D3E0C0` 1.45、`#F3EAD3` 1.67、`#FFFBEF` 1.93），没有一个能过 2:1。可以接受的理由与浅色档一直以来的那对相同：勾是图形标记而非正文，实底本身已经承担「已勾选」的信号，而浅色档在同一个 2.00–2.32:1 的区间里已运行了很长期。
- 与 §45 的关系：§45 撤回的是那一轮**整包**（浅色强调层换深松墨、未勾选框换中性描边、勾色两档重设），当时用户判「三处效果都不太好」。本次是用户单独点名深色档的勾，只动这一个值，浅色与描边都不动；§45 记录的候选与数值关系继续有效。
- 否决：①`#FFFFFF`（2.00:1，只比主题白高 0.07，却把调色板外的纯白带进来）；②`#D3E0C0` 淡绿（1.45:1，且与实底同色相，勾形会糊掉）；③同时改浅色档（用户只说深色，浅色现在的奶油勾是对照组）；④给勾加描边 / 阴影换对比度（14px 方框里放不下，且会改变方框几何）。

### 48.3 落点与验证

- `src/color-mode.js`：`MARKDOWN_SCOPE` 拆出 `MARKDOWN_CONTAINER`，新增 `DARK_TASK_CHECKBOX`（`html[…color-mode="on"] body[data-ds-dark-theme] [class*="markdown"]… input[type="checkbox"]`）；在 `::after` 勾规则之后追加一条 `border-color` 覆盖规则（特异性 + 顺序都高于基础规则）。规则数 55 → **56**（元素规则 49 → 50，字面规则 22 → 23）。
- 测试：`tests/color-mode.test.mjs` 的字面规则契约加入新规则，并新增「深色勾是主题白」用例：钉 `#FFFBEF`、深色三档 1.93:1、覆盖规则必须排在基础规则之后、浅色仍读 `--dsw-alias-bg-base`；样式表色值计数 150 → 151。
- 文档：`scripts/check-contrast.mjs` 的门槛 10 描述补上深色勾取值，`docs/reference/contrast.md` 重新生成。
- 验证：`node --test` **392/392** 通过；`npm run check`（palette / build / contrast）全绿；`client.js` 已重建；`.tmp/build-md-decor-harness.mjs` 的六档页面（真实 DSH web-frontend CSS + 主题 CSS + 真实 token 层）在共享调试 Chrome 实测：dark 三档勾 `rgb(255,251,239)`，light · soft 仍是 `rgb(243,234,211)`，方框、未选框与行文字颜色均未变。

> 2026-11-19：本节已被 §51 撤回 —— 用户要求深色档的勾「用黑色显示」，勾色回到方案画布 `bg-base`。

## 49. 2026-11-18 运行中会话的转圈图标：中性灰 → 文字绿（running-spinner）

### 49.1 触发与表面

> 触发：用户裁了两行侧栏会话（红框只圈住行首状态槽），「没有选中，正在进行的对话，前面的转圈的 icon，帮我改成主题绿色试试，dark 和 light 都改」。

- 两行的标题已经带文字绿 + 扫光（§42），行首那圈灰是整行最后一块中性色。
- 安装包里的真实标记（0.2.2-rc.3，已核对 `webfront/index.css`）：`<svg data-state="ongoing" class="_spinner_1i3xo_37"><g class="_spinnerMotion_1i3xo_42"><circle class="_spinnerTrack_1i3xo_47"/><circle class="_spinnerArc_1i3xo_48"/></g></svg>`；DSH 只在 `<svg>` 上写一句 `color: var(--dsw-alias-label-tertiary)`，两个 `circle` 用 `stroke: currentColor`，轨道 `opacity: .25`、圆弧是 1.5s 的 `_dsh-state-dot-dash_` 虚线动画。
- 命中条件：`…:has([data-state="ongoing"]):not([aria-selected="true"]) svg[data-state="ongoing"]`，行锚点直接复用 §42 的 `RUNNING_SESSION_ROW`，标题与圆环永远覆盖同一批行。
- 排除选中行：那里是 `statusline1` 实色底，整槽已由 §23.6 改成画布墨（G17），绿环压绿底会重新看不见。语义点（`warning` / `done` / `error`）不含 `ongoing`，天然不命中 —— 截图里那条蓝色「已完成」点仍是 `fg.blue`。

### 49.2 配色：与标题同一支文字绿，只写 `color`

- 环色取 `fg.green`（浅色 `#8DA101`、深色 `#A7C080`），与运行中标题的静止绿、工作区目录名同色（§22 / §25.6 的既有角色分工）。
- 不用更亮的 `statusline1`：那是选中 / 强调**表面**的角色，浅色档 `#93B259` 对奶油侧栏只有 1.94–2.21:1，比文字绿更弱，环又只有 14px。
- 只写 `color`，不写 `stroke` / `stroke-width` / `opacity` / `animation`：圆的 `stroke: currentColor` 会继承，DSH 继续拥有环宽、虚线与动画 —— 本轮不动任何几何。
- 实测（侧栏底）：深色 6.17 / 5.56 / 5.00:1，浅色 2.68 / 2.56 / 2.35:1。被替换的中性灰是深色 4.19 / 3.77 / 3.39、浅色 2.65 / 2.54 / 2.33 —— 浅色档是**同对比度换色**（+0.01~0.03），深色档明显更亮，所以这一轮没有拿可读性换颜色；hover 叠加底上同样成立（G25 逐档比较）。
- 边界：浅色 2.35–2.68 仍是这套调色板的上限（与目录名 §2h、运行中标题 §2n 同一档），记录在 §2o 而不改色。

### 49.3 落点

- `src/running-spinner.js`：`RUNNING_SPINNER`（复用 `RUNNING_SESSION_ROW`）、`runningSpinnerRoles()`（六档 `#RRGGBB`）、`runningSpinnerStyles()`（6 条规则，每条只有一句 `color`）。
- `scripts/build.mjs` 的 `SOURCES` 排在 `running-title.js` 之后（它 import 该模块的行锚点）；`src/client-entry.js` 新增 1q 挂成常驻样式表 `dsh-everforest/running-spinner`（原 1q 多选按钮顺延为 1r），与色彩模式无关：这是导航状态，不是正文配色。
- 测试：`tests/running-spinner.test.mjs` 5 项（六档配色钉死＝palette `green`、环不得弱于被替换的中性灰（静止 / hover 各一次）、每条规则只有 `color` 且不碰 stroke / 几何 / 动画、锚点与排除项、常驻且不被色彩模式门控）；`tests/integration.test.mjs` 把常驻样式表 17 → 18 并断言标签内容与挂载 label。
- 门槛：`scripts/check-contrast.mjs` 新增硬门槛 **G25**（实测下限 2.3 / 4.5 +「不得比中性灰更弱」不变量），`docs/reference/contrast.md` 重生成出 §2o。

### 49.4 验证与边界

- `node --test` 全绿（含本轮 5 项）；`npm run check`（palette / build / contrast）全绿；`client.js` 已重建。
- 浏览器实测（`.tmp/running-spinner/`：真实行标记 + 安装包真实 spinner CSS + 真实 token + 已构建样式表）：未选中运行行的 `svg` 计算色 light·hard `rgb(141,161,1)`、dark·soft `rgb(167,192,128)`，圆弧 `stroke` 同值、`animation` 仍是 `_dsh-state-dot-dash_1i3xo_1 1.5s`、轨道 `opacity: .25` 未变；选中行仍是画布墨（light `rgb(255,251,239)` / dark `rgb(51,60,67)`），未命中本表。
- 真机（Desktop，light·hard）：17 张常驻样式表 + 设置页样式表共 18 张齐全，`dsh-everforest/running-spinner` 已挂载并命中真实侧栏行（计算色 `#8DA101`），运行中行的圆环在截图里已经是绿环，旁边的「已完成」蓝点、选中行的墨色环都没有被波及。
- 边界：`:has()` 不支持的宿主整条选择器失效，圆环退回 DSH 原生灰（无副作用）；本表不写 `!important`，靠 `[role="treeitem"]` + `:has()` + `svg[data-state]` 的特异性压过 `._spinner_…{color: …}`。

## 50. 2026-11-19 气泡内的文件链接：画布蓝 → 加深蓝 + 实线下划线（chat-bubble link ink）

### 50.1 触发与表面

> 触发：用户贴了浅色 / 深色两张气泡裁图（绿底、浅色奶油字），「这个蓝色的文件链接在气泡聊天中显示的很不清晰，看看有没有办法调整一下，出几个 demo 我先看看效果」，选定方案 3 后补充「注意只有气泡里面的需要改，其他的文件链接颜色不动」。

- 截图取色：浅色链接 `#3A94C5`（= `fg.blue`）、气泡底 `#93B259`；深色链接 `#7FBBB3`、气泡底 `#A7C080`。字色是气泡墨（浅 `#FFFBEF` / 深 `#333C43`），链接单独一色。
- 来源（0.2.2-rc.5 安装包，已核对 `dsh-web-frontend/dist/assets/index-CSAdOBx6.css` + `dsh-client-ui-reference/lib/client.js`）：用户消息里的 `@文件引用` 由 `UserText` 的 file 规则渲染成 `FileReference` → `ReferenceChip appearance="file"`，而带 `onActivate` 的芯片渲染为 `button`，类名同时带 `_refChip_…` 与 markdown 模块的 `_fileMention_…`；`._refChip{color:var(--dsw-alias-state-business-primary)}` 与 `._fileMention{color:var(--dsw-alias-link)}` 同为单类选择器，后者在样式表里靠后，**胜出**。
- 所以子弹链接拿到的是 `--dsw-alias-link`（token 层映射到 `fg.blue`），对强调绿气泡只有 **1.41:1（浅）/ 1.09:1（深）**；气泡涂装此前只重指向了 `--dsw-alias-state-business-primary`（会话引用芯片用），没有覆盖 link token。

### 50.2 配色：同色相压到 AA，下划线承担「这是链接」

- 方案对比（浅色 / 深色各六档 demo，真实 DSH CSS + 真实 token + 既有气泡涂装）：0 现状、1 气泡字色 + 虚线、2 深墨 + 实线、3 加深蓝 + 实线、4 加深蓝无下划线、5 浅底胶囊。用户选 **3**。
- 定值：浅色 `#1E4152`（对 `#93B259` **4.53:1**）、深色 `#204A5A`（对 `#A7C080` **4.80:1**）；实线 1px、`text-decoration-color: currentColor`、`text-underline-offset: 2.5px`。
- 为什么保留下划线：气泡里这次只有文件芯片，但同一组选择器也覆盖 markdown 锚点；颜色是加深蓝、与正文墨区分明显，线只用来兜底「可点」的语义，不靠色相单独承担。
- 为什么不是「气泡墨 + 下划线」（方案 1）：浅色档只有 2.32:1，和正文同色，链接只能靠线识别；深色档 6.88:1 但同样丢掉了「蓝=链接」的既有约定。
- 为什么不用浅底胶囊（方案 5）：对比度最高（11.31 / 13.31:1），但气泡里多一块奶油底显得吵，用户没有选。

### 50.3 落点

- `src/chat-bubble.js`：新增 `CHAT_BUBBLE_LINK_INK`（六档共用两值：浅 `#1E4152`、深 `#204A5A`）、`CHAT_BUBBLE_LINK_TOKEN`（`--dsw-alias-link`）、`CHAT_BUBBLE_LINK_SELECTOR`（`:is(a, [class*="fileLink"], [data-ref-chip="file"])`）与 `bubbleLinkRule()`；涂装规则里加一句 `--dsw-alias-link: …`（兜底继承），每个变体多一条链接规则（`color` + 下划线三件套），规则数 6×2 → 6×3。
- 作用域只有气泡：三个气泡锚点（`_userStack` 用户消息、`[data-question-reply]` 问答卡、`[data-command-input]` 命令回显）共用同一段规则；气泡外的 `--dsw-alias-link` 没有被重指向，助手 markdown 的文件链接仍由 `src/color-mode.js` 画成 aqua（`linkInternal`），画布链接蓝也原样。
- 没有排除 `data-ref-chip="session"`：会话引用芯片不是链接，继续读 `--dsw-alias-state-business-primary`（已被涂装重指向成气泡墨），不参与下划线。
- 测试：`tests/chat-bubble.test.mjs` 规则计数 2 → 3（每条锚点、每条变体），新增 1 项「气泡链接保持蓝、加深到可读档」——钉六档比值（4.53 / 4.80）、要求比画布蓝高 ≥ 3:1、`fileLink` 规则必须带气泡锚点（防止漏到画布上）。
- 门槛：`scripts/check-contrast.mjs` 新增硬门槛 **G26**（AA + 比画布蓝高 ≥ 3:1 + 画布蓝本身仍不达标），`docs/reference/contrast.md` 重生成出 §2p。

### 50.4 验证与边界

- `node --test` **394/394** 通过；`scripts/build.mjs` 重建 `client.js`（434214 字节）；`scripts/check-contrast.mjs` 硬门槛全过、报告项全部 ≥ 1.5。
- 浏览器实测（`.tmp/link-verify-*.html`：真实 DSH 前端 CSS + 主题 CSS + 真实 token 层 + 已构建的两张样式表，无任何 demo override）：
  - 气泡内文件芯片：浅 `rgb(30,65,82)` = `#1E4152`、深 `rgb(32,74,90)` = `#204A5A`，`text-decoration-line: underline`、`solid`、offset `2.5px`；
  - 气泡内会话引用芯片：浅 `rgb(255,251,239)` / 深 `rgb(51,60,67)`（气泡墨），无下划线；
  - 气泡外 markdown 文件链接：浅 `rgb(87,148,120)` = `#579478`、深 `rgb(110,165,130)` = `#6EA582`（色彩模式 aqua），无下划线；
  - 气泡外普通锚点：浅 `rgb(58,148,197)`、深 `rgb(127,187,179)`（画布链接蓝），未变。
- 边界：芯片的 `color` 来自 DSH 的 `_fileMention` 类，与 `_refChip` 的级联顺序是构建期事实；如果上游改掉类名，涂装里的 `--dsw-alias-link` 重指向仍会兜住颜色，但下划线会失效。链接规则不写 `!important`，靠气泡锚点 + `:is()` 的特异性压过 `._fileMention` 的 hover 下划线（hover 时不再跳回画布蓝的虚线）。

## 51. 2026-11-19 深色档任务清单的勾改回画布墨（撤回 §48）

> 触发：用户贴出深色档任务清单的裁图（深板岩底、绿色方框、浅色勾，两条已勾）：
> 「这个勾选框调整一下，light 模式没问题，dark 模式下，中间的勾勾用黑色显示」。

### 51.1 只动勾色：撤回 §48 的白色覆盖

- 删掉 `DARK_TASK_CHECKBOX` 覆盖规则与 `CHECK_TICK_DARK`，勾重新读 token `--dsw-alias-bg-base`：浅色三档仍是各自的画布奶油（`#FFFBEF` / `#FDF6E3` / `#F3EAD3`），深色三档回到深板岩（`#272E33` / `#2D353B` / `#333C43`），也就是用户口中的「黑勾」。
- 对比度反而更清楚：深色三档 6.88 / 6.23 / 5.62:1（§48 的白色只有 1.93:1）；浅色档维持 2.00–2.32:1 的既有上限，本轮不动。
- 不动：未勾选框的 68% 描边 / 10% 淡底、方框几何（14px、3px 圆角、`::after` 的 4×8 边框对）、已完成行的淡化。
- 规则数 56 → **55**（元素规则 50 → 49，字面规则 23 → 22）；样式表色值 151 → 150；导出少一个 `CHECK_TICK_DARK`。
- 与 §45 / §48 的关系：§45 撤回过一整包（深色勾改浅）；§48 是用户单独点名改白；本节是用户点名改回黑。取值落点与 §45 的「已退回」一栏一致。

### 51.2 落点与验证

- `src/color-mode.js`：删覆盖规则，`::after` 的 `border` 回到 `solid var(--dsw-alias-bg-base)`；测试契约删该条字面规则、删 §48 用例、色值计数回到 6 × 25。
- 门槛：`scripts/check-contrast.mjs` 的门槛 10 描述回到「实底 + 画布 `bg-base` 勾」，`docs/reference/contrast.md` 重生成。
- 验证：`node --test` **393/393**；`npm run check`（palette / build / contrast `--check`）全绿；`.tmp/build-md-decor-harness.mjs` 六档页在共享调试 Chrome 实测——dark · hard 勾 `rgb(39,46,51)`、dark · soft 勾 `rgb(51,60,67)`（各自画布色），light · soft 仍是 `rgb(243,234,211)`，方框实底 `rgb(167,192,128)` 与未选框描边未变。

## 52. 2026-11-20 完全权限确认框的勾选框改为画布勾

> 触发：用户贴出「确认启用完全权限？」对话框的裁图，红框圈住「我已了解风险，并愿意继续」前的绿色勾选框：
> 「浅色模式下对话里面的勾勾没问题了，这里看到还是黑色的」。

### 52.1 为什么是黑勾

- 这个框是 DSH 共享 `Checkbox` 组件的原生 `<input type="checkbox">`，DSH 只写 `accent-color: var(--dsw-alias-brand-primary)`，勾由 Chromium 自己画。
- Chromium 按 accent 的明度选勾色：共享调试 Chrome 40px 实测，`#93B259` 与 `#A7C080` 都得到黑勾，只有深一档的 `#4F6B2F` 才翻成白勾 —— 浅绿实底靠 `accent-color` 永远拿不到奶油勾。
- 它和 markdown 任务清单（§13.1 / §51）不是同一类元素：任务清单在 `[class*="markdown"]` 里且被 DSH 标成 `disabled`，这个框在对话框里、输入可用，所以此前完全交给浏览器。

### 52.2 做法：画，不委托

- 新增常驻样式表 `src/form-checkbox.js`（`src/client-entry.js` 1s），照任务清单的画法：68% accent 描边 + 10% 淡底作未勾选态，勾选后取 `--dsw-alias-brand-primary`（= `statusline1`）实底，勾用 `--dsw-alias-bg-base`（浅色三档画布奶油、深色三档深板岩）—— 与 §51 之后的任务清单、§41 的问题面板多选框同一族。
- 锚点用 DSH 的 `_checkbox` / `_acknowledgement` 局部类名片段 + `input[type="checkbox"]`：问题面板的盒子是 span、markdown 任务清单没有 `_checkbox` 祖先、onboarding 的 `cardCheckbox` 是大写 C 且自带 SVG，都不会被命中。
- 未勾选框一起重绘（同一支绿的 68% 描边 + 10% 淡底）；`appearance: none` 会带走原生焦点环，补一条 `:focus-visible` 的 2px outline。
- 取色走 token、不按变体展开：`--dsw-alias-brand-primary` / `--dsw-alias-bg-base` 已随方案切换，一张表覆盖六档。

### 52.3 验证

- 测试 `tests/form-checkbox.test.mjs`：选择器只匹配原生 input、不出现 `accent-color` 委托、勾色 / 描边 / 几何钉值、六档 pair 的对比度（浅色 1.95 下限、深色 4.5）以及焦点环与无 `!important`。
- harness `.tmp/build-form-checkbox-harness.mjs`（真实编译 DSH CSS + 真实 token + 新样式表）实测：light · medium 勾 `rgb(253,246,227)` = `#FDF6E3`、实底 `rgb(147,178,89)` = `#93B259`；dark · soft 勾 `rgb(51,60,67)` = `#333C43`、实底 `rgb(167,192,128)` = `#A7C080`；对话框 14px 与通用组件 16px 两种尺寸都正确。
- 门槛：`node --test` **398/398**；`npm run check`（palette / build / contrast）全绿；contrast 表无需重生成（沿用 G17 / G19 的同一对 token）。
## 53. 2026-11-25 会话悬停卡：改为方案纸面 + 描边（hovercard）

> 触发：用户贴出浅色侧栏上悬停会话行后弹出的会话卡（244px，内容「新会话 / H:\workspace\dsh-everforest / 空闲」）：
> 「这个浅色模式下，hover 对话过后的弹框颜色不对啊，怎么是深色的？修改一下」。
> 接续反馈（同日）：浅色、深色两张裁图并排 ——「浅色和深色模式下看着感觉和背景有点融到一起了，看看能不能让辨识度更高一点？」。

### 53.1 为什么是深色 / 为什么会融

- 这张卡是 DSH 共享的 hover-card 原语（安装包编译 CSS：`._card_l6gf9_9{position:fixed;width:244px;padding:12px 16px;border-radius:var(--dsw-radius-lg);background:var(--dsw-alias-hovercard-bg);box-shadow:var(--dsw-shadow-lv3)}`），裁图里的宽度、内边距与圆角都与该规则一致；会话内容由 `-workspace` 作为 children 传入。
- DSH 把整个 `hovercard-*` 家族声明成对反色 static 的引用：表面 `bluish-850`、文字 `bluish-00` / `-300` / `-400`。也就是说上游的悬停卡在两个 scheme 下**都是深色反色卡**；本层此前按 §4 的「继承」处理，浅色档由 static 亮度锚定解析成 `#616f75` 板岩底 + 近白字，落在奶油侧栏上就是第一张裁图里那块深色方块。
- 深色档同一份 static 解析落在 `#30393d`，比深色画布 `#333C43` 还暗一档 —— 黑色阴影在深色底上本来就不显，卡面又低于画布，于是和背景融在一起。
- 文字同样来自这组 token（标题 `label-primary`、路径 `label-secondary`、状态 `label-tertiary`），所以只改底色会得到「浅底浅字」；四条必须一起接管。

### 53.2 做法：两侧都用 bg2 纸面

- `--dsw-alias-hovercard-bg` / `-label-primary` / `-label-secondary` / `-label-tertiary` 改为显式 token：
  - 表面：两个 scheme 都取 `surface(p, 2)`（与菜单、tip、设置卡同一档浮动面；浅色三档 `#fcf8eb` / `#faf3df` / `#f0e7d0`，深色三档 `#434F55` / `#3D484D` / `#374145`）。深色档由「低于画布的 #30393d」改为「高于画布的 bg2」，是这次辨识度调整的核心。
  - 字色：浅色档取 `fg` / `mutedInk(grey1)` / `mutedInk(grey0)`（即 `label-primary` / `-secondary` / `-tertiary` 的同一组值）；深色档保留 static 层对 `bluish-00` / `-300` / `-400` 的解析（新增 `staticNeutral()` 复用 `interpolateRamp(neutralStops(p), anchor)`），即 `#D3C6AA` / `#A09F8D` / `#83887C`。
  - 深色档主墨对卡面 4.99 / 5.57 / 6.20:1，浅色档 5.26 / 5.04 / 4.53:1，六档都过 AA。
- `state-done` / `state-error` 继续继承：它们的 static 色相在两个底上都会落到调色板的 purple / red，不需要为纸面另配。
- 契约计数：这四条从 `INHERITED_TOKEN_NAMES` 移入显式层（继承 −4 / 显式 +4）；`tests/tokens.test.mjs` 与 `tests/integration.test.mjs` 的当前总数同步到合并后的工作树，`integration` 另钉死四条值。

### 53.3 描边：把 1px 环交给 token

- 表面差仍然有限：浅色卡面对侧栏只有约 1.0–1.05、深色卡面也只比画布亮 1.33，所以边缘不能只靠 DSH 的 `shadow-lv3`。其定义是 `0 0 1px 0 #0003, 0 0 4px 0 #00000005, 0 12px 32px 0 #00000014` —— 起始的 1px 黑 20% 环在深色卡上直接消失，柔光在奶油底上也很淡。
- 新增常驻样式表 `src/hover-card.js`（`src/client-entry.js` 1t）：

  ```css
  html[data-everforest-color-mode="on"] div:has(> [class*="hoverContent"]) {
    box-shadow: 0 0 0 1px var(--dsw-alias-border-l4), var(--dsw-shadow-lv3, 0 8px 24px rgba(0, 0, 0, 0.18));
  }
  ```

- 锚点：ui-workspace 的 `WorkspaceHoverContent` / `SessionHoverContent` 都以稳定局部类名 `hoverContent` 渲染内容根，而卡片本身只有 `_card_l6gf9_9` 这种 CSS-module 哈希 —— 所以用 `:has(> …)` 从内容找卡片（直接子代，不会命中页面容器），不碰哈希；特异性 0,2,1 压过卡片的 0,1,0，不用 `!important`。
- 为什么用 `border-l4`：把它合成到卡面上，1px 环与卡面的对比是 light 1.58 / dark 1.70；l1–l3 只有 1.25–1.61。它低于文字门槛，但作为非文本分隔已经清楚，且仍是主题 token（浅色 `bg5` 90%、深色 lifted ink 100%）。DSH 的柔光层原样保留，只在其前面加 token 环，不替换高程。
- 样式表计数：核心常驻表 18 → 19、含设置页 19 → 20；`tests/integration.test.mjs` 同步标签数并新增注入断言。

### 53.4 验证

- harness `.tmp/build-hovercard-harness.mjs`（真实编译 DSH hover-card CSS + 真实 token 层 + 新描边表；「改前」用 DSH 自己的 static 引用解析且不挂描边表）：light · hard 由 `#616f75` 板岩 + 近白字变为 `#fcf8eb` 奶油底 + 墨字 + 1px 环，primary 5.26:1；light · medium `#faf3df` / 5.04:1；light · soft `#f0e7d0` / 4.53:1；secondary / tertiary 为 3.16 / 2.71、3.03 / 2.60、2.73 / 2.34。dark · soft 由 `#30393d`（低于画布）变为 `#434F55`（高于画布）+ 1px 环，primary 4.99:1。
- 新单测 `tests/hover-card.test.mjs`（4 项）：锚点是 `hoverContent` 局部名而非哈希、只有一条规则且 `border-l4` 环叠在 `shadow-lv3` 前、卡面 = `bg2`、深色卡面高于画布、六个变体的主墨 ≥ 4.5:1。
- `node --test` **403/403** 通过；`scripts/build.mjs` 重建 `client.js`；palette / build / contrast 三项 `--check` 全绿（`docs/reference/contrast.md` 只重算覆盖数）。
- 边界：仍不动 tooltip（DSH 有意的小尺寸深色反色层，§6.4）；通知条（toast）按同一条纸面思路单独处理，见 §54。卡片的圆角、宽度仍由 DSH 的 `radius-lg` / 244px 决定。

## 54. 2026-11-25 浅色档通知条改为浅色卡 + 绿色动作（toast）

> 触发：用户归档会话后出现的通知条（裁图 697×134，内容「会话已归档，可 **撤销** 或 **筛选已归档会话**」）：
> 「会话归档过后弹出来的提示框有点问题，蓝色的强调文字应该用绿色，还有我在浅色模式下弹出来的这个框也是深色模式的效果，帮我看看什么情况，修改一下」。

### 54.1 为什么是深色 + 蓝字

- DSH 的共享通知条是 `ui-workspace` 的 toast 工厂（`renderFactorySlot('workspace.toast.content')`）→ `ui-primitives` 的 `Toast`，安装包编译 CSS 只有三块颜色：
  `._toast_af3m1_6{position:fixed;top:40px;…;background:var(--dsw-alias-toast-bg);color:var(--dsw-alias-toast-label);box-shadow:var(--dsw-shadow-lv3)}`、
  `._action_af3m1_55{color:var(--dsw-alias-toast-action)}`，成功态图标取 `._success_af3m1_47{color:var(--dsw-alias-state-success-primary)}`。
- `design-platform.css` 把这组 token 全声明成反色 static 的引用：`toast-bg` = `bluish-800`（light）/ `bluish-750`（dark）、`toast-label` 恒为 `bluish-00`、`toast-action` = `deepseek-400`（DeepSeek 品牌蓝）。
  也就是说上游的通知条在两个 scheme 下**都是深色块 + 蓝链接**。本层此前只把 `toast-bg` / `toast-label` 映射成「反色深色块」（§6.4），`toast-action` 仍按继承留在 static 层，
  于是浅色档落在奶油画布上就是裁图里那块板岩底 + 一段与主题无关的蓝字。
- 这与同日的悬停卡是同一类问题（§53）：DSH 用「反色浮层」表达「这是一张浮起来的卡」，Everforest 的浅色画布需要把这张卡改回浅色材质。

### 54.2 做法

- 三个 token 全部改为显式映射：
  - `--dsw-alias-toast-bg`：浅色档 `surface(p, 2)`（与菜单、tip、设置卡、浅色悬停卡同一档浮动纸面，三档 `#fcf8eb` / `#faf3df` / `#f0e7d0`）；深色档 `bgDim`（`#1E2326` / `#232A2E` / `#293136`，与改动前逐字节相同）。
  - `--dsw-alias-toast-label`：两种 scheme 都取方案主墨 `fg`（浅色 `#5C6A72`、深色 `#D3C6AA`）；深色档也与改动前相同。
  - `--dsw-alias-toast-action`：改用**文字绿 `green`**（浅色 `#8DA101`、深色 `#A7C080`）——与成功勾图标（`state-success-primary`）、目录名、运行中标题同一支绿，通知条里只出现一种绿。
- 深色档的表面 / 字色保持原样，动作由蓝转绿：这是用户点名要的「强调文字用绿色」，在深色 `bgDim` 上有 6.61–7.93:1。
- 边缘仍由 DSH 自己的 `shadow-lv3`（1px 描边 + 32px 柔光）承担，不加选择器、不写 `!important`，圆角 / 内边距 / 动画都归 DSH。
- 契约计数：`--dsw-alias-toast-action` 从 `INHERITED_TOKEN_NAMES` 移入显式层（继承 −1 / 显式 +1；叠加 §53 的 −4 后为继承 13 / 显式 231、`tokensFor()` 237 条）。

### 54.3 验证

- harness `.tmp/build-toast-harness.mjs` → `.tmp/toast-harness.html`（真实安装包编译 CSS `index-*.css` 里的 `._toast_*` / `._action_*` 规则 + 真实 token 层 + 真实通知条 DOM；「改前」用改动前的 token 值 = DSH 反色块 + static 层继承的品牌蓝 `#7db7d3` / `#9cbfb0`）：light · hard 由 `#5C6A72` + 奶油字 + 蓝链接变为 `#fcf8eb` 纸面 + `#5C6A72` 字 + `#8DA101` 绿链接（标签 5.26:1、动作 2.73:1），light · soft 为 `#f0e7d0` / 4.53 / 2.36；dark 三档仍为 `bgDim` + `#D3C6AA`，动作 `#A7C080`（标签 9.39 / 8.62 / 7.83、动作 7.93 / 7.28 / 6.61）。
- 新增硬门槛 G27（`scripts/check-contrast.mjs`，明细 §2q）：标签墨 ≥ 4.5:1；动作墨必须**逐字节等于**成功图标绿、且不再等于画布链接蓝；动作下限浅色 2.3 / 深色 4.5（浅色 2.3 是本主题绿字在奶油底上的既有上限，与 G18 / G24 / G25 同档）。
- `node --test` 全绿；`scripts/build.mjs` 重建 `client.js`；palette / build / contrast 三项 `--check` 全绿。`tests/integration.test.mjs` 钉死六组值（浅色纸面 + 绿色动作 + 深色不变）。
- 边界：只改 token；tooltip 保持反色（§6.4），悬停卡的浅色化见 §53，两者共用同一档纸面是为了让两种浮卡读作同一种材质。

## 55. 2026-12-02 CSS 收敛为变量块 + 构建瘦身与打包器加固

> 触发：一轮「性能与代码优化」：CSS 架构收敛与去重、构建瘦身、打包器加固。约束是不改任何可见样式，只降低注入样式量、包体与常驻监听成本。

### 55.1 CSS 收敛：六套规则 → 变量块 + 共享规则

- 新增 `src/css-utils.js`：
  - `DSH_ANCHORS`：宿主选择器唯一登记表（data 属性契约 + CSS-module 局部名片段），DSH 升级审计只扫这一处。`sessionTime` / `sessionPinIndicator` / `sessionIconButton` 由 `[class*="time"]` 收窄为 `[class*="_time"]` 等，与安装包真实产物 `_iconButton_123xe` / `_checkbox_1wz3s` 的命名一致，避免误伤 `_datetime` 一类同前缀。
  - `CHROME_SCOPE` / `variantScope` / `schemeScope`：统一作用域构造。chrome 元素规则前缀为 `html[data-everforest-light][data-everforest-dark] body`，与旧的 `html[light="hard"] body:not([dark])` 同为 `(0,2,2)`；两个属性成对写入，缺失时整张表保持惰性（§55.4 实测）。`schemeScope` 同样带上 scheme 属性，避免 scheme 表在 token 层未生效时单独接管颜色。
  - `buildVariantRoles` / `variantVarBlocks` / `schemeVarBlocks` / `cssRule`：六档与两档变量块生成器。
  - `schemeRoleFor`：scheme 级样式表取 hard 值前断言三档结构相等；不等即抛出并提示改用 `variantVarBlocks`，避免后续把与档位相关的墨色静默投影到 medium / soft。
- 14 张常驻表改为「变量块 + 共享元素规则」：每张表只写一次选择器与声明，颜色走 `--everforest-*` 变量。六个变体的 `::selection`、菜单选中、复选框、导航条等选择器列表不再重复六遍。
- 契约计数（取代此前各小节里「每变体 N 条」的写法，历史小节不回改）：`ACTIVE_SESSION_SHARED_RULES = 3`、`NAV_ACCENT_SHARED_RULES = 2`、`QUESTION_CHOICE_SHARED_RULES = 3`、`RUNNING_TITLE_SHARED_RULES = 3`、`RUNNING_SPINNER_RULES_PER_SCHEME = 1`、`TURN_RAIL_SHARED_RULES = 6`、`TURN_RAIL_REDUCED_MOTION_BLOCKS = 1`、`WORKSPACE_LABEL_SHARED_RULES = 2`。

### 55.2 构建瘦身与打包器加固

- `scripts/build.mjs` 在 `parseModule` 前增加词法级注释剥离（`scanSource` + `compactBlankLines`）：区分字符串、模板（含嵌套 `${}`）、正则与除法，保留模板内部文本与行号；先 `stripDevBlocks` 再剥注释，`@dev-only` 语义不变。
- `verifySourceInventory()`：`src/*.js` 必须出现在 `SOURCES` / `DEV_SOURCES` / `HOST_ONLY_SOURCES` 之一，新增文件漏登记会直接构建失败。
- `composeBundle()` 返回前用 `new vm.Script(output)` 解析成品，注释剥离或拼接造成的语法问题在构建期即失败（`node:vm` 内置，无新依赖）。
- 旧 `client.js` 里约 61.6% 是注释；剥离后包体 449,906 → 174,132 字节（gzip 131,590 → 39,454），源码本身基本持平（去注释后 186.7 → 186.6 KB）。可见收益几乎全部来自注释剥离，CSS 收敛的收益在注入样式量而不是包体。

### 55.3 运行时优化

- `createColumnWidthMemory`：按「原始存储字符串 → 解析后的表」缓存，恢复一个多表会话只 `JSON.parse` 一次；读取 / 写入 / 遗忘共用 `parseWidthPayload` / `matchWidthEntry` / `createWidthEntry` / `persistWidthTables`，不再复制校验与裁剪逻辑；新增 `hasEntries()` 供控制器判断是否还有可恢复的宽度。
- `installColumnResize`：MutationObserver 改为惰性挂载（有记忆或已锁列才挂，清空即摘）；`collectTables` 跳过文本节点与叶子行内元素；`pointermove` 用单槽缓存跳过重复的 `closest('th')`。
- `installTableScrollbarHover`：`pointermove` 单槽缓存 `closest` 结果，几何值（`scrollWidth` / `getBoundingClientRect`）仍实时读取；`thickness <= 0` 直接判否。
- Host 侧 `createBootScript` 缓存 `bootValues()` / `STRENGTHS` / token 名表的 JSON 片段，每次 `webserver/index-inject` 不再重算。

### 55.4 验证

- 逐档等价：旧 / 新 `src/` 并排导入，按「变体 → 选择器 → 声明值」比较 14 张表；13 张逐档完全一致，`active-session` 只有上述 `_` 收窄。
- 浏览器 A/B：同一 DOM 上切换新旧两张表，42 个探针 × 6 档计算样式 0 差异；另验证剥离 `data-everforest-*` 后新表不再绘制（收敛首版曾出现 scheme 表在属性缺失时仍生效的偏差，已由 `CHROME_SCOPE` / `schemeScope` 修复）。
- `node --test` 409/409；`palette` / `build` / `contrast` 三项 `--check` 全绿；`client.js` 与生成器逐字节一致。
- 注入样式量：83,607 → 37,828 字节（−54.8%），简单规则块 282 → 154。

### 55.5 边界

- 未把新 `client.js` 装进真实 DSH 做端到端走查；对 DSH 自身 CSS 的层叠胜负靠特异性分析 + 隔离 A/B，合入前建议在安装版复核气泡、菜单选中、复选框、右侧导航条四处。
- 注释剥离的词法分析器仍是启发式（`}` / 普通 `)` 后的 `/` 按正则处理）；构建期 `vm.Script` 会拦住语法损坏，但它不是完整的 JS parser。

## 56. 2026-12-02 浅色气泡改为浅绿纸面 + 深字（Gemini 方案三）

> 触发：浅色档气泡一直是「`statusline1` 中绿反白」的强调层配对，奶油字只有 2.00–2.32:1。为了让引用、文件名和正文区分开，只能把内嵌元素压到近黑（`#1E4152` / `#7FBBB3` + `#2F3B33`），用户判定「墨黑色看着是有点怪」，且次要元素的视觉重量反超正文。用户先与 Gemini 讨论出三套方案，要了方案三的具体做法后拍板执行；深色档不动。

### 56.1 决定

- 浅色三档气泡从强调绿反白改为 **palette 派生的浅绿纸面 + 原生石板灰墨**：底 `mix(bg_green, statusline1, 10%)`，墨取 `fg`；light·soft 的画布已无余量（`fg` on `bg0` 4.66:1），墨色向 `#2B3339` 守卫到 4.52:1（`#57646c`），hard / medium 保持 `#5C6A72`（4.67 / 4.55:1）。
- 气泡边缘加 1px 内描边（`mix(bg_green, statusline1, 28%)`，`inset 0 0 0 1px`，无布局位移）：纸面离画布只有 1.13–1.16:1，靠描边把边界立起来。
- 引用改为**同极性深绿凹槽**：底 `mix(fill, statusline1, 14%)`、左缘 2.5px `statusline1` 竖条、字用问答卡那支「向气泡底退 6 L*」的问题墨（3.31–3.41:1）——浅色气泡里不再出现深墨。
- 文件名改为**奶油纸片胶囊**：底 `bg0`、墨 `#266D94`（调色板蓝加深，5.49 / 5.27 / 4.74:1）、`#3A94C5` 24% 内描边、6px 圆角、无下划线。作用域内的 `--dsw-alias-link` 一并重指向，防御性锚点同色。
- 深色三档的气泡底维持 2026-11-10 的强调绿 + 画布墨；内嵌元素在第二轮统一（见 §56.5）。

### 56.2 结构

- `src/chat-bubble.js` 改为「六档变量块 + 五条共享规则」（paint / selection / links / file capsule / quote）。`chatBubbleRole()` 返回每档完整的 CSS 值（含 `hairlineShadow`、`quoteBorder`、`quotePadding`、`chipBg`、`chipShadow`、`chipPadding`、`chipDecoration`），共享规则不再写 scheme 分支；深色档用 `border-left: 0` / `padding: 0` / `text-decoration: underline solid` 等值保持旧外观。
- 文件引用与普通链接拆成两条规则：`[data-ref-chip="file"]`（胶囊）与 `:is(a, [class*="fileLink"])`（普通链接，仍实线下划线）。
- token `--dsw-specific-bubble` 不动（浅色仍是 2026-11-08 的苔纸、深色仍是被守卫的 `bg1`）：它是样式表失效时的可读回落，四条新增的角色值都在 sheet 里。深色档 `chipBg` 直接取气泡底，等价于旧的「无胶囊」。
- 新增闸口 G7b：token 之外同时测实际绘制的 sheet 值（纸面对画布 ≥ 1.10，六档绘制墨对绘制底 ≥ 4.5）。G21 浅色选区带下限由 1.45 降到 1.10（纸面与全局带的差只有 1.17–1.21）；G23 浅色问题墨下限 1.65 → 3.5；G26 改为分支（浅色测胶囊对、深色测加深蓝合法性）；G28 改为分支（浅色凹槽 ≥ 2.8 + 竖条 ≥ 1.5，深色蓝色小卡仍 AA）。

### 56.3 验证

- `node --test` 410/410；`palette` / `build` / `contrast` 三项 `--check` 全绿；`docs/reference/contrast.md` 重新生成。
- 真实 DSH 前端 CSS + 编译后气泡表的浏览器 harness（`.tmp/build-light-paper-demo.mjs`）逐档渲染：计算样式确认 `#e9eecc` + `#5C6A72`、凹槽 `#dde6bc` + `#6d7a7d` + 2.5px `#93B259` 竖条、胶囊 `#FFFBEF` + `#266D94`、回复卡 `dt`/`dd` 两级墨；浅色三档截图见 `.tmp/light-paper-{hard,medium,soft}.png`（soft 已截图），深色档改用计算样式逐项比对（气泡 `#A7C080` + `#333C43`、蓝卡 `#7FBBB3` + `#1B2226` + 0 竖条、文件链接 `#204A5A` + 下划线，均等于旧值）。
- 未在真实 DSH 窗口内截图（窗口处于最小化，不抢用户前台）：client 侧 `dsh-client-hmr` 每 500ms stat 轮询插件 bundle，构建后已触发 `rebuilt` 帧，安装版客户端应自动热重载；若无，刷新窗口即可。

### 56.4 边界

- 浅色引用字号/行高沿用 DSH `QuotePreview` 的内联布局，只改色与容器；引用凹槽的 3.3:1 是「引文退居二线」的刻意取舍（门槛 2.8），低于正文 AA。
- `--dsw-specific-bubble` 与绘制值的双轨保留：若以后把纸面写进 token，需同步改 G7 / G7b 与回落文案。

### 56.5 第二轮（同日现场走查）：双竖线 + 深色对齐

> 用户实机看到后提了两点：「右边也加上竖线试试」「现在深色模式看着两边就不一样了，看看怎么调整一下深色模式的显示样式」。目标是把两种 scheme 的内嵌元素拉回同一套语言，气泡底本身不动。

- **引文容器改成「阶梯表面 + 左右各一道 2.5px 竖线 + 问题墨」**：`[data-quote-preview]` 增加 `border-right`，六档各带 `--everforest-bubble-quote-border-end`。
  - 浅色：凹槽 + `statusline1` 双竖线（引文 3.31–3.41:1 不变）。
  - 深色：弃用 2026-11-25 的蓝色原色小卡，改为**提亮纸片**（`fill` 向方案暖奶油 `fg` 混 42% = `#b9c392`）+ 气泡墨色双竖线（竖线 5.91–7.24:1），引文 6.01 / 5.40 / 4.86:1（AA）。凹槽方向被否决：深色气泡本身就是最亮表面，压暗 22% 会让暗墨掉到 3.94:1。
- **文件引用六档统一为同一张奶油纸片胶囊**：`bg0`/奶油底 + `#266D94`（5.49 / 5.27 / 4.74 / 5.49 / 5.49 / 5.49:1）+ 1px 蓝调内描边、6px 圆角、无下划线；深色档的 `--dsw-alias-link` 仍留 `#204A5A`（4.80:1）只服务防御性锚点。深色胶囊对强调绿 1.93:1，浅色 1.13–1.16:1。
- **代价**：深色档的蓝色小卡与「加深蓝 + 下划线」文件名退役；G26 不再有 scheme 分支（胶囊对 + 画布蓝仍不达标），G28 增加「两根竖线都在且可见」与表面阶梯窗口，胶囊阶梯上限按 scheme 分档（浅色 1.5 / 深色 2.0，因为同一张纸压在两种明度底上的比值天然不同）。
- **验证**：`node --test` 410/410、`palette` / `build` / `contrast` 全绿；深色对照 demo（`.tmp/dark-options.html`）先出过 4 个候选供用户选型，最终采用「提亮纸片 + 双墨线 + 奶油胶囊」这套；浅/深两档的真实 CSS harness 截图复核。

> 注：§56.5 里深色档的「提亮纸片」与「统一奶油胶囊」已在同日晚些的第三轮被替换，见 §57；浅色档的双竖线保留不变。

## 57. 2026-12-02 深夜 深色气泡内嵌元素改用方向 1（Gemini 二次讨论）

> 触发：§56.5 的深色实机效果被用户否掉（「这深色模式的效果不太行」，截图为 dark·soft 的真实消息：绿气泡 + 灰橄榄引用条 + 亮奶油文件名胶囊）。按要求把问题与截图发回 Gemini 讨论，Gemini 给了四个方向，用户拍板「按他的方向1来改吧」。

### 57.1 Gemini 归因

- **把浅色的具体色值当成了空间隐喻**：浅色里奶油胶囊好看不是因为它「是白色」，而是因为它等于**浅色**外部画布 `bg0`（像从绿气泡里镂空露出纸底）。深色照搬同一个 `#FFFBEF`，等于在暗界面里贴白纸（对气泡 1.93:1）。
- **中明度同亮混色 + 硬切黑括弧**：`#A7C080`（L*≈74.5）与暖奶油 `#D3C6AA`（L*≈80.3）明度太近，混出的 `#B9C392` 只有 1.08:1，既拉不开层次又往黄褐偏（「脏绿」）；左右 2.5px 近黑竖线在行内变成 `( … )` 黑括号。

### 57.2 决定（方向 1：各自镂空自己的画布）

- 深色气泡底/正文墨不动（2026-11-10 配对）。
- 引用块 = **同极性深绿凹槽**：底 `mix(fill, bg_green, 18%)` → `#94aa75` / `#95ac76` / `#96ad77`，对气泡 1.27 / 1.24 / 1.23:1；竖线 `mix(fill, bg_green, 55%)` → `#6c7e5d` / `#6f8261` / `#738765`，2px（对凹槽 1.73 / 1.67 / 1.59:1），左右各一；引文改用气泡正文墨，压在更暗的凹槽上自然退一档，仍 AA（5.42 / 5.01 / 4.57:1）。
- 文件胶囊 = **暗画布洞**：底 `mix(bg0, bg_blue, 30%)` → `#2c373d` / `#313d45` / `#37444d`（对气泡 6.10 / 5.57 / 5.01:1），墨取 palette 蓝 `#7FBBB3`（5.61 / 5.13 / 4.61:1），图标取 palette aqua `#83C092`（4.73–5.76:1），1px `rgba(127,187,179,.25)` 内描边、无下划线。
- 浅色档全部保持 §56.3 / §56.5 的值不变（浅绿纸 + 深石板墨 + 深绿凹槽 + 2.5px 双绿线 + 奶油胶囊 + `#266D94`）。
- 两档的共同语言从「亮度反向镜像」改成「同极性阶梯 + 双竖线 + 各自画布的镂空件」：浅色从浅绿纸往强调绿压、深色从强调绿往 `bg_green` 压；浅色胶囊取浅色画布、深色胶囊取深色画布（并带蓝调）。

### 57.3 结构

- `src/chat-bubble.js` 新增常量 `CHAT_BUBBLE_DARK_QUOTE_MIX=0.18`、`CHAT_BUBBLE_DARK_QUOTE_BAR_MIX=0.55`、`CHAT_BUBBLE_DARK_CHIP_MIX=0.30`、`CHAT_BUBBLE_DARK_CHIP_INK`（palette 蓝）、`CHAT_BUBBLE_DARK_CHIP_ICON`（palette aqua）、`CHAT_BUBBLE_DARK_CHIP_RIM`；原 `CHAT_BUBBLE_CHIP_INK` / `_CHIP_RIM` 改名 `CHAT_BUBBLE_LIGHT_CHIP_INK` / `_RIM`，删除 `CHAT_BUBBLE_DARK_CHIP_BG`（奶油常量退役）。
- `chatBubbleRole()` 新增 `chipIcon`，变量表新增 `--everforest-bubble-chip-icon`，共享规则从五条变六条（新增 `[data-ref-chip="file"] svg { color: … }`）。深色 `quoteInk` 由「问题墨」改为「正文墨」，`quoteBorder` 2px、浅色仍 2.5px；`question`（问答卡问题行）继续是 6 L* 退让墨，不受影响。
- G26 去掉 scheme 对称假设：浅色测纸片窗口 1.05–1.5 + `#266D94`，深色测暗窗 ≥ 4.5 + palette 蓝 + aqua 图标；G28 的深色分支改为「向 `bg_green` 压 18% 的凹槽 + 2px 森林绿双竖线 + 正文墨 ≥ 4.5」，并新增「深色凹槽必须比气泡更暗（同极性）」断言。

### 57.4 验证

- `node --test` 410/410；`palette` / `build` / `contrast` 三项 `--check` 全绿；`docs/reference/contrast.md` 重新生成（§2p、§2r 的行与阈值已改成按 scheme 分支）。
- 真实 DSH 前端 CSS harness 先出 `.tmp/dark-v2-options.html`（现状 + 四方向并排，dark·soft），再按方向 1 渲染终稿截图；深色三档数值由 `chatBubbleRole()` 实测并写进测试 pin（`DARK_PINNED`）。
- HMR：`client.js` 构建后客户端热重载即生效；未在最小化窗口里抢占前台截图。

### 57.5 边界

- 深色胶囊的 4.61:1（soft）是六档里最紧的一档，仍过 AA；胶囊对气泡 5.01–6.10:1 是「暗窗」层级，比浅色的纸片（1.13–1.16:1）重得多——这是两个 scheme 画布明暗相反后的必然差异，写进 G26 的分支里。
- 深色引用依旧没有独立色相：凹槽只是强调绿向 `bg_green` 压暗，竖线同族更暗；如果以后想要「暖纸」语言，需要重新讨论（本轮否掉了奶油/提亮方向）。
- 文件胶囊的图标 aqua 与文字蓝是同一个文件引用里的两个色阶，非链接语义；hover 未单独特化（沿用 DSH 原生 hover）。

## 58. 2026-12-07 问答回复卡改为方案 A「内嵌纸片回执」（Gemini）

> 触发：用户打开 Gemini 里「dsh-everforest 问答气泡样式优化方案对比」的对话，在四个方向中选了方案 A，原话：「你按方案 A帮我完成调整」。

### 58.1 方案 A 与现状

- 现状（§46）：`[data-question-reply]` 的气泡是一块强调色表面，`dl > div` 之间只有 DSH 的 12px 间距，问题行靠「向气泡底退 6 L*」的墨与回答分层，没有第二块底色。
- 方案 A（内嵌纸片回执）：外层绿色用户气泡保留作身份识别；每一组 `dl > div` 问答装进一张独立纸片卡（`bg0` 画布纸、10px 圆角、1px 边、轻投影），卡内顶部是主题胶囊，问题降到 12.5px 淡墨，虚线下面是 14px/600 加粗回答 + 对勾圆点；卡间距 8px、外层气泡内边距 10px。
- 它在结构上撤销了 2026-11-15「不要第二块底色」的决定（§46.1 记的否决）。当时用户明确不要两块底色；这次是用户看过方案 A 实际效果后的主动选择，以本次为准。G23 继续负责气泡级那支「更软一档」的墨（浅色引文仍用它、卡内 `label-secondary` 也以它兜底），卡内问题墨改由 G29 负责。
- 同日第二轮（用户回答原型问题后）：深色卡面由「暗画布洞」改成**深绿纸片**；问题字号从 12.5px 回到 **14px**；卡内边距 11px 13px → 12px 14px。其余结构不变。

### 58.2 深色档的适配：卡面 = 各自的纸

- 仓库的深色气泡是 2026-11-10 的强调绿 `#A7C080`（Gemini demo 的深色气泡本身是暗绿），所以「暖纸卡」不能照搬奶油：2026-12-02 已把「奶油贴纸」判死在强调绿上（1.93:1，读成白贴纸）。
- 第一版沿用同一天定下的「各自镂空自己的画布」语言，深色卡 = 暗画布洞 `bg0`（5.62–6.88:1）。同日用户看过实机后选了「换成深绿纸片」，于是第二轮改成**深绿纸片**：`bg0` 向 `bg_green` 混 40%（hard `#2f3839` / medium `#354040` / soft `#3b4747`），对强调绿气泡 6.01 / 5.36 / 4.82:1、L* 比气泡低约 45，读作一块更深的绿纸。
- 为什么不直接取字面的 `bg_green` 纸片：中明度绿上深墨最多 4.3:1，而 dark·soft 的奶油 `fg` 压在 `bg_green` 上只有 4.47:1 —— 14px 的问题与回答无法同时过 AA，更做不出「问题淡一档」的第二层。向画布压 40% 保留了绿色相，答案 7.12 / 6.34 / 5.71、问题 4.94 / 4.51 / 4.51 都过 AA。
- 卡内墨仍取各自画布的语言：浅色回答把石板 `fg` 压深到 8:1、问题保持原生 `fg`；深色回答取画布 `fg`、问题从 `grey2` 出发，只在某档压不过 4.5 时向 `fg` 微暖（hard 保留 `#9DA9A0`，medium / soft 为 `#a0aba1` / `#b0b3a4`）。两档都是「问题淡一档但仍过 AA、答案更强、胶囊与对勾共用一对 AA 色」。

### 58.3 取值（六档）

| 变体 | 卡面 | 边 | 答案墨 | 字 / 卡 | 问题墨 | 字 / 卡 | 胶囊底 / 字 | 字 / 胶囊 | 胶囊 / 卡 | 虚线 / 卡 | 卡 / 气泡 |
|---|---|---|---|---:|---|---:|---|---:|---:|---:|---:|
| light·hard | `#FFFBEF` | `#d8e2b5` | `#445057` | 8.02 | `#5C6A72` | 5.40 | `#d1deac` / `#505d24` | 5.03 | 1.38 | 1.54 | 1.16 |
| light·medium | `#FDF6E3` | `#d6dfb0` | `#434d54` | 8.02 | `#5C6A72` | 5.18 | `#cfdba8` / `#4e5b25` | 5.04 | 1.36 | 1.50 | 1.14 |
| light·soft | `#F3EAD3` | `#ced7a7` | `#3c464d` | 8.05 | `#5C6A72` | 4.66 | `#c8d49f` / `#4a5627` | 5.04 | 1.31 | 1.44 | 1.13 |
| dark·hard | `#2f3839` | `#4c594a` | `#D3C6AA` | 7.12 | `#9DA9A0` | 4.94 | `#36413d` / `#bdc395` | 5.76 | 1.13 | 1.83 | 6.01 |
| dark·medium | `#354040` | `#505f4f` | `#D3C6AA` | 6.34 | `#a0aba1` | 4.51 | `#3c4944` / `#bdc395` | 5.12 | 1.14 | 1.75 | 5.36 |
| dark·soft | `#3b4747` | `#556455` | `#D3C6AA` | 5.71 | `#b0b3a4` | 4.51 | `#42504b` / `#bdc395` | 4.60 | 1.14 | 1.69 | 4.82 |

- 浅色：答案 = `fg` 向 `#2B3339` 走到 8:1（`CHAT_BUBBLE_LIGHT_ANSWER_INK_FLOOR`）；问题 = 原生 `fg`（hard / medium 5.40 / 5.18，light·soft 的 4.66 就是该档画布上限）；胶囊底 = `bg_green` → `statusline1` 35%，字 = 调色板绿向 `#2B3339` 走到 5:1；虚线 = `bg_green` → `statusline1` 50%；边沿用气泡的 hairline（`bg_green` → `statusline1` 28%）。
- 深色：卡面 = `bg0` → `bg_green` 40%（`CHAT_BUBBLE_DARK_CARD_PAPER_MIX`）；答案 = `fg` 原值；问题 = `grey2` 起步，压不过 4.5 时向 `fg` 微暖（`CHAT_BUBBLE_DARK_CARD_QUESTION_FLOOR`）；胶囊底 = 纸片 → `bg_green` 55%，字 = 调色板绿向 `fg` 混 50%（`#bdc395`）；边 = 纸片 → 绿 24%；虚线 = 纸片 → 绿 30%。
- 全部由调色板派生（除 light 的两处 8:1 / 5:1 守卫锚点），调色板改动会让卡片跟着移动；测试把六档实测值钉在 `CARD_PINNED`。
- 字号与间距（同日第二轮）：问题 14px/1.55（回到 DSH 正文尺寸）、答案 14px/600、胶囊 11.5px/600、卡内边距 12px 14px、卡间距 8px；问题与答案的层级由墨色 + 字重 + 虚线承担。

### 58.4 结构

- `src/chat-bubble.js`：新增 `CHAT_BUBBLE_CARD_SHADOW`、`CHAT_BUBBLE_LIGHT_ANSWER_INK_FLOOR`、`CHAT_BUBBLE_LIGHT_CARD_PILL_MIX` / `_INK_FLOOR` / `_DASHED_MIX`、`CHAT_BUBBLE_DARK_CARD_PAPER_MIX` / `_ANSWER_FLOOR` / `_QUESTION_FLOOR` / `_BORDER_MIX` / `_DASHED_MIX` / `_PILL_MIX` / `_PILL_INK_MIX`；`chatBubbleRole()` 增加 `cardBg` / `cardBorder` / `cardShadow` / `cardAnswer` / `cardQuestion` / `cardPillBg` / `cardPillInk` / `cardDashed`；`walkInkToFloor()` 把原来的 `guardBubbleInk()` 泛化（气泡墨、卡答案墨、卡问题墨、胶囊字共用一条 1% 步进）。
- 变量表新增 8 个 `--everforest-qa-*`；共享规则从 6 条变 14 条（新增：`[data-question-reply] [class*="_bubble"]:not([class*="_bubbleWidth"]):has(dl)` 的 10px padding、`dl > div` 卡面、`dl > div + div` 8px 间距、胶囊、胶囊圆点、问题 14px、回答行（flex + 虚线 + 14px/600 + 答案墨）、`dd::before` 对勾）。没有 `!important`，全部规则锚在 `[data-question-reply]` 下；普通气泡与命令回显不受影响。
- 卡内问题继续走 DSH 自己的层级：卡片把 `--dsw-alias-label-secondary` 重指向 `--everforest-qa-question-ink`，`dt` 仍吃这个 token；胶囊和问题 span 用结构性选择器（`dt > span:not(:last-child)` / `span:last-child`）区分，不依赖构建哈希。对勾用 `dd::before` 的 `content: '\2713'`，不改 DOM。

### 58.5 验证

- `node --test` 411/411；`palette` / `build` / `contrast` 三项 `--check` 全绿；`docs/reference/contrast.md` 重新生成（新增 §2s / G29，§2m 补了「卡内墨由 G29 负责」一句）。
- 真实 DSH 前端 CSS harness（`.tmp/qa-plan-a/preview-<scheme>-<strength>.html`，用 `QuestionReplyView` / `UserMessageBubble` 的原始类名与模块规则 + 已构建的 `chatBubbleStyles()` + token overlay）在 Chrome 里逐档渲染；实测计算值：light·hard 卡 `#FFFBEF` / 答案 `#445057` / 问题 `#5C6A72` / 胶囊 `#d1deac`+`#505d24`、气泡 padding `10px`、卡间距 `8px`、`dd` 顶部 `1px dashed`、对勾 17px 圆；dark·soft 卡 `#3b4747` / 答案 `#D3C6AA` / 问题 `#b0b3a4`；问题与答案均为 14px；自由文本回复仍是 DSH 的 `10px 16px`。
- 截图：`.tmp/qa-plan-a/shot-light-hard.png`、`shot-dark-soft.png`（深色档为「深绿纸片」第二轮结果）。

### 58.6 边界

- 深色深绿纸片对气泡 4.82–6.01:1、浅色奶油纸片对气泡只有 1.13–1.16:1，差得很远：浅色靠边和投影，深色本身就是一块更深的绿纸；这是两个 scheme 气泡明暗相反后的必然差异。
- 深色「字面 `bg_green` 纸片」被否在可读性上：中明度绿上深墨最多 4.3:1，dark·soft 的奶油 `fg` 只有 4.47:1，14px 两档正文无法同时过 AA；向画布压 40% 是折中，既保留绿色相又让两级文字都过门槛。若要更绿的卡面，需要接受正文对比下降或放大字号。
- 浅色卡对气泡的 1.13–1.16:1 只负责「看得出是纸片」，真正的分组感由 1px 绿边 + 投影 + 8px 间距承担；这是 Plan A 视觉的一部分，不单独设更重的底色。
- 深色胶囊对纸片只有 1.13–1.14:1 的台阶（浅色 1.31–1.38），胶囊主要靠 `#bdc395` 的字与 999px 圆角读出来；门槛因此把深色的胶囊台阶下限记到 1.10。
- 问题回到 14px 后与答案同字号，层级只剩「淡一档的墨 + 字重（400 vs 600）+ 虚线」——这是用户明确选择「回到 14px」后的剩余手段；light·soft 的问题墨 4.66:1 是本组最紧的一对，仍过 AA。
- `:has(dl)` 只用于把「有卡片列表」的气泡内边距压到 10px；不支持 `:has` 的宿主会自然退回 DSH 的 `10px 16px`，卡片本身不受影响。
- 跳过的问题（`dd` 里是「已跳过」文案）也会带对勾圆点——CSS 无法按文案分支；对勾在这里读作「已记录」而不是「已选择」，与卡片「回执」的语义一致。

## 59. 2026-12-08 深色问答卡改按方案 C「深潭冰川青蓝」（Gemini）

> 触发：用户继续看同一个 Gemini 对话。Gemini 先把深色配色实验室升级成「现状参考 + 5 套非黑卡 / 撞色与极性反转方案」，又在用户报错后重做成零外部依赖的纯原生版本；用户挑了方案 C，原话：「深色模式按方案 C · 深潭冰川青蓝 再改一版出来」。浅色档不动（§58 的奶油纸片保留，用户此前已确认「浅色模式的看着没问题」）。

### 59.1 方案 C 与「外框也换」

- 方案 C 的题眼是**冰川青蓝卡面 + 冰雾白问题 + 暖琥珀胶囊 + 草甸嫩绿回答**：深色问答卡离开「绿套绿」，用一块冷蓝纸片当第二层底色，同时把**问答回复气泡的外框**从强调绿降噪成低饱和暗苔绿，让蓝卡成为焦点。
- 与方案 A（§58）的关系：结构完全沿用——每对 `dl > div` 一张纸片卡、主题胶囊、虚线、对勾、14px 问题 / 14px·600 回答、气泡内边距 10px、卡内边距 12px 14px、卡间距 8px，全部不变；只换深色的颜色和「外框」。
- 只有**问答回复气泡**换外框：普通用户消息与 `/goal` 命令回显仍是 2026-11-10 的强调绿 `#A7C080` 配画布 `bg0` 墨。`[data-question-reply]` 下的 `_bubble` 由新增的 `--everforest-qa-outer-bg` / `--everforest-qa-outer-shadow` 重绘；该气泡内只有卡片列表、没有直接文字，换底不引入新的文字对比问题。
- 浅色档新增的四个变量只是把旧值重述一遍（帧底 = 气泡填充、帧亮边 = 气泡 hairline、对勾底 / 勾 = 胶囊对），计算值不变，纯为让共享规则不写 scheme 分支。

### 59.2 为什么钉住而不是派生

- 方案 C 的取值来自 Gemini demo 的手调 tokens（页面里导出为 `qaBubbleDarkTokens`），并不落在调色板混色上：例如卡面 `#3C5461` 比 `bg0` 向 `bg_blue` 混更接近钢蓝而不是青绿，外框 `#7F956B` 也不是 `#A7C080` 与某个档位画布的简单混色。
- 仓库此前的「派生优先」是为了让调色板改动带着卡片走；这里改成「已评审取值表 + 门槛反向校验」：`CHAT_BUBBLE_DARK_PLAN_C` 钉住三档的 `frame` / `card` / `question` / `answer` / `pillBg` / `pillInk` / `checkBg` / `checkInk`；边、虚线、框亮边仍由 demo 的 14% / 20% / 12% 叠加公式从这些值合成（`mix(card, #D6E4EA, ·)`、`mix(frame, #FFFFFF, ·)`），测试与 G29 都会重算并比对，钉的是「评审过的颜色」而不是「拼贴公式」。
- 唯一的偏离：demo 三档共用同一胶囊底 `#2D424D`，在 hard 的 `#30444F` 卡上只有 1.03:1（胶囊几乎消失）；hard 档单独压到 `#2A3D48` 保住 1.11:1 的台阶，胶囊字仍是 `#E5C787`（6.91:1）。
- 深色层次与方案 A 相反：方案 A 是「问题更淡、回答更亮」，方案 C 是「冰白问题是**最亮**一档、草甸绿回答是**饱和**那档」。G29 的深色分支因此从「问题必须比答案安静」改成「两档都要过 AA + 可见地分开 + 问题 L* 更高」；浅色分支仍保留方案 A 的「问题比答案安静」。

### 59.3 取值（深色三档；浅色见 §58.3）

| 变体 | 外框 | 卡面 | 卡 / 框 | 外框 / 画布 | 问题墨 | 字 / 卡 | 答案墨 | 字 / 卡 | 胶囊底 / 字 | 字 / 胶囊 | 胶囊 / 卡 | 对勾底 / 勾 | 虚线 / 卡 | 边 / 卡 |
|---|---|---|---:|---:|---|---:|---|---:|---|---:|---:|---|---:|---:|
| dark·hard | `#6D825B` | `#30444F` | 2.42 | 3.28 | `#D6E4EA` | 7.82 | `#C7E29E` | 7.17 | `#2A3D48` / `#E5C787` | 6.91 | 1.11 | `#4C6957` / `#C7E29E` | 1.65 | 1.41 |
| dark·medium | `#768B63` | `#364C58` | 2.42 | 3.35 | `#D6E4EA` | 6.92 | `#C7E29E` | 6.35 | `#2D424D` / `#E5C787` | 6.43 | 1.17 | `#4C6957` / `#C7E29E` | 1.59 | 1.39 |
| dark·soft | `#7F956B` | `#3C5461` | 2.44 | 3.43 | `#D6E4EA` | 6.13 | `#C7E29E` | 5.62 | `#2D424D` / `#E5C787` | 6.43 | 1.32 | `#4C6957` / `#C7E29E` | 1.56 | 1.36 |

- 三级层次：外框对画布 3.28–3.43:1（是一块看得见的面板）→ 冰川卡面对外框 2.42:1（更暗的蓝纸，L* 比框低约 25）→ 卡内两级墨：冰白问题 6.13–7.82、草甸绿回答 5.62–7.17。边 / 虚线 / 框亮边分别是卡面加 14% / 20% 冰白与框色加 12% 白，比值 1.36–1.41 / 1.56–1.65 / 1.19–1.24，都是「看得见但不抢戏」。
- 对勾是 17px 的 `#4C6957` 圆底 + `#C7E29E` 勾（4.27:1）。它低于 14px 文本的 AA 4.5，因此按**装饰性图形**走 WCAG 非文本 3:1——「已记录」的语义由旁边 14px·600 的答案文字承担。浅色档对勾仍与胶囊共用一对（5.03–5.04:1）。
- 问题与答案同为 14px；深色两档墨彼此的对比只有 1.09:1（L* 差约 3.2），层级靠**色相**（冰白 vs 草甸绿）+ 字重（400 vs 600）+ 虚线区分——这正是方案 C「问题白、回答绿」的意图。

### 59.4 结构

- `src/chat-bubble.js`：删除 `CHAT_BUBBLE_DARK_CARD_PAPER_MIX` / `_BORDER_MIX` / `_DASHED_MIX` / `_PILL_MIX` / `_PILL_INK_MIX`；新增 `CHAT_BUBBLE_DARK_PLAN_C`（三档 token 表）、`CHAT_BUBBLE_DARK_CARD_ICE`、`CHAT_BUBBLE_DARK_CARD_RIM_MIX`、`CHAT_BUBBLE_DARK_CARD_DASHED_MIX`、`CHAT_BUBBLE_DARK_FRAME_RIM_MIX`；保留 `CHAT_BUBBLE_DARK_CARD_ANSWER_FLOOR` / `_QUESTION_FLOOR`。
- `chatBubbleRole()` 增加 `cardCheckBg` / `cardCheckInk` / `cardOuterBg` / `cardOuterShadow` 四个 role；深色从 `CHAT_BUBBLE_DARK_PLAN_C[strength]` 取 base 色再合成边 / 虚线 / 亮边，浅色复用气泡自身填充 / hairline 与胶囊对。
- 变量表新增 4 个 `--everforest-qa-*`（`-outer-bg`、`-outer-shadow`、`-check-bg`、`-check-ink`）；规则仍是 14 条：复用「`[data-question-reply] …:has(dl)` 气泡 10px padding」那条，追加 `background-color` / `box-shadow`，`dd::before` 对勾改读对勾对。没有 `!important`，所有规则仍锚在 `[data-question-reply]` 下。
- 深色的引用（`[data-quote-preview]`）、文件胶囊、`::selection` 语言全部不动：它们仍按强调绿气泡的 `--everforest-bubble-fill` 计算；普通用户气泡、命令回显、markdown 链接都不受影响。

### 59.5 验证

- `node --test` 411/411；`scripts/build.mjs -C`、`scripts/palette.mjs --check`、`scripts/check-contrast.mjs --check` 全绿；`docs/reference/contrast.md` 重新生成（§2s 的 G29 深色分支与表格改为 Plan C）。
- 浅色档不变式：逐档对比 `git show HEAD:src/chat-bubble.js` 与当前实现的 light role，`fill` / `ink` / `question` / `cardBg` / `cardBorder` / `cardAnswer` / `cardQuestion` / `cardPillBg` / `cardPillInk` / `cardDashed` 全部相等（新增字段分别等于旧填充 / 旧 hairline / 胶囊对）。
- 真实 DSH 前端 CSS harness（`.tmp/plan-c/before/` 与 `.tmp/plan-c/after/`，同一份 `QuestionReplyView` / `UserMessageBubble` 类名与模块规则 + 两版 `chatBubbleStyles()` + token overlay）在 Chrome 里逐档渲染；计算值实测：dark·soft 外框 `rgb(127, 149, 107)`、卡面 `rgb(60, 84, 97)`、问题 `rgb(214, 228, 234)`、答案 `rgb(199, 226, 158)`、胶囊 `rgb(45, 66, 77)` / `rgb(229, 199, 135)`、对勾 `rgb(76, 105, 87)` / `rgb(199, 226, 158)`，气泡 padding `10px`、帧亮边 `inset 0 0 0 1px rgb(142, 162, 125)`；问题与答案均 14px。
- 对比截图：`.tmp/plan-c/compare/plan-c-dark-soft.png` / `-medium.png` / `-hard.png`（左「当前 · 方案 A 深绿纸片」、右「方案 C · 深潭冰川青蓝」），素材在 `.tmp/plan-c/shots/`。

### 59.6 边界

- 方案 C 的深色取值是**钉住的评审值**，调色板若大改，卡面不会自动跟着移动；这是为「忠实于用户看过并选中的效果」做的取舍，由 G29 反向校验、测试钉住六档实测值，改色必须同时改表。
- 深色只有问答气泡换外框，所以同一屏里普通用户气泡是亮绿、问答气泡是暗苔绿；这是方案 C demo 的构图（外框降噪让蓝卡成为焦点），不是漏改。若以后想统一，需要把整个用户气泡层一起换色并重跑 G7b / G23。

## 60. 2026-12-13 rc.1 真机复核：时间线面板改主题绿 + 运行中会话的两处标记漂移

> 触发：§12 的 0.3.0-rc.1 复核收尾后，用户贴了两张真机截图（「时间线」侧边栏的「报告」标签与层级顶栏被红框圈出；暗色档会话列表里一条被 hover 的运行中对话），原话：「这个问题你看漏了，切换到其他对话，再hover正在进行中的对话，颜色显示不对。」「新增的时间线侧边栏，这些蓝色应该改成主题绿色。」两处都复现、都定位到根因，代码级证据见下。

### 60.1 时间线面板的两个蓝：`dsh-timeline` 自己的两个 token

- 0.3.0-rc.1 新增插件 `dsh-timeline`（「时间线」右侧边栏，`src/client/timeline.css`，全局类名不哈希）。它自带的强调色只走两个变量，而这两个变量在本主题里都解析成蓝色：
  1. `--dsw-alias-link` —— 选中的标签 `.timeline-tabs > button[aria-selected=true] { color }` 与它的 2px 下划线（`::after` 画 `currentColor`）、「现在」刻度线 / 文本（`.timeline-now`）、按下的播放按钮（`.timeline-task-action[aria-pressed=true]`）、`add-level` 的 hover，以及它自己画的每个焦点环（`outline: 2px solid var(--dsw-alias-link)`）。本主题的 `--dsw-alias-link` 是调色板蓝（`fg.blue`，`#3A94C5` / `#7FBBB3`），也就是正文 / markdown 链接用的那支墨。
  2. `--dsw-alias-chart-messages` —— 报告的**层级 0** 标记（`.dsh-timeline [data-level="0"] { --timeline-level }`），落到批复页的 3px 顶栏（`.timeline-summary:has(.timeline-detail-header) { border-top: 3px solid var(--timeline-level) }`）、层级圆点与带底色的报告链接。DSH 把它映射到 `--dsw-static-blue-450`，本主题的静态阶再把它解析成同一支蓝（浅色档 `#3C95C5`）。截图里那根蓝条就是它：标题写「层级 1」= `report.level + 1`，`data-level` 实际是 0。
- 两个取色与真机截图逐位吻合（截图标签 `#3A94C5`、顶栏 `#3C95C5`）；用真样式表 + 插件 token 叠层搭的 harness 读计算值也一致：`data-level=0` 的 `border-top-color: rgb(60, 149, 197)`。
- 只改**面板作用域内的变量**，不重指全局 `--dsw-alias-link`：那支蓝是正文与文件链接的既定墨色，全局改绿会连带改掉 markdown 链接。新 sheet `src/timeline-panel.js` 在 `schemeScope` 后面挂 `.dsh-timeline` / `.timeline-dock` 两个根（`timeline-dock` 是输入框上方那条进度坞，同一套 token），只写两行自定义属性，规则、焦点环、`color-mix()` 派生全部自动跟随。

### 60.2 时间线面板的取值与对比度

| 变体 | `--dsw-alias-link`（文字 / 线 / 焦点环） | 对画布 | `--dsw-alias-chart-messages`（层级 0） | 对画布 |
|---|---|---:|---|---:|
| light·hard / medium / soft | `#8DA101` | 2.81 / 2.69 / 2.42 | `#93B259` | 2.32 / 2.22 / 2.00 |
| dark·hard / medium / soft | `#A7C080` | 6.88 / 6.23 / 5.62 | `#A7C080` | 6.88 / 6.23 / 5.62 |

- 文字侧取**调色板文字绿** `fg.green`：它与侧栏目录名、运行中标题、转圈图标同一支绿（§42 / §49 / 2026-11-08 的目录名评审），浅色档 2.42–2.81:1 是这套浅色调色板的既有取舍（§2h 的 G18 已按 2.3 钉住），深色档是 5.62–6.88:1 的 AA 对。
- 层级 0 取**交互强调绿** `statusline1`（`#93B259` / `#A7C080`）：层级 1 走 `--dsw-alias-state-success-primary`，本主题已经是文字绿 `#8DA101`，层级 0 若也取文字绿两级就同色；浅色档因此多一支绿。深色档两档同为 `#A7C080`（上游深色只有一支绿），测试显式钉住这条差异。
- 焦点环跟着变量走：`outline-color` 由 `focus.css` 的 `:focus-visible` 定义，timeline.css 自己的 `outline: 2px solid var(--dsw-alias-link)` 也会读到新值，所以面板内不再有蓝环。

### 60.3 运行中会话：标题在 hover 时整块消失

- 现象：暗色档里把鼠标移到「进行中」的会话行上，标题（绿字 + 扫光）整个不见了，只剩行底色 `#475258` 与左侧转圈、右侧按钮；行底色本身是对的（`--dsw-alias-interactive-bg-hover`，本主题 `alpha(bg4, 0.5)` 叠在侧栏上是 `#475258`，与截图逐位一致）。
- 根因是 0.3.0-rc.1 把会话标题换成了 `MarqueeText`：`<span class="…text …title"><span class="…travel">文字</span></span>`，并在 hover 时给内层 `travel` 加 `transform: translateX()` 跑马灯（`dsh-client-ui-primitives` 的 `Marquee.module.css` + `Rows.tsx` 的 `useHoverMarquee`）。被 transform 提升成独立图层的子元素不再参与父级的 text-clip 遮罩，而 §42 的扫光是 `color: transparent` + `background-clip: text` 打在**标题单元**上——遮罩被裁成空，字就是透明的。0.2.2-rc.5 的文字直接在该 span 里、伪滚动只改 `scrollLeft`，所以没有这个问题。
- 修法：把三条共享规则（常亮绿兜底 / `@supports` 扫光 / reduced-motion）的目标从「标题单元」扩成「标题单元 + 内层墨层」：新增 `RUNNING_SESSION_TITLE_INK = ${RUNNING_SESSION_TITLE} > [class*="travel"]`（`DSH_ANCHORS.marqueeTravel`），裁切与渐变同时写在内层，字形移动时自带背景。0.2.x 没有这层 span，第二个选择器不命中，行为与旧版完全一致。
- 副作用：`background-size: 260% 100%` 现在按**文字宽度**而不是单元格宽度算，可见区内的扫光节奏会略快；这是为「hover 时不消失」付的代价，观感在真机截图上仍是同一条扫光带。

### 60.4 运行中会话：转圈图标的选择器在同一轮里失效

- 同一张截图里环是灰的：0.3.0-rc.1 把 `StateDot(state="ongoing")` 从 `<svg data-state="ongoing">`（两支 `stroke: currentColor` 的圆）改成 HTML 环 `<span class="…spinner" data-state="ongoing">`（`spinnerTrack` / `spinnerRotor` / `spinnerClip` / `spinnerArc`，靠 `border: … solid currentColor` 上色）。§49 的选择器 `… svg[data-state="ongoing"]` 于是彻底落空，环一直是 `label-tertiary`（暗色 `#959887`）。
- 修法：`RUNNING_SPINNER` 去掉 `svg` 限定，改成 `… [data-state="ongoing"]`。两代标记靠同一个 data 属性命中，`color` 一项同时染环与弧，几何仍归 DSH。选中行不受影响（§15 的实色带另有 `[data-state="ongoing"]` 墨色规则，本来就是属性锚点）。

### 60.5 验证

- harness（`.tmp/r2/timeline-harness-light|dark-*.html`：ui-theme 的 `base` / `design-platform` / `focus` 三张真表 + 真 `timeline.css` + 插件 token 叠层 + 新 sheet + 手搭的面板 DOM）逐档读计算值：面板内蓝色元素 0 个；浅色档标签 / 下划线 / now 线 / 按下按钮 `rgb(141, 161, 1)`、层级 0 `rgb(147, 178, 89)`、层级 1 `rgb(141, 161, 1)`；深色档全部 `rgb(167, 192, 128)`。
- 行 harness（`.tmp/r2/harness/gen-row.mjs`：rc.1 真标记 + 插件**真实**产物 `runningTitleStyles()` / `runningSpinnerStyles()`）逐档量标题区字形像素：修复前 hover 行 **0** 像素（与截图一致），修复后 **551** 像素、主色 `#A7C080`；转圈环在两行都是 `#A7C080`。横向对照：把内层墨层的渐变手动去掉，hover 行又回到 0 像素——机制因此闭合。
- 门禁：`node --test` 420/420（新增 `tests/timeline-panel.test.mjs` 6 例 + `tests/running-title` 的内层选择器断言 + `tests/running-spinner` / `integration` 的锚点更新）；palette / build / contrast / token-inventory 四项 `--check` 全绿。

### 60.6 边界与观察

- 时间线面板只改这两个 token；`--dsw-alias-trajectory-accent`（蓝色，`dsh-client-ui-trajectory`）与输入框里的上下文构成条（`ContextMeter` 的 `chart-messages` / `chart-tools` / `chart-system` 三段）仍按主题的调色板蓝 / 紫 / 灰显示——它们是**数据可视化**配色，不是一个强调面；用户没提，本轮不动。
- 会话悬停卡的纸面（`--dsw-alias-hovercard-bg` = `surface(p, 2)`，暗色 `#434F55`）与 hover 行的合成底色 `#475258` 只差 1.03:1，浮卡贴着被 hover 的行弹出时会「融」进去。这是既有取值（§53）与 0.3.0-rc.1 行 hover 的真实值撞车，不是本轮引入；要修需要重新选一档暗色纸面（并重跑 §53 的对比度断言），留作待定项。
- 匿名登录页仍属接受边界（不加载 Client boot，拿不到 token）。
- 深色问题的对比（6.13–7.82）高于答案（5.62–7.17）：这是方案 C 的刻意反转，不是层级事故；G29 的深色分支已按此改写并注释。浅色仍是方案 A 的「答案更强」。
- 胶囊在 hard 档的偏离（`#2A3D48`）是 demo 平铺取值的修正：原值在 `#30444F` 卡上只有 1.03:1，胶囊会消失；修正后 1.11:1，仍低于浅色的 1.31–1.38，属于深色档「胶囊靠字 + 圆角读出来」的既有取舍（§58.6）。
- 对勾按非文本 3:1 而不是 4.5:1：它是 `dd::before` 的装饰字符，真正的语义在答案文字里；若以后把对勾换成承载信息的图标，需要把门槛抬到 4.5 并调整 `#C7E29E` 或圆底色。
- 结构层面仍保留方案 A 的胶囊圆点与 `\2713` 字符（demo 里是纯文字胶囊 + SVG 勾）：本轮只改颜色，没有引入 demo 的结构差异。

## 61. 2026-12-26 0.4.0-alpha.1：CodeMirror 文件预览的语法配色

### 61.1 新预览不读 `--shiki-*`

0.4.0-alpha.1 的侧栏文件预览从旧的 `CodeBlock`（Shiki，读 `--shiki-*`）切换到 `dsh-client-ui-code-viewer` 的 CodeMirror 6。它在 `editor.ts` 用两个 `HighlightStyle.define(...)` 写死了 GitHub Light Default / GitHub Dark Default 的语法色（foreground / keyword / entity / constant / string / variable / tag / comment / invalid）：`syntaxHighlighting(dark ? githubDarkHighlightStyle : githubLightHighlightStyle)` 只切换这两套字面量，不走 `--dsw-*` / `--shiki-*`，所以升级后文件预览的语法跨度会保持 GitHub 配色。

这些 span 的类名不是普通 CSS-module 本地名，而是 CodeMirror `StyleModule.newName()` 的全局计数（`ͼ1`、`ͼ2`…）。harness 读 0.4.0-alpha.1 真实 bundle 得到的顺序如下（中间跳过的类留给 font-weight / italic / line-through）：

- light：`ͼ5` keyword、`ͼ6` entity、`ͼ7` constant、`ͼ8` heading、`ͼ9` string、`ͼa` link、`ͼb` variable、`ͼc` tag、`ͼd` comment、`ͼe` invalid、`ͼf` foreground；`ͼg` / `ͼh` / `ͼi` 是 strong / emphasis / strikethrough。
- dark：`ͼj`–`ͼt` 按同样顺序；`ͼu` / `ͼv` / `ͼw` 是 strong / emphasis / strikethrough。

### 61.2 角色映射与色值

新增常驻样式表 `src/code-viewer.js`。11 个角色都取 Everforest 调色板的 `fg` 字段（同一 scheme 的 hard / medium / soft 同值），重叠的角色与既有 Shiki 层同字段：

| CodeMirror 角色（GitHub 分组） | light / dark 类 | `fg` 字段 | light 色值 | dark 色值 | 对应既有 Shiki |
|---|---|---|---|---|---|
| keyword | `ͼ5` / `ͼj` | blue | `#3A94C5` | `#7FBBB3` | keyword |
| entity | `ͼ6` / `ͼk` | green | `#8DA101` | `#A7C080` | function |
| constant | `ͼ7` / `ͼl` | purple | `#DF69BA` | `#D699B6` | constant |
| heading | `ͼ8` / `ͼm` | purple | `#DF69BA` | `#D699B6` | constant（保留 DSH 的 bold） |
| string | `ͼ9` / `ͼn` | yellow | `#DFA000` | `#DBBC7F` | string |
| link | `ͼa` / `ͼo` | headerBlue | `#5A93A2` | `#5A93A2` | link（下划线仍由 DSH 画） |
| variable | `ͼb` / `ͼp` | orange | `#F57D26` | `#E69875` | parameter |
| tag | `ͼc` / `ͼq` | aqua | `#35A77C` | `#83C092` | 无 |
| comment | `ͼd` / `ͼr` | grey1 | `#939F91` | `#859289` | comment |
| invalid | `ͼe` / `ͼs` | red | `#F85552` | `#E67E80` | 无（语义红） |
| foreground | `ͼf` / `ͼt` | fg | `#5C6A72` | `#D3C6AA` | foreground |

样式表只改 span 的 `color`（`strong` / `emphasis` / `strikethrough` 三个类完全不碰）。每条规则以 `CHROME_SCOPE` + `.cm-editor .cm-content .<class>` 锚定，并同时列出 light / dark 的类名；色值来自两个 scheme 变量块（`schemeVarBlocks`，变量前缀 `--everforest-code-viewer-*`）。选择器特异性高于 CodeMirror 的单类规则，所以不靠 `!important`，也与色彩模式无关。编辑器自身的底色 / 选区 / 查找栏 / diff 条纹 / gutter 本来就由 DSH 的 `editorTheme` 读 `--dsw-*`，不动。

### 61.3 验证与边界

- 浏览器 harness（Chrome DevTools MCP；加载 DSH 自带 `dsh-client-ui-code-viewer/lib/client.editor.js`，只 stub `languageForPath` 与 `CODE_HIGHLIGHT_EXTENSIONS`，以 TypeScript 样本渲染）：挂上生成样式并设置 `data-everforest-light/dark` 后，light 的 keyword `rgb(58, 148, 197)`、entity `rgb(141, 161, 1)`、constant `rgb(223, 105, 186)`、string `rgb(223, 160, 0)`、link `rgb(90, 147, 162)`、variable `rgb(245, 125, 38)`、tag `rgb(53, 167, 124)`、comment `rgb(147, 159, 145)`、invalid `rgb(248, 85, 82)`、foreground `rgb(92, 106, 114)`；dark 依次为 `rgb(127, 187, 179)`、`rgb(167, 192, 128)`、`rgb(214, 153, 182)`、`rgb(219, 188, 127)`、`rgb(90, 147, 162)`、`rgb(230, 152, 117)`、`rgb(131, 192, 146)`、`rgb(133, 146, 137)`、`rgb(230, 126, 128)`、`rgb(211, 198, 170)`。11 类 × 2 scheme 均等于调色板值。
- 对比度（在 `--shiki-background` 上）：light 1.86–5.26:1、dark 3.86–9.39:1。多数角色与既有 `--shiki-token-*` 或语义色同值同底，属于既有的调色板取舍，不新增对比度门槛；最弱仍是 light·soft 的 yellow 1.86 与 dark·soft 的 headerBlue 3.86。
- 测试：新增 `tests/code-viewer.test.mjs` 4 例（钉住 22 个生成类名、六档 palette 映射、样式表结构 / 作用域 / 无 `!important`）；`tests/integration.test.mjs` 增加常驻样式表挂载断言并把 `<style>` 总数从 21 改为 22。`node --test` 424/424，palette / build / contrast / token-inventory 四项 `--check` 全绿。
- 脆弱点：`ͼ*` 是 CodeMirror 运行时生成的编号，不是稳定契约。DSH 改动 GitHub 高亮规则的顺序、数量或 CodeMirror 高亮的调用顺序，编号就会移位；此时规则不命中，最坏只是文件预览回到 GitHub 默认色，不会破坏其它表面。需要重跑 harness、更新 `CODE_VIEWER_SYNTAX_CLASSES` 与测试钉值。harness 与提取脚本在 `.tmp/rc40/`（本地留档、不入库）。全仓还有 `dsh-experimental-inspector` 的 devtools chunk 也带 CodeMirror（`lib/devtools/chunks/codemirror-*.js`），但它在底部面板的 iframe 首次展开时才加载，iframe 有独立的 `window` / `StyleModule` 计数器，不会消耗主页面的类名编号；harness 未发现其它主文档 CodeMirror 实例。
- 范围边界：未做整窗截图取色（Web 端 Chrome 需登录，cua 授权超时）；0.4.0-alpha.1 的其它新界面（worktree、连接器等）只确认引用 token 集合与 rc.1 相同，未逐屏目检。

## 62. 2026-12-29 按工作区树模式的状态聚合（Issue #1 方案 B）

### 62.1 需求与边界

- GitHub Issue #1（watalo）：多级工作区里同时开长任务会话，折叠一级工作区后想一眼看出哪个折叠块里还有待确认 / 运行中 / 已完成未查看的会话；同时在运行的会话行本身也加底色。
- 用户选方案 B「折叠显底，展开退静」，树模式的整行底色与折叠逻辑只作用于**按工作区树**；「按工作区」平铺模式随后也追加了计数托盘，并在 2026-12-30 补上同样的折叠行底色（见 §62.7）；「单列表」保持原样。折叠行整行底色取最高优先级状态（待确认 > 运行中 > 已完成未查看）；右侧随后按方案 1「彩色行底 + 统一画布小托盘」显示待确认 / 运行中 / 已完成未读三个分类计数（为 0 不显示，详见 §62.6）。展开的父行始终退静，只由子行或可见会话行承担提醒。`test.html` 的 B 样张里「有隐藏子状态也显底」并未实现，本轮同样不做；行底色仍只表达主状态，次要状态只出现在计数托盘里，不参与整行底色。
- 折叠行的底色 / 折叠规则在 `groupBy === 'workspace-tree'` 与 `groupBy === 'workspace'` 下都生效（平铺只统计自身会话）；运行中会话行底色与标题覆盖只在 `groupBy === 'workspace-tree'` 生效（DSH 的 `flat` 值表示单列表，不启用任何计数）；`<html>` 分别写 `data-everforest-workspace-tree="on"` 与 `data-everforest-workspace-flat="on"` 作为对应 CSS 作用域。分组状态从 DSH 的 localStorage 视图存储 `dsh.workspace.view.vN` 读取（取最高的可解析版本，未知 / 缺失时不启用）；存储变化由每 500 ms 的轮询、`storage` 事件与侧栏 DOM 的 `MutationObserver` 触发同步，模式切换时重新聚合。

### 62.2 为什么不能纯 CSS

- DSH 折叠工作区时把子工作区与会话整棵卸载：`ui-workspace` 的 `deriveGroups` 在未展开时返回空 `sessions`，`renderGroup` 也不会渲染 `childRows`。因此折叠行在 DOM 里没有 `[data-state]` 后代，`:has()` 看不到任何状态。
- `src/workspace-tree.js` 通过 `client-entry.js` 软注入 `workspaces`、`sessions`、`uiSession`、`uiSession:sessionStatus` 四个 DSH 客户端服务：从 `workspaces.list` 取工作区路径 / 成员 / 归档集，从 `sessions.list` 过滤已归档、子代理、旁路与空白会话，从 `sessionStatus` 取 `pendingInteraction` / `running` / `completionUnread`。父级关系照 `ui-workspace` 的规范路径包含规则（最长注册祖先，大小写敏感），递归汇总到每个工作区与 `未分组`；`completionFailed` 的未读会话仍按「已完成未查看」计入（没有独立的错误底色）。
- 聚合结果写工作区行的 `data-everforest-workspace-status` / `data-everforest-workspace-count`，并在行尾追加一个由本模块创建的计数托盘（不交给 React 渲染，详见 §62.6）。未注入托盘时，折叠行的点 / 转圈 / 总数仍由 `::before` / `::after` 伪元素兜底（`order: 1` / `order: 2` 排在行内按钮之后）。树模式 CSS 只让折叠态（`[aria-expanded="false"][data-everforest-workspace-status]`）显示托盘与底色；展开时标记仍在，但样式不再匹配，托盘默认 `display: none`。平铺工作区模式只显示托盘、不铺行底（§62.7）。
- 服务缺失、存储不可读或聚合抛错时全部静默降级（只保留默认主题）；卸载时移除 `<html>` 标记、行属性和定时器 / 观察器 / 监听器。

### 62.3 配色与可读性

- 新增 `rowOngoing` / `rowOngoingHover` 两个 color-mode 角色：取 palette 的 `bg_green`，浅色档向 `fg.green` 加深到与侧栏分开并让 `label-primary` 守住 4.5:1；深色档沿用 `bg_green`（与样张一致）。light·soft 的奶油侧栏让 `bg_green` 距离侧栏只有 0.04 L*，因此照既有 warning / done 行的先例改用白色锚的 `fg.green` 淡染，走该档自己的 4.2 / 4.1 下限（`#dee4b5` / `#dde3b3`）。该角色只为树模式的运行中会话行与折叠行提供底色，非树模式不应用。
- 折叠行文字、文件夹 / 箭头与计数改用 `label-primary`（深色待确认行用 `label-primary-inverted`），不再沿用绿色目录名：实测浅色绿字压在新底色上只有 2.07–2.38:1，hover 低至 1.88，比目录名在纯侧栏上的 2.35–2.68 更差。折叠状态点按各自底色守卫到 3:1（浅色待确认 / 完成点由 `dotWarn` / `dotDone` 向墨色混到门槛，深色待确认直接取反白深墨）。
- 运行中会话行的绿色扫光标题和绿色 spinner 在新底色上重算：浅色 hard / medium 的调色板绿与新底色仍过 G24 的 2.3 / 4.1，保留原色；light·soft 与深色三档按 G24 / G25 的既有门槛向黑 / 白混到达标（light·soft 静止 `#899c01`、光带 `#626f01`；深色静止 `#bace9c` / `#bbce9d`、光带 `#f3f7ee`）。同一条 `running-title` 规则通过被覆盖的 `--everforest-running-title-rest/band` 变量取色，spinner 用 `--everforest-wt-ongoing-dot`；只有树模式且运行中的非选中行受影响，选中行仍走 `active-session` 的实色强调带（实测 light·hard 为 `rgb(147, 178, 89)` 底 + `rgb(255, 251, 239)` 墨）。
- 对比度门禁：`scripts/check-contrast.mjs` 的 G13 纳入两行新角色，新增 G30 逐档检查折叠行墨 / 底色、状态点、计数托盘墨 / 画布与三枚标记、运行标题静止 / 光带与 spinner（浅色 2.3 / 4.1，深色 4.5 / 7.0），并重新生成 `docs/reference/contrast.md` §2f / §2t。

### 62.4 验证

- 单测：新增 `tests/workspace-tree.test.mjs`（持久化读取 / 路径包含 / 状态优先级 / 聚合 / 角色与对比度 / 样式表结构 / 行标注 / 控制器模式切换与清理）；更新 `tests/color-mode.test.mjs`（两个新角色、底色来源与 light·soft 例外）与 `tests/integration.test.mjs`（新增常驻样式表、effect 标签、注入顺序与样式表计数）。`node --test` **439/439**（含 §62.6 追加的托盘断言）；palette / build / contrast 三项 `--check` 全绿。
- 真实 DSH 0.4.0-rc.1 桌面端（2026-12-29）：在 `H:\workspace\_everforest_tree_e2e` 建 `project` / `api` / `v2` / `web` / `other` 五个嵌套目录并加入工作区，切到按工作区树；通过 DevTools Console 读真实 DOM 与 `getComputedStyle`：`data-everforest-workspace-tree="on"`，`project` 汇总 `warning/3`、`web` 折叠 `warning/1` 底色 `rgb(251, 234, 192)`、`api` 折叠 `ongoing/2` 底色 `rgb(232, 236, 193)` 且 `::before` 动画为 `everforest-workspace-status-spin`、`v2` 折叠 `done/1` 底色 `rgb(220, 236, 233)`、`::after` 计数分别读出 `"3"` / `"1"` / `"2"` / `"1"`；运行中的 api 会话非选中行底色 `rgb(232, 236, 193)`，选中时回到 `rgb(147, 178, 89)`；打开 v2 未读会话并让主窗口聚焦后，`done` 标记实时消失、`project` 从 `warning/3` 变为 `warning/2`、`api` 从 `ongoing/2` 变为 `ongoing/1`。截图留在 `.tmp/dsh-*.png`（本地，不入库）。
- 模式回归：切到「按工作区」后 `<html>` 标记为 `null`、带状态标记的工作区行数 `0`、折叠的 `web` 行透明且伪元素 `content: none`、运行中会话行背景透明；切到「单列表」同样为 `null` / `0`；切回「按工作区树」后标记与底色恢复（`on`、`marked` 计数、`rgb(232, 236, 193)`）。测试后停止长任务、归档三个测试会话、删除五个测试工作区与临时目录，侧栏恢复原有工作区列表；「按工作区树」分组保留为当前视图。
- 追加方案 1 实测（2026-12-29 晚，真实 DSH 0.4.0-rc.1 窗口，使用当时已有工作区，没有新建或改名任何工作区 / 会话）：`test2` 折叠（`done:1`）行底 `rgb(220, 236, 233)`、托盘 `rgb(255, 251, 239)`；`test1` 折叠（`warning:2 done:1`）行底 `rgb(251, 234, 192)`、托盘内橙点 2 | 蓝点 1；展开 `test1` 后托盘 `display: none`、行底透明、`::before/::after` 为 `none`，收起恢复；当时展开的 `personal`（`warning:2 done:2`）与 `dsh-everforest`（`ongoing:1`）托盘均 `display: none`。切到「按工作区」`groupBy=workspace`、html 标记 `null`、`marked=0` / `islands=0`，切回「按工作区树」`marked=4` / `visible=2`。六档静态样张（`.tmp/build-wt-island-harness.mjs` 生成）在真实 Chrome 逐档核对：折叠行托盘 `display: flex`、底色 = 各档 bg0、数字 = 各档 label-primary、三态标记尺寸 / 颜色 / 动画正确、行底 = 主状态 fill；展开行托盘 `display: none`。

### 62.5 边界与后续

- 运行中仅来自 running 子代理目录、而父会话自身 `running` 为 false 的情况不在公共状态表内，本轮不聚合（父会话的活动通常置 `running`；若 DSH 改变这一事实需补 `subagentCatalog` 聚合）。
- 失败未读按「已完成未查看」计入；已归档会话的未读与状态按 DSH 的隐藏规则排除；空白会话、子代理 / 旁路会话不参与。
- 折叠行现在显示三个分类计数（§62.6）；总数是三项之和，不再单独显示。为 0 的状态不渲染，所以单一状态的行只看到一个计数。计数的可访问名称按 `<html lang>` 在中文 / 英文之间切换（`待确认 2，运行中 1，已完成未读 1` / `Waiting 2, Running 1, Unread 1`），不依赖可选的宿主 locale 服务。
- 状态聚合依赖 DSH 的客户端服务与视图存储键名；DSH 升级若改字段或持久化前缀，新样式因 html 标记不置位而不生效，不会破坏原主题；升级回归需同步检查 `src/workspace-tree.js` 的读取与聚合字段。

### 62.6 2026-12-29 追加：折叠行按状态分别计数（方案 1：彩色行底 + 统一画布小托盘）

- 反馈：折叠行只有「主状态 + 活跃总数」，看不出待确认 / 运行中 / 已完成未读各自多少。聚合层原本就分别算出 `warning` / `ongoing` / `done`，缺的是展示与配色；用户挑的方案 1 要求保留整行状态底色，把三个计数统一放进一个画布色小托盘，不在彩色行底上再叠彩色胶囊。
- 实现：`workspace-tree.js` 在标记行末尾追加 `span[data-everforest-workspace-metrics]`（`role="img"`，`aria-label` 见 §62.5），内含 0–3 个 `span[data-everforest-workspace-chip]`（值 = 状态键，`aria-hidden`，只显示裸数字）。托盘默认 `display: none`；树模式与平铺工作区模式都只有折叠且带状态标记的行才显示，展开后标记属性仍在但不再匹配（§62.7）。行带 `data-everforest-workspace-breakdown` 指纹（如 `warning:2 done:1`），存在时关闭旧的 `::before` 点 / 转圈与 `::after` 总数，二者不会叠加；注入失败或行不接受子节点时去掉指纹、自动回退到旧样式。每次 `apply` 只在计数或语言变化时重建，未变化时复用同一组节点，避免 500ms 刷新导致 DOM 抖动。
- DOM 注入的安全性：托盘追加在 React 的 4 个静态子节点（folder / chevron / projectText / rowActions）之后；React 的插入、删除、更新只操作自己的 fiber 节点，不按 `children.length` 推断子节点；本模块用属性与自己的子节点做幂等同步，卸载 / 切出树模式时移除整组节点。`MutationObserver` 只看侧栏 childList，避免属性写回造成自激。
- 视觉：行底色仍是 `warning/ongoing/done` 的 `row*` 填充；托盘表面取 `--dsw-alias-bg-base`（bg0），圆角 9999px，1px 描边 = 画布向 `label-primary` 混 14%，`padding: 3.5px 7px`，`font-size: 11.5px/600`、`line-height: 1`、`tabular-nums`，数字用 `label-primary`（六档 4.66–8.15:1）。三个状态项共享：圆点 6.5px（待确认 / 已完成），运行中为 10px、1.75px 描边的旋转环（复用 `everforest-workspace-status-spin`，reduced-motion 下关闭动画）；相邻项之间 7px 间距 + 7px 内边距 + 1px 墨色 22% 的细分隔线。状态色只用于圆点 / 转圈：待确认 / 已完成沿用 `colorModeRoles()` 的 `dotWarn` / `dotDone`（已按画布 3:1 守卫），运行中用运行标题绿向黑 / 白混到画布 3:1（浅色三档因此略深于标题绿：`#879b01` / `#859701` / `#7d8f01`；深色三档与标题绿相同）。托盘 `pointer-events: none`，不拦截行点击 / 折叠。
- 对比度：G30 追加托盘墨 / 画布 ≥4.5（六档 4.66–8.15）与三枚标记 / 画布 ≥3（最弱 light·soft 3.02）；`docs/reference/contrast.md` §2t 增加两列。托盘描边与分隔线是装饰，不计入门槛。
- 边界：托盘始终用画布底，因而与行底的主状态色无关；深色三档的亮黄行底上，托盘是一个明显更暗的深色块（与方案 1 的 mock 一致）。如果未来出现 3 位数，托盘宽度会线性增加，但工作区标题有 `min-width: 0` + 省略号，不会被挤压溢出。计数仍然只统计每个会话的主状态，不重复计数。

### 62.7 2026-12-29 追加：按工作区平铺模式的工作区计数

- 需求：用户问「在不是工作区树的时候，平铺工作区的时候，能不能把这个计数统计加到工作区后面」。DSH 的「按工作区」把每个工作区作为独立段（同一套 `WorkspaceBrowser`，`nestWorkspaces=false`）；工作区标题行仍是 `[role=treeitem][data-row-key^="workspace:"]`，`aria-expanded` 决定自己的会话是否渲染（折叠时同样卸载）。「单列表」只有会话行，没有工作区标题，不纳入。
- 口径：平铺模式的工作区段只列直接属于该工作区的会话（`groupByWorkspace` 按 `workspace.sessionIds` 分配），因此计数也只统计自己的会话：`aggregateWorkspaceStatuses(input, { nested: false })` 跳过按路径的父子汇总，`未分组` 仍收集不属于任何工作区的游离会话；树模式继续用默认 `nested: true` 的递归汇总。实例：当前数据里 `test1` 的树汇总为 `warning:2 done:1`（含子工作区 `intest1` 的 `warning:1 done:1`），平铺时 `test1` 只显示自己的 `warning:1`、`intest1` 显示自己的 `warning:1 done:1`，不重复计数。
- 模式与作用域：新增 `workspaceStatusMode(storage)`（`workspace-tree` → `tree`、`workspace` → `flat`、其他含单列表的 `flat` → `null`）。树模式写 `data-everforest-workspace-tree="on"`，平铺工作区写 `data-everforest-workspace-flat="on"`；控制器在模式变化时按对应的 `nested` 重新聚合，`dispose` 同时移除两个标记。平铺变体块定义 6 个 `--everforest-wt-island-*`，并与树模式共用 12 个行底色 / 行墨变量与 `--everforest-wt-current-warning-ink`（一条同时包含两个作用域的变体块写出）；运行标题变量仍只在树模式定义；托盘显示规则为 `html[data-everforest-workspace-flat="on"] body <workspace row>[aria-expanded="false"][data-everforest-workspace-status] [data-everforest-workspace-metrics]`，带 `aria-expanded="false"`，所以展开的工作区不显示托盘；托盘仍默认 `display: none`，直到这条规则命中。
- 视觉：平铺模式在工作区收起时显示托盘，并铺与树模式相同的黄 / 绿 / 蓝行底、改目录名 / 行墨（2026-12-30 用户要求补上，见下）；仍不改运行中会话行的绿色底与标题扫光；托盘本身与树模式完全相同（画布底、label-primary 数字、三色圆点 / 转圈、细分隔线、11.5px/600）。展开的工作区标题行保持原样且不显示计数；「单列表」不写任何标记、不注入托盘。
- 2026-12-30 追加（用户要求「按工作区模式的时候，也把工作区文件夹会话状态底色加上」）：平铺分组的工作区行改为与树模式共用折叠行底色 / 行墨 / 当前路径深绿例外，托盘逻辑不变；运行中会话行仍只在树模式铺底。实现上把行变量块改为同时命中 `data-everforest-workspace-tree="on"` 与 `data-everforest-workspace-flat="on"` 两个作用域，折叠行选择器列表同时包含两个作用域，运行标题变量与运行会话行规则仍只挂树作用域。验证：`tests/workspace-tree.test.mjs` 的样式断言更新为两种分组均铺折叠底色（展开不匹配、运行会话行仍仅树模式），`node --test` **448/448**、palette / build / contrast 检查全绿；已同步 `docs/reference/contrast.md` §2t 与侧边工作区预览页（平铺工作区折叠行为黄 / 绿 / 蓝底色）。
- 验证：`tests/workspace-tree.test.mjs` 新增平铺聚合（`nested:false`）、平铺行标注与控制器三模式切换（树 / 平铺 / 单列表）断言；`node --test` **441/441**，palette / build / contrast 检查全绿；G30 的托盘数据（墨 4.66–8.15:1、标记最低 3.02:1）同样覆盖平铺模式，`docs/reference/contrast.md` §2t 文案已更新。真实 DSH 0.4.0-rc.1（2026-12-29 晚）在「按工作区」实测：`groupBy=workspace`、`data-everforest-workspace-flat="on"`、`data-everforest-workspace-tree=null`。改为「收起才显示」的最终版本重载后：展开的 `intest1` / `test2` / `test1` / `dsh-everforest` 托盘均为 `display: none`、行底透明；收起 `test2` 后托盘恢复（`done:1`、`rgb(255, 251, 239)`），行底仍透明、行墨为正常 `label-primary`；收起 `intest1` 后托盘恢复（`warning:1 done:1`），同时展开的 `test2` 托盘为 `none`；展开后恢复隐藏。此前同一窗口已实测树模式的折叠托盘 / 底色与展开隐藏，以及「单列表」下两个标记为 `null`、`marked=0`、`islands=0`、工作区行数为 0；没有自己活跃会话的 `personal` 在平铺时也不显示托盘。测试后已恢复原有展开状态、关闭 DevTools，并保留「按工作区」为当前视图，没有新建或修改用户的工作区 / 会话。
## 63. 2026-12-31 功能开关：工作区状态胶囊 / 表格样式优化 / 代码着色

### 63.1 需求与边界（用户拍板）

- 用户要求把下列功能做成可开关配置项，先只暴露这三类：
  1. **工作区状态胶囊**（`workspaceStatusTray`）：**只关计数托盘**；折叠行状态底色、状态点 / 总数回退、当前路径绿色加粗、运行中会话行底色全部保留。
  2. **表格样式优化**（`tableTools`）：**包含全部表格优化效果**——表头色带 / 斑马纹 / 行 hover、外框与列线、内边距、表头字号、10px 滚动条轨道与 hover 动画、列宽拖动与列宽记忆；**开 = 现有外观，关 = DSH 原生表格**。
  3. **代码着色**（`codeColoring`）：**包含代码块底色、diff 染色等全部代码相关配色**——11 个 `--shiki-*`、Markdown 代码块表面 / 代码页签、行内 code 芯片、code diff、file diff 条纹 / 沟槽 / 标记、JSON 树语法角色、行内 code 文本色、CodeMirror 文件预览语法表；关 = DSH 原生代码配色。
- 其余功能（选区、会话行、聊天气泡、轮次导航、聚光灯……）本轮不暴露开关，保持常开。

### 63.2 开关状态（单一真源：`src/features.js`）

- 新增 `src/features.js`：`FEATURE_DEFAULTS = { workspaceStatusTray: true, tableTools: true, codeColoring: true }`、`FEATURE_KEYS`、`normalizeFeatures` / `featuresEqual` / `isDefaultFeatures`。Host 半部、Client 缓存、首帧脚本、设置页共用这一份定义。
- 状态形状扩展为 `{ light, dark, workspaceStatusTray, tableTools, codeColoring }`（**扁平顶层字段**）：Host `Config` 每个开关一个 volatile 布尔（沿用「volatile 只能标叶子」约束，schemastery 不接受嵌套 volatile；表单写入 path 仍是一段）；`state.js` / `durable.js` 的归一化、相等判断、默认值、set/unset ops 全部覆盖五个字段。
- 兼容：`STATE_VERSION` 仍为 1；旧缓存 / 旧 profile patch 缺少开关字段 → 归一化为默认 `true`、**不视为损坏、不触发修复写入**；旧 Host boot hint 没有开关字段 → `initialState()` 合并缓存中的开关值；退役的 `colorMode` 字段继续被忽略。`normalizeStrengths()` 保持只返回两个强度。
- ops 语义：强度写入仍是一次两字段（`stateToSetOps`）；**开关写入只写被改动的那一个字段**（`featureSetOps`），不会把其余开关钉进 profile patch；一次性缓存播种写完整五字段（`stateToFullSetOps`）；「恢复默认」unset 全部五字段（`stateToUnsetOps`）。
- 首帧：`index.js` 的 boot 脚本嵌入完整状态与开关键；从缓存读取时逐键校验布尔值；`window.__EVERFOREST_BOOT__` 同时发布开关（新 Host → 新浏览器首屏即按 Host 开关状态安装/卸载，不闪）；`codeColoring` 关闭时跳过 `--dsw-alias-markdown-code-block` 的 boot 第一帧写入。`BOOT_TOKENS` 本身不变。

### 63.3 客户端启停与三个功能的落点

- `client-entry.js`：新增 `reconcileFeatures()`，对当前状态与已挂载内容做 diff（新增 `everforest: feature toggles` effect 在卸载时统一释放）；`state` 变化（`select` / `reset` / `setFeature` / adoptHostState / storage 事件）统一走 `applyStateEffects()`（`applyLayer()` + `reconcileFeatures()`）；store 增加 `setFeature(key, value)`，写缓存、即时应用、通知设置页、向 Host 写单字段 mutation（表单未就绪时与强度共用 `queuedWrite` 队列，对象形式表示开关写入）。
  - `codeColoring`：`applyLayer()` 把开关纳入脏检查，`tokensFor(pair, { codeColoring })` 过滤 `CODE_COLORING_TOKENS`（31 个，`src/tokens.js` 显式列表）；`<html>` 写 `data-everforest-code-coloring="on"/"off"`（`COLOR_MODE_ATTRS` 之外单独写）；样式上装卸 `dsh-everforest/code-viewer`。`overlayCache` key 增加开关位；compat alias 层在过滤后的 overlay 上仍可解析（无 alias 指向代码 token）。
  - `tableTools`：新增 `src/table-tools.js`（`TABLE_SCOPE` / `tableToolsRoles()` / `tableToolsStyles()`），把 `color-mode.js` 里的表格规则**原样迁出**（表头色带 / 斑马纹 / 行 hover + 框线 / 内边距 / 表头字号 / 滚动条轨道共 3 + 11 条规则），并自持 4 个变体变量（`--everforest-table-band/-zebra/-hover/-handle`），不再依赖 `data-everforest-color-mode`，也不和 color-mode 的 `--everforest-color-*` 重名；`table-resize.js` 改从 `table-tools.js` 取 `TABLE_SCOPE`、引导线改用 `--everforest-table-handle`。开关开 = 一起挂载 table-tools 表 + table-resize 表 + 列宽控制器 + 滚动条控制器；关 = 全部卸载（列宽记忆仍在 localStorage，重新打开恢复）。`colorModeRoles()` 保留 `band/zebra/tableHover/tableHandle` 角色值（供 table-tools 与对比度门禁使用）。
  - `workspaceStatusTray`：`workspace-tree.js` 的 `markWorkspaceStatusRows()` 增加 `options.tray`（缺省 true），`installWorkspaceTreeStatus()` 增加 `options.tray` 与 `setTrayEnabled(on)`；**关闭时只不注入计数托盘并清掉 `data-everforest-workspace-breakdown` 指纹**，状态 / 总数属性照常写入，于是 CSS 回退显示旧的 `::before` 状态点或转圈 + `::after` 总数；折叠行底色、当前路径标记、运行中会话行底色与运行标题变量覆盖完全不受影响（controller 常驻，开关是它的参数）。
- 设置页：新增「功能 / Features」分组（位于浅色组与当前选择行之间），三个 `role="switch"` + `aria-checked` 的原生按钮，点击调用 `store.setFeature(key, !enabled)`；`reset()` 一并恢复默认（全开）。样式只用 `--dsw-*` token、沿用 `.5px` 共享边框宽度、无 box-shadow，开关轨道与圆点补 `corner-shape: round`。
- locale：新增 5 键（`features.title` / `features.label` / 三个 `feature.*`），中英同步，键集 18 → **23**。
- 构建：`scripts/build.mjs` 的 `SOURCES` 增加 `features.js`（state/durable/settings-page 之前）与 `table-tools.js`（color-mode/css-utils 之后、table-resize 之前）；`package.json` 的 `files` 增加 `src/features.js`（Host 运行时导入，`table-tools.js` 只进 client.js bundle，不必单列）。

### 63.4 测试与验证

- 更新：`tests/state.test.mjs`（全量五字段期望 + 开关归一化 / 修复 / round trip）；`tests/durable.test.mjs`（状态归一化、相等、set/unset/feature ops、seed、boot hint）；`tests/host-boot.test.mjs`（Config 五字段 volatile、hostState、hint 带开关、`codeColoring` 关闭跳过代码块底色 token）；`tests/color-mode.test.mjs`（移除表格期望、行内 code 选择器带门控属性）；`tests/table-tools.test.mjs`（新文件，承接原 color-mode 的表格规则测试）；`tests/table-resize.test.mjs`（作用域与 `--everforest-table-handle`）；`tests/workspace-tree.test.mjs`（托盘关闭只清托盘、保留状态/总数/底色标记，`setTrayEnabled` 运行时切换，平铺模式同样只关托盘）；`tests/tokens.test.mjs`（`CODE_COLORING_TOKENS` 31 个、过滤精确、缓存区分开关、compat alias 可解析）；`tests/settings-page.test.mjs`（4 个 section、13 个按钮、3 个 switch、locale 23 键、样式契约）；`tests/integration.test.mjs`（style 标签 23 → 24、feature effect、Host 导入闭包含 `src/features.js`、开关实时装卸 / 单字段写入 / 缓存 / Host 广播 / 表单未就绪排队 / 默认回退）。
- `node --test` **474/474** 通过（含 §63.6 的三条竞态回归）；`npm run check`（palette + build + contrast）全绿并已重新生成 `client.js`。

### 63.5 边界与后续

- 角色色值零改动，对比度门禁不需要新数据；但**开关组合没有被现有门禁逐一验证**（例如关掉状态行底色后运行标题仍按自己的默认值工作），后续若暴露更多开关建议抽样回归「全开 + 逐个关」。
- 关闭表格开关不会删除已保存的列宽记忆（`dsh-everforest/colwidths/v1`），重新打开会恢复；列宽拖动的 DOM 状态由 `installColumnResize().dispose()` 还原。
- `codeColoring` 的过滤名单是显式列表（不是按名字启发式）：新增代码相关 token 时要同步加入 `CODE_COLORING_TOKENS`（测试会钉住筛选结果与总数）。
- 以后再加开关：在 `features.js` 加默认值 → Host `Config` 自动多一个 volatile 布尔 → `client-entry.js` 的 `featureMounts` 加一个可逆 mount（或参数式处理）→ 设置页自动渲染，无需改 state/durable/locale 模板。

### 63.6 2026-12-31 追加：修复开关在 Host 往返期间弹回

- 现象（用户反馈）：切换开关后偶尔会先弹回原状态、过一会又变成新状态；操作密集时更明显，看起来像开关有延迟、自己乱跳。
- 根因（在真实 Desktop Host 的 Web 客户端上用 MutationObserver + localStorage 时间线复现）：Host 每次 `settings.describe` 的广播与 `mutate` 响应都只反映**已落盘的那几次写入**。客户端每次快照变化都调用 `syncFromHost()` 采纳 `snapshot.value` 的整份状态；当用户连续点两个开关（或一次动作写入排队）时，第 1 次写入的中间快照（A 已变、B 还是旧值）到达，第二笔写入仍在队列里，于是 B 被整份采纳回旧值；等第 2 笔写入的响应/广播到达才再翻回新值。实测时间线：点 A（t=0）→ 点 B（t=+40ms）→ 约 1.2s 后 Host 中间快照把 B 弹回 true → 约 2.5s 后最终快照再把 B 改成 false。单次 Host 往返约 1.2–1.5s（写 patch + Loader 对账），所以肉眼很明显。同一根因也会经由 `storage` 事件：另一扇窗口先采纳中间快照写缓存，本窗口的 `onStorage` 再把本窗口刚切换的字段覆盖回去。
- 修复（`src/client-entry.js`）：`syncFromHost()` 在 `writesInFlight > 0`（本窗口还有未返回的 Host 写入）时**不采纳**快照，只置 `syncPending`；每个 Host 变更 settle 后，若计数归零且 `syncPending`，再调用一次 `syncFromHost()` 采纳最终快照。写入被拒仍走原来的「重新采纳 Host 值」恢复路径；写入抛错保持原策略（本地值在本会话生效）。`onStorage` 在 `writesInFlight > 0` 时同样忽略跨窗口缓存写入；待写队列清空后由 Host 最终快照对账。没有改写入语义、ops 或 Host 端代码。
- 验证：`tests/integration.test.mjs` 新增 3 条回归——两开关排队写入时第一笔提交的中间快照不得弹回第二个开关；单笔写入在途时的过期 Host 广播不得回退开关；在途写入期间另一窗口的过期缓存 + `storage` 事件不得回退开关。`node --test` **474/474** 通过；`npm run check` 全绿。真实 Desktop 环境（Host 127.0.0.1:53220）用同一「连续点两个开关」流程复测：修复前时间线出现 `tableTools: true → false` 的回弹，修复后两个开关从点击到最终写入一直保持用户选择；测试前把 profile patch 三个开关恢复为全 `true`（`light: hard, dark: soft` 不变）。
### 63.7 2026-12-31 追加：按用户反馈收紧两个开关的边界

- **工作区状态胶囊**（`workspaceStatusTray`）：用户要求关闭后「这里整个包括数字都不显示」。此前关闭只清掉计数托盘、回退到旧的 `::before` 状态点/转圈 + `::after` 总数，仍然在折叠工作区行右侧显示「点 + 数字」。现在关闭时整个指示（托盘、回退点/转圈、总数）都不画，折叠行的状态底色 / 行墨、当前路径标记、运行中会话行底色仍保留。
  - 实现（`src/workspace-tree.js`）：新增 `WORKSPACE_NO_TRAY_ATTR = 'data-everforest-workspace-no-tray'`；`markWorkspaceStatusRows()` 在 `tray: false` 时给带状态标记的行加这个属性并清掉 breakdown 指纹与注入的 cluster，`tray: true` 及卸载 / 无聚合时移除；`workspaceTreeStyles()` 在两种分组下追加 `[data-everforest-workspace-no-tray]::before/::after { content: none }`（位于回退规则之后、选择器多一个属性，优先级足够）。`WORKSPACE_STATUS_ATTR` / `WORKSPACE_COUNT_ATTR` 仍照常写入，行底色 / 行墨与测试依赖它们。
  - 实测（真实 Desktop Host 的 Web 客户端）：关闭后折叠工作区行带 `notray=""`、`getComputedStyle(row, '::before'/'::after').content === 'none'`、无 metrics 子节点，`background-color` 仍为状态底色 `rgb(220, 236, 233)`；重新打开后 cluster 恢复（`display: flex`，文本 `1`，breakdown `done:1`）。
- **代码着色**（`codeColoring`）：用户反馈「把对话内容中的着色也影响了，不应该影响到这里」，两张截图都是对话正文里的行内 code（`node --test`、`npm run check`、`474/474 通过` 的强调字等）。现在行内 code 的 chip 底与文本色始终跟随主题，不随开关变化；围栏代码块、Shiki 语法色、diff / 文件 diff、JSON 树、CodeMirror 文件预览仍随开关切换（开关的其余范围不变）。
  - 实现：`src/tokens.js` 的 `CODE_COLORING_TOKENS` 移除 `--dsw-alias-markdown-inline-code`（31 → **30** 个）；`src/color-mode.js` 的 `[class*="markdown"] :not(pre) > code` 文本色规则改回 `MARKDOWN_SCOPE`（不再要求 `data-everforest-code-coloring="on"`），删除 `CODE_MARKDOWN_SCOPE`；`data-everforest-code-coloring` 属性曾由 Client 写到 `<html>` 作为状态标记，§63.8 已按评审移除该标记与 `CODE_COLORING_ATTR` 导出。
  - 实测（真实 Desktop Host 的 Web 客户端）：行内 code 在 `codeColoring` 开时 `color: rgb(58, 148, 197)`、`background: rgb(236, 245, 237)`，关闭后两项保持一致；`<html>` 属性随开关在 `on` / `off` 间变化。
- **测试**：`tests/tokens.test.mjs`（数量 30、行内 code chip 不在过滤集合且 off 时与 on 相同）；`tests/color-mode.test.mjs`（行内 code 规则选择器不带 `data-everforest-code-coloring` 门控）；`tests/workspace-tree.test.mjs`（`WORKSPACE_NO_TRAY_ATTR` 在开关 / 控制器运行时切换与卸载时的增删、CSS 抑制规则在树与平铺两种分组都存在）；`tests/integration.test.mjs` 当时未改。`node --test` **474/474** 通过；`npm run check`（palette + build + contrast）全绿。`docs/design.md` §63.3 中把行内 code 列为开关内容的描述由本节取代；§63.8 起移除 `data-everforest-code-coloring` 标记断言并补行内 code chip 保留断言。
### 63.8 2026-12-31 追加：评审意见处理（内部清理，无用户可见变化）

- 依据外部评审意见逐条核实后，落实以下调整：
  - `src/workspace-tree.js`：`setTrayEnabled(on)` 增加 `next === trayEnabled` 幂等判断。`reconcileFeatures()` 在每次 `applyStateEffects()` 都会调用它，此前换色板 / 切其它开关都会白跑两遍全文档 `querySelectorAll`。`tests/workspace-tree.test.mjs` 的控制器测试用查询计数器钉住「状态未变不重扫、真变化才重绘」。
  - `src/client-entry.js`：`flushQueuedWrite()` 去掉 `|| actions.length > 1`（`unset` 恒在队首；Host 无 user layer 且后面跟着开关写入时不再发无意义 unset 往返）；`syncPending` 在 `syncFromHost()` 真正采纳快照前清零，并在 `writeToHost` / `seedHost` 的 `.catch` 与同步 catch 中 `writesInFlight === 0` 时清零；`warnRefusedOnce()` 文案改为通用「configuration write」；卸载 token layer 时顺带重置 `layerCodeColoring`。
  - 移除无用的 `CODE_COLORING_ATTR`：`src/color-mode.js` 不再导出，`src/client-entry.js` 不再往 `<html>` 写 `data-everforest-code-coloring`（行内 code 取消门控后已无任何 CSS 依赖）。`tests/integration.test.mjs` 删除属性断言并新增「关闭代码着色时 `--dsw-alias-markdown-inline-code` 仍保留」断言。
  - `src/color-mode.js`：`buildColorModeStyles()` 只输出真正被 `ELEMENT_RULES` / `LITERAL_RULES` 引用的角色变量（22 个/变体）。`colorModeRoles()` 仍计算全部 28 个角色供 `src/table-tools.js`、`src/workspace-tree.js` 与对比度门禁使用；不输出的 6 个角色是 `tableHandle`、`band`、`zebra`、`tableHover`、`rowOngoing`、`rowOngoingHover`（共 36 条死声明；评审原列 4 个，实测还多出两个 running 行角色）。`tests/color-mode.test.mjs` 拆出 `UNUSED_ROLE_KEYS` / `EMITTED_ROLE_KEYS`，变体块断言改为只声明 22 个，并对 6 个未输出角色断言不存在。
  - 注释与文案：`src/features.js` 文件头、`src/client-entry.js` 的 feature / attribute 注释改为当前行为；`CHANGELOG.md` Unreleased 删除两条针对未发布特性的 Fixed 条目，Added 第三条改为「关闭表格样式优化恢复原生表格，关闭代码着色恢复代码块与预览原生配色」（行内 code 不在开关范围）。
- 核实后**不调整**的两项：`codeColoring: false` 下 6 个 alias token 经 DSH 原生 alias 落到 `--dsw-static-*`（被主题覆盖），真机实测关闭后代码块底色 `#f9f6ea` / `#2c3539`，正文对比度 5.16 / 7.42，原生 shiki token 对比度最低 3.07 / 5.06，均可读且与主题协调；旧首帧脚本残留 inline 属性在真实 DSH 中无法复现（ThemeRuntime 重建层时清掉旧 inline 属性，含「缓存 `codeColoring: true` + Host `false` 重载」场景）。设置页开关滑块的 1px 视觉微差保持原样（避开半像素发虚）。
- 测试与验证：`tests/integration.test.mjs` 新增 2 条（`restore-defaults then a switch before configForms sends no pointless unset`、`a failed Host write does not leave a deferred adoption behind`）；`node --test` **476/476** 通过；`npm run check`（palette + build + contrast）全绿，`client.js` 已重建。样式输出变化（少 36 条变量声明）已由 color-mode 测试与对比度门禁覆盖。

## 64. 2026-12-31 工作区状态胶囊：树模式只显示在最深的可见子工作区

- 需求（用户原话）：「工作区的状态胶囊调整一下，不论工作区是否展开或者收起，都显示状态胶囊。工作区树状态下，还是保持展示到能见的最子工作区的位置。」随后用户用两张截图澄清树模式：「这种状况下，就只应该intest1后面显示状态胶囊，test1和personal不应该展示（图一）；如果test1收起来了，则应该只在test1工作区后面显示，personal不展示（图二）。」即树模式下每个分支只在最深的可见工作区行显示胶囊，展开的祖先行不显示；该最深行即使自己也展开（叶子工作区）仍显示。
- 实现（`src/workspace-tree.js`）：新增 `WORKSPACE_TRAY_ATTR = 'data-everforest-workspace-tray'` 标记「当前应显示托盘」的带状态工作区行。`markWorkspaceStatusRows()` 新增 `options.parents`（`parentWorkspaceMap()` 的输出）：先从 DOM 收集当前可见的工作区行 id，再把每个可见行的所有可见祖先标记为「有可见子工作区」；这些行的 status / count / 注入的 cluster 仍照常写入与保留（便于折叠后直接复用），只是不写 `WORKSPACE_TRAY_ATTR`，CSS 托盘与预览的 `pointer-events` 选择器都要求这个属性，于是托盘只在最深可见行显示。控制器在 `recompute()` 里按 `mode === 'tree' ? parentWorkspaceMap(sources.workspaces) : new Map()` 计算 `parents` 并传给 `apply()`；平铺分组没有可见嵌套，所有带状态行都写入该属性。折叠行状态底色 / 行墨、当前路径深绿例外与运行中会话行底色保持折叠态规则不变（「展开退静」只作用于底色）；工作区树仍按 `nested: true` 汇总子孙工作区，平铺模式每行仍只统计自身会话。悬停 / 点击预览（A2）的 `pointer-events: auto` 同样要求该属性，不再与 `aria-expanded` 绑定；预览标题由「折叠工作区预览」改为「工作区预览」。设置页开关说明保持中性：「在工作区右侧展示各状态计数；关闭后仅保留行底色」。
- 验证：`tests/workspace-tree.test.mjs` 新增两条（`markWorkspaceStatusRows shows the tree tray only on the deepest visible Workspace` 与 `installWorkspaceTreeStatus moves the tree tray with the visible Workspace rows and keeps all flat rows`），并更新 CSS 选择器断言要求 `data-everforest-workspace-tray` 且不含 `aria-expanded`；`tests/settings-page.test.mjs` 文案断言更新；`node --test` **504/504** 通过；`node scripts/build.mjs` 重新生成 `client.js`；静态 harness（light·hard，通过真实生成样式表与按控制器结果写入的 `data-everforest-workspace-tray` 标记构造树展开 / 树折叠 / 平铺三种场景）在 Chrome 里读取 `getComputedStyle`：树展开时只有 `intest1`（`aria-expanded="true"`，最深叶子）托盘 `display: flex`，`personal` / `test1` 的托盘 `display: none`；树折叠时只有 `test1` 显示且行底为状态色；平铺时所有带状态行都显示。
