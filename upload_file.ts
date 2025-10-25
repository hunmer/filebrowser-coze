import { Args } from '@/runtime';
import { Input, Output } from "@/typings/upload_file/upload_file";

/**
 * 上传文件节点 - 上传文件到文件浏览器
 *
 * 输入参数:
 * - baseUrl: 文件浏览器服务器地址
 * - token: 认证令牌 (从登录节点获取)
 * - filePath: 目标目录路径 (例如: /uploads 或 /uploads/)
 * - fileContent: 文件内容 (根据 isBase64 参数决定格式)
 * - fileName: 文件名 (例如: myfile.txt, 可选, 未指定时使用UUID生成)
 * - isBase64: 是否为 Base64 编码 (可选,默认 true)
 * - override: 如果文件已存在是否覆盖 (可选,默认 false)
 * - returnDownloadUrl: 是否返回公开下载直链 (可选,默认 false)
 *
 * 注意:
 * - 文件完整路径将自动组合为: filePath + fileName
 * - filePath 可以是目录路径,系统会自动拼接文件名
 * - 使用 POST 方法创建新文件，PUT 方法覆盖已存在的文件
 * - override=true 时会先删除已存在的同名文件
 * - returnDownloadUrl=true 时会创建分享链接并返回公开下载直链(无需登录)
 *
 * 输出参数:
 * - success: 是否成功
 * - message: 响应消息
 * - uploadedPath: 上传后的文件路径
 * - downloadUrl: 公开下载直链,无需登录即可访问 (仅当 returnDownloadUrl=true 时返回)
 */

interface UploadFileInput {
  baseUrl: string;
  token: string;
  filePath: string;
  fileContent: string;  // 文件内容 (Base64 或纯文本,根据 isBase64 参数)
  fileName?: string;    // 文件名 (可选,未指定时使用UUID生成)
  isBase64?: boolean;   // 是否为 Base64 编码 (默认: true)
  override?: boolean;    // 是否覆盖已存在的文件 (默认: false)
  returnDownloadUrl?: boolean;  // 是否返回公开下载直链,无需登录 (默认: false)
}

interface UploadFileOutput {
  success: boolean;
  message: string;
  uploadedPath?: string;
  downloadUrl?: string;  // 公开下载直链 (无需登录)
}

/**
 * 创建文件分享链接 (公开访问,无需登录)
 * @param baseUrl 服务器基础地址
 * @param token 认证令牌
 * @param uploadPath 文件路径
 * @param logger 日志对象
 * @returns 分享链接的哈希值,失败返回 null
 */
async function createShareLink(
  baseUrl: string,
  token: string,
  uploadPath: string,
  logger: any
): Promise<string | null> {
  try {
    const cleanBaseUrl = baseUrl.replace(/\/$/, '');
    const shareApiUrl = `${cleanBaseUrl}/api/share${uploadPath}`;

    logger.info('正在创建分享链接...');

    const response = await fetch(shareApiUrl, {
      method: 'POST',
      headers: {
        'X-Auth': token,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        expires: null,  // 永不过期
        unit: "hours"
      })
    });

    if (!response.ok) {
      const errorText = await response.text();
      logger.error(`创建分享链接失败: ${response.status} - ${errorText}`);
      return null;
    }

    const shareData = await response.json();
    logger.info(`分享链接创建成功: ${shareData.hash}`);

    return shareData.hash;
  } catch (error) {
    logger.error(`创建分享链接时发生错误: ${error.message}`);
    return null;
  }
}

/**
 * 生成文件下载直链 (使用分享链接,无需登录)
 * @param baseUrl 服务器基础地址
 * @param shareHash 分享链接的哈希值
 * @returns 公开下载直链
 */
function generatePublicDownloadUrl(baseUrl: string, shareHash: string): string {
  const cleanBaseUrl = baseUrl.replace(/\/$/, '');
  return `${cleanBaseUrl}/api/public/dl/${shareHash}`;
}

