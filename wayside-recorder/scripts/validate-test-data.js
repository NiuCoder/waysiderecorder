#!/usr/bin/env node

/**
 * 测试数据验证脚本
 * 验证生成的二进制测试文件是否符合 CTCS-LEU-Test v1.0.0 协议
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

// BCD 解码函数
function fromBCD(buffer) {
  let str = '';
  for (let i = 0; i < buffer.length; i++) {
    const high = (buffer[i] >> 4) & 0x0F;
    const low = buffer[i] & 0x0F;
    str += high.toString(16) + low.toString(16);
  }
  return str;
}

// 解析单个帧
function parseFrame(buffer, offset = 0) {
  if (buffer.length - offset < 50) {
    throw new Error(`帧数据不完整：需要 50 字节，但只有 ${buffer.length - offset} 字节`);
  }
  
  const frame = buffer.slice(offset, offset + 50);
  
  // 1. 同步字
  const sync = frame.readUInt16BE(0);
  
  // 2. 帧长度
  const frameLength = frame.readUInt16BE(2);
  
  // 3. 时间戳 (BCD格式)
  const timestampBcd = frame.slice(4, 10);
  const timestampStr = fromBCD(timestampBcd);
  
  // 4. 设备ID
  const deviceId = frame.readUInt32BE(10);
  
  // 5. 消息类型
  const messageType = frame.readUInt8(14);
  
  // 6. 事件ID
  const eventId = frame.readUInt8(15);
  
  // 7. 数据负载
  const dataPayload = frame.slice(16, 48);
  
  // 8. CRC16
  const crc = frame.readUInt16BE(48);
  
  // 验证CRC
  const calculatedCrc = crc16Modbus(frame.slice(0, 48));
  const crcValid = crc === calculatedCrc;
  
  return {
    offset,
    sync: '0x' + sync.toString(16).padStart(4, '0'),
    frameLength,
    timestamp: timestampStr,
    deviceId: '0x' + deviceId.toString(16).padStart(8, '0'),
    messageType: '0x' + messageType.toString(16).padStart(2, '0'),
    eventId: '0x' + eventId.toString(16).padStart(2, '0'),
    dataPayload: dataPayload.toString('hex'),
    crc: '0x' + crc.toString(16).padStart(4, '0'),
    calculatedCrc: '0x' + calculatedCrc.toString(16).padStart(4, '0'),
    crcValid,
    valid: sync === 0xAA55 && frameLength === 50 && crcValid
  };
}

// 验证测试数据文件
function validateTestFile(filePath, maxFrames = 0) {
  console.log(`正在验证测试数据文件: ${filePath}`);
  console.log('');
  
  // 检查文件是否存在
  if (!fs.existsSync(filePath)) {
    console.error(`❌ 文件不存在: ${filePath}`);
    process.exit(1);
  }
  
  // 读取文件
  const buffer = fs.readFileSync(filePath);
  const fileSize = buffer.length;
  
  console.log(`📊 文件信息:`);
  console.log(`   文件大小: ${(fileSize / 1024).toFixed(2)} KB`);
  console.log(`   总字节数: ${fileSize} 字节`);
  
  // 检查文件大小是否是50的倍数
  if (fileSize % 50 !== 0) {
    console.warn(`⚠️  警告: 文件大小 (${fileSize}) 不是 50 的倍数，可能有损坏的帧`);
  }
  
  const totalFrames = Math.floor(fileSize / 50);
  const framesToCheck = maxFrames > 0 ? Math.min(maxFrames, totalFrames) : totalFrames;
  
  console.log(`   总帧数: ${totalFrames}`);
  console.log(`   将验证前 ${framesToCheck} 帧`);
  console.log('');
  
  // 验证每一帧
  let validFrames = 0;
  let invalidFrames = 0;
  const errors = [];
  
  console.log(`🔍 开始验证帧...`);
  console.log('');
  
  for (let i = 0; i < framesToCheck; i++) {
    const offset = i * 50;
    
    try {
      const frameInfo = parseFrame(buffer, offset);
      
      if (frameInfo.valid) {
        validFrames++;
        
        // 显示前5帧的详细信息
        if (i < 5) {
          console.log(`✅ 帧 #${i + 1} (偏移 ${offset}):`);
          console.log(`   同步字: ${frameInfo.sync}`);
          console.log(`   帧长度: ${frameInfo.frameLength} 字节`);
          console.log(`   时间戳: ${frameInfo.timestamp}`);
          console.log(`   设备ID: ${frameInfo.deviceId}`);
          console.log(`   消息类型: ${frameInfo.messageType}`);
          console.log(`   事件ID: ${frameInfo.eventId}`);
          console.log(`   CRC: ${frameInfo.crc} (计算值: ${frameInfo.calculatedCrc}) ✓`);
          console.log('');
        }
      } else {
        invalidFrames++;
        const error = `帧 #${i + 1}: 同步字或帧长度不正确`;
        errors.push(error);
        console.error(`❌ ${error}`);
      }
      
    } catch (error) {
      invalidFrames++;
      errors.push(`帧 #${i + 1}: ${error.message}`);
      console.error(`❌ 帧 #${i + 1}: ${error.message}`);
    }
    
    // 进度显示
    if ((i + 1) % 10 === 0 || i === framesToCheck - 1) {
      console.log(`   进度: ${i + 1}/${framesToCheck} 帧已验证`);
    }
  }
  
  console.log('');
  console.log('='.repeat(60));
  console.log('📈 验证结果统计:');
  console.log('='.repeat(60));
  console.log(`   总帧数: ${totalFrames}`);
  console.log(`   已验证: ${framesToCheck}`);
  console.log(`   ✅ 有效帧: ${validFrames} (${(validFrames / framesToCheck * 100).toFixed(2)}%)`);
  console.log(`   ❌ 无效帧: ${invalidFrames} (${(invalidFrames / framesToCheck * 100).toFixed(2)}%)`);
  console.log('');
  
  if (errors.length > 0 && invalidFrames > 0) {
    console.log('⚠️  错误详情 (前10个):');
    errors.slice(0, 10).forEach((error, idx) => {
      console.log(`   ${idx + 1}. ${error}`);
    });
    if (errors.length > 10) {
      console.log(`   ... 还有 ${errors.length - 10} 个错误未显示`);
    }
    console.log('');
  }
  
  // 最终判断
  if (invalidFrames === 0) {
    console.log('🎉 验证通过！所有帧都符合 CTCS-LEU-Test v1.0.0 协议');
    console.log('');
    console.log('💡 可以使用此测试文件进行功能测试');
    return true;
  } else if (validFrames > invalidFrames) {
    console.warn(`⚠️  验证完成：大部分帧有效 (${validFrames}/${framesToCheck})，但存在 ${invalidFrames} 个无效帧`);
    console.warn('   建议重新生成测试数据');
    return false;
  } else {
    console.error(`❌ 验证失败：大部分帧无效 (${invalidFrames}/${framesToCheck})`);
    console.error('   请检查生成脚本或协议配置');
    return false;
  }
}

// 主函数
function main() {
  const args = process.argv.slice(2);
  
  if (args.length === 0) {
    console.log('使用方法:');
    console.log('  node validate-test-data.js <测试数据文件> [最大验证帧数]');
    console.log('');
    console.log('示例:');
    console.log('  node validate-test-data.js test/test-data.bin');
    console.log('  node validate-test-data.js test/test-data.bin 50');
    console.log('');
    console.log('提示: 如果不指定最大验证帧数，将验证所有帧');
    process.exit(0);
  }
  
  const filePath = args[0];
  const maxFrames = parseInt(args[1]) || 0;
  
  try {
    const isValid = validateTestFile(filePath, maxFrames);
    process.exit(isValid ? 0 : 1);
  } catch (error) {
    console.error('❌ 验证过程中发生错误:', error.message);
    console.error(error.stack);
    process.exit(1);
  }
}

// 如果直接运行此脚本
if (require.main === module) {
  main();
}

module.exports = {
  parseFrame,
  validateTestFile,
  crc16Modbus,
  fromBCD
};
