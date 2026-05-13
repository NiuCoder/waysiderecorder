/**
 * 文件列表组件
 */

import { initLucideIcons } from '../utils/helpers.js';

let callbacks = {};
let files = [];
let selectedFileId = null;

const FilesPanel = {
  /**
   * 初始化文件列表
   * @param {Object} options
   */
  init(options) {
    callbacks = options;
  },

  /**
   * 渲染文件列表
   * @param {Array} filesList
   */
  render(filesList) {
    files = filesList || [];
    const container = document.getElementById('files-list');
    const countEl = document.getElementById('file-count');

    if (countEl) {
      countEl.textContent = `${files.length} 个文件`;
    }

    if (!container) return;

    if (files.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <i data-lucide="inbox"></i>
          <p>暂无导入的日志文件</p>
          <p class="hint">点击上方「导入文件」按钮开始</p>
        </div>
      `;
      initLucideIcons();
      return;
    }

    // 移除内联 onclick，改用事件委托
    container.innerHTML = files.map(file => {
      const isSelected = file.id === selectedFileId;
      return `
        <div class="file-tag ${isSelected ? 'selected' : ''}" data-id="${file.id}">
          <i data-lucide="file-text" style="width:14px;height:14px;"></i>
          <span>${this.escapeHtml(file.file_name)}</span>
          <span style="font-size: 0.75rem; opacity: 0.7; margin-left: 4px;">
            (${file.record_count || 0}条)
          </span>
          <span class="delete-icon" data-delete-id="${file.id}" title="删除">
            <i data-lucide="x" style="width:12px;height:12px;"></i>
          </span>
        </div>
      `;
    }).join('');

    // 事件委托：绑定删除按钮点击事件
    container.onclick = (e) => {
      const deleteBtn = e.target.closest('.delete-icon');
      if (deleteBtn) {
        const fileId = parseInt(deleteBtn.dataset.deleteId, 10);
        this.deleteFile(fileId, e);
      }
    };

    // 绑定文件标签点击事件（选中文件）
    container.querySelectorAll('.file-tag').forEach(tag => {
      tag.addEventListener('click', (e) => {
        // 忽略删除按钮的点击
        if (e.target.closest('.delete-icon')) return;

        const fileId = parseInt(tag.dataset.id, 10);
        this.selectFile(fileId);
      });
    });

    initLucideIcons();
  },

  /**
   * 选中文件
   * @param {number} fileId
   */
  selectFile(fileId) {
    selectedFileId = fileId;

    // 更新选中状态
    document.querySelectorAll('.file-tag').forEach(tag => {
      const isSelected = parseInt(tag.dataset.id, 10) === fileId;
      tag.classList.toggle('selected', isSelected);
    });

    callbacks.onFileSelect?.(fileId);
  },

  /**
   * 删除文件
   * @param {number} fileId
   * @param {Event} event
   */
  deleteFile(fileId, event) {
    event.stopPropagation();

    const file = files.find(f => f.id === fileId);
    if (!file) return;

    if (confirm(`确定要删除文件「${file.file_name}」吗？\n这将删除该文件的所有日志记录。`)) {
      callbacks.onFileDelete?.(fileId);
    }
  },

  /**
   * 获取选中的文件ID
   */
  getSelectedFileId() {
    return selectedFileId;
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
window.FilesPanel = FilesPanel;

export default FilesPanel;
