from flask import Flask, render_template, request, jsonify, send_file, send_from_directory
import os
import json
import uuid
import threading
import webbrowser
import time
from datetime import datetime
import shutil
import socket
import qrcode
import io
import base64
from werkzeug.utils import secure_filename

app = Flask(__name__)
app.config['MAX_CONTENT_LENGTH'] = 500 * 1024 * 1024  # 500MB max file size

# 全局变量
download_path = os.path.join(os.path.expanduser("~"), "Downloads")  # 默认下载路径
shared_resources = []  # 存储共享资源
device_id = str(uuid.uuid4())[:8]  # 设备ID
device_name = f"设备-{device_id}"

# 确保上传目录存在
UPLOAD_FOLDER = 'uploads'
if not os.path.exists(UPLOAD_FOLDER):
    os.makedirs(UPLOAD_FOLDER)

def get_local_ip():
    """获取本机IP地址"""
    try:
        # 方法1：通过连接外部地址获取IP
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(("8.8.8.8", 80))
        ip = s.getsockname()[0]
        s.close()
        
        # 如果获取到的是局域网IP，直接返回
        if ip.startswith(('192.168.', '10.', '172.')):
            return ip
        
        # 方法2：如果上面获取的不是局域网IP，尝试获取所有网络接口
        import subprocess
        try:
            # 使用ip命令获取网络接口信息
            result = subprocess.run(['ip', 'addr', 'show'], capture_output=True, text=True)
            if result.returncode == 0:
                lines = result.stdout.split('\n')
                current_interface = None
                
                for line in lines:
                    # 检测接口名称
                    if ':' in line and ('state UP' in line or 'state UNKNOWN' in line):
                        current_interface = line.split(':')[1].strip().split()[0]
                    
                    # 检测IP地址
                    if 'inet ' in line and current_interface:
                        parts = line.strip().split()
                        for part in parts:
                            if part.startswith(('192.168.', '10.', '172.')):
                                ip_addr = part.split('/')[0]
                                # 跳过回环地址、Docker网络、VPN等
                                if (not ip_addr.startswith('127.') and 
                                    not ip_addr.startswith('172.17.') and 
                                    not ip_addr.startswith('172.18.') and
                                    not ip_addr.startswith('198.18.') and  # 跳过VPN地址
                                    current_interface not in ['lo', 'docker0', 'br-', 'veth', 'Mihomo']):
                                    return ip_addr
        except:
            pass
        
        # 方法3：如果还是没找到合适的IP，返回原来的结果
        return ip
        
    except:
        return "127.0.0.1"

def get_device_info():
    """获取设备信息"""
    return {
        'id': device_id,
        'name': device_name,
        'ip': request.remote_addr if request else get_local_ip()
    }

def generate_qr_code(url):
    """生成二维码"""
    qr = qrcode.QRCode(
        version=1,
        error_correction=qrcode.constants.ERROR_CORRECT_L,
        box_size=10,
        border=4,
    )
    qr.add_data(url)
    qr.make(fit=True)
    
    # 创建二维码图片
    img = qr.make_image(fill_color="black", back_color="white")
    
    # 转换为base64字符串
    buffer = io.BytesIO()
    img.save(buffer, format='PNG')
    buffer.seek(0)
    img_str = base64.b64encode(buffer.getvalue()).decode()
    
    return f"data:image/png;base64,{img_str}"

@app.route('/')
def index():
    """主页面"""
    return render_template('index.html', device_id=device_id, device_name=device_name)

@app.route('/settings')
def settings():
    """设置页面"""
    local_ip = get_local_ip()
    access_url = f"http://{local_ip}:5000"
    qr_code = generate_qr_code(access_url)
    return render_template('settings.html', 
                         download_path=download_path, 
                         access_url=access_url,
                         qr_code=qr_code)

@app.route('/api/set_download_path', methods=['POST'])
def set_download_path():
    """设置下载路径"""
    global download_path
    data = request.get_json()
    new_path = data.get('path', '')
    
    if os.path.exists(new_path) and os.path.isdir(new_path):
        download_path = new_path
        return jsonify({'success': True, 'message': '下载路径设置成功'})
    else:
        return jsonify({'success': False, 'message': '路径不存在或不是有效目录'})

