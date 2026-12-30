<template>
  <div class="standard-pdf-page">
    <div class="domContent">
      <!-- 搜索区 -->
      <div class="searchParametersContanier">
        <el-form inline style="display: flex; align-items: center;">
          <el-form-item label="标准号">
            <el-input
              v-model="form.keyword"
              placeholder="标准号 / 备注 / 版本号"
              clearable
              style="width: 240px"
              @keyup.enter="fetchList"
            />
          </el-form-item>
          <el-form-item>
            <el-button type="primary" :icon="Search" @click="fetchList">查询</el-button>
            <el-button :icon="Refresh" @click="resetSearch">重置</el-button>
          </el-form-item>
        </el-form>
      </div>

      <!-- 一行一个标准，只显示最新版本 -->
      <el-table
        :data="filteredTableData"
        v-loading="loading"
        border
        row-key="standardCode"
        class="removeTableGaps"
        style="width: 100%"
        @row-click="handleRowClick"
      >
        <el-table-column label="标准号" prop="standardCode" min-width="150" show-overflow-tooltip />
        <el-table-column label="备注" min-width="220" show-overflow-tooltip>
          <template #default="{ row }">{{ row.remark || '-' }}</template>
        </el-table-column>
        <el-table-column label="版本号" width="140">
          <template #default="{ row }">
            <el-link
              v-if="row.latestVersion"
              type="primary"
              @click.stop="openDetail(row.latestVersion)"
            >{{ row.latestVersion.versionNo }}</el-link>
            <span v-else class="muted">暂无</span>
          </template>
        </el-table-column>
        <el-table-column label="上传人" width="120">
          <template #default="{ row }">{{ row.latestVersion?.uploadedBy || '-' }}</template>
        </el-table-column>
        <el-table-column label="上传时间" width="160">
          <template #default="{ row }">
            {{ row.latestVersion ? formatDateTime(row.latestVersion.uploadedAt) : '-' }}
          </template>
        </el-table-column>
        <el-table-column label="操作" width="120" fixed="right">
          <template #default="{ row }">
            <el-button
              v-if="row.latestVersion"
              size="small"
              type="primary"
              link
              @click.stop="openDetail(row.latestVersion)"
            >浏览</el-button>
          </template>
        </el-table-column>
      </el-table>
    </div>

    <!-- 版本详情弹窗 -->
    <el-dialog
      v-model="detailVisible"
      title="版本详情"
      width="90%"
      align-center
      destroy-on-close
      @closed="onDetailClosed"
    >
      <div v-if="detailVersion" class="detail-container">
        <div class="detail-grid">
          <div class="detail-grid-item">
            <span class="detail-grid-label">标准号</span>
            <span class="detail-grid-value">{{ detailVersion.standardCode }}</span>
          </div>
          <div class="detail-grid-item">
            <span class="detail-grid-label">备注</span>
            <span class="detail-grid-value">{{ detailVersion.remark || '-' }}</span>
          </div>
          <div class="detail-grid-item detail-grid-split">
            <div class="detail-grid-sub">
              <span class="detail-grid-label">版本号</span>
              <span class="detail-grid-value">{{ detailVersion.versionNo }}</span>
            </div>
            <div class="detail-grid-sub">
              <span class="detail-grid-label">文件大小</span>
              <span class="detail-grid-value">{{ formatSize(detailVersion.fileSize) }}</span>
            </div>
          </div>
          <div class="detail-grid-item">
            <span class="detail-grid-label">文件名</span>
            <span class="detail-grid-value">{{ detailVersion.fileName }}</span>
          </div>
          <div class="detail-grid-item">
            <span class="detail-grid-label">上传人</span>
            <span class="detail-grid-value">{{ detailVersion.uploadedBy || '-' }}</span>
          </div>
          <div class="detail-grid-item">
            <span class="detail-grid-label">上传时间</span>
            <span class="detail-grid-value">{{ formatDateTime(detailVersion.uploadedAt) }}</span>
            <span class="detail-grid-action">
              <el-button type="primary" size="small" @click="openClauseDrawer">条款号</el-button>
            </span>
          </div>
        </div>

        <div class="preview-box">
          <iframe
            :src="previewUrl(detailVersion)"
            class="pdf-frame"
            title="PDF Preview"
          />
        </div>
      </div>
    </el-dialog>

    <el-drawer
      v-model="clauseDrawerVisible"
      title="条款号"
      direction="rtl"
      size="420px"
      append-to-body
    >
      <div class="clause-drawer" v-loading="clauseLoading">
        <template v-if="!selectedClause">
          <template v-if="detailClauses.length">
            <div
              v-for="c in detailClauses"
              :key="c.id"
              class="clause-item"
              @click="selectClause(c)"
            >
              <span class="clause-no">{{ c.clauseNo }}</span>
              <span class="clause-item-title">{{ c.title || '' }}</span>
              <span class="clause-page">P{{ c.pageNo }}</span>
            </div>
          </template>
          <el-empty v-else description="未识别到条款号" :image-size="60" />
        </template>

        <template v-else>
          <div class="clause-case-header">
            <el-button link type="primary" @click="backToClauseList">← 返回条款号</el-button>
            <div class="clause-case-title">条款 {{ selectedClause.clauseNo }} · 实际案例</div>
            <div v-if="selectedClause.title" class="clause-case-sub">{{ selectedClause.title }}</div>
          </div>
          <template v-if="selectedClauseCases.length">
            <div
              v-for="item in selectedClauseCases"
              :key="item.id"
              class="case-item"
              @click="openCase(item)"
            >
              <div class="case-item-title">{{ item.caseTitle || '实际案例' }}</div>
              <div v-if="item.caseReference" class="case-item-sub">编号：{{ item.caseReference }}</div>
              <div v-if="item.summary" class="case-item-sub">{{ item.summary }}</div>
            </div>
          </template>
          <el-empty v-else description="案例整合中" :image-size="60" />
        </template>
      </div>
    </el-drawer>
  </div>
