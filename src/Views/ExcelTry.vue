<template>
  <div class="containerExcel">
    <!-- 左侧 80% 区域 -->
    <div class="left-panel">
      <!-- 原来的表单区域 -->
      <div class="search-form">
        <h2>Work Sheet</h2>
        <el-form inline>
          <el-form-item>
            <template #label>
              <div style="font-weight: bolder">Buyer</div>
            </template>
            <el-input style="width: 100px" v-model="buyer"></el-input>
          </el-form-item>
          <el-form-item>
            <template #label>
              <div style="font-weight: bolder">ReportNo.</div>
            </template>
            <el-input v-model="reportNums.data1" style="width: 50px;" :size="size" disabled></el-input>
            <el-select v-model="reportNums.data2"
                       filterable
                       :size="size"
                       style="width: 80px;">
              <el-option value="405.">405.</el-option>
              <el-option value="441.">441.</el-option>
            </el-select>
            <el-select v-model="reportNums.data3"
                       :size="size"
                       filterable
                       style="width: 75px;">
              <el-option :value="(twoDigitYear + 1)+'.'"></el-option>
              <el-option :value="twoDigitYear+'.'"></el-option>
              <el-option :value="twoDigitYear-1+'.'"></el-option>
            </el-select>
            <el-input v-model="reportNums.data4" style="width: 80px;" :size="size" @keydown="data4Keydown" @blur="data4Blur"></el-input>
            <el-input v-model="reportNums.data5" style="width: 60px;" :size="size"></el-input>
          </el-form-item>
          <el-form-item>
            <template #label>
              <div style="font-weight: bolder">Group</div>
            </template>
            <el-select v-model="group"
                       style="width: 100px"
                       :size="size"
                       filterable placeholder="">
              <!--                自定义头部-->
              <el-option value="Phy" label="Physics"></el-option>
              <el-option value="Wet">Wet</el-option>
              <!--              <el-option value="Fiber">Fiber</el-option>-->
              <!--              <el-option value="Flam">Flam</el-option>-->
            </el-select>
            <el-button @click="loadDocument" style="margin-left: 10px" :disabled="loading">
              {{ loading ? '加载中...' : '获取 Excel' }}
            </el-button>
            <el-button @click="saveToSystem"
                       type="success"
                       :disabled="!isDocumentChanged">
              保存到系统
            </el-button>
          </el-form-item>
        </el-form>
      </div>

      <!-- 编辑器区域 -->
      <div class="editor-container">
        <!-- 默认显示的 Work Area -->
        <div v-if="!onlyofficeEditor" class="work-areaExcel">
          <h2>Work Area</h2>
        </div>
        <!-- OnlyOffice 编辑器容器 -->
        <div id="onlyoffice-editor" v-show="onlyofficeEditor"></div>
      </div>
    </div>

    <!-- 右侧 20% 区域 -->
    <div class="right-panel">
      <!-- 用户列表区域 (15%) -->
      <div class="user-list">
        <h3 class="user-list-title">Collaborators</h3>
        <div class="user-avatars">
          <div v-for="(user, index) in collaborators" :key="index" class="user-avatar">
            <el-avatar :src="user.avatar" :size="40" :title="user.name"></el-avatar>
          </div>
          <!-- 添加更多用户的按钮 -->
          <div class="add-user" @click="addUser">
            <el-icon :size="20"><Plus /></el-icon>
          </div>
        </div>
        <div class="editing-status">
          <small>{{ editingUser }} is editing.</small>
        </div>
      </div>
      <!-- 功能切换区域 (剩余区域) -->
      <div class="function-tabs">
        <el-tabs v-model="activeTab" type="border-card" class="full-height-tabs">
          <el-tab-pane label="Edit History" name="history">
            <div class="tab-content">
              <div class="history-tree">
                <div v-for="(item, index) in editHistory" :key="index" class="history-item">
                  <div class="history-dot"></div>
                  <div class="history-content">
                    <div class="history-user">{{ item.user }}</div>
                    <div class="history-time">{{ item.time }}</div>
                    <div class="history-action">{{ item.action }}</div>
                  </div>
                  <div v-if="index < editHistory.length - 1" class="history-line"></div>
                </div>
              </div>
            </div>
          </el-tab-pane>
          <el-tab-pane label="Chat" name="chat">
            <div class="tab-content">
              <div class="chat-container">
                <div class="chat-messages">
                  <div v-for="(msg, index) in chatMessages" :key="index"
                       :class="['chat-message', msg.isCurrentUser ? 'message-right' : 'message-left']">
                    <div class="message-avatar">
                      <el-avatar :src="msg.avatar" :size="30"></el-avatar>
                    </div>
                    <div class="message-content">
                      <div class="message-user">{{ msg.user }}</div>
                      <div class="message-text">{{ msg.text }}</div>
                      <div class="message-time">{{ msg.time }}</div>
                    </div>
                  </div>
                </div>
                <div class="chat-input">
                  <el-input v-model="newMessage"
                            placeholder="输入消息..."
                            @keyup.enter="sendMessage"></el-input>
                  <el-button type="primary" @click="sendMessage">发送</el-button>
                </div>
              </div>
            </div>
          </el-tab-pane>
          <el-tab-pane label="Comments" name="comments">
            <div class="tab-content">
              <div class="comments-container">
                <div class="comments-list">
                  <div v-for="(comment, index) in comments" :key="index" class="comment-item">
                    <div class="comment-avatar">
                      <el-avatar :src="comment.avatar" :size="30"></el-avatar>
                    </div>
                    <div class="comment-content">
                      <div class="comment-header">
                        <span class="comment-user">{{ comment.user }}</span>
                        <span class="comment-time">{{ comment.time }}</span>
                      </div>
                      <div class="comment-text">{{ comment.text }}</div>
                      <div class="comment-actions">
                        <el-button type="text" size="small">回复</el-button>
                        <el-button type="text" size="small">点赞</el-button>
                      </div>
                    </div>
                  </div>
                </div>
                <div class="comment-input">
                  <el-input v-model="newComment"
                            type="textarea"
                            :rows="3"
                            placeholder="添加评论..."></el-input>
                  <div class="comment-actions">
                    <el-button type="primary" @click="addComment">发布</el-button>
                  </div>
                </div>
              </div>
            </div>
          </el-tab-pane>
        </el-tabs>
      </div>

      <!-- 下半部分：手写输入区域 -->
      <div class="handwriting-wrapper">
        <HandwritingInput @input="handleHandwritingInput" ref="handwritingRef" />
      </div>

    </div>
  </div>
