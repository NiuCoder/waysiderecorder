/**
 * 轨旁电子单元日志分析工具 - 主进程入口
 *
 * 功能职责：
 * - 应用生命周期管理（启动、退出）
 * - 原生窗口管理（创建、关闭、最小化）
 * - 文件系统对话框
 * - IPC 通信处理
 * - 后台任务调度
 */

const { app, BrowserWindow, ipcMain, dialog, Menu } = require('electron');
const path = require('path');

// 引入核心模块
const Database = require('../../core/database');
const ProtocolConfig = require('../../core/parser/config-loader');

// 引入 IPC 处理模块
const fileHandler = require('./ipc/file-handler');
const dbHandler = require('./ipc/db-handler');
const parserHandler = require('./ipc/parser-handler');
const importerHandler = require('./ipc/importer-handler');

// 全局变量
let mainWindow = null;
let db = null;

/**
 * 创建主窗口
 */
function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1024,
    minHeight: 700,
    title: '轨旁电子单元日志分析工具 v1.0',
    icon: path.join(__dirname, '../../assets/icons/icon.png'),
    webPreferences: {
      preload: path.join(__dirname, '../preload/preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
    show: false, // 等渲染完成后再显示
  });

  // 加载渲染进程页面
  mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'));

  // 窗口准备好后显示
  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
    console.log('[Main] 窗口已显示');
  });

  // 窗口关闭时清理
  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  // 创建应用菜单
  createMenu();
}

/**
 * 创建应用菜单
 */
function createMenu() {
  const template = [
    {
      label: '文件',
      submenu: [
        {
          label: '导入日志文件',
          accelerator: 'CmdOrCtrl+O',
          click: () => {
            mainWindow?.webContents.send('menu:import-file');
          },
        },
        {
          label: '批量导入',
          accelerator: 'CmdOrCtrl+Shift+O',
          click: () => {
            mainWindow?.webContents.send('menu:batch-import');
          },
        },
        { type: 'separator' },
        {
          label: '导出CSV',
          accelerator: 'CmdOrCtrl+E',
          click: () => {
            mainWindow?.webContents.send('menu:export-csv');
          },
        },
        { type: 'separator' },
        {
          label: '退出',
          accelerator: 'CmdOrCtrl+Q',
          click: () => app.quit(),
        },
      ],
    },
    {
      label: '视图',
      submenu: [
        { label: '重新加载', role: 'reload' },
        { label: '开发者工具', role: 'toggleDevTools' },
        { type: 'separator' },
        { label: '放大', role: 'zoomIn' },
        { label: '缩小', role: 'zoomOut' },
        { label: '重置缩放', role: 'resetZoom' },
        { type: 'separator' },
        { label: '全屏', role: 'togglefullscreen' },
      ],
    },
    {
      label: '工具',
      submenu: [
        {
          label: '清空数据库',
          click: async () => {
            const result = await dialog.showMessageBox(mainWindow, {
              type: 'warning',
              buttons: ['取消', '确认清空'],
              defaultId: 0,
              title: '警告',
              message: '确定要清空所有日志记录吗？此操作不可恢复！',
            });
            if (result.response === 1) {
              if (db) {
                db.clearAllRecords();
                mainWindow?.webContents.send('db:cleared');
              }
            }
          },
        },
      ],
    },
    {
      label: '帮助',
      submenu: [
        {
          label: '关于',
          click: () => {
            dialog.showMessageBox(mainWindow, {
              type: 'info',
              title: '关于',
              message: '轨旁电子单元日志分析工具 v1.0',
              detail: '用于导入、解析、查询和展示轨旁电子单元二进制日志文件\n\n适用于铁路信号系统维护和故障诊断',
            });
          },
        },
      ],
    },
  ];

  const menu = Menu.buildFromTemplate(template);
  Menu.setApplicationMenu(menu);
}

/**
 * 初始化数据库
 */
function initDatabase() {
  try {
    const userDataPath = app.getPath('userData');
    const dbPath = path.join(userDataPath, 'wayside-recorder.db');

    console.log('[Main] 数据库路径:', dbPath);

    db = new Database(dbPath);
    db.initialize();

    console.log('[Main] 数据库初始化完成');

    // 初始化协议配置加载器
    ProtocolConfig.initConfigLoader(db);

    // 暴露数据库实例给 IPC 处理器
    dbHandler.setDatabase(db);

    return db;
  } catch (error) {
    console.error('[Main] 数据库初始化失败:', error);
    throw error;
  }
}

