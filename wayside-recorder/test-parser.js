#!/usr/bin/env node

/**
 * 解析器测试脚本
 * 验证设备ID解析是否正确
 */

const { parseFrame, bufferToHex } = require('./core/parser');
const config = require('./config/protocols/ctcs-leu-v1.json');

console.log('=== 解析器测试 ===\n');

// 创建一个测试帧
const testFrame = Buffer.alloc(50);

// 同步字
testFrame.writeUInt16BE(0xAA55, 0);

// 帧长度
testFrame.writeUInt16BE(50, 2);

// 时间戳 (BCD: 25 05 12 10 00 00)
testFrame[4] = 0x25;
testFrame[5] = 0x05;
testFrame[6] = 0x12;
testFrame[7] = 0x10;
testFrame[8] = 0x00;
testFrame[9] = 0x00;

// 设备ID: 0xDEADBEEF
testFrame[10] = 0xDE;
testFrame[11] = 0xAD;
testFrame[12] = 0xBE;
testFrame[13] = 0xEF;

// 消息类型: 0x01
testFrame[14] = 0x01;

// 事件ID: 0x02
testFrame[15] = 0x02;

// 数据负载 (32字节)
for (let i = 16; i < 48; i++) {
  testFrame[i] = i - 16;
}

// CRC (占位)
testFrame[48] = 0x00;
testFrame[49] = 0x00;

console.log('1. 测试帧数据:');
console.log('   同步字:', '0x' + testFrame.readUInt16BE(0).toString(16).toUpperCase());
console.log('   帧长度:', testFrame.readUInt16BE(2));
console.log('   设备ID (原始):', bufferToHex(testFrame.slice(10, 14)));
console.log('   消息类型:', '0x' + testFrame[14].toString(16).padStart(2, '0'));
console.log('   事件ID:', '0x' + testFrame[15].toString(16).padStart(2, '0'));
console.log('');

// 解析帧
console.log('2. 解析帧...');
const record = parseFrame(testFrame, config.protocol.fields, 1, config);

console.log('');
console.log('3. 解析结果:');
console.log('   帧序号:', record.frame_index);
console.log('   帧长度:', record.frame_length);
console.log('   时间戳:', record.timestamp);
console.log('   设备ID (原始):', record.deviceId);
console.log('   设备ID (Buffer?):', Buffer.isBuffer(record.deviceId));
console.log('   设备ID (格式化):', record.device_id);
console.log('   设备ID (hex):', record.deviceId_hex);
console.log('   消息类型:', record.messageType);
console.log('   事件ID:', record.eventId);
console.log('   CRC有效:', record.crc_valid);
console.log('');

// 验证设备ID
if (record.device_id && record.device_id.includes('DEADBEEF')) {
  console.log('✅ 设备ID解析正确！');
} else {
  console.log('❌ 设备ID解析失败！');
  console.log('   期望: 0xDEADBEEF');
  console.log('   实际:', record.device_id);
}

console.log('');
console.log('=== 测试完成 ===');
