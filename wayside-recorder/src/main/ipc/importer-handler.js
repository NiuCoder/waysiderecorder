/**
 * 导入器 IPC 处理器
 * 
 * 处理渲染进程的日志文件导入请求
 */

const { ipcMain } = require('electron');
const path = require('path');
const { importFile, batchImportFiles } = require('../../../core/importer');

// 数据库实例（将在 init 中设置）
let db = null;
let mainWindow = null;

/**
 * 初始化导入器处理器
 * @param {Object} databaseInstance - 数据库实例
 * @param {BrowserWindow} window - 主窗口实例
 */
function init(databaseInstance, window) {
  db = databaseInstance;
  mainWindow = window;
  console.log('[Importer] 导入器处理器初始化完成');
}

/**
 * 注册 IPC 处理器
 */
function registerHandlers() {
  // 导入单个文件
  ipcMain.handle('importer:import-file', async (_event, filePath) => {
    try {
      console.log('[Importer] 开始导入文件:', filePath);
      
      if (!filePath) {
        throw new Error('文件路径不能为空');
      }
      
      // 检查文件是否存在
      const fs = require('fs');
      if (!fs.existsSync(filePath)) {
        throw new Error(`文件不存在: ${filePath}`);
      }
      
      // 导入文件（直接调用 core/importer 导出的函数）
      const result = await importFile(db, filePath, (progress) => {
        // 进度回调：通知渲染进程
        mainWindow?.webContents.send('import:progress', {
          filePath,
          ...progress
        });
      });
      
      console.log('[Importer] 文件导入成功:', result);
      
      // 通知渲染进程导入完成
      mainWindow?.webContents.send('import:complete', result);
      
      return result;
    } catch (error) {
      console.error('[Importer] 文件导入失败:', error);
      
      const errorResult = {
        success: false,
        fileName: filePath ? path.basename(filePath) : 'unknown',
        error: error.message
      };
      
      // 通知渲染进程导入失败
      mainWindow?.webContents.send('import:error', errorResult);
      
      return errorResult;
    }
  });
  
  // 导入多个文件
  ipcMain.handle('importer:import-files', async (_event, filePaths) => {
    try {
      console.log('[Importer] 开始批量导入文件:', filePaths);
      
      if (!filePaths || !Array.isArray(filePaths) || filePaths.length === 0) {
        throw new Error('文件路径列表不能为空');
      }
      
      // 批量导入（直接调用 core/importer 导出的函数）
      const result = await batchImportFiles(db, filePaths, (progress) => {
        // 进度回调：通知渲染进程
        mainWindow?.webContents.send('import:progress', progress);
      });
      
      console.log('[Importer] 批量导入完成:', result);
      
      // 通知渲染进程导入完成
      mainWindow?.webContents.send('import:complete', result);
      
      return result;
    } catch (error) {
      console.error('[Importer] 批量导入失败:', error);
      
      const errorResult = {
        success: false,
        error: error.message
      };
      
      // 通知渲染进程导入失败
      mainWindow?.webContents.send('import:error', errorResult);
      
      return errorResult;
    }
  });
  
  // 获取导入进度（预留接口）
  ipcMain.handle('importer:get-progress', async () => {
    return {
      success: true,
      data: {
        progress: 0,
        status: 'idle',
      },
    };
  });
  
  console.log('[Importer] IPC 处理器注册完成');
}

// 在 init 中调用 registerHandlers
function initAndRegister(databaseInstance, window) {
  init(databaseInstance, window);
  registerHandlers();
}

module.exports = {
  init: initAndRegister
};
