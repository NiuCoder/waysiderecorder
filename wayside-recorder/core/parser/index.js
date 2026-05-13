/**
 * 二进制解析器
 *
 * 功能：
 * - 根据协议配置解析二进制日志帧
 * - 支持多种字段类型（uint8/16/32、BCD、字节数组等）
 * - CRC 校验
 * - 错误处理和进度回调
 */

const path = require('path');
const fs = require('fs');
const crc = require('crc');

// 字段类型处理器
const fieldHandlers = {
  /**
   * 无符号整数
   */
  uint8(buffer, offset) {
    return buffer[offset];
  },

  uint16(buffer, offset, endian = 'big') {
    if (endian === 'little') {
      return buffer[offset] | (buffer[offset + 1] << 8);
    }
    return (buffer[offset] << 8) | buffer[offset + 1];
  },

  uint32(buffer, offset, endian = 'big') {
    if (endian === 'little') {
      return buffer[offset] | (buffer[offset + 1] << 8) | (buffer[offset + 2] << 16) | (buffer[offset + 3] << 24);
    }
    return (buffer[offset] << 24) | (buffer[offset + 1] << 16) | (buffer[offset + 2] << 8) | buffer[offset + 3];
  },

  /**
   * 有符号整数
   */
  int8(buffer, offset) {
    const value = buffer[offset];
    return value > 127 ? value - 256 : value;
  },

  int16(buffer, offset, endian = 'big') {
    const unsigned = this.uint16(buffer, offset, endian);
    return unsigned > 32767 ? unsigned - 65536 : unsigned;
  },

  /**
   * 字节数组
   */
  bytes(buffer, offset, length) {
    return buffer.slice(offset, offset + length);
  },

  /**
   * BCD 编码时间
   * 格式：YY MM DD hh mm ss（每个字段1字节BCD编码）
   */
  bcd(buffer, offset, format = 'YYMMDDhhmmss') {
    const bcdByte = (byte) => ((byte >> 4) * 10) + (byte & 0x0f);

    let year, month, day, hour, minute, second;

    if (format === 'YYMMDDhhmmss' || format === 'YYYYMMDDhhmmss') {
      year = bcdByte(buffer[offset]) + (format === 'YYYYMMDDhhmmss' ? bcdByte(buffer[offset + 1]) * 100 : 2000);
      month = bcdByte(buffer[offset + (format === 'YYYYMMDDhhmmss' ? 2 : 1)]);
      day = bcdByte(buffer[offset + (format === 'YYYYMMDDhhmmss' ? 3 : 2)]);
      hour = bcdByte(buffer[offset + (format === 'YYYYMMDDhhmmss' ? 4 : 3)]);
      minute = bcdByte(buffer[offset + (format === 'YYYYMMDDhhmmss' ? 5 : 4)]);
      second = bcdByte(buffer[offset + (format === 'YYYYMMDDhhmmss' ? 6 : 5)]);

      return new Date(year, month - 1, day, hour, minute, second);
    }

    throw new Error(`不支持的 BCD 格式: ${format}`);
  },

  /**
   * Unix 时间戳
   */
  unix_timestamp(buffer, offset, unit = 'seconds') {
    const timestamp = this.uint32(buffer, offset);
    if (unit === 'milliseconds') {
      return new Date(timestamp);
    }
    return new Date(timestamp * 1000);
  },
};

/**
 * 解析二进制日志文件
 *
 * @param {string} filePath - 文件路径
 * @param {Object} config - 协议配置
 * @param {Function} progressCallback - 进度回调函数
 * @returns {Object} 解析结果
 */
