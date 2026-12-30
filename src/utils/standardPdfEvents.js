const EVENT_NAME = 'standard-pdf-changed';
const CHANNEL_NAME = 'standard-pdf';

let channel = null;
try {
  if (typeof BroadcastChannel !== 'undefined') {
    channel = new BroadcastChannel(CHANNEL_NAME);
  }
} catch (e) {
  channel = null;
}

/** Standard PDF 管理页发生上传/删除等变更时通知其他页面刷新 */
export function notifyStandardPdfChanged() {
  window.dispatchEvent(new CustomEvent(EVENT_NAME));
  try {
    channel?.postMessage('changed');
  } catch (e) {
    // BroadcastChannel 不可用时忽略，同窗口事件仍生效
  }
}

/** 订阅 Standard PDF 变更通知，返回取消订阅函数 */
export function onStandardPdfChanged(handler) {
  const onWindowEvent = () => handler();
  const onChannelMessage = () => handler();

  window.addEventListener(EVENT_NAME, onWindowEvent);
  if (channel) {
    channel.addEventListener('message', onChannelMessage);
  }

  return () => {
    window.removeEventListener(EVENT_NAME, onWindowEvent);
    if (channel) {
      channel.removeEventListener('message', onChannelMessage);
    }
  };
}
