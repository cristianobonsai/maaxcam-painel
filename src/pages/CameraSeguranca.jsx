import { useState, useEffect, useCallback } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { api, ApiError } from '../lib/api'
import { usePermissions } from '../hooks/usePermissions'
import LocationEditor from '../LocationEditor.jsx'
import CartaoPanel from '../CartaoPanel.jsx'
import IntegracaoPanel from '../IntegracaoPanel.jsx'
import { abasDaCamera, lerFuncao, seloIntegracao } from '../lib/funcaoCamera'
import FuncaoCamera from '../components/FuncaoCamera'
import SeloIntegracao from '../components/SeloIntegracao'
import AvisoPreco from '../components/AvisoPreco'
import AudioLinkPanel from '../components/AudioLinkPanel.jsx'
import FtpIpCard from '../FtpIpCard.jsx'

const PLAY_BASE = 'https://play.livebybit.com'
const msg = (e) => (e instanceof ApiError ? e.message : 'Erro inesperado.')

function Icon({ path, className = '' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
      strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d={path} />
    </svg>
  )
}

function CopyButton({ text }) {
  const [done, setDone] = useState(false)
  return (
    <button
      onClick={async () => { try { await navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 1500) } catch {} }}
      className="shrink-0 rounded-md bg-slate-700 hover:bg-slate-600 px-3 py-1.5 text-xs text-white">
      {done ? 'Copiado!' : 'Copiar'}
    </button>
  )
}

function Field({ label, value, hint }) {
  return (
    <div className="space-y-1">
      <div className="text-xs uppercase tracking-wide text-slate-400">{label}</div>
      <div className="flex gap-2 items-center">
        <code className="flex-1 truncate rounded-md bg-slate-900 border border-slate-700 px-3 py-2 text-sm text-emerald-300">{value}</code>
        <CopyButton text={value} />
      </div>
      {hint && <div className="text-xs text-slate-500">{hint}</div>}
    </div>
  )
}

function Card({ title, icon, badge, children }) {
  return (
    <section className="rounded-xl border border-slate-700 bg-slate-800/60 p-4 space-y-3">
      {(title || badge) && (
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-base font-semibold text-white flex items-center gap-2">
            {icon && <Icon path={icon} className="h-5 w-5 text-slate-400" />}
            {title}
          </h2>
          {badge}
        </div>
      )}
      {children}
    </section>
  )
}

function LockedNote({ children }) {
  return (
    <div className="rounded-md border border-slate-700 bg-slate-900/50 px-3 py-3 text-sm text-slate-400 flex items-start gap-2">
      <Icon path="M19 11H5a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7a2 2 0 0 0-2-2ZM7 11V7a5 5 0 0 1 10 0v4" className="h-4 w-4 mt-0.5 shrink-0" />
      <span>{children}</span>
    </div>
  )
}

function StatusDot({ color }) {
  const map = { green: 'bg-emerald-400', blue: 'bg-sky-400', yellow: 'bg-amber-400', orange: 'bg-orange-400', red: 'bg-red-400', gray: 'bg-slate-500' }
  return <span className={`inline-block h-2.5 w-2.5 rounded-full ${map[color] || 'bg-slate-500'}`} />
}

function Metric({ label, value }) {
  return (
    <div className="rounded-md bg-slate-900/60 border border-slate-700 px-3 py-2">
      <div className="text-xs uppercase tracking-wide text-slate-500">{label}</div>
      <div className="text-base font-semibold text-white">{value ?? '—'}</div>
    </div>
  )
}

const ABAS = { edit: 'Editar', stream: 'Transmissão', security: 'Segurança', local: 'Localização', monitor: 'Monitoramento', cartao: 'Cartões', integracao: 'Integração' }