@app.route('/api/get_download_path', methods=['GET'])
def get_download_path():
    """获取当前下载路径"""
    return jsonify({'path': download_path})

@app.route('/api/get_access_info', methods=['GET'])
def get_access_info():
    """获取访问信息"""
    local_ip = get_local_ip()
    access_url = f"http://{local_ip}:5000"
    qr_code = generate_qr_code(access_url)
    return jsonify({
        'access_url': access_url,
        'qr_code': qr_code,
        'device_name': device_name
    })

@app.route('/api/upload', methods=['POST'])
def upload_file():
    """上传文件和消息"""
    try:
        device_info = get_device_info()
        message = request.form.get('message', '').strip()
        files = request.files.getlist('files')
        
        # 处理消息
        if message:
            resource = {
                'id': str(uuid.uuid4()),
                'type': 'message',
                'content': message,
                'device': device_info,
                'timestamp': datetime.now().isoformat()
            }
            shared_resources.append(resource)
        
        # 处理文件
        for file in files:
            if file and file.filename:
                filename = secure_filename(file.filename)
                file_id = str(uuid.uuid4())
                file_path = os.path.join(UPLOAD_FOLDER, f"{file_id}_{filename}")
                file.save(file_path)
                
                resource = {
                    'id': file_id,
                    'type': 'file',
                    'filename': filename,
                    'file_path': file_path,
                    'device': device_info,
                    'timestamp': datetime.now().isoformat(),
                    'size': os.path.getsize(file_path)
                }
                shared_resources.append(resource)
        
        return jsonify({'success': True, 'message': '上传成功'})
    
    except Exception as e:
        return jsonify({'success': False, 'message': f'上传失败: {str(e)}'})

@app.route('/api/resources', methods=['GET'])
def get_resources():
    """获取所有共享资源"""
    return jsonify(shared_resources)

@app.route('/api/download/<file_id>')
def download_file(file_id):
    """下载文件"""
    for resource in shared_resources:
        if resource['id'] == file_id and resource['type'] == 'file':
            return send_file(resource['file_path'], as_attachment=True, download_name=resource['filename'])
    
    return jsonify({'error': '文件不存在'}), 404

@app.route('/api/clear_resources', methods=['POST'])
def clear_resources():
    """清空所有共享资源"""
    global shared_resources
    
    # 删除所有上传的文件
    for resource in shared_resources:
        if resource['type'] == 'file' and os.path.exists(resource['file_path']):
            try:
                os.remove(resource['file_path'])
            except:
                pass
    
    shared_resources = []
    return jsonify({'success': True, 'message': '公共区域已清空'})

def open_browser():
    """延迟打开浏览器"""
    time.sleep(1.5)
    webbrowser.open('http://127.0.0.1:5000')

def cleanup_on_exit():
    """程序退出时清理资源"""
    import atexit
    
    def cleanup():
        # 清空共享资源
        global shared_resources
        for resource in shared_resources:
            if resource['type'] == 'file' and os.path.exists(resource['file_path']):
                try:
                    os.remove(resource['file_path'])
                except:
                    pass
        shared_resources = []
        
        # 删除上传目录
        if os.path.exists(UPLOAD_FOLDER):
            try:
                shutil.rmtree(UPLOAD_FOLDER)
            except:
                pass
    
    atexit.register(cleanup)

if __name__ == '__main__':
    cleanup_on_exit()
    
    # 在新线程中打开浏览器
    browser_thread = threading.Thread(target=open_browser)
    browser_thread.daemon = True
    browser_thread.start()
    
    print(f"文件传输工具启动中...")
    print(f"设备ID: {device_id}")
    print(f"设备名称: {device_name}")
    print(f"访问地址: http://127.0.0.1:5000")
    print("按 Ctrl+C 停止服务器")
    
    try:
        app.run(host='0.0.0.0', port=5000, debug=False)
    except KeyboardInterrupt:
        print("\n正在清理资源...")
        # 清理资源
        for resource in shared_resources:
            if resource['type'] == 'file' and os.path.exists(resource['file_path']):
                try:
                    os.remove(resource['file_path'])
                except:
                    pass
        if os.path.exists(UPLOAD_FOLDER):
            try:
                shutil.rmtree(UPLOAD_FOLDER)
            except:
                pass
        print("资源清理完成，程序退出")
