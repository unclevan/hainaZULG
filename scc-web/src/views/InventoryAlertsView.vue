<script setup lang="ts">
import { computed, ref } from "vue";
import { useRouter } from "vue-router";
import { ElMessage } from "element-plus";
import PageHeading from "@/shared/PageHeading.vue";
import { useProductStore } from "@/domain/products";
import { useTransferStore, warehouses, type AlertRule } from "@/domain/transfers";

const router = useRouter(); const stock = useTransferStore(); const catalog = useProductStore();
const warehouseFilter = ref(""); const keyword = ref(""); const types = ref<string[]>([]); const statuses = ref<string[]>([]); const page = ref(1); const size = ref(10);
const all = computed(() => stock.alertRules.map(rule => { const pos = stock.positions.find(row => row.warehouseId === rule.warehouseId && row.productCode === rule.productCode); const product = catalog.products.find(row => row.code === rule.productCode); return { ...rule, product, available: pos?.available ?? 0, status: !rule.enabled ? "已停用" : rule.type === "低库存" && (pos?.available ?? 0) <= rule.threshold || rule.type === "高库存" && (pos?.available ?? 0) >= rule.threshold ? "触发中" : "正常" }; }));
const rows = computed(() => all.value.filter(row => (!warehouseFilter.value || row.warehouseId === warehouseFilter.value) && (!types.value.length || types.value.includes(row.type)) && (!statuses.value.length || statuses.value.includes(row.status)) && (!keyword.value.trim() || [row.productCode, row.product?.name || ""].some(value => value.toLowerCase().includes(keyword.value.trim().toLowerCase())))));
const visible = computed(() => rows.value.slice((page.value - 1) * size.value, page.value * size.value));
const triggered = computed(() => all.value.filter(row => row.status === "触发中").length);
const createOpen = ref(false); const warehouseId = ref(""); const productCode = ref(""); const type = ref<AlertRule["type"]>("低库存"); const threshold = ref(10);
const selectable = computed(() => stock.positions.filter(row => row.warehouseId === warehouseId.value).map(row => ({ ...row, product: catalog.products.find(item => item.code === row.productCode) })));
function openCreate() { warehouseId.value = ""; productCode.value = ""; type.value = "低库存"; threshold.value = 10; createOpen.value = true; }
function create() { try { stock.saveAlertRule(warehouseId.value, productCode.value, type.value, threshold.value); createOpen.value = false; ElMessage.success("预警规则已保存"); } catch (error) { ElMessage.warning((error as Error).message); } }
function toggle(id: string) { stock.toggleAlertRule(id); ElMessage.success("规则状态已更新"); }
function reset() { warehouseFilter.value = ""; keyword.value = ""; types.value = []; statuses.value = []; page.value = 1; }
</script>

<template>
  <div><PageHeading eyebrow="库存管理 / ALERT" title="库存预警" description="按商品和仓库设置低库存、高库存阈值，查看当前触发结果。"><el-button type="primary" @click="openCreate">新增预警规则</el-button></PageHeading>
    <div class="alert-summary"><strong>{{ triggered }}</strong><span>条规则正在触发</span><el-button link type="primary" @click="router.push('/orders/suggestions')">查看采购建议</el-button></div>
    <div class="info-note" style="margin-bottom:18px">规则按当前可用库存判断。临期预警需要采购验收时录入真实批次与效期，正式数据接入后再启用；当前不生成虚构的临期记录。预警与采购建议的自动转单也待后续联动。</div>
    <section class="surface"><div class="toolbar"><el-input v-model="keyword" clearable placeholder="商品编码／名称" style="width:230px" @keyup.enter="page = 1" /><el-select v-model="warehouseFilter" clearable filterable placeholder="全部仓库" style="width:190px" @change="page = 1"><el-option v-for="item in warehouses" :key="item.id" :label="item.name" :value="item.id" /></el-select><el-select v-model="types" multiple collapse-tags collapse-tags-tooltip clearable placeholder="全部预警类型" style="width:170px" @change="page = 1"><el-option label="低库存" value="低库存" /><el-option label="高库存" value="高库存" /></el-select><el-select v-model="statuses" multiple collapse-tags collapse-tags-tooltip clearable placeholder="全部状态" style="width:170px" @change="page = 1"><el-option label="触发中" value="触发中" /><el-option label="正常" value="正常" /><el-option label="已停用" value="已停用" /></el-select><el-button type="primary" @click="page = 1">查询</el-button><el-button @click="reset">清空</el-button></div>
      <div class="table-wrap"><el-table :data="visible" row-key="id" empty-text="暂无符合条件的预警规则"><el-table-column label="仓库" min-width="145"><template #default="{ row }">{{ stock.warehouse(row.warehouseId)?.name }}</template></el-table-column><el-table-column prop="productCode" label="商品编码" width="130" /><el-table-column label="商品名称" min-width="180" show-overflow-tooltip><template #default="{ row }">{{ row.product?.name || row.productCode }}</template></el-table-column><el-table-column prop="type" label="类型" width="95" /><el-table-column prop="threshold" label="阈值" width="90" align="right" /><el-table-column prop="available" label="当前可用" width="100" align="right" /><el-table-column label="状态" width="100"><template #default="{ row }"><el-tag :type="row.status === '触发中' ? 'warning' : row.status === '正常' ? 'success' : 'info'">{{ row.status }}</el-tag></template></el-table-column><el-table-column label="操作" width="100" fixed="right"><template #default="{ row }"><el-button link type="primary" @click="toggle(row.id)">{{ row.enabled ? '停用' : '启用' }}</el-button></template></el-table-column></el-table></div>
      <div class="table-footer"><span>共 {{ rows.length }} 条规则</span><el-pagination v-model:current-page="page" v-model:page-size="size" :total="rows.length" :page-sizes="[10, 20, 50]" layout="prev, pager, next, sizes" /></div>
    </section>
    <el-dialog v-model="createOpen" title="新增库存预警规则" width="min(600px,95vw)"><el-form label-position="top"><el-form-item label="仓库" required><el-select v-model="warehouseId" filterable style="width:100%" @change="productCode = ''"><el-option v-for="item in warehouses" :key="item.id" :label="item.name" :value="item.id" /></el-select></el-form-item><el-form-item label="商品" required><el-select v-model="productCode" filterable style="width:100%" placeholder="选择仓库已有记录的商品"><el-option v-for="row in selectable" :key="row.productCode" :label="`${row.productCode} · ${row.product?.name || row.productCode}`" :value="row.productCode" /></el-select></el-form-item><el-form-item label="预警类型"><el-radio-group v-model="type"><el-radio value="低库存">低库存</el-radio><el-radio value="高库存">高库存</el-radio></el-radio-group></el-form-item><el-form-item label="可用库存阈值" required><el-input-number v-model="threshold" :min="0" :precision="0" style="width:100%" /></el-form-item><div class="info-note">{{ type === '低库存' ? '可用库存小于或等于阈值时触发。' : '可用库存大于或等于阈值时触发。' }}</div></el-form><template #footer><el-button @click="createOpen = false">取消</el-button><el-button type="primary" @click="create">保存规则</el-button></template></el-dialog>
  </div>
</template>

<style scoped>.alert-summary{display:flex;align-items:center;gap:10px;margin-bottom:16px;padding:16px 18px;background:#fff;border:1px solid #e7ebf1;border-radius:10px}.alert-summary strong{font-size:26px;color:#df4a18}.alert-summary span{color:#52667b}</style>
