import { ref } from "vue";
import { defineStore } from "pinia";
import { useBrandStore } from "./brands";
import { useCategoryStore } from "./categories";

export const productStatuses = ["新商品", "正常商品", "观察商品", "暂停订货", "暂停销售", "停止订货", "停止销售", "淘汰商品", "删除商品"] as const;
export type ProductStatus = typeof productStatuses[number];
export interface SupplierOffer {
  id: string;
  supplierId: string;
  supplierCode: string;
  price: number;
  orderUnit: string;
  unitsPerOrder: number;
  minOrder: number;
  deliveryDays: number;
  preferred: boolean;
}
export interface QualityReport {
  id: string;
  supplierId: string;
  number: string;
  validUntil: string;
  note: string;
  fileName: string;
  fileData?: string;
  uploadedAt: string;
}
export interface ProductImage {
  id: string;
  name: string;
  dataUrl: string;
}
export interface Product {
  id: string;
  code: string;
  name: string;
  receiptName: string;
  specification: string;
  unit: string;
  origin: string;
  taxRate: number;
  brandId: string;
  legacyBrand: string;
  categoryId: string;
  barcodes: string[];
  images: ProductImage[];
  status: ProductStatus;
  purchaseEnabled: boolean;
  saleEnabled: boolean;
  offers: SupplierOffer[];
  reports: QualityReport[];
  updatedAt: string;
  spuId?: string;
  packageBaseCode?: string;
  unitsPerPackage?: number;
}

export interface ProductRequestInput {
  name: string; receiptName: string; specification: string; unit: string; origin: string; taxRate: number;
  brandId: string; categoryId: string; barcodes: string[]; images: ProductImage[]; supplierCode: string; price: number;
  orderUnit: string; unitsPerOrder: number; minOrder: number; deliveryDays: number; note: string;
  packageBaseCode: string; unitsPerPackage: number;
}
export interface ProductRequest extends ProductRequestInput {
  id: string; supplierId: string; status: "pending" | "returned" | "approved";
  version: number; previousId?: string; submittedAt: string; reviewedAt?: string; reviewedBy?: string;
  reviewNote?: string; productId?: string; decision?: "create" | "link";
}

