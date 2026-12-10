# Acesso num dispositivo novo

O JSON protegido inclui opcionalmente o acesso Supabase cifrado com AES-GCM/PBKDF2. Esse acesso permite a primeira ligacao ao servidor; nao foi criado um novo cofre de passwords no Supabase. Configuracoes e historicos continuam a sincronizar pelo servidor.

A importacao usa a unica palavra-passe do backup e transfere o acesso para a nova pagina atraves do ticket cifrado de uso unico existente. A passagem por recarregamento foi verificada em WebKit com dados ficticios e IndexedDB real.

Se nao houver sessao e existir acesso cifrado guardado, o ecra da prioridade a Entrar com o acesso do backup e oculta email/password Supabase. Entrar com outra conta e uma alternativa explicita e reversivel. Depois de desbloquear, uma falha de Internet permite Voltar a ligar sem repetir a password enquanto a pagina permanece aberta. A password Supabase nao e colocada no input do formulario durante esta recuperacao.

HTTPS usa a persistencia de sessao existente. Em file:// a sessao continua limitada a pagina aberta; ao abrir novamente pode ser necessario desbloquear com a password do backup. Backups sem acesso incluido e credenciais alteradas/revogadas exigem atualizar o acesso e exportar nova copia protegida.

Teste isolado: python3 tests/backup-autologin-fixture.py /tmp/backup-access.html unlock (ou import). Rede bloqueada, autenticacao/contas/armazenamento ficticios, encriptacao real. Verifica password errada sem login, alternativa manual, erro de ligacao e repeticao sem nova password, importacao automatica sem campos, ausencia de texto simples no armazenamento e regresso ao desbloqueio apos logout. Nunca usar credenciais reais em testes.

Na exportação, o acesso em memória ou já cifrado é reutilizado automaticamente. Os campos email/password Supabase ficam numa alternativa recolhida quando o acesso está disponível. Uma sessão restaurada pelo SDK não contém a password original; nesse caso, sem um acesso cifrado anterior, é necessário introduzi-la uma vez. Depois de descarregar o JSON, a exportação conserva apenas o envelope cifrado no armazenamento local da mesma casa e conta, sem guardar passwords em texto simples. Falhas de quota não invalidam o JSON descarregado.

Se a nova password do backup não desbloquear o envelope anterior, surge um campo para a password do backup anterior. O acesso é novamente cifrado com a nova password; também existe a alternativa explícita de introduzir outra conta. A mudança de conta não sobrescreve o acesso cifrado da conta autenticada.

Validação adicional em WebKit: `python3 tests/backup-supabase-export-fixture.py /tmp/backup-export-access.html`. Usa apenas credenciais fictícias e confirma reutilização em memória, recuperação cifrada, mudança de password do backup, limpeza dos campos e isolamento de contas. `node --test tests/backup-export.test.cjs` verifica os botões reais de exportação com transporte substituído e a conservação do envelope apenas depois do download.

Na pré-visualização de importação, `backup-view.js/css` oculta os campos, opções e ações de exportação. Mostra o nome do ficheiro, o campo de desencriptação apenas quando exigido pelo formato existente, e os botões de restauro/cancelamento. Associações preservadas, opção de recuperar credenciais e resumo permanecem acessíveis em “Opções e conteúdo do backup”, recolhido por omissão. Cancelar repõe os controlos de exportação sem mudar a opção de incluir chaves. A seleção/validação/desencriptação e a aplicação do backup continuam nos módulos originais.

A opção de incluir chaves vem marcada por omissão. Com essa opção ativa, uma configuração de presenças UniFi sem chave local bloqueia a exportação com uma mensagem explícita, antes de pedir o acesso Supabase. O backup protegido inclui a chave e a configuração UniFi no envelope AES-GCM já existente e a importação recupera-as com a password do JSON. Para criar um backup sem credenciais, é necessário desmarcar explicitamente a opção. Os ficheiros anteriores sem chave não permitem recuperá-la: criar nova cópia num dispositivo onde a chave esteja guardada.
