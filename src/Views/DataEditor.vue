<template>
  <div class="datasheet-editor-layout">
    <!-- ============ 左侧 30%：任务列表 ============ -->
    <el-card class="left-panel"
             shadow="never"
             :body-style="{ padding: '0', height: '100%', display: 'flex', flexDirection: 'column' }">
      <template #header>
        <div class="panel-header">
          <span class="panel-title">
            <el-icon><List /></el-icon>
            Datasheet Tasks
          </span>
          <el-button type="info" size="small" text @click="refreshAll">
            <el-icon><Refresh /></el-icon>
          </el-button>
        </div>
      </template>

      <div class="summary-bar">
        <div class="summary-item">
          <span class="label">Total</span>
          <span class="value">{{ summary.total }}</span>
        </div>
        <div class="summary-item">
          <span class="label">Pending</span>
          <span class="value warning">{{ summary.pending }}</span>
        </div>
        <div class="summary-item">
          <span class="label">In Progress</span>
          <span class="value success">{{ summary.inProgress }}</span>
        </div>
        <div class="summary-item">
          <span class="label">Done</span>
          <span class="value primary">{{ summary.done }}</span>
        </div>
      </div>

      <div class="filter-bar">
        <el-input v-model="keyword"
                  size="small"
                  clearable
                  placeholder="Report No / CheckList ID">
          <template #prefix>
            <el-icon><Search /></el-icon>
          </template>
        </el-input>
        <el-select v-model="statusFilter"
                   size="small"
                   placeholder="All status"
                   style="margin-top: 6px; width: 100%">
          <el-option label="All status" value="" />
          <el-option label="Pending" value="Pending" />
          <el-option label="In Progress" value="InProgress" />
          <el-option label="Done" value="Done" />
        </el-select>
      </div>

      <!-- ============ 扁平 datasheet 卡片列表 ============ -->
      <el-scrollbar class="task-scroll">
        <div v-if="flatDatasheetList.length > 0" class="datasheet-items">
          <div v-for="entry in flatDatasheetList"
               :key="entry.item.datasheetId"
               class="datasheet-item"
               :class="{ 'datasheet-selected': currentDatasheetId === entry.item.datasheetId }"
               @click="openItem(entry.task, entry.item)">

            <div class="datasheet-item-header">
              <div class="datasheet-select-indicator">
                <span class="datasheet-name">{{ entry.item.testItemId || '—' }}</span>
              </div>
              <div class="datasheet-item-tags">
                <el-tag v-if="entry.item.dirty" type="warning" size="small" effect="plain">
                  Unsaved
                </el-tag>
                <el-tag :type="statusTagType(entry.item.status)" size="small" effect="light">
                  {{ statusLabel(entry.item.status) }}
                </el-tag>
              </div>
            </div>

            <div class="datasheet-item-body">
              <div class="datasheet-field">
                <span class="field-label">Report:</span>
                <span class="field-value">{{ entry.item.reportNo || entry.task.reportNo || '—' }}</span>
              </div>
              <div class="datasheet-field">
                <span class="field-label">CheckList:</span>
                <span class="field-value">{{ shortId(entry.task.checkListId) }}</span>
              </div>
              <div class="datasheet-field">
                <span class="field-label">ModelKey:</span>
                <span class="field-value">{{ entry.item.modelKey || '—' }}</span>
              </div>
            </div>
          </div>
        </div>

        <el-empty v-else
                  description="No tasks. Fill Checklist GUID or Report No and click Select."
                  :image-size="60" />
      </el-scrollbar>
    </el-card>

    <!-- ============ 右侧 70%：工作区 ============ -->
    <div class="right-panel">
      <!-- 顶部控制栏 -->
      <el-card class="control-bar"
               shadow="never"
               :body-style="{
          padding: '0 20px',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          gap: '12px'
        }">
        <el-input v-model="searchText"
                  placeholder="输入 Checklist GUID 或 Report No"
                  size="large"
                  clearable
                  style="flex: 1; max-width: 420px">
          <template #prefix>
            <el-icon><Search /></el-icon>
          </template>
        </el-input>
        <el-button type="primary" size="large" @click="onSelectDocument">
          <el-icon style="margin-right: 6px"><Select /></el-icon>
          Select
        </el-button>
        <!-- 触发后端计算；成功后重建编辑器以加载 DS 重拉的新内容 -->
        <el-button type="warning"
                   size="large"
                   :disabled="!currentDatasheetId || currentItemStatus === STATUS.DONE"
                   :loading="calculating"
                   @click="onCalculate">
          <el-icon style="margin-right: 6px"><Document /></el-icon>
          Calculate
        </el-button>
        <!-- Done 按钮 -->
        <el-button type="warning"
                   size="large"
                   :disabled="!currentDatasheetId || currentItemStatus === STATUS.DONE"
                   :loading="markingDone"
                   @click="markAsDone">
          <el-icon style="margin-right: 6px"><CircleCheck /></el-icon>
          Done
        </el-button>
        <!-- 撤回 Done：恢复为 In Progress，重新可编辑 -->
        <el-button type="info"
                   size="large"
                   :disabled="!currentDatasheetId || currentItemStatus !== STATUS.DONE"
                   :loading="reopening"
                   @click="reopenDatasheet">
          <el-icon style="margin-right: 6px"><RefreshLeft /></el-icon>
          Reopen
        </el-button>
      </el-card>

      <!-- 编辑器卡片 -->
      <el-card class="editor-card"
               shadow="never"
               :body-style="{
          padding: '0',
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          minHeight: 0
        }">
        <template #header>
          <div class="editor-header">
            <el-icon><Document /></el-icon>
            <span class="editor-title">Work Area</span>
            <el-tag v-if="activeDocumentTitle" size="small" type="info" effect="plain">
              {{ activeDocumentTitle }}
            </el-tag>
            <!-- 当前文档状态 -->
            <el-tag v-if="currentItemStatus"
                    size="small"
                    :type="statusTagType(currentItemStatus)"
                    effect="dark">
              {{ statusLabel(currentItemStatus) }}
            </el-tag>
            <el-tag v-if="currentItemDirty" size="small" type="warning" effect="plain">
              Unsaved
            </el-tag>
            <!-- 加载中提示 -->
            <el-tag v-if="loadingDocument" size="small" type="warning" effect="plain">
              Loading...
            </el-tag>
          </div>
        </template>

        <div class="editor-body">
          <div v-if="documentUrl"
               id="onlyoffice-word-preview"
               class="onlyoffice-container"></div>
          <el-empty v-else
                    description="No file to preview. Select a task or click Select." />
        </div>
      </el-card>
    </div>

  </div>
</template>

