<template>
  <div class="allContainer instrument-page">
    <div class="main">
      <el-tabs v-model="pageTab" class="page-tabs" @tab-change="onPageTabChange">

        <!-- ==================== 测试台 ==================== -->
        <el-tab-pane label="测试台" name="bench">
          <div class="bench">

            <!-- ---------- 左栏 ---------- -->
            <div class="left-panel">

              <!-- 设备连接 -->
              <el-card shadow="hover">
                <template #header>
                  <div class="ctitle"><el-icon><Connection /></el-icon>设备连接</div>
                </template>
                <el-form label-position="left" label-width="62px" size="small" @submit.prevent>
                  <el-form-item label="波特率">
                    <div class="pair">
                      <el-select v-model="baudRate" style="width:110px" :disabled="connected || connecting || simMode">
                        <el-option v-for="b in baudRates" :key="b" :value="b" :label="String(b)"/>
                      </el-select>
                      <span class="lbl">仿真</span>
                      <el-switch v-model="simMode" size="small" :disabled="connected || connecting" @change="onSimModeChange"/>
                    </div>
                  </el-form-item>
                  <!-- label-width="0": 无 label 的 form-item 会吃 form 的 label-width 当左缩进 -->
                  <el-form-item label-width="0">
                    <el-button type="primary" size="small" :disabled="connected || simMode" :loading="connecting" @click="connect">
                      <el-icon><Link /></el-icon>连接设备
                    </el-button>
                    <el-button type="danger" size="small" :disabled="!connected" @click="disconnect">
                      <el-icon><SwitchButton /></el-icon>断开
                    </el-button>
                  </el-form-item>
                </el-form>
                <div class="st">
                  <el-tag :type="connTag.type" size="small" effect="plain">{{ connTag.text }}</el-tag>
                  <el-button v-if="connected && !simMode && linkState !== 'online'"
                             link type="primary" size="small" @click="sendOnline">重新联机</el-button>
                </div>
                <div class="st">{{ statusText }}</div>
              </el-card>

              <!-- 样品信息 -->
              <el-card shadow="hover">
                <template #header>
                  <div class="ctitle"><el-icon><Document /></el-icon>样品信息</div>
                </template>
                <el-form label-position="top" size="small" :disabled="testing" @submit.prevent>
                  <div class="form-grid">
                    <el-form-item label="记录名" class="span2">
                      <div class="pair">
                        <el-input v-model="rec1" style="width:48px" disabled/>
                        <el-select v-model="rec2" style="width:84px">
                          <el-option value="405.">405.</el-option>
                          <el-option value="441.">441.</el-option>
                        </el-select>
                        <el-select v-model="rec3" style="width:72px">
                          <el-option :value="(twoDigitYear + 1) + '.'">{{ (twoDigitYear + 1) }}</el-option>
                          <el-option :value="twoDigitYear + '.'">{{ twoDigitYear }}</el-option>
                          <el-option :value="(twoDigitYear - 1) + '.'">{{ twoDigitYear - 1 }}</el-option>
                        </el-select>
                        <el-input v-model="rec4" style="width:72px" placeholder="序号" @blur="rec4Blur"/>
                        <el-input v-model="rec5" style="width:56px" @blur="rec5Blur"/>
                      </div>
                    </el-form-item>
                    <el-form-item label="测试日期">
                      <el-date-picker v-model="testDate" type="date" value-format="YYYY-MM-DD"
                                      style="width:100%" :clearable="false"/>
                    </el-form-item>
                    <el-form-item label="标准号">
                      <el-select v-model="standardNo" style="width:100%">
                        <el-option label="GB/T 21655.2" value="GB/T 21655.2"/>
                        <el-option label="AATCC 195" value="AATCC195"/>
                      </el-select>
                    </el-form-item>
                    <el-form-item label="布料">
                      <el-input v-model="material" maxlength="100"/>
                    </el-form-item>
                    <el-form-item label="测点">
                      <el-input v-model="sampleNo" maxlength="100"/>
                    </el-form-item>
                    <el-form-item label="测样数">
                      <el-input-number v-model="specimenCount" :min="1" :max="99" :step="1" step-strictly
                                       controls-position="right" style="width:100%"/>
                    </el-form-item>
                    <el-form-item label="试样半径 (mm)">
                     <el-input-number v-model="specimenRadius" :min="0" :max="1000" :precision="2" :step="0.5"
                                      controls-position="right" style="width:100%"/>
                    </el-form-item>
                    <el-form-item label="设备型号">
                      <el-input v-model="equipmentModel" maxlength="50"/>
                    </el-form-item>
                    <el-form-item label="温度 (℃)">
                      <el-input-number v-model="temperature" :min="0" :max="100" :precision="2" :step="0.1"
                                       controls-position="right" style="width:100%"/>
                    </el-form-item>
                    <el-form-item label="湿度 (%)">
                      <el-input-number v-model="humidity" :min="0" :max="100" :precision="2" :step="0.1"
                                       controls-position="right" style="width:100%"/>
                    </el-form-item>
                    <el-form-item label="操作员">
                      <el-input v-model="operatorName" maxlength="50"/>
                    </el-form-item>
                  </div>
                </el-form>
              </el-card>

              <!-- 测试 -->
              <el-card shadow="hover">
                <template #header>
                  <div class="ctitle"><el-icon><VideoPlay /></el-icon>测试</div>
                </template>
                <el-button style="width:100%" size="small"
                           :type="testing ? 'danger' : 'primary'"
                           :disabled="!testing && !canStart"
                           @click="toggleTest">
                  {{ testing ? '停止' : '开始测试' }}
                </el-button>
                <div class="st">已完成 {{ specimens.length }} 个试样 · 下一个 #{{ currentNo }}</div>
                <div v-if="!recordNameReady" class="st warn">填写记录名序号后才可开始</div>
                <div v-else-if="linkState !== 'online' && !simMode" class="st warn">仪器未联机（等联机确认）</div>
              </el-card>

              <!-- 校准 -->
              <el-card shadow="hover">
                <template #header>
                  <div class="ctitle"><el-icon><Setting /></el-icon>校准</div>
                </template>
                <el-descriptions :column="1" size="small" border>
                  <el-descriptions-item label="浸水面系数">
                    <span class="val">{{ fmtCoef(liveConfig?.topCoefficient) }}</span>
                  </el-descriptions-item>
                  <el-descriptions-item label="渗水面系数">
                    <span class="val">{{ fmtCoef(liveConfig?.bottomCoefficient) }}</span>
                  </el-descriptions-item>
                </el-descriptions>
                <div class="st">最近保存：{{ liveConfig?.updatedBy || '-' }} {{ dateTimeText(liveConfig?.updatedAt) }}</div>
                <el-form size="small" @submit.prevent>
                  <el-form-item label-width="0" class="gap-t">
                    <el-button type="primary" size="small" style="width:100%" @click="calVisible = true">
                      <el-icon><Tools /></el-icon>校准与修正系数
                    </el-button>
                  </el-form-item>
                </el-form>
              </el-card>

              <!-- 数据 -->
              <el-card shadow="hover">
                <template #header>
                  <div class="ctitle"><el-icon><Files /></el-icon>数据</div>
                </template>
                <div class="btn-grid">
                  <el-button type="primary" size="small" :disabled="!canSave" :loading="saving" @click="saveRecord">
                    <el-icon><DocumentAdd /></el-icon>保存记录
                  </el-button>
                  <el-button size="small" :disabled="!canGenerateReport" :loading="reportGenerating" @click="openSavedReport">
                    <el-icon><Document /></el-icon>生成报告
                  </el-button>
                </div>
                <div v-if="lastSaved" class="st">
                  上次保存：{{ lastSaved.recordName }}
                  <el-button link type="primary" size="small" @click="openSavedRecord">查看</el-button>
                </div>
              </el-card>
            </div>

            <!-- ---------- 右栏 ---------- -->
            <div class="right-panel">

              <!-- 实时状态 -->
              <el-card shadow="hover">
                <template #header>
                  <div class="ctitle"><el-icon><Monitor /></el-icon>实时状态</div>
                </template>
                <div class="rt-cell">
                  <span class="lbl">试样 #{{ currentNo }}</span>
                  <span class="sub">采集 <b>{{ elapsedSec.toFixed(2) }}</b> s</span>
                  <span class="sub">浸水面 <b>{{ liveTopValue }}</b> %</span>
                  <span class="sub">渗水面 <b>{{ liveBottomValue }}</b> %</span>
                  <span class="sub">档位 上 <b>{{ liveTop.radius }}</b> / 下 <b>{{ liveBottom.radius }}</b></span>
                </div>
              </el-card>

              <!-- 实时曲线 -->
              <el-card shadow="hover">
                <template #header>
                  <div class="ctitle">
                    <el-icon><TrendCharts /></el-icon>实时曲线
                    <span class="push-r sensor-switch">
                      <el-switch v-model="showSensors" size="small" active-text="六路传感器" @change="refreshLiveChart"/>
                    </span>
                  </div>
                </template>
                <v-chart ref="liveChartRef" :option="liveOpt" autoresize style="height:320px;"/>
              </el-card>

              <!-- 本次试样结果 -->
              <el-card shadow="hover">
                <template #header>
                  <div class="ctitle">
                    <el-icon><Tickets /></el-icon>本次试样结果
                    <el-button size="small" type="danger" plain
                               :disabled="!resultSel.length || saving"
                               @click="deleteSelectedResults">
                      <el-icon><Delete /></el-icon>删除选中{{ resultSel.length ? ` (${resultSel.length})` : '' }}
                    </el-button>
                  </div>
                </template>
                <el-table :data="resultRows" border stripe size="small" style="width:100%;"
                          row-key="specimenNo" @selection-change="rows => (resultSel = rows)"
                          empty-text="开始测试后逐试样显示">
                  <el-table-column type="selection" width="40" fixed align="center"/>
                  <el-table-column prop="specimenNo" label="试样号" width="72" align="center" fixed/>
                  <el-table-column v-for="m in METRIC_COLUMNS"
                                   :key="m.key"
                                   :min-width="m.side ? 96 : 108"
                                   header-align="center"
                                   align="right">
                    <template #header>
                      <div class="mhead">
                        <span>{{ m.name }}<span v-if="m.unit"> ({{ m.unit }})</span></span>
                        <span v-if="m.side" class="mhead-sub">{{ m.side }}</span>
                      </div>
                    </template>
                    <template #default="{ row }">{{ fmt2(row[m.key]) }}</template>
                  </el-table-column>
                </el-table>
              </el-card>
            </div>
          </div>
        </el-tab-pane>

        <!-- ==================== 历史记录 ==================== -->
        <el-tab-pane label="历史记录" name="history">
          <div class="panel">
            <el-card shadow="never" class="card-stack list-card">
              <template #header>
                <div class="ctitle">
                  <el-icon><Document /></el-icon>
                  <span>MMT 历史记录</span>
                  <span class="total-hint">共 {{ total }} 条</span>
                </div>
              </template>

              <div class="toolbar">
                <el-input v-model="keyword"
                          size="small"
                          clearable
                          style="width:260px"
                          placeholder="记录名 / 布料 / 测点"
                          @keyup.enter="handleSearch"/>
                <el-button size="small" :icon="RefreshLeft" @click="handleReset">重置</el-button>
                <span class="toolbar-hint">关键字只匹配记录名 / 布料 / 测点</span>
              </div>

              <div class="table-wrap">
                <el-table v-loading="listLoading"
                          :data="recordList"
                          row-key="id"
                          border
                          stripe
                          size="small"
                          height="100%"
                          style="width:100%;"
                          empty-text="暂无记录">
                  <el-table-column prop="recordName" label="记录名" min-width="200" show-overflow-tooltip/>
                  <el-table-column label="测试日期" width="110" align="center">
                    <template #default="{ row }">{{ dateText(row.testDate) }}</template>
                  </el-table-column>
                  <el-table-column prop="standardNo" label="标准号" width="120" show-overflow-tooltip>
                    <template #default="{ row }">{{ txt(row.standardNo) }}</template>
                  </el-table-column>
                  <el-table-column prop="material" label="布料" width="130" show-overflow-tooltip>
                    <template #default="{ row }">{{ txt(row.material) }}</template>
                  </el-table-column>
                  <el-table-column prop="sampleNo" label="测点" width="140" show-overflow-tooltip>
                    <template #default="{ row }">{{ txt(row.sampleNo) }}</template>
                  </el-table-column>
                  <el-table-column prop="specimenCount" label="测样数" width="90" align="center">
                    <template #default="{ row }">{{ txt(row.specimenCount) }}</template>
                  </el-table-column>
                  <el-table-column label="来源" width="200">
                    <template #default="{ row }">
                      <el-tag :type="metricsSourceTag(row.metricsSource).type" size="small" effect="plain">
                        {{ metricsSourceTag(row.metricsSource).text }}
                      </el-tag>
                      <el-tag :type="sourceSystemTag(row.sourceSystem).type" size="small" effect="plain" style="margin-left:4px">
                        {{ sourceSystemTag(row.sourceSystem).text }}
                      </el-tag>
                      <span v-if="row.legacySid != null" class="sid-hint">#{{ row.legacySid }}</span>
                    </template>
                  </el-table-column>
                  <el-table-column label="创建时间" width="150" align="center">
                    <template #default="{ row }">{{ dateTimeText(row.createdAt) }}</template>
                  </el-table-column>
                  <el-table-column label="操作" width="130" fixed="right" align="center">
                    <template #default="{ row }">
                      <el-button link type="primary" size="small" @click="openDetail(row)">查看</el-button>
                      <el-button link type="danger" size="small" @click="deleteRecord(row)">删除</el-button>
                    </template>
                  </el-table-column>
                </el-table>
              </div>

              <div class="pager">
                <el-pagination v-model:current-page="currentPage"
                               v-model:page-size="pageSize"
                               :page-sizes="[10, 20, 30, 40]"
                               size="small"
                               background
                               layout="total, sizes, pager, jumper"
                               :total="total"
                               @size-change="handleSizeChange"
                               @current-change="handleCurrentChange"/>
              </div>
            </el-card>
          </div>
        </el-tab-pane>
      </el-tabs>
    </div>

    <!-- ==================== 记录详情 ==================== -->
    <el-dialog v-model="detailVisible"
               title="MMT 记录详情"
               width="1200px"
               top="5vh"
               destroy-on-close
               :close-on-click-modal="false"
               @opened="onDetailOpened"
               @closed="onDetailClosed">
      <div v-loading="detailLoading" class="detail-body">
        <template v-if="detail">
          <el-alert v-if="isLegacyTabulated"
                    type="warning"
                    :closable="false"
                    show-icon
                    title="历史导入记录没有原始曲线"
                    description="该记录在旧库的结果表里没有试样行，只保留了记录头；评级按全 0 指标输出，属正常状态。"/>

          <el-descriptions :column="3" size="small" border class="detail-desc">
            <el-descriptions-item label="记录名" :span="2">
              <span class="break-all">{{ txt(detail.recordName) }}</span>
            </el-descriptions-item>
            <el-descriptions-item label="测试日期">{{ dateText(detail.testDate) }}</el-descriptions-item>

            <el-descriptions-item label="标准号">{{ txt(detail.standardNo) }}</el-descriptions-item>
            <el-descriptions-item label="布料">{{ txt(detail.material) }}</el-descriptions-item>
            <el-descriptions-item label="测点">{{ txt(detail.sampleNo) }}</el-descriptions-item>

            <el-descriptions-item label="测样数">{{ txt(detail.specimenCount) }}</el-descriptions-item>

            <el-descriptions-item label="试样半径(mm)">{{ txt(detail.specimenRadiusMm) }}</el-descriptions-item>
            <el-descriptions-item label="设备型号">{{ txt(detail.equipmentModel) }}</el-descriptions-item>
            <el-descriptions-item label="温度(℃)">{{ fmt1(detail.temperature) }}</el-descriptions-item>

            <el-descriptions-item label="湿度(%)">{{ fmt1(detail.humidity) }}</el-descriptions-item>
            <el-descriptions-item label="操作员">{{ txt(detail.operator) }}</el-descriptions-item>

            <el-descriptions-item label="试样总数">{{ detail.specimens.length }}</el-descriptions-item>
            <el-descriptions-item label="创建人">{{ txt(detail.createdBy) }}</el-descriptions-item>
            <el-descriptions-item label="浸水面系数">{{ fmtCoef(detail.topCoefficient) }}</el-descriptions-item>

            <el-descriptions-item label="渗水面系数">{{ fmtCoef(detail.bottomCoefficient) }}</el-descriptions-item>
            <el-descriptions-item label="指标来源">
              <el-tag :type="metricsSourceTag(detail.metricsSource).type" size="small" effect="plain">
                {{ metricsSourceTag(detail.metricsSource).text }}
              </el-tag>
            </el-descriptions-item>
            <el-descriptions-item label="来源系统">
              <el-tag :type="sourceSystemTag(detail.sourceSystem).type" size="small" effect="plain">
                {{ sourceSystemTag(detail.sourceSystem).text }}
              </el-tag>
            </el-descriptions-item>

            <el-descriptions-item label="历史 SID">{{ txt(detail.legacySid) }}</el-descriptions-item>
            <el-descriptions-item label="创建时间">{{ dateTimeText(detail.createdAt) }}</el-descriptions-item>
          </el-descriptions>

          <!-- ---------- 曲线 ---------- -->
          <el-card shadow="hover" class="section-card">
            <template #header>
              <div class="ctitle">
                <el-icon><TrendCharts /></el-icon>
                <span>液态水分曲线</span>
                <el-select v-model="curveSpecimenNo"
                           size="small"
                           style="width:110px;margin-left:8px"
                           :disabled="!specimenOptions.length || isLegacyTabulated"
                           @change="onCurveSpecimenChange">
                  <el-option v-for="n in specimenOptions" :key="n" :value="n" :label="`试样 #${n}`"/>
                </el-select>
                <span class="coef-hint">
                  浸水面 = (R1+…+R6) × {{ fmtCoef(detail.topCoefficient) }}；
                  渗水面 = … × {{ fmtCoef(detail.bottomCoefficient) }}
                </span>
              </div>
            </template>
            <div v-loading="curveLoading" class="curve-box">
              <v-chart v-if="hasCurve"
                       ref="curveChartRef"
                       :option="curveOpt"
                       autoresize
                       style="height:280px;"/>
              <el-empty v-else-if="!curveLoading" :image-size="60" :description="curveEmptyText"/>
              <div v-else style="height:280px"/>
            </div>
          </el-card>

          <!-- ---------- 试样 / 统计 / 评级 ---------- -->
          <el-card shadow="hover" class="section-card">
            <el-tabs v-model="activeTab" size="small">
              <el-tab-pane name="specimens" :label="`试样指标 (${specimenRows.length})`">
                <el-table v-if="specimenRows.length"
                          :data="specimenRows"
                          border
                          stripe
                          size="small"
                          style="width:100%;">
                  <el-table-column prop="specimenNo" label="试样号" width="88" align="center"/>
                  <el-table-column v-for="m in METRIC_COLUMNS"
                                   :key="m.key"
                                   :min-width="m.side ? 80 : 88"
                                   header-align="center"
                                   align="right">
                    <template #header>
                      <div class="mhead">
                        <span>{{ m.name }}<span v-if="m.unit"> ({{ m.unit }})</span></span>
                        <span v-if="m.side" class="mhead-sub">{{ m.side }}</span>
                      </div>
                    </template>
                    <template #default="{ row }">{{ fmt2(row[m.key]) }}</template>
                  </el-table-column>
                </el-table>
                <el-empty v-else description="该记录没有试样明细" :image-size="70"/>
              </el-tab-pane>

              <el-tab-pane name="statistics" :label="`统计行 (${statisticsRows.length})`" lazy>
                <el-table v-if="statisticsRows.length"
                          :data="statisticsRows"
                          border
                          stripe
                          size="small"
                          style="width:100%;">
                  <el-table-column prop="statLabel" label="统计量" width="96" align="center"/>
                  <el-table-column prop="sampleCount" label="样本数" width="76" align="center"/>
                  <el-table-column v-for="m in METRIC_COLUMNS"
                                   :key="m.key"
                                   :min-width="m.side ? 80 : 88"
                                   header-align="center"
                                   align="right">
                    <template #header>
                      <div class="mhead">
                        <span>{{ m.name }}<span v-if="m.unit"> ({{ m.unit }})</span></span>
                        <span v-if="m.side" class="mhead-sub">{{ m.side }}</span>
                      </div>
                    </template>
                    <template #default="{ row }">{{ fmt2(row[m.key]) }}</template>
                  </el-table-column>
                </el-table>
                <el-empty v-else description="该记录没有试样明细" :image-size="70"/>
              </el-tab-pane>

              <el-tab-pane name="grades" :label="`自动评级 (${gradeRows.length})`" lazy>
                <el-table v-if="gradeRows.length"
                          :data="gradeRows"
                          border
                          stripe
                          size="small"
                          style="width:100%;">
                  <el-table-column label="表面" width="120" align="center">
                    <template #default="{ row }">{{ surfaceLabel(row.surface) }}</template>
                  </el-table-column>
                  <el-table-column label="指标" min-width="260">
                    <template #default="{ row }">{{ indicatorLabel(row.indicator) }}</template>
                  </el-table-column>
                  <el-table-column label="等级 (1–5)" width="150" align="center">
                    <template #default="{ row }">
                      <el-tag :type="gradeTagType(row.grade)" size="small" effect="plain">{{ row.grade }} 级</el-tag>
                    </template>
                  </el-table-column>
                </el-table>
                <el-empty v-else description="无评级数据" :image-size="70"/>
              </el-tab-pane>
            </el-tabs>
          </el-card>
        </template>
      </div>
      <template #footer>
        <el-button type="primary" :disabled="!detail" :loading="reportGenerating" @click="openReport">
          <el-icon><DocumentAdd /></el-icon>生成报告
        </el-button>
        <el-button @click="detailVisible = false">关闭</el-button>
      </template>
    </el-dialog>

    <!-- ==================== 生成报告 ==================== -->
    <el-dialog v-model="reportVisible"
               title="生成 MMT 报告"
               width="520px"
               append-to-body
               destroy-on-close
               :close-on-click-modal="false">
      <div class="lbl" style="margin-bottom:6px">报告号</div>
      <div class="pair report-no">
        <el-input v-model="rep1" style="width:48px" disabled/>
        <el-select v-model="rep2" style="width:84px">
          <el-option value="405.">405.</el-option>
          <el-option value="441.">441.</el-option>
        </el-select>
        <el-select v-model="rep3" style="width:72px">
          <el-option :value="(twoDigitYear + 1) + '.'">{{ (twoDigitYear + 1) }}</el-option>
          <el-option :value="twoDigitYear + '.'">{{ twoDigitYear }}</el-option>
          <el-option :value="(twoDigitYear - 1) + '.'">{{ twoDigitYear - 1 }}</el-option>
        </el-select>
        <el-input v-model="rep4" style="width:72px" placeholder="序号" @blur="data4Blur"/>
        <el-input v-model="rep5" style="width:56px" @blur="rep5Blur"/>
      </div>
      <div class="report-preview">{{ reportNumber }}</div>

      <template #footer>
        <div class="report-footer">
          <span v-if="reportLegacy" class="report-legacy-hint">历史导入记录：指标全为 0</span>
          <span v-else/>
          <div>
            <el-button @click="reportVisible = false">取消</el-button>
            <el-button type="primary"
                       :loading="reportGenerating"
                       :disabled="!reportNoReady"
                       @click="generateMmtReport">
              生成并下载
            </el-button>
          </div>
        </div>
      </template>
    </el-dialog>

    <!-- ==================== 校准对话框 ==================== -->
    <MmtCalibration v-model="calVisible"
                    :connected="connected && !simMode"
                    @send="onCalibrationSend"
                    @saved="onConfigSaved"/>
  </div>
