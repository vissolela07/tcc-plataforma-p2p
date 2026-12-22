import { formatarData } from '../../utils/formatarData'
import { ESTADOS_TAREFA } from '../../utils/estadosTarefa'

function TarefaCartao({ tarefa, podeMudar, aMudarEstado }) {
  return (
    <div className="border border-nogueira/20 bg-white rounded-lg p-3 flex flex-col gap-1">
      <p className="font-bold">{tarefa.titulo}</p>
      <p className="text-sm">
        Responsável: {tarefa.responsavel ? tarefa.responsavel.nome : 'Sem responsável'}
      </p>
      {tarefa.prazo && <p className="text-sm">Prazo: {formatarData(tarefa.prazo)}</p>}

      {podeMudar && (
        <div className="flex flex-wrap gap-3 pt-1">
          {ESTADOS_TAREFA.filter((e) => e.estado !== tarefa.estado).map((e) => (
            <button
              key={e.estado}
              type="button"
              onClick={() => aMudarEstado(tarefa.id, e.estado)}
              className="text-sm font-medium text-terracota underline"
            >
              Mover para {e.titulo}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export default TarefaCartao