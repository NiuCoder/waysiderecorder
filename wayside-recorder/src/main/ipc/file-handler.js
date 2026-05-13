/**
 * IPC 处理器 - 文件操作
 */

const { dialog } = require('electron');

/**
 * 打开单个文件选择对话框
 */
async function openFileDialog() {
  const result = await dialog.showOpenDialog({
    title: '选择日志文件',
    properties: ['openFile'],
    filters: [
      { name: '二进制日志文件', extensions: ['bin', 'log', 'dat', 'raw'] },
      { name: '所有文件', extensions: ['*'] },
    ],
  });

  if (result.canceled || result.filePaths.length === 0) {
    return { canceled: true, filePath: '' };
  }

  return {
    canceled: false,
    filePath: result.filePaths[0],
  };
}

/**
 * 打开多个文件选择对话框
 */
async function openFilesDialog() {
  const result = await dialog.showOpenDialog({
    title: '批量选择日志文件',
    properties: ['openFile', 'multiSelections'],
    filters: [
      { name: '二进制日志文件', extensions: ['bin', 'log', 'dat', 'raw'] },
      { name: '所有文件', extensions: ['*'] },
    ],
  });

  if (result.canceled || result.filePaths.length === 0) {
    return { canceled: true, filePaths: [] };
  }

  return {
    canceled: false,
    filePaths: result.filePaths,
  };
}

/**
 * 打开保存文件对话框
 */
async function saveFileDialog(defaultName = 'export.csv') {
  // 确保 defaultPath 是有效的字符串
  const fileName = (typeof defaultName === 'string' && defaultName.trim()) ? defaultName.trim() : 'export.csv';
  
  const result = await dialog.showSaveDialog({
    title: '保存导出文件',
    defaultPath: fileName,
    filters: [
      { name: 'CSV 文件', extensions: ['csv'] },
      { name: '所有文件', extensions: ['*'] },
    ],
  });

  if (result.canceled || !result.filePath) {
    return { canceled: true, filePath: '' };
  }

  return {
    canceled: false,
    filePath: result.filePath,
  };
}

module.exports = {
  openFileDialog,
  openFilesDialog,
  saveFileDialog,
};
