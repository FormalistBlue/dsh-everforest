/**
 * Client-side locale dictionaries and document-language resolution for Everforest.
 *
 * Registered through the Client locale service as namespace
 * `settings.everforest` under DSH's eight shipped locale ids (`zh`, `en`, `ja`,
 * `es`, `fr`, `de`, `ru`, `pt`; `zh-CN` is only the document language mapping,
 * not a registration key). English is the key-set source of truth: every
 * dictionary in `LOCALES` must expose the exact same keys and placeholders
 * (checked by `tests/settings-page.test.mjs`).
 *
 * The dictionaries cover the finalized "Theme & appearance" module (segmented
 * appearance control, strength cards, current pairing) and the Variant 2A
 * feature cards (title, description, off-state copy and preview labels).
 *
 * `normalizeLocaleId()` and `resolveDocumentLocale()` are shared by the
 * imperative sidebar DOM controllers (`workspace-tree`, `session-triage`,
 * `workspace-preview`), which must stay localized even in profiles where the
 * optional host `locale` service never arrives.
 *
 * Placeholders use the DSH locale syntax `{name}`; the Settings page expands
 * them itself so a fallback translator that only returns plain strings still
 * renders readable copy.
 */

/** Locale namespace owned by this plugin. */
export const NS = 'settings.everforest'

/** Default fallback locale when an unknown language tag is encountered. */
export const DEFAULT_LOCALE = 'en'

/** Locale ids matching DSH's eight shipped languages. */
export const SUPPORTED_LOCALES = Object.freeze(['zh', 'en', 'ja', 'es', 'fr', 'de', 'ru', 'pt'])

const SUPPORTED_LOCALE_SET = new Set(SUPPORTED_LOCALES)

/**
 * Normalize a BCP 47-style language tag (e.g. `zh-CN`, `pt-BR`, `ja-JP`) to
 * one of `SUPPORTED_LOCALES`, falling back to `DEFAULT_LOCALE` (`en`).
 * @param {unknown} raw
 * @returns {'zh' | 'en' | 'ja' | 'es' | 'fr' | 'de' | 'ru' | 'pt'}
 */
export function normalizeLocaleId (raw) {
  if (typeof raw !== 'string') return DEFAULT_LOCALE
  const trimmed = raw.trim().toLowerCase()
  if (trimmed === '') return DEFAULT_LOCALE
  if (SUPPORTED_LOCALE_SET.has(trimmed)) return trimmed
  const primary = trimmed.split(/[-_]/)[0]
  return SUPPORTED_LOCALE_SET.has(primary) ? primary : DEFAULT_LOCALE
}

/**
 * Resolve the active shipped locale id from a DOM document (falling back to
 * `navigator.language`, then `en`).
 * @param {object | null | undefined} doc
 * @returns {'zh' | 'en' | 'ja' | 'es' | 'fr' | 'de' | 'ru' | 'pt'}
 */
export function resolveDocumentLocale (doc) {
  try {
    let lang = ''
    const root = doc !== null && doc !== undefined ? doc.documentElement : null
    if (root !== null && root !== undefined) {
      lang = typeof root.getAttribute === 'function' ? root.getAttribute('lang') ?? '' : ''
      if (lang === '' && typeof root.lang === 'string') lang = root.lang
    }
    if (lang === '' && typeof navigator !== 'undefined' && navigator !== null && typeof navigator.language === 'string') {
      lang = navigator.language
    }
    return normalizeLocaleId(lang)
  } catch {
    return DEFAULT_LOCALE
  }
}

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
  'feature.workspaceTreeGuides.desc': 'Show vertical indent guides for folders and sessions in the workspace tree',
  'feature.statusTriage': 'Status jump bar',
  'feature.statusTriage.desc': 'A persistent status summary at the top of the sidebar; click a status to jump to it',
  'feature.statusTriage.off': 'Off: the sidebar shows the workspace list directly, without the jump bar',
  'feature.tableTools': 'Table enhancements',
  'feature.tableTools.desc': 'Column borders, header band, zebra striping, column resizing and scrollbar refinements',
  'feature.cursorAnimation': 'Cursor animation',
  'feature.cursorAnimation.desc': 'Smooth cursor movement with an elastic trail in text inputs',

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
  'feature.workspaceTreeGuides.desc': '在工作区树中为文件夹与会话显示层级竖线',
  'feature.statusTriage': '全局状态跳转条',
  'feature.statusTriage.desc': '侧栏顶部常驻状态统计条，点击对应状态可快速跳转',
  'feature.statusTriage.off': '已关闭：侧栏顶部直接展示工作区列表，不显示跳转条',
  'feature.tableTools': '表格样式优化',
  'feature.tableTools.desc': '边框列线、表头色带、斑马纹、列宽拖拽与滚动条优化',
  'feature.cursorAnimation': '输入框光标动画',
  'feature.cursorAnimation.desc': '为输入框启用平滑弹性拖尾光标动画',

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

  'aria.card': '{scheme} {strength} 配色',
  'aria.group': '{scheme}配色',
}