</template>

<script setup>
import { ref, computed, inject, onMounted, onBeforeUnmount, nextTick } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  RefreshLeft, Document, TrendCharts, Connection, Link,
  SwitchButton, Setting, VideoPlay, Files, Monitor, Tickets, Tools, DocumentAdd, Delete
} from '@element-plus/icons-vue'
import MmtCalibration from './MmtCalibration.vue'
import {
  CMD, STATUS, MMT_BAUD_RATE, buildFrame, createFrameParser, statusText as statusLabel
} from '@/utils/mmtSerial'

// 仅为满足 vue/multi-word-component-names；路由名 / 标签页 / keep-alive 仍按文件名走 Mmt
defineOptions({ name: 'MmtPage' })

const api = inject('request')
const funcs = inject('funcs')
const userAuth = inject('userAuthStore')

// ============================================================
// 常量 / 映射
// ============================================================

/** 查看历史曲线时按 600 点抽稀；报告（S8）才用全量 */
const CURVE_MAX_POINTS = 600
const CURVE_X_MAX_SEC = 120
const R_KEYS = ['r1', 'r2', 'r3', 'r4', 'r5', 'r6']

/** 六路传感器诊断线的颜色（默认关，只为排查异常） */
const SENSOR_COLORS = ['#f56c6c', '#e6a23c', '#67c23a', '#909399', '#b88230', '#c45656']

