<template>
  <el-dialog v-model="visible"
             title="MMT 校准与修正系数"
             width="560px"
             :close-on-click-modal="false"
             @open="loadConfig">
    <el-tabs v-model="tab" size="small">

      <!-- 转速校正：0x52 + [1, 高, 低] -->
      <el-tab-pane label="转速" name="speed">
        <el-form label-width="120px" size="small" @submit.prevent>
          <el-form-item label="目标转速">
            <el-input-number v-model="speed" :min="0" :max="65535" :precision="0"
                             controls-position="right" style="width:160px"/>
          </el-form-item>
        </el-form>
        <div class="hint">原软件只收整数（0–65535）。下发后请到测试台查看校正结果。</div>
        <div class="actions">
          <el-button type="primary" size="small" :disabled="!canSend" :loading="busy" @click="doSpeed">
            下发转速校正
          </el-button>
        </div>
      </el-tab-pane>

      <!-- 零位校正：0x53 -->
      <el-tab-pane label="零位" name="zero">
        <div class="hint">零位校正前请确认仪器内无样品、盖板处于校正状态。指令下发后立即生效。</div>
        <div class="actions">
          <el-button type="primary" size="small" :disabled="!canSend" :loading="busy" @click="doZero">
            执行零位校正
          </el-button>
        </div>
      </el-tab-pane>

      <!-- 通道校正：0x54 -->
      <el-tab-pane label="通道" name="channel">
        <div class="hint">通道校正只做一次；校准标准件（或空载状态）按仪器说明书摆放。</div>
        <div class="actions">
          <el-button type="primary" size="small" :disabled="!canSend" :loading="busy" @click="doChannel">
            执行通道校正
          </el-button>
        </div>
      </el-tab-pane>

      <!-- 修正系数：0x56 + [1, 上×100, 下×100]，另存配置 -->
      <el-tab-pane label="修正系数" name="coefficient">
        <el-form label-width="120px" size="small" @submit.prevent>
          <el-form-item label="浸水面系数">
            <el-input-number v-model="coefTop" :min="0.5" :max="2.5" :step="0.01" :precision="2"
                             controls-position="right" style="width:160px"/>
          </el-form-item>
          <el-form-item label="渗水面系数">
            <el-input-number v-model="coefBottom" :min="0.5" :max="2.5" :step="0.01" :precision="2"
                             controls-position="right" style="width:160px"/>
          </el-form-item>
        </el-form>
        <div class="hint">
          范围 0.5–2.5（原软件对话框口径），帧里 ×100 只占一个字节。
          保存后只影响之后的新测试；历史记录用各自的系数快照。
        </div>
        <div class="actions">
          <el-button type="primary" size="small" :loading="busy" @click="doCoefficient">
            {{ props.connected ? '保存并下发' : '保存（未连接仪器）' }}
          </el-button>
        </div>
      </el-tab-pane>
    </el-tabs>

    <div class="meta">
      <span>当前配置：浸水面 {{ fmt(config?.topCoefficient) }} · 渗水面 {{ fmt(config?.bottomCoefficient) }}</span>
      <span>最近保存：{{ config?.updatedBy || '-' }} {{ ts(config?.updatedAt) }}</span>
    </div>
    <div class="meta">
      <span>最近下发帧：<code>{{ lastHex || '-' }}</code></span>
      <span v-if="!props.connected" class="warn">未连接仪器，只能保存配置，不能下发</span>
    </div>

    <template #footer>
      <el-button size="small" @click="visible = false">关闭</el-button>
    </template>
  </el-dialog>
</template>

<script setup>
import { ref, computed, inject, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'

// 仅为满足 vue/multi-word-component-names
defineOptions({ name: 'MmtCalibrationDialog' })

const api = inject('request')
const userAuth = inject('userAuthStore')

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  connected: { type: Boolean, default: false }
})
const emit = defineEmits(['update:modelValue', 'send', 'saved'])

const visible = computed({
  get: () => props.modelValue,
  set: v => emit('update:modelValue', v)
})

const tab = ref('speed')
const config = ref(null)
const speed = ref(null)
const coefTop = ref(0.65)
const coefBottom = ref(0.75)
const busy = ref(false)
const lastHex = ref('')

const canSend = computed(() => props.connected)

async function loadConfig() {
  lastHex.value = ''
  try {
    const res = await api.get('/Mmt/config')
    const body = res.data
    if (!body?.isSuccess) {
      ElMessage.error(body?.error || '读取修正系数失败')
      return
    }
    config.value = body.value
    if (body.value?.topCoefficient != null) coefTop.value = body.value.topCoefficient
    if (body.value?.bottomCoefficient != null) coefBottom.value = body.value.bottomCoefficient
  } catch (e) {
    ElMessage.error('网络错误: ' + (e.message || '读取修正系数失败'))
  }
}

/** 调后端生成指令帧，再把字节数组交给父页面写串口 */
async function calibrate(payload, okText) {
  busy.value = true
  try {
    const res = await api.post('/Mmt/calibrate', payload)
    const body = res.data
    if (!body?.isSuccess) {
      ElMessage.error(body?.error || '生成校准指令失败')
      return false
    }
    lastHex.value = body.value?.hex || ''
    emit('send', body.value?.bytes || [])
    ElMessage.success(okText)
    return true
  } catch (e) {
    ElMessage.error('网络错误: ' + (e.message || '下发失败'))
    return false
  } finally {
    busy.value = false
  }
}

async function doSpeed() {
  const v = Number(speed.value)
  if (!Number.isInteger(v) || v < 0 || v > 65535) {
    ElMessage.warning('请输入 0–65535 的整数转速')
    return
  }
  await calibrate({ mode: 'speed', speed: v }, '转速校正指令已下发')
}

async function confirmAndSend(message, payload, okText) {
  try {
    await ElMessageBox.confirm(message, '确认', {
      confirmButtonText: '已确认，下发',
      cancelButtonText: '取消',
      type: 'warning'
    })
  } catch (_) {
    return
  }
  await calibrate(payload, okText)
}

function doZero() {
  confirmAndSend(
    '零位校正会改写仪器零位基准。请确认仪器内无样品、盖板处于校正状态。',
    { mode: 'zero' },
    '零位校正指令已下发'
  )
}

function doChannel() {
  confirmAndSend(
    '通道校正会改写六路传感器基准。请按仪器说明书摆好校准状态。',
    { mode: 'channel' },
    '通道校正指令已下发'
  )
}

async function doCoefficient() {
  const top = Number(coefTop.value)
  const bottom = Number(coefBottom.value)
  if (!Number.isFinite(top) || !Number.isFinite(bottom) || top < 0.5 || top > 2.5 || bottom < 0.5 || bottom > 2.5) {
    ElMessage.warning('修正系数范围为 0.5–2.5')
    return
  }

  busy.value = true
  try {
    // 先落库（后端约定）：系数是配置，下发失败也不该丢配置
    const save = await api.put('/Mmt/config', {
      topCoefficient: top,
      bottomCoefficient: bottom,
      updatedBy: userAuth?.user || ''
    })
    const saved = save.data
    if (!saved?.isSuccess) {
      ElMessage.error(saved?.error || '保存修正系数失败')
      return
    }
    config.value = saved.value
    emit('saved', saved.value)

    if (!props.connected) {
      ElMessage.success('修正系数已保存（未连接仪器，未下发）')
      return
    }

    await calibrate({ mode: 'coefficient', topCoefficient: top, bottomCoefficient: bottom },
      '修正系数已保存并下发')
  } catch (e) {
    ElMessage.error('网络错误: ' + (e.message || '保存失败'))
  } finally {
    busy.value = false
  }
}

// 每次打开都回到第一个页签，避免上次停在系数页造成误操作
watch(() => props.modelValue, v => { if (v) tab.value = 'speed' })

function fmt(v) {
  const n = Number(v)
  return v == null || !Number.isFinite(n) ? '-' : n.toFixed(2)
}

function ts(s) {
  if (!s) return '-'
  const d = new Date(s)
  if (Number.isNaN(d.getTime())) return '-'
  const p = n => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`
}
</script>

<style scoped>
.hint {
  color: #909399;
  font-size: 12px;
  line-height: 1.6;
  margin-bottom: 8px;
}

.actions {
  margin-top: 4px;
}

.meta {
  margin-top: 10px;
  color: #909399;
  font-size: 12px;
  display: flex;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.meta code {
  color: #606266;
  word-break: break-all;
}

.warn {
  color: #e6a23c;
}
</style>
