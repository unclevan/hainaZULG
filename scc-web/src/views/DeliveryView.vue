<script setup lang="ts">
import { computed, reactive, ref } from "vue";
import { ElMessage } from "element-plus";
import PageHeading from "@/shared/PageHeading.vue";
import { useDemoStore } from "@/domain/store";
import { useSupplyChainStore, type Shipment, type Receipt } from "@/domain/supplyChain";
import { isSupplierRole } from "@/shared/navigation";

const demo = useDemoStore();
const flow = useSupplyChainStore();
const supplierSide = computed(() => isSupplierRole(demo.role));
const canShip = computed(() => demo.role === "supplier");
const canReceive = computed(() => demo.role === "admin" || demo.role === "reviewer");
const selectedOrderId = ref("");
const shipOpen = ref(false);
const shipForm = reactive({ expectedAt: "", logisticsNo: "", quantities: [] as number[], note: "" });
const selectedShipment = ref<Shipment>();
const receiptOpen = ref(false);
const receiptForm = reactive({ quantities: [] as number[], batches: [] as string[], productionDates: [] as string[] });
const receiptNote = ref("");
const supplierId = ref("");
const keyword = ref("");
const rows = computed(() => flow.shipments.filter(item => (!supplierSide.value || flow.order(item.orderId)?.supplierId === demo.activeSupplierId) && (!supplierId.value || flow.order(item.orderId)?.supplierId === supplierId.value) && (!keyword.value.trim() || [item.id, item.orderId, item.logisticsNo].some(value => value.includes(keyword.value.trim())))));
const receiptRows = computed(() => flow.receipts.filter(item => (!supplierSide.value || flow.order(item.orderId)?.supplierId === demo.activeSupplierId) && (!supplierId.value || flow.order(item.orderId)?.supplierId === supplierId.value) && (!keyword.value.trim() || [item.id, item.orderId, item.shipmentId].some(value => value.includes(keyword.value.trim())))));
const currentReceipt = ref<Receipt>();
const detailOpen = ref(false);
function showReceipt(item: Receipt) { currentReceipt.value = item; detailOpen.value = true; }
const shippable = computed(() => flow.orders.filter(item => item.supplierId === demo.activeSupplierId && item.supplierConfirmedAt && item.status !== "已完成" && item.lines.some((_, i) => flow.shipped(item, i) < item.lines[i].quantity)));
const selectedOrder = computed(() => flow.order(selectedOrderId.value));
function openShip() { selectedOrderId.value = shippable.value[0]?.id || ""; Object.assign(shipForm, { expectedAt: "", logisticsNo: "", quantities: [], note: "" }); shipOpen.value = true; }
function saveShip() {
  if (!selectedOrder.value) return;
  try { flow.addShipment(selectedOrder.value.id, { ...shipForm, quantities: [...shipForm.quantities] }); shipOpen.value = false; ElMessage.success("发货通知已提交"); }
  catch (error) { ElMessage.warning((error as Error).message); }
}
function openReceipt(item: Shipment) {
  selectedShipment.value = item;
  Object.assign(receiptForm, { quantities: [...item.quantities], batches: item.quantities.map(() => ""), productionDates: item.quantities.map(() => "") });
  receiptOpen.value = true;
}
function saveReceipt() {
  if (!selectedShipment.value) return;
  try { flow.addReceipt(selectedShipment.value.id, { quantities: [...receiptForm.quantities], batches: [...receiptForm.batches], productionDates: [...receiptForm.productionDates] }); receiptOpen.value = false; ElMessage.success("验收单已记录"); }
  catch (error) { ElMessage.warning((error as Error).message); }
}
function acknowledge(item: Receipt) {
  try { flow.acknowledgeReceipt(item.id, receiptNote.value); receiptNote.value = ""; ElMessage.success("收货结果已确认"); }
  catch (error) { ElMessage.warning((error as Error).message); }
}
</script>

