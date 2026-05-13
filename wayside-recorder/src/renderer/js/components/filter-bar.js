/**
 * 筛选栏组件
 */

import { debounce } from '../utils/helpers.js';

let callbacks = {};
let dictionaries = {
  messageTypes: [],
  eventIds: [],
};

// 防抖查询
const debouncedQuery = debounce(() => {
  const filters = getFilterValues();
  callbacks.onQuery?.(filters);
}, 500);

const FilterBar = {
  /**
   * 初始化筛选栏
   * @param {Object} options
   */
  init(options) {
    callbacks = options;
    this.initDatePickers();
    this.bindEvents();
  },

  /**
   * 初始化日期时间选择器
   */
  initDatePickers() {
    const startInput = document.getElementById('filter-start-time');
    const endInput = document.getElementById('filter-end-time');

    if (window.flatpickr) {
      // 起始时间选择器 - 支持秒选择
      window.flatpickr(startInput, {
        enableTime: true,
        enableSeconds: true,  // 启用秒选择
        dateFormat: 'Y-m-d H:i:S',  // 大写 S 表示秒
        time_24hr: true,
        locale: 'zh',
        allowInput: true,
        onClose: () => {
          debouncedQuery();
        },
      });

      // 结束时间选择器 - 支持秒选择
      window.flatpickr(endInput, {
        enableTime: true,
        enableSeconds: true,  // 启用秒选择
        dateFormat: 'Y-m-d H:i:S',  // 大写 S 表示秒
        time_24hr: true,
        locale: 'zh',
        allowInput: true,
        onClose: () => {
          debouncedQuery();
        },
      });
    }
  },

  /**
   * 绑定事件
   */
  bindEvents() {
    // 查询按钮
    document.getElementById('btn-query')?.addEventListener('click', () => {
      const filters = getFilterValues();
      callbacks.onQuery?.(filters);
    });

    // 重置按钮
    document.getElementById('btn-reset')?.addEventListener('click', () => {
      callbacks.onReset?.();
    });

    // 设备ID 输入框回车查询
    document.getElementById('filter-device-id')?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        const filters = getFilterValues();
        callbacks.onQuery?.(filters);
      }
    });

    // 消息类型变化自动查询
    document.getElementById('filter-message-type')?.addEventListener('change', () => {
      debouncedQuery();
    });

    // 事件标识变化自动查询
    document.getElementById('filter-event-id')?.addEventListener('change', () => {
      debouncedQuery();
    });

    // CRC 校验失败复选框
    document.getElementById('filter-crc-invalid')?.addEventListener('change', () => {
      debouncedQuery();
    });
  },

  /**
   * 加载字典数据
   * @param {Array} messageTypes
   * @param {Array} eventIds
   */
  loadDictionaries(messageTypes, eventIds) {
    dictionaries.messageTypes = messageTypes || [];
    dictionaries.eventIds = eventIds || [];

    this.renderMessageTypes();
    this.renderEventIds();
  },

  /**
   * 渲染消息类型下拉框
   */
  renderMessageTypes() {
    const select = document.getElementById('filter-message-type');
    if (!select) return;

    // 保留"全部"选项
    const allOption = select.querySelector('option[value=""]');
    select.innerHTML = allOption ? allOption.outerHTML : '<option value="">全部</option>';

    dictionaries.messageTypes.forEach(item => {
      const option = document.createElement('option');
      option.value = item.type_value;
      option.textContent = `${item.type_name_zh || item.type_name_en || '未知'} (0x${item.type_value.toString(16).toUpperCase()})`;
      select.appendChild(option);
    });
  },

  /**
   * 渲染事件标识下拉框
   */
  renderEventIds() {
    const select = document.getElementById('filter-event-id');
    if (!select) return;

    const allOption = select.querySelector('option[value=""]');
    select.innerHTML = allOption ? allOption.outerHTML : '<option value="">全部</option>';

    dictionaries.eventIds.forEach(item => {
      const option = document.createElement('option');
      option.value = item.event_value;
      option.textContent = `${item.event_name_zh || item.event_name_en || '未知'} (0x${item.event_value.toString(16).toUpperCase()})`;
      select.appendChild(option);
    });
  },

  /**
   * 重置筛选栏
   */
  reset() {
    document.getElementById('filter-start-time').value = '';
    document.getElementById('filter-end-time').value = '';
    document.getElementById('filter-device-id').value = '';
    document.getElementById('filter-message-type').value = '';
    document.getElementById('filter-event-id').value = '';
    document.getElementById('filter-crc-invalid').checked = false;

    // 重置 Flatpickr
    const startInput = document.getElementById('filter-start-time');
    const endInput = document.getElementById('filter-end-time');
    if (startInput._flatpickr) startInput._flatpickr.clear();
    if (endInput._flatpickr) endInput._flatpickr.clear();
  },

  /**
   * 设置筛选值
   * @param {Object} values
   */
  setValues(values) {
    if (values.startTime) {
      document.getElementById('filter-start-time').value = values.startTime;
    }
    if (values.endTime) {
      document.getElementById('filter-end-time').value = values.endTime;
    }
    if (values.deviceId) {
      document.getElementById('filter-device-id').value = values.deviceId;
    }
    if (values.messageType !== undefined) {
      document.getElementById('filter-message-type').value = values.messageType;
    }
    if (values.eventId !== undefined) {
      document.getElementById('filter-event-id').value = values.eventId;
    }
    if (values.crcInvalid !== undefined) {
      document.getElementById('filter-crc-invalid').checked = values.crcInvalid;
    }
  },

  /**
   * 设置时间范围（自动填充最早和最晚时间）
   * @param {string} minTime - 最早时间（本地时间格式）
   * @param {string} maxTime - 最晚时间（本地时间格式）
   */
  setTimeRange(minTime, maxTime) {
    const startInput = document.getElementById('filter-start-time');
    const endInput = document.getElementById('filter-end-time');

    if (minTime && startInput) {
      startInput.value = minTime;
      // 同时更新 Flatpickr 实例
      const startPicker = startInput._flatpickr;
      if (startPicker) {
        const date = parseLocalDateTime(minTime);
        startPicker.setDate(date, true);
      }
    }

    if (maxTime && endInput) {
      endInput.value = maxTime;
      // 同时更新 Flatpickr 实例
      const endPicker = endInput._flatpickr;
      if (endPicker) {
        const date = parseLocalDateTime(maxTime);
        endPicker.setDate(date, true);
      }
    }
  },
};

/**
 * 解析本地时间格式字符串为 Date 对象
 * @param {string} dateTimeStr - 本地时间格式 (如 "2026-05-12 16:16:00")
 * @returns {Date}
 */
function parseLocalDateTime(dateTimeStr) {
  if (!dateTimeStr) return new Date();
  // 格式: "2026-05-12 16:16:00"
  const parts = dateTimeStr.split(/[-\s:]/);
  const year = parseInt(parts[0], 10);
  const month = parseInt(parts[1], 10) - 1; // 月份从 0 开始
  const day = parseInt(parts[2], 10);
  const hours = parseInt(parts[3], 10);
  const minutes = parseInt(parts[4], 10);
  const seconds = parseInt(parts[5] || '0', 10);
  return new Date(year, month, day, hours, minutes, seconds);
}

/**
 * 获取筛选值
 */
function getFilterValues() {
  return {
    startTime: document.getElementById('filter-start-time').value,
    endTime: document.getElementById('filter-end-time').value,
    deviceId: document.getElementById('filter-device-id').value.trim(),
    messageType: document.getElementById('filter-message-type').value,
    eventId: document.getElementById('filter-event-id').value,
    crcInvalid: document.getElementById('filter-crc-invalid').checked,
  };
}

export default FilterBar;
