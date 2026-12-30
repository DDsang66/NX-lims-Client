<template>
  <div class="standard-pdf-management-page">
    <div class="domContent">
      <!-- 搜索 / 操作区 -->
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
          <el-form-item style="flex: 1; margin-right: 0; text-align: right;">
            <el-button type="primary" :icon="Upload" @click="openUpload()">上传标准 PDF</el-button>
          </el-form-item>
        </el-form>
      </div>

      <!-- 一行一个标准，展开看版本管理 -->
      <el-table
        :data="filteredTableData"
        v-loading="loading"
        border
        row-key="standardCode"
        class="removeTableGaps"
        style="width: 100%"
      >
        <el-table-column type="expand" width="48">
          <template #default="{ row }">
            <div class="version-expand">
              <el-table
                v-if="row.versions && row.versions.length"
                :data="row.versions"
                size="small"
                border
                style="width: 100%"
              >
                <el-table-column label="版本号" width="130">
                  <template #default="scope">
                    <el-link type="primary" :underline="false" @click="openDetail(scope.row)">
                      {{ scope.row.versionNo }}
                    </el-link>
                  </template>
                </el-table-column>
                <el-table-column label="文件名" prop="fileName" min-width="220" show-overflow-tooltip />
                <el-table-column label="备注" min-width="150" show-overflow-tooltip>
                  <template #default="scope">{{ scope.row.remark || '-' }}</template>
                </el-table-column>
                <el-table-column label="文件大小" width="100">
                  <template #default="scope">{{ formatSize(scope.row.fileSize) }}</template>
                </el-table-column>
                <el-table-column label="上传人" width="110">
                  <template #default="scope">{{ scope.row.uploadedBy || '-' }}</template>
                </el-table-column>
                <el-table-column label="上传时间" width="160">
                  <template #default="scope">{{ formatDateTime(scope.row.uploadedAt) }}</template>
                </el-table-column>
                <el-table-column label="操作" width="190" fixed="right">
                  <template #default="scope">
                    <el-button size="small" type="primary" link @click="openDetail(scope.row)">浏览</el-button>
                    <el-button size="small" type="primary" link @click="downloadVersion(scope.row)">下载</el-button>
                    <el-popconfirm
                      title="确定删除该版本？"
                      @confirm="deleteVersion(scope.row)"
                    >
                      <template #reference>
                        <el-button size="small" type="danger" link>删除</el-button>
                      </template>
                    </el-popconfirm>
                  </template>
                </el-table-column>
              </el-table>
              <el-empty v-else description="暂无 PDF 版本" :image-size="50" />
            </div>
          </template>
        </el-table-column>

        <el-table-column label="标准号" prop="standardCode" min-width="150" show-overflow-tooltip />
        <el-table-column label="备注" min-width="220" show-overflow-tooltip>
          <template #default="{ row }">{{ row.remark || '-' }}</template>
        </el-table-column>
        <el-table-column label="版本数" width="80" align="center">
          <template #default="{ row }">{{ row.versions?.length || 0 }}</template>
        </el-table-column>
        <el-table-column label="最新版本" width="140">
          <template #default="{ row }">
            <el-link
              v-if="row.latestVersion"
              type="primary"
              @click="openDetail(row.latestVersion)"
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
        <el-table-column label="操作" width="210" fixed="right">
          <template #default="{ row }">
            <el-button size="small" type="primary" link @click="openUpload(row)">上传版本</el-button>
            <el-popconfirm
              title="确定删除该标准下全部 PDF 版本？"
              @confirm="deleteStandard(row)"
            >
              <template #reference>
                <el-button size="small" type="danger" link>删除</el-button>
              </template>
            </el-popconfirm>
          </template>
        </el-table-column>
      </el-table>
    </div>

    <!-- 上传弹窗 -->
    <el-dialog
      v-model="formVisible"
      title="上传标准 PDF"
      width="560px"
      destroy-on-close
      @closed="onFormClosed"
    >
      <el-form :model="uploadForm" label-width="90px">
        <el-form-item label="标准号" required>
          <el-input v-model="uploadForm.standardCode" placeholder="输入标准号" />
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="uploadForm.remark" placeholder="备注（可选）" />
        </el-form-item>
        <el-form-item label="版本号" required>
          <el-input v-model="uploadForm.versionNo" placeholder="如 2024 / 2015 / Rev.A" />
        </el-form-item>
        <el-form-item label="PDF 文件" required>
          <el-upload
            ref="uploadRef"
            drag
            action="#"
            :auto-upload="false"
            :on-change="handleFileChange"
            :on-remove="handleFileRemove"
            :limit="1"
            accept=".pdf"
            style="width: 100%"
          >
            <el-icon class="el-icon--upload"><UploadFilled /></el-icon>
            <div class="el-upload__text">拖拽 PDF 到这里，或<em>点击选择</em></div>
            <template #tip>
              <div class="el-upload__tip">仅支持 .pdf，最大 200 MB</div>
            </template>
          </el-upload>
          <div v-if="uploadForm.file" class="selected-file">已选择：{{ uploadForm.file.name }}</div>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="formVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="submitForm">上传</el-button>
      </template>
    </el-dialog>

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
  import { computed, inject, nextTick, onMounted, reactive, ref } from 'vue';
  import { Search, Refresh, Upload, UploadFilled } from '@element-plus/icons-vue';
  import { ElMessage } from 'element-plus';
  import { API_BASE } from '@/utils/config.js';
  import { notifyStandardPdfChanged } from '@/utils/standardPdfEvents.js';

  const request = inject('request');

  const loading = ref(false);
  const submitting = ref(false);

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

  // ==================== 上传 ====================
  const formVisible = ref(false);
  const uploadRef = ref(null);
  const uploadForm = reactive({
    standardCode: '',
    remark: '',
    versionNo: '',
    file: null
  });

  function resetUploadForm() {
    uploadForm.standardCode = '';
    uploadForm.remark = '';
    uploadForm.versionNo = '';
    uploadForm.file = null;
    nextTick(() => uploadRef.value?.clearFiles());
  }

  function openUpload(row) {
    resetUploadForm();
    if (row) {
      uploadForm.standardCode = row.standardCode || '';
      uploadForm.remark = row.remark || '';
    }
    formVisible.value = true;
  }

  function onFormClosed() {
    nextTick(() => uploadRef.value?.clearFiles());
  }

  function handleFileChange(file) {
    if (!file?.name || !file.name.toLowerCase().endsWith('.pdf')) {
      ElMessage.error('只允许上传 PDF 文件');
      uploadRef.value?.clearFiles();
      uploadForm.file = null;
      return;
    }
    if (file.size > 200 * 1024 * 1024) {
      ElMessage.error('PDF 文件不能超过 200 MB');
      uploadRef.value?.clearFiles();
      uploadForm.file = null;
      return;
    }
    uploadForm.file = file.raw;
  }

  function handleFileRemove() {
    uploadForm.file = null;
  }

  async function submitForm() {
    const standardCode = (uploadForm.standardCode || '').trim();
    const versionNo = (uploadForm.versionNo || '').trim();
    if (!standardCode) {
      ElMessage.warning('请填写标准号');
      return;
    }
    if (!versionNo) {
      ElMessage.warning('请填写版本号');
      return;
    }
    if (!uploadForm.file) {
      ElMessage.warning('请选择 PDF 文件');
      return;
    }

    const formData = new FormData();
    formData.append('standardCode', standardCode);
    formData.append('remark', (uploadForm.remark || '').trim());
    formData.append('versionNo', versionNo);
    formData.append('file', uploadForm.file);

    submitting.value = true;
    try {
      const res = await request.post('/StandardPdf/upload', formData, { timeout: 120000 });

      if (res.data?.isSuccess) {
        ElMessage.success('PDF 上传成功');
        formVisible.value = false;
        await fetchList();
        notifyStandardPdfChanged();
      } else {
        ElMessage.error(res.data?.error || '上传失败');
      }
    } catch (e) {
      ElMessage.error('上传失败');
    } finally {
      submitting.value = false;
    }
  }

  // ==================== 版本详情 / 浏览 / 下载 ====================
  const detailVisible = ref(false);
  const detailVersion = ref(null);
  const clauseDrawerVisible = ref(false);
  const clauseLoading = ref(false);
  const detailClauses = ref([]);
  const selectedClause = ref(null);
  const selectedClauseCases = ref([]);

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

  async function downloadVersion(version) {
    try {
      const res = await request.get(`/StandardPdf/download/${version.id}`, {
        responseType: 'blob',
        timeout: 120000
      });
      const blob = res.data instanceof Blob
        ? res.data
        : new Blob([res.data], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = version.fileName || `${version.standardCode}_${version.versionNo}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (e) {
      ElMessage.error('下载失败');
    }
  }

  // ==================== 删除 ====================
  async function deleteVersion(version) {
    try {
      const res = await request.delete(`/StandardPdf/remove/${version.id}`);
      if (res.data?.isSuccess) {
        ElMessage.success('版本已删除');
        await fetchList();
        notifyStandardPdfChanged();
      } else {
        ElMessage.error(res.data?.error || '删除失败');
      }
    } catch (e) {
      ElMessage.error('删除失败');
    }
  }

  async function deleteStandard(row) {
    try {
      const res = await request.delete('/StandardPdf/remove-standard', {
        params: { standardCode: row.standardCode }
      });
      if (res.data?.isSuccess) {
        ElMessage.success('标准 PDF 已删除');
        await fetchList();
        notifyStandardPdfChanged();
      } else {
        ElMessage.error(res.data?.error || '删除失败');
      }
    } catch (e) {
      ElMessage.error('删除失败');
    }
  }

  // ==================== 格式化 ====================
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

  onMounted(() => {
    fetchList();
  });
</script>

<style scoped>
  .standard-pdf-management-page {
    padding: 12px;
  }

  .domContent {
    margin: 0 auto;
  }

  .removeTableGaps :deep(table) {
    margin-bottom: 0 !important;
  }

  .version-expand {
    padding: 8px 16px 8px 48px;
  }

  .muted {
    color: #909399;
  }

  .selected-file {
    margin-top: 6px;
    font-size: 12px;
    color: #606266;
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
