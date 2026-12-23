<template>
  <div class="allContainer">
    <div class="pageWrapper">
      <!-- 查询条件区 -->
      <div class="mainSelectContainer">
        <div>
          <el-text size="large">ChecklistId</el-text>
          <el-input placeholder=""
                    v-model="searchParams.checklistId"
                    style="width: 180px;"
                    clearable
                    @keyup.enter="search" />
        </div>
        <div>
          <el-text size="large">ReportNo.</el-text>
          <el-input placeholder=""
                    v-model="searchParams.reportNumber"
                    style="width: 180px;"
                    clearable
                    @keyup.enter="search" />
        </div>
        <div>
          <el-text size="large">TimeOpt</el-text>
          <el-select v-model="searchParams.timeOpt" style="width: 150px" disabled>
            <el-option value="createdTime" label="Created Time" />
          </el-select>
          <el-text size="large">TimeType</el-text>
          <el-select v-model="searchParams.timeType"
                     style="width: 140px"
                     @change="timeTypeChange">
            <el-option v-for="type in DatePickerType"
                       :key="type.value"
                       :value="type.value"
                       :label="type.label" />
          </el-select>
          <el-text size="large">Time Range</el-text>
          <el-date-picker v-model="searchParams.timeRange"
                          :type="searchParams.timeType"
                          placeholder=""
                          :value-format="datePickerValueFormat"
                          start-placeholder="Start"
                          end-placeholder="End" />
        </div>
        <div>
          <el-text>Status</el-text>
          <el-select v-model="searchParams.status"
                     style="width: 150px"
                     @change="search">
            <el-option value="All" label="All" />
            <el-option value="Created" label="Created" />
            <el-option value="InProgress" label="In Progress" />
            <el-option value="Completed" label="Completed" />
            <el-option value="Approved" label="Approved" />
            <el-option value="Released" label="Released" />
            <el-option value="Rejected" label="Rejected" />
          </el-select>
        </div>
        <div>
          <el-button type="primary" @click="search">Search</el-button>
        </div>
      </div>

      <!-- 主表格 -->
      <el-table v-loading="loading"
                class="removeTableGaps roundedTable"
                :data="reportList"
                border
                row-key="checklistId"
                style="width:100%;" height="75%">
        <!-- 展开：子表格（保持原样，未改动） -->
        <el-table-column type="expand">
          <template #default="props">
            <div style="margin-left: 50px;">
              <el-table class="roundedTable"
                        :data="props.row.items || []"
                        style="width: 100%"
                        border
                        empty-text="No items">
                <!-- ★ 分包二级子表：一个 CheckListItem 可能对应多份 docx（按 modelIndex 分包） -->
                <el-table-column type="expand">
                  <template #default="dsScope">
                    <div style="margin-left: 20px;">
                      <el-table class="roundedTable"
                                :data="itemDataSheets(dsScope.row)"
                                row-key="dataSheetId"
                                style="width: 100%"
                                border
                                empty-text="No datasheets">
                        <el-table-column label="ModelIndex"
                                         prop="modelIndex"
                                         width="100"
                                         :formatter="funcs.emptyDisplay" />
                        <el-table-column label="DataSheetId"
                                         prop="dataSheetId"
                                         min-width="150"
                                         :formatter="funcs.emptyDisplay" />
                        <el-table-column label="ModelKey"
                                         prop="modelKey"
                                         min-width="120"
                                         :formatter="funcs.emptyDisplay" />
                        <el-table-column label="Status" width="120">
                          <template #default="scope">
                            <el-tag :type="dataSheetStatusTagType(scope.row.status)" size="small">
                              {{ dataSheetStatusLabel(scope.row.status) }}
                            </el-tag>
                          </template>
                        </el-table-column>
                        <el-table-column label="URL" min-width="220">
                          <template #default="scope">
                            <a v-if="scope.row.url"
                               class="file-link"
                               @click.prevent="openDataSheet(scope.row)">
                              {{ getFileName(scope.row.url) }}
                            </a>
                            <span v-else>-</span>
                          </template>
                        </el-table-column>
                      </el-table>
                    </div>
                  </template>
                </el-table-column>
                <el-table-column label="Group"
                                 fixed
                                 prop="group"
                                 width="100"
                                 :formatter="funcs.emptyDisplay" />
                <el-table-column label="DataSheets" width="110">
                  <template #default="scope">
                    <el-tag v-if="itemDataSheets(scope.row).length"
                            size="small"
                            type="info">
                      {{ itemDataSheets(scope.row).length }}
                    </el-tag>
                    <span v-else>-</span>
                  </template>
                </el-table-column>
                <el-table-column label="DatasheetId"
                                 prop="datasheetId"
                                 min-width="150"
                                 :formatter="funcs.emptyDisplay" />
                <el-table-column label="ModelKey"
                                 prop="modelKey"
                                 min-width="140"
                                 :formatter="funcs.emptyDisplay" />
                <el-table-column label="TestItem"
                                 prop="testItem"
                                 min-width="150"
                                 :formatter="funcs.emptyDisplay" />
                <el-table-column label="Status" width="120">
                  <template #default="scope">
                    <el-tag :type="itemStatusTagType(scope.row.status)" size="small">
                      {{ checkListStatusLabel(scope.row.status) }}
                    </el-tag>
                  </template>
                </el-table-column>
                <el-table-column label="URL" min-width="220">
                  <template #default="scope">
                    <a v-if="scope.row.url"
                       class="file-link"
                       @click.prevent="openDatasheet(scope.row)">
                      {{ getFileName(scope.row.url) }}
                    </a>
                    <span v-else>-</span>
                  </template>
                </el-table-column>
                <el-table-column label="Approver"
                                 prop="approver"
                                 width="130"
                                 :formatter="funcs.emptyDisplay" />
                <el-table-column label="Operations" width="360" fixed="right">
                  <template #default="scope">
                    <el-button type="success"
                               size="small"
                               :disabled="!canApproveItem(scope.row)"
                               :loading="isActionPending(scope.row, 'approve')"
                               :title="canApproveItem(scope.row) ? '' : 'All datasheets must be Completed'"
                               @click="handleApprove(props.row, scope.row)">
                      Approve
                    </el-button>
                    <el-button type="primary"
                               size="small"
                               :disabled="!canReleaseItem(scope.row)"
                               :loading="isActionPending(scope.row, 'release')"
                               :title="canReleaseItem(scope.row) ? '' : 'All datasheets must be Approved'"
                               @click="handleRelease(props.row, scope.row)">
                      Release
                    </el-button>
                    <el-button type="danger"
                               size="small"
                               :disabled="!itemDataSheets(scope.row).length"
                               :loading="isActionPending(scope.row, 'reject')"
                               @click="handleReject(props.row, scope.row)">
                      Reject
                    </el-button>
                  </template>
                </el-table-column>
              </el-table>
            </div>
          </template>
        </el-table-column>

        <el-table-column prop="checklistId"
                         label="ChecklistId"
                         min-width="180"
                         :formatter="funcs.emptyDisplay" />
        <el-table-column prop="reportNumber"
                         label="ReportNo."
                         min-width="160"
                         :formatter="funcs.emptyDisplay" />
        <el-table-column prop="testGroups"
                         label="Groups"
                         min-width="150"
                         :formatter="funcs.emptyDisplay" />

        <!-- Overall Progress -->
        <el-table-column label="Overall Progress" min-width="280">
          <template #default="{ row }">
            <el-progress :percentage="progressPercent(row)"
                         :status="progressStatus(row)" />
            <div class="progressText">
              {{ progressSummary(row) }}
            </div>
          </template>
        </el-table-column>

        <!-- Overall Status -->
        <el-table-column label="Overall Status" width="150">
          <template #default="{ row }">
            <el-tag :type="overallStatusTagType(row)">
              {{ checkListStatusLabel(deriveOverallStatus(row)) }}
            </el-tag>
          </template>
        </el-table-column>

        <el-table-column label="Operations" width="120" fixed="right">
          <template #default="scope">
            <el-button link type="primary" @click="openEdit(scope.row)">operation</el-button>
          </template>
        </el-table-column>
      </el-table>

      <!-- 分页 -->
      <el-pagination v-model:current-page="currentPage"
                     v-model:page-size="pageSize"
                     :page-sizes="[10, 20, 30, 40]"
                     size="large"
                     background
                     layout="total, sizes, pager, jumper"
                     :total="total"
                     @size-change="handleSizeChange"
                     @current-change="handleCurrentChange"
                     pager-count="12" />
    </div>

    <!-- ================= 编辑框（所有新功能都在这里） ================= -->
    <el-dialog top="5vh"
               v-model="editDialogOpen"
               title="Operation"
               width="1200px"
               :before-close="editBeforeClose">
      <el-form>
        <el-descriptions :column="2" border>
          <el-descriptions-item label="ChecklistId">
            <el-input v-model="reportEdit.checklistId" disabled />
          </el-descriptions-item>
          <el-descriptions-item label="ReportNo.">
            <el-input v-model="reportEdit.reportNumber" />
          </el-descriptions-item>
          <el-descriptions-item label="Groups">
            <el-input v-model="reportEdit.testGroups" disabled />
          </el-descriptions-item>
          <el-descriptions-item label="Overall Status">
            <el-tag :type="overallStatusTagType(reportEdit)">
              {{ checkListStatusLabel(deriveOverallStatus(reportEdit)) }}
            </el-tag>
          </el-descriptions-item>
        </el-descriptions>

        <!-- 工具条：Groups 下拉筛选 -->
        <div class="editToolbar">
          <el-text>Group Filter:</el-text>
          <el-select v-model="editGroupFilter"
                     placeholder="All Groups"
                     clearable
                     style="width: 220px">
            <el-option v-for="g in editGroupOptions"
                       :key="g"
                       :value="g"
                       :label="g" />
          </el-select>
          <el-text type="info" size="small">
            Selected: {{ selectedEditItems.length }}
          </el-text>
        </div>

        <b>Items</b>

        <!-- ★ 拖动排序：VueDraggable -->
        <VueDraggable v-model="reportEdit.items"
                      :animation="200"
                      handle=".edit-drag-handle"
                      ghost-class="ghost-card"
                      class="draggable-list">
          <div v-for="(item, index) in reportEdit.items"
               v-show="!editGroupFilter || item.group === editGroupFilter"
               :key="item.itemId || index"
               class="groupCard">
            <div class="editCardHeader">
              <el-checkbox v-model="item._selected" />
              <span class="edit-drag-handle">⋮⋮</span>
              <span class="editCardIndex">#{{ index + 1 }}</span>
              <el-tag size="small" type="info">{{ item.group }}</el-tag>
            </div>
            <el-descriptions :column="2" size="small" border>
              <el-descriptions-item label="Group">
                <el-input v-model="item.group" disabled />
              </el-descriptions-item>
              <el-descriptions-item label="DataSheets" :span="2">
                <div class="dsList">
                  <div v-for="(ds, i) in itemDataSheets(item)"
                       :key="ds.dataSheetId || i"
                       class="dsRow">
                    <el-tag size="small" type="info">{{ ds.modelIndex }}</el-tag>
                    <el-input v-model="ds.dataSheetId" disabled style="width: 170px" />
                    <el-input v-model="ds.modelKey" placeholder="ModelKey" style="width: 130px" />
                    <el-input v-model="ds.url" placeholder="URL" style="flex: 1" />
                    <el-tag size="small" :type="dataSheetStatusTagType(ds.status)">
                      {{ dataSheetStatusLabel(ds.status) }}
                    </el-tag>
                  </div>
                  <span v-if="!itemDataSheets(item).length">-</span>
                </div>
              </el-descriptions-item>
              <el-descriptions-item label="TestItem">
                <el-input v-model="item.testItem" />
              </el-descriptions-item>
              <el-descriptions-item label="Status">
                <el-select v-model="item.status" placeholder="">
                  <el-option value="Created" label="Created" />
                  <el-option value="InProgress" label="In Progress" />
                  <el-option value="Completed" label="Completed" />
                  <el-option value="Approved" label="Approved" />
                  <el-option value="Released" label="Released" />
                  <el-option value="Rejected" label="Rejected" />
                </el-select>
              </el-descriptions-item>

              <!-- ★ Approver 字段：右侧下方放 Confirm -->
              <el-descriptions-item label="Approver" :span="2">
                <div class="approverWrap">
                  <el-select v-model="item.approver" filterable placeholder="" style="width: 100%">
                    <el-option v-for="user in userList"
                               :key="user.userId"
                               :value="user.nickName"
                               :label="user.nickName" />
                  </el-select>
                  <div class="approverConfirmRow">
                    <el-button type="primary"
                               size="small"
                               :loading="!!dialogPending[`item:${item.itemId}`]"
                               :disabled="!!dialogPending[`item:${item.itemId}`]"
                               @click="handleItemConfirm(item)">
                      Confirm
                    </el-button>
                  </div>
                </div>
              </el-descriptions-item>
            </el-descriptions>
          </div>
        </VueDraggable>
      </el-form>

      <template #footer>
        <div class="dialog-footer">
          <!-- 左对齐：3 个动作按钮 -->
          <div class="footer-left">
            <el-button type="success"
                       :loading="!!dialogPending['approve-all']"
                       @click="handleApproveAll">
              Approve All
            </el-button>
            <el-button type="primary"
                       :loading="!!dialogPending['release-all']"
                       @click="handleReleaseAll">
              Release All
            </el-button>
            <el-button type="warning" @click="handleMerge">Merge</el-button>
          </div>

          <!-- 右对齐：Cancel + Confirm -->
          <div class="footer-right">
            <el-button @click="editDialogOpen = false">Cancel</el-button>
            <el-button type="primary" @click="editDialogConfirm">Confirm</el-button>
          </div>
        </div>
      </template>
    </el-dialog>

    <!-- 合并确认弹窗：确认合并顺序 + 逐份指定是否沿用前一节页眉 -->
    <el-dialog v-model="mergeDialogVisible"
               title="Merge DataSheets"
               width="860px"
               top="8vh"
               append-to-body
               :close-on-click-modal="false">
      <div style="margin-bottom:10px; font-size:12px; color:#909399; line-height:1.6;">
        Documents are merged in the order listed below. If a document inherits the previous
        header/footer, it will follow the preceding document's header/footer — it will not be blank.
      </div>

      <el-table :data="mergeSheets" border size="small" max-height="420">
        <el-table-column prop="order" label="#" width="60" align="center" />
        <el-table-column prop="source" label="Source" min-width="200" show-overflow-tooltip />
        <el-table-column prop="url" label="URL" min-width="260" show-overflow-tooltip />
        <el-table-column label="Inherit previous header/footer" width="250" align="center">
          <template #default="{ row, $index }">
            <!-- 第一份前面没有节可继承，禁用并给出说明 -->
            <el-checkbox v-model="row.inheritPrev" :disabled="$index === 0" size="small">
              Inherit previous header/footer
            </el-checkbox>
          </template>
        </el-table-column>
      </el-table>

      <div style="margin-top:8px; font-size:12px; color:#909399;">
        The first document is disabled because there is no previous section to inherit from.
      </div>

      <template #footer>
        <el-button @click="mergeDialogVisible = false">Cancel</el-button>
        <el-button type="warning"
                   :loading="mergeSubmitting"
                   :disabled="mergeSheets.length < 2"
                   @click="submitMerge">
          Merge
        </el-button>
      </template>
    </el-dialog>

  </div>
