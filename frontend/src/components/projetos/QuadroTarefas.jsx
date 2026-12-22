import TarefaCartao from './TarefaCartao'

const COLUNAS = [
  { estado: 'a_fazer', titulo: 'A fazer' },
  { estado: 'em_andamento', titulo: 'Em andamento' },
  { estado: 'concluido', titulo: 'Concluído' },
]

function QuadroTarefas({ tarefas }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      {COLUNAS.map((coluna) => {
        const tarefasDaColuna = tarefas.filter((t) => t.estado === coluna.estado)
        return (
          <div key={coluna.estado} className="flex flex-col gap-2">
            <h3 className="font-bold">
              {coluna.titulo} ({tarefasDaColuna.length})
            </h3>
            {tarefasDaColuna.map((t) => (
              <TarefaCartao key={t.id} tarefa={t} />
            ))}
          </div>
        )
      })}
    </div>
  )
}

export default QuadroTarefas