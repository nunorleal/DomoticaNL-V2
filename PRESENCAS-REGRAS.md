# Presenças e automatizações

Definições → Presenças reúne fotografias, UniFi, histórico e automatizações.

Cada Shelly com saída controlável tem duas escolhas: quando a última pessoa sai e quando a primeira regressa. Cada escolha pode ser Não alterar, Ligar ou Desligar. As regras novas começam desativadas. Editar não atua; é necessário Guardar regras. Quando ativadas, as regras aplicam-se ao estado atual confirmado e nas mudanças seguintes.

Só o emissor autorizado executa ações, com a app aberta, as três presenças recentes e uma leitura controlável da saída. Uma pessoa confirmada em casa basta para entrada; saída exige as três ausentes. Estado desconhecido, desatualizado ou emissor indisponível não significa casa vazia. A autorização e o estado são revistos imediatamente antes de cada pedido. Não repetir automaticamente pedidos falhados nem contrariar alterações manuais na mesma permanência.

Reutiliza a fila e os comandos existentes. As regras ficam ligadas à associação original (servidor, ID e canal), sem experimentar outro equipamento. Todas as associações disponíveis são listadas. Shelly com saída nativa de ligar/desligar permitem ações; estores, sensores, medidores e associações sem esse comando surgem apenas como informação. Nunca inventar comandos para um Shelly EM ou para um sensor. A árvore aparece na lista geral e mantém o modo próprio existente. Alterar as suas ações e guardar substitui esse modo pelas regras deste menu; guardar outros equipamentos não altera a árvore. Com o modo próprio ativo, a árvore fica excluída da atuação genérica para evitar pedidos em conflito.

As regras viajam no backup JSON e nas preferências Supabase da respetiva casa/conta, sem chaves. A migração presence-rules-sync.sql amplia apenas os valores de preferências aceites, preservando a condição anterior, RLS e revisões. Não ativa nem cria regras em contas existentes.

Validação: 53 testes Node de regras, backup, árvore e sincronização passaram; WebKit isolado em 390×844 e 768×1024 nas duas casas confirmou menu, saída/entrada, ausência de comandos no recetor, desconhecido, gravação e receção via transporte Supabase fictício. Nenhum equipamento real foi usado. Supabase confirmou RLS ativo e suporte à nova preferência.

## Organização da lista

Organizar por Divisão (omissão), Nome A–Z ou Tipo. Os grupos e nomes seguem a ordem alfabética portuguesa. Mudar a organização apenas move as linhas existentes: preserva escolhas por guardar e não altera as regras nem envia comandos. Nomes de divisões/pisos são os atuais da casa. Linhas com qualquer ação diferente de Não alterar têm azul suave e a indicação Com ações de presença, mesmo com as regras desativadas. A escolha ainda exige Guardar regras.

A árvore, caldeira e restantes saídas nativas fazem parte da lista; associações sem relé não oferecem opções fictícias. O estado/identidade atual e a autorização do emissor continuam a ser verificados antes de atuar. Não há novos pedidos de leitura.

Ensaio adicional: python3 tests/presence-catalog-fixture.py /tmp/presence-catalog.html gera um HTML isolado com armazenamento em memória, fetch bloqueado e equipamentos/transportes fictícios. Abrir esse HTML e consultar window.checkPromise. Verificado em WebKit 390×844 e 768×1024 nas duas casas: árvore visível/azul, caldeira incluída, EM informativo, ordenação preserva edição sem atuar, gravação/receção de regras e apenas um pedido à árvore através do seu comando nativo. O modo próprio permanece quando apenas outro equipamento é editado.

## Tabela compacta de ações

A configuração usa uma tabela contínua: Dispositivo, Quando a casa fica vazia e Quando alguém regressa. Cabeçalho único, grupos de divisão em tbody próprios, linhas de48px com ícone local e nome, sem subtítulos de divisão/tipo. As restantes formas de organizar continuam disponíveis e preservam a edição.

Cada célula de ação é um radiogroup com três botões: — Não alterar, ✓ Ligar e ⏻ Desligar. Só a escolha selecionada tem fundo cinzento, verde ou vermelho. aria-checked e tabindex acompanham a seleção; setas, Home e End funcionam sem enviar comandos. Cada alteração exige Guardar regras; Cancelar alterações repõe a seleção guardada. A árvore conserva o comportamento e as guardas anteriores. Sensores e medidores sem comando continuam informativos.

As regras, identidades, execução, sincronização e backup mantêm o mesmo formato. Verificação WebKit com dados/armazenamento/transportes fictícios nas duas casas em390×844 e768×1024: linhas48px, cabeçalho único de3colunas, ícone por dispositivo, uma seleção/fundo por grupo, teclado, ordenação/cancelamento, gravação e receção Supabase simuladas, entrada/saída, continuidade e substituição explícita do modo da árvore. Sem chamadas a equipamentos reais.

## Apenas dispositivos com ações

A tabela mostra exclusivamente equipamentos com saída nativa de ligar/desligar. Sensores, estores e medidores apenas de leitura são omitidos, juntamente com grupos sem equipamentos elegíveis. Equipamentos com relé configurado continuam visíveis quando estão offline ou com estado por confirmar; isso não autoriza qualquer comando. A filtragem é só da apresentação: associações, leituras, regras, backup e sincronização mantêm-se. A fixture inclui sensores e EM fictícios e confirma que não aparecem na tabela.
