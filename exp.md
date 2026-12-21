---
layout: default
title: 經驗時間計算器
---

<link rel="stylesheet" href="{{ '/assets/css/exp-calculator.css' | relative_url }}">

{% assign exp_cfg = site.data.calculators_config.exp %}

<section class="calculator-shell" id="container-exp">
  <!-- Compact Hero & Toolbar -->
  <div class="page-hero">
    <div>
      <h1 class="page-hero-title">
        <span class="hero-icon" aria-hidden="true"><i class="fas fa-hourglass-half"></i></span>
        <span>經驗時間計算器</span>
      </h1>
      <p class="page-hero-subtitle">輸入目前進度與每小時經驗，即時估算升級完成時間與加速倒數</p>
    </div>
    <div class="header-actions">
      <button class="btn btn-soft btn-sm" id="btn-example" type="button">
        <i class="fas fa-wand-magic-sparkles me-1"></i>範例
      </button>
      <button class="btn btn-soft-danger btn-sm" id="btn-clear" type="button">
        <i class="fas fa-rotate-left me-1"></i>清空
      </button>
    </div>
  </div>

  <!-- 2-Column Dashboard -->
  <div class="row g-4 align-items-start mb-4">
    <!-- Left Column: Inputs -->
    <div class="col-lg-6">
      <div class="card calc-card">
        <div class="card-header d-flex justify-content-between align-items-center">
          <h5><i class="fas fa-sliders me-2"></i>經驗進度設定</h5>
          <span class="badge bg-white text-dark bg-opacity-75 tabular-nums" id="season-max-lv-badge">最高 Lv--</span>
        </div>
        <div class="card-body">
          <div class="mb-3">
            <label class="input-label" for="season-select">
              <i class="fas fa-calendar-alt"></i>賽季
            </label>
            <select class="form-select" id="season-select">
              {% assign sorted_seasons = site.data.seasons.seasons | sort: "season_number" | reverse %}
              {% for item in sorted_seasons %}
                {% if site.data._exps[item.id] %}
                <option value="{{ item.id }}" {% if item.id == site.data.seasons.current_season %}selected{% endif %}>
                  {{ item.title }}
                </option>
                {% endif %}
              {% endfor %}
            </select>
          </div>

          <div class="row g-3 mb-3">
            <div class="col-6">
              <label class="input-label" for="current-level">
                <i class="fas fa-layer-group"></i>現在等級
              </label>
              <input type="number" class="form-control tabular-nums" id="current-level"
                     min="1" step="1" inputmode="numeric" value="{{ exp_cfg.defaults.current_level }}">
            </div>
            <div class="col-6">
              <label class="input-label" for="target-level">
                <i class="fas fa-bullseye"></i>目標等級
              </label>
              <input type="number" class="form-control tabular-nums" id="target-level"
                     min="1" step="1" inputmode="numeric" value="{{ exp_cfg.defaults.target_level }}">
            </div>
          </div>

          <div class="mb-3">
            <label class="input-label" for="current-exp">
              <i class="fas fa-flask"></i>現有經驗
            </label>
            <div class="input-group">
              <input type="number" class="form-control tabular-nums" id="current-exp"
                     min="0" step="any" inputmode="decimal" value="{{ exp_cfg.defaults.current_exp }}">
              <select class="form-select unit-select" id="current-exp-unit" aria-label="現有經驗單位">
                {% for u in exp_cfg.units %}
                <option value="{{ u.value }}" {% if u.value == exp_cfg.defaults.current_exp_unit %}selected{% endif %}>{{ u.label }}</option>
                {% endfor %}
              </select>
            </div>
          </div>

          <div class="mb-3">
            <label class="input-label" for="exp-per-hour">
              <i class="fas fa-gauge-high"></i>每小時經驗（EXP/h）
            </label>
            <div class="input-group">
              <input type="number" class="form-control tabular-nums" id="exp-per-hour"
                     min="0" step="any" inputmode="decimal" placeholder="輸入掛機每小時經驗"
                     value="{{ exp_cfg.defaults.exp_per_hour }}">
              <select class="form-select unit-select" id="exp-per-hour-unit" aria-label="每小時經驗單位">
                {% for u in exp_cfg.units %}
                <option value="{{ u.value }}" {% if u.value == exp_cfg.defaults.exp_per_hour_unit %}selected{% endif %}>{{ u.label }}</option>
                {% endfor %}
              </select>
            </div>
          </div>

          <div class="row g-3 mb-3">
            <div class="col-6">
              <label class="input-label" for="daily-accel">
                <i class="fas fa-bolt"></i>日常加速次數
              </label>
              <input type="number" class="form-control tabular-nums" id="daily-accel"
                     min="0" step="1" inputmode="numeric" value="{{ exp_cfg.defaults.daily_accel }}">
            </div>
            <div class="col-6">
              <label class="input-label" for="stone-accel">
                <i class="fas fa-gem"></i>加速石次數
              </label>
              <input type="number" class="form-control tabular-nums" id="stone-accel"
                     min="0" step="1" inputmode="numeric" value="{{ exp_cfg.defaults.stone_accel }}">
            </div>
          </div>

          <div class="accel-hint">
            <i class="fas fa-circle-info me-1 text-primary"></i>
            每次加速（日常 / 加速石）固定減少 <strong>{{ exp_cfg.acceleration_hours_per_use }} 小時</strong>掛機時間
          </div>
        </div>
      </div>
    </div>

    <!-- Right Column: Sticky Live Countdown Results -->
    <div class="col-lg-6">
      <div class="sticky-panel">
        <div class="card calc-card">
          <div class="card-header d-flex justify-content-between align-items-center">
            <h5><i class="fas fa-chart-line me-2"></i>即時估算結果</h5>
            <span class="small opacity-90 tabular-nums" id="current-time">--</span>
          </div>
          <div class="card-body">
            <!-- Inline Error -->
            <div id="calc-error" class="alert alert-danger d-none mb-3 small" role="alert"></div>

            <!-- Friendly Neutral Empty State -->
            <div id="calc-empty" class="empty-state-card">
              <div class="empty-icon"><i class="fas fa-clock"></i></div>
              <p class="fw-semibold mb-1 text-dark">輸入「每小時經驗（EXP/h）」開始估算</p>
              <p class="small mb-0">或點擊右上角「範例」快速體驗即時倒數</p>
            </div>

            <!-- Active Results -->
            <div id="calc-results-content" class="d-none">
              <div class="exp-hero-banner mb-3">
                <div class="d-flex justify-content-between align-items-center mb-1">
                  <span class="small fw-semibold text-muted">剩餘所需總經驗</span>
                  <span class="badge bg-primary-subtle text-primary tabular-nums" id="level-span-badge">Lv1 → Lv2</span>
                </div>
                <div class="exp-hero-value tabular-nums" id="remaining-exp">0</div>
                <div class="progress mt-2" style="height: 8px;">
                  <div class="progress-bar" id="exp-progress-bar" role="progressbar" style="width: 0%;"></div>
                </div>
                <div class="d-flex justify-content-between small text-muted mt-1 tabular-nums">
                  <span id="exp-progress-label">目前進度 0%</span>
                  <span id="accel-bonus-label">加速折抵 0 小時</span>
                </div>
              </div>

              <div class="row g-2">
                <div class="col-sm-6">
                  <div class="countdown-tile">
                    <div class="countdown-label"><i class="fas fa-hourglass-start me-1"></i>一般掛機倒數</div>
                    <div class="countdown-value tabular-nums" id="countdown">--</div>
                    <div class="countdown-sub tabular-nums">預計完成：<span id="finish-time">--</span></div>
                  </div>
                </div>
                <div class="col-sm-6">
                  <div class="countdown-tile countdown-tile-accent">
                    <div class="countdown-label"><i class="fas fa-bolt me-1"></i>使用加速倒數</div>
                    <div class="countdown-value tabular-nums text-primary" id="accelerated-countdown">--</div>
                    <div class="countdown-sub tabular-nums">預計完成：<span id="accelerated-finish-time">--</span></div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>

  <!-- Collapsible Season Level EXP Table with Search -->
  <div class="card calc-card">
    <div class="card-header d-flex justify-content-between align-items-center flex-wrap gap-2">
      <h5><i class="fas fa-table me-2"></i>賽季等級經驗表</h5>
      <button class="btn btn-collapse-toggle" type="button"
              data-bs-toggle="collapse" data-bs-target="#season-exp-collapse"
              aria-expanded="false" aria-controls="season-exp-collapse">
        展開/收合 <i class="fas fa-chevron-down toggle-icon ms-1"></i>
      </button>
    </div>

    <div class="collapse" id="season-exp-collapse">
      <div class="card-body">
        <div class="row g-2 align-items-center mb-3">
          <div class="col-sm-6 col-md-4">
            <div class="input-group input-group-sm">
              <span class="input-group-text"><i class="fas fa-magnifying-glass"></i></span>
              <input type="number" class="form-control" id="exp-table-search" placeholder="快速篩選等級 (例如 250)" min="1">
            </div>
          </div>
          <div class="col-sm-6 col-md-8 text-sm-end small text-muted" id="exp-table-count"></div>
        </div>
        <div class="table-responsive exp-table-scroll">
          <table class="table table-striped table-hover table-sm mb-0" id="season-exp-table">
            <thead class="table-light sticky-top">
              <tr>
                <th scope="col" class="px-3">等級</th>
                <th scope="col" class="px-3 text-end">升級所需經驗</th>
              </tr>
            </thead>
            <tbody></tbody>
          </table>
        </div>
      </div>
    </div>
  </div>
</section>

<script>
  window.expCalculatorData = {
    seasonsData: {{ site.data.seasons | jsonify }},
    expTables: {{ site.data._exps | jsonify }},
    config: {{ site.data.calculators_config.exp | jsonify }}
  };
</script>
<script src="{{ '/assets/js/exp-calculator.js' | relative_url }}"></script>