/** Japanese dictionary, complete against the English key set. */
export const JA = {
  'nav.title': 'Everforest',

  'appearance.title': 'テーマと外観',
  'appearance.label': '外観の設定',
  'appearance.system': 'システムに従う',
  'appearance.dark': 'ダーク',
  'appearance.light': 'ライト',
  'appearance.live': '適用中',
  'appearance.default': 'デフォルト',
  'appearance.actual': '適用中：{scheme}{system}',

  'group.dark': 'ダーク',
  'group.light': 'ライト',

  'strength.hard': 'Hard',
  'strength.medium': 'Medium',
  'strength.soft': 'Soft',

  'current.label': '現在の組み合わせ',
  'current.summary': '現在の組み合わせ：{dark} · {light}',
  'current.system': 'システムに連動',

  'reset': 'デフォルトに戻す',

  'features.title': '機能',
  'features.label': '機能スイッチ',
  'feature.workspaceStatusTray': 'ワークスペースの状態ピル',
  'feature.workspaceStatusTray.desc': 'ワークスペースの右側に状態ごとの件数を表示。オフにすると行の背景色のみ残します',
  'feature.workspaceTreeGuides': 'ワークスペースのツリーガイド',
  'feature.workspaceTreeGuides.desc': 'ワークスペースツリー内のフォルダとセッションに階層の縦線を表示',
  'feature.statusTriage': '状態ジャンプバー',
  'feature.statusTriage.desc': 'サイドバー上部に状態集計バーを常時表示し、クリックで該当セッションへ移動',
  'feature.statusTriage.off': 'オフ：ジャンプバーを非表示にし、サイドバーにワークスペース一覧を直接表示',
  'feature.tableTools': 'テーブル表示の強化',
  'feature.tableTools.desc': '列の罫線、ヘッダー帯、ゼブラ配色、列幅ドラッグ調整、スクロールバーを最適化',
  'feature.cursorAnimation': 'カーソルアニメーション',
  'feature.cursorAnimation.desc': 'テキスト入力欄で滑らかな弾性トレイル付きカーソルを有効化',

  'status.warning': '確認待ち',
  'status.ongoing': '実行中',
  'status.unread': '完了',
  'status.failed': '失敗',

  'preview.table.service': 'サービス',
  'preview.table.description': '説明',
  'preview.table.duration': '所要時間',
  'preview.table.status': '状態',
  'preview.table.auth': '統合認証とトークン発行',
  'preview.table.search': '増分ベクトル検索と全文検索',
  'preview.table.sync': '非同期イベントキューと再試行',
  'preview.table.ok': '正常',
  'preview.table.syncing': '同期中',
  'preview.table.resize': 'ヘッダー境界をドラッグして列幅を調整',
  'preview.cursor.line1': 'リトライ間隔に指数バックオフを使い、',
  'preview.cursor.line2': 'タイムアウト後もコンテキストログを保持し、',
  'preview.cursor.line3': '弾性カーソルトレイルの動きを確認する。',

  'aria.card': '{scheme} {strength} パレット',
  'aria.group': '{scheme}パレット',
}

