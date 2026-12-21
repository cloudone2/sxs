/**
 * Skills Upgrade Calculator - Data-Driven Logic & Persistent Dashboard
 */

(function (global) {
    'use strict';

    // ========================================
    // DATA NORMALIZER & PURE CALCULATION ENGINE
    // ========================================

    function flattenSkillLists(skillLists) {
        const result = [];
        if (!skillLists || typeof skillLists !== 'object') return result;

        function walk(node) {
            if (!node || typeof node !== 'object') return;
            if (Array.isArray(node.skills)) {
                node.skills.forEach((item) => {
                    if (!item || !item.name) return;
                    result.push({
                        id: item.name,
                        name: item.name_c,
                        class: item.class || node.class || '',
                        level: item.class_level || node.class_level || '',
                        rarity: item.rarity,
                        type: item.type
                    });
                });
                return;
            }
            Object.values(node).forEach((child) => walk(child));
        }

        walk(skillLists);
        return result;
    }

    function normalizeSkillsData(raw, config, skillLists) {
        const sortedSpecs = [...(raw?.skill_spec || [])].sort((a, b) => (a.order || 0) - (b.order || 0));
        const specs = {};
        sortedSpecs.forEach((spec) => {
            specs[spec.name] = {
                name: spec.name,
                name_c: spec.name_c,
                color: spec.color,
                fragmentCost: Number(spec.fragment_cost) || Number(config?.default_fragment_per_draw) || 10,
                order: spec.order,
                levels: (spec.levels || []).map((l) => Number(l.cost) || 0)
            };
        });

        const sortedClasses = [...(raw?.class_info || [])].sort((a, b) => (a.order || 0) - (b.order || 0));
        const classes = {};
        sortedClasses.forEach((cls) => {
            classes[cls.name] = {
                emoji: cls.emoji || '⚔️',
                compatible: cls.compatible || [cls.name]
            };
        });

        const sortedLevels = [...(raw?.class_levels || [])].sort((a, b) => (a.order || 0) - (b.order || 0));
        const sortedTypes = [...(raw?.skill_types || [])].sort((a, b) => (a.order || 0) - (b.order || 0));
        const types = {};
        sortedTypes.forEach((t) => {
            types[t.name] = { emoji: t.emoji || '⚔️', order: t.order };
        });

        const splitList = flattenSkillLists(skillLists);
        const list = splitList.length > 0
            ? splitList
            : (raw?.skill_list || []).map((s) => ({
                id: s.name,
                name: s.name_c,
                class: s.class,
                level: s.class_level,
                rarity: s.rarity,
                type: s.type
            }));

        return {
            specs,
            rarityOrder: sortedSpecs.map((s) => s.name),
            classes,
            classOrder: sortedClasses.map((c) => c.name),
            levelOrder: sortedLevels.map((l) => l.name),
            types,
            typeOrder: sortedTypes.map((t) => t.name),
            resources: {
                voucher: {
                    emoji: raw?.resources?.voucher?.emoji || '🎫',
                    value: Math.max(1, Number(raw?.resources?.voucher?.value) || 30)
                },
                box: {
                    emoji: raw?.resources?.box?.emoji || '📦',
                    value: Math.max(1, Number(raw?.resources?.box?.value) || 1)
                }
            },
            list,
            defaultFragmentPerDraw: Number(config?.default_fragment_per_draw) || 10
        };
    }

    function computeSkillUpgradeCost(skillsData, currentValue, targetValue) {
        if (!currentValue || !targetValue) {
            return { cost: 0, upgrades: 0, qualities: [] };
        }

        const [r1, l1] = currentValue.split('|');
        const [r2, l2] = targetValue.split('|');
        const idx1 = skillsData.rarityOrder.indexOf(r1);
        let idx2 = skillsData.rarityOrder.indexOf(r2);
        const lv1 = parseInt(l1, 10);
        let lv2 = parseInt(l2, 10);

        if (idx1 < 0 || idx2 < 0 || Number.isNaN(lv1) || Number.isNaN(lv2)) {
            return { cost: 0, upgrades: 0, qualities: [] };
        }

        if (r1 !== r2 && lv2 === 0) {
            idx2 -= 1;
            if (idx2 < idx1) return { cost: 0, upgrades: 0, qualities: [] };
            lv2 = skillsData.specs[skillsData.rarityOrder[idx2]].levels.length - 1;
        } else {
            lv2 = lv2 === 0 ? 0 : lv2 - 1;
        }

        let cost = 0;
        let upgrades = 0;
        const qualities = new Set();

        for (let i = idx1; i <= idx2; i++) {
            const r = skillsData.rarityOrder[i];
            const spec = skillsData.specs[r];
            const start = i === idx1 ? lv1 : 0;
            const end = i === idx2 ? lv2 : spec.levels.length - 1;

            for (let j = start; j <= end; j++) {
                cost += spec.levels[j] || 0;
                upgrades += 1;
                qualities.add(spec.name_c);
            }
        }

        return { cost, upgrades, qualities: Array.from(qualities) };
    }

    function allocateResources(skillsData, activeSkills, ownedVouchers, ownedBoxes) {
        const voucherValue = skillsData.resources.voucher.value;
        const boxValue = skillsData.resources.box.value;

        let remVouchers = Math.max(0, Number(ownedVouchers) || 0);
        let remBoxes = Math.max(0, Number(ownedBoxes) || 0);

        let totalCost = 0;
        let totalNet = 0;
        let totalUpgrades = 0;
        let totalAfterResources = 0;

        const allocated = activeSkills.map((s) => {
            const net = Math.max(0, (Number(s.cost) || 0) - (Number(s.owned) || 0));
            totalCost += Number(s.cost) || 0;
            totalNet += net;
            totalUpgrades += Number(s.upgrades) || 0;

            let stillNeeded = net;
            let vUsed = 0;
            let bUsed = 0;

            if (s.useVoucher && stillNeeded > 0 && s.voucherAmount > 0 && remVouchers > 0) {
                vUsed = Math.min(s.voucherAmount, remVouchers, Math.ceil(stillNeeded / voucherValue));
                stillNeeded = Math.max(0, stillNeeded - vUsed * voucherValue);
                remVouchers -= vUsed;
            }

            if (s.useBox && stillNeeded > 0 && s.boxAmount > 0 && remBoxes > 0) {
                bUsed = Math.min(s.boxAmount, remBoxes, Math.ceil(stillNeeded / boxValue));
                stillNeeded = Math.max(0, stillNeeded - bUsed * boxValue);
                remBoxes -= bUsed;
            }

            const fragPerDraw = skillsData.specs[s.rarity]?.fragmentCost || skillsData.defaultFragmentPerDraw;
            const drawsNeeded = stillNeeded > 0 ? Math.ceil(stillNeeded / fragPerDraw) : 0;
            totalAfterResources += stillNeeded;

            return {
                ...s,
                net,
                vUsed,
                bUsed,
                stillNeeded,
                drawsNeeded
            };
        });

        return {
            allocated,
            totals: {
                cost: totalCost,
                net: totalNet,
                upgrades: totalUpgrades,
                afterResources: totalAfterResources,
                vouchersNeeded: totalNet > 0 ? Math.ceil(totalNet / voucherValue) : 0,
                boxesNeeded: totalNet > 0 ? Math.ceil(totalNet / boxValue) : 0,
                remVouchers,
                remBoxes
            }
        };
    }

    // ========================================
    // BROWSER APPLICATION
    // ========================================

    function initBrowserApp() {
        const payload = global.skillsCalculatorData;
        if (!payload?.raw) return;

        const config = payload.config || {};
        const SKILLS = normalizeSkillsData(payload.raw, config, payload.skillLists);
        const $ = (s, el = document) => el.querySelector(s);
        const $$ = (s, el = document) => el.querySelectorAll(s);

        const state = {
            counter: 0,
            classFilter: '',
            isRestoring: false,
            get wrappers() { return $$('.skill-card'); }
        };

        const get = {
            rarity: (key) => SKILLS.specs[key] || {},
            classEmoji: (name) => SKILLS.classes[name]?.emoji || '⚔️',
            compatible: (name) => SKILLS.classes[name]?.compatible || [name],
            typeEmoji: (name) => SKILLS.types[name]?.emoji || '⚔️'
        };

        function populateSkills(select) {
            const currentValue = select.value;
            const selected = new Set([...$$('.skill-name-select')].filter((s) => s !== select).map((s) => s.value));
            const compatible = state.classFilter ? get.compatible(state.classFilter) : null;
            const filtered = compatible ? SKILLS.list.filter((s) => compatible.includes(s.class)) : SKILLS.list;

            const grouped = filtered.reduce((acc, skill) => {
                const key = `${skill.class}|${skill.level}`;
                if (!acc[key]) acc[key] = { class: skill.class, level: skill.level, skills: {} };
                if (!acc[key].skills[skill.type]) acc[key].skills[skill.type] = [];
                acc[key].skills[skill.type].push(skill);
                return acc;
            }, {});

            const sorted = Object.keys(grouped).sort((a, b) => {
                const [c1, l1] = a.split('|');
                const [c2, l2] = b.split('|');
                return (SKILLS.classOrder.indexOf(c1) - SKILLS.classOrder.indexOf(c2)) ||
                    (SKILLS.levelOrder.indexOf(l1) - SKILLS.levelOrder.indexOf(l2));
            });

            let html = '<option value="">選擇技能</option>';
            sorted.forEach((key) => {
                const g = grouped[key];
                html += `<optgroup label="${get.classEmoji(g.class)} ${g.class} - ${g.level}">`;
                SKILLS.typeOrder.forEach((type) => {
                    (g.skills[type] || []).forEach((s) => {
                        const isSelected = currentValue === s.id;
                        const isUsedElsewhere = selected.has(s.id);
                        const disabled = isUsedElsewhere ? 'disabled' : '';
                        const suffix = isUsedElsewhere ? ' ✓已選擇' : '';
                        const selectedAttr = isSelected ? 'selected' : '';
                        html += `<option value="${s.id}" ${disabled} ${selectedAttr}>${get.typeEmoji(type)} ${s.name} (${get.rarity(s.rarity).name_c || ''})${suffix}</option>`;
                    });
                });
                html += '</optgroup>';
            });
            select.innerHTML = html;
        }

        function populateLevels(wrapper, rarity) {
            const curr = $('.current-level-select', wrapper);
            const targ = $('.target-level-select', wrapper);

            if (!rarity || !SKILLS.specs[rarity]) {
                curr.innerHTML = targ.innerHTML = '<option value="">選擇等級</option>';
                return;
            }

            const baseIdx = SKILLS.rarityOrder.indexOf(rarity);
            let currHtml = '<option value="">選擇當前等級</option>';
            for (let i = baseIdx; i < SKILLS.rarityOrder.length; i++) {
                const r = SKILLS.rarityOrder[i];
                const spec = SKILLS.specs[r];
                for (let j = 0; j < spec.levels.length; j++) {
                    currHtml += `<option value="${r}|${j}">${spec.name_c} ${j}星</option>`;
                }
            }
            curr.innerHTML = currHtml;
            updateTargetLevels(wrapper, baseIdx);
        }

        function updateTargetLevels(wrapper, baseIdx) {
            const curr = $('.current-level-select', wrapper);
            const targ = $('.target-level-select', wrapper);
            const prevTarget = targ.value;
            const [curRarity, curLevel] = (curr.value || '|').split('|');
            const curIdx = SKILLS.rarityOrder.indexOf(curRarity);
            const curLvl = parseInt(curLevel, 10);
            const safeCurLvl = Number.isNaN(curLvl) ? -1 : curLvl;

            let html = '<option value="">選擇目標等級</option>';
            for (let i = Math.max(baseIdx, curIdx); i < SKILLS.rarityOrder.length; i++) {
                const r = SKILLS.rarityOrder[i];
                const spec = SKILLS.specs[r];
                for (let j = 0; j < spec.levels.length; j++) {
                    if (i === curIdx && j <= safeCurLvl) continue;
                    html += `<option value="${r}|${j}">${spec.name_c} ${j}星</option>`;
                }
            }
            targ.innerHTML = html;
            if (prevTarget && targ.querySelector(`option[value="${prevTarget}"]`)) {
                targ.value = prevTarget;
            }
        }

        function updateCardAccent(wrapper, rarity) {
            const spec = SKILLS.specs[rarity];
            const badge = $('.skill-rarity-badge', wrapper);
            if (!spec) {
                wrapper.style.removeProperty('--card-rarity-color');
                if (badge) badge.style.display = 'none';
                return;
            }
            const accent = spec.color.includes('gradient') ? '#c084fc' : spec.color;
            wrapper.style.setProperty('--card-rarity-color', accent);
            if (badge) {
                badge.textContent = spec.name_c;
                badge.style.display = 'inline-block';
                badge.style.background = spec.color;
                badge.style.color = '#ffffff';
            }
        }

        function calculateCard(wrapper, skipTotals) {
            const curr = $('.current-level-select', wrapper).value;
            const targ = $('.target-level-select', wrapper).value;
            const res = computeSkillUpgradeCost(SKILLS, curr, targ);

            wrapper.dataset.cost = String(res.cost);
            wrapper.dataset.upgrades = String(res.upgrades);
            wrapper.dataset.qualities = res.qualities.join(',');

            updateCardDisplay(wrapper);
            if (!skipTotals) updateTotals();
        }

        function updateCardDisplay(wrapper) {
            const cost = parseInt(wrapper.dataset.cost, 10) || 0;
            const owned = parseInt($('.owned-fragments-input', wrapper)?.value, 10) || 0;
            const net = Math.max(0, cost - owned);

            $('.skill-cost', wrapper).textContent = String(cost);
            const netEl = $('.skill-net-cost', wrapper);
            netEl.textContent = String(net);
            netEl.className = net === 0 && cost > 0 ? 'text-success tabular-nums skill-net-cost' : 'text-danger tabular-nums skill-net-cost';
        }

        function saveState() {
            if (state.isRestoring || !config.storage_key) return;
            const cards = [...state.wrappers].map((w) => ({
                skillId: $('.skill-name-select', w)?.value || '',
                currentLevel: $('.current-level-select', w)?.value || '',
                targetLevel: $('.target-level-select', w)?.value || '',
                ownedFragments: parseInt($('.owned-fragments-input', w)?.value, 10) || 0,
                useVoucher: Boolean($('.use-voucher-checkbox', w)?.checked),
                voucherAmount: parseInt($('.voucher-amount-input', w)?.value, 10) || 0,
                useBox: Boolean($('.use-box-checkbox', w)?.checked),
                boxAmount: parseInt($('.box-amount-input', w)?.value, 10) || 0
            }));

            window.AppShared?.Storage.save(config.storage_key, {
                classFilter: state.classFilter,
                ownedVouchers: parseInt($('#owned-vouchers')?.value, 10) || 0,
                ownedBoxes: parseInt($('#owned-boxes')?.value, 10) || 0,
                cards
            });
        }

        function updateTotals() {
            const fmt = (n) => window.AppShared ? window.AppShared.Format.number(n) : String(n);
            const ownedVouchers = parseInt($('#owned-vouchers')?.value, 10) || 0;
            const ownedBoxes = parseInt($('#owned-boxes')?.value, 10) || 0;

            const allCards = [...state.wrappers].map((w) => ({
                cost: parseInt(w.dataset.cost, 10) || 0,
                upgrades: parseInt(w.dataset.upgrades, 10) || 0,
                owned: parseInt($('.owned-fragments-input', w)?.value, 10) || 0,
                useVoucher: Boolean($('.use-voucher-checkbox', w)?.checked),
                useBox: Boolean($('.use-box-checkbox', w)?.checked),
                voucherAmount: parseInt($('.voucher-amount-input', w)?.value, 10) || 0,
                boxAmount: parseInt($('.box-amount-input', w)?.value, 10) || 0,
                rarity: w.dataset.rarity || 'rare',
                name: w.dataset.name || '未命名',
                className: w.dataset.class || '',
                qualities: w.dataset.qualities ? w.dataset.qualities.split(',').filter(Boolean) : [],
                wrapper: w
            }));

            // Reset inactive cards display
            allCards.filter((c) => c.cost <= 0).forEach((c) => {
                $('.skill-draws', c.wrapper).textContent = '0';
                $('.skill-vouchers-display', c.wrapper).style.display = 'none';
                $('.skill-boxes-display', c.wrapper).style.display = 'none';
                $('.skill-after-resources-label', c.wrapper).style.display = 'none';
            });

            const activeSkills = allCards.filter((c) => c.cost > 0);
            const { allocated, totals } = allocateResources(SKILLS, activeSkills, ownedVouchers, ownedBoxes);

            allocated.forEach((s) => {
                $('.skill-vouchers', s.wrapper).textContent = String(s.vUsed);
                $('.skill-boxes', s.wrapper).textContent = String(s.bUsed);
                $('.skill-vouchers-display', s.wrapper).style.display = s.useVoucher && s.vUsed > 0 ? 'inline-flex' : 'none';
                $('.skill-boxes-display', s.wrapper).style.display = s.useBox && s.bUsed > 0 ? 'inline-flex' : 'none';

                const afterWrap = $('.skill-after-resources-label', s.wrapper);
                if ((s.useVoucher || s.useBox) && s.net > 0) {
                    afterWrap.style.display = 'inline-flex';
                    $('.skill-after-resources', s.wrapper).textContent = String(s.stillNeeded);
                } else {
                    afterWrap.style.display = 'none';
                }

                $('.skill-draws', s.wrapper).textContent = String(s.drawsNeeded);
            });

            $('#total-skills').textContent = String(state.wrappers.length);
            $('#total-upgrades').textContent = String(totals.upgrades);
            $('#grand-total').textContent = fmt(totals.cost);
            $('#total-missing').textContent = fmt(totals.net);
            $('#total-missing-after-resources').textContent = fmt(totals.afterResources);
            $('#voucher-count').textContent = fmt(totals.vouchersNeeded);
            $('#box-count').textContent = fmt(totals.boxesNeeded);

            const remVBadge = $('#remaining-vouchers-badge');
            if (remVBadge) remVBadge.textContent = `剩餘 ${fmt(totals.remVouchers)} 張`;
            const remBBadge = $('#remaining-boxes-badge');
            if (remBBadge) remBBadge.textContent = `剩餘 ${fmt(totals.remBoxes)} 個`;

            renderSummaryList(allocated);
            saveState();
        }

        function renderSummaryList(allocated) {
            const content = $('#summary-content');
            if (!content) return;
            if (!allocated.length) {
                content.innerHTML = `
                    <div class="empty-state-card py-3">
                        <p class="mb-0 small">尚未選擇任何升級目標</p>
                    </div>
                `;
                return;
            }

            content.innerHTML = '<div class="d-flex flex-column gap-2">' + allocated.map((s) => `
                <div class="summary-skill-item">
                    <div class="d-flex justify-content-between align-items-center mb-1">
                        <span class="fw-bold small">${get.classEmoji(s.className)} ${s.name}</span>
                        <span class="badge bg-light text-dark border small">${s.upgrades}次</span>
                    </div>
                    <div class="d-flex flex-wrap gap-2 small tabular-nums">
                        <span class="text-success fw-semibold">耗 ${s.cost}</span>
                        ${s.net > 0 ? `<span class="text-danger fw-semibold">缺 ${s.net}</span>` : '<span class="text-success fw-semibold">✓足夠</span>'}
                        ${(s.useVoucher || s.useBox) ? `<span class="text-primary fw-semibold">扣後 ${s.stillNeeded}</span>` : ''}
                        <span class="text-info-emphasis fw-semibold">抽 ${s.drawsNeeded}次</span>
                    </div>
                </div>
            `).join('') + '</div>';
        }

        function addSkill(initialData) {
            state.counter += 1;
            const template = $('#skill-table-template');
            const clone = template.content.cloneNode(true);
            const wrapper = $('.skill-card', clone);

            wrapper.dataset.skillId = String(state.counter);
            wrapper.dataset.cost = '0';
            wrapper.dataset.upgrades = '0';
            $('.skill-card-number', wrapper).textContent = `#${state.counter}`;

            const skillSelect = $('.skill-name-select', wrapper);
            const currSelect = $('.current-level-select', wrapper);
            const targSelect = $('.target-level-select', wrapper);
            const ownedInput = $('.owned-fragments-input', wrapper);
            const voucherCheckbox = $('.use-voucher-checkbox', wrapper);
            const voucherInput = $('.voucher-amount-input', wrapper);
            const boxCheckbox = $('.use-box-checkbox', wrapper);
            const boxInput = $('.box-amount-input', wrapper);

            populateSkills(skillSelect);

            skillSelect.onchange = function () {
                const skill = SKILLS.list.find((s) => s.id === this.value);
                if (!skill) {
                    wrapper.dataset.name = '';
                    wrapper.dataset.rarity = '';
                    wrapper.dataset.class = '';
                    wrapper.dataset.cost = '0';
                    wrapper.dataset.upgrades = '0';
                    updateCardAccent(wrapper, '');
                    populateLevels(wrapper, '');
                    updateCardDisplay(wrapper);
                    updateTotals();
                    state.wrappers.forEach((wr) => populateSkills($('.skill-name-select', wr)));
                    return;
                }

                wrapper.dataset.name = skill.name;
                wrapper.dataset.rarity = skill.rarity;
                wrapper.dataset.class = skill.class;
                updateCardAccent(wrapper, skill.rarity);
                populateLevels(wrapper, skill.rarity);
                currSelect.value = '';
                targSelect.value = '';
                wrapper.dataset.cost = '0';
                wrapper.dataset.upgrades = '0';

                updateCardDisplay(wrapper);
                updateTotals();
                state.wrappers.forEach((wr) => populateSkills($('.skill-name-select', wr)));
            };

            currSelect.onchange = function () {
                const rarity = wrapper.dataset.rarity;
                if (rarity) {
                    updateTargetLevels(wrapper, SKILLS.rarityOrder.indexOf(rarity));
                }
                calculateCard(wrapper);
            };

            targSelect.onchange = () => calculateCard(wrapper);

            ownedInput.oninput = () => {
                updateCardDisplay(wrapper);
                updateTotals();
            };

            voucherCheckbox.onchange = function () {
                voucherInput.disabled = !this.checked;
                if (!this.checked) voucherInput.value = '0';
                updateTotals();
            };

            boxCheckbox.onchange = function () {
                boxInput.disabled = !this.checked;
                if (!this.checked) boxInput.value = '0';
                updateTotals();
            };

            voucherInput.oninput = updateTotals;
            boxInput.oninput = updateTotals;

            $('.btn-remove', wrapper).onclick = async function () {
                const ok = await (window.AppShared?.UI.confirm({
                    title: '刪除技能卡片',
                    message: `確定要刪除「${wrapper.dataset.name || `#${wrapper.dataset.skillId}`}」嗎？`,
                    confirmText: '確定刪除',
                    variant: 'danger'
                }) ?? Promise.resolve(true));

                if (!ok) return;
                wrapper.remove();
                updateTotals();
                state.wrappers.forEach((w) => populateSkills($('.skill-name-select', w)));
                window.AppShared?.UI.toast('已移除技能卡片', 'info', 1800);
            };

            $('#skill-tables-container').appendChild(clone);

            // Hydrate saved card data if provided
            if (initialData) {
                if (initialData.skillId) {
                    const skill = SKILLS.list.find((s) => s.id === initialData.skillId);
                    if (skill) {
                        skillSelect.value = skill.id;
                        wrapper.dataset.name = skill.name;
                        wrapper.dataset.rarity = skill.rarity;
                        wrapper.dataset.class = skill.class;
                        updateCardAccent(wrapper, skill.rarity);
                        populateLevels(wrapper, skill.rarity);
                        if (initialData.currentLevel) {
                            currSelect.value = initialData.currentLevel;
                            updateTargetLevels(wrapper, SKILLS.rarityOrder.indexOf(skill.rarity));
                        }
                        if (initialData.targetLevel) {
                            targSelect.value = initialData.targetLevel;
                        }
                    }
                }
                ownedInput.value = String(initialData.ownedFragments || 0);
                voucherCheckbox.checked = Boolean(initialData.useVoucher);
                voucherInput.disabled = !voucherCheckbox.checked;
                voucherInput.value = String(initialData.voucherAmount || 0);
                boxCheckbox.checked = Boolean(initialData.useBox);
                boxInput.disabled = !boxCheckbox.checked;
                boxInput.value = String(initialData.boxAmount || 0);
                calculateCard(wrapper, true);
            } else {
                updateTotals();
            }
        }

        function restoreState() {
            const saved = config.storage_key ? window.AppShared?.Storage.load(config.storage_key) : null;
            if (!saved) {
                const count = Math.max(1, Number(config.default_card_count) || 1);
                for (let i = 0; i < count; i++) addSkill();
                return;
            }

            state.isRestoring = true;
            try {
                state.classFilter = saved.classFilter || '';
                $('#global-class-select').value = state.classFilter;
                $('#owned-vouchers').value = String(saved.ownedVouchers || 0);
                $('#owned-boxes').value = String(saved.ownedBoxes || 0);

                const cards = Array.isArray(saved.cards) && saved.cards.length ? saved.cards : [null];
                cards.forEach((c) => addSkill(c));
                state.wrappers.forEach((w) => populateSkills($('.skill-name-select', w)));
            } finally {
                state.isRestoring = false;
            }
            updateTotals();
        }

        // Bind global controls
        $('#global-class-select').onchange = function () {
            state.classFilter = this.value;
            state.wrappers.forEach((w) => populateSkills($('.skill-name-select', w)));
            saveState();
        };

        $('#add-skill-btn').onclick = () => addSkill();

        $('#reset-all-btn').onclick = async function () {
            const ok = await (window.AppShared?.UI.confirm({
                title: '全部重置',
                message: '確定要清空所有技能卡片與資源庫存設定嗎？',
                confirmText: '確定重置',
                variant: 'danger'
            }) ?? Promise.resolve(true));

            if (!ok) return;

            if (config.storage_key) window.AppShared?.Storage.remove(config.storage_key);
            $('#skill-tables-container').innerHTML = '';
            $('#owned-vouchers').value = '0';
            $('#owned-boxes').value = '0';
            $('#global-class-select').value = '';
            state.counter = 0;
            state.classFilter = '';
            addSkill();
            window.AppShared?.UI.toast('已重置所有技能規劃', 'success');
        };

        $('#owned-vouchers').oninput = updateTotals;
        $('#owned-boxes').oninput = updateTotals;

        restoreState();
    }

    if (typeof document !== 'undefined') {
        document.addEventListener('DOMContentLoaded', initBrowserApp);
    }

    const api = {
        flattenSkillLists,
        normalizeSkillsData,
        computeSkillUpgradeCost,
        allocateResources
    };

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = api;
    } else {
        global.SkillsCalculator = api;
    }
})(typeof window !== 'undefined' ? window : globalThis);
