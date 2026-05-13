/**
 * 轨旁电子单元日志分析工具 - 渲染进程入口
 *
 * 功能职责：
 * - UI 界面渲染和交互处理
 * - 状态管理（筛选条件、分页状态）
 * - 通过 window.api (IPC) 与主进程通信
 */

import { initLucideIcons } from './utils/helpers.js';
import Toolbar from './components/toolbar.js';
import FilterBar from './components/filter-bar.js';
import LogTable from './components/log-table.js';
import Pagination from './components/pagination.js';
import DetailModal from './components/detail-modal.js';
import ImportModal from './components/import-modal.js';
import ConfigModal from './components/config-modal.js';
import FilesPanel from './components/files-panel.js';

/**
 * 应用状态管理
 */
const state = {
  // 筛选条件
  filters: {
    startTime: '',
    endTime: '',
    deviceId: '',
    messageType: '',
    eventId: '',
    crcInvalid: false,
  },
  // 分页状态
  pagination: {
    page: 1,
    pageSize: 50,
    total: 0,
    totalPages: 0,
  },
  // 排序状态
  sort: {
    field: 'timestamp',
    order: 'desc',
  },
  // 当前选中的文件ID
  currentFileId: null,
  // 统计数据
  stats: {
    totalFiles: 0,
    totalRecords: 0,
  },
};

/**
 * 初始化应用
 */
async function initApp() {
  console.log('[App] 正在初始化...');

  try {
    // 初始化 Lucide 图标
    initLucideIcons();

    // 初始化组件
    await initComponents();

    // 绑定全局事件
    bindGlobalEvents();

    // 加载初始数据
    await loadInitialData();

    // 渲染界面
    render();

    // 设置状态
    updateStatus('就绪', 'ready');

    console.log('[App] 初始化完成');
  } catch (error) {
    console.error('[App] 初始化失败:', error);
    updateStatus('初始化失败', 'error');
    showError('应用初始化失败：' + error.message);
  }
}

/**
 * 初始化组件
 */
async function initComponents() {
  // 初始化工具栏
  Toolbar.init({
    onImport: handleImportFile,
    onBatchImport: handleBatchImport,
    onExport: handleExport,
    onConfig: handleOpenConfig,
  });

  // 初始化筛选栏
  FilterBar.init({
    onQuery: handleQuery,
    onReset: handleReset,
  });

  // 初始化文件列表
  FilesPanel.init({
    onFileSelect: handleFileSelect,
    onFileDelete: handleFileDelete,
  });

  // 初始化日志表格
  LogTable.init({
    onRowClick: handleRowClick,
    onSort: handleSort,
  });

  // 初始化分页
  Pagination.init({
    onPageChange: handlePageChange,
    onPageSizeChange: handlePageSizeChange,
  });

  // 初始化详情弹窗
  DetailModal.init({
    onClose: handleCloseDetail,
    onCopyHex: handleCopyHex,
  });

  // 初始化导入进度弹窗
  ImportModal.init({
    onCancel: handleCancelImport,
  });

  // 初始化配置管理弹窗
  ConfigModal.init({
    onClose: handleCloseConfig,
  });
}

/**
 * 绑定全局事件
 */
function bindGlobalEvents() {
  // 监听菜单事件
  window.api.onMenuEvent('menu:import-file', handleImportFile);
  window.api.onMenuEvent('menu:batch-import', handleBatchImport);
  window.api.onMenuEvent('menu:export-csv', handleExport);
  window.api.onMenuEvent('menu:config-manager', handleOpenConfig);

  // 监听导入进度
  window.api.onImportProgress(handleImportProgress);

  // 监听数据库清空
  window.api.onDbCleared(handleDbCleared);

  // 监听键盘快捷键
  document.addEventListener('keydown', handleKeydown);
}

/**
 * 加载初始数据
 */
async function loadInitialData() {
  updateStatus('正在加载数据...', 'busy');

  try {
    // 加载统计数据
    const stats = await window.api.getStats();
    state.stats = stats;

    // 加载文件列表
    const files = await window.api.getFiles();
    FilesPanel.render(files);

    // 加载字典数据
    const [messageTypes, eventIds] = await Promise.all([
      window.api.getMessageTypes(),
      window.api.getEventIds(),
    ]);
    FilterBar.loadDictionaries(messageTypes, eventIds);

    // 加载分页大小配置
    const pageSize = await window.api.getConfig('page_size');
    if (pageSize) {
      state.pagination.pageSize = parseInt(pageSize, 10);
      document.getElementById('page-size-select').value = pageSize;
    }

    // 加载时间范围并自动填充时间选择器
    await loadTimeRange();

    // 如果有文件，默认选中最后一个并加载记录
    if (files.length > 0) {
      state.currentFileId = files[0].id;
      await loadRecords();
    }
  } catch (error) {
    console.error('[App] 加载初始数据失败:', error);
    throw error;
  }
}

/**
 * 加载时间范围并自动填充时间选择器
 */
async function loadTimeRange() {
  try {
    const timeRange = await window.api.getTimeRange();
    if (timeRange) {
      // 将 ISO 格式时间转换为本地时间格式用于显示
      const minTimeLocal = formatIsoToLocal(timeRange.minTime);
      const maxTimeLocal = formatIsoToLocal(timeRange.maxTime);

      // 设置时间选择器的值
      FilterBar.setTimeRange(minTimeLocal, maxTimeLocal);
      console.log('[App] 时间范围已自动填充:', minTimeLocal, '至', maxTimeLocal);
    }
  } catch (error) {
    console.error('[App] 加载时间范围失败:', error);
    // 不抛出错误，因为时间范围是可选功能
  }
}

/**
 * 将 ISO 8601 格式时间转换为本地时间格式
 * @param {string} isoTime - ISO 格式时间 (如 "2026-05-12T08:16:00.000Z")
 * @returns {string} 本地时间格式 (如 "2026-05-12 16:16:00")
 */
function formatIsoToLocal(isoTime) {
  if (!isoTime) return '';
  const date = new Date(isoTime);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const seconds = String(date.getSeconds()).padStart(2, '0');
  return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
}

/**
 * 加载日志记录
 */
async function loadRecords() {
  updateStatus('正在查询...', 'busy');

  try {
    const params = {
      fileId: state.currentFileId,
      ...state.filters,
      page: state.pagination.page,
      pageSize: state.pagination.pageSize,
      sortField: state.sort.field,
      sortOrder: state.sort.order,
    };

    const result = await window.api.getRecords(params);

    state.pagination.total = result.total;
    state.pagination.totalPages = Math.ceil(result.total / state.pagination.pageSize);

    // 更新 UI
    LogTable.render(result.records);
    Pagination.render(state.pagination);

    // 更新记录数统计
    document.getElementById('record-count').textContent = `共 ${result.total} 条记录`;
    document.getElementById('status-records').textContent = `当前显示 ${result.records.length} 条`;

    updateStatus('就绪', 'ready');
  } catch (error) {
    console.error('[App] 加载记录失败:', error);
    updateStatus('查询失败', 'error');
    showError('查询失败：' + error.message);
  }
}

/**
 * 渲染界面
 */
function render() {
  // 渲染完成，Lucide 图标已在 initLucideIcons 中渲染
}

/**
 * ========== 事件处理函数 ==========
 */

/**
 * 处理导入文件
 */
async function handleImportFile() {
  try {
    const result = await window.api.openFileDialog();
    if (result.canceled || !result.filePath) return;

    updateStatus('正在导入...', 'busy');
    ImportModal.show(result.filePath);

    const importResult = await window.api.importFile(result.filePath);

    ImportModal.hide();

    if (importResult.success) {
      showSuccess(`导入成功！共解析 ${importResult.recordCount} 条记录`);
      await loadInitialData();
      if (importResult.fileId) {
        state.currentFileId = importResult.fileId;
        await loadRecords();
      }
    } else {
      showError('导入失败：' + importResult.error);
      updateStatus('导入失败', 'error');
    }
  } catch (error) {
    ImportModal.hide();
    console.error('[App] 导入文件失败:', error);
    showError('导入失败：' + error.message);
    updateStatus('导入失败', 'error');
  }
}

/**
 * 处理批量导入
 */
