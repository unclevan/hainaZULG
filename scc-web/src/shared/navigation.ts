import type { DemoRole } from "@/domain/types";

export const roleLabels: Record<DemoRole, string> = {
  admin: "业主管理员", reviewer: "采购审核员", finance: "业主财务人员",
  supplier: "供应商主账号", supplier_finance: "供应商财务子账号"
};
export const editableRoles: DemoRole[] = ["reviewer", "finance", "supplier", "supplier_finance"];
export const isSupplierRole = (role: DemoRole) => role === "supplier" || role === "supplier_finance";
export function roleCanOwnMenu(role: DemoRole, path: string) {
  if (path === "/brand-qualifications") return role === "supplier";
  if (path === "/brands") return role === "admin" || role === "reviewer";
  if (path === "/categories") return role === "admin" || role === "reviewer" || role === "finance";
  if (path === "/products") return role === "admin" || role === "reviewer" || role === "finance";
  if (path === "/catalog/products") return role === "supplier";
  if (path === "/catalog/inventory" || path === "/catalog/sales") return role === "admin" || role === "reviewer" || role === "finance" || role === "supplier";
  if (path === "/orders/suggestions") return role === "admin" || role === "reviewer";
  if (path === "/orders/returns") return role === "admin" || role === "reviewer" || role === "finance" || role === "supplier";
  if (path.startsWith("/inventory/transfers")) return role === "admin" || role === "reviewer";
  if (path.startsWith("/inventory/")) return role === "admin" || role === "reviewer";
  if (path === "/my/profile" || path === "/my/contacts") return role === "supplier";
  if (path === "/accounts") return role === "admin" || role === "supplier";
  if (path === "/settings/roles" || path === "/settings/notices" || path === "/settings/announcements" || path === "/settings/home-popup") return role === "admin";
  if (path === "/suppliers" || path === "/reviews") return !isSupplierRole(role);
  return true;
}

export interface NavItem {
  title: string;
  path: string;
  group: string;
  icon: string;
  description: string;
  roles: DemoRole[];
  status?: "ready" | "designing" | "planned";
}

export type MenuProgress = "developed" | "demo" | "designing" | "not-started";

// 只收录公司工程中已有对应业务页面的入口；原型可操作不代表正式工程已开发。
const developedPaths = new Set([
  "/overview", "/suppliers", "/my/profile", "/my/contacts", "/reviews", "/qualifications",
  "/brand-qualifications", "/brands", "/categories", "/accounts", "/settings/password"
]);

export function menuProgress(item: NavItem): MenuProgress {
  if (developedPaths.has(item.path)) return "developed";
  if (item.status === "designing") return "designing";
  return item.status === "ready" ? "demo" : "not-started";
}

export const menuProgressLabels: Record<MenuProgress, string> = {
  developed: "公司工程已开发", demo: "Demo 设计已完成", designing: "Demo 设计中", "not-started": "Demo 尚未设计"
};

