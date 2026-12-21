/**
 * Resource Upgrade Calculator - Zero-Hardcode Core & Live Dashboard
 */

(function (global) {
    'use strict';

    function getUtils() {
        if (global.UpgradeUtils) return global.UpgradeUtils;
        if (typeof require === 'function') return require('./upgrade-utils.js');
        return null;
    }

    // ========================================
    // PURE CALCULATION ENGINE (TESTABLE)
    // ========================================

    function calculateStamina(params) {
        const { releaseDate, endDate, currentDate, buyDailyDeal, seasonData, upgradeData, constants } = params;
        const resolvedEnd = endDate && !Number.isNaN(endDate.getTime())
            ? endDate
            : new Date(releaseDate.getTime() + (Number(seasonData?.total_day) || 0) * 24 * 60 * 60 * 1000);

        const remainingMs = Math.max(0, resolvedEnd.getTime() - currentDate.getTime());
        const remainingDays = Math.floor(remainingMs / (24 * 60 * 60 * 1000));
        const remainingHours = Math.floor((remainingMs % (24 * 60 * 60 * 1000)) / (60 * 60 * 1000));

        const naturalPerHour = Number(constants?.natural_stamina_per_hour) || 5;
        const accelHoursPerDay = Number(constants?.acceleration_hours_per_day) || 2;
        const dailyDealStamina = Number(constants?.daily_deal_stamina) || 10;
        const dailyBonusTotal = Number(upgradeData?.daily_stamina?.total) || 0;

        const naturalStamina = (remainingDays * 24 + remainingHours) * naturalPerHour;
        const dailyStamina = dailyBonusTotal * remainingDays;
        const accelerationStamina = remainingDays * accelHoursPerDay * naturalPerHour;
        const dealStamina = buyDailyDeal ? dailyDealStamina * remainingDays : 0;

        return {
            remainingDays,
            remainingHours,
            naturalStamina,
            dailyStamina,
            accelerationStamina,
            dealStamina,
            totalStamina: naturalStamina + dailyStamina + accelerationStamina + dealStamina
        };
    }

    function calculateItemNeeds(categoryData, startLevel, endLevel, resourceKeys) {
        const needs = {};
        resourceKeys.forEach((k) => { needs[k] = 0; });

        const levelMap = new Map((categoryData?.levels || []).map((l) => [l.level, l]));
        for (let lv = startLevel; lv < endLevel; lv++) {
            const entry = levelMap.get(lv + 1);
            if (!entry) continue;
            resourceKeys.forEach((rk) => {
                if (typeof entry[rk] === 'number') {
                    needs[rk] += entry[rk];
                }
            });
        }
        return needs;
    }

    function computeAll(params) {
        const u = getUtils();
        const {
            seasonData,
            upgradeData,
            freezeDriedData,
            constants,
            config,
            releaseDate,
            endDate,
            currentDate,
            buyDailyDeal,
            completeDailyMissions,
            selectedStaminaResource,
            cartInputs,
            secretRealmTools,
            bondAdventureInputs,
            stockInputs,
            upgradeGoals
        } = params;

        const resources = config?.resources || [];
        const resourceKeys = resources.map((r) => r.key);

        // Validate dates
        const validationErrors = [];
        if (!releaseDate || Number.isNaN(releaseDate.getTime())) {
            validationErrors.push('請設定有效的賽季開始日期');
        }
        if (!currentDate || Number.isNaN(currentDate.getTime())) {
            validationErrors.push('請設定有效的當前日期');
        }
        if (releaseDate && currentDate && !Number.isNaN(releaseDate.getTime()) && !Number.isNaN(currentDate.getTime()) && currentDate < releaseDate) {
            validationErrors.push('當前日期不能早於賽季開始日期');
        }
        if (releaseDate && endDate && !Number.isNaN(releaseDate.getTime()) && !Number.isNaN(endDate.getTime()) && endDate < releaseDate) {
            validationErrors.push('賽季結束日期不能早於開始日期');
        }

        const stamina = validationErrors.length
            ? { remainingDays: 0, remainingHours: 0, naturalStamina: 0, dailyStamina: 0, accelerationStamina: 0, dealStamina: 0, totalStamina: 0 }
            : calculateStamina({ releaseDate, endDate, currentDate, buyDailyDeal, seasonData, upgradeData, constants });

        const totalHours = stamina.remainingDays * 24 + stamina.remainingHours;

        // 1. Cart production
        const cart = {};
        resources.forEach((res) => {
            const hourly = Math.max(0, Number(cartInputs?.[res.key]) || 0);
            const mult = res.cart_freeze_dried_type
                ? u.getFreezeDriedExp(res.cart_freeze_dried_type, freezeDriedData)
                : 1;
            cart[res.key] = hourly * totalHours * mult;
        });

        // 2. Secret realm tool production (held tools)
        const secretRealm = {};
        resourceKeys.forEach((k) => { secretRealm[k] = 0; });
        (upgradeData?.secret_realm?.resources || []).forEach((res) => {
            const count = Math.max(0, Number(secretRealmTools?.[res.key]) || 0);
            secretRealm[res.key] = count * (Number(res.value) || 0);
        });

        // 2b. Daily mission secret realm tools production
        const dailyMissionTools = {};
        resourceKeys.forEach((k) => { dailyMissionTools[k] = 0; });
        const toolsPerDay = Number(config?.daily_mission_tools?.per_day) || 5;
        if (completeDailyMissions && stamina.remainingDays > 0 && toolsPerDay > 0) {
            (upgradeData?.secret_realm?.resources || []).forEach((res) => {
                dailyMissionTools[res.key] = stamina.remainingDays * toolsPerDay * (Number(res.value) || 0);
            });
        }

        // 3. Bond adventure production
        const bondAdventure = {};
        resourceKeys.forEach((k) => { bondAdventure[k] = 0; });
        if (seasonData?.bond_adventure?.bond_adventure_enabled) {
            const claims = Number(config?.bond_adventure_daily_claims) || 4;
            (seasonData.bond_adventure.rewards || []).forEach((reward) => {
                const amt = Math.max(0, Number(bondAdventureInputs?.[reward.type]) || 0);
                const exp = u.getFreezeDriedExp(reward.type, freezeDriedData);
                bondAdventure.freeze_dried = (bondAdventure.freeze_dried || 0) + amt * exp * stamina.remainingDays * claims;
            });
        }

        // 4. Stamina farming production
        const staminaUsage = { selectedResource: selectedStaminaResource || null };
        resourceKeys.forEach((k) => { staminaUsage[k] = 0; });
        if (selectedStaminaResource) {
            const stamRes = upgradeData?.stamina_production?.resources?.find((r) => r.key === selectedStaminaResource);
            const costPerRun = Number(upgradeData?.stamina_production?.stamina_cost) || Number(constants?.stamina_cost_per_run) || 5;
            if (stamRes && costPerRun > 0) {
                const runs = Math.floor(stamina.totalStamina / costPerRun);
                staminaUsage[selectedStaminaResource] = runs * (Number(stamRes.value) || 0);
            }
        }

        const production = { cart, secretRealm, dailyMissionTools, bondAdventure, staminaUsage };

        // 5. Current stock (converted)
        const currentStock = {};
        resources.forEach((res) => {
            let sum = 0;
            (res.stock_inputs || []).forEach((si) => {
                const rawVal = Math.max(0, Number(stockInputs?.[si.id]) || 0);
                const mult = u.getStockInputMultiplier(si, freezeDriedData);
                sum += rawVal * mult;
            });
            currentStock[res.key] = sum;
        });

        // 6. Upgrade needs
        const upgradeNeeds = { details: {} };
        resourceKeys.forEach((k) => { upgradeNeeds[k] = 0; });

        Object.keys(upgradeData?.categories || {}).forEach((catKey) => {
            const cat = upgradeData.categories[catKey];
            const itemCount = u.getItemCount(catKey, config);
            const goals = upgradeGoals?.[catKey] || [];
            const catTotal = {};
            resourceKeys.forEach((k) => { catTotal[k] = 0; });

            const items = [];
            for (let i = 0; i < itemCount; i++) {
                const startLevel = Number(goals[i]?.start) || 1;
                const endLevel = Number(goals[i]?.end) || 1;
                const itemNeeds = calculateItemNeeds(cat, startLevel, endLevel, resourceKeys);
                items.push({
                    name: u.getItemName(catKey, i, config),
                    startLevel,
                    endLevel,
                    needs: itemNeeds
                });
                resourceKeys.forEach((rk) => {
                    catTotal[rk] += itemNeeds[rk];
                    upgradeNeeds[rk] += itemNeeds[rk];
                });
            }
            upgradeNeeds.details[catKey] = { items, total: catTotal };
        });

        // 7. Resource comparison
        const comparison = {};
        resourceKeys.forEach((rk) => {
            const produced = (cart[rk] || 0) + (secretRealm[rk] || 0) + (dailyMissionTools[rk] || 0) + (staminaUsage[rk] || 0) + (bondAdventure[rk] || 0);
            const stock = currentStock[rk] || 0;
            const needed = upgradeNeeds[rk] || 0;
            const balance = produced + stock - needed;
            comparison[rk] = {
                produced,
                currentStock: stock,
                needed,
                balance,
                sufficient: balance >= 0
            };
        });

        return {
            validationErrors,
            stamina,
            production,
            currentStock,
            upgradeNeeds,
            comparison
        };
    }

    // ========================================
    // BROWSER APPLICATION
    // ========================================

    let dataStore = null;
    let currentSeasonData = null;
    let currentUpgradeData = null;
    let selectedStaminaResource = null;
    let isRestoring = false;

    function getSeasonList() {
        return dataStore?.seasonsData?.seasons || [];
    }

    function getConstants() {
        return dataStore?.seasonsData?.constants || {};
    }

    function getConfig() {
        return dataStore?.config || {};
    }

    function getFreezeDried() {
        return dataStore?.freezeDried || {};
    }

    function loadSeasonOptions() {
        const select = document.getElementById('seasonSelect');
        if (!select) return;
        const upgradesMap = dataStore?.upgrades || {};
        const seasons = [...getSeasonList()]
            .filter((s) => Boolean(upgradesMap[s.id]))
            .sort((a, b) => (b.season_number || 0) - (a.season_number || 0));

        select.innerHTML = '<option value="">選擇賽季...</option>';
        seasons.forEach((season) => {
            const opt = document.createElement('option');
            opt.value = season.id;
            opt.textContent = season.title;
            select.appendChild(opt);
        });
    }

    function setCurrentDateTime() {
        const input = document.getElementById('currentDate');
        if (input) {
            input.value = getUtils().formatDateTimeLocal(new Date());
        }
    }

    function updateEndDateFromRelease() {
        const releaseVal = document.getElementById('releaseDate')?.value;
        const endInput = document.getElementById('endDate');
        if (!releaseVal || !endInput || !currentSeasonData?.total_day) return;

        const end = new Date(new Date(releaseVal).getTime() + currentSeasonData.total_day * 24 * 60 * 60 * 1000);
        endInput.value = getUtils().formatDateTimeLocal(end);
    }

    function renderStaticConfigInputs() {
        const u = getUtils();
        const cfg = getConfig();
        const freezeDried = getFreezeDried();

        // Cart production inputs
        const cartContainer = document.getElementById('cartProductionInputs');
        if (cartContainer) {
            cartContainer.innerHTML = (cfg.resources || []).map((res) => `
                <div class="col-6 col-md-4 col-xl">
                    <label class="form-label" for="${res.cart_input_id}">${res.icon} ${res.cart_label || res.name_zh}</label>
                    <input type="number" class="form-control tabular-nums" id="${res.cart_input_id}" data-cart-key="${res.key}" value="0" min="0" inputmode="numeric">
                </div>
            `).join('');
        }

        // Current resources stock inputs
        const stockContainer = document.getElementById('currentResourcesInputs');
        if (stockContainer) {
            const allStockInputs = (cfg.resources || []).flatMap((res) => res.stock_inputs || []);
            stockContainer.innerHTML = allStockInputs.map((si) => {
                const note = u.getStockInputNote(si, freezeDried);
                return `
                    <div class="col-6 col-md-4">
                        <label class="form-label flex-wrap" for="${si.id}">
                            <span>${si.icon} ${si.label}</span>
                            ${note ? `<small class="text-muted fw-normal">(${note})</small>` : ''}
                        </label>
                        <input type="number" class="form-control tabular-nums" id="${si.id}" data-stock-id="${si.id}" value="0" min="0" inputmode="numeric">
                    </div>
                `;
            }).join('');
        }

        const claimsLabel = document.getElementById('bondClaimsLabel');
        if (claimsLabel) {
            claimsLabel.textContent = String(cfg.bond_adventure_daily_claims || 4);
        }
    }

    function renderSeasonDynamicSections() {
        const u = getUtils();
        const cfg = getConfig();
        const freezeDried = getFreezeDried();

        // 1. Stamina resource buttons
        const stamCard = document.getElementById('staminaCard');
        const btnWrap = document.getElementById('staminaResourceButtons');
        const stamResources = currentUpgradeData.stamina_production?.resources || [];
        const costHint = document.getElementById('staminaCostHint');
        if (costHint) {
            const costPerRun = currentUpgradeData.stamina_production?.stamina_cost || getConstants().stamina_cost_per_run || 5;
            costHint.textContent = `每 ${costPerRun} 體力產量`;
        }
        if (btnWrap) {
            btnWrap.innerHTML = stamResources.map((res) => `
                <div class="col-6 col-md-3">
                    <button type="button" class="resource-btn w-100" data-resource="${res.key}">
                        <span class="icon">${res.icon}</span>
                        <span class="name">${res.name_zh}</span>
                        <span class="value tabular-nums">${u.formatNumber(res.value)}</span>
                    </button>
                </div>
            `).join('');

            btnWrap.querySelectorAll('.resource-btn').forEach((btn) => {
                btn.addEventListener('click', () => {
                    selectStaminaResource(btn.dataset.resource);
                    triggerLiveUpdate();
                });
            });
        }
        if (stamCard) stamCard.style.display = 'block';

        // Default select first stamina resource if current selection isn't valid
        if (!stamResources.some((r) => r.key === selectedStaminaResource)) {
            selectStaminaResource(stamResources[0]?.key || null);
        } else {
            selectStaminaResource(selectedStaminaResource);
        }

        // 2. Secret realm tools
        const dailyMissionLabel = document.getElementById('completeDailyMissionsLabel');
        if (dailyMissionLabel) {
            const toolNames = (currentUpgradeData.secret_realm?.resources || []).map((r) => r.tool_name_zh).filter(Boolean);
            const perDay = Number(cfg.daily_mission_tools?.per_day) || 5;
            if (toolNames.length) {
                dailyMissionLabel.textContent = `每日完成所有任務（獲得${toolNames.join('、')} 各 ${perDay} 個）`;
            }
        }

        const toolsWrap = document.getElementById('secretRealmTools');
        if (toolsWrap) {
            toolsWrap.innerHTML = (currentUpgradeData.secret_realm?.resources || []).map((res) => `
                <div class="col-6 col-md-3">
                    <label class="form-label flex-column align-items-start gap-0" for="tool${res.key}">
                        <span>${res.icon} ${res.tool_name_zh}</span>
                        <small class="text-muted fw-normal tabular-nums">${u.formatNumber(res.value)} / 次</small>
                    </label>
                    <input type="number" class="form-control tabular-nums" id="tool${res.key}" value="0" min="0" inputmode="numeric">
                </div>
            `).join('');
        }

        // 3. Bond adventure
        const bondSection = document.getElementById('bondAdventureSection');
        const bondWrap = document.getElementById('bondAdventureInputs');
        if (currentSeasonData.bond_adventure?.bond_adventure_enabled && bondSection && bondWrap) {
            bondWrap.innerHTML = (currentSeasonData.bond_adventure.rewards || []).map((reward) => {
                const fd = (freezeDried.types || []).find((t) => t.key === reward.type);
                return `
                    <div class="col-6 col-md-4">
                        <label class="form-label flex-column align-items-start gap-0" for="bond${reward.type}">
                            <span>${fd?.icon || '🥩'} ${fd?.name_zh || reward.type}</span>
                            <small class="text-muted fw-normal tabular-nums">${u.formatNumber(fd?.exp || 0)} EXP / 個</small>
                        </label>
                        <input type="number" class="form-control tabular-nums" id="bond${reward.type}" value="${reward.amount}" min="0" inputmode="numeric">
                    </div>
                `;
            }).join('');
            bondSection.style.display = 'block';
        } else if (bondSection) {
            bondSection.style.display = 'none';
        }

        document.getElementById('productionCard').style.display = 'block';
        document.getElementById('currentResourcesCard').style.display = 'block';

        // 4. Upgrade categories
        const catContainer = document.getElementById('upgradeCategories');
        const categories = currentUpgradeData.categories || {};
        if (catContainer) {
            catContainer.innerHTML = Object.keys(categories).map((catKey) => {
                const cat = categories[catKey];
                const count = u.getItemCount(catKey, cfg);
                const baseline = u.getBaselineLevel(catKey, currentSeasonData, cfg);
                const suggested = cat.suggested_level || baseline;

                let itemsHtml = '';
                for (let i = 0; i < count; i++) {
                    itemsHtml += `
                        <div class="col-sm-6 col-xl-4">
                            <div class="item-input-group">
                                <div class="item-input-title">${cat.icon} ${u.getItemName(catKey, i, cfg)}</div>
                                <div class="row g-2">
                                    <div class="col-6">
                                        <label class="form-label small mb-1" for="${catKey}Item${i}Start">起始</label>
                                        <input type="number" class="form-control form-control-sm tabular-nums"
                                               id="${catKey}Item${i}Start" data-cat-avg="${catKey}" value="${baseline}" min="1" inputmode="numeric">
                                    </div>
                                    <div class="col-6">
                                        <label class="form-label small mb-1" for="${catKey}Item${i}End">目標</label>
                                        <input type="number" class="form-control form-control-sm tabular-nums"
                                               id="${catKey}Item${i}End" data-cat-avg="${catKey}" value="${suggested}" min="1" inputmode="numeric">
                                    </div>
                                </div>
                            </div>
                        </div>
                    `;
                }

                return `
                    <div class="upgrade-category" data-category="${catKey}">
                        <button type="button" class="category-header w-100" data-bs-toggle="collapse" data-bs-target="#${catKey}Content" aria-expanded="false">
                            <span class="d-flex align-items-center gap-2 flex-wrap">
                                <span>${cat.icon} <strong>${cat.name_zh}</strong> <small class="text-muted">(${count}項)</small></span>
                                <span class="badge bg-light text-dark border tabular-nums" id="${catKey}AvgLevel">平均 ${baseline} → ${suggested}</span>
                            </span>
                            <i class="fas fa-chevron-down toggle-icon text-muted"></i>
                        </button>
                        <div class="collapse" id="${catKey}Content">
                            <div class="category-content">
                                <div class="resonance-controls mb-3">
                                    <div class="small fw-bold mb-2"><i class="fas fa-wand-magic-sparkles me-1 text-primary"></i>批量套用共鳴等級</div>
                                    <div class="row g-2 align-items-end">
                                        <div class="col-4">
                                            <label class="form-label small mb-1" for="${catKey}StartResonance">起始</label>
                                            <input type="number" class="form-control form-control-sm tabular-nums" id="${catKey}StartResonance" value="${baseline}" min="1" inputmode="numeric">
                                        </div>
                                        <div class="col-4">
                                            <label class="form-label small mb-1" for="${catKey}EndResonance">目標</label>
                                            <input type="number" class="form-control form-control-sm tabular-nums" id="${catKey}EndResonance" value="${suggested}" min="1" inputmode="numeric">
                                        </div>
                                        <div class="col-4">
                                            <button type="button" class="btn btn-season btn-sm w-100" data-apply-resonance="${catKey}">套用</button>
                                        </div>
                                    </div>
                                </div>
                                <div class="row g-2">${itemsHtml}</div>
                            </div>
                        </div>
                    </div>
                `;
            }).join('');

            catContainer.querySelectorAll('[data-apply-resonance]').forEach((btn) => {
                btn.addEventListener('click', () => {
                    applyResonance(btn.dataset.applyResonance);
                    triggerLiveUpdate();
                });
            });

            catContainer.querySelectorAll('[data-cat-avg]').forEach((input) => {
                input.addEventListener('change', () => updateCategoryAverage(input.dataset.catAvg));
            });
        }
        document.getElementById('upgradeCard').style.display = 'block';
    }

    function selectStaminaResource(resourceKey) {
        selectedStaminaResource = resourceKey;
        document.querySelectorAll('#staminaResourceButtons .resource-btn').forEach((btn) => {
            btn.classList.toggle('active', btn.dataset.resource === resourceKey);
        });
    }

    function applyResonance(categoryKey) {
        const startVal = parseInt(document.getElementById(`${categoryKey}StartResonance`)?.value, 10) || 1;
        const endVal = parseInt(document.getElementById(`${categoryKey}EndResonance`)?.value, 10) || 1;
        const count = getUtils().getItemCount(categoryKey, getConfig());

        for (let i = 0; i < count; i++) {
            const s = document.getElementById(`${categoryKey}Item${i}Start`);
            const e = document.getElementById(`${categoryKey}Item${i}End`);
            if (s) s.value = String(startVal);
            if (e) e.value = String(endVal);
        }
        updateCategoryAverage(categoryKey);
        window.AppShared?.UI.toast('已套用批量共鳴等級', 'info', 1800);
    }

    function updateCategoryAverage(categoryKey) {
        const count = getUtils().getItemCount(categoryKey, getConfig());
        let sumStart = 0;
        let sumEnd = 0;
        for (let i = 0; i < count; i++) {
            sumStart += parseInt(document.getElementById(`${categoryKey}Item${i}Start`)?.value, 10) || 0;
            sumEnd += parseInt(document.getElementById(`${categoryKey}Item${i}End`)?.value, 10) || 0;
        }
        const badge = document.getElementById(`${categoryKey}AvgLevel`);
        if (badge) {
            badge.textContent = `平均 ${Math.round(sumStart / count)} → ${Math.round(sumEnd / count)}`;
        }
    }

    function collectInputs() {
        const u = getUtils();
        const cfg = getConfig();

        const cartInputs = {};
        (cfg.resources || []).forEach((res) => {
            cartInputs[res.key] = parseFloat(document.getElementById(res.cart_input_id)?.value) || 0;
        });

        const secretRealmTools = {};
        (currentUpgradeData?.secret_realm?.resources || []).forEach((res) => {
            secretRealmTools[res.key] = parseInt(document.getElementById(`tool${res.key}`)?.value, 10) || 0;
        });

        const bondAdventureInputs = {};
        if (currentSeasonData?.bond_adventure?.bond_adventure_enabled) {
            (currentSeasonData.bond_adventure.rewards || []).forEach((reward) => {
                bondAdventureInputs[reward.type] = parseInt(document.getElementById(`bond${reward.type}`)?.value, 10) || 0;
            });
        }

        const stockInputs = {};
        (cfg.resources || []).flatMap((res) => res.stock_inputs || []).forEach((si) => {
            stockInputs[si.id] = parseInt(document.getElementById(si.id)?.value, 10) || 0;
        });

        const upgradeGoals = {};
        Object.keys(currentUpgradeData?.categories || {}).forEach((catKey) => {
            const count = u.getItemCount(catKey, cfg);
            upgradeGoals[catKey] = [];
            for (let i = 0; i < count; i++) {
                upgradeGoals[catKey].push({
                    start: parseInt(document.getElementById(`${catKey}Item${i}Start`)?.value, 10) || 1,
                    end: parseInt(document.getElementById(`${catKey}Item${i}End`)?.value, 10) || 1
                });
            }
        });

        return {
            seasonId: document.getElementById('seasonSelect')?.value || '',
            releaseDateStr: document.getElementById('releaseDate')?.value || '',
            endDateStr: document.getElementById('endDate')?.value || '',
            currentDateStr: document.getElementById('currentDate')?.value || '',
            buyDailyDeal: Boolean(document.getElementById('buyDailyDeal')?.checked),
            completeDailyMissions: Boolean(document.getElementById('completeDailyMissions')?.checked),
            selectedStaminaResource,
            cartInputs,
            secretRealmTools,
            bondAdventureInputs,
            stockInputs,
            upgradeGoals
        };
    }

    function saveState() {
        if (isRestoring || !currentSeasonData) return;
        const cfg = getConfig();
        const state = collectInputs();
        window.AppShared?.Storage.save(cfg.storage_key, state);
    }

    function applySavedState(saved) {
        if (!saved) return;
        const cfg = getConfig();
        isRestoring = true;

        try {
            const seasonSelect = document.getElementById('seasonSelect');
            if (saved.seasonId && dataStore.upgrades?.[saved.seasonId] && seasonSelect) {
                seasonSelect.value = saved.seasonId;
                handleSeasonChange({ skipRecalc: true });
            }

            if (saved.releaseDateStr || saved.releaseDate) {
                document.getElementById('releaseDate').value = saved.releaseDateStr || saved.releaseDate;
            }
            if (saved.endDateStr) {
                document.getElementById('endDate').value = saved.endDateStr;
            } else {
                updateEndDateFromRelease();
            }
            if (saved.currentDateStr || saved.currentDate) {
                document.getElementById('currentDate').value = saved.currentDateStr || saved.currentDate;
            }
            if (saved.buyDailyDeal !== undefined) {
                document.getElementById('buyDailyDeal').checked = Boolean(saved.buyDailyDeal);
            }
            const dailyMissionsInput = document.getElementById('completeDailyMissions');
            if (dailyMissionsInput) {
                dailyMissionsInput.checked = saved.completeDailyMissions !== undefined
                    ? Boolean(saved.completeDailyMissions)
                    : Boolean(cfg.daily_mission_tools?.default_enabled);
            }
            if (saved.selectedStaminaResource) {
                selectStaminaResource(saved.selectedStaminaResource);
            }

            // Cart inputs (supports v2 cartInputs & legacy cartProduction)
            const cartMap = saved.cartInputs || {
                gold: saved.cartProduction?.gold,
                refined_stone: saved.cartProduction?.refinedStone,
                hourglass: saved.cartProduction?.hourglass,
                battle_essence: saved.cartProduction?.battleEssence,
                freeze_dried: saved.cartProduction?.freezeDried
            };
            (cfg.resources || []).forEach((res) => {
                const el = document.getElementById(res.cart_input_id);
                if (el && cartMap[res.key] !== undefined) el.value = cartMap[res.key];
            });

            // Secret realm tools
            if (saved.secretRealmTools) {
                Object.keys(saved.secretRealmTools).forEach((k) => {
                    const el = document.getElementById(`tool${k}`);
                    if (el) el.value = saved.secretRealmTools[k];
                });
            }

            // Bond adventure
            const bondMap = saved.bondAdventureInputs || saved.bondAdventure;
            if (bondMap) {
                Object.keys(bondMap).forEach((type) => {
                    const el = document.getElementById(`bond${type}`);
                    if (el) el.value = bondMap[type];
                });
            }

            // Stock inputs (supports v2 stockInputs & legacy currentResources)
            if (saved.stockInputs) {
                Object.keys(saved.stockInputs).forEach((id) => {
                    const el = document.getElementById(id);
                    if (el) el.value = saved.stockInputs[id];
                });
            } else if (saved.currentResources) {
                const legacyMap = {
                    gold: 'currentGold',
                    refinedStone: 'currentRefinedStone',
                    hourglass: 'currentHourglass',
                    hourglassRare: 'currentHourglassRare',
                    hourglassEpic: 'currentHourglassEpic',
                    battleEssence: 'currentBattleEssence',
                    freezeDriedNormal: 'currentFreezeDriedNormal',
                    freezeDriedPremium: 'currentFreezeDriedPremium',
                    freezeDriedDeluxe: 'currentFreezeDriedDeluxe'
                };
                Object.keys(legacyMap).forEach((k) => {
                    const el = document.getElementById(legacyMap[k]);
                    if (el && saved.currentResources[k] !== undefined) el.value = saved.currentResources[k];
                });
            }

            // Upgrade goals
            if (saved.upgradeGoals) {
                Object.keys(saved.upgradeGoals).forEach((catKey) => {
                    (saved.upgradeGoals[catKey] || []).forEach((goal, i) => {
                        const s = document.getElementById(`${catKey}Item${i}Start`);
                        const e = document.getElementById(`${catKey}Item${i}End`);
                        if (s && goal.start !== undefined) s.value = goal.start;
                        if (e && goal.end !== undefined) e.value = goal.end;
                    });
                    updateCategoryAverage(catKey);
                });
            }
        } finally {
            isRestoring = false;
        }
    }

    function recalculateAndRender() {
        const resultsEl = document.getElementById('results');
        const sidebarBody = document.getElementById('liveSummaryBody');
        const overallBadge = document.getElementById('liveOverallBadge');

        if (!currentSeasonData || !currentUpgradeData) {
            if (resultsEl) resultsEl.innerHTML = '';
            if (overallBadge) overallBadge.textContent = '請選賽季';
            if (sidebarBody) {
                sidebarBody.innerHTML = `
                    <div class="empty-state-card">
                        <div class="empty-icon"><i class="fas fa-calendar-alt"></i></div>
                        <p class="mb-0 small">請先選擇賽季以啟用即時計算</p>
                    </div>
                `;
            }
            return;
        }

        const inputs = collectInputs();
        const releaseDate = inputs.releaseDateStr ? new Date(inputs.releaseDateStr) : null;
        const endDate = inputs.endDateStr ? new Date(inputs.endDateStr) : null;
        const currentDate = inputs.currentDateStr ? new Date(inputs.currentDateStr) : null;

        const results = computeAll({
            seasonData: currentSeasonData,
            upgradeData: currentUpgradeData,
            freezeDriedData: getFreezeDried(),
            constants: getConstants(),
            config: getConfig(),
            releaseDate,
            endDate,
            currentDate,
            buyDailyDeal: inputs.buyDailyDeal,
            completeDailyMissions: inputs.completeDailyMissions,
            selectedStaminaResource: inputs.selectedStaminaResource,
            cartInputs: inputs.cartInputs,
            secretRealmTools: inputs.secretRealmTools,
            bondAdventureInputs: inputs.bondAdventureInputs,
            stockInputs: inputs.stockInputs,
            upgradeGoals: inputs.upgradeGoals
        });

        const context = {
            seasonData: currentSeasonData,
            upgradeData: currentUpgradeData,
            constants: getConstants(),
            config: getConfig(),
            releaseDate: releaseDate || new Date(),
            endDate: endDate || new Date((releaseDate || new Date()).getTime() + (currentSeasonData.total_day || 0) * 86400000)
        };

        const tpl = global.UpgradeTemplates;
        if (sidebarBody && tpl) {
            sidebarBody.innerHTML = tpl.renderLiveSidebar(results, context);
        }

        if (overallBadge) {
            if (results.validationErrors.length) {
                overallBadge.textContent = '輸入錯誤';
                overallBadge.className = 'badge bg-danger';
            } else {
                const allOk = Object.values(results.comparison).every((c) => c.sufficient);
                overallBadge.textContent = allOk ? '✅ 資源充足' : '❌ 資源不足';
                overallBadge.className = `badge ${allOk ? 'bg-success' : 'bg-danger'}`;
            }
        }

        if (resultsEl && tpl) {
            resultsEl.innerHTML = '';
            if (!results.validationErrors.length) {
                resultsEl.appendChild(tpl.renderResourceComparison(results, context));
                resultsEl.appendChild(tpl.renderStaminaSummary(results.stamina, context));
                resultsEl.appendChild(tpl.renderProductionSummary(results, context));
                resultsEl.appendChild(tpl.renderUpgradeRequirementsSummary(results.upgradeNeeds, context));
            }
        }
    }

    let debouncedLiveUpdate = null;

    function triggerLiveUpdate() {
        if (isRestoring) return;
        if (!debouncedLiveUpdate) {
            const debounceFn = window.AppShared?.Utils.debounce || ((fn) => fn);
            debouncedLiveUpdate = debounceFn(() => {
                saveState();
                recalculateAndRender();
            }, getConfig().debounce_ms || 150);
        }
        debouncedLiveUpdate();
    }

    function handleSeasonChange(opts = {}) {
        const seasonId = document.getElementById('seasonSelect')?.value;
        if (!seasonId || !dataStore.upgrades?.[seasonId]) {
            currentSeasonData = null;
            currentUpgradeData = null;
            ['staminaCard', 'productionCard', 'currentResourcesCard', 'upgradeCard'].forEach((id) => {
                const el = document.getElementById(id);
                if (el) el.style.display = 'none';
            });
            recalculateAndRender();
            return;
        }

        currentSeasonData = getSeasonList().find((s) => s.id === seasonId);
        currentUpgradeData = dataStore.upgrades[seasonId];

        window.AppTheme?.applySeason(currentSeasonData, getSeasonList());

        const releaseInput = document.getElementById('releaseDate');
        const defaultTime = getConfig().default_release_time || '08:00:00';
        if (releaseInput && currentSeasonData?.release_date) {
            releaseInput.value = `${currentSeasonData.release_date}T${defaultTime}`;
        }
        updateEndDateFromRelease();
        renderSeasonDynamicSections();

        if (!opts.skipRecalc) {
            saveState();
            recalculateAndRender();
        }
    }

    function bindEvents() {
        document.getElementById('seasonSelect')?.addEventListener('change', () => handleSeasonChange());
        document.getElementById('releaseDate')?.addEventListener('change', () => {
            updateEndDateFromRelease();
            triggerLiveUpdate();
        });

        const container = document.getElementById('container-upgrade');
        container?.addEventListener('input', (e) => {
            if (e.target.matches('input')) triggerLiveUpdate();
        });
        container?.addEventListener('change', (e) => {
            if (e.target.matches('input') && e.target.id !== 'releaseDate') {
                triggerLiveUpdate();
            }
        });

        document.getElementById('btnResetUpgrade')?.addEventListener('click', async () => {
            const ok = await (window.AppShared?.UI.confirm({
                title: '重置升級計算器',
                message: '確定要清空已輸入的資源與升級目標並恢復預設值嗎？',
                confirmText: '確定重置',
                variant: 'danger'
            }) ?? Promise.resolve(true));

            if (!ok) return;

            const cfg = getConfig();
            window.AppShared?.Storage.remove(cfg.storage_key, cfg.legacy_storage_key);
            renderStaticConfigInputs();
            setCurrentDateTime();
            const defaultSeason = dataStore.seasonsData?.current_season;
            const select = document.getElementById('seasonSelect');
            if (select && defaultSeason && dataStore.upgrades?.[defaultSeason]) {
                select.value = defaultSeason;
            }
            selectedStaminaResource = null;
            document.getElementById('buyDailyDeal').checked = false;
            const dailyMissionsInput = document.getElementById('completeDailyMissions');
            if (dailyMissionsInput) {
                dailyMissionsInput.checked = Boolean(cfg.daily_mission_tools?.default_enabled);
            }
            handleSeasonChange();
            window.AppShared?.UI.toast('已重置所有設定', 'success');
        });
    }

    function init(data) {
        dataStore = data;
        renderStaticConfigInputs();
        loadSeasonOptions();
        setCurrentDateTime();
        bindEvents();

        const cfg = getConfig();
        const saved = window.AppShared?.Storage.load(cfg.storage_key, cfg.legacy_storage_key);

        if (saved && saved.seasonId && dataStore.upgrades?.[saved.seasonId]) {
            applySavedState(saved);
            recalculateAndRender();
        } else {
            const defaultSeason = dataStore.seasonsData?.current_season;
            const select = document.getElementById('seasonSelect');
            if (select && defaultSeason && dataStore.upgrades?.[defaultSeason]) {
                select.value = defaultSeason;
                handleSeasonChange();
            } else {
                recalculateAndRender();
            }
        }
    }

    const api = {
        init,
        computeAll,
        calculateStamina,
        calculateItemNeeds
    };

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = api;
    } else {
        global.UpgradeCalculator = api;
    }
})(typeof window !== 'undefined' ? window : globalThis);
