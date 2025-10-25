import { Args } from '@/runtime';
import { Input, Output } from "@/typings/create_file_info/create_file_info";

/**
 * 创建文件信息节点 - 获取或更新文件元数据
 *
 * 输入参数:
 * - baseUrl: 文件浏览器服务器地址
 * - token: 认证令牌
 * - filePath: 文件路径 (例如: /uploads/myfile.txt)
 * - action: 操作类型 (get=获取信息, update=更新信息)
 * - metadata: 要更新的元数据 (可选, JSON字符串格式)
 *
 * 输出参数:
 * - success: 是否成功
 * - message: 响应消息
 * - fileInfo: 文件信息对象
 */

interface CreateFileInfoInput {
  baseUrl: string;
  token: string;
  filePath: string;
  action?: 'get' | 'update';
  metadata?: string;  // JSON 字符串
}

interface FileInfo {
  name?: string;
  size?: number;
  mode?: number;
  modified?: string;
  type?: string;
  path?: string;
  isDir?: boolean;
}

interface CreateFileInfoOutput {
  success: boolean;
  message: string;
  fileInfo?: FileInfo;
}

export async function handler({ input, logger }: Args<CreateFileInfoInput>): Promise<CreateFileInfoOutput> {
  try {
    const { baseUrl, token, filePath, action = 'get', metadata } = input;

    // 验证输入参数
    if (!baseUrl || !token || !filePath) {
      logger.error('缺少必需参数');
      return {
        success: false,
        message: '缺少必需参数: baseUrl, token 或 filePath'
      };
    }

    // 清理 baseUrl
    const cleanBaseUrl = baseUrl.replace(/\/$/, '');
    const cleanFilePath = filePath.startsWith('/') ? filePath : `/${filePath}`;
    const resourceUrl = `${cleanBaseUrl}/api/resources${cleanFilePath}`;

    logger.info(`正在${action === 'get' ? '获取' : '更新'}文件信息: ${resourceUrl}`);

    if (action === 'get') {
      // 获取文件信息
      const response = await fetch(resourceUrl, {
        method: 'GET',
        headers: {
          'X-Auth': token,
        }
      });

      if (!response.ok) {
        const errorText = await response.text();
        logger.error(`获取文件信息失败: ${response.status} - ${errorText}`);
        return {
          success: false,
          message: `获取文件信息失败: ${response.statusText}`
        };
      }

      const fileInfo = await response.json();

      logger.info('文件信息获取成功');

      return {
        success: true,
        message: '文件信息获取成功',
        fileInfo
      };

    } else if (action === 'update') {
      // 更新文件信息
      if (!metadata) {
        logger.error('更新操作需要提供 metadata 参数');
        return {
          success: false,
          message: '更新操作需要提供 metadata 参数'
        };
      }

      let metadataObj;
      try {
        metadataObj = JSON.parse(metadata);
      } catch (e) {
        logger.error('metadata 参数必须是有效的 JSON 字符串');
        return {
          success: false,
          message: 'metadata 参数必须是有效的 JSON 字符串'
        };
      }

      const response = await fetch(resourceUrl, {
        method: 'PATCH',
        headers: {
          'X-Auth': token,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(metadataObj)
      });

      if (!response.ok) {
        const errorText = await response.text();
        logger.error(`更新文件信息失败: ${response.status} - ${errorText}`);
        return {
          success: false,
          message: `更新文件信息失败: ${response.statusText}`
        };
      }

      logger.info('文件信息更新成功');

      return {
        success: true,
        message: '文件信息更新成功'
      };
    }

    return {
      success: false,
      message: '无效的操作类型'
    };

  } catch (error) {
    logger.error(`操作过程发生错误: ${error.message}`);
    return {
      success: false,
      message: `错误: ${error.message}`
    };
  }
}
