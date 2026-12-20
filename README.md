# 小记 (xiaoji)

温柔、清晰、简约的个人 Local-First iOS 记账 PWA。零构建静态托管，开箱即用，支持离线完整记账与 GitHub 私有仓库后台静默同步。

## 特性
- **Local-First 秒开 + 离线可用**：所有读写直读本地存储，无阻塞 Loading，Service Worker 缓存应用外壳。
- **非阻塞 GitHub 云同步**：固定同步至私有仓库 `pwa-data` 的 `xiaoji/xiaoji.json`，基于 `id` / `updatedAt` / `deletedAt` 增量合并，自动处理 `404` / `409`，PAT 仅存本地。
- **整数「分」计算器键盘**：内置 `0-9`、`.`、`+`、`-`、退格、清空与智能 `=` / 保存按键，杜绝浮点误差。
- **防误删双保险**：所有删除必须二次确认并展示账单摘要；删除后提供「撤销」Toast 及 30 天「最近删除（回收站）」。
- **两级自定义分类 + 261 个矢量图标**：全站零 Emoji，支持搜索/分组挑选图标与柔和配色；关联账单分类自动安全归档。
- **定期账单自动入账**：支持按月/按季/按年、月末边界夹紧（29/30/31 日），基于 `ruleId + billingPeriod` 幂等防重。
- **预算管理与超支轻提醒**：支持月度总预算与一/二级分类预算（一级自动汇总二级），超支时温和提示。
- **跨平台导入导出**：支持微信、支付宝（GBK/GB18030）、钱迹、鲨鱼、一木、Timi、通用 CSV/XLSX 与 JSON 备份；导出支持 UTF-8 BOM CSV、Excel `.xlsx`、主流平台模板与完整 JSON。
- **iOS Standalone PWA**：适配 `viewport-fit=cover`、`safe-area-inset-*`、`100dvh`、动态 `theme-color` 及 `/xiaoji/` 二级路径。

## 云端同步配置
1. 前往 GitHub → Settings → Developer settings → Personal access tokens → **Fine-grained tokens**。
2. 新建令牌，Repository access 选择 **Only select repositories → `pwa-data`**，Permissions → **Contents: Read and write**。
3. 在「小记 → 设置 → 云端同步」填入 GitHub 用户名与该 PAT，点击「保存并立即同步」。
