# Estados Shelly partilhados

T2 2.290 / Condados 1.374.

As consultas periódicas Shelly ficam no emissor da casa, confirmado pela mesma concessão Supabase do histórico. O emissor consulta todos os IDs associados a cada 30 segundos, mesmo com um popup aberto; preserva a fila, limites Cloud, formulários em edição e as confirmações existentes. Só trabalha enquanto a app está visível. Nenhum recetor assume automaticamente a função em caso de falha.

Os recetores recebem observações pelo Supabase Realtime, com consulta de recuperação a cada 10 segundos. O pedido de estados passa pelo transporte comum, sem fallback silencioso para a Shelly Cloud. É necessária uma sessão Supabase. Dados antigos mantêm a hora original por aparelho, os valores anteriores e a indicação de indisponibilidade; receber outra vez o mesmo dado não o torna recente. Uma mudança de conta invalida imediatamente respostas pendentes.

Os comandos explícitos de qualquer dispositivo continuam diretos à Shelly Cloud, pela fila existente, sem passar pelo Supabase nem serem repetidos automaticamente. Após aceitação, só esse aparelho pode ser consultado diretamente pelo recetor para confirmar o resultado, até cinco consultas durante 30 segundos, conforme o calendário de confirmação existente. Esta confirmação não espera por uma resposta do Supabase. Leituras partilhadas anteriores não substituem uma confirmação local mais recente. O recetor avisa também o emissor, enviando apenas IDs; este recolhe e publica o novo estado para os restantes dispositivos. Não há comandos armazenados ou executados via Supabase.

A interface só permite atuar com estado válido/recente e chave Shelly local. Sem emissor, as leituras envelhecem e os controlos podem ficar indisponíveis segundo as guardas existentes. A confirmação direta é uma exceção curta após um comando aceite, não um segundo ciclo de polling.

## Base de dados

`shelly-live.sql` foi aplicada no projeto existente em 17/12/2026, com resultado `Success. No rows returned`. É comum às duas casas e idempotente. Cria `casa_shelly_live` e `casa_shelly_refresh`, RLS por proprietário e casa, funções restritas a `authenticated` e inclusão em Realtime. Publicar observações exige o `writer_key` atual e não expirado, bloqueando a mesma linha das transferências de emissor. Não altera históricos, configurações, credenciais ou a escolha do emissor.

Só são partilhados ID, servidor, hora de observação, presença online e campos de estado necessários. A seleção de campos remove chaves, rede Wi-Fi, MAC, IP e configurações. Chaves de API não entram nos novos registos. Pedidos de atualização contêm apenas servidor/ID/hora e expiram após dois minutos. Estados atuais substituem os anteriores; não constituem outro histórico.

Atualizar o emissor e todos os recetores para estas versões. Clientes antigos continuam com o comportamento anterior até atualizarem.

## Validação

Testes apenas com dados e Shellys fictícios. Cobrem três controladores de navegador, um emissor e dois recetores; comando direto e atualização partilhada; falhas e mudança de conta/função; frescura original; confirmação direta limitada, sem dependência do Supabase e sem regressão visual; canais Gen1, EM e BTHome. Migração executada duas vezes em PostgreSQL isolado (PGlite 0.6.3), verificando RLS, mudança/expiração de emissor, isolamento entre casas, ordem temporal e preservação do histórico.

A fixture antiga de MeteoNL passou a fornecer a guarda `allowed` já usada pelo código de produção; não foi alterada a navegação MeteoNL. Nenhum comando nem consulta de equipamento real foi usado na validação.

O botão matinal permite ainda uma única leitura direta do estore como preparação de um comando explícito num recetor. A autorização dura 30s e só abrange esse ID; o polling periódico permanece no emissor. Ver MORNING-BLIND.md.
