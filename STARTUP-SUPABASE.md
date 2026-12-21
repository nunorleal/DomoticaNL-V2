# Carregamento inicial dos recetores

T2 2.292 / Condados 1.376.

Ao estabelecer a sessão Supabase, o recetor faz imediatamente uma consulta HTTP dos últimos estados guardados. A consulta é iniciada antes de subscrever Realtime; uma falha ao criar o canal WebSocket não impede o carregamento ou a recuperação periódica. Uma nova chamada de ligação para a mesma sessão volta a pedir o snapshot, sem esperar pelo intervalo normal.

Snapshots parciais passam a mostrar logo os equipamentos disponíveis. Um ID ainda não publicado fica pendente e não invalida o lote inteiro; não recebe hora de leitura inventada nem é tratado como um Shelly consultado e inexistente. Dados antigos mantêm a hora original. As guardas de frescura e comandos são preservadas.

Para receber estados pelo Supabase basta a sessão, o servidor e as associações. Uma chave Shelly local em falta não bloqueia a leitura partilhada. Os comandos diretos continuam a exigir a chave e estado recente, como anteriormente. Um limite/erro de autorização Shelly não deve suspender as leituras HTTP do Supabase.

Diagnóstico em produção em 21/12/2026: havia comunicações recentes do emissor e de recetores T2 no registo, mas `casa_shelly_live` estava vazia. Nos logs 08:00–08:27 UTC havia consultas da tabela e nenhum pedido a `casa_publish_shelly_live`. O emissor deve estar atualizado e publicar pelo menos uma leitura para existirem estados guardados; o recetor não inventa os dados em falta nem passa a fazer polling Shelly.

Testes: abertura com snapshot anterior e emissor suspenso; Realtime sem confirmar e com erro; lote parcial; nova ligação da mesma sessão; leitura sem chave Shelly local. Suites completas aprovadas: 508 T2 / 544 Condados, incluindo PostgreSQL isolado. Nenhum aparelho real foi consultado ou comandado nos testes.
