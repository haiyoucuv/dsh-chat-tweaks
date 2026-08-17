// dsh-chat-tweaks feature registry — the single extension point for new UI
// tweaks. To add a feature:
//   1. add one entry to FEATURES below (key must match a host schema field in
//      src/index.ts, defaults must agree),
//   2. add the label/desc locale keys to `zh`/`en` in index.tsx,
//   3. implement the side effect: a pure `apply(enabled)` for CSS/DOM features,
//      or a reactive read of the settings scope inside a component for render
//      features (see ModelSelect's showProviderLabel handling).
// The settings row (SettingsRow.tsx) renders one switch per entry, and
// apply() drives every `apply`-carrying feature from the durable scope.

export type Feature = {
  /** settings namespace field name (must exist in the host schema). */
  key: string
  /** locale key for the switch label. */
  labelKey: string
  /** locale key for the switch description. */
  descKey: string
  /** default value; must match the host schema default. */
  default: boolean
  /** effect features apply/remove a CSS/DOM side effect when the switch flips. */
  apply?: (enabled: boolean) => void
}

/** data-plugin-css id of the full-width style tag. */
const FULL_WIDTH_CSS_ID = 'dsh-chat-tweaks/full-width'
/**
 * Full-width chat column: the message column carries the stable
 * `data-chat-flow` attribute (hash-independent), and the "scroll to bottom"
 * seat is its next sibling. !important beats the stock .Md3f7G_column rule
 * regardless of style-tag order.
 */
const FULL_WIDTH_CSS = [
  '[data-chat-flow]{max-width:none!important}',
  '[data-chat-flow] + *{padding-right:0!important}',
].join('\n')

/** Add or remove the full-width style tag. */
function applyFullWidth(enabled: boolean): void {
  if (typeof document === 'undefined') return
  const selector = 'style[data-plugin-css=' + JSON.stringify(FULL_WIDTH_CSS_ID) + ']'
  const existing = document.querySelector(selector)
  if (enabled) {
    if (existing !== null) return
    const tag = document.createElement('style')
    tag.dataset.plugin = 'dsh-chat-tweaks'
    tag.dataset.pluginCss = FULL_WIDTH_CSS_ID
    tag.textContent = FULL_WIDTH_CSS
    document.head.appendChild(tag)
  } else {
    existing?.remove()
  }
}

/**
 * The feature table. Order here is the order of the switches in
 * Settings → General → 聊天增强.
 */
export const FEATURES: Feature[] = [
  {
    key: 'showProviderLabel',
    labelKey: 'showProvider.label',
    descKey: 'showProvider.desc',
    default: true,
    // render feature: read reactively by ModelSelect from the settings scope.
  },
  {
    key: 'fullWidth',
    labelKey: 'fullWidth.label',
    descKey: 'fullWidth.desc',
    default: true,
    apply: applyFullWidth,
  },
]

/** Resolve one feature switch's effective value while settings are loading. */
export function featureEnabled(feature: Feature, value: Record<string, boolean | undefined> | undefined): boolean {
  return value?.[feature.key] ?? feature.default
}
