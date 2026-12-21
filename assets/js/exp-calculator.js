/**
 * EXP Time Calculator - Data-Driven Logic & Live Countdown Dashboard
 */

(function (global) {
    'use strict';

    // ========================================
    // PURE CALCULATION ENGINE (TESTABLE)
    // ========================================

    function calculateResult(levels, input, config, nowDate) {
        const expByLevel = new Map((levels || []).map((item) => [Number(item.level), Number(item.exp || 0)]));
        const accelHoursPerUse = Number(config?.acceleration_hours_per_use) || 2;

        let totalExp = 0;
        for (let lv = input.currentLevel; lv < input.targetLevel; lv += 1) {
            const req = expByLevel.get(lv);
            if (!Number.isFinite(req)) {
                return { ok: false, message: `缺少 Lv${lv} 的經驗資料。` };
            }
            totalExp += req;
        }

        const currentLevelReq = expByLevel.get(input.currentLevel) || 0;
        const currentProgress = Math.min(input.currentExp, currentLevelReq);
        const remainingExp = Math.max(0, totalExp - currentProgress);

        const now = nowDate instanceof Date ? nowDate : new Date();
        const baseHours = input.expPerHour > 0 ? remainingExp / input.expPerHour : 0;
        const bonusHours = (input.dailyAccel + input.stoneAccel) * accelHoursPerUse;
        const acceleratedHours = Math.max(0, baseHours - bonusHours);

        const finishTime = new Date(now.getTime() + baseHours * 3600 * 1000);
        const acceleratedFinishTime = new Date(now.getTime() + acceleratedHours * 3600 * 1000);
        const progressPct = totalExp > 0 ? Math.min(100, (currentProgress / totalExp) * 100) : 100;

        return {
            ok: true,
            values: {
                totalExp,
                currentProgress,
                remainingExp,
                progressPct,
                baseHours,
                bonusHours,
                acceleratedHours,
                now,
                finishTime,
                acceleratedFinishTime,
                finishAt: finishTime.getTime(),
                acceleratedFinishAt: acceleratedFinishTime.getTime()
            }
        };
    }

    // ========================================
    // BROWSER APPLICATION
    // ========================================

    function initBrowserApp() {
        const data = global.expCalculatorData;
        if (!data) return;

        const config = data.config || {};
        const seasons = data.seasonsData?.seasons || [];
        const expTables = data.expTables || {};

        const state = {
            currentSeasonId: data.seasonsData?.current_season || seasons[seasons.length - 1]?.id || 's1',
            currentResult: null,
            countdownTimer: null,
            tableFilter: ''
        };

        const el = {
            seasonSelect: document.getElementById('season-select'),
            maxLvBadge: document.getElementById('season-max-lv-badge'),
            currentLevel: document.getElementById('current-level'),
            currentExp: document.getElementById('current-exp'),
            currentExpUnit: document.getElementById('current-exp-unit'),
            targetLevel: document.getElementById('target-level'),
            expPerHour: document.getElementById('exp-per-hour'),
            expPerHourUnit: document.getElementById('exp-per-hour-unit'),
            dailyAccel: document.getElementById('daily-accel'),
            stoneAccel: document.getElementById('stone-accel'),
            btnExample: document.getElementById('btn-example'),
            btnClear: document.getElementById('btn-clear'),
            error: document.getElementById('calc-error'),
            empty: document.getElementById('calc-empty'),
            resultsContent: document.getElementById('calc-results-content'),
            levelSpanBadge: document.getElementById('level-span-badge'),
            remainingExp: document.getElementById('remaining-exp'),
            progressBar: document.getElementById('exp-progress-bar'),
            progressLabel: document.getElementById('exp-progress-label'),
            accelBonusLabel: document.getElementById('accel-bonus-label'),
            currentTime: document.getElementById('current-time'),
            finishTime: document.getElementById('finish-time'),
            acceleratedFinishTime: document.getElementById('accelerated-finish-time'),
            countdown: document.getElementById('countdown'),
            acceleratedCountdown: document.getElementById('accelerated-countdown'),
            tableSearch: document.getElementById('exp-table-search'),
            tableCount: document.getElementById('exp-table-count'),
            tableBody: document.querySelector('#season-exp-table tbody')
        };

        const fmtNum = (n) => window.AppShared ? window.AppShared.Format.number(n) : Number(n || 0).toLocaleString();
        const fmtDate = (d) => window.AppShared ? window.AppShared.Format.dateTime(d) : new Date(d).toLocaleString();
        const fmtDur = (ms) => window.AppShared ? window.AppShared.Format.duration(ms) : `${Math.max(0, Math.floor(ms / 1000))}秒`;

        function getSeasonLevels() {
            return expTables[state.currentSeasonId]?.levels || [];
        }

        function getMaxLevel() {
            const levels = getSeasonLevels();
            return levels.length ? Math.max(...levels.map((item) => Number(item.level) || 0)) : 1;
        }

        function saveState() {
            if (!config.storage_key) return;
            window.AppShared?.Storage.save(config.storage_key, {
                seasonId: state.currentSeasonId,
                currentLevel: el.currentLevel?.value ?? '',
                targetLevel: el.targetLevel?.value ?? '',
                currentExp: el.currentExp?.value ?? '',
                currentExpUnit: el.currentExpUnit?.value ?? '1',
                expPerHour: el.expPerHour?.value ?? '',
                expPerHourUnit: el.expPerHourUnit?.value ?? '10000',
                dailyAccel: el.dailyAccel?.value ?? '0',
                stoneAccel: el.stoneAccel?.value ?? '0'
            });
        }

        function restoreState() {
            const saved = config.storage_key ? window.AppShared?.Storage.load(config.storage_key) : null;
            if (!saved) return;

            if (saved.seasonId && expTables[saved.seasonId]) {
                state.currentSeasonId = saved.seasonId;
            }
            if (el.currentLevel && saved.currentLevel !== undefined) el.currentLevel.value = saved.currentLevel;
            if (el.targetLevel && saved.targetLevel !== undefined) el.targetLevel.value = saved.targetLevel;
            if (el.currentExp && saved.currentExp !== undefined) el.currentExp.value = saved.currentExp;
            if (el.currentExpUnit && saved.currentExpUnit !== undefined) el.currentExpUnit.value = saved.currentExpUnit;
            if (el.expPerHour && saved.expPerHour !== undefined) el.expPerHour.value = saved.expPerHour;
            if (el.expPerHourUnit && saved.expPerHourUnit !== undefined) el.expPerHourUnit.value = saved.expPerHourUnit;
            if (el.dailyAccel && saved.dailyAccel !== undefined) el.dailyAccel.value = saved.dailyAccel;
            if (el.stoneAccel && saved.stoneAccel !== undefined) el.stoneAccel.value = saved.stoneAccel;
        }

        function applySeason(seasonId) {
            if (!seasonId || !expTables[seasonId]) return;
            state.currentSeasonId = seasonId;
            if (el.seasonSelect) el.seasonSelect.value = seasonId;

            window.AppTheme?.applySeason(seasonId, seasons);

            const maxLv = getMaxLevel();
            if (el.maxLvBadge) el.maxLvBadge.textContent = `最高 Lv${maxLv}`;
            el.currentLevel?.setAttribute('max', String(maxLv));
            el.targetLevel?.setAttribute('max', String(maxLv));

            renderSeasonTable();
        }

        function renderSeasonTable() {
            if (!el.tableBody) return;
            const levels = getSeasonLevels();
            const query = state.tableFilter.trim();
            const filtered = query
                ? levels.filter((entry) => String(entry.level).includes(query))
                : levels;

            if (el.tableCount) {
                el.tableCount.textContent = `顯示 ${filtered.length} / ${levels.length} 筆等級資料`;
            }

            el.tableBody.innerHTML = filtered.map((entry) => `
                <tr>
                    <td class="px-3 tabular-nums fw-semibold">Lv ${entry.level}</td>
                    <td class="px-3 text-end tabular-nums">${fmtNum(entry.exp)}</td>
                </tr>
            `).join('');
        }

        function parseInputs() {
            const levels = getSeasonLevels();
            if (!levels.length) {
                return { status: 'error', message: '目前賽季找不到經驗表資料。' };
            }

            const maxLevel = getMaxLevel();
            const currentLevel = Number.parseInt(el.currentLevel?.value, 10);
            const targetLevel = Number.parseInt(el.targetLevel?.value, 10);

            const rawCurrentExp = Number.parseFloat(el.currentExp?.value || '0');
            const currentExpUnit = Number.parseFloat(el.currentExpUnit?.value || '1') || 1;
            const currentExp = rawCurrentExp * currentExpUnit;

            const rawExpRateStr = (el.expPerHour?.value ?? '').trim();
            const rawExpRate = Number.parseFloat(rawExpRateStr);
            const expRateUnit = Number.parseFloat(el.expPerHourUnit?.value || '1') || 1;
            const expPerHour = Number.isFinite(rawExpRate) ? rawExpRate * expRateUnit : 0;

            const dailyAccel = Number.parseInt(el.dailyAccel?.value || '0', 10);
            const stoneAccel = Number.parseInt(el.stoneAccel?.value || '0', 10);

            if (!Number.isInteger(currentLevel) || currentLevel < 1 || currentLevel > maxLevel) {
                return { status: 'error', message: `現在等級需介於 1 ~ ${maxLevel}。` };
            }
            if (!Number.isInteger(targetLevel) || targetLevel < currentLevel || targetLevel > maxLevel) {
                return { status: 'error', message: `目標等級需介於現在等級 (${currentLevel}) ~ ${maxLevel}。` };
            }
            if (!Number.isFinite(currentExp) || currentExp < 0) {
                return { status: 'error', message: '現有經驗需為 0 以上的數值。' };
            }
            if (!Number.isInteger(dailyAccel) || dailyAccel < 0 || !Number.isInteger(stoneAccel) || stoneAccel < 0) {
                return { status: 'error', message: '加速次數需為 0 以上整數。' };
            }

            // Friendly empty state when user hasn't entered EXP/h yet
            if (rawExpRateStr === '' || !Number.isFinite(expPerHour) || expPerHour <= 0) {
                return { status: 'empty' };
            }

            return {
                status: 'ok',
                values: {
                    currentLevel,
                    targetLevel,
                    currentExp,
                    expPerHour,
                    dailyAccel,
                    stoneAccel
                }
            };
        }

        function calculateAndRender() {
            const parsed = parseInputs();

            if (parsed.status === 'empty') {
                el.error?.classList.add('d-none');
                el.resultsContent?.classList.add('d-none');
                el.empty?.classList.remove('d-none');
                state.currentResult = null;
                return;
            }

            if (parsed.status === 'error') {
                if (el.error) {
                    el.error.textContent = parsed.message;
                    el.error.classList.remove('d-none');
                }
                el.resultsContent?.classList.add('d-none');
                el.empty?.classList.add('d-none');
                state.currentResult = null;
                return;
            }

            const calc = calculateResult(getSeasonLevels(), parsed.values, config, new Date());
            if (!calc.ok) {
                if (el.error) {
                    el.error.textContent = calc.message;
                    el.error.classList.remove('d-none');
                }
                el.resultsContent?.classList.add('d-none');
                el.empty?.classList.add('d-none');
                state.currentResult = null;
                return;
            }

            el.error?.classList.add('d-none');
            el.empty?.classList.add('d-none');
            el.resultsContent?.classList.remove('d-none');

            const r = calc.values;
            state.currentResult = r;

            if (el.levelSpanBadge) el.levelSpanBadge.textContent = `Lv${parsed.values.currentLevel} → Lv${parsed.values.targetLevel}`;
            if (el.remainingExp) el.remainingExp.textContent = fmtNum(Math.ceil(r.remainingExp));
            if (el.progressBar) el.progressBar.style.width = `${r.progressPct.toFixed(1)}%`;
            if (el.progressLabel) el.progressLabel.textContent = `目前區間進度 ${r.progressPct.toFixed(1)}%`;
            if (el.accelBonusLabel) el.accelBonusLabel.textContent = `加速折抵 ${r.bonusHours} 小時`;

            if (el.currentTime) el.currentTime.textContent = fmtDate(r.now);
            if (el.finishTime) el.finishTime.textContent = fmtDate(r.finishTime);
            if (el.acceleratedFinishTime) el.acceleratedFinishTime.textContent = fmtDate(r.acceleratedFinishTime);
            if (el.countdown) el.countdown.textContent = fmtDur(r.finishAt - Date.now());
            if (el.acceleratedCountdown) el.acceleratedCountdown.textContent = fmtDur(r.acceleratedFinishAt - Date.now());
        }

        function startTicker() {
            if (state.countdownTimer) clearInterval(state.countdownTimer);
            const intervalMs = Number(config.ticker_interval_ms) || 1000;
            state.countdownTimer = setInterval(() => {
                const now = new Date();
                if (el.currentTime) el.currentTime.textContent = fmtDate(now);
                if (!state.currentResult) return;
                if (el.countdown) el.countdown.textContent = fmtDur(state.currentResult.finishAt - now.getTime());
                if (el.acceleratedCountdown) el.acceleratedCountdown.textContent = fmtDur(state.currentResult.acceleratedFinishAt - now.getTime());
            }, intervalMs);
        }

        function applyPreset(preset) {
            const maxLv = getMaxLevel();
            if (el.currentLevel) el.currentLevel.value = String(Math.min(maxLv, preset.current_level ?? 1));
            if (el.targetLevel) el.targetLevel.value = String(Math.min(maxLv, preset.target_level ?? 2));
            if (el.currentExp) el.currentExp.value = String(preset.current_exp ?? 0);
            if (el.currentExpUnit) el.currentExpUnit.value = String(preset.current_exp_unit ?? 1);
            if (el.expPerHour) el.expPerHour.value = preset.exp_per_hour === '' ? '' : String(preset.exp_per_hour ?? '');
            if (el.expPerHourUnit) el.expPerHourUnit.value = String(preset.exp_per_hour_unit ?? 10000);
            if (el.dailyAccel) el.dailyAccel.value = String(preset.daily_accel ?? 0);
            if (el.stoneAccel) el.stoneAccel.value = String(preset.stone_accel ?? 0);
        }

        function bindEvents() {
            el.seasonSelect?.addEventListener('change', (e) => {
                applySeason(e.target.value);
                saveState();
                calculateAndRender();
            });

            [
                el.currentLevel,
                el.currentExp,
                el.currentExpUnit,
                el.targetLevel,
                el.expPerHour,
                el.expPerHourUnit,
                el.dailyAccel,
                el.stoneAccel
            ].forEach((node) => {
                node?.addEventListener('input', () => {
                    saveState();
                    calculateAndRender();
                });
                node?.addEventListener('change', () => {
                    saveState();
                    calculateAndRender();
                });
            });

            el.tableSearch?.addEventListener('input', (e) => {
                state.tableFilter = e.target.value || '';
                renderSeasonTable();
            });

            el.btnExample?.addEventListener('click', () => {
                applyPreset(config.example || {});
                saveState();
                calculateAndRender();
                window.AppShared?.UI.toast('已套用經驗試算範例', 'info');
            });

            el.btnClear?.addEventListener('click', async () => {
                const ok = await (window.AppShared?.UI.confirm({
                    title: '清空經驗設定',
                    message: '確定要清空目前的等級與經驗設定嗎？',
                    confirmText: '確定清空',
                    variant: 'danger'
                }) ?? Promise.resolve(true));

                if (!ok) return;
                if (config.storage_key) window.AppShared?.Storage.remove(config.storage_key);
                applyPreset(config.defaults || {});
                calculateAndRender();
                window.AppShared?.UI.toast('已清空經驗計算設定', 'success');
            });
        }

        restoreState();
        applySeason(state.currentSeasonId);
        bindEvents();
        calculateAndRender();
        startTicker();
    }

    if (typeof document !== 'undefined') {
        document.addEventListener('DOMContentLoaded', initBrowserApp);
    }

    const api = { calculateResult };

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = api;
    } else {
        global.ExpCalculator = api;
    }
})(typeof window !== 'undefined' ? window : globalThis);