const key = "haina-psi-products-v1";
const requestKey = "haina-psi-product-requests-v1";
const sample = (code: string, barcode: string, name: string, specification: string, unit: string, price: number, taxRate: number, supplierId: string, categoryId: string, legacyBrand: string, status: ProductStatus = "新商品"): Product => ({
  id: `product-${code}`, code, name, receiptName: name, specification, unit, origin: "详见实物", taxRate,
  brandId: "", legacyBrand, categoryId, barcodes: [barcode], images: [], status, purchaseEnabled: true, saleEnabled: true,
  offers: [{ id: `offer-${code}`, supplierId, supplierCode: code, price, orderUnit: unit, unitsPerOrder: 1, minOrder: 1, deliveryDays: 2, preferred: true }],
  reports: [], updatedAt: "2026-11-28"
});
const initial: Product[] = [
  sample("1100500477", "6916306223705", "平望小乳瓜200g", "200g", "袋", 3.1, 9, "sup-4", "0001:tc:21008", "平望"),
  sample("1100500476", "6916306000054", "平望糖醋蒜100g", "100g", "袋", 2.1, 9, "sup-4", "0001:tc:11003", "平望"),
  sample("1100500475", "6916306000832", "平望榨菜丝100g", "100g", "袋", 1, 9, "sup-4", "0001:tc:11003", "平望"),
  sample("3900100044", "6920377911195", "罗技MK470白色键盘", "MK470", "个", 215, 13, "sup-5", "0001:tc:37005", "罗技", "正常商品"),
  sample("6800200372", "6974352532677", "滴露消毒喷雾月下山茶380ml", "380ml", "瓶", 47.2, 13, "sup-5", "0001:tc:68002", "滴露"),
  sample("2200101082", "6941704444810", "新希望青苹果茉莉冰奶450ml", "450ml", "瓶", 13.4, 13, "sup-1", "0001:tc:06008", "新希望"),
  { ...sample("0600100001", "6972316000001", "青禾饮用水550ml", "550ml", "瓶", 1.6, 13, "sup-1", "0001:tc:06001", "", "正常商品"), brandId: "brand-qinghe", reports: [{ id: "report-demo-1", supplierId: "sup-1", number: "JC-2026-018", validUntil: "2027-06-30", note: "年度检测", fileName: "青禾饮用水质检报告.pdf", uploadedAt: "2026-11-18 10:30" }] },
  { ...sample("0600400002", "6972316000002", "山屿轻饮拿铁350ml", "350ml", "瓶", 6.8, 13, "sup-2", "0001:tc:06004", "", "正常商品"), brandId: "brand-shanyu" }
];
const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
function load(): Product[] {
  try { const raw = localStorage.getItem(key); return raw ? (JSON.parse(raw) as Product[]).map(row => ({ ...row, images: row.images || [] })) : clone(initial); }
  catch { return clone(initial); }
}
function loadRequests(): ProductRequest[] {
  try { const raw = localStorage.getItem(requestKey); return raw ? (JSON.parse(raw) as ProductRequest[]).map(row => ({ ...row, images: row.images || [], packageBaseCode: row.packageBaseCode || "", unitsPerPackage: row.unitsPerPackage || 1 })) : []; }
  catch { return []; }
}
const businessTime = () => new Date().toLocaleString("sv-SE", { timeZone: "Asia/Shanghai" });
export const useProductStore = defineStore("products", () => {
  const products = ref<Product[]>(load());
  const requests = ref<ProductRequest[]>(loadRequests());
  if (typeof window !== "undefined") window.addEventListener("storage", event => {
    if (event.key === key) products.value = load();
    if (event.key === requestKey) requests.value = loadRequests();
  });
  function persist() { localStorage.setItem(key, JSON.stringify(products.value)); }
  function persistRequests() { localStorage.setItem(requestKey, JSON.stringify(requests.value)); }
  function save(input: Product) {
    const code = input.code.trim();
    if (!/^\d{10,13}$/.test(code)) throw new Error("商品编码须为 10—13 位数字，保留历史编码的前导零");
    if (products.value.some(row => row.id !== input.id && row.code === code)) throw new Error("商品编码已存在");
    if (!input.name.trim() || !input.brandId || !input.categoryId || !input.unit.trim()) throw new Error("请填写名称、品牌、分类和最小单位");
    const codes = input.barcodes.map(value => value.trim()).filter(Boolean);
    if (new Set(codes).size !== codes.length) throw new Error("同一商品不能添加重复条码");
    if (codes.some(value => !/^\d{8,14}$/.test(value))) throw new Error("条码须为 8—14 位数字");
    if (products.value.some(row => row.id !== input.id && row.barcodes.some(value => codes.includes(value)))) throw new Error("条码已关联其他商品");
    if (input.images.length > 5) throw new Error("每个商品最多上传 5 张图片");
    const old = products.value.find(row => row.id === input.id);
    if (old && products.value.some(row => row.packageBaseCode === old.code) && (old.code !== code || old.brandId !== input.brandId || old.categoryId !== input.categoryId)) throw new Error("该基础 SKU 已有关联包装，请先处理包装规格关系再修改编码、品牌或分类");
    const base = input.packageBaseCode ? products.value.find(row => row.code === input.packageBaseCode) : undefined;
    if (input.packageBaseCode && (!base || base.id === input.id || !!base.packageBaseCode)) throw new Error("包装规格须关联已有的基础销售 SKU，不能循环或多级嵌套");
    if (base && (!Number.isInteger(input.unitsPerPackage) || input.unitsPerPackage! <= 1)) throw new Error("每包装包含数量须为大于 1 的整数");
    if (base && (base.brandId !== input.brandId || base.categoryId !== input.categoryId)) throw new Error("同一 SPU 下的包装 SKU 应使用相同品牌和分类");
    const next = clone({ ...input, code, barcodes: codes, spuId: base ? base.spuId || base.id : old?.packageBaseCode ? input.id : input.spuId || input.id, packageBaseCode: base?.code || "", unitsPerPackage: base ? input.unitsPerPackage : 1, updatedAt: new Date().toISOString().slice(0, 10) });
    const index = products.value.findIndex(row => row.id === next.id);
    if (index < 0) products.value.unshift(next); else products.value[index] = next;
    persist();
  }
  function updateOffers(id: string, offers: SupplierOffer[]) {
    const row = products.value.find(item => item.id === id);
    if (!row) return;
    row.offers = clone(offers); row.updatedAt = new Date().toISOString().slice(0, 10); persist();
  }
  function addReport(id: string, report: QualityReport) {
    const row = products.value.find(item => item.id === id);
    if (!row) return;
    row.reports.unshift(clone(report)); persist();
  }
  function submitRequest(supplierId: string, input: ProductRequestInput, previousId = "") {
    const name = input.name.trim();
    const barcodes = input.barcodes.map(value => value.trim()).filter(Boolean);
    if (!supplierId || !name || !input.unit.trim() || !input.brandId || !input.categoryId || !barcodes.length) throw new Error("请填写商品名称、单位、品牌、分类和至少一个条码");
    if (!useBrandStore().data.brands.some(row => row.id === input.brandId && row.active)) throw new Error("请选择已启用的品牌；如品牌尚未建档，请先申请新品牌");
    const category = useCategoryStore();
    if (category.category(input.categoryId)?.level !== "tc" || !category.isSelectable(input.categoryId)) throw new Error("请选择已启用的四级商品分类");
    if (barcodes.some(value => !/^\d{8,14}$/.test(value)) || new Set(barcodes).size !== barcodes.length) throw new Error("条码须为 8—14 位数字，且不能重复");
    if (input.images.length > 5) throw new Error("每个商品最多上传 5 张图片");
    if (!Number.isFinite(input.price) || input.price < 0 || !Number.isFinite(input.taxRate) || input.taxRate < 0 || input.taxRate > 100 || !input.orderUnit.trim() || input.unitsPerOrder <= 0 || input.minOrder <= 0 || input.deliveryDays < 0) throw new Error("请完整填写供货价、税率、订货单位及供货条件");
    const base = input.packageBaseCode ? products.value.find(row => row.code === input.packageBaseCode) : undefined;
    if (input.packageBaseCode && (!base || !!base.packageBaseCode || base.brandId !== input.brandId || base.categoryId !== input.categoryId || !Number.isInteger(input.unitsPerPackage) || input.unitsPerPackage <= 1)) throw new Error("包装 SKU 须关联同品牌、同分类的基础销售 SKU，并填写每包装数量");
    if (base && !base.offers.some(offer => offer.supplierId === supplierId)) throw new Error("只能关联本企业已供货的基础销售 SKU");
    if (products.value.some(row => row.offers.some(offer => offer.supplierId === supplierId) && row.barcodes.some(code => barcodes.includes(code)))) throw new Error("本企业已关联该条码商品，请直接查看商品资料");
    if (requests.value.some(row => row.supplierId === supplierId && row.status === "pending" && row.barcodes.some(code => barcodes.includes(code)))) throw new Error("该商品条码已有待审核申请");
    const previous = previousId ? requests.value.find(row => row.id === previousId && row.supplierId === supplierId && row.status === "returned") : undefined;
    if (previousId && !previous) throw new Error("只有本企业已退回的申请可以修改后重提");
    const item: ProductRequest = { ...clone(input), name, barcodes, supplierId, id: crypto.randomUUID(), status: "pending", version: previous ? previous.version + 1 : 1, previousId: previous?.id, submittedAt: businessTime() };
    requests.value.unshift(item); persistRequests(); return item;
  }
  function reviewRequest(id: string, action: "create" | "link" | "return", value: string, note: string, actor: string) {
    const item = requests.value.find(row => row.id === id && row.status === "pending");
    if (!item) throw new Error("该商品申请已处理");
    if (action === "return") {
      if (!note.trim()) throw new Error("请填写退回补正原因");
      Object.assign(item, { status: "returned", reviewNote: note.trim(), reviewedAt: businessTime(), reviewedBy: actor });
      persistRequests(); return item;
    }
    if (!useBrandStore().data.brands.some(row => row.id === item.brandId && row.active) || !useCategoryStore().isSelectable(item.categoryId)) throw new Error("申请的品牌或分类已停用，请退回补正");
    const duplicateBarcode = products.value.find(row => row.barcodes.some(code => item.barcodes.includes(code)));
    let product: Product;
    if (action === "create") {
      const code = value.trim();
      if (!/^\d{10,13}$/.test(code) || products.value.some(row => row.code === code)) throw new Error("请分配未使用的 10—13 位内部商品编码");
      if (duplicateBarcode) throw new Error(`条码已在商品 ${duplicateBarcode.code} 中，请关联现有商品`);
      const base = item.packageBaseCode ? products.value.find(row => row.code === item.packageBaseCode) : undefined;
      if (item.packageBaseCode && (!base || !!base.packageBaseCode || base.brandId !== item.brandId || base.categoryId !== item.categoryId)) throw new Error("基础销售 SKU 已变化，请退回供应商重新确认包装关系");
      const id = crypto.randomUUID();
      product = { id, code, name: item.name, receiptName: item.receiptName || item.name, specification: item.specification, unit: item.unit, origin: item.origin, taxRate: item.taxRate, brandId: item.brandId, legacyBrand: "", categoryId: item.categoryId, barcodes: clone(item.barcodes), images: clone(item.images), status: "新商品", purchaseEnabled: false, saleEnabled: false, offers: [], reports: [], updatedAt: businessTime().slice(0, 10), spuId: base?.spuId || base?.id || id, packageBaseCode: base?.code || "", unitsPerPackage: base ? item.unitsPerPackage : 1 };
      products.value.unshift(product);
    } else {
      product = products.value.find(row => row.code === value.trim())!;
      if (!product) throw new Error("请选择现有商品");
      if (product.offers.some(offer => offer.supplierId === item.supplierId)) throw new Error("该供应商已关联此商品");
      if (duplicateBarcode && duplicateBarcode.id !== product.id) throw new Error(`条码属于商品 ${duplicateBarcode.code}，不可关联其他商品`);
      if (!product.barcodes.some(code => item.barcodes.includes(code))) throw new Error("关联现有商品时，申请条码须与现有商品条码一致");
      if (product.brandId !== item.brandId || product.categoryId !== item.categoryId || product.unit !== item.unit) throw new Error("申请品牌、分类或销售单位与现有商品不一致，请退回核对");
      if ((product.packageBaseCode || "") !== (item.packageBaseCode || "") || (item.packageBaseCode && product.unitsPerPackage !== item.unitsPerPackage)) throw new Error("包装规格关系与现有商品不一致，请退回核对");
      const newImages = item.images.filter(image => !product.images.some(existing => existing.dataUrl === image.dataUrl));
      if (product.images.length + newImages.length > 5) throw new Error("关联商品后图片会超过 5 张，请退回供应商调整图片");
      product.images.push(...clone(newImages));
    }
    product.offers.push({ id: crypto.randomUUID(), supplierId: item.supplierId, supplierCode: item.supplierCode.trim(), price: item.price, orderUnit: item.orderUnit.trim(), unitsPerOrder: item.unitsPerOrder, minOrder: item.minOrder, deliveryDays: item.deliveryDays, preferred: product.offers.length === 0 });
    Object.assign(item, { status: "approved", productId: product.id, decision: action, reviewNote: note.trim(), reviewedAt: businessTime(), reviewedBy: actor });
    persist(); persistRequests(); return item;
  }
  return { products, requests, save, updateOffers, addReport, submitRequest, reviewRequest };
});
