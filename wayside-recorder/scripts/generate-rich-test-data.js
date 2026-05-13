#!/usr/bin/env node

/**
 * 增强版测试数据生成脚本
 * 生成更丰富、更多样化的测试数据
 */

const fs = require('fs');
const path = require('path');

// CRC16_MODBUS 计算函数
function crc16Modbus(buffer) {
  let crc = 0xFFFF;
  
  for (let i = 0; i < buffer.length; i++) {
    crc ^= buffer[i];
    
    for (let j = 0; j < 8; j++) {
      if (crc & 0x0001) {
        crc = (crc >> 1) ^ 0xA001;
      } else {
        crc = crc >> 1;
      }
    }
  }
  
  return crc & 0xFFFF;
}

// BCD 编码函数
function toBCD(value, length) {
  const buffer = Buffer.alloc(length);
  const str = value.toString().padStart(length * 2, '0');
  
  for (let i = 0; i < length; i++) {
    const high = parseInt(str[i * 2], 16);
    const low = parseInt(str[i * 2 + 1], 16);
    buffer[i] = (high << 4) | low;
  }
  
  return buffer;
}

// 设备ID列表（模拟多个设备）
const DEVICE_IDS = [
  Buffer.from([0xDE, 0xAD, 0xBE, 0xEF]), // 设备1: DEADBEEF
  Buffer.from([0xCA, 0xFE, 0xBA, 0xBE]), // 设备2: CAFEBABE
  Buffer.from([0x12, 0x34, 0x56, 0x78]), // 设备3: 12345678
  Buffer.from([0xAA, 0xBB, 0xCC, 0xDD]), // 设备4: AABBCCDD
  Buffer.from([0x11, 0x22, 0x33, 0x44]), // 设备5: 11223344
];

// 消息类型列表
const MESSAGE_TYPES = [
  0x01, // 状态上报
  0x02, // 参数配置
  0x03, // 告警信息
  0x04, // 故障记录
  0x10, // 通信记录
  0x11, // 心跳报文
];

// 事件ID列表
const EVENT_IDS = [
  0x01, // 正常
  0x02, // 通信中断
  0x03, // 设备离线
  0x04, // 数据异常
];

// 生成单个数据帧
function generateFrame(options = {}) {
  const {
    sync = 0xAA55,
    frameLength = 50,
    timestamp = new Date(),
    deviceId = DEVICE_IDS[0],
    messageType = 0x01,
    eventId = 0x01,
    dataPayload = null
  } = options;
  
  // 创建帧缓冲区 (不包括CRC)
  const frameWithoutCrc = Buffer.alloc(48);
  
  // 1. 同步字 (2字节)
  frameWithoutCrc.writeUInt16BE(sync, 0);
  
  // 2. 帧长度 (2字节, big-endian)
  frameWithoutCrc.writeUInt16BE(frameLength, 2);
  
  // 3. 时间戳 (6字节, BCD格式 YYMMDDhhmmss)
  const year = timestamp.getFullYear() % 100;
  const month = timestamp.getMonth() + 1;
  const day = timestamp.getDate();
  const hour = timestamp.getHours();
  const minute = timestamp.getMinutes();
  const second = timestamp.getSeconds();
  
  const timeStr = 
    year.toString().padStart(2, '0') +
    month.toString().padStart(2, '0') +
    day.toString().padStart(2, '0') +
    hour.toString().padStart(2, '0') +
    minute.toString().padStart(2, '0') +
    second.toString().padStart(2, '0');
  
  const timestampBcd = toBCD(parseInt(timeStr), 6);
  timestampBcd.copy(frameWithoutCrc, 4);
  
  // 4. 设备ID (4字节)
  if (Buffer.isBuffer(deviceId)) {
    deviceId.copy(frameWithoutCrc, 10);
  } else {
    frameWithoutCrc.writeUInt32BE(deviceId, 10);
  }
  
  // 5. 消息类型 (1字节)
  frameWithoutCrc.writeUInt8(messageType, 14);
  
  // 6. 事件ID (1字节)
  frameWithoutCrc.writeUInt8(eventId, 15);
  
  // 7. 数据负载 (32字节)
  if (Buffer.isBuffer(dataPayload)) {
    dataPayload.copy(frameWithoutCrc, 16);
  } else {
    // 生成有意义的数据负载
    const payload = Buffer.alloc(32);
    
    // 前4字节：帧序号
    payload.writeUInt32BE(options.frameIndex || 0, 0);
    
    // 接下来4字节：设备状态码
    payload.writeUInt32BE(messageType * 1000 + eventId, 4);
    
    // 接下来4字节：信号强度 (模拟)
    payload.writeInt32BE(Math.floor(Math.random() * 100) - 50, 8);
    
    // 接下来4字节：温度 (模拟，单位0.1度)
    payload.writeInt32BE(Math.floor(Math.random() * 800) - 200, 12);
    
    // 接下来4字节：电压 (模拟，单位0.01V)
    payload.writeUInt32BE(Math.floor(Math.random() * 500) + 200, 16);
    
    // 接下来4字节：电流 (模拟，单位0.001A)
    payload.writeUInt32BE(Math.floor(Math.random() * 10000), 20);
    
    // 接下来8字节：保留/随机数据
    for (let i = 24; i < 32; i++) {
      payload[i] = Math.floor(Math.random() * 256);
    }
    
    payload.copy(frameWithoutCrc, 16);
  }
  
  // 8. 计算CRC16
  const crc = crc16Modbus(frameWithoutCrc);
  
  // 9. 添加CRC到帧尾 (2字节, big-endian)
  const frame = Buffer.alloc(50);
  frameWithoutCrc.copy(frame);
  frame.writeUInt16BE(crc, 48);
  
  return frame;
}

