/**
 * Star Calculator - Data-Driven Logic & Dashboard UI
 */

(function (global) {
    'use strict';

    // ========================================
    // PURE CALCULATION ENGINE (TESTABLE)
    // ========================================

    function buildMilestoneList(starRewardsData) {
        const tiers = starRewardsData?.tiers || [];
        const rewardTypes = starRewardsData?.reward_types || [];
        const milestones = [];

        for (const tier of tiers) {
            if (tier.index === 0) continue;
            let starValue = tier.start;
            for (const reward of rewardTypes) {
                milestones.push({
                    star_index: starValue,
                    name: reward.name,
                    title: reward.title,
                    value: reward.value,
                    tier_index: tier.index,
                    tier_increment: tier.increment
                });
                starValue += tier.increment;
            }
        }
        return milestones;
    }

    function getCurrentTier(stars, starRewardsData) {
        const tiers = starRewardsData?.tiers || [{ start: 0, increment: 0, index: 0 }];
        for (let i = tiers.length - 1; i >= 0; i--) {
            if (stars >= tiers[i].start) {
                return tiers[i];
            }
        }
        return tiers[0];
    }

    function getNextMilestone(stars, starRewardsData, prebuiltMilestones) {
        const milestones = prebuiltMilestones || buildMilestoneList(starRewardsData);
        let prevStars = 0;

        for (const m of milestones) {
            if (m.star_index > stars) {
                const span = Math.max(1, m.star_index - prevStars);
                const progress = Math.min(100, Math.max(0, ((stars - prevStars) / span) * 100));
                return {
                    ...m,
                    prevStars,
                    remaining: m.star_index - stars,
                    progress
                };
            }
            prevStars = m.star_index;
        }
        return null;
    }

    function evaluateRecommendations(totalStars, seasonData) {
        const list = Array.isArray(seasonData?.recommended_stars) ? seasonData.recommended_stars : [];
        const stars = Math.max(0, Number(totalStars) || 0);
        let nextMarked = false;
        let achievedCount = 0;

        const items = list.map((rec) => {
            const target = Number(rec.stars) || 0;
            const achieved = stars >= target;
            if (achieved) achievedCount += 1;
            const isNextTarget = !achieved && !nextMarked;
            if (isNextTarget) nextMarked = true;
            return {
                label: rec.label,
                stars: target,
                achieved,
                remaining: Math.max(0, target - stars),
                isNextTarget
            };
        });

        return {
            items,
            achievedCount,
            totalCount: items.length
        };
    }

    function compute(params) {
        const { seasonData, starRewardsData, config, values, currentStar } = params;
        const fields = config?.fields || [];
        const nCurrentStar = Math.max(0, Number(currentStar) || 0);

        const fieldResults = {};
        let totalScore = 0;

        for (const field of fields) {
            const rawVal = Math.max(0, Number(values?.[field.key]) || 0);
            const baseline = Number(seasonData?.[field.baseline_key]) || 0;
            const effective = Math.max(0, rawVal - baseline);
            const rate = Number(seasonData?.[field.score_key]) || 0;
            const multiplier = Number(field.multiplier) || 1;
            const score = effective * rate * multiplier;

            fieldResults[field.key] = {
                raw: rawVal,
                baseline,
                effective,
                rate,
                multiplier,
                score
            };
            totalScore += score;
        }

        const scoreDiv = Number(seasonData?.score_div) || 1;
        const starStart = Number(seasonData?.star_start) || 0;
        let resTotal = (totalScore / scoreDiv) + starStart + nCurrentStar;

        if (resTotal === starStart) {
            resTotal = 0;
        }

        const totalStars = Math.max(0, Math.floor(resTotal));
        const addedStars = Math.max(0, Math.round(resTotal - nCurrentStar));

        const tiers = starRewardsData?.tiers || [];
        const rewardTypes = starRewardsData?.reward_types || [];
        const currentTier = getCurrentTier(totalStars, starRewardsData);
        const newIndex = currentTier.index;
        const newLastIndex = Math.max(0, newIndex - 1);

        const baseTier = getCurrentTier(nCurrentStar, starRewardsData);
        const baseIndex = baseTier.index;
        const baseLastIndex = Math.max(0, baseIndex - 1);

        const rewardsList = rewardTypes.map((reward, i) => {
            const newStarIndex = tiers[newIndex].start + tiers[newIndex].increment * i;
            let newTotal = reward.value * tiers[newIndex].index;
            if (newStarIndex > totalStars && newLastIndex >= 0) {
                newTotal = reward.value * tiers[newLastIndex].index;
            }

            const baseStarIndex = tiers[baseIndex].start + tiers[baseIndex].increment * i;
            let baseTotal = reward.value * tiers[baseIndex].index;
            if (baseStarIndex > nCurrentStar && baseLastIndex >= 0) {
                baseTotal = reward.value * tiers[baseLastIndex].index;
            }

            return {
                title: reward.title,
                name: reward.name,
                value: reward.value,
                new_total_value: newTotal,
                current_total_value: baseTotal,
                diff_total_value: newTotal - baseTotal
            };
        });

        const milestones = buildMilestoneList(starRewardsData);
        const nextMilestone = getNextMilestone(totalStars, starRewardsData, milestones);
        const recommendations = evaluateRecommendations(totalStars, seasonData);

        return {
            fieldResults,
            totalScore,
            totalStars,
            baseStars: nCurrentStar,
            addedStars,
            currentTier,
            rewardsList,
            milestones,
            nextMilestone,
            recommendations
        };
    }

    // ========================================
    // BROWSER APPLICATION
    // ========================================

    let seasonsList = [];
    let defaultSeasonId = '';
    let starRewardsData = {};
    let uiText = {};
    let config = {};
    let timelineFilter = 'all';
    let lastResult = null;
    let lastSeason = null;

    const dom = {
        season: null,
        currentStar: null,
        fields: {},
        feedback: {},
        breakdown: {},
        seasonBaselineBadge: null,
        tierBadge: null,
        totalStars: null,
        starsBreakdown: null,
        statBaseStars: null,
        statAddedStars: null,
        totalScore: null,
        milestoneDisplay: null,
        milestoneRemainingBadge: null,
        progressBar: null,
        milestoneInfo: null,
        seasonRecommendCard: null,
        seasonRecommendProgress: null,
        seasonRecommendList: null,
        tableBody: null,
        timeline: null
    };

    function cacheDom() {
        dom.season = document.getElementById('target-season');
        dom.currentStar = document.getElementById(config.current_star?.input_id || 'i-current-star');
        dom.seasonBaselineBadge = document.getElementById('season-baseline-badge');
        dom.tierBadge = document.getElementById('tier-badge');
        dom.totalStars = document.getElementById('display-total-stars');
        dom.starsBreakdown = document.getElementById('display-stars-breakdown');
        dom.statBaseStars = document.getElementById('stat-base-stars');
        dom.statAddedStars = document.getElementById('stat-added-stars');
        dom.totalScore = document.getElementById('calc-total-score');
        dom.milestoneDisplay = document.getElementById('milestone-display');
        dom.milestoneRemainingBadge = document.getElementById('milestone-remaining-badge');
        dom.progressBar = document.getElementById('progress-bar');
        dom.milestoneInfo = document.getElementById('milestone-info');
        dom.seasonRecommendCard = document.getElementById('season-recommend-card');
        dom.seasonRecommendProgress = document.getElementById('season-recommend-progress');
        dom.seasonRecommendList = document.getElementById('season-recommend-list');
        dom.tableBody = document.getElementById('table-stars-body');
        dom.timeline = document.getElementById('star-timeline');

        (config.fields || []).forEach((field) => {
            dom.fields[field.key] = document.getElementById(field.input_id);
            dom.feedback[field.key] = document.getElementById(`text-score-${field.key}`);
            dom.breakdown[field.key] = document.getElementById(`breakdown-${field.key}`);
        });
    }

    function findSeason(seasonKey) {
        return seasonsList.find(
            (s) => s.id === seasonKey || String(s.season_number) === String(seasonKey)
        ) || seasonsList[seasonsList.length - 1] || null;
    }

    function saveInputs() {
        const payload = {
            season: dom.season?.value || defaultSeasonId,
            current_star: dom.currentStar?.value ?? String(config.current_star?.default ?? 0)
        };
        (config.fields || []).forEach((field) => {
            payload[field.key] = dom.fields[field.key]?.value ?? '';
        });
        window.AppShared?.Storage.save(config.storage_key, payload);
    }

    function loadInputs() {
        const saved = window.AppShared?.Storage.load(config.storage_key, config.legacy_storage_key);
        if (!saved) {
            if (dom.season && defaultSeasonId) dom.season.value = defaultSeasonId;
            return;
        }

        const matchedSeason = findSeason(saved.season || defaultSeasonId);
        if (dom.season && matchedSeason) {
            dom.season.value = matchedSeason.id;
        }
        if (dom.currentStar && saved.current_star !== undefined) {
            dom.currentStar.value = saved.current_star;
        }
        (config.fields || []).forEach((field) => {
            if (dom.fields[field.key] && saved[field.key] !== undefined) {
                dom.fields[field.key].value = saved[field.key];
            }
        });
    }

    function renderMilestone(result) {
        const next = result.nextMilestone;
        if (!next) {
            if (dom.milestoneRemainingBadge) {
                dom.milestoneRemainingBadge.textContent = '已滿階';
                dom.milestoneRemainingBadge.className = 'badge bg-success-subtle text-success fw-semibold';
            }
            if (dom.progressBar) {
                dom.progressBar.style.width = '100%';
                dom.progressBar.setAttribute('aria-valuenow', '100');
            }
            if (dom.milestoneInfo) {
                dom.milestoneInfo.innerHTML = '<span class="text-success fw-semibold"><i class="fas fa-trophy me-1"></i>已達到最高獎勵階段！</span>';
            }
            return;
        }

        const pct = Math.round(next.progress);
        if (dom.milestoneRemainingBadge) {
            dom.milestoneRemainingBadge.textContent = `還需 ${next.remaining} 星`;
            dom.milestoneRemainingBadge.className = 'badge bg-primary-subtle text-primary fw-semibold';
        }
        if (dom.progressBar) {
            dom.progressBar.style.width = `${pct}%`;
            dom.progressBar.setAttribute('aria-valuenow', String(pct));
        }
        if (dom.milestoneInfo) {
            dom.milestoneInfo.innerHTML = `
                <div class="d-flex justify-content-between align-items-center flex-wrap gap-1">
                    <span>下個目標：<strong>[${next.star_index}] ${next.title}</strong> <span class="text-success fw-semibold">+${next.value}%</span></span>
                    <span class="text-muted small tabular-nums">${result.totalStars} / ${next.star_index} (${pct}%)</span>
                </div>
            `;
        }
    }

    function renderRewardsTable(rewardsList) {
        if (!dom.tableBody) return;
        if (!rewardsList || !rewardsList.length) {
            dom.tableBody.innerHTML = `<tr><td colspan="3" class="text-center text-muted py-4">${uiText.rewards?.waiting || '等待計算結果...'}</td></tr>`;
            return;
        }

        dom.tableBody.innerHTML = rewardsList.map((item) => {
            const diffBadge = item.diff_total_value > 0
                ? `<span class="badge bg-success-subtle text-success tabular-nums">+${item.diff_total_value}%</span>`
                : `<span class="text-muted small tabular-nums">+0%</span>`;
            return `
                <tr>
                    <td class="fw-semibold">${item.title}</td>
                    <td class="text-end tabular-nums fw-bold">${item.new_total_value}%</td>
                    <td class="text-end tabular-nums">
                        <span class="text-muted small me-1">${item.current_total_value}% →</span>
                        ${diffBadge}
                    </td>
                </tr>
            `;
        }).join('');
    }

    function renderSeasonRecommendations(result, season) {
        const fmt = (n) => window.AppShared ? window.AppShared.Format.number(n) : String(n);
        const rec = result.recommendations || { items: [], achievedCount: 0, totalCount: 0 };

        // 1. Live result panel card
        if (dom.seasonRecommendCard && dom.seasonRecommendList) {
            if (!rec.items.length) {
                dom.seasonRecommendCard.style.display = 'none';
            } else {
                dom.seasonRecommendCard.style.display = 'block';
                if (dom.seasonRecommendProgress) {
                    dom.seasonRecommendProgress.textContent = `${rec.achievedCount} / ${rec.totalCount}`;
                }
                dom.seasonRecommendList.innerHTML = rec.items.map((item) => {
                    const cls = item.achieved
                        ? 'is-achieved'
                        : (item.isNextTarget ? 'is-next-target' : '');
                    const statusBadge = item.achieved
                        ? `<span class="badge bg-success-subtle text-success">✅ ${uiText.recommendations?.achieved || '已達成'}</span>`
                        : item.isNextTarget
                            ? `<span class="badge bg-primary-subtle text-primary tabular-nums">🎯 差 ${fmt(item.remaining)} 星</span>`
                            : `<span class="text-muted small tabular-nums">差 ${fmt(item.remaining)} 星</span>`;
                    return `
                        <div class="recommend-live-item ${cls}">
                            <span class="recommend-live-label">${item.label}</span>
                            <span class="d-flex align-items-center gap-2">
                                <strong class="tabular-nums">${fmt(item.stars)} ★</strong>
                                ${statusBadge}
                            </span>
                        </div>
                    `;
                }).join('');
            }
        }

        // 2. Sync per-season recommend boxes below
        document.querySelectorAll('.season-recommend-box').forEach((box) => {
            const isActive = box.dataset.seasonId === season?.id;
            box.classList.toggle('is-active-season', isActive);
            const activePill = box.querySelector('.season-active-pill');
            if (activePill) activePill.style.display = isActive ? 'inline-block' : 'none';

            box.querySelectorAll('.season-recommend-row').forEach((row) => {
                const targetStars = Number(row.dataset.recStars) || 0;
                const statusEl = row.querySelector('.season-rec-status');
                const achieved = isActive && result.totalStars >= targetStars;
                row.classList.toggle('is-achieved', achieved);
                if (statusEl) {
                    statusEl.textContent = achieved ? '✅' : '';
                }
            });
        });
    }

    function renderTimeline(result, season) {
        if (!dom.timeline) return;
        const tlCfg = config.timeline || {};
        const minLimit = Number(tlCfg.min_display_limit) || 100;
        const mult = Number(tlCfg.limit_multiplier) || 1.1;
        const pad = Number(tlCfg.limit_padding) || 10;
        const upcomingThreshold = Number(tlCfg.upcoming_threshold) || 20;

        // Build lookup map of recommended star checkpoints for active season
        const recByStars = new Map();
        (season?.recommended_stars || []).forEach((rec) => {
            const key = Number(rec.stars);
            if (!recByStars.has(key)) recByStars.set(key, []);
            recByStars.get(key).push(rec.label);
        });

        const currentStars = result.totalStars;
        const displayLimit = currentStars > 0
            ? Math.max(currentStars * mult + pad, minLimit)
            : minLimit;

        const items = result.milestones
            .filter((m) => m.star_index <= displayLimit)
            .slice()
            .reverse()
            .filter((m) => {
                const achieved = currentStars >= m.star_index;
                if (timelineFilter === 'achieved') return achieved;
                if (timelineFilter === 'upcoming') return !achieved;
                return true;
            });

        if (!items.length) {
            dom.timeline.innerHTML = `
                <li class="timeline-placeholder">
                    <i class="fas fa-filter fa-lg mb-2 d-block opacity-50"></i>
                    <p class="mb-0">此篩選條件下尚無里程碑</p>
                </li>
            `;
            return;
        }

        const nextStarIndex = result.nextMilestone?.star_index;
        dom.timeline.innerHTML = items.map((m) => {
            const achieved = currentStars >= m.star_index;
            const starsNeeded = m.star_index - currentStars;
            const isNext = !achieved && m.star_index === nextStarIndex;
            const isClose = !achieved && starsNeeded > 0 && starsNeeded <= upcomingThreshold;
            const recLabels = recByStars.get(m.star_index) || [];
            const recBadges = recLabels.map((lbl) => `<span class="badge timeline-rec-badge">推薦：${lbl}</span>`).join('');

            return `
                <li class="event ${achieved ? 'achieved' : 'upcoming'} ${isNext ? 'is-next' : ''} ${recLabels.length ? 'is-recommended' : ''}">
                    <div class="d-flex justify-content-between align-items-center flex-wrap gap-2">
                        <span class="timeline-title-wrap">
                            <span class="timeline-star-tag tabular-nums">${m.star_index}★</span>
                            <span class="fw-semibold">${m.title}</span>
                        </span>
                        <span class="d-flex align-items-center gap-1 flex-wrap">
                            ${recBadges}
                            <span class="badge ${achieved ? 'bg-success' : (isNext ? 'bg-warning text-dark' : 'bg-secondary')}">+${m.value}%</span>
                            ${isNext ? '<span class="badge bg-primary">下一個</span>' : ''}
                            ${isClose ? `<span class="badge bg-light text-dark border tabular-nums">差 ${starsNeeded}</span>` : ''}
                        </span>
                    </div>
                </li>
            `;
        }).join('');
    }

    function calcScore() {
        const season = findSeason(dom.season?.value || defaultSeasonId);
        if (!season) return;

        window.AppTheme?.applySeason(season, seasonsList);

        if (dom.seasonBaselineBadge) {
            dom.seasonBaselineBadge.textContent = `基準 Lv${season.fixed_level} / 古遺物 Lv${season.fixed_relics_level}`;
        }

        const values = {};
        (config.fields || []).forEach((field) => {
            values[field.key] = Math.max(0, parseFloat(dom.fields[field.key]?.value) || 0);
        });
        const currentStar = Math.max(0, parseFloat(dom.currentStar?.value) || 0);

        const result = compute({
            seasonData: season,
            starRewardsData,
            config,
            values,
            currentStar
        });
        lastResult = result;
        lastSeason = season;

        const fmt = (n) => window.AppShared ? window.AppShared.Format.number(n) : String(n);

        // Update field feedback & breakdown
        (config.fields || []).forEach((field) => {
            const fr = result.fieldResults[field.key];
            if (dom.feedback[field.key]) {
                const multText = fr.multiplier > 1 ? ` × ${fr.multiplier}` : '';
                dom.feedback[field.key].innerHTML =
                    `<strong class="text-primary tabular-nums">${fmt(fr.score)} 分</strong> ` +
                    `<span class="text-muted">(${fr.raw} - ${fr.baseline}) × ${fr.rate}${multText}</span>`;
            }
            if (dom.breakdown[field.key]) {
                dom.breakdown[field.key].textContent = fmt(fr.score);
            }
        });

        if (dom.totalScore) dom.totalScore.textContent = `總分 ${fmt(result.totalScore)}`;
        if (dom.tierBadge) dom.tierBadge.textContent = `階段 ${result.currentTier.index}`;
        if (dom.totalStars) dom.totalStars.textContent = fmt(result.totalStars);
        if (dom.statBaseStars) dom.statBaseStars.textContent = fmt(result.baseStars);
        if (dom.statAddedStars) dom.statAddedStars.textContent = `+${fmt(result.addedStars)}`;

        if (dom.starsBreakdown) {
            dom.starsBreakdown.innerHTML = result.baseStars > 0
                ? `${season.title} · 基礎 <strong>${fmt(result.baseStars)}</strong> + 新增 <strong class="text-success">+${fmt(result.addedStars)}</strong>`
                : `${season.title} 賽季`;
        }

        renderMilestone(result);
        renderSeasonRecommendations(result, season);
        renderRewardsTable(result.rewardsList);
        renderTimeline(result, season);
    }

    function setupEvents() {
        const debounceFn = window.AppShared?.Utils.debounce || ((fn) => fn);
        const debouncedCalc = debounceFn(() => {
            saveInputs();
            calcScore();
        }, config.debounce_ms || 200);

        const inputs = [dom.season, dom.currentStar, ...Object.values(dom.fields)].filter(Boolean);
        inputs.forEach((el) => {
            el.addEventListener('change', () => {
                saveInputs();
                calcScore();
            });
            if (el.tagName === 'INPUT') {
                el.addEventListener('input', debouncedCalc);
            }
        });

        // Timeline filters
        document.querySelectorAll('.timeline-filter-btn').forEach((btn) => {
            btn.addEventListener('click', () => {
                timelineFilter = btn.dataset.filter || 'all';
                document.querySelectorAll('.timeline-filter-btn').forEach((b) => {
                    b.classList.toggle('active', b === btn);
                });
                if (lastResult) renderTimeline(lastResult, lastSeason);
            });
        });

        // Clickable per-season recommend boxes -> switch active season
        document.querySelectorAll('.season-recommend-box').forEach((box) => {
            const selectThisSeason = () => {
                const targetId = box.dataset.seasonId;
                if (!targetId || !dom.season || dom.season.value === targetId) return;
                dom.season.value = targetId;
                saveInputs();
                calcScore();
                const matched = findSeason(targetId);
                window.AppShared?.UI.toast(`已切換至 ${matched?.title || targetId}`, 'info', 1800);
            };
            box.addEventListener('click', selectThisSeason);
            box.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    selectThisSeason();
                }
            });
        });

        // Example button
        document.getElementById('btn-example')?.addEventListener('click', () => {
            const season = findSeason(dom.season?.value || defaultSeasonId);
            if (!season) return;

            (config.fields || []).forEach((field) => {
                const el = dom.fields[field.key];
                if (el) {
                    const baseline = Number(season[field.baseline_key]) || 0;
                    const offset = Number(field.example_offset) || 0;
                    el.value = String(baseline + offset);
                }
            });
            if (dom.currentStar) {
                dom.currentStar.value = String(season.star_start || 0);
            }
            saveInputs();
            calcScore();
            window.AppShared?.UI.toast('已套用範例數值', 'info');
        });

        // Clear button
        document.getElementById('btn-clear')?.addEventListener('click', async () => {
            const ok = await (window.AppShared?.UI.confirm({
                title: '清空數值',
                message: uiText.confirm?.clear_all || '確定要清空所有輸入嗎？',
                confirmText: '確定清空',
                variant: 'danger'
            }) ?? Promise.resolve(true));

            if (!ok) return;

            (config.fields || []).forEach((field) => {
                if (dom.fields[field.key]) dom.fields[field.key].value = '';
            });
            if (dom.currentStar) {
                dom.currentStar.value = String(config.current_star?.default ?? 0);
            }
            saveInputs();
            calcScore();
            window.AppShared?.UI.toast('已清空輸入數值', 'success');
        });

        // Keyboard shortcuts
        document.addEventListener('keydown', (e) => {
            if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                e.preventDefault();
                calcScore();
            }
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'l') {
                e.preventDefault();
                document.getElementById('btn-clear')?.click();
            }
        });
    }

    function init(options) {
        seasonsList = options?.seasonsData?.seasons || [];
        defaultSeasonId = options?.seasonsData?.current_season || seasonsList[seasonsList.length - 1]?.id || '';
        starRewardsData = options?.starRewardsData || {};
        uiText = options?.uiText || {};
        config = options?.config || {};

        cacheDom();
        setupEvents();
        loadInputs();
        calcScore();
    }

    const api = { init, compute, buildMilestoneList, getCurrentTier, getNextMilestone, evaluateRecommendations };

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = api;
    } else {
        global.StarCalculator = api;
    }
})(typeof window !== 'undefined' ? window : globalThis);
