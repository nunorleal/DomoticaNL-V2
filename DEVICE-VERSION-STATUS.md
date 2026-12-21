# Versão publicada nos dispositivos

Renovar lista consulta novamente os dispositivos e a versão publicada. Atualizar todas as apps envia um pedido de atualização aos dispositivos das duas casas; não transfere o emissor. O estado de conclusão desse pedido é independente de estar na versão mais recente publicada posteriormente.

O destaque verde no número da versão só aparece quando a versão comunicada coincide com version.json da própria app. A consulta reutiliza o verificador de publicação, sem alterar a preferência de atualização automática nem instalar/recarregar nada. A verificação é partilhada por todas as linhas, tem uma validade máxima de cinco minutos e é renovada no menu, com pelo menos um minuto entre consultas automáticas. Renovar lista força uma nova verificação.

Versão ausente, consulta falhada, ficheiro local sem verificação e versão local superior à publicada não recebem verde. Nos dispositivos inativos, o número corresponde à última versão comunicada. Os pontos continuam a mostrar atividade e papel de emissor/recetor. As consultas de versão não enviam credenciais nem comandos Shelly e não alteram tabelas Supabase.
