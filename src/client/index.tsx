import ModelSelect from './ModelSelect.tsx'
import SettingsSection from './SettingsSection.tsx'
import { FEATURES, featureEnabled } from './features.ts'

/** Settings namespace registered by the node half (dsh-settings). */
export const SETTINGS_NAMESPACE = 'dsh-chat-tweaks'
/** Locale namespace owned by this plugin's settings section. */
export const SETTINGS_ROW_NS = 'settings.dsh-chat-tweaks'
/** The `model` locale namespace is owned by the stock
 * dsh-client-ui-model-selection plugin; we reuse it for the seat copy. */
const MODEL_NS = 'model'

/** zh dictionary (the key-set source of truth) for the settings section. */
const zh = {
  'nav': '聊天增强',
  'title': '聊天增强',
  'desc': '界面定制选项，全部即时生效，无需重启。',
  'showProvider.label': '显示厂商名',
  'showProvider.desc': '在模型选择器同时显示 provider 显示名与模型名，区分不同厂商下的同名模型',
  'fullWidth.label': '取消内容最大宽度',
  'fullWidth.desc': '消息列不再受 748px 最大宽度限制，占满可用空间',
}
/** en dictionary, checked complete against the zh key set. */
const en = {
  'nav': 'Chat Tweaks',
  'title': 'Chat Tweaks',
  'desc': 'UI customization options. Changes apply immediately, no restart needed.',
  'showProvider.label': 'Show provider name',
  'showProvider.desc': 'Show the provider display name next to the model name in the model selector, so identical model names from different providers are distinguishable',
  'fullWidth.label': 'Remove content max-width',
  'fullWidth.desc': 'Let the message column fill the available space instead of the 748px max-width',
}

/** Cordis service inject for the client plugin body. */
const inject = ['slots', 'locale', 'connection', 'remote', 'settingsScope', 'sessions', 'modelDirectories']

/**
 * Client plugin body:
 * 1. Drives every effect feature from the durable settings scope (CSS/DOM
 *    side effects follow their switches, defaults on while loading).
 * 2. Registers a dedicated top-level Settings tab (settings.section) with one
 *    switch per FEATURES entry.
 * 3. Shadows the `conversation.input.model` seat with a ModelSelect that
 *    conditionally shows the provider display name.
 */
function apply(ctx: any): void {
  // Durable settings scope (namespace registered by the node half).
  const scope = ctx.settingsScope.bind({ namespace: SETTINGS_NAMESPACE })
  const t = ctx.locale.bind(SETTINGS_ROW_NS)

  // 1) Effect features follow the setting (defaults to on while loading).
  const applyFromScope = () => {
    const value = scope.getSnapshot().value
    for (const feature of FEATURES) {
      if (feature.apply === undefined) continue
      feature.apply(featureEnabled(feature, value))
    }
  }
  scope.subscribe(applyFromScope)
  applyFromScope()

  // 2) Dedicated Settings tab + dictionaries (settings.section, like the
  //    "File Mentions" page). The nav label comes from the `nav` locale key.
  ctx.effect(() => ctx.locale.register(SETTINGS_ROW_NS, { zh, en }), 'chat-tweaks: settings section dictionaries')
  ctx.slots.inject('settings.section', () =>
    ctx.slots.register(
      {
        name: 'settings.section',
        id: 'chat-tweaks',
        order: 60,
        label: () => t('nav'),
        locale: SETTINGS_ROW_NS,
        inject: () => ({ scope }),
      },
      SettingsSection,
    ),
  )

  // 3) Model seat shadow: stock conversation.input.model is a single slot at
  // priority 0; -100 shadows it. The setting scope travels with the seat so
  // ModelSelect can toggle the provider span reactively.
  ctx.inject(['slots', 'modelDirectories'], (seatScope: any) => {
    const models = seatScope.modelDirectories
    const sessions = seatScope.sessions
    seatScope.slots.inject('conversation.input.model', () =>
      seatScope.slots.register(
        {
          name: 'conversation.input.model',
          locale: MODEL_NS,
          priority: -100,
          inject: (sessionId: any) => {
            const directory = models.directoryFor(sessionId)
            const available = sessions.subagentAddress(sessionId) === undefined
            return {
              available,
              directory: directory.store,
              load: () => {
                if (available) directory.load().catch(() => {})
              },
              select: (selection: any) =>
                available ? directory.select(selection).then(() => true, () => false) : Promise.resolve(false),
              settingsScope: scope,
            }
          },
        },
        ModelSelect,
      ),
    )
  })
}

export { apply, inject }
