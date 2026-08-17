import { settingsNamespace } from "@deepseek-ai/dsh-settings";
import z from "@deepseek-ai/schemastery";
const SETTINGS_NAMESPACE = "dsh-chat-tweaks";
const SHOW_PROVIDER_FIELD = "showProviderLabel";
const FULL_WIDTH_FIELD = "fullWidth";
const ChatTweaksSettingsSchema = z.object({
  [SHOW_PROVIDER_FIELD]: z.boolean().default(true),
  [FULL_WIDTH_FIELD]: z.boolean().default(true)
});
const name = "dsh-chat-tweaks";
const inject = ["settings"];
function apply(ctx) {
  ctx.inject(["settings"], (settingsCtx) => {
    settingsCtx.settings.register(settingsNamespace(SETTINGS_NAMESPACE), ChatTweaksSettingsSchema);
  });
}
export {
  ChatTweaksSettingsSchema,
  FULL_WIDTH_FIELD,
  SETTINGS_NAMESPACE,
  SHOW_PROVIDER_FIELD,
  apply,
  inject,
  name
};