</template>

<script setup lang="ts">
// @ts-nocheck
  import { inject, onMounted, reactive, ref, computed, nextTick } from 'vue'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { VueDraggable } from 'vue-draggable-plus'
  import { API_BASE } from '@/utils/config.js'

  /* ===================== Data ===================== */
  const request = inject('request')
  const authStore = inject('userAuthStore')
  const funcs = inject('funcs')

  const userList = ref([])
  const loading = ref(false)
  /** 行内操作 Loading：key = `${itemId}:${action}`，防止重复点击 */
  const actionPending = reactive({})

  // 编辑
  const reportEdit = ref({
    checklistId: '',
    reportNumber: '',
    testGroups: '',
    status: '',
    items: [],
  })
  const editDialogOpen = ref(false)
  const editGroupFilter = ref('')

  // 表格数据
  const reportList = ref([])
  const searchParams = reactive({
    checklistId: '',
    reportNumber: '',
    timeOpt: 'createdTime',
    timeType: 'monthrange',
    timeRange: '',
    status: 'All',
  })

  // 分页
  const currentPage = ref(1)
  const pageSize = ref(10)
  const total = ref(0)

  const DatePickerType = [
    { value: 'daterange', label: 'Date Range' },
    { value: 'monthrange', label: 'Month Range' },
    { value: 'datetimerange', label: 'Datetime Range' },
  ]

  const datePickerValueFormat = computed(() => {
    switch (searchParams.timeType) {
      case 'daterange':
      case 'monthrange':
        return 'YYYY-MM-DD'
      case 'datetimerange':
        return 'YYYY-MM-DD HH:mm:ss'
      default:
        return 'YYYY-MM-DD'
    }
  })

  /* ===================== 编辑弹窗：分组 / 选择 ===================== */

  /** 编辑弹窗里所有 group 去重选项 */
  const editGroupOptions = computed(() => {
    const set = new Set()
    for (const it of reportEdit.value.items || []) {
      if (it.group) set.add(it.group)
    }
    return Array.from(set)
  })

  /** 编辑弹窗里被勾选的 item（用于 Merge） */
  const selectedEditItems = computed(() =>
    (reportEdit.value.items || []).filter(it => it._selected)
  )

  /** 合并确认弹窗是否可见 */
  const mergeDialogVisible = ref(false)
  /** 待合并文档列表：{ url, order, source, inheritPrev } */
  const mergeSheets = ref([])
  /** 弹窗内提交中状态，防重复点击 */
  const mergeSubmitting = ref(false)

  /**
   * 收集本次要合并的全部文档，按 item 顺序、itemDataSheets 顺序展开。
   *
   * 用 Map 按 url（相对路径）去重，并保留「是否沿用上节页眉」的意图：
   * 同一个 url 可能被多个选中 item 的分包同时收集到，只要有一处勾了
   * 「沿用上节页眉」，就以 false 为准 —— 否则去重会把用户的选择吃掉。
   *
   * inheritPrev 语义与界面勾选框一致：true = 沿用前一节（提交时转成
   * inheritPreviousSection:true），默认 false = 不继承（各自带页眉、各自另起一页）。
   *
   * @returns {Array<{ url: string, order: number, source: string, inheritPrev: boolean }>}
   */
  function collectMergeSheets() {
    const map = new Map()

    selectedEditItems.value.forEach(it => {
      itemDataSheets(it).forEach(ds => {
        if (!ds.url) return
        const rel = toRelativePath(ds.url)
        if (!rel) return
        if (!map.has(rel)) {
          // source 仅用于弹窗展示，帮助用户辨认这份文档来自哪个测试项/分包
          const source = [it.testItemId, ds.modelKey, ds.modelIndex]
            .filter(v => v !== null && v !== undefined && v !== '')
            .join(' / ')
          map.set(rel, { url: rel, source, inheritPrev: false })
        }
      })
    })

    // order 即合并顺序，第一份前面没有节可继承，界面上会禁用其勾选框
    return [...map.values()].map((s, i) => ({ ...s, order: i + 1 }))
  }

  /* ===================== CheckListStatus 元数据 ===================== */
  // 与后端 CheckListStatus（同 DataSheetStatus 生命周期部分同名同值）对齐
  const CHECKLIST_STATUS = {
    Created: { order: 0, weight: 0, tag: 'info' },
    InProgress: { order: 1, weight: 50, tag: 'warning' },
    Completed: { order: 2, weight: 100, tag: 'success' },
    Approved: { order: 3, weight: 100, tag: 'primary' },
    Released: { order: 4, weight: 100, tag: 'success' },
    // Rejected 计 0 分，不改变现有进度条口径
    Rejected: { order: 5, weight: 0, tag: 'danger' },
  }
  const STATUS_ORDER = ['Created', 'InProgress', 'Completed', 'Approved', 'Released', 'Rejected']
  // 后端枚举数值与 DataSheetStatus 生命周期值一致：Created=1, InProgress=2, Rejected=3, Completed=4, Released=5, Approved=9
  const STATUS_BY_NUMBER = {
    1: 'Created',
    2: 'InProgress',
    3: 'Rejected',
    4: 'Completed',
    5: 'Released',
    9: 'Approved',
  }
  // 兼容旧状态/旧拼写
  const STATUS_ALIASES = {
    validated: 'Approved',
    inproccess: 'InProgress',
    inprocess: 'InProgress',
  }

  /**
   * 把状态归一化成枚举名。
   * 支持字符串枚举名（含大小写/别名）、后端数值枚举，以及空值。
   *
   * @param {string|number|null} s 原始状态值。
   * @returns {string} 枚举名；无法识别时返回原值的字符串形式。
   */
  function normalizeStatus(s) {
    if (s === null || s === undefined || s === '') return ''
    const n = Number(s)
    if (Number.isInteger(n) && STATUS_BY_NUMBER[n]) return STATUS_BY_NUMBER[n]
    const lower = String(s).trim().toLowerCase()
    if (STATUS_ALIASES[lower]) return STATUS_ALIASES[lower]
    return STATUS_ORDER.find(x => x.toLowerCase() === lower) || String(s).trim()
  }
  function statusMeta(s) {
    return CHECKLIST_STATUS[normalizeStatus(s)] || null
  }

  /** CheckList / ChecklistItem 状态展示文案 */
  function checkListStatusLabel(s) {
    const normalized = normalizeStatus(s)
    if (!normalized) return '-'
    return normalized === 'InProgress' ? 'In Progress' : normalized
  }

  /* ===================== 聚合逻辑 ===================== */
  function itemProgress(status) {
    const meta = statusMeta(status)
    return meta ? meta.weight : 0
  }

  function progressPercent(row) {
    const items = row?.items || []
    if (items.length === 0) return 0
    const sum = items.reduce((acc, it) => acc + itemProgress(it.status), 0)
    return Math.round(sum / items.length)
  }

  function progressStatus(row) {
    const items = row?.items || []
    if (items.length === 0) return undefined
    // 已完成生命周期（Completed / Approved / Released）均视为进度完成
    const allFinished = items.every(it =>
      ['Completed', 'Approved', 'Released'].includes(normalizeStatus(it.status))
    )
    return allFinished ? 'success' : undefined
  }

  /**
   * 推导整单状态，口径与后端 CheckListStatusSyncService / CheckList.RecalculateStatus 保持一致：
   * - 全部 Rejected → Rejected
   * - 全部 Released → Released
   * - 全部 Approved / Released → Approved
   * - 全部 Completed / Approved / Released → Completed
   * - 其他混合态 → InProgress
   */
  function deriveOverallStatus(row) {
    const items = row?.items || []
    if (items.length === 0) {
      return normalizeStatus(row?.status) || 'Created'
    }
    const statuses = items.map(it => normalizeStatus(it.status)).filter(Boolean)
    if (statuses.length === 0) return 'Created'
    if (statuses.every(s => s === 'Rejected')) return 'Rejected'
    if (statuses.every(s => s === 'Released')) return 'Released'
    if (statuses.every(s => s === 'Approved' || s === 'Released')) return 'Approved'
    if (statuses.every(s => s === 'Completed' || s === 'Approved' || s === 'Released')) return 'Completed'
    return 'InProgress'
  }

  function overallStatusTagType(row) {
    const s = deriveOverallStatus(row)
    const meta = statusMeta(s)
    return meta ? meta.tag : 'info'
  }

  function itemStatusTagType(status) {
    const meta = statusMeta(status)
    return meta ? meta.tag : 'info'
  }

  /**
   * 取一个 CheckListItem 下所有分包（dataSheets）。
   *
   * 后端在同一 modelIndex 上可能保留历史版本行（整体按 version 降序返回），
   * 只有该 modelIndex 的首条才是应当展示的当前版本，因此按 modelIndex 分组后
   * 每组只保留第一条，再按 modelIndex 升序输出。
   *
   * @param {object} item 列表接口返回的 items[] 元素。
   * @returns {Array<{dataSheetId: string, modelIndex: number, modelKey: string, url: string, status: string}>}
   *          按 modelIndex 升序的分包数组；无分包或字段缺失时返回空数组。
   */
  function itemDataSheets(item) {
    const list = Array.isArray(item?.dataSheets) ? item.dataSheets : []
    const seen = new Set()
    const result = []
    for (const ds of list) {
      const idx = Number(ds?.modelIndex ?? 0)
      if (seen.has(idx)) continue   // 同一 modelIndex 的历史版本行，跳过
      seen.add(idx)
      result.push(ds)
    }
    return result.sort((a, b) => Number(a?.modelIndex ?? 0) - Number(b?.modelIndex ?? 0))
  }

  /**
   * 分包（报告文件）状态 → el-tag 类型。
   *
   * 注意与 itemStatusTagType 的区别：这里的 status 来自 dataSheets[].status
   * （Pending / Generating / Success / Failed），而 item 级状态是
   * Created / InProgress / Completed / Approved / Released / Rejected，两套元数据不能混用，
   * 否则分包状态会全部落到 info 而丢失颜色语义。
   *
   * @param {string} status 分包状态字符串。
   * @returns {string} el-tag 的 type 取值。
   */
  /**
   * DataSheetStatus 枚举数值 → 状态名。
   * 列表接口的 dataSheets[].status 可能返回数值字符串（如 "4" = Completed、
   * "5" = Released），不能只按字符串名判断，否则按钮会被误禁用。
   */
  const DS_STATUS_BY_NUMBER = {
    0: 'Unknown',
    1: 'Created',
    2: 'InProgress',
    3: 'Rejected',
    4: 'Completed',
    5: 'Released',
    6: 'Pending',
    7: 'Generating',
    8: 'Failed',
    9: 'Approved'
  }

  const DS_STATUS_NAMES = [
    'Created', 'InProgress', 'Completed', 'Approved', 'Released',
    'Rejected', 'Pending', 'Generating', 'Failed', 'Unknown'
  ]

  const DS_STATUS_ALIASES = {
    inproccess: 'InProgress',
    inprocess: 'InProgress',
    validated: 'Approved',
    success: 'Completed'
  }

  /** 把 DataSheet 状态统一归一化为标准状态名（兼容数值/大小写/旧别名） */
  function normalizeDsStatusName(status) {
    if (status === null || status === undefined || status === '') return ''
    const str = String(status).trim()
    if (!str) return ''
    const n = Number(str)
    if (Number.isInteger(n) && DS_STATUS_BY_NUMBER[n]) return DS_STATUS_BY_NUMBER[n]
    const lower = str.toLowerCase()
    if (DS_STATUS_ALIASES[lower]) return DS_STATUS_ALIASES[lower]
    return DS_STATUS_NAMES.find(x => x.toLowerCase() === lower) || str
  }

  function dataSheetStatusTagType(status) {
    switch (normalizeDsStatusName(status).toLowerCase()) {
      case 'completed':
      case 'released':
        return 'success'
      case 'approved':
        return 'primary'
      case 'inprogress':
      case 'generating':
        return 'warning'
      case 'rejected':
      case 'failed':
        return 'danger'
      case 'created':
      case 'pending':
      default:
        return 'info'
    }
  }

  /** DataSheet 标准状态名 → 界面展示文案 */
  const DATASHEET_STATUS_LABELS = {
    created: 'Created',
    inprogress: 'In Progress',
    completed: 'Completed',
    approved: 'Approved',
    released: 'Released',
    rejected: 'Rejected',
    pending: 'Pending',
    generating: 'Generating',
    failed: 'Failed',
    unknown: 'Unknown'
  }

  function dataSheetStatusLabel(status) {
    const name = normalizeDsStatusName(status)
    if (!name) return '-'
    return DATASHEET_STATUS_LABELS[name.toLowerCase()] || name
  }

  /** DataSheet 状态归一化（小写）用于规则判断 */
  function normalizeDsStatus(ds) {
    return normalizeDsStatusName(ds?.status).toLowerCase()
  }

  /** Approve 可用：该 item 下所有当前 DataSheet 均为 Completed */
  function canApproveItem(item) {
    const sheets = itemDataSheets(item)
    return sheets.length > 0 && sheets.every(ds => normalizeDsStatus(ds) === 'completed')
  }

  /** Release 可用：该 item 下所有当前 DataSheet 均为 Approved */
  function canReleaseItem(item) {
    const sheets = itemDataSheets(item)
    return sheets.length > 0 && sheets.every(ds => normalizeDsStatus(ds) === 'approved')
  }

  function actionKey(item, action) {
    return `${item?.itemId || item?.datasheetId || ''}:${action}`
  }

  function isActionPending(item, action) {
    return !!actionPending[actionKey(item, action)]
  }

  /**
   * 在新窗口打开某份分包的 docx。
   *
   * @param {{url?: string}} ds 分包对象；url 为空串表示文件尚未生成。
   * @returns {void}
   */
  function openDataSheet(ds) {
    const url = buildPreviewUrl(ds?.url)
    if (!url) return
    window.open(url, '_blank')
  }

  function progressSummary(row) {
    const items = row?.items || []
    const counts = { Created: 0, InProgress: 0, Completed: 0, Approved: 0, Released: 0, Rejected: 0 }
    for (const it of items) {
      const s = normalizeStatus(it.status)
      if (counts[s] !== undefined) counts[s]++
    }
    return `${counts.Completed} Completed / ${counts.Approved} Approved / ${counts.Released} Released / ${counts.InProgress} InProgress / ${counts.Created} Created / ${counts.Rejected} Rejected (total ${items.length})`
  }

  /* ===================== 时间范围处理 ===================== */
  function timeTypeChange() {
    searchParams.timeRange = ''
  }

  function resolveTimeRange() {
    const r = searchParams.timeRange
    if (!r || !Array.isArray(r) || r.length < 2) {
      return { startTime: null, endTime: null }
    }
    return {
      startTime: r[0] || null,
      endTime: r[1] || null,
    }
  }

  /* ===================== 查询 / 分页 ===================== */
  async function search() {
    if (!searchParams.timeRange) {
      return ElMessage.warning('Please select a time range.')
    }

    const { startTime, endTime } = resolveTimeRange()

    const params = {
      checklistId: searchParams.checklistId || undefined,
      reportNumber: searchParams.reportNumber || undefined,
      status: searchParams.status || 'All',
      startTime: startTime || undefined,
      endTime: endTime || undefined,
      pageNum: currentPage.value,
      pageSize: pageSize.value,
    }

    loading.value = true
    try {
      const req = await request.get('/labschedule/page-result', { params })
      if (req.data.isSuccess) {
        reportList.value = req.data.value?.items ?? []
        total.value = req.data.value?.totalCount ?? 0
      } else {
        ElMessage.error(req.data.error || 'Search failed')
      }
    } catch (e) {
      console.error(e)
      ElMessage.error('Search failed')
    } finally {
      loading.value = false
    }
  }

  function handleCurrentChange() {
    search()
  }

  function handleSizeChange() {
    currentPage.value = 1
    search()
  }

  /* ===================== URL 工具 ===================== */

  /** 去掉目录，只留文件名 */
  function getFileName(path) {
    if (!path) return ''
    const parts = String(path).split(/[\\/]/)
    return parts[parts.length - 1]
  }

  /** 与 datasheet-editor 的 buildPreviewUrl 对齐：预览用完整 URL */
  function buildPreviewUrl(rawUrl) {
    if (!rawUrl) return ''
    if (/^https?:\/\//i.test(rawUrl)) return rawUrl

    const clean = rawUrl.replace(/\\/g, '/').replace(/^\/+/, '')
    const [path, query] = clean.split('?')

    const encodedPath = path
      .split('/')
      .map(seg => encodeURIComponent(seg))
      .join('/')

    const full = `${API_BASE}/dataeditor/datasheet/download/${encodedPath}`
    return query ? `${full}?${query}` : full
  }

  function openDatasheet(row) {
    if (!row?.url) return
    const url = buildPreviewUrl(row.url)
    if (!url) return
    window.open(url, '_blank')
  }

  /**
   * ★ Merge 用：把任意形式的 url 归一化为「相对路径」
   *   - 去掉 http(s)://host 部分
   *   - 反斜杠转正斜杠
   *   - 去掉开头斜杠
   *   - 保留 query
   */
  function toRelativePath(rawUrl) {
    if (!rawUrl) return ''
    let s = String(rawUrl).trim()

    if (/^https?:\/\//i.test(s)) {
      try {
        const u = new URL(s)
        s = u.pathname + (u.search || '')
      } catch {
        // ignore
      }
    }

    return s.replace(/\\/g, '/').replace(/^\/+/, '')
  }

  /* ===================== 编辑 ===================== */
  function openEdit(row) {
    const copy = JSON.parse(JSON.stringify(row))
    copy.items = (copy.items || []).map(it => {
      const status = normalizeStatus(it.status)
      return {
        ...it,
        _selected: false,
        _origStatus: status,
        status,
        dataSheets: (Array.isArray(it.dataSheets) ? it.dataSheets : []).map(ds => ({
          ...ds,
          status: normalizeDsStatusName(ds.status)
        }))
      }
    })
    reportEdit.value = copy
    editGroupFilter.value = ''
    editDialogOpen.value = true
  }

  function editBeforeClose() {
    editDialogOpen.value = false
  }

  async function editDialogConfirm() {
    const dto = {
      id: reportEdit.value.checklistId,
      checklistId: reportEdit.value.checklistId,
      reportNumber: reportEdit.value.reportNumber,
      status: reportEdit.value.status,
      items: reportEdit.value.items.map(({ _selected, _origStatus, dataSheets, ...rest }) => {
        // reportEdit.items 类型被推断为 never[]，显式声明数组以规避新增类型诊断
        const list: any[] = Array.isArray(dataSheets) ? dataSheets : []
        const first: any = list[0]
        // 扁平字段 datasheetId/modelKey/url 的语义是「等于 dataSheets[0]」，
        // 提交前回写保持两者一致，避免后端走旧读取路径时丢掉对首分包的修改
        return first
          ? { ...rest, dataSheets: list, datasheetId: first.dataSheetId, modelKey: first.modelKey, url: first.url }
          : { ...rest, dataSheets: list }
      }),
    }
    try {
      const res = await request.post('/checklist/update', dto)
      const ok = res.data?.isSuccess ?? res.data?.success
      if (ok) {
        ElMessage.success('Update success')
        editDialogOpen.value = false
        await search()
      } else {
        ElMessage.error(res.data?.error || res.data?.message || 'Update failed')
      }
    } catch (e) {
      ElMessage.error(e?.response?.data?.error || 'Update failed')
    }
  }

  /* ===================== 子表格操作（原样保留） ===================== */
  async function handleApprove(parentRow, currentRow) {
    await doItemAction('/checklist/approve', parentRow, currentRow, 'Approve')
  }
  async function handleRelease(parentRow, currentRow) {
    await doItemAction('/checklist/release', parentRow, currentRow, 'Release')
  }
  async function promptRejectReason() {
    try {
      const res = await ElMessageBox.prompt(
        'Please input reject reason',
        'Reject',
        {
          confirmButtonText: 'Confirm',
          cancelButtonText: 'Cancel',
          inputPlaceholder: 'Reject reason',
          inputValidator: v => (v && v.trim()) ? true : 'Reason is required'
        }
      )
      return (res.value || '').trim()
    } catch (e) {
      return null // 用户取消
    }
  }

  async function handleReject(parentRow, currentRow) {
    const value = await promptRejectReason()
    if (value === null) return
    if (!value) {
      return ElMessage.warning('Reason is required')
    }
    await doItemAction('/checklist/reject', parentRow, currentRow, 'Reject', { reason: value })
  }

  /** 统一发请求并解析 Result（成功后返回 data，失败抛出 error 文案） */
  async function postResult(url, payload) {
    const res = payload === undefined
      ? await request.post(url)
      : await request.post(url, payload)
    const data = res?.data
    const ok = data?.isSuccess ?? data?.success
    if (!ok) {
      throw new Error(data?.error || data?.message || 'Request failed')
    }
    return data
  }

  function errorMessage(e, fallback = 'Request failed') {
    return e?.response?.data?.error || e?.response?.data?.message || e?.message || fallback
  }

  async function doItemAction(url, parentRow, currentRow, actionName, extra = {}) {
    const key = actionKey(currentRow, actionName.toLowerCase())
    if (actionPending[key]) return
    actionPending[key] = true

    const payload = {
      checklistId: parentRow.checklistId,
      checkListItemId: currentRow.itemId,
      datasheetId: currentRow.datasheetId,
      userId: authStore?.id,
      ...extra,
    }
    try {
      const res = await request.post(url, payload)
      const ok = res.data?.isSuccess ?? res.data?.success
      if (ok) {
        ElMessage.success(`${actionName} success`)
        await search()
      } else {
        ElMessage.error(res.data?.error || res.data?.message || `${actionName} failed`)
      }
    } catch (e) {
      console.error(e)
      ElMessage.error(
        e?.response?.data?.error || e?.response?.data?.message || `An error occurred during ${actionName}`
      )
    } finally {
      actionPending[key] = false
    }
  }

  /* ===================== ★ 编辑弹窗内的操作 ===================== */

  /** 弹窗内按钮 loading：approve-all / release-all / item:{itemId} */
  const dialogPending = reactive({})

  function itemDialogPayload(item) {
    const sheets = itemDataSheets(item)
    return {
      checklistId: reportEdit.value.checklistId,
      checkListItemId: item.itemId || item.checkListItemId,
      datasheetId: sheets[0]?.dataSheetId || item.datasheetId,
      userId: authStore?.id,
    }
  }

  /** 同步本地弹窗 item / dataSheets 状态与 _origStatus */
  function applyItemStatusLocal(item, target) {
    item.status = target
    item._origStatus = target
    ;(Array.isArray(item.dataSheets) ? item.dataSheets : []).forEach(ds => {
      ds.status = target
    })
  }

  /**
   * 按选择的目标状态执行真实后端流转：
   * Approved → /checklist/approve；Released → /checklist/release；
   * Rejected → /checklist/reject（需 reason）；Completed → 对各 DataSheet mark-done；
   * InProgress → 对 Completed 的 DataSheet reopen。
   */
  async function applyItemStatusFlow(item, target) {
    const sheets = itemDataSheets(item)

    if (target === 'Approved') {
      await postResult('/checklist/approve', itemDialogPayload(item))
      return
    }
    if (target === 'Released') {
      await postResult('/checklist/release', itemDialogPayload(item))
      return
    }
    if (target === 'Rejected') {
      const reason = await promptRejectReason()
      if (reason === null) throw new Error('__CANCELLED__')
      if (!reason) throw new Error('Reason is required')
      await postResult('/checklist/reject', { ...itemDialogPayload(item), reason })
      return
    }
    if (target === 'Created') {
      throw new Error('Cannot change status back to Created')
    }
    if (target === 'Completed') {
      const need = sheets.filter(ds => normalizeDsStatus(ds) === 'inprogress')
      if (!need.length) throw new Error('All datasheets must be InProgress before Completed')
      for (const ds of need) {
        await postResult(`/dataeditor/mark-done/${encodeURIComponent(ds.dataSheetId)}`)
        ds.status = 'Completed'
      }
      return
    }
    if (target === 'InProgress') {
      const need = sheets.filter(ds => normalizeDsStatus(ds) === 'completed')
      if (!need.length) throw new Error('Only Completed datasheets can be reopened to InProgress')
      for (const ds of need) {
        await postResult(`/dataeditor/reopen/${encodeURIComponent(ds.dataSheetId)}`)
        ds.status = 'InProgress'
      }
      return
    }
    throw new Error(`Unsupported status: ${target}`)
  }

  /** 单个 item 的 Confirm：按 Status 选择执行真实状态流转 */
  async function handleItemConfirm(item) {
    const key = `item:${item.itemId}`
    if (dialogPending[key]) return
    const target = normalizeStatus(item.status)
    const from = normalizeStatus(item._origStatus)
    if (!target || target === from) {
      return ElMessage.info('Status unchanged')
    }

    dialogPending[key] = true
    try {
      await applyItemStatusFlow(item, target)
      applyItemStatusLocal(item, target)
      ElMessage.success(`Status changed to ${checkListStatusLabel(target)}`)
      await search()
    } catch (e) {
      // 失败/取消时回滚本地下拉选择，避免界面显示与后端不一致
      item.status = from
      if (e?.message === '__CANCELLED__') return
      console.error(e)
      ElMessage.error(errorMessage(e, 'Status update failed'))
      await search()
    } finally {
      dialogPending[key] = false
    }
  }

  async function runBatchItemAction(actionName, path, canFn, target, title) {
    const items = reportEdit.value.items || []
    if (items.length === 0) return ElMessage.warning('No items')

    const eligible = items.filter(canFn)
    const skipped = items.length - eligible.length
    if (eligible.length === 0) {
      return ElMessage.warning(`No eligible items for ${title}`)
    }

    try {
      await ElMessageBox.confirm(
        skipped > 0
          ? `${title}: ${eligible.length} eligible item(s) will be processed, ${skipped} item(s) will be skipped. Continue?`
          : `${title}: ${eligible.length} item(s) will be processed. Continue?`,
        title,
        { type: 'warning' }
      )
    } catch { return }

    const key = `${actionName}-all`
    if (dialogPending[key]) return
    dialogPending[key] = true

    let successCount = 0
    const errors = []
    try {
      for (const item of eligible) {
        try {
          await postResult(path, itemDialogPayload(item))
          applyItemStatusLocal(item, target)
          successCount++
        } catch (e) {
          errors.push(`${item.testItem || item.itemId}: ${errorMessage(e, `${actionName} failed`)}`)
        }
      }
      await search()
      if (successCount > 0) editDialogOpen.value = false
    } finally {
      dialogPending[key] = false
    }

    if (successCount > 0) {
      ElMessage.success(`${title}: ${successCount} succeeded${skipped ? `, ${skipped} skipped` : ''}`)
    }
    if (errors.length > 0) {
      ElMessageBox.alert(errors.join('<br/>'), `${title}: ${errors.length} failed`, {
        dangerouslyUseHTMLString: true
      })
    }
  }

  /** Approve All：逐项调用 /checklist/approve（后端暂无批量接口） */
  async function handleApproveAll() {
    await runBatchItemAction('approve', '/checklist/approve', canApproveItem, 'Approved', 'Approve All')
  }

  /** Release All：逐项调用 /checklist/release（后端暂无批量接口） */
  async function handleReleaseAll() {
    await runBatchItemAction('release', '/checklist/release', canReleaseItem, 'Released', 'Release All')
  }

  /**
   * ★ Merge：调用后端 POST /labschedule/data-sheet-merge
   *   请求：MergeLabScheduleDto { ChecklistId, ReportNumber, TestGroup, SelectedDataSheets[] （元素 { url, copyHeaderFooter? }） }
   *   响应：Result<DocxUrlResponseDto> { isSuccess, value: { fileKey, fileName, downloadUrl, callbackUrl }, error }
   */
  async function handleMerge() {
    // 先收集待合并文档（含「是否沿用上节页眉」意图），再打开二次确认弹窗
    const sheets = collectMergeSheets()

    if (sheets.length < 2) {
      return ElMessage.warning('Selected items have no valid datasheet url')
    }

    mergeSheets.value = sheets
    mergeDialogVisible.value = true
  }

  /**
   * 合并确认弹窗内点击 Merge 后真正提交。
   *
   * 只有勾了「沿用上节页眉」的文档才带 copyHeaderFooter:false；
   * 其余不传该字段，保持与改造前完全一致的行为。
   *
   * @returns {Promise<void>}
   */
  async function submitMerge() {
    if (mergeSheets.value.length < 2) {
      return ElMessage.warning('Selected items have no valid datasheet url')
    }

    const selected = selectedEditItems.value
    // TestGroup：优先用当前分组筛选值，否则取第一个选中项的 group
    const testGroup = editGroupFilter.value || selected[0]?.group || ''

    // 先拍快照：后面会关闭编辑弹窗（可能清空 reportEdit），下载仍需要报告号
    const reportNumber = reportEdit.value.reportNumber

    const dto = {
      ChecklistId: reportEdit.value.checklistId,
      ReportNumber: reportNumber,
      TestGroup: testGroup,
      SelectedDataSheets: mergeSheets.value.map(s =>
        s.inheritPrev ? { url: s.url, inheritPreviousSection: true } : { url: s.url }
      ),
    }

    mergeSubmitting.value = true
    try {
      const res = await request.post('/labschedule/data-sheet-merge', dto)

      // 兼容 Result<T> 的 isSuccess / success
      const ok = res.data?.isSuccess ?? res.data?.success
      if (ok) {
        const file = res.data.value
        ElMessage.success('Merge success')

        // ★ 先关弹窗 + 刷新列表 + 等 DOM 更新，再触发下载
        mergeDialogVisible.value = false
        editDialogOpen.value = false
        await search()
        await nextTick()

        await downloadMergedFile(file, reportNumber)
      } else {
        ElMessage.error(res.data?.error || res.data?.message || 'Merge failed')
      }
    } catch (e) {
      console.error(e)
      ElMessage.error('Merge failed')
    } finally {
      mergeSubmitting.value = false
    }
  }

  /**
   * ★ 下载合并后的文件
   *   用 fetch + blob + <a download> 触发下载，避免 window.open 造成空白页 / 页面卡死
   *   优先用 downloadUrl，否则用 fileName + reportNumber 拼下载接口
   */
  async function downloadMergedFile(file, reportNumberOverride) {
    if (!file) return

    const { fileName, downloadUrl } = file

    // 1) 决定最终下载 URL
    let url = ''
    if (downloadUrl) {
      url = /^https?:\/\//i.test(downloadUrl)
        ? downloadUrl
        : `${API_BASE}${downloadUrl.startsWith('/') ? '' : '/'}${downloadUrl}`
    } else if (fileName) {
      // 优先用提交时拍的报告号快照，避免弹窗关闭后 reportEdit 被清空导致链接拼错
      const rn = encodeURIComponent(reportNumberOverride || reportEdit.value.reportNumber || '')
      const fn = encodeURIComponent(fileName)
      url = `${API_BASE}/labschedule/datasheet-${fn}/${rn}/download`
    }

    if (!url) return

    try {
      const resp = await fetch(url, {
        method: 'GET',
        // 按需带上鉴权
        // headers: { Authorization: `Bearer ${authStore?.token}` },
      })
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`)

      const blob = await resp.blob()
      const objectUrl = URL.createObjectURL(blob)

      const link = document.createElement('a')
      link.href = objectUrl
      link.download = fileName || 'merged.docx'
      link.style.display = 'none'
      document.body.appendChild(link)
      link.click()

      // 释放资源
      setTimeout(() => {
        document.body.removeChild(link)
        URL.revokeObjectURL(objectUrl)
      }, 0)
    } catch (e) {
      console.error(e)
      ElMessage.error('Download failed')
    }
  }

  /* ===================== 用户列表 ===================== */
  async function getUserList() {
    const rep = await request.get('/search/getUser')
    if (rep.data.success) {
      userList.value = rep.data.data
    }
  }

  /* ===================== 生命周期 ===================== */
  onMounted(() => {
    search()
    getUserList()
  })
</script>

<style scoped>
  .pageWrapper {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 20px;
    width: 100%;
    height: 100%;
  }

  .mainSelectContainer {
    display: flex;
    gap: 15px;
    width: 100%;
    align-items: center;
    flex-shrink: 0;
    flex-wrap: wrap;
    border: 1px solid #ebeef5;
    padding: 10px;
    border-radius: 6px;
  }

    .mainSelectContainer > div {
      display: flex;
      align-items: center;
      gap: 5px;
    }

  .roundedTable {
    border-radius: 6px;
    overflow: hidden;
  }

  .removeTableGaps :deep(table) {
    margin-bottom: 0 !important;
  }

  .el-table :deep(.cell) {
    text-align: center;
  }

  .progressText {
    font-size: 12px;
    color: #909399;
    margin-top: 4px;
  }

  .groupCard {
    position: relative;
    margin-bottom: 20px;
    padding: 10px;
    border: 1px dashed #ccc;
    border-radius: 6px;
    background: #fff;
  }

  button:focus {
    outline: none;
  }

  .file-link {
    color: #409eff !important;
    text-decoration: underline !important;
    cursor: pointer;
    font-size: 13px;
  }

    .file-link:hover {
      color: #66b1ff !important;
    }

  /* ★ 编辑弹窗新增样式 */
  .editToolbar {
    display: flex;
    align-items: center;
    gap: 12px;
    margin: 15px 0 10px;
  }

  .draggable-list {
    display: block;
  }

  .editCardHeader {
    display: flex;
    align-items: center;
    gap: 10px;
    margin-bottom: 8px;
  }

  .edit-drag-handle {
    cursor: grab;
    user-select: none;
    color: #909399;
    font-weight: bold;
    padding: 0 4px;
  }

    .edit-drag-handle:active {
      cursor: grabbing;
    }

  .editCardIndex {
    font-size: 12px;
    color: #909399;
  }

  .ghost-card {
    opacity: 0.5;
    background: #ecf5ff;
  }

  /* 弹窗内逐分包编辑行 */
  .dsList {
    display: flex;
    flex-direction: column;
    gap: 6px;
    width: 100%;
  }

  .dsRow {
    display: flex;
    align-items: center;
    gap: 8px;
    width: 100%;
  }

  /* ★ Approver 字段：输入框占满，Confirm 按钮在右下侧 */
  .approverWrap {
    width: 100%;
  }

  .approverConfirmRow {
    display: flex;
    justify-content: flex-end;
    margin-top: 6px;
  }

  /* ★ 弹窗底部按钮：左 3 右 2 分开 */
  .dialog-footer {
    display: flex;
    justify-content: space-between;
    align-items: center;
    width: 100%;
  }

  .footer-left,
  .footer-right {
    display: flex;
    align-items: center;
    gap: 10px;
  }
</style>
