<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { ElMessage } from "element-plus";
import PageHeading from "@/shared/PageHeading.vue";
import { useProductStore } from "@/domain/products";
import { useTransferStore, warehouses, type StockAdjustment } from "@/domain/transfers";

const route = useRoute();
const router = useRouter();
const stock = useTransferStore();
const catalog = useProductStore();
const keyword = ref("");
const warehouseFilter = ref("");
const statuses = ref<string[]>([]);
const page = ref(1);
const size = ref(10);
const rows = computed(() => stock.adjustments.filter(row => (!warehouseFilter.value || row.warehouseId === warehouseFilter.value) && (!statuses.value.length || statuses.value.includes(row.status)) && (!keyword.value.trim() || [row.id, row.productCode, row.productName, row.reason].some(value => value.toLowerCase().includes(keyword.value.trim().toLowerCase())))));
const visible = computed(() => rows.value.slice((page.value - 1) * size.value, page.value * size.value));
const currentId = ref("");
const current = computed(() => stock.adjustments.find(row => row.id === currentId.value));
const detailOpen = ref(false);
const reviewNote = ref("");
function show(item: StockAdjustment) { currentId.value = item.id; reviewNote.value = ""; detailOpen.value = true; }
watch(() => route.query.id, value => { if (typeof value === "string") { const item = stock.adjustments.find(row => row.id === value); if (item) show(item); } }, { immediate: true });
const createOpen = ref(false);
const warehouseId = ref("");
const productCode = ref("");
const direction = ref<"增加" | "减少">("增加");
const quantity = ref(1);
const reason = ref("");
const selectable = computed(() => stock.positions.filter(pos => pos.warehouseId === warehouseId.value).map(pos => ({ ...pos, product: catalog.products.find(item => item.code === pos.productCode) })));
const selected = computed(() => selectable.value.find(item => item.productCode === productCode.value));
function openCreate() { warehouseId.value = ""; productCode.value = ""; direction.value = "增加"; quantity.value = 1; reason.value = ""; createOpen.value = true; }
function create() { try { const item = stock.createAdjustment(warehouseId.value, productCode.value, selected.value?.product?.name || productCode.value, selected.value?.product?.unit || "", quantity.value * (direction.value === "增加" ? 1 : -1), reason.value, "仓管员"); createOpen.value = false; show(item); ElMessage.success("调整单已创建，审批前不改变库存"); } catch (error) { ElMessage.warning((error as Error).message); } }
function review(approved: boolean) { if (!current.value) return; try { stock.reviewAdjustment(current.value.id, approved, "库存审核员", reviewNote.value); ElMessage.success(approved ? "审批通过，库存已调整并生成流水" : "调整单已驳回"); } catch (error) { ElMessage.warning((error as Error).message); } }
function reset() { keyword.value = ""; warehouseFilter.value = ""; statuses.value = []; page.value = 1; }
function goMovements() { detailOpen.value = false; router.push({ path: "/inventory/movements", query: { product: current.value?.id } }); }
</script>

