# Transferir o emissor para outro dispositivo

Em Definições → Energia e histórico → Sincronizar histórico, usar «Assumir como emissor neste dispositivo». Requer sessão Supabase iniciada. A transferência aplica-se apenas à conta e casa atuais, sem apagar históricos nem configurações. O novo emissor continua a precisar das suas chaves Shelly e UniFi locais.

Executar uma vez `history-writer-transfer.sql` no Supabase. A função usa auth.uid() e altera apenas writer_key e writer_expires_at da linha da casa do próprio utilizador. Não altera snapshot, reading_at, updated_at nem continuous_since. Se ainda não houver histórico, a primeira publicação normal cria a linha.

O botão só ativa a flag local após confirmação do servidor. Ao transferir, importa o histórico partilhado e retoma a leitura cumulativa do emissor anterior, preservando totais. A verificação usa o heartbeat existente; o dispositivo anterior passa a recetor ao comunicar. Presenças e históricos verificam a autorização antes de escrever e a automação da árvore verifica antes de comandar. Falhas de verificação suspendem estes envios/comandos. Atualizar todas as instalações para beneficiar destas verificações; versões antigas reconhecem a transferência na próxima tentativa de publicação de energia.

Testar exclusivamente com dados e transportes fictícios. Cobertura: transferência, falha de autorização, casas separadas, rejeição do emissor anterior e continuidade do histórico, além da fixture WebKit do botão.
