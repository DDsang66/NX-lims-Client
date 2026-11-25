/**
 * MMT（液态水分管理仪 DR290MMT / DR290MC）串口协议
 *
 * 全部口径来自原软件反编译源码 E:\darong195_decompiled\PrjMMT\：
 *   - 主机 → 仪器 14 字节：MainWindow.cs Start_Click / Stop_Click / BtnConn_Click，jiaozheng.cs
 *   - 仪器 → 主机 16 字节：MainWindow.cs comm_DataReceived（1884 起）
 *
 * 两处刻意与原文不同（别改回去）：
 *   1) 原软件一个读批次里只处理最后一帧（received 被反复覆盖），会丢另一表面的点；
 *      这里把缓冲里所有完整帧按顺序全部返回。
 *   2) 原软件把修正系数交叉赋给实时显示变量（App.BottmXS = 浸水面系数），是它的 bug；
 *      本模块只做编解码，不涉及系数归属。
 */

/** 主机 → 仪器 14 字节帧 */
const HOST_FRAME_LENGTH = 14
const HOST_HEAD = 0xB4
const HOST_TAIL = 0x16

/** 仪器 → 主机 16 字节帧（状态帧也补足 16 字节，统一按 16 消费） */
const DEVICE_FRAME_LENGTH = 16
const DEVICE_HEAD_STATUS = 0xA5
const DEVICE_HEAD_TOP = 0x5B
const DEVICE_HEAD_BOTTOM = 0x59

/** 原软件默认波特率（PortDialog 允许改，页面里给下拉） */
export const MMT_BAUD_RATE = 57600

/** 主机指令码 */
export const CMD = {
  online: 0x00,      // 联机
  offline: 0x7E,     // 脱机
  start: 0x0C,       // 开始测试
  stop: 0x12,        // 停止测试
  speed: 0x52,       // 转速校正 + [1, 高字节, 低字节]
  zero: 0x53,        // 零位校正
  channel: 0x54,     // 通道校正
  coefficient: 0x56  // 修正系数 + [1, 上×100, 下×100]
}

/**
 * 仪器状态帧的状态码（A5 | code | 00 | 校验 | 16）
 * 0x80 / 0xFE 的归属以 MainWindow.cs 状态分发为准：
 *   0x80 → BtnConn 变「脱机」= 联机成功；0xFE → BtnConn 变「联机」= 已脱机。
 */
export const STATUS = {
  online: 0x80,        // 联机确认（A5 80 00 25 16）
  offline: 0xFE,       // 脱机确认（A5 FE 00 A3 16）
  startRequest: 0x88,  // 仪器请求开始（设备按钮）
  startAck: 0x0C,      // 开始确认（A5 0C 00 B1 16）
  stopAck: 0x21,       // 停止确认（A5 21 00 C6 16）
  end: 0x99            // 测试结束（满 120 s 仪器自送）
}

const STATUS_TEXT = {
  [STATUS.online]: '仪器已联机',
  [STATUS.offline]: '仪器已脱机',
  [STATUS.startRequest]: '仪器请求开始',
  [STATUS.startAck]: '仪器确认开始',
  [STATUS.stopAck]: '仪器确认停止',
  [STATUS.end]: '仪器测试结束'
}

export function statusText(code) {
  return STATUS_TEXT[code] || `未知状态 0x${Number(code).toString(16).toUpperCase()}`
}

/**
 * 构造 14 字节主机帧：B4 | cmd | len | payload… | checksum | 16 | 00…
 * checksum = 前 3+len 个字节之和 & 0xFF
 */
export function buildFrame(cmd, payload = []) {
  const frame = new Uint8Array(HOST_FRAME_LENGTH)
  frame[0] = HOST_HEAD
  frame[1] = cmd & 0xFF
  frame[2] = payload.length
  payload.forEach((b, i) => { frame[3 + i] = b & 0xFF })

  let sum = 0
  for (let i = 0; i < 3 + payload.length; i++) sum += frame[i]
  frame[3 + payload.length] = sum & 0xFF
  frame[4 + payload.length] = HOST_TAIL

  return frame
}

/** 字节数组 → 大写十六进制串（无分隔），用于对话框里对账 */
export function toHex(bytes) {
  return Array.from(bytes, b => (b & 0xFF).toString(16).padStart(2, '0')).join('').toUpperCase()
}

/**
 * 半帧缓冲解析器。
 *
 * push(bytes) 返回本次切出的完整帧数组：
 *   { kind: 'data', surface: 'top'|'bottom', timeSec, r1..r6, radius }
 *   { kind: 'status', code }
 *
 * 分帧规则逐字照原软件：非帧头字节丢 1 个；不足 16 字节等下一批；
 * 校验失败整帧丢 16 个（原文如此，别改成丢 1 个）。
 */
export function createFrameParser() {
  let buffer = []

  function checksumOk(frame) {
    if (frame[0] === DEVICE_HEAD_STATUS) {
      // 状态帧：第 3 字节 = 前 3 字节和，第 4 字节固定 0x16
      return frame[3] === ((frame[0] + frame[1] + frame[2]) & 0xFF) && frame[4] === HOST_TAIL
    }
    // 数据帧：第 15 字节 = 前 15 字节和
    let sum = 0
    for (let i = 0; i < 15; i++) sum += frame[i]
    return frame[15] === (sum & 0xFF)
  }

  function decode(frame) {
    if (frame[0] === DEVICE_HEAD_STATUS) {
      return { kind: 'status', code: frame[1] }
    }

    const word = i => (frame[i] << 8) | frame[i + 1]
    const r1 = word(1) / 10
    const r2 = word(3) / 10
    const r3 = word(5) / 10
    const r4 = word(7) / 10
    const r5 = word(9) / 10
    const r6 = word(11) / 10

    return {
      kind: 'data',
      surface: frame[0] === DEVICE_HEAD_TOP ? 'top' : 'bottom',
      timeSec: word(13) / 100,   // uint16 × 0.01 s，写成 /100 避免 0.01 乘法引入的末位噪声
      r1, r2, r3, r4, r5, r6,
      radius: radiusLevel(r1, r2, r3, r4, r5, r6)
    }
  }

  function drain() {
    const frames = []

    while (buffer.length >= 4) {
      const head = buffer[0]
      if (head !== DEVICE_HEAD_STATUS && head !== DEVICE_HEAD_TOP && head !== DEVICE_HEAD_BOTTOM) {
        buffer.shift()
        continue
      }
      if (buffer.length < DEVICE_FRAME_LENGTH) break

      if (!checksumOk(buffer)) {
        buffer.splice(0, DEVICE_FRAME_LENGTH)
        continue
      }

      const frame = buffer.slice(0, DEVICE_FRAME_LENGTH)
      buffer.splice(0, DEVICE_FRAME_LENGTH)
      frames.push(decode(frame))
    }

    return frames
  }

  return {
    push(bytes) {
      for (const b of bytes) buffer.push(b & 0xFF)
      return drain()
    },
    reset() {
      buffer = []
    }
  }
}

/** 最高的非零环档位（1–6），全零为 0。仅用于界面显示，指标由后端自己算。 */
export function radiusLevel(r1, r2, r3, r4, r5, r6) {
  if (r6 > 0) return 6
  if (r5 > 0) return 5
  if (r4 > 0) return 4
  if (r3 > 0) return 3
  if (r2 > 0) return 2
  if (r1 > 0) return 1
  return 0
}
