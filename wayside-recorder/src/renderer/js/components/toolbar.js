/**
 * 工具栏组件
 */

let callbacks = {};

const Toolbar = {
  /**
   * 初始化工具栏
   * @param {Object} options - 配置选项
   */
  init(options) {
    callbacks = options;

    // 绑定按钮事件
    document.getElementById('btn-import')?.addEventListener('click', callbacks.onImport);
    document.getElementById('btn-batch-import')?.addEventListener('click', callbacks.onBatchImport);
    document.getElementById('btn-export')?.addEventListener('click', callbacks.onExport);
    document.getElementById('btn-config')?.addEventListener('click', callbacks.onConfig);
  },

  /**
   * 设置按钮加载状态
   * @param {string} buttonId
   * @param {boolean} loading
   */
  setLoading(buttonId, loading) {
    const button = document.getElementById(buttonId);
    if (!button) return;

    if (loading) {
      button.disabled = true;
      button.dataset.originalText = button.innerHTML;
      button.innerHTML = '<span class="loading-spinner"></span> 处理中...';
    } else {
      button.disabled = false;
      button.innerHTML = button.dataset.originalText || button.innerHTML;
    }
  },

  /**
   * 启用/禁用导入按钮
   * @param {boolean} enabled
   */
  setImportEnabled(enabled) {
    const buttons = ['btn-import', 'btn-batch-import'];
    buttons.forEach(id => {
      const button = document.getElementById(id);
      if (button) button.disabled = !enabled;
    });
  },
};

export default Toolbar;
