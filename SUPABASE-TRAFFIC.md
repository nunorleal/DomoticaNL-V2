# Redução de tráfego — T2 2.305 / Condados 1.389

Consulta de diagnóstico apenas a tamanhos: histórico T2 aproximadamente 1,10MB; configurações individuais abaixo de 3KB no momento da verificação. A leitura completa de energia era repetida a cada revisão do emissor em cada recetor.

Nova função casa_read_energy_delta, SECURITY INVOKER e limitada por auth.uid()/casa, devolve linha inicial completa ou os dias recentes desde o dia anterior à última revisão. Cada atualização inclui o conjunto autoritativo de equipamentos e os últimos contadores. O cliente conserva os dias antigos, substitui os dias recebidos e valida o resultado. Primeira leitura, pedido manual, revisão que recua, cache inexistente e atualização diária usam baseline completo; falha de protocolo/validação recorre ao formato anterior sem perder dados. O cache é em memória e separado pelo fluxo de sessão existente. Importações/correções históricas mais antigas são renovadas pelo baseline.

Medição de produção só de tamanhos: resposta completa 1098051 bytes; parcial 49429 bytes (cerca de 95,5% menos neste download). Não é uma garantia de redução da quota total.

Configurações: consultar metadados setting/changed_at e descarregar valores apenas das revisões alteradas. Cache separado por conta e tabela; remove chaves ausentes e mantém filas locais.

Estados Shelly: eventos Realtime válidos atualizam diretamente a cache pelo ID, proprietário e casa. Sem novo download completo por evento; polling de segurança a cada minuto quando Realtime está SUBSCRIBED e cadência anterior se estiver indisponível. Arranque continua imediato; timestamps originais e comando direto preservados.

Migração apenas adiciona uma função de leitura; não apaga ou reescreve históricos, configurações ou fotografias. A quota já utilizada não é recuperada por estas alterações. Para logs, a opção do painel Errors Only é uma alteração separada, não aplicada por esta entrega.
