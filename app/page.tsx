'use client';

import { useState, useEffect } from 'react';

interface File {
  id: number;
  file_name: string;
  file_path: string;
  file_size: number;
  content_type: string;
  is_public: number;
  upload_date: string;
  last_modified: string;
  temporary_token?: string;
  token_expiry?: string;
}

interface UploadProgress {
  id: string;
  fileName: string;
  progress: number;
  status: 'uploading' | 'completed' | 'failed';
  error?: string;
}

export default function Home() {
  const [files, setFiles] = useState<File[]>([]);
  const [isPublic, setIsPublic] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<UploadProgress[]>([]);
  const [tempLink, setTempLink] = useState<string>('');
  const [selectedFileId, setSelectedFileId] = useState<number | null>(null);

  // 加载文件列表
  useEffect(() => {
    fetchFiles();
  }, []);

  const fetchFiles = async () => {
    try {
      const response = await fetch('/api/files');
      if (response.ok) {
        const data = await response.json();
        setFiles(data);
      }
    } catch (error) {
      console.error('Failed to fetch files:', error);
    }
  };

  // 处理文件上传
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    console.log('Starting file upload:', file.name, file.size);

    const uploadId = Date.now().toString();
    const newProgress: UploadProgress = {
      id: uploadId,
      fileName: file.name,
      progress: 0,
      status: 'uploading'
    };

    setUploadProgress(prev => [...prev, newProgress]);

    try {
      // 分片上传
      const chunkSize = 5 * 1024 * 1024; // 5MB per chunk
      const totalChunks = Math.ceil(file.size / chunkSize);
      console.log('Total chunks:', totalChunks);

      for (let i = 0; i < totalChunks; i++) {
        const start = i * chunkSize;
        const end = Math.min(start + chunkSize, file.size);
        const chunk = file.slice(start, end);
        console.log(`Uploading chunk ${i+1}/${totalChunks}, size: ${chunk.size}`);

        const formData = new FormData();
        formData.append('file', chunk);
        formData.append('chunkIndex', i.toString());
        formData.append('totalChunks', totalChunks.toString());
        formData.append('fileName', file.name);
        formData.append('contentType', file.type);
        formData.append('isPublic', isPublic.toString());

        console.log('Sending request to /api/files/chunk');
        const response = await fetch('/api/files/chunk', {
          method: 'POST',
          body: formData
        });

        console.log('Response status:', response.status);
        if (!response.ok) {
          const errorData = await response.json().catch(() => ({}));
          console.error('Upload failed:', errorData);
          throw new Error(`Failed to upload chunk: ${errorData.error || response.statusText}`);
        }

        const responseData = await response.json();
        console.log('Response data:', responseData);

        // 更新进度
        const progress = Math.round(((i + 1) / totalChunks) * 100);
        setUploadProgress(prev =>
          prev.map(p =>
            p.id === uploadId
              ? { ...p, progress }
              : p
          )
        );
      }

      // 上传完成
      setUploadProgress(prev =>
        prev.map(p =>
          p.id === uploadId
            ? { ...p, status: 'completed' }
            : p
        )
      );

      // 重新加载文件列表
      fetchFiles();
    } catch (error) {
      console.error('Upload error:', error);
      setUploadProgress(prev =>
        prev.map(p =>
          p.id === uploadId
            ? { ...p, status: 'failed', error: error instanceof Error ? error.message : 'Upload failed' }
            : p
        )
      );
    }
  };

  // 处理文件删除
  const handleDeleteFile = async (id: number) => {
    if (!confirm('Are you sure you want to delete this file?')) return;

    try {
      const response = await fetch(`/api/files/${id}`, {
        method: 'DELETE'
      });

      if (response.ok) {
        fetchFiles();
        alert('File deleted successfully');
      } else {
        const errorData = await response.json().catch(() => ({}));
        alert(`Failed to delete file: ${errorData.error || 'Unknown error'}`);
      }
    } catch (error) {
      console.error('Failed to delete file:', error);
      alert('Failed to delete file: Network error');
    }
  };

  // 生成临时链接
  const handleGenerateTempLink = async (id: number) => {
    try {
      const response = await fetch(`/api/files/temp-link/${id}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ expiresIn: 3600 }) // 1 hour
      });

      if (response.ok) {
        const data = await response.json();
        setTempLink(data.link);
        setSelectedFileId(id);
      } else {
        const errorData = await response.json().catch(() => ({}));
        alert(`Failed to generate temporary link: ${errorData.error || 'Unknown error'}`);
      }
    } catch (error) {
      console.error('Failed to generate temporary link:', error);
      alert('Failed to generate temporary link: Network error');
    }
  };

  // 下载文件
  const handleDownloadFile = (id: number, isPublic: number) => {
    if (isPublic === 1) {
      window.open(`/api/files/download/${id}`, '_blank');
    } else {
      // 对于私有文件，需要生成临时链接
      handleGenerateTempLink(id);
    }
  };

  // 格式化文件大小
  const formatFileSize = (size: number): string => {
    if (size < 1024) return `${size} B`;
    if (size < 1024 * 1024) return `${(size / 1024).toFixed(2)} KB`;
    return `${(size / (1024 * 1024)).toFixed(2)} MB`;
  };

  return (
    <div className="min-h-screen bg-gray-100">
      <div className="max-w-7xl mx-auto py-8 px-4 sm:px-6 lg:px-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-8">Local OSS</h1>

        {/* 文件上传区域 */}
        <div className="bg-white rounded-lg shadow-md p-6 mb-8">
          <h2 className="text-xl font-semibold mb-4">Upload File</h2>
          <div className="flex items-center space-x-4">
            <input
              type="file"
              onChange={handleFileUpload}
              className="block w-full text-sm text-gray-500
                file:mr-4 file:py-2 file:px-4
                file:rounded-md file:border-0
                file:text-sm file:font-semibold
                file:bg-blue-50 file:text-blue-700
                hover:file:bg-blue-100"
            />
            <div className="flex items-center">
              <input
                type="checkbox"
                id="isPublic"
                checked={isPublic}
                onChange={(e) => setIsPublic(e.target.checked)}
                className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
              />
              <label htmlFor="isPublic" className="ml-2 block text-sm text-gray-700">
                Public
              </label>
            </div>
          </div>

          {/* 上传进度 */}
          {uploadProgress.length > 0 && (
            <div className="mt-4 space-y-2">
              {uploadProgress.map((progress) => (
                <div key={progress.id} className="bg-gray-100 rounded-full h-2.5">
                  <div
                    className={`h-2.5 rounded-full ${progress.status === 'uploading' ? 'bg-blue-600' : progress.status === 'completed' ? 'bg-green-600' : 'bg-red-600'}`}
                    style={{ width: `${progress.progress}%` }}
                  ></div>
                  <div className="mt-1 flex justify-between text-xs text-gray-500">
                    <span>{progress.fileName}</span>
                    <span>
                      {progress.status === 'uploading' && `${progress.progress}%`}
                      {progress.status === 'completed' && 'Completed'}
                      {progress.status === 'failed' && 'Failed'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 临时链接区域 */}
        {tempLink && (
          <div className="bg-yellow-50 border-l-4 border-yellow-400 p-4 mb-8">
            <div className="flex">
              <div className="flex-shrink-0">
                <svg className="h-5 w-5 text-yellow-400" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                </svg>
              </div>
              <div className="ml-3">
                <p className="text-sm text-yellow-700">
                  Temporary link for file ID {selectedFileId}:
                </p>
                <div className="mt-2 flex">
                  <input
                    type="text"
                    value={tempLink}
                    readOnly
                    className="flex-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-yellow-500 focus:ring-yellow-500 sm:text-sm"
                  />
                  <button
                    onClick={() => navigator.clipboard.writeText(tempLink)}
                    className="ml-2 inline-flex items-center px-3 py-1.5 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-yellow-600 hover:bg-yellow-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-yellow-500"
                  >
                    Copy
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 文件列表 */}
        <div className="bg-white rounded-lg shadow-md overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    File Name
                  </th>
                  <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Size
                  </th>
                  <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Type
                  </th>
                  <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Status
                  </th>
                  <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Upload Date
                  </th>
                  <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {files.map((file) => (
                  <tr key={file.id}>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm font-medium text-gray-900">
                        {file.file_name}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-gray-500">
                        {formatFileSize(file.file_size)}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-gray-500">
                        {file.content_type}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${file.is_public === 1 ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'}`}>
                        {file.is_public === 1 ? 'Public' : 'Private'}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {new Date(file.upload_date).toLocaleString()}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                      <button
                        onClick={() => handleDownloadFile(file.id, file.is_public)}
                        className="text-blue-600 hover:text-blue-900 mr-3"
                      >
                        Download
                      </button>
                      {file.is_public === 0 && (
                        <button
                          onClick={() => handleGenerateTempLink(file.id)}
                          className="text-purple-600 hover:text-purple-900 mr-3"
                        >
                          Temp Link
                        </button>
                      )}
                      <button
                        onClick={() => handleDeleteFile(file.id)}
                        className="text-red-600 hover:text-red-900"
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {files.length === 0 && (
            <div className="px-6 py-12 text-center text-gray-500">
              No files uploaded yet
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
