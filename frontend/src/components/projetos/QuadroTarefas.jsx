import TarefaCartao from './TarefaCartao'
import { ESTADOS_TAREFA } from '../../utils/estadosTarefa'

function QuadroTarefas({ tarefas, utilizadorId, todasEditaveis, aMudarEstado }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      {ESTADOS_TAREFA.map((coluna) => {
        const tarefasDaColuna = tarefas.filter((t) => t.estado === coluna.estado)
        return (
          <div key={coluna.estado} className="flex flex-col gap-2">
            <h3 className="font-bold">
              {coluna.titulo} ({tarefasDaColuna.length})
            </h3>
            {tarefasDaColuna.map((t) => (
              <TarefaCartao
                key={t.id}
                tarefa={t}
                podeMudar={todasEditaveis || Boolean(t.responsavel && t.responsavel.id === utilizadorId)}
                aMudarEstado={aMudarEstado}/>
            ))}
          </div>
        )
      })}
    </div>
  )
}

export default QuadroTarefas