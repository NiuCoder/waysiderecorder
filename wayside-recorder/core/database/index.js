/**
 * SQLite 数据库封装
 *
 * 功能：
 * - 数据库连接管理
 * - 表结构初始化
 * - CRUD 操作封装
 */

const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

class DatabaseManager {
  /**
   * 构造函数
   * @param {string} dbPath - 数据库文件路径
   */
  constructor(dbPath) {
    this.dbPath = dbPath;
    this.db = null;
  }

  /**
   * 初始化数据库
   */
  initialize() {
    // 确保目录存在
    const dir = path.dirname(this.dbPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    // 创建连接
    this.db = new Database(this.dbPath);

    // 配置数据库
    this.db.pragma('journal_mode = WAL');
    this.db.pragma('foreign_keys = ON');
    this.db.pragma('synchronous = NORMAL');
    this.db.pragma('temp_store = MEMORY');

    // 创建表
    this.createTables();

    // 初始化默认数据
    this.initDefaultData();

    console.log('[Database] 初始化完成');
  }

  /**
   * 创建表结构
   */
  createTables() {
    // 日志文件表
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS log_files (
        id              INTEGER PRIMARY KEY AUTOINCREMENT,
        file_name       TEXT NOT NULL,
        file_path       TEXT NOT NULL,
        file_size       INTEGER NOT NULL,
        import_time     TEXT NOT NULL,
        device_id       TEXT,
        parse_status    INTEGER DEFAULT 0,
        parse_progress  INTEGER DEFAULT 0,
        record_count    INTEGER DEFAULT 0,
        error_count     INTEGER DEFAULT 0,
        config_version  TEXT,
        created_at      TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
        updated_at      TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
      );

      CREATE INDEX IF NOT EXISTS idx_log_files_import_time ON log_files(import_time DESC);
      CREATE INDEX IF NOT EXISTS idx_log_files_device_id ON log_files(device_id);
    `);

    // 日志记录表
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS log_records (
        id                INTEGER PRIMARY KEY AUTOINCREMENT,
        file_id           INTEGER NOT NULL,
        frame_index       INTEGER NOT NULL,
        timestamp         TEXT NOT NULL,
        timestamp_raw     INTEGER,
        device_id         TEXT NOT NULL,
        device_id_raw     BLOB,
        message_type      INTEGER NOT NULL,
        message_type_name TEXT,
        event_id          INTEGER NOT NULL,
        event_id_name     TEXT,
        data_payload      BLOB,
        data_payload_hex  TEXT,
        frame_length      INTEGER NOT NULL,
        crc_type          TEXT,
        crc_expected      INTEGER,
        crc_actual       INTEGER,
        crc_valid         INTEGER DEFAULT 1,
        parse_status      INTEGER DEFAULT 0,
        parse_error       TEXT,
        created_at        TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
        FOREIGN KEY (file_id) REFERENCES log_files(id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_log_records_file_id ON log_records(file_id);
      CREATE INDEX IF NOT EXISTS idx_log_records_timestamp ON log_records(timestamp);
      CREATE INDEX IF NOT EXISTS idx_log_records_device_id ON log_records(device_id);
      CREATE INDEX IF NOT EXISTS idx_log_records_message_type ON log_records(message_type);
      CREATE INDEX IF NOT EXISTS idx_log_records_event_id ON log_records(event_id);
      CREATE INDEX IF NOT EXISTS idx_log_records_query_cover ON log_records(timestamp, device_id, message_type, event_id);
    `);

    // 消息类型字典表
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS message_type_dict (
        id            INTEGER PRIMARY KEY AUTOINCREMENT,
        type_value    INTEGER NOT NULL UNIQUE,
        type_name_zh  TEXT NOT NULL,
        type_name_en  TEXT,
        description   TEXT,
        category      TEXT,
        created_at    TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
      );
    `);

    // 事件标识字典表
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS event_id_dict (
        id            INTEGER PRIMARY KEY AUTOINCREMENT,
        event_value   INTEGER NOT NULL UNIQUE,
        event_name_zh TEXT NOT NULL,
        event_name_en TEXT,
        description   TEXT,
        severity      TEXT DEFAULT 'info',
        created_at    TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
      );
    `);

