/**
 * Shared Season Theme Engine
 * Single source of truth for dynamic season colors across all calculators.
 */

(function () {
    'use strict';

    function hexToRgb(hex) {
        const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex || '');
        return result
            ? {
                r: parseInt(result[1], 16),
                g: parseInt(result[2], 16),
                b: parseInt(result[3], 16)
            }
            : { r: 110, g: 182, b: 245 };
    }

    function lightenColor(color, percent) {
        const { r, g, b } = hexToRgb(color);
        const amt = Math.round(2.55 * percent);
        const R = Math.min(255, r + amt);
        const G = Math.min(255, g + amt);
        const B = Math.min(255, b + amt);
        return `#${R.toString(16).padStart(2, '0')}${G.toString(16).padStart(2, '0')}${B.toString(16).padStart(2, '0')}`;
    }

    function darkenColor(color, percent) {
        const { r, g, b } = hexToRgb(color);
        const amt = Math.round(2.55 * percent);
        const R = Math.max(0, r - amt);
        const G = Math.max(0, g - amt);
        const B = Math.max(0, b - amt);
        return `#${R.toString(16).padStart(2, '0')}${G.toString(16).padStart(2, '0')}${B.toString(16).padStart(2, '0')}`;
    }

    function adjustHue(color, degrees) {
        const rgb = hexToRgb(color);
        const r = rgb.r / 255;
        const g = rgb.g / 255;
        const b = rgb.b / 255;

        const max = Math.max(r, g, b);
        const min = Math.min(r, g, b);
        let h = 0;
        let s = 0;
        const l = (max + min) / 2;

        if (max !== min) {
            const d = max - min;
            s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
            switch (max) {
                case r: h = ((g - b) / d + (g < b ? 6 : 0)) / 6; break;
                case g: h = ((b - r) / d + 2) / 6; break;
                case b: h = ((r - g) / d + 4) / 6; break;
            }
        }

        h = ((h * 360 + degrees) % 360 + 360) % 360 / 360;

        let r2 = l;
        let g2 = l;
        let b2 = l;
        if (s !== 0) {
            const hue2rgb = (p, q, t) => {
                let tt = t;
                if (tt < 0) tt += 1;
                if (tt > 1) tt -= 1;
                if (tt < 1 / 6) return p + (q - p) * 6 * tt;
                if (tt < 1 / 2) return q;
                if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
                return p;
            };
            const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
            const p = 2 * l - q;
            r2 = hue2rgb(p, q, h + 1 / 3);
            g2 = hue2rgb(p, q, h);
            b2 = hue2rgb(p, q, h - 1 / 3);
        }

        const toHex = (c) => Math.round(c * 255).toString(16).padStart(2, '0');
        return `#${toHex(r2)}${toHex(g2)}${toHex(b2)}`;
    }

    function resolveSeason(seasonOrId, seasonsList) {
        if (!seasonOrId) return null;
        if (typeof seasonOrId === 'object') return seasonOrId;
        const list = seasonsList || window.AppSeasonsData?.seasons || [];
        return list.find(
            (s) => s.id === seasonOrId || String(s.season_number) === String(seasonOrId)
        ) || null;
    }

    function applySeason(seasonOrId, seasonsList) {
        const season = resolveSeason(seasonOrId, seasonsList);
        if (!season) return null;

        const primary = season.theme_color || '#667eea';
        const light = lightenColor(primary, 18);
        const dark = darkenColor(primary, 14);
        const secondary = adjustHue(primary, 22);
        const tertiary = adjustHue(primary, -22);
        const rgb = hexToRgb(primary);
        const gradient = season.theme_gradient || `linear-gradient(135deg, ${primary} 0%, ${dark} 100%)`;

        const root = document.documentElement;
        root.style.setProperty('--season-color', primary);
        root.style.setProperty('--season-primary', primary);
        root.style.setProperty('--season-color-light', light);
        root.style.setProperty('--season-color-dark', dark);
        root.style.setProperty('--season-color-secondary', secondary);
        root.style.setProperty('--season-color-tertiary', tertiary);
        root.style.setProperty('--season-color-rgb', `${rgb.r}, ${rgb.g}, ${rgb.b}`);
        root.style.setProperty('--season-gradient', gradient);

        if (document.body) {
            document.body.dataset.season = season.id || String(season.season_number || '');
        }

        return { primary, light, dark, secondary, tertiary, gradient, season };
    }

    function applyDefaultSeason() {
        const data = window.AppSeasonsData;
        if (!data || !Array.isArray(data.seasons) || !data.seasons.length) return;
        const current = data.current_season || data.seasons[data.seasons.length - 1]?.id;
        applySeason(current, data.seasons);
    }

    document.addEventListener('DOMContentLoaded', applyDefaultSeason);

    window.AppTheme = {
        hexToRgb,
        lightenColor,
        darkenColor,
        adjustHue,
        resolveSeason,
        applySeason,
        applyDefaultSeason
    };
})();
