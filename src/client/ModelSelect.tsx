import { useSyncExternalStore, useState, useRef, useMemo, useEffect, useId } from 'react'
import { jsx, jsxs, Fragment } from 'react/jsx-runtime'
import {
  IconChevronDownOutline14,
  IconChevronRightOutline14,
  IconCheckOutline16,
  IconWarningOutline16,
  Toast,
} from '@deepseek-ai/dsh-client-ui-primitives'
import type { ModelCatalogFailure, ModelCatalogModel, ModelProviderGroup, ModelSelection, SettingsScope } from './types.d'

/** Class-name map matching ModelSelect.module.css (inlined via data-plugin-css). */
const css: Record<string, string> = {
  root: '_dct_root',
  trigger: '_dct_trigger',
  triggerLabel: '_dct_triggerLabel',
  triggerProvider: '_dct_triggerProvider',
  triggerEffort: '_dct_triggerEffort',
  chevron: '_dct_chevron',
  chevronOpen: '_dct_chevronOpen',
  menu: '_dct_menu',
  status: '_dct_status',
  empty: '_dct_empty',
  error: '_dct_error',
  warning: '_dct_warning',
  retry: '_dct_retry',
  groups: '_dct_groups',
  group: '_dct_group',
  groupTitle: '_dct_groupTitle',
  option: '_dct_option',
  selected: '_dct_selected',
  optionCopy: '_dct_optionCopy',
  modelName: '_dct_modelName',
  description: '_dct_description',
  check: '_dct_check',
  cell: '_dct_cell',
  cellLabel: '_dct_cellLabel',
  cellValue: '_dct_cellValue',
  cellChevron: '_dct_cellChevron',
}

function clsx(...args: Array<string | false | null | undefined>): string {
  return args.filter(Boolean).join(' ')
}

type DirectoryFace = {
  getSnapshot(): any
  subscribe(fn: () => void): () => void
}
type EffortChoice = { key: string; effort: string | undefined; label: string; description?: string }
type ModelSelectProps = {
  locked: boolean
  available: boolean
  directory: DirectoryFace
  load: () => void
  select: (selection: ModelSelection) => Promise<boolean>
  t: (key: string, params?: Record<string, string>) => string
  settingsScope: SettingsScope<{ showProviderLabel?: boolean }>
}

