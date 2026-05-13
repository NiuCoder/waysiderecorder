/**
 * IPC 处理器 - 数据库操作
 */

let db = null;

/**
 * 设置数据库实例
 */
function setDatabase(database) {
  db = database;
}

/**
 * 获取所有文件列表
 */
function getFiles() {
  if (!db) throw new Error('数据库未初始化');
  return db.getFiles();
}

/**
 * 根据ID获取文件
 */
function getFileById(id) {
  if (!db) throw new Error('数据库未初始化');
  return db.getFileById(id);
}

/**
 * 删除文件
 */
function deleteFile(id) {
  if (!db) throw new Error('数据库未初始化');
  return db.deleteFile(id);
}

/**
 * 获取日志记录
 */
function getRecords(params) {
  if (!db) throw new Error('数据库未初始化');
  return db.getRecords(params);
}

/**
 * 获取单条记录详情
 */
function getRecordById(id) {
  if (!db) throw new Error('数据库未初始化');
  return db.getRecordById(id);
}

/**
 * 获取消息类型字典
 */
function getMessageTypes() {
  if (!db) throw new Error('数据库未初始化');
  return db.getMessageTypes();
}

/**
 * 获取事件标识字典
 */
function getEventIds() {
  if (!db) throw new Error('数据库未初始化');
  return db.getEventIds();
}

/**
 * 获取配置
 */
function getConfig(key) {
  if (!db) throw new Error('数据库未初始化');
  return db.getConfig(key);
}

/**
 * 设置配置
 */
function setConfig(key, value) {
  if (!db) throw new Error('数据库未初始化');
  return db.setConfig(key, value);
}

/**
 * 获取数据库实例
 */
function getDatabase() {
  return db;
}

/**
 * 获取统计数据
 */
function getStats() {
  if (!db) throw new Error('数据库未初始化');
  return db.getStats();
}

/**
 * 获取时间范围（最早和最晚的时间戳）
 * @param {number|null} fileId - 可选的 fileId
 */
function getTimeRange(fileId) {
  if (!db) throw new Error('数据库未初始化');
  return db.getTimeRange(fileId);
}

module.exports = {
  setDatabase,
  getDatabase,
  getFiles,
  getFileById,
  deleteFile,
  getRecords,
  getRecordById,
  getMessageTypes,
  getEventIds,
  getConfig,
  setConfig,
  getStats,
  getTimeRange,
};
