<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { ElMessage } from "element-plus";
import PageHeading from "@/shared/PageHeading.vue";
import { useProductStore } from "@/domain/products";
import { useTransferStore, warehouses, type CountLine, type StockCount } from "@/domain/transfers";

const route = useRoute();
const router = useRouter();
const stock = useTransferStore();
const catalog = useProductStore();
const keyword = ref("");
const warehouseFilter = ref("");
const statuses = ref<string[]>([]);
const page = ref(1);
const size = ref(10);
const rows = computed(() => stock.counts.filter(row => (!warehouseFilter.value || row.warehouseId === warehouseFilter.value) && (!statuses.value.length || statuses.value.includes(row.status)) && (!keyword.value.trim() || [row.id, row.createdBy, ...row.lines.map(line => line.productCode), ...row.lines.map(line => line.productName)].some(value => value.toLowerCase().includes(keyword.value.trim().toLowerCase())))));
const visible = computed(() => rows.value.slice((page.value - 1) * size.value, page.value * size.value));
const currentId = ref("");
const current = computed(() => stock.counts.find(row => row.id === currentId.value));
const detailOpen = ref(false);
const editLines = ref<CountLine[]>([]);
const reviewNote = ref("");
function show(item: StockCount) { currentId.value = item.id; editLines.value = item.lines.map(line => ({ ...line })); reviewNote.value = ""; detailOpen.value = true; }
watch(() => route.query.id, value => { if (typeof value === "string") { const item = stock.counts.find(row => row.id === value); if (item) show(item); } }, { immediate: true });
const createOpen = ref(false);
const warehouseId = ref("");
const type = ref<StockCount["type"]>("抽盘");
const selectedCodes = ref<string[]>([]);
const selectable = computed(() => stock.positions.filter(row => row.warehouseId === warehouseId.value).map(row => ({ ...row, product: catalog.products.find(item => item.code === row.productCode) })));
function openCreate() { warehouseId.value = ""; type.value = "抽盘"; selectedCodes.value = []; createOpen.value = true; }
function create() { try { const item = stock.createCount(warehouseId.value, type.value, selectedCodes.value, "仓管员"); createOpen.value = false; show(item); ElMessage.success("盘点单已创建，账面数量已冻结为盘点快照"); } catch (error) { ElMessage.warning((error as Error).message); } }
function act(action: "save" | "submit" | "approve" | "return") {
  if (!current.value) return;
  try {
    if (action === "save" || action === "submit") stock.saveCount(current.value.id, editLines.value);
    if (action === "submit") stock.submitCount(current.value.id);
    if (action === "approve" || action === "return") stock.reviewCount(current.value.id, action === "approve", "库存审核员", reviewNote.value);
    editLines.value = current.value.lines.map(line => ({ ...line }));
    ElMessage.success(({ save: "盘点结果已保存", submit: "盘点单已提交审核", approve: "盘点通过，差异已记入库存流水", return: "已退回补录" })[action]);
  } catch (error) { ElMessage.warning((error as Error).message); }
}
function reset() { keyword.value = ""; warehouseFilter.value = ""; statuses.value = []; page.value = 1; }
const varianceCount = (item: StockCount) => item.lines.filter(line => line.actualQuantity !== undefined && line.actualQuantity !== line.systemQuantity).length;
function goMovements() { detailOpen.value = false; router.push({ path: "/inventory/movements", query: { product: current.value?.id } }); }
</script>

<template>
  <div><PageHeading eyebrow="库存管理 / STOCK COUNT" title="库存盘点" description="创建全盘或抽盘任务，录入实盘数量，审核差异后一次性调账。"><el-button type="primary" @click="openCreate">新建盘点单</el-button></PageHeading>
    <div class="info-note" style="margin-bottom:18px">盘点时记录当前现货（可用＋锁定）快照。提交前必须说明差异；审核时若账面库存已经变化，会阻止调账并要求重新盘点。PDA 离线录入和钉钉审批尚未接入原型。</div>
    <section class="surface"><div class="toolbar"><el-input v-model="keyword" clearable placeholder="盘点单号／商品" style="width:230px" @keyup.enter="page = 1" /><el-select v-model="warehouseFilter" clearable filterable placeholder="全部仓库" style="width:190px" @change="page = 1"><el-option v-for="item in warehouses" :key="item.id" :label="item.name" :value="item.id" /></el-select><el-select v-model="statuses" multiple collapse-tags collapse-tags-tooltip clearable placeholder="全部状态" style="width:190px" @change="page = 1"><el-option v-for="item in ['待盘点','盘点中','待审核','已退回','已完成']" :key="item" :label="item" :value="item" /></el-select><el-button type="primary" @click="page = 1">查询</el-button><el-button @click="reset">清空</el-button><span class="toolbar-spacer" /><span class="muted">共 {{ rows.length }} 笔</span></div>
      <div class="table-wrap"><el-table :data="visible" row-key="id" empty-text="暂无盘点单，可新建任务开始演示"><el-table-column prop="id" label="盘点单号" width="165" /><el-table-column label="仓库" min-width="150"><template #default="{ row }">{{ stock.warehouse(row.warehouseId)?.name }}</template></el-table-column><el-table-column prop="type" label="类型" width="80" /><el-table-column label="商品／差异" width="105"><template #default="{ row }">{{ row.lines.length }} / {{ varianceCount(row) }}</template></el-table-column><el-table-column prop="createdBy" label="创建人" width="110" /><el-table-column prop="createdAt" label="创建时间" width="155" /><el-table-column prop="submittedAt" label="提交时间" width="155"><template #default="{ row }">{{ row.submittedAt || '—' }}</template></el-table-column><el-table-column label="状态" width="110"><template #default="{ row }"><el-tag :type="row.status === '已完成' ? 'success' : row.status === '待审核' ? 'warning' : row.status === '已退回' ? 'danger' : 'info'">{{ row.status }}</el-tag></template></el-table-column><el-table-column label="操作" width="90" fixed="right"><template #default="{ row }"><el-button link type="primary" @click="show(row)">查看处理</el-button></template></el-table-column></el-table></div>
      <div class="table-footer"><span>按盘点单展示</span><el-pagination v-model:current-page="page" v-model:page-size="size" :total="rows.length" :page-sizes="[10, 20, 50]" layout="prev, pager, next, sizes" /></div>
    </section>
    <el-dialog v-model="createOpen" title="新建盘点单" width="min(640px,95vw)"><el-form label-position="top"><el-form-item label="盘点仓库" required><el-select v-model="warehouseId" filterable style="width:100%" @change="selectedCodes = []"><el-option v-for="item in warehouses" :key="item.id" :label="item.name" :value="item.id" /></el-select></el-form-item><el-form-item label="盘点类型"><el-radio-group v-model="type"><el-radio value="抽盘">抽盘</el-radio><el-radio value="全盘">全盘</el-radio></el-radio-group></el-form-item><el-form-item v-if="type === '抽盘'" label="盘点商品" required><el-select v-model="selectedCodes" multiple filterable collapse-tags collapse-tags-tooltip placeholder="选择仓库中的商品" style="width:100%"><el-option v-for="row in selectable" :key="row.productCode" :label="`${row.productCode} · ${row.product?.name || row.productCode}（现货 ${row.available + row.locked}）`" :value="row.productCode" /></el-select></el-form-item><div class="info-note">{{ type === '全盘' ? `将纳入该仓库的 ${selectable.length} 条商品记录。` : '抽盘只对选定商品生成盘点快照。' }}</div></el-form><template #footer><el-button @click="createOpen = false">取消</el-button><el-button type="primary" @click="create">创建任务</el-button></template></el-dialog>
    <el-drawer v-model="detailOpen" :title="`盘点单 ${current?.id || ''}`" size="min(900px,98vw)"><template v-if="current"><el-descriptions :column="2" border><el-descriptions-item label="仓库">{{ stock.warehouse(current.warehouseId)?.name }}</el-descriptions-item><el-descriptions-item label="类型／状态">{{ current.type }} / {{ current.status }}</el-descriptions-item><el-descriptions-item label="创建人／时间">{{ current.createdBy }} / {{ current.createdAt }}</el-descriptions-item><el-descriptions-item label="审核人／时间">{{ current.reviewedBy || '—' }} / {{ current.reviewedAt || '—' }}</el-descriptions-item></el-descriptions><p v-if="current.reviewNote" class="review-note">审核意见：{{ current.reviewNote }}</p><h3 class="section-title" style="margin-top:24px">盘点明细</h3><el-table :data="editLines" border><el-table-column prop="productCode" label="商品编码" width="130" /><el-table-column prop="productName" label="商品名称" min-width="170" /><el-table-column prop="systemQuantity" label="账面现货" width="95" align="right" /><el-table-column label="实盘数量" width="140"><template #default="{ row }"><el-input-number v-if="['待盘点','盘点中','已退回'].includes(current.status)" v-model="row.actualQuantity" :min="0" :precision="0" controls-position="right" style="width:120px" /><span v-else>{{ row.actualQuantity ?? '—' }}</span></template></el-table-column><el-table-column label="差异" width="75" align="right"><template #default="{ row }">{{ row.actualQuantity === undefined ? '—' : row.actualQuantity - row.systemQuantity }}</template></el-table-column><el-table-column label="差异原因" min-width="175"><template #default="{ row }"><el-input v-if="['待盘点','盘点中','已退回'].includes(current.status)" v-model="row.reason" placeholder="有差异时必填" /><span v-else>{{ row.reason || '—' }}</span></template></el-table-column><el-table-column prop="unit" label="单位" width="70" /></el-table><div class="drawer-actions"><template v-if="['待盘点','盘点中','已退回'].includes(current.status)"><el-button @click="act('save')">保存实盘</el-button><el-button type="primary" @click="act('submit')">提交审核</el-button></template><template v-if="current.status === '待审核'"><el-input v-model="reviewNote" type="textarea" :rows="2" placeholder="审核意见；退回时必填" /><el-button type="primary" @click="act('approve')">审核通过并调账</el-button><el-button @click="act('return')">退回补录</el-button></template><el-button v-if="current.status === '已完成'" plain @click="goMovements">查看调账流水</el-button></div></template></el-drawer>
  </div>
</template>

<style scoped>.review-note{margin-top:15px;padding:12px;background:#fff5e8;border-radius:8px;color:#91591e}.drawer-actions{display:flex;gap:10px;flex-wrap:wrap;margin-top:22px}.drawer-actions>.el-input{width:100%}</style>