function MonitorPanel({ id }) {
  const [mon, setMon] = useState(null)
  const [err, setErr] = useState('')
  const [loading, setLoading] = useState(true)
  const fetchMon = useCallback(async () => {
    try { setErr(''); setMon(await api.get(`/api/cameras/${id}/monitoring`)) }
    catch (e) { setErr(msg(e)) }
    finally { setLoading(false) }
  }, [id])
  useEffect(() => { fetchMon(); const t = setInterval(fetchMon, 20000); return () => clearInterval(t) }, [fetchMon])
  // [AVISOS] silenciar/reativar os avisos desta câmera (Etapa 3A): o estado e o histórico continuam aparecendo
  const [noticeBusy, setNoticeBusy] = useState(false)
  const [noticeErr, setNoticeErr] = useState('')
  const setNotice = async (mode) => {
    setNoticeBusy(true); setNoticeErr('')
    try {
      const res = await api.put(`/api/cameras/${id}/notice`, { mode })
      setMon(prev => (prev ? { ...prev, notice: res } : prev))
    } catch (e) { setNoticeErr(msg(e)) }
    finally { setNoticeBusy(false) }
  }
  // [CRÔNICAS] parar/retomar o resumo semanal desta câmera (Etapa 3B)
  const [chronicBusy, setChronicBusy] = useState(false)
  const [chronicErr, setChronicErr] = useState('')
  const setChronicSummary = async (on) => {
    setChronicBusy(true); setChronicErr('')
    try {
      const res = await api.put(`/api/cameras/${id}/chronic-summary`, { on })
      setMon(prev => (prev && prev.chronic ? { ...prev, chronic: { ...prev.chronic, summary_on: res.summary_on } } : prev))
    } catch (e) { setChronicErr(msg(e)) }
    finally { setChronicBusy(false) }
  }

  if (loading) return <p className="text-sm text-slate-400">Carregando monitoramento…</p>
  if (err) return <p className="text-sm text-red-400">{err}</p>
  if (!mon) return null

  const tipoLabel = { hls: 'HLS direto', youtube: 'YouTube', grupo: 'Grupo' }[mon.tipo] || mon.tipo
  // [INGEST] chave RTMP em uso por dois equipamentos (o segundo é bloqueado pelo gateway; o primeiro segue no ar)
  const dup = !!mon.ingest?.duplicate
  const conexao = dup
    ? { c: 'orange', t: 'Chave em uso por dois equipamentos' }
    : mon.conexao === 'conectada' ? { c: 'green', t: 'Conectada' } : { c: 'red', t: 'Sem sinal' }
  const estab = mon.estabilidade === 'instavel'
    ? { c: 'red', t: `Instável (${mon.drops_24h} quedas/24h)` }
    : { c: 'green', t: `Estável (${mon.drops_24h} quedas/24h)` }
  const saidaMap = {
    no_ar: { c: 'green', t: 'No ar (YouTube)' },
    publicando: { c: 'green', t: 'Publicando (HLS)' },
    no_grupo: { c: 'green', t: 'No grupo' },
    desligado: { c: 'yellow', t: 'Relay desligado' },
    '—': { c: 'gray', t: '—' },
  }
  const saida = saidaMap[mon.saida] || { c: 'gray', t: mon.saida }
  const ajustes = mon.ajustes === 'ajustar' ? { c: 'orange', t: 'Precisa ajustar' } : { c: 'green', t: 'OK' }
  // [CAMERA-HEALTH] participação da câmera no rodízio do grupo
  const saude = mon.health === 'instavel'
    ? { c: 'orange', t: `Instável — fora do rodízio${mon.health_returns_in_s != null ? ` (volta em ~${Math.max(1, Math.ceil(mon.health_returns_in_s / 60))} min)` : ''}` }
    : { c: 'green', t: 'Estável' }
  const mostraSaude = !!mon.health_active && (mon.tipo === 'grupo' || mon.health === 'instavel')
  const historico = mon.health_active ? (mon.health_history || []) : []
  // [INGEST] diagnóstico + histórico unificado (liberado por conta no backend; sem isso a tela fica como antes)
  const diag = mon.diag?.enabled ? mon.diag : null
  const mostraDiag = !!diag && diag.cause !== 'ok' && !dup
  const hist = mon.diag?.enabled ? (mon.history || []) : null
  const histCor = { queda: 'text-red-300', volta: 'text-emerald-300', troca_ip: 'text-orange-300', bloqueio: 'text-orange-300', rodizio: 'text-orange-300', plataforma: 'text-slate-400' }

  // [TIPO-CAMERA] estado do envio de capturas
  const funcao = lerFuncao(mon)
  const cartaoIntegracao = funcao.integracao && (
    <Card title="Integração" icon="M4 12h16M13 5l7 7-7 7">
      <SeloIntegracao selo={seloIntegracao(mon.integracao_status)} />
      <p className="text-sm text-slate-400">
        Último recebimento: <span className="text-slate-200">{mon.integracao_status?.desde ? new Date(mon.integracao_status.desde).toLocaleString('pt-BR') : '—'}</span>
      </p>
    </Card>
  )
  if (!funcao.video) return <div className="max-w-3xl space-y-5">{cartaoIntegracao}</div>

  const chronic = mon.chronic || null
  const notice = mon.notice || null
  const noticeText = !notice || notice.mode === 'off' ? 'Ligados'
    : notice.mode === 'sempre' ? 'Silenciados'
    : `Silenciados até ${new Date(notice.muted_until * 1000).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}`
  const noticeBtn = 'rounded-md border border-slate-600 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700 disabled:opacity-50'

  const Row = ({ label, dot, text }) => (
    <div className="flex items-center justify-between gap-3 rounded-md bg-slate-900/60 px-3 py-2.5">
      <span className="text-sm text-slate-400">{label}</span>
      <span className="flex items-center gap-2 text-sm font-medium text-white"><StatusDot color={dot} />{text}</span>
    </div>
  )

  return (
    <div className="max-w-3xl space-y-5">
      <Card title="Estado da câmera" icon="M22 12h-4l-3 9L9 3l-3 9H2">
        <div className="flex items-center justify-between">
          <span className="text-sm text-slate-400">Tipo / saída</span>
          <span className="rounded-full bg-slate-700 px-3 py-1 text-xs font-medium text-slate-200">{tipoLabel}</span>
        </div>
        <div className="space-y-2">
          <Row label="Conexão com o servidor" dot={conexao.c} text={conexao.t} />
          <Row label="Estabilidade (24h)" dot={estab.c} text={estab.t} />
          <Row label="Saída" dot={saida.c} text={saida.t} />
          {mostraSaude && <Row label="Rodízio do grupo" dot={saude.c} text={saude.t} />}
          <Row label="Ajustes (configuração)" dot={ajustes.c} text={ajustes.t} />
          {notice && <Row label="Avisos desta câmera" dot={notice.mode === 'off' ? 'green' : 'yellow'} text={noticeText} />}
          {chronic && <Row label="Resumo semanal desta câmera" dot={chronic.summary_on ? 'green' : 'gray'} text={chronic.summary_on ? 'Ligado' : 'Desligado'} />}
        </div>
        {chronic && (
          <div className="rounded-md bg-sky-500/10 border border-sky-500/30 text-sky-100 text-sm px-3 py-2 space-y-2">
            <div>
              <strong>Estamos acompanhando esta câmera.</strong> Na última semana ela ficou sem sinal <strong>{chronic.drops_week} {chronic.drops_week === 1 ? 'vez' : 'vezes'}</strong>, em <strong>{chronic.days_bad} dos 7 dias</strong>. Queremos que ela funcione bem para você, por isso estamos acompanhando de perto.
            </div>
            {chronic.economy && (
              <div>
                Para manter o serviço estável, <strong>reduzimos temporariamente</strong> a frequência da foto automática e dos reinícios da transmissão para o YouTube desta câmera. <strong>A imagem e o link seguem funcionando normalmente.</strong> Quando ela ficar 7 dias estável, tudo volta ao normal sozinho.
              </div>
            )}
            {(chronic.what_to_check || []).length > 0 && (
              <>
                <div className="font-medium">O que costuma resolver:</div>
                <ul className="list-disc pl-5 space-y-0.5">
                  {chronic.what_to_check.map((w, i) => <li key={i}>{w}</li>)}
                </ul>
              </>
            )}
            {chronic.can_edit && (
              <div>
                <button type="button" disabled={chronicBusy} className={noticeBtn} onClick={() => setChronicSummary(!chronic.summary_on)}>
                  {chronic.summary_on ? 'Parar de receber o resumo semanal' : 'Receber o resumo semanal'}
                </button>
              </div>
            )}
            {chronicErr && <p className="text-xs text-red-300">{chronicErr}</p>}
            <p className="text-xs text-sky-200/70">Precisa de ajuda? Escreva para suporte@livebybit.com.</p>
          </div>
        )}
        {notice && (
          <div className="space-y-2">
            {notice.can_edit && (
              <div className="flex flex-wrap gap-2">
                {notice.mode !== '7d' && <button type="button" disabled={noticeBusy} className={noticeBtn} onClick={() => setNotice('7d')}>Silenciar 7 dias</button>}
                {notice.mode !== 'sempre' && <button type="button" disabled={noticeBusy} className={noticeBtn} onClick={() => setNotice('sempre')}>Não avisar mais</button>}
                {notice.mode !== 'off' && <button type="button" disabled={noticeBusy} className={noticeBtn} onClick={() => setNotice('off')}>Reativar</button>}
              </div>
            )}
            {noticeErr && <p className="text-xs text-red-400">{noticeErr}</p>}
            <p className="text-xs text-slate-500">Silenciar vale só para os avisos. O estado e o histórico continuam aqui.</p>
          </div>
        )}
        {dup && (
          <div className="rounded-md bg-orange-500/15 border border-orange-500/30 text-orange-200 text-sm px-3 py-2">
            <strong>Chave RTMP em uso por dois equipamentos:</strong> um segundo equipamento{mon.ingest.ip_blocked ? ` (IP ${mon.ingest.ip_blocked})` : ''} está tentando transmitir com a mesma chave desta câmera{mon.ingest.since_ts ? ` desde ${new Date(mon.ingest.since_ts * 1000).toLocaleString('pt-BR')}` : ''}{mon.ingest.attempts ? ` (${mon.ingest.attempts} tentativas bloqueadas)` : ''}. <strong>Bloqueamos o segundo equipamento; a transmissão original segue no ar.</strong> Cada equipamento precisa da sua própria câmera e chave: se for uma câmera nova, cadastre-a em Câmeras → Adicionar câmera; se foi engano, desligue ou reconfigure o equipamento duplicado.
          </div>
        )}
        {mostraDiag && (
          <div className={`rounded-md border text-sm px-3 py-2 ${diag.severity === 'crit' ? 'bg-red-500/15 border-red-500/30 text-red-200' : 'bg-orange-500/15 border-orange-500/30 text-orange-200'}`}>
            <strong>{diag.title}</strong>
            {diag.since_ts ? <span className="opacity-80"> (desde {new Date(diag.since_ts * 1000).toLocaleString('pt-BR')})</span> : null}
            <ul className="mt-1 list-disc pl-5 space-y-0.5">
              {(diag.facts || []).map((f, i) => <li key={i}>{f}</li>)}
            </ul>
            {(diag.what_to_check || []).length > 0 && (
              <>
                <div className="mt-2 font-medium">O que conferir:</div>
                <ul className="list-disc pl-5 space-y-0.5">
                  {diag.what_to_check.map((w, i) => <li key={i}>{w}</li>)}
                </ul>
              </>
            )}
          </div>
        )}
        {mostraSaude && mon.health === 'instavel' && (
          <div className="rounded-md bg-orange-500/15 border border-orange-500/30 text-orange-200 text-sm px-3 py-2">
            <strong>Câmera instável:</strong> {mon.health_reason || 'oscilações frequentes'}. Ela saiu do rodízio do grupo e volta sozinha quando ficar estável. Verifique a câmera e a internet do local.
          </div>
        )}
        {mon.ajustes === 'ajustar' && mon.ajustes_motivo && (
          <div className="rounded-md bg-orange-500/15 border border-orange-500/30 text-orange-200 text-sm px-3 py-2">
            <strong>Precisa ajustar:</strong> {mon.ajustes_motivo}. Diminua o I-Frame/GOP da câmera (ideal ~2s) e, se necessário, ajuste o bitrate.
          </div>
        )}
      </Card>

      {cartaoIntegracao}

      <Card title="Números da transmissão" icon="M3 3v18h18M7 14l3-3 4 4 5-6">
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          <Metric label="Resolução" value={mon.resolucao} />
          <Metric label="FPS" value={mon.fps} />
          <Metric label="Bitrate" value={mon.bitrate_kbps ? `${mon.bitrate_kbps} Kbps` : null} />
          <Metric label="Keyframe" value={mon.keyframe_s ? `${mon.keyframe_s}s` : null} />
          <Metric label="Quedas (24h)" value={mon.drops_24h} />
          <Metric label="Codec" value={mon.codec} />
        </div>
        <p className="text-xs text-slate-500">Atualiza sozinho a cada 20s. Resolução/FPS lidos da câmera; bitrate e keyframe medidos no servidor.</p>
      </Card>

      {hist && (
        <Card title="Histórico (últimos 7 dias)" icon="M12 8v4l3 3M3 12a9 9 0 1 0 18 0 9 9 0 0 0-18 0">
          {hist.length === 0 ? (
            <p className="text-sm text-slate-400">Nenhum evento nos últimos 7 dias.</p>
          ) : (
            <div className="space-y-1.5">
              {hist.map((ev, i) => (
                <div key={i} className="rounded-md bg-slate-900/60 px-3 py-2 text-sm">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-slate-400">{new Date(ev.ts * 1000).toLocaleString('pt-BR')}</span>
                    <span className={histCor[ev.type] || 'text-slate-300'}>{ev.title}</span>
                  </div>
                  {ev.detail ? <div className="mt-0.5 text-right text-xs text-slate-500">{ev.detail}</div> : null}
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {!hist && historico.length > 0 && (
        <Card title="Saídas do rodízio (últimos 7 dias)" icon="M12 8v4l3 3M3 12a9 9 0 1 0 18 0 9 9 0 0 0-18 0">
          <div className="space-y-1.5">
            {historico.map((ev, i) => (
              <div key={i} className="flex items-center justify-between gap-3 rounded-md bg-slate-900/60 px-3 py-2 text-sm">
                <span className="text-slate-400">{new Date(ev.ts * 1000).toLocaleString('pt-BR')}</span>
                <span className={ev.to === 'instavel' ? 'text-orange-300' : 'text-emerald-300'}>
                  {ev.to === 'instavel' ? `Saiu do rodízio — ${ev.reason || 'instável'}` : 'Voltou ao rodízio'}
                </span>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  )
}

export default function CameraSeguranca() {
  const perms = usePermissions()
  const { id } = useParams()
  const navigate = useNavigate()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [tab, setTab] = useState('edit')
  const [newDomain, setNewDomain] = useState('')
  const [newCidr, setNewCidr] = useState('')
  const [newCidrLabel, setNewCidrLabel] = useState('')
  const [newTokenLabel, setNewTokenLabel] = useState('')
  const [ytKey, setYtKey] = useState('')
  const [edit, setEdit] = useState(null)
  const [cam, setCam] = useState(null)
  const [editSaving, setEditSaving] = useState(false)
  const [editError, setEditError] = useState('')
  const [editOk, setEditOk] = useState(false)

  const load = useCallback(async () => {
    setLoading(true); setError('')
    try {
      const sec = await api.get(`/api/cameras/${id}/security`)
      try { sec.caps = await api.get(`/api/cameras/${id}/caps`) } catch {}
      setData(sec)
    }
    catch (e) { setError(msg(e)) }
    finally { setLoading(false) }
  }, [id])

  useEffect(() => { load() }, [load])
  useEffect(() => { if (data) setYtKey(data.youtube_key || '') }, [data])

  const aplicarCamera = useCallback((c) => {
    if (!c) return
    setCam(c)
    setEdit({ name: c.name || '', brand: c.brand || '', cloud: c.cloud || '', project: c.project || '', enabled: !!c.enabled, quality_tier: c.quality_tier || '1080p', usa_video: lerFuncao(c).video, usa_integracao: lerFuncao(c).integracao })
  }, [])

  useEffect(() => {
    let alive = true
    api.get(`/api/cameras/${id}`)
      .then((c) => { if (alive) aplicarCamera(c) })
      .catch(() => {})
    return () => { alive = false }
  }, [id, aplicarCamera])

  async function saveEdit() {
    if (!edit || !edit.name.trim()) { setEditError('O nome é obrigatório.'); return }
    if (!edit.usa_video && !edit.usa_integracao) { setEditError('Marque pelo menos uma opção.'); return }
    setEditSaving(true); setEditError(''); setEditOk(false)
    try {
      await api.put(`/api/cameras/${id}`, { name: edit.name.trim(), brand: edit.brand.trim(), cloud: edit.cloud.trim(), project: edit.project.trim(), enabled: edit.enabled, quality_tier: edit.quality_tier, usa_video: edit.usa_video, usa_integracao: edit.usa_integracao })
      aplicarCamera(await api.get(`/api/cameras/${id}`))
      await load()
      setEditOk(true)
      setTimeout(() => setEditOk(false), 3000)
    } catch (e) { setEditError(msg(e)) }
    finally { setEditSaving(false) }
  }

  const run = async (fn) => { setBusy(true); setError(''); try { await fn(); await load() } catch (e) { setError(msg(e)) } finally { setBusy(false) } }

  const onAudioFile = (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    run(async () => {
      const fd = new FormData()
      fd.append('file', file)
      await api.upload(`/api/cameras/${id}/audio`, fd)
    })
  }

  if (loading) return <div className="min-h-screen text-slate-300 p-6">Carregando…</div>
  if (!data) return (
    <div className="min-h-screen text-slate-300 p-6 space-y-2">
      <p className="text-red-400">{error || 'Não foi possível carregar.'}</p>
      <button onClick={() => navigate('/painel/cameras')} className="text-blue-400 underline">← Voltar</button>
    </div>
  )

  const isPrivate = data.stream_privacy === 'private'
  const embedUrl = `${PLAY_BASE}/embed/${data.playback_id}`
  const previewUrl = data.preview_token ? `${embedUrl}?token=${data.preview_token}` : embedUrl
  const iframeSnippet = `<iframe src="${embedUrl}" width="640" height="360" frameborder="0" allowfullscreen allow="autoplay; fullscreen"></iframe>`

  // Plano: o backend pode mandar data.caps = { embed, youtube, audio }.
  // Enquanto não mandar, libera tudo (mesmo comportamento de hoje, sem regressão).
  const caps = data.caps || { embed: true, youtube: true, audio: true, snapshot: true }
  const firstToken = (data.tokens && data.tokens[0] && data.tokens[0].token) || ''
  const snapshotBase = `${import.meta.env.VITE_API_URL || 'https://api.livebybit.com'}/api/cameras/${id}/snapshot.jpg`
  const snapshotLink = isPrivate && firstToken ? `${snapshotBase}?key=${firstToken}` : snapshotBase

  // [TIPO-CAMERA] so aparecem as abas que valem para este tipo (sem a resposta da camera, todas)
  const abas = cam ? abasDaCamera(cam) : Object.keys(ABAS)
  const aba = abas.includes(tab) ? tab : 'edit'
  const funcao = lerFuncao(cam)

  return (
    <div className="h-screen overflow-y-auto text-slate-200">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 py-6 space-y-6 relative z-10">

        <div className="flex items-start justify-between gap-4">
          <div>
            <button onClick={() => navigate('/painel/cameras')} className="mb-1 inline-flex items-center gap-1.5 text-sm text-slate-400 hover:text-white">
              <Icon path="M15 18l-6-6 6-6" className="h-4 w-4" /> Câmeras
            </button>
            <h1 className="font-display text-2xl font-bold text-white">{data.name || data.camera_id}</h1>
            <div className="text-xs text-slate-500">{data.camera_id}</div>
          </div>
          {funcao.video && (
            <span className={`rounded-full px-3 py-1 text-xs font-medium ${isPrivate ? 'bg-red-500/20 text-red-300' : 'bg-emerald-500/20 text-emerald-300'}`}>
              {isPrivate ? 'Privado' : 'Público'}
            </span>
          )}
        </div>

        {error && <div className="rounded-md bg-red-500/15 border border-red-500/30 text-red-300 text-sm px-3 py-2">{error}</div>}

        <div className="flex gap-6 border-b border-slate-700">
          {abas.map((key) => (
            <button key={key} onClick={() => setTab(key)}
              className={`pb-3 text-sm font-semibold border-b-2 -mb-px ${aba === key ? 'border-blue-500 text-white' : 'border-transparent text-slate-400 hover:text-slate-200'}`}>
              {ABAS[key]}
            </button>
          ))}
        </div>

        {aba === 'edit' ? (
          <div className="max-w-2xl">
            <Card title="Dados da câmera" icon="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5z">
              {!edit ? (
                <p className="text-sm text-slate-400">Carregando…</p>
              ) : (
                <div className="space-y-4">
                  <div className="space-y-1">
                    <div className="text-xs uppercase tracking-wide text-slate-400">Nome *</div>
                    <input value={edit.name} onChange={(e) => setEdit((p) => ({ ...p, name: e.target.value }))} placeholder="Ex.: Portão da frente"
                      className="w-full rounded-md bg-slate-900 border border-slate-700 px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none" />
                  </div>
                  <div className="space-y-1">
                    <div className="text-xs uppercase tracking-wide text-slate-400">Marca <span className="lowercase text-slate-500">(opcional)</span></div>
                    <input value={edit.brand} onChange={(e) => setEdit((p) => ({ ...p, brand: e.target.value }))} placeholder="Ex.: Intelbras, Hikvision"
                      className="w-full rounded-md bg-slate-900 border border-slate-700 px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none" />
                  </div>
                  <div className="space-y-1">
                    <div className="text-xs uppercase tracking-wide text-slate-400">Cloud <span className="lowercase text-slate-500">(opcional)</span></div>
                    <input value={edit.cloud} onChange={(e) => setEdit((p) => ({ ...p, cloud: e.target.value }))} placeholder="Ex.: iCSee, Tuya, própria"
                      className="w-full rounded-md bg-slate-900 border border-slate-700 px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none" />
                  </div>
                  <div className="space-y-1">
                    <div className="text-xs uppercase tracking-wide text-slate-400">Projeto/Cliente <span className="lowercase text-slate-500">(opcional)</span></div>
                    <input value={edit.project} onChange={(e) => setEdit((p) => ({ ...p, project: e.target.value }))} placeholder="Ex.: Condomínio X"
                      className="w-full rounded-md bg-slate-900 border border-slate-700 px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none" />
                  </div>
                  <FuncaoCamera video={edit.usa_video} integracao={edit.usa_integracao} onChange={(campo, v) => setEdit((p) => ({ ...p, [campo]: v }))} />
                  <AvisoPreco
                    atual={cam}
                    novo={{ plan: edit.usa_integracao && !lerFuncao(cam).integracao && cam?.plan === 'basico' ? 'pro' : cam?.plan, usa_video: edit.usa_video, usa_integracao: edit.usa_integracao }}
                  />
                  {edit.usa_video && (
                  <div className="space-y-1">
                    <div className="text-xs uppercase tracking-wide text-slate-400">Qualidade contratada</div>
                    <select value={edit.quality_tier} onChange={(e) => setEdit((p) => ({ ...p, quality_tier: e.target.value }))}
                      className="w-full rounded-md bg-slate-900 border border-slate-700 px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none">
                      <option value="1080p">1080p ou inferior (15 fps)</option>
                      <option value="2k">2K / QHD (30 fps)</option>
                      <option value="4k">4K / UHD (30 fps)</option>
                    </select>
                    <p className="text-xs text-amber-300/90">Qualidades acima de 1080p têm custo adicional. Cobramos pelo que sua câmera realmente envia: se houver diferença entre o contratado e o enviado, você será avisado para ajustar.</p>
                  </div>
                  )}
                  <label className="flex items-center gap-2">
                    <input type="checkbox" checked={edit.enabled} onChange={(e) => setEdit((p) => ({ ...p, enabled: e.target.checked }))} className="size-4" />
                    <span className="text-sm text-slate-300">Câmera ativa</span>
                  </label>
                  {editError && <p className="text-sm text-red-400">{editError}</p>}
                  <div className="flex items-center gap-3">
                    {perms.canEditCameras && (
                      <button disabled={editSaving} onClick={saveEdit}
                        className="rounded-md bg-blue-600 hover:bg-blue-500 disabled:opacity-50 px-4 py-2 text-sm text-white">
                        {editSaving ? 'Salvando…' : 'Salvar'}
                      </button>
                    )}
                    {editOk && (
                      <span className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-400">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4"><path d="M20 6L9 17l-5-5" /></svg>
                        Alterações salvas
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500">A localização fica na aba <strong>Localização</strong>{edit.usa_video && <> e a chave do YouTube na aba <strong>Transmissão</strong></>}.</p>
                </div>
              )}
            </Card>
          </div>
        ) : aba === 'stream' ? (
          <div className="grid grid-cols-1 lg:grid-cols-[1.55fr_1fr] gap-5 items-start">

            <div className="space-y-5">
              <Card title="Verificar transmissão" icon="M5 3l14 9-14 9V3z">
                <div className="aspect-video w-full overflow-hidden rounded-lg bg-black">
                  <iframe key={data.playback_id + data.stream_privacy} src={previewUrl} className="w-full h-full" allow="autoplay; fullscreen" />
                </div>
                <p className="text-xs text-slate-500">Se a imagem aparecer, a câmera está enviando para o servidor.</p>
                <div className="mt-2 rounded-md border border-sky-500/30 bg-sky-500/10 px-3 py-2.5 text-xs text-sky-200/90">
                  Acabou de configurar a câmera? O vídeo pode levar até <strong>3 minutos</strong> para aparecer aqui. Se demorar mais que isso, confira se a <strong>URL RTMP</strong> e a <strong>chave</strong> estão corretas na câmera, e se ela está ligada e conectada à internet.
                </div>
              </Card>

              <Card title="Transmissão (RTMP)" icon="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12">
                <Field label="URL RTMP" value={data.rtmp_url} hint="Cole isto na sua câmera IP (campo de servidor/URL RTMP) para começar a transmitir." />
                <div className="rounded-md border border-sky-500/30 bg-sky-500/10 px-3 py-2.5 text-sm text-sky-200">
                  🔑 Use esta chave em <strong>um único equipamento</strong>. Para outra câmera, adicione uma <strong>nova câmera</strong> — cada equipamento precisa da sua própria chave.
                </div>
                <div className="rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2.5 text-sm text-amber-200">
                  🔊 <strong>Áudio:</strong> configure a câmera em <strong>G.711A</strong>. Evite <strong>AAC</strong> — pode causar atraso na abertura do vídeo.
                </div>
              </Card>

              <Card title="Link da foto (time-lapse)" icon="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM9 22V12h6v10">
                {!caps.snapshot ? (
                  <LockedNote>O link da foto (time-lapse) está disponível nos planos Pro e Premium.</LockedNote>
                ) : (<>
                  <p className="text-sm text-slate-400">Link que sempre devolve a última foto da câmera (atualiza a cada 15 min). Use no seu site ou time-lapse.</p>
                  <div className="flex gap-2 items-start">
                    <code className="flex-1 break-all rounded-md bg-slate-900 border border-slate-700 px-3 py-2 text-xs text-emerald-300">{snapshotLink}</code>
                    <CopyButton text={snapshotLink} />
                  </div>
                  {isPrivate && !firstToken && <p className="text-xs text-amber-300">Câmera privada: gere um token na aba Segurança e acrescente <code>?key=SEU_TOKEN</code> ao final do link.</p>}
                  {isPrivate && firstToken && <p className="text-xs text-slate-500">Câmera privada: o link já inclui um token de acesso.</p>}
                </>)}
              </Card>
            </div>

            <div className="space-y-5">
              <Card title="Retransmissão YouTube" icon="M2 8a3 3 0 0 1 3-3h14a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3V8Zm8 1 5 3-5 3V9Z"
                badge={caps.youtube ? (
                  <span className={`rounded-full px-3 py-1 text-xs font-medium ${data.relay_running ? 'bg-emerald-500/20 text-emerald-300' : 'bg-slate-600/40 text-slate-300'}`}>
                    {data.relay_running ? 'No ar' : 'Parado'}
                  </span>
                ) : null}>
                {!caps.youtube ? (
                  <LockedNote>Retransmissão para o YouTube não está incluída no seu plano atual.</LockedNote>
                ) : (<>
                  <div className="space-y-1">
                    <div className="text-xs uppercase tracking-wide text-slate-400">URL de transmissão do YouTube</div>
                    <div className="flex gap-2 items-center">
                      <input value={ytKey} onChange={e => setYtKey(e.target.value)} placeholder="rtmp://a.rtmp.youtube.com/live2/xxxx-xxxx-xxxx-xxxx"
                        className="flex-1 rounded-md bg-slate-900 border border-slate-700 px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none" />
                      <button disabled={busy} onClick={() => run(() => api.put(`/api/cameras/${id}`, { youtube_key: ytKey.trim() }))}
                        className="shrink-0 rounded-md bg-blue-600 hover:bg-blue-500 px-4 py-2 text-sm text-white">Salvar</button>
                    </div>
                    <div className="text-xs text-slate-500">No YouTube Studio: Transmitir → junte a "URL do servidor" + a "chave de transmissão" no formato rtmp://.../live2/sua-chave.</div>
                  </div>

                  {data.in_group ? (
                    <div className="rounded-md bg-amber-500/15 border border-amber-500/30 text-amber-300 text-sm px-3 py-2">
                      {data.in_active_group
                        ? <>Esta câmera está num <strong>grupo que está no ar</strong> — o grupo controla a transmissão dela e o relay solo fica bloqueado.</>
                        : <>Esta câmera <strong>faz parte de um grupo</strong> e não pode transmitir sozinha no YouTube. Remova-a do grupo para transmitir solo.</>}
                    </div>
                  ) : (
                    <div className="flex gap-2">
                      <button disabled={busy || data.relay_running || !data.youtube_key} onClick={() => run(() => api.post(`/api/cameras/${id}/relay/start`))}
                        className="rounded-md bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 px-4 py-2 text-sm text-white">Iniciar</button>
                      <button disabled={busy || !data.relay_running} onClick={() => run(() => api.post(`/api/cameras/${id}/relay/stop`))}
                        className="rounded-md bg-red-600 hover:bg-red-500 disabled:opacity-40 px-4 py-2 text-sm text-white">Parar</button>
                      <button disabled={busy || !data.relay_running} onClick={() => run(() => api.post(`/api/cameras/${id}/relay/restart`))}
                        className="rounded-md bg-blue-600 hover:bg-blue-500 disabled:opacity-40 px-4 py-2 text-sm text-white">Reiniciar</button>
                    </div>
                  )}
                  {!data.in_group && data.relay_running && (
                    <p className="mt-2 text-xs text-slate-500">
                      Fez mudanças na câmera (áudio, qualidade)? Clique em <strong className="text-slate-400">Reiniciar</strong> para aplicá-las na transmissão do YouTube. A transmissão fica fora do ar por cerca de 15 segundos.
                    </p>
                  )}
                  {!data.in_group && !data.youtube_key && <p className="text-xs text-slate-500">Defina e salve a URL do YouTube acima para poder iniciar.</p>}
                </>)}
              </Card>

              <Card title="Áudio da transmissão" icon="M9 18V5l12-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0Zm12-2a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z">
                {!caps.audio ? (
                  <LockedNote>Áudio personalizado não está incluído no seu plano atual.</LockedNote>
                ) : (<>
                  {data.has_audio ? (
                    <div className="flex items-center justify-between rounded-md bg-slate-900/60 px-3 py-2 text-sm">
                      <span className="truncate flex items-center gap-2"><Icon path="M9 18V5l12-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0Zm12-2a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" className="h-4 w-4 text-slate-400 shrink-0" /> {data.audio_name}</span>
                      <button disabled={busy} onClick={() => run(() => api.del(`/api/cameras/${id}/audio`))} className="shrink-0 ml-2 text-red-400 hover:text-red-300 text-xs">Remover</button>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500">Sem áudio: a transmissão vai com som silencioso. Envie um .mp3 para tocar em loop.</p>
                  )}
                  <label className={`inline-block rounded-md px-4 py-2 text-sm ${busy ? 'bg-slate-700 text-slate-400 cursor-not-allowed' : 'bg-slate-700 hover:bg-slate-600 text-white cursor-pointer'}`}>
                    {data.has_audio ? 'Trocar áudio (.mp3)' : 'Enviar áudio (.mp3)'}
                    <input type="file" accept="audio/mpeg,.mp3" className="hidden" disabled={busy} onChange={onAudioFile} />
                  </label>
                  <p className="text-xs text-slate-500">Ao trocar ou remover, se o solo estiver no ar ele reinicia sozinho para aplicar.</p>
                  {data.in_group
                    ? <p className="text-xs text-slate-500">Esta câmera está num grupo: o áudio ao vivo por link se configura no próprio grupo.</p>
                    : <AudioLinkPanel kind="camera" id={id} running={!!data.relay_running} />}
                </>)}
              </Card>

              <Card title="Player & incorporação" icon="M16 18l6-6-6-6M8 6l-6 6 6 6">
                <Field label="URL HLS pública" value={data.hls_url} hint={isPrivate ? 'Câmera privada: só funciona com token (aba Segurança) e de um IP autorizado.' : 'Câmera pública: funciona direto.'} />
                <div className="space-y-1">
                  <div className="text-xs uppercase tracking-wide text-slate-400">Incorporar no site (iframe)</div>
                  {!caps.embed ? (
                    <LockedNote>O player para incorporar em site (iframe) não está incluído no seu plano atual.</LockedNote>
                  ) : (<>
                    <div className="flex gap-2 items-start">
                      <code className="flex-1 break-all rounded-md bg-slate-900 border border-slate-700 px-3 py-2 text-xs text-emerald-300">{iframeSnippet}</code>
                      <CopyButton text={iframeSnippet} />
                    </div>
                    <p className="text-xs text-slate-500">A chave real nunca aparece — só o identificador público.</p>
                  </>)}
                </div>
              </Card>

            </div>
          </div>
        ) : aba === 'security' ? (
          !funcao.video ? (
          <div className="max-w-2xl"><FtpIpCard id={id} /></div>
          ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
            <div className="space-y-5">
              <Card title="Privacidade" icon="M6 21h12a2 2 0 0 0 2-2v-6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2ZM8 11V7a4 4 0 0 1 8 0v4">
                <div className="flex gap-2">
                  <button disabled={busy} onClick={() => run(() => api.put(`/api/cameras/${id}/security/privacy`, { stream_privacy: 'public' }))}
                    className={`rounded-md px-4 py-2 text-sm ${!isPrivate ? 'bg-emerald-600 text-white' : 'bg-slate-700 text-slate-300 hover:bg-slate-600'}`}>Público</button>
                  <button disabled={busy} onClick={() => run(() => api.put(`/api/cameras/${id}/security/privacy`, { stream_privacy: 'private' }))}
                    className={`rounded-md px-4 py-2 text-sm ${isPrivate ? 'bg-red-600 text-white' : 'bg-slate-700 text-slate-300 hover:bg-slate-600'}`}>Privado</button>
                </div>
                <p className="text-xs text-slate-500">{isPrivate ? 'Privado: você controla quem assiste — libere sites (domínios) e servidores (IPs/tokens) abaixo.' : 'Público: qualquer pessoa com o link ou o iframe assiste. Selecione Privado para liberar os controles de acesso.'}</p>
              </Card>

              <FtpIpCard id={id} />

              {isPrivate && (
                <Card title="Domínios autorizados (sites)" icon="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM3 12h18M12 3a15 15 0 0 1 0 18 15 15 0 0 1 0-18Z">
                  <p className="text-xs text-slate-500">Quando privada, o iframe só toca nestes domínios.</p>
                  <div className="flex gap-2">
                    <input value={newDomain} onChange={e => setNewDomain(e.target.value)} placeholder="exemplo.com.br"
                      className="flex-1 rounded-md bg-slate-900 border border-slate-700 px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none" />
                    <button disabled={busy || !newDomain.trim()} onClick={() => run(async () => { await api.post(`/api/cameras/${id}/security/domains`, { domain: newDomain.trim() }); setNewDomain('') })}
                      className="rounded-md bg-blue-600 hover:bg-blue-500 px-4 py-2 text-sm text-white">Adicionar</button>
                  </div>
                  <ul className="space-y-1">
                    {data.domains.map(d => (
                      <li key={d.id} className="flex items-center justify-between rounded-md bg-slate-900/60 px-3 py-2 text-sm">
                        <span>{d.domain}</span>
                        <button onClick={() => run(() => api.del(`/api/cameras/${id}/security/domains/${d.id}`))} className="text-red-400 hover:text-red-300 text-xs">Remover</button>
                      </li>
                    ))}
                    {data.domains.length === 0 && <li className="text-xs text-slate-500">Nenhum domínio.</li>}
                  </ul>
                </Card>
              )}
            </div>

            {isPrivate && (
              <div className="space-y-5">
                <Card title="IPs / faixas autorizadas (servidores)" icon="M4 6h16M4 12h16M4 18h16">
                  <p className="text-xs text-slate-500">Quando privada, o HLS via token só funciona destes IPs. Ex.: 203.0.113.4 ou 203.0.113.0/24.</p>
                  <div className="flex gap-2 flex-wrap">
                    <input value={newCidr} onChange={e => setNewCidr(e.target.value)} placeholder="203.0.113.0/24"
                      className="flex-1 min-w-[140px] rounded-md bg-slate-900 border border-slate-700 px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none" />
                    <input value={newCidrLabel} onChange={e => setNewCidrLabel(e.target.value)} placeholder="rótulo (opcional)"
                      className="flex-1 min-w-[140px] rounded-md bg-slate-900 border border-slate-700 px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none" />
                    <button disabled={busy || !newCidr.trim()} onClick={() => run(async () => { await api.post(`/api/cameras/${id}/security/ips`, { cidr: newCidr.trim(), label: newCidrLabel.trim() }); setNewCidr(''); setNewCidrLabel('') })}
                      className="rounded-md bg-blue-600 hover:bg-blue-500 px-4 py-2 text-sm text-white">Adicionar</button>
                  </div>
                  <ul className="space-y-1">
                    {data.ips.map(i => (
                      <li key={i.id} className="flex items-center justify-between rounded-md bg-slate-900/60 px-3 py-2 text-sm">
                        <span><code className="text-emerald-300">{i.cidr}</code>{i.label ? <span className="text-slate-400"> — {i.label}</span> : null}</span>
                        <button onClick={() => run(() => api.del(`/api/cameras/${id}/security/ips/${i.id}`))} className="text-red-400 hover:text-red-300 text-xs">Remover</button>
                      </li>
                    ))}
                    {data.ips.length === 0 && <li className="text-xs text-slate-500">Nenhum IP (sem restrição de IP).</li>}
                  </ul>
                </Card>

                <Card title="Tokens permanentes (HLS em outros servidores)" icon="M21 2l-2 2m-7.6 7.6a5 5 0 1 0-1.4 1.4l4-4M13 9l4 4">
                  <p className="text-xs text-slate-500">Cada token gera uma URL HLS com ?key= para usar em outro serviço/servidor.</p>
                  <div className="flex gap-2">
                    <input value={newTokenLabel} onChange={e => setNewTokenLabel(e.target.value)} placeholder="rótulo (ex.: Servidor A)"
                      className="flex-1 rounded-md bg-slate-900 border border-slate-700 px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none" />
                    <button disabled={busy} onClick={() => run(async () => { await api.post(`/api/cameras/${id}/security/tokens`, { label: newTokenLabel.trim() }); setNewTokenLabel('') })}
                      className="rounded-md bg-blue-600 hover:bg-blue-500 px-4 py-2 text-sm text-white">Gerar token</button>
                  </div>
                  <ul className="space-y-2">
                    {data.tokens.map(t => {
                      const url = `${data.hls_url}?key=${t.token}`
                      return (
                        <li key={t.id} className="rounded-md bg-slate-900/60 px-3 py-2 space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-sm">{t.label || '(sem rótulo)'}</span>
                            <button onClick={() => run(() => api.del(`/api/cameras/${id}/security/tokens/${t.id}`))} className="text-red-400 hover:text-red-300 text-xs">Remover</button>
                          </div>
                          <div className="flex gap-2 items-center">
                            <code className="flex-1 truncate rounded bg-slate-950 border border-slate-700 px-2 py-1 text-xs text-emerald-300">{url}</code>
                            <CopyButton text={url} />
                          </div>
                        </li>
                      )
                    })}
                    {data.tokens.length === 0 && <li className="text-xs text-slate-500">Nenhum token.</li>}
                  </ul>
                </Card>
              </div>
            )}
          </div>
          )
        ) : aba === 'monitor' ? (
          <MonitorPanel id={id} />
        ) : aba === 'cartao' ? (
          <CartaoPanel id={id} />
        ) : aba === 'integracao' ? (
          <IntegracaoPanel id={id} video={funcao.video} />
        ) : (
          <LocationEditor cameraId={id} />
        )}
      </div>
    </div>
  )
}
