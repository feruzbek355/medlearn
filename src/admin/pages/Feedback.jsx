import { useState } from 'react'
import { CheckCircle2, MessageCircle, RotateCcw, Trash2 } from 'lucide-react'
import { api, qs } from '../api.js'
import { Badge, Card, Empty, ErrorState, Modal, Pager, Spinner, Tabs, fmtDate, useFetch, useUi } from '../ui.jsx'

export default function Feedback() {
  const [status, setStatus] = useState('new'), [page, setPage] = useState(1), [per, setPer] = useState(25), [reply, setReply] = useState(null), [text, setText] = useState('')
  const { toast, confirm } = useUi()
  const { data, error, loading, reload } = useFetch(() => api('/feedback' + qs({ status, page, per })), [status, page, per])
  const act = async (fn, ok) => { try { await fn(); if (ok) toast(ok); reload() } catch (e) { toast(e.message, 'err') } }
  const send = async () => { try { await api(`/feedback/${reply.id}/reply`, { method: 'POST', body: { text } }); toast('Javob yuborildi'); setReply(null); setText(''); reload() } catch (e) { toast(e.message, 'err') } }
  return (
    <>
      <Tabs value={status} onChange={(v) => { setStatus(v); setPage(1) }} tabs={[['', 'Hammasi'], ['new', 'Yangi'], ['resolved', 'Hal qilingan']]} />
      {error ? <ErrorState error={error} retry={reload} /> : loading && !data ? <Spinner /> : data.rows.length === 0 ? <Empty text="Fikr-mulohaza yo‘q" /> : (
        <div className="col gap">
          {data.rows.map((f) => (
            <Card key={f.id} title={<span>{f.user} {f.username && <span className="muted">@{f.username}</span>} <span className="muted" style={{ fontWeight: 400 }}>· {fmtDate(f.created_at)}</span></span>}
              actions={<>{f.status === 'new' ? <Badge kind="warn">yangi</Badge> : <Badge kind="ok">hal qilingan</Badge>}</>}>
              <p style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{f.text}</p>
              {f.reply && <div className="msg" style={{ marginTop: 10 }}><b>Javobingiz ({fmtDate(f.replied_at)}):</b><div style={{ whiteSpace: 'pre-wrap' }}>{f.reply}</div></div>}
              <div className="row gap wrap mt">
                <button className="btn sm primary" onClick={() => { setReply(f); setText('') }}><MessageCircle size={14} /> Javob yozish</button>
                {f.status === 'new' ? <button className="btn sm" onClick={() => act(() => api(`/feedback/${f.id}`, { method: 'PATCH', body: { status: 'resolved' } }), 'Hal qilindi')}><CheckCircle2 size={14} /> Hal qilindi</button>
                  : <button className="btn sm" onClick={() => act(() => api(`/feedback/${f.id}`, { method: 'PATCH', body: { status: 'new' } }))}><RotateCcw size={14} /> Qayta ochish</button>}
                <button className="btn sm ghost-danger" onClick={async () => { if (await confirm({ title: 'O‘chirish', text: 'Bu fikr o‘chiriladi.', danger: true, ok: 'O‘chirish' })) act(() => api(`/feedback/${f.id}`, { method: 'DELETE' }), 'O‘chirildi') }}><Trash2 size={14} /></button>
              </div>
            </Card>))}
          <Pager page={data.page} per={data.per} total={data.total} onChange={setPage} onPer={(v) => { setPer(v); setPage(1) }} />
        </div>
      )}
      {reply && (
        <Modal title={`${reply.user} ga javob`} onClose={() => setReply(null)} small footer={<><button className="btn" onClick={() => setReply(null)}>Bekor</button><button className="btn primary" disabled={!text.trim()} onClick={send}>Telegram orqali yuborish</button></>}>
          <div className="msg" style={{ marginBottom: 10, whiteSpace: 'pre-wrap' }}>{reply.text}</div>
          <textarea className="input" rows={5} placeholder="Javob matni…" value={text} onChange={(e) => setText(e.target.value)} autoFocus />
          <p className="muted" style={{ fontSize: 12 }}>Foydalanuvchi botga /start bosgan bo‘lishi kerak, aks holda Telegram xabarni yetkazmaydi.</p>
        </Modal>
      )}
    </>
  )
}