async function handleBatchImport() {
  try {
    const result = await window.api.openFilesDialog();
    if (result.canceled || result.filePaths.length === 0) return;

    updateStatus('正在批量导入...', 'busy');

    let successCount = 0;
    let totalRecords = 0;

    for (const filePath of result.filePaths) {
      ImportModal.show(filePath);
      const importResult = await window.api.importFile(filePath);
      if (importResult.success) {
        successCount++;
        totalRecords += importResult.recordCount;
      }
    }

    ImportModal.hide();
    showSuccess(`批量导入完成！成功 ${successCount}/${result.filePaths.length} 个文件，共 ${totalRecords} 条记录`);
    await loadInitialData();
    if (state.currentFileId) {
      await loadRecords();
    }
  } catch (error) {
    ImportModal.hide();
    console.error('[App] 批量导入失败:', error);
    showError('批量导入失败：' + error.message);
    updateStatus('批量导入失败', 'error');
  }
}

/**
 * 处理导出
 */
async function handleExport() {
  try {
    const result = await window.api.saveFileDialog('logs_export.csv');
    if (result.canceled || !result.filePath) return;

    updateStatus('正在导出...', 'busy');

    const exportResult = await window.api.exportCsv({
      filePath: result.filePath,
      filters: {
        fileId: state.currentFileId,
        ...state.filters,
      },
    });

    if (exportResult.success) {
      showSuccess(`导出成功！共导出 ${exportResult.count} 条记录`);
      updateStatus('就绪', 'ready');
    } else {
      showError('导出失败：' + exportResult.error);
      updateStatus('导出失败', 'error');
    }
  } catch (error) {
    console.error('[App] 导出失败:', error);
    showError('导出失败：' + error.message);
    updateStatus('导出失败', 'error');
  }
}

/**
 * 处理打开配置
 */
async function handleOpenConfig() {
  try {
    const configs = await window.api.getParserConfigs();
    const currentConfig = await window.api.getCurrentConfig();
    ConfigModal.show(configs, currentConfig);
  } catch (error) {
    console.error('[App] 加载配置失败:', error);
    showError('加载配置失败：' + error.message);
  }
}

/**
 * 处理查询
 */
async function handleQuery(filters) {
  state.filters = { ...state.filters, ...filters };
  state.pagination.page = 1;
  await loadRecords();
}

/**
 * 处理重置
 */
async function handleReset() {
  state.filters = {
    startTime: '',
    endTime: '',
    deviceId: '',
    messageType: '',
    eventId: '',
    crcInvalid: false,
  };
  state.pagination.page = 1;

  FilterBar.reset();
  await loadRecords();
}

/**
 * 处理文件选择
 */
async function handleFileSelect(fileId) {
  state.currentFileId = fileId;
  state.pagination.page = 1;
  await loadRecords();
}

/**
 * 处理文件删除
 */
async function handleFileDelete(fileId) {
  try {
    await window.api.deleteFile(fileId);
    showSuccess('文件已删除');
    await loadInitialData();
    if (state.currentFileId === fileId) {
      state.currentFileId = null;
      LogTable.render([]);
      Pagination.render({ ...state.pagination, total: 0, totalPages: 0 });
    }
  } catch (error) {
    console.error('[App] 删除文件失败:', error);
    showError('删除失败：' + error.message);
  }
}

/**
 * 处理行点击
 */
async function handleRowClick(recordId) {
  try {
    const record = await window.api.getRecordById(recordId);
    DetailModal.show(record);
  } catch (error) {
    console.error('[App] 获取记录详情失败:', error);
    showError('获取详情失败：' + error.message);
  }
}

/**
 * 处理排序
 */
async function handleSort(field) {
  if (state.sort.field === field) {
    state.sort.order = state.sort.order === 'asc' ? 'desc' : 'asc';
  } else {
    state.sort.field = field;
    state.sort.order = 'desc';
  }
  LogTable.updateSortIndicator(state.sort.field, state.sort.order);
  await loadRecords();
}

/**
 * 处理分页变化
 */
async function handlePageChange(page) {
  state.pagination.page = page;
  await loadRecords();
}

/**
 * 处理每页条数变化
 */
async function handlePageSizeChange(pageSize) {
  state.pagination.pageSize = pageSize;
  state.pagination.page = 1;
  await window.api.setConfig('page_size', pageSize.toString());
  await loadRecords();
}

/**
 * 处理关闭详情弹窗
 */
