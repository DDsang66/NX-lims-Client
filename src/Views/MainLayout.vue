<template>
  <el-container style="width: 100vw;height: 100vh;display: flex;flex-direction: column">
    <el-header style="height: 8%;border-bottom: 1px solid #dcdfe6;">
      <div style="display: flex;align-items: center;width: 100%;height: 100%;">
        <img src="@/assets/img/NX-lims logo-b.png" alt="logo" style="object-fit: contain;max-height: 100%;">
        <div style="height: 100%;margin-left: auto;display: flex;align-items: center;">
          <span style="margin-left: 5px">{{userAuth.user}}</span>
          <el-popover placement="bottom"
                      :width="100"
                      :popper-style="{ minWidth: '100px'}"
                      @hide="xiaJianTou=true"
                      trigger="click">
            <div style="display: flex;flex-direction: column">
              <!--            <el-link :underline="false" @click="geRenZiLiaoKuang=true">个人资料</el-link>-->
              <el-link underline='never' @click="openChangePassword" style="font-size: 18px">修改密码</el-link>
              <!--              <el-link underline='never' @click="logOut" style="font-size: 18px">退出登录</el-link>-->
            </div>
            <template #reference>
              <span style="margin-left: 5px">
                <el-icon style="margin-left: 2px;font-size: 15px"
                         v-show="xiaJianTou"
                         @click="xiaJianTou=false"><ArrowDown /></el-icon>
                <el-icon style="margin-left: 2px;
                   font-size: 15px"
                         @click="xiaJianTou=true"
                         v-show="!xiaJianTou"><ArrowUp /></el-icon>
              </span>
            </template>
          </el-popover>
          <div @click="changeLanguage" style="height: 30%">
            <img src="/src/assets/svg/中英切换_英.svg" style="margin:auto;height: 100%;width: auto" v-show="locale==='English'" alt="" />
            <img src="/src/assets/svg/中英切换_中.svg" style="margin:auto;height: 100%;width: auto" v-show="locale==='Chinese'" alt="" />
          </div>
          <img src="/src/assets/svg/退出登录.svg" style="margin-left: 5px;height: 30%;width: auto" alt="" @click="logOut" />
        </div>
      </div>
    </el-header>
    <el-container style="width: 100%;flex: 1;min-height: 0">
      <!-- [修改] 侧边栏宽度动态绑定，添加 collapse 过渡效果 -->
      <el-aside :width="isCollapse ? '64px' : '225px'" style="height: 100%; transition: width 0.3s;">
        <el-menu class="sidebar-menu"
                 mode="vertical"
                 background-color="white"
                 text-color="#333"
                 active-text-color="#409eff"
                 default-active="/main/Home"
                 :collapse="isCollapse"
                 :collapse-transition="false"
                 @select="onMenuSelect"
                 style="height: 100%">

          <!-- [新增] 折叠/展开 按钮 -->
          <div style="height: 50px; display: flex; align-items: center; justify-content: center; cursor: pointer; border-bottom: 1px solid #e6e6e6;" @click="toggleSidebar">
            <el-icon v-if="!isCollapse" style="font-size: 20px;"><Fold /></el-icon>
            <el-icon v-else style="font-size: 20px;"><Expand /></el-icon>
          </div>

          <el-menu-item index="/main/Home">
            <el-icon><HomeFilled /></el-icon>
            <span>Home</span>
          </el-menu-item>


          <!-- Order 菜单 -->
          <el-sub-menu index="2" v-if="hasBigPower('Order')">
            <template #title>
              <el-icon><Document /></el-icon>
              <span>Order Management</span>
            </template>
            <el-menu-item index="/main/OrderReporting" v-if="hasPower('OrderReporting')">
              <span>Order Reporting</span>
            </el-menu-item>
            <el-menu-item index="/main/OrderSummary" v-if="hasPower('OrderSummary')">
              <span>Order Summary</span>
            </el-menu-item>
            <el-menu-item index="/main/OrderEntry" v-if="hasPower('OrderEntry')">
              <span>Order Pick Up</span>
            </el-menu-item>
            <el-menu-item index="/main/ReviewFinish" v-if="hasPower('Review')">
              <span>Order Check Done</span>
            </el-menu-item>
            <el-menu-item index="/main/LabOut" v-if="hasPower('LabOut')">
              <span>Order Lab Out</span>
            </el-menu-item>
            <el-menu-item index="/main/OrderView">
              <span>Order Overview</span>
            </el-menu-item>
          </el-sub-menu>

          <!-- Review 菜单 -->
          <el-sub-menu index="3" v-if="hasPower('Review')">
            <template #title>
              <el-icon><Edit /></el-icon>
              <span>Application Form Review</span>
            </template>
            <el-menu-item index="/main/Mango">
              <span>MANGO</span>
            </el-menu-item>
            <el-menu-item index="/main/CrazyLine">
              <span>Crazy Line</span>
            </el-menu-item>
            <el-menu-item index="/main/Jako">
              <span>JAKO</span>
            </el-menu-item>
            <el-menu-item index="/main/Tchibo">
              <span>Tchibo</span>
            </el-menu-item>
            <el-menu-item index="/main/Primark">
              <span>Primark</span>
            </el-menu-item>
            <el-menu-item index="/main/Kik">
              <span>KiK</span>
            </el-menu-item>
            <el-menu-item index="/main/Pep&co">
              <span>Pepco</span>
            </el-menu-item>
            <el-menu-item index="/main/Next">
              <span>NEXT</span>
            </el-menu-item>
            <el-menu-item index="/main/Woolworth">
              <span>Woolworth</span>
            </el-menu-item>
            <el-menu-item index="/main/LTAG">
              <span>LTAG</span>
            </el-menu-item>
            <el-menu-item index="/main/LPP">
              <span>LPP</span>
            </el-menu-item>
            <el-menu-item index="/main/Focus">
              <span>Focus</span>
            </el-menu-item>
            <el-menu-item index="/main/OVS">
              <span>OVS</span>
            </el-menu-item>
          </el-sub-menu>
          <!--          未发布的-->
          <el-sub-menu index="4" v-if="hasPower('Lab')">
            <template #title>
              <el-icon><Monitor /></el-icon>
              <span>Lab</span>
            </template>
            <el-menu-item index="/main/Review">
              <span>Review</span>
            </el-menu-item>
            <el-menu-item index="/main/LabSchedule">
              <span>Lab Schedule</span>
            </el-menu-item>
            <el-menu-item index="/main/DataSheetTask">
              <span>DataSheet Task</span>
            </el-menu-item>
            <el-menu-item index="/main/DataEditor">
              <span>Data Editor</span>
            </el-menu-item>
            <!--<el-menu-item index="/main/ExcelTry">
    <span>Work Sheet Edit</span>
  </el-menu-item>-->
            <el-menu-item index="/main/BuyerManual">
              <span>Buyer Manual</span>
            </el-menu-item>
            <!--<el-menu-item index="/main/WashLabel">
    <span>Wash Label</span>
  </el-menu-item>-->
            <el-menu-item index="/main/FiberWorkSheet">
              <span>Fiber Analysis</span>
            </el-menu-item>
            <el-menu-item index="/main/StandardPdf">
              <span>Standard PDF</span>
            </el-menu-item>
          </el-sub-menu>



          <el-sub-menu index="5" v-if="hasBigPower('LabManagement')">
            <template #title>
              <el-icon><Setting /></el-icon>
              <span>Lab Management</span>
            </template>
            <el-menu-item index="/main/StandardFamily">
              <span>Standard Family</span>
            </el-menu-item>
            <el-menu-item index="/main/StandardPage">
              <span>Standard Management</span>
            </el-menu-item>
            <el-menu-item index="/main/StandardPdfManagement">
              <span>Standard PDF Management</span>
            </el-menu-item>
            <el-menu-item index="/main/ItemConfig">
              <span>Test Item Management</span>
            </el-menu-item>
            <el-menu-item index="/main/MenuManagement">
              <span>Menu Management</span>
            </el-menu-item>
            <el-menu-item index="/main/TemplateManagement">
              <span>Template Management</span>
            </el-menu-item>
            <el-menu-item index="/main/FormulaConfig">
              <span>Formula Config</span>
            </el-menu-item>
            <el-menu-item index="/main/StructureConfig">
              <span>Structure Config</span>
            </el-menu-item>
            <el-menu-item index="/main/RuleConfig">
              <span>Rule Config</span>
            </el-menu-item>
            <el-menu-item index="/main/LogicValidation">
              <span>Logic Validation</span>
            </el-menu-item>
          </el-sub-menu>

          <!-- Equipment 子菜单 -->
          <el-sub-menu index="6" v-if="hasPower('Lab')">
            <template #title>
              <el-icon><Operation /></el-icon>
              <span>Equipment</span>
            </template>
            <el-menu-item index="/main/PhysicalWeight">
              <span>Physical Weight</span>
            </el-menu-item>
            <el-menu-item index="/main/MoistureAnalyzer">
              <span>Moisture Analyzer</span>
            </el-menu-item>
            <el-menu-item index="/main/Nf5022DryingRate">
              <span>NF5022 MoistureDryingRate</span>
            </el-menu-item>
            <el-menu-item index="/main/Aatcc201DryingRate">
              <span>AATCC 201 MoistureDryingRate</span>
            </el-menu-item>
            <el-menu-item index="/main/AbrasionResistance_RotatingDrum">
              <span>Abrasion Resistance(FW)</span>
            </el-menu-item>
            <el-menu-item index="/main/YarnCount">
              <span>Yarn Count</span>
            </el-menu-item>
            <el-menu-item index="/main/Mmt">
              <span>MMT Moisture Management</span>
            </el-menu-item>
          </el-sub-menu>

          <!-- Personal Center -->
          <el-menu-item index="/main/Profile">
            <el-icon><User /></el-icon>
            <span>Personal Center</span>
          </el-menu-item>
        </el-menu>
      </el-aside>
      <el-main style="height: 100%;padding: 0;display: flex;flex-direction: column;">
        <!-- 浏览器风格横向标签页栏 — 与侧边栏同行 -->
        <TabBar />
        <div style="flex:1;min-height:0;overflow:auto;padding: 20px;">
          <router-view v-slot="{ Component }">
            <!-- 不加 :max —— 缓存条目数由 include 精确约束（= 打开的标签数）；
                 加了只会在超限时按 LRU 静默卸载一个后台仪器实例，串口被悄悄关掉 -->
            <keep-alive :include="tabsStore.cachedViews">
              <component :is="wrapForInstance(Component, currentInstanceName)"
                         :key="route.fullPath" />
            </keep-alive>
          </router-view>
        </div>
        <el-dialog title="修改密码"
                   v-model="showChangePassword"
                   width="30%">
          <el-form :model="form3" label-width="80px">
            <el-form-item label="用 户">
              <span>{{form3.user}}</span>
            </el-form-item>
            <el-form-item label="旧密码">
              <el-input v-model="form3.oldPassword" style="width: 90%;" placeholder="请输入旧密码"></el-input>
            </el-form-item>
            <el-form-item label="新密码">
              <el-input :prefix-icon="Lock" v-model="form3.newPassword" style="width: 90%;" placeholder="请输入新密码" show-password></el-input>
            </el-form-item>
            <el-form-item label="新密码">
              <el-input :prefix-icon="Lock" v-model="form3.newPassword2" style="width: 90%;" placeholder="请再次输入新密码" show-password></el-input>
            </el-form-item>
          </el-form>
          <template #footer>
            <el-button @click="showChangePassword= false">取消</el-button>
            <el-button type="primary" @click="changePassword">确定</el-button>
          </template>
        </el-dialog>
      </el-main>
    </el-container>
  </el-container>
</template>
<script>
  import TabBar from '@/components/Layout/TabBar.vue'
  import { useTabsStore, instanceNameOf, resolveComponentName } from '@/stores/tabs'

  import '@/assets/css/plugins/bootstrap.min.css';
  import '@/assets/css/plugins//animate.min.css';
  import '@/assets/css/plugins/magnific-popup.css';
  import '@/assets/css/plugins/slick.css';
  import '@/assets/css/plugins/slick-theme.css';
  import '@/assets/css/plugins/ion.rangeSlider.min.css';
  import '@/assets/fonts/flaticon/flaticon.css';
  import '@/assets/css/plugins/font-awesome.min.css';
  import '@/assets/css/style.css';
  import '@/assets/css/responsive.css';
  import { inject, ref, watch, computed, h, defineComponent } from 'vue'
  import router from "@/router/index.js";
  import { useRoute } from 'vue-router'
  import { ArrowDown, ArrowUp, Lock, Fold, Expand, HomeFilled, Document, Edit, Files, Setting, User, Operation } from "@element-plus/icons-vue";
  import { useI18n } from "vue-i18n";
  import { ElMessage } from "element-plus";

  export default {
    name: 'MainLayout',
    components: {
      ArrowUp,
      ArrowDown,
      // 注册新引入的图标组件
      Fold,
      Expand,
      HomeFilled,
      Document,
      Edit,
      Files,
      Setting,
      User,
      Operation,
      TabBar
    },
    setup() {
      const { locale } = useI18n()
      const roleStore = inject('roleStore')
      const hasPower = roleStore.hasPower;
      const hasBigPower = roleStore.hasBigPower;
      const userAuth = inject('userAuthStore')
      const xiaJianTou = ref(true)
      const globalStore = inject('globalStore')
      const showChangePassword = ref(false)

      // [新增] 控制侧边栏折叠的状态
      const isCollapse = ref(false)
      const toggleSidebar = () => {
        isCollapse.value = !isCollapse.value
      }

      // 修改密码表单数据
      const form3 = ref({
        user: '',
        oldPassword: '',
        newPassword: '',
        newPassword2: '',
        id: ''
      })
      //请求
      const request = inject('request')
      const { t } = useI18n()
      /* function----------------------------------------------------------------------------------- */
      function changePassword() {
        let oldPassword = ''
        if (form3.value.oldPassword !== oldPassword) {
          return ElMessage({
            message: t('message.oldPasswordIncorrect'),
            type: "warning"
          })
        }
        if (form3.value.newPassword !== form3.value.newPassword2) {
          return ElMessage({
            message: t('message.twoPasswordInconsistent'),
            type: "warning"
          })
        }
        request.put("/zhangHao/changePassword", { id: form3.value.id, mima: form3.value.newPassword }).then(res => {
          if (res.code === 1) {
            ElMessage({
              message: res.msg,
              type: "success"
            })
            showChangePassword.value = false
            router.push("/login")
          }
        })
      }
      const openChangePassword = () => {
        form3.value.user = userAuth.user
        form3.value.id = userAuth.id
        showChangePassword.value = true
      }
      // ==================== 标签页系统 ====================
      const tabsStore = useTabsStore()
      const route = useRoute()

      // 每个实例一个 keep-alive 名：带 ?__inst=N 时是「组件名__实例号」
      const currentInstanceName = computed(() =>
        instanceNameOf(route.fullPath, resolveComponentName(route))
      )

      // 按名字记忆化包装组件。keep-alive 的 include 只认组件 name，
      // 靠这层包装才能精确到实例 —— 关掉哪个标签就卸载哪个实例。
      // 同一实例多次渲染必须拿到同一个组件类型，否则缓存会散掉。
      const wrappers = new Map()
      function wrapForInstance(Component, name) {
        if (!Component || !name) return Component
        if (wrappers.has(name)) return wrappers.get(name)
        const Wrapped = defineComponent({
          name,
          inheritAttrs: false,
          setup(_, { attrs, slots }) {
            return () => h(Component, attrs, slots)
          },
        })
        wrappers.set(name, Wrapped)
        return Wrapped
      }

      // 侧边栏点击：singleton / affix 页复用已有标签，其余每次点都新开一个实例
      function onMenuSelect(index) {
        const target = router.resolve(index)
        if (!target.matched.length) return router.push(index)
        const meta = target.meta || {}    //防御性兜底
        //页面标记为「单例」或「固定」时，fullPath 不带 __inst，一定命中已有标签，只激活不新建。
        if (meta.singleton || meta.affix) return router.push(index)
        //普通页面：每次都新开一个实例，fullPath 带 ?__inst=N，避免命中已有标签。
        router.push({ path: index, query: { __inst: tabsStore.nextInstSeq() } })
      }

      // 初始化 Home 标签页 + 当前页。必须在 setup 里同步执行，不能放 onMounted：
      // 否则首屏渲染时 cachedViews 还是空的，组件会以「无包装的原始类型」挂载，
      // 之后再换成包装组件 → Vue 判为不同节点 → 卸载重挂，页面闪一次、onMounted 跑两遍。
      tabsStore.addTab({ path: '/main/Home', fullPath: '/main/Home', name: 'Home', meta: { affix: true } })
      if (route.path !== '/main/Home') {
        tabsStore.addTab(route)
      }

      // 监听路由 fullPath 变化，自动添加/激活标签页
      // note: 必须用 fullPath —— 同一页面的两个实例 path 相同，只有 fullPath 能区分
      watch(
        () => route.fullPath,
        () => {
          tabsStore.addTab(route)
        }
      )

      const logOut = async () => {
        userAuth.clearTokens();
        tabsStore.resetTabs();
        router.push('/Login');
      }
      const changeLanguage = () => {
        locale.value = locale.value === 'English' ? 'Chinese' : 'English'
      }
      return {
        locale,
        userAuth,
        xiaJianTou,
        logOut,
        changeLanguage,
        globalStore,
        hasPower,
        hasBigPower,
        openChangePassword,
        showChangePassword,
        form3,
        changePassword,
        Lock,
        // [新增] 返回折叠相关的状态和方法
        isCollapse,
        toggleSidebar,
        // 标签页系统
        tabsStore,
        route,
        currentInstanceName,
        wrapForInstance,
        onMenuSelect
      }
    }
  };