</template>

<script setup>
  import { computed, inject, onMounted, onUnmounted, reactive, ref } from 'vue';
  import { Search, Refresh } from '@element-plus/icons-vue';
  import { ElMessage } from 'element-plus';
  import { API_BASE } from '@/utils/config.js';
  import { onStandardPdfChanged } from '@/utils/standardPdfEvents.js';

  const request = inject('request');

  const loading = ref(false);
  const form = reactive({ keyword: '' });
  const tableData = ref([]);

  const filteredTableData = computed(() => {
    const k = (form.keyword || '').trim().toLowerCase();
    if (!k) return tableData.value;
    return tableData.value.filter(item => {
      const inMain = (item.standardCode || '').toLowerCase().includes(k)
        || (item.remark || '').toLowerCase().includes(k);
      const inVersions = (item.versions || []).some(v =>
        (v.versionNo || '').toLowerCase().includes(k)
        || (v.remark || '').toLowerCase().includes(k));
      return inMain || inVersions;
    });
  });

  async function fetchList() {
    loading.value = true;
    try {
      const res = await request.get('/StandardPdf/list');
      if (res.data?.isSuccess) {
        tableData.value = (res.data.value || []).map(row => ({
          ...row,
          versions: row.versions || [],
          latestVersion: row.latestVersion || (row.versions && row.versions[0]) || null
        }));
      } else {
        ElMessage.error(res.data?.error || '加载标准 PDF 列表失败');
      }
    } catch (e) {
      ElMessage.error('加载标准 PDF 列表失败');
    } finally {
      loading.value = false;
    }
  }

  function resetSearch() {
    form.keyword = '';
    fetchList();
  }

  const detailVisible = ref(false);
  const detailVersion = ref(null);
  const clauseDrawerVisible = ref(false);
  const clauseLoading = ref(false);
  const detailClauses = ref([]);
  const selectedClause = ref(null);
  const selectedClauseCases = ref([]);

  function handleRowClick(row) {
    if (row?.latestVersion) openDetail(row.latestVersion);
  }

  async function openDetail(version) {
    detailVersion.value = version;
    clauseDrawerVisible.value = false;
    selectedClause.value = null;
    detailClauses.value = [];
    selectedClauseCases.value = [];
    detailVisible.value = true;
    await fetchClauses(version.id);
  }

  function onDetailClosed() {
    detailVersion.value = null;
    clauseDrawerVisible.value = false;
  }

  async function fetchClauses(versionId) {
    clauseLoading.value = true;
    try {
      const res = await request.get(`/StandardPdf/clauses/${versionId}`);
      if (res.data?.isSuccess) {
        detailClauses.value = res.data.value || [];
      } else {
        detailClauses.value = [];
        ElMessage.error(res.data?.error || '加载条款号失败');
      }
    } catch (e) {
      detailClauses.value = [];
      ElMessage.error('加载条款号失败');
    } finally {
      clauseLoading.value = false;
    }
  }

  function openClauseDrawer() {
    clauseDrawerVisible.value = true;
    if (!detailClauses.value.length && detailVersion.value) {
      fetchClauses(detailVersion.value.id);
    }
  }

  async function selectClause(clause) {
    selectedClause.value = clause;
    selectedClauseCases.value = [];
    clauseLoading.value = true;
    try {
      const res = await request.get(`/StandardPdf/clauses/${clause.id}/cases`);
      if (res.data?.isSuccess) {
        selectedClauseCases.value = res.data.value?.cases || [];
      }
    } catch (e) {
      ElMessage.error('加载实际案例失败');
    } finally {
      clauseLoading.value = false;
    }
  }

  function backToClauseList() {
    selectedClause.value = null;
    selectedClauseCases.value = [];
  }

  function openCase(item) {
    if (item.caseUrl) {
      window.open(item.caseUrl, '_blank');
    }
  }

  function previewUrl(version) {
    return `${API_BASE}/StandardPdf/view/${version.id}`;
  }

  function formatDateTime(value) {
    if (!value) return '-';
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return value;
    const pad = n => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  function formatSize(bytes) {
    if (!bytes && bytes !== 0) return '-';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
  }

  let unsubscribeStandardPdfChanged = null;

  onMounted(() => {
    fetchList();
    unsubscribeStandardPdfChanged = onStandardPdfChanged(() => {
      fetchList();
    });
  });

  onUnmounted(() => {
    if (unsubscribeStandardPdfChanged) {
      unsubscribeStandardPdfChanged();
      unsubscribeStandardPdfChanged = null;
    }
  });
</script>

<style scoped>
  .standard-pdf-page {
    padding: 12px;
  }

  .domContent {
    margin: 0 auto;
  }

  .removeTableGaps :deep(table) {
    margin-bottom: 0 !important;
  }

  .removeTableGaps :deep(.el-table__row) {
    cursor: pointer;
  }

  .muted {
    color: #909399;
  }

  .detail-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    border-top: 1px solid #ebeef5;
    border-left: 1px solid #ebeef5;
    font-size: 12px;
    line-height: 23px;
    color: #303133;
  }

  .detail-grid-item {
    display: flex;
    min-width: 0;
    border-right: 1px solid #ebeef5;
    border-bottom: 1px solid #ebeef5;
  }

  .detail-grid-label {
    flex: 0 0 80px;
    width: 80px;
    box-sizing: border-box;
    padding: 4px 7px;
    background: #f5f7fa;
    color: #303133;
    border-right: 1px solid #ebeef5;
  }

  .detail-grid-value {
    flex: 1;
    min-width: 0;
    padding: 4px 7px;
    word-break: break-all;
  }

  .detail-grid-split {
    padding: 0;
  }

  .detail-grid-sub {
    flex: 1;
    min-width: 0;
    display: flex;
  }

  .detail-grid-sub + .detail-grid-sub {
    border-left: 1px solid #ebeef5;
  }

  .detail-grid-action {
    flex: 0 0 auto;
    display: flex;
    align-items: center;
    padding: 4px 7px;
  }

  .preview-box {
    margin-top: 8px;
  }

  .pdf-frame {
    width: 100%;
    height: 76vh;
    border: 1px solid #dcdfe6;
    border-radius: 4px;
    background: #fff;
  }

  .clause-drawer {
    min-height: 200px;
  }

  .clause-item {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 9px 10px;
    border-bottom: 1px solid #ebeef5;
    cursor: pointer;
  }

  .clause-item:hover {
    background: #f5f7fa;
  }

  .clause-no {
    flex: 0 0 auto;
    font-weight: 600;
    color: #409eff;
    min-width: 48px;
  }

  .clause-item-title {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    color: #606266;
  }

  .clause-page {
    flex: 0 0 auto;
    font-size: 12px;
    color: #909399;
  }

  .clause-case-header {
    margin-bottom: 12px;
  }

  .clause-case-title {
    margin-top: 8px;
    font-size: 14px;
    font-weight: 600;
    color: #303133;
  }

  .clause-case-sub {
    margin-top: 4px;
    font-size: 12px;
    color: #909399;
  }

  .case-item {
    padding: 10px;
    margin-bottom: 8px;
    border: 1px solid #ebeef5;
    border-radius: 4px;
    cursor: pointer;
  }

  .case-item:hover {
    border-color: #409eff;
    background: #f5f7fa;
  }

  .case-item-title {
    font-size: 13px;
    font-weight: 600;
    color: #303133;
  }

  .case-item-sub {
    margin-top: 4px;
    font-size: 12px;
    color: #606266;
  }
</style>
