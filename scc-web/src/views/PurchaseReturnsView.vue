<script setup lang="ts">
import { computed, ref } from "vue";
import { ElMessage } from "element-plus";
import PageHeading from "@/shared/PageHeading.vue";
import { useDemoStore } from "@/domain/store";
import { useSupplyChainStore, type PurchaseReturn, type PurchaseOrder } from "@/domain/supplyChain";
import { isSupplierRole } from "@/shared/navigation";

const demo = useDemoStore();
const flow = useSupplyChainStore();
const supplierSide = computed(() => isSupplierRole(demo.role));
const canManage = computed(() => demo.role === "admin" || demo.role === "reviewer");
const supplierId = ref("");
const status = ref<string[]>([]);
const keyword = ref("");
const rows = computed(() => flow.returns.filter(item =>
  (!supplierSide.value || item.supplierId === demo.activeSupplierId && item.status === "已出库") &&
  (!supplierId.value || item.supplierId === supplierId.value) &&
  (!status.value.length || status.value.includes(item.status)) &&
  (!keyword.value.trim() || [item.id, item.orderId, item.store, item.reason].some(value => value.includes(keyword.value.trim())))
));
const current = ref<PurchaseReturn>();
const detailOpen = ref(false);
const note = ref("");
function show(item: PurchaseReturn) { current.value = item; note.value = ""; detailOpen.value = true; }
function act(kind: "submit" | "approve" | "outbound" | "ack") {
  if (!current.value) return;
  try {
    if (kind === "submit") flow.submitReturn(current.value.id);
    if (kind === "approve") flow.approveReturn(current.value.id);
    if (kind === "outbound") flow.outboundReturn(current.value.id);
    if (kind === "ack") flow.acknowledgeReturn(current.value.id, note.value);
    ElMessage.success(({submit:"已提交审批",approve:"已审批",outbound:"已出库并通知供应商",ack:"退单已接收"})[kind]);
  } catch (error) { ElMessage.warning((error as Error).message); }
}
const createOpen = ref(false);
const orderId = ref("");
const reason = ref("");
const quantities = ref<number[]>([]);
const returnableOrders = computed(() => flow.orders.filter(item => item.lines.some((_, index) => flow.received(item, index) > 0)));
const selectedOrder = computed(() => flow.order(orderId.value));
const remaining = (order: PurchaseOrder, index: number) => flow.received(order, index) - flow.returns.filter(item => item.orderId === order.id && item.status !== "已取消").flatMap(item => item.lines).filter(item => item.sku === order.lines[index].sku).reduce((sum, item) => sum + item.quantity, 0);
function createReturn() {
  if (!selectedOrder.value) { ElMessage.warning("请选择原采购订单"); return; }
  const lines = selectedOrder.value.lines.flatMap((line, index) => quantities.value[index] > 0 ? [{ ...line, quantity: quantities.value[index] }] : []);
  try { const item = flow.createReturn({ orderId: selectedOrder.value.id, reason: reason.value, lines }); createOpen.value = false; show(item); ElMessage.success("采购退货草稿已创建"); }
  catch (error) { ElMessage.warning((error as Error).message); }
}
</script>

