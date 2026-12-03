# Presenças e automatizações

Definições → Presenças reúne fotografias, UniFi, histórico e automatizações.

Cada Shelly com saída controlável tem duas escolhas: quando a última pessoa sai e quando a primeira regressa. Cada escolha pode ser Não alterar, Ligar ou Desligar. As regras novas começam desativadas. Editar não atua; é necessário Guardar regras. Quando ativadas, as regras aplicam-se ao estado atual confirmado e nas mudanças seguintes.

Só o emissor autorizado executa ações, com a app aberta, as três presenças recentes e uma leitura controlável da saída. Uma pessoa confirmada em casa basta para entrada; saída exige as três ausentes. Estado desconhecido, desatualizado ou emissor indisponível não significa casa vazia. A autorização e o estado são revistos imediatamente antes de cada pedido. Não repetir automaticamente pedidos falhados nem contrariar alterações manuais na mesma permanência.

Reutiliza a fila e os comandos existentes. As regras ficam ligadas à associação original (servidor, ID e canal), sem experimentar outro equipamento. Estores, alarmes, carregador e medidores sem relé não são incluídos. A árvore mantém o seu modo automático próprio, acessível na mesma zona.

As regras viajam no backup JSON e nas preferências Supabase da respetiva casa/conta, sem chaves. A migração presence-rules-sync.sql amplia apenas os valores de preferências aceites, preservando a condição anterior, RLS e revisões. Não ativa nem cria regras em contas existentes.

Validação: 53 testes Node de regras, backup, árvore e sincronização passaram; WebKit isolado em 390×844 e 768×1024 nas duas casas confirmou menu, saída/entrada, ausência de comandos no recetor, desconhecido, gravação e receção via transporte Supabase fictício. Nenhum equipamento real foi usado. Supabase confirmou RLS ativo e suporte à nova preferência.
