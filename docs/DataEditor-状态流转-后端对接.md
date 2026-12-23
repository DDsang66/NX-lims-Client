# DataEditor 状态流转 对接说明（前端 → 后端）

> 面向后端（`NX-lims-Server`）Agent / 开发者。
> 对应前端实现：`src/Views/DataEditor.vue`。
> 相关文档：`docs/DataEditor-Calculate-后端对接.md`。

## 1. 目标状态机

统一为三态，前后端字段值保持一致：

| 前端内部值 / DTO `status` | 界面展示 | 后端领域状态 | 含义 |
|---|---|---|---|
| `Pending` | Pending | `Created`（以及 `Pending`/`Generating`/`Failed`/`Unknown`） | 未开始（或尚未生成完成） |
| `InProgress` | In Progress | `InProccess` | 已进入处理阶段（打开过 / 保存过 / 计算过） |
| `Done` | Done | `Completed` / `Approved` / `Released` | 已完成 |

合法流转：

```
Created --(进入 Checklist: start)--> InProccess --(保存回调: MarkSaved，保持 InProccess)--> InProccess
InProccess --(Done: MarkDone)--> Completed
Completed --(撤回: reopen)--> InProccess
InProccess --(Calculate: MarkCalculated，状态不变)--> InProccess
```

前端已做归一化兼容：如果后端暂时仍返回 `"Saved"`，会被当成 `InProgress` 显示；
但请按本文档把 DTO 映射更新为 `"InProgress"`。

---

## 2. 修改点一：状态映射

`src/Application/Mappings/DataSheetMappingConfig.cs` 的 `MapStatus` 请改为：

```csharp
private static string MapStatus(DataSheetStatus status) => status switch
{
    DataSheetStatus.InProccess => "InProgress",
    DataSheetStatus.Completed or DataSheetStatus.Approved or DataSheetStatus.Released => "Done",
    _ => "Pending"
};
```

说明：
- `Created`、`Pending`、`Generating`、`Failed`、`Unknown` 都映射为 `Pending`（前端由 `start` 接口只把 `Created` 推进为 `InProccess`）。
- `DataSheetResponseDto.Status` 保持现有字段，不再使用 `"Saved"` 字面量。
- 前端已不再在本地把状态降级为 `Pending`：编辑中的“未保存修改”用前端 `dirty` 标记显示 `Unsaved`，与持久化状态解耦。

---

## 3. 新增接口一：进入 Checklist 时批量开始

### 3.1 请求

| 项目 | 值 |
|---|---|
| Method | `POST` |
| Path | `/api/DataEditor/start/{checkListId}` |
| Content-Type | 无 body（`checkListId` 走路径） |

示例：

```
POST /api/DataEditor/start/3f2c...-... 
```

### 3.2 后端行为要求

1. **只流转 Created**：把该 `checkListId` 下 `Status == DataSheetStatus.Created` 的所有 DataSheet 置为 `InProccess`；
   不得改动 `Pending`/`Generating`/`Failed`/`Completed`/`Approved`/`Released`/`Rejected` 等其他状态。
2. **原子 & 幂等**：用条件更新（如 `WHERE CheckListId = @id AND Status = 1`，对应 `Created = 1`）一次性完成；
   重复调用不会重复变更，也不会影响版本号（这是“开始处理”，不是内容变化，**不递增 `EditorVersion`**）。
   如需记录开始时间/操作人，可在同一次更新中写 `UpdateTime`（注意：前端主要用 `EditorVersion` 判断文件版本；
   为保持 `UpdateTime` 语义简单，建议这次不更新 `UpdateTime`，或同时递增 `EditorVersion` 保持一致——推荐直接不改元数据，只改 `Status`）。
3. **返回更新后的列表**：

```json
{
  "isSuccess": true,
  "value": [
    {
      "id": "datasheet-guid",
      "bacthId": "...",
      "reportNumber": "...",
      "checkListId": "checklist-guid",
      "testItemId": "...",
      "url": "/DocxModel/.../xxx.docx?v=2",
      "modelKey": "...",
      "updateTime": "2026-12-22T05:00:00Z",
      "editorVersion": 2,
      "status": "InProgress"
    }
  ],
  "error": null
}
```

   - `Result<List<DataSheetResponseDto>>`，返回该 Checklist 下最新的完整列表（前端按 `id` 匹配回写状态）。
   - 兼容：后端若只返回 `Result.Ok()`（无 `value`），前端会把“有文件且状态为 Pending”的条目本地置为 `InProgress`；
     但**推荐返回完整列表**，避免把未生成的 `Failed` 单据误判为已开始。

### 3.3 前端调用时机

- 仅在 `onSelectDocument`（点击 Select 成功加载 Checklist 列表后、打开首份文档前）调用一次；
- 仅当列表中存在 `status === Pending` 的条目时才发请求；
- 请求失败只记日志（`console.warn`），不阻塞打开文档。

---

## 4. 新增接口二：撤回 Done（Reopen）

### 4.1 请求

| 项目 | 值 |
|---|---|
| Method | `POST` |
| Path | `/api/DataEditor/reopen/{datasheetId}` |
| Content-Type | 无 body |

### 4.2 后端行为要求

1. **校验原状态**：只允许 `Status == DataSheetStatus.Completed` 撤回；
   - `Approved` / `Released`：拒绝，返回 `Result.Fail("已审核/已发布的数据单不能撤回")`；
   - 其他状态：返回 `Result.Fail("只有已完成的数据单才能撤回")`。
   - 注意：DTO 的 `Done` 合并了 `Completed/Approved/Released`，后端必须区分，不能只看 DTO 状态。
