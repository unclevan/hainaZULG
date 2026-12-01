import { computed, ref, watch } from "vue";
import { defineStore } from "pinia";

export interface OrderLine { sku: string; name: string; unit: string; quantity: number; price: number }
export interface PurchaseOrder {
  id: string; supplierId: string; store: string; warehouse: string; issuedAt: string;
  status: "草稿" | "待审批" | "已审批" | "已下发" | "部分到货" | "已完成" | "已取消";
  source?: string; createdAt?: string; approvedAt?: string; approvalNo?: string; approvalNote?: string;
  supplierConfirmedAt?: string; supplierNote?: string; lines: OrderLine[];
}
export interface PurchaseSuggestion {
  id: string; supplierId: string; store: string; warehouse: string; source: string; createdAt: string;
  status: "待处理" | "已转订单" | "已忽略"; lines: (OrderLine & { available: number; safetyStock: number })[]; orderId?: string;
}
export interface PurchaseReturn {
  id: string; supplierId: string; orderId: string; store: string; warehouse: string; createdAt: string;
  reason: string; status: "草稿" | "待审批" | "已审批" | "已出库" | "已取消";
  lines: OrderLine[]; approvedAt?: string; approvalNo?: string; outboundAt?: string;
  supplierAcknowledgedAt?: string; supplierNote?: string;
}
export interface Shipment {
  id: string; orderId: string; sentAt: string; expectedAt: string; logisticsNo: string;
  quantities: number[]; note: string; receiptId?: string;
}
export interface Receipt {
  id: string; orderId: string; shipmentId: string; receivedAt: string;
  quantities: number[]; batches: string[]; productionDates: string[];
  supplierAcknowledgedAt?: string; supplierNote?: string;
}
export interface Statement {
  id: string; supplierId: string; period: string; receiptIds: string[];
  returnIds?: string[];
  receiptAmount: number; returnAmount: number; status: "待确认" | "有差异" | "已确认";
  note: string; confirmedAt?: string;
}
interface SupplyData { orders: PurchaseOrder[]; suggestions: PurchaseSuggestion[]; returns: PurchaseReturn[]; shipments: Shipment[]; receipts: Receipt[]; statements: Statement[] }

