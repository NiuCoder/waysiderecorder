/**
 * 协议配置加载器
 *
 * 功能：
 * - 加载和验证协议配置文件
 * - 提供配置切换功能
 * - 管理枚举值映射
 */

const path = require('path');
const fs = require('fs');

// 延迟获取 electron app（避免在非 Electron 环境下加载 electron 模块）
function getApp() {
  try {
    // 使用 require.resolve 检查模块是否存在，避免实际加载
    require.resolve('electron');
    const electron = require('electron');
    return electron.app;
  } catch (e) {
    return null;
  }
}

// 判断是否在 Electron 打包环境中
function isElectronPackaged() {
  const app = getApp();
  return app && app.isPackaged;
}

// 配置目录
let configDir = '';
let configs = {};
let currentConfigName = '';

/**
 * 初始化配置加载器
 * @param {Object} db - 数据库实例
 */
function initConfigLoader(db) {
  // 确定配置目录
  if (isElectronPackaged()) {
    // 打包后，从 resources 目录读取
    configDir = path.join(process.resourcesPath, 'config', 'protocols');
  } else {
    // 开发时，从项目目录读取
    configDir = path.join(__dirname, '../../config/protocols');
  }

  // 确保目录存在
  if (!fs.existsSync(configDir)) {
    fs.mkdirSync(configDir, { recursive: true });
    createDefaultConfigs();
  }

  // 加载所有配置
  loadAllConfigs();

  // 从数据库读取当前配置
  if (db) {
    const savedConfig = db.getConfig('current_config');
    if (savedConfig && configs[savedConfig]) {
      currentConfigName = savedConfig;
    }
  }

  console.log('[ConfigLoader] 初始化完成，当前配置:', currentConfigName || '无');
}

/**
 * 创建默认配置
 */
function createDefaultConfigs() {
  const defaultConfig = {
    protocol: {
      name: 'CTCS-LEU-TrackSide',
      version: '1.0.0',
      description: 'CTCS体系轨旁电子单元日志协议（默认配置）',
      frame: {
        syncBytes: [0xAA, 0x55],
        syncBytePattern: '0xAA55',
        maxFrameLength: 1024,
        lengthField: {
          offset: 2,
          length: 2,
          endian: 'big',
          description: '帧长度字段',
        },
      },
      fields: [
        { name: 'sync', offset: 0, length: 2, type: 'bytes', description: '同步字 0xAA55' },
        { name: 'frameLength', offset: 2, length: 2, type: 'uint16', endian: 'big', description: '帧长度' },
        { name: 'timestamp', offset: 4, length: 6, type: 'bcd', format: 'YYMMDDhhmmss', description: '时间戳（BCD编码）' },
        { name: 'deviceId', offset: 10, length: 4, type: 'bytes', description: '设备ID' },
        { name: 'messageType', offset: 14, length: 1, type: 'uint8', enumTable: 'message_type_dict', description: '消息类型' },
        { name: 'eventId', offset: 15, length: 1, type: 'uint8', enumTable: 'event_id_dict', description: '事件标识' },
        { name: 'dataPayload', offset: 16, length: 32, type: 'bytes', description: '数据载荷（32字节）' },
      ],
      crc: {
        type: 'CRC16',
        algorithm: 'CRC16_MODBUS',
        length: 2,
      },
      enums: {
        message_type_dict: [
          { value: 0x01, name_zh: '状态上报' },
          { value: 0x02, name_zh: '参数配置' },
          { value: 0x03, name_zh: '告警信息' },
          { value: 0x04, name_zh: '故障记录' },
          { value: 0x10, name_zh: '通信记录' },
          { value: 0x11, name_zh: '心跳报文' },
        ],
        event_id_dict: [
          { value: 0x01, name_zh: '正常', severity: 'info' },
          { value: 0x02, name_zh: '通信中断', severity: 'error' },
          { value: 0x03, name_zh: '设备离线', severity: 'warning' },
          { value: 0x04, name_zh: '数据异常', severity: 'error' },
        ],
      },
    },
  };

  const configPath = path.join(configDir, 'ctcs-leu-v1.json');
  fs.writeFileSync(configPath, JSON.stringify(defaultConfig, null, 2), 'utf8');
  console.log('[ConfigLoader] 已创建默认配置');
}

/**
 * 加载所有配置
 */
function loadAllConfigs() {
  configs = {};

  if (!fs.existsSync(configDir)) return;

  const files = fs.readdirSync(configDir).filter(f => f.endsWith('.json'));

  for (const file of files) {
    try {
      const configPath = path.join(configDir, file);
      const content = fs.readFileSync(configPath, 'utf8');
      const config = JSON.parse(content);

      const name = config.protocol?.name || path.basename(file, '.json');
      configs[name] = config;

      console.log(`[ConfigLoader] 加载配置: ${name}`);
    } catch (error) {
      console.error(`[ConfigLoader] 加载配置失败: ${file}`, error.message);
    }
  }

  // 如果没有当前配置，设置为第一个
  if (!currentConfigName && Object.keys(configs).length > 0) {
    currentConfigName = Object.keys(configs)[0];
  }
}

/**
 * 获取所有配置列表
 */
function getConfigs() {
  return Object.entries(configs).map(([name, config]) => ({
    name,
    version: config.protocol?.version || '1.0.0',
    description: config.protocol?.description || '',
  }));
}

/**
 * 获取当前配置
 */
function getCurrentConfig() {
  return currentConfigName;
}

/**
 * 设置当前配置
 * @param {string} configName
 * @param {Object} db
 */
function setCurrentConfig(configName, db) {
  if (!configs[configName]) {
    throw new Error(`配置不存在: ${configName}`);
  }

  currentConfigName = configName;

  if (db) {
    db.setConfig('current_config', configName);
  }

  console.log('[ConfigLoader] 当前配置已切换:', configName);
  return true;
}

/**
 * 获取当前配置详情
 */
function getCurrentConfigDetail() {
  return configs[currentConfigName] || null;
}

/**
 * 获取指定配置
 * @param {string} configName
 */
function getConfig(configName) {
  return configs[configName] || null;
}

/**
 * 验证配置
 * @param {string} configName
 * @returns {Object}
 */
function validateConfig(configName) {
  const config = configs[configName];

  if (!config) {
    return { valid: false, errors: ['配置不存在'] };
  }

  const errors = [];

  // 基本验证
  if (!config.protocol) {
    errors.push('缺少 protocol 字段');
  }

  if (!config.protocol?.frame) {
    errors.push('缺少 protocol.frame 字段');
  }

  if (!config.protocol?.fields) {
    errors.push('缺少 protocol.fields 字段');
  }

  // 字段验证
  if (config.protocol?.fields) {
    for (let i = 0; i < config.protocol.fields.length; i++) {
      const field = config.protocol.fields[i];

      if (!field.name) {
        errors.push(`字段 ${i} 缺少 name 属性`);
      }

      if (!field.type) {
        errors.push(`字段 ${field.name || i} 缺少 type 属性`);
      }

      if (field.offset === undefined) {
        errors.push(`字段 ${field.name || i} 缺少 offset 属性`);
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

/**
 * 重新加载配置
 */
function reloadConfigs() {
  loadAllConfigs();
}

module.exports = {
  initConfigLoader,
  getConfigs,
  getCurrentConfig,
  setCurrentConfig,
  getCurrentConfigDetail,
  getConfig,
  validateConfig,
  reloadConfigs,
};
