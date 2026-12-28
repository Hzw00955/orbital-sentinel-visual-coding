/* 星港残响 · 轨道突围 — storage.js：localStorage 封装，不可用时退回内存并标记。 */
(function (root) {
  'use strict';
  var SG = root.SG = root.SG || {};
  function memStore() {
    var s = {};
    return { getItem: function (k) { return Object.prototype.hasOwnProperty.call(s, k) ? s[k] : null; }, setItem: function (k, v) { s[k] = String(v); }, removeItem: function (k) { delete s[k]; } };
  }
  var persistent = false, store = memStore();
  try {
    if (typeof localStorage !== 'undefined') {
      var probe = '__sg10175_probe__';
      localStorage.setItem(probe, '1'); localStorage.removeItem(probe);
      store = localStorage; persistent = true;
    }
  } catch (e) { store = memStore(); persistent = false; }
  function load(key, fb) {
    try { var raw = store.getItem('sg10175_' + key); if (raw == null) return fb; return JSON.parse(raw); } catch (e) { return fb; }
  }
  function save(key, val) {
    try { store.setItem('sg10175_' + key, JSON.stringify(val)); return true; } catch (e) { return false; }
  }
  function remove(key) { try { store.removeItem('sg10175_' + key); } catch (e) {} }
  SG.Storage = { load: load, save: save, remove: remove, persistent: persistent, keyPrefix: 'sg10175_' };
})(typeof globalThis !== 'undefined' ? globalThis : window);
