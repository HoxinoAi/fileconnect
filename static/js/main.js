// 全局变量
let selectedFiles = [];
let refreshInterval;

// DOM元素
const messageInput = document.getElementById('messageInput');
const fileInput = document.getElementById('fileInput');
const fileSelectBtn = document.getElementById('fileSelectBtn');
const sendBtn = document.getElementById('sendBtn');
const selectedFilesDiv = document.getElementById('selectedFiles');
const resourcesList = document.getElementById('resourcesList');
const settingsBtn = document.getElementById('settingsBtn');

// 初始化
document.addEventListener('DOMContentLoaded', function() {
    loadResources();
    startAutoRefresh();
    setupEventListeners();
});

// 设置事件监听器
function setupEventListeners() {
    // 设置按钮
    settingsBtn.addEventListener('click', function() {
        window.location.href = '/settings';
    });

    // 文件选择按钮
    fileSelectBtn.addEventListener('click', function() {
        fileInput.click();
    });

    // 文件选择
    fileInput.addEventListener('change', function(e) {
        handleFileSelection(e.target.files);
    });

    // 发送按钮
    sendBtn.addEventListener('click', sendMessage);

    // 回车发送
    messageInput.addEventListener('keypress', function(e) {
        if (e.key === 'Enter') {
            sendMessage();
        }
    });

    // 拖拽文件到输入框
    messageInput.addEventListener('dragover', function(e) {
        e.preventDefault();
        e.currentTarget.style.borderColor = '#667eea';
    });

    messageInput.addEventListener('dragleave', function(e) {
        e.currentTarget.style.borderColor = '#e9ecef';
    });

    messageInput.addEventListener('drop', function(e) {
        e.preventDefault();
        e.currentTarget.style.borderColor = '#e9ecef';
        handleFileSelection(e.dataTransfer.files);
    });
}

// 处理文件选择
function handleFileSelection(files) {
    for (let file of files) {
        if (!selectedFiles.find(f => f.name === file.name && f.size === file.size)) {
            selectedFiles.push(file);
        }
    }
    updateSelectedFilesDisplay();
}

// 更新选中文件显示
function updateSelectedFilesDisplay() {
    selectedFilesDiv.innerHTML = '';
    selectedFiles.forEach((file, index) => {
        const fileTag = document.createElement('span');
        fileTag.className = 'file-tag';
        fileTag.innerHTML = `
            ${file.name} (${formatFileSize(file.size)})
            <span class="remove" onclick="removeFile(${index})">×</span>
        `;
        selectedFilesDiv.appendChild(fileTag);
    });
}

// 移除文件
function removeFile(index) {
    selectedFiles.splice(index, 1);
    updateSelectedFilesDisplay();
}

// 发送消息和文件
async function sendMessage() {
    const message = messageInput.value.trim();
    
    if (!message && selectedFiles.length === 0) {
        alert('请输入消息或选择文件');
        return;
    }

    const formData = new FormData();
    
    if (message) {
        formData.append('message', message);
    }
    
    selectedFiles.forEach(file => {
        formData.append('files', file);
    });

    try {
        const response = await fetch('/api/upload', {
            method: 'POST',
            body: formData
        });

        const result = await response.json();
        
        if (result.success) {
            // 清空输入
            messageInput.value = '';
            selectedFiles = [];
            updateSelectedFilesDisplay();
            
            // 刷新资源列表
            loadResources();
        } else {
            alert('发送失败: ' + result.message);
        }
    } catch (error) {
        console.error('发送错误:', error);
        alert('发送失败，请检查网络连接');
    }
}

// 加载资源列表
async function loadResources() {
    try {
        const response = await fetch('/api/resources');
        const resources = await response.json();
        displayResources(resources);
    } catch (error) {
        console.error('加载资源失败:', error);
    }
}

// 显示资源列表
function displayResources(resources) {
    resourcesList.innerHTML = '';
    
    if (resources.length === 0) {
        resourcesList.innerHTML = '<p style="text-align: center; color: #666; padding: 20px;">暂无共享资源</p>';
        return;
    }

    // 按时间倒序排列
    resources.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

    resources.forEach(resource => {
        const resourceDiv = document.createElement('div');
        resourceDiv.className = 'resource-item';
        
        const timestamp = new Date(resource.timestamp).toLocaleString('zh-CN');
        
        if (resource.type === 'message') {
            resourceDiv.innerHTML = `
                <div class="resource-header">
                    <span class="resource-type message">消息</span>
                    <div>
                        <span class="resource-device">${resource.device.name}</span>
                        <span class="resource-timestamp">${timestamp}</span>
                    </div>
                </div>
                <div class="resource-content message">
                    <div class="message-text">${escapeHtml(resource.content)}</div>
                    <button class="btn btn-secondary copy-message-btn" onclick="copyMessage('${resource.id}')" title="复制消息">复制</button>
                </div>
            `;
        } else if (resource.type === 'file') {
            const fileExtension = resource.filename.split('.').pop().toLowerCase();
            const isImage = ['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp', 'svg'].includes(fileExtension);
            const isText = ['txt', 'md', 'json', 'xml', 'html', 'css', 'js', 'py', 'java', 'cpp', 'c', 'h', 'sql', 'log'].includes(fileExtension);
            
            let previewBtn = '';
            if (isImage || isText) {
                previewBtn = `<button class="btn btn-secondary preview-btn" onclick="previewFile('${resource.id}', '${isImage ? 'image' : 'text'}')" title="预览文件">预览</button>`;
            }
            
            resourceDiv.innerHTML = `
                <div class="resource-header">
                    <span class="resource-type file">文件</span>
                    <div>
                        <span class="resource-device">${resource.device.name}</span>
                        <span class="resource-timestamp">${timestamp}</span>
                    </div>
                </div>
                <div class="resource-content file">
                    <div class="file-info">
                        <div class="file-name">${escapeHtml(resource.filename)}</div>
                        <div class="file-size">${formatFileSize(resource.size)}</div>
                    </div>
                    <div class="file-actions">
                        ${previewBtn}
                        <button class="btn btn-primary download-btn" onclick="downloadFile('${resource.id}')">下载</button>
                    </div>
                </div>
            `;
        }
        
        resourcesList.appendChild(resourceDiv);
    });
}

