# File Browser Coze 节点集合

这是一套用于 Coze 平台的 File Browser 集成节点,提供完整的文件管理和分享功能。

## 节点列表

### 1. 登录节点 (login.ts)
获取 File Browser 的认证令牌。

**输入参数:**
- `baseUrl` (string): File Browser 服务器地址,例如 `http://localhost:8080`
- `username` (string): 用户名
- `password` (string): 密码

**输出参数:**
- `token` (string): 认证令牌
- `success` (boolean): 是否成功
- `message` (string): 响应消息

---

### 2. 上传文件节点 (upload-file.ts)
上传文件到 File Browser。

**输入参数:**
- `baseUrl` (string): File Browser 服务器地址
- `token` (string): 认证令牌(从登录节点获取)
- `filePath` (string): 目标路径,例如 `/uploads/myfile.txt`
- `fileContent` (string): Base64 编码的文件内容
- `fileName` (string): 文件名

**输出参数:**
- `success` (boolean): 是否成功
- `message` (string): 响应消息
- `uploadedPath` (string): 上传后的文件路径

---

### 3. 创建文件信息节点 (create-file-info.ts)
获取或更新文件的元数据信息。

**输入参数:**
- `baseUrl` (string): File Browser 服务器地址
- `token` (string): 认证令牌
- `filePath` (string): 文件路径,例如 `/uploads/myfile.txt`
- `action` (string): 操作类型
  - `get`: 获取文件信息(默认)
  - `update`: 更新文件信息
- `metadata` (string, 可选): 要更新的元数据(JSON 字符串格式)

**输出参数:**
- `success` (boolean): 是否成功
- `message` (string): 响应消息
- `fileInfo` (object): 文件信息对象
  - `name`: 文件名
  - `size`: 文件大小(字节)
  - `modified`: 修改时间
  - `type`: 文件类型
  - `path`: 文件路径
  - `isDir`: 是否为目录

---

### 4. 分享文件节点 (share-file.ts)
创建文件分享链接。

**输入参数:**
- `baseUrl` (string): File Browser 服务器地址
- `token` (string): 认证令牌
- `filePath` (string): 要分享的文件路径
- `expires` (string, 可选): 过期时间(ISO 8601 格式)
- `unit` (string, 可选): 过期时间单位
  - `hours`: 小时
  - `days`: 天
  - `months`: 月
  - `permanent`: 永久(默认)
- `value` (number, 可选): 过期时间数值,与 unit 配合使用

**输出参数:**
- `success` (boolean): 是否成功
- `message` (string): 响应消息
- `shareUrl` (string): 完整的分享 URL
- `shareHash` (string): 分享哈希值
- `shareLink` (string): 分享链接路径

**示例:**
- 永久分享: `unit: "permanent"`
- 7天后过期: `unit: "days", value: 7`
- 24小时后过期: `unit: "hours", value: 24`

---

### 5. 下载分享文件节点 (download-shared-file.ts)
从分享链接下载文件。

**输入参数:**
- `baseUrl` (string): File Browser 服务器地址
- `shareHash` (string): 分享哈希值(从分享文件节点获取)
- `password` (string, 可选): 分享密码
- `outputFormat` (string, 可选): 输出格式
  - `base64`: Base64 编码的文件内容(默认)
  - `url`: 仅返回下载 URL

**输出参数:**
- `success` (boolean): 是否成功
- `message` (string): 响应消息
- `fileContent` (string): Base64 编码的文件内容
- `downloadUrl` (string): 下载 URL
- `fileName` (string): 文件名
- `fileSize` (number): 文件大小(字节)
- `contentType` (string): 文件 MIME 类型

---

## 使用流程示例

### 完整的文件上传和分享流程:

1. **登录获取 Token**
   ```
   login.ts
   输入: baseUrl, username, password
   输出: token
   ```

2. **上传文件**
   ```
   upload-file.ts
   输入: baseUrl, token, filePath, fileContent, fileName
   输出: uploadedPath
   ```

3. **获取文件信息**
   ```
   create-file-info.ts
   输入: baseUrl, token, filePath, action="get"
   输出: fileInfo
   ```

4. **创建分享链接**
   ```
   share-file.ts
   输入: baseUrl, token, filePath, unit="days", value=7
   输出: shareUrl, shareHash
   ```

5. **下载分享的文件**
   ```
   download-shared-file.ts
   输入: baseUrl, shareHash
   输出: fileContent, fileName, fileSize
   ```

---

## 技术特点

### 设计原则
- **KISS (Keep It Simple, Stupid)**: 每个节点职责单一,接口简洁明了
- **DRY (Don't Repeat Yourself)**: 统一的错误处理和参数验证逻辑
- **SOLID 原则**:
  - **单一职责**: 每个节点只负责一个特定功能
  - **开闭原则**: 易于扩展新功能而无需修改现有代码
  - **接口隔离**: 输入输出参数明确,无冗余依赖

### 错误处理
- 完整的参数验证
- 详细的错误日志记录
- 用户友好的错误消息

### 安全性
- 支持 Token 认证
- 支持密码保护的分享链接
- 路径规范化防止路径遍历

---

## 注意事项

1. **认证令牌**: 除了下载公开分享文件外,所有操作都需要有效的认证令牌
2. **路径格式**: 文件路径可以使用 `/path/to/file` 或 `path/to/file` 格式,节点会自动处理
3. **Base64 编码**: 文件内容使用 Base64 编码传输,适合处理二进制文件
4. **分享过期**: 分享链接支持设置过期时间,过期后将无法访问
5. **错误处理**: 所有节点都提供详细的错误信息,便于调试

---

## 依赖项

这些节点使用 Coze 平台的标准依赖:
- `@/runtime`: Coze 运行时环境
- `@/typings/connect/connect`: 输入输出类型定义
- `fetch`: 标准 HTTP 客户端

---

## File Browser API 参考

这些节点基于 File Browser 的 REST API 实现:
- `/api/login`: 用户认证
- `/api/resources/*`: 文件资源管理
- `/api/share`: 分享管理
- `/api/public/share/*`: 公开分享访问

更多信息请参考 [File Browser 官方文档](https://filebrowser.org/)。