</script>
<style scoped>
  html, body {
    height: 100%;
    margin: 0;
  }

  #app {
    display: flex;
    flex-direction: column;
    min-height: 100vh;
  }

  /* 让主体内容占剩余空间，footer 不再被拉伸 */
  main {
    flex: 1;
  }

  /* footer 固定高度 + 全宽 + 贴底 */
  footer {
    flex-shrink: 0; /* 防止被拉伸 */
    width: 100%;
  }

  /* [新增] 侧边栏菜单样式调整 */
  .sidebar-menu:not(.el-menu--collapse) {
    width: 225px;
  }

  /* [新增] 确保折叠时图标居中 */
  .el-menu--collapse .el-menu-item span,
  .el-menu--collapse .el-sub-menu__title span {
    height: 0;
    width: 0;
    overflow: hidden;
    visibility: hidden;
    display: inline-block;
  }

  /* [新增] 确保折叠时图标居中 */
  .el-menu--collapse .el-menu-item .el-icon,
  .el-menu--collapse .el-sub-menu__title .el-icon {
    margin: 0; /* 移除默认margin，确保居中 */
    vertical-align: middle;
  }

  :deep(.sidebar-menu) {
    overflow-y: auto;
    overflow-x: hidden;
    &::-webkit-scrollbar

  {
    width: 6px;
  }

  &::-webkit-scrollbar-thumb {
    background: #e5e5e5;
    border-radius: 3px;
  }

    &::-webkit-scrollbar-thumb:hover {
      background: #d5d5d5;
    }

  &::-webkit-scrollbar-track {
    background: transparent;
  }

  }
</style>
