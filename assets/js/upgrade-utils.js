/**
 * Resource Upgrade Calculator - Config-Driven Helpers
 */

(function (global) {
    'use strict';

    function getFreezeDriedExp(typeKey, freezeDriedData) {
        const types = freezeDriedData?.types || [];
        const matched = types.find((t) => t.key === typeKey);
        return matched ? Number(matched.exp) || 0 : 0;
    }

    function getResourceConfig(resourceKey, config) {
        const list = config?.resources || [];
        return list.find((r) => r.key === resourceKey) || {
            key: resourceKey,
            name_zh: resourceKey,
            icon: '📦',
            purchasable_tool: false
        };
    }

    function getCategoryMeta(categoryKey, config) {
        const meta = config?.categories?.[categoryKey];
        if (meta) return meta;
        return { count: 1, baseline_key: 'fixed_level', item_prefix: categoryKey };
    }

    function getItemCount(categoryKey, config) {
        return Number(getCategoryMeta(categoryKey, config).count) || 1;
    }

    function getItemName(categoryKey, index, config) {
        const meta = getCategoryMeta(categoryKey, config);
        if (Array.isArray(meta.item_names) && meta.item_names[index]) {
            return meta.item_names[index];
        }
        return `${meta.item_prefix || categoryKey}${index + 1}`;
    }

    function getBaselineLevel(categoryKey, seasonData, config) {
        const baselineKey = getCategoryMeta(categoryKey, config).baseline_key || 'fixed_level';
        return Number(seasonData?.[baselineKey]) || 1;
    }

    function getStockInputMultiplier(stockInput, freezeDriedData) {
        if (stockInput.freeze_dried_type) {
            return getFreezeDriedExp(stockInput.freeze_dried_type, freezeDriedData);
        }
        return Number(stockInput.multiplier) || 1;
    }

    function getStockInputNote(stockInput, freezeDriedData) {
        if (stockInput.note) return stockInput.note;
        if (stockInput.freeze_dried_type) {
            const exp = getFreezeDriedExp(stockInput.freeze_dried_type, freezeDriedData);
            return `${exp} EXP/個`;
        }
        return '';
    }

    function formatNumber(num) {
        if (typeof window !== 'undefined' && window.AppShared?.Format) {
            return window.AppShared.Format.number(num);
        }
        const n = Number(num || 0);
        return Number.isFinite(n) ? n.toLocaleString('zh-TW') : '0';
    }

    function formatPercentage(value, total) {
        if (typeof window !== 'undefined' && window.AppShared?.Format) {
            return window.AppShared.Format.percent(value, total);
        }
        if (!total || total <= 0) return '0%';
        return `${((value / total) * 100).toFixed(1)}%`;
    }

    function formatDate(date) {
        if (typeof window !== 'undefined' && window.AppShared?.Format) {
            return window.AppShared.Format.date(date);
        }
        if (!date) return '-';
        const d = date instanceof Date ? date : new Date(date);
        return Number.isNaN(d.getTime()) ? '-' : d.toISOString().slice(0, 10);
    }

    function formatDateTimeLocal(date) {
        if (typeof window !== 'undefined' && window.AppShared?.Format) {
            return window.AppShared.Format.dateTimeLocal(date);
        }
        const d = date instanceof Date ? date : new Date(date);
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        const h = String(d.getHours()).padStart(2, '0');
        const min = String(d.getMinutes()).padStart(2, '0');
        return `${y}-${m}-${day}T${h}:${min}`;
    }

    const api = {
        getFreezeDriedExp,
        getResourceConfig,
        getCategoryMeta,
        getItemCount,
        getItemName,
        getBaselineLevel,
        getStockInputMultiplier,
        getStockInputNote,
        formatNumber,
        formatPercentage,
        formatDate,
        formatDateTimeLocal
    };

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = api;
    } else {
        global.UpgradeUtils = api;
    }
})(typeof window !== 'undefined' ? window : globalThis);