</template>

<script setup>
  import { computed, reactive, inject, ref, onBeforeUnmount, onMounted } from 'vue'
  import { ElMessage } from 'element-plus' 
  import { Plus } from '@element-plus/icons-vue'
  import loadOnlyOfficeScript from '@/utils/loadOnlyOffice.js'
  import HandwritingInput from '@/components/HandwritingInput.vue'

  const userStore = inject('userAuthStore')
  const isDocumentChanged = ref(false);
  const currentDocumentKey = ref('');
  const loading = ref(false)
  const request = inject('request')
  var twoDigitYear = ref(new Date().getFullYear() % 100)
  const reportNums = reactive({
    data1: '87.',
    data2: "405.",
    data3: twoDigitYear.value + '.',
    data4: '',
    data5: '.01',
  })
  const buyer = ref('')
  const reportNum = computed(() => reportNums.data1 + reportNums.data2 + reportNums.data3 + reportNums.data4 + reportNums.data5)
  const group = ref('Phy')
  //编辑器
  const onlyofficeEditor = ref(null)

  // 协作用户列表 - 模拟数据
  const collaborators = ref([
    { name: 'User 1', avatar: 'https://cube.elemecdn.com/0/88/03b0d39583f48206768a7534e55bcpng.png' },
    { name: 'User 2', avatar: 'https://cube.elemecdn.com/0/88/03b0d39583f48206768a7534e55bcpng.png' },
  ])

  // 当前正在编辑的用户
  const editingUser = ref('User 1')

  // 添加用户的方法 - 留作后续实现
  const addUser = () => {
    console.log('添加用户功能待实现')
  }

  // 当前激活的标签页
  const activeTab = ref('history')

  // 编辑历史数据 - 模拟数据
  const editHistory = ref([
    { user: 'User 1', time: '2023-05-15 14:30', action: 'changed cell A1' },
    { user: 'User 2', time: '2023-05-15 14:25', action: 'added a new sheet' },
    { user: 'User 1', time: '2023-05-15 14:20', action: 'changed cell B2' },
    { user: 'User 3', time: '2023-05-15 14:15', action: 'created and checked this file' },
  ])

  // 聊天消息数据 - 模拟数据
  const chatMessages = ref([
    { user: 'User 1', avatar: 'https://cube.elemecdn.com/0/88/03b0d39583f48206768a7534e55bcpng.png', text: 'Hello everyone, does this form need to be modified?', time: '14:30', isCurrentUser: false },
    { user: 'User 2', avatar: 'https://cube.elemecdn.com/0/88/03b0d39583f48206768a7534e55bcpng.png', text: 'Yes, there are a few places that need adjustment.', time: '14:32', isCurrentUser: false },
    { user: 'Me', avatar: 'https://cube.elemecdn.com/0/88/03b0d39583f48206768a7534e55bcpng.png', text: 'Okay, I will take care of it.', time: '14:35', isCurrentUser: true },
  ])

  // 新消息输入
  const newMessage = ref('')

  // 发送消息
  const sendMessage = () => {
    if (newMessage.value.trim() === '') return

    chatMessages.value.push({
      user: '我',
      avatar: 'https://cube.elemecdn.com/0/88/03b0d39583f48206768a7534e55bcpng.png',
      text: newMessage.value,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      isCurrentUser: true
    })

    newMessage.value = ''
  }

  // 评论数据 - 模拟数据
  const comments = ref([
    { user: 'User 1', avatar: 'https://cube.elemecdn.com/0/88/03b0d39583f48206768a7534e55bcpng.png', text: 'The standard for washing shrinkage needs to be adjusted', time: '2023-05-15 14:30' },
    { user: 'User 2', avatar: 'https://cube.elemecdn.com/0/88/03b0d39583f48206768a7534e55bcpng.png', text: 'Agreed, but some cells need to be merged.', time: '2023-05-15 14:35' },
  ])

  // 新评论输入
  const newComment = ref('')

  // 添加评论
  const addComment = () => {
    if (newComment.value.trim() === '') return

    comments.value.push({
      user: 'Me',
      avatar: 'https://cube.elemecdn.com/0/88/03b0d39583f48206768a7534e55bcpng.png',
      text: newComment.value,
      time: new Date().toLocaleString()
    })

    newComment.value = ''
  }

  //失去焦点，判断四位数
  function data4Blur() {
    //先判断为空
    if (!reportNums.data4)
      return
    //先判断数字
    if (!/^\d+$/.test(reportNums.data4)) {
      reportNums.data4 = ''
      alert('Please enter a pure number in the fourth item of the report number.')
    } else {
      //先转为数字，再转回字符串。以此去掉0
      reportNums.data4 = String(Number(reportNums.data4))
      //不到四位则补零
      if (reportNums.data4.length < 4) {
        reportNums.data4 = String(reportNums.data4).padStart(4, '0')
      }
    }
  }
  //按下enter
  function data4Keydown(e) {
    // 检测是否按下了 Enter 键
    if (e.key === 'Enter') {
      // 阻止默认行为（换行）
      e.preventDefault();
      // 让当前元素失去焦点，触发 @blur
      e.target.blur();
    }
  }



  async function loadDocument() {
    // 确保 OnlyOffice SDK 已加载，避免 DocsAPI is not defined
    await loadOnlyOfficeScript();
    if (loading.value) return
    loading.value = true

    try {
      // ✅ 在这里生成 key 和 config，确保 reportNum 有值
      const docKey = reportNum.value + '_' + Date.now()
      const res = await request.get('/worksheet/excelurl', {
        params: {
          repo: reportNum.value,
          group: group.value,
          buyer: buyer.value
        }
      })

      if (!res?.data?.value) {
        throw new Error('未获取到文件信息')
      }

      const fileInfo = res.data.value

      // ✅ 动态构建 config
      const config = {
        style: { height: '100vh' },
        document: {
          title: fileInfo.fileName,
          url: fileInfo.downloadUrl,
          fileType: 'xlsx',
          key: docKey
        },
        documentType: 'cell',
        editorConfig: {
          mode: 'edit',
          lang: 'en',
          user: { name: userStore.user },
          customization: {
            chat: false,
            comments: false,
            feedback: false,
            close: { visible: true, text: "Close file" },
            forcesave: true,
          }
        },
        callbackUrl: `http://localhost:5051/api/worksheet/save-from-url?reportNum=${reportNum.value}&key=${docKey}`,
        events: {
          onRequestClose,
          onDocumentStateChange: function (event) {
            isDocumentChanged.value = event.data
            console.log('文档状态变化:', event.data)
          },
          onError: function (event) {
            console.error('编辑器错误:', event)
          },
          onRequestSaveAs: async function (event) {
            console.log('另存为事件触发，文件URL:', event.data.url);

            try {
              // 告诉后端去下载这个文件并保存
              const response = await request.post('/worksheet/save-from-url', {
                reportNum: reportNum.value,
                fileUrl: event.data.url,
                fileName: event.data.title,
                group: group.value,
                buyer: buyer.value,
                key: currentDocumentKey.value
              });

              if (response.data.isSuccess) {
                ElMessage.success('文件已保存到系统');
                isDocumentChanged.value = false;
              } else {
                ElMessage.error('保存失败: ' + response.data.message);
              }
            } catch (error) {
              console.error('保存失败:', error);
              ElMessage.error('保存失败: ' + error.message);
            }
          },
          // ✅ 添加警告事件，查看是否有回调问题
          onWarning: function (event) {
          }
        },
      }

      // 保存当前 key，供保存按钮使用
      currentDocumentKey.value = docKey

      // 初始化编辑器
      if (onlyofficeEditor.value) {
        onlyofficeEditor.value.destroyEditor()
        onlyofficeEditor.value = null
      }

      onlyofficeEditor.value = new DocsAPI.DocEditor('onlyoffice-editor', config)

    } catch (error) {
      alert(error.message || 'document load failed')
    } finally {
      loading.value = false
    }
  }

  async function saveToSystem() {
    if (!onlyofficeEditor.value) {
      ElMessage.warning('请先加载文档');
      return;
    }

    try {
      ElMessage.info('正在准备保存...');
      // ✅ 触发另存为，会打开对话框让用户选择保存位置
      // 或者根据配置，可能直接触发 onRequestSaveAs
      onlyofficeEditor.value.serviceCommand('saveAs', {
        title: `${reportNum.value}.xlsx`,
        fileType: 'xlsx'
      });
    } catch (error) {
      console.error('保存失败:', error);
      ElMessage.error('保存失败: ' + error.message);
    }
  }

  //关闭编辑器
  function onRequestClose() {
    //由另一个标签页打开的情况
    if (window.opener) {
      window.close();
      return;
    }
    onlyofficeEditor.value.destroyEditor()
  }

  onBeforeUnmount(() => {
    if (onlyofficeEditor.value) {
      onlyofficeEditor.value.destroyEditor() // 销毁编辑器
      onlyofficeEditor.value = null
    }
  })


  const handwritingRef = ref(null)

  // 处理手写输入 - 插入到当前光标位置
  const handleHandwritingInput = (text) => {
    // 获取当前活动的输入框或编辑器
    const activeElement = document.activeElement

    // 情况1：如果是普通的input或textarea
    if (activeElement && (activeElement.tagName === 'INPUT' || activeElement.tagName === 'TEXTAREA')) {
      const start = activeElement.selectionStart
      const end = activeElement.selectionEnd
      const value = activeElement.value

      // 在光标位置插入文本
      const newValue = value.substring(0, start) + text + value.substring(end)
      activeElement.value = newValue

      // 触发input事件，以便Vue更新绑定的数据
      activeElement.dispatchEvent(new Event('input', { bubbles: true }))

      // 将光标移到插入文本的后面
      const newCursorPos = start + text.length
      activeElement.setSelectionRange(newCursorPos, newCursorPos)
      activeElement.focus()

      ElMessage.success(`已插入 "${text}"`)
      return
    }

    // 情况2：如果是OnlyOffice编辑器
    if (onlyofficeEditor.value) {
      // 使用OnlyOffice的API插入文本
      try {
        // 注意：OnlyOffice可能不支持直接插入文本，需要通过键盘事件模拟
        // 这里使用简化的方法：发送文本到编辑器
        const selection = window.getSelection()
        if (selection && selection.rangeCount > 0) {
          const range = selection.getRangeAt(0)
          const textNode = document.createTextNode(text)
          range.deleteContents()
          range.insertNode(textNode)
          // 将光标移到插入文本后面
          range.setStartAfter(textNode)
          range.collapse(true)
          selection.removeAllRanges()
          selection.addRange(range)
          ElMessage.success(`已插入 "${text}"`)
        } else {
          // 如果无法获取选區，使用clipboard API作为备选
          navigator.clipboard.writeText(text).then(() => {
            // 模拟粘贴操作（需要用户手动Ctrl+V）
            ElMessage.info('文本已复制到剪贴板，请按 Ctrl+V 粘贴到编辑器')
          })
        }
      } catch (error) {
        console.error('插入文本失败:', error)
        // 降级方案：复制到剪贴板
        navigator.clipboard.writeText(text)
        ElMessage.info('文本已复制到剪贴板，请按 Ctrl+V 粘贴到编辑器')
      }
      return
    }

    // 情况3：如果是内容可编辑的div (contenteditable)
    if (activeElement && activeElement.contentEditable === 'true') {
      const selection = window.getSelection()
      if (selection && selection.rangeCount > 0) {
        const range = selection.getRangeAt(0)
        const textNode = document.createTextNode(text)
        range.deleteContents()
        range.insertNode(textNode)
        range.setStartAfter(textNode)
        range.collapse(true)
        selection.removeAllRanges()
        selection.addRange(range)
        ElMessage.success(`已插入 "${text}"`)
      }
      return
    }

    // 默认降级方案：复制到剪贴板
    navigator.clipboard.writeText(text)
    ElMessage.info('未检测到可输入区域，文本已复制到剪贴板')
  }