export async function handler({ input, logger }: Args<UploadFileInput>): Promise<UploadFileOutput> {
  try {
    const { baseUrl, token, filePath, fileContent, fileName, isBase64 = true, override = false, returnDownloadUrl = false } = input;

    // 验证输入参数
    if (!baseUrl || !token || !filePath || !fileContent) {
      logger.error('缺少必需参数');
      return {
        success: false,
        message: '缺少必需参数: baseUrl, token, filePath 或 fileContent'
      };
    }

    // 如果未指定 fileName,使用 UUID 生成唯一值
    // 根据 isBase64 参数推断文件类型,添加合适的扩展名
    let finalFileName = fileName;
    if (!finalFileName) {
      const uuid = crypto.randomUUID();
      // 如果是 Base64 编码,可能是二进制文件,默认使用 .bin
      // 如果是纯文本,使用 .txt
      const extension = isBase64 ? '.bin' : '.txt';
      finalFileName = `${uuid}${extension}`;
      logger.info(`未指定文件名,自动生成: ${finalFileName}`);
    }

    // 清理 baseUrl
    const cleanBaseUrl = baseUrl.replace(/\/$/, '');

    // 构建完整上传路径
    let uploadPath = filePath.startsWith('/') ? filePath : `/${filePath}`;

    // 自动附加文件名(如果路径以 / 结尾或不包含文件名)
    if (uploadPath.endsWith('/')) {
      uploadPath += finalFileName;
    } else if (!uploadPath.includes(finalFileName)) {
      // 智能拼接:如果路径不包含文件名,自动添加
      uploadPath += `/${finalFileName}`;
    }

    const uploadUrl = `${cleanBaseUrl}/api/resources${uploadPath}`;

    logger.info(`正在上传文件到: ${uploadUrl}`);

    // 根据 isBase64 参数处理文件内容
    let blob: Blob;

    if (isBase64) {
      // Base64 解码模式
      logger.info('使用 Base64 解码模式');
      const byteCharacters = atob(fileContent);
      const byteNumbers = new Array(byteCharacters.length);
      for (let i = 0; i < byteCharacters.length; i++) {
        byteNumbers[i] = byteCharacters.charCodeAt(i);
      }
      const byteArray = new Uint8Array(byteNumbers);
      blob = new Blob([byteArray]);
    } else {
      // 纯文本模式
      logger.info('使用纯文本模式');
      blob = new Blob([fileContent]);
    }

    // 使用 POST 方法创建新文件 (不包含 formdata 边界)
    logger.info('使用 POST 方法创建新文件');
    const response = await fetch(uploadUrl, {
      method: 'POST',
      headers: {
        'X-Auth': token,
      },
      body: blob
    });

    // 处理上传结果
    if (!response.ok) {
      const errorText = await response.text();

      // 409 Conflict: 文件已存在
      if (response.status === 409) {
        logger.warn(`文件已存在: ${uploadPath}`);

        if (override) {
          // 尝试先删除再重新上传
          logger.info('尝试删除已存在的文件...');
          const deleteResponse = await fetch(uploadUrl, {
            method: 'DELETE',
            headers: {
              'X-Auth': token,
            }
          });

          if (!deleteResponse.ok) {
            logger.error(`删除文件失败: ${deleteResponse.status}`);
            return {
              success: false,
              message: `文件已存在但删除失败: ${deleteResponse.statusText}`
            };
          }

          logger.info('文件已删除,重新上传...');

          // 使用 PUT 方法重新上传
          const retryResponse = await fetch(uploadUrl, {
            method: 'PUT',
            headers: {
              'X-Auth': token,
            },
            body: blob
          });

          if (!retryResponse.ok) {
            const retryErrorText = await retryResponse.text();
            logger.error(`重新上传失败: ${retryResponse.status} - ${retryErrorText}`);
            return {
              success: false,
              message: `重新上传失败: ${retryResponse.statusText}`
            };
          }

          logger.info('文件覆盖上传成功');

          // 构建覆盖上传成功的返回结果
          const overrideResult: UploadFileOutput = {
            success: true,
            message: '文件已覆盖上传成功',
            uploadedPath: uploadPath
          };

          // 如果需要返回下载直链
          if (returnDownloadUrl) {
            const shareHash = await createShareLink(cleanBaseUrl, token, uploadPath, logger);
            if (shareHash) {
              overrideResult.downloadUrl = generatePublicDownloadUrl(cleanBaseUrl, shareHash);
              logger.info(`公开下载直链: ${overrideResult.downloadUrl}`);
            } else {
              logger.warn('创建分享链接失败,未返回下载直链');
            }
          }

          return overrideResult;
        } else {
          return {
            success: false,
            message: `文件已存在: ${uploadPath}。如需覆盖,请设置 override=true`
          };
        }
      }

      // 其他错误
      logger.error(`上传失败: ${response.status} - ${errorText}`);
      return {
        success: false,
        message: `上传失败 (${response.status}): ${response.statusText}`
      };
    }

    logger.info('文件上传成功');

    // 构建返回结果
    const result: UploadFileOutput = {
      success: true,
      message: '文件上传成功',
      uploadedPath: uploadPath
    };

    // 如果需要返回下载直链
    if (returnDownloadUrl) {
      const shareHash = await createShareLink(cleanBaseUrl, token, uploadPath, logger);
      if (shareHash) {
        result.downloadUrl = generatePublicDownloadUrl(cleanBaseUrl, shareHash);
        logger.info(`公开下载直链: ${result.downloadUrl}`);
      } else {
        logger.warn('创建分享链接失败,未返回下载直链');
      }
    }

    return result;

  } catch (error) {
    logger.error(`上传过程发生错误: ${error.message}`);
    return {
      success: false,
      message: `错误: ${error.message}`
    };
  }
}
