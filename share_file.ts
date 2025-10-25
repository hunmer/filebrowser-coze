import { Args } from '@/runtime';
import { Input, Output } from "@/typings/share_file/share_file";

/**
 * 分享文件节点 - 创建文件分享链接
 *
 * 输入参数:
 * - baseUrl: 文件浏览器服务器地址
 * - token: 认证令牌
 * - filePath: 要分享的文件路径 (例如: /uploads/myfile.txt)
 * - expires: 过期时间 (可选, ISO 8601格式的日期字符串, 如: 2024-12-31T23:59:59Z)
 * - unit: 过期时间单位 (可选: hours, days, months, permanent, 默认: permanent)
 * - value: 过期时间数值 (可选, 与unit配合使用, 例如: unit=days, value=7 表示7天后过期)
 *
 * 输出参数:
 * - success: 是否成功
 * - message: 响应消息
 * - shareUrl: 完整的分享URL
 * - shareHash: 分享哈希值
 * - shareLink: 分享链接路径
 */

interface ShareFileInput {
  baseUrl: string;
  token: string;
  filePath: string;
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
}

export async function handler({ input, logger }: Args<ShareFileInput>): Promise<ShareFileOutput> {
  try {
    const { baseUrl, token, filePath, expires, unit = 'permanent', value } = input;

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
    const shareUrl = `${cleanBaseUrl}/api/share`;

    logger.info(`正在创建文件分享: ${cleanFilePath}`);

    // 构建请求体
    const requestBody: any = {
      path: cleanFilePath
    };

    // 处理过期时间
    if (expires) {
      requestBody.expires = expires;
    } else if (unit !== 'permanent' && value) {
      // 根据单位和数值计算过期时间
      const now = new Date();
      let expiresDate = new Date(now);

      switch (unit) {
        case 'hours':
          expiresDate.setHours(now.getHours() + value);
          break;
        case 'days':
          expiresDate.setDate(now.getDate() + value);
          break;
        case 'months':
          expiresDate.setMonth(now.getMonth() + value);
          break;
      }

      requestBody.expires = expiresDate.toISOString();
      logger.info(`设置过期时间: ${requestBody.expires} (${value} ${unit})`);
    } else {
      requestBody.expires = '';  // 永久有效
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

    logger.info(`分享链接创建成功: ${fullShareUrl}`);

    return {
      success: true,
      message: '分享链接创建成功',
      shareUrl: fullShareUrl,
      shareHash,
      shareLink
    };

  } catch (error) {
    logger.error(`创建分享过程发生错误: ${error.message}`);
    return {
      success: false,
      message: `错误: ${error.message}`
    };
  }
}
