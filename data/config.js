/**
 * 静态配置 — EU 27 国 VAT 税率、币种列表、支付渠道参数、fallback 汇率
 * 所有数据通过 window.CONFIG 暴露给其他模块
 */
window.CONFIG = {
  // EU 27 成员国及标准 VAT 税率 (2026)
  countries: [
    { code: 'AT', name: '奥地利', flag: '🇦🇹', vat: 0.20 },
    { code: 'BE', name: '比利时', flag: '🇧🇪', vat: 0.21 },
    { code: 'BG', name: '保加利亚', flag: '🇧🇬', vat: 0.20 },
    { code: 'HR', name: '克罗地亚', flag: '🇭🇷', vat: 0.25 },
    { code: 'CY', name: '塞浦路斯', flag: '🇨🇾', vat: 0.19 },
    { code: 'CZ', name: '捷克', flag: '🇨🇿', vat: 0.21 },
    { code: 'DK', name: '丹麦', flag: '🇩🇰', vat: 0.25 },
    { code: 'EE', name: '爱沙尼亚', flag: '🇪🇪', vat: 0.22 },
    { code: 'FI', name: '芬兰', flag: '🇫🇮', vat: 0.255 },
    { code: 'FR', name: '法国', flag: '🇫🇷', vat: 0.20 },
    { code: 'DE', name: '德国', flag: '🇩🇪', vat: 0.19 },
    { code: 'GR', name: '希腊', flag: '🇬🇷', vat: 0.24 },
    { code: 'HU', name: '匈牙利', flag: '🇭🇺', vat: 0.27 },
    { code: 'IE', name: '爱尔兰', flag: '🇮🇪', vat: 0.23 },
    { code: 'IT', name: '意大利', flag: '🇮🇹', vat: 0.22 },
    { code: 'LV', name: '拉脱维亚', flag: '🇱🇻', vat: 0.21 },
    { code: 'LT', name: '立陶宛', flag: '🇱🇹', vat: 0.21 },
    { code: 'LU', name: '卢森堡', flag: '🇱🇺', vat: 0.17 },
    { code: 'MT', name: '马耳他', flag: '🇲🇹', vat: 0.18 },
    { code: 'NL', name: '荷兰', flag: '🇳🇱', vat: 0.21 },
    { code: 'PL', name: '波兰', flag: '🇵🇱', vat: 0.23 },
    { code: 'PT', name: '葡萄牙', flag: '🇵🇹', vat: 0.23 },
    { code: 'RO', name: '罗马尼亚', flag: '🇷🇴', vat: 0.19 },
    { code: 'SK', name: '斯洛伐克', flag: '🇸🇰', vat: 0.23 },
    { code: 'SI', name: '斯洛文尼亚', flag: '🇸🇮', vat: 0.22 },
    { code: 'ES', name: '西班牙', flag: '🇪🇸', vat: 0.21 },
    { code: 'SE', name: '瑞典', flag: '🇸🇪', vat: 0.25 }
  ],

  // 支持的币种
  currencies: [
    { code: 'CNY', name: '人民币', symbol: '¥' },
    { code: 'USD', name: '美元', symbol: '$' },
    { code: 'GBP', name: '英镑', symbol: '£' },
    { code: 'JPY', name: '日元', symbol: '¥' },
    { code: 'HKD', name: '港币', symbol: 'HK$' },
    { code: 'EUR', name: '欧元', symbol: '€' }
  ],

  // 支付渠道参数
  paymentMethods: [
    { id: 'credit_card', name: '全币种信用卡', rate: 0.015 },
    { id: 'wise', name: 'Wise', rate: 0.004 },
    { id: 'digital_bank', name: '数字银行 (ZA Bank)', rate: 0.005 },
    { id: 'virtual_card', name: '虚拟信用卡', rate: 0.01 }
  ],

  // 关税阈值和税率
  dutyThresholdEUR: 150,
  dutyRate: 0.05,

  // 海关处理费 (EUR)
  customsFeeEUR: 3,

  // fallback 汇率（API 失败时使用，基于 EUR）
  fallbackRates: {
    EUR: 1,
    CNY: 7.85,
    USD: 1.08,
    GBP: 0.86,
    JPY: 164.5,
    HKD: 8.45
  }
};
