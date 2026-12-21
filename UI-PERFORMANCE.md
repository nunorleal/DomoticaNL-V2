# Fluidez dos menus — T2 2.298 / Condados 1.382

As alterações destinam-se ao trabalho de apresentação. Comandos, leituras, confirmação e sincronização não passam pela fila visual.

- Históricos compactados: cache em memória do último valor por chave, limitada a 4 Mi caracteres no total. Cada leitura verifica o valor real do armazenamento, incluindo alterações feitas noutro separador, remoções e corrupção. Escritas continuam síncronas e só atualizam a cache depois de o navegador aceitar a gravação. Backups mantêm JSON normal.
- Atualizações de gráficos em segundo plano são agrupadas. Esperam uma pausa curta da escrita e não substituem o conteúdo enquanto um campo desse histórico está em edição. Abrir o histórico, navegar entre períodos e os swipes continuam imediatos.
- Os observadores de atualização e Wake Lock inspecionam apenas elementos adicionados, em vez de procurar todos os iframes em toda a página depois de cada alteração de texto. Novos iframes e recarregamentos mantêm os respetivos eventos.
- A tabela de configuração das regras só é desenhada quando está visível. O motor de presença continua a avaliar as regras normalmente.
- Na T2, os cartões de estado Shelly deixam de ser reconstruídos quando o menu está fechado; são atualizados ao abrir. Os eventos e a disponibilidade dos comandos mantêm a atualização imediata.

Verificações automatizadas com dados simulados: agrupamento de notificações, escrita e cancelamento, iframe novo/recarregado, menus fechados, cache e falhas de armazenamento. A redução de trabalho é validada por contagem de operações; não equivale a uma medição de latência no Samsung físico. Não foram alterados filtros, imagens ou o desenho visual.
