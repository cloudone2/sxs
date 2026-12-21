---
layout: default
title: 原初之星
---

<link rel="stylesheet" href="{{ '/assets/css/star-calculator.css' | relative_url }}">

{% assign ui = site.data['star-calculator_ui_text'] %}
{% assign help = site.data['star-calculator_help_content'] %}
{% assign cfg = site.data.calculators_config.star %}

<section class="calculator-shell" id="container-home">
  <!-- Compact Hero & Toolbar -->
  <div class="page-hero">
    <div>
      <h1 class="page-hero-title">
        <span class="hero-icon" aria-hidden="true"><i class="fas fa-star"></i></span>
        <span>{{ ui.page_title }}</span>
      </h1>
      <p class="page-hero-subtitle">{{ ui.page_description }}</p>
    </div>
    <div class="header-actions">
      <button class="btn btn-soft btn-sm" id="btn-help" type="button"
              data-bs-toggle="modal" data-bs-target="#helpModal">
        <i class="fas fa-circle-question me-1"></i>{{ ui.calculator.buttons.help }}
      </button>
      <button class="btn btn-soft btn-sm" id="btn-example" type="button">
        <i class="fas fa-wand-magic-sparkles me-1"></i>{{ ui.calculator.buttons.example }}
      </button>
      <button class="btn btn-soft-danger btn-sm" id="btn-clear" type="button">
        <i class="fas fa-rotate-left me-1"></i>{{ ui.calculator.buttons.clear }}
      </button>
    </div>
  </div>

  <!-- Dashboard Grid -->
  <div class="row g-4 align-items-start mb-4">
    <!-- Left Column: Inputs -->
    <div class="col-lg-6">
      <div class="card calc-card">
        <div class="card-header d-flex justify-content-between align-items-center">
          <h5><i class="fas fa-sliders me-2"></i>基礎數值輸入</h5>
          <span class="badge bg-white text-dark bg-opacity-75 fw-semibold" id="season-baseline-badge">基準 Lv--</span>
        </div>
        <div class="card-body">
          <!-- Season Select -->
          <div class="mb-3">
            <label class="input-label" for="target-season">
              <i class="{{ ui.inputs.season.icon }}"></i>
              <span>{{ ui.inputs.season.label }}</span>
            </label>
            <select class="form-select" id="target-season">
              {% assign sorted_seasons = site.data.seasons.seasons | sort: "season_number" | reverse %}
              {% for item in sorted_seasons %}
              <option value="{{ item.id }}"
                      data-season-number="{{ item.season_number }}"
                      {% if item.id == site.data.seasons.current_season %}selected{% endif %}>
                {{ item.title }}
              </option>
              {% endfor %}
            </select>
          </div>

          <!-- Dynamic Progression Fields from YAML Config -->
          <div class="row g-3">
            {% for field in cfg.fields %}
              {% assign field_ui = ui.inputs[field.key] %}
              <div class="col-sm-6">
                <div class="star-input-box">
                  <label class="input-label justify-content-between" for="{{ field.input_id }}">
                    <span>
                      <i class="{{ field_ui.icon }}"></i>
                      {{ field_ui.label }}
                    </span>
                    {% if field.multiplier > 1 %}
                      <span class="multiplier-pill">×{{ field.multiplier }}</span>
                    {% endif %}
                  </label>
                  <input type="number"
                         class="form-control tabular-nums"
                         id="{{ field.input_id }}"
                         data-field-key="{{ field.key }}"
                         placeholder="{{ field_ui.placeholder }}"
                         min="{{ field.min }}"
                         max="{{ field.max }}"
                         step="1"
                         inputmode="numeric">
                  <div class="input-feedback" id="text-score-{{ field.key }}">等待輸入</div>
                </div>
              </div>
            {% endfor %}

            <!-- Current Stars -->
            <div class="col-sm-6">
              <div class="star-input-box star-input-box-accent">
                <label class="input-label" for="{{ cfg.current_star.input_id }}">
                  <i class="{{ ui.inputs.current_stars.icon }}"></i>
                  <span>{{ ui.inputs.current_stars.label }}</span>
                </label>
                <input type="number"
                       class="form-control tabular-nums"
                       id="{{ cfg.current_star.input_id }}"
                       placeholder="{{ ui.inputs.current_stars.placeholder }}"
                       value="{{ cfg.current_star.default }}"
                       min="{{ cfg.current_star.min }}"
                       max="{{ cfg.current_star.max }}"
                       step="1"
                       inputmode="numeric">
                <div class="input-feedback">已累計之基礎原初之星</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Right Column: Sticky Live Results -->
    <div class="col-lg-6">
      <div class="sticky-panel d-flex flex-column gap-3">
        <div class="card calc-card">
          <div class="card-header d-flex justify-content-between align-items-center">
            <h5><i class="fas fa-chart-line me-2"></i>{{ ui.results.title }}</h5>
            <span class="badge bg-white text-dark bg-opacity-75 fw-semibold" id="tier-badge">階段 0</span>
          </div>
          <div class="card-body">
            <!-- Total Stars Hero -->
            <div class="star-hero-result mb-3">
              <div class="star-hero-label">{{ ui.results.total_stars }}</div>
              <div class="star-hero-value tabular-nums" id="display-total-stars">0</div>
              <div class="star-hero-sub" id="display-stars-breakdown">{{ ui.results.waiting }}</div>
            </div>

            <!-- Base vs Added Stats -->
            <div class="row g-2 mb-3">
              <div class="col-6">
                <div class="metric-tile">
                  <span class="metric-tile-label"><i class="fas fa-bullseye me-1 text-primary"></i>{{ ui.results.base_stars }}</span>
                  <span class="metric-tile-value" id="stat-base-stars">0</span>
                </div>
              </div>
              <div class="col-6">
                <div class="metric-tile">
                  <span class="metric-tile-label"><i class="fas fa-arrow-trend-up me-1 text-success"></i>{{ ui.results.added_stars }}</span>
                  <span class="metric-tile-value text-success" id="stat-added-stars">+0</span>
                </div>
              </div>
            </div>

            <!-- Restored Visible Milestone Progress Card -->
            <div class="milestone-card mb-3" id="milestone-display">
              <div class="d-flex justify-content-between align-items-center mb-2">
                <span class="milestone-title">
                  <i class="fas fa-flag-checkered me-1"></i>{{ ui.results.next_milestone }}
                </span>
                <span class="badge bg-primary-subtle text-primary fw-semibold" id="milestone-remaining-badge">--</span>
              </div>
              <div class="progress progress-custom mb-2">
                <div class="progress-bar" role="progressbar" style="width: 0%" id="progress-bar" aria-valuenow="0" aria-valuemin="0" aria-valuemax="100"></div>
              </div>
              <div class="milestone-info" id="milestone-info">{{ ui.results.calculating }}</div>
            </div>

            <!-- Live Current Season Star Recommendations -->
            <div class="recommend-live-box mb-3" id="season-recommend-card" style="display: none;">
              <div class="d-flex justify-content-between align-items-center mb-2">
                <span class="milestone-title">
                  <i class="fas fa-award me-1"></i>{{ ui.recommendations.live_title }}
                </span>
                <span class="badge bg-light text-dark border tabular-nums" id="season-recommend-progress">0 / 0</span>
              </div>
              <div class="recommend-live-list" id="season-recommend-list"></div>
            </div>

            <!-- Unified Calculation Breakdown -->
            <div class="breakdown-box">
              <div class="breakdown-header">
                <span><i class="fas fa-calculator me-1"></i>分數明細</span>
                <span class="tabular-nums fw-bold text-primary" id="calc-total-score">總分 0</span>
              </div>
              <div class="breakdown-grid" id="calc-breakdown-grid">
                {% for field in cfg.fields %}
                  {% assign field_ui = ui.inputs[field.key] %}
                  <div class="breakdown-item">
                    <span class="breakdown-label">{{ field_ui.label }}</span>
                    <span class="breakdown-value tabular-nums" id="breakdown-{{ field.key }}">0</span>
                  </div>
                {% endfor %}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>

  <!-- Rewards & Milestones Tabs/Cards -->
  <div class="row g-4">
    <!-- Rewards Table -->
    <div class="col-lg-7">
      <div class="card calc-card h-100">
        <div class="card-header d-flex justify-content-between align-items-center">
          <h5><i class="fas fa-gift me-2"></i>{{ ui.rewards.title }}</h5>
          <button class="btn btn-collapse-toggle d-lg-none" type="button"
                  data-bs-toggle="collapse" data-bs-target="#rewards-content"
                  aria-expanded="true" aria-controls="rewards-content">
            <i class="fas fa-chevron-down toggle-icon"></i>
          </button>
        </div>
        <div class="collapse show d-lg-block" id="rewards-content">
          <div class="card-body p-0">
            <div class="table-responsive">
              <table class="table table-hover rewards-table mb-0">
                <thead>
                  <tr>
                    <th>{{ ui.rewards.type }}</th>
                    <th class="text-end">{{ ui.rewards.value }}</th>
                    <th class="text-end">變化</th>
                  </tr>
                </thead>
                <tbody id="table-stars-body">
                  <tr>
                    <td colspan="3" class="text-center text-muted py-4">{{ ui.rewards.waiting }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Timeline -->
    <div class="col-lg-5">
      <div class="card calc-card h-100">
        <div class="card-header d-flex justify-content-between align-items-center flex-wrap gap-2">
          <h5><i class="fas fa-road me-2"></i>{{ ui.timeline.title }}</h5>
          <div class="timeline-filter-group" role="group" aria-label="里程碑篩選">
            <button type="button" class="btn btn-xs timeline-filter-btn active" data-filter="all">全部</button>
            <button type="button" class="btn btn-xs timeline-filter-btn" data-filter="upcoming">未達成</button>
            <button type="button" class="btn btn-xs timeline-filter-btn" data-filter="achieved">已達成</button>
          </div>
        </div>
        <div class="card-body timeline-wrapper">
          <ul class="timeline" id="star-timeline">
            <li class="timeline-placeholder">
              <i class="fas fa-hourglass-start fa-2x mb-2 d-block"></i>
              <p class="mb-0">{{ ui.timeline.waiting }}</p>
            </li>
          </ul>
        </div>
      </div>
    </div>
  </div>

  <!-- Per-Season Star Recommendations Boxes -->
  <div class="card calc-card mt-4" id="all-seasons-recommend">
    <div class="card-header d-flex justify-content-between align-items-center flex-wrap gap-2">
      <div class="d-flex align-items-center gap-2 flex-wrap">
        <h5><i class="fas fa-trophy me-2"></i>{{ ui.recommendations.all_seasons_title }}</h5>
        <span class="small opacity-75">{{ ui.recommendations.all_seasons_hint }}</span>
      </div>
      <button class="btn btn-collapse-toggle" type="button"
              data-bs-toggle="collapse" data-bs-target="#all-seasons-recommend-content"
              aria-expanded="true" aria-controls="all-seasons-recommend-content">
        展開/收合 <i class="fas fa-chevron-down toggle-icon ms-1"></i>
      </button>
    </div>
    <div class="collapse show" id="all-seasons-recommend-content">
      <div class="card-body">
        <div class="row g-3" id="season-recommend-boxes">
          {% assign sorted_rec_seasons = site.data.seasons.seasons | sort: "season_number" | reverse %}
          {% for item in sorted_rec_seasons %}
            {% if item.recommended_stars and item.recommended_stars.size > 0 %}
            <div class="col-md-6 col-xl-4">
              <div class="season-recommend-box"
                   role="button"
                   tabindex="0"
                   data-season-id="{{ item.id }}"
                   style="--box-season-color: {{ item.theme_color }};">
                <div class="season-recommend-box-header">
                  <span class="fw-bold">{{ item.title }}</span>
                  <span class="season-active-pill badge" style="display: none;">當前賽季</span>
                </div>
                <ul class="season-recommend-rows">
                  {% for rec in item.recommended_stars %}
                  <li class="season-recommend-row" data-rec-stars="{{ rec.stars }}">
                    <span class="season-recommend-label">{{ rec.label }}</span>
                    <span class="d-flex align-items-center gap-1">
                      <strong class="tabular-nums">{{ rec.stars }} ★</strong>
                      <span class="season-rec-status" aria-hidden="true"></span>
                    </span>
                  </li>
                  {% endfor %}
                </ul>
              </div>
            </div>
            {% endif %}
          {% endfor %}
        </div>
      </div>
    </div>
  </div>
</section>

<!-- Help Modal -->
<div class="modal fade" id="helpModal" tabindex="-1" aria-labelledby="helpModalLabel" aria-hidden="true">
  <div class="modal-dialog modal-dialog-centered modal-dialog-scrollable">
    <div class="modal-content">
      <div class="modal-header gradient-header text-white">
        <h5 class="modal-title" id="helpModalLabel">
          <i class="fas fa-lightbulb me-2"></i>{{ ui.calculator.buttons.help }}
        </h5>
        <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal" aria-label="關閉"></button>
      </div>
      <div class="modal-body">
        <div class="help-content">
          {% for section in help.sections %}
          <div class="help-section">
            <h6 class="help-section-title">
              <i class="{{ section.icon }} me-2"></i>{{ section.title }}
            </h6>
            {% if section.type == "list" %}
              <ul class="help-list">
                {% for item in section.items %}
                  <li>{{ item.text | default: item }}</li>
                {% endfor %}
              </ul>
            {% elsif section.type == "formula" %}
              <div class="formula-box">
                <p class="formula-main">{{ section.main_formula }}</p>
                <hr class="my-2">
                <p class="formula-subtitle">{{ section.subtitle }}</p>
                <ul class="formula-list">
                  {% for formula in section.formulas %}
                  <li>
                    <strong>{{ formula.label }}</strong> = {{ formula.formula }}
                    <span class="text-primary fw-bold">{{ formula.multiplier }}</span>
                  </li>
                  {% endfor %}
                </ul>
              </div>
            {% endif %}
          </div>
          {% endfor %}
        </div>
      </div>
      <div class="modal-footer">
        <button type="button" class="btn btn-soft btn-sm" data-bs-dismiss="modal">關閉</button>
      </div>
    </div>
  </div>
</div>

<script src="{{ '/assets/js/star-calculator.js' | relative_url }}"></script>
<script>
  document.addEventListener('DOMContentLoaded', function () {
    if (window.StarCalculator) {
      window.StarCalculator.init({
        seasonsData: {{ site.data.seasons | jsonify }},
        starRewardsData: {{ site.data.star_rewards | jsonify }},
        uiText: {{ site.data['star-calculator_ui_text'] | jsonify }},
        config: {{ site.data.calculators_config.star | jsonify }}
      });
    }
  });
</script>
