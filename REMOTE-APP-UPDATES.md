# Atualizar todas as apps remotamente

T2 2.294 / Condados 1.378. Em Atualização, o botão «Atualizar todas as apps» envia um pedido aos dispositivos das duas casas da mesma conta. Emissor e recetor têm a mesma capacidade de pedir; não há transferência da função de emissor. A lista apresenta os estados do pedido por instalação e identifica versões anteriores que ainda não recebem pedidos remotos.

Cada instalação tem de receber esta função pelo menos uma vez. Uma app anterior não pode ser atualizada por código que ainda não possui. Os dispositivos suspensos verificam o pedido ao regressarem ao primeiro plano; o pedido dura sete dias. Usam Realtime com recuperação HTTP a cada 15 segundos e processamento local a cada cinco segundos. Não existe garantia de execução enquanto o sistema operativo suspende o navegador.

O pedido explícito funciona independentemente do intervalo/desativação da procura automática. A instalação aguarda menus fechados, cinco segundos sem interação, ausência de alterações Shelly por guardar e fim das operações em curso. O descarregamento verifica novamente essas guardas e a sessão antes de navegar. O destino é sempre a página publicada da própria app, na mesma origem; o Supabase não fornece URLs ou código para executar. Versões iguais ou anteriores não provocam recarga/downgrade. Um marcador local por conta, casa e instalação impede repetir a recarga pelo mesmo pedido. Configurações, histórico, credenciais e função do dispositivo são preservados.

## Ativação em produção

`remote-app-update.sql` é um script de instalação para o projeto Supabase existente. Cria duas tabelas novas (`casa_app_update_requests`, `casa_app_update_receipts`), regras de leitura por proprietário e duas funções restritas à conta autenticada. O remetente tem de estar registado recentemente; confirmações antigas/expiradas não substituem as de pedidos novos. Não altera tabelas de históricos, dados de pessoas nem a concessão do emissor.

A versão revista foi aprovada pelo utilizador e aplicada em produção em 21/12/2026, com resultado `success: true`. A verificação confirmou as duas tabelas, RLS ativa e uma política de leitura por proprietário em cada tabela. A verificação de segurança, desempenho e saúde não encontrou problemas críticos. A versão revista não tem instruções DROP POLICY, DROP TABLE, DELETE ou TRUNCATE: mantém as políticas existentes e só cria as ausentes. As cláusulas ON DELETE CASCADE são relações das novas tabelas para a conta; não executam qualquer eliminação durante a instalação.

Os controlos de acesso usam permissões explícitas e RLS, conforme a [documentação Supabase](https://supabase.com/docs/guides/api/securing-your-api). Não são armazenadas chaves ou palavras-passe nestas tabelas, apenas o pedido, identificação da instalação, versão, estado e mensagens limitadas. Não foi enviado nenhum pedido real de atualização remota durante os testes.

## Verificação

519 testes T2 e 555 Condados aprovados. Os testes novos cobrem o motor, integração dos controladores, ordem real de carregamento dos scripts, preferência automática desativada, guardas antes/depois do download, mudança de conta, expiração, idempotência e prevenção de recargas repetidas. A migração revista foi executada duas vezes em PostgreSQL isolado (PGlite 0.6.3), verificando RLS, autenticação, isolamento, pedidos a partir de ambas as casas, confirmação e expiração. Sem comandos ou testes em aparelhos reais.