// 生成测试数据文件
function generateTestFile(outputPath, numFrames = 1000, options = {}) {
  const {
    timeInterval = 1000, // 帧间隔（毫秒）
    baseTimestamp = new Date('2025-05-12T08:00:00'), // 早上8点开始
    deviceIds = DEVICE_IDS,
    messageTypes = MESSAGE_TYPES,
    eventIds = EVENT_IDS
  } = options;
  
  const frames = [];
  
  console.log(`正在生成 ${numFrames} 帧丰富测试数据...`);
  console.log(`输出文件: ${outputPath}`);
  console.log(`时间基准: ${baseTimestamp.toISOString()}`);
  console.log(`设备数量: ${deviceIds.length}`);
  console.log(`消息类型: ${messageTypes.length} 种`);
  console.log(`事件类型: ${eventIds.length} 种`);
  console.log('');
  
  for (let i = 0; i < numFrames; i++) {
    const timestamp = new Date(baseTimestamp.getTime() + i * timeInterval);
    const deviceId = deviceIds[i % deviceIds.length];
    const messageType = messageTypes[i % messageTypes.length];
    const eventId = eventIds[i % eventIds.length];
    
    const frame = generateFrame({
      timestamp,
      deviceId,
      messageType,
      eventId,
      frameIndex: i + 1
    });
    
    frames.push(frame);
    
    if ((i + 1) % 100 === 0 || i === numFrames - 1) {
      console.log(`已生成 ${i + 1}/${numFrames} 帧...`);
    }
  }
  
  // 合并所有帧
  const testData = Buffer.concat(frames);
  
  // 确保输出目录存在
  const outputDir = path.dirname(outputPath);
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }
  
  // 写入文件
  fs.writeFileSync(outputPath, testData);
  
  // 计算统计信息
  const endTime = new Date(baseTimestamp.getTime() + (numFrames - 1) * timeInterval);
  const durationMs = endTime.getTime() - baseTimestamp.getTime();
  const durationHours = durationMs / (1000 * 60 * 60);
  
  console.log('');
  console.log(`✅ 丰富测试数据生成成功！`);
  console.log(`   文件路径: ${outputPath}`);
  console.log(`   文件大小: ${(testData.length / 1024).toFixed(2)} KB`);
  console.log(`   总帧数: ${numFrames}`);
  console.log(`   每帧大小: 50 字节`);
  console.log(`   时间跨度: ${durationHours.toFixed(2)} 小时`);
  console.log(`   起始时间: ${baseTimestamp.toLocaleString()}`);
  console.log(`   结束时间: ${endTime.toLocaleString()}`);
  console.log(`   设备数量: ${deviceIds.length}`);
  console.log(`   消息类型: ${messageTypes.length}`);
  console.log(`   事件类型: ${eventIds.length}`);
  
  return outputPath;
}

// 主函数
function main() {
  const args = process.argv.slice(2);
  
  // 解析命令行参数
  const outputPath = args[0] || path.join(__dirname, '../test/test-data-rich.bin');
  const numFrames = parseInt(args[1]) || 1000;
  
  // 生成测试数据
  const defaultOptions = {
    timeInterval: 1000, // 1秒间隔
    baseTimestamp: new Date('2025-05-12T08:00:00'), // 早上8点
    deviceIds: DEVICE_IDS,
    messageTypes: MESSAGE_TYPES,
    eventIds: EVENT_IDS
  };
  
  try {
    generateTestFile(outputPath, numFrames, defaultOptions);
    
    console.log('');
    console.log('📋 使用说明:');
    console.log('   1. 在应用中点击"导入"按钮');
    console.log(`   2. 选择生成的测试文件: ${outputPath}`);
    console.log('   3. 应用将自动解析并显示所有帧');
    console.log('');
    console.log('🔧 自定义参数:');
    console.log('   node generate-rich-test-data.js [输出路径] [帧数]');
    console.log('   示例: node generate-rich-test-data.js ./test/custom.bin 5000');
    
  } catch (error) {
    console.error('❌ 生成测试数据失败:', error.message);
    process.exit(1);
  }
}

// 如果直接运行此脚本
if (require.main === module) {
  main();
}

module.exports = {
  generateFrame,
  generateTestFile,
  crc16Modbus,
  toBCD,
  DEVICE_IDS,
  MESSAGE_TYPES,
  EVENT_IDS
};