/**
 * 注册 IPC 处理器
 */
function registerIpcHandlers() {
  // 文件操作
  ipcMain.handle('dialog:open-file', fileHandler.openFileDialog);
  ipcMain.handle('dialog:open-files', fileHandler.openFilesDialog);
  ipcMain.handle('dialog:save-file', fileHandler.saveFileDialog);

  // 数据库操作 - 正确传递参数
  ipcMain.handle('db:get-files', async () => {
    return dbHandler.getFiles();
  });
  ipcMain.handle('db:get-file-by-id', async (_event, id) => {
    return dbHandler.getFileById(id);
  });
  ipcMain.handle('db:delete-file', async (_event, id) => {
    return dbHandler.deleteFile(id);
  });
  ipcMain.handle('db:get-records', async (_event, params) => {
    return dbHandler.getRecords(params);
  });
  ipcMain.handle('db:get-record-by-id', async (_event, id) => {
    return dbHandler.getRecordById(id);
  });
  ipcMain.handle('db:get-dict-message-types', async () => {
    return dbHandler.getMessageTypes();
  });
  ipcMain.handle('db:get-dict-event-ids', async () => {
    return dbHandler.getEventIds();
  });
  ipcMain.handle('db:get-config', async (_event, key) => {
    return dbHandler.getConfig(key);
  });
  ipcMain.handle('db:set-config', async (_event, key, value) => {
    return dbHandler.setConfig(key, value);
  });
  ipcMain.handle('db:get-stats', async () => {
    return dbHandler.getStats();
  });
  ipcMain.handle('db:get-time-range', async (_event, fileId) => {
    return dbHandler.getTimeRange(fileId);
  });

  // 解析器操作 - 正确传递参数
  ipcMain.handle('parser:get-configs', async () => {
    return parserHandler.getConfigs();
  });
  ipcMain.handle('parser:get-config-detail', async (_event, configName) => {
    return parserHandler.getConfigDetail(configName);
  });
  ipcMain.handle('parser:get-current-config', async () => {
    return parserHandler.getCurrentConfig();
  });
  ipcMain.handle('parser:set-current-config', async (_event, configName) => {
    return parserHandler.setCurrentConfig(configName);
  });
  ipcMain.handle('parser:validate-config', async (_event, configName) => {
    return parserHandler.validateConfig(configName);
  });
  ipcMain.handle('parser:reload-configs', async () => {
    return parserHandler.reloadConfigs();
  });

  // 导出操作
  ipcMain.handle('exporter:export-csv', async (_event, params) => {
    return parserHandler.exportCsv(params);
  });

  console.log('[Main] IPC 处理器注册完成');
}

/**
 * 应用就绪事件
 */
app.whenReady().then(async () => {
  console.log('[Main] 应用启动中...');

  try {
    // 初始化数据库
    initDatabase();

    // 注册 IPC 处理器
    registerIpcHandlers();

    // 创建主窗口
    createWindow();
    
    // 初始化导入器处理器（需要 mainWindow 实例）
    importerHandler.init(db, mainWindow);

    console.log('[Main] 应用启动完成');
  } catch (error) {
    console.error('[Main] 应用启动失败:', error);
    dialog.showErrorBox('启动错误', `应用启动失败：${error.message}`);
    app.quit();
  }
});

/**
 * 所有窗口关闭事件
 */
app.on('window-all-closed', () => {
  console.log('[Main] 所有窗口已关闭');
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

/**
 * macOS 激活事件
 */
app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});

/**
 * 应用退出前清理
 */
app.on('before-quit', () => {
  console.log('[Main] 应用即将退出，正在清理...');
  if (db) {
    db.close();
    console.log('[Main] 数据库已关闭');
  }
});

/**
 * 未捕获的异常处理
 */
process.on('uncaughtException', (error) => {
  console.error('[Main] 未捕获的异常:', error);
  dialog.showErrorBox('运行时错误', `发生未处理的错误：${error.message}`);
});

process.on('unhandledRejection', (reason) => {
  console.error('[Main] 未处理的 Promise 拒绝:', reason);
});
