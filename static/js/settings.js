// DOM元素
const downloadPathInput = document.getElementById('downloadPath');
const selectPathBtn = document.getElementById('selectPathBtn');
const clearResourcesBtn = document.getElementById('clearResourcesBtn');
const backBtn = document.getElementById('backBtn');
const qrImage = document.getElementById('qrImage');
const accessUrlSpan = document.getElementById('accessUrl');
const copyUrlBtn = document.getElementById('copyUrlBtn');
const refreshQrBtn = document.getElementById('refreshQrBtn');

// 初始化
document.addEventListener('DOMContentLoaded', function() {
    setupEventListeners();
});

// 设置事件监听器
function setupEventListeners() {
    // 选择路径按钮
    selectPathBtn.addEventListener('click', selectDownloadPath);
    
    // 清空资源按钮
    clearResourcesBtn.addEventListener('click', clearResources);
    
    // 返回按钮
    backBtn.addEventListener('click', function() {
        window.location.href = '/';
    });
    
    // 复制地址按钮
    copyUrlBtn.addEventListener('click', copyAccessUrl);
    
    // 刷新二维码按钮
    refreshQrBtn.addEventListener('click', refreshQRCode);
}

// 选择下载路径
function selectDownloadPath() {
    // 创建一个临时的文件输入元素来选择目录
    const input = document.createElement('input');
    input.type = 'file';
    input.webkitdirectory = true;
    input.multiple = true;
    
    input.addEventListener('change', function(e) {
        if (e.target.files.length > 0) {
            // 获取选择的目录路径
            const selectedPath = e.target.files[0].webkitRelativePath.split('/')[0];
            const fullPath = e.target.files[0].path ? 
                e.target.files[0].path.split('/').slice(0, -1).join('/') : 
                selectedPath;
            
            // 更新显示
            downloadPathInput.value = fullPath;
            
            // 保存到服务器
            saveDownloadPath(fullPath);
        }
    });
    
    input.click();
}

// 保存下载路径
async function saveDownloadPath(path) {
    try {
        const response = await fetch('/api/set_download_path', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ path: path })
        });
        
        const result = await response.json();
        
        if (result.success) {
            showMessage('下载路径设置成功', 'success');
        } else {
            showMessage('设置失败: ' + result.message, 'error');
        }
    } catch (error) {
        console.error('保存路径失败:', error);
        showMessage('保存失败，请检查网络连接', 'error');
    }
}

// 清空资源
async function clearResources() {
    if (!confirm('确定要清空所有共享资源吗？此操作不可恢复！')) {
        return;
    }
    
    try {
        const response = await fetch('/api/clear_resources', {
            method: 'POST'
        });
        
        const result = await response.json();
        
        if (result.success) {
            showMessage('公共区域已清空', 'success');
        } else {
            showMessage('清空失败: ' + result.message, 'error');
        }
    } catch (error) {
        console.error('清空资源失败:', error);
        showMessage('清空失败，请检查网络连接', 'error');
    }
}

// 复制访问地址
async function copyAccessUrl() {
    try {
        await navigator.clipboard.writeText(accessUrlSpan.textContent);
        showMessage('地址已复制到剪贴板', 'success');
    } catch (error) {
        // 如果clipboard API不可用，使用传统方法
        const textArea = document.createElement('textarea');
        textArea.value = accessUrlSpan.textContent;
        document.body.appendChild(textArea);
        textArea.select();
        document.execCommand('copy');
        document.body.removeChild(textArea);
        showMessage('地址已复制到剪贴板', 'success');
    }
}

// 刷新二维码
async function refreshQRCode() {
    try {
        const response = await fetch('/api/get_access_info');
        const data = await response.json();
        
        if (data.access_url && data.qr_code) {
            qrImage.src = data.qr_code;
            accessUrlSpan.textContent = data.access_url;
            showMessage('二维码已刷新', 'success');
        } else {
            showMessage('刷新失败', 'error');
        }
    } catch (error) {
        console.error('刷新二维码失败:', error);
        showMessage('刷新失败，请检查网络连接', 'error');
    }
}

// 显示消息
function showMessage(message, type) {
    // 创建消息元素
    const messageDiv = document.createElement('div');
    messageDiv.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        padding: 15px 20px;
        border-radius: 6px;
        color: white;
        font-weight: 500;
        z-index: 1000;
        animation: slideIn 0.3s ease;
    `;
    
    if (type === 'success') {
        messageDiv.style.backgroundColor = '#28a745';
    } else if (type === 'error') {
        messageDiv.style.backgroundColor = '#dc3545';
    }
    
    messageDiv.textContent = message;
    
    // 添加动画样式
    const style = document.createElement('style');
    style.textContent = `
        @keyframes slideIn {
            from { transform: translateX(100%); opacity: 0; }
            to { transform: translateX(0); opacity: 1; }
        }
    `;
    document.head.appendChild(style);
    
    document.body.appendChild(messageDiv);
    
    // 3秒后自动移除
    setTimeout(() => {
        if (messageDiv.parentNode) {
            messageDiv.parentNode.removeChild(messageDiv);
        }
    }, 3000);
}
