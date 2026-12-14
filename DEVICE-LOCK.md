# Bloqueio local ao regressar da MeteoNL

Definições → Palavra-passe ao regressar à planta. Desativado por omissão; ativar e escolher/repetir uma palavra-passe com pelo menos quatro caracteres. Alterar ou desativar um bloqueio ativo exige a palavra-passe atual. Cada casa e instalação de navegador têm a própria configuração.

Usa o tempo existente de Abrir MeteoNL após inatividade. Só a abertura automática arma o bloqueio; abrir a meteorologia manualmente não o arma. Ao tocar na casa, deslizar para regressar ou abrir acessos à planta/definições/históricos a partir da MeteoNL, surge o popup. Cancelar mantém a MeteoNL bloqueada; a palavra-passe correta executa a ação pedida. Os controlos rápidos de iluminação e do estore dentro da MeteoNL mantêm o comportamento existente.

Persistência em `casa-device-lock-t2-v1` / `casa-device-lock-duplex-v1`: salt aleatório de 16 bytes e verificador PBKDF2-SHA-256 (600000 iterações, 256 bits), sem guardar a palavra-passe em texto simples. Estado armado persiste após reload/reabertura e reabre a MeteoNL. As chaves locais são excluídas das allowlists de backup e da sincronização das preferências. Não há chamadas de rede neste módulo. É um bloqueio da interface local, não altera a autenticação dos serviços nem as permissões dos equipamentos.

Não modifica o emissor, os temporizadores ou a recolha/sincronização de dados. Requer Web Crypto; um navegador sem suporte não permite guardar a ativação. Falha de escrita não ativa uma proteção que não ficou guardada; ao armar, uma falha de persistência mantém o bloqueio em memória.

Validação: quatro testes de credenciais/persistência por app (salt/verificador, erros, alteração/desativação, reabertura e armazenamento indisponível), mais dois testes que executam os blocos reais de `meteo.js` para verificar que o idle arma antes da abertura e que home aguarda autorização. Fixture Safari isolada com localStorage em memória confirmou ativação, cancelamento, palavra-passe errada, desbloqueio com ação única e apresentação circular do X. Nenhuma palavra-passe real nem equipamento real foi usado na validação. Verificação física no iPhone/iPad/Android não efetuada.
