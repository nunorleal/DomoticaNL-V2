# Versão por dispositivo no sincronismo

T2 2.291 / Condados 1.375.

Cada instalação comunica a versão da aplicação carregada, obtida do meta `application-version`, no heartbeat de dispositivos já existente (30 segundos). Não há outro ciclo de polling, consultas Shelly ou preferência sincronizada. A lista mostra, por exemplo, `Ativo · Emissor · v2.291 · data/hora`. A versão desta instalação vem da página atual; as outras são as últimas explicitamente comunicadas por cada instalação. Dispositivos anteriores à função mostram `Versão não comunicada`.

A procura automática de atualizações continua independente: detetar uma atualização não prova que uma aplicação suspensa já a tenha aplicado. A versão indicada é a da página em execução quando o dispositivo comunicou, com a mesma distinção Ativo/Inativo já existente.

## Ativação pendente

Aplicar `device-registry-version.sql` depois de `device-registry.sql` no projeto Supabase existente das duas casas. Nesta entrega a migração foi validada em PostgreSQL isolado, mas ainda não aplicada em produção por falta de acesso ao painel/ligação Supabase nesta sessão.

Adiciona `app_version` e uma variante de sete argumentos do RPC existente. A variante de seis argumentos continua disponível e delega na nova, sem apagar uma versão já comunicada. Preserva RLS, isolamento por proprietário/casa, dados de histórico, identidade dos dispositivos e todas as regras de transferência. Valores de versão são validados e nunca derivados de outro dispositivo.

Enquanto a migração não estiver aplicada, os clientes novos retomam automaticamente o RPC antigo: a lista e a transferência continuam a funcionar, o dispositivo local mostra a sua versão e surge um aviso sobre a migração em falta. A versão remota só aparece depois da migração e de esse dispositivo atualizado voltar a comunicar.

## Validação

Testes de apresentação e compatibilidade com backend antigo; migração idempotente em PGlite 0.6.3; chamadas antigas e novas, versões desconhecidas/inválidas, preservação da versão em heartbeats antigos, isolamento entre contas/casas e preservação do emissor e histórico. Nenhum aparelho real foi consultado ou comandado.
