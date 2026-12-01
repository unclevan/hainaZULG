<script setup lang="ts">
import { computed, ref } from "vue";
import { ElMessage } from "element-plus";
import PageHeading from "@/shared/PageHeading.vue";
import { useDemoStore } from "@/domain/store";
import { useSupplyChainStore, type PurchaseOrder } from "@/domain/supplyChain";
import { useProductStore } from "@/domain/products";
import { isSupplierRole } from "@/shared/navigation";

const demo = useDemoStore();
const flow = useSupplyChainStore();
const catalog = useProductStore();
const supplierSide = computed(() => isSupplierRole(demo.role));
const canManage = computed(() => demo.role === "admin" || demo.role === "reviewer");
const supplierId = ref("");
const keyword = ref("");
const status = ref<string[]>([]);
const rows = computed(() => flow.orders.filter(item =>
  (!supplierSide.value || item.supplierId === demo.activeSupplierId) &&
  (!supplierSide.value || ["已下发", "部分到货", "已完成"].includes(item.status)) &&
  (!supplierId.value || item.supplierId === supplierId.value) &&
  (!status.value.length || status.value.includes(item.status)) &&
  (!keyword.value || [item.id, demo.getSupplier(item.supplierId)?.name || "", item.store].some(value => value.includes(keyword.value.trim())))
));
const current = ref<PurchaseOrder>();
const detailOpen = ref(false);
const note = ref("");
function show(item: PurchaseOrder) { current.value = item; note.value = item.supplierNote || ""; detailOpen.value = true; }
function confirm() {
  if (!current.value || !supplierSide.value || current.value.supplierId !== demo.activeSupplierId) return;
  try { flow.confirmOrder(current.value.id, note.value); ElMessage.success("订单已确认"); }
  catch (error) { ElMessage.warning((error as Error).message); }
}
const createOpen = ref(false);
const form = ref({ supplierId: "", store: "", warehouse: "", productCode: "", quantity: 1 });
const availableProducts = computed(() => catalog.products.filter(item => item.purchaseEnabled && item.offers.some(offer => offer.supplierId === form.value.supplierId)));
function createOrder() {
  const product = availableProducts.value.find(item => item.code === form.value.productCode);
  const offer = product?.offers.find(item => item.supplierId === form.value.supplierId);
  if (!product || !offer) { ElMessage.warning("请选择该供应商的可订货商品"); return; }
  try {
    const item = flow.createOrder({ supplierId: form.value.supplierId, store: form.value.store, warehouse: form.value.warehouse, lines: [{ sku: product.code, name: product.name, unit: offer.orderUnit, quantity: form.value.quantity, price: offer.price }] });
    createOpen.value = false; show(item); ElMessage.success("采购订单草稿已创建");
  } catch (error) { ElMessage.warning((error as Error).message); }
}
function act(kind: "submit" | "approve" | "reject") {
  if (!current.value) return;
  try {
    if (kind === "submit") flow.submitOrder(current.value.id);
    else flow.approveOrder(current.value.id, kind === "approve", note.value);
    ElMessage.success(kind === "submit" ? "已提交审批" : kind === "approve" ? "已审批并下发供应商" : "已退回草稿");
  } catch (error) { ElMessage.warning((error as Error).message); }
}
</script>