<template>
  <div><PageHeading eyebrow="库存管理 / ADJUSTMENT" title="库存调整" description="处理非盘点产生的单品库存修正；申请与审批分开，审批通过后记账。"><el-button type="primary" @click="openCreate">新建调整单</el-button></PageHeading>
    <div class="info-note" style="margin-bottom:18px">调整量只作用于可用库存，锁定和在途数量不直接修改。盘点差异请从“库存盘点”审核入账；报损、拆箱与生产须使用各自业务单据，后续单独设计。</div>
    <section class="surface"><div class="toolbar"><el-input v-model="keyword" clearable placeholder="调整单／商品／原因" style="width:230px" @keyup.enter="page = 1" /><el-select v-model="warehouseFilter" clearable filterable placeholder="全部仓库" style="width:190px" @change="page = 1"><el-option v-for="item in warehouses" :key="item.id" :label="item.name" :value="item.id" /></el-select><el-select v-model="statuses" multiple collapse-tags collapse-tags-tooltip clearable placeholder="全部状态" style="width:180px" @change="page = 1"><el-option v-for="item in ['待审批','已通过','已驳回']" :key="item" :label="item" :value="item" /></el-select><el-button type="primary" @click="page = 1">查询</el-button><el-button @click="reset">清空</el-button><span class="toolbar-spacer" /><span class="muted">共 {{ rows.length }} 笔</span></div>
      <div class="table-wrap"><el-table :data="visible" row-key="id" empty-text="暂无调整单，可新建申请开始演示"><el-table-column prop="id" label="调整单号" width="165" /><el-table-column label="仓库" min-width="150"><template #default="{ row }">{{ stock.warehouse(row.warehouseId)?.name }}</template></el-table-column><el-table-column prop="productCode" label="商品编码" width="130" /><el-table-column prop="productName" label="商品名称" min-width="170" show-overflow-tooltip /><el-table-column label="调整量" width="95" align="right"><template #default="{ row }"><strong :class="row.delta < 0 ? 'decrease' : 'increase'">{{ row.delta > 0 ? '+' : '' }}{{ row.delta }} {{ row.unit }}</strong></template></el-table-column><el-table-column prop="reason" label="原因" min-width="160" show-overflow-tooltip /><el-table-column prop="createdAt" label="申请时间" width="155" /><el-table-column label="状态" width="95"><template #default="{ row }"><el-tag :type="row.status === '已通过' ? 'success' : row.status === '已驳回' ? 'danger' : 'warning'">{{ row.status }}</el-tag></template></el-table-column><el-table-column label="操作" width="90" fixed="right"><template #default="{ row }"><el-button link type="primary" @click="show(row)">查看处理</el-button></template></el-table-column></el-table></div>
      <div class="table-footer"><span>仅已通过的单据改变可用库存</span><el-pagination v-model:current-page="page" v-model:page-size="size" :total="rows.length" :page-sizes="[10, 20, 50]" layout="prev, pager, next, sizes" /></div>
    </section>
    <el-dialog v-model="createOpen" title="新建库存调整单" width="min(620px,95vw)"><el-form label-position="top"><el-form-item label="调整仓库" required><el-select v-model="warehouseId" filterable style="width:100%" @change="productCode = ''"><el-option v-for="item in warehouses" :key="item.id" :label="item.name" :value="item.id" /></el-select></el-form-item><el-form-item label="商品" required><el-select v-model="productCode" filterable style="width:100%" placeholder="选择仓库已有记录的商品"><el-option v-for="row in selectable" :key="row.productCode" :label="`${row.productCode} · ${row.product?.name || row.productCode}（可用 ${row.available}）`" :value="row.productCode" /></el-select></el-form-item><div class="adjustment-inputs"><el-form-item label="方向"><el-radio-group v-model="direction"><el-radio value="增加">增加</el-radio><el-radio value="减少">减少</el-radio></el-radio-group></el-form-item><el-form-item label="数量" required><el-input-number v-model="quantity" :min="1" :precision="0" :max="direction === '减少' ? Math.max(1, selected?.available || 1) : undefined" style="width:100%" /></el-form-item></div><el-form-item label="调整原因" required><el-input v-model="reason" type="textarea" :rows="3" placeholder="说明业务事实及凭证，便于审核追溯" /></el-form-item><div v-if="selected" class="info-note">调整前可用 {{ selected.available }} {{ selected.product?.unit || '' }}；预计调整后 {{ selected.available + quantity * (direction === '增加' ? 1 : -1) }}。</div></el-form><template #footer><el-button @click="createOpen = false">取消</el-button><el-button type="primary" @click="create">提交审批</el-button></template></el-dialog>
    <el-drawer v-model="detailOpen" :title="`调整单 ${current?.id || ''}`" size="min(680px,96vw)"><template v-if="current"><el-descriptions :column="2" border><el-descriptions-item label="仓库">{{ stock.warehouse(current.warehouseId)?.name }}</el-descriptions-item><el-descriptions-item label="状态">{{ current.status }}</el-descriptions-item><el-descriptions-item label="商品">{{ current.productCode }} · {{ current.productName }}</el-descriptions-item><el-descriptions-item label="调整量">{{ current.delta > 0 ? '+' : '' }}{{ current.delta }} {{ current.unit }}</el-descriptions-item><el-descriptions-item label="申请人／时间">{{ current.createdBy }} / {{ current.createdAt }}</el-descriptions-item><el-descriptions-item label="审核人／时间">{{ current.reviewedBy || '—' }} / {{ current.reviewedAt || '—' }}</el-descriptions-item><el-descriptions-item label="原因" :span="2">{{ current.reason }}</el-descriptions-item><el-descriptions-item v-if="current.reviewNote" label="审核意见" :span="2">{{ current.reviewNote }}</el-descriptions-item></el-descriptions><div v-if="current.status === '待审批'" class="drawer-actions"><el-input v-model="reviewNote" type="textarea" :rows="2" placeholder="审核意见；驳回时必填" /><el-button type="primary" @click="review(true)">审批通过并记账</el-button><el-button @click="review(false)">驳回</el-button></div><el-button v-if="current.status === '已通过'" style="margin-top:20px" plain @click="goMovements">查看调整流水</el-button></template></el-drawer>
  </div>
</template>

<style scoped>.adjustment-inputs{display:grid;grid-template-columns:1fr 1fr;gap:14px}.drawer-actions{display:flex;gap:10px;flex-wrap:wrap;margin-top:22px}.drawer-actions>.el-input{width:100%}.decrease{color:#df4a18}.increase{color:#285340}@media(max-width:600px){.adjustment-inputs{grid-template-columns:1fr}}</style>
