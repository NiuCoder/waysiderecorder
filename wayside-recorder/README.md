# 轨旁电子单元日志分析工具

> Wayside Recorder - 铁路轨旁电子单元二进制日志分析工具

## 项目简介

本工具是一款跨平台桌面应用程序，用于导入、解析、查询和展示轨旁电子单元（Trackside Electronic Unit）的二进制日志文件，帮助铁路信号工程师快速定位问题、分析设备运行状态。

## 功能特性

### 核心功能
- **二进制日志导入**：支持单文件和批量导入（拖拽/按钮选择）
- **可配置协议解析**：通过 JSON 配置文件定义协议格式，适应不同厂商设备
- **多条件筛选**：支持时间范围、设备ID、消息类型、事件标识组合筛选
- **分页展示**：默认每页50条，支持自定义每页条数
- **记录详情**：双击行查看完整数据载荷（十六进制+ASCII）
- **CSV导出**：筛选结果可导出为 CSV 文件
- **CRC校验**：支持 CRC8/CRC16 校验，校验失败记录标记显示

### 技术特性
- SQLite 本地数据库，零配置、文件化存储
- Electron 跨平台桌面框架
- Web 技术栈（HTML/CSS/JavaScript），界面美观现代
- 支持生成 Windows、macOS、Linux 安装包

## 系统要求

- **操作系统**：Windows 10 / Windows 11、macOS、Linux x64
- **内存**：建议 4GB 以上
- **磁盘空间**：约 200MB

## 安装部署

### 方式一：使用预编译包（推荐）

1. 进入 GitHub Actions 或 GitHub Releases 下载最新安装包：
   - Windows：`Wayside Recorder Setup *.exe`
   - macOS：`Wayside Recorder-*.dmg`（首阶段为未签名 DMG）
   - Linux：`Wayside Recorder-*.AppImage`
2. Windows 双击安装包即可安装；macOS 首次运行未签名 DMG 时可能需要在系统安全设置中手动放行；Linux 需要为 AppImage 添加可执行权限后运行。
3. `main` 分支每次推送都会自动生成三端构建产物；推送 `vX.Y.Z` 标签时，产物会同步发布到 GitHub Releases。

### 方式二：使用 GitHub Actions 自动构建

仓库根目录内置了 `.github/workflows/desktop-build.yml`：

- 推送到 `main`：自动执行校验并生成 Windows / macOS / Linux 安装包，上传到 Actions artifacts
- 推送 `v*` 标签：在生成 artifacts 的同时，将安装包上传到对应 GitHub Release
- 手动触发：支持在 Actions 页面通过 `workflow_dispatch` 手动执行

### 方式三：从源码构建

#### 环境准备

1. 安装 Node.js 20.x LTS
   - 下载地址：https://nodejs.org/
   - 安装后验证：`node --version`

2. 安装 Git（可选）
   - 下载地址：https://git-scm.com/

#### 构建步骤

```bash
# 克隆或下载源码

# 进入项目目录
cd wayside-recorder

# 安装依赖
npm install

# 开发模式运行（调试用）
npm run dev

# 构建 Windows 安装包
npm run make:win

# 构建 macOS 安装包
npm run make:mac

# 构建 Linux AppImage
npx electron-builder --linux AppImage

# 构建输出目录：dist/
```

#### 注意事项

- `better-sqlite3` 是原生模块，需要在安装后重新编译：
  ```bash
  npm install
  npm rebuild
  ```

- 如果使用 Electron Builder 打包遇到问题，可以尝试：
  ```bash
  npm install --build-from-source
  ```

## 使用指南

### 1. 导入日志文件

- 点击工具栏「导入文件」按钮，或使用快捷键 `Ctrl+O`
- 支持拖拽文件到窗口导入
- 批量导入：点击「批量导入」按钮，选择多个文件

### 2. 筛选日志

- 设置时间范围、设备ID、消息类型、事件标识等筛选条件
- 点击「查询」按钮或直接按回车执行筛选
- 点击「重置」按钮清除所有筛选条件
- 可勾选「仅显示CRC校验失败」查看异常记录

### 3. 查看详情

