// "Como esta camera vai funcionar?" — usado no cadastro e na aba Editar.
const OPCOES = [
  ['usa_video', 'video', 'Transmissão de vídeo', 'Chave RTMP, link do vídeo, player e YouTube.'],
  ['usa_integracao', 'integracao', 'Integração', 'Envio de capturas de câmeras LPR ou imagens para servidores externos, por webhook ou FTP (ex.: Carbigdata).'],
]

export default function FuncaoCamera({ video, integracao, onChange }) {
  const marcado = { video, integracao }
  return (
    <fieldset className="space-y-2">
      <legend className="mb-2 text-sm text-slate-400">Como esta câmera vai funcionar?</legend>
      <div className="grid gap-3 sm:grid-cols-2">
        {OPCOES.map(([campo, chave, titulo, texto]) => (
          <label key={campo} className={`flex cursor-pointer gap-3 rounded-lg border p-3 ${marcado[chave] ? 'border-blue-500 bg-blue-950/30' : 'border-slate-700 bg-slate-950'}`}>
            <input type="checkbox" checked={marcado[chave]} onChange={(e) => onChange(campo, e.target.checked)} className="mt-0.5 size-4 shrink-0" />
            <span>
              <span className="block text-sm font-semibold text-slate-100">{titulo}</span>
              <span className="block text-xs text-slate-400">{texto}</span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
