import { formatarData } from '../../utils/formatarData'

function TarefaCartao({ tarefa }) {
  return (
    <div className="border border-nogueira/20 bg-white rounded-lg p-3 flex flex-col gap-1">
      <p className="font-bold">{tarefa.titulo}</p>
      <p className="text-sm">
        Responsável: {tarefa.responsavel ? tarefa.responsavel.nome : 'Sem responsável'}
      </p>
      {tarefa.prazo && <p className="text-sm">Prazo: {formatarData(tarefa.prazo)}</p>}
    </div>
  )
}

export default TarefaCartao