# DataEditor Calculate 接口对接说明（前端 → 后端）

> 面向后端（`NX-lims-Server`）Agent / 开发者。
> 对应前端实现：`src/Views/DataEditor.vue` → `onCalculate()` / `rebuildEditorForDatasheet()`。

## 1. 背景

DataEditor 页面顶部新增了 **Calculate** 按钮：用户编辑数据单（OnlyOffice 中的 docx）并保存后，
点击 Calculate 触发后端对当前数据单执行自动计算，计算完成后前端刷新编辑器展示最新内容。

当前前端已按本文档契约实现完毕；后端 `DataEditorController` 尚未提供该端点。

## 2. 接口契约

### 2.1 请求

| 项目 | 值 |
|---|---|
| Method | `POST` |
| Path | `/api/DataEditor/calculate`（控制器路由 `api/[controller]`，前端调用 `/dataeditor/calculate`） |
| Content-Type | `application/json` |
| Header | `accessToken: <token>`（前端 axios 拦截器自动带上，若该接口需要鉴权请按现有方式处理） |

请求体：

```json
{
  "datasheetId": "0f4c2a1e-8b7d-4e65-9a3c-1d2e3f4a5b6c"
}
```

- `datasheetId`：数据单 ID（GUID 字符串），由前端从当前打开文档的 `currentDatasheetId` 取得。

### 2.2 响应

后端统一返回 `Result`（`src/Domain/Share/Result.cs`），HTTP 200：

成功：

```json
{
  "isSuccess": true,
  "error": null,
  "errorCode": null,
  "errorDetails": null
}
```

失败：

```json
{
  "isSuccess": false,
  "error": "可直接展示给用户的中文错误信息",
  "errorCode": null,
  "errorDetails": null
}
```

前端判定规则：

- HTTP 非 2xx → 取 `response.data.error` 或 `error.message` 提示失败；
- HTTP 200 但 `res.data.isSuccess === false` → 取 `res.data.error` 提示失败；
- 其余（`isSuccess === true` 或无 `isSuccess` 字段）视为成功。

### 2.3 推荐后端骨架

```csharp
public record CalculateDataSheetDto(string? DatasheetId);

[HttpPost("calculate")]
public async Task<Result> Calculate([FromBody] CalculateDataSheetDto dto, CancellationToken ct)
{
    if (dto == null || !Guid.TryParse(dto.DatasheetId, out var datasheetId))
        return Result.Fail("datasheetId 无效");

    return await _dataSheetService.CalculateAsync(datasheetId, ct);
}
```

对应 `DataSheetService.CalculateAsync(Guid datasheetId, CancellationToken ct)` 建议职责见第 3 节。

## 3. 后端必须满足的行为约束

1. **校验单据存在**：按 `datasheetId` 查询 DataSheet，不存在返回 `Result.Fail("Datasheet 不存在")`。

2. **状态约束**：`Done`（领域枚举 `DataSheetStatus.Completed`）不允许计算，返回
   `Result.Fail("该数据单已完成，不能重新计算")`。前端按钮已禁用，但后端仍需兜底。
   计算成功后**保持原状态不变**，不得标记为 `Done`。

3. **同步完成，成功返回时文件必须已落盘**：前端收到成功响应后会立即重新调用
   `GET /api/DataEditor/get/{checklistId}` 并重建 OnlyOffice 编辑器。若后端异步计算，
   前端会刷新到旧内容。因此计算和写文件必须在返回 `Ok` 之前全部完成。

4. **操作对象是最新已保存的 docx**：读取路径与 `SaveFromOnlyOffice` 一致——`datasheet.Url`
   为相对 `WebRootPath` 的路径（需做 `..` 越界保护）。前端在 `Pending`（编辑器有未保存修改）时
   会拦截并提示用户先保存，所以请求到达时 Latest 文件即用户保存后的版本。

5. **结果写回文件**：
   - 推荐**覆盖原路径**（与 OnlyOffice 回调相同物理路径）；
   - 若后端改为生成新路径，必须同时更新 `datasheet.Url` 并持久化。

6. **递增版本号与更新时间**：成功落盘后更新 DataSheet 的 `EditorVersion += 1` 与 `UpdateTime`
   （建议在领域实体上新增 `MarkCalculated()` 方法，参考 `MarkSaved()`：
   `UpdateTime` 严格递增、`EditorVersion += 1`，但**不改 `Status`**）。
   `DataSheetMappingConfig` 生成的 `Url` 会拼上 `?v={EditorVersion}`，版本递增可让列表、
   其他页面与缓存一致失效。前端本身也会用「唯一 documentKey」强制 DS 重拉，但版本号仍然需要正确递增。

7. **错误信息可读**：失败时 `Error` 写中文可读文案（前端直接 `ElMessage.error` 展示）。

## 4. 前端触发流程（供联调对照）

```
用户点击 Calculate
  ↓
校验：calculating 防重入 / 必须有 currentDatasheetId / 状态 != Done / 状态 != Pending
  ↓
POST /dataeditor/calculate  body: { datasheetId }
  ↓ 失败（HTTP 异常 或 isSuccess === false）→ ElMessage.error(error) 结束
  ↓ 成功
refetchDatasheet(datasheetId)
  → GET /dataeditor/get/{checkListId}，按 dto.id === datasheetId 找到对应项
  → 取 dto.url（buildPreviewUrl 转为 /dataeditor/datasheet/download/...）与 editorVersion ?? updateTime
  → 写回 editorCache 条目的 documentUrl / version
  ↓
documentKey = buildDocKey(datasheetId, version, unique=true)   // 追加随机后缀，强制 DS 重拉
  ↓
destroyEditor() → nextTick → initWordPreview(entry)            // 重建 OnlyOffice 编辑器
  ↓
ElMessage.success('计算完成')
```

说明：前端重建编辑器时会带上 `?datasheetId=...` 的 OnlyOffice callbackUrl（不变）。
若用户请求期间切换到了别的数据单，前端只更新缓存，不会重建当前编辑器。

## 5. 联调 / 测试用例

`curl` 示例（按实际部署地址替换）：

```bash
curl -X POST "http://localhost:5000/api/DataEditor/calculate" \
  -H "Content-Type: application/json" \
  -H "accessToken: <token>" \
  -d '{"datasheetId":"<datasheet-guid>"}'
```

| 场景 | 期望 |
|---|---|
| 正常 Saved 单据 | 返回 `isSuccess:true`；磁盘 docx 已更新；`EditorVersion` +1；前端重建后显示新内容 |
| 不存在的 datasheetId | `isSuccess:false`，error 可读 |
| datasheetId 非法 GUID | `isSuccess:false`，error 可读（或 400） |
| Done 状态的单据 | `isSuccess:false`，error 可读，文件不被修改 |
| 计算过程抛异常 | `isSuccess:false`；文件不被半写入损坏（建议先写临时文件再替换） |
| 连续点击 Calculate | 前端 `calculating` 防重入；后端不需要特殊幂等，但结果应可重复计算 |

## 6. 相关文档

- `DataSheetResponseDto.Status` 已由后端补充；状态三态映射及 `start` / `reopen` 接口见
  `docs/DataEditor-状态流转-后端对接.md`（状态值改为 `Pending` / `InProgress` / `Done`）。
- Calculate 成功后状态保持不变；若单据为 `Done`，前端按钮禁用且后端拒绝。
