/**
 * 汇率服务 — 调用 ExchangeRate-API，内存缓存，fallback 处理
 */
window.RateService = {
  _cache: null,
  _isLive: false,

  fetchRates: function(fallbackRates) {
    var self = this;

    if (self._cache) {
      return Promise.resolve({ rates: self._cache, isLive: self._isLive });
    }

    var apiKey = 'DEMO_KEY';
    var url = 'https://v6.exchangerate-api.com/v6/' + apiKey + '/latest/EUR';

    return fetch(url)
      .then(function(response) {
        if (!response.ok) throw new Error('API response ' + response.status);
        return response.json();
      })
      .then(function(data) {
        if (data.result !== 'success') throw new Error('API error: ' + data.result);
        self._cache = data.conversion_rates;
        self._isLive = true;
        return { rates: self._cache, isLive: true };
      })
      .catch(function(err) {
        console.warn('汇率 API 请求失败，使用 fallback 汇率:', err.message);
        self._cache = fallbackRates || (window.CONFIG && window.CONFIG.fallbackRates) || { EUR: 1 };
        self._isLive = false;
        return { rates: self._cache, isLive: false };
      });
  },

  convert: function(amount, from, to) {
    if (!this._cache) return amount;
    if (from === to) return amount;

    var fromRate = this._cache[from] || 1;
    var toRate = this._cache[to] || 1;

    return (amount / fromRate) * toRate;
  },

  isLive: function() {
    return this._isLive;
  }
};
