# Dispositivos e emissor remoto

Definições → Energia e histórico → Sincronizar histórico → Dispositivos.

Cada instalação atualizada e autenticada regista automaticamente o nome, identificador local por conta/casa, última comunicação do servidor, disponibilidade da configuração e função. Heartbeat de 30 segundos enquanto visível; ativo durante 90 segundos. A lista inclui instalações fora da rede de casa. Instalações antigas ou sem sessão não aparecem. Os nomes iniciais são genéricos e podem ser alterados.

O registo local `casa-device-registry-<casa>-<conta>` e a função de emissor não são exportados nem sincronizados como preferências: importar um backup não duplica a identidade nem transfere a função. Chaves Shelly/UniFi não são transmitidas ao registo. O destino necessita das chaves locais, configuração guardada e da app aberta/visível com Internet.

«Tornar emissor» cria um pedido pendente, substitui qualquer pedido anterior e preserva o emissor corrente. O destino confirma disponibilidade na próxima comunicação (normalmente até 30 s). O servidor compara o emissor atual com o do pedido e troca a lease atomicamente; mudanças entretanto cancelam o pedido. O cliente confirma a lease, adota o histórico remoto existente e só depois ativa a recolha local. Um envio interrompido pode ser retomado sem reaplicar um pedido já processado. O emissor anterior é recusado pela proteção de lease já existente. Não são enviados comandos Shelly durante o registo/transferência; as regras autorizadas do emissor continuam a funcionar após a mudança.

Pode cancelar o pedido; pedidos não confirmados expiram após 10 minutos. Não acorda nem abre aplicações suspensas/desligadas. Sem rede, a interface deixa de confirmar dispositivos ativos. As transferências locais manuais preexistentes continuam disponíveis.

`device-registry.sql` deve ser aplicado uma vez no projeto Supabase partilhado pelas duas casas. Migração aplicada em produção em 14/12/2026, com confirmação «Success. No rows returned». Cria duas tabelas novas com RLS e sem acesso direto a authenticated/anon; três RPCs filtram por auth.uid() e casa, não devolvendo writer_key ou owner_id. Nenhum histórico/configuração existente é alterado durante a instalação. O registo surge na primeira comunicação de cada versão atualizada.

Validação: testes SQL executados em PostgreSQL embebido PGlite 0.6.3, contas e aparelhos fictícios: migração repetível, acesso autenticado restrito, separação entre contas/casas, alvo sem chave mantém emissor, transferência preserva snapshot/contador, cancelamento/expiração, mudança concorrente do emissor cancela, recuperação de resposta perdida e rejeição anónima. Teste do cliente verifica identificação local, aceitação única, perda de rede, falta de migração e troca de conta. Regressão history-writer: três testes aprovados por app. Nenhuma transferência real nem atuação em equipamentos usada nos testes.

Executar teste SQL com `@electric-sql/pglite` disponível no NODE_PATH: `node --test tests/device-registry.test.cjs`. Teste cliente sem dependências: `node --test tests/device-registry-client.test.cjs`.