const METRICS_SOURCE_MAP = {
  computed: { text: '曲线计算', type: 'success' },
  legacy_tabulated: { text: '历史表值', type: 'warning' }
}
const SOURCE_SYSTEM_MAP = {
  new: { text: '新系统', type: 'success' },
  legacy: { text: '历史导入', type: 'info' }
}
const SURFACE_LABELS = { top: '浸水面', bottom: '渗水面' }
const INDICATOR_LABELS = {
  wettingTime: '浸湿时间 WT',
  absorptionRate: '吸水速率 AR',
  maxWettedRadius: '最大浸湿半径 MWR',
  spreadingSpeed: '扩散速率 SS',
  oneWayTransport: '单向传递指数 AOPI',
  overallMoistureManagement: '综合传递指数 OMMC'
}

/** 指标列顺序与后端结果表一致（时间 → 速率 → 半径 → 扩散 → 单向 → 综合） */
const METRIC_COLUMNS = [
  { key: 'wtTop', name: '浸湿时间 WT', unit: 's', side: '浸水面' },
  { key: 'wtBottom', name: '浸湿时间 WT', unit: 's', side: '渗水面' },
  { key: 'arTop', name: '吸水速率 AR', unit: '%/s', side: '浸水面' },
  { key: 'arBottom', name: '吸水速率 AR', unit: '%/s', side: '渗水面' },
  { key: 'mwrTop', name: '最大浸湿半径 MWR', unit: 'mm', side: '浸水面' },
  { key: 'mwrBottom', name: '最大浸湿半径 MWR', unit: 'mm', side: '渗水面' },
  { key: 'ssTop', name: '扩散速率 SS', unit: 'mm/s', side: '浸水面' },
  { key: 'ssBottom', name: '扩散速率 SS', unit: 'mm/s', side: '渗水面' },
  { key: 'aopi', name: '单向传递指数 AOPI', unit: '', side: '' },
  { key: 'ommc', name: '综合传递指数 OMMC', unit: '', side: '' }
]
const STAT_DEFS = [
  { key: 'max', label: '最大值' },
  { key: 'min', label: '最小值' },
  { key: 'average', label: '平均值' },
  { key: 'cv', label: 'CV (%)' }
]

