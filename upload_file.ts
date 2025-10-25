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
 * - fileName: 文件名 (例如: myfile.txt)
 * - isBase64: 是否为 Base64 编码 (可选,默认 true)
 * - useRawUpload: 使用直接二进制上传,不使用 FormData (可选,默认 false)
 * - override: 如果文件已存在是否覆盖 (可选,默认 false)
 *
 * 注意:
 * - 文件完整路径将自动组合为: filePath + fileName
 * - filePath 可以是目录路径,系统会自动拼接文件名
 * - useRawUpload=true 时直接上传文件内容,不包含 multipart/form-data 边界
 * - override=true 时会先删除已存在的同名文件
 *
 * 输出参数:
 * - success: 是否成功
 * - message: 响应消息
 * - uploadedPath: 上传后的文件路径
 */

interface UploadFileInput {
  baseUrl: string;
  token: string;
  filePath: string;
  fileContent: string;  // 文件内容 (Base64 或纯文本,根据 isBase64 参数)
  fileName: string;
  isBase64?: boolean;   // 是否为 Base64 编码 (默认: true)
  useRawUpload?: boolean; // 使用直接二进制上传 (默认: false)
  override?: boolean;    // 是否覆盖已存在的文件 (默认: false)
}

interface UploadFileOutput {
  success: boolean;
  message: string;
  uploadedPath?: string;
}

export async function handler({ input, logger }: Args<UploadFileInput>): Promise<UploadFileOutput> {
  try {
    const { baseUrl, token, filePath, fileContent, fileName, isBase64 = true, useRawUpload = false, override = false } = input;

    // 验证输入参数
    if (!baseUrl || !token || !filePath || !fileContent || !fileName) {
      logger.error('缺少必需参数');
      return {
        success: false,
        message: '缺少必需参数: baseUrl, token, filePath, fileContent 或 fileName'
      };
    }

    // 清理 baseUrl
    const cleanBaseUrl = baseUrl.replace(/\/$/, '');

    // 构建完整上传路径
    let uploadPath = filePath.startsWith('/') ? filePath : `/${filePath}`;

    // 自动附加文件名(如果路径以 / 结尾或不包含文件名)
    if (uploadPath.endsWith('/')) {
      uploadPath += fileName;
    } else if (!uploadPath.includes(fileName)) {
      // 智能拼接:如果路径不包含文件名,自动添加
      uploadPath += `/${fileName}`;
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

    // 发送上传请求
    let response: Response;

    if (useRawUpload) {
      // 直接二进制上传模式 (使用 PUT 方法)
      logger.info('使用直接二进制上传模式 (PUT)');
      response = await fetch(uploadUrl, {
        method: 'PUT',
        headers: {
          'X-Auth': token,
        },
        body: blob
      });
    } else {
      // FormData 上传模式 (使用 POST 方法,默认)
      logger.info('使用 FormData 上传模式 (POST)');
      const formData = new FormData();
      formData.append('file', blob, fileName);

      response = await fetch(uploadUrl, {
        method: 'POST',
        headers: {
          'X-Auth': token,
        },
        body: formData
      });
    }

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

          // 重新上传
          let retryResponse: Response;
          if (useRawUpload) {
            retryResponse = await fetch(uploadUrl, {
              method: 'POST',
              headers: {
                'X-Auth': token,
                'Content-Type': 'application/octet-stream',
              },
              body: blob
            });
          } else {
            const formData = new FormData();
            formData.append('file', blob, fileName);
            retryResponse = await fetch(uploadUrl, {
              method: 'POST',
              headers: {
                'X-Auth': token,
              },
              body: formData
            });
          }

          if (!retryResponse.ok) {
            const retryErrorText = await retryResponse.text();
            logger.error(`重新上传失败: ${retryResponse.status} - ${retryErrorText}`);
            return {
              success: false,
              message: `重新上传失败: ${retryResponse.statusText}`
            };
          }

          logger.info('文件覆盖上传成功');
          return {
            success: true,
            message: '文件已覆盖上传成功',
            uploadedPath: uploadPath
          };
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

    return {
      success: true,
      message: '文件上传成功',
      uploadedPath: uploadPath
    };

  } catch (error) {
    logger.error(`上传过程发生错误: ${error.message}`);
    return {
      success: false,
      message: `错误: ${error.message}`
    };
  }
}
