const fs = require('fs');
const path = require('path');
const axios = require('axios');

// 配置：Swagger JSON 地址（支持本地文件路径或远程 URL）
// const SWAGGER_SOURCE = 'https://petstore.swagger.io/v2/swagger.json'; // 示例：PetStore 的 Swagger 文档
const SWAGGER_SOURCE = './swagger.json';
const OUTPUT_FILE = path.resolve(__dirname, 'api-types.d.ts'); // 输出的 TS 类型文件

// Swagger 类型到 TS 类型的映射
const TYPE_MAP = {
  'string': 'string',
  'number': 'number',
  'integer': 'number',
  'boolean': 'boolean',
  'object': 'object',
  'array': 'any[]',
  'file': 'File',
  'null': 'null',
  'any': 'any'
};

/**
 * 解析 Swagger 类型定义，生成 TS 类型字符串
 * @param {object} schema Swagger 中的 schema 定义
 * @param {object} definitions 全局 definitions（用于处理 $ref 引用）
 * @returns {string} TS 类型字符串
 */
function parseSchema(schema, definitions) {
  // 处理引用类型（如 $ref: '#/definitions/User'）
  if (schema.$ref) {
    const refName = schema.$ref.split('/').pop();
    return refName;
  }

  // 处理数组类型
  if (schema.type === 'array') {
    const itemType = schema.items ? parseSchema(schema.items, definitions) : 'any';
    return `${itemType}[]`;
  }

  // 处理对象类型
  if (schema.type === 'object' && schema.properties) {
    const props = Object.entries(schema.properties).map(([key, propSchema]) => {
      const isRequired = schema.required?.includes(key) ? '' : '?';
      const propType = parseSchema(propSchema, definitions);
      return `  ${key}${isRequired}: ${propType};`;
    }).join('\n');
    return `{\n${props}\n}`;
  }

  // 处理基本类型
  return TYPE_MAP[schema.type] || 'any';
}

/**
 * 生成 TS 类型文件
 * @param {object} swaggerData Swagger JSON 数据
 */
async function generateTypes(swaggerData) {
  // 兼容 Swagger v2（definitions）和 OpenAPI v3（components.schemas）
  const definitions = swaggerData.definitions || swaggerData.components?.schemas;
  if (!definitions) {
    throw new Error('未找到类型定义（definitions 或 components.schemas）');
  }

  // 生成所有类型定义
  const typeEntries = Object.entries(definitions).map(([name, schema]) => {
    const tsType = parseSchema(schema, definitions);
    return `export interface ${name} ${tsType}`;
  });

  // 拼接文件内容
  const fileContent = `// 自动生成的 API 类型定义（基于 Swagger）
// 来源: ${SWAGGER_SOURCE}
// 生成时间: ${new Date().toISOString()}

${typeEntries.join('\n\n')}
`;

  // 写入文件
  fs.writeFileSync(OUTPUT_FILE, fileContent, 'utf8');
  console.log(`✅ 类型定义已生成：${OUTPUT_FILE}`);
}

/**
 * 主函数：获取 Swagger 数据并生成类型
 */
async function main() {
  try {
    let swaggerData;
    // 判断是本地文件还是远程 URL
    if (SWAGGER_SOURCE.startsWith('http')) {
      // 远程 URL
      const response = await axios.get(SWAGGER_SOURCE);
      swaggerData = response.data;
    } else {
      // 本地文件
      const content = fs.readFileSync(SWAGGER_SOURCE, 'utf8');
      swaggerData = JSON.parse(content);
    }

    await generateTypes(swaggerData);
  } catch (error) {
    console.error('❌ 生成失败：', error.message);
  }
}

// 执行
main();