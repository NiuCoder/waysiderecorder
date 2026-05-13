/**
 * 配置管理弹窗组件
 */

import { initLucideIcons } from '../utils/helpers.js';

let configs = [];
let currentConfigName = '';
let selectedConfig = null;

const ConfigModal = {
  /**
   * 初始化配置管理弹窗
   * @param {Object} options
   */
  init() {
    // 绑定事件
    document.getElementById('btn-close-config')?.addEventListener('click', () => this.hide());
    document.getElementById('btn-close-config-confirm')?.addEventListener('click', () => this.hide());
    document.querySelector('#config-modal .modal-backdrop')?.addEventListener('click', () => this.hide());

    document.getElementById('btn-reload-configs')?.addEventListener('click', async () => {
      await this.reloadConfigs();
    });

    // 绑定详情和编辑按钮事件
    document.getElementById('btn-view-detail')?.addEventListener('click', () => this.showDetail());
    document.getElementById('btn-back-to-list')?.addEventListener('click', () => this.showList());
  },

  /**
   * 显示配置管理弹窗
   * @param {Array} configsList
   * @param {string} activeConfig
   */
  show(configsList, activeConfig) {
    configs = configsList || [];
    currentConfigName = activeConfig || '';
    selectedConfig = null;

    this.showList();
    document.getElementById('config-modal')?.classList.add('active');
    initLucideIcons();
  },

  /**
   * 显示配置列表
   */
  showList() {
    const listContainer = document.getElementById('config-list');
    const detailContainer = document.getElementById('config-detail');

    if (listContainer) listContainer.style.display = 'block';
    if (detailContainer) detailContainer.style.display = 'none';

    this.renderList();
  },

  /**
   * 显示配置详情
   */
  async showDetail() {
    if (!selectedConfig) return;

    const listContainer = document.getElementById('config-list');
    const detailContainer = document.getElementById('config-detail');

    if (listContainer) listContainer.style.display = 'none';
    if (detailContainer) detailContainer.style.display = 'block';

    // 获取完整配置详情
    try {
      const detail = await window.api.getConfigDetail(selectedConfig.name);
      this.renderDetail(detail);
    } catch (error) {
      console.error('[ConfigModal] 获取配置详情失败:', error);
      alert('获取配置详情失败：' + error.message);
    }
  },

  /**
   * 渲染配置列表
   */
  renderList() {
    const container = document.getElementById('config-list');
    if (!container) return;

    if (configs.length === 0) {
      container.innerHTML = `
        <div class="empty-state" style="min-height: 100px;">
          <i data-lucide="settings"></i>
          <p>暂无协议配置</p>
          <p class="hint">请在 config/protocols/ 目录下添加配置文件</p>
        </div>
      `;
      initLucideIcons();
      return;
    }

    container.innerHTML = configs.map(config => {
      const isActive = config.name === currentConfigName;
      return `
        <div class="config-item ${isActive ? 'active' : ''}" data-config="${this.escapeHtml(config.name)}">
          <div class="config-info">
            <span class="config-name">${this.escapeHtml(config.name)}</span>
            <span class="config-version">v${config.version || '1.0.0'} - ${this.escapeHtml(config.description || '无描述')}</span>
          </div>
          <div class="config-actions">
            <button class="btn btn-small btn-ghost" onclick="ConfigModal.selectAndShowDetail('${this.escapeHtml(config.name)}')" title="查看详情">
              <i data-lucide="eye" style="width:14px;height:14px;"></i>
            </button>
            ${isActive
              ? '<span style="color: var(--color-success);"><i data-lucide="check-circle" style="width:16px;height:16px;"></i> 当前</span>'
              : `<button class="btn btn-small btn-secondary" onclick="ConfigModal.activateConfig('${this.escapeHtml(config.name)}')">启用</button>`
            }
          </div>
        </div>
      `;
    }).join('');

    initLucideIcons();
  },

  /**
   * 渲染配置详情
   * @param {Object} config
   */
  renderDetail(config) {
    const container = document.getElementById('config-detail-content');
    if (!container || !config) return;

    const protocol = config.protocol || {};
    const fields = protocol.fields || [];
    const crc = protocol.crc || {};
    const enums = protocol.enums || {};

    // 生成枚举表格HTML
    let enumsHtml = '';
    for (const [enumName, enumValues] of Object.entries(enums)) {
      enumsHtml += `
        <div class="enum-section">
          <h4>枚举表: ${enumName}</h4>
          <table class="enum-table">
            <thead>
              <tr><th>值</th><th>名称(中文)</th><th>严重级别</th></tr>
            </thead>
            <tbody>
              ${enumValues.map(item => `
                <tr>
                  <td><code>0x${item.value?.toString(16).toUpperCase() || 'N/A'}</code></td>
                  <td>${item.name_zh || item.name_en || '-'}</td>
                  <td>${item.severity || '-'}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `;
    }

    container.innerHTML = `
      <div class="config-detail-header">
        <h3>${this.escapeHtml(protocol.name || '未知协议')}</h3>
        <p class="config-meta">版本: ${protocol.version || '1.0.0'} | ${this.escapeHtml(protocol.description || '无描述')}</p>
      </div>

      <div class="config-detail-section">
        <h4><i data-lucide="file-binary"></i> 帧结构</h4>
        <div class="frame-info">
          <span>同步字: <code>${this.formatSyncBytes(protocol.frame?.syncBytes)}</code></span>
          <span>最大帧长: <code>${protocol.frame?.maxFrameLength || 'N/A'}</code> 字节</span>
        </div>
      </div>

      <div class="config-detail-section">
        <h4><i data-lucide="list"></i> 字段定义</h4>
        <table class="fields-table">
          <thead>
            <tr>
              <th>字段名</th>
              <th>偏移</th>
              <th>长度</th>
              <th>类型</th>
              <th>说明</th>
            </tr>
          </thead>
          <tbody>
            ${fields.map(field => `
              <tr>
                <td><code>${field.name}</code></td>
                <td><code>${field.offset}</code></td>
                <td><code>${field.length}</code></td>
                <td><span class="field-type">${field.type}</span></td>
                <td>${this.escapeHtml(field.description || '-')}</td>
              </tr>
            `).join('')}
            <tr class="crc-row">
              <td><code>CRC</code></td>
              <td>末尾</td>
              <td><code>${crc.length || 2}</code></td>
              <td><span class="field-type">${crc.algorithm || 'CRC16_MODBUS'}</span></td>
              <td>CRC${crc.length || 16} 校验</td>
            </tr>
          </tbody>
        </table>
      </div>

      ${enumsHtml ? `
        <div class="config-detail-section">
          <h4><i data-lucide="bookmark"></i> 枚举值</h4>
          ${enumsHtml}
        </div>
      ` : ''}
    `;

    initLucideIcons();
  },

  /**
   * 选择配置并显示详情
   * @param {string} configName
   */
  async selectAndShowDetail(configName) {
    selectedConfig = configs.find(c => c.name === configName);
    if (selectedConfig) {
      await this.showDetail();
    }
  },

  /**
   * 激活配置
   * @param {string} configName
   */
  async activateConfig(configName) {
    try {
      await window.api.setCurrentConfig(configName);
      currentConfigName = configName;
      this.renderList();
      console.log('[ConfigModal] 配置已切换:', configName);
    } catch (error) {
      console.error('[ConfigModal] 激活配置失败:', error);
      alert('激活配置失败：' + error.message);
    }
  },

  /**
   * 重新加载配置
   */
  async reloadConfigs() {
    try {
      const configsList = window.api.reloadParserConfigs
        ? await window.api.reloadParserConfigs()
        : await window.api.getParserConfigs();
      const activeConfig = await window.api.getCurrentConfig();
      configs = configsList;
      currentConfigName = activeConfig;
      this.renderList();
    } catch (error) {
      console.error('[ConfigModal] 重新加载配置失败:', error);
      alert('重新加载配置失败：' + error.message);
    }
  },

  /**
   * 隐藏配置管理弹窗
   */
  hide() {
    document.getElementById('config-modal')?.classList.remove('active');
    this.showList();
  },

  /**
   * 格式化同步字节
   */
  formatSyncBytes(bytes) {
    if (!bytes || !Array.isArray(bytes)) return '-';
    return '0x' + bytes.map(b => b.toString(16).toUpperCase().padStart(2, '0')).join('');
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

// 暴露给全局
window.ConfigModal = ConfigModal;

export default ConfigModal;