function handleCloseDetail() {
  DetailModal.hide();
}

/**
 * 处理复制十六进制
 */
async function handleCopyHex(hexString) {
  try {
    await navigator.clipboard.writeText(hexString);
    showSuccess('已复制到剪贴板');
  } catch (error) {
    console.error('[App] 复制失败:', error);
    showError('复制失败');
  }
}

/**
 * 处理取消导入
 */
function handleCancelImport() {
  // TODO: 实现取消导入逻辑
  ImportModal.hide();
  updateStatus('导入已取消', 'ready');
}

/**
 * 处理关闭配置弹窗
 */
function handleCloseConfig() {
  ConfigModal.hide();
}

/**
 * 处理导入进度
 */
function handleImportProgress(progress) {
  ImportModal.updateProgress(progress);
}

/**
 * 处理数据库清空
 */
async function handleDbCleared() {
  showSuccess('数据库已清空');
  await loadInitialData();
  LogTable.render([]);
  Pagination.render({ ...state.pagination, total: 0, totalPages: 0 });
}

/**
 * 处理键盘事件
 */
function handleKeydown(event) {
  // ESC 关闭弹窗
  if (event.key === 'Escape') {
    DetailModal.hide();
    ImportModal.hide();
    ConfigModal.hide();
  }

  // Ctrl+O 导入文件
  if (event.ctrlKey && event.key === 'o') {
    event.preventDefault();
    handleImportFile();
  }

  // Ctrl+F 查询（聚焦筛选框）
  if (event.ctrlKey && event.key === 'f') {
    event.preventDefault();
    document.getElementById('filter-device-id')?.focus();
  }
}

/**
 * ========== 辅助函数 ==========
 */

/**
 * 更新状态栏
 */
function updateStatus(text, type = 'ready') {
  const indicator = document.getElementById('status-indicator');
  const statusText = document.getElementById('status-text');

  indicator.className = 'status-indicator status-' + type;
  statusText.textContent = text;
}

/**
 * 显示成功提示
 */
function showSuccess(message) {
  // 简单的提示实现，实际项目中可使用 toast 组件
  const existingToast = document.querySelector('.toast-success');
  if (existingToast) existingToast.remove();

  const toast = document.createElement('div');
  toast.className = 'toast toast-success';
  toast.innerHTML = `<i data-lucide="check-circle"></i><span>${message}</span>`;
  toast.style.cssText = `
    position: fixed;
    top: 80px;
    right: 20px;
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 12px 20px;
    background: var(--color-success);
    color: white;
    border-radius: var(--border-radius);
    box-shadow: var(--shadow-lg);
    z-index: 1000;
    animation: slideIn 0.3s ease;
  `;

  document.body.appendChild(toast);
  initLucideIcons();

  setTimeout(() => {
    toast.style.animation = 'slideOut 0.3s ease';
    setTimeout(() => toast.remove(), 300);
  }, 3000);
}

/**
 * 显示错误提示
 */
function showError(message) {
  const existingToast = document.querySelector('.toast-error');
  if (existingToast) existingToast.remove();

  const toast = document.createElement('div');
  toast.className = 'toast toast-error';
  toast.innerHTML = `<i data-lucide="alert-circle"></i><span>${message}</span>`;
  toast.style.cssText = `
    position: fixed;
    top: 80px;
    right: 20px;
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 12px 20px;
    background: var(--color-error);
    color: white;
    border-radius: var(--border-radius);
    box-shadow: var(--shadow-lg);
    z-index: 1000;
    animation: slideIn 0.3s ease;
    max-width: 400px;
  `;

  document.body.appendChild(toast);
  initLucideIcons();

  setTimeout(() => {
    toast.style.animation = 'slideOut 0.3s ease';
    setTimeout(() => toast.remove(), 300);
  }, 5000);
}

// 添加动画样式
const style = document.createElement('style');
style.textContent = `
  @keyframes slideIn {
    from { transform: translateX(100%); opacity: 0; }
    to { transform: translateX(0); opacity: 1; }
  }
  @keyframes slideOut {
    from { transform: translateX(0); opacity: 1; }
    to { transform: translateX(100%); opacity: 0; }
  }
`;
document.head.appendChild(style);

// 启动应用
document.addEventListener('DOMContentLoaded', initApp);
