import { settingsNamespace } from "@deepseek-ai/dsh-settings";
import z from "@deepseek-ai/schemastery";

/** Settings namespace owned by the dsh-chat-tweaks plugin. */
export const SETTINGS_NAMESPACE = "dsh-chat-tweaks";
/** Field carrying whether the composer model seat shows the provider display name. */
export const SHOW_PROVIDER_FIELD = "showProviderLabel";
/** Field carrying whether the chat column's max-width is removed (full width). */
export const FULL_WIDTH_FIELD = "fullWidth";

/**
 * Durable dsh-chat-tweaks schema; also the wire envelope the browser scope
 * validates against. Every UI feature switch lives here AND in the client
 * FEATURES registry (src/client/features.ts) — keep the field keys and
 * defaults in sync when adding a feature.
 */
export const ChatTweaksSettingsSchema = z.object({
  [SHOW_PROVIDER_FIELD]: z.boolean().default(true),
  [FULL_WIDTH_FIELD]: z.boolean().default(true),
});

/** Cordis plugin identity (used by the loader/composition). */
export const name = "dsh-chat-tweaks";
/** Node half waits for the settings service before registering the namespace. */
export const inject = ["settings"];

/**
 * Host half of the plugin: register the durable settings namespace so the
 * browser settingsScope can read/write the two feature switches.
 * @param ctx - Host cordis context.
 */
export function apply(ctx: any): void {
  ctx.inject(["settings"], (settingsCtx: any) => {
    settingsCtx.settings.register(settingsNamespace(SETTINGS_NAMESPACE), ChatTweaksSettingsSchema);
  });
}
