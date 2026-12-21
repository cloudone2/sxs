/**
 * Resource Upgrade Calculator - Template Renderers
 */

(function (global) {
    'use strict';

    function getUtils() {
        return global.UpgradeUtils;
    }

    function renderLiveSidebar(results, context) {
        const u = getUtils();
        const { config, upgradeData } = context;
        const { stamina, comparison, validationErrors } = results;

        if (validationErrors && validationErrors.length > 0) {
            return `
                <div class="alert alert-danger mb-0 small" role="alert">
                    <div class="fw-bold mb-1"><i class="fas fa-triangle-exclamation me-1"></i>請修正以下輸入：</div>
                    <ul class="mb-0 ps-3">
                        ${validationErrors.map((err) => `<li>${err}</li>`).join('')}
                    </ul>
                </div>
            `;
        }

        const activeResources = (config.resources || []).filter((res) => {
            const c = comparison[res.key];
            return c && (c.needed > 0 || c.produced > 0 || c.currentStock > 0);
        });

        const insufficient = activeResources.filter((res) => !comparison[res.key].sufficient);

        const resourceRows = activeResources.length
            ? activeResources.map((res) => {
                const c = comparison[res.key];
                const cls = c.sufficient ? 'text-success' : 'text-danger';
                const icon = c.sufficient ? '✅' : '❌';
                return `
                    <div class="sidebar-res-row">
                        <span class="sidebar-res-name">${res.icon} ${res.name_zh}</span>
                        <span class="tabular-nums fw-bold ${cls}">
                            ${c.balance >= 0 ? '+' : ''}${u.formatNumber(c.balance)} ${icon}
                        </span>
                    </div>
                `;
            }).join('')
            : '<p class="text-muted small mb-0">尚未設定升級目標（目前差額為 0）</p>';

        let quickAdviceHtml = '';
        if (insufficient.length > 0) {
            const adviceLines = insufficient.map((res) => {
                const shortage = Math.abs(comparison[res.key].balance);
                if (!res.purchasable_tool) {
                    return `<div class="sidebar-advice-item"><span>${res.icon} ${res.name_zh}</span><span class="text-danger small">缺 ${u.formatNumber(shortage)}（不可買工具）</span></div>`;
                }
                const tool = upgradeData.secret_realm?.resources?.find((r) => r.key === res.key);
                const toolVal = Number(tool?.value) || 1;
                const toolsNeeded = Math.ceil(shortage / toolVal);
                const perDay = stamina.remainingDays > 0 ? Math.ceil(toolsNeeded / stamina.remainingDays) : toolsNeeded;
                return `
                    <div class="sidebar-advice-item">
                        <span>${tool?.icon || res.icon} ${tool?.tool_name_zh || res.name_zh}</span>
                        <span class="badge bg-warning text-dark tabular-nums">${toolsNeeded} 個${stamina.remainingDays > 0 ? ` (${perDay}/天)` : ''}</span>
                    </div>
                `;
            }).join('');

            quickAdviceHtml = `
                <div class="sidebar-advice-box mt-3">
                    <div class="fw-bold small mb-2 text-warning-emphasis">
                        <i class="fas fa-shopping-cart me-1"></i>建議補充工具
                    </div>
                    <div class="d-flex flex-column gap-1">${adviceLines}</div>
                </div>
            `;
        } else if (activeResources.some((res) => comparison[res.key].needed > 0)) {
            quickAdviceHtml = `
                <div class="alert alert-success py-2 px-3 small mt-3 mb-0">
                    <i class="fas fa-circle-check me-1"></i>所有資源皆充足，無需額外購買工具。
                </div>
            `;
        }

        return `
            <div class="row g-2 mb-3">
                <div class="col-6">
                    <div class="metric-tile">
                        <span class="metric-tile-label">剩餘時間</span>
                        <span class="metric-tile-value fs-6">${stamina.remainingDays}天 ${stamina.remainingHours}時</span>
                    </div>
                </div>
                <div class="col-6">
                    <div class="metric-tile">
                        <span class="metric-tile-label">可用總體力</span>
                        <span class="metric-tile-value fs-6 text-primary">${u.formatNumber(stamina.totalStamina)}</span>
                    </div>
                </div>
            </div>

            <div class="sidebar-res-list">
                <div class="small fw-bold text-muted mb-2">資源盈餘 / 缺口</div>
                ${resourceRows}
            </div>

            ${quickAdviceHtml}

            <a href="#results" class="btn btn-season btn-sm w-100 mt-3">
                <i class="fas fa-arrow-down me-1"></i>查看完整報告明細
            </a>
        `;
    }

    function renderStaminaSummary(stamina, context) {
        const u = getUtils();
        const { seasonData, releaseDate, endDate } = context;
        const actualTotalDays = Math.max(1, Math.round((endDate - releaseDate) / (24 * 60 * 60 * 1000)));
        const elapsedDays = Math.min(actualTotalDays, Math.max(0, actualTotalDays - stamina.remainingDays));
        const pct = (elapsedDays / actualTotalDays) * 100;

        const card = document.createElement('div');
        card.className = 'card calc-card mb-3';
        card.innerHTML = `
            <div class="card-header">
                <h5><i class="fas fa-bolt me-2"></i>體力計算摘要</h5>
            </div>
            <div class="card-body">
                <div class="row g-3">
                    <div class="col-md-6">
                        <h6 class="sub-section-title"><i class="fas fa-calendar-alt me-2"></i>時間資訊</h6>
                        <ul class="list-unstyled mb-0 small d-flex flex-column gap-1">
                            <li class="d-flex justify-content-between"><span class="text-muted">賽季開始</span><strong class="tabular-nums">${u.formatDate(releaseDate)}</strong></li>
                            <li class="d-flex justify-content-between"><span class="text-muted">賽季結束</span><strong class="tabular-nums">${u.formatDate(endDate)}</strong></li>
                            <li class="d-flex justify-content-between"><span class="text-muted">總賽季天數</span><strong class="tabular-nums">${actualTotalDays} 天 <span class="text-muted fw-normal">(預計 ${seasonData.total_day} 天)</span></strong></li>
                            <li class="d-flex justify-content-between border-top pt-1 mt-1"><span class="text-muted">剩餘時間</span><strong class="text-primary tabular-nums">${stamina.remainingDays} 天 ${stamina.remainingHours} 小時</strong></li>
                        </ul>
                    </div>
                    <div class="col-md-6">
                        <h6 class="sub-section-title"><i class="fas fa-tachometer-alt me-2"></i>體力來源</h6>
                        <ul class="list-unstyled mb-0 small d-flex flex-column gap-1">
                            <li class="d-flex justify-content-between"><span class="text-muted">自然恢復</span><strong class="tabular-nums">${u.formatNumber(stamina.naturalStamina)}</strong></li>
                            <li class="d-flex justify-content-between"><span class="text-muted">每日獎勵</span><strong class="tabular-nums">${u.formatNumber(stamina.dailyStamina)}</strong></li>
                            <li class="d-flex justify-content-between"><span class="text-muted">加速恢復</span><strong class="tabular-nums">${u.formatNumber(stamina.accelerationStamina)}</strong></li>
                            ${stamina.dealStamina > 0 ? `<li class="d-flex justify-content-between"><span class="text-muted">每日特惠</span><strong class="tabular-nums">${u.formatNumber(stamina.dealStamina)}</strong></li>` : ''}
                            <li class="d-flex justify-content-between border-top pt-1 mt-1"><span class="fw-bold">總體力</span><strong class="text-primary tabular-nums">${u.formatNumber(stamina.totalStamina)}</strong></li>
                        </ul>
                    </div>
                </div>
                <div class="mt-3">
                    <div class="d-flex justify-content-between small text-muted mb-1">
                        <span>賽季時間進度</span>
                        <span class="tabular-nums">${u.formatPercentage(elapsedDays, actualTotalDays)}</span>
                    </div>
                    <div class="progress" style="height: 8px;">
                        <div class="progress-bar" role="progressbar" style="width: ${pct}%; background: var(--season-gradient);" aria-valuenow="${Math.round(pct)}" aria-valuemin="0" aria-valuemax="100"></div>
                    </div>
                </div>
            </div>
        `;
        return card;
    }

    function renderProductionSummary(results, context) {
        const u = getUtils();
        const { config, upgradeData, seasonData } = context;
        const { stamina, production } = results;
        const selectedKey = production.staminaUsage.selectedResource;
        const staminaRes = upgradeData.stamina_production?.resources?.find((r) => r.key === selectedKey);
        const costPerRun = Number(upgradeData.stamina_production?.stamina_cost) || Number(context.constants?.stamina_cost_per_run) || 5;
        const totalRuns = Math.floor(stamina.totalStamina / costPerRun);
        const totalHours = stamina.remainingDays * 24 + stamina.remainingHours;

        const rows = (config.resources || []).map((res) => {
            const cart = production.cart[res.key] || 0;
            const sr = production.secretRealm[res.key] || 0;
            const dailyMission = production.dailyMissionTools?.[res.key] || 0;
            const stam = production.staminaUsage[res.key] || 0;
            const bond = production.bondAdventure[res.key] || 0;
            const total = cart + sr + dailyMission + stam + bond;
            return `
                <tr>
                    <td><span class="me-1">${res.icon}</span><strong>${res.name_zh}</strong></td>
                    <td class="text-end tabular-nums">${u.formatNumber(cart)}</td>
                    <td class="text-end tabular-nums">${u.formatNumber(sr)}</td>
                    <td class="text-end tabular-nums">${u.formatNumber(dailyMission)}</td>
                    <td class="text-end tabular-nums">${u.formatNumber(stam)}</td>
                    <td class="text-end tabular-nums">${u.formatNumber(bond)}</td>
                    <td class="text-end tabular-nums fw-bold text-primary">${u.formatNumber(total)}</td>
                </tr>
            `;
        }).join('');

        const hasDailyMissionTools = Object.values(production.dailyMissionTools || {}).some((v) => v > 0);
        const toolsPerDay = Number(config.daily_mission_tools?.per_day) || 5;
        const dailyMissionHint = hasDailyMissionTools
            ? `<span class="badge bg-info-subtle text-info-emphasis ms-2">每日任務 +${toolsPerDay} 工具/日 × ${stamina.remainingDays} 天</span>`
            : '';

        const staminaHint = staminaRes
            ? `<div class="alert alert-info py-2 px-3 small mb-3">
                   <i class="fas fa-bolt me-1"></i>
                   體力刷取優先：<strong>${staminaRes.icon} ${staminaRes.name_zh}</strong>（${u.formatNumber(stamina.totalStamina)} ÷ ${costPerRun} = <strong>${u.formatNumber(totalRuns)}</strong> 次 × ${u.formatNumber(staminaRes.value)} = <strong>${u.formatNumber(production.staminaUsage[selectedKey])}</strong>）
               </div>`
            : '';

        const bondHint = seasonData.bond_adventure?.bond_adventure_enabled
            ? `<span class="badge bg-success-subtle text-success ms-2">羈絆冒險 ${stamina.remainingDays} 天 × ${config.bond_adventure_daily_claims || 4} 次/日</span>`
            : '';

        const card = document.createElement('div');
        card.className = 'card calc-card mb-3';
        card.innerHTML = `
            <div class="card-header d-flex justify-content-between align-items-center flex-wrap gap-2">
                <h5><i class="fas fa-industry me-2"></i>未來總產出摘要</h5>
                <div class="small opacity-90">推車掛機 ${u.formatNumber(totalHours)} 小時${dailyMissionHint}${bondHint}</div>
            </div>
            <div class="card-body">
                ${staminaHint}
                <div class="table-responsive">
                    <table class="table table-hover table-sm align-middle mb-0">
                        <thead class="table-light">
                            <tr>
                                <th>資源</th>
                                <th class="text-end">推車掛機</th>
                                <th class="text-end">秘境工具</th>
                                <th class="text-end">每日任務</th>
                                <th class="text-end">體力刷取</th>
                                <th class="text-end">羈絆冒險</th>
                                <th class="text-end">總產出</th>
                            </tr>
                        </thead>
                        <tbody>${rows}</tbody>
                    </table>
                </div>
            </div>
        `;
        return card;
    }

    function renderUpgradeRequirementsSummary(upgradeNeeds, context) {
        const u = getUtils();
        const { config, upgradeData } = context;

        const summaryTiles = (config.resources || [])
            .filter((res) => (upgradeNeeds[res.key] || 0) > 0)
            .map((res) => `
                <div class="col-6 col-md-4 col-lg">
                    <div class="metric-tile text-center">
                        <span class="metric-tile-label">${res.icon} ${res.name_zh}</span>
                        <span class="metric-tile-value fs-5 text-warning-emphasis">${u.formatNumber(upgradeNeeds[res.key])}</span>
                    </div>
                </div>
            `).join('');

        const categoryTables = Object.keys(upgradeNeeds.details || {}).map((catKey) => {
            const cat = upgradeData.categories[catKey];
            const catNeeds = upgradeNeeds.details[catKey];
            const changedItems = catNeeds.items.filter((item) => item.endLevel > item.startLevel);

            if (!changedItems.length) return '';

            const resKeys = (config.resources || [])
                .map((r) => r.key)
                .filter((rk) => (catNeeds.total[rk] || 0) > 0);

            return `
                <div class="mb-3">
                    <h6 class="sub-section-title">${cat.icon} ${cat.name_zh}</h6>
                    <div class="table-responsive">
                        <table class="table table-sm table-hover align-middle mb-0">
                            <thead class="table-light">
                                <tr>
                                    <th>項目</th>
                                    <th class="text-center">等級變化</th>
                                    ${resKeys.map((rk) => {
                                        const info = u.getResourceConfig(rk, config);
                                        return `<th class="text-end">${info.icon} ${info.name_zh}</th>`;
                                    }).join('')}
                                </tr>
                            </thead>
                            <tbody>
                                ${changedItems.map((item) => `
                                    <tr>
                                        <td class="fw-semibold">${item.name}</td>
                                        <td class="text-center"><span class="badge bg-info-subtle text-info-emphasis tabular-nums">Lv${item.startLevel} → ${item.endLevel}</span></td>
                                        ${resKeys.map((rk) => `<td class="text-end tabular-nums">${u.formatNumber(item.needs[rk] || 0)}</td>`).join('')}
                                    </tr>
                                `).join('')}
                                <tr class="table-warning fw-bold">
                                    <td>小計</td>
                                    <td class="text-center">${changedItems.length} 項</td>
                                    ${resKeys.map((rk) => `<td class="text-end tabular-nums">${u.formatNumber(catNeeds.total[rk] || 0)}</td>`).join('')}
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </div>
            `;
        }).filter(Boolean).join('');

        const card = document.createElement('div');
        card.className = 'card calc-card mb-3';
        card.innerHTML = `
            <div class="card-header d-flex justify-content-between align-items-center">
                <h5><i class="fas fa-level-up-alt me-2"></i>升級需求摘要</h5>
                ${categoryTables ? `
                    <button class="btn btn-collapse-toggle" type="button" data-bs-toggle="collapse" data-bs-target="#upgradeDetailsCollapse" aria-expanded="false">
                        展開明細 <i class="fas fa-chevron-down toggle-icon ms-1"></i>
                    </button>
                ` : ''}
            </div>
            <div class="card-body">
                ${summaryTiles
                    ? `<div class="row g-2">${summaryTiles}</div>`
                    : '<p class="text-muted small mb-0">尚未設定任何高於起始等級的升級目標。</p>'}
                ${categoryTables ? `<div class="collapse mt-3" id="upgradeDetailsCollapse">${categoryTables}</div>` : ''}
            </div>
        `;
        return card;
    }

    function renderResourceComparison(results, context) {
        const u = getUtils();
        const { config, upgradeData } = context;
        const { comparison, stamina } = results;

        const activeResources = (config.resources || []).filter((res) => {
            const c = comparison[res.key];
            return c && (c.needed > 0 || c.produced > 0 || c.currentStock > 0);
        });
        const allSufficient = activeResources.every((res) => comparison[res.key].sufficient);
        const insufficient = activeResources.filter((res) => !comparison[res.key].sufficient);

        const tableHtml = activeResources.length
            ? `
                <div class="table-responsive mb-3">
                    <table class="table table-hover align-middle mb-0">
                        <thead class="table-light">
                            <tr>
                                <th>資源</th>
                                <th class="text-end">現有庫存</th>
                                <th class="text-end">未來產出</th>
                                <th class="text-end">升級需求</th>
                                <th class="text-end">盈餘 / 缺口</th>
                                <th class="text-center">狀態</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${activeResources.map((res) => {
                                const c = comparison[res.key];
                                const cls = c.sufficient ? 'text-success' : 'text-danger';
                                const badge = c.sufficient
                                    ? '<span class="badge bg-success-subtle text-success">✅ 充足</span>'
                                    : '<span class="badge bg-danger-subtle text-danger">❌ 不足</span>';
                                return `
                                    <tr>
                                        <td><span class="me-1">${res.icon}</span><strong>${res.name_zh}</strong></td>
                                        <td class="text-end tabular-nums">${u.formatNumber(c.currentStock)}</td>
                                        <td class="text-end tabular-nums">${u.formatNumber(c.produced)}</td>
                                        <td class="text-end tabular-nums">${u.formatNumber(c.needed)}</td>
                                        <td class="text-end tabular-nums fw-bold ${cls}">${c.balance >= 0 ? '+' : ''}${u.formatNumber(c.balance)}</td>
                                        <td class="text-center">${badge}</td>
                                    </tr>
                                `;
                            }).join('')}
                        </tbody>
                    </table>
                </div>
            `
            : '<p class="text-muted small mb-0">未設定升級目標或產出數值，無法進行對比。</p>';

        let recommendationHtml = '';
        if (insufficient.length > 0) {
            const cards = insufficient.map((res) => {
                const shortage = Math.abs(comparison[res.key].balance);
                if (!res.purchasable_tool) {
                    return `
                        <div class="col-md-6">
                            <div class="advice-card border-warning">
                                <div class="fw-bold mb-1">${res.icon} ${res.name_zh}</div>
                                <div class="text-danger fw-bold small mb-1 tabular-nums">不足：${u.formatNumber(shortage)}</div>
                                <div class="text-muted small">${res.unpurchasable_hint || '此資源無法透過工具購買'}</div>
                            </div>
                        </div>
                    `;
                }
                const tool = upgradeData.secret_realm?.resources?.find((r) => r.key === res.key);
                const toolVal = Number(tool?.value) || 1;
                const toolsNeeded = Math.ceil(shortage / toolVal);
                const perDay = stamina.remainingDays > 0 ? Math.ceil(toolsNeeded / stamina.remainingDays) : toolsNeeded;

                return `
                    <div class="col-md-6">
                        <div class="advice-card border-warning">
                            <div class="d-flex justify-content-between align-items-center mb-1">
                                <span class="fw-bold">${tool?.icon || res.icon} ${tool?.tool_name_zh || res.name_zh}</span>
                                <span class="text-danger fw-bold small tabular-nums">缺 ${u.formatNumber(shortage)}</span>
                            </div>
                            <div class="d-flex justify-content-between align-items-center small mt-2">
                                <span class="text-muted">建議總購買</span>
                                <span class="badge bg-warning text-dark tabular-nums">${u.formatNumber(toolsNeeded)} 個工具</span>
                            </div>
                            ${stamina.remainingDays > 0 ? `
                                <div class="d-flex justify-content-between align-items-center small mt-1">
                                    <span class="text-muted">平均每日購買</span>
                                    <span class="badge bg-info-subtle text-info-emphasis tabular-nums">${u.formatNumber(perDay)} 個 / 天</span>
                                </div>
                            ` : ''}
                        </div>
                    </div>
                `;
            }).join('');

            recommendationHtml = `
                <div class="mt-2">
                    <h6 class="sub-section-title text-warning-emphasis"><i class="fas fa-shopping-cart me-2"></i>秘境工具購買建議</h6>
                    <div class="row g-2">${cards}</div>
                </div>
            `;
        } else if (activeResources.length > 0) {
            recommendationHtml = `
                <div class="alert alert-success py-2 px-3 small mb-0">
                    <i class="fas fa-circle-check me-1"></i><strong>資源充足！</strong>您的現有庫存加上未來產出已完全滿足所有升級目標。
                </div>
            `;
        }

        const card = document.createElement('div');
        card.className = 'card calc-card mb-3';
        card.innerHTML = `
            <div class="card-header d-flex justify-content-between align-items-center">
                <h5><i class="fas fa-scale-balanced me-2"></i>資源對比與購買建議</h5>
                <span class="badge ${allSufficient ? 'bg-success' : 'bg-danger'}">
                    ${allSufficient ? '✅ 資源充足' : '❌ 資源不足'}
                </span>
            </div>
            <div class="card-body">
                ${tableHtml}
                ${recommendationHtml}
            </div>
        `;
        return card;
    }

    const api = {
        renderLiveSidebar,
        renderStaminaSummary,
        renderProductionSummary,
        renderUpgradeRequirementsSummary,
        renderResourceComparison
    };

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = api;
    } else {
        global.UpgradeTemplates = api;
    }
})(typeof window !== 'undefined' ? window : globalThis);