function parseBinaryFile(filePath, config, progressCallback) {
  // 读取文件
  const fileBuffer = fs.readFileSync(filePath);
  const fileSize = fileBuffer.length;

  const results = [];
  const errors = [];
  let pos = 0;
  let frameIndex = 0;

  const protocol = config.protocol;
  const frameConfig = protocol.frame;
  const fields = protocol.fields;
  const syncBytes = frameConfig.syncBytes;
  const maxFrameLength = frameConfig.maxFrameLength || 4096;

  while (pos < fileBuffer.length) {
    // 计算进度
    const progress = Math.round((pos / fileBuffer.length) * 100);

    // 1. 查找帧同步字
    const syncPos = findSyncWord(fileBuffer, pos, syncBytes);

    if (syncPos === -1) {
      // 未找到同步字，可能文件损坏或格式错误
      if (progressCallback) {
        progressCallback({
          progress,
          parsed: frameIndex,
          message: '未找到有效帧，已停止解析',
        });
      }
      break;
    }

    // 2. 读取帧长度
    let frameLength;
    try {
      const lengthField = frameConfig.lengthField;
      frameLength = readNumber(
        fileBuffer,
        syncPos + lengthField.offset,
        lengthField.length,
        lengthField.endian || 'big'
      );
    } catch (error) {
      errors.push({
        position: syncPos,
        type: 'LENGTH_READ_ERROR',
        message: error.message,
      });
      pos = syncPos + 1;
      continue;
    }

    // 3. 边界检查
    if (frameLength > maxFrameLength || frameLength < 8) {
      errors.push({
        position: syncPos,
        type: 'INVALID_FRAME_LENGTH',
        message: `帧长度异常: ${frameLength} 字节`,
      });
      pos = syncPos + 1;
      continue;
    }

    if (syncPos + frameLength > fileBuffer.length) {
      // 截断帧，正常结束
      errors.push({
        position: syncPos,
        type: 'TRUNCATED_FRAME',
        message: `文件末尾截断，帧不完整`,
      });
      break;
    }

    // 4. 提取帧数据
    const frameBuffer = fileBuffer.slice(syncPos, syncPos + frameLength);

    // 5. 解析各字段
    try {
      const record = parseFrame(frameBuffer, fields, frameIndex + 1, config);

      // 6. CRC 校验
      if (protocol.crc) {
        const crcValid = verifyCRC(frameBuffer, protocol.crc);
        record.crc_valid = crcValid ? 1 : 0;
        if (!crcValid) {
          record.crc_expected = readCRCFromFrame(frameBuffer, protocol.crc);
          record.crc_actual = calculateCRC(frameBuffer.slice(0, frameBuffer.length - protocol.crc.length), protocol.crc);
        }
      }

      results.push(record);
      frameIndex++;

      // 更新进度
      if (progressCallback && frameIndex % 100 === 0) {
        progressCallback({
          progress,
          parsed: frameIndex,
        });
      }
    } catch (error) {
      errors.push({
        position: syncPos,
        type: 'PARSE_ERROR',
        message: error.message,
      });
    }

    pos = syncPos + frameLength;
  }

  return {
    records: results,
    errors,
    stats: {
      totalFrames: results.length,
      errorCount: errors.length,
      validCount: results.filter(r => r.crc_valid !== 0).length,
      crcFailedCount: results.filter(r => r.crc_valid === 0).length,
    },
  };
}

/**
 * 查找同步字
 */
function findSyncWord(buffer, startPos, syncBytes) {
  if (!syncBytes || syncBytes.length === 0) return startPos;

  for (let i = startPos; i <= buffer.length - syncBytes.length; i++) {
    let match = true;
    for (let j = 0; j < syncBytes.length; j++) {
      if (buffer[i + j] !== syncBytes[j]) {
        match = false;
        break;
      }
    }
    if (match) return i;
  }

  return -1;
}

/**
 * 读取数字
 */
function readNumber(buffer, offset, length, endian = 'big') {
  switch (length) {
    case 1:
      return fieldHandlers.uint8(buffer, offset);
    case 2:
      return fieldHandlers.uint16(buffer, offset, endian);
    case 4:
      return fieldHandlers.uint32(buffer, offset, endian);
    default:
      throw new Error(`不支持的长度: ${length}`);
  }
}

/**
 * 解析单个帧
 */
