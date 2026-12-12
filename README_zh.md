# Jaxon Hu · Midnight Studio

[English](README.md) · [访问网站](https://jaxonhu1024.github.io/)

这是我的中英文个人网站，记录我在 AI 智能体和多模态系统上的工作。雨夜工作室和显示器内容均为概念插画。

## 本地开发

使用 `.node-version` 指定的 Node.js 版本，最低要求为 22.13。

```sh
npm ci
npx playwright install --only-shell chromium webkit
npm run dev
```

页面由 React、TypeScript 和 Vinext 构建。初始 HTML 包含双语正文，默认英文，`jaxon.lang` 在当前浏览器中保存语言偏好。菜单可以暂停动效。离开首屏、切换至后台标签页或开启系统减弱动效后，雨滴和指针视差会停止。

主要入口为 `#home`、`#work`、`#about` 和 `#contact`。论文默认折叠在关于我区域。正文在 `app/page.tsx`，公开联系方式在 `app/profile.ts`，优化过的图片在 `public/assets/`。请只提交可以公开的内容。

## 验收与发布

| 命令 | 用途 |
| --- | --- |
| `npm run typecheck` 和 `npm run lint` | 检查类型和代码规范 |
| `npm test` | 构建并检查服务端 HTML、导航、动画及持续集成配置 |
| `npm run export:github-pages` | 构建并导出首页、404 页、许可说明和静态资源 |
| `npm run test:export` | 检查导出的元数据、资源引用、预加载与体积预算 |
| `npm run test:browser` | 使用 Playwright 在本地静态导出上检查布局、交互、弱网与降级行为 |
| `npm run verify` | 依次执行完整验收 |

执行 `STUDIO_SCREENSHOTS=output/playwright/studio-v2 npm run verify` 可留存各视口截图。项目约定的八种视口与性能要求见 `AGENTS.md`，发布前的检查记录见[设计验收](design-qa.md)。

拉取请求会触发 GitHub Actions 验证。推送到 `main` 且验收通过后，工作流将 `github-pages-dist/` 部署到 GitHub Pages。导出目录不提交，运行时无需后端、数据库或远程字体服务。
