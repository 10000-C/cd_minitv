"""Extract one canonical YouTube video, Chinese VTT tracks and its JPEG poster."""
import json
import re
import shutil
import subprocess
from pathlib import Path

from yt_dlp import YoutubeDL

LIMIT = 200 * 1024**2
FORMAT = 'bv*[vcodec^=avc1]+ba[acodec^=mp4a]/b[vcodec^=avc1][acodec^=mp4a]'
LANGUAGES = ('zh-Hant', 'zh-TW', 'zh-HK', 'zh', 'zh-Hans', 'zh-CN')


def fetch(video_id: str, folder: Path):
    if not re.fullmatch(r'[A-Za-z0-9_-]{11}', video_id):
        raise ValueError('Invalid video identifier')
    if shutil.disk_usage(folder).free < 2 * 1024**3:
        raise ValueError('Insufficient workspace capacity')

    def limit(progress):
        if progress.get('downloaded_bytes', 0) > LIMIT or shutil.disk_usage(folder).free < 512 * 1024**2:
            raise ValueError('Download exceeds local limits')

    options = dict(format=FORMAT, merge_output_format='mp4', noplaylist=True, quiet=True, cachedir=False,
                   outtmpl=str(folder / 'source.%(ext)s'), socket_timeout=25, retries=2, fragment_retries=2,
                   max_filesize=LIMIT, progress_hooks=[limit], writethumbnail=True, writesubtitles=True,
                   writeautomaticsub=True, subtitleslangs=list(LANGUAGES), subtitlesformat='vtt/best',
                   postprocessors=[{'key':'FFmpegThumbnailsConvertor','format':'jpg'},
                                   {'key':'FFmpegSubtitlesConvertor','format':'vtt'}])
    with YoutubeDL(options) as ydl:
        ydl.extract_info('https://www.youtube.com/watch?v='+video_id, download=True)
    source = folder / 'source.mp4'
    if not source.is_file() or not 0 < source.stat().st_size <= LIMIT:
        raise ValueError('Missing MP4 or size exceeds limit')


def dimensions(source):
    result = subprocess.run(['ffprobe','-v','error','-select_streams','v:0','-show_entries','stream=width,height:format=duration','-of','json',str(source)], capture_output=True, check=True, timeout=30)
    info=json.loads(result.stdout); track=info['streams'][0]
    return int(track['width']), int(track['height']), round(float(info['format']['duration']))
