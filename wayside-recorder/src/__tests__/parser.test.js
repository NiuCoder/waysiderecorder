const path = require('path');
const fs = require('fs');
const crc = require('crc');
const {
  parseFrame,
  parseBinaryFile,
  verifyCRC,
} = require('../../core/parser');

const config = require('../../config/protocols/ctcs-leu-v1.json');

function createTestFrame(timestampYear = 0x26) {
  const frame = Buffer.alloc(50);

  frame.writeUInt16BE(0xAA55, 0);
  frame.writeUInt16BE(50, 2);
  frame[4] = timestampYear;
  frame[5] = 0x05;
  frame[6] = 0x12;
  frame[7] = 0x10;
  frame[8] = 0x30;
  frame[9] = 0x00;
  frame[10] = 0xDE;
  frame[11] = 0xAD;
  frame[12] = 0xBE;
  frame[13] = 0xEF;
  frame[14] = 0x01;
  frame[15] = 0x02;

  for (let i = 16; i < 48; i++) {
    frame[i] = i - 16;
  }

  frame.writeUInt16BE(crc.crc16modbus(frame.slice(0, 48)), 48);
  return frame;
}

describe('binary parser', () => {
  test('parses configured fields and validates CRC', () => {
    const frame = createTestFrame();
    const record = parseFrame(frame, config.protocol.fields, 1, config);

    expect(record.frame_index).toBe(1);
    expect(record.frame_length).toBe(50);
    expect(record.device_id).toBe('0xDEADBEEF');
    expect(record.messageType).toBe(1);
    expect(record.eventId).toBe(2);
    expect(record.data_payload_hex.split(' ')).toHaveLength(32);
    expect(verifyCRC(frame, config.protocol.crc)).toBe(true);
  });

  test('parses a binary file with one valid frame', () => {
    const tempPath = path.join(__dirname, 'tmp-parser-frame.bin');
    fs.writeFileSync(tempPath, createTestFrame());

    try {
      const result = parseBinaryFile(tempPath, config);

      expect(result.records).toHaveLength(1);
      expect(result.errors).toHaveLength(0);
      expect(result.stats.totalFrames).toBe(1);
      expect(result.stats.crcFailedCount).toBe(0);
    } finally {
      fs.rmSync(tempPath, { force: true });
    }
  });
});