// ============================================================
// 页签
// ============================================================

const pageTab = ref('bench')
const liveChartRef = ref(null)

function onPageTabChange(name) {
  // 隐藏时容器宽度为 0，切回来要重量一次
  if (name === 'bench') nextTick(() => liveChartRef.value?.resize?.())
}

// ============================================================
// 设备连接
// ============================================================

const connected = ref(false)
const connecting = ref(false)
const simMode = ref(false)
const portObj = ref(null)
const portCfg = ref(null)
const baudRate = ref(MMT_BAUD_RATE)
const baudRates = [9600, 19200, 38400, 57600, 115200]

/** idle（未连接）/ offline（端口开着、等 0xFE）/ online（仪器已联机） */
const linkState = ref('idle')
const statusText = ref('就绪')

const connTag = computed(() => {
  if (simMode.value) return { type: 'warning', text: '仿真模式（无真机）' }
  if (connecting.value) return { type: 'warning', text: '连接中...' }
  if (!connected.value) return { type: 'info', text: '未连接' }
  if (linkState.value === 'online') return { type: 'success', text: `已联机 ${baudRate.value} 8N1` }
  return { type: 'warning', text: '已连接 · 等待联机' }
})

// ============================================================
// 样品信息
// ============================================================

/** 记录名五段式（与报告号同构，两处各填各的）：87. + 405./441. + 年份 + 4 位序号 + .01 */
const twoDigitYear = new Date().getFullYear() % 100
const rec1 = ref('87.')
const rec2 = ref('405.')
const rec3 = ref(`${twoDigitYear}.`)
const rec4 = ref('')
const rec5 = ref('.01')
/** 序号必填（固定段不算「已填」）；失焦前也按 4 位补齐，别让未补位的号进库 */
const recordName = computed(() => rec1.value + rec2.value + rec3.value + normalizeSerial(rec4.value) + normalizeSuffix(rec5.value))
const recordNameReady = computed(() => normalizeSerial(rec4.value) !== '')
const testDate = ref('')
const standardNo = ref('GB/T 21655.2')
const material = ref('苎麻织物')
const sampleNo = ref('')
const specimenCount = ref(5)
const specimenRadius = ref('100')
const equipmentModel = ref('DR290MC')
const temperature = ref('20.1')
const humidity = ref('65.2')
const operatorName = ref('')

function pad2(n) {
  return String(n).padStart(2, '0')
}

/** 序号规范化：非数字清空，数字去掉前导零后补足 4 位（记录名与报告号共用） */
function normalizeSerial(raw) {
  const v = String(raw ?? '').trim()
  if (!v || !/^\d+$/.test(v)) return ''
  return String(Number(v)).padStart(4, '0')
}

function rec4Blur() {
  rec4.value = normalizeSerial(rec4.value)
}

/** 末段规范化：默认 .01；填 1/01/.1 → .01；非法 → .01 */
function normalizeSuffix(raw) {
  const v = String(raw ?? '').trim().replace(/^\./, '')
  if (!/^\d{1,2}$/.test(v)) return '.01'
  return '.' + v.padStart(2, '0')
}

function rec5Blur() { rec5.value = normalizeSuffix(rec5.value) }

/** 保存后 / 挂载时：只清序号，段位保留 */
function resetRecordName() {
  rec4.value = ''
}

