---
layout: default
title: 技能升級計算器
---

<link rel="stylesheet" href="{{ '/assets/css/skills-calculator.css' | relative_url }}">

{% assign voucher = site.data.skills.resources.voucher %}
{% assign box = site.data.skills.resources.box %}
{% assign max_levels = 0 %}
{% for spec in site.data.skills.skill_spec %}
  {% if spec.levels.size > max_levels %}
    {% assign max_levels = spec.levels.size %}
  {% endif %}
{% endfor %}
{% assign max_level_idx = max_levels | minus: 1 %}

<section class="calculator-shell" id="container-skill-table">
  <!-- Compact Hero & Toolbar -->
  <div class="page-hero">
    <div>
      <h1 class="page-hero-title">
        <span class="hero-icon" aria-hidden="true"><i class="fas fa-graduation-cap"></i></span>
        <span>技能升級計算器</span>
      </h1>
      <p class="page-hero-subtitle">多技能跨品質升級規劃、碎片缺口與技能券 / 碎片箱自動分配換算</p>
    </div>
    <div class="header-actions">
      <button id="add-skill-btn" type="button" class="btn btn-season btn-sm">
        <i class="fas fa-plus me-1"></i>新增技能
      </button>
      <button id="reset-all-btn" type="button" class="btn btn-soft-danger btn-sm">
        <i class="fas fa-rotate-left me-1"></i>全部重置
      </button>
    </div>
  </div>

  <!-- Inventory & Class Filter Bar -->
  <div class="card calc-card mb-4">
    <div class="card-body">
      <div class="row g-3 align-items-end">
        <div class="col-md-4">
          <label class="form-label" for="global-class-select">
            <i class="fas fa-user-shield"></i>篩選職業
          </label>
          <select id="global-class-select" class="form-select">
            <option value="">全部職業</option>
            {% assign sorted_classes = site.data.skills.class_info | sort: 'order' %}
            {% for cls in sorted_classes %}
            <option value="{{ cls.name }}">{{ cls.emoji }} {{ cls.name }} ({{ cls.name_en }})</option>
            {% endfor %}
          </select>
        </div>

        <div class="col-sm-6 col-md-4">
          <label class="form-label justify-content-between" for="owned-vouchers">
            <span>{{ voucher.emoji }} 持有{{ voucher.name_c }} <small class="text-muted fw-normal">(1={{ voucher.value }}碎)</small></span>
            <span class="badge bg-warning-subtle text-warning-emphasis tabular-nums" id="remaining-vouchers-badge">剩餘 0 張</span>
          </label>
          <input type="number" id="owned-vouchers" class="form-control tabular-nums" value="0" min="0" inputmode="numeric">
        </div>

        <div class="col-sm-6 col-md-4">
          <label class="form-label justify-content-between" for="owned-boxes">
            <span>{{ box.emoji }} 持有{{ box.name_c }} <small class="text-muted fw-normal">(1={{ box.value }}碎)</small></span>
            <span class="badge bg-info-subtle text-info-emphasis tabular-nums" id="remaining-boxes-badge">剩餘 0 個</span>
          </label>
          <input type="number" id="owned-boxes" class="form-control tabular-nums" value="0" min="0" inputmode="numeric">
        </div>
      </div>
    </div>
  </div>

  <!-- 2-Column Dashboard -->
  <div class="row g-4 align-items-start mb-4">
    <!-- Left Column: Skill Cards Grid -->
    <div class="col-lg-8">
      <div id="skill-tables-container" class="skills-grid"></div>
    </div>

    <!-- Right Column: Sticky Always-Visible Summary -->
    <div class="col-lg-4">
      <div class="sticky-panel">
        <div class="card calc-card">
          <div class="card-header d-flex justify-content-between align-items-center">
            <h5><i class="fas fa-chart-pie me-2"></i>總計概覽</h5>
            <span class="badge bg-white text-dark bg-opacity-75 tabular-nums"><span id="total-skills">0</span> 技能 · <span id="total-upgrades">0</span> 次升級</span>
          </div>
          <div class="card-body">
            <div class="row g-2 mb-3">
              <div class="col-6">
                <div class="metric-tile">
                  <span class="metric-tile-label">總消耗碎片</span>
                  <span class="metric-tile-value fs-5" id="grand-total">0</span>
                </div>
              </div>
              <div class="col-6">
                <div class="metric-tile">
                  <span class="metric-tile-label">共缺碎片</span>
                  <span class="metric-tile-value fs-5 text-danger" id="total-missing">0</span>
                </div>
              </div>
              <div class="col-12">
                <div class="metric-tile metric-tile-highlight">
                  <span class="metric-tile-label">扣除已分配資源後仍缺碎片</span>
                  <span class="metric-tile-value text-primary" id="total-missing-after-resources">0</span>
                </div>
              </div>
            </div>

            <!-- Conversion Reference -->
            <div class="conversion-compact mb-3">
              <div class="small fw-bold text-muted mb-2">總缺口單一資源換算（二選一）</div>
              <div class="row g-2 text-center">
                <div class="col-6">
                  <div class="conversion-mini-card">
                    <div class="small text-muted">{{ voucher.emoji }} {{ voucher.name_c }}</div>
                    <div class="fw-bold fs-5 text-warning-emphasis tabular-nums"><span id="voucher-count">0</span> <small class="fw-normal">張</small></div>
                  </div>
                </div>
                <div class="col-6">
                  <div class="conversion-mini-card">
                    <div class="small text-muted">{{ box.emoji }} {{ box.name_c }}</div>
                    <div class="fw-bold fs-5 text-info-emphasis tabular-nums"><span id="box-count">0</span> <small class="fw-normal">個</small></div>
                  </div>
                </div>
              </div>
            </div>

            <!-- Per-Skill Summary List -->
            <div id="summary-content" class="summary-content">
              <div class="empty-state-card py-3">
                <p class="mb-0 small">選擇技能與目標等級後顯示明細</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>

  <!-- Season Free Fragments Reference -->
  <div class="card calc-card mb-3">
    <div class="card-body py-3">
      <div class="small fw-bold mb-2"><i class="fas fa-lightbulb text-warning me-1"></i>賽季碎片獲取（白嫖）參考</div>
      <div class="season-info-grid">
        {% for season in site.data.skills.season_fragments %}
        <div class="season-item">
          <span class="badge bg-{{ season.badge_color }}">{{ season.season }}</span>
          <span class="fw-semibold">{{ season.class_level }}</span>
          <span class="text-primary fw-bold tabular-nums">{{ season.total }} 碎片</span>
          <span class="text-muted small">{{ season.breakdown }}</span>
        </div>
        {% endfor %}
      </div>
    </div>
  </div>

  <!-- Collapsible Reference Table -->
  <div class="card calc-card">
    <div class="card-header d-flex justify-content-between align-items-center">
      <h5><i class="fas fa-table me-2"></i>技能升級碎片消耗表</h5>
      <button class="btn btn-collapse-toggle" type="button"
              data-bs-toggle="collapse" data-bs-target="#info-content"
              aria-expanded="false" aria-controls="info-content">
        展開/收合 <i class="fas fa-chevron-down toggle-icon ms-1"></i>
      </button>
    </div>
    <div class="collapse" id="info-content">
      <div class="card-body">
        <div class="table-responsive">
          <table class="table table-bordered table-sm text-center align-middle reference-table mb-3">
            <thead>
              <tr>
                <th style="min-width: 110px;">品質 <small class="d-block text-muted fw-normal">(單抽碎片)</small></th>
                {% for i in (0..max_level_idx) %}
                <th class="small">Lv {{ i }}→{{ i | plus: 1 }}</th>
                {% endfor %}
              </tr>
            </thead>
            <tbody>
              {% assign sorted_specs = site.data.skills.skill_spec | sort: 'order' %}
              {% for spec in sorted_specs %}
              <tr>
                <td class="rarity-cell text-white fw-bold" style="{% if spec.color contains 'gradient' %}background: {{ spec.color }}{% else %}background-color: {{ spec.color }}{% endif %}">
                  <div>{{ spec.name_c }}</div>
                  <small class="opacity-90">({{ spec.fragment_cost }})</small>
                </td>
                {% for level in spec.levels %}
                <td class="tabular-nums">{{ level.cost }}</td>
                {% endfor %}
                {% assign remaining = max_levels | minus: spec.levels.size %}
                {% for i in (1..remaining) %}
                <td class="text-muted">—</td>
                {% endfor %}
              </tr>
              {% endfor %}
            </tbody>
          </table>
        </div>
        <div class="small text-muted d-flex flex-wrap gap-3">
          <span><i class="fas fa-circle-info me-1 text-primary"></i>每個品質對應不同的升級星數上限</span>
          <span><i class="fas fa-bullseye me-1 text-primary"></i>括號內數字為單次抽到重複技能獲得的碎片數</span>
        </div>
      </div>
    </div>
  </div>
