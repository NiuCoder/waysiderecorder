/**
 * 详情弹窗组件
 */

import { formatTimestamp, formatDeviceId, generateHexViewer, initLucideIcons } from '../utils/helpers.js';

let callbacks = {};
let currentRecord = null;

const DetailModal = {
  /**
   * 初始化详情弹窗
   * @param {Object} options
   */
  init(options) {
    callbacks = options;

    // 绑定关闭事件
    document.getElementById('btn-close-detail')?.addEventListener('click', () => this.hide());
    document.getElementById('btn-close-detail-confirm')?.addEventListener('click', () => this.hide());
    document.querySelector('#detail-modal .modal-backdrop')?.addEventListener('click', () => this.hide());

    // 复制十六进制
    document.getElementById('btn-copy-hex')?.addEventListener('click', () => {
      if (currentRecord?.data_payload_hex) {
        callbacks.onCopyHex?.(currentRecord.data_payload_hex);
      }
    });
  },

  /**
   * 显示详情弹窗
   * @param {Object} record
   */
  show(record) {
    currentRecord = record;
    const content = document.getElementById('detail-content');

    if (!content) return;

    const deviceId = formatDeviceId(record.device_id);
    const messageType = record.message_type_name || `类型 0x${record.message_type?.toString(16).toUpperCase() || '-'}`;
    const eventId = record.event_id_name || `事件 0x${record.event_id?.toString(16).toUpperCase() || '-'}`;
    const crcStatus = record.crc_valid
      ? '<span style="color: var(--color-success);"><i data-lucide="check-circle" style="width:14px;height:14px;"></i> 通过</span>'
      : '<span style="color: var(--color-error);"><i data-lucide="x-circle" style="width:14px;height:14px;"></i> 失败</span>';

    // 转换数据载荷为字节数组
    let payloadBytes = [];
    if (record.data_payload_hex) {
      const hex = record.data_payload_hex.replace(/\s/g, '');
      for (let i = 0; i < hex.length; i += 2) {
        payloadBytes.push(parseInt(hex.substr(i, 2), 16));
      }
    }

    content.innerHTML = `
      <div class="detail-grid">
        <div class="detail-item">
          <span class="detail-label">记录ID</span>
          <span class="detail-value">${record.id}</span>
        </div>
        <div class="detail-item">
          <span class="detail-label">帧序号</span>
          <span class="detail-value">${record.frame_index}</span>
        </div>
        <div class="detail-item">
          <span class="detail-label">时间戳</span>
          <span class="detail-value">${formatTimestamp(record.timestamp)}</span>
        </div>
        <div class="detail-item">
          <span class="detail-label">原始时间戳</span>
          <span class="detail-value">${record.timestamp_raw || '-'}</span>
        </div>
        <div class="detail-item">
          <span class="detail-label">设备ID</span>
          <span class="detail-value">${deviceId}</span>
        </div>
        <div class="detail-item">
          <span class="detail-label">帧长度</span>
          <span class="detail-value">${record.frame_length} 字节</span>
        </div>
        <div class="detail-item">
          <span class="detail-label">消息类型</span>
          <span class="detail-value">${this.escapeHtml(messageType)}</span>
        </div>
        <div class="detail-item">
          <span class="detail-label">事件标识</span>
          <span class="detail-value">${this.escapeHtml(eventId)}</span>
        </div>
        <div class="detail-item">
          <span class="detail-label">CRC类型</span>
          <span class="detail-value">${record.crc_type || '无'}</span>
        </div>
        <div class="detail-item">
          <span class="detail-label">CRC校验</span>
          <span class="detail-value">${crcStatus}</span>
        </div>
        ${record.crc_valid === 0 ? `
        <div class="detail-item">
          <span class="detail-label">CRC期望值</span>
          <span class="detail-value" style="color: var(--color-error);">0x${(record.crc_expected || 0).toString(16).toUpperCase().padStart(4, '0')}</span>
        </div>
        <div class="detail-item">
          <span class="detail-label">CRC实际值</span>
          <span class="detail-value" style="color: var(--color-error);">0x${(record.crc_actual || 0).toString(16).toUpperCase().padStart(4, '0')}</span>
        </div>
        ` : ''}
      </div>

      <div class="detail-item full-width">
        <span class="detail-label">数据载荷（十六进制）</span>
        <div class="detail-hex-viewer">
          ${generateHexViewer(payloadBytes)}
        </div>
      </div>

      ${record.parse_error ? `
      <div class="detail-item full-width">
        <span class="detail-label">解析错误</span>
        <span class="detail-value" style="color: var(--color-error);">${this.escapeHtml(record.parse_error)}</span>
      </div>
      ` : ''}
    `;

    document.getElementById('detail-modal')?.classList.add('active');
    initLucideIcons();
  },

  /**
   * 隐藏详情弹窗
   */
  hide() {
    document.getElementById('detail-modal')?.classList.remove('active');
    currentRecord = null;
  },

  /**
   * 获取当前记录
   */
  getRecord() {
    return currentRecord;
  },

  /**
   * HTML 转义
   */
  escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  },
};

export default DetailModal;