<template>
  <div>
    <PageHeading eyebrow="订单管理" :title="supplierSide ? '采购退货接收' : '采购退货管理'" :description="supplierSide ? '仅查看本企业已出库退单，确认接收并追溯原采购订单。' : '依据已验收数量创建退货，审批出库后通知供应商并进入对账。'"><el-button v-if="canManage" type="primary" @click="createOpen = true">新建采购退货</el-button></PageHeading>
    <section class="surface"><div class="toolbar"><el-select v-if="!supplierSide" v-model="supplierId" clearable filterable placeholder="全部供应商" style="width:200px"><el-option v-for="item in demo.suppliers" :key="item.id" :label="item.name" :value="item.id" /></el-select><el-select v-model="status" multiple collapse-tags collapse-tags-tooltip clearable placeholder="全部状态" style="width:175px"><el-option v-for="item in supplierSide ? ['已出库'] : ['草稿','待审批','已审批','已出库']" :key="item" :label="item" :value="item" /></el-select><el-input v-model="keyword" clearable placeholder="退货单号、原订单号、门店" style="width:270px" /><span class="toolbar-spacer" /><span class="muted">共 {{ rows.length }} 笔退货单</span></div>
      <div class="table-wrap"><el-table :data="rows" row-key="id" empty-text="暂无采购退货单"><el-table-column prop="id" label="退货单号" min-width="150" /><el-table-column prop="orderId" label="原采购订单" min-width="155" /><el-table-column v-if="!supplierSide" label="供应商" min-width="170"><template #default="{row}">{{ demo.getSupplier(row.supplierId)?.name }}</template></el-table-column><el-table-column prop="store" label="门店" min-width="155" /><el-table-column label="退货数量" width="100" align="right"><template #default="{row}">{{ row.lines.reduce((sum: number, line: PurchaseReturn['lines'][number]) => sum + line.quantity, 0) }}</template></el-table-column><el-table-column label="退货金额" width="120" align="right"><template #default="{row}">¥{{ flow.returnAmount(row).toFixed(2) }}</template></el-table-column><el-table-column prop="createdAt" label="创建日期" width="120" /><el-table-column label="接收状态" width="105"><template #default="{row}"><el-tag :type="row.supplierAcknowledgedAt ? 'success' : 'info'">{{ row.supplierAcknowledgedAt ? '已接收' : '未接收' }}</el-tag></template></el-table-column><el-table-column prop="status" label="退货状态" width="105" /><el-table-column label="操作" width="100" fixed="right"><template #default="{row}"><el-button link type="primary" @click="show(row)">查看处理</el-button></template></el-table-column></el-table></div>
    </section>
    <el-drawer v-model="detailOpen" :title="`采购退货 ${current?.id || ''}`" size="min(760px,95vw)"><template v-if="current"><el-descriptions :column="2" border><el-descriptions-item label="原采购订单">{{ current.orderId }}</el-descriptions-item><el-descriptions-item label="供应商">{{ demo.getSupplier(current.supplierId)?.name }}</el-descriptions-item><el-descriptions-item label="门店 / 仓库">{{ current.store }} / {{ current.warehouse }}</el-descriptions-item><el-descriptions-item label="退货原因">{{ current.reason }}</el-descriptions-item><el-descriptions-item label="退货金额">¥{{ flow.returnAmount(current).toFixed(2) }}</el-descriptions-item><el-descriptions-item label="审批单号">{{ current.approvalNo || '—' }}</el-descriptions-item><el-descriptions-item label="出库日期">{{ current.outboundAt || '待出库' }}</el-descriptions-item><el-descriptions-item label="供应商接收">{{ current.supplierAcknowledgedAt || '未接收' }}</el-descriptions-item></el-descriptions><h3 class="section-title" style="margin-top:24px">退货商品</h3><el-table :data="current.lines" border><el-table-column prop="sku" label="商品编码" width="130" /><el-table-column prop="name" label="商品名称" min-width="170" /><el-table-column prop="quantity" label="退货数量" width="100" /><el-table-column prop="unit" label="单位" width="75" /><el-table-column label="采购价" width="100"><template #default="{row}">¥{{ row.price.toFixed(2) }}</template></el-table-column></el-table><div v-if="canManage" style="margin-top:20px"><el-button v-if="current.status === '草稿'" type="primary" @click="act('submit')">提交审批</el-button><el-button v-if="current.status === '待审批'" type="primary" @click="act('approve')">审批通过</el-button><el-button v-if="current.status === '已审批'" type="primary" @click="act('outbound')">确认出库并通知供应商</el-button></div><div v-if="supplierSide && !current.supplierAcknowledgedAt" style="margin-top:20px"><el-input v-model="note" type="textarea" :rows="2" placeholder="接收备注（选填）" /><el-button type="primary" style="margin-top:12px" @click="act('ack')">确认接收退单</el-button></div><p v-if="current.supplierNote" class="muted">供应商备注：{{ current.supplierNote }}</p></template></el-drawer>
    <el-dialog v-model="createOpen" title="新建采购退货草稿" width="min(650px,94vw)"><el-form label-position="top"><el-form-item label="原采购订单" required><el-select v-model="orderId" filterable style="width:100%" @change="quantities = []"><el-option v-for="item in returnableOrders" :key="item.id" :label="`${item.id} · ${demo.getSupplier(item.supplierId)?.name} · ${item.store}`" :value="item.id" /></el-select></el-form-item><el-form-item label="退货原因" required><el-input v-model="reason" type="textarea" :rows="2" /></el-form-item><template v-if="selectedOrder"><div v-for="(line,index) in selectedOrder.lines" :key="line.sku" class="return-line"><span>{{ line.name }} · 已验收 {{ flow.received(selectedOrder,index) }} · 可退 {{ remaining(selectedOrder,index) }} {{ line.unit }}</span><el-input-number v-model="quantities[index]" :min="0" :max="Math.max(0,remaining(selectedOrder,index))" :step="1" /></div></template></el-form><template #footer><el-button @click="createOpen = false">取消</el-button><el-button type="primary" @click="createReturn">保存草稿</el-button></template></el-dialog>
  </div>
</template>

<style scoped>.return-line{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:12px 0;border-bottom:1px solid #edf0f4}@media(max-width:600px){.return-line{align-items:flex-start;flex-direction:column}}</style>