<template>
  <div>
    <PageHeading eyebrow="订单管理" :title="supplierSide ? '采购订单接收' : '采购订单管理'" :description="supplierSide ? '查看本企业已下发订单，确认后可分批发货。' : '管理全部供应商采购订单，从草稿审批、下发到分批到货。'">
      <el-button v-if="canManage" type="primary" @click="createOpen = true">新建采购订单</el-button>
    </PageHeading>
    <section class="surface">
      <div class="toolbar">
        <el-select v-if="!supplierSide" v-model="supplierId" clearable filterable placeholder="全部供应商" style="width: 190px"><el-option v-for="item in demo.suppliers" :key="item.id" :label="item.name" :value="item.id" /></el-select>
        <el-input v-model="keyword" clearable placeholder="搜索订单号、供应商或门店" style="width: 300px" />
        <el-select v-model="status" multiple collapse-tags collapse-tags-tooltip clearable placeholder="全部状态" style="width: 185px"><el-option v-for="value in supplierSide ? ['已下发','部分到货','已完成'] : ['草稿','待审批','已下发','部分到货','已完成']" :key="value" :label="value" :value="value" /></el-select>
        <span class="toolbar-spacer" /><span class="muted">共 {{ rows.length }} 笔订单</span>
      </div>
      <div class="table-wrap"><el-table :data="rows" empty-text="暂无匹配订单">
        <el-table-column prop="id" label="采购订单号" min-width="150" />
        <el-table-column v-if="!supplierSide" label="供应商" min-width="180"><template #default="{row}">{{ demo.getSupplier(row.supplierId)?.name }}</template></el-table-column>
        <el-table-column prop="store" label="收货门店" min-width="160" />
        <el-table-column label="来源" min-width="120"><template #default="{row}">{{ row.source || '历史采购订单' }}</template></el-table-column>
        <el-table-column prop="issuedAt" label="下发日期" width="125" />
        <el-table-column label="订单金额" width="120"><template #default="{row}">¥{{ flow.ordered(row).toFixed(2) }}</template></el-table-column>
        <el-table-column label="供应商确认" width="125"><template #default="{row}"><el-tag :type="row.supplierConfirmedAt ? 'success' : 'warning'">{{ row.supplierConfirmedAt ? '已确认' : '待确认' }}</el-tag></template></el-table-column>
        <el-table-column prop="status" label="订单状态" width="110" />
        <el-table-column label="操作" width="96" fixed="right"><template #default="{row}"><el-button link type="primary" @click="show(row)">查看详情</el-button></template></el-table-column>
      </el-table></div>
    </section>
    <el-drawer v-model="detailOpen" :title="`采购订单 ${current?.id || ''}`" size="min(760px, 95vw)">
      <template v-if="current">
        <el-descriptions :column="2" border>
          <el-descriptions-item label="供应商">{{ demo.getSupplier(current.supplierId)?.name }}</el-descriptions-item>
          <el-descriptions-item label="收货门店">{{ current.store }}</el-descriptions-item>
          <el-descriptions-item label="收货仓库">{{ current.warehouse }}</el-descriptions-item>
          <el-descriptions-item label="下发日期">{{ current.issuedAt }}</el-descriptions-item>
          <el-descriptions-item label="订单金额">¥{{ flow.ordered(current).toFixed(2) }}</el-descriptions-item>
          <el-descriptions-item label="确认时间">{{ current.supplierConfirmedAt || '待确认' }}</el-descriptions-item>
          <el-descriptions-item label="订单来源">{{ current.source || '历史采购订单' }}</el-descriptions-item>
          <el-descriptions-item label="审批单号">{{ current.approvalNo || '—' }}</el-descriptions-item>
        </el-descriptions>
        <h3 class="section-title" style="margin-top: 25px">商品明细</h3>
        <el-table :data="current.lines" border>
          <el-table-column prop="sku" label="SKU" width="115" /><el-table-column prop="name" label="商品" min-width="170" />
          <el-table-column prop="quantity" label="订购数量" width="100" /><el-table-column prop="unit" label="单位" width="75" />
          <el-table-column label="采购单价" width="100"><template #default="{row}">¥{{ row.price.toFixed(2) }}</template></el-table-column>
          <el-table-column label="已收数量" width="90"><template #default="{$index}">{{ flow.received(current!, $index) }}</template></el-table-column>
        </el-table>
        <div class="info-note" style="margin-top: 18px">订单号作为字符串保留，兼容旧系统数字单号与前导零；到货以 PSI 验收单为准。</div>
        <div v-if="canManage && current.status === '草稿'" style="margin-top:20px"><el-button type="primary" @click="act('submit')">提交审批</el-button></div>
        <div v-if="canManage && current.status === '待审批'" style="margin-top:20px"><el-input v-model="note" type="textarea" :rows="2" placeholder="审批意见；退回时必填" /><div style="display:flex;gap:10px;margin-top:12px"><el-button type="primary" @click="act('approve')">审批通过并下发</el-button><el-button @click="act('reject')">退回草稿</el-button></div></div>
        <el-form v-if="supplierSide && current.supplierId === demo.activeSupplierId && !current.supplierConfirmedAt" label-position="top" style="margin-top: 22px">
          <el-form-item label="确认备注（选填）"><el-input v-model="note" type="textarea" :rows="3" maxlength="200" show-word-limit /></el-form-item>
          <el-button type="primary" @click="confirm">确认接收订单</el-button>
        </el-form>
        <p v-else-if="current.supplierNote" class="muted">确认备注：{{ current.supplierNote }}</p>
      </template>
    </el-drawer>
    <el-dialog v-model="createOpen" title="新建采购订单草稿" width="min(600px,94vw)"><el-form label-position="top"><el-form-item label="供应商" required><el-select v-model="form.supplierId" filterable style="width:100%" @change="form.productCode = ''"><el-option v-for="item in demo.suppliers" :key="item.id" :label="item.name" :value="item.id" /></el-select></el-form-item><el-form-item label="收货门店" required><el-input v-model="form.store" /></el-form-item><el-form-item label="收货仓库" required><el-input v-model="form.warehouse" /></el-form-item><el-form-item label="供货商品" required><el-select v-model="form.productCode" filterable style="width:100%"><el-option v-for="item in availableProducts" :key="item.code" :label="`${item.code} · ${item.name}`" :value="item.code" /></el-select></el-form-item><el-form-item label="订购数量" required><el-input-number v-model="form.quantity" :min="1" :step="1" /></el-form-item><p class="muted">采购价取自商品供货关系；保存后可提交审批。</p></el-form><template #footer><el-button @click="createOpen = false">取消</el-button><el-button type="primary" @click="createOrder">保存草稿</el-button></template></el-dialog>
  </div>
</template>
