// Cartoes dos planos, com o preco da conta. Usado no cadastro e na janela "Plano da camera".
import { formatarPreco } from '../lib/planos.js'

export function Preco({ preco, precoCheio }) {
  const desconto = preco < precoCheio
  return (
    <>
      <div className="mt-1 flex flex-wrap items-baseline gap-x-2">
        {desconto && <span className="text-sm text-slate-500 line-through">{formatarPreco(precoCheio)}</span>}
        <span className={`text-2xl font-bold ${desconto ? 'text-emerald-300' : ''}`}>{formatarPreco(preco)}</span>
        <span className="text-xs text-slate-500">/câmera/mês</span>
      </div>
      {desconto && <div className="mt-1 text-xs font-medium text-emerald-300">Desconto aplicado na sua conta</div>}
    </>
  )
}

// `marcado` = plano destacado (escolhido ou atual); `botao(plano)` -> { texto, desabilitado, motivo, onClick }
export default function CartoesPlano({ planos, marcado, seloMarcado, botao }) {
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      {planos.map((p) => {
        const sel = p.key === marcado
        const b = botao(p)
        return (
          <div key={p.key} className={`relative flex flex-col rounded-lg border p-4 ${sel ? 'border-blue-500 bg-blue-950/30' : 'border-slate-700 bg-slate-950'}`}>
            {p.popular && !sel && <span className="absolute -top-2 left-4 rounded-full bg-blue-500 px-2 py-0.5 text-[10px] font-semibold text-white">MAIS POPULAR</span>}
            {sel && <span className="absolute -top-2 left-4 rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-semibold text-white">{seloMarcado}</span>}
            <div className="text-base font-semibold">{p.nome}</div>
            <Preco preco={p.preco} precoCheio={p.precoCheio} />
            {p.extra && <div className="mt-1 inline-block rounded bg-purple-950/60 px-2 py-0.5 text-xs text-purple-300">{p.extra}</div>}
            <ul className="mt-3 flex-1 space-y-1.5 text-xs text-slate-300">
              {p.features.map((f, i) => (
                <li key={i} className="flex gap-1.5"><span className="text-emerald-400">✓</span><span>{f}</span></li>
              ))}
            </ul>
            {b.motivo && <div className="mt-2 text-xs text-amber-300">{b.motivo}</div>}
            <button type="button" onClick={b.onClick} disabled={b.desabilitado}
              className={`mt-4 rounded-md px-3 py-2 text-sm font-medium transition ${b.desabilitado ? 'cursor-default border border-slate-700 text-slate-500' : 'bg-blue-500 text-white hover:bg-blue-600'}`}>
              {b.texto}
            </button>
          </div>
        )
      })}
    </div>
  )
}