const KEY = "haina-supply-chain-v1";
const seed: SupplyData = {
  orders: [
    { id: "CG-202611-0186", supplierId: "sup-1", store: "紫金港求是生活店", warehouse: "紫金港门店仓", issuedAt: "2026-11-27", status: "已下发", lines: [
      { sku: "SKU-1001", name: "原味燕麦饮 250ml", unit: "箱", quantity: 30, price: 68 },
      { sku: "SKU-1002", name: "低糖谷物棒 12 支装", unit: "箱", quantity: 20, price: 96 }
    ] },
    { id: "CG-202611-0172", supplierId: "sup-1", store: "玉泉求是生活店", warehouse: "玉泉门店仓", issuedAt: "2026-11-24", status: "部分到货", supplierConfirmedAt: "2026-11-24", lines: [
      { sku: "SKU-1003", name: "全麦吐司 500g", unit: "箱", quantity: 40, price: 54 }
    ] },
    { id: "CG-202611-0161", supplierId: "sup-2", store: "西溪求是生活店", warehouse: "西溪门店仓", issuedAt: "2026-11-22", status: "已完成", supplierConfirmedAt: "2026-11-22", lines: [
      { sku: "SKU-2001", name: "厨房清洁巾 3 包装", unit: "箱", quantity: 25, price: 72 }
    ] }
  ],
  suggestions: [
    { id: "JY-202611-0018", supplierId: "sup-1", store: "紫金港求是生活店", warehouse: "紫金港门店仓", source: "低库存预警", createdAt: "2026-11-29", status: "待处理", lines: [{ sku: "0600100001", name: "青禾饮用水550ml", unit: "瓶", quantity: 60, price: 1.6, available: 18, safetyStock: 60 }] },
    { id: "JY-202611-0017", supplierId: "sup-2", store: "西溪求是生活店", warehouse: "西溪门店仓", source: "临期预警", createdAt: "2026-11-28", status: "待处理", lines: [{ sku: "0600400002", name: "山屿轻饮拿铁350ml", unit: "瓶", quantity: 36, price: 6.8, available: 12, safetyStock: 40 }] }
  ],
  returns: [
    { id: "TH-202611-0007", supplierId: "sup-1", orderId: "CG-202611-0172", store: "玉泉求是生活店", warehouse: "玉泉门店仓", createdAt: "2026-11-29", reason: "外包装破损", status: "待审批", lines: [{ sku: "SKU-1003", name: "全麦吐司 500g", unit: "箱", quantity: 2, price: 54 }] },
    { id: "TH-202612-0001", supplierId: "sup-1", orderId: "CG-202611-0172", store: "玉泉求是生活店", warehouse: "玉泉门店仓", createdAt: "2026-12-01", reason: "收货后发现临期", status: "已出库", approvedAt: "2026-12-01", approvalNo: "DD-202612-0001", outboundAt: "2026-12-01", lines: [{ sku: "SKU-1003", name: "全麦吐司 500g", unit: "箱", quantity: 1, price: 54 }] }
  ],
  shipments: [
    { id: "FH-202611-0042", orderId: "CG-202611-0172", sentAt: "2026-11-25", expectedAt: "2026-11-26", logisticsNo: "自配送-01", quantities: [20], note: "首批送达", receiptId: "YS-202611-0038" },
    { id: "FH-202611-0036", orderId: "CG-202611-0161", sentAt: "2026-11-23", expectedAt: "2026-11-24", logisticsNo: "自配送-02", quantities: [25], note: "", receiptId: "YS-202611-0031" }
  ],
  receipts: [
    { id: "YS-202611-0038", orderId: "CG-202611-0172", shipmentId: "FH-202611-0042", receivedAt: "2026-11-26", quantities: [20], batches: ["B20261125"], productionDates: ["2026-11-25"] },
    { id: "YS-202611-0031", orderId: "CG-202611-0161", shipmentId: "FH-202611-0036", receivedAt: "2026-11-24", quantities: [25], batches: ["B20261120"], productionDates: ["2026-11-20"], supplierAcknowledgedAt: "2026-11-25" }
  ],
  statements: [
    { id: "DZ-202611-0012", supplierId: "sup-1", period: "2026-11", receiptIds: ["YS-202611-0038"], receiptAmount: 1080, returnAmount: 0, status: "待确认", note: "" },
    { id: "DZ-202611-0010", supplierId: "sup-2", period: "2026-11", receiptIds: ["YS-202611-0031"], receiptAmount: 1800, returnAmount: 0, status: "已确认", note: "", confirmedAt: "2026-11-26" }
  ]
};
const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
function load(): SupplyData {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const value = JSON.parse(raw) as SupplyData;
      if (Array.isArray(value.orders) && Array.isArray(value.shipments) && Array.isArray(value.receipts) && Array.isArray(value.statements)) {
        const returns = Array.isArray(value.returns) ? value.returns : clone(seed.returns);
        if (!returns.some(item => item.id === "TH-202612-0001")) returns.push(clone(seed.returns[1]));
        return { ...value, suggestions: Array.isArray(value.suggestions) ? value.suggestions : clone(seed.suggestions), returns };
      }
    }
  } catch { /* use seed */ }
  return clone(seed);
}
const date = () => new Date().toISOString().slice(0, 10);
const id = (prefix: string) => `${prefix}-${Date.now().toString().slice(-8)}-${Math.random().toString(36).slice(2, 5)}`;

