import { useEffect, useState } from 'react';
import { Alert, Button, Input, Modal, Space, Table, message } from 'antd';
import { api, errorText } from '../api';

type Job = { id: number; episode_id: number; number: number; source_id: string; stage: string; error: string; subtitle: string };
const stages: Record<string,string> = { download:'等待或正在下载', allocate:'准备视频', upload:'准备上传至 Bunny', confirm_upload:'上传中或待确认回执', transcode:'等待转码', cover:'绑定封面', subtitle:'绑定中文字幕', cleanup:'清理临时文件', done:'导入完成' };

export function EpisodeImports({ dramaId, refresh }: { dramaId: string; refresh: () => void }) {
  const [open,setOpen]=useState(false), [raw,setRaw]=useState(''), [jobs,setJobs]=useState<Job[]>([]), [busy,setBusy]=useState(false), [error,setError]=useState('');
  const base=`/admin/v1/dramas/${dramaId}/imports`;
  const entries=raw.trim().split(/\r?\n/).filter(Boolean).map(line => { const [number,url,...rest]=line.trim().split(/\s+/); return {number:Number(number),url:rest.length ? '' : url || ''}; });
  const valid=entries.length>0 && entries.length<=50 && entries.every(e=>Number.isInteger(e.number)&&e.number>0&&e.number<=10000&&e.url.startsWith('https://')) && new Set(entries.map(e=>e.number)).size===entries.length;
  useEffect(()=>{
    if (!open) return;
    let live=true;
    const load=()=>api<{items:Job[]}>(base).then(r=>{if(live){setJobs(r.items);setError('');}}).catch(e=>{if(live)setError(errorText(e));});
    void load(); const timer=window.setInterval(load,5000);
    return ()=>{live=false;window.clearInterval(timer);};
  },[open,base]);
  const run=async(fn:()=>Promise<void>)=>{setBusy(true);try{await fn();setJobs((await api<{items:Job[]}>(base)).items);setError('');}catch(e){setError(errorText(e));}finally{setBusy(false);}};
  return <><Button onClick={()=>setOpen(true)}>从链接导入</Button><Modal title="从 YouTube 导入分集" open={open} width={800} onCancel={()=>{setOpen(false);refresh();}} footer={null}>
    <Space direction="vertical" style={{width:'100%'}}>
      <p>每行输入「集号 链接」，最多 50 集。仅导入已获授权的内容。已有视频或已有任务的集数会跳过，不会覆盖。不会自动上架。</p>
      <Input.TextArea rows={4} placeholder={'1 https://www.youtube.com/watch?v=…\n2 https://youtu.be/…'} value={raw} onChange={e=>setRaw(e.target.value)} />
      {entries.length>0 && <div>{valid ? `目标集号：${entries.map(e=>e.number).join('、')}` : '请核对集号、链接和重复行。'}</div>}
      <Button type="primary" disabled={!valid||busy} onClick={()=>void run(async()=>{const r=await api<{queued:number;skipped:number[]}>(base,{method:'POST',body:JSON.stringify({entries})});message.info(`已排队 ${r.queued} 集${r.skipped.length ? `；跳过第 ${r.skipped.join('、')} 集` : ''}`);setRaw('');refresh();})}>确认导入 {entries.length} 集</Button>
      {error&&<Alert type="error" message={error} />}
      <Table size="small" rowKey="id" dataSource={jobs} pagination={{pageSize:8}} columns={[
        {title:'集号',dataIndex:'number'}, {title:'来源视频',dataIndex:'source_id'}, {title:'进度',render:(_,j)=>j.error||stages[j.stage]||j.stage},
        {title:'中文字幕',render:(_,j)=>j.subtitle||(j.stage==='done'?'待补':'—')},
        {title:'操作',render:(_,j)=><Space direction="vertical">{j.error&&<Button size="small" disabled={busy} onClick={()=>void run(async()=>{await api(`${base}/${j.id}/retry`,{method:'POST'});})}>重试此阶段</Button>}{j.stage==='done'&&<label>补传字幕<input aria-label="上传中文字幕" type="file" accept=".vtt" disabled={busy} onChange={e=>{const f=e.target.files?.[0];if(!f)return;const form=new FormData();form.append('file',f);void run(async()=>{await api(`/admin/v1/episodes/${j.episode_id}/subtitle`,{method:'POST',body:form});message.success('字幕已更新');});e.target.value='';}}/></label>}</Space>}
      ]}/>
    </Space></Modal></>;
}
