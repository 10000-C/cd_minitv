"""Single-consumer, durable media import worker. Only job-owned spool files are removed."""
import http.client
import logging
import os
import secrets
import shutil
import time
from pathlib import Path

from sqlalchemy import select, text
from sqlalchemy.orm import Session

from app.db import get_engine
from app.modules.common import bunny
from app.modules.content import source_media
from app.modules.content.import_jobs import ImportJob
from app.modules.content.models import Drama, Episode, MediaUpload
from app.modules.content.upload_service import create_upload_session
from app.modules.ops.flow_router import apply_remote_video

LOG = logging.getLogger('blushdeer.import')
ROOT = Path('/var/lib/blushdeer-import')
ERRORS = {'download':'下载失败：请检查来源是否可用、网络、字幕及 200 MiB 限制', 'allocate':'创建 Bunny 视频失败', 'upload':'视频上传失败', 'transcode':'转码或状态同步失败', 'cover':'封面上传失败', 'subtitle':'字幕上传失败', 'cleanup':'临时文件清理失败'}


def put_video(guid, path):
    library, key = os.environ['BUNNY_STREAM_LIBRARY_ID'], os.environ['BUNNY_STREAM_API_KEY']
    conn = http.client.HTTPSConnection('video.bunnycdn.com', timeout=120)
    try:
        with path.open('rb') as stream:
            conn.request('PUT', f'/library/{library}/videos/{guid}', body=stream,
                         headers={'AccessKey':key,'Content-Length':str(path.stat().st_size),'Content-Type':'application/octet-stream'})
            if conn.getresponse().status not in (200,201):
                raise RuntimeError('Bunny rejected media upload')
    finally:
        conn.close()


def step(db, j, root=ROOT):
    folder = root / str(j.id)
    video = folder / 'source.mp4'
    ep = db.get(Episode, j.episode_id, with_for_update=True)
    if ep is None or (j.video_id and ep.bunny_video_id != j.video_id):
        raise ValueError('Target changed')
    if j.stage == 'download':
        if ep.status != 'not_uploaded' or ep.bunny_video_id:
            raise ValueError('Target no longer empty')
        folder.mkdir(mode=0o700, parents=True, exist_ok=True)
        db.commit()  # do not hold the episode lock during a long network transfer
        source_media.fetch(j.source_id, folder)
        j.subtitle = next((code for code in source_media.LANGUAGES if (folder / f'source.{code}.vtt').is_file()), '')
        j.stage = 'allocate'
    elif j.stage == 'allocate':
        filename = f'import-{j.id}-{j.source_id}.mp4'
        if ep.bunny_video_id and ep.status != 'transcode_failed':
            owned = db.scalar(select(MediaUpload.id).where(MediaUpload.episode_id==ep.id, MediaUpload.video_id==ep.bunny_video_id, MediaUpload.filename==filename))
            if not owned: raise ValueError('Target no longer empty')
            j.video_id = ep.bunny_video_id
        else:
            if ep.status not in ('not_uploaded','transcode_failed'): raise ValueError('Target no longer empty')
            w,h,seconds=source_media.dimensions(video)
            created=create_upload_session(db,episode=ep,filename=filename,mime='video/mp4',size_bytes=video.stat().st_size,width=w,height=h,duration_seconds=seconds)
            j.video_id=created['video_id']
        j.stage='upload'
    elif j.stage == 'upload':
        db.commit()
        remote=bunny.stream_video(j.video_id)
        if not remote.get('hasOriginal') and not remote.get('storageSize') and int(remote.get('status') or 0)<2:
            put_video(j.video_id,video)
        j.stage='transcode'
    elif j.stage == 'transcode':
        remote=bunny.stream_video(j.video_id)
        apply_remote_video(db,ep,remote)
        if int(remote.get('status') or 0) == 4: j.stage='cover'
        elif ep.status == 'transcode_failed' or int(remote.get('status') or 0) in (5,6):
            j.error='转码失败，已保留源文件；请检查后重试'; j.stage='allocate'
        else: j.next_run=int(time.time())+30
    elif j.stage == 'cover':
        video.unlink(missing_ok=True)  # remote finished and its episode binding was committed
        drama=db.get(Drama,ep.drama_id,with_for_update=True); cover=folder/'source.jpg'
        if not drama.cover_url and cover.is_file():
            if not 0 < cover.stat().st_size <= 5*1024**2: raise ValueError('Invalid cover size')
            name=f'covers/{drama.id}/import-{j.id}.jpg'
            bunny.storage_upload(name,cover.read_bytes(),'image/jpeg'); drama.cover_url=bunny.image_url(name)
        j.stage='subtitle'
    elif j.stage == 'subtitle':
        (folder/'source.jpg').unlink(missing_ok=True)
        if j.subtitle and not ep.subtitle_url:
            if j.subtitle not in source_media.LANGUAGES: raise ValueError('Invalid language')
            sub=folder/f'source.{j.subtitle}.vtt'
            if not 0 < sub.stat().st_size <= 2*1024**2: raise ValueError('Invalid caption size')
            content=sub.read_bytes()
            if not content.decode('utf-8-sig').startswith('WEBVTT'): raise ValueError('Invalid VTT')
            name=f'subs/{ep.id}/import-{j.id}.vtt'; bunny.storage_upload(name,content,'text/vtt'); ep.subtitle_url=name
        j.stage='cleanup'
    elif j.stage == 'cleanup':
        if folder.exists(): shutil.rmtree(folder)
        j.stage='done'
    db.commit()


def tick(connection):
    with Session(connection,expire_on_commit=False) as db:
        job=db.scalar(select(ImportJob).where(ImportJob.stage!='done',ImportJob.error=='',ImportJob.next_run<=int(time.time())).order_by(ImportJob.id).limit(1))
        if not job: return False
        jid,stage=job.id,job.stage
        try: step(db,job)
        except Exception as exc:
            db.rollback(); job=db.get(ImportJob,jid)
            if job:
                reference=secrets.token_hex(4); job.error=f'{ERRORS.get(stage,stage)} ({type(exc).__name__}, {reference})';db.commit()
                LOG.warning('import=%s stage=%s failure=%s ref=%s',jid,stage,type(exc).__name__,reference)
        return True


if __name__ == '__main__':
    logging.basicConfig(level=logging.INFO)
    if not bunny.live(): raise SystemExit('Worker requires real Bunny configuration')
    with get_engine().connect() as connection:
        if not connection.scalar(text('SELECT pg_try_advisory_lock(717004929)')): raise SystemExit('Worker already running')
        connection.commit()
        while True:
            if not tick(connection): time.sleep(4)