/** Spanish dictionary, complete against the English key set. */
export const ES = {
  'nav.title': 'Everforest',

  'appearance.title': 'Tema y apariencia',
  'appearance.label': 'Preferencia de apariencia',
  'appearance.system': 'Seguir al sistema',
  'appearance.dark': 'Oscuro',
  'appearance.light': 'Claro',
  'appearance.live': 'Activo',
  'appearance.default': 'Por defecto',
  'appearance.actual': 'Activo: {scheme}{system}',

  'group.dark': 'Oscuro',
  'group.light': 'Claro',

  'strength.hard': 'Hard',
  'strength.medium': 'Medium',
  'strength.soft': 'Soft',

  'current.label': 'Combinación actual',
  'current.summary': 'Combinación actual: {dark} · {light}',
  'current.system': 'siguiendo al sistema',

  'reset': 'Restaurar valores',

  'features.title': 'Funciones',
  'features.label': 'Interruptores de funciones',
  'feature.workspaceStatusTray': 'Píldoras de estado de los espacios de trabajo',
  'feature.workspaceStatusTray.desc': 'Muestra los recuentos por estado a la derecha de los espacios de trabajo; al desactivarlo solo queda el fondo de fila',
  'feature.workspaceTreeGuides': 'Guías del árbol de espacios de trabajo',
  'feature.workspaceTreeGuides.desc': 'Muestra líneas verticales de sangría para carpetas y sesiones en el árbol de espacios de trabajo',
  'feature.statusTriage': 'Barra de salto por estado',
  'feature.statusTriage.desc': 'Resumen de estados fijo en la parte superior de la barra lateral; haz clic para saltar',
  'feature.statusTriage.off': 'Desactivado: la barra lateral muestra directamente la lista de espacios de trabajo sin barra de salto',
  'feature.tableTools': 'Mejoras de tablas',
  'feature.tableTools.desc': 'Bordes de columna, banda de encabezado, filas alternas, ajuste de ancho y barra de desplazamiento',
  'feature.cursorAnimation': 'Animación del cursor',
  'feature.cursorAnimation.desc': 'Movimiento fluido del cursor con estela elástica en los campos de texto',

  'status.warning': 'En espera',
  'status.ongoing': 'En curso',
  'status.unread': 'Completado',
  'status.failed': 'Fallido',

  'preview.table.service': 'Servicio',
  'preview.table.description': 'Descripción',
  'preview.table.duration': 'Tiempo',
  'preview.table.status': 'Estado',
  'preview.table.auth': 'Autenticación unificada y emisión de tokens',
  'preview.table.search': 'Búsqueda vectorial incremental y de texto completo',
  'preview.table.sync': 'Cola de eventos asíncrona y reintentos',
  'preview.table.ok': 'OK',
  'preview.table.syncing': 'Sincr.',
  'preview.table.resize': 'Arrastra el separador del encabezado para ajustar columnas',
  'preview.cursor.line1': 'Usa retroceso exponencial en los reintentos,',
  'preview.cursor.line2': 'conserva los registros tras agotar el tiempo',
  'preview.cursor.line3': 'y comprueba la estela elástica del cursor.',

  'aria.card': 'Paleta {scheme} {strength}',
  'aria.group': 'Paletas {scheme}',
}