export const useSupplyChainStore = defineStore("supply-chain", () => {
  const data = ref<SupplyData>(load());
  watch(data, value => localStorage.setItem(KEY, JSON.stringify(value)), { deep: true });
  if (typeof window !== "undefined") window.addEventListener("storage", event => {
    if (event.key === KEY && event.newValue) {
      try { data.value = JSON.parse(event.newValue) as SupplyData; } catch { /* keep current data */ }
    }
  });
  const orders = computed(() => data.value.orders);
  const suggestions = computed(() => data.value.suggestions);
  const returns = computed(() => data.value.returns);
  const shipments = computed(() => data.value.shipments);
  const receipts = computed(() => data.value.receipts);
  const statements = computed(() => data.value.statements);
  const order = (orderId: string) => orders.value.find(item => item.id === orderId);
  const ordered = (item: PurchaseOrder) => item.lines.reduce((sum, line) => sum + line.quantity * line.price, 0);
  const received = (item: PurchaseOrder, lineIndex: number) => receipts.value.filter(row => row.orderId === item.id).reduce((sum, row) => sum + (row.quantities[lineIndex] || 0), 0);
  const shipped = (item: PurchaseOrder, lineIndex: number) => shipments.value.filter(row => row.orderId === item.id).reduce((sum, row) => {
    const receipt = receipts.value.find(entry => entry.id === row.receiptId);
    return sum + (receipt ? receipt.quantities[lineIndex] || 0 : row.quantities[lineIndex] || 0);
  }, 0);
  function createOrder(input: Pick<PurchaseOrder, "supplierId" | "store" | "warehouse" | "lines">, source = "手工创建") {
    if (!input.supplierId || !input.store.trim() || !input.warehouse.trim() || !input.lines.length) throw new Error("请填写供应商、门店、仓库和商品明细");
    if (input.lines.some(line => !line.sku || !line.name || !line.unit || !Number.isInteger(line.quantity) || line.quantity <= 0 || line.price < 0)) throw new Error("商品、订购数量和采购价不完整");
    const item: PurchaseOrder = { ...clone(input), id: id("CG"), issuedAt: "", createdAt: date(), source, status: "草稿" };
    data.value.orders.unshift(item);
    return item;
  }
  function submitOrder(orderId: string) {
    const item = order(orderId);
    if (!item || item.status !== "草稿") throw new Error("仅草稿订单可提交审批");
    item.status = "待审批";
  }
  function approveOrder(orderId: string, approved: boolean, note: string) {
    const item = order(orderId);
    if (!item || item.status !== "待审批") throw new Error("仅待审批订单可处理");
    if (!approved && !note.trim()) throw new Error("驳回时请填写原因");
    item.approvalNote = note.trim();
    if (!approved) { item.status = "草稿"; return; }
    item.approvedAt = date(); item.approvalNo = id("DD"); item.issuedAt = date(); item.status = "已下发";
  }
  function convertSuggestion(suggestionId: string) {
    const item = suggestions.value.find(row => row.id === suggestionId && row.status === "待处理");
    if (!item) throw new Error("建议单已处理或不存在");
    const created = createOrder({ supplierId: item.supplierId, store: item.store, warehouse: item.warehouse, lines: item.lines.map(({ sku, name, unit, quantity, price }) => ({ sku, name, unit, quantity, price })) }, `采购建议 ${item.id}`);
    item.status = "已转订单"; item.orderId = created.id;
    return created;
  }
  function updateSuggestion(suggestionId: string, lines: PurchaseSuggestion["lines"]) {
    const item = suggestions.value.find(row => row.id === suggestionId && row.status === "待处理");
    if (!item || !lines.length || lines.some(line => !line.sku || !Number.isInteger(line.quantity) || line.quantity <= 0 || line.price < 0)) throw new Error("请保留有效商品并填写正整数建议量与采购价");
    item.lines = clone(lines);
  }
  function ignoreSuggestion(suggestionId: string) {
    const item = suggestions.value.find(row => row.id === suggestionId && row.status === "待处理");
    if (!item) throw new Error("建议单已处理或不存在");
    item.status = "已忽略";
  }
  function confirmOrder(orderId: string, note: string) {
    const item = order(orderId);
    if (!item || item.supplierConfirmedAt || !["已下发", "部分到货"].includes(item.status)) throw new Error("订单未下发、已确认或不存在");
    item.supplierConfirmedAt = date(); item.supplierNote = note.trim();
  }
  function addShipment(orderId: string, input: Pick<Shipment, "expectedAt" | "logisticsNo" | "quantities" | "note">) {
    const item = order(orderId);
    if (!item || !item.supplierConfirmedAt || !["已下发", "部分到货"].includes(item.status)) throw new Error("请先确认有效订单");
    if (!input.expectedAt || !input.logisticsNo.trim() || input.quantities.every(q => q <= 0)) throw new Error("请填写预计到货、配送单号和发货数量");
    item.lines.forEach((line, index) => {
      const quantity = input.quantities[index] || 0;
      if (!Number.isInteger(quantity) || quantity < 0 || quantity > line.quantity - shipped(item, index)) throw new Error(`${line.name} 的发货数量超过待发数量`);
    });
    data.value.shipments.unshift({ id: id("FH"), orderId, sentAt: date(), ...input, logisticsNo: input.logisticsNo.trim() });
  }
  function addReceipt(shipmentId: string, input: Pick<Receipt, "quantities" | "batches" | "productionDates">) {
    const shipment = shipments.value.find(row => row.id === shipmentId);
    const item = shipment && order(shipment.orderId);
    if (!shipment || !item || shipment.receiptId) throw new Error("发货通知已验收或不存在");
    if (input.quantities.every(q => q <= 0)) throw new Error("请填写实收数量");
    item.lines.forEach((line, index) => {
      const q = input.quantities[index] || 0;
      if (!Number.isInteger(q) || q < 0 || q > (shipment.quantities[index] || 0)) throw new Error(`${line.name} 的实收数量不可超过本次发货数量`);
      if (q > 0 && (!input.batches[index]?.trim() || !input.productionDates[index])) throw new Error(`${line.name} 缺少批次号或生产日期`);
    });
    const receipt: Receipt = { id: id("YS"), orderId: item.id, shipmentId, receivedAt: date(), ...input };
    data.value.receipts.unshift(receipt); shipment.receiptId = receipt.id;
    item.status = item.lines.every((line, index) => received(item, index) >= line.quantity) ? "已完成" : "部分到货";
  }
  function acknowledgeReceipt(receiptId: string, note: string) {
    const item = receipts.value.find(row => row.id === receiptId);
    if (!item || item.supplierAcknowledgedAt) throw new Error("验收单已确认或不存在");
    item.supplierAcknowledgedAt = date(); item.supplierNote = note.trim();
  }
  function createReturn(input: Pick<PurchaseReturn, "orderId" | "reason" | "lines">) {
    const original = order(input.orderId);
    if (!original || !input.reason.trim() || !input.lines.length) throw new Error("请选择已有验收的订单并填写退货原因和商品");
    input.lines.forEach(line => {
      const index = original.lines.findIndex(item => item.sku === line.sku);
      const already = returns.value.filter(item => item.orderId === original.id && item.status !== "已取消").flatMap(item => item.lines).filter(item => item.sku === line.sku).reduce((sum, item) => sum + item.quantity, 0);
      if (index < 0 || !Number.isInteger(line.quantity) || line.quantity <= 0 || line.quantity > received(original, index) - already) throw new Error(`${line.name} 的退货数量超过可退数量`);
    });
    const item: PurchaseReturn = { id: id("TH"), supplierId: original.supplierId, orderId: original.id, store: original.store, warehouse: original.warehouse, createdAt: date(), reason: input.reason.trim(), status: "草稿", lines: clone(input.lines) };
    data.value.returns.unshift(item);
    return item;
  }
  function submitReturn(returnId: string) {
    const item = returns.value.find(row => row.id === returnId);
    if (!item || item.status !== "草稿") throw new Error("仅草稿退货单可提交审批");
    item.status = "待审批";
  }
  function approveReturn(returnId: string) {
    const item = returns.value.find(row => row.id === returnId);
    if (!item || item.status !== "待审批") throw new Error("仅待审批退货单可通过");
    item.status = "已审批"; item.approvedAt = date(); item.approvalNo = id("DD");
  }
  function outboundReturn(returnId: string) {
    const item = returns.value.find(row => row.id === returnId);
    if (!item || item.status !== "已审批") throw new Error("仅已审批退货单可确认出库");
    item.status = "已出库"; item.outboundAt = date();
  }
  function acknowledgeReturn(returnId: string, note: string) {
    const item = returns.value.find(row => row.id === returnId);
    if (!item || item.status !== "已出库" || item.supplierAcknowledgedAt) throw new Error("退货单尚未出库、已确认或不存在");
    item.supplierAcknowledgedAt = date(); item.supplierNote = note.trim();
  }
  const returnAmount = (item: PurchaseReturn) => item.lines.reduce((sum, line) => sum + line.quantity * line.price, 0);
  function createStatement(supplierId: string, period: string) {
    const eligible = receipts.value.filter(row => order(row.orderId)?.supplierId === supplierId && row.receivedAt.startsWith(period));
    const used = new Set(statements.value.flatMap(row => row.receiptIds));
    const fresh = eligible.filter(row => !used.has(row.id));
    const usedReturns = new Set(statements.value.flatMap(row => row.returnIds || []));
    const freshReturns = returns.value.filter(row => row.supplierId === supplierId && row.status === "已出库" && row.outboundAt?.startsWith(period) && !usedReturns.has(row.id));
    if (!fresh.length && !freshReturns.length) throw new Error("该供应商与期间没有未入账的验收或退货单");
    const amount = fresh.reduce((sum, row) => sum + row.quantities.reduce((lineSum, quantity, index) => lineSum + quantity * (order(row.orderId)?.lines[index]?.price || 0), 0), 0);
    data.value.statements.unshift({ id: id("DZ"), supplierId, period, receiptIds: fresh.map(row => row.id), returnIds: freshReturns.map(row => row.id), receiptAmount: amount, returnAmount: freshReturns.reduce((sum, row) => sum + returnAmount(row), 0), status: "待确认", note: "" });
  }
  function reviewStatement(statementId: string, agreed: boolean, note: string) {
    const item = statements.value.find(row => row.id === statementId);
    if (!item || item.status !== "待确认") throw new Error("仅待确认的对账单可操作");
    if (!agreed && !note.trim()) throw new Error("请填写差异说明");
    item.status = agreed ? "已确认" : "有差异"; item.note = note.trim();
    if (agreed) item.confirmedAt = date();
  }
  function resendStatement(statementId: string, note: string) {
    const item = statements.value.find(row => row.id === statementId);
    if (!item || item.status !== "有差异" || !note.trim()) throw new Error("请填写差异处理说明");
    item.status = "待确认"; item.note = note.trim();
  }
  return { data, orders, suggestions, returns, shipments, receipts, statements, order, ordered, received, shipped, returnAmount, createOrder, submitOrder, approveOrder, convertSuggestion, updateSuggestion, ignoreSuggestion, confirmOrder, addShipment, addReceipt, acknowledgeReceipt, createReturn, submitReturn, approveReturn, outboundReturn, acknowledgeReturn, createStatement, reviewStatement, resendStatement };
});
