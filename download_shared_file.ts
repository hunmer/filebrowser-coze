import { Args } from '@/runtime';
import { Input, Output } from "@/typings/download_shared_file/download_shared_file";

/**
 * 下载分享文件节点 - 从分享链接下载文件
 *
 * 输入参数:
 * - baseUrl: 文件浏览器服务器地址
 * - shareHash: 分享哈希值 (从分享文件节点获取)
 * - password: 分享密码 (可选, 如果分享链接设置了密码保护)
 * - outputFormat: 输出格式 (base64=Base64编码的字符串, url=下载URL, 默认: base64)
 *
 * 输出参数:
 * - success: 是否成功
 * - message: 响应消息
 * - fileContent: 文件内容 (Base64编码)
 * - downloadUrl: 下载URL
 * - fileName: 文件名
 * - fileSize: 文件大小 (字节)
 * - contentType: 文件MIME类型
 */

interface DownloadSharedFileInput {
  baseUrl: string;
  shareHash: string;
  password?: string;
  outputFormat?: 'base64' | 'url';
}

interface DownloadSharedFileOutput {
  success: boolean;
  message: string;
  fileContent?: string;
  downloadUrl?: string;
  fileName?: string;
  fileSize?: number;
  contentType?: string;
}

export async function handler({ input, logger }: Args<DownloadSharedFileInput>): Promise<DownloadSharedFileOutput> {
  try {
    const { baseUrl, shareHash, password, outputFormat = 'base64' } = input;

    // 验证输入参数
    if (!baseUrl || !shareHash) {
      logger.error('缺少必需参数');
      return {
        success: false,
        message: '缺少必需参数: baseUrl 或 shareHash'
      };
    }

    // 清理 baseUrl
    const cleanBaseUrl = baseUrl.replace(/\/$/, '');

    // 构建下载 URL
    const downloadUrl = `${cleanBaseUrl}/api/public/share/${shareHash}`;

    logger.info(`正在访问分享: ${downloadUrl}`);

    // 如果只需要返回 URL
    if (outputFormat === 'url') {
      return {
        success: true,
        message: '下载URL生成成功',
        downloadUrl
      };
    }

    // 下载文件内容
    const headers: HeadersInit = {};
    if (password) {
      headers['X-Share-Password'] = password;
    }

    const response = await fetch(downloadUrl, {
      method: 'GET',
      headers
    });

    if (!response.ok) {
      const errorText = await response.text();

      if (response.status === 403) {
        logger.error('访问被拒绝, 可能需要密码');
        return {
          success: false,
          message: '访问被拒绝, 请检查分享密码是否正确'
        };
      }

      if (response.status === 404) {
        logger.error('分享不存在或已过期');
        return {
          success: false,
          message: '分享不存在或已过期'
        };
      }

      logger.error(`下载失败: ${response.status} - ${errorText}`);
      return {
        success: false,
        message: `下载失败: ${response.statusText}`
      };
    }

    // 获取文件信息
    const contentType = response.headers.get('content-type') || 'application/octet-stream';
    const contentDisposition = response.headers.get('content-disposition');
    let fileName = 'downloaded-file';

    // 尝试从 content-disposition 提取文件名
    if (contentDisposition) {
      const fileNameMatch = contentDisposition.match(/filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/);
      if (fileNameMatch && fileNameMatch[1]) {
        fileName = fileNameMatch[1].replace(/['"]/g, '');
      }
    }

    // 读取文件内容
    const arrayBuffer = await response.arrayBuffer();
    const bytes = new Uint8Array(arrayBuffer);
    const fileSize = bytes.length;

    // 转换为 Base64
    let binary = '';
    for (let i = 0; i < bytes.length; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    const fileContent = btoa(binary);

    logger.info(`文件下载成功: ${fileName} (${fileSize} 字节)`);

    return {
      success: true,
      message: '文件下载成功',
      fileContent,
      downloadUrl,
      fileName,
      fileSize,
      contentType
    };

  } catch (error) {
    logger.error(`下载过程发生错误: ${error.message}`);
    return {
      success: false,
      message: `错误: ${error.message}`
    };
  }
}