/** French dictionary, complete against the English key set. */
export const FR = {
  'nav.title': 'Everforest',

  'appearance.title': 'Thème et apparence',
  'appearance.label': "Préférence d'apparence",
  'appearance.system': 'Suivre le système',
  'appearance.dark': 'Sombre',
  'appearance.light': 'Clair',
  'appearance.live': 'Actif',
  'appearance.default': 'Par défaut',
  'appearance.actual': 'Actif : {scheme}{system}',

  'group.dark': 'Sombre',
  'group.light': 'Clair',

  'strength.hard': 'Hard',
  'strength.medium': 'Medium',
  'strength.soft': 'Soft',

  'current.label': 'Association actuelle',
  'current.summary': 'Association actuelle : {dark} · {light}',
  'current.system': 'selon le système',

  'reset': 'Réinitialiser',

  'features.title': 'Fonctionnalités',
  'features.label': 'Options des fonctionnalités',
  'feature.workspaceStatusTray': "Pastilles d'état des espaces de travail",
  'feature.workspaceStatusTray.desc': "Affiche les compteurs d'état à droite des espaces de travail ; désactivé, seule la teinte de ligne reste",
  'feature.workspaceTreeGuides': "Repères de l'arborescence des espaces de travail",
  'feature.workspaceTreeGuides.desc': "Affiche des lignes verticales d'indentation pour les dossiers et sessions dans l'arborescence des espaces de travail",
  'feature.statusTriage': "Barre d'accès par état",
  'feature.statusTriage.desc': "Résumé d'états persistant en haut de la barre latérale ; cliquez pour y accéder",
  'feature.statusTriage.off': "Désactivé : la barre latérale affiche directement la liste des espaces de travail sans barre d'accès",
  'feature.tableTools': 'Améliorations des tableaux',
  'feature.tableTools.desc': "Bordures de colonnes, bandeau d'en-tête, rayures, redimensionnement et barre de défilement",
  'feature.cursorAnimation': 'Animation du curseur',
  'feature.cursorAnimation.desc': 'Mouvement fluide du curseur avec traînée élastique dans les champs de texte',

  'status.warning': 'En attente',
  'status.ongoing': 'En cours',
  'status.unread': 'Terminé',
  'status.failed': 'Échec',

  'preview.table.service': 'Service',
  'preview.table.description': 'Description',
  'preview.table.duration': 'Durée',
  'preview.table.status': 'État',
  'preview.table.auth': 'Authentification unifiée et jetons',
  'preview.table.search': 'Recherche vectorielle incrémentale et plein texte',
  'preview.table.sync': "File d'événements asynchrone et relances",
  'preview.table.ok': 'OK',
  'preview.table.syncing': 'Synchro',
  'preview.table.resize': "Glissez le séparateur d'en-tête pour redimensionner",
  'preview.cursor.line1': 'Appliquer un délai exponentiel aux relances,',
  'preview.cursor.line2': 'conserver les journaux après un délai expiré',
  'preview.cursor.line3': 'et vérifier la traînée élastique du curseur.',

  'aria.card': 'Palette {scheme} {strength}',
  'aria.group': 'Palettes {scheme}',
}

/** German dictionary, complete against the English key set. */
export const DE = {
  'nav.title': 'Everforest',

  'appearance.title': 'Thema und Aussehen',
  'appearance.label': 'Aussehenseinstellung',
  'appearance.system': 'System folgen',
  'appearance.dark': 'Dunkel',
  'appearance.light': 'Hell',
  'appearance.live': 'Aktiv',
  'appearance.default': 'Standard',
  'appearance.actual': 'Aktiv: {scheme}{system}',

  'group.dark': 'Dunkel',
  'group.light': 'Hell',

  'strength.hard': 'Hard',
  'strength.medium': 'Medium',
  'strength.soft': 'Soft',

  'current.label': 'Aktuelle Kombination',
  'current.summary': 'Aktuelle Kombination: {dark} · {light}',
  'current.system': 'folgt dem System',

  'reset': 'Zurücksetzen',

  'features.title': 'Funktionen',
  'features.label': 'Funktionsschalter',
  'feature.workspaceStatusTray': 'Statuskapseln für Arbeitsbereiche',
  'feature.workspaceStatusTray.desc': 'Zeigt Statuszähler rechts neben Arbeitsbereichen; ausgeschaltet bleibt nur die Zeilenfärbung',
  'feature.workspaceTreeGuides': 'Baumlinien für Arbeitsbereiche',
  'feature.workspaceTreeGuides.desc': 'Zeigt vertikale Einzugslinien für Ordner und Sitzungen im Baum der Arbeitsbereiche',
  'feature.statusTriage': 'Status-Sprungleiste',
  'feature.statusTriage.desc': 'Dauerhafte Statusübersicht oben in der Seitenleiste; zum Springen auf einen Status klicken',
  'feature.statusTriage.off': 'Aus: Die Seitenleiste zeigt direkt die Liste der Arbeitsbereiche ohne Sprungleiste',
  'feature.tableTools': 'Tabellenverbesserungen',
  'feature.tableTools.desc': 'Spaltenlinien, Kopfzeilenband, Zebrastreifen, Spaltenbreite per Ziehen und Scrollleiste',
  'feature.cursorAnimation': 'Cursor-Animation',
  'feature.cursorAnimation.desc': 'Flüssige Cursorbewegung mit elastischer Spur in Textfeldern',

  'status.warning': 'Wartend',
  'status.ongoing': 'Läuft',
  'status.unread': 'Fertig',
  'status.failed': 'Fehler',

  'preview.table.service': 'Dienst',
  'preview.table.description': 'Beschreibung',
  'preview.table.duration': 'Zeit',
  'preview.table.status': 'Status',
  'preview.table.auth': 'Einheitliche Auth und Token-Ausgabe',
  'preview.table.search': 'Inkrementelle Vektor- und Volltextsuche',
  'preview.table.sync': 'Asynchrone Ereigniswarteschlange und Retries',
  'preview.table.ok': 'OK',
  'preview.table.syncing': 'Sync…',
  'preview.table.resize': 'Trennlinie im Tabellenkopf ziehen, um Spalten anzupassen',
  'preview.cursor.line1': 'Exponentielles Backoff für Wiederholungen nutzen,',
  'preview.cursor.line2': 'Kontextlogs nach einem Timeout behalten',
  'preview.cursor.line3': 'und die elastische Cursorspur prüfen.',

  'aria.card': 'Palette {scheme} {strength}',
  'aria.group': 'Paletten {scheme}',
}