<template>
  <div>
    <PageHeading eyebrow="订单管理" title="发货与收货" description="供应商提交发货通知；PSI 按发货批次记录实收数量、批次和生产日期。">
      <el-button v-if="canShip" type="primary" :disabled="!shippable.length" @click="openShip">新建发货通知</el-button>
    </PageHeading>
    <section class="surface" style="margin-bottom: 18px">
      <div class="toolbar"><el-select v-if="!supplierSide" v-model="supplierId" clearable filterable placeholder="全部供应商" style="width:200px"><el-option v-for="item in demo.suppliers" :key="item.id" :label="item.name" :value="item.id" /></el-select><el-input v-model="keyword" clearable placeholder="订单、发货或验收单号" style="width:270px" /><span class="toolbar-spacer" /><span class="muted">{{ rows.length }} 批发货 · {{ receiptRows.length }} 批验收</span></div>
      <div class="surface-header"><div><h2>发货通知</h2><p>一张采购订单可分批发货，验收以每批通知为单位。</p></div></div>
      <div class="table-wrap"><el-table :data="rows" empty-text="暂无发货通知">
        <el-table-column prop="id" label="发货单号" min-width="140" />
        <el-table-column prop="orderId" label="采购订单" min-width="150" />
        <el-table-column v-if="!supplierSide" label="供应商" min-width="180"><template #default="{row}">{{ demo.getSupplier(flow.order(row.orderId)?.supplierId || '')?.name }}</template></el-table-column>
        <el-table-column prop="sentAt" label="发货日期" width="120" /><el-table-column prop="expectedAt" label="预计到货" width="120" />
        <el-table-column prop="logisticsNo" label="配送/物流单号" min-width="140" />
        <el-table-column label="状态" width="110"><template #default="{row}"><el-tag :type="row.receiptId ? 'success' : 'warning'">{{ row.receiptId ? '已验收' : '待验收' }}</el-tag></template></el-table-column>
        <el-table-column v-if="canReceive" label="操作" width="110"><template #default="{row}"><el-button v-if="!row.receiptId" link type="primary" @click="openReceipt(row)">登记验收</el-button></template></el-table-column>
      </el-table></div>
    </section>
    <section class="surface">
      <div class="surface-header"><div><h2>收货记录</h2><p>显示每批实收与发货差异；供应商可确认收货结果。</p></div></div>
      <div class="table-wrap"><el-table :data="receiptRows" empty-text="暂无收货记录">
        <el-table-column prop="id" label="验收单号" min-width="140" /><el-table-column prop="orderId" label="采购订单" min-width="150" />
        <el-table-column prop="receivedAt" label="验收日期" width="120" />
        <el-table-column label="实收/发货" width="130"><template #default="{row}">{{ row.quantities.reduce((a: number,b: number) => a+b,0) }} / {{ flow.shipments.find(item => item.id === row.shipmentId)?.quantities.reduce((a,b) => a+b,0) }}</template></el-table-column>
        <el-table-column label="批次号" min-width="140"><template #default="{row}">{{ row.batches.filter(Boolean).join('、') }}</template></el-table-column>
        <el-table-column label="供应商确认" width="120"><template #default="{row}"><el-tag :type="row.supplierAcknowledgedAt ? 'success' : 'warning'">{{ row.supplierAcknowledgedAt ? '已确认' : '待确认' }}</el-tag></template></el-table-column>
        <el-table-column label="操作" width="170"><template #default="{row}"><el-button link type="primary" @click="showReceipt(row)">查看差异</el-button><el-button v-if="canShip && !row.supplierAcknowledgedAt" link type="primary" @click="acknowledge(row)">确认结果</el-button></template></el-table-column>
      </el-table></div>
    </section>
    <el-dialog v-model="shipOpen" title="新建发货通知" width="min(640px, 94vw)">
      <el-form label-position="top">
        <el-form-item label="已确认的采购订单" required><el-select v-model="selectedOrderId" style="width: 100%"><el-option v-for="item in shippable" :key="item.id" :label="`${item.id} · ${item.store}`" :value="item.id" /></el-select></el-form-item>
        <template v-if="selectedOrder"><div v-for="(line,index) in selectedOrder.lines" :key="line.sku" class="quantity-row"><span>{{ line.name }}（待发 {{ line.quantity - flow.shipped(selectedOrder,index) }} {{ line.unit }}）</span><el-input-number v-model="shipForm.quantities[index]" :min="0" :max="line.quantity - flow.shipped(selectedOrder,index)" :step="1" /></div></template>
        <el-form-item label="配送/物流单号" required><el-input v-model="shipForm.logisticsNo" maxlength="50" /></el-form-item>
        <el-form-item label="预计到货日期" required><el-date-picker v-model="shipForm.expectedAt" type="date" value-format="YYYY-MM-DD" style="width: 100%" /></el-form-item>
        <el-form-item label="发货备注"><el-input v-model="shipForm.note" type="textarea" :rows="2" /></el-form-item>
      </el-form>
      <template #footer><el-button @click="shipOpen = false">取消</el-button><el-button type="primary" @click="saveShip">提交发货通知</el-button></template>
    </el-dialog>
    <el-dialog v-model="receiptOpen" :title="`登记验收 ${selectedShipment?.id || ''}`" width="min(700px, 94vw)">
      <template v-if="selectedShipment"><p class="muted">采购订单 {{ selectedShipment.orderId }}；本次发货数量是实收上限。</p>
        <div v-for="(line,index) in flow.order(selectedShipment.orderId)?.lines || []" :key="line.sku" class="receipt-row">
          <strong>{{ line.name }}（发货 {{ selectedShipment.quantities[index] || 0 }} {{ line.unit }}）</strong>
          <el-input-number v-model="receiptForm.quantities[index]" :min="0" :max="selectedShipment.quantities[index] || 0" :step="1" />
          <el-input v-model="receiptForm.batches[index]" placeholder="批次号" /><el-date-picker v-model="receiptForm.productionDates[index]" type="date" value-format="YYYY-MM-DD" placeholder="生产日期" />
        </div>
      </template>
      <template #footer><el-button @click="receiptOpen = false">取消</el-button><el-button type="primary" @click="saveReceipt">确认验收</el-button></template>
    </el-dialog>
    <el-drawer v-model="detailOpen" :title="`验收记录 ${currentReceipt?.id || ''}`" size="min(700px,95vw)"><template v-if="currentReceipt"><el-descriptions :column="2" border><el-descriptions-item label="原采购订单">{{ currentReceipt.orderId }}</el-descriptions-item><el-descriptions-item label="发货通知">{{ currentReceipt.shipmentId }}</el-descriptions-item><el-descriptions-item label="验收日期">{{ currentReceipt.receivedAt }}</el-descriptions-item><el-descriptions-item label="供应商确认">{{ currentReceipt.supplierAcknowledgedAt || '待确认' }}</el-descriptions-item></el-descriptions><h3 class="section-title" style="margin-top:24px">批次与数量差异</h3><el-table :data="flow.order(currentReceipt.orderId)?.lines || []" border><el-table-column prop="sku" label="商品编码" width="115" /><el-table-column prop="name" label="商品" min-width="140" /><el-table-column label="发货" width="75"><template #default="{$index}">{{ flow.shipments.find(item => item.id === currentReceipt?.shipmentId)?.quantities[$index] || 0 }}</template></el-table-column><el-table-column label="实收" width="75"><template #default="{$index}">{{ currentReceipt?.quantities[$index] || 0 }}</template></el-table-column><el-table-column label="差异" width="75"><template #default="{$index}">{{ (flow.shipments.find(item => item.id === currentReceipt?.shipmentId)?.quantities[$index] || 0) - (currentReceipt?.quantities[$index] || 0) }}</template></el-table-column><el-table-column label="批次 / 生产日期" min-width="150"><template #default="{$index}">{{ currentReceipt?.batches[$index] || '—' }} / {{ currentReceipt?.productionDates[$index] || '—' }}</template></el-table-column></el-table><p v-if="currentReceipt.supplierNote" class="muted">供应商备注：{{ currentReceipt.supplierNote }}</p></template></el-drawer>
  </div>
</template>

<style scoped>
.quantity-row { display:flex; align-items:center; justify-content:space-between; gap:12px; margin:12px 0; }
.receipt-row { display:grid; grid-template-columns:1fr 140px; gap:10px; padding:15px 0; border-bottom:1px solid #edf0f4; }
.receipt-row strong { grid-column:1 / -1; font-size:13px; }
@media(max-width:600px) { .quantity-row { align-items:flex-start; flex-direction:column; }.receipt-row { grid-template-columns:1fr; }.receipt-row strong { grid-column:auto; } }
</style>
