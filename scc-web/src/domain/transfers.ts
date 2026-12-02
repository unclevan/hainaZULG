import { computed, ref, watch } from "vue";
import { defineStore } from "pinia";
import { inventoryPositions, type InventoryPosition } from "@/domain/catalogInsights";
import { useProductStore } from "@/domain/products";

export interface Warehouse { id: string; name: string; store: string; type: "门店仓" | "中心仓" }
export const warehouses: Warehouse[] = [
  { id: "WH-ZJG", name: "紫金港门店仓", store: "紫金港求是生活店", type: "门店仓" },
  { id: "WH-ZJG-B", name: "紫金港后场仓", store: "紫金港求是生活店", type: "门店仓" },
  { id: "WH-YQ", name: "玉泉门店仓", store: "玉泉求是生活店", type: "门店仓" },
  { id: "WH-XX", name: "西溪门店仓", store: "西溪求是生活店", type: "门店仓" },
  { id: "WH-CENTER", name: "中心仓", store: "中心仓", type: "中心仓" }
];
export interface TransferLine { productCode: string; productName: string; unit: string; quantity: number; sent: number; received: number; batch: string }
export type TransferStatus = "待审批" | "已审批" | "已驳回" | "在途" | "差异待处理" | "已入库";
export interface Transfer {
  id: string; sourceId: string; targetId: string; reason: string; requestedBy: string; createdAt: string;
  status: TransferStatus; approvalMode: "自动审批" | "钉钉审批"; approvalNo?: string; approvedAt?: string; rejectedReason?: string;
  outboundAt?: string; logisticsNo?: string; expectedAt?: string; receivedAt?: string; receivedBy?: string;
  varianceReason?: string; resolvedAt?: string; resolution?: string; lines: TransferLine[];
}
export interface Movement { id: string; transferId: string; warehouseId: string; productCode: string; productName: string; type: "调拨出" | "调拨入"; quantity: number; before: number; after: number; occurredAt: string; batch: string; actor: string }
export interface StockEntry { id: string; documentId: string; warehouseId: string; productCode: string; productName: string; type: "盘点调账" | "库存调整" | "报损出库"; quantity: number; before: number; after: number; occurredAt: string; batch: string; actor: string; reason: string }
export type CountStatus = "待盘点" | "盘点中" | "待审核" | "已退回" | "已完成";
export interface CountLine { productCode: string; productName: string; unit: string; systemQuantity: number; actualQuantity?: number; reason: string }
export interface StockCount { id: string; warehouseId: string; type: "全盘" | "抽盘"; status: CountStatus; createdAt: string; createdBy: string; submittedAt?: string; reviewedAt?: string; reviewedBy?: string; reviewNote?: string; lines: CountLine[] }
export interface StockAdjustment { id: string; warehouseId: string; productCode: string; productName: string; unit: string; delta: number; reason: string; status: "待审批" | "已通过" | "已驳回"; createdAt: string; createdBy: string; reviewedAt?: string; reviewedBy?: string; reviewNote?: string }
export interface StockWaste { id: string; warehouseId: string; productCode: string; productName: string; unit: string; quantity: number; batch: string; reason: "过期" | "破损" | "其他"; explanation: string; status: "待审批" | "已通过" | "已驳回"; createdAt: string; createdBy: string; reviewedAt?: string; reviewedBy?: string; reviewNote?: string }
export interface AlertRule { id: string; warehouseId: string; productCode: string; type: "低库存" | "高库存"; threshold: number; enabled: boolean }
interface TransferData { transfers: Transfer[]; movements: Movement[]; stockEntries: StockEntry[]; counts: StockCount[]; adjustments: StockAdjustment[]; wastes: StockWaste[]; alertRules: AlertRule[] }
const KEY = "haina-psi-transfers-v1";
const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
const stamp = () => new Date().toISOString().slice(0, 16).replace("T", " ");
const number = () => `DB-${new Date().toISOString().slice(0, 7).replace("-", "")}-${Date.now().toString().slice(-6)}`;
const initial: TransferData = {
  stockEntries: [],
  counts: [],
  adjustments: [],
  wastes: [],
  alertRules: [
    { id: "AL-001", warehouseId: "WH-ZJG", productCode: "1100500477", type: "低库存", threshold: 50, enabled: true },
    { id: "AL-002", warehouseId: "WH-XX", productCode: "3900100044", type: "低库存", threshold: 10, enabled: true },
    { id: "AL-003", warehouseId: "WH-CENTER", productCode: "0600100001", type: "高库存", threshold: 160, enabled: true }
  ],
  transfers: [
    { id: "DB-202612-0004", sourceId: "WH-ZJG", targetId: "WH-YQ", reason: "玉泉门店临时补货", requestedBy: "紫金港仓管", createdAt: "2026-12-01 09:10", status: "待审批", approvalMode: "钉钉审批", lines: [{ productCode: "0600100001", productName: "青禾饮用水550ml", unit: "瓶", quantity: 20, sent: 0, received: 0, batch: "" }] },
    { id: "DB-202612-0003", sourceId: "WH-CENTER", targetId: "WH-XX", reason: "西溪门店周末备货", requestedBy: "总部仓管", createdAt: "2026-12-01 08:40", status: "已审批", approvalMode: "钉钉审批", approvalNo: "DD-202612-0083", approvedAt: "2026-12-01 08:55", lines: [{ productCode: "0600400002", productName: "山屿轻饮拿铁350ml", unit: "瓶", quantity: 12, sent: 0, received: 0, batch: "" }] },
    { id: "DB-202612-0002", sourceId: "WH-ZJG", targetId: "WH-YQ", reason: "跨店调剂", requestedBy: "紫金港仓管", createdAt: "2026-11-30 16:00", status: "在途", approvalMode: "钉钉审批", approvalNo: "DD-202611-0302", approvedAt: "2026-11-30 16:20", outboundAt: "2026-12-01 08:00", logisticsNo: "自配-1201-02", expectedAt: "2026-12-01", lines: [{ productCode: "1100500477", productName: "平望小乳瓜200g", unit: "袋", quantity: 5, sent: 5, received: 0, batch: "P20261128" }] },
    { id: "DB-202612-0001", sourceId: "WH-CENTER", targetId: "WH-ZJG", reason: "门店备货", requestedBy: "总部仓管", createdAt: "2026-11-30 15:00", status: "差异待处理", approvalMode: "钉钉审批", approvalNo: "DD-202611-0301", approvedAt: "2026-11-30 15:20", outboundAt: "2026-12-01 07:30", logisticsNo: "自配-1201-01", expectedAt: "2026-12-01", receivedAt: "2026-12-01 08:30", receivedBy: "紫金港收货员", varianceReason: "实收短少 2 瓶，待核查运输环节", lines: [{ productCode: "0600100001", productName: "青禾饮用水550ml", unit: "瓶", quantity: 10, sent: 10, received: 8, batch: "QH20261120" }] },
    { id: "DB-202611-0098", sourceId: "WH-ZJG", targetId: "WH-YQ", reason: "玉泉门店活动备货", requestedBy: "紫金港仓管", createdAt: "2026-11-30 17:00", status: "已入库", approvalMode: "钉钉审批", approvalNo: "DD-202611-0298", approvedAt: "2026-11-30 17:10", outboundAt: "2026-12-01 08:20", logisticsNo: "自配-1201-03", expectedAt: "2026-12-01", receivedAt: "2026-12-01 09:00", receivedBy: "玉泉收货员", lines: [{ productCode: "1100500476", productName: "平望糖醋蒜100g", unit: "袋", quantity: 4, sent: 4, received: 4, batch: "PW20261125" }] }
  ],
  movements: [
    { id: "LOG-DB-0001", transferId: "DB-202612-0001", warehouseId: "WH-CENTER", productCode: "0600100001", productName: "青禾饮用水550ml", type: "调拨出", quantity: 10, before: 180, after: 170, occurredAt: "2026-12-01 07:30", batch: "QH20261120", actor: "总部仓管" },
    { id: "LOG-DB-0002", transferId: "DB-202612-0001", warehouseId: "WH-ZJG", productCode: "0600100001", productName: "青禾饮用水550ml", type: "调拨入", quantity: 8, before: 112, after: 120, occurredAt: "2026-12-01 08:30", batch: "QH20261120", actor: "紫金港收货员" },
    { id: "LOG-DB-0003", transferId: "DB-202612-0002", warehouseId: "WH-ZJG", productCode: "1100500477", productName: "平望小乳瓜200g", type: "调拨出", quantity: 5, before: 48, after: 43, occurredAt: "2026-12-01 08:00", batch: "P20261128", actor: "紫金港仓管" },
    { id: "LOG-DB-0004", transferId: "DB-202611-0098", warehouseId: "WH-ZJG", productCode: "1100500476", productName: "平望糖醋蒜100g", type: "调拨出", quantity: 4, before: 36, after: 32, occurredAt: "2026-12-01 08:20", batch: "PW20261125", actor: "紫金港仓管" },
    { id: "LOG-DB-0005", transferId: "DB-202611-0098", warehouseId: "WH-YQ", productCode: "1100500476", productName: "平望糖醋蒜100g", type: "调拨入", quantity: 4, before: 0, after: 4, occurredAt: "2026-12-01 09:00", batch: "PW20261125", actor: "玉泉收货员" }
  ]
};
const extraPositions: InventoryPosition[] = [
  { productCode: "0600100001", warehouseId: "WH-CENTER", store: "中心仓", warehouse: "中心仓", available: 180, locked: 0, inTransit: 0, updatedAt: "2026-11-30 18:00" },
  { productCode: "0600400002", warehouseId: "WH-CENTER", store: "中心仓", warehouse: "中心仓", available: 100, locked: 0, inTransit: 0, updatedAt: "2026-11-30 18:00" },
  { productCode: "0600100001", warehouseId: "WH-ZJG-B", store: "紫金港求是生活店", warehouse: "紫金港后场仓", available: 12, locked: 0, inTransit: 0, updatedAt: "2026-11-30 18:00" }
];
function load(): TransferData {
  try { const raw = localStorage.getItem(KEY); const parsed = raw && JSON.parse(raw) as TransferData; if (parsed && Array.isArray(parsed.transfers) && Array.isArray(parsed.movements)) return { ...parsed, stockEntries: parsed.stockEntries || [], counts: parsed.counts || [], adjustments: parsed.adjustments || [], wastes: parsed.wastes || [], alertRules: parsed.alertRules || clone(initial.alertRules) }; }
  catch { /* use demonstration seed */ }
  return clone(initial);
}
export const useTransferStore = defineStore("transfers", () => {
  const data = ref<TransferData>(load());
  watch(data, value => localStorage.setItem(KEY, JSON.stringify(value)), { deep: true });
  if (typeof window !== "undefined") window.addEventListener("storage", event => { if (event.key === KEY && event.newValue) data.value = load(); });
  const transfers = computed(() => data.value.transfers);
  const movements = computed(() => data.value.movements);
  const stockEntries = computed(() => data.value.stockEntries);
  const counts = computed(() => data.value.counts);
  const adjustments = computed(() => data.value.adjustments);
  const wastes = computed(() => data.value.wastes);
  const alertRules = computed(() => data.value.alertRules);
  const transfer = (id: string) => transfers.value.find(item => item.id === id);
  const warehouse = (id: string) => warehouses.find(item => item.id === id);
  const positions = computed<InventoryPosition[]>(() => {
    const result = clone([...inventoryPositions, ...extraPositions]);
    for (const move of [...movements.value].sort((a, b) => a.occurredAt.localeCompare(b.occurredAt))) {
      let pos = result.find(item => item.productCode === move.productCode && item.warehouseId === move.warehouseId);
      if (!pos) { const wh = warehouse(move.warehouseId)!; pos = { productCode: move.productCode, warehouseId: wh.id, store: wh.store, warehouse: wh.name, available: 0, locked: 0, inTransit: 0, updatedAt: move.occurredAt }; result.push(pos); }
      pos.available += move.type === "调拨入" ? move.quantity : -move.quantity;
      pos.updatedAt = move.occurredAt;
    }
    for (const item of transfers.value.filter(row => row.status === "在途" || row.status === "差异待处理")) for (const line of item.lines) {
      const pending = line.sent - line.received;
      if (!pending) continue;
      let pos = result.find(row => row.productCode === line.productCode && row.warehouseId === item.targetId);
      if (!pos) { const wh = warehouse(item.targetId)!; pos = { productCode: line.productCode, warehouseId: wh.id, store: wh.store, warehouse: wh.name, available: 0, locked: 0, inTransit: 0, updatedAt: item.outboundAt || item.createdAt }; result.push(pos); }
      pos.inTransit += pending;
    }
    for (const entry of stockEntries.value) {
      let pos = result.find(item => item.productCode === entry.productCode && item.warehouseId === entry.warehouseId);
      if (!pos) { const wh = warehouse(entry.warehouseId)!; pos = { productCode: entry.productCode, warehouseId: wh.id, store: wh.store, warehouse: wh.name, available: 0, locked: 0, inTransit: 0, updatedAt: entry.occurredAt }; result.push(pos); }
      pos.available += entry.quantity;
      if (entry.occurredAt > pos.updatedAt) pos.updatedAt = entry.occurredAt;
    }
    return result;
  });
  const available = (warehouseId: string, productCode: string) => positions.value.find(item => item.warehouseId === warehouseId && item.productCode === productCode)?.available || 0;
  function create(input: Pick<Transfer, "sourceId" | "targetId" | "reason" | "requestedBy" | "lines">) {
    const source = warehouse(input.sourceId), target = warehouse(input.targetId);
    if (!source || !target || source.id === target.id || !input.reason.trim() || !input.lines.length) throw new Error("请选择不同的源仓和目标仓，并填写调拨原因及商品");
    if (new Set(input.lines.map(line => line.productCode)).size !== input.lines.length) throw new Error("同一商品请合并为一条调拨明细");
    if (input.lines.some(line => !line.productCode || !Number.isInteger(line.quantity) || line.quantity <= 0 || line.quantity > available(source.id, line.productCode))) throw new Error("调拨数量须为正整数，且不可超过源仓可用库存");
    const automatic = source.store === target.store;
    const item: Transfer = { ...clone(input), id: number(), createdAt: stamp(), status: automatic ? "已审批" : "待审批", approvalMode: automatic ? "自动审批" : "钉钉审批", approvalNo: automatic ? "AUTO" : undefined, approvedAt: automatic ? stamp() : undefined, lines: input.lines.map(line => ({ ...line, sent: 0, received: 0, batch: "" })) };
    data.value.transfers.unshift(item); return item;
  }
  function approve(id: string, approved: boolean, reason = "") {
    const item = transfer(id); if (!item || item.status !== "待审批") throw new Error("只有待审批调拨单可处理");
    if (!approved && !reason.trim()) throw new Error("驳回时请填写原因");
    item.status = approved ? "已审批" : "已驳回"; item.approvedAt = approved ? stamp() : undefined; item.approvalNo = approved ? `DD-${Date.now().toString().slice(-8)}` : undefined; item.rejectedReason = approved ? undefined : reason.trim();
  }
  function outbound(id: string, logisticsNo: string, expectedAt: string, batches: string[], actor: string) {
    const item = transfer(id); if (!item || item.status !== "已审批") throw new Error("只有已审批调拨单可出库");
    if (!logisticsNo.trim() || !expectedAt || item.lines.some((line, index) => !batches[index]?.trim() || line.quantity > available(item.sourceId, line.productCode))) throw new Error("请填写配送单号、预计到货日和各商品批次，并检查源仓可用库存");
    item.lines.forEach((line, index) => {
      const before = available(item.sourceId, line.productCode); line.sent = line.quantity; line.batch = batches[index].trim();
      data.value.movements.unshift({ id: `LOG-${Date.now()}-${index}`, transferId: id, warehouseId: item.sourceId, productCode: line.productCode, productName: line.productName, type: "调拨出", quantity: line.sent, before, after: before - line.sent, occurredAt: stamp(), batch: line.batch, actor });
    });
    item.logisticsNo = logisticsNo.trim(); item.expectedAt = expectedAt; item.outboundAt = stamp(); item.status = "在途";
  }
  function receive(id: string, quantities: number[], varianceReason: string, actor: string) {
    const item = transfer(id); if (!item || item.status !== "在途") throw new Error("只有在途调拨单可收货");
    if (item.lines.some((line, index) => !Number.isInteger(quantities[index]) || quantities[index] < 0 || quantities[index] > line.sent)) throw new Error("实收数量须为非负整数，且不可超过出库数量");
    const shortage = item.lines.some((line, index) => quantities[index] !== line.sent);
    if (shortage && !varianceReason.trim()) throw new Error("存在收货差异，请填写差异原因");
    item.lines.forEach((line, index) => {
      line.received = quantities[index]; if (!line.received) return;
      const before = available(item.targetId, line.productCode);
      data.value.movements.unshift({ id: `LOG-${Date.now()}-${index}`, transferId: id, warehouseId: item.targetId, productCode: line.productCode, productName: line.productName, type: "调拨入", quantity: line.received, before, after: before + line.received, occurredAt: stamp(), batch: line.batch, actor });
    });
    item.receivedAt = stamp(); item.receivedBy = actor; item.varianceReason = shortage ? varianceReason.trim() : undefined; item.status = shortage ? "差异待处理" : "已入库";
  }
  function resolve(id: string, resolution: string) {
    const item = transfer(id); if (!item || item.status !== "差异待处理" || !resolution.trim()) throw new Error("请填写差异处理结果");
    item.resolution = resolution.trim(); item.resolvedAt = stamp(); item.status = "已入库";
  }
  function createCount(warehouseId: string, type: StockCount["type"], productCodes: string[], actor: string) {
    if (!warehouse(warehouseId)) throw new Error("请选择盘点仓库");
    const selected = positions.value.filter(item => item.warehouseId === warehouseId && (type === "全盘" || productCodes.includes(item.productCode)));
    if (!selected.length || type === "抽盘" && selected.length !== new Set(productCodes).size) throw new Error("请选择该仓库中已有库存记录的商品");
    if (counts.value.some(item => item.warehouseId === warehouseId && ["待盘点", "盘点中", "待审核", "已退回"].includes(item.status) && item.lines.some(line => selected.some(pos => pos.productCode === line.productCode)))) throw new Error("所选商品已有未完成的盘点单");
    const products = useProductStore().products;
    const item: StockCount = { id: `PD-${Date.now()}`, warehouseId, type, status: "待盘点", createdAt: stamp(), createdBy: actor, lines: selected.map(pos => { const product = products.find(row => row.code === pos.productCode); return { productCode: pos.productCode, productName: product?.name || pos.productCode, unit: product?.unit || "", systemQuantity: pos.available + pos.locked, reason: "" }; }) };
    data.value.counts.unshift(item); return item;
  }
  function saveCount(id: string, lines: Pick<CountLine, "productCode" | "actualQuantity" | "reason">[]) {
    const item = counts.value.find(row => row.id === id);
    if (!item || !["待盘点", "盘点中", "已退回"].includes(item.status)) throw new Error("当前盘点单不可录入");
    if (item.lines.some(line => { const input = lines.find(row => row.productCode === line.productCode); return !input || input.actualQuantity !== undefined && (!Number.isInteger(input.actualQuantity) || input.actualQuantity < 0); })) throw new Error("实盘数量须为非负整数");
    for (const line of item.lines) {
      const input = lines.find(row => row.productCode === line.productCode)!;
      line.actualQuantity = input.actualQuantity; line.reason = input.reason.trim();
    }
    item.status = "盘点中";
  }
  function submitCount(id: string) {
    const item = counts.value.find(row => row.id === id);
    if (!item || item.status !== "盘点中") throw new Error("请先录入盘点结果");
    if (item.lines.some(line => line.actualQuantity === undefined || line.actualQuantity !== line.systemQuantity && !line.reason)) throw new Error("请录完全部实盘数量，并填写差异原因");
    item.status = "待审核"; item.submittedAt = stamp();
  }
  function reviewCount(id: string, approved: boolean, actor: string, note = "") {
    const item = counts.value.find(row => row.id === id);
    if (!item || item.status !== "待审核") throw new Error("只有待审核盘点单可处理");
    if (!approved) { if (!note.trim()) throw new Error("退回时请填写原因"); item.status = "已退回"; item.reviewNote = note.trim(); item.reviewedAt = stamp(); item.reviewedBy = actor; return; }
    for (const line of item.lines) {
      const current = positions.value.find(pos => pos.warehouseId === item.warehouseId && pos.productCode === line.productCode);
      if (!current || current.available + current.locked !== line.systemQuantity) throw new Error(`商品 ${line.productCode} 的账面库存已变化，请重新创建盘点单`);
      if (current.available + (line.actualQuantity! - line.systemQuantity) < 0) throw new Error(`商品 ${line.productCode} 的差异将使可用库存为负，请先处理锁定库存`);
    }
    for (const line of item.lines) {
      const delta = line.actualQuantity! - line.systemQuantity;
      if (!delta) continue;
      const before = available(item.warehouseId, line.productCode);
      data.value.stockEntries.unshift({ id: `LOG-PD-${Date.now()}-${line.productCode}`, documentId: id, warehouseId: item.warehouseId, productCode: line.productCode, productName: line.productName, type: "盘点调账", quantity: delta, before, after: before + delta, occurredAt: stamp(), batch: "", actor, reason: line.reason });
    }
    item.status = "已完成"; item.reviewNote = note.trim(); item.reviewedAt = stamp(); item.reviewedBy = actor;
  }
  function createAdjustment(warehouseId: string, productCode: string, productName: string, unit: string, delta: number, reason: string, actor: string) {
    if (!warehouse(warehouseId) || !positions.value.some(pos => pos.warehouseId === warehouseId && pos.productCode === productCode)) throw new Error("请选择有库存记录的仓库和商品");
    if (!Number.isInteger(delta) || delta === 0 || !reason.trim()) throw new Error("请输入非零整数调整量及调整原因");
    if (available(warehouseId, productCode) + delta < 0) throw new Error("调整后可用库存不能为负数");
    const item: StockAdjustment = { id: `TZ-${Date.now()}`, warehouseId, productCode, productName, unit, delta, reason: reason.trim(), status: "待审批", createdAt: stamp(), createdBy: actor };
    data.value.adjustments.unshift(item); return item;
  }
  function reviewAdjustment(id: string, approved: boolean, actor: string, note = "") {
    const item = adjustments.value.find(row => row.id === id);
    if (!item || item.status !== "待审批") throw new Error("只有待审批调整单可处理");
    if (!approved) { if (!note.trim()) throw new Error("驳回时请填写原因"); item.status = "已驳回"; item.reviewNote = note.trim(); item.reviewedBy = actor; item.reviewedAt = stamp(); return; }
    const before = available(item.warehouseId, item.productCode);
    if (before + item.delta < 0) throw new Error("调整后可用库存不能为负数");
    data.value.stockEntries.unshift({ id: `LOG-TZ-${Date.now()}`, documentId: id, warehouseId: item.warehouseId, productCode: item.productCode, productName: item.productName, type: "库存调整", quantity: item.delta, before, after: before + item.delta, occurredAt: stamp(), batch: "", actor, reason: item.reason });
    item.status = "已通过"; item.reviewNote = note.trim(); item.reviewedBy = actor; item.reviewedAt = stamp();
  }
  function createWaste(warehouseId: string, productCode: string, productName: string, unit: string, quantity: number, batch: string, reason: StockWaste["reason"], explanation: string, actor: string) {
    if (!warehouse(warehouseId) || !positions.value.some(pos => pos.warehouseId === warehouseId && pos.productCode === productCode)) throw new Error("请选择有库存记录的仓库与商品");
    if (!Number.isInteger(quantity) || quantity <= 0 || quantity > available(warehouseId, productCode)) throw new Error("报损数量须为正整数且不超过可用库存");
    if (!batch.trim() || !explanation.trim()) throw new Error("请填写商品批次和报损说明");
    const item: StockWaste = { id: `BS-${Date.now()}`, warehouseId, productCode, productName, unit, quantity, batch: batch.trim(), reason, explanation: explanation.trim(), status: "待审批", createdAt: stamp(), createdBy: actor };
    data.value.wastes.unshift(item); return item;
  }
  function reviewWaste(id: string, approved: boolean, actor: string, note = "") {
    const item = wastes.value.find(row => row.id === id);
    if (!item || item.status !== "待审批") throw new Error("只有待审批报损单可处理");
    if (!approved) { if (!note.trim()) throw new Error("驳回时请填写原因"); item.status = "已驳回"; item.reviewNote = note.trim(); item.reviewedBy = actor; item.reviewedAt = stamp(); return; }
    const before = available(item.warehouseId, item.productCode);
    if (item.quantity > before) throw new Error("当前可用库存不足，报损单需重新核实");
    data.value.stockEntries.unshift({ id: `LOG-BS-${Date.now()}`, documentId: id, warehouseId: item.warehouseId, productCode: item.productCode, productName: item.productName, type: "报损出库", quantity: -item.quantity, before, after: before - item.quantity, occurredAt: stamp(), batch: item.batch, actor, reason: `${item.reason}：${item.explanation}` });
    item.status = "已通过"; item.reviewNote = note.trim(); item.reviewedBy = actor; item.reviewedAt = stamp();
  }
  function saveAlertRule(warehouseId: string, productCode: string, type: AlertRule["type"], threshold: number) {
    if (!warehouse(warehouseId) || !positions.value.some(pos => pos.warehouseId === warehouseId && pos.productCode === productCode)) throw new Error("请选择有库存记录的仓库与商品");
    if (!Number.isInteger(threshold) || threshold < 0) throw new Error("阈值须为非负整数");
    if (alertRules.value.some(row => row.warehouseId === warehouseId && row.productCode === productCode && row.type === type)) throw new Error("该仓库商品已配置相同类型的预警");
    const item: AlertRule = { id: `AL-${Date.now()}`, warehouseId, productCode, type, threshold, enabled: true };
    data.value.alertRules.unshift(item); return item;
  }
  function toggleAlertRule(id: string) { const item = alertRules.value.find(row => row.id === id); if (item) item.enabled = !item.enabled; }
  return { transfers, movements, stockEntries, counts, adjustments, wastes, alertRules, positions, transfer, warehouse, available, create, approve, outbound, receive, resolve, createCount, saveCount, submitCount, reviewCount, createAdjustment, reviewAdjustment, createWaste, reviewWaste, saveAlertRule, toggleAlertRule };
});
