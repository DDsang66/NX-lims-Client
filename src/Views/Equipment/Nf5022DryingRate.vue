<template>
  <div class="allContainer instrument-page">
    <div class="main">

      <!-- ==================== 左侧面板 ==================== -->
      <div class="left-panel">

        <!-- 设备连接 -->
        <el-card shadow="hover">
          <template #header>
            <div class="ctitle"><el-icon><Connection /></el-icon>设备连接</div>
          </template>
          <el-form label-position="left" label-width="62px" size="small" @submit.prevent>
            <el-form-item label="波特率">
              <div class="pair">
                <el-select v-model="baudRate" style="width:110px" :disabled="connected || connecting">
                  <el-option v-for="b in rates" :key="b" :value="b" :label="String(b)"/>
                </el-select>
                <span class="lbl">仿真</span>
                <el-switch v-model="simMode" size="small" @change="onSimModeChange" :disabled="connected || connecting"/>
              </div>
            </el-form-item>
            <!-- label-width="0": 无 label 的 form-item 默认吃 form 的 label-width 当 margin-left
                 (element-plus form-item 的 contentStyle), 不显式归零这排按钮会右移 62px 并换行 -->
            <el-form-item label-width="0">
              <el-button type="primary" size="small" :disabled="connected || simMode" :loading="connecting" @click="connect">
                <el-icon><Link /></el-icon>连接设备
              </el-button>
              <el-button type="danger" size="small" :disabled="!connected" @click="disconnect">
                <el-icon><SwitchButton /></el-icon>断开
              </el-button>
            </el-form-item>
          </el-form>
          <div class="st"><el-tag :type="connTag.type" size="small" effect="plain">{{ connTag.text }}</el-tag></div>
          <div v-if="!simMode && connected" class="st">
            <el-tag v-if="handshakeOk" :type="spaceTimeSynced ? 'success' : 'warning'" size="small" effect="plain">
              {{ spaceTimeSynced
                ? '设备握手成功, 采样间隔 ' + spaceTime + 'min'
                : '采样间隔不一致: 本次设定 ' + spaceTime + 'min / 设备 ' + deviceSpaceTime + 'min, 请点「下发」' }}
            </el-tag>
            <template v-else>
              <el-tag type="warning" size="small" effect="plain">串口已开, 未收到设备握手回帧 (已收 {{ rxBytes }}B/{{ rxFrames }}帧)</el-tag>
              <el-button size="small" link type="primary" @click="doHandshake">重发握手</el-button>
            </template>
          </div>
          <div v-if="!simMode && connected && lastRxHex" class="st raw">RX: {{ lastRxHex }}</div>
        </el-card>

        <!-- 样品区 -->
        <el-card shadow="hover">
          <template #header>
            <div class="ctitle"><el-icon><Document /></el-icon>样品信息</div>
          </template>
          <!-- label 在上: 报告号是五段式, 左侧留出标签位就放不下了 -->
          <el-form label-position="top" size="small" @submit.prevent>
            <el-form-item label="报告号">
              <span class="repno">
                <el-input v-model="rep1" style="width:38px" disabled/>
                <el-select v-model="rep2" style="width:58px" :disabled="testing"><el-option value="405.">405.</el-option><el-option value="441.">441.</el-option></el-select>
                <el-select v-model="rep3" style="width:52px" :disabled="testing"><el-option :value="(twoDigitYear + 1) + '.'">{{ twoDigitYear + 1 }}</el-option><el-option :value="twoDigitYear + '.'">{{ twoDigitYear }}</el-option><el-option :value="(twoDigitYear - 1) + '.'">{{ twoDigitYear - 1 }}</el-option></el-select>
                <el-input v-model="rep4" style="width:50px" @blur="data4Blur" placeholder="序号" :disabled="testing"/>
                <el-input v-model="rep5" style="width:40px" :disabled="testing"/>
              </span>
            </el-form-item>
            <el-form-item label="样品名称">
              <el-input v-model="sampleName" :disabled="testing"/>
            </el-form-item>
            <!-- 环境温度/湿度同一排(原来是两行) -->
            <el-form-item label-width="0">
              <div class="env-row">
                <div class="env-cell">
                  <span class="lbl">环境温度</span>
                  <el-input v-model="temperature" placeholder="℃" :disabled="testing"/>
                </div>
                <div class="env-cell">
                  <span class="lbl">环境湿度</span>
                  <el-input v-model="humidity" placeholder="%" :disabled="testing"/>
                </div>
              </div>
            </el-form-item>
            <el-form-item label-width="0">
              <el-button type="primary" size="small" style="width:100%" @click="onInput" :disabled="testing">
                <el-icon><Check /></el-icon>录入
              </el-button>
            </el-form-item>
          </el-form>
        </el-card>

        <!-- 标准与参数 -->
        <el-card shadow="hover">
          <template #header>
            <div class="ctitle"><el-icon><Setting /></el-icon>测试参数</div>
          </template>
          <el-form label-position="left" label-width="72px" size="small" @submit.prevent>
            <el-form-item label="标准">
              <el-select v-model="testMethod" style="width:100%" :disabled="testing">
                <el-option :value="0" label="GBT 21655.1 2008"/>
                <el-option :value="1" label="GBT 21655.1 2023"/>
              </el-select>
            </el-form-item>
            <el-form-item label="采样间隔">
              <div class="pair">
                <el-input-number v-model="spaceTime" :min="3" :max="60" style="width:100px" :disabled="testing" controls-position="right"/>
                <!-- 只是设设备参数(照原件「参数设置」), 不需要录样品信息 / 选工位, 接上串口就能下发 -->
                <el-button size="small" :disabled="(!connected && !simMode) || testing" @click="doSetSpaceTime">下发</el-button>
              </div>
              <el-text size="small" :type="handshakeOk && !spaceTimeSynced ? 'danger' : 'info'">
                min{{ handshakeOk ? (spaceTimeSynced ? '' : '（设备 ' + deviceSpaceTime + '，不一致）') : '（点下发写到设备）' }}
              </el-text>
            </el-form-item>
            <!-- 「残留时刻」输入框已撤: 固定 30 分钟, 照原软件(textBox11 隐藏死的 30)。
                 原软件的残留率 = 第 30 分钟那一刻还剩多少水, 与测试何时结束无关; 时刻写在结果表列头上 -->

          </el-form>
        </el-card>

        <!-- 工位选择 -->
        <el-card shadow="hover">
          <template #header>
            <div class="ctitle"><el-icon><Grid /></el-icon>测试工位</div>
          </template>
          <el-form size="small" @submit.prevent>
            <el-form-item label-width="0">
              <div class="grid6">
                <el-checkbox v-for="i in 6" :key="i" v-model="stationChecked[i-1]" :disabled="testing" size="small">{{ i }}</el-checkbox>
              </div>
            </el-form-item>
          </el-form>
        </el-card>

        <!-- 操作键 -->
        <el-card shadow="hover">
          <template #header>
            <div class="ctitle"><el-icon><VideoPlay /></el-icon>操作</div>
          </template>
          <div class="btn-grid">
            <el-button size="small" type="primary" @click="doTare" :disabled="!canOperate">去皮</el-button>
            <el-button size="small" type="primary" @click="doDryCloth" :disabled="!canOperate">称干布</el-button>
            <el-button size="small" type="warning" @click="doTest" :disabled="!canTest">{{ testing ? '测试中' : '开始测试' }}</el-button>
            <el-button size="small" type="danger" @click="doStop" :disabled="!testing">停止</el-button>
          </div>
          <!-- 手动「滴水工位」按钮已撤: 滴水量只由「开始测试」(%1) 测出。
               原软件的单站滴水命令 `!!!!!!%2<工位>`(dev_status 4)仍留在协议镜像里, 只是不再暴露入口 -->
          <!-- 「解除扩散」按钮已撤: 它是原软件「扩散模式」(单个工位滴水扩散后称重)的退出键,
               与 %60 配对。本页面只做 %1 六工位自动测试, 从来没有进入该模式的入口
               (原件入口是 button14「扩散」, 未实现), 只有出口的按钮留着只会误导操作员。
               `!!!!!!%60` 仍留在协议镜像里, 需要时按上一条注解的位置补回按钮 -->
          <div class="st">{{ statusText }}</div>
        </el-card>

        <!-- 操作导航 -->
        <el-card shadow="hover">
          <template #header>
            <div class="ctitle"><el-icon><Files /></el-icon>数据</div>
          </template>
          <div class="btn-grid">
            <el-button size="small" @click="historyVisible = true">历史报告</el-button>
            <el-button size="small" type="success" :disabled="!computeResult" @click="generateReport"><el-icon><Download /></el-icon>生成报告</el-button>
          </div>
        </el-card>
      </div>

      <!-- ==================== 右侧面板 ==================== -->
      <div class="right-panel">

        <!-- 实时数值 Tab（架子/干布/滴水量/蒸发量）—— 单位一律 g, 三位小数(内部仍 mg, 见 fmtG) -->
        <el-card shadow="hover">
          <template #header>
            <div class="ctitle"><el-icon><DataAnalysis /></el-icon>实时数据
              <el-tag type="info" size="small" effect="plain" class="push-r">{{ devStatusText }}</el-tag>
            </div>
          </template>
          <el-tabs v-model="activeTab" size="small">
            <el-tab-pane label="架子(g)" name="frame">
              <div class="stat-grid">
                <div v-for="i in 6" :key="i" class="stat-cell">
                  <span class="lbl">工位{{ i }}</span>
                  <span class="val">{{ fmtG(frameWeight[i-1]) }}</span>
                </div>
              </div>
            </el-tab-pane>
            <el-tab-pane label="干布(g)" name="cloth">
              <div class="stat-grid">
                <div v-for="i in 6" :key="i" class="stat-cell">
                  <span class="lbl">工位{{ i }}</span>
                  <span class="val">{{ fmtG(clothWeight[i-1]) }}</span>
                </div>
              </div>
            </el-tab-pane>
            <el-tab-pane label="滴水量(g)" name="water">
              <div class="stat-grid">
                <div v-for="i in 6" :key="i" class="stat-cell">
                  <span class="lbl">工位{{ i }}</span>
                  <span class="val">{{ fmtG(waterWeight[i-1]) }}</span>
                </div>
              </div>
            </el-tab-pane>
            <el-tab-pane label="蒸发量(g)" name="evap">
              <div class="stat-grid">
                <div v-for="i in 6" :key="i" class="stat-cell">
                  <span class="lbl">工位{{ i }}</span>
                  <span class="val">{{ fmtG(curEvap[i-1]) }}</span>
                </div>
              </div>
            </el-tab-pane>
          </el-tabs>
        </el-card>

        <!-- 实时蒸发曲线 (高度全部来自内联 style, 别把它再包进没有高度的容器) -->
        <el-card shadow="hover">
          <template #header>
            <div class="ctitle"><el-icon><TrendCharts /></el-icon>蒸发曲线 (mg/点数)</div>
          </template>
          <v-chart :option="chartOpt" autoresize style="height:250px;"/>
        </el-card>

        <!-- 结果表 -->
        <el-card shadow="hover">
          <template #header>
            <div class="ctitle"><el-icon><Tickets /></el-icon>计算结果</div>
          </template>
          <el-table :data="resultRows" border stripe size="small" style="width:100%;">
            <el-table-column prop="station" label="工位" width="60" align="center"/>
            <el-table-column label="滴水量(g)" align="right">
              <template #default="{ row }">{{ row.participated ? fmtG(row.waterMg) : '-' }}</template>
            </el-table-column>
            <el-table-column label="蒸发时间(min)" align="right">
              <template #default="{ row }">{{ row.participated ? fmt1(row.timeMin) : '-' }}</template>
            </el-table-column>
            <!-- 干燥速率只留 g/h 一列: mg/h 那列是同一个数的另一量纲(rateMgPerHour = rateGPerHour×1000),
                 报告里也只写 g/h, 并排摆着徒增两处要对齐的口径 -->
            <el-table-column label="干燥速率(g/h)" align="right">
              <template #default="{ row }">{{ row.participated ? fmt3(row.rateGPerHour) : '-' }}</template>
            </el-table-column>
            <el-table-column :label="'残留率(' + RESIDUAL_MINUTE + 'min,‰)'" align="right">
              <template #default="{ row }">{{ row.participated ? fmt1(row.sfclPermille) : '-' }}</template>
            </el-table-column>
          </el-table>
        </el-card>
      </div>
    </div>

    <!-- 历史报告列表 -->
    <el-dialog v-model="historyVisible" title="历史报告文件" width="880px">
      <el-form size="small" @submit.prevent>
        <el-form-item label-width="0">
          <el-input v-model="historyKeyword" clearable placeholder="按报告号 / 样品名称筛选" style="width:220px;"/>
          <el-button size="small" type="success" :disabled="!canCombine" :loading="combining"
                     @click="combineSelected" style="margin-left:8px;">
            合并所选报告{{ historySelection.length >= 2 ? `(${historySelection.length})` : '' }}
          </el-button>
          <span class="combine-hint">(勾选同一报告号下的多次测试, 每次测试原样成一页)</span>
        </el-form-item>
      </el-form>
      <el-table :data="filteredHistory" border stripe size="small" style="width:100%;"
                @selection-change="onHistorySelect">
        <el-table-column type="selection" width="42"/>
        <el-table-column prop="reportNumber" label="报告号" width="160"/>
        <el-table-column prop="sampleName" label="样品名称" min-width="150" show-overflow-tooltip>
          <template #default="{ row }">{{ row.sampleName || '-' }}</template>
        </el-table-column>
        <el-table-column label="生成时间" width="170">
          <template #default="{ row }">{{ ts(row.generatedAt) }}</template>
        </el-table-column>
        <el-table-column label="大小" width="90">
          <template #default="{ row }">{{ (row.sizeBytes / 1024).toFixed(1) }} KB</template>
        </el-table-column>
        <el-table-column label="操作" align="center" width="140">
          <template #default="{ row }">
            <el-button size="small" type="primary" @click="downloadFile(row.fileName)">下载</el-button>
            <el-button size="small" type="danger" @click="deleteFile(row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, reactive, computed, inject, onBeforeUnmount, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Connection, SwitchButton, Link, Document, Setting, Grid, VideoPlay, Files, Download, Check, DataAnalysis, TrendCharts, Tickets } from '@element-plus/icons-vue'