    // 应用配置表
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS app_config (
        key           TEXT PRIMARY KEY,
        value         TEXT NOT NULL,
        value_type    TEXT DEFAULT 'string',
        description   TEXT,
        updated_at    TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
      );
    `);

    console.log('[Database] 表结构创建完成');
  }

  /**
   * 初始化默认数据
   */
  initDefaultData() {
    // 初始化应用配置
    const configs = [
      { key: 'page_size', value: '50', value_type: 'number', description: '分页每页记录数' },
      { key: 'max_file_size_mb', value: '50', value_type: 'number', description: '最大支持文件大小(MB)' },
      { key: 'crc_validation', value: 'true', value_type: 'boolean', description: '是否启用CRC校验' },
      { key: 'auto_parse', value: 'true', value_type: 'boolean', description: '导入后是否自动解析' },
      { key: 'current_config', value: 'ctcs-leu-v1', value_type: 'string', description: '当前使用的协议配置' },
    ];

    const insertConfig = this.db.prepare(`
      INSERT OR IGNORE INTO app_config (key, value, value_type, description)
      VALUES (@key, @value, @value_type, @description)
    `);

    const insertConfigs = this.db.transaction((items) => {
      for (const item of items) {
        insertConfig.run(item);
      }
    });

    insertConfigs(configs);

    // 初始化消息类型字典
    const messageTypes = [
      { type_value: 0x01, type_name_zh: '状态上报', category: '状态' },
      { type_value: 0x02, type_name_zh: '参数配置', category: '配置' },
      { type_value: 0x03, type_name_zh: '告警信息', category: '告警' },
      { type_value: 0x04, type_name_zh: '故障记录', category: '告警' },
      { type_value: 0x10, type_name_zh: '通信记录', category: '通信' },
      { type_value: 0x11, type_name_zh: '心跳报文', category: '通信' },
      { type_value: 0x12, type_name_zh: '连接请求', category: '通信' },
      { type_value: 0x13, type_name_zh: '断开连接', category: '通信' },
    ];

    const insertMsgType = this.db.prepare(`
      INSERT OR IGNORE INTO message_type_dict (type_value, type_name_zh, category)
      VALUES (@type_value, @type_name_zh, @category)
    `);

    const insertMsgTypes = this.db.transaction((items) => {
      for (const item of items) {
        insertMsgType.run(item);
      }
    });

    insertMsgTypes(messageTypes);

    // 初始化事件标识字典
    const eventIds = [
      { event_value: 0x01, event_name_zh: '正常', severity: 'info' },
      { event_value: 0x02, event_name_zh: '通信中断', severity: 'error' },
      { event_value: 0x03, event_name_zh: '设备离线', severity: 'warning' },
      { event_value: 0x04, event_name_zh: '数据异常', severity: 'error' },
      { event_value: 0x05, event_name_zh: '温度过高', severity: 'critical' },
      { event_value: 0x06, event_name_zh: '电压异常', severity: 'error' },
      { event_value: 0x07, event_name_zh: '超时', severity: 'warning' },
      { event_value: 0x08, event_name_zh: '重传', severity: 'info' },
    ];

    const insertEventId = this.db.prepare(`
      INSERT OR IGNORE INTO event_id_dict (event_value, event_name_zh, severity)
      VALUES (@event_value, @event_name_zh, @severity)
    `);

    const insertEventIds = this.db.transaction((items) => {
      for (const item of items) {
        insertEventId.run(item);
      }
    });

    insertEventIds(eventIds);

    console.log('[Database] 默认数据初始化完成');
  }

  /**
   * 获取数据库实例
   */
  getDb() {
    return this.db;
  }

  /**
   * 关闭数据库连接
   */
  close() {
    if (this.db) {
      this.db.close();
      this.db = null;
      console.log('[Database] 连接已关闭');
    }
  }

  /**
   * 清空所有记录（保留表结构和字典）
   */
  clearAllRecords() {
    this.db.exec('DELETE FROM log_records');
    this.db.exec('DELETE FROM log_files');
    console.log('[Database] 所有记录已清空');
  }

  // ========== 日志文件操作 ==========

  /**
   * 插入日志文件记录
   * @param {Object} fileInfo
   * @returns {number} 文件ID
   */
  insertFile(fileInfo) {
    const stmt = this.db.prepare(`
      INSERT INTO log_files (file_name, file_path, file_size, import_time, device_id, parse_status, config_version)
      VALUES (@file_name, @file_path, @file_size, @import_time, @device_id, @parse_status, @config_version)
    `);

    const result = stmt.run({
      file_name: fileInfo.file_name,
      file_path: fileInfo.file_path,
      file_size: fileInfo.file_size,
      import_time: new Date().toISOString(),
      device_id: fileInfo.device_id || null,
      parse_status: fileInfo.parse_status || 0,
      config_version: fileInfo.config_version || null,
    });

    return result.lastInsertRowid;
  }

  /**
   * 更新文件解析状态
   * @param {number} fileId
   * @param {Object} status
   */
  updateFileStatus(fileId, status) {
    const stmt = this.db.prepare(`
      UPDATE log_files
      SET parse_status = @parse_status,
          parse_progress = @parse_progress,
          record_count = @record_count,
          error_count = @error_count,
          updated_at = datetime('now', 'localtime')
      WHERE id = @id
    `);

    stmt.run({
      id: fileId,
      parse_status: status.parse_status,
      parse_progress: status.parse_progress || 0,
      record_count: status.record_count || 0,
      error_count: status.error_count || 0,
    });
  }

  /**
   * 获取所有日志文件
   * @returns {Array}
   */
  getFiles() {
    const stmt = this.db.prepare(`
      SELECT * FROM log_files ORDER BY import_time DESC
    `);
    return stmt.all();
  }

  /**
   * 根据ID获取日志文件
   * @param {number} id
   * @returns {Object|null}
   */
  getFileById(id) {
    const stmt = this.db.prepare('SELECT * FROM log_files WHERE id = ?');
    return stmt.get(id);
  }

  /**
   * 删除日志文件及其记录
   * @param {number} id
   * @returns {boolean}
   */
  deleteFile(id) {
    // 使用事务确保原子性：先删记录，再删文件
    const deleteTransaction = this.db.transaction((fileId) => {
      // 先删除关联的日志记录
      const deleteRecords = this.db.prepare('DELETE FROM log_records WHERE file_id = ?');
      deleteRecords.run(fileId);

      // 再删除文件记录
      const deleteFile = this.db.prepare('DELETE FROM log_files WHERE id = ?');
      const result = deleteFile.run(fileId);

      return result.changes > 0;
    });

    return deleteTransaction(id);
  }

  // ========== 日志记录操作 ==========

  /**
   * 批量插入日志记录
   * @param {Array} records
   * @returns {number} 插入数量
   */
  insertRecords(records) {
    const stmt = this.db.prepare(`
      INSERT INTO log_records (
        file_id, frame_index, timestamp, timestamp_raw, device_id, device_id_raw,
        message_type, message_type_name, event_id, event_id_name,
        data_payload, data_payload_hex, frame_length,
        crc_type, crc_expected, crc_actual, crc_valid, parse_status, parse_error
      ) VALUES (
        @file_id, @frame_index, @timestamp, @timestamp_raw, @device_id, @device_id_raw,
        @message_type, @message_type_name, @event_id, @event_id_name,
        @data_payload, @data_payload_hex, @frame_length,
        @crc_type, @crc_expected, @crc_actual, @crc_valid, @parse_status, @parse_error
      )
    `);

    const insertMany = this.db.transaction((recs) => {
      for (const record of recs) {
        stmt.run(record);
      }
      return recs.length;
    });

    return insertMany(records);
  }

  /**
   * 获取日志记录（分页+筛选）
   * @param {Object} params
   * @returns {Object}
   */
  getRecords(params) {
    const {
      fileId,
      startTime,
      endTime,
      deviceId,
      messageType,
      eventId,
      crcInvalid,
      page = 1,
      pageSize = 50,
      sortField = 'timestamp',
      sortOrder = 'DESC',
    } = params;

    // 构建 WHERE 条件
    const conditions = [];
    const values = {};

    if (fileId) {
      conditions.push('file_id = @fileId');
      values.fileId = fileId;
    }

    if (startTime) {
      // 将本地时间格式 (2026-05-12 08:16:00) 转换为 ISO 8601 格式 (2026-05-12T08:16:00.000Z)
      // 以便与数据库中存储的 ISO 格式一致
      const isoStartTime = this._localToIso(startTime);
      conditions.push('timestamp >= @startTime');
      values.startTime = isoStartTime;
    }

    if (endTime) {
      const isoEndTime = this._localToIso(endTime);
      conditions.push('timestamp <= @endTime');
      values.endTime = isoEndTime;
    }

    if (deviceId) {
      // 支持精确和模糊匹配
      if (deviceId.includes('%')) {
        conditions.push('device_id LIKE @deviceId');
      } else {
        conditions.push('device_id = @deviceId');
      }
      values.deviceId = deviceId.startsWith('0x') ? deviceId : '0x' + deviceId.toUpperCase();
    }

    if (messageType !== undefined && messageType !== '') {
      conditions.push('message_type = @messageType');
      values.messageType = parseInt(messageType, 10);
    }

    if (eventId !== undefined && eventId !== '') {
      conditions.push('event_id = @eventId');
      values.eventId = parseInt(eventId, 10);
    }

    if (crcInvalid) {
      conditions.push('crc_valid = 0');
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    // 验证排序字段
    const validSortFields = ['timestamp', 'device_id', 'message_type', 'event_id', 'frame_index'];
    const safeSortField = validSortFields.includes(sortField) ? sortField : 'timestamp';
    const safeSortOrder = sortOrder.toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

    // 计算总数
    const countStmt = this.db.prepare(`SELECT COUNT(*) as total FROM log_records ${whereClause}`);
    const countResult = countStmt.get(values);
    const total = countResult.total;

    // 分页查询
    const offset = (page - 1) * pageSize;
    values.pageSize = pageSize;
    values.offset = offset;

    const queryStmt = this.db.prepare(`
      SELECT * FROM log_records
      ${whereClause}
      ORDER BY ${safeSortField} ${safeSortOrder}
      LIMIT @pageSize OFFSET @offset
    `);

    const records = queryStmt.all(values);

    return {
      records,
      total,
      page,
      pageSize,
    };
  }

  /**
   * 根据ID获取单条记录
   * @param {number} id
   * @returns {Object|null}
   */
  getRecordById(id) {
    const stmt = this.db.prepare('SELECT * FROM log_records WHERE id = ?');
    return stmt.get(id);
  }

  // ========== 字典表操作 ==========

  /**
   * 获取消息类型字典
   * @returns {Array}
   */
  getMessageTypes() {
    const stmt = this.db.prepare('SELECT * FROM message_type_dict ORDER BY type_value');
    return stmt.all();
  }

  /**
   * 获取事件标识字典
   * @returns {Array}
   */
  getEventIds() {
    const stmt = this.db.prepare('SELECT * FROM event_id_dict ORDER BY event_value');
    return stmt.all();
  }

  /**
   * 插入消息类型
   * @param {Object} item
   */
  insertMessageType(item) {
    const stmt = this.db.prepare(`
      INSERT OR REPLACE INTO message_type_dict (type_value, type_name_zh, type_name_en, description, category)
      VALUES (@type_value, @type_name_zh, @type_name_en, @description, @category)
    `);
    stmt.run(item);
  }

  /**
   * 插入事件标识
   * @param {Object} item
   */
  insertEventId(item) {
    const stmt = this.db.prepare(`
      INSERT OR REPLACE INTO event_id_dict (event_value, event_name_zh, event_name_en, description, severity)
      VALUES (@event_value, @event_name_zh, @event_name_en, @description, @severity)
    `);
    stmt.run(item);
  }

  // ========== 配置操作 ==========

  /**
   * 获取配置
   * @param {string} key
   * @returns {string|null}
   */
  getConfig(key) {
    if (!key) return null;
    const stmt = this.db.prepare('SELECT value FROM app_config WHERE key = ?');
    const result = stmt.get(key);
    return result ? result.value : null;
  }

  /**
   * 设置配置
   * @param {string} key
   * @param {string} value
   * @returns {boolean}
   */
  setConfig(key, value) {
    const stmt = this.db.prepare(`
      INSERT OR REPLACE INTO app_config (key, value, updated_at)
      VALUES (@key, @value, datetime('now', 'localtime'))
    `);
    stmt.run({ key, value });
    return true;
  }

  /**
   * 获取统计数据
   * @returns {Object}
   */
  getStats() {
    const fileCount = this.db.prepare('SELECT COUNT(*) as count FROM log_files').get().count;
    const recordCount = this.db.prepare('SELECT COUNT(*) as count FROM log_records').get().count;

    return {
      totalFiles: fileCount,
      totalRecords: recordCount,
    };
  }

  /**
   * 获取时间范围（最早和最晚的时间戳）
   * @param {number|null} fileId - 可选的 fileId，用于获取特定文件的时间范围
   * @returns {Object} { minTime, maxTime } 或 null
   */
  getTimeRange(fileId = null) {
    let stmt;
    let result;

    if (fileId) {
      // 获取特定文件的时间范围
      stmt = this.db.prepare(`
        SELECT
          MIN(timestamp) as minTime,
          MAX(timestamp) as maxTime
        FROM log_records
        WHERE file_id = ?
      `);
      result = stmt.get(fileId);
    } else {
      // 获取所有记录的时间范围
      stmt = this.db.prepare(`
        SELECT
          MIN(timestamp) as minTime,
          MAX(timestamp) as maxTime
        FROM log_records
      `);
      result = stmt.get();
    }

    // 如果没有记录，返回 null
    if (!result || !result.minTime || !result.maxTime) {
      return null;
    }

    return {
      minTime: result.minTime,
      maxTime: result.maxTime,
    };
  }

  // ========== 辅助方法 ==========

  /**
   * 将本地时间格式 (2026-05-12 08:16:00) 转换为 ISO 8601 格式
   * 数据库中存储的是 ISO 格式，筛选时需要统一格式
   * @param {string} localTime - 本地时间字符串
   * @returns {string} ISO 8601 格式时间
   */
  _localToIso(localTime) {
    if (!localTime) return localTime;
    // 如果已经是 ISO 格式，直接返回
    if (localTime.includes('T') || localTime.includes('Z')) {
      return localTime;
    }
    // 解析本地时间字符串 "2026-05-12 08:16:00"
    // 手动解析以确保正确处理本地时区
    const parts = localTime.match(/(\d{4})-(\d{2})-(\d{2})\s+(\d{2}):(\d{2}):(\d{2})/);
    if (!parts) {
      // 如果格式不匹配，尝试直接转换
      const date = new Date(localTime.replace(' ', 'T'));
      return date.toISOString();
    }
    const [, year, month, day, hour, minute, second] = parts;
    // 使用本地时间创建 Date 对象
    const date = new Date(
      parseInt(year, 10),
      parseInt(month, 10) - 1, // 月份从 0 开始
      parseInt(day, 10),
      parseInt(hour, 10),
      parseInt(minute, 10),
      parseInt(second, 10)
    );
    return date.toISOString();
  }

  // ========== 导出操作 ==========

  /**
   * 导出记录为 CSV
   * @param {Object} filters
   * @returns {Array}
   */
  exportToCsv(filters) {
    const result = this.getRecords({
      ...filters,
      page: 1,
      pageSize: 1000000, // 导出所有记录
    });

    return result.records;
  }
}

module.exports = DatabaseManager;
