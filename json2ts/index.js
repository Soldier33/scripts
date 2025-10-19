const fs = require('fs');
const path = require('path');

// 配置：输入的JSON文件路径和输出的TS类型文件路径
const JSON_FILE_PATH = './example.json'; // 你的JSON文件路径
const OUTPUT_TS_PATH = './json-types.d.ts'; // 生成的TS类型文件路径
const ROOT_INTERFACE_NAME = 'RootObject'; // 根类型名称

/**
 * 判断值的JSON类型（返回 'object'/'array'/'string'/'number'/'boolean'/'null'）
 */
function getJsonType(value) {
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'array';
  return typeof value;
}

/**
 * 递归解析JSON值，生成TS类型字符串
 * @param {any} value JSON中的值
 * @param {string[]} visited 已处理的对象路径（避免循环引用）
 * @returns {string} TS类型字符串
 */
function parseJsonValue(value, visited = []) {
  const type = getJsonType(value);

  switch (type) {
    case 'object': {
      // 处理循环引用（简单检测）
      const key = JSON.stringify(value);
      if (visited.includes(key)) return 'any'; // 循环引用时返回any
      visited.push(key);

      // 解析对象的每个属性
      const props = Object.entries(value).map(([propKey, propValue]) => {
        const propType = parseJsonValue(propValue, [...visited]);
        return `  ${propKey}: ${propType};`;
      }).join('\n');

      return `{\n${props}\n}`;
    }

    case 'array': {
      if (value.length === 0) return 'any[]'; // 空数组默认any[]

      // 取数组第一个元素的类型作为数组元素类型（简化处理）
      const itemType = parseJsonValue(value[0], visited);
      return `${itemType}[]`;
    }

    case 'string':
      return 'string';
    case 'number':
      return 'number';
    case 'boolean':
      return 'boolean';
    case 'null':
      return 'null';
    default:
      return 'any';
  }
}

/**
 * 生成TS类型文件
 */
function generateTsTypes() {
  try {
    // 读取JSON文件
    const jsonContent = fs.readFileSync(path.resolve(JSON_FILE_PATH), 'utf8');
    const jsonData = JSON.parse(jsonContent);

    // 解析根对象类型
    const rootType = parseJsonValue(jsonData);

    // 生成TS内容
    const tsContent = `// 自动生成的JSON类型定义
// 来源: ${JSON_FILE_PATH}
// 生成时间: ${new Date().toISOString()}

export interface ${ROOT_INTERFACE_NAME} ${rootType}
`;

    // 写入文件
    fs.writeFileSync(path.resolve(OUTPUT_TS_PATH), tsContent, 'utf8');
    console.log(`✅ 类型定义已生成：${path.resolve(OUTPUT_TS_PATH)}`);
  } catch (error) {
    console.error('❌ 生成失败：', error.message);
  }
}

// 执行生成
generateTsTypes();