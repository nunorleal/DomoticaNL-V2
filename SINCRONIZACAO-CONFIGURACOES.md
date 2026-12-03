# Configurações partilhadas entre dispositivos

Requer a mesma conta Supabase e a mesma casa. T2 e Condados têm configurações separadas. A leitura acontece ao iniciar sessão, regressar à app, recuperar a ligação e a cada 10 segundos enquanto a app está visível. O emissor não é necessário para ler ou editar configurações.

## Cobertura verificada

| Configuração | Sincronização |
| --- | --- |
| Opções de visualização da planta | casa_plant_settings |
| Posições de banners e equipamentos móveis | casa_plant_positions / casa_plant_preferences |
| Nomes das divisões e tamanho dos banners | casa_plant_preferences |
| Associações Shelly e equipamentos desativados | casa_plant_preferences, sem chaves |
| Cidade, ambiente, protetor e preferências MeteoNL | casa_plant_preferences |
| Sensor interior escolhido no banner MeteoNL | casa_plant_preferences, corrigido nesta versão |
| Tarifários e predefinições de temporizadores | casa_plant_preferences |
| Fotografias e visibilidade das pessoas | tabelas de presença existentes |
| Consola, site, nomes, IPs e MACs UniFi | casa_plant_preferences, sem chave |
| Modo automático/manual da árvore | casa_plant_preferences; execução apenas no emissor |

A sincronização de configurações nunca deve enviar comandos Shelly por si só. A exceção intencional é a regra da árvore explicitamente ativada, que apenas o emissor executa com presenças e leituras atuais. A chave UniFi, chave Shelly, sessão Supabase e escolha do dispositivo emissor permanecem locais. A chave não é incluída em presence-config nem em shelly-config. Cópias JSON cifradas preservam o fluxo existente de recuperação das credenciais.

O piso atualmente aberto, zoom, popup, período selecionado num gráfico e alterações temporárias de apresentação pelo botão da lua são estados de navegação/sessão; não são usados para substituir configurações de outro dispositivo. As leituras reais e os históricos conservam os transportes existentes.

## Atualização da base de dados

Executar uma vez `plant-latest-config-sync.sql` no projeto Supabase partilhado pelas duas casas. Preserva as políticas RLS e os dados. Acrescenta as preferências novas, a coluna changed_at e um trigger nas três tabelas de configurações. Atualizar/recarregar todas as apps após a migração: versões antigas não fornecem revisões e não devem voltar a substituir valores novos.

Cada alteração tem a hora do dispositivo em milissegundos. Os dispositivos devem ter data/hora automáticas. Uma alteração mais antiga numa fila offline não substitui uma revisão mais recente. Valores locais sem registo remoto podem preencher lacunas com revisão zero e INSERT ignorando conflitos, sem sobrescrever dados existentes. Ao mudar uma configuração, vence a revisão mais recente; voltar à app lê os valores confirmados. Sem ligação, são mostrados os valores disponíveis localmente e as alterações ficam na fila da conta.

## Validação

Testes isolados de fila offline, ordem das alterações, preenchimento inicial, contas/casas separadas e rejeição de credenciais. Fixture WebKit com Supabase e Shelly simulados confirma receção no popup, envio da alteração e ausência de eco ou comandos no leitor. Não testar a automação com equipamentos reais.