</script>

<style>
  /* 全局样式，确保 html 和 body 占满整个视口 */
  html, body {
    margin: 0;
    padding: 0;
    height: 100%;
    width: 100%;
    overflow: hidden;
  }

  #app {
    height: 100%;
    width: 100%;
  }
</style>

<style scoped>
  .containerExcel {
    display: flex;
    height: 100%;
    width: 100%;
    padding: 10px; /* 添加内边距，使内容不贴边 */
    box-sizing: border-box; /* 确保内边距不会增加总宽度 */
    background-color: #f0f2f5; /* 添加浅灰色背景，使面板更突出 */
  }

  .left-panel {
    width: 80%;
    height: 100%;
    display: flex;
    flex-direction: column;
    background-color: #fff; /* 添加白色背景 */
    border-radius: 8px; /* 添加圆角 */
    box-shadow: 0 2px 12px 0 rgba(0, 0, 0, 0.1); /* 添加阴影 */
    overflow: hidden; /* 防止内容溢出圆角 */
  }

  .right-panel {
    width: 20%;
    height: 100%;
    margin-left: 10px;
    background-color: #fff;
    border-radius: 8px;
    box-shadow: 0 2px 12px 0 rgba(0, 0, 0, 0.1);
    padding: 20px;
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    gap: 10px; /* 添加间距 */
  }

  /* 用户列表 - 占上半部分 */
  .user-list {
    height: 15%; /* 调整高度，给手写板留出空间 */
    border-bottom: 1px solid #ebeef5;
    padding-bottom: 10px;
    display: flex;
    flex-direction: column;
    flex-shrink: 0; /* 防止被压缩 */
  }

  /* 手写输入区域 - 占下半部分 */
  .handwriting-wrapper {
    flex: 1; /* 占剩余空间 */
    min-height: 300px; /* 保证最小高度 */
    border-radius: 4px;
    overflow: hidden;
    border: 1px solid #ebeef5;
    background: #fff;
  }

  .search-form {
    padding: 20px;
    background-color: #fff;
    border-bottom: 1px solid #dcdfe6;
  }

  .editor-container {
    flex: 1;
    position: relative;
    width: 100%;
    height: 100%;
    overflow: hidden;
    color: #c0c4cc; /* Element UI 的辅助文本颜色，非常浅的灰色 */
  }

  .work-areaExcel {
    width: 100%;
    height: 100%;
    background-color: #f5f7fa;
    background-image: url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjAiIGhlaWdodD0iMjAiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PHBhdGggZD0iTTEgMWgydjJIMUMxeiIgZmlsbD0iI2UwZTBlMCIgZmlsbC1ydWxlPSJldmVub2RkIi8+PC9zdmc+'); /* 添加一个微妙的网格背景，让它看起来更像工作区 */
    display: flex;
    align-items: center;
    justify-content: center;
    color: #c0c4cc; /* Element UI 的辅助文本颜色，非常浅的灰色 */
    font-size: 24px;
  }

  #onlyoffice-editor {
    width: 100%;
    height: 100%;
  }

  /* 用户列表样式 */
  /*.user-list {
    height: 15%;
    border-bottom: 1px solid #ebeef5;
    padding: 10px 0;
    display: flex;
    flex-direction: column;
  }*/

  .user-list-title {
    font-size: 14px;
    color: #606266;
    margin: 0 0 10px 0;
    padding-left: 10px;
  }

  .user-avatars {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    padding: 0 10px;
    overflow-y: auto;
    max-height: calc(100% - 30px);
  }

  .user-avatar {
    display: inline-block;
  }

  .add-user {
    width: 40px;
    height: 40px;
    border-radius: 50%;
    border: 1px dashed #c0c4cc;
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    color: #909399;
    transition: all 0.3s;
  }

    .add-user:hover {
      border-color: #409eff;
      color: #409eff;
    }

  .editing-status {
    padding: 5px 10px;
    color: #909399;
    font-size: 12px;
  }

  /* 功能切换区域样式 */
  .function-tabs {
    flex: 1;
    display: flex;
    flex-direction: column;
    overflow: hidden;
    margin-top: 10px;
  }

  .full-height-tabs {
    height: 100%;
    display: flex;
    flex-direction: column;
  }

    .full-height-tabs :deep(.el-tabs__content) {
      flex: 1;
      overflow: hidden;
      display: flex;
      flex-direction: column;
    }

    .full-height-tabs :deep(.el-tab-pane) {
      height: 100%;
      overflow: hidden;
      display: flex;
      flex-direction: column;
    }

  .tab-content {
    height: 100%;
    overflow: hidden;
    display: flex;
    flex-direction: column;
  }

  /* 编辑历史样式 */
  .history-tree {
    overflow-y: auto;
    flex: 1;
    padding: 10px;
  }

  .history-item {
    position: relative;
    padding-left: 20px;
    margin-bottom: 20px;
  }

  .history-dot {
    position: absolute;
    left: 0;
    top: 5px;
    width: 10px;
    height: 10px;
    border-radius: 50%;
    background-color: #409eff;
  }

  .history-line {
    position: absolute;
    left: 4px;
    top: 15px;
    width: 2px;
    height: calc(100% - 5px);
    background-color: #e4e7ed;
  }

  .history-content {
    background-color: #f5f7fa;
    padding: 8px;
    border-radius: 4px;
  }

  .history-user {
    font-weight: bold;
    color: #303133;
  }

  .history-time {
    font-size: 12px;
    color: #909399;
    margin-top: 4px;
  }

  .history-action {
    font-size: 14px;
    color: #606266;
    margin-top: 4px;
  }

  /* 聊天界面样式 */
  .chat-container {
    display: flex;
    flex-direction: column;
    height: 100%;
  }

  .chat-messages {
    flex: 1;
    overflow-y: auto;
    padding: 10px;
  }

  .chat-message {
    display: flex;
    margin-bottom: 15px;
  }

  .message-left {
    flex-direction: row;
  }

  .message-right {
    flex-direction: row-reverse;
  }

  .message-avatar {
    flex-shrink: 0;
  }

  .message-content {
    max-width: 70%;
    margin: 0 10px;
  }

  .message-user {
    font-size: 12px;
    color: #909399;
    margin-bottom: 4px;
  }

  .message-text {
    background-color: #f5f7fa;
    padding: 8px 12px;
    border-radius: 4px;
    word-wrap: break-word;
  }

  .message-right .message-text {
    background-color: #ecf5ff;
  }

  .message-time {
    font-size: 10px;
    color: #c0c4cc;
    margin-top: 4px;
  }

  .chat-input {
    display: flex;
    padding: 10px;
    border-top: 1px solid #ebeef5;
  }

    .chat-input .el-input {
      margin-right: 10px;
    }

  /* 评论区样式 */
  .comments-container {
    display: flex;
    flex-direction: column;
    height: 100%;
  }

  .comments-list {
    flex: 1;
    overflow-y: auto;
    padding: 10px;
  }

  .comment-item {
    display: flex;
    margin-bottom: 15px;
  }

  .comment-avatar {
    flex-shrink: 0;
  }

  .comment-content {
    flex: 1;
    margin-left: 10px;
  }

  .comment-header {
    display: flex;
    justify-content: space-between;
    margin-bottom: 4px;
  }

  .comment-user {
    font-weight: bold;
    color: #303133;
  }

  .comment-time {
    font-size: 12px;
    color: #909399;
  }

  .comment-text {
    font-size: 14px;
    color: #606266;
    margin-bottom: 4px;
  }

  .comment-actions {
    display: flex;
    justify-content: flex-end;
  }

  .comment-input {
    padding: 10px;
    border-top: 1px solid #ebeef5;
  }

  .comment-actions {
    display: flex;
    justify-content: flex-end;
    margin-top: 10px;
  }
</style>