</section>

<!-- Skill Card Template -->
<template id="skill-table-template">
  <div class="skill-card">
    <div class="skill-card-header">
      <div class="d-flex align-items-center gap-2">
        <span class="skill-card-number badge bg-light text-dark border tabular-nums"></span>
        <span class="skill-rarity-badge badge" style="display: none;"></span>
      </div>
      <button type="button" class="btn-remove" title="刪除此技能" aria-label="刪除此技能">
        <i class="fa-solid fa-xmark"></i>
      </button>
    </div>

    <div class="skill-card-body">
      <div class="mb-2">
        <label class="form-label small mb-1">選擇技能</label>
        <select class="form-select form-select-sm skill-name-select">
          <option value="">選擇技能</option>
        </select>
      </div>

      <div class="row g-2 mb-2">
        <div class="col-6">
          <label class="form-label small mb-1">當前等級</label>
          <select class="form-select form-select-sm current-level-select">
            <option value="">選擇等級</option>
          </select>
        </div>
        <div class="col-6">
          <label class="form-label small mb-1">目標等級</label>
          <select class="form-select form-select-sm target-level-select">
            <option value="">選擇等級</option>
          </select>
        </div>
      </div>

      <div class="row g-2 mb-3">
        <div class="col-5">
          <label class="form-label small mb-1">💎 已持有碎片</label>
          <input type="number" class="form-control form-control-sm tabular-nums owned-fragments-input" value="0" min="0" inputmode="numeric">
        </div>
        <div class="col-7">
          <label class="form-label small mb-1">分配資源（上限）</label>
          <div class="d-flex flex-column gap-1">
            <div class="resource-toggle">
              <input type="checkbox" class="form-check-input mt-0 use-voucher-checkbox" aria-label="使用技能券">
              <span class="small">{{ voucher.emoji }}</span>
              <input type="number" class="form-control form-control-sm tabular-nums voucher-amount-input" value="0" min="0" disabled inputmode="numeric">
            </div>
            <div class="resource-toggle">
              <input type="checkbox" class="form-check-input mt-0 use-box-checkbox" aria-label="使用碎片箱">
              <span class="small">{{ box.emoji }}</span>
              <input type="number" class="form-control form-control-sm tabular-nums box-amount-input" value="0" min="0" disabled inputmode="numeric">
            </div>
          </div>
        </div>
      </div>

      <div class="skill-stats">
        <div class="skill-stat-chip">
          <span class="text-muted">消耗</span>
          <strong class="text-success tabular-nums skill-cost">0</strong>
        </div>
        <div class="skill-stat-chip">
          <span class="text-muted">還需</span>
          <strong class="text-danger tabular-nums skill-net-cost">0</strong>
        </div>
        <div class="skill-stat-chip skill-after-resources-label" style="display: none;">
          <span class="text-muted">扣資源後</span>
          <strong class="text-primary tabular-nums skill-after-resources">0</strong>
        </div>
        <div class="skill-stat-chip">
          <span class="text-muted">需抽</span>
          <strong class="text-info tabular-nums"><span class="skill-draws">0</span>次</strong>
        </div>
        <div class="skill-stat-chip skill-vouchers-display" style="display: none;">
          <span class="text-warning-emphasis fw-bold tabular-nums">{{ voucher.emoji }} <span class="skill-vouchers">0</span></span>
        </div>
        <div class="skill-stat-chip skill-boxes-display" style="display: none;">
          <span class="text-info-emphasis fw-bold tabular-nums">{{ box.emoji }} <span class="skill-boxes">0</span></span>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
  window.skillsCalculatorData = {
    raw: {{ site.data.skills | jsonify }},
    skillLists: {{ site.data.skill_lists | jsonify }},
    config: {{ site.data.calculators_config.skills | jsonify }}
  };
</script>
<script src="{{ '/assets/js/skills-calculator.js' | relative_url }}"></script>