/** Russian dictionary, complete against the English key set. */
export const RU = {
  'nav.title': 'Everforest',

  'appearance.title': 'Тема и внешний вид',
  'appearance.label': 'Настройка внешнего вида',
  'appearance.system': 'Как в системе',
  'appearance.dark': 'Тёмная',
  'appearance.light': 'Светлая',
  'appearance.live': 'Активна',
  'appearance.default': 'По умолч.',
  'appearance.actual': 'Активно: {scheme}{system}',

  'group.dark': 'Тёмная',
  'group.light': 'Светлая',

  'strength.hard': 'Hard',
  'strength.medium': 'Medium',
  'strength.soft': 'Soft',

  'current.label': 'Текущая пара',
  'current.summary': 'Текущая пара: {dark} · {light}',
  'current.system': 'как в системе',

  'reset': 'Сбросить',

  'features.title': 'Функции',
  'features.label': 'Переключатели функций',
  'feature.workspaceStatusTray': 'Индикаторы статуса рабочих пространств',
  'feature.workspaceStatusTray.desc': 'Показывает счётчики статусов справа от рабочих пространств; при отключении остаётся лишь заливка строки',
  'feature.workspaceTreeGuides': 'Направляющие дерева рабочих пространств',
  'feature.workspaceTreeGuides.desc': 'Показывает вертикальные линии отступов для папок и сессий в дереве рабочих пространств',
  'feature.statusTriage': 'Панель перехода по статусам',
  'feature.statusTriage.desc': 'Закреплённая сводка статусов вверху боковой панели; нажмите на статус для перехода',
  'feature.statusTriage.off': 'Выключено: вверху боковой панели сразу отображается список рабочих пространств без панели перехода',
  'feature.tableTools': 'Улучшение таблиц',
  'feature.tableTools.desc': 'Границы столбцов, шапка, чередование строк, изменение ширины столбцов и прокрутка',
  'feature.cursorAnimation': 'Анимация курсора',
  'feature.cursorAnimation.desc': 'Плавное движение курсора с эластичным шлейфом в полях ввода',

  'status.warning': 'Ожидает',
  'status.ongoing': 'В работе',
  'status.unread': 'Готово',
  'status.failed': 'Ошибка',

  'preview.table.service': 'Сервис',
  'preview.table.description': 'Описание',
  'preview.table.duration': 'Время',
  'preview.table.status': 'Статус',
  'preview.table.auth': 'Единая авторизация и выдача токенов',
  'preview.table.search': 'Инкрементальный векторный и полнотекстовый поиск',
  'preview.table.sync': 'Асинхронная очередь событий и повторы',
  'preview.table.ok': 'ОК',
  'preview.table.syncing': 'Синхр.',
  'preview.table.resize': 'Потяните разделитель заголовка, чтобы изменить ширину столбца',
  'preview.cursor.line1': 'Настроить экспоненциальную задержку повторов,',
  'preview.cursor.line2': 'сохранить контекстные логи после таймаута',
  'preview.cursor.line3': 'и проверить эластичный шлейф курсора.',

  'aria.card': 'Палитра {scheme} {strength}',
  'aria.group': 'Палитры: {scheme}',
}