function todayText() {
  const d = new Date()
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`
}

// ============================================================
// 修正系数
// ============================================================

const liveConfig = ref(null)
const calVisible = ref(false)

const topCoef = computed(() => Number(liveConfig.value?.topCoefficient ?? 1))
const bottomCoef = computed(() => Number(liveConfig.value?.bottomCoefficient ?? 1))

async function loadConfig() {
  try {
    const res = await api.get('/Mmt/config')
    const body = res.data
    if (!body?.isSuccess) {
      ElMessage.error(body?.error || '读取修正系数失败')
      return
    }
    liveConfig.value = body.value
  } catch (e) {
    ElMessage.error('网络错误: ' + (e.message || '读取修正系数失败'))
  }
}

function onConfigSaved(config) {
  liveConfig.value = config
  refreshLiveChart()
}

// ============================================================
// 测试状态机
// ============================================================

/** idle | starting（已发开始、等确认）| collecting | stopping */
const phase = ref('idle')
const testing = computed(() => phase.value !== 'idle')
const currentNo = ref(1)
const elapsedSec = ref(0)

/** 当前试样的原始点（与 compute/save 的 DTO 同构：timeSec + r1..r6） */
const runTop = ref([])
const runBottom = ref([])
const liveTop = ref(blankPoint())
const liveBottom = ref(blankPoint())

/** 已收尾的试样：{ specimenNo, top[], bottom[] } */
const specimens = ref([])
/** 后端算出来的逐试样指标：{ specimenNo, metrics } */
const computedSpecimens = ref([])

const saving = ref(false)
const lastSaved = ref(null)

function blankPoint() {
  return { timeSec: 0, r1: 0, r2: 0, r3: 0, r4: 0, r5: 0, r6: 0, radius: 0 }
}

function sumR(p) {
  return (p.r1 || 0) + (p.r2 || 0) + (p.r3 || 0) + (p.r4 || 0) + (p.r5 || 0) + (p.r6 || 0)
}

function round2(v) {
  return Math.round(v * 100) / 100
}

const liveTopValue = computed(() => round2(sumR(liveTop.value) * topCoef.value))
const liveBottomValue = computed(() => round2(sumR(liveBottom.value) * bottomCoef.value))

const resultRows = computed(() => {
  const map = new Map(computedSpecimens.value.map(s => [s.specimenNo, s.metrics]))
  return specimens.value
    .slice()
    .sort((a, b) => a.specimenNo - b.specimenNo)
    .map(s => ({ specimenNo: s.specimenNo, ...(map.get(s.specimenNo) ?? {}) }))
})

const canStart = computed(() =>
  (connected.value || simMode.value) &&
  linkState.value === 'online' &&
  recordNameReady.value &&
  !testing.value
)

const canSave = computed(() =>
  !testing.value && !saving.value && recordNameReady.value && specimens.value.length > 0
)

/** 生成报告：有未保存试样时要求可保存，否则要求有上次保存的记录 */
const canGenerateReport = computed(() =>
  !saving.value && (specimens.value.length > 0 ? canSave.value : !!lastSaved.value?.id)
)

// ============================================================
// Web Serial 基建（二进制，16 字节定长帧）
// ============================================================

const parser = createFrameParser()
let stopFn = null
let activeReader = null
let loopDone = Promise.resolve()
let recoverCount = 0
let startTimer = null
let stopTimer = null
let onlineTimer = null
let simTimer = null

function sleep(ms) {
  return new Promise(r => setTimeout(r, ms))
}

async function _open(port, baud) {
  const cfg = { baudRate: baud, dataBits: 8, parity: 'none', stopBits: 1 }
  await port.open(cfg)
  return cfg
}

async function _close(port) {
  await stopLoop()
  if (!port) return
  try { await port.close() } catch (_) { /* 端口可能已被移除 */ }
}

async function startLoop() {
  await stopLoop()           // 等旧读循环 finally 里 releaseLock() 执行完，否则 getReader() 抛 "already locked" 被吞
  const p = portObj.value
  if (!p) return
  let stopped = false
  stopFn = () => { stopped = true }
  let resolve
  loopDone = new Promise(r => { resolve = r })
  ;(async () => {
    let reader
    try { reader = p.readable.getReader() } catch (_) { resolve?.(); return }
    activeReader = reader
    try {
      while (!stopped) {
        const { value, done } = await reader.read()
        if (done || stopped) break
        if (value && value.length) pushBytes(value)
      }
    } catch (_) {
      if (!stopped) recover()
    } finally {
      try { reader.releaseLock() } catch (_) { /* 已释放 */ }
      if (activeReader === reader) activeReader = null
      resolve?.()
    }
  })()
}

async function stopLoop() {
  if (stopFn) { stopFn(); stopFn = null }
  if (activeReader) {
    const r = activeReader
    try { r.cancel().catch(() => { }) } catch (_) { /* 已取消 */ }
  }
  await loopDone
}

async function recover() {
  const p = portObj.value
  if (!p) return
  if (recoverCount >= 3) {
    connected.value = false
    portObj.value = null
    linkState.value = 'idle'
    ElMessage.error('自动重连失败（最多 3 次）')
    return
  }
  recoverCount++
  await stopLoop()
  try { await _close(p) } catch (_) { /* 端口已失效 */ }
  await sleep(300)
  try {
    await p.open(portCfg.value)
    await startLoop()
  } catch (e) {
    connected.value = false
    portObj.value = null
    linkState.value = 'idle'
    ElMessage.error('自动重连失败: ' + e.message)
  }
}

async function connect() {
  if (!('serial' in navigator)) {
    ElMessage.error('请使用 Chrome/Edge 浏览器')
    return
  }
  connecting.value = true
  try {
    const p = await navigator.serial.requestPort()
    portCfg.value = await _open(p, baudRate.value)
    portObj.value = p
    connected.value = true
    recoverCount = 0
    parser.reset()
    linkState.value = 'offline'
    await startLoop()
    await sendOnline()
    ElMessage.success('已连接 ' + baudRate.value + ' 8N1')
  } catch (e) {
    if (e.name !== 'AbortError') ElMessage.error(e.message || '连接失败')
  } finally {
    connecting.value = false
  }
}

async function sendOnline() {
  if (simMode.value) {
    handleStatus(STATUS.online)
    return
  }
  const ok = await writeFrame(buildFrame(CMD.online))
  if (!ok) return
  linkState.value = 'offline'
  statusText.value = '已发送联机指令，等待仪器确认…'
  clearTimeout(onlineTimer)
  onlineTimer = setTimeout(() => {
    if (connected.value && linkState.value !== 'online') {
      statusText.value = '仪器未应答联机指令'
      ElMessage.warning('3 秒内未收到联机确认（0x80），可点「重新联机」重试')
    }
  }, 3000)
}

async function disconnect() {
  if (testing.value) {
    try {
      await ElMessageBox.confirm('正在测试，断开将丢弃当前试样的数据，确定断开？', '确认', {
        confirmButtonText: '断开',
        cancelButtonText: '取消',
        type: 'warning'
      })
    } catch (_) {
      return
    }
    abandonRun()
  }
  clearTimers()
  stopSimPump()
  if (connected.value && !simMode.value) {
    try {
      await writeFrame(buildFrame(CMD.offline))
      await sleep(80)   // 给仪器一点时间收脱机指令
    } catch (_) { /* 端口已不可写 */ }
  }
  const p = portObj.value
  portObj.value = null
  connected.value = false
  linkState.value = 'idle'
  statusText.value = '已断开'
  await _close(p)
  ElMessage.info('已断开')
}

function clearTimers() {
  clearTimeout(startTimer); startTimer = null
  clearTimeout(stopTimer); stopTimer = null
  clearTimeout(onlineTimer); onlineTimer = null
}

const onPortDisconnect = (e) => {
  if (!portObj.value || e.port !== portObj.value) return
  stopLoop()
  portObj.value = null
  connected.value = false
  linkState.value = 'idle'
  clearTimers()
  stopSimPump()
  if (testing.value) {
    abandonRun()
    ElMessage.warning('设备已移除，本次试样已丢弃')
  } else {
    statusText.value = '设备已移除'
    ElMessage.warning('设备已移除')
  }
}
if (navigator.serial) navigator.serial.addEventListener('disconnect', onPortDisconnect)

// ============================================================
// 帧收发
// ============================================================

async function writeFrame(frame) {
  if (simMode.value) {
    simulateCommand(frame[1])
    return true
  }
  const p = portObj.value
  if (!p || !p.writable) {
    ElMessage.error('串口未连接')
    return false
  }
  try {
    const w = p.writable.getWriter()
    try {
      await w.write(frame)
    } finally {
      w.releaseLock()
    }
    return true
  } catch (e) {
    ElMessage.error('串口写入失败: ' + (e.message || ''))
    return false
  }
}

function pushBytes(bytes) {
  const frames = parser.push(bytes)
  for (const f of frames) handleFrame(f)
}

function handleFrame(f) {
  if (f.kind === 'status') handleStatus(f.code)
  else handleData(f)
}

function handleStatus(code) {
  switch (code) {
    case STATUS.online:
      clearTimeout(onlineTimer)
      linkState.value = 'online'
      statusText.value = '仪器已联机'
      break

    case STATUS.offline:
      linkState.value = 'offline'
      statusText.value = '仪器已脱机'
      break

    case STATUS.startRequest:
      // 设备按钮触发：与原软件一致，软件侧自动回开始
      if (!testing.value && linkState.value === 'online') startTest(true)
      break

    case STATUS.startAck:
      if (phase.value === 'starting') {
        clearTimeout(startTimer)
        phase.value = 'collecting'
        statusText.value = '采集中…'
        startSimPump()
      }
      break

    case STATUS.stopAck:
    case STATUS.end:
      finishSpecimen(code === STATUS.end ? 'auto' : 'manual')
      break

    default:
      statusText.value = statusLabel(code)
  }
}

function handleData(f) {
  if (phase.value === 'starting') {
    // 仪器没回 0x0C 但已经在推数据：照样进入采集
    clearTimeout(startTimer)
    phase.value = 'collecting'
    statusText.value = '采集中…'
  }
  if (phase.value !== 'collecting' && phase.value !== 'stopping') return

  if (f.timeSec > elapsedSec.value) elapsedSec.value = f.timeSec
  if (f.surface === 'top') {
    liveTop.value = f
    runTop.value.push(toDtoPoint(f))
  } else {
    liveBottom.value = f
    runBottom.value.push(toDtoPoint(f))
  }
  scheduleChart()
}

function toDtoPoint(f) {
  return { timeSec: f.timeSec, r1: f.r1, r2: f.r2, r3: f.r3, r4: f.r4, r5: f.r5, r6: f.r6 }
}

function startTest(fromInstrument = false) {
  if (testing.value) return
  if (!canStart.value) {
    if (!recordNameReady.value) ElMessage.warning('请先填写记录名序号')
    else if (linkState.value !== 'online') ElMessage.warning('仪器尚未联机，无法开始')
    return
  }

  runTop.value = []
  runBottom.value = []
  liveTop.value = blankPoint()
  liveBottom.value = blankPoint()
  elapsedSec.value = 0
  refreshLiveChart()

  phase.value = 'starting'
  statusText.value = fromInstrument ? '仪器请求开始，正在启动…' : '正在启动…'
  writeFrame(buildFrame(CMD.start))

  clearTimeout(startTimer)
  startTimer = setTimeout(() => {
    if (phase.value === 'starting') {
      phase.value = 'idle'
      statusText.value = '仪器未确认开始'
      ElMessage.warning('3 秒内未收到仪器开始确认，请检查联机状态')
    }
  }, 3000)
}

async function stopTest() {
  if (phase.value === 'starting' || phase.value === 'collecting') {
    phase.value = 'stopping'
    statusText.value = '等待仪器确认停止…'
    await writeFrame(buildFrame(CMD.stop))
    clearTimeout(stopTimer)
    stopTimer = setTimeout(() => {
      if (phase.value === 'stopping') {
        ElMessage.warning('10 秒未收到停止确认，已按当前数据收尾')
        finishSpecimen('timeout')
      }
    }, 10000)
  } else if (phase.value === 'stopping') {
    await writeFrame(buildFrame(CMD.stop))
  }
}

function toggleTest() {
  if (testing.value) stopTest()
  else startTest()
}

/** 收尾当前试样；0x21 / 0x99 / 停止超时三条路都会进来，必须幂等 */
function finishSpecimen(reason) {
  clearTimeout(stopTimer)
  if (!testing.value) return

  stopSimPump()
  const top = runTop.value
  const bottom = runBottom.value

  // 原软件：样本 ≥ 10 才落一条
  if (top.length + bottom.length < 10) {
    phase.value = 'idle'
    statusText.value = '采样点不足，本次试样已丢弃'
    ElMessage.warning('采样点不足 10 个，本次试样未生成')
    return
  }

  specimens.value.push({ specimenNo: currentNo.value, top, bottom })
  currentNo.value += 1
  phase.value = 'idle'
  statusText.value = reason === 'auto' ? '测试结束（仪器满 120 s）' : '已停止'
  computeAll()
}

function abandonRun() {
  clearTimeout(startTimer)
  clearTimeout(stopTimer)
  stopSimPump()
  phase.value = 'idle'
  runTop.value = []
  runBottom.value = []
  elapsedSec.value = 0
  refreshLiveChart()
}

/** 本次试样结果表的勾选行：resultRows 的投影对象, 按 specimenNo 回指 specimens/computedSpecimens */
const resultSel = ref([])

/** 批量删除已收尾的试样结果；试样号保留原值不重排（允许空号），currentNo 不回收 */
async function deleteSelectedResults() {
  if (!resultSel.value.length || saving.value) return
  const nos = new Set(resultSel.value.map(r => r.specimenNo))
  try {
    await ElMessageBox.confirm(
      `删除选中的 ${nos.size} 个试样结果？删除后不可恢复（保存记录前）。`,
      '删除试样结果',
      { type: 'warning', confirmButtonText: '删除', cancelButtonText: '取消' }
    )
  } catch {
    return
  }
  specimens.value = specimens.value.filter(s => !nos.has(s.specimenNo))
  computedSpecimens.value = computedSpecimens.value.filter(s => !nos.has(s.specimenNo))
  resultSel.value = []
  statusText.value = `已删除 ${nos.size} 个试样结果`
}

// ============================================================
// 仿真（无真机时验证全流程）
// ============================================================

const SIM_SENSOR_DELAY = [0.5, 2, 5, 9, 14, 20]

function simulateCommand(cmd) {
  if (cmd === CMD.start) setTimeout(() => handleStatus(STATUS.startAck), 200)
  else if (cmd === CMD.stop) setTimeout(() => handleStatus(STATUS.stopAck), 300)
  else if (cmd === CMD.online) setTimeout(() => handleStatus(STATUS.online), 100)
  else if (cmd === CMD.offline) setTimeout(() => handleStatus(STATUS.offline), 100)
}

function simPoint(t, offset) {
  const values = SIM_SENSOR_DELAY.map(d => {
    const v = t > d + offset ? (t - d - offset) * 0.15 : 0
    return Math.round(Math.min(3, v) * 10) / 10
  })
  return {
    timeSec: Math.round(t * 100) / 100,
    r1: values[0], r2: values[1], r3: values[2], r4: values[3], r5: values[4], r6: values[5]
  }
}

function startSimPump() {
  if (!simMode.value) return
  stopSimPump()
  let t = 0
  simTimer = setInterval(() => {
    t = Math.round((t + 0.1) * 100) / 100
    handleData({ kind: 'data', surface: 'top', ...simPoint(t, 0) })
    handleData({ kind: 'data', surface: 'bottom', ...simPoint(t, 0.3) })
    if (t >= 120) {
      stopSimPump()
      handleStatus(STATUS.end)
    }
  }, 100)
}

function stopSimPump() {
  if (simTimer) {
    clearInterval(simTimer)
    simTimer = null
  }
}

function onSimModeChange(on) {
  if (on) {
    linkState.value = 'online'
    statusText.value = '仿真模式已就绪（不写串口）'
    ElMessage.warning('仿真模式：数据是合成的，保存的记录为测试数据')
  } else {
    stopSimPump()
    abandonRun()
    linkState.value = 'idle'
    statusText.value = '就绪'
  }
}

// ============================================================
// 实时曲线
// ============================================================

const showSensors = ref(false)
const liveOpt = ref(buildCurveOpt([]))
let lastChartMs = 0

function scheduleChart() {
  const now = Date.now()
  if (now - lastChartMs < 100) return
  lastChartMs = now
  refreshLiveChart()
}

function refreshLiveChart() {
  liveOpt.value = buildCurveOpt(buildLiveSeries())
}

function buildLiveSeries() {
  const out = [
    {
      name: '浸水面 (Top)',
      color: '#000000',
      data: runTop.value.map(p => [p.timeSec, round2(sumR(p) * topCoef.value)])
    },
    {
      name: '渗水面 (Bottom)',
      color: '#409eff',
      data: runBottom.value.map(p => [p.timeSec, round2(sumR(p) * bottomCoef.value)])
    }
  ]

  if (!showSensors.value) return out

  // 诊断用：R1..R6 各一条 1px 细线；下表面用虚线区分
  R_KEYS.forEach((key, i) => {
    out.push({
      name: `上 ${key.toUpperCase()}`,
      color: SENSOR_COLORS[i],
      thin: true,
      data: runTop.value.map(p => [p.timeSec, p[key]])
    })
    out.push({
      name: `下 ${key.toUpperCase()}`,
      color: SENSOR_COLORS[i],
      thin: true,
      dashed: true,
      data: runBottom.value.map(p => [p.timeSec, p[key]])
    })
  })
  return out
}

// ============================================================
// 计算 / 保存
// ============================================================

async function computeAll() {
  if (!specimens.value.length) return
  try {
    const res = await api.post('/Mmt/compute', {
      topCoefficient: liveConfig.value?.topCoefficient ?? null,
      bottomCoefficient: liveConfig.value?.bottomCoefficient ?? null,
      specimens: specimens.value.map(s => ({
        specimenNo: s.specimenNo,
        top: s.top,
        bottom: s.bottom
      }))
    })
    const body = res.data
    if (!body?.isSuccess) {
      ElMessage.error(body?.error || '指标计算失败')
      return
    }
    computedSpecimens.value = body.value?.specimens ?? []
  } catch (e) {
    ElMessage.error('网络错误: ' + (e.message || '指标计算失败'))
  }
}

/** 保存本次记录；成功返回记录 id（供「生成报告」先存后出） */
async function saveRecord() {
  if (!canSave.value) return null
  saving.value = true
  try {
    const res = await api.post('/Mmt/records', {
      recordName: recordName.value.trim(),
      testDate: testDate.value || null,
      standardNo: standardNo.value || null,
      material: material.value || null,
      sampleNo: sampleNo.value || null,
      specimenCount: specimenCount.value,
      specimenRadiusMm: specimenRadius.value ?? null,
      equipmentModel: equipmentModel.value || null,
      temperature: temperature.value ?? null,
      humidity: humidity.value ?? null,
      operator: operatorName.value || null,
      topCoefficient: liveConfig.value?.topCoefficient ?? null,
      bottomCoefficient: liveConfig.value?.bottomCoefficient ?? null,
      createdBy: userAuth?.user || null,
      specimens: specimens.value.map(s => ({
        specimenNo: s.specimenNo,
        top: s.top,
        bottom: s.bottom
      }))
    })
    const body = res.data
    if (!body?.isSuccess) {
      ElMessage.error(body?.error || '保存失败')
      return null
    }

    const saved = body.value
    ElMessage.success(`记录「${saved?.recordName || recordName.value}」已保存，共 ${specimens.value.length} 个试样`)

    // 保存后回到可测状态：清空本次、保留样品信息、重新生成记录名
    lastSaved.value = { id: saved?.id, recordName: saved?.recordName || recordName.value }
    specimens.value = []
    computedSpecimens.value = []
    resultSel.value = []
    currentNo.value = 1
    abandonRun()
    resetRecordName()
    loadRecords()
    return saved?.id ?? null
  } catch (e) {
    ElMessage.error('网络错误: ' + (e.message || '保存失败'))
    return null
  } finally {
    saving.value = false
  }
}

function openSavedRecord() {
  if (!lastSaved.value?.id) return
  pageTab.value = 'history'
  openDetail({ id: lastSaved.value.id })
}

function onCalibrationSend(bytes) {
  if (!connected.value) {
    ElMessage.warning('未连接仪器，指令未下发')
    return
  }
  writeFrame(new Uint8Array(bytes))
}

// ============================================================
// 列表
// ============================================================

const keywordText = ref('')
const currentPage = ref(1)
const pageSize = ref(20)
const total = ref(0)
const recordList = ref([])
const listLoading = ref(false)
let listSeq = 0

/** 关键字：computed 双向绑定，每次输入立即查询（仍走服务端分页；旧响应靠 listSeq 丢弃） */
const keyword = computed({
  get: () => keywordText.value,
  set: value => {
    keywordText.value = value
    handleSearch()
  }
})

async function loadRecords() {
  const seq = ++listSeq
  listLoading.value = true
  try {
    const res = await api.get('/Mmt/records', {
      params: {
        keyword: keyword.value.trim() || undefined,
        pageNum: currentPage.value,
        pageSize: pageSize.value
      }
    })
    if (seq !== listSeq) return
    const body = res.data
    if (!body?.isSuccess) {
      recordList.value = []
      total.value = 0
      ElMessage.error(body?.error || '加载 MMT 记录失败')
      return
    }
    recordList.value = body.value?.items ?? []
    total.value = body.value?.totalCount ?? 0
  } catch (e) {
    if (seq !== listSeq) return
    recordList.value = []
    total.value = 0
    ElMessage.error('网络错误: ' + (e.message || '加载失败'))
  } finally {
    if (seq === listSeq) listLoading.value = false
  }
}

function handleSearch() {
  currentPage.value = 1
  loadRecords()
}

function handleReset() {
  keywordText.value = ''
  handleSearch()
}

function handleSizeChange() {
  currentPage.value = 1
  loadRecords()
}

function handleCurrentChange() {
  loadRecords()
}

/** 硬删除：试样与原始曲线一并删掉，不可恢复（后端 DELETE 是硬删除）。 */
async function deleteRecord(row) {
  try {
    await ElMessageBox.confirm(
      `删除记录「${row.recordName}」？该记录的试样与原始曲线会一并删除，不可恢复。`,
      '删除 MMT 记录',
      { type: 'warning', confirmButtonText: '删除', cancelButtonText: '取消' }
    )
  } catch {
    return
  }

  try {
    const res = await api.delete(`/Mmt/records/${row.id}`)
    const body = res.data
    if (!body?.isSuccess) {
      ElMessage.error(body?.error || '删除失败')
      return
    }
    ElMessage.success('已删除')
    // 删的是本页最后一条 → 退回上一页，避免停在空页
    if (recordList.value.length === 1 && currentPage.value > 1)
      currentPage.value -= 1
    loadRecords()
  } catch (e) {
    ElMessage.error('网络错误: ' + (e.message || '删除失败'))
  }
}

// ============================================================
// 详情
// ============================================================

const detailVisible = ref(false)
const detailLoading = ref(false)
const detail = ref(null)
const activeTab = ref('specimens')
let detailSeq = 0

const isLegacyTabulated = computed(() => detail.value?.metricsSource === 'legacy_tabulated')
const specimenOptions = computed(() => detail.value?.specimens?.map(s => s.specimenNo) ?? [])

async function openDetail(row) {
  const seq = ++detailSeq
  curveSeq++
  detailVisible.value = true
  detailLoading.value = true
  detail.value = null
  activeTab.value = 'specimens'
  curveData.value = []
  curveOpt.value = buildCurveOpt([])
  curveSpecimenNo.value = 1

  try {
    const res = await api.get(`/Mmt/records/${row.id}`)
    if (seq !== detailSeq) return
    const body = res.data
    if (!body?.isSuccess) {
      detailVisible.value = false
      ElMessage.error(body?.error || '加载记录详情失败')
      return
    }
    detail.value = body.value
    const firstNo = body.value?.specimens?.[0]?.specimenNo
    if (firstNo != null) {
      curveSpecimenNo.value = firstNo
      if (body.value.metricsSource !== 'legacy_tabulated') loadCurve(firstNo)
    }
  } catch (e) {
    if (seq !== detailSeq) return
    detailVisible.value = false
    ElMessage.error('网络错误: ' + (e.message || '加载详情失败'))
  } finally {
    if (seq === detailSeq) detailLoading.value = false
  }
}

function onDetailOpened() {
  curveChartRef.value?.resize?.()
}

function onDetailClosed() {
  // 关闭动画期间可能已经又打开了另一条记录，别把新状态清掉
  if (detailVisible.value) return
  detailSeq++
  curveSeq++
  detail.value = null
  detailLoading.value = false
  curveLoading.value = false
  curveData.value = []
  curveOpt.value = buildCurveOpt([])
  curveSpecimenNo.value = 1
  activeTab.value = 'specimens'
}

// ============================================================
// 生成报告
// ============================================================

const reportVisible = ref(false)
const reportGenerating = ref(false)
/** 报告对象：历史详情或测试台刚保存的记录（仅在需要弹报告号对话框时用） */
const reportRecordId = ref(null)
const reportLegacy = ref(false)

/** 记录名本身已是五段式单号 → 直接用，不再弹报告号对话框 */
// 末段可编辑（默认 .01），但必须是两位数字
const REPORT_NO_PATTERN = /^87\.(405|441)\.\d{2}\.\d+\.\d{2}$/

// 报告号五段式：87. | 405./441. | 两位年份. | 4 位序号 | .01（twoDigitYear 与记录名共用）
const rep1 = ref('87.')
const rep2 = ref('405.')
const rep3 = ref(`${twoDigitYear}.`)
const rep4 = ref('')
const rep5 = ref('.01')
const reportNumber = computed(() => rep1.value + rep2.value + rep3.value + normalizeSerial(rep4.value) + normalizeSuffix(rep5.value))
const reportNoReady = computed(() => normalizeSerial(rep4.value) !== '')

function data4Blur() {
  rep4.value = normalizeSerial(rep4.value)
}

function openReportFor(recordId, legacy) {
  if (!recordId) return
  reportRecordId.value = recordId
  reportLegacy.value = legacy
  rep4.value = ''
  reportVisible.value = true
}

/** 历史详情：记录名已是单号 → 直接生成；老导入记录名不是单号 → 弹对话框填报告号 */
async function openReport() {
  const id = detail.value?.id
  if (!id) return
  const name = detail.value?.recordName ?? ''
  if (REPORT_NO_PATTERN.test(name)) { await generateReport(id, name, isLegacyTabulated.value); return }
  openReportFor(id, isLegacyTabulated.value)
}

/** 测试台：本次还有未保存的试样 → 先保存成记录，再对这条记录出报告 */
async function openSavedReport() {
  let id = lastSaved.value?.id
  if (specimens.value.length) {
    if (testing.value) { ElMessage.warning('请先停止测试'); return }
    if (!recordNameReady.value) { ElMessage.warning('请先填写记录名序号'); return }
    id = await saveRecord()
    if (!id) return
  }
  const name = lastSaved.value?.id === id ? (lastSaved.value?.recordName ?? '') : ''
  if (REPORT_NO_PATTERN.test(name)) { await generateReport(id, name, false); return }
  openReportFor(id, false)
}

function generateMmtReport() {
  if (!reportNoReady.value) { ElMessage.warning('请先填写报告号序号'); return }
  generateReport(reportRecordId.value, reportNumber.value, reportLegacy.value)
}

async function generateReport(recordId, reportNo, legacy) {
  if (!recordId || !reportNo) return
  reportLegacy.value = legacy
  reportGenerating.value = true
  try {
    const res = await api.post('/Mmt/report', {
      recordId,
      reportNumber: reportNo.trim()
    })
    if (!res.data?.isSuccess) { ElMessage.error(res.data?.error || '生成失败'); return }
    const { downloadUrl, fileName } = res.data.value
    ElMessage.success('报告生成成功, 开始下载')
    reportVisible.value = false
    downloadBlob(downloadUrl, fileName)
  } catch (e) {
    ElMessage.error('网络错误: ' + (e.message || '生成失败'))
  } finally {
    reportGenerating.value = false
  }
}

function downloadBlob(downloadUrl, fileName) {
  const backendOrigin = new URL(api.defaults.baseURL).origin
  api.get(backendOrigin + downloadUrl, { responseType: 'blob' }).then(resp => {
    const url = URL.createObjectURL(new Blob([resp.data], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }))
    const a = document.createElement('a'); a.href = url; a.download = fileName
    a.style.display = 'none'; document.body.appendChild(a); a.click()
    document.body.removeChild(a); URL.revokeObjectURL(url)
  }).catch(e => ElMessage.error('下载失败: ' + e.message))
}

// ============================================================
// 三张表的数据展开
// ============================================================

const specimenRows = computed(() =>
  (detail.value?.specimens ?? []).map(s => ({
    specimenNo: s.specimenNo,
    ...(s.metrics ?? {})
  }))
)

const statisticsRows = computed(() => {
  const rows = []
  for (const block of detail.value?.statistics ?? []) {
    STAT_DEFS.forEach(def => {
      rows.push({
        statLabel: def.label,
        sampleCount: block.sampleCount,
        ...(block[def.key] ?? {})
      })
    })
  }
  return rows
})

const gradeRows = computed(() => detail.value?.grades ?? [])

// ============================================================
// 曲线
// ============================================================

const curveLoading = ref(false)
const curveSpecimenNo = ref(1)
const curveData = ref([])
const curveOpt = ref(buildCurveOpt([]))
const curveChartRef = ref(null)
let curveSeq = 0

const hasCurve = computed(() => curveData.value.some(c => (c.timeSec?.length ?? 0) > 0))
const curveEmptyText = computed(() =>
  isLegacyTabulated.value ? '历史导入记录没有原始曲线' : '该试样没有曲线数据'
)

async function loadCurve(no) {
  const d = detail.value
  if (!d || no == null) return
  const seq = ++curveSeq
  curveLoading.value = true
  curveData.value = []
  curveOpt.value = buildCurveOpt([])

  try {
    const res = await api.get(`/Mmt/records/${d.id}/curve`, {
      params: { specimenNo: no, maxPoints: CURVE_MAX_POINTS }
    })
    if (seq !== curveSeq) return
    const body = res.data
    if (!body?.isSuccess) {
      ElMessage.error(body?.error || '加载曲线失败')
      return
    }
    curveData.value = body.value ?? []
    curveOpt.value = buildCurveOpt(buildCurveSeries(curveData.value))
  } catch (e) {
    if (seq === curveSeq) ElMessage.error('网络错误: ' + (e.message || '加载曲线失败'))
  } finally {
    if (seq === curveSeq) curveLoading.value = false
  }
}

function onCurveSpecimenChange() {
  if (!detail.value || isLegacyTabulated.value) return
  loadCurve(curveSpecimenNo.value)
}

/**
 * 原软件画的是两条汇总曲线：(R1+…+R6) × 修正系数。
 * 上表面黑、下表面蓝；上下表面各自抽稀后时间点可能不同，所以用 [t, y] 点对 + value 型 x 轴。
 */
function buildCurveSeries(columns) {
  const d = detail.value
  const out = []
  const top = columns.find(c => c.surface === 'top')
  const bottom = columns.find(c => c.surface === 'bottom')
  if (top) {
    out.push({ name: '浸水面 (Top)', color: '#000000', data: toPoints(top, d?.topCoefficient) })
  }
  if (bottom) {
    out.push({ name: '渗水面 (Bottom)', color: '#409eff', data: toPoints(bottom, d?.bottomCoefficient) })
  }
  return out
}

function toPoints(col, coefficient) {
  const k = Number(coefficient ?? 1)
  const times = col.timeSec ?? []
  return times.map((t, i) => {
    let sum = 0
    for (const key of R_KEYS) sum += Number(col[key]?.[i]) || 0
    return [Number(t), Math.round(sum * k * 100) / 100]
  })
}

function buildCurveOpt(series) {
  const legendData = series.filter(s => !s.thin).map(s => s.name)
  return {
    tooltip: { trigger: 'axis' },
    legend: { top: 0, data: legendData },
    grid: { left: 58, right: 20, top: 36, bottom: 30 },
    xAxis: {
      type: 'value',
      name: '时间 (s)',
      min: 0,
      max: CURVE_X_MAX_SEC,
      nameTextStyle: { fontSize: 11 },
      axisLabel: { fontSize: 11 }
    },
    yAxis: {
      type: 'value',
      name: '含水量 (%)',
      min: 0,
      nameTextStyle: { fontSize: 11 },
      axisLabel: { fontSize: 11 }
    },
    series: series.map(s => ({
      name: s.name,
      type: 'line',
      showSymbol: false,
      smooth: !s.thin,
      lineStyle: { width: s.thin ? 1 : 2, type: s.dashed ? 'dashed' : 'solid' },
      color: s.color,
      emphasis: { focus: 'series' },
      data: s.data
    }))
  }
}

// ============================================================
// 展示辅助
// ============================================================

function txt(v) {
  return v == null || v === '' ? '-' : String(v)
}

function fmt2(v) {
  const n = Number(v)
  return v == null || v === '' || !Number.isFinite(n) ? '-' : n.toFixed(2)
}

function fmt1(v) {
  const n = Number(v)
  return v == null || v === '' || !Number.isFinite(n) ? '-' : n.toFixed(1)
}

function fmtCoef(v) {
  const n = Number(v)
  return v == null || !Number.isFinite(n) ? '-' : n.toFixed(2)
}

function toDate(v) {
  if (!v) return null
  const d = new Date(v)
  return Number.isNaN(d.getTime()) ? null : d
}

function dateText(v) {
  const d = toDate(v)
  return d ? funcs.formatDate(d) : '-'
}

function dateTimeText(v) {
  const d = toDate(v)
  return d ? funcs.formatTime(d) : '-'
}

function metricsSourceTag(v) {
  return METRICS_SOURCE_MAP[v] ?? { text: txt(v), type: 'info' }
}

function sourceSystemTag(v) {
  return SOURCE_SYSTEM_MAP[v] ?? { text: txt(v), type: 'info' }
}

function surfaceLabel(v) {
  return SURFACE_LABELS[v] ?? txt(v)
}

function indicatorLabel(v) {
  return INDICATOR_LABELS[v] ?? txt(v)
}

function gradeTagType(g) {
  return ({ 5: 'success', 4: 'primary', 3: 'warning', 2: 'danger', 1: 'danger' })[g] ?? 'info'
}

// ============================================================
// 生命周期
// ============================================================

onMounted(() => {
  testDate.value = todayText()
  operatorName.value = userAuth?.user || ''
  resetRecordName()
  loadRecords()
  loadConfig()
})

onBeforeUnmount(() => {
  if (navigator.serial) navigator.serial.removeEventListener('disconnect', onPortDisconnect)
  clearTimers()
  stopSimPump()
  const p = portObj.value
  portObj.value = null
  // 先停读循环再关端口，否则 readable 仍被锁、close 会失败
  stopLoop().then(() => { if (p) p.close().catch(() => { }) })
})
</script>

<style scoped>
* { box-sizing: border-box; }

/* 容器/骨架(.allContainer / .main)、卡片内边距、el-form-item 间距、table 下边距
   一律见 src/assets/css/instrument-panel.css。 */
.allContainer { overflow: hidden; }

.page-tabs { flex: 1; min-width: 0; display: flex; flex-direction: column; }
.page-tabs :deep(.el-tabs__header) { margin-bottom: 8px; flex-shrink: 0; }
.page-tabs :deep(.el-tabs__content) { flex: 1; min-height: 0; }
.page-tabs :deep(.el-tab-pane) { height: 100%; }

.bench { display: flex; height: 100%; gap: 12px; min-width: 0; }
.left-panel { width: 24%; min-width: 268px; max-width: 340px; display: flex; flex-direction: column; gap: 10px; overflow-y: auto; flex-shrink: 0; }
.right-panel { flex: 1; display: flex; flex-direction: column; gap: 12px; min-width: 0; overflow: auto; }
/* 卡片 flex-shrink 默认 1，内容超高会被压扁并在卡内冒出滚动条；让卡片保持内容高度 */
.left-panel > .el-card, .right-panel > .el-card { flex-shrink: 0; }

.panel {
  height: 100%;
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.list-card {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

.list-card :deep(.el-card__body) {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

.ctitle {
  font-size: 13px;
  font-weight: 600;
  color: #2b3a4a;
  display: flex;
  align-items: center;
  gap: 6px;
}

.ctitle .el-icon { color: #409eff; }
/* 卡片头里的按钮图标跟按钮文字同色（别被上面那条染成蓝色） */
.ctitle .el-button .el-icon { color: inherit; }

.push-r { margin-left: auto; }

.total-hint {
  font-weight: 400;
  color: #909399;
  font-size: 12px;
}

.toolbar {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  margin-bottom: 8px;
}

.toolbar-hint {
  color: #909399;
  font-size: 12px;
}

.table-wrap {
  flex: 1;
  min-height: 0;
}

.pager {
  margin-top: 8px;
  display: flex;
  justify-content: flex-end;
}

.sid-hint {
  margin-left: 4px;
  color: #909399;
  font-size: 12px;
}

.lbl { font-size: 12px; color: #666; font-weight: 500; white-space: nowrap; }
.pair { display: flex; align-items: center; gap: 4px; width: 100%; min-width: 0; }
.val { font-size: 12px; color: #2b3a4a; font-family: Consolas, monospace; }
.st { font-size: 11px; color: #666; display: flex; align-items: center; gap: 4px; margin-top: 6px; word-break: break-all; line-height: 1.4; }
.st.warn { color: #e6a23c; }
.btn-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
.btn-grid .el-button { margin: 0; }
.gap-t { margin-top: 8px; }
.form-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 0 12px; }
.form-grid .span2 { grid-column: 1 / -1; }
.form-grid .el-form-item { margin-bottom: 8px; }

.rt-cell {
  background: #f7f8fa;
  border-radius: 8px;
  padding: 8px 10px;
  display: flex;
  flex-wrap: wrap;
  gap: 4px 18px;
  align-items: center;
}
.rt-cell .lbl { font-size: 12px; color: #409eff; font-weight: 700; margin-right: 4px; }
.rt-cell .sub { font-size: 11px; color: #666; }
.rt-cell .sub b { color: #2b3a4a; font-family: Consolas, monospace; }
.sensor-switch { font-size: 12px; font-weight: 400; }

.detail-body { min-height: 200px; }
.detail-desc { margin-bottom: 12px; }
.break-all { word-break: break-all; }
.section-card { margin-bottom: 12px; }
.section-card:last-child { margin-bottom: 0; }
.coef-hint { margin-left: auto; font-weight: 400; color: #909399; font-size: 12px; }
.curve-box { min-height: 280px; }
.mhead { display: flex; flex-direction: column; line-height: 1.25; }
.mhead-sub { color: #909399; font-weight: 400; font-size: 11px; }

.report-no { gap: 4px; }
.report-preview { margin-top: 8px; font-family: Consolas, monospace; font-size: 13px; color: #2b3a4a; }
.report-footer { display: flex; align-items: center; justify-content: space-between; }
.report-legacy-hint { color: #909399; font-size: 12px; }
</style>
