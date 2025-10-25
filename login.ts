import { Args } from '@/runtime';
import { Input, Output } from "@/typings/login/login";

/**
 * 登录节点 - 获取文件浏览器访问 Token
 *
 * 输入参数:
 * - baseUrl: 文件浏览器服务器地址 (例如: http://localhost:8080)
 * - username: 用户名
 * - password: 密码
 *
 * 输出参数:
 * - token: 认证令牌
 * - success: 是否成功
 * - message: 响应消息
 */

interface LoginInput {
  baseUrl: string;
  username: string;
  password: string;
}

interface LoginOutput {
  token?: string;
  success: boolean;
  message: string;
}

export async function handler({ input, logger }: Args<LoginInput>): Promise<LoginOutput> {
  try {
    const { baseUrl, username, password } = input;

    // 验证输入参数
    if (!baseUrl || !username || !password) {
      logger.error('缺少必需参数: baseUrl, username 或 password');
      return {
        success: false,
        message: '缺少必需参数'
      };
    }

    // 清理 baseUrl (移除末尾的斜杠)
    const cleanBaseUrl = baseUrl.replace(/\/$/, '');
    const loginUrl = `${cleanBaseUrl}/api/login`;

    logger.info(`正在登录到: ${loginUrl}`);

    // 发送登录请求
    const response = await fetch(loginUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        username,
        password,
        recaptcha: ''
      })
    });

    if (!response.ok) {
      const errorText = await response.text();
      logger.error(`登录失败: ${response.status} - ${errorText}`);
      return {
        success: false,
        message: `登录失败: ${response.statusText}`
      };
    }

    // File Browser API 返回纯文本 JWT token
    const contentType = response.headers.get('content-type');
    let token: string;

    if (contentType && contentType.includes('application/json')) {
      // 如果返回的是 JSON 格式
      const result = await response.json();
      token = result.token || result;
    } else {
      // 如果返回的是纯文本格式 (默认情况)
      token = await response.text();
      // 移除可能的引号和空白字符
      token = token.trim().replace(/^["']|["']$/g, '');
    }

    if (!token) {
      logger.error('服务器响应中未找到 token');
      return {
        success: false,
        message: '未获取到认证令牌'
      };
    }

    logger.info('登录成功,已获取 token');

    return {
      token,
      success: true,
      message: '登录成功'
    };

  } catch (error) {
    logger.error(`登录过程发生错误: ${error.message}`);
    return {
      success: false,
      message: `错误: ${error.message}`
    };
  }
}
