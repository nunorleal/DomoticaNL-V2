# Botão matinal do estore

T2 2.296 / Condados 1.380.

O controlo no canto superior esquerdo da MeteoNL aparece a partir da hora já configurada e permanece até à abertura confirmada a 100%. Funciona em todas as paletas, com posições intermédias e enquanto a leitura inicial está por confirmar. Uma confirmação de 100% durante esse período fica memorizada na sessão para esse dia, evitando reaparecer por uma falha posterior de leitura. O dia é o da cidade configurada. O limite habitual é o pôr do sol; sem previsão disponível, há um limite local às 18h. Não são alteradas preferências, associações ou o modo de cabeceira.

As consultas gerais deixaram de desativar o botão. Um toque inicia uma única preparação da leitura do estore: aguarda envios em curso até 20s, dá prioridade à consulta do quarto e revalida o estado, a visibilidade e as alterações por guardar antes de enviar exclusivamente Abrir. Leituras inválidas/offline não autorizam atuação. Chamadas concorrentes partilham a mesma operação; falhas não provocam reenvio automático. O controlo mostra «A preparar…», «Abertura pedida» ou «A abrir…». Sem abertura completa após 30s e sem movimento/comando pendente, permite outra tentativa deliberada.

Num recetor, a preparação de um comando explícito permite uma única leitura direta desse aparelho, limitada a 30s; não cria polling adicional da frota. Após aceitação mantêm-se as confirmações diretas limitadas existentes e a partilha pelo emissor. As consultas gerais do emissor continuam em segundo plano e podem ceder prioridade à preparação do comando.

Validação: 522 testes T2 e 559 Condados aprovados, incluindo paletas, percentagens intermédias, dados desconhecidos, horário antes do nascer do sol/DST, deduplicação, guardas após a preparação, falhas sem reenvio e fila real Condados com um get seguido de um set/cover fictícios. Compilação IIFE Safari15 com meteo-src/build.cjs e dependências existentes, release comum e cache e494ab0146db8780. Sem aparelhos reais consultados/comandados e sem teste físico em iPad/Samsung.
