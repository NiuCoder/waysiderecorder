#!/usr/bin/env node

/**
 * 配置加载测试脚本
 */

const Database = require('./core/database');
const configLoader = require('./core/parser/config-loader');
const path = require('path');
const fs = require('fs');

console.log('=== 配置加载测试 ===\n');

try {
  // 1. 创建临时数据库
  console.log('1. 创建测试数据库...');
  const testDbPath = path.join(__dirname, 'test-config-loader.db');
  
  // 删除已存在的测试数据库
  if (fs.existsSync(testDbPath)) {
    fs.unlinkSync(testDbPath);
  }
  
  const db = new Database(testDbPath);
  db.initialize();
  console.log('   ✅ 数据库创建成功\n');
  
  // 2. 初始化配置加载器
  console.log('2. 初始化配置加载器...');
  configLoader.initConfigLoader(db);
  console.log('   ✅ 配置加载器初始化成功\n');
  
  // 3. 获取所有配置
  console.log('3. 获取所有配置:');
  const configs = configLoader.getConfigs();
  console.log(`   找到 ${configs.length} 个配置:`);
  configs.forEach(config => {
    console.log(`   - ${config.name} (v${config.version})`);
    console.log(`     ${config.description}`);
  });
  console.log('');
  
  // 4. 获取当前配置
  console.log('4. 获取当前配置:');
  const currentConfigName = configLoader.getCurrentConfig();
  console.log(`   当前配置: ${currentConfigName || '无'}\n`);
  
  // 5. 获取当前配置详情
  console.log('5. 获取当前配置详情:');
  const currentConfig = configLoader.getCurrentConfigDetail();
  if (currentConfig) {
    console.log('   ✅ 找到当前配置:');
    console.log(`   协议名称: ${currentConfig.protocol?.name}`);
    console.log(`   协议版本: ${currentConfig.protocol?.version}`);
    console.log(`   字段数量: ${currentConfig.protocol?.fields?.length || 0}`);
    console.log(`   CRC类型: ${currentConfig.protocol?.crc?.type}`);
    console.log('');
  } else {
    console.log('   ❌ 未找到当前配置\n');
  }
  
  // 6. 验证配置
  console.log('6. 验证当前配置:');
  const validation = configLoader.validateConfig(currentConfigName);
  console.log(`   验证结果: ${validation.valid ? '✅ 有效' : '❌ 无效'}`);
  if (validation.errors.length > 0) {
    console.log('   错误列表:');
    validation.errors.forEach(error => {
      console.log(`   - ${error}`);
    });
  }
  console.log('');
  
  // 清理
  console.log('7. 清理测试数据库...');
  db.close();
  if (fs.existsSync(testDbPath)) {
    fs.unlinkSync(testDbPath);
  }
  console.log('   ✅ 清理完成\n');
  
  console.log('=== 测试完成 ===');
  
  if (currentConfig) {
    console.log('\n✅ 配置加载功能正常！');
    process.exit(0);
  } else {
    console.log('\n❌ 配置加载失败：未找到有效配置');
    process.exit(1);
  }
  
} catch (error) {
  console.error('\n❌ 测试失败:', error);
  console.error(error.stack);
  process.exit(1);
}