2. **领域方法**：在 `DataSheet` 上新增 `Reopen()`（或在应用服务中实现），把 `Status` 设为 `DataSheetStatus.InProccess`，
   并递增 `EditorVersion += 1`、更新 `UpdateTime`（严格递增，参考 `MarkSaved`/`MarkDone` 的写法）。
3. **回退 ChecklistItem 状态（关键）**：`MarkDone` 会通过 `DataSheetCompletedEvent` 把对应 ChecklistItem 标成 Completed。
   撤回时必须补偿：
   - 建议在领域层注册 `DataSheetReopenedEvent`，由新的 `DataSheetReopenedEventHandler` 把对应
     `ChecklistItem` 状态退回“进行中/未完成”（在 `CheckList` 聚合根上新增反向方法，如 `MarkItemInProgress`）；
   - 或在 `Reopen` 的同一事务中直接完成该回退；
   - 若同一 `TestItemId` 下还有其它 `ModelIndex` 的 DataSheet 处于 `Completed`，则 ChecklistItem 应保持 Completed/Bulk 视业务规则而定（建议按“该 TestItem 下是否仍有未完成 DataSheet”重新判定，与 `DataSheetCompletedEventHandler` 口径一致）。
4. **返回**：`Result`（`isSuccess` / `error`）。前端成功后会把本地状态改为 `InProgress`，并重建 OnlyOffice 编辑器（编辑模式）。

### 4.3 前端交互

- 顶部新增 **Reopen** 按钮，仅当当前文档 `status === Done` 时可用；
- 点击后 `ElMessageBox.confirm` 二次确认；
- 成功后调用 `rebuildEditorForDatasheet`（重拉 URL/版本、换唯一 `documentKey`、重建编辑器，`permissions.edit = true`、`mode = 'edit'`）；
- 失败展示后端 `error`。

---

## 5. 现有接口的配合调整

| 接口 | 调整要求 |
|---|---|
| `GET /api/DataEditor/get/{checklistId}` | 返回的 `status` 使用新三态值（`Pending` / `InProgress` / `Done`）；只读，不做状态变更 |
| `GET /api/DataEditor/get-by-report/{reportNo}` | 同上 |
| `POST /api/DataEditor/onlyoffice/callback`（`SaveFromOnlyOffice`） | 保存仍走 `MarkSaved`，状态保持/置为 `InProccess`（前端显示 `In Progress`）；建议增加保护：`Completed/Approved/Released` 时不应被回调改回 `InProccess`（Done 后前端是只读，但后端应兜底） |
| `POST /api/DataEditor/calculate` | 成功 `MarkCalculated` 后状态不变（若为 `InProccess` 仍为 `InProccess`）；`Completed` 拒绝；建议同时拒绝 `Approved/Released` |
| `POST /api/DataEditor/mark-done/{datasheetId}` | 只允许 `InProccess → Completed`；对 `Pending`/`Created` 等其他状态返回 `Result.Fail`（前端已拦截，后端兜底） |

---

## 6. 联调测试用例

| 场景 | 期望 |
|---|---|
| Select 一份刚生成的 Checklist（全部 `Created`） | 调 `start`；返回列表状态全为 `InProgress`；前端 Pending 计数归零、In Progress 计数增加 |
| 再次进入同一 Checklist（全部 `InProgress`/`Done`） | 前端不调 `start`；状态不变 |
| `start` 遇到部分 `Failed`（无 url） | 只把 `Created` 改 `InProccess`，`Failed` 仍为 `Pending` |
| `start` 重复调用 | 幂等，无额外状态/版本变化 |
| 在编辑器编辑未保存 | 仅前端显示 `Unsaved` 徽标，状态仍为 `In Progress`；后端状态不变 |
| 保存回调成功 | 后端 `InProccess` + `EditorVersion+1`；前端 `Unsaved` 消失 |
| 点 Done | 后端 `Completed`，前端 `Done`，编辑器重建为只读 |
| 点 Reopen（Done 状态） | 后端 `Completed → InProccess`，`EditorVersion+1`，ChecklistItem 状态回退；前端 `In Progress`，编辑器可编辑 |
| 对 Approved/Released 调 `reopen` | 返回 `isSuccess:false`，状态不变 |
| 对 Pending/Created 调 `mark-done` | 返回 `isSuccess:false`，状态不变 |

---

## 7. 前后端字段/接口速查

- 状态字段：`DataSheetResponseDto.status`，取值 `Pending` / `InProgress` / `Done`
- 前端内部状态值：`Pending` / `InProgress` / `Done`（兼容旧值 `Saved` → `InProgress`）
- 新接口：
  - `POST /api/DataEditor/start/{checkListId}` → `Result<List<DataSheetResponseDto>>`
  - `POST /api/DataEditor/reopen/{datasheetId}` → `Result`
- 已有接口：
  - `GET  /api/DataEditor/get/{checklistId}` → `Result<List<DataSheetResponseDto>>`
  - `GET  /api/DataEditor/get-by-report/{reportNo}` → `Result<List<DataSheetResponseDto>>`
  - `POST /api/DataEditor/calculate` → `Result`（body `{ datasheetId }`）
  - `POST /api/DataEditor/mark-done/{datasheetId}` → `Result`
  - `POST /api/DataEditor/onlyoffice/callback?datasheetId=...` → `{ error: 0 }`
