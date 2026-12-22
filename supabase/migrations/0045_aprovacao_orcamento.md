Migração 0045 (aplicada via MCP): orcamentos ganha aprovacao_forma (presencial/whatsapp/telefone/portal), aprovacao_obs, aprovacao_assinatura_path e aprovacao_registrada_por.
- RPC orcamento_aprovar: presencial exige assinatura (SVG da própria empresa); WhatsApp/telefone exigem descrição; não aprova vencido nem já decidido (LOS70-LOS76).
- Trigger core.orc_exige_forma: status 'aprovado' só vale com a forma registrada.
- portal_decidir_orcamento passa a gravar a forma 'portal'.
Edge function pdf v10: orçamento aprovado mostra forma, quem aprovou, registro e assinatura.
