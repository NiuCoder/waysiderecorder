/**
 * 辅助函数工具集
 */

/**
 * 初始化 Lucide 图标
 */
export function initLucideIcons() {
  if (window.lucide) {
    window.lucide.createIcons();
  }
}

/**
 * 格式化十六进制字符串显示
 * @param {Buffer|Uint8Array|number[]} bytes
 * @param {number} maxBytes - 最大显示字节数
 * @returns {string}
 */
export function formatHex(bytes, maxBytes = 8) {
  if (!bytes) return '';

  let hex = '';
  const length = Math.min(bytes.length, maxBytes);

  for (let i = 0; i < length; i++) {
    hex += bytes[i].toString(16).padStart(2, '0').toUpperCase() + ' ';
  }

  if (bytes.length > maxBytes) {
    hex += '...';
  }

  return hex.trim();
}

/**
 * 格式化时间戳
 * @param {string} isoString - ISO 8601 格式的时间字符串
 * @returns {string}
 */
export function formatTimestamp(isoString) {
  if (!isoString) return '-';

  try {
    const date = new Date(isoString);
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    const seconds = String(date.getSeconds()).padStart(2, '0');

    return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
  } catch (error) {
    return isoString;
  }
}

/**
 * 格式化文件大小
 * @param {number} bytes
 * @returns {string}
 */
export function formatFileSize(bytes) {
  if (bytes === 0) return '0 B';

  const units = ['B', 'KB', 'MB', 'GB'];
  const k = 1024;
  const i = Math.floor(Math.log(bytes) / Math.log(k));

  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + units[i];
}

/**
 * 防抖函数
 * @param {Function} func
 * @param {number} wait - 等待时间（毫秒）
 * @returns {Function}
 */
export function debounce(func, wait) {
  let timeout;

  return function executedFunction(...args) {
    const later = () => {
      clearTimeout(timeout);
      func(...args);
    };

    clearTimeout(timeout);
    timeout = setTimeout(later, wait);
  };
}

/**
 * 节流函数
 * @param {Function} func
 * @param {number} limit - 限制时间（毫秒）
 * @returns {Function}
 */
export function throttle(func, limit) {
  let inThrottle;

  return function executedFunction(...args) {
    if (!inThrottle) {
      func(...args);
      inThrottle = true;
      setTimeout(() => (inThrottle = false), limit);
    }
  };
}

/**
 * 深拷贝对象
 * @param {Object} obj
 * @returns {Object}
 */
export function deepClone(obj) {
  if (obj === null || typeof obj !== 'object') return obj;
  if (obj instanceof Date) return new Date(obj.getTime());
  if (obj instanceof Array) return obj.map(item => deepClone(item));

  const cloned = {};
  for (const key in obj) {
    if (Object.prototype.hasOwnProperty.call(obj, key)) {
      cloned[key] = deepClone(obj[key]);
    }
  }
  return cloned;
}

/**
 * 生成十六进制查看器的 HTML
 * @param {Buffer|Uint8Array|number[]} bytes
 * @returns {string}
 */
export function generateHexViewer(bytes) {
  if (!bytes || bytes.length === 0) {
    return '<pre class="hex-content">(空数据)</pre>';
  }

  const bytesPerLine = 16;
  let html = '<pre class="hex-content">';

  for (let offset = 0; offset < bytes.length; offset += bytesPerLine) {
    // 偏移量
    html += `<span class="hex-offset">${offset.toString(16).padStart(4, '0').toUpperCase()}</span>`;

    // 十六进制字节
    let hexPart = '';
    let asciiPart = '';

    for (let i = 0; i < bytesPerLine; i++) {
      const index = offset + i;

      if (index < bytes.length) {
        const byte = bytes[index];
        hexPart += byte.toString(16).padStart(2, '0').toUpperCase() + ' ';

        // ASCII 可打印字符
        if (byte >= 32 && byte <= 126) {
          asciiPart += String.fromCharCode(byte);
        } else {
          asciiPart += '.';
        }

        // 在第8字节后添加额外空格
        if (i === 7) {
          hexPart += ' ';
        }
      } else {
        hexPart += '   ';
        if (i === 7) {
          hexPart += ' ';
        }
      }
    }

    html += `<span class="hex-bytes">${hexPart}</span>`;
    html += `<span class="hex-ascii">${escapeHtml(asciiPart)}</span>`;
    html += '\n';
  }

  html += '</pre>';
  return html;
}

/**
 * HTML 转义
 * @param {string} text
 * @returns {string}
 */
export function escapeHtml(text) {
  if (!text) return '';
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

/**
 * 格式化设备ID
 * @param {string|number} deviceId
 * @returns {string}
 */
export function formatDeviceId(deviceId) {
  if (!deviceId) return '-';
  if (typeof deviceId === 'number') {
    return '0x' + deviceId.toString(16).toUpperCase().padStart(4, '0');
  }
  return deviceId.startsWith('0x') ? deviceId.toUpperCase() : '0x' + deviceId.toUpperCase();
}

/**
 * 格式化消息类型名称
 * @param {number} type
 * @param {string} name
 * @returns {string}
 */
export function formatMessageType(type, name) {
  if (name) return name;
  return type ? `类型 0x${type.toString(16).toUpperCase()}` : '-';
}

/**
 * 获取事件严重级别对应的 CSS 类
 * @param {string} severity
 * @returns {string}
 */
export function getSeverityClass(severity) {
  const map = {
    info: 'severity-info',
    warning: 'severity-warning',
    error: 'severity-error',
    critical: 'severity-critical',
  };
  return map[severity] || 'severity-info';
}

/**
 * 验证时间格式
 * @param {string} dateString
 * @returns {boolean}
 */
export function isValidDate(dateString) {
  if (!dateString) return false;
  const date = new Date(dateString);
  return date instanceof Date && !isNaN(date.getTime());
}

/**
 * 等待指定时间
 * @param {number} ms
 * @returns {Promise<void>}
 */
export function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * 数组分块
 * @param {Array} array
 * @param {number} size
 * @returns {Array[]}
 */
export function chunk(array, size) {
  const chunks = [];
  for (let i = 0; i < array.length; i += size) {
    chunks.push(array.slice(i, i + size));
  }
  return chunks;
}
