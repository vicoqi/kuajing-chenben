"use client";

import { useEffect, useState, useCallback } from "react";
import type {
  RulesConfig,
  Country,
  Currency,
  ProductTaxCategory,
  PaymentMethod,
  TaxMode,
  DutyMode,
  ClearanceProvider,
  PolicyTimeline,
  HsDutyRule,
} from "@/types";

interface RulesResponse {
  id: string;
  version: string;
  isActive: boolean;
  content: RulesConfig;
  createdAt: string;
  updatedAt: string;
}

type TabKey =
  | "countries"
  | "currencies"
  | "productTaxCategories"
  | "payment"
  | "taxModes"
  | "clearance"
  | "hsDuty"
  | "policy";

const tabs: { key: TabKey; label: string }[] = [
  { key: "countries", label: "国家管理" },
  { key: "currencies", label: "币种管理" },
  { key: "productTaxCategories", label: "商品税类" },
  { key: "payment", label: "支付渠道" },
  { key: "taxModes", label: "税务/关税模式" },
  { key: "clearance", label: "清关渠道" },
  { key: "hsDuty", label: "HS编码税率" },
  { key: "policy", label: "政策时间线" },
];

export default function RulesEditorPage() {
  const [content, setContent] = useState<RulesConfig | null>(null);
  const [activeTab, setActiveTab] = useState<TabKey>("countries");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  useEffect(() => {
    fetch("/api/rules")
      .then((res) => {
        if (!res.ok) throw new Error("Failed to fetch rules");
        return res.json();
      })
      .then((data: RulesResponse) => {
        setContent(JSON.parse(JSON.stringify(data.content)));
      })
      .catch((err) => setMessage({ type: "error", text: err.message }))
      .finally(() => setLoading(false));
  }, []);

  const updateContent = useCallback(
    (updater: (prev: RulesConfig) => RulesConfig) => {
      setContent((prev) => (prev ? updater(prev) : prev));
    },
    []
  );

  async function handleSave() {
    if (!content) return;
    setSaving(true);
    setMessage(null);

    try {
      const version = new Date().toISOString();
      const res = await fetch("/api/rules", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ version, content }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Save failed");
      }
      const data: RulesResponse = await res.json();
      setContent(JSON.parse(JSON.stringify(data.content)));
      setMessage({ type: "success", text: "保存成功" });
    } catch (err) {
      setMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Save failed",
      });
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <p className="text-fresh-secondary">加载中...</p>
      </div>
    );
  }

  if (!content) {
    return (
      <div className="bg-white rounded-2xl shadow-sm p-6 text-center">
        <p className="text-red-500">无法加载规则配置</p>
      </div>
    );
  }

  return (
    <div>
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-semibold">规则编辑</h1>
        <button
          onClick={handleSave}
          disabled={saving}
          className="bg-fresh-accent text-white rounded-lg px-5 py-2 text-sm font-medium hover:bg-fresh-accent-hover transition-colors disabled:opacity-50"
        >
          {saving ? "保存中..." : "保存"}
        </button>
      </div>

      {/* Message banner */}
      {message && (
        <div
          className={`rounded-lg px-4 py-3 text-sm mb-4 ${
            message.type === "success"
              ? "bg-green-50 text-green-700"
              : "bg-red-50 text-red-700"
          }`}
        >
          {message.text}
        </div>
      )}

      {/* Tab bar */}
      <div className="flex gap-1 bg-white rounded-xl p-1 shadow-sm mb-6 overflow-x-auto">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`px-3 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors ${
              activeTab === tab.key
                ? "bg-fresh-accent text-white"
                : "text-fresh-secondary hover:text-fresh-text"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab content */}
      <div className="bg-white rounded-2xl shadow-sm p-6">
        {activeTab === "countries" && (
          <CountriesEditor
            countries={content.countries}
            onChange={(countries) =>
              updateContent((c) => ({ ...c, countries }))
            }
          />
        )}
        {activeTab === "currencies" && (
          <CurrenciesEditor
            currencies={content.currencies}
            fallbackRates={content.fallbackRates}
            onChange={(currencies, fallbackRates) =>
              updateContent((c) => ({ ...c, currencies, fallbackRates }))
            }
          />
        )}
        {activeTab === "productTaxCategories" && (
          <ProductTaxCategoriesEditor
            categories={content.productTaxCategories || []}
            onChange={(productTaxCategories) =>
              updateContent((c) => ({ ...c, productTaxCategories }))
            }
          />
        )}
        {activeTab === "payment" && (
          <PaymentEditor
            methods={content.paymentMethods}
            onChange={(paymentMethods) =>
              updateContent((c) => ({ ...c, paymentMethods }))
            }
          />
        )}
        {activeTab === "taxModes" && (
          <TaxModesEditor
            taxModes={content.taxModes}
            dutyModes={content.dutyModes}
            onChange={(taxModes, dutyModes) =>
              updateContent((c) => ({ ...c, taxModes, dutyModes }))
            }
          />
        )}
        {activeTab === "clearance" && (
          <ClearanceEditor
            providers={content.clearanceProviders}
            onChange={(clearanceProviders) =>
              updateContent((c) => ({ ...c, clearanceProviders }))
            }
          />
        )}
        {activeTab === "hsDuty" && (
          <HsEditor
            hsDutyRates={content.hsDutyRates}
            hsDutyRules={content.hsDutyRules || []}
            onChange={(hsDutyRates, hsDutyRules) =>
              updateContent((c) => ({ ...c, hsDutyRates, hsDutyRules }))
            }
          />
        )}
        {activeTab === "policy" && (
          <PolicyEditor
            policyTimeline={content.policyTimeline}
            onChange={(policyTimeline) =>
              updateContent((c) => ({ ...c, policyTimeline }))
            }
          />
        )}
      </div>
    </div>
  );
}

/* ============================================================
 * Sub-editor components
 * ============================================================ */

const inputCls = "bg-fresh-bg rounded-lg px-2 py-1.5 text-sm outline-none focus:ring-2 focus:ring-fresh-accent";
const btnAdd = "text-fresh-accent text-sm font-medium hover:underline";
const btnDel = "text-red-400 text-lg hover:text-red-600 leading-none";

function CountriesEditor({
  countries,
  onChange,
}: {
  countries: Country[];
  onChange: (v: Country[]) => void;
}) {
  function add() {
    onChange([
      ...countries,
      {
        code: "",
        name: "",
        flag: "",
        vat: 0,
        vatRule: { defaultVat: 0, categoryRates: {} },
      },
    ]);
  }
  function remove(i: number) {
    onChange(countries.filter((_, idx) => idx !== i));
  }
  function update(i: number, field: keyof Country, value: string | number) {
    const next = [...countries];
    next[i] = { ...next[i], [field]: value };
    onChange(next);
  }
  function updateDefaultVat(i: number, value: number) {
    const next = [...countries];
    const current = next[i];
    next[i] = {
      ...current,
      vat: value,
      vatRule: {
        defaultVat: value,
        categoryRates: current.vatRule?.categoryRates || {},
      },
    };
    onChange(next);
  }
  function updateCategoryRates(i: number, raw: string) {
    let categoryRates: Record<string, number> = {};
    try {
      categoryRates = raw.trim() ? JSON.parse(raw) : {};
    } catch {
      return;
    }
    const next = [...countries];
    const current = next[i];
    next[i] = {
      ...current,
      vatRule: {
        defaultVat: current.vatRule?.defaultVat ?? current.vat,
        categoryRates,
      },
    };
    onChange(next);
  }

  return (
    <div>
      <h2 className="text-lg font-semibold mb-4">国家管理</h2>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-fresh-secondary border-b">
              <th className="text-left py-2 font-medium">国旗</th>
              <th className="text-left py-2 font-medium">代码</th>
              <th className="text-left py-2 font-medium">名称</th>
              <th className="text-left py-2 font-medium">默认 VAT %</th>
              <th className="text-left py-2 font-medium">类目 VAT(JSON)</th>
              <th className="py-2 w-8"></th>
            </tr>
          </thead>
          <tbody>
            {countries.map((c, i) => (
              <tr key={i} className="border-b border-gray-50">
                <td className="py-2 pr-2">
                  <input
                    className={inputCls + " w-16"}
                    value={c.flag}
                    onChange={(e) => update(i, "flag", e.target.value)}
                  />
                </td>
                <td className="py-2 pr-2">
                  <input
                    className={inputCls + " w-20"}
                    value={c.code}
                    onChange={(e) => update(i, "code", e.target.value)}
                  />
                </td>
                <td className="py-2 pr-2">
                  <input
                    className={inputCls + " w-32"}
                    value={c.name}
                    onChange={(e) => update(i, "name", e.target.value)}
                  />
                </td>
                <td className="py-2 pr-2">
                  <input
                    type="number"
                    step="0.01"
                    className={inputCls + " w-20"}
                    value={c.vatRule?.defaultVat ?? c.vat}
                    onChange={(e) =>
                      updateDefaultVat(i, parseFloat(e.target.value) || 0)
                    }
                  />
                </td>
                <td className="py-2 pr-2">
                  <textarea
                    className={inputCls + " w-48 min-h-16"}
                    value={JSON.stringify(c.vatRule?.categoryRates || {}, null, 2)}
                    onChange={(e) => updateCategoryRates(i, e.target.value)}
                    placeholder='{"books":0.07}'
                  />
                </td>
                <td className="py-2 text-center">
                  <button className={btnDel} onClick={() => remove(i)}>
                    &times;
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <button className={btnAdd + " mt-3"} onClick={add}>
        + 添加国家
      </button>
    </div>
  );
}

function ProductTaxCategoriesEditor({
  categories,
  onChange,
}: {
  categories: ProductTaxCategory[];
  onChange: (v: ProductTaxCategory[]) => void;
}) {
  function add() {
    onChange([
      ...categories,
      { id: "", name: "", description: "", hsPrefixes: [] },
    ]);
  }
  function remove(i: number) {
    onChange(categories.filter((_, idx) => idx !== i));
  }
  function update(
    i: number,
    field: keyof ProductTaxCategory,
    value: string | string[]
  ) {
    const next = [...categories];
    next[i] = { ...next[i], [field]: value };
    onChange(next);
  }

  return (
    <div>
      <h2 className="text-lg font-semibold mb-4">商品税类</h2>
      <div className="space-y-4">
        {categories.map((category, i) => (
          <div key={i} className="border border-gray-100 rounded-xl p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="flex gap-2">
                <input
                  className={inputCls + " w-28"}
                  placeholder="ID"
                  value={category.id}
                  onChange={(e) => update(i, "id", e.target.value)}
                />
                <input
                  className={inputCls + " w-36"}
                  placeholder="名称"
                  value={category.name}
                  onChange={(e) => update(i, "name", e.target.value)}
                />
              </div>
              <button className={btnDel} onClick={() => remove(i)}>
                &times;
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <input
                className={inputCls + " w-full"}
                placeholder="描述"
                value={category.description || ""}
                onChange={(e) => update(i, "description", e.target.value)}
              />
              <input
                className={inputCls + " w-full"}
                placeholder="HS 前缀，逗号分隔"
                value={(category.hsPrefixes || []).join(",")}
                onChange={(e) =>
                  update(
                    i,
                    "hsPrefixes",
                    e.target.value
                      .split(",")
                      .map((item) => item.trim())
                      .filter(Boolean)
                  )
                }
              />
            </div>
          </div>
        ))}
      </div>
      <button className={btnAdd + " mt-3"} onClick={add}>
        + 添加商品税类
      </button>
    </div>
  );
}

function CurrenciesEditor({
  currencies,
  fallbackRates,
  onChange,
}: {
  currencies: Currency[];
  fallbackRates: Record<string, number>;
  onChange: (c: Currency[], f: Record<string, number>) => void;
}) {
  function add() {
    onChange(
      [...currencies, { code: "", name: "", symbol: "" }],
      fallbackRates
    );
  }
  function remove(i: number) {
    onChange(currencies.filter((_, idx) => idx !== i), fallbackRates);
  }
  function updateCurrency(i: number, field: keyof Currency, value: string) {
    const next = [...currencies];
    next[i] = { ...next[i], [field]: value };
    onChange(next, fallbackRates);
  }
  function updateRate(code: string, value: number) {
    onChange(currencies, { ...fallbackRates, [code]: value });
  }

  return (
    <div>
      <h2 className="text-lg font-semibold mb-4">币种管理</h2>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-fresh-secondary border-b">
              <th className="text-left py-2 font-medium">代码</th>
              <th className="text-left py-2 font-medium">名称</th>
              <th className="text-left py-2 font-medium">符号</th>
              <th className="text-left py-2 font-medium">兜底汇率</th>
              <th className="py-2 w-8"></th>
            </tr>
          </thead>
          <tbody>
            {currencies.map((c, i) => (
              <tr key={i} className="border-b border-gray-50">
                <td className="py-2 pr-2">
                  <input
                    className={inputCls + " w-20"}
                    value={c.code}
                    onChange={(e) =>
                      updateCurrency(i, "code", e.target.value)
                    }
                  />
                </td>
                <td className="py-2 pr-2">
                  <input
                    className={inputCls + " w-32"}
                    value={c.name}
                    onChange={(e) =>
                      updateCurrency(i, "name", e.target.value)
                    }
                  />
                </td>
                <td className="py-2 pr-2">
                  <input
                    className={inputCls + " w-16"}
                    value={c.symbol}
                    onChange={(e) =>
                      updateCurrency(i, "symbol", e.target.value)
                    }
                  />
                </td>
                <td className="py-2 pr-2">
                  <input
                    type="number"
                    step="0.0001"
                    className={inputCls + " w-28"}
                    value={fallbackRates[c.code] ?? ""}
                    onChange={(e) =>
                      updateRate(
                        c.code,
                        parseFloat(e.target.value) || 0
                      )
                    }
                  />
                </td>
                <td className="py-2 text-center">
                  <button className={btnDel} onClick={() => remove(i)}>
                    &times;
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <button className={btnAdd + " mt-3"} onClick={add}>
        + 添加币种
      </button>
    </div>
  );
}

function PaymentEditor({
  methods,
  onChange,
}: {
  methods: PaymentMethod[];
  onChange: (v: PaymentMethod[]) => void;
}) {
  function add() {
    onChange([
      ...methods,
      { id: "", name: "", rate: 0, checkoutRate: 0, importTaxRate: 0 },
    ]);
  }
  function remove(i: number) {
    onChange(methods.filter((_, idx) => idx !== i));
  }
  function update(
    i: number,
    field: keyof PaymentMethod,
    value: string | number
  ) {
    const next = [...methods];
    next[i] = { ...next[i], [field]: value };
    onChange(next);
  }

  return (
    <div>
      <h2 className="text-lg font-semibold mb-4">支付渠道</h2>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {methods.map((m, i) => (
          <div key={i} className="border border-gray-100 rounded-xl p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="flex gap-2">
                <input
                  className={inputCls + " w-24"}
                  placeholder="ID"
                  value={m.id}
                  onChange={(e) => update(i, "id", e.target.value)}
                />
                <input
                  className={inputCls + " w-28"}
                  placeholder="名称"
                  value={m.name}
                  onChange={(e) => update(i, "name", e.target.value)}
                />
              </div>
              <button className={btnDel} onClick={() => remove(i)}>
                &times;
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="text-xs text-fresh-secondary">费率 %</label>
                <input
                  type="number"
                  step="0.01"
                  className={inputCls + " w-full"}
                  value={m.rate}
                  onChange={(e) =>
                    update(i, "rate", parseFloat(e.target.value) || 0)
                  }
                />
              </div>
              <div>
                <label className="text-xs text-fresh-secondary">
                  结算费率 %
                </label>
                <input
                  type="number"
                  step="0.01"
                  className={inputCls + " w-full"}
                  value={m.checkoutRate}
                  onChange={(e) =>
                    update(
                      i,
                      "checkoutRate",
                      parseFloat(e.target.value) || 0
                    )
                  }
                />
              </div>
              <div>
                <label className="text-xs text-fresh-secondary">
                  进口费率 %
                </label>
                <input
                  type="number"
                  step="0.01"
                  className={inputCls + " w-full"}
                  value={m.importTaxRate}
                  onChange={(e) =>
                    update(
                      i,
                      "importTaxRate",
                      parseFloat(e.target.value) || 0
                    )
                  }
                />
              </div>
            </div>
          </div>
        ))}
      </div>
      <button className={btnAdd + " mt-3"} onClick={add}>
        + 添加支付渠道
      </button>
    </div>
  );
}

function TaxModesEditor({
  taxModes,
  dutyModes,
  onChange,
}: {
  taxModes: TaxMode[];
  dutyModes: DutyMode[];
  onChange: (t: TaxMode[], d: DutyMode[]) => void;
}) {
  function addTax() {
    onChange([...taxModes, { id: "", name: "" }], dutyModes);
  }
  function removeTax(i: number) {
    onChange(
      taxModes.filter((_, idx) => idx !== i),
      dutyModes
    );
  }
  function updateTax(i: number, field: keyof TaxMode, value: string) {
    const next = [...taxModes];
    next[i] = { ...next[i], [field]: value };
    onChange(next, dutyModes);
  }
  function addDuty() {
    onChange(taxModes, [...dutyModes, { id: "", name: "" }]);
  }
  function removeDuty(i: number) {
    onChange(
      taxModes,
      dutyModes.filter((_, idx) => idx !== i)
    );
  }
  function updateDuty(i: number, field: keyof DutyMode, value: string) {
    const next = [...dutyModes];
    next[i] = { ...next[i], [field]: value };
    onChange(taxModes, next);
  }

  return (
    <div>
      {/* Tax modes section */}
      <h2 className="text-lg font-semibold mb-4">税务模式</h2>
      <table className="w-full text-sm mb-4">
        <thead>
          <tr className="text-fresh-secondary border-b">
            <th className="text-left py-2 font-medium">ID</th>
            <th className="text-left py-2 font-medium">名称</th>
            <th className="py-2 w-8"></th>
          </tr>
        </thead>
        <tbody>
          {taxModes.map((t, i) => (
            <tr key={i} className="border-b border-gray-50">
              <td className="py-2 pr-2">
                <input
                  className={inputCls + " w-24"}
                  value={t.id}
                  onChange={(e) => updateTax(i, "id", e.target.value)}
                />
              </td>
              <td className="py-2 pr-2">
                <input
                  className={inputCls + " w-40"}
                  value={t.name}
                  onChange={(e) => updateTax(i, "name", e.target.value)}
                />
              </td>
              <td className="py-2 text-center">
                <button className={btnDel} onClick={() => removeTax(i)}>
                  &times;
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <button className={btnAdd + " mb-6"} onClick={addTax}>
        + 添加税务模式
      </button>

      {/* Duty modes section */}
      <h2 className="text-lg font-semibold mb-4">关税模式</h2>
      <table className="w-full text-sm mb-4">
        <thead>
          <tr className="text-fresh-secondary border-b">
            <th className="text-left py-2 font-medium">ID</th>
            <th className="text-left py-2 font-medium">名称</th>
            <th className="py-2 w-8"></th>
          </tr>
        </thead>
        <tbody>
          {dutyModes.map((d, i) => (
            <tr key={i} className="border-b border-gray-50">
              <td className="py-2 pr-2">
                <input
                  className={inputCls + " w-24"}
                  value={d.id}
                  onChange={(e) => updateDuty(i, "id", e.target.value)}
                />
              </td>
              <td className="py-2 pr-2">
                <input
                  className={inputCls + " w-40"}
                  value={d.name}
                  onChange={(e) => updateDuty(i, "name", e.target.value)}
                />
              </td>
              <td className="py-2 text-center">
                <button className={btnDel} onClick={() => removeDuty(i)}>
                  &times;
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <button className={btnAdd} onClick={addDuty}>
        + 添加关税模式
      </button>
    </div>
  );
}

function ClearanceEditor({
  providers,
  onChange,
}: {
  providers: ClearanceProvider[];
  onChange: (v: ClearanceProvider[]) => void;
}) {
  function add() {
    onChange([
      ...providers,
      { id: "", name: "", description: "", arrivalFeeEUR: 0, iossFeeEUR: 0 },
    ]);
  }
  function remove(i: number) {
    onChange(providers.filter((_, idx) => idx !== i));
  }
  function update(
    i: number,
    field: keyof ClearanceProvider,
    value: string | number | boolean
  ) {
    const next = [...providers];
    next[i] = { ...next[i], [field]: value };
    onChange(next);
  }

  return (
    <div>
      <h2 className="text-lg font-semibold mb-4">清关渠道</h2>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {providers.map((p, i) => (
          <div key={i} className="border border-gray-100 rounded-xl p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="flex gap-2">
                <input
                  className={inputCls + " w-24"}
                  placeholder="ID"
                  value={p.id}
                  onChange={(e) => update(i, "id", e.target.value)}
                />
                <input
                  className={inputCls + " w-28"}
                  placeholder="名称"
                  value={p.name}
                  onChange={(e) => update(i, "name", e.target.value)}
                />
              </div>
              <button className={btnDel} onClick={() => remove(i)}>
                &times;
              </button>
            </div>
            <div className="mb-2">
              <input
                className={inputCls + " w-full"}
                placeholder="描述"
                value={p.description || ""}
                onChange={(e) => update(i, "description", e.target.value)}
              />
            </div>
            {p.id !== "policy_default" && (
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-xs text-fresh-secondary">
                    到件费 (EUR)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    className={inputCls + " w-full"}
                    value={p.arrivalFeeEUR ?? 0}
                    onChange={(e) =>
                      update(
                        i,
                        "arrivalFeeEUR",
                        parseFloat(e.target.value) || 0
                      )
                    }
                  />
                </div>
                <div>
                  <label className="text-xs text-fresh-secondary">
                    IOSS费 (EUR)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    className={inputCls + " w-full"}
                    value={p.iossFeeEUR ?? 0}
                    onChange={(e) =>
                      update(
                        i,
                        "iossFeeEUR",
                        parseFloat(e.target.value) || 0
                      )
                    }
                  />
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
      <button className={btnAdd + " mt-3"} onClick={add}>
        + 添加清关渠道
      </button>
    </div>
  );
}

function HsEditor({
  hsDutyRates,
  hsDutyRules,
  onChange,
}: {
  hsDutyRates: Record<string, number>;
  hsDutyRules: HsDutyRule[];
  onChange: (rates: Record<string, number>, rules: HsDutyRule[]) => void;
}) {
  const entries = Object.entries(hsDutyRates);

  function add() {
    onChange({ ...hsDutyRates, "": 0 }, hsDutyRules);
  }
  function remove(key: string) {
    const next = { ...hsDutyRates };
    delete next[key];
    onChange(next, hsDutyRules);
  }
  function updateKey(oldKey: string, newKey: string) {
    const next: Record<string, number> = {};
    for (const [k, v] of Object.entries(hsDutyRates)) {
      next[k === oldKey ? newKey : k] = v;
    }
    onChange(next, hsDutyRules);
  }
  function updateValue(key: string, value: number) {
    onChange({ ...hsDutyRates, [key]: value }, hsDutyRules);
  }
  function addRuleVersion() {
    onChange(hsDutyRates, [
      ...hsDutyRules,
      { effectiveFrom: "", effectiveTo: "", rates: {} },
    ]);
  }
  function removeRuleVersion(i: number) {
    onChange(
      hsDutyRates,
      hsDutyRules.filter((_, idx) => idx !== i)
    );
  }
  function updateRuleVersion(
    i: number,
    field: keyof HsDutyRule,
    value: string | Record<string, number>
  ) {
    const next = [...hsDutyRules];
    next[i] = { ...next[i], [field]: value };
    onChange(hsDutyRates, next);
  }
  function parseRatesText(raw: string): Record<string, number> | null {
    try {
      return raw.trim() ? JSON.parse(raw) : {};
    } catch {
      return null;
    }
  }

  return (
    <div>
      <h2 className="text-lg font-semibold mb-4">HS 编码税率</h2>
      <div className="mb-6">
        <h3 className="text-sm font-medium text-fresh-text mb-3">
          版本化 HS 规则
        </h3>
        <div className="space-y-4">
          {hsDutyRules.map((rule, i) => (
            <div key={i} className="border border-gray-100 rounded-xl p-4">
              <div className="flex items-center justify-between mb-3">
                <span className="text-sm font-medium text-fresh-secondary">
                  版本 {i + 1}
                </span>
                <button className={btnDel} onClick={() => removeRuleVersion(i)}>
                  &times;
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2 mb-3">
                <div>
                  <label className="text-xs text-fresh-secondary">生效日期</label>
                  <input
                    type="date"
                    className={inputCls + " w-full"}
                    value={rule.effectiveFrom}
                    onChange={(e) =>
                      updateRuleVersion(i, "effectiveFrom", e.target.value)
                    }
                  />
                </div>
                <div>
                  <label className="text-xs text-fresh-secondary">结束日期</label>
                  <input
                    type="date"
                    className={inputCls + " w-full"}
                    value={rule.effectiveTo || ""}
                    onChange={(e) =>
                      updateRuleVersion(i, "effectiveTo", e.target.value)
                    }
                  />
                </div>
              </div>
              <div>
                <label className="text-xs text-fresh-secondary">
                  税率映射(JSON)
                </label>
                <textarea
                  className={inputCls + " w-full min-h-28"}
                  value={JSON.stringify(rule.rates || {}, null, 2)}
                  onChange={(e) => {
                    const parsed = parseRatesText(e.target.value);
                    if (parsed) updateRuleVersion(i, "rates", parsed);
                  }}
                  placeholder='{"4202":0.08,"6109":0.12}'
                />
              </div>
            </div>
          ))}
        </div>
        <button className={btnAdd + " mt-3"} onClick={addRuleVersion}>
          + 添加 HS 规则版本
        </button>
      </div>

      <h3 className="text-sm font-medium text-fresh-text mb-3">
        旧版 HS 税率回退表
      </h3>
      <table className="w-full text-sm">
        <thead>
          <tr className="text-fresh-secondary border-b">
            <th className="text-left py-2 font-medium">HS 前缀</th>
            <th className="text-left py-2 font-medium">税率 %</th>
            <th className="py-2 w-8"></th>
          </tr>
        </thead>
        <tbody>
          {entries.map(([prefix, rate]) => (
            <tr key={prefix} className="border-b border-gray-50">
              <td className="py-2 pr-2">
                <input
                  className={inputCls + " w-32"}
                  value={prefix}
                  onChange={(e) => updateKey(prefix, e.target.value)}
                />
              </td>
              <td className="py-2 pr-2">
                <input
                  type="number"
                  step="0.01"
                  className={inputCls + " w-24"}
                  value={rate}
                  onChange={(e) =>
                    updateValue(prefix, parseFloat(e.target.value) || 0)
                  }
                />
              </td>
              <td className="py-2 text-center">
                <button className={btnDel} onClick={() => remove(prefix)}>
                  &times;
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <button className={btnAdd + " mt-3"} onClick={add}>
        + 添加 HS 编码
      </button>
    </div>
  );
}

function PolicyEditor({
  policyTimeline,
  onChange,
}: {
  policyTimeline: PolicyTimeline[];
  onChange: (v: PolicyTimeline[]) => void;
}) {
      function add() {
    onChange([
      ...policyTimeline,
      {
        effectiveFrom: "",
        effectiveTo: "",
        thresholdBasis: "cif",
        dutyThresholdEUR: 150,
        dutyRateAboveThreshold: 0,
        dutyBaseIncludesShipping: false,
        smallParcelMaxItemValueEUR: 0,
        smallParcelFixedDutyEUR: 0,
        customsClearanceFeeArrivalEUR: 0,
        customsClearanceFeeIossEUR: 0,
        vatBaseIncludesShipping: true,
        vatBaseIncludesCustomsClearanceFee: false,
      },
    ]);
  }
  function remove(i: number) {
    onChange(policyTimeline.filter((_, idx) => idx !== i));
  }
  function update(
    i: number,
    field: keyof PolicyTimeline,
    value: string | number | boolean
  ) {
    const next = [...policyTimeline];
    next[i] = { ...next[i], [field]: value };
    onChange(next);
  }

  const numFields: {
    key: keyof PolicyTimeline;
    label: string;
  }[] = [
    { key: "dutyThresholdEUR", label: "关税起征点 (EUR)" },
    { key: "dutyRateAboveThreshold", label: "关税率 %" },
    { key: "smallParcelFixedDutyEUR", label: "小包裹固定关税 (EUR)" },
    {
      key: "smallParcelMaxItemValueEUR",
      label: "小包裹最大商品价值 (EUR)",
    },
    { key: "customsClearanceFeeArrivalEUR", label: "到件清关费 (EUR)" },
    { key: "customsClearanceFeeIossEUR", label: "IOSS清关费 (EUR)" },
  ];

  const checkFields: { key: keyof PolicyTimeline; label: string }[] = [
    { key: "dutyBaseIncludesShipping", label: "关税基数含运费" },
    { key: "vatBaseIncludesShipping", label: "VAT基数含物流成本" },
    {
      key: "vatBaseIncludesCustomsClearanceFee",
      label: "VAT基数含清关费",
    },
  ];

  return (
    <div>
      <h2 className="text-lg font-semibold mb-4">政策时间线</h2>
      <div className="space-y-4">
        {policyTimeline.map((p, i) => (
          <div key={i} className="border border-gray-100 rounded-xl p-4">
            <div className="flex items-center justify-between mb-3">
              <span className="text-sm font-medium text-fresh-secondary">
                阶段 {i + 1}
              </span>
              <button className={btnDel} onClick={() => remove(i)}>
                &times;
              </button>
            </div>

            {/* Date fields */}
            <div className="grid grid-cols-2 gap-2 mb-3">
              <div>
                <label className="text-xs text-fresh-secondary">生效日期</label>
                <input
                  type="date"
                  className={inputCls + " w-full"}
                  value={p.effectiveFrom}
                  onChange={(e) =>
                    update(i, "effectiveFrom", e.target.value)
                  }
                />
              </div>
              <div>
                <label className="text-xs text-fresh-secondary">
                  结束日期
                </label>
                <input
                  type="date"
                  className={inputCls + " w-full"}
                  value={p.effectiveTo || ""}
                  onChange={(e) =>
                    update(i, "effectiveTo", e.target.value)
                  }
                />
              </div>
            </div>

            {/* Threshold basis */}
            <div className="mb-3">
              <label className="text-xs text-fresh-secondary">
                计算基准
              </label>
              <input
                className={inputCls + " w-full"}
                value={p.thresholdBasis}
                onChange={(e) =>
                  update(i, "thresholdBasis", e.target.value)
                }
              />
            </div>

            {/* Numeric fields */}
            <div className="grid grid-cols-2 md:grid-cols-3 gap-2 mb-3">
              {numFields.map((f) => (
                <div key={f.key}>
                  <label className="text-xs text-fresh-secondary">
                    {f.label}
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    className={inputCls + " w-full"}
                    value={p[f.key] as number}
                    onChange={(e) =>
                      update(
                        i,
                        f.key,
                        parseFloat(e.target.value) || 0
                      )
                    }
                  />
                </div>
              ))}
            </div>

            {/* Checkbox fields */}
            <div className="flex gap-4">
              {checkFields.map((f) => (
                <label
                  key={f.key}
                  className="flex items-center gap-2 text-sm cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={p[f.key] as boolean}
                    onChange={(e) =>
                      update(i, f.key, e.target.checked)
                    }
                    className="rounded"
                  />
                  {f.label}
                </label>
              ))}
            </div>
          </div>
        ))}
      </div>
      <button className={btnAdd + " mt-3"} onClick={add}>
        + 添加政策阶段
      </button>
    </div>
  );
}
