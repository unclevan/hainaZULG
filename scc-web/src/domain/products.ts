import { ref } from "vue";
import { defineStore } from "pinia";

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
  status: ProductStatus;
  purchaseEnabled: boolean;
  saleEnabled: boolean;
  offers: SupplierOffer[];
  reports: QualityReport[];
  updatedAt: string;
}

const key = "haina-psi-products-v1";
const sample = (code: string, barcode: string, name: string, specification: string, unit: string, price: number, taxRate: number, supplierId: string, categoryId: string, legacyBrand: string, status: ProductStatus = "新商品"): Product => ({
  id: `product-${code}`, code, name, receiptName: name, specification, unit, origin: "详见实物", taxRate,
  brandId: "", legacyBrand, categoryId, barcodes: [barcode], status, purchaseEnabled: true, saleEnabled: true,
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
  try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) as Product[] : clone(initial); }
  catch { return clone(initial); }
}
export const useProductStore = defineStore("products", () => {
  const products = ref<Product[]>(load());
  if (typeof window !== "undefined") window.addEventListener("storage", event => {
    if (event.key === key) products.value = load();
  });
  function persist() { localStorage.setItem(key, JSON.stringify(products.value)); }
  function save(input: Product) {
    const code = input.code.trim();
    if (!/^\d{10,13}$/.test(code)) throw new Error("商品编码须为 10—13 位数字，保留历史编码的前导零");
    if (products.value.some(row => row.id !== input.id && row.code === code)) throw new Error("商品编码已存在");
    if (!input.name.trim() || !input.brandId || !input.categoryId || !input.unit.trim()) throw new Error("请填写名称、品牌、分类和最小单位");
    const codes = input.barcodes.map(value => value.trim()).filter(Boolean);
    if (new Set(codes).size !== codes.length) throw new Error("同一商品不能添加重复条码");
    if (codes.some(value => !/^\d{8,14}$/.test(value))) throw new Error("条码须为 8—14 位数字");
    if (products.value.some(row => row.id !== input.id && row.barcodes.some(value => codes.includes(value)))) throw new Error("条码已关联其他商品");
    const next = clone({ ...input, code, barcodes: codes, updatedAt: new Date().toISOString().slice(0, 10) });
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
  return { products, save, updateOffers, addReport };
});
