/**
 * Client-side locale dictionaries for the Everforest Settings page.
 *
 * Registered through the Client locale service as namespace
 * `settings.everforest` under the built-in locale ids `zh` and `en`
 * (`zh-CN` is only the document language mapping, not a registration key).
 * English is the key-set source of truth: `EN` and `ZH` must always expose the
 * same keys (checked by `tests/settings-page.test.mjs`).
 *
 * The dictionaries cover the finalized "Theme & appearance" module (segmented
 * appearance control, strength cards, current pairing) and the Variant 2A
 * feature cards (title, description, off-state copy and preview labels).
 *
 * Placeholders use the DSH locale syntax `{name}`; the Settings page expands
 * them itself so a fallback translator that only returns plain strings still
 * renders readable copy.
 */

/** Locale namespace owned by this plugin. */
export const NS = 'settings.everforest'

/** English dictionary — the key-set source of truth. */
export const EN = {
  'nav.title': 'Everforest',

  'appearance.title': 'Theme & appearance',
  'appearance.label': 'Appearance preference',
  'appearance.system': 'Follow system',
  'appearance.dark': 'Dark',
  'appearance.light': 'Light',
  'appearance.live': 'Live',
  'appearance.default': 'Default',
  'appearance.actual': 'Active: {scheme}{system}',

  'group.dark': 'Dark',
  'group.light': 'Light',

  'strength.hard': 'Hard',
  'strength.medium': 'Medium',
  'strength.soft': 'Soft',

  'current.label': 'Current pairing',
  'current.summary': 'Current pairing: {dark} · {light}',
  'current.system': 'following system',

  'reset': 'Restore defaults',

  'features.title': 'Features',
  'features.label': 'Feature switches',
  'feature.workspaceStatusTray': 'Workspace status pills',
  'feature.workspaceStatusTray.desc': 'Show per-status counts to the right of workspaces; off keeps only the row fill',
  'feature.workspaceTreeGuides': 'Workspace tree guides',
  'feature.workspaceTreeGuides.desc': 'Show subtle vertical indent guides for folders and sessions in the workspace tree, highlighting the active path',
  'feature.statusTriage': 'Status jump bar',
  'feature.statusTriage.desc': 'A persistent status summary at the top of the sidebar; click a status to jump to it',
  'feature.statusTriage.off': 'Off: the sidebar shows the workspace list directly, without the jump bar',
  'feature.tableTools': 'Table enhancements',
  'feature.tableTools.desc': 'Column borders, header band, zebra striping, column resizing and scrollbar refinements',
  'feature.cursorAnimation': 'Cursor animation',
  'feature.cursorAnimation.desc': 'Smooth cursor movement with an elastic trail across single-line and multi-line inputs',

  'status.warning': 'Waiting',
  'status.ongoing': 'Running',
  'status.unread': 'Completed',
  'status.failed': 'Failed',

  'preview.table.service': 'Service',
  'preview.table.description': 'Description',
  'preview.table.duration': 'Time',
  'preview.table.status': 'Status',
  'preview.table.auth': 'Unified auth and token issuing',
  'preview.table.search': 'Incremental vector and full-text search',
  'preview.table.sync': 'Async event queue and retries',
  'preview.table.ok': 'OK',
  'preview.table.syncing': 'Syncing',
  'preview.table.resize': 'Drag the header divider to resize columns',
  'preview.cursor.line1': 'Use exponential backoff on retries,',
  'preview.cursor.line2': 'keep context logs after a timeout,',
  'preview.cursor.line3': 'and verify the elastic cursor trail.',
  'preview.cursor.hint': 'Click or drag to select',

  'aria.card': '{scheme} {strength} palette',
  'aria.group': '{scheme} palettes',
}

/** Simplified Chinese dictionary, complete against the English key set. */
export const ZH = {
  'nav.title': 'Everforest',

  'appearance.title': '主题与外观',
  'appearance.label': '外观偏好',
  'appearance.system': '跟随系统',
  'appearance.dark': '深色',
  'appearance.light': '浅色',
  'appearance.live': '当前生效',
  'appearance.default': '默认',
  'appearance.actual': '实际界面：{scheme}{system}',

  'group.dark': '深色',
  'group.light': '浅色',

  'strength.hard': 'Hard',
  'strength.medium': 'Medium',
  'strength.soft': 'Soft',

  'current.label': '当前配对',
  'current.summary': '当前配对：{dark} · {light}',
  'current.system': '跟随系统',

  'reset': '恢复默认',

  'features.title': '功能',
  'features.label': '功能开关',
  'feature.workspaceStatusTray': '工作区状态胶囊',
  'feature.workspaceStatusTray.desc': '在工作区右侧展示各状态计数；关闭后仅保留行底色',
  'feature.workspaceTreeGuides': '工作区树形连线',
  'feature.workspaceTreeGuides.desc': '在工作区树中为文件夹与会话显示柔和的层级竖线，并高亮当前会话所在路径',
  'feature.statusTriage': '全局状态跳转条',
  'feature.statusTriage.desc': '侧栏顶部常驻状态统计条，点击对应状态可快速跳转',
  'feature.statusTriage.off': '已关闭：侧栏顶部直接展示工作区列表，不显示跳转条',
  'feature.tableTools': '表格样式优化',
  'feature.tableTools.desc': '边框列线、表头色带、斑马纹、列宽拖拽与滚动条优化',
  'feature.cursorAnimation': '输入框光标动画',
  'feature.cursorAnimation.desc': '为页面内的单行与多行输入框启用平滑弹性拖尾光标动画',

  'status.warning': '待确认',
  'status.ongoing': '运行中',
  'status.unread': '已完成',
  'status.failed': '已失败',

  'preview.table.service': '服务模块',
  'preview.table.description': '说明',
  'preview.table.duration': '耗时',
  'preview.table.status': '状态',
  'preview.table.auth': '统一鉴权与令牌签发',
  'preview.table.search': '增量向量与全文检索',
  'preview.table.sync': '异步事件队列与重试',
  'preview.table.ok': '正常',
  'preview.table.syncing': '同步中',
  'preview.table.resize': '拖动表头分隔线调整列宽',
  'preview.cursor.line1': '把接口重试间隔调成指数退避，',
  'preview.cursor.line2': '并在超时后保留上下文日志；',
  'preview.cursor.line3': '最后补一条用例验证光标拖尾。',
  'preview.cursor.hint': '点击或拖动选中',

  'aria.card': '{scheme} {strength} 配色',
  'aria.group': '{scheme}配色',
}