// ============================================================
// NF5022 水分干燥速率（重量式, 6 工位）
// 协议(ASCII, 19200/8N1, 反编译钉死):
//   命令: !!!!!!@1 握手 | !!!!!!%4<位图> 去皮 | !!!!!!%3<位图> 称干布
//         !!!!!!%2<工位1-6> 滴水 | !!!!!!%1<位图> 测试 | !!!!!!%60 解除 | !!!!!!%00 停止
//   回帧: @<间隔字节> 握手确认
//         &1<rtData[2]><站'1'-'6'><6位重量mg> 单站重量 (10B: 站=index3, 重量=index4..9, index2 忽略)
//         &2<站><时间><速率> 设备结果推送 (11B, 前端仅消费保持对齐, 不做实时处理)
//         &3<0架/1布/2水/3蒸发><10站×6位> 批量 (63B)
// 状态机(dev_status): 1=去皮收架重, 2=称干布, 3/4=测试(首帧定滴水量, 后续帧算蒸发量)
// 计算落点: 测试中记每工位原始重量时序 rawSeries → 停止 POST compute/nf5022(后端权威)
//          → 结果表 → POST report/nf5022 → DOCX 存服务器 + 下载
// ============================================================

const api = inject('request')

// ---- 连接状态 ----
const connected = ref(false)
const connecting = ref(false)
const simMode = ref(false)
const portObj = ref(null)
const portCfg = ref(null)
const baudRate = ref(19200)
const rates = [9600, 19200, 38400, 115200]

