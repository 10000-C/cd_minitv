"""Run directly on the deployment host in a fresh isolated database, never via conftest."""
import os
import sys
import tempfile
from pathlib import Path
from unittest.mock import patch
from types import SimpleNamespace
from urllib.parse import urlsplit

if not urlsplit(os.environ['DATABASE_URL']).path.startswith('/blushdeer_import_smoke_'):
    raise SystemExit('An isolated smoke database is required')
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import select
from app import modules
from app.db import get_engine,make_session_factory
from app.modules.content.import_jobs import ImportJob,router,require_content_writer
from app.modules.content import import_worker as worker
from app.modules.content.models import Drama,Episode
from app.modules.content.source_media import fetch

app=FastAPI(); app.include_router(router); client=TestClient(app)
factory=make_session_factory(get_engine())
with factory() as db:
    drama=Drama(title='Isolated import smoke',status='draft',free_episode_count=2,coin_price_per_episode=27); db.add(drama);db.commit();did=drama.id
url=f'/admin/v1/dramas/{did}/imports'
assert client.get(url).status_code==401
app.dependency_overrides[require_content_writer]=lambda:SimpleNamespace(id=1)
with patch('app.modules.content.source_media.YoutubeDL') as adapter, tempfile.TemporaryDirectory() as tmp:
    base=Path(tmp); (base/'source.mp4').write_bytes(b'test video')
    fetch('BaW_jenozKc',base)
    options=adapter.call_args.args[0];assert options['noplaylist'] and options['writethumbnail'] and options['writeautomaticsub'] and options['writesubtitles'];assert 'avc1' in options['format'] and 'mp4a' in options['format']
entry={'number':3,'url':'https://youtu.be/BaW_jenozKc?t=3'}
assert client.post(url,json={'entries':[dict(entry,url='https://example.org/video.mp4')]}).status_code==422
assert client.post(url,json={'entries':[entry,entry]}).status_code==422
assert client.post(url,json={'entries':[entry]}).json()=={'queued':1,'skipped':[]}
assert client.post(url,json={'entries':[entry]}).json()=={'queued':0,'skipped':[3]}

def fixture_download(source,folder):
    (folder/'source.mp4').write_bytes(b'video');(folder/'source.jpg').write_bytes(b'cover');(folder/'source.zh-Hant.vtt').write_text('WEBVTT\n\n00:00.000 --> 00:01.000\n字幕\n')
with tempfile.TemporaryDirectory() as tmp, factory() as db, patch.object(worker.source_media,'fetch',side_effect=fixture_download) as download, patch.object(worker.source_media,'dimensions',return_value=(320,480,3)), patch.object(worker.bunny,'create_stream_video',return_value='fixture-guid') as allocate, patch.object(worker.bunny,'tus_headers',return_value={}), patch.object(worker.bunny,'stream_upload') as upload, patch.object(worker.bunny,'stream_video',return_value={'status':0,'hasOriginal':True,'storageSize':0}), patch.object(worker.bunny,'storage_upload') as store, patch.object(worker.bunny,'image_url',return_value='https://fixture.invalid/cover.jpg'):
    root=Path(tmp); sentinel=root/'not-a-job';sentinel.write_text('preserve')
    j=db.scalar(select(ImportJob));folder=root/str(j.id)
    for expected in ['allocate','upload','transcode','cover','subtitle']:
        if expected=='cover':
            upload.assert_called_once_with('fixture-guid', folder/'source.mp4')
            worker.bunny.stream_video.assert_not_called()
            worker.bunny.stream_video.return_value={'status':4,'length':3}
        worker.step(db,j,root); assert j.stage==expected,(j.stage,expected)
    assert not (folder/'source.mp4').exists() and (folder/'source.zh-Hant.vtt').exists()
    store.side_effect=RuntimeError('fixture outage')
    try: worker.step(db,j,root)
    except RuntimeError: db.rollback()
    else: raise AssertionError('expected subtitle failure')
    assert j.stage=='subtitle' and not (folder/'source.jpg').exists() and (folder/'source.zh-Hant.vtt').exists()
    store.side_effect=None;worker.step(db,j,root);worker.step(db,j,root)
    assert not folder.exists() and sentinel.exists() and j.stage=='done' and download.call_count==1 and upload.call_count==1 and allocate.call_count==1
    ep=db.get(Episode,j.episode_id);assert ep.status=='in_review' and ep.episode_number==3 and ep.subtitle_url.endswith('.vtt')
    drama=db.get(Drama,did);assert drama.status=='draft' and drama.free_episode_count==2 and drama.coin_price_per_episode==27
print('PASS remote API authorization, canonical URL validation, episode mapping, duplicate skip, downloader options, transcode, asset binding, subtitle-only retry and isolated cleanup')
