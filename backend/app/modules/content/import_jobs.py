"""Operator-only queue: one job owns an explicitly numbered episode."""
import re
from urllib.parse import parse_qs, urlsplit

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import ForeignKey, Integer, String, Text, select
from sqlalchemy.orm import Mapped, mapped_column, Session

from app.db import Base, get_db
from app.modules.content.models import Drama, Episode
from app.modules.ops.router import require_content_writer


class ImportJob(Base):
    __tablename__ = 'episode_import_jobs'
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    episode_id: Mapped[int] = mapped_column(ForeignKey('episodes.id', ondelete='CASCADE'), unique=True)
    source_id: Mapped[str] = mapped_column(String(11))
    actor_id: Mapped[int] = mapped_column(Integer)
    stage: Mapped[str] = mapped_column(String(24), default='download')
    error: Mapped[str] = mapped_column(Text, default='')
    video_id: Mapped[str] = mapped_column(String(64), default='')
    subtitle: Mapped[str] = mapped_column(String(64), default='')
    next_run: Mapped[int] = mapped_column(Integer, default=0)


def source_id(url):
    try:
        u = urlsplit(url.strip())
        if u.scheme != 'https' or u.netloc not in {'www.youtube.com','youtube.com','m.youtube.com','youtu.be'}:
            raise ValueError
        if u.hostname == 'youtu.be':
            value = u.path[1:]
        elif u.path == '/watch':
            value, = parse_qs(u.query).get('v', [])
        elif u.path.startswith('/shorts/'):
            value = u.path[8:]
        else:
            raise ValueError
        if not re.fullmatch(r'[A-Za-z0-9_-]{11}', value):
            raise ValueError
        return value
    except ValueError:
        raise HTTPException(422, '请输入有效的 YouTube 单条视频链接（非播放列表）') from None


class Entry(BaseModel):
    number: int = Field(ge=1, le=10000)
    url: str = Field(max_length=2048)


class Batch(BaseModel):
    entries: list[Entry] = Field(min_length=1, max_length=50)


router = APIRouter(prefix='/admin/v1/dramas/{drama_id}/imports', tags=['media imports'])


@router.post('')
def enqueue(drama_id: int, body: Batch, db: Session = Depends(get_db), actor=Depends(require_content_writer)):
    rows = [(e.number, source_id(e.url)) for e in body.entries]
    if len({n for n, _ in rows}) != len(rows):
        raise HTTPException(422, '集号重复')
    if not db.get(Drama, drama_id, with_for_update=True):
        raise HTTPException(404, '剧集不存在')
    skipped = []
    for n, source in rows:
        ep = db.scalar(select(Episode).where(Episode.drama_id == drama_id, Episode.episode_number == n).with_for_update())
        if ep and (ep.bunny_video_id or ep.status != 'not_uploaded' or db.scalar(select(ImportJob.id).where(ImportJob.episode_id == ep.id))):
            skipped.append(n)
            continue
        if not ep:
            ep = Episode(drama_id=drama_id, episode_number=n, title=f'EP {n}')
            db.add(ep); db.flush()
        db.add(ImportJob(episode_id=ep.id, source_id=source, actor_id=actor.id))
    db.commit()
    return {'queued': len(rows)-len(skipped), 'skipped': skipped}


@router.get('')
def jobs(drama_id: int, db: Session = Depends(get_db), actor=Depends(require_content_writer)):
    rows = db.execute(select(ImportJob, Episode.episode_number, Episode.subtitle_url).join(Episode).where(Episode.drama_id == drama_id).order_by(ImportJob.id.desc()).limit(200))
    return {'items': [dict(id=j.id, episode_id=j.episode_id, number=n, source_id=j.source_id, stage=j.stage, error=j.error, subtitle=j.subtitle or ('已绑定' if bound else '')) for j,n,bound in rows]}


@router.post('/{job_id}/retry')
def retry(drama_id: int, job_id: int, db: Session = Depends(get_db), actor=Depends(require_content_writer)):
    job = db.scalar(select(ImportJob).join(Episode).where(ImportJob.id == job_id, Episode.drama_id == drama_id).with_for_update())
    if not job or not job.error:
        raise HTTPException(409, '只能重试失败的任务')
    job.error, job.next_run = '', 0
    db.commit()
    return {'stage':job.stage}
