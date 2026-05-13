#!/usr/bin/env node

/**
 * Validate protocol JSON files under config/protocols.
 */

const fs = require('fs');
const path = require('path');

const configDir = path.join(__dirname, '..', 'config', 'protocols');

function validateProtocolConfig(config, fileName) {
  const errors = [];
  const protocol = config.protocol;

  if (!protocol) {
    errors.push('missing protocol');
    return errors;
  }

  if (!protocol.name) errors.push('missing protocol.name');
  if (!protocol.version) errors.push('missing protocol.version');
  if (!protocol.frame) errors.push('missing protocol.frame');
  if (!Array.isArray(protocol.fields) || protocol.fields.length === 0) {
    errors.push('protocol.fields must be a non-empty array');
  }

  if (protocol.frame) {
    if (!Array.isArray(protocol.frame.syncBytes) || protocol.frame.syncBytes.length === 0) {
      errors.push('protocol.frame.syncBytes must be a non-empty array');
    }

    const lengthField = protocol.frame.lengthField;
    if (!lengthField) {
      errors.push('missing protocol.frame.lengthField');
    } else {
      if (typeof lengthField.offset !== 'number') errors.push('protocol.frame.lengthField.offset must be a number');
      if (![1, 2, 4].includes(lengthField.length)) errors.push('protocol.frame.lengthField.length must be 1, 2, or 4');
    }
  }

  if (Array.isArray(protocol.fields)) {
    protocol.fields.forEach((field, index) => {
      const label = `${fileName}: field[${index}]`;
      if (!field.name) errors.push(`${label} missing name`);
      if (!field.type) errors.push(`${label} missing type`);
      if (field.offset === undefined) errors.push(`${label} missing offset`);
      if (field.length === undefined && field.type !== 'skip') errors.push(`${label} missing length`);
    });
  }

  return errors;
}

function main() {
  if (!fs.existsSync(configDir)) {
    console.error(`Config directory not found: ${configDir}`);
    process.exit(1);
  }

  const files = fs.readdirSync(configDir).filter(file => file.endsWith('.json'));
  if (files.length === 0) {
    console.error(`No protocol config files found in ${configDir}`);
    process.exit(1);
  }

  let errorCount = 0;

  for (const file of files) {
    const filePath = path.join(configDir, file);

    try {
      const config = JSON.parse(fs.readFileSync(filePath, 'utf8'));
      const errors = validateProtocolConfig(config, file);

      if (errors.length > 0) {
        errorCount += errors.length;
        console.error(`${file}: invalid`);
        errors.forEach(error => console.error(`  - ${error}`));
      } else {
        console.log(`${file}: valid`);
      }
    } catch (error) {
      errorCount++;
      console.error(`${file}: ${error.message}`);
    }
  }

  if (errorCount > 0) {
    console.error(`Validation failed with ${errorCount} error(s).`);
    process.exit(1);
  }

  console.log(`Validated ${files.length} protocol config file(s).`);
}

main();