// 复制消息
async function copyMessage(messageId) {
    try {
        // 从资源列表中找到对应的消息
        const response = await fetch('/api/resources');
        const resources = await response.json();
        const message = resources.find(r => r.id === messageId && r.type === 'message');
        
        if (message) {
            await navigator.clipboard.writeText(message.content);
            showMessage('消息已复制到剪贴板', 'success');
        } else {
            showMessage('消息未找到', 'error');
        }
    } catch (error) {
        console.error('复制消息失败:', error);
        showMessage('复制失败，请检查网络连接', 'error');
    }
}

// 预览文件
async function previewFile(fileId, fileType) {
    try {
        const response = await fetch(`/api/download/${fileId}`);
        if (response.ok) {
            if (fileType === 'image') {
                const blob = await response.blob();
                const url = window.URL.createObjectURL(blob);
                showImagePreview(url);
            } else if (fileType === 'text') {
                const text = await response.text();
                showTextPreview(text, fileId);
            }
        } else {
            showMessage('预览失败', 'error');
        }
    } catch (error) {
        console.error('预览文件失败:', error);
        showMessage('预览失败，请检查网络连接', 'error');
    }
}

// 显示图片预览
function showImagePreview(imageUrl) {
    const modal = document.createElement('div');
    modal.className = 'preview-modal';
    modal.innerHTML = `
        <div class="preview-content">
            <div class="preview-header">
                <h3>图片预览</h3>
                <button class="close-btn" onclick="closePreview()">&times;</button>
            </div>
            <div class="preview-body">
                <img src="${imageUrl}" alt="预览图片" class="preview-image">
            </div>
        </div>
    `;
    
    document.body.appendChild(modal);
    
    // 点击背景关闭
    modal.addEventListener('click', function(e) {
        if (e.target === modal) {
            closePreview();
        }
    });
}

// 显示文本预览
function showTextPreview(text, fileId) {
    const modal = document.createElement('div');
    modal.className = 'preview-modal';
    modal.innerHTML = `
        <div class="preview-content text-preview">
            <div class="preview-header">
                <h3>文本预览</h3>
                <div class="preview-actions">
                    <button class="btn btn-secondary" onclick="copyTextPreview()">复制</button>
                    <button class="close-btn" onclick="closePreview()">&times;</button>
                </div>
            </div>
            <div class="preview-body">
                <pre class="preview-text">${escapeHtml(text)}</pre>
            </div>
        </div>
    `;
    
    // 存储文本内容供复制使用
    modal._textContent = text;
    
    document.body.appendChild(modal);
    
    // 点击背景关闭
    modal.addEventListener('click', function(e) {
        if (e.target === modal) {
            closePreview();
        }
    });
}

// 复制文本预览内容
function copyTextPreview() {
    const modal = document.querySelector('.preview-modal');
    if (modal && modal._textContent) {
        navigator.clipboard.writeText(modal._textContent).then(() => {
            showMessage('文本已复制到剪贴板', 'success');
        }).catch(() => {
            showMessage('复制失败', 'error');
        });
    }
}

// 关闭预览
function closePreview() {
    const modal = document.querySelector('.preview-modal');
    if (modal) {
        // 清理图片URL
        const img = modal.querySelector('.preview-image');
        if (img) {
            window.URL.revokeObjectURL(img.src);
        }
        document.body.removeChild(modal);
    }
}

// 显示消息提示
function showMessage(message, type) {
    const messageDiv = document.createElement('div');
    messageDiv.className = `message-toast ${type}`;
    messageDiv.textContent = message;
    
    document.body.appendChild(messageDiv);
    
    setTimeout(() => {
        if (messageDiv.parentNode) {
            messageDiv.parentNode.removeChild(messageDiv);
        }
    }, 3000);
}

// 下载文件
async function downloadFile(fileId) {
    try {
        const response = await fetch(`/api/download/${fileId}`);
        if (response.ok) {
            const blob = await response.blob();
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = response.headers.get('Content-Disposition')?.split('filename=')[1] || 'download';
            document.body.appendChild(a);
            a.click();
            window.URL.revokeObjectURL(url);
            document.body.removeChild(a);
        } else {
            alert('下载失败');
        }
    } catch (error) {
        console.error('下载错误:', error);
        alert('下载失败，请检查网络连接');
    }
}

// 开始自动刷新
function startAutoRefresh() {
    refreshInterval = setInterval(loadResources, 2000); // 每2秒刷新一次
}

// 停止自动刷新
function stopAutoRefresh() {
    if (refreshInterval) {
        clearInterval(refreshInterval);
    }
}

// 工具函数
function formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// 页面卸载时停止刷新
window.addEventListener('beforeunload', stopAutoRefresh);
