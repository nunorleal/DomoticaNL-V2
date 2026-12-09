# Acesso num dispositivo novo

O JSON protegido inclui opcionalmente o acesso Supabase cifrado com AES-GCM/PBKDF2. Esse acesso permite a primeira ligacao ao servidor; nao foi criado um novo cofre de passwords no Supabase. Configuracoes e historicos continuam a sincronizar pelo servidor.

A importacao usa a unica palavra-passe do backup e transfere o acesso para a nova pagina atraves do ticket cifrado de uso unico existente. A passagem por recarregamento foi verificada em WebKit com dados ficticios e IndexedDB real.

Se nao houver sessao e existir acesso cifrado guardado, o ecra da prioridade a Entrar com o acesso do backup e oculta email/password Supabase. Entrar com outra conta e uma alternativa explicita e reversivel. Depois de desbloquear, uma falha de Internet permite Voltar a ligar sem repetir a password enquanto a pagina permanece aberta. A password Supabase nao e colocada no input do formulario durante esta recuperacao.

HTTPS usa a persistencia de sessao existente. Em file:// a sessao continua limitada a pagina aberta; ao abrir novamente pode ser necessario desbloquear com a password do backup. Backups sem acesso incluido e credenciais alteradas/revogadas exigem atualizar o acesso e exportar nova copia protegida.

Teste isolado: python3 tests/backup-autologin-fixture.py /tmp/backup-access.html unlock (ou import). Rede bloqueada, autenticacao/contas/armazenamento ficticios, encriptacao real. Verifica password errada sem login, alternativa manual, erro de ligacao e repeticao sem nova password, importacao automatica sem campos, ausencia de texto simples no armazenamento e regresso ao desbloqueio apos logout. Nunca usar credenciais reais em testes.
