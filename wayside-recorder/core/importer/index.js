/**
 * 日志文件导入器
 *
 * 功能：
 * - 协调文件读取、解析和数据入库
 * - 进度报告
 * - 错误处理
 */

const path = require('path');
const fs = require('fs');
const { parseBinaryFile } = require('../parser');
const configLoader = require('../parser/config-loader');

/**
 * 导入日志文件
 *
 * @param {Object} db - 数据库实例
 * @param {string} filePath - 文件路径
 * @param {Function} progressCallback - 进度回调
 * @returns {Object} 导入结果
 */
async function importFile(db, filePath, progressCallback) {
  const fileName = path.basename(filePath);
  const fileSize = fs.statSync(filePath).size;

  console.log(`[Importer] 开始导入文件: ${fileName} (${fileSize} 字节)`);

  try {
    // 获取当前配置
    const config = configLoader.getCurrentConfigDetail();

    if (!config) {
      throw new Error('未找到有效的协议配置，请先在配置管理中设置协议配置');
    }

    // 创建文件记录
    const fileId = db.insertFile({
      file_name: fileName,
      file_path: filePath,
      file_size: fileSize,
      device_id: null,
      parse_status: 1, // 解析中
      config_version: config.protocol?.version || '1.0.0',
    });

    // 解析文件
    const parseResult = parseBinaryFile(filePath, config, (progress) => {
      if (progressCallback) {
        progressCallback({
          fileName,
          fileSize,
          ...progress,
        });
      }

      // 更新数据库进度
      db.updateFileStatus(fileId, {
        parse_status: 1,
        parse_progress: progress.progress || 0,
      });
    });

    // 批量插入记录
    if (parseResult.records.length > 0) {
      const recordsToInsert = parseResult.records.map(record => ({
        file_id: fileId,
        frame_index: record.frame_index,
        timestamp: record.timestamp,
        timestamp_raw: record.timestamp_raw || null,
        device_id: record.device_id || record.deviceId || '',
        device_id_raw: record.deviceId_raw || null,
        message_type: record.messageType || record.message_type || 0,
        message_type_name: record.messageType_name || null,
        event_id: record.eventId || record.event_id || 0,
        event_id_name: record.eventId_name || null,
        // 支持驼峰和下划线两种格式的字段名
        data_payload: record.dataPayload || record.data_payload || null,
        data_payload_hex: record.dataPayload_hex || record.data_payload_hex || null,
        frame_length: record.frame_length,
        crc_type: config.protocol?.crc?.type || null,
        crc_expected: record.crc_expected || null,
        crc_actual: record.crc_actual || null,
        crc_valid: record.crc_valid !== undefined ? record.crc_valid : 1,
        parse_status: record.parse_status || 0,
        parse_error: record.parse_error || null,
      }));

      db.insertRecords(recordsToInsert);
    }

    // 更新文件状态
    db.updateFileStatus(fileId, {
      parse_status: 2, // 已完成
      parse_progress: 100,
      record_count: parseResult.stats.totalFrames,
      error_count: parseResult.stats.errorCount,
    });

    console.log(`[Importer] 导入完成: ${fileName}, 记录数: ${parseResult.stats.totalFrames}`);

    return {
      success: true,
      fileId,
      fileName,
      recordCount: parseResult.stats.totalFrames,
      errorCount: parseResult.stats.errorCount,
      crcFailedCount: parseResult.stats.crcFailedCount,
      stats: parseResult.stats,
    };
  } catch (error) {
    console.error(`[Importer] 导入失败: ${fileName}`, error);

    return {
      success: false,
      fileName,
      error: error.message,
    };
  }
}

/**
 * 批量导入文件
 *
 * @param {Object} db - 数据库实例
 * @param {string[]} filePaths - 文件路径数组
 * @param {Function} progressCallback - 进度回调
 * @returns {Object} 导入结果汇总
 */
async function batchImportFiles(db, filePaths, progressCallback) {
  const results = {
    total: filePaths.length,
    success: 0,
    failed: 0,
    totalRecords: 0,
    errors: [],
  };

  for (let i = 0; i < filePaths.length; i++) {
    const filePath = filePaths[i];
    const fileIndex = i + 1;

    if (progressCallback) {
      progressCallback({
        type: 'file_start',
        current: fileIndex,
        total: filePaths.length,
        filePath,
      });
    }

    const result = await importFile(db, filePath, (fileProgress) => {
      if (progressCallback) {
        progressCallback({
          type: 'file_progress',
          current: fileIndex,
          total: filePaths.length,
          ...fileProgress,
        });
      }
    });

    if (result.success) {
      results.success++;
      results.totalRecords += result.recordCount;
    } else {
      results.failed++;
      results.errors.push({
        file: result.fileName,
        error: result.error,
      });
    }
  }

  return results;
}

module.exports = {
  importFile,
  batchImportFiles,
};