<script setup>
// @ts-nocheck
    import {
      ref,
      computed,
      onBeforeUnmount,
      onMounted,
      nextTick
    } from 'vue'
    import { ElMessage, ElMessageBox } from 'element-plus'
    import {
      List,
      Search,
      Select,
      Document,
      Refresh,
      CircleCheck,
      RefreshLeft
    } from '@element-plus/icons-vue'
    import request from '@/utils/request'
    import { API_BASE } from '@/utils/config.js'
    import loadOnlyOfficeScript from '@/utils/loadOnlyOffice.js'

    /* ============================================================
     *  调试
     * ============================================================ */
    const DEBUG = true
    function log(...args) { if (DEBUG) console.log('[DataEditor]', ...args) }
    function warn(...args) { if (DEBUG) console.warn('[DataEditor]', ...args) }

    /* ============================================================
     *  状态常量
     * ============================================================ */
    const STATUS = {
      PENDING: 'Pending',
      IN_PROGRESS: 'InProgress',
      DONE: 'Done'
    }

    /** 状态展示文案：内部值 InProgress 显示为 In Progress */
    const STATUS_LABELS = {
      [STATUS.PENDING]: 'Pending',
      [STATUS.IN_PROGRESS]: 'In Progress',
      [STATUS.DONE]: 'Done'
    }

    const LOCK_AFTER_DONE = true

    /* ============================================================
     *  加载超时 / 重试参数
     * ============================================================ */
    const LOAD_TIMEOUT_MS = 15000
    const MAX_LOAD_ATTEMPTS = 2

    /* ============================================================
     *  一、状态
     * ============================================================ */
    const taskList = ref([])
    const keyword = ref('')
    const statusFilter = ref('')
    const selectedTaskId = ref('')
    const loadingTasks = ref(false)
    const markingDone = ref(false)
    const loadingDocument = ref(false)
    /** 计算请求进行中标志，用于按钮 loading 与防重入 */
    const calculating = ref(false)
    /** 撤回 Done 请求进行中标志 */
    const reopening = ref(false)

    const searchText = ref('')

    const activeDocumentTitle = ref('')
    const documentUrl = ref('')
    const currentDatasheetId = ref('')

    /* ============================================================
     *  状态工具方法
     * ============================================================ */
    function getCurrentStatus(datasheetId) {
      if (!datasheetId) return ''
      for (const task of taskList.value) {
        const item = (task.items || []).find(i => i.datasheetId === datasheetId)
        if (item) return item.status
      }
      return ''
    }

    function setItemStatus(datasheetId, status) {
      if (!datasheetId) return
      for (const task of taskList.value) {
        const item = (task.items || []).find(i => i.datasheetId === datasheetId)
        if (item) {
          if (item.status === status) return
          log('[status]', datasheetId, item.status, '→', status)
          item.status = status
          return
        }
      }
    }

    /** 读取/设置条目的“未保存修改”标记（仅前端临时状态，不落库） */
    function getItemDirty(datasheetId) {
      if (!datasheetId) return false
      for (const task of taskList.value) {
        const item = (task.items || []).find(i => i.datasheetId === datasheetId)
        if (item) return !!item.dirty
      }
      return false
    }

    function setItemDirty(datasheetId, dirty) {
      if (!datasheetId) return
      for (const task of taskList.value) {
        const item = (task.items || []).find(i => i.datasheetId === datasheetId)
        if (item) {
          item.dirty = !!dirty
          return
        }
      }
    }

    const currentItemStatus = computed(() => {
      if (!currentDatasheetId.value) return ''
      return getCurrentStatus(currentDatasheetId.value)
    })

    const currentItemDirty = computed(() => {
      if (!currentDatasheetId.value) return false
      return getItemDirty(currentDatasheetId.value)
    })

    /**
     * datasheet 状态枚举的序号顺序（下标即后端可能返回的数字序号，0 起）。
     * 变更此数组会改变数字序号语义，必须与后端契约保持一致。
     * 三态：Pending(未开始) → InProgress(进行中) → Done(已完成)。
     */
    const STATUS_ORDER = ['Pending', 'InProgress', 'Done']

    /**
     * 兼容别名：旧后端曾把 InProccess 映射为 'Saved'，以及领域枚举常见拼写。
     * 统一归一化为前端三态内部值。
     */
    const STATUS_ALIASES = {
      saved: 'InProgress',
      inproccess: 'InProgress',
      inprocess: 'InProgress',
      'in progress': 'InProgress',
      'in-progress': 'InProgress',
      created: 'Pending',
      pending: 'Pending',
      generating: 'Pending',
      failed: 'Pending',
      unknown: 'Pending',
      rejected: 'Pending',
      completed: 'Done',
      approved: 'Done',
      released: 'Done'
    }

    /**
     * 把后端返回的状态值归一化为前端 STATUS 常量的取值。
     *
     * 支持三种输入形态：
     *   1. 字符串枚举名（大小写不敏感）：'Pending' / 'InProgress' / 'Done'
     *      （兼容旧值 'Saved' / 'InProccess' 等别名）
     *   2. 数字序号（0 起，对应 STATUS_ORDER 下标）
     *   3. 空值（null / undefined / ''）→ 返回空串，由调用方决定展示
     *
     * 注意：必须先做三值判空再 Number()。Number('') 与 Number(null) 都等于 0，
     * 而 0 本身是合法状态（Pending），直接 Number() 会把空值误判成 Pending。
     *
     * @param {unknown} s 后端返回的原始状态值
     * @returns {string} 'Pending' | 'InProgress' | 'Done' | ''（无法识别时返回原值 trim 结果）
     */
    function normalizeStatus(s) {
      if (s === null || s === undefined || s === '') return ''
      if (typeof s === 'string') {
        const lower = s.trim().toLowerCase()
        if (!lower) return ''
        if (STATUS_ALIASES[lower]) return STATUS_ALIASES[lower]
        const byName = STATUS_ORDER.find(x => x.toLowerCase() === lower)
        if (byName) return byName
      }
      const n = Number(s)
      if (Number.isInteger(n) && STATUS_ORDER[n]) return STATUS_ORDER[n]
      const lower = String(s).trim().toLowerCase()
      return STATUS_ORDER.find(x => x.toLowerCase() === lower) || String(s).trim()
    }

    /**
     * 从一个 dto 中提取 datasheet 状态，顶层优先、其次 dataSheets 兜底。
     *
     * 后端契约可能把状态放在 dto.status（扁平）或 dto.dataSheets[].status（分包级）。
     * 这里做两级取值，避免因后端字段落点不同导致状态全部退化成 Pending。
     *
     * @param {object} dto 后端返回的 datasheet dto
     * @param {string} [datasheetId] 当前关心的 datasheetId；用于在多分包场景中定位那一条
     * @returns {string} 归一化后的状态；无法取得时返回空串
     */
    function resolveDatasheetStatus(dto, datasheetId) {
      const top = normalizeStatus(dto?.status)
      if (top) return top
      const list = Array.isArray(dto?.dataSheets) ? dto.dataSheets : []
      const hit = datasheetId
        ? list.find(x => x?.dataSheetId === datasheetId || x?.datasheetId === datasheetId)
        : list[0]
      const sub = normalizeStatus(hit?.status)
      if (sub) return sub
      // 不静默吞掉：缺状态字段说明后端契约与前端假设不一致，留可读日志便于排查
      console.warn('[status] dto 缺少可识别的 status 字段，无法判定状态', {
        dtoId: dto?.id,
        datasheetId
      })
      return ''
    }

    /* ============================================================
     *  二、后端接口调用
     * ============================================================ */
    /** 从 axios 响应中提取 dto 数组（兼容 Result<List<T>> 与裸数组形态） */
    function extractDtoList(res) {
      const payload = res?.data?.value ?? res?.data ?? res?.value ?? res
      if (Array.isArray(payload)) return payload
      if (payload && Array.isArray(payload.value)) return payload.value
      if (payload && Array.isArray(payload.data)) return payload.data
      return []
    }

    async function fetchDatasheetsByChecklist(checklistId) {
      log('fetchDatasheetsByChecklist', checklistId)
      const res = await request.get(`/dataeditor/get/${checklistId}`)
      return extractDtoList(res)
    }

    /**
     * 将后端返回的原始文件路径转换为前端可访问的预览/下载地址。
     *
     * @param {string} rawUrl 后端返回的文件路径（可能已是绝对 URL）。
     * @param {string|number|null} [cacheBust] 可选的版本标识；传入后会追加为
     *        `_v` 查询参数，用于绕过 DS / 代理 / 浏览器对「同一路径同名文件」
     *        的缓存，避免出现「新 documentKey + 旧文件内容」。
     * @returns {string} 预览地址；rawUrl 为空时返回空字符串。
     */
    function buildPreviewUrl(rawUrl, cacheBust) {
      if (!rawUrl) return ''
      if (/^https?:\/\//i.test(rawUrl)) return rawUrl

      const clean = rawUrl.replace(/\\/g, '/').replace(/^\/+/, '')

      // 用 indexOf 而不是 split('?')：query 自身若还含 '?' 时 split 会丢内容
      const qIdx = clean.indexOf('?')
      const path = qIdx >= 0 ? clean.slice(0, qIdx) : clean
      const query = qIdx >= 0 ? clean.slice(qIdx + 1) : ''

      const encodedPath = path
        .split('/')
        .map(seg => encodeURIComponent(seg))
        .join('/')

      const full = `${API_BASE}/dataeditor/datasheet/download/${encodedPath}`

      // 合并原有 query 与 cache-buster；已存在 _v 时用新值替换，避免重复参数
      const params = []
      if (query) {
        query
          .split('&')
          .filter(Boolean)
          .forEach(pair => {
            if (!/^_v=/.test(pair)) params.push(pair)
          })
      }
      if (cacheBust !== null && cacheBust !== undefined && cacheBust !== '') {
        params.push(`_v=${encodeURIComponent(String(cacheBust))}`)
      }

      return params.length ? `${full}?${params.join('&')}` : full
    }

    function mapDtosToTask(checklistId, dtos) {
      if (!dtos || !dtos.length) return null

      const first = dtos[0]
      const items = dtos.map(dto => ({
        datasheetId: dto.id || '',
        batchId: dto.bacthId || '',
        reportNo: dto.reportNumber || '',
        testItemId: dto.testItemId || '',
        modelKey: dto.modelKey || '',
        rawUrl: dto.url || '',
        updatedAt: dto.updateTime || new Date().toISOString(),
        version: dto.editorVersion ?? dto.updateTime ?? null,
        // 仅前端临时标记：编辑器存在未保存修改；不影响持久化状态
        dirty: false,
        // 保留后端返回的状态，不能强行降级
        // 取值优先级：顶层 dto.status → dataSheets[] 中匹配当前 datasheetId 的那条 → 首条
        status: resolveDatasheetStatus(dto, dto.id)
      }))

      log('mapDtosToTask', checklistId, 'items=', items.length,
        'versions=', items.map(i => i.version))

      return {
        checkListId: checklistId,
        batchId: first.bacthId || '',
        reportNo: first.reportNumber || '',
        total: items.length,
        status: 'Pending',
        items
      }
    }

    async function refreshAll() {
      if (!taskList.value.length) {
        ElMessage.info('还没有已加载的任务')
        return
      }
      loadingTasks.value = true
      try {
        const ids = taskList.value.map(t => t.checkListId)
        const results = await Promise.all(
          ids.map(id => fetchDatasheetsByChecklist(id).catch(() => []))
        )
        const newTasks = results
          .map((dtos, idx) => mapDtosToTask(ids[idx], dtos))
          .filter(Boolean)
        taskList.value = newTasks
        ElMessage.success('已刷新')
      } finally {
        loadingTasks.value = false
      }
    }

    /* ============================================================
     *  三、Select 统一加载入口（原 Attach 的请求逻辑）
     * ============================================================ */
    /**
     * GUID 形态正则：8-4-4-4-12 十六进制，大小写不敏感。
     * 仅用于判定输入形态，不做严格校验（后端才是权威）。
     */
    const GUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

    /**
     * 解析顶部输入框的查询条件形态。
     *
     * @returns {{ kind: 'checklistId' | 'reportNo' | 'empty', value: string }}
     *   - empty：输入为空，调用方应提示用户先填条件
     *   - checklistId：形如 GUID，按 checklist 加载
     *   - reportNo：非 GUID 的非空串，按报告号加载
     */
    function resolveQueryInput() {
      const raw = (searchText.value || '').trim()
      if (!raw) return { kind: 'empty', value: '' }
      if (GUID_RE.test(raw)) return { kind: 'checklistId', value: raw }
      // TODO(封装) 后续新增「按项目批量加载」时在此扩展第三种 kind，调用方按 kind 分派即可
      return { kind: 'reportNo', value: raw }
    }

    /**
     * 按 Checklist GUID 拉取该 Checklist 下的 datasheet 列表（原 Attach 的请求逻辑）。
     *
     * @param {string} checklistId Checklist GUID
     * @returns {Promise<Array>} 后端返回的 dto 列表；无数据时返回空数组
     */
    async function loadTasksByChecklistId(checklistId) {
      const cid = String(checklistId || '').trim()
      if (!cid) return []
      return await fetchDatasheetsByChecklist(cid)
    }

    /**
     * 按报告号加载任务。
     *
     * @param {string} reportNo 报告号
     * @returns {Promise<Array>} 匹配到的任务/dto 列表
     */
    async function loadTasksByReportNo(reportNo) {
      const key = String(reportNo || '').trim()
      if (!key) return []
      log('loadTasksByReportNo', key)
      const res = await request.get(`/dataeditor/get-by-report/${encodeURIComponent(key)}`)
      return extractDtoList(res)
    }

    /**
     * 进入 Checklist 时将其中 Created（前端显示 Pending）且已有文件的 datasheet
     * 批量流转为 InProgress。后端接口幂等，只更新 Created → InProccess。
     *
     * 请求失败不阻塞页面加载，仅记录日志并保留原状态。
     *
     * @param {object} task mapDtosToTask 产出的任务对象
     * @returns {Promise<void>}
     */
    async function startChecklistDatasheets(task) {
      if (!task || !task.checkListId) return
      if (!(task.items || []).some(i => i.status === STATUS.PENDING)) return
      try {
        const res = await request.post(
          `/dataeditor/start/${encodeURIComponent(task.checkListId)}`
        )
        const body = res?.data
        if (body && body.isSuccess === false) {
          warn('[start] failed:', body.error)
          return
        }
        const dtos = extractDtoList(res)
        if (dtos.length) {
          const byId = new Map(dtos.map(d => [d.id, d]))
          task.items.forEach(item => {
            const dto = byId.get(item.datasheetId)
            if (!dto) return
            const status = resolveDatasheetStatus(dto, item.datasheetId)
            if (status) item.status = status
          })
        } else {
          // 兼容后端仅返回 Result 的情况：已有文件的 Pending 视为已进入 InProgress
          task.items.forEach(item => {
            if (item.status === STATUS.PENDING && item.rawUrl) {
              item.status = STATUS.IN_PROGRESS
            }
          })
        }
        log('[start] done', task.checkListId,
          task.items.map(i => `${i.datasheetId.slice(0, 8)}:${i.status}`))
      } catch (e) {
        warn('[start] request failed', e)
      }
    }

    /* ============================================================
     *  四、计算属性
     * ============================================================ */
    const filteredTaskList = computed(() => {
      const kw = keyword.value.trim().toLowerCase()
      return taskList.value.filter(t => {
        // 状态过滤下沉到 flatDatasheetList：状态是 datasheet 级而非 task 级
        if (kw) {
          const hitTask =
            (t.reportNo || '').toLowerCase().includes(kw) ||
            (t.checkListId || '').toLowerCase().includes(kw)
          const hitItem = (t.items || []).some(
            i =>
              (i.testItemId || '').toLowerCase().includes(kw) ||
              (i.datasheetId || '').toLowerCase().includes(kw)
          )
          if (!hitTask && !hitItem) return false
        }
        return true
      })
    })

    const flatDatasheetList = computed(() => {
      const list = []
      filteredTaskList.value.forEach(task => {
        (task.items || []).forEach(item => {
          // 状态是 datasheet（item）级属性，按条目状态过滤才符合列表语义
          if (statusFilter.value && item.status !== statusFilter.value) return
          list.push({ task, item })
        })
      })
      list.sort((a, b) => {
        const ta = String(a.item.testItemId || '')
        const tb = String(b.item.testItemId || '')
        return ta.localeCompare(tb, undefined, {
          numeric: true,
          sensitivity: 'base'
        })
      })
      return list
    })

    const summary = computed(() => {
      let total = 0
      let pending = 0
      let inProgress = 0
      let done = 0
      taskList.value.forEach(t => {
        (t.items || []).forEach(i => {
          total++
          if (i.status === STATUS.DONE) done++
          else if (i.status === STATUS.IN_PROGRESS) inProgress++
          else pending++
        })
      })
      return { total, pending, inProgress, done }
    })

    function statusLabel(status) {
      return STATUS_LABELS[status] || status || '—'
    }

    function statusTagType(status) {
      switch (status) {
        case STATUS.DONE: return 'primary'
        case STATUS.IN_PROGRESS: return 'success'
        case STATUS.PENDING: return 'warning'
        default: return 'info'
      }
    }
    function shortId(id) {
      return id ? String(id).slice(0, 8) : '—'
    }

    /* ============================================================
     *  五、编辑器缓存
     * ============================================================ */
    const editorCache = new Map()
    if (typeof window !== 'undefined') {
      window.__editorCache = editorCache
    }

    /**
     * 生成 OnlyOffice 文档 key（document.key）。
     *
     * key 必须具备两个性质：
     * 1. 与 datasheetId 一一对应 —— 否则不同单据会命中 DS 同一份缓存，
     *    出现跨单据串内容；
     * 2. 随文件内容版本单调变化 —— 否则 DS 会一直复用首次加载的缓存快照。
     *
     * @param {string} datasheetId 数据表 ID（GUID），用于生成稳定且唯一的标识段。
     * @param {string|number|null} version 后端返回的版本（editorVersion 或 updateTime）。
     * @param {boolean} [unique=false] 是否追加一次性随机后缀；true 时强制 DS 重新拉取文件。
     * @returns {string} 形如 `ds_<id>_<version>` 或 `ds_<id>_<version>_<random>` 的 key。
     */
    function buildDocKey(datasheetId, version, unique = false) {
      // 不截断 datasheetId：GUID 去横线后是 32 位 hex，截断会让前 20 位相同的
      // 不同 datasheet 生成同一个 key，从而在 DS 端串用同一份文档缓存。
      const safeId = String(datasheetId || '').replace(/[^a-zA-Z0-9]/g, '')

      // OnlyOffice 的 key 只允许 [a-zA-Z0-9._-]，且必须随内容变化。
      // version 为空时不能退化成固定常量（否则 key 恒定、永远命中旧缓存），
      // 改用时间戳兜底以保证每次生成都不同。
      let v = ''
      if (version !== null && version !== undefined && version !== '') {
        if (typeof version === 'number') {
          v = String(version)
        } else {
          const ts = new Date(version).getTime()
          v = Number.isFinite(ts) ? String(ts) : String(version)
        }
      }
      v = v.replace(/[^a-zA-Z0-9._-]/g, '')
      if (!v) v = Date.now().toString(36)

      if (unique) {
        const uniq = Date.now().toString(36) + Math.random().toString(36).slice(2, 6)
        return `ds_${safeId}_${v}_${uniq}`
      }
      return `ds_${safeId}_${v}`
    }

    /**
     * 从后端 DTO 中提取用于比较的版本标识。
     *
     * 统一转成字符串：后端可能把 editorVersion 返回为 number、updateTime
     * 返回为日期字符串，若保留原始类型，后续 `!==` 严格比较会误判为
     * 「版本不同」或「版本相同」，进而导致 documentKey 不更新或误更新。
     *
     * @param {object|null} dto 数据表 DTO。
     * @returns {string|null} 版本字符串；无版本信息时返回 null。
     */
    function pickVersion(dto) {
      if (!dto) return null
      const raw = dto.editorVersion ?? dto.updateTime ?? null
      if (raw === null || raw === undefined || raw === '') return null
      return String(raw)
    }

    /**
     * 取得（或创建）某个 datasheet 的编辑器缓存条目。
     *
     * 关键约束：documentKey 必须与「当前后端文件内容」保持一致。因此除了版本变化，
     * 只要文件下载地址变化（后端同路径覆盖或换了新路径），也要重建 key，否则会出现
     * 「key 没变但文件已变」——DS 会直接返回它缓存的旧内容。
     *
     * @param {string} datasheetId 数据表 ID。
     * @param {string} url 文件预览/下载地址。
     * @param {string} title 文档标题。
     * @param {string|number|null} version 后端返回的版本标识。
     * @returns {object} 缓存条目。
     */
    function getOrCreateCacheEntry(datasheetId, url, title, version) {
      // 归一化版本：调用方可能传 number、ISO 字符串或 null，统一成字符串便于比较
      const normVersion =
        version === null || version === undefined || version === ''
          ? null
          : String(version)

      if (!editorCache.has(datasheetId)) {
        const key = buildDocKey(datasheetId, normVersion, false)
        editorCache.set(datasheetId, {
          datasheetId,
          documentUrl: url,
          documentKey: key,
          title,
          version: normVersion,
          // 首次进入默认需要重拉（保守）
          needsRefetch: true,
          lastSavedAt: 0
        })
        log('[cache] created', datasheetId, 'key=', key, 'version=', normVersion)
        return editorCache.get(datasheetId)
      }

      const entry = editorCache.get(datasheetId)
      // 先比较再赋值，否则 url 差异会被自己覆盖掉
      const prevUrl = entry.documentUrl
      const urlChanged = !!url && url !== prevUrl
      const versionChanged =
        normVersion !== null && String(entry.version) !== normVersion

      entry.documentUrl = url
      entry.title = title

      if (versionChanged) {
        const oldKey = entry.documentKey
        entry.version = normVersion
        entry.documentKey = buildDocKey(datasheetId, normVersion, false)
        log('[cache] version changed', datasheetId, `${oldKey} → ${entry.documentKey}`)
      } else if (urlChanged) {
        // 版本号没变但文件地址变了（后端换了新文件）：旧 key 的 DS 缓存
        // 已不可信，必须换唯一 key 强制 DS 重新下载
        const oldKey = entry.documentKey
        entry.version = normVersion ?? entry.version
        entry.documentKey = buildDocKey(datasheetId, entry.version, true)
        log('[cache] url changed', datasheetId, `${oldKey} → ${entry.documentKey}`)
      }
      return entry
    }

    /* ============================================================
     *  六、事件抑制
     * ============================================================ */
    let suppressStateChange = false

    function withSuppress(fn) {
      suppressStateChange = true
      try {
        fn()
      } finally {
        setTimeout(() => { suppressStateChange = false }, 800)
      }
    }

    /* ============================================================
     *  七、打开文档
     * ============================================================ */
    function openItem(task, item) {
      if (!task || !item) return

      // 先校验文件再改选中态：否则左侧高亮会切到新条目，右侧仍显示旧文档
      if (!item.rawUrl) {
        ElMessage.warning('该 Datasheet 暂无文件')
        return
      }

      selectedTaskId.value = task.checkListId

      openDocument(
        item.datasheetId,
        buildPreviewUrl(item.rawUrl),
        `${item.testItemId || item.datasheetId}.docx`,
        item.version
      )
    }

    function handleTaskClick(task) {
      if (!task) return
      selectedTaskId.value = task.checkListId

      const readyItem = task.items.find(i => i.rawUrl)
      if (readyItem) {
        openItem(task, readyItem)
      } else {
        documentUrl.value = ''
        currentDatasheetId.value = ''
        activeDocumentTitle.value = '暂无可用文档'
      }
    }

    async function openDocument(datasheetId, url, title, version) {
      const sameDoc = currentDatasheetId.value === datasheetId

      if (!sameDoc) {
        loadAttempt = 0
        loadingDocument.value = true
      }

      log('[openDocument]', datasheetId, 'version=', version, 'sameDoc=', sameDoc)

      const entry = getOrCreateCacheEntry(datasheetId, url, title, version)

      // 需要重拉：唯一 key + 从后端拉最新 URL
      if (entry.needsRefetch) {
        log('[openDocument] needsRefetch → refetch + unique key')
        try {
          const fresh = await refetchDatasheet(datasheetId)
          if (fresh && fresh.url) {
            entry.documentUrl = fresh.url
            entry.version = fresh.version
          }
        } catch (e) {
          warn('[openDocument] refetch failed', e)
        }
        entry.documentKey = buildDocKey(datasheetId, entry.version, true)
        entry.needsRefetch = false

        currentDatasheetId.value = datasheetId
        activeDocumentTitle.value = entry.title
        documentUrl.value = entry.documentUrl

        destroyEditor()
        await nextTick()
        loadAttempt = 0
        initWordPreview(entry)
        return
      }

      currentDatasheetId.value = datasheetId
      activeDocumentTitle.value = entry.title
      documentUrl.value = entry.documentUrl

      // 同一文档且编辑器已就绪 → refreshFile（命中缓存）
      if (sameDoc && wordEditor && editorReady) {
        log('[openDocument] sameDoc → refreshFile', entry.documentKey)
        loadingDocument.value = false
        try {
          withSuppress(() => {
            wordEditor.refreshFile({ key: entry.documentKey })
          })
        } catch (err) {
          warn('[openDocument] refreshFile failed', err)
        }
        return
      }

      // 换文档 → 销毁 + 重建
      nextTick(() => {
        initWordPreview(entry)
      })
    }

    /* ============================================================
     *  八、Select 按钮（统一加载入口：GUID=checklistId，否则=reportNo）
     * ============================================================ */
    /**
     * Select 按钮统一入口：解析输入形态 → 分流加载 → 写入 taskList
     * → 选中首个匹配 datasheet → 初始化编辑器。
     *
     * @returns {Promise<void>}
     */
    async function onSelectDocument() {
      const { kind, value } = resolveQueryInput()
      if (kind === 'empty') {
        ElMessage.warning('请输入 Checklist GUID 或 Report No')
        return
      }

      loadingTasks.value = true
      try {
        // 分流：GUID 走 checklist 链路，其余走报告号链路
        const dtos = kind === 'checklistId'
          ? await loadTasksByChecklistId(value)
          : await loadTasksByReportNo(value)

        if (!dtos.length) {
          // 不静默：明确告知未匹配到什么，便于运维核对
          ElMessage.warning(`未找到匹配的 Datasheet（条件：${value}）`)
          return
        }

        // 写入 taskList：同 checklistId 覆盖，否则前插（沿用原 Attach 的合并策略）
        const checkListId = kind === 'checklistId' ? value : (dtos[0]?.checkListId || value)
        const task = mapDtosToTask(checkListId, dtos)
        const existingIdx = taskList.value.findIndex(t => t.checkListId === checkListId)
        if (existingIdx >= 0) taskList.value.splice(existingIdx, 1, task)
        else taskList.value.unshift(task)

        selectedTaskId.value = checkListId

        // 进入 Checklist：把 Created 状态的 datasheet 批量流转为 InProgress
        await startChecklistDatasheets(task)

        ElMessage.success(`已加载 ${dtos.length} 个 Datasheet`)

        const readyItem = task.items.find(i => i.rawUrl)
        if (readyItem) openItem(task, readyItem)
      } catch (e) {
        console.error(e)
        ElMessage.error(e?.response?.data?.error || e?.message || '加载失败')
      } finally {
        loadingTasks.value = false
      }
    }

    /* ============================================================
     *  九、标记 Done（走后端）
     * ============================================================ */
    async function markAsDone() {
      if (!currentDatasheetId.value) {
        ElMessage.warning('没有打开的文档')
        return
      }
      if (currentItemStatus.value === STATUS.DONE) {
        ElMessage.info('该文档已完成')
        return
      }

      // 编辑器内尚有未保存修改：先保存，避免 Done 时文件还是旧版本
      if (getItemDirty(currentDatasheetId.value)) {
        ElMessage.warning('文档有未保存的更改，请先使用编辑器内的保存按钮保存')
        return
      }

      // Pending（Created）不允许直接 Done：必须先进入处理阶段
      if (currentItemStatus.value === STATUS.PENDING) {
        ElMessage.warning('该文档尚未开始处理，请先打开文档并保存')
        return
      }

      markingDone.value = true
      const targetDatasheetId = currentDatasheetId.value
      try {
        const res = await request.post(
          `/dataeditor/mark-done/${encodeURIComponent(targetDatasheetId)}`
        )
        const body = res?.data
        if (body && body.isSuccess === false) {
          throw new Error(body.error || '标记失败')
        }
        setItemStatus(targetDatasheetId, STATUS.DONE)

        // Done 后强制下次重拉，避免外部改动导致的缓存不一致
        const entry = editorCache.get(targetDatasheetId)
        if (entry) {
          entry.needsRefetch = true
        }

        ElMessage.success('已标记为 Done')

        if (LOCK_AFTER_DONE && entry && currentDatasheetId.value === targetDatasheetId) {
          await rebuildEditorForDatasheet(targetDatasheetId)
        }
      } catch (e) {
        console.error('[markDone]', e)
        ElMessage.error(e?.response?.data?.error || e?.message || '标记失败')
      } finally {
        markingDone.value = false
      }
    }

    /* ============================================================
     *  九-1b、撤回 Done（Reopen）
     * ============================================================ */
    /**
     * 撤回 Done：后端只允许 Completed → InProccess；成功后本地状态回到 InProgress，
     * 并以只读→编辑模式重建当前编辑器。
     *
     * @returns {Promise<void>}
     */
    async function reopenDatasheet() {
      if (reopening.value) return
      const targetDatasheetId = currentDatasheetId.value
      if (!targetDatasheetId) {
        ElMessage.warning('没有打开的文档')
        return
      }
      if (currentItemStatus.value !== STATUS.DONE) {
        ElMessage.info('只有 Done 状态的文档才能撤回')
        return
      }

      try {
        await ElMessageBox.confirm(
          '撤回后文档将重新变为可编辑状态，是否继续？',
          '撤回 Done',
          {
            type: 'warning',
            confirmButtonText: '确定撤回',
            cancelButtonText: '取消'
          }
        )
      } catch {
        return // 用户取消
      }

      reopening.value = true
      try {
        const res = await request.post(
          `/dataeditor/reopen/${encodeURIComponent(targetDatasheetId)}`
        )
        const body = res?.data
        if (body && body.isSuccess === false) {
          throw new Error(body.error || '撤回失败')
        }

        setItemStatus(targetDatasheetId, STATUS.IN_PROGRESS)
        setItemDirty(targetDatasheetId, false)
        log('[reopen] success', targetDatasheetId)

        await rebuildEditorForDatasheet(targetDatasheetId)
        ElMessage.success('已撤回 Done，文档可重新编辑')
      } catch (e) {
        console.error('[reopen]', e)
        ElMessage.error(e?.response?.data?.error || e?.message || '撤回失败')
      } finally {
        reopening.value = false
      }
    }

    /**
     * 重新拉取指定 datasheet 的最新 URL / 版本，并以唯一 key 重建当前编辑器。
     *
     * 用于后端已覆盖/更新磁盘文件的场景（Calculate、Done 等）：此时 editorVersion
     * 可能不变，DS 会命中旧缓存，因此必须强制使用带随机后缀的 documentKey。
     *
     * @param {string} datasheetId 数据表 ID。
     * @returns {Promise<void>}
     */
    async function rebuildEditorForDatasheet(datasheetId) {
      const entry = editorCache.get(datasheetId)
      if (!entry) return

      try {
        const fresh = await refetchDatasheet(datasheetId)
        if (fresh && fresh.url) {
          entry.documentUrl = fresh.url
          entry.version = fresh.version
        }
      } catch (e) {
        warn('[rebuild] refetch failed', e)
      }

      // 后端原地覆盖同一路径文件时 editorVersion 可能不变，必须用唯一 key 强制 DS 重拉
      entry.documentKey = buildDocKey(datasheetId, entry.version, true)
      entry.needsRefetch = false
      entry._failing = false

      // await 期间用户可能已切到其它文档：只更新缓存，不动当前编辑器
      if (currentDatasheetId.value !== datasheetId) return

      destroyEditor()
      await nextTick()
      loadAttempt = 0
      loadingDocument.value = true
      initWordPreview(entry)
    }

    /* ============================================================
     *  九-2、Calculate 按钮（触发后端计算）
     * ============================================================ */
    /**
     * 触发后端计算；成功后重建编辑器以加载重拉后的新内容。
     *
     * @returns {Promise<void>}
     */
    async function onCalculate() {
      if (calculating.value) return
      if (!currentDatasheetId.value) {
        ElMessage.warning('没有打开的文档')
        return
      }
      if (currentItemStatus.value === STATUS.DONE) {
        ElMessage.info('该文档已完成')
        return
      }
      // 编辑器里还有未保存修改：计算后重建编辑器会覆盖这些修改
      if (getItemDirty(currentDatasheetId.value)) {
        ElMessage.warning('文档有未保存的更改，请先使用编辑器内的保存按钮保存')
        return
      }

      calculating.value = true
      const targetDatasheetId = currentDatasheetId.value
      try {
        const res = await request.post('/dataeditor/calculate', {
          datasheetId: targetDatasheetId
        })
        const body = res?.data
        if (body && body.isSuccess === false) {
          throw new Error(body.error || '计算失败')
        }

        log('[calculate] success', targetDatasheetId)
        await rebuildEditorForDatasheet(targetDatasheetId)
        ElMessage.success('计算完成')
      } catch (e) {
        console.error('[calculate]', e)
        ElMessage.error(e?.response?.data?.error || e?.message || '计算失败')
      } finally {
        calculating.value = false
      }
    }

    /* ============================================================
     *  十、OnlyOffice
     * ============================================================ */
    let wordEditor = null
    let editorReady = false
    let loadTimer = null
    let loadAttempt = 0

    function clearLoadTimer() {
      if (loadTimer) {
        clearTimeout(loadTimer)
        loadTimer = null
      }
    }

    /** 向后端重新拉 URL / 版本 */
    async function refetchDatasheet(datasheetId) {
      for (const t of taskList.value) {
        const item = (t.items || []).find(i => i.datasheetId === datasheetId)
        if (!item) continue

        try {
          const dtos = await fetchDatasheetsByChecklist(t.checkListId)
          const dto = dtos.find(d => d.id === datasheetId)
          if (!dto) return null

          const url = buildPreviewUrl(dto.url || '')
          const version = pickVersion(dto)

          item.rawUrl = dto.url || item.rawUrl
          item.version = version
          item.updatedAt = dto.updateTime || item.updatedAt
          const status = resolveDatasheetStatus(dto, datasheetId)
          if (status) item.status = status

          return { url, version }
        } catch (e) {
          warn('[refetchDatasheet] failed', e)
          return null
        }
      }
      return null
    }

    /**
     * 加载失败统一处理：
     * - 第 1 次：重拉 + 唯一 key
     * - 第 2 次：再重拉 + 唯一 key
     * - 仍失败：清空视图
     */
    async function handleLoadFailure(entry, reason) {
      clearLoadTimer()

      if (entry.datasheetId !== currentDatasheetId.value) return
      // onError 与 15s 超时可能同时触发：用一次性标记挡住重复进入，
      // 否则会并发 refetch 并创建两个 DocEditor 实例
      if (entry._failing) return
      entry._failing = true

      loadAttempt += 1
      warn(`[loadFailure] attempt=${loadAttempt} reason=${reason}`, entry.datasheetId)

      destroyEditor()

      if (loadAttempt <= MAX_LOAD_ATTEMPTS) {
        // 每次都重拉 + 唯一 key
        try {
          const fresh = await refetchDatasheet(entry.datasheetId)
          if (fresh && fresh.url) {
            entry.documentUrl = fresh.url
            entry.version = fresh.version
          }
        } catch (e) {
          warn('[loadFailure] refetch failed', e)
        }
        entry.documentKey = buildDocKey(entry.datasheetId, entry.version, true)
        entry.needsRefetch = false

        await nextTick()
        loadingDocument.value = true
        // 复位并发闸门：重试流程本身要继续走 initWordPreview
        entry._failing = false
        initWordPreview(entry)
        return
      }

      loadAttempt = 0
      loadingDocument.value = false
      ElMessage.error('文档加载失败，请稍后重试或联系管理员')
      documentUrl.value = ''
      currentDatasheetId.value = ''
      activeDocumentTitle.value = '加载失败'
      // 复位并发闸门：允许用户稍后手动重试
      entry._failing = false
    }

    async function initWordPreview(entry) {
      log('[init] start for', entry?.datasheetId, 'key =', entry?.documentKey)

      console.log('[init] DS url =', entry.documentUrl)
      console.log('[init] DS key =', entry.documentKey)

      if (!entry || !entry.documentUrl) {
        destroyEditor()
        loadingDocument.value = false
        return
      }
      if (entry.datasheetId !== currentDatasheetId.value) {
        log('[init] skip, not current datasheet')
        return
      }

      destroyEditor()
      loadingDocument.value = true
      await new Promise(r => setTimeout(r, 200))
      await nextTick()

      const container = document.getElementById('onlyoffice-word-preview')
      if (!container) {
        warn('[init] container not found')
        loadingDocument.value = false
        return
      }

      log('[init] creating DocsAPI.DocEditor key =', entry.documentKey)

      const isDone = getCurrentStatus(entry.datasheetId) === STATUS.DONE
      const canEdit = !(LOCK_AFTER_DONE && isDone)

      const config = {
        style: { height: '100%', width: '100%' },
        document: {
          title: entry.title || '预览文档.docx',
          url: entry.documentUrl,
          fileType: 'docx',
          key: entry.documentKey,
          permissions: { edit: canEdit, download: true }
        },
        documentType: 'word',
        editorConfig: {
          mode: canEdit ? 'edit' : 'view',
          lang: 'en',
          callbackUrl: `${API_BASE}/dataeditor/onlyoffice/callback?datasheetId=${encodeURIComponent(
            entry.datasheetId
          )}`,
          customization: {
            uiTheme: 'theme-dark',
            comments: false,
            feedback: false,
            forcesave: true,
            autosave: true
          }
        },
        events: {
          onDocumentReady: () => {
            editorReady = true
            loadingDocument.value = false
            clearLoadTimer()
            loadAttempt = 0
            log('[ready] key =', entry.documentKey)
          },

          onDocumentStateChange: (event) => {
            if (suppressStateChange) return
            // 用闭包捕获的 entry 判定归属：destroyEditor 之后旧实例的迟到事件
            // 若按 currentDatasheetId 取值，会污染刚切换到的另一个文档
            const dsId = entry.datasheetId
            if (!dsId) return
            if (dsId !== currentDatasheetId.value) {
              log('[onDocumentStateChange] stale event, skip', dsId)
              return
            }
            if (LOCK_AFTER_DONE && getCurrentStatus(dsId) === STATUS.DONE) return

            const cur = editorCache.get(dsId)
            if (!cur) return

            if (event && event.data === true) {
              // 有未保存修改：只打前端 dirty 标记，不把已持久化的状态降级
              log('[onDocumentStateChange] modified → dirty', dsId)
              setItemDirty(dsId, true)
              // 用户编辑即代表前端领先后端，缓存有效
              cur.needsRefetch = false
              return
            }

            // ★ 文档不再有未保存修改 → 保存已完成（DS 回调落盘后编辑器内部状态）
            if (event && event.data === false) {
              const wasDirty = getItemDirty(dsId)
              setItemDirty(dsId, false)
              const status = getCurrentStatus(dsId)
              if (status === STATUS.PENDING) {
                // 兜底：start 接口未生效时，保存成功也说明已进入处理阶段
                log('[onDocumentStateChange] saved → InProgress', dsId)
                setItemStatus(dsId, STATUS.IN_PROGRESS)
              }
              if (wasDirty) {
                cur.lastSavedAt = Date.now()
                // 保存后后端版本已变，下次切换需重拉
                cur.needsRefetch = true
              }
            }
          },

          onRequestRefreshFile: () => {
            if (!editorReady) return
            // 同样按闭包 entry 归属，避免对非当前文档执行 refreshFile
            const e = editorCache.get(entry.datasheetId)
            if (!e || entry.datasheetId !== currentDatasheetId.value) return
            // needsRefetch 时不走 refreshFile
            if (e.needsRefetch) {
              log('[onRequestRefreshFile] needsRefetch, skip refreshFile')
              return
            }
            try {
              withSuppress(() => {
                wordEditor.refreshFile({ key: e.documentKey })
              })
            } catch (err) {
              warn('[onRequestRefreshFile] refreshFile failed', err)
            }
          },

          onRequestSave: () => {
            log('[onRequestSave] fired')
          },

          onError: (event) => {
            console.error('[onError]', event)
            console.error('[onError] data =', JSON.stringify(event?.data ?? {}, null, 2))
            clearLoadTimer()
            handleLoadFailure(entry, `DS error: ${event?.data?.errorCode ?? 'unknown'}`)
          }
        }
      }

      try {
        wordEditor = new DocsAPI.DocEditor('onlyoffice-word-preview', config)
        window.__editor = wordEditor
      } catch (e) {
        console.error('[init] failed', e)
        handleLoadFailure(entry, 'DocEditor construct failed')
        return
      }

      clearLoadTimer()
      loadTimer = setTimeout(() => {
        if (!editorReady) {
          warn('[timeout] load timed out, key =', entry.documentKey)
          handleLoadFailure(entry, 'Load timeout')
        }
      }, LOAD_TIMEOUT_MS)
    }

    function destroyEditor() {
      clearLoadTimer()
      if (wordEditor) {
        log('[destroy] destroyEditor')
        try { wordEditor.destroyEditor() } catch (e) { }
        wordEditor = null
        window.__editor = null
      }
      editorReady = false
      const container = document.getElementById('onlyoffice-word-preview')
      if (container) container.innerHTML = ''
    }

    /* ============================================================
     *  十一、生命周期
     * ============================================================ */
    onMounted(async () => {
      try {
        await loadOnlyOfficeScript()
        await nextTick()
        log('[mounted] OnlyOffice script loaded')
      } catch (e) {
        console.error('OnlyOffice 脚本加载失败:', e)
      }
    })

    onBeforeUnmount(() => {
      destroyEditor()
    })
</script>

<style scoped>
  .datasheet-editor-layout {
    display: flex;
    gap: 16px;
    height: calc(100vh - 24px);
    min-height: 600px;
    padding: 12px;
    box-sizing: border-box;
    background: #f5f7fa;
  }

  .left-panel {
    flex: 0 0 24%;
    width: 24%;
    display: flex;
    flex-direction: column;
    overflow: hidden;
    border-radius: 12px;
    border: 1px solid #e4e7ed;
  }

  .panel-header {
    display: flex;
    align-items: center;
    gap: 10px;
    font-size: 15px;
    font-weight: 600;
  }

  .panel-title {
    display: flex;
    align-items: center;
    gap: 6px;
    flex: 1;
    color: #1f2d3d;
  }

  .summary-bar {
    display: flex;
    justify-content: space-around;
    padding: 10px 12px;
    background: #fafafa;
    border-bottom: 1px solid #ebeef5;
  }

  .summary-item {
    display: flex;
    flex-direction: column;
    align-items: center;
    font-size: 12px;
  }

    .summary-item .label {
      color: #909399;
      margin-bottom: 2px;
    }

    .summary-item .value {
      font-weight: 600;
      color: #303133;
    }

      .summary-item .value.warning {
        color: #e6a23c;
      }

      .summary-item .value.success {
        color: #67c23a;
      }

      .summary-item .value.primary {
        color: #409eff;
      }

  .filter-bar {
    padding: 10px 12px;
    border-bottom: 1px solid #ebeef5;
  }

  .task-scroll {
    flex: 1;
    padding: 8px 10px;
  }

  .datasheet-items {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .datasheet-item {
    border: 1px solid #ebeef5;
    border-radius: 6px;
    padding: 10px 12px;
    background: #fafafa;
    transition: all 0.2s;
    cursor: pointer;
  }

    .datasheet-item:hover {
      border-color: #409eff;
      background: #f0f7ff;
    }

    .datasheet-item.datasheet-selected {
      border-color: #409eff;
      background: #ecf5ff;
      box-shadow: 0 0 0 1px #409eff;
    }

  .datasheet-item-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 6px;
  }

  .datasheet-item-tags {
    display: flex;
    align-items: center;
    gap: 4px;
  }

  .datasheet-select-indicator {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .datasheet-name {
    font-weight: 600;
    color: #303133;
    font-size: 14px;
  }

  .datasheet-item-body {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .datasheet-field {
    display: flex;
    align-items: flex-start;
    gap: 8px;
    font-size: 13px;
    line-height: 1.6;
  }

  .field-label {
    color: #909399;
    white-space: nowrap;
    min-width: 70px;
  }

  .field-value {
    color: #606266;
    word-break: break-all;
  }

  .right-panel {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .control-bar {
    flex: 0 0 10%;
    min-height: 68px;
    border-radius: 12px;
    border: 1px solid #e4e7ed;
  }

  .editor-card {
    flex: 1;
    min-height: 0;
    border-radius: 12px;
    border: 1px solid #e4e7ed;
    display: flex;
    flex-direction: column;
    overflow: hidden;
  }

  .editor-header {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 15px;
    font-weight: 600;
    color: #fff;
    background: #d7d7d7;
    padding: 12px 20px;
    margin: -20px -20px 0 -20px;
  }

  .editor-title {
    flex: 1;
  }

  .editor-body {
    flex: 1;
    position: relative;
    background: #f9fbfd;
    min-height: 400px;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .onlyoffice-container {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
  }

  ::-webkit-scrollbar {
    width: 5px;
    height: 5px;
  }

  ::-webkit-scrollbar-track {
    background: #f5f7fa;
    border-radius: 2px;
  }

  ::-webkit-scrollbar-thumb {
    background: #e0e3e8;
    border-radius: 2px;
  }

    ::-webkit-scrollbar-thumb:hover {
      background: #d0d4db;
    }

    ::-webkit-scrollbar-thumb:active {
      background: #c0c5ce;
    }

  * {
    scrollbar-width: thin;
    scrollbar-color: #e0e3e8 #f5f7fa;
  }
</style>
