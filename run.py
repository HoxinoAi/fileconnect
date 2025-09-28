#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
局域网文件传输工具启动脚本
"""

import sys
import os
import subprocess

def check_python_version():
    """检查Python版本"""
    if sys.version_info < (3, 6):
        print("错误: 需要Python 3.6或更高版本")
        print(f"当前版本: {sys.version}")
        return False
    return True

def install_requirements():
    """安装依赖包"""
    try:
        print("正在检查依赖包...")
        # 检查虚拟环境是否存在
        venv_path = os.path.join(os.path.dirname(__file__), 'venv')
        if not os.path.exists(venv_path):
            print("创建虚拟环境...")
            subprocess.check_call([sys.executable, "-m", "venv", "venv"])
        
        # 使用虚拟环境中的pip安装依赖
        if os.name == 'nt':  # Windows
            pip_path = os.path.join(venv_path, 'Scripts', 'pip')
        else:  # Unix/Linux/macOS
            pip_path = os.path.join(venv_path, 'bin', 'pip')
        
        subprocess.check_call([pip_path, "install", "-r", "requirements.txt"])
        print("依赖包安装完成")
        return True
    except subprocess.CalledProcessError as e:
        print(f"依赖包安装失败: {e}")
        return False

def main():
    """主函数"""
    print("=" * 50)
    print("局域网文件传输工具")
    print("=" * 50)
    
    # 检查Python版本
    if not check_python_version():
        sys.exit(1)
    
    # 安装依赖
    if not install_requirements():
        sys.exit(1)
    
    # 启动应用
    print("\n正在启动文件传输工具...")
    print("程序启动后会自动打开浏览器")
    print("按 Ctrl+C 停止程序")
    print("=" * 50)
    
    try:
        # 使用虚拟环境中的Python运行应用
        venv_path = os.path.join(os.path.dirname(__file__), 'venv')
        if os.name == 'nt':  # Windows
            python_path = os.path.join(venv_path, 'Scripts', 'python')
        else:  # Unix/Linux/macOS
            python_path = os.path.join(venv_path, 'bin', 'python')
        
        subprocess.run([python_path, 'app.py'])
    except KeyboardInterrupt:
        print("\n程序已停止")
    except Exception as e:
        print(f"启动失败: {e}")
        sys.exit(1)

if __name__ == "__main__":
    main()