function parseFrame(frameBuffer, fields, frameIndex, config) {
  const record = {
    frame_index: frameIndex,
    frame_length: frameBuffer.length,
    crc_valid: 1,
    parse_status: 0,
  };

  for (const field of fields) {
    if (field.name === 'crc') continue; // CRC 字段单独处理
    if (field.type === 'skip') continue; // 跳过字段

    let value;
    let rawValue;

    try {
      const offset = field.offset === 'end'
        ? frameBuffer.length - field.length
        : field.offset;

      switch (field.type) {
        case 'uint8':
        case 'uint16':
        case 'uint32':
        case 'int8':
        case 'int16':
          value = readNumber(frameBuffer, offset, field.length, field.endian || 'big');
          rawValue = value;
          break;

        case 'bytes':
          // 防御性检查：确保 length 是有效数字
          let bytesLength = field.length;
          if (typeof bytesLength === 'string') {
            if (bytesLength === 'variable') {
              // 变长字段：从 offset 到帧末尾（减去 CRC 长度）
              const crcLength = (config.protocol?.crc?.length) || 2;
              bytesLength = frameBuffer.length - offset - crcLength;
            } else {
              bytesLength = parseInt(bytesLength, 10) || 32; // 默认 32 字节
            }
          }
          if (typeof bytesLength !== 'number' || bytesLength <= 0) {
            console.error(`[Parser] 字段 ${field.name} 的 length 无效: ${field.length}，跳过`);
            continue;
          }
          value = frameBuffer.slice(offset, offset + bytesLength);
          rawValue = value;
          break;

        case 'bcd':
          value = fieldHandlers.bcd(frameBuffer, offset, field.format || 'YYMMDDhhmmss');
          rawValue = frameBuffer.slice(offset, offset + field.length);
          break;

        case 'unix_timestamp':
          value = fieldHandlers.unix_timestamp(frameBuffer, offset, field.unit || 'seconds');
          rawValue = readNumber(frameBuffer, offset, field.length || 4, field.endian || 'big');
          break;

        default:
          console.warn(`[Parser] 未知字段类型: ${field.type}`);
          continue;
      }

      // 转换值
      if (field.type === 'bytes') {
        record[field.name] = value;
        record[field.name + '_hex'] = bufferToHex(value);
        record[field.name + '_raw'] = value;
      } else {
        record[field.name] = value;
        record[field.name + '_raw'] = rawValue;
      }

      // 枚举值查表
      if (field.enumTable && typeof value === 'number') {
        const enumResult = lookupEnum(config, field.enumTable, value);
        if (enumResult) {
          record[field.name + '_name'] = enumResult.name_zh || enumResult.name_en;
          record['severity'] = enumResult.severity || 'info';
        }
      }

    } catch (error) {
      record.parse_status = 2; // 错误状态
      record.parse_error = `字段 ${field.name} 解析失败: ${error.message}`;
    }
  }

  // 时间戳标准化
  if (record.timestamp) {
    record.timestamp = record.timestamp instanceof Date
      ? record.timestamp.toISOString()
      : new Date(record.timestamp).toISOString();
  } else {
    record.timestamp = new Date().toISOString();
  }

  // 设备ID格式化
  if (record.deviceId) {
    if (typeof record.deviceId === 'number') {
      record.device_id = '0x' + record.deviceId.toString(16).toUpperCase().padStart(4, '0');
    } else if (Buffer.isBuffer(record.deviceId)) {
      record.device_id = '0x' + bufferToHex(record.deviceId).replace(/\s/g, '');
    } else {
      record.device_id = String(record.deviceId);
    }
  }

  // 数据载荷 - 确保 data_payload_hex 存在（优先使用循环中已生成的 dataPayload_hex）
  if (!record.data_payload_hex) {
    if (record.dataPayload_hex) {
      // 循环中已生成 dataPayload_hex（空格分隔格式）
      record.data_payload_hex = record.dataPayload_hex;
    } else if (record.dataPayload) {
      // 兜底：从 Buffer 生成
      record.data_payload_hex = bufferToHex(record.dataPayload);
    }
  }
  if (record.dataPayload) {
    record.data_payload = record.dataPayload;
  }

  return record;
}

/**
 * CRC 校验
 */
function verifyCRC(frameBuffer, crcConfig) {
  const crcLength = crcConfig.length || 2;
  const dataLength = frameBuffer.length - crcLength;
  const expectedCRC = readCRCFromFrame(frameBuffer, crcConfig);

  const dataToCheck = frameBuffer.slice(0, dataLength);
  const actualCRC = calculateCRC(dataToCheck, crcConfig);

  return expectedCRC === actualCRC;
}

/**
 * 从帧中读取 CRC 值
 */
function readCRCFromFrame(frameBuffer, crcConfig) {
  const crcLength = crcConfig.length || 2;
  const offset = frameBuffer.length - crcLength;

  if (crcLength === 1) {
    return frameBuffer[offset];
  }
  return (frameBuffer[offset] << 8) | frameBuffer[offset + 1];
}

/**
 * 计算 CRC
 */
function calculateCRC(data, crcConfig) {
  const algorithm = crcConfig.algorithm || 'CRC16_MODBUS';

  switch (algorithm) {
    case 'CRC8':
      return crc.crc8(data);
    case 'CRC16':
    case 'CRC16_MODBUS':
      return crc.crc16modbus(data);
    case 'CRC16_CCITT':
      return crc.crc16ccitt(data);
    case 'CRC32':
      return crc.crc32(data);
    default:
      return crc.crc16modbus(data);
  }
}

/**
 * 查找枚举值
 */
function lookupEnum(config, enumTable, value) {
  // 简化实现，实际应从数据库或配置中读取
  const tables = config.enums || {};

  if (tables[enumTable]) {
    return tables[enumTable].find(item => item.value === value);
  }

  return null;
}

/**
 * Buffer 转十六进制字符串
 */
function bufferToHex(buffer) {
  if (!buffer) return '';
  let hex = '';
  for (let i = 0; i < buffer.length; i++) {
    hex += buffer[i].toString(16).padStart(2, '0').toUpperCase() + ' ';
  }
  return hex.trim();
}

module.exports = {
  parseBinaryFile,
  parseFrame,
  verifyCRC,
  calculateCRC,
  bufferToHex,
  findSyncWord,
};