- 双击日志列表中的任意行，打开详情弹窗
- 详情页显示完整的时间、设备ID、消息类型、事件标识
- 下方显示数据载荷的十六进制和 ASCII 视图
- CRC 校验结果和期望/实际值

### 4. 导出数据

- 点击「导出CSV」按钮，将当前筛选结果导出
- 选择保存位置和文件名

### 5. 配置管理

- 点击工具栏「配置」按钮，打开协议配置管理
- 可切换不同的协议配置文件
- 协议配置文件位于 `config/protocols/` 目录

## 协议配置说明

工具使用 JSON 格式的协议配置文件。详细配置说明请参考 [docs/协议配置说明.md](docs/协议配置说明.md)。

### 快速配置示例

```json
{
  "protocol": {
    "name": "My-Device",
    "version": "1.0.0",
    "frame": {
      "syncBytes": [0xAA, 0x55],
      "maxFrameLength": 1024,
      "lengthField": {
        "offset": 2,
        "length": 2,
        "endian": "big"
      }
    },
    "fields": [
      { "name": "sync", "offset": 0, "length": 2, "type": "bytes" },
      { "name": "frameLength", "offset": 2, "length": 2, "type": "uint16", "endian": "big" },
      { "name": "timestamp", "offset": 4, "length": 6, "type": "bcd", "format": "YYMMDDhhmmss" },
      { "name": "deviceId", "offset": 10, "length": 4, "type": "bytes" },
      { "name": "messageType", "offset": 14, "length": 1, "type": "uint8" },
      { "name": "eventId", "offset": 15, "length": 1, "type": "uint8" }
    ],
    "crc": {
      "algorithm": "CRC16_MODBUS",
      "length": 2
    }
  }
}
```

## 快捷键

| 快捷键 | 功能 |
|--------|------|
| `Ctrl+O` | 导入文件 |
| `Ctrl+Shift+O` | 批量导入 |
| `Ctrl+E` | 导出CSV |
| `Ctrl+F` | 聚焦筛选框 |
| `Esc` | 关闭弹窗 |

## 数据目录

应用数据默认存储在系统用户目录下：

```
Windows: %APPDATA%/wayside-recorder/
macOS: ~/Library/Application Support/wayside-recorder/
Linux: ~/.config/wayside-recorder/
```

## 常见问题

### Q: 导入文件时报错"未找到有效的协议配置"
A: 请先在「配置管理」中设置协议配置。首次使用时会自动创建默认配置。

### Q: 解析结果显示乱码或时间不正确
A: 可能是协议配置不正确。请检查协议配置文件中的同步字、时间格式、字段偏移等设置是否与实际文件格式匹配。

### Q: 大文件导入很慢
A: 工具会显示导入进度。对于超大文件（>100MB），建议耐心等待。后续版本会优化导入性能。

## 技术架构

```
┌──────────────────────────────────────────────────────────────┐
│                    渲染进程 (Renderer Process)                │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐  │
│  │ UI组件层  │  │ 状态管理  │  │ 工具函数  │  │ 样式层    │  │
│  └──────────┘  └──────────┘  └──────────┘  └──────────┘  │
├──────────────────────────────────────────────────────────────┤
│                    IPC 通信层                                │
├──────────────────────────────────────────────────────────────┤
│                    主进程 (Main Process)                     │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐                    │
│  │ 窗口管理  │  │ 文件对话框 │  │ 菜单管理  │                    │
│  └──────────┘  └──────────┘  └──────────┘                    │
│  ┌──────────────────────────────────────────────────────┐   │
│  │ 核心业务：文件导入 | 二进制解析器 | 数据库访问层       │   │
│  └──────────────────────────────────────────────────────┘   │
├──────────────────────────────────────────────────────────────┤
│  SQLite (wayside-recorder.db)  |  JSON 协议配置             │
└──────────────────────────────────────────────────────────────┘
```

## 开发指南

详细开发指南请参考 [docs/开发者指南.md](docs/开发者指南.md)。

## 许可证

MIT License

## 联系方式

如有问题或建议，请通过以下方式联系：

- 提交 Issue：https://github.com/your-repo/issues
- 邮箱：support@wayside.cn
