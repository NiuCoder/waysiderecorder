/**
 * IPC 处理器 - 解析器和导出操作
 */

const configLoader = require('../../../core/parser/config-loader');
const fs = require('fs');
const dbHandler = require('./db-handler');

/**
 * 获取所有协议配置列表
 */
function getConfigs() {
  return configLoader.getConfigs();
}

/**
 * 获取单个协议的详细信息
 */
function getConfigDetail(configName) {
  if (!configName) {
    // 如果没有指定配置名，返回当前配置
    return configLoader.getCurrentConfigDetail();
  }
  return configLoader.getConfig(configName);
}

/**
 * 获取当前协议配置
 */
function getCurrentConfig() {
  return configLoader.getCurrentConfig();
}

/**
 * 设置当前协议配置
 */
function setCurrentConfig(configName) {
  const db = dbHandler.getDatabase?.();
  return configLoader.setCurrentConfig(configName, db);
}

/**
 * 验证协议配置
 */
function validateConfig(configName) {
  return configLoader.validateConfig(configName);
}

/**
 * 重新加载协议配置
 */
function reloadConfigs() {
  configLoader.reloadConfigs();
  return configLoader.getConfigs();
}

/**
 * 导出为 CSV
 */
async function exportCsv(params) {
  const { filePath, filters } = params;

  try {
    const db = dbHandler.getDatabase?.();
    if (!db) {
      throw new Error('数据库未初始化');
    }

    // 获取要导出的数据
    const records = db.exportToCsv(filters);

    if (records.length === 0) {
      return { success: false, error: '没有可导出的记录' };
    }

    // 生成 CSV 内容
    const headers = [
      '序号',
      '时间',
      '设备ID',
      '消息类型',
      '消息类型名称',
      '事件标识',
      '事件名称',
      '帧长度',
      'CRC校验',
      '数据载荷(HEX)',
      '解析状态',
    ];

    const rows = records.map(record => [
      record.id,
      record.timestamp,
      record.device_id,
      record.message_type,
      record.message_type_name || '',
      record.event_id,
      record.event_id_name || '',
      record.frame_length,
      record.crc_valid ? '通过' : '失败',
      record.data_payload_hex || '',
      record.parse_status === 0 ? '正常' : record.parse_status === 1 ? '警告' : '错误',
    ]);

    // 转义 CSV 特殊字符
    const escapeCsvField = (field) => {
      if (field === null || field === undefined) return '';
      const str = String(field);
      if (str.includes(',') || str.includes('"') || str.includes('\n')) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };

    const csvContent = [
      headers.map(escapeCsvField).join(','),
      ...rows.map(row => row.map(escapeCsvField).join(',')),
    ].join('\n');

    // 写入文件
    fs.writeFileSync(filePath, '\ufeff' + csvContent, 'utf8'); // BOM + UTF-8

    console.log(`[Export] 导出完成: ${filePath}, 共 ${records.length} 条记录`);

    return {
      success: true,
      count: records.length,
      filePath,
    };
  } catch (error) {
    console.error('[Export] 导出失败:', error);
    return {
      success: false,
      error: error.message,
    };
  }
}

module.exports = {
  getConfigs,
  getConfigDetail,
  getCurrentConfig,
  setCurrentConfig,
  validateConfig,
  reloadConfigs,
  exportCsv,
};
