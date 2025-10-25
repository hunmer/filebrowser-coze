import { Args } from '@/runtime';
import { Input, Output } from "@/typings/share_file/share_file";

/**
 * 分享文件节点 - 创建文件分享链接
 *
 * API 调用方式: POST {baseUrl}/api/share{filePath}
 * 示例: POST http://server:8080/api/share/uploads/test.txt
 *
 * 输入参数:
 * - baseUrl: 文件浏览器服务器地址 (例如: http://117.72.158.251:8080)
 * - token: 认证令牌
 * - filePath: 要分享的文件路径 (例如: /uploads/myfile.txt)
 * - password: 分享密码 (可选, 设置后访问分享链接需要输入密码)
 * - expires: 过期时间 (可选, 自定义过期时间字符串)
 * - unit: 过期时间单位 (可选: hours, days, months, permanent, 默认: permanent)
 * - value: 过期时间数值 (可选, 与unit配合使用, 例如: unit=hours, value=2 表示2小时后过期)
 *
 * 请求体示例:
 * - 永久分享: {}
 * - 时间限制: {"expires": "2", "unit": "hours"}
 * - 带密码: {"password": "1234", "expires": "2", "unit": "hours"}
 *
 * 输出参数:
 * - success: 是否成功
 * - message: 响应消息
 * - shareUrl: 完整的分享URL (例如: http://server:8080/share/5Ka9PtAR)
 * - shareHash: 分享哈希值 (例如: 5Ka9PtAR)
 * - shareLink: 分享链接路径 (例如: /share/5Ka9PtAR)
 * - directLink: 直链下载地址 (例如: http://server:8080/api/public/dl/5Ka9PtAR)
 */

interface ShareFileInput {
  baseUrl: string;
  token: string;
  filePath: string;
  password?: string;
  expires?: string;
  unit?: 'hours' | 'days' | 'months' | 'permanent';
  value?: number;
}

interface ShareFileOutput {
  success: boolean;
  message: string;
  shareUrl?: string;
  shareHash?: string;
  shareLink?: string;
  directLink?: string;
}

export async function handler({ input, logger }: Args<ShareFileInput>): Promise<ShareFileOutput> {
  try {
    const { baseUrl, token, filePath, password, expires, unit = 'permanent', value } = input;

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
    // 文件路径应该放在 URL 中,而不是请求体中
    const shareUrl = `${cleanBaseUrl}/api/share${cleanFilePath}`;

    logger.info(`正在创建文件分享: ${cleanFilePath}`);

    // 构建请求体(不包含文件路径)
    const requestBody: any = {};

    // 处理密码
    if (password) {
      requestBody.password = password;
      logger.info('已设置分享密码');
    }

    // 处理过期时间
    if (expires) {
      // 如果提供了 expires,尝试解析为 ISO 日期或直接使用
      requestBody.expires = expires;
      logger.info(`使用自定义过期时间: ${expires}`);
    } else if (unit !== 'permanent' && value) {
      // 使用 FileBrowser API 的格式: expires 为数值字符串, unit 为时间单位
      requestBody.expires = String(value);
      requestBody.unit = unit;
      logger.info(`设置过期时间: ${value} ${unit}`);
    } else {
      // 永久有效 - 不设置 expires 字段
      logger.info('创建永久分享链接');
    }

    // 发送分享请求
    const response = await fetch(shareUrl, {
      method: 'POST',
      headers: {
        'X-Auth': token,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(requestBody)
    });

    if (!response.ok) {
      const errorText = await response.text();
      logger.error(`创建分享失败: ${response.status} - ${errorText}`);
      return {
        success: false,
        message: `创建分享失败: ${response.statusText}`
      };
    }

    const result = await response.json();

    // 构建完整的分享 URL
    const shareHash = result.hash || result;
    const shareLink = `/share/${shareHash}`;
    const fullShareUrl = `${cleanBaseUrl}${shareLink}`;

    // 构建直链下载 URL
    const directLink = `${cleanBaseUrl}/api/public/dl/${shareHash}`;

    logger.info(`分享链接创建成功: ${fullShareUrl}`);
    logger.info(`直链下载地址: ${directLink}`);

    return {
      success: true,
      message: '分享链接创建成功',
      shareUrl: fullShareUrl,
      shareHash,
      shareLink,
      directLink
    };

  } catch (error) {
    logger.error(`创建分享过程发生错误: ${error.message}`);
    return {
      success: false,
      message: `错误: ${error.message}`
    };
  }
}
