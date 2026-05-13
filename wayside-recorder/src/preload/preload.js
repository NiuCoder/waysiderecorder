/**
 * 预加载脚本 - 主进程和渲染进程之间的安全桥梁
 *
 * 功能：
 * - 暴露受限的 API 给渲染进程
 * - 通过 contextBridge 隔离 Node.js 和 Electron API
 * - 防止直接访问主进程功能（安全考虑）
 */

const { contextBridge, ipcRenderer } = require('electron');

// 暴露给渲染进程的 API
contextBridge.exposeInMainWorld('api', {
  // ========== 文件对话框 ==========
  /**
   * 打开单个文件选择对话框
   * @returns {Promise<{canceled: boolean, filePath: string}>}
   */
  openFileDialog: () => ipcRenderer.invoke('dialog:open-file'),

  /**
   * 打开多个文件选择对话框
   * @returns {Promise<{canceled: boolean, filePaths: string[]}>}
   */
  openFilesDialog: () => ipcRenderer.invoke('dialog:open-files'),

  /**
   * 打开保存文件对话框
   * @param {string} defaultName - 默认文件名
   * @returns {Promise<{canceled: boolean, filePath: string}>}
   */
  saveFileDialog: (defaultName) => ipcRenderer.invoke('dialog:save-file', defaultName),

  // ========== 数据库操作 ==========
  /**
   * 获取所有日志文件列表
   * @returns {Promise<Array>}
   */
  getFiles: () => ipcRenderer.invoke('db:get-files'),

  /**
   * 根据ID获取日志文件
   * @param {number} id
   * @returns {Promise<Object>}
   */
  getFileById: (id) => ipcRenderer.invoke('db:get-file-by-id', id),

  /**
   * 删除日志文件及其记录
   * @param {number} id
   * @returns {Promise<boolean>}
   */
  deleteFile: (id) => ipcRenderer.invoke('db:delete-file', id),

  /**
   * 获取日志记录列表（分页+筛选）
   * @param {Object} params - 查询参数
   * @returns {Promise<{records: Array, total: number, page: number, pageSize: number}>}
   */
  getRecords: (params) => ipcRenderer.invoke('db:get-records', params),

  /**
   * 根据ID获取单条记录详情
   * @param {number} id
   * @returns {Promise<Object>}
   */
  getRecordById: (id) => ipcRenderer.invoke('db:get-record-by-id', id),

  /**
   * 获取消息类型字典
   * @returns {Promise<Array>}
   */
  getMessageTypes: () => ipcRenderer.invoke('db:get-dict-message-types'),

  /**
   * 获取事件标识字典
   * @returns {Promise<Array>}
   */
  getEventIds: () => ipcRenderer.invoke('db:get-dict-event-ids'),

  /**
   * 获取应用配置
   * @param {string} key
   * @returns {Promise<string>}
   */
  getConfig: (key) => ipcRenderer.invoke('db:get-config', key),

  /**
   * 设置应用配置
   * @param {string} key
   * @param {string} value
   * @returns {Promise<boolean>}
   */
  setConfig: (key, value) => ipcRenderer.invoke('db:set-config', key, value),

  /**
   * 获取统计数据
   * @returns {Promise<Object>}
   */
  getStats: () => ipcRenderer.invoke('db:get-stats'),

  /**
   * 获取时间范围（最早和最晚的时间戳）
   * @param {number|null} fileId - 可选的 fileId
   * @returns {Promise<{minTime: string, maxTime: string}|null>}
   */
  getTimeRange: (fileId) => ipcRenderer.invoke('db:get-time-range', fileId),

  // ========== 解析器操作 ==========
  /**
   * 获取所有协议配置列表
   * @returns {Promise<Array>}
   */
  getParserConfigs: () => ipcRenderer.invoke('parser:get-configs'),

  /**
   * 获取单个协议的详细信息
   * @param {string} configName - 配置名称
   * @returns {Promise<Object>}
   */
  getConfigDetail: (configName) => ipcRenderer.invoke('parser:get-config-detail', configName),

  /**
   * 获取当前使用的协议配置
   * @returns {Promise<Object>}
   */
  getCurrentConfig: () => ipcRenderer.invoke('parser:get-current-config'),

  /**
   * 设置当前协议配置
   * @param {string} configName
   * @returns {Promise<boolean>}
   */
  setCurrentConfig: (configName) => ipcRenderer.invoke('parser:set-current-config', configName),

  /**
   * 验证协议配置
   * @param {string} configName
   * @returns {Promise<{valid: boolean, errors: Array}>}
   */
  validateConfig: (configName) => ipcRenderer.invoke('parser:validate-config', configName),

  /**
   * 重新加载协议配置列表
   * @returns {Promise<Array>}
   */
  reloadParserConfigs: () => ipcRenderer.invoke('parser:reload-configs'),

  // ========== 导入操作 ==========
  /**
   * 导入日志文件
   * @param {string} filePath
   * @returns {Promise<Object>}
   */
  importFile: (filePath) => ipcRenderer.invoke('importer:import-file', filePath),

  /**
   * 批量导入日志文件
   * @param {string[]} filePaths
   * @returns {Promise<Object>}
   */
  importFiles: (filePaths) => ipcRenderer.invoke('importer:import-files', filePaths),

  /**
   * 导出CSV
   * @param {Object} params - 筛选条件和文件名
   * @returns {Promise<boolean>}
   */
  exportCsv: (params) => ipcRenderer.invoke('exporter:export-csv', params),

  // ========== 事件监听 ==========
  /**
   * 监听导入进度
   * @param {Function} callback - 回调函数
   */
  onImportProgress: (callback) => {
    ipcRenderer.on('import:progress', (_event, progress) => callback(progress));
  },

  /**
   * 监听菜单事件
   * @param {string} channel - 事件通道
   * @param {Function} callback - 回调函数
   */
  onMenuEvent: (channel, callback) => {
    const validChannels = [
      'menu:import-file',
      'menu:batch-import',
      'menu:export-csv',
      'menu:config-manager',
    ];
    if (validChannels.includes(channel)) {
      ipcRenderer.on(channel, () => callback());
    }
  },

  /**
   * 监听数据库清空事件
   * @param {Function} callback
   */
  onDbCleared: (callback) => {
    ipcRenderer.on('db:cleared', () => callback());
  },

  // ========== 工具函数 ==========
  /**
   * 移除事件监听
   * @param {string} channel
   */
  removeListener: (channel) => {
    ipcRenderer.removeAllListeners(channel);
  },
});

console.log('[Preload] API 已暴露给渲染进程');
