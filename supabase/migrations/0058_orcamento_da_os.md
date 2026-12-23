# 0058 — Orçamento gerado a partir da O.S. (migration `orcamento_gerado_da_os`)

- `os_orcamento_gerar(p_os)`: cria o orçamento inicial da O.S. com os itens e o desconto dela; se já existir, guarda a versão anterior em `orcamento_versoes` e gera a versão seguinte (sem duplicar).
- `os_vincular_orcamento`: importa os itens do orçamento escolhido para a O.S.
- Não cria contas a receber; o faturamento continua só na finalização da O.S.