// ---- 串口诊断 (真机调试: 握手是否成功 / 实际收到多少字节) ----
const handshakeOk = ref(false)   // 收到设备 @ 回帧才算链路通
const rxBytes = ref(0)           // 本次连接累计收到的原始字节数
const rxFrames = ref(0)          // 解析出的完整帧数
const lastRxHex = ref('')        // 最近一次收到数据块的十六进制预览

// ---- 样品 / 参数 ----
// 五段式报告号 (照 PhysicalWeight): 87. + 405./441. + 两位年份. + 4位序号 + .01
const twoDigitYear = new Date().getFullYear() % 100
const rep1 = ref('87.')                       // 固定前缀
const rep2 = ref('405.')                      // 405. | 441.
const rep3 = ref(`${twoDigitYear}.`)          // 今年/去年
const rep4 = ref('')                          // 序号(纯数字, blur 补足4位)
const rep5 = ref('.01')                       // 后缀
const reportNumber = computed(() => rep1.value + rep2.value + rep3.value + rep4.value + rep5.value)
const reportNoReady = computed(() => rep4.value.trim() !== '')   // 序号必填, 固定前缀不算"已填"
const data4Blur = () => {
  if (!rep4.value) return
  if (!/^\d+$/.test(rep4.value)) { rep4.value = ''; return }
  rep4.value = String(Number(rep4.value))
  if (rep4.value.length < 4) rep4.value = rep4.value.padStart(4, '0')
}
const sampleName = ref('')
const temperature = ref('')
const humidity = ref('')
const testMethod = ref(1)            // 0=GBT 2008, 1=GBT 2023
const spaceTime = ref(3)             // 采样间隔分钟 —— 操作员输入的权威值: 下发给设备、算速率、排报告网格都用它
const deviceSpaceTime = ref(null)    // 设备回读的采样间隔(原始字节), null = 还没收到 @ 握手回帧
// 一致才允许开测: 后端速率 x_k = sp·k/60 与报告结果表取点都按这个 sp 走, 设备实际间隔不同
// 会让整份报告的速率全错(不只是表格标签难看), 所以不一致要阻断而不是提示
const spaceTimeSynced = computed(() => deviceSpaceTime.value === spaceTime.value)
// 残留率检测时刻(min) —— 固定 30 不可改, 照原软件(反编译 textBox11 隐藏死 30, 标签"水分残留测试时刻")。
// 原软件的残留率取的是"第 30 分钟那一刻还剩多少水", 与测试何时结束无关(别改成终止点);
// 结果表列头把它标出来, 免得操作员不知道这列是什么时刻的数。
const RESIDUAL_MINUTE = 30
const inputDone = ref(false)         // 录入标志 (原 rulu_flg)
const stationChecked = ref([false, false, false, false, false, false])

// ---- 测试状态 ----
const testing = ref(false)
const devStatus = ref(0)             // 镜像设备状态机
const statusText = ref('就绪')
const activeTab = ref('frame')
const curEvap = ref([0, 0, 0, 0, 0, 0])
let stationDone = [false, false, false, false, false, false] // 每工位是否已到终止条件
let computedForTest = false                                   // 本轮测试是否已提交计算 (防重复)

// ---- 数据数组 (6 工位) ----
const frameWeight = ref([0, 0, 0, 0, 0, 0])      // 架重 mg
const clothWeight = ref([0, 0, 0, 0, 0, 0])      // 干布重 mg
const waterWeight = ref([0, 0, 0, 0, 0, 0])      // 滴水量 mg
const rawSeries = reactive([[], [], [], [], [], []]) // 测试期间原始重量时序
const curveSeries = reactive([[], [], [], [], [], []]) // 蒸发量曲线 (首点0)
const curvePoint = ref([0, 0, 0, 0, 0, 0])       // 每工位已记录曲线点数

// ---- 计算结果 ----
const computeResult = ref(null)
const computing = ref(false)
const resultRows = computed(() => {
  const r = computeResult.value
  if (!r) return Array.from({ length: 6 }, (_, i) => ({ station: i + 1, participated: false }))
  return r.stations.map(s => ({
    station: s.station, participated: s.participated, waterMg: s.waterMg, timeMin: s.timeMin,
    rateMgPerHour: s.rateMgPerHour, rateGPerHour: s.rateGPerHour, sfclPermille: s.sfclPermille
  }))
})

// ---- 历史报告 ----
const historyVisible = ref(false)
const historyKeyword = ref('')
const historyList = ref([])

