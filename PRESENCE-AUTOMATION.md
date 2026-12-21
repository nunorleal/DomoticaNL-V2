# Automações de presença — avaliação ao guardar

Ao guardar as regras, o emissor avalia imediatamente a condição atual: há qualquer pessoa em casa, ou os três estão ausentes. Não é necessário sair e regressar. Uma configuração nova recebida do Supabase também é avaliada; receber novamente a mesma configuração não repete ações.

Apenas o emissor autorizado atua, com presenças recentes e leituras Shelly válidas. Aguardar uma leitura, a autorização ou disponibilidade não consome a ação. O transporte distingue um pedido cancelado antes do envio de um comando já enviado, mesmo quando o controlador nativo devolve uma resposta vazia. Depois de enviado, um comando sem confirmação não é repetido automaticamente. As regras gerais continuam a permitir alterações manuais durante o mesmo período de presença.

O modo próprio da árvore mantém a exclusão com a sua linha na tabela de regras. Depois de confirmar o emissor, revalida o modo, presença, associação e disponibilidade antes de enviar. Não altera associações nem interpreta presença desconhecida como ausência.

Validação: testes com respostas simuladas para gravação sem transição de presença, alterações durante autorização, bloqueios antes do envio, falhas depois do envio e revalidação da árvore nas duas aplicações. Nenhum equipamento real é acionado nos testes.
