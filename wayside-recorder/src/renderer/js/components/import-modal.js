/**
 * 导入进度弹窗组件
 */

import { formatFileSize, initLucideIcons } from '../utils/helpers.js';

let callbacks = {};
let currentProgress = {
  fileName: '',
  fileSize: 0,
  progress: 0,
  parsed: 0,
  inserted: 0,
  crcFailed: 0,
};

const ImportModal = {
  /**
   * 初始化导入进度弹窗
   * @param {Object} options
   */
  init(options) {
    callbacks = options;

    // 取消按钮
    document.getElementById('btn-cancel-import')?.addEventListener('click', () => {
      callbacks.onCancel?.();
    });
  },

  /**
   * 显示导入进度弹窗
   * @param {string} filePath
   */
  show(filePath) {
    const fileName = filePath.split(/[\\/]/).pop();
    currentProgress = {
      fileName,
      fileSize: 0,
      progress: 0,
      parsed: 0,
      inserted: 0,
      crcFailed: 0,
    };

    document.getElementById('import-file-name').textContent = fileName;
    document.getElementById('import-file-size').textContent = '计算中...';
    document.getElementById('progress-fill').style.width = '0%';
    document.getElementById('progress-text').textContent = '0%';
    document.getElementById('stat-parsed').textContent = '0 帧';
    document.getElementById('stat-inserted').textContent = '0 条';
    document.getElementById('stat-crc-failed').textContent = '0 条';

    document.getElementById('import-modal')?.classList.add('active');
    initLucideIcons();
  },

  /**
   * 更新进度
   * @param {Object} progress
   */
  updateProgress(progress) {
    currentProgress = { ...currentProgress, ...progress };

    const progressFill = document.getElementById('progress-fill');
    const progressText = document.getElementById('progress-text');
    const progressValue = currentProgress.progress || 0;
    const parsed = currentProgress.parsed || 0;
    const inserted = currentProgress.inserted || 0;
    const crcFailed = currentProgress.crcFailed || currentProgress.crcFailedCount || 0;

    if (progress.filePath) {
      const fileName = progress.filePath.split(/[\\/]/).pop();
      document.getElementById('import-file-name').textContent = fileName;
    }

    if (progressFill) progressFill.style.width = `${progressValue}%`;
    if (progressText) progressText.textContent = `${progressValue}%`;

    if (currentProgress.fileSize) {
      document.getElementById('import-file-size').textContent = formatFileSize(currentProgress.fileSize);
    }

    document.getElementById('stat-parsed').textContent = `${parsed} 帧`;
    document.getElementById('stat-inserted').textContent = `${inserted} 条`;
    document.getElementById('stat-crc-failed').textContent = `${crcFailed} 条`;
  },

  /**
   * 隐藏导入进度弹窗
   */
  hide() {
    document.getElementById('import-modal')?.classList.remove('active');
    currentProgress = {};
  },

  /**
   * 获取当前进度
   */
  getProgress() {
    return currentProgress;
  },
};

export default ImportModal;