function ModelSelect({ locked, available, directory, load, select, t, settingsScope }: ModelSelectProps) {
  const state = useSyncExternalStore((fn) => directory.subscribe(fn), () => directory.getSnapshot())
  // Reactive mirror of the dsh-chat-tweaks settings section. NOTE: the scope
  // methods are `this`-bound class methods — wrap them so React (which calls
  // subscribe/getSnapshot unbound) does not crash on `this.store`.
  const settingsSnapshot = useSyncExternalStore(
    (listener) => settingsScope.subscribe(listener),
    () => settingsScope.getSnapshot(),
  )
  const showProvider = settingsSnapshot.value?.showProviderLabel !== false
  const [open, setOpen] = useState(false)
  const [pane, setPane] = useState<'root' | 'model' | 'effort'>('root')
  const lastActionRef = useRef<'load' | 'select'>('load')
  const [toast, setToast] = useState<{ seq: number; text: string } | null>(null)
  const toastSeq = useRef(0)
  const rootRef = useRef<HTMLDivElement | null>(null)
  const triggerRef = useRef<HTMLButtonElement | null>(null)
  const itemRefs = useRef<Array<HTMLElement | null>>([])
  const id = useId()

  const choices = useMemo(
    () =>
      (state.groups as ModelProviderGroup[]).flatMap((group) =>
        group.models.map((model) => ({
          group,
          model,
          selection: {
            provider: group.id,
            model: model.id,
            ...(model.reasoning?.defaultEffort === undefined ? {} : { reasoningEffort: model.reasoning.defaultEffort }),
          },
        })),
      ),
    [state.groups],
  )
  const currentChoice =
    choices[
      state.current === null
        ? -1
        : choices.findIndex(
            (c) => c.selection.provider === state.current?.provider && c.selection.model === state.current.model,
          )
    ]
  const reasoning = currentChoice?.model.reasoning
  const effectiveEffort = state.current?.reasoningEffort ?? reasoning?.defaultEffort
  const effortLabel =
    reasoning === undefined
      ? undefined
      : effectiveEffort === undefined
        ? t('effort.providerDefault')
        : reasoning.efforts.find((level) => level.id === effectiveEffort)?.name ?? effectiveEffort
  const effortChoices = useMemo<EffortChoice[]>(
    () =>
      reasoning === undefined
        ? []
        : [
            ...(reasoning.defaultEffort === undefined
              ? [{ key: 'provider-default', effort: undefined, label: t('effort.providerDefault') }]
              : []),
            ...reasoning.efforts.map((effort) => ({
              key: `effort:${effort.id}`,
              effort: effort.id,
              label: effort.name,
              ...(effort.description === undefined ? {} : { description: effort.description }),
            })),
          ],
    [reasoning, t],
  )
  const busy = state.status === 'selecting'
  const reload = () => {
    lastActionRef.current = 'load'
    load()
  }

  useEffect(() => {
    if (available) {
      lastActionRef.current = 'load'
      load()
    }
  }, [available, load])

  useEffect(() => {
    if (!open) return
    const closeOutside = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', closeOutside)
    return () => {
      document.removeEventListener('mousedown', closeOutside)
    }
  }, [open])

  if (!available) return null

  const show = () => {
    setPane('root')
    setOpen(true)
    reload()
  }
  const close = (restoreFocus = false) => {
    setOpen(false)
    setPane('root')
    if (restoreFocus)
      queueMicrotask(() => {
        triggerRef.current?.focus()
      })
  }
  const moveFocus = (offset: number) => {
    const items = itemRefs.current.filter((item) => item !== null)
    if (items.length === 0) return
    const active = items.findIndex((item) => item === document.activeElement)
    items[(Math.max(active, 0) + offset + items.length) % items.length]?.focus()
  }
  const onRootKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'Escape' && open) {
      event.preventDefault()
      if (pane !== 'root') setPane('root')
      else close(true)
      return
    }
    if (!open) return
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      moveFocus(event.key === 'ArrowDown' ? 1 : -1)
    }
  }
  const onBlur = (event: React.FocusEvent) => {
    if (event.relatedTarget instanceof Node && rootRef.current?.contains(event.relatedTarget)) return
    close()
  }
  const settleSelection = (accepted: boolean) => {
    if (accepted) {
      if (rootRef.current !== null) close(true)
      return
    }
    const message = directory.getSnapshot().error
    if (message !== null) {
      toastSeq.current += 1
      setToast({ seq: toastSeq.current, text: t('error.action', { message }) })
    }
  }
  const choose = (selection: ModelSelection) => {
    if (state.current?.provider === selection.provider && state.current.model === selection.model) {
      close(true)
      return
    }
    lastActionRef.current = 'select'
    select(selection).then(settleSelection)
  }
  const chooseEffort = (effort: string | undefined) => {
    if (state.current === null) return
    if (effectiveEffort === effort) {
      close(true)
      return
    }
    const selection = {
      provider: state.current.provider,
      model: state.current.model,
      ...(effort === undefined ? {} : { reasoningEffort: effort }),
    }
    lastActionRef.current = 'select'
    select(selection).then(settleSelection)
  }

  // ★ trigger shows provider displayName + model name, unless the
  // "showProviderLabel" switch is off (then it behaves like the stock seat).
  const providerLabel = currentChoice?.group.name
  const modelLabel = currentChoice?.model.name ?? t('trigger.fallback')
  const triggerLabel =
    providerLabel === undefined || !showProvider
      ? modelLabel
      : effortLabel === undefined
        ? `${providerLabel} · ${modelLabel}`
        : `${providerLabel} · ${modelLabel} · ${effortLabel}`
  const triggerAria =
    currentChoice === undefined
      ? t('trigger.selectAria')
      : effortLabel === undefined
        ? t('trigger.aria', { model: modelLabel })
        : t('trigger.ariaEffort', { model: modelLabel, effort: effortLabel })

  itemRefs.current = []
  let itemIndex = 0
  const itemRef = () => {
    const at = itemIndex++
    return (node: HTMLElement | null) => {
      itemRefs.current[at] = node
    }
  }

  return (
    <div ref={rootRef} className={css.root} onKeyDown={onRootKeyDown} onBlur={onBlur}>
      <button
        ref={triggerRef}
        type="button"
        className={css.trigger}
        aria-label={triggerAria}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? `${id}-menu` : undefined}
        title={triggerLabel}
        disabled={locked}
        onClick={() => {
          if (open) close()
          else show()
        }}
      >
        {showProvider && providerLabel !== undefined && (
          <span className={css.triggerProvider}>{providerLabel}</span>
        )}
        <span className={css.triggerLabel}>{modelLabel}</span>
        {effortLabel !== undefined && <span className={css.triggerEffort}>{effortLabel}</span>}
        <IconChevronDownOutline14 className={clsx(css.chevron, open && css.chevronOpen)} />
      </button>

      {open && (
        <div id={`${id}-menu`} className={css.menu} role="menu" aria-label={t('menu.aria')}>
          {state.status === 'loading' && <div className={css.status}>{t('status.loading')}</div>}
          {lastActionRef.current === 'load' && state.error !== null && (
            <div className={css.error}>
              <span>{state.error}</span>
              <button type="button" className={css.retry} onClick={reload}>
                {t('action.reload')}
              </button>
            </div>
          )}
          {(state.failures ?? []).map((failure: ModelCatalogFailure) => (
            <div key={failure.id} className={css.warning}>
              <span>{t('warning.groupLoad', { name: failure.name, message: failure.message })}</span>
              <button type="button" className={css.retry} onClick={reload}>
                {t('action.reload')}
              </button>
            </div>
          ))}

          {pane === 'root' && (
            <>
              <button
                type="button"
                className={css.cell}
                ref={itemRef()}
                disabled={busy}
                onClick={() => setPane('model')}
              >
                <span className={css.cellLabel}>{t('menu.model')}</span>
                <span className={css.cellValue}>{modelLabel}</span>
                <IconChevronRightOutline14 className={css.cellChevron} />
              </button>
              <button
                type="button"
                className={css.cell}
                ref={itemRef()}
                disabled={busy || reasoning === undefined}
                onClick={() => setPane('effort')}
              >
                <span className={css.cellLabel}>{t('menu.effort')}</span>
                <span className={css.cellValue}>{effortLabel ?? t('effort.providerDefault')}</span>
                <IconChevronRightOutline14 className={css.cellChevron} />
              </button>
            </>
          )}

          {pane === 'model' && (
            <div className={clsx(css.groups, 'scrollable')}>
              {state.groups.map((group: ModelProviderGroup) => {
                const headingId = `${id}-${group.id}`
                return (
                  <div key={group.id} className={css.group}>
                    <div id={headingId} className={css.groupTitle}>
                      {group.name}
                    </div>
                    {group.models.map((model: ModelCatalogModel) => {
                      const selected =
                        state.current?.provider === group.id && state.current.model === model.id
                      return (
                        <button
                          key={model.id}
                          type="button"
                          ref={itemRef()}
                          role="menuitemradio"
                          aria-checked={selected}
                          aria-labelledby={headingId}
                          className={clsx(css.option, selected && css.selected)}
                          disabled={busy}
                          onClick={() =>
                            choose({
                              provider: group.id,
                              model: model.id,
                              ...(model.reasoning?.defaultEffort === undefined
                                ? {}
                                : { reasoningEffort: model.reasoning.defaultEffort }),
                            })
                          }
                        >
                          <span className={css.optionCopy}>
                            <span className={css.modelName}>{model.name}</span>
                            {model.description !== undefined && (
                              <span className={css.description}>
                                {`${group.name} · ${model.description}`}
                              </span>
                            )}
                          </span>
                          <span className={css.check}>{selected ? <IconCheckOutline16 /> : null}</span>
                        </button>
                      )
                    })}
                  </div>
                )
              })}
              {state.groups.length === 0 && (
                <div className={css.empty}>
                  {state.status === 'error' ? state.error : t('empty.models')}
                </div>
              )}
            </div>
          )}

          {pane === 'effort' && (
            <div className={clsx(css.groups, 'scrollable')}>
              {effortChoices.length === 0 && <div className={css.empty}>{t('empty.efforts')}</div>}
              {effortChoices.map((level) => (
                <button
                  key={level.key}
                  type="button"
                  ref={itemRef()}
                  role="menuitemradio"
                  aria-checked={effectiveEffort === level.effort}
                  className={clsx(css.option, effectiveEffort === level.effort && css.selected)}
                  disabled={busy}
                  onClick={() => chooseEffort(level.effort)}
                >
                  <span className={css.optionCopy}>
                    <span className={css.modelName}>{level.label}</span>
                    {level.description !== undefined && (
                      <span className={css.description}>{level.description}</span>
                    )}
                  </span>
                  <span className={css.check}>
                    {effectiveEffort === level.effort ? <IconCheckOutline16 /> : null}
                  </span>
                </button>
              ))}
            </div>
          )}

          {toast !== null && (
            <Toast
              text={toast.text}
              icon={<IconWarningOutline16 />}
              anchor={rootRef.current?.closest('[data-composer-card]') ?? null}
              onDone={() => setToast(null)}
            />
          )}
        </div>
      )}
    </div>
  )
}

export default ModelSelect