export const navigation: NavItem[] = [
  { title: "工作台", path: "/overview", group: "工作台", icon: "House", description: "公告、通知和待办事项", roles: ["admin", "reviewer", "finance", "supplier", "supplier_finance"], status: "ready" },
  { title: "供应商名录", path: "/suppliers", group: "供应商管理", icon: "Briefcase", description: "业主侧查询和开通供应商", roles: ["admin", "reviewer"], status: "ready" },
  { title: "我的资料", path: "/my/profile", group: "供应商管理", icon: "Document", description: "查看并更新本企业资料", roles: ["supplier"], status: "ready" },
  { title: "联系人", path: "/my/contacts", group: "供应商管理", icon: "User", description: "维护本企业业务联系人", roles: ["supplier"], status: "ready" },
  { title: "资料审核", path: "/reviews", group: "供应商管理", icon: "DocumentChecked", description: "业主侧审核供应商资料", roles: ["admin", "reviewer"], status: "ready" },
  { title: "资质证照", path: "/qualifications", group: "供应商管理", icon: "Files", description: "企业资质上传、查询和到期提醒", roles: ["admin", "reviewer", "supplier"], status: "ready" },
  { title: "品牌资质", path: "/brand-qualifications", group: "供应商管理", icon: "Medal", description: "提交和维护本企业的品牌权属及供货授权", roles: ["supplier"], status: "ready" },
  { title: "品牌档案", path: "/brands", group: "商品管理", icon: "Collection", description: "维护品牌档案和处理新品牌申请", roles: ["admin", "reviewer"], status: "ready" },
  { title: "商品分类", path: "/categories", group: "商品管理", icon: "Goods", description: "查阅存量四级商品分类，供品牌资质引用", roles: ["admin", "reviewer", "finance"], status: "ready" },
  { title: "商品信息管理", path: "/products", group: "商品管理", icon: "Goods", description: "维护商品、品牌分类关联、供货关系和质检报告", roles: ["admin", "reviewer", "finance"], status: "ready" },
  { title: "商品资料查询", path: "/catalog/products", group: "资料查询", icon: "Goods", description: "查看本企业供货商品并上传商品质检报告", roles: ["supplier"], status: "ready" },
  { title: "供应商库存查询", path: "/catalog/inventory", group: "资料查询", icon: "Box", description: "PSI 查看全部并按供应商筛选；SCC 查看本企业关联商品库存", roles: ["admin", "reviewer", "finance", "supplier"], status: "ready" },
  { title: "供应商销量查询", path: "/catalog/sales", group: "资料查询", icon: "TrendCharts", description: "PSI 查看全部并按供应商筛选；SCC 查看本企业关联商品销量", roles: ["admin", "reviewer", "finance", "supplier"], status: "ready" },
  { title: "采购建议", path: "/orders/suggestions", group: "订单管理", icon: "Memo", description: "低库存与临期建议转采购订单", roles: ["admin", "reviewer"], status: "ready" },
  { title: "采购订单", path: "/orders/receipts", group: "订单管理", icon: "Tickets", description: "PSI 创建审批并下发，SCC 接收本企业订单", roles: ["admin", "reviewer", "supplier"], status: "ready" },
  { title: "发货与收货", path: "/orders/delivery", group: "订单管理", icon: "Van", description: "发货通知、分批验收与收货确认协同", roles: ["admin", "reviewer", "supplier"], status: "ready" },
  { title: "采购退货", path: "/orders/returns", group: "订单管理", icon: "Back", description: "PSI 退货审批出库，SCC 接收本企业退单", roles: ["admin", "reviewer", "finance", "supplier"], status: "ready" },
  { title: "订退单结算查询", path: "/orders/settlement", group: "订单管理", icon: "List", description: "追溯订单、发货、验收和对账关联", roles: ["admin", "reviewer", "finance", "supplier", "supplier_finance"], status: "ready" },
  { title: "库存总账", path: "/inventory/ledger", group: "库存管理", icon: "Box", description: "按商品和仓库查看可用、锁定、现货及在途库存", roles: ["admin", "reviewer"], status: "ready" },
  { title: "库存变动流水", path: "/inventory/movements", group: "库存管理", icon: "DataLine", description: "追溯调拨、盘点和调整的库存记账记录", roles: ["admin", "reviewer"], status: "ready" },
  { title: "库存盘点", path: "/inventory/counts", group: "库存管理", icon: "Tickets", description: "全盘或抽盘、实盘录入、差异审核和调账", roles: ["admin", "reviewer"], status: "ready" },
  { title: "库存调整", path: "/inventory/adjustments", group: "库存管理", icon: "EditPen", description: "申请单品库存修正，审核后记入库存总账", roles: ["admin", "reviewer"], status: "ready" },
  { title: "报损管理", path: "/inventory/waste", group: "库存管理", icon: "DocumentChecked", description: "过期、破损报损申请与审批出库", roles: ["admin", "reviewer"], status: "ready" },
  { title: "库存预警", path: "/inventory/alerts", group: "库存管理", icon: "Bell", description: "低库存、高库存阈值规则和触发记录", roles: ["admin", "reviewer"], status: "ready" },
  { title: "调拨单管理", path: "/inventory/transfers", group: "库存管理", icon: "Switch", description: "创建调拨申请、按跨店规则审批并跟踪全流程", roles: ["admin", "reviewer"], status: "ready" },
  { title: "调拨出库", path: "/inventory/transfers/outbound", group: "库存管理", icon: "Upload", description: "源仓确认批次出库并形成在途库存", roles: ["admin", "reviewer"], status: "ready" },
  { title: "调拨收货", path: "/inventory/transfers/inbound", group: "库存管理", icon: "Download", description: "目标仓登记实收、差异与处理结论", roles: ["admin", "reviewer"], status: "ready" },
  { title: "调拨库存流水", path: "/inventory/transfers/ledger", group: "库存管理", icon: "DataLine", description: "按仓库商品和调拨单追溯出入库流水", roles: ["admin", "reviewer"], status: "ready" },
  { title: "对账单查询", path: "/finance/statements", group: "财务管理", icon: "DocumentCopy", description: "查询对账单及关联单据，供应商确认差异", roles: ["admin", "reviewer", "finance", "supplier", "supplier_finance"], status: "ready" },
  { title: "发票及付款查询", path: "/finance/invoices-payments", group: "财务管理", icon: "Money", description: "查看收票与付款状态", roles: ["admin", "finance", "supplier", "supplier_finance"], status: "planned" },
  { title: "发票录入", path: "/finance/invoice-entry", group: "财务管理", icon: "EditPen", description: "对账单确认后登记供应商发票信息", roles: ["admin", "finance", "supplier", "supplier_finance"], status: "planned" },
  { title: "事务管理", path: "/finance/transactions", group: "财务管理", icon: "Memo", description: "陈列、新品费等合同约定事项及凭证", roles: ["admin", "finance", "supplier", "supplier_finance"], status: "planned" },
  { title: "历史订退单结算", path: "/archive/settlement", group: "同力商贸历史数据", icon: "Clock", description: "原同力商贸历史订单结算，只读归档", roles: ["admin", "finance", "supplier", "supplier_finance"], status: "planned" },
  { title: "历史对账单", path: "/archive/statements", group: "同力商贸历史数据", icon: "Clock", description: "原同力商贸历史对账单，只读归档", roles: ["admin", "finance", "supplier", "supplier_finance"], status: "planned" },
  { title: "历史发票及付款", path: "/archive/invoices-payments", group: "同力商贸历史数据", icon: "Clock", description: "原同力商贸历史发票和付款，只读归档", roles: ["admin", "finance", "supplier", "supplier_finance"], status: "planned" },
  { title: "历史发票录入", path: "/archive/invoice-entry", group: "同力商贸历史数据", icon: "Clock", description: "原 EDI 历史发票记录，只读查看，不再新增", roles: ["admin", "finance", "supplier", "supplier_finance"], status: "planned" },
  { title: "账号管理", path: "/accounts", group: "系统设置", icon: "UserFilled", description: "业主开通主账号，供应商主账号管理子账号", roles: ["admin", "supplier"], status: "ready" },
  { title: "角色与菜单权限", path: "/settings/roles", group: "系统设置", icon: "Lock", description: "配置角色可访问的菜单", roles: ["admin"], status: "ready" },
  { title: "通知管理", path: "/settings/notices", group: "系统设置", icon: "Bell", description: "业主发布业务通知", roles: ["admin"], status: "planned" },
  { title: "公告管理", path: "/settings/announcements", group: "系统设置", icon: "Notification", description: "业主维护平台公告", roles: ["admin"], status: "planned" },
  { title: "首页弹窗管理", path: "/settings/home-popup", group: "系统设置", icon: "ChatLineSquare", description: "业主维护登录后提示弹窗", roles: ["admin"], status: "planned" },
  { title: "修改密码", path: "/settings/password", group: "系统设置", icon: "Key", description: "账号安全设置", roles: ["admin", "reviewer", "finance", "supplier", "supplier_finance"], status: "ready" }
];

export const navigationGroups = ["工作台", "供应商管理", "商品管理", "资料查询", "订单管理", "库存管理", "财务管理", "同力商贸历史数据", "系统设置"];
export const menuForPath = (path: string) => navigation.find(item => item.path === path);
