"""Add documented Bunny settings to an existing service env without replacing values."""

import os
import re
import sys
import tempfile
from pathlib import Path

SETTINGS = {
    'BUNNY_MODE': '运行模式：生产使用 real；fake 仅用于本地模拟。',
    'BUNNY_CALLBACK_SECRET': '项目回调验签密钥：保留部署时生成的值；它不是 Bunny Library API Key。',
    'BUNNY_STREAM_LIBRARY_ID': '视频必填：Bunny Stream 视频库的数字 Library ID。批量脚本也需要此值。',
    'BUNNY_STREAM_API_KEY': '视频必填：上述视频库的可写 API Key，用于创建、上传和查询视频；不要填只读或账号级 Key。',
    'BUNNY_STREAM_CDN_HOST': '视频必填：视频库播放 CDN 主机名，例如 vz-xxxx.b-cdn.net；不含 https:// 或路径。',
    'BUNNY_STREAM_TOKEN_KEY': '视频必填：播放 CDN 的 Token Authentication 签名密钥，须与 Bunny 端配置一致。',
    'BUNNY_STORAGE_ZONE': '封面和字幕上传：填写 Bunny Storage Zone 的名称，不是数字 ID。',
    'BUNNY_STORAGE_HOST': '封面和字幕上传：该存储区主区域的上传主机名；复制控制台端点，不含协议和路径。',
    'BUNNY_STORAGE_PASSWORD': '封面和字幕上传：存储区可写访问密码，不是 Bunny 登录密码或只读密码。',
    'BUNNY_IMAGE_CDN_HOST': '封面和字幕分发：绑定到上述存储区的 CDN 主机名，不含协议和路径。',
    'BUNNY_IMAGE_TOKEN_KEY': '字幕签名：文件 CDN 的 Token Authentication 密钥。封面使用普通 URL，修改 CDN 策略后需分别验证。',
    'BUNNY_API_KEY': '可选：账号级 API Key，用于 CDN 缓存清理等管理操作；一般视频上传和播放不需要，未使用时留空。',
    'BUNNY_STREAM_READONLY_API_KEY': '可选：视频库只读 API Key；不能代替上传密钥。',
    'BUNNY_STREAM_PULL_ZONE_ID': '可选：视频 CDN Pull Zone 的数字 ID；不是视频库 ID。',
    'BUNNY_STORAGE_READONLY_PASSWORD': '可选：存储区只读密码；不能用于上传。',
    'BUNNY_IMAGE_PULL_ZONE_ID': '可选：封面和字幕 CDN Pull Zone 的数字 ID。',
}


def annotate(text):
    lines = text.splitlines(keepends=True)
    result, existing = [], set()
    for line in lines:
        match = re.match(r'^\s*(?:export\s+)?(BUNNY_\w+)=', line)
        if match and (key := match[1]) in SETTINGS:
            if key in existing:
                raise ValueError(f'Duplicate setting: {key}; no changes written')
            existing.add(key)
            comment = '# ' + SETTINGS[key] + '\n'
            if not result or result[-1] != comment:
                result.append(comment)
        result.append(line)
    missing = [key for key in SETTINGS if key not in existing]
    if missing:
        result.append('\n\n# Bunny 配置：只在服务器填写实际凭据；未使用的可选项留空。\n')
        for key in missing:
            if key in ('BUNNY_MODE', 'BUNNY_CALLBACK_SECRET'):
                raise ValueError(f'Missing initialized {key}; refusing to invent a value')
            result.extend(('# ' + SETTINGS[key] + '\n', key + '=\n'))
    return ''.join(result)


if __name__ == '__main__':
    path = Path(sys.argv[1])
    if path.is_symlink() or not path.is_file():
        raise SystemExit('Expected an existing regular env file')
    original = path.read_bytes()
    updated = annotate(original.decode('utf-8')).encode('utf-8')
    if updated != original:
        stat = path.stat()
        with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as tmp:
            try:
                os.fchown(tmp.fileno(), stat.st_uid, stat.st_gid)
                os.fchmod(tmp.fileno(), 0o600)
                tmp.write(updated)
                tmp.flush()
                os.fsync(tmp.fileno())
                if path.read_bytes() != original:
                    raise RuntimeError('Concurrent env edit; refusing to overwrite')
                os.replace(tmp.name, path)
            finally:
                Path(tmp.name).unlink(missing_ok=True)
    print(f'Verified {len(SETTINGS)} documented Bunny settings; no values printed.')