// ---- 辅助格式化 ----
// 实时数据卡片四个页签统一按 g 显示(保留三位小数): 内部一律还是 mg(帧解析/位图命令/提交后端的量纲都不动),
// 只在这一层 ÷1000 —— 与报告表格的 g/F3 同口径, 页面上看到一个数就能直接与报告核对
const fmtG = v => (v == null || isNaN(v)) ? '---' : (Number(v) / 1000).toFixed(3)
const fmt1 = v => Number(v).toFixed(1)
const fmt3 = v => Number(v).toFixed(3)
function ts(s) { if (!s) return '-'; const d = new Date(s); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}` }
const sleep = ms => new Promise(r => setTimeout(r, ms))

// 选中工位位图 (bit0-5 = 工位1-6), 照原软件 %4/%3/%1 命令
function stationMask() {
  let m = 0
  for (let i = 0; i < 6; i++) if (stationChecked.value[i]) m += 1 << i
  return m
}

// 选中的工位数
const selectedCount = computed(() => stationChecked.value.filter(Boolean).length)
const canOperate = computed(() => (connected.value || simMode.value) && inputDone.value && selectedCount.value > 0 && !testing.value)
const canTest = computed(() => canOperate.value)

// 连接状态行显示(文字与颜色一起给, 模板里不再写嵌套三元)
const connTag = computed(() => {
  if (simMode.value) return { type: 'warning', text: '仿真模式（无真机）' }
  if (connecting.value) return { type: 'warning', text: '连接中...' }
  if (connected.value) return { type: 'success', text: '已连接 ' + baudRate.value + ' 8N1' }
  return { type: 'info', text: '未连接' }
})

const devStatusText = computed(() => {
  switch (devStatus.value) {
    case 1: return '状态: 去皮称架重'
    case 2: return '状态: 称干布重'
    case 3: return '状态: 蒸发测试中'
    case 4: return '状态: 滴水称重'
    default: return '状态: 空闲'
  }
})

// ============================================================
// Web Serial 基建 (复用自旧 DryingRate.vue, 简化为单配置)
// ============================================================

async function _open(port, baud) {
  const cfg = { baudRate: baud, dataBits: 8, parity: 'none', stopBits: 1 }
  await port.open(cfg)
  return cfg
}

async function _close(port) {
  await stopLoop()
  if (!port) return
  try { await port.close() } catch (_) { }
}

let stopFn = null
let activeReader = null
let loopDone = Promise.resolve()
let recoverCount = 0
let rxBuf = ''   // ASCII 半帧缓冲

async function startLoop() {
  await stopLoop()           // 先等旧读循环 finally 里 releaseLock() 执行完, 否则 getReader() 抛 "already locked" 被吞 → 新循环静默退出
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
        if (value && value.length) {
          rxBytes.value += value.length
          const hex = Array.from(value).map(b => b.toString(16).padStart(2, '0')).join(' ').toUpperCase()
          lastRxHex.value = hex.length > 320 ? '…' + hex.slice(-320) : hex
          const dec = new TextDecoder().decode(value)
          rxBuf += dec
          pumpBuffer()
        }
      }
    } catch (_) {
      if (!stopped) recover()
    } finally {
      try { reader.releaseLock() } catch (_) { }
      if (activeReader === reader) activeReader = null
      resolve?.()
    }
  })()
}

async function stopLoop() {
  if (stopFn) { stopFn(); stopFn = null }
  if (activeReader) {
    const r = activeReader
    try { r.cancel().catch(() => { }) } catch (_) { }
  }
  await loopDone
}

async function recover() {
  const p = portObj.value
  if (!p) return
  if (recoverCount >= 3) { connected.value = false; portObj.value = null; ElMessage.error('自动重连失败(最多3次)'); return }
  recoverCount++
  await stopLoop()
  try { await _close(p) } catch (_) { }
  await sleep(300)
  try {
    await p.open(portCfg.value)
    await startLoop()
    sendHandshake()
  } catch (e) {
    connected.value = false; portObj.value = null
    ElMessage.error('自动重连失败: ' + e.message)
  }
}

async function connect() {
  if (!('serial' in navigator)) { ElMessage.error('请使用 Chrome/Edge 浏览器'); return }
  connecting.value = true
  try {
    const p = await navigator.serial.requestPort()
    portCfg.value = await _open(p, baudRate.value)
    portObj.value = p
    connected.value = true
    recoverCount = 0
    handshakeOk.value = false; rxBytes.value = 0; rxFrames.value = 0; lastRxHex.value = ''
    await startLoop()
    sendHandshake()
    ElMessage.success('已连接 ' + baudRate.value + ' 8N1')
  } catch (e) {
    if (e.name !== 'AbortError') ElMessage.error(e.message || '连接失败')
  } finally { connecting.value = false }
}

async function disconnect() {
  await _close(portObj.value)
  portObj.value = null
  connected.value = false
  devStatus.value = 0               // 断开回空闲(可能正停在去皮/称干布/测试某步)
  // 断开为异常终止: 静默重置测试状态, 不触发 compute(残缺序列算出的速率无意义)
  if (testing.value) {
    clearTestTimeout()
    stopSimTest()
    testing.value = false
    statusText.value = '设备已断开, 测试中止'
  }
  ElMessage.info('已断开')
}

const onPortDisconnect = (e) => {
  if (portObj.value && e.port === portObj.value) {
    stopLoop(); connected.value = false; portObj.value = null
    devStatus.value = 0               // 拔线回空闲, 避免右上角卡在旧步骤
    stopSimTest()
    // 拔线: 静默重置测试状态; 原 bug 是 testing 永久为 true 卡死
    if (testing.value) { clearTestTimeout(); testing.value = false; statusText.value = '设备已移除, 测试中止' }
    ElMessage.warning('设备已移除, 测试中止')
  }
}
if (navigator.serial) navigator.serial.addEventListener('disconnect', onPortDisconnect)

// ============================================================
// 帧解析 (ASCII 缓冲, 按 @ / & 起始符切帧, 半帧拼接)
// ============================================================

// 帧定界 —— 长度照反编译 SplitData 的固定下标解析, 修正此前 9B/10B 的错误假设:
//   @ 帧 2 字节; &1 帧 10 字节; &2 帧 11 字节; &3 帧 63 字节
function pumpBuffer() {
  let frames = []
  let i = 0
  while (i < rxBuf.length) {
    const c = rxBuf[i]
    if (c === '@') {
      if (i + 1 >= rxBuf.length) break
      frames.push(rxBuf.substring(i, i + 2)); i += 2
    } else if (c === '&') {
      if (i + 1 >= rxBuf.length) break
      const sub = rxBuf[i + 1]
      let len = 0
      if (sub === '1') len = 10
      else if (sub === '2') len = 11
      else if (sub === '3') len = 63
      else { i++; continue }
      if (rxBuf.length - i < len) break
      const f = rxBuf.substring(i, i + len)
      // &1 真帧形状 = &1 + 1 字节 + 站号'1'-'6' + 6 位十进制, 不符则按噪声重新同步。
      // 为什么必须: 本页下发的 "!!!!!!&1<间隔字节>"(8 字节)若被设备回显, 会留在收缓冲里;
      // 它后面无论跟的是 @ 握手回帧(2 字节, 凑成恰好 10 字节)还是 &1 称重帧,
      // 都会被切成一个假 &1 帧 —— 回读被吃掉、真帧错位。判定与 handleStationWeight 的
      // 站号/数字校验同款, 所以真帧行为不变(该丢的本来就丢)。
      if (sub === '1' && !/^&1[\s\S][1-6]\d{6}$/.test(f)) {
        // 跳到下一个帧起始符(`@`/`&`): 噪声里不会藏真帧头, 所以这样既不误跳也不会停住不动
        const next = rxBuf.slice(i + 1).search(/[@&]/)
        i += next < 0 ? 1 : next + 1
        continue
      }
      frames.push(f); i += len
    } else i++
  }
  rxBuf = rxBuf.substring(i)
  for (const f of frames) handleFrame(f)
}

function handleFrame(f) {
  rxFrames.value++
  const c0 = f[0]
  if (c0 === '@') {
    // @<间隔字节> —— 原始字节值, 兼容 ASCII 数字。只记设备值(deviceSpaceTime),
    // 绝不回写 spaceTime: 否则操作员刚输入 3 就被设备的旧值冲掉, 输入框等于没用。
    const v = f.charCodeAt(1)
    deviceSpaceTime.value = (v >= 48 && v <= 57) ? v - 48 : v
    handshakeOk.value = true
    statusText.value = spaceTimeSynced.value
      ? '设备握手成功, 采样间隔 ' + deviceSpaceTime.value + 'min'
      : '设备采样间隔 ' + deviceSpaceTime.value + 'min, 与本次设定的 ' + spaceTime.value + 'min 不一致, 请点「下发」'
    return
  }
  if (c0 !== '&') return
  const sub = f[1]
  if (sub === '1') handleStationWeight(f)
  else if (sub === '3') handleBatch3(f)
  // &2: 设备自推结果(时间/速率), 权威计算在后端, 前端只需消费该帧长度保持对齐, 不做实时处理
}

// &1<rtData[2]><站'1'-'6'><6位重量mg> —— 站号 index3, 6 位重量 index4..9 (照反编译 SplitData case"1")
function handleStationWeight(f) {
  const st = f.charCodeAt(3) - 49            // '1'-'6' → 0..5
  if (st < 0 || st > 5) return
  let w = 0
  for (let k = 0; k < 6; k++) {
    const d = f.charCodeAt(4 + k) - 48
    if (d < 0 || d > 9) return            // 非数字 → 帧损坏, 丢弃
    w = w * 10 + d
  }
  switch (devStatus.value) {
    case 1:  // 去皮: 架重
      frameWeight.value[st] = w
      break
    case 2:  // 称干布: 干布重 = 当前 - 架重
      clothWeight.value[st] = w - frameWeight.value[st]
      break
    // 测试/滴水: 记原始重量时序, 首点定滴水量, 后续算蒸发量。
    // 状态 4 = 原软件的手动单站滴水(`!!!!!!%2`): 前端已不暴露该入口(滴水量只由开始测试测出),
    // 这一支保留作协议镜像 —— 按钮加回来时收帧逻辑不用动。
    case 3:
    case 4:
      onTestWeight(st, w)
      break
    default:
      break
  }
}

// &3<子类'0'架/'1'布/'2'水/'3'蒸发><10站×6位mg> 批量 (63B, 照反编译 SplitData case"3")
// 每站 6 位在原代码从 rtData[8+6k] 递减累乘到 rtData[3+6k] —— index8 是高位(index3 低位),
// 与 &1 的单站正向六位方向相反, 这里照原样镜像(原软件据此与实机跑通)
function handleBatch3(f) {
  const kind = f[2]
  if (kind < '0' || kind > '3') return
  const weights = []
  for (let k = 0; k < 10; k++) {
    let w = 0
    for (let d = 0; d < 6; d++) {
      const c = f.charCodeAt(8 + 6 * k - d) - 48   // 8→3 = 高位→低位
      if (c < 0 || c > 9) return                   // 非数字 → 帧损坏, 整帧丢弃
      w = w * 10 + c
    }
    weights.push(w)
  }
  // 机器 6 工位 → 只写前 6 站; 赋值语义照原代码(架/布/水/蒸发各自直接写入对应数组)
  for (let st = 0; st < 6; st++) {
    const w = weights[st]
    if (kind === '0') frameWeight.value[st] = w
    else if (kind === '1') clothWeight.value[st] = w
    else if (kind === '2') waterWeight.value[st] = w
    else if (kind === '3') curEvap.value[st] = w
  }
}

// 测试中收到某工位重量: 追加原始时序 + 更新蒸发量曲线
function onTestWeight(st, w) {
  rawSeries[st].push(w)
  if (curvePoint.value[st] === 0) {
    // 首点: 定死滴水量 (照后端"只取首点 raw−架−布")
    waterWeight.value[st] = w - frameWeight.value[st] - clothWeight.value[st]
    curveSeries[st] = [0]
    curvePoint.value[st] = 1
    curEvap.value[st] = 0
  } else {
    const evap = waterWeight.value[st] - (w - frameWeight.value[st] - clothWeight.value[st])
    // 负值(称量波动)照常记录: 与后端 evap[k] 逐点一致(原软件 curve_weight 也存负值),
    // 跳过会导致曲线点数错位、maybeAutoStop 的相邻差判定与后端不一致
    curveSeries[st].push(evap)
    curvePoint.value[st]++
    curEvap.value[st] = evap
    maybeAutoStop(st, evap)
  }
  chartOpt.value = buildChartOpt()
}

// 自动终止判定 (照原软件结束条件)
function maybeAutoStop(st, evap) {
  const n = curvePoint.value[st]
  if (n <= 3) return
  const water = waterWeight.value[st]
  let done = false
  if (testMethod.value === 0) {
    done = Math.abs(evap - water) < 5 || Math.abs(evap - curveSeries[st][n - 2]) < 3
  } else {
    done = Math.abs(evap - water) <= 20 || spaceTime.value * (n - 1) >= 60
  }
  if (done) {
    if (curveSeries[st].length >= n && !stationDone[st]) {
      stationDone[st] = true
      statusText.value = '工位' + (st + 1) + ' 已到终止条件'
      if (stationDone.filter(Boolean).length >= selectedCount.value) finishTest()
    }
  }
}

// ============================================================
// 发送命令
// ============================================================

async function sendCmd(cmd) {
  if (simMode.value) return // 仿真模式不真发, 由 simulateResponse 直接喂帧
  const p = portObj.value
  if (!p || !p.writable) return
  const writer = p.writable.getWriter()
  try { await writer.write(new TextEncoder().encode(cmd)) } finally { writer.releaseLock() }
}

function sendHandshake() {
  sendCmd('!!!!!!@1')
  // 原实现 50ms 无条件覆盖状态文字 —— @ 回帧快于定时器时会把"握手成功"刷成"等待",
  // 加 !handshakeOk 守卫: 已成功就不再覆盖
  setTimeout(() => { if (connected.value && !handshakeOk.value) statusText.value = '等待设备握手回帧...' }, 300)
}

// 手动重发握手: 设备可能上电时序晚于串口打开, 首次握手没被收到时重发一次即可建链
function doHandshake() {
  if (simMode.value || !connected.value) return
  handshakeOk.value = false
  statusText.value = '握手命令已重发, 等待设备回帧...'
  sendCmd('!!!!!!@1')
  setTimeout(() => { if (connected.value && !handshakeOk.value) statusText.value = '等待设备握手回帧...' }, 300)
}

// 把输入框的采样间隔下发给设备 —— 逐字节照抄原件「参数设置」→「设置」按钮(反编译 Form2.cs:
// "!!!!!!&1" + Convert.ToChar(间隔)): 间隔是**原始字节**(3 → 0x03), 不是 ASCII '3'(0x33)。
// 发完补读一次 @1: 回帧是设备侧的真值, 用来确认它真的接受了(失败则输入框旁/握手标签转红提示)。
function doSetSpaceTime() {
  if (simMode.value) {
    deviceSpaceTime.value = spaceTime.value
    handshakeOk.value = true
    statusText.value = '仿真模式: 设备采样间隔记为 ' + spaceTime.value + 'min'
    return
  }
  if (!connected.value) { ElMessage.warning('请先连接设备'); return }
  sendCmd('!!!!!!&1' + String.fromCharCode(spaceTime.value))
  statusText.value = '采样间隔已下发(' + spaceTime.value + 'min), 等待设备回读...'
  setTimeout(() => { if (connected.value) sendCmd('!!!!!!@1') }, 200)
}

function onInput() {
  if (!reportNoReady.value) { ElMessage.warning('请填写报告号序号'); return }
  if (!sampleName.value.trim()) { ElMessage.warning('请填写样品名称'); return }
  inputDone.value = true
  statusText.value = '样品信息已录入'
}

function doTare() {
  const m = stationMask()
  devStatus.value = 1
  statusText.value = '去皮命令已发送, 等待各工位架重...'
  sendCmd('!!!!!!%4' + String.fromCharCode(m))
  if (simMode.value) simulateResponse('tare')
}

function doDryCloth() {
  const m = stationMask()
  devStatus.value = 2
  statusText.value = '称干布命令已发送, 等待各工位干布重...'
  sendCmd('!!!!!!%3' + String.fromCharCode(m))
  if (simMode.value) simulateResponse('cloth')
}

// 手动单站滴水(原软件 `!!!!!!%2<工位>`, dev_status 4)已撤掉入口 —— 滴水量只由「开始测试」(%1) 测出:
// 两个入口测的是同一个量, 留着容易点错(先手动滴了再开测, 首点被当第二次滴水)。
// 收帧处理仍在 handleStationWeight 的 case 4, 需要恢复时把按钮和这个函数一起加回来即可。

// 全局测试时长兜底: 60min (对齐 GBT2023 方法已有的 sp×(n−1)≥60 时长上限; 2008 方法无上限,
// 设备断帧/波动不满足 ±5mg 判定时测试永久挂起 → 超时强制结束, 后端对永不触发有末点兜底 resultPoint=n)
let testTimeout = null
function armTestTimeout() {
  clearTestTimeout()
  testTimeout = setTimeout(() => {
    if (testing.value) {
      statusText.value = '测试超过 60 分钟, 自动结束'
      ElMessage.info('测试超时(60min), 已自动结束')
      finishTest()
    }
  }, 60 * 60 * 1000)
}
function clearTestTimeout() {
  if (testTimeout) { clearTimeout(testTimeout); testTimeout = null }
}

function doTest() {
  if (!inputDone.value) { ElMessage.warning('请先录入样品信息'); return }
  // 录完后字段可能被清空 → 开始测试前再验一次必填项
  if (!sampleName.value.trim()) { ElMessage.warning('请填写样品名称'); return }
  const m = stationMask()
  if (!m) { ElMessage.warning('请选择测试工位'); return }
  // 校验所选工位已去皮 (架重>0), 防止漏步算出假滴水量
  for (let i = 0; i < 6; i++) {
    if (stationChecked.value[i] && frameWeight.value[i] <= 0) { ElMessage.warning('工位' + (i + 1) + ' 尚未去皮, 请先执行去皮'); return }
  }
  // 报告号必填(测试期间输入框禁用, 无法中途补填): 源头消除"停止后缺号 → finishTest 结果静默丢失"
  if (!reportNoReady.value) { ElMessage.warning('请填写报告号序号'); return }
  // 采样间隔必须与设备一致才开测: 后端速率 x_k = sp·k/60、报告结果表网格都按这个 sp 算,
  // 设备实际间隔不同 → 整份报告的速率全错。不一致就阻断, 不降级成"仅提示"。
  if (!simMode.value && handshakeOk.value && !spaceTimeSynced.value) {
    ElMessage.error('采样间隔与设备不一致(设备 ' + deviceSpaceTime.value + 'min): 请点「下发」写设备, 或把输入框改成设备值')
    return
  }
  // 清掉上一轮计算结果, 防止新旧结果混显 / 误用旧结果生成报告 (P1)
  computeResult.value = null
  testing.value = true
  stationDone = [false, false, false, false, false, false]
  computedForTest = false
  // 清空上一轮曲线数据 (避免原软件跨次残留 bug)
  for (let i = 0; i < 6; i++) { rawSeries[i] = []; curveSeries[i] = []; curvePoint.value[i] = 0; curEvap.value[i] = 0 }
  chartOpt.value = buildChartOpt()   // 立即清空图表(否则 series.data 仍指向上轮旧数组引用)
  devStatus.value = 3
  statusText.value = '测试开始, 等待各工位蒸发数据...'
  armTestTimeout()
  sendCmd('!!!!!!%1' + String.fromCharCode(m))
  if (simMode.value) startSimTest()
}

async function doStop() {
  clearTestTimeout()
  devStatus.value = 0
  statusText.value = '停止命令已发送'
  if (simMode.value) stopSimTest()
  finishTest()
}

// doRelease()(解除扩散 → `!!!!!!%60`)已撤: 那是原软件「扩散模式」的退出键, 本页面没有入口, 见模板处注解

function finishTest() {
  if (computedForTest) return      // 已提交过本轮计算 (自动终止/手动停止只算一次)
  computedForTest = true
  clearTestTimeout()
  stopSimTest()
  // 叫停设备: 手动停止/工位全部到点/60min超时 三条路径共用这一个收口。
  // 照原软件语义(反编译 MainForm.teststop, 由 SaveNF5021Result 末尾调用) —— 判定到点后是软件发 %00, 不指望设备自停。
  // 不能只留在手动停止里: 走到这里 devStatus 即将归 0, 设备后续帧被 handleFrame 丢弃,
  // 再不发 %00 就是"软件已结束、机器还在加热", 看面板也不知道能否开箱取样。
  sendCmd('!!!!!!%00')
  testing.value = false
  // 测试结束回空闲: 否则自动结束(全工位到点/60min超时)路径 devStatus 仍卡 3, 右上角一直"蒸发测试中"
  // (手动停止在 doStop 已先置 0, 这里重复置 0 无害)
  devStatus.value = 0
  // 未参与/无数据的工位传空数组, 后端不产生结果
  const stations = []
  for (let i = 0; i < 6; i++) {
    stations.push({
      frameWeightMg: frameWeight.value[i],
      clothWeightMg: clothWeight.value[i],
      rawWeightMg: stationChecked.value[i] ? rawSeries[i] : []
    })
  }
  compute(stations)
}

async function compute(stations) {
  if (!reportNoReady.value) { ElMessage.warning('请填写报告号序号'); return }
  computing.value = true
  try {
    const res = await api.post('/MoistureDryingRate/compute/nf5022', {
      reportNumber: reportNumber.value.trim(),
      sampleName: sampleName.value.trim(),
      temperature: temperature.value,
      humidity: humidity.value,
      spaceTimeMin: spaceTime.value,
      residualMinute: RESIDUAL_MINUTE,
      testMethod: testMethod.value,
      stations
    })
    if (res.data?.isSuccess) {
      computeResult.value = res.data.value
      statusText.value = '计算完成'
    } else {
      ElMessage.error(res.data?.error || '计算失败')
    }
  } catch (e) { ElMessage.error('网络错误: ' + e.message) }
  finally { computing.value = false }
}

// ---- 报告生成 ----
async function generateReport() {
  if (!computeResult.value) { ElMessage.warning('请先完成测试并计算'); return }
  if (!reportNoReady.value) { ElMessage.warning('请填写报告号序号'); return }
  try {
    const res = await api.post('/MoistureDryingRate/report/nf5022', {
      reportNumber: reportNumber.value.trim(),
      sampleName: sampleName.value.trim(),
      temperature: temperature.value,
      humidity: humidity.value,
      result: computeResult.value
    })
    if (!res.data?.isSuccess) { ElMessage.error(res.data?.error || '生成失败'); return }
    const { downloadUrl, fileName } = res.data.value
    ElMessage.success('报告生成成功, 开始下载')
    downloadBlob(downloadUrl, fileName)
  } catch (e) { ElMessage.error('网络错误: ' + e.message) }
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

// ---- 历史报告 ----
// 打开对话框拉全量(不带 keyword), 报告号筛选交给 computed —— 改动输入即出结果, 不再打后端。
async function loadHistory() {
  try {
    const res = await api.get('/MoistureDryingRate/reports', { params: { mode: 'nf5022' } })
    historyList.value = res.data?.isSuccess ? res.data.value : []
  } catch (e) { ElMessage.error('查询失败: ' + e.message) }
}
watch(historyVisible, v => { if (v) loadHistory() })

const filteredHistory = computed(() => {
  const keyword = historyKeyword.value.trim().toLowerCase()
  if (!keyword) return historyList.value
  return historyList.value.filter(r =>
    (r.reportNumber || '').toLowerCase().includes(keyword) ||
    (r.sampleName || '').toLowerCase().includes(keyword)
  )
})

// 删除报告: 物理删除不可恢复 → 先二次确认; 文件名就是列表给的原名(后端再挡一次路径穿越)
async function deleteFile(row) {
  try {
    await ElMessageBox.confirm(
      `确定删除报告「${row.reportNumber}」${row.sampleName ? ' 样品 ' + row.sampleName : ''} 吗? 删除后不可恢复。`,
      '删除确认', { type: 'warning', confirmButtonText: '删除', cancelButtonText: '取消' })
  } catch { return }   // 取消/关闭 → 什么都不做

  try {
    const res = await api.delete(`/MoistureDryingRate/reports/${encodeURIComponent(row.fileName)}`)
    if (!res.data?.isSuccess) { ElMessage.error(res.data?.error || '删除失败'); return }
    ElMessage.success('已删除')
    historySelection.value = []   // 删完重新拉列表, 勾选跟着清掉
    loadHistory()
  } catch (e) { ElMessage.error('网络错误: ' + e.message) }
}

// ---- 合并所选报告 (同一报告号下、不同时间做的多次测试 → 一份报告, 每次测试原样成一页) ----
// 样品名从报告 docx 里读回(后端 ListNf5022Reports 回填 sampleName), 用于分辨同报告号下是哪次测试。
const historySelection = ref([])
const combining = ref(false)
function onHistorySelect(rows) { historySelection.value = rows || [] }
// 至少 2 份、且报告号一致才可合并(不同报告号 = 不同报告, 后端也会拦)
const canCombine = computed(() => {
  const rows = historySelection.value
  return rows.length >= 2 && rows.every(r => r.reportNumber === rows[0].reportNumber)
})

async function combineSelected() {
  const rows = historySelection.value
  if (rows.length < 2) { ElMessage.warning('请至少勾选 2 份报告'); return }
  if (!rows.every(r => r.reportNumber === rows[0].reportNumber)) {
    ElMessage.warning('只能合并同一报告号下的报告'); return
  }
  combining.value = true
  try {
    const res = await api.post('/MoistureDryingRate/combine/nf5022', {
      fileNames: rows.map(r => r.fileName)
    })
    if (!res.data?.isSuccess) { ElMessage.error(res.data?.error || '合并失败'); return }
    const { downloadUrl, fileName } = res.data.value
    ElMessage.success('合并成功, 开始下载')
    downloadBlob(downloadUrl, fileName)
    historySelection.value = []   // 重新拉列表 → 行对象换了, 勾选清掉(免得按钮还停在可合并态)
    loadHistory()                 // 合并产物也进列表(样品名 = 各页名顿号拼接), 可再被选中继续合并
  } catch (e) { ElMessage.error('网络错误: ' + e.message) }
  finally { combining.value = false }
}

function downloadFile(fileName) {
  const backendOrigin = new URL(api.defaults.baseURL).origin
  api.get(`${backendOrigin}/api/MoistureDryingRate/reports/${encodeURIComponent(fileName)}`, { responseType: 'blob' }).then(resp => {
    const url = URL.createObjectURL(new Blob([resp.data], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }))
    const a = document.createElement('a'); a.href = url; a.download = fileName
    a.style.display = 'none'; document.body.appendChild(a); a.click()
    document.body.removeChild(a); URL.revokeObjectURL(url)
  }).catch(e => ElMessage.error('下载失败: ' + e.message))
}

// ============================================================
// 仿真模式 (无真机合成帧, 驱动同一套 UI 状态机)
// ============================================================

let simTimer = null
let simSeq = 0
// 仿真各工位滴水量(mg) —— 必须全站一致: 2023 判据是"蒸发量追平滴水量(差 ≤20mg)",
// 若各站滴水量不同, 到点时刻就错开, 演示时看着像"到点却不收尾"。0.2mL ≈ 200mg。
const SIM_WATER_MG = 200
// 各工位每个采样点的蒸发量(mg) —— 刻意逐站不同, 否则六站算出的速率一模一样,
// 报告/合并时看不出是哪次测试。滴水量仍全站一致, 蒸发快的站先到终止条件,
// 蒸发慢的站由 sp×(p−1) ≥ 60 的上限收尾, 不会出现"到点却不收尾"。
const SIM_EVAP_STEP_MG = [12, 11, 13, 10, 14, 9]

function onSimModeChange() {
  if (simMode.value) {
    ElMessage.info('仿真模式: 合成帧驱动')
  } else {
    stopSimTest()
  }
}

// 仿真响应: 直接喂 handleFrame 同款 ASCII (只剩去皮/称干布两个动作, 滴水已随手动入口一起撤掉)
function simulateResponse(kind) {
  setTimeout(() => {
    if (kind === 'tare') {
      for (let i = 0; i < 6; i++) if (stationChecked.value[i]) handleFrame('&1' + '0' + String.fromCharCode(49 + i) + String(12300 + i * 100).padStart(6, '0'))
    } else if (kind === 'cloth') {
      for (let i = 0; i < 6; i++) if (stationChecked.value[i]) handleFrame('&1' + '0' + String.fromCharCode(49 + i) + String(18300 + i * 50).padStart(6, '0'))
    }
  }, 120)
}

function startSimTest(keepSeq = false) {
  if (!keepSeq) simSeq = 0
  stopSimTest()
  simTimer = setInterval(() => {
    simSeq++
    for (let i = 0; i < 6; i++) {
      if (!stationChecked.value[i]) continue
      // 蒸发量从 0 线性升到滴水量 (每点 +SIM_EVAP_STEP_MG[i], 逐站不同), 秤读数 raw 从 架+布+水 递减到 架+布
      // —— 蒸发时称重必然递减, 与真机 &1 帧方向一致; 用水量取已滴的 waterWeight, 没滴过就按 SIM_WATER_MG 兜底(仍保持各站一致)
      const water = waterWeight.value[i] || SIM_WATER_MG
      const evap = Math.min(Math.max(simSeq - 1, 0) * SIM_EVAP_STEP_MG[i], water)
      const raw = frameWeight.value[i] + clothWeight.value[i] + water - evap
      handleFrame('&1' + '0' + String.fromCharCode(49 + i) + String(Math.round(raw)).padStart(6, '0'))
    }
  }, spaceTime.value * 1000) // 仿真按墙钟毫秒快进(真机间隔是分钟), 60× 快放演示; 数值仍按 sp=分钟自洽
}

function stopSimTest() {
  if (simTimer) { clearInterval(simTimer); simTimer = null }
}

// ============================================================
// echarts 蒸发曲线
// ============================================================

const COLORS = ['#409eff', '#67c23a', '#e6a23c', '#f56c6c', '#9c27b0', '#00bcd4']
const chartOpt = ref(buildChartOpt())

function buildChartOpt() {
  return {
    tooltip: { trigger: 'axis' },
    legend: { data: [1, 2, 3, 4, 5, 6].map(i => '工位' + i), top: 0 },
    grid: { left: 45, right: 15, top: 28, bottom: 25 },
    xAxis: { type: 'category', name: '点数', nameTextStyle: { fontSize: 11 } },
    yAxis: { type: 'value', name: '蒸发量(mg)', min: 0, nameTextStyle: { fontSize: 11 } },
    series: Array.from({ length: 6 }, (_, i) => ({
      name: '工位' + (i + 1),
      type: 'line',
      showSymbol: false,
      data: curveSeries[i],
      color: COLORS[i],
      lineStyle: { width: 1.5 }
    }))
  }
}

// ============================================================
// 生命周期 / keep-alive
// ============================================================

function pauseAll() {
  clearTestTimeout()
  stopLoop()
  stopSimTest()
}

onBeforeUnmount(() => {
  navigator.serial?.removeEventListener('disconnect', onPortDisconnect)
  pauseAll()
  _close(portObj.value).catch(() => { })
  portObj.value = null
})
// 不做 keep-alive 切走暂停: 后台实例继续读串口/仿真/计时, 只有关标签(onBeforeUnmount)才停
</script>

<style scoped>
/* 容器/骨架(.allContainer / .main)、卡片内边距、el-form-item 间距、table 下边距
   一律见 src/assets/css/instrument-panel.css —— 那些是 5 个仪器页逐字相同的部分。 */
* { box-sizing: border-box; }
.allContainer { overflow: auto; }
.left-panel { width: 24%; min-width: 250px; max-width: 330px; display: flex; flex-direction: column; gap: 10px; overflow-y: auto; flex-shrink: 0; }
.right-panel { flex: 1; display: flex; flex-direction: column; gap: 12px; min-width: 0; overflow: auto; }
/* 面板是 flex 列, 卡片的 flex-shrink 默认是 1 —— 内容比面板高时卡片被压扁, 而
   .el-card__body 自带 overflow:auto, 卡内就冒出一条滚动条。
   给卡片 flex-shrink:0 让它们保持内容高度, 溢出交给面板自己的 overflow
   (.left-panel 是 overflow-y:auto, .right-panel 是 overflow:auto, 本来就有),
   卡内不再出现滚动条。 */
.left-panel > .el-card, .right-panel > .el-card { flex-shrink: 0; }

/* 卡片标题: 不叫 card-header, 那个类名 bootstrap 也有 */
.ctitle { font-size: 13px; font-weight: 600; color: #2b3a4a; display: flex; align-items: center; gap: 6px; }
.ctitle .el-icon { color: #409eff; }
/* 标题右侧的状态 tag 顶到最右 */
.push-r { margin-left: auto; }

.lbl { font-size: 12px; color: #666; font-weight: 500; white-space: nowrap; }
/* 一个 form-item 里并排的控件(波特率+仿真 / 数值+单位 / 温湿度两格) */
.pair { display: flex; align-items: center; gap: 4px; width: 100%; min-width: 0; }
.env-row { display: flex; gap: 8px; width: 100%; }
.env-cell { flex: 1; min-width: 0; display: flex; align-items: center; gap: 4px; }
.repno { display: flex; align-items: center; flex-wrap: wrap; gap: 2px; width: 100%; min-width: 0; }
.repno :deep(.el-input), .repno :deep(.el-select) { flex: 1 1 auto; }

/* 状态行: 固定短状态用 el-tag, 动态长文本(状态提示/RX 原始帧)仍是纯文字 */
.st { font-size: 11px; color: #666; display: flex; align-items: center; gap: 4px; margin-top: 6px; word-break: break-all; line-height: 1.4; }
.st.raw { color: #909399; }
.btn-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
.btn-grid .el-button { margin: 0; }
.grid6 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 4px; justify-items: center; width: 100%; }
.grid6 :deep(.el-checkbox) { margin-right: 0; }

.stat-grid { display: grid; grid-template-columns: repeat(6, 1fr); gap: 6px; }
.stat-cell { background: #f7f8fa; border-radius: 6px; padding: 6px 4px; text-align: center; }
.stat-cell .lbl { font-size: 11px; color: #909399; }
.stat-cell .val { font-size: 13px; font-weight: 600; color: #2b3a4a; font-family: Consolas, monospace; }
:deep(.el-tabs__header) { margin-bottom: 6px; }
/* 历史报告合并提示: 跟在合并按钮右边的一句说明 */
.combine-hint { font-size: 12px; color: #909399; margin-left: 8px; }
</style>
