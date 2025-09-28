#!/bin/bash
# 局域网文件传输工具启动脚本

echo "=================================================="
echo "局域网文件传输工具"
echo "=================================================="

# 检查Python版本
python_version=$(python3 -c "import sys; print(f'{sys.version_info.major}.{sys.version_info.minor}')")
required_version="3.6"

if [ "$(printf '%s\n' "$required_version" "$python_version" | sort -V | head -n1)" != "$required_version" ]; then
    echo "错误: 需要Python 3.6或更高版本"
    echo "当前版本: $python_version"
    exit 1
fi

# 检查虚拟环境
if [ ! -d "venv" ]; then
    echo "创建虚拟环境..."
    python3 -m venv venv
fi

# 激活虚拟环境并安装依赖
echo "安装依赖包..."
source venv/bin/activate
pip install -r requirements.txt

# 启动应用
echo ""
echo "正在启动文件传输工具..."
echo "程序启动后会自动打开浏览器"
echo "按 Ctrl+C 停止程序"
echo "=================================================="

python app.py
