import { useSyncExternalStore } from 'react'
import { FEATURES, featureEnabled } from './features.ts'
import type { SettingsScope } from './types.d'

/** Class-name map matching SettingsSection.module.css (inlined via data-plugin-css). */
const css: Record<string, string> = {
  section: '_dct_section',
  title: '_dct_title',
  desc: '_dct_desc',
  row: '_dct_row',
  rowCopy: '_dct_rowCopy',
  rowLabel: '_dct_rowLabel',
  rowDesc: '_dct_rowDesc',
  switchTrack: '_dct_switchTrack',
  switchThumb: '_dct_switchThumb',
  switchOn: '_dct_switchOn',
}

function clsx(...args: Array<string | false | null | undefined>): string {
  return args.filter(Boolean).join(' ')
}

type SwitchRowProps = {
  label: string
  desc: string
  checked: boolean
  disabled: boolean
  onChange: (next: boolean) => void
}

function SwitchRow({ label, desc, checked, disabled, onChange }: SwitchRowProps) {
  return (
    <div className={css.row}>
      <span className={css.rowCopy}>
        <span className={css.rowLabel}>{label}</span>
        <span className={css.rowDesc}>{desc}</span>
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        className={clsx(css.switchTrack, checked && css.switchOn)}
        disabled={disabled}
        onClick={() => onChange(!checked)}
      >
        <span className={css.switchThumb} />
      </button>
    </div>
  )
}

type SettingsSectionProps = {
  t: (key: string) => string
  scope: SettingsScope<Record<string, boolean | undefined>>
}

/**
 * Dedicated top-level settings page (settings.section) for dsh-chat-tweaks.
 * One switch per FEATURES registry entry mirrors the durable
 * dsh-chat-tweaks namespace; defaults are on while the section loads.
 * NOTE: subscribe/getSnapshot must be passed wrapped — the scope methods are
 * `this`-bound class methods and React invokes them unbound.
 */
function SettingsSection({ t, scope }: SettingsSectionProps) {
  const snapshot = useSyncExternalStore(
    (listener) => scope.subscribe(listener),
    () => scope.getSnapshot(),
  )
  const value = snapshot.value
  const disabled = snapshot.status !== 'ready' || !snapshot.writable

  const toggle = (key: string, next: boolean) => {
    scope.set(key, next).catch(() => {})
  }

  return (
    <section className={css.section} aria-labelledby="dsh-chat-tweaks-settings-title">
      <h2 id="dsh-chat-tweaks-settings-title" className={css.title}>
        {t('title')}
      </h2>
      <p className={css.desc}>{t('desc')}</p>
      {FEATURES.map((feature) => (
        <SwitchRow
          key={feature.key}
          label={t(feature.labelKey)}
          desc={t(feature.descKey)}
          checked={featureEnabled(feature, value)}
          disabled={disabled}
          onChange={(next) => toggle(feature.key, next)}
        />
      ))}
    </section>
  )
}

export default SettingsSection
