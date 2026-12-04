import { createRouter, createWebHashHistory } from "vue-router";
import AppShell from "@/shared/AppShell.vue";
import { useDemoStore } from "@/domain/store";
import { useAccessStore } from "@/shared/access";
import { navigation } from "@/shared/navigation";
import { portal, portalName, roleBelongsToPortal } from "@/shared/portal";

const router = createRouter({
  history: createWebHashHistory(import.meta.env.BASE_URL),
  routes: [
    { path: "/login", component: () => import("@/views/LoginView.vue"), meta: { title: "登录" } },
    {
      path: "/",
      component: AppShell,
      children: [
        { path: "", redirect: "/login" },
        { path: "overview", component: () => import("@/views/OverviewView.vue"), meta: { title: "工作台" } },
        { path: "suppliers", component: () => import("@/views/SupplierListView.vue"), meta: { title: "供应商名录" } },
        { path: "suppliers/:id", component: () => import("@/views/ProfileView.vue"), meta: { title: "供应商档案" } },
        { path: "my/profile", component: () => import("@/views/ProfileView.vue"), meta: { title: "我的资料" } },
        { path: "my/contacts", component: () => import("@/views/ContactsView.vue"), meta: { title: "联系人" } },
        { path: "qualifications", component: () => import("@/views/QualificationsView.vue"), meta: { title: "资质证照" } },
        { path: "brands", component: () => import("@/views/BrandCatalogView.vue"), meta: { title: "品牌档案" } },
        { path: "categories", component: () => import("@/views/CategoryCatalogView.vue"), meta: { title: "商品分类" } },
        { path: "products", component: () => import("@/views/ProductCatalogView.vue"), meta: { title: "商品信息管理" } },
        { path: "catalog/products", component: () => import("@/views/ProductCatalogView.vue"), meta: { title: "商品资料查询" } },
        { path: "catalog/inventory", component: () => import("@/views/SupplierInventoryView.vue"), meta: { title: "供应商库存查询" } },
        { path: "catalog/sales", component: () => import("@/views/SupplierSalesView.vue"), meta: { title: "供应商销量查询" } },
        { path: "brand-qualifications", component: () => import("@/views/BrandQualificationsView.vue"), meta: { title: "品牌资质" } },
        { path: "accounts", component: () => import("@/views/AccountsView.vue"), meta: { title: "账号管理" } },
        { path: "reviews", component: () => import("@/views/ReviewsView.vue"), meta: { title: "资料审核" } },
        { path: "orders/receipts", component: () => import("@/views/PurchaseOrdersView.vue"), meta: { title: "采购订单接收" } },
        { path: "orders/suggestions", component: () => import("@/views/PurchaseSuggestionsView.vue"), meta: { title: "采购建议" } },
        { path: "orders/delivery", component: () => import("@/views/DeliveryView.vue"), meta: { title: "发货与收货" } },
        { path: "orders/returns", component: () => import("@/views/PurchaseReturnsView.vue"), meta: { title: "采购退货" } },
        { path: "orders/settlement", component: () => import("@/views/OrderSettlementView.vue"), meta: { title: "订退单结算查询" } },
        { path: "inventory/ledger", component: () => import("@/views/InventoryLedgerView.vue"), meta: { title: "库存总账" } },
        { path: "inventory/movements", component: () => import("@/views/InventoryMovementView.vue"), meta: { title: "库存变动流水" } },
        { path: "inventory/counts", component: () => import("@/views/InventoryCountView.vue"), meta: { title: "库存盘点" } },
        { path: "inventory/adjustments", component: () => import("@/views/InventoryAdjustmentView.vue"), meta: { title: "库存调整" } },
        { path: "inventory/waste", component: () => import("@/views/InventoryWasteView.vue"), meta: { title: "报损管理" } },
        { path: "inventory/alerts", component: () => import("@/views/InventoryAlertsView.vue"), meta: { title: "库存预警" } },
        { path: "inventory/transfers", component: () => import("@/views/TransferWorkflowView.vue"), meta: { title: "调拨单管理" } },
        { path: "inventory/transfers/outbound", component: () => import("@/views/TransferWorkflowView.vue"), meta: { title: "调拨出库" } },
        { path: "inventory/transfers/inbound", component: () => import("@/views/TransferWorkflowView.vue"), meta: { title: "调拨收货" } },
        { path: "inventory/transfers/ledger", component: () => import("@/views/TransferLedgerView.vue"), meta: { title: "调拨库存流水" } },
        { path: "finance/statements", component: () => import("@/views/StatementsView.vue"), meta: { title: "对账单查询" } },
        { path: "settings/roles", component: () => import("@/views/RolePermissionsView.vue"), meta: { title: "角色与菜单权限" } },
        { path: "settings/password", component: () => import("@/views/PasswordView.vue"), meta: { title: "修改密码" } },
        ...navigation.filter(item => item.status === "planned" || item.status === "designing").map(item => ({ path: item.path.slice(1), component: () => import("@/views/PlannedView.vue"), meta: { title: item.title } }))
      ]
    },
    { path: "/:pathMatch(.*)*", redirect: "/overview" }
  ]
});

router.beforeEach(to => {
  if (portal === "psi" && to.path === "/catalog/products") return "/products";
  if (portal === "scc" && to.path === "/products") return "/catalog/products";
  document.title = `${String(to.meta.title || "工作台")} · 海纳 ${portalName}`;
  const role = useDemoStore().role;
  if (to.path === "/login") return;
  if (!roleBelongsToPortal(role)) return "/login";
  const menuPath = to.path.startsWith("/suppliers/") ? "/suppliers" : to.path;
  if (!useAccessStore().canVisit(role, menuPath)) return "/overview";
});
export default router;
