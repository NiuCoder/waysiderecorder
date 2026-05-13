/**
 * 生成测试数据脚本
 * 生成包含不同日期的日志数据，用于测试时间筛选功能
 */

const DatabaseManager = require('../core/database/index.js');
const path = require('path');

// 数据库路径（与主程序一致）
const dbPath = path.join(__dirname, '..', 'data', 'wayside-recorder.db');

// 创建数据库管理器
const db = new DatabaseManager(dbPath);

try {
  // 初始化数据库
  db.initialize();
  console.log('数据库初始化成功');

  // 先插入文件记录
  const fileStmt = db.db.prepare(`
    INSERT INTO log_files (file_name, file_path, file_size, import_time, device_id, record_count)
    VALUES (@file_name, @file_path, @file_size, @import_time, @device_id, @record_count)
  `);

  const fileResult = fileStmt.run({
    file_name: 'test-data-2026.log',
    file_path: '/test/test-data-2026.log',
    file_size: 1024,
    import_time: new Date().toISOString(),
    device_id: '0x1A2B',
    record_count: 25,
  });

  const fileId = fileResult.lastInsertRowid;
  console.log(`插入测试文件记录，ID: ${fileId}`);

  // 生成测试数据
  const testData = generateTestData(fileId);
  console.log(`准备插入 ${testData.length} 条测试记录`);

  // 使用批量插入
  const inserted = db.insertRecords(testData);
  console.log(`成功插入 ${inserted} 条记录`);

  // 显示统计
  const stats = db.getStats();
  console.log('数据库统计:', stats);

  // 验证时间范围
  console.log('\n时间范围验证:');
  const allRecords = db.db.prepare('SELECT timestamp FROM log_records ORDER BY timestamp').all();
  console.log(`  最早: ${allRecords[0].timestamp}`);
  console.log(`  最晚: ${allRecords[allRecords.length - 1].timestamp}`);

} catch (error) {
  console.error('错误:', error);
} finally {
  db.close?.();
}

/**
 * 生成测试数据
 */
function generateTestData(fileId) {
  const records = [];

  // 日期范围：5月10日 到 5月14日
  const dates = [
    { date: '2026-05-10', desc: '5月10日（早于5月12日）' },
    { date: '2026-05-11', desc: '5月11日（早于5月12日）' },
    { date: '2026-05-12', desc: '5月12日（当天）' },
    { date: '2026-05-13', desc: '5月13日（晚于5月12日）' },
    { date: '2026-05-14', desc: '5月14日（晚于5月12日）' },
  ];

  const messageTypes = [0x01, 0x02, 0x03, 0x10, 0x20];
  const eventIds = [0x01, 0x02, 0x03, 0x04, 0x05];
  const deviceIds = ['0x1A2B', '0x3C4D', '0x5E6F', '0x7A8B', '0x9C0D'];

  let frameIndex = 1;

  dates.forEach(({ date, desc }) => {
    // 每天生成 5 条记录，分布在不同时间段
    for (let hour = 8; hour < 13; hour++) {
      const timestamp = new Date(`${date}T${String(hour).padStart(2, '0')}:${String((hour * 5) % 60).padStart(2, '0')}:00.000Z`);
      const deviceId = deviceIds[frameIndex % deviceIds.length];
      const msgType = messageTypes[frameIndex % messageTypes.length];
      const eventId = eventIds[frameIndex % eventIds.length];
      const payloadHex = 'AABBCCDDEEFF00112233445566778899';

      records.push({
        file_id: fileId,
        frame_index: frameIndex++,
        timestamp: timestamp.toISOString(),
        timestamp_raw: Math.floor(timestamp.getTime() / 1000),
        device_id: deviceId,
        device_id_raw: Buffer.from(deviceId.replace('0x', ''), 'hex'),
        message_type: msgType,
        message_type_name: `消息类型${msgType.toString(16).toUpperCase()}`,
        event_id: eventId,
        event_id_name: `事件${eventId}`,
        data_payload: Buffer.from(payloadHex, 'hex'),
        data_payload_hex: payloadHex,
        frame_length: 32,
        crc_type: 'CRC16',
        crc_expected: 0x1234,
        crc_actual: frameIndex % 7 === 0 ? 0x9999 : 0x1234,
        crc_valid: frameIndex % 7 === 0 ? 0 : 1,
        parse_status: 0,
        parse_error: null,
      });
    }
  });

  console.log('生成测试数据:');
  dates.forEach(d => {
    const count = records.filter(r => r.timestamp.startsWith(d.date)).length;
    console.log(`  ${d.desc}: ${count} 条`);
  });

  return records;
}
