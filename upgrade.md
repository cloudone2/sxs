---
layout: default
title: "資源升級計算器"
description: "計算賽季內的資源產出與升級需求"
---

<link rel="stylesheet" href="{{ '/assets/css/upgrade-calculator.css' | relative_url }}">

{% assign constants = site.data.seasons.constants %}
{% assign upgrade_cfg = site.data.calculators_config.upgrade %}

<section class="calculator-shell upgrade-calculator" id="container-upgrade">
  <!-- Compact Hero & Toolbar -->
  <div class="page-hero">
    <div>
      <h1 class="page-hero-title">
        <span class="hero-icon" aria-hidden="true"><i class="fa-brands fa-sourcetree"></i></span>
        <span>資源升級計算器</span>
      </h1>
      <p class="page-hero-subtitle">即時計算賽季可用體力、資源產出與升級缺口，自動提供秘境工具購買建議</p>
    </div>
    <div class="header-actions">
      <button class="btn btn-soft-danger btn-sm" id="btnResetUpgrade" type="button">
        <i class="fas fa-rotate-left me-1"></i>重置
      </button>
    </div>
  </div>

  <!-- 2-Column Live Dashboard -->
  <div class="row g-4 align-items-start mb-4">
    <!-- Left Column: Collapsible Step Inputs -->
    <div class="col-lg-8 d-flex flex-column gap-3">
      <!-- Step 1: Season & Schedule -->
      <div class="card calc-card" id="seasonCard">
        <div class="card-header d-flex justify-content-between align-items-center">
          <h5 class="d-flex align-items-center">
            <span class="step-badge">1</span>
            <i class="fas fa-calendar-alt me-2"></i>賽季與時間設定
          </h5>
          <button class="btn btn-collapse-toggle" type="button"
                  data-bs-toggle="collapse" data-bs-target="#seasonSettings"
                  aria-expanded="true" aria-controls="seasonSettings">
            <i class="fas fa-chevron-down toggle-icon"></i>
          </button>
        </div>
        <div class="collapse show" id="seasonSettings">
          <div class="card-body">
            <div class="row g-3">
              <div class="col-md-6">
                <label for="seasonSelect" class="form-label">選擇賽季</label>
                <select class="form-select" id="seasonSelect">
                  <option value="">選擇賽季...</option>
                </select>
              </div>
              <div class="col-md-6">
                <label for="currentDate" class="form-label">當前日期時間</label>
                <input type="datetime-local" class="form-control" id="currentDate">
              </div>
              <div class="col-md-6">
                <label for="releaseDate" class="form-label">賽季開始日期時間</label>
                <input type="datetime-local" class="form-control" id="releaseDate">
              </div>
              <div class="col-md-6">
                <label for="endDate" class="form-label">賽季結束日期時間</label>
                <input type="datetime-local" class="form-control" id="endDate">
              </div>
              <div class="col-md-6">
                <div class="daily-deal-toggle h-100 d-flex align-items-center">
                  <div class="form-check form-switch mb-0">
                    <input class="form-check-input" type="checkbox" role="switch" id="buyDailyDeal">
                    <label class="form-check-label fw-semibold" for="buyDailyDeal">
                      購買每日特惠（+{{ constants.daily_deal_stamina }} 體力 / {{ constants.daily_deal_voucher }} 代金券）
                    </label>
                  </div>
                </div>
              </div>
              <div class="col-md-6">
                <div class="daily-deal-toggle h-100 d-flex align-items-center">
                  <div class="form-check form-switch mb-0">
                    <input class="form-check-input"
                           type="checkbox"
                           role="switch"
                           id="completeDailyMissions"
                           {% if upgrade_cfg.daily_mission_tools.default_enabled %}checked{% endif %}>
                    <label class="form-check-label fw-semibold" for="completeDailyMissions" id="completeDailyMissionsLabel">
                      每日完成所有任務（獲得金礦鎬、鐵礦錘、砂礦鏟、拳套 各 {{ upgrade_cfg.daily_mission_tools.per_day }} 個）
                    </label>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Step 2: Stamina Farming Priority -->
      <div class="card calc-card" id="staminaCard" style="display: none;">
        <div class="card-header d-flex justify-content-between align-items-center">
          <h5 class="d-flex align-items-center">
            <span class="step-badge">2</span>
            <i class="fas fa-bolt me-2"></i>體力刷取優先
          </h5>
          <span class="small opacity-75" id="staminaCostHint">每 {{ constants.stamina_cost_per_run }} 體力產量</span>
        </div>
        <div class="card-body">
          <div id="staminaResourceButtons" class="row g-2"></div>
        </div>
      </div>

      <!-- Step 3: Production Rates & Tools -->
      <div class="card calc-card" id="productionCard" style="display: none;">
        <div class="card-header d-flex justify-content-between align-items-center">
          <h5 class="d-flex align-items-center">
            <span class="step-badge">3</span>
            <i class="fas fa-cogs me-2"></i>產出速率與工具
          </h5>
          <button class="btn btn-collapse-toggle" type="button"
                  data-bs-toggle="collapse" data-bs-target="#productionSettings"
                  aria-expanded="true" aria-controls="productionSettings">
            <i class="fas fa-chevron-down toggle-icon"></i>
          </button>
        </div>
        <div class="collapse show" id="productionSettings">
          <div class="card-body d-flex flex-column gap-4">
            <div>
              <h6 class="sub-section-title"><i class="fas fa-shopping-cart me-2"></i>推車掛機產量（每小時）</h6>
              <div id="cartProductionInputs" class="row g-2"></div>
            </div>

            <div>
              <h6 class="sub-section-title"><i class="fas fa-hammer me-2"></i>已持有秘境工具數量</h6>
              <div id="secretRealmTools" class="row g-2"></div>
            </div>

            <div id="bondAdventureSection" style="display: none;">
              <h6 class="sub-section-title">
                <i class="fas fa-heart me-2"></i>羈絆冒險獎勵（單次關卡量，每日結算 <span id="bondClaimsLabel">4</span> 次）
              </h6>
              <div id="bondAdventureInputs" class="row g-2"></div>
            </div>
          </div>
        </div>
      </div>

      <!-- Step 4: Current Inventory -->
      <div class="card calc-card" id="currentResourcesCard" style="display: none;">
        <div class="card-header d-flex justify-content-between align-items-center">
          <h5 class="d-flex align-items-center">
            <span class="step-badge">4</span>
            <i class="fas fa-box-open me-2"></i>現有資源庫存
          </h5>
          <button class="btn btn-collapse-toggle" type="button"
                  data-bs-toggle="collapse" data-bs-target="#currentResourcesSettings"
                  aria-expanded="true" aria-controls="currentResourcesSettings">
            <i class="fas fa-chevron-down toggle-icon"></i>
          </button>
        </div>
        <div class="collapse show" id="currentResourcesSettings">
          <div class="card-body">
            <p class="text-muted small mb-3">填寫目前持有數量（時之砂與凍乾將依設定倍率自動換算）</p>
            <div id="currentResourcesInputs" class="row g-2"></div>
          </div>
        </div>
      </div>

      <!-- Step 5: Upgrade Goals -->
      <div class="card calc-card" id="upgradeCard" style="display: none;">
        <div class="card-header d-flex justify-content-between align-items-center">
          <h5 class="d-flex align-items-center">
            <span class="step-badge">5</span>
            <i class="fas fa-level-up-alt me-2"></i>升級目標設定
          </h5>
          <button class="btn btn-collapse-toggle" type="button"
                  data-bs-toggle="collapse" data-bs-target="#upgradeSettings"
                  aria-expanded="true" aria-controls="upgradeSettings">
            <i class="fas fa-chevron-down toggle-icon"></i>
          </button>
        </div>
        <div class="collapse show" id="upgradeSettings">
          <div class="card-body">
            <div id="upgradeCategories" class="d-flex flex-column gap-2"></div>
          </div>
        </div>
      </div>
    </div>

    <!-- Right Column: Sticky Live Summary Sidebar -->
    <div class="col-lg-4">
      <div class="sticky-panel">
        <div class="card calc-card live-summary-card">
          <div class="card-header d-flex justify-content-between align-items-center">
            <h5><i class="fas fa-gauge-high me-2"></i>即時試算總覽</h5>
            <span class="badge bg-white text-dark bg-opacity-75 fw-semibold" id="liveOverallBadge">待計算</span>
          </div>
          <div class="card-body" id="liveSummaryBody">
            <div class="empty-state-card">
              <div class="empty-icon"><i class="fas fa-sliders"></i></div>
              <p class="mb-0 small">選擇賽季後將自動即時試算</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>

  <!-- Full Detailed Report -->
  <div id="results" class="results-section"></div>
</section>

<script>
  window.upgradeCalculatorData = {
    seasonsData: {{ site.data.seasons | jsonify }},
    upgrades: {{ site.data.upgrades | jsonify }},
    freezeDried: {{ site.data.freeze_dried_exp | jsonify }},
    config: {{ site.data.calculators_config.upgrade | jsonify }}
  };
</script>

<script src="{{ '/assets/js/upgrade-utils.js' | relative_url }}"></script>
<script src="{{ '/assets/js/upgrade-templates.js' | relative_url }}"></script>
<script src="{{ '/assets/js/upgrade-calculator.js' | relative_url }}"></script>

<script>
  document.addEventListener('DOMContentLoaded', function () {
    if (window.UpgradeCalculator) {
      window.UpgradeCalculator.init(window.upgradeCalculatorData);
    }
  });
</script>