/** Brazilian Portuguese dictionary, complete against the English key set. */
export const PT = {
  'nav.title': 'Everforest',

  'appearance.title': 'Tema e aparência',
  'appearance.label': 'Preferência de aparência',
  'appearance.system': 'Seguir o sistema',
  'appearance.dark': 'Escuro',
  'appearance.light': 'Claro',
  'appearance.live': 'Ativo',
  'appearance.default': 'Padrão',
  'appearance.actual': 'Ativo: {scheme}{system}',

  'group.dark': 'Escuro',
  'group.light': 'Claro',

  'strength.hard': 'Hard',
  'strength.medium': 'Medium',
  'strength.soft': 'Soft',

  'current.label': 'Combinação atual',
  'current.summary': 'Combinação atual: {dark} · {light}',
  'current.system': 'seguindo o sistema',

  'reset': 'Restaurar padrões',

  'features.title': 'Recursos',
  'features.label': 'Opções de recursos',
  'feature.workspaceStatusTray': 'Indicadores de status dos espaços de trabalho',
  'feature.workspaceStatusTray.desc': 'Mostra contagens por status à direita dos espaços de trabalho; desativado, mantém apenas o fundo da linha',
  'feature.workspaceTreeGuides': 'Guias da árvore de espaços de trabalho',
  'feature.workspaceTreeGuides.desc': 'Mostra linhas verticais de recuo para pastas e sessões na árvore de espaços de trabalho',
  'feature.statusTriage': 'Barra de salto de status',
  'feature.statusTriage.desc': 'Resumo fixo de status no topo da barra lateral; clique em um status para ir até ele',
  'feature.statusTriage.off': 'Desativado: a barra lateral exibe diretamente a lista de espaços de trabalho sem a barra de salto',
  'feature.tableTools': 'Melhorias de tabela',
  'feature.tableTools.desc': 'Bordas de coluna, faixa de cabeçalho, linhas alternadas, redimensionamento e barra de rolagem',
  'feature.cursorAnimation': 'Animação do cursor',
  'feature.cursorAnimation.desc': 'Movimento suave do cursor com rastro elástico nos campos de texto',

  'status.warning': 'Aguardando',
  'status.ongoing': 'Em curso',
  'status.unread': 'Concluído',
  'status.failed': 'Falhou',

  'preview.table.service': 'Serviço',
  'preview.table.description': 'Descrição',
  'preview.table.duration': 'Tempo',
  'preview.table.status': 'Status',
  'preview.table.auth': 'Autenticação unificada e emissão de tokens',
  'preview.table.search': 'Busca vetorial incremental e de texto completo',
  'preview.table.sync': 'Fila assíncrona de eventos e novas tentativas',
  'preview.table.ok': 'OK',
  'preview.table.syncing': 'Sincr.',
  'preview.table.resize': 'Arraste a divisória do cabeçalho para ajustar colunas',
  'preview.cursor.line1': 'Usar recuo exponencial nas novas tentativas,',
  'preview.cursor.line2': 'manter os logs de contexto após um tempo limite',
  'preview.cursor.line3': 'e verificar o rastro elástico do cursor.',

  'aria.card': 'Paleta {scheme} {strength}',
  'aria.group': 'Paletas {scheme}',
}

/** Complete locale dictionary map passed to `ctx.locale.register(NS, LOCALES)`. */
export const LOCALES = Object.freeze({
  zh: ZH,
  en: EN,
  ja: JA,
  es: ES,
  fr: FR,
  de: DE,
  ru: RU,
  pt: PT,
})
