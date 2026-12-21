/**
 * Shared Application Utilities
 * Storage, non-blocking Toasts, Confirm Modal, Formatting, and Debounce helpers.
 */

(function () {
    'use strict';

    const Storage = {
        load(key, legacyKey) {
            try {
                const raw = localStorage.getItem(key);
                if (raw !== null) {
                    return JSON.parse(raw);
                }
                if (legacyKey) {
                    const legacyRaw = localStorage.getItem(legacyKey);
                    if (legacyRaw !== null) {
                        return JSON.parse(legacyRaw);
                    }
                }
                return null;
            } catch (error) {
                console.warn(`AppShared.Storage.load(${key}) failed:`, error);
                return null;
            }
        },

        save(key, value) {
            try {
                localStorage.setItem(key, JSON.stringify(value));
                return true;
            } catch (error) {
                console.warn(`AppShared.Storage.save(${key}) failed:`, error);
                return false;
            }
        },

        remove(key, legacyKey) {
            try {
                localStorage.removeItem(key);
                if (legacyKey) {
                    localStorage.removeItem(legacyKey);
                }
                return true;
            } catch (error) {
                console.warn(`AppShared.Storage.remove(${key}) failed:`, error);
                return false;
            }
        }
    };

    const UI = {
        toast(message, variant = 'info', delay = 2600) {
            const container = document.getElementById('appToastContainer');
            if (!container) return;

            const iconMap = {
                success: 'fas fa-circle-check text-success',
                warning: 'fas fa-triangle-exclamation text-warning',
                danger: 'fas fa-circle-exclamation text-danger',
                info: 'fas fa-circle-info text-primary'
            };

            const toastEl = document.createElement('div');
            toastEl.className = 'toast app-toast';
            toastEl.setAttribute('role', 'status');
            toastEl.setAttribute('aria-live', 'polite');
            toastEl.setAttribute('aria-atomic', 'true');
            toastEl.innerHTML = `
                <div class="toast-body">
                    <i class="${iconMap[variant] || iconMap.info}" aria-hidden="true"></i>
                    <span class="flex-grow-1"></span>
                    <button type="button" class="btn-close btn-sm" data-bs-dismiss="toast" aria-label="關閉"></button>
                </div>
            `;
            toastEl.querySelector('span').textContent = message;
            container.appendChild(toastEl);

            if (typeof bootstrap !== 'undefined' && bootstrap.Toast) {
                const instance = new bootstrap.Toast(toastEl, { delay });
                toastEl.addEventListener('hidden.bs.toast', () => toastEl.remove());
                instance.show();
            } else {
                toastEl.classList.add('show');
                setTimeout(() => toastEl.remove(), delay);
            }
        },

        confirm(options) {
            const opts = typeof options === 'string' ? { message: options } : (options || {});
            const modalEl = document.getElementById('appConfirmModal');
            if (!modalEl || typeof bootstrap === 'undefined' || !bootstrap.Modal) {
                return Promise.resolve(window.confirm(opts.message || '確定要繼續嗎？'));
            }

            const titleEl = document.getElementById('appConfirmTitle');
            const messageEl = document.getElementById('appConfirmMessage');
            const okBtn = document.getElementById('appConfirmOkBtn');
            const cancelBtn = document.getElementById('appConfirmCancelBtn');

            if (titleEl) titleEl.textContent = opts.title || '確認操作';
            if (messageEl) messageEl.textContent = opts.message || '確定要繼續嗎？';
            if (okBtn) {
                okBtn.textContent = opts.confirmText || '確定';
                okBtn.className = `btn btn-${opts.variant || 'danger'} btn-sm px-3`;
            }
            if (cancelBtn) cancelBtn.textContent = opts.cancelText || '取消';

            return new Promise((resolve) => {
                let settled = false;
                const modal = bootstrap.Modal.getOrCreateInstance(modalEl);

                const cleanup = () => {
                    okBtn?.removeEventListener('click', onConfirm);
                    modalEl.removeEventListener('hidden.bs.modal', onHidden);
                };

                const onConfirm = () => {
                    settled = true;
                    cleanup();
                    modal.hide();
                    resolve(true);
                };

                const onHidden = () => {
                    cleanup();
                    if (!settled) resolve(false);
                };

                okBtn?.addEventListener('click', onConfirm);
                modalEl.addEventListener('hidden.bs.modal', onHidden);
                modal.show();
            });
        }
    };

    const Format = {
        number(value) {
            if (value === null || value === undefined || value === '') return '0';
            const num = typeof value === 'string' ? parseFloat(value.replace(/,/g, '')) : Number(value);
            if (!Number.isFinite(num)) return '0';
            if (Number.isInteger(num)) return num.toLocaleString('zh-TW');
            return num.toLocaleString('zh-TW', {
                minimumFractionDigits: 0,
                maximumFractionDigits: Math.abs(num) >= 1 ? 2 : 4
            });
        },

        percent(value, total) {
            if (!total || total <= 0) return '0%';
            return `${((value / total) * 100).toFixed(1)}%`;
        },

        duration(ms) {
            if (!Number.isFinite(ms) || ms <= 0) return '0秒';
            const totalSeconds = Math.floor(ms / 1000);
            const days = Math.floor(totalSeconds / 86400);
            const hours = Math.floor((totalSeconds % 86400) / 3600);
            const minutes = Math.floor((totalSeconds % 3600) / 60);
            const seconds = totalSeconds % 60;
            return `${days}天 ${hours}時 ${minutes}分 ${seconds}秒`;
        },

        date(date) {
            if (!date) return '-';
            const d = date instanceof Date ? date : new Date(date);
            if (Number.isNaN(d.getTime())) return '-';
            const year = d.getFullYear();
            const month = String(d.getMonth() + 1).padStart(2, '0');
            const day = String(d.getDate()).padStart(2, '0');
            const weekdays = ['日', '一', '二', '三', '四', '五', '六'];
            return `${year}/${month}/${day} (${weekdays[d.getDay()]})`;
        },

        dateTime(date) {
            if (!date) return '-';
            const d = date instanceof Date ? date : new Date(date);
            if (Number.isNaN(d.getTime())) return '-';
            return d.toLocaleString('zh-TW', {
                year: 'numeric',
                month: '2-digit',
                day: '2-digit',
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit'
            });
        },

        dateTimeLocal(date) {
            const d = date instanceof Date ? date : new Date(date);
            if (Number.isNaN(d.getTime())) return '';
            const year = d.getFullYear();
            const month = String(d.getMonth() + 1).padStart(2, '0');
            const day = String(d.getDate()).padStart(2, '0');
            const hours = String(d.getHours()).padStart(2, '0');
            const minutes = String(d.getMinutes()).padStart(2, '0');
            return `${year}-${month}-${day}T${hours}:${minutes}`;
        }
    };

    const Utils = {
        debounce(fn, wait = 200) {
            let timer;
            return function (...args) {
                clearTimeout(timer);
                timer = setTimeout(() => fn.apply(this, args), wait);
            };
        },

        parseIntSafe(value, fallback = 0) {
            const parsed = Number.parseInt(value, 10);
            return Number.isInteger(parsed) ? parsed : fallback;
        },

        parseNonNegative(value, fallback = 0) {
            const parsed = Number.parseFloat(value);
            return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
        },

        escapeHtml(str) {
            return String(str ?? '')
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;')
                .replace(/'/g, '&#39;');
        }
    };

    window.AppShared = {
        Storage,
        UI,
        Format,
        Utils
    };
})();
