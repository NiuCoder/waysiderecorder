/**
 * 日志表格组件
 */

import { formatTimestamp, formatDeviceId, getSeverityClass, initLucideIcons } from '../utils/helpers.js';

let callbacks = {};

const LogTable = {
  /**
   * 初始化日志表格
   * @param {Object} options
   */
  init(options) {
    callbacks = options;
    this.bindEvents();
  },

  /**
   * 绑定事件
   */
  bindEvents() {
    // 表头排序点击
    document.querySelectorAll('.log-table th.sortable').forEach(th => {
      th.addEventListener('click', () => {
        const field = th.dataset.sort;
        callbacks.onSort?.(field);
      });
    });
  },

  /**
   * 渲染日志记录
   * @param {Array} records
   */
  render(records) {
    const tbody = document.getElementById('log-tbody');
    const emptyState = document.getElementById('empty-table-state');
    const container = document.getElementById('table-container');

    if (!records || records.length === 0) {
      tbody.innerHTML = '';
      emptyState.style.display = 'flex';
      container.style.overflow = 'hidden';
      return;
    }

    emptyState.style.display = 'none';
    container.style.overflow = 'auto';

    tbody.innerHTML = records.map(record => this.renderRow(record)).join('');

    // 绑定行点击事件
    tbody.querySelectorAll('tr').forEach(row => {
      row.addEventListener('dblclick', () => {
        const id = parseInt(row.dataset.id, 10);
        callbacks.onRowClick?.(id);
      });

      // 单击选中效果
      row.addEventListener('click', () => {
        tbody.querySelectorAll('tr').forEach(r => r.classList.remove('selected'));
        row.classList.add('selected');
      });
    });

    // 渲染 Lucide 图标
    initLucideIcons();
  },

  /**
   * 渲染单行
   * @param {Object} record
   * @param {number} index
   */
  renderRow(record) {
    const deviceId = formatDeviceId(record.device_id);
    const messageType = record.message_type_name || (record.message_type ? `类型 0x${record.message_type.toString(16).toUpperCase()}` : '-');
    const eventId = record.event_id_name || (record.event_id ? `事件 0x${record.event_id.toString(16).toUpperCase()}` : '-');
    const severityClass = getSeverityClass(record.severity || 'info');
    const crcValidClass = record.crc_valid ? 'crc-valid' : 'crc-invalid';
    const crcIcon = record.crc_valid ? 'check-circle' : 'x-circle';
    const crcText = record.crc_valid ? '通过' : '失败';

    // 数据摘要 - 格式化十六进制数据
    let payloadSummary = '-';
    if (record.data_payload_hex && record.data_payload_hex.trim()) {
      // 格式化为每字节两个字符，用空格分隔
      const hexStr = record.data_payload_hex.trim().replace(/\s+/g, '');
      const byteCount = Math.floor(hexStr.length / 2);
      // 显示前8字节，格式化为 01 02 03 04 05 06 07 08...
      let formattedBytes = [];
      for (let i = 0; i < Math.min(byteCount, 8); i++) {
        formattedBytes.push(hexStr.substring(i * 2, i * 2 + 2).toUpperCase());
      }
      payloadSummary = formattedBytes.join(' ');
      if (byteCount > 8) {
        payloadSummary += '...';
      }
      // 添加字节数统计
      payloadSummary += ` <span class="payload-count">(${byteCount}字节)</span>`;
    }

    return `
      <tr data-id="${record.id}">
        <td class="col-index">${record.id}</td>
        <td class="col-time">${formatTimestamp(record.timestamp)}</td>
        <td class="col-device-id">${deviceId}</td>
        <td class="col-message-type">${this.escapeHtml(messageType)}</td>
        <td class="col-event-id ${severityClass}">${this.escapeHtml(eventId)}</td>
        <td class="col-crc">
          <span class="${crcValidClass}" title="CRC校验">
            <i data-lucide="${crcIcon}" style="width:14px;height:14px;"></i>
            ${crcText}
          </span>
        </td>
        <td class="col-payload"><span class="payload-hex">${payloadSummary}</span></td>
      </tr>
    `;
  },

  /**
   * 更新排序指示器
   * @param {string} field
   * @param {string} order
   */
  updateSortIndicator(field, order) {
    // 移除所有排序指示
    document.querySelectorAll('.log-table th').forEach(th => {
      th.classList.remove('sort-active', 'sort-asc', 'sort-desc');
    });

    // 添加当前排序指示
    const activeTh = document.querySelector(`.log-table th[data-sort="${field}"]`);
    if (activeTh) {
      activeTh.classList.add('sort-active', `sort-${order}`);
    }
  },

  /**
   * 查看详情（暴露给全局）
   */
  viewDetail(recordId) {
    callbacks.onRowClick?.(recordId);
  },

  /**
   * 将十六进制字符串转换为字节数组
   * @param {string} hex
   */
  hexToBytes(hex) {
    if (!hex) return [];
    const cleanHex = hex.replace(/\s/g, '');
    const bytes = [];
    for (let i = 0; i < cleanHex.length; i += 2) {
      bytes.push(parseInt(cleanHex.substr(i, 2), 16));
    }
    return bytes;
  },

  /**
   * HTML 转义
   * @param {string} text
   */
  escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  },
};

// 暴露给全局以便 onclick 调用
window.LogTable = LogTable;

export default LogTable;
