# Changelog

All notable changes to **dsh-chat-tweaks** are documented here.

The format is based on [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/lang/zh-CN/).

## [Unreleased]

### Added

- 文档完善：`README.md` / `README_EN.md` 双语说明、`CHANGELOG.md`、功能截图（`docs/screenshots/`）。
- 发布准备：`package.json` 增加 `expose` 脚本、发布文件清单（README_EN / CHANGELOG / patch 脚本）。

## [0.1.0] - 2026-08-17

### Added

- **显示厂商名**：模型选择器（`conversation.input.model` 座位）同时显示 provider 显示名与模型名，区分不同厂商下的同名模型。
- **取消内容最大宽度**：消息列不再受 `748px` 限制，占满可用空间；用稳定 `[data-chat-flow]` 属性选择器 + `!important` 覆盖内置规则。
- **独立设置页**：`settings.section` 槽位注册「聊天增强」顶级标签页，与「模型 / 插件 / Agent 预设 / 文件提及」并列；每个功能一个开关，即时生效。
- **功能注册表**（`src/client/features.ts`）：新增 UI 功能 = 一条注册项 + 两句文案 + schema 字段，设置页自动多出一个开关。
- **命名空间暴露补丁**（`scripts/patch-apiproxy.mjs`）：幂等地把 `dsh-chat-tweaks` 加入 `dsh-host-apiproxy` 的浏览器设置白名单（本版本 DSH 的已知限制）。

### Fixed

- 修复 `settingsScope` 方法以未绑定 `this` 传给 `useSyncExternalStore` 导致的运行时崩溃（模型座位与设置行此前会抛 `Cannot read properties of undefined (reading 'store')`）。

[0.1.0]: https://github.com/haiyoucuv/dsh-chat-tweaks/releases/tag/v0.1.0
