// Cadastros padrão das categorias principais do segmento Prestadores de Serviços Urbanos, todos com vínculos reais:
// Categoria → Equipamento/instalação → Marca (→ Modelo) e Categoria → Tipo de atendimento → Serviço específico.
// Cópia independente por empresa (RPC cadastros_semear_urbano, uma única vez; nunca restaura o que a empresa removeu).
// Sem preços, custos, estoque nem garantias: tudo isso é configurado pela empresa.
type Lista = string[];
export type MarcaUrb = { nome: string; tipos?: Lista };
export type ServicoUrb = { nome: string; atend: Lista; tipos?: Lista };
export type CategoriaUrbana = { nome: string; icone: string; cor: string; descricao: string; tipos: Lista; marcas: MarcaUrb[]; atendimentos: Lista; servicos: ServicoUrb[]; produtos: Lista; checklist: Lista };

const m = (nome: string, tipos?: Lista): MarcaUrb => ({ nome, tipos });
const s = (nome: string, atend: Lista, tipos?: Lista): ServicoUrb => ({ nome, atend, tipos });

// ───────────── Eletricista ─────────────
const EL_QUADRO = 'Quadro de distribuição', EL_DISJ = 'Disjuntores', EL_TOM = 'Tomadas e interruptores', EL_ILU = 'Iluminação', EL_MOT = 'Motores elétricos', EL_BOM = 'Bombas elétricas', EL_PAD = 'Padrão de entrada', EL_RES = 'Instalação elétrica residencial', EL_COM = 'Instalação elétrica comercial', EL_ATE = 'Sistema de aterramento';
const eletricista: CategoriaUrbana = {
  nome: 'Eletricista', icone: 'flash-outline', cor: '#D97706', descricao: 'Instalações, manutenção e diagnóstico elétrico residencial e comercial.',
  tipos: [EL_QUADRO, EL_DISJ, EL_TOM, EL_ILU, EL_MOT, EL_BOM, EL_PAD, EL_RES, EL_COM, EL_ATE],
  marcas: [m('WEG', [EL_MOT, EL_QUADRO, EL_DISJ]), m('Schneider Electric', [EL_QUADRO, EL_DISJ, EL_TOM]), m('Siemens', [EL_QUADRO, EL_DISJ, EL_MOT]), m('ABB', [EL_QUADRO, EL_DISJ, EL_MOT]), m('Steck', [EL_DISJ, EL_TOM, EL_QUADRO]), m('Tramontina', [EL_TOM, EL_ILU]), m('Legrand', [EL_TOM, EL_DISJ, EL_QUADRO]), m('Intelbras', [EL_ILU]), m('Lorenzetti', [EL_BOM]), m('Philips', [EL_ILU])],
  atendimentos: ['Instalação elétrica', 'Manutenção preventiva', 'Manutenção corretiva', 'Diagnóstico elétrico', 'Inspeção', 'Emergência', 'Adequação elétrica', 'Ampliação de instalação'],
  servicos: [
    s('Instalação de tomadas', ['Instalação elétrica', 'Ampliação de instalação'], [EL_TOM, EL_RES, EL_COM]),
    s('Instalação de interruptores', ['Instalação elétrica', 'Ampliação de instalação'], [EL_TOM, EL_RES, EL_COM]),
    s('Troca de disjuntores', ['Manutenção corretiva', 'Manutenção preventiva', 'Adequação elétrica'], [EL_DISJ, EL_QUADRO]),
    s('Montagem de quadro elétrico', ['Instalação elétrica', 'Adequação elétrica', 'Ampliação de instalação'], [EL_QUADRO, EL_PAD]),
    s('Instalação de luminárias', ['Instalação elétrica', 'Ampliação de instalação'], [EL_ILU, EL_RES, EL_COM]),
    s('Instalação de circuitos', ['Instalação elétrica', 'Ampliação de instalação'], [EL_QUADRO, EL_RES, EL_COM]),
    s('Diagnóstico de curto-circuito', ['Diagnóstico elétrico', 'Emergência', 'Inspeção'], [EL_QUADRO, EL_DISJ, EL_TOM, EL_RES, EL_COM]),
    s('Identificação de fuga de corrente', ['Diagnóstico elétrico', 'Inspeção', 'Emergência'], [EL_QUADRO, EL_DISJ, EL_ATE, EL_RES, EL_COM]),
    s('Substituição de cabeamento', ['Manutenção corretiva', 'Adequação elétrica', 'Ampliação de instalação'], [EL_QUADRO, EL_PAD, EL_RES, EL_COM]),
    s('Instalação de chuveiro elétrico', ['Instalação elétrica'], [EL_RES, EL_COM]),
    s('Instalação de aterramento', ['Instalação elétrica', 'Adequação elétrica'], [EL_ATE, EL_RES, EL_COM]),
    s('Instalação de dispositivo DR', ['Instalação elétrica', 'Adequação elétrica'], [EL_QUADRO, EL_DISJ]),
    s('Instalação de DPS', ['Instalação elétrica', 'Adequação elétrica'], [EL_QUADRO, EL_ATE]),
    s('Adequação de circuitos', ['Adequação elétrica', 'Ampliação de instalação'], [EL_QUADRO, EL_RES, EL_COM]),
    s('Manutenção de motores elétricos', ['Manutenção preventiva', 'Manutenção corretiva', 'Diagnóstico elétrico'], [EL_MOT, EL_BOM]),
    s('Instalação de sensores de presença', ['Instalação elétrica'], [EL_ILU, EL_RES, EL_COM]),
  ],
  produtos: ['Cabo elétrico', 'Disjuntor', 'Tomada', 'Interruptor', 'Conector', 'Terminal', 'Eletroduto', 'Caixa de passagem', 'Dispositivo DR', 'DPS', 'Contator', 'Relé', 'Luminária', 'Fita isolante', 'Haste de aterramento'],
  checklist: ['Inspeção visual', 'Condições das conexões', 'Identificação dos circuitos', 'Condições dos dispositivos de proteção', 'Teste de funcionamento'],
};

// ───────────── Técnico de ar-condicionado ─────────────
const AR_SPLIT = 'Ar-condicionado split', AR_INV = 'Split inverter', AR_JAN = 'Ar-condicionado de janela', AR_CAS = 'Cassete', AR_PT = 'Piso-teto', AR_MULTI = 'Multi-split', AR_PORT = 'Ar-condicionado portátil', AR_CLIM = 'Climatizador', AR_EVAP = 'Evaporadora', AR_COND = 'Condensadora';
const ar: CategoriaUrbana = {
  nome: 'Técnico de ar-condicionado', icone: 'snow-outline', cor: '#0284C7', descricao: 'Instalação, higienização e manutenção de ar-condicionado e climatizadores.',
  tipos: [AR_SPLIT, AR_INV, AR_JAN, AR_CAS, AR_PT, AR_MULTI, AR_PORT, AR_CLIM, AR_EVAP, AR_COND],
  marcas: ['LG', 'Samsung', 'Gree', 'Midea', 'Carrier', 'Springer', 'Daikin', 'Fujitsu', 'Elgin', 'TCL', 'Consul', 'Philco', 'Electrolux', 'Hitachi'].map((n) => m(n)),
  atendimentos: ['Instalação', 'Desinstalação', 'Reinstalação', 'Higienização', 'Manutenção preventiva', 'Manutenção corretiva', 'Diagnóstico', 'Visita técnica', 'Emergência'],
  servicos: [
    s('Instalação de ar-condicionado', ['Instalação', 'Reinstalação']),
    s('Desinstalação de ar-condicionado', ['Desinstalação']),
    s('Reinstalação de ar-condicionado', ['Reinstalação']),
    s('Higienização completa', ['Higienização', 'Manutenção preventiva']),
    s('Limpeza de evaporadora', ['Higienização', 'Manutenção preventiva']),
    s('Limpeza de condensadora', ['Higienização', 'Manutenção preventiva']),
    s('Limpeza de filtros', ['Higienização', 'Manutenção preventiva']),
    s('Limpeza de dreno', ['Higienização', 'Manutenção preventiva']),
    s('Desobstrução de dreno', ['Higienização', 'Manutenção corretiva']),
    s('Diagnóstico elétrico do ar-condicionado', ['Diagnóstico', 'Visita técnica', 'Manutenção corretiva', 'Emergência']),
    s('Diagnóstico eletrônico do ar-condicionado', ['Diagnóstico', 'Visita técnica', 'Manutenção corretiva', 'Emergência']),
    s('Teste de estanqueidade', ['Diagnóstico', 'Instalação', 'Manutenção corretiva']),
    s('Identificação de vazamento', ['Diagnóstico', 'Manutenção corretiva', 'Emergência']),
    s('Correção de vazamento', ['Manutenção corretiva', 'Emergência']),
    s('Procedimento de vácuo', ['Instalação', 'Reinstalação', 'Manutenção corretiva']),
    s('Carga de fluido refrigerante', ['Instalação', 'Manutenção corretiva']),
    s('Substituição de capacitor', ['Manutenção corretiva', 'Emergência']),
    s('Substituição de sensor', ['Manutenção corretiva', 'Emergência']),
    s('Substituição de placa eletrônica', ['Manutenção corretiva', 'Emergência']),
    s('Substituição de compressor', ['Manutenção corretiva', 'Emergência']),
    s('Substituição de motor ventilador', ['Manutenção corretiva', 'Emergência']),
    s('Isolamento de tubulação', ['Instalação', 'Reinstalação', 'Manutenção corretiva']),
    s('Teste de funcionamento do ar-condicionado', ['Instalação', 'Reinstalação', 'Manutenção preventiva', 'Manutenção corretiva', 'Visita técnica']),
  ],
  produtos: ['Capacitor', 'Sensor de temperatura', 'Placa eletrônica', 'Motor ventilador', 'Compressor', 'Filtro de ar', 'Tubo de cobre', 'Isolamento térmico', 'Mangueira de dreno', 'Suporte de condensadora', 'Cabo elétrico', 'Conexão para ar-condicionado', 'Fluido refrigerante'],
  checklist: ['Condições dos filtros', 'Condições da evaporadora', 'Condições da condensadora', 'Condições do dreno', 'Condições da tubulação', 'Teste de funcionamento'],
};

// ───────────── Serviços gerais ─────────────
const SG_MOV = 'Móveis', SG_ARM = 'Armários', SG_POR = 'Portas', SG_JAN = 'Janelas', SG_FEC = 'Fechaduras', SG_PRA = 'Prateleiras', SG_SUP = 'Suportes', SG_COR = 'Cortinas e persianas', SG_RES = 'Instalações residenciais', SG_COM = 'Instalações comerciais';
const gerais: CategoriaUrbana = {
  nome: 'Serviços gerais', icone: 'construct-outline', cor: '#64748B', descricao: 'Montagem, instalações, pequenos reparos e ajustes residenciais e comerciais.',
  tipos: [SG_MOV, SG_ARM, SG_POR, SG_JAN, SG_FEC, SG_PRA, SG_SUP, SG_COR, SG_RES, SG_COM],
  // Marcas de ferramentas (Vonder, Bosch, Makita, Stanley, Black+Decker) não são fabricantes dos equipamentos: ficam sem vínculo com equipamentos (para produtos/materiais).
  marcas: [m('Tramontina', [SG_MOV, SG_ARM, SG_PRA]), m('Vonder', []), m('Bosch', []), m('Makita', []), m('Stanley', []), m('Black+Decker', []), m('Papaiz', [SG_FEC, SG_POR]), m('Pado', [SG_FEC, SG_POR]), m('Stam', [SG_FEC, SG_POR]), m('Intelbras', [SG_FEC]), m('Soprano', [SG_FEC, SG_POR, SG_JAN])],
  atendimentos: ['Instalação', 'Montagem', 'Desmontagem', 'Manutenção preventiva', 'Manutenção corretiva', 'Pequenos reparos', 'Visita técnica', 'Emergência'],
  servicos: [
    s('Montagem de móveis', ['Montagem'], [SG_MOV, SG_ARM]),
    s('Desmontagem de móveis', ['Desmontagem'], [SG_MOV, SG_ARM]),
    s('Instalação de prateleiras', ['Instalação'], [SG_PRA, SG_RES, SG_COM]),
    s('Instalação de suportes de televisão', ['Instalação'], [SG_SUP, SG_RES, SG_COM]),
    s('Instalação de cortinas', ['Instalação'], [SG_COR, SG_RES, SG_COM]),
    s('Instalação de persianas', ['Instalação'], [SG_COR, SG_RES, SG_COM]),
    s('Troca de fechaduras', ['Instalação', 'Manutenção corretiva', 'Emergência'], [SG_FEC, SG_POR]),
    s('Regulagem de portas', ['Manutenção corretiva', 'Pequenos reparos'], [SG_POR]),
    s('Substituição de dobradiças', ['Manutenção corretiva', 'Pequenos reparos'], [SG_POR, SG_ARM, SG_MOV]),
    s('Fixação de acessórios', ['Instalação', 'Pequenos reparos'], [SG_SUP, SG_PRA, SG_RES, SG_COM]),
    s('Vedação de janelas', ['Manutenção corretiva', 'Pequenos reparos'], [SG_JAN]),
    s('Pequenos reparos residenciais', ['Pequenos reparos', 'Visita técnica'], [SG_RES]),
    s('Pequenos reparos comerciais', ['Pequenos reparos', 'Visita técnica'], [SG_COM]),
    s('Ajustes em móveis', ['Pequenos reparos', 'Manutenção corretiva'], [SG_MOV, SG_ARM]),
    s('Instalação de acessórios de banheiro', ['Instalação'], [SG_RES, SG_COM]),
    s('Lubrificação e revisão de ferragens', ['Manutenção preventiva'], [SG_POR, SG_JAN, SG_FEC, SG_ARM]),
  ],
  produtos: ['Parafuso', 'Bucha', 'Dobradiça', 'Fechadura', 'Suporte', 'Cantoneira', 'Puxador', 'Corrediça', 'Silicone', 'Adesivo', 'Vedação', 'Material de fixação'],
  checklist: ['Inspeção visual do local', 'Conferência do serviço executado', 'Fixação e acabamento', 'Limpeza do local', 'Teste de funcionamento'],
};

// ───────────── Encanador ─────────────
const EN_TUB = 'Tubulações', EN_TOR = 'Torneiras', EN_REG = 'Registros', EN_CHU = 'Chuveiros', EN_CAI = "Caixas-d'água", EN_BOM = 'Bombas', EN_VAS = 'Vasos sanitários', EN_VAL = 'Válvulas', EN_SIS = 'Sistemas hidráulicos';
const encanador: CategoriaUrbana = {
  nome: 'Encanador', icone: 'water-outline', cor: '#2563EB', descricao: 'Instalações e manutenção hidráulica, vazamentos e desentupimentos.',
  tipos: [EN_TUB, EN_TOR, EN_REG, EN_CHU, EN_CAI, EN_BOM, EN_VAS, EN_VAL, EN_SIS],
  marcas: [m('Tigre', [EN_TUB, EN_REG, EN_CAI, EN_VAL, EN_SIS]), m('Amanco', [EN_TUB, EN_CAI, EN_VAL, EN_SIS]), m('Deca', [EN_TOR, EN_REG, EN_CHU, EN_VAS, EN_VAL]), m('Docol', [EN_TOR, EN_REG, EN_CHU, EN_VAL]), m('Lorenzetti', [EN_CHU, EN_TOR, EN_BOM]), m('Astra', [EN_TUB, EN_VAS, EN_SIS]), m('Krona', [EN_TUB, EN_REG, EN_VAL, EN_SIS]), m('Fabrimar', [EN_TOR, EN_REG, EN_VAL, EN_CHU])],
  atendimentos: ['Instalação', 'Manutenção preventiva', 'Manutenção corretiva', 'Diagnóstico', 'Desentupimento', 'Inspeção', 'Emergência'],
  servicos: [
    s('Identificação de vazamentos', ['Diagnóstico', 'Inspeção', 'Emergência'], [EN_TUB, EN_REG, EN_CAI, EN_SIS, EN_VAL]),
    s('Correção de vazamentos', ['Manutenção corretiva', 'Emergência'], [EN_TUB, EN_TOR, EN_REG, EN_CAI, EN_SIS, EN_VAL]),
    s('Instalação de torneiras', ['Instalação'], [EN_TOR]),
    s('Substituição de registros', ['Manutenção corretiva', 'Instalação'], [EN_REG]),
    s('Instalação de vasos sanitários', ['Instalação'], [EN_VAS]),
    s('Desentupimento', ['Desentupimento', 'Emergência'], [EN_TUB, EN_VAS, EN_SIS]),
    s('Instalação de tubulação', ['Instalação'], [EN_TUB, EN_SIS]),
    s('Manutenção de caixa-d\'água', ['Manutenção preventiva', 'Manutenção corretiva', 'Inspeção'], [EN_CAI]),
    s('Instalação de bomba', ['Instalação'], [EN_BOM]),
    s('Substituição de sifão', ['Manutenção corretiva'], [EN_TUB, EN_SIS]),
    s('Teste de pressão', ['Diagnóstico', 'Inspeção', 'Instalação'], [EN_TUB, EN_SIS, EN_VAL]),
    s('Instalação de chuveiros', ['Instalação'], [EN_CHU]),
  ],
  produtos: ['Tubo hidráulico', 'Conexão hidráulica', 'Registro', 'Torneira', 'Sifão', 'Válvula', 'Flexível', 'Adaptador hidráulico', 'Vedação hidráulica', 'Adesivo hidráulico', 'Kit de reparo hidráulico'],
  checklist: ['Inspeção visual da instalação', 'Verificação de vazamentos', 'Teste de pressão', 'Funcionamento de registros e válvulas', 'Limpeza do local'],
};

// ───────────── Energia solar ─────────────
const ES_MOD = 'Módulos fotovoltaicos', ES_INV = 'Inversores', ES_MIC = 'Microinversores', ES_BAT = 'Baterias', ES_STR = 'String boxes', ES_MON = 'Sistemas de monitoramento';
const solar: CategoriaUrbana = {
  nome: 'Energia solar', icone: 'sunny-outline', cor: '#CA8A04', descricao: 'Instalação, inspeção e manutenção de sistemas fotovoltaicos.',
  tipos: [ES_MOD, ES_INV, ES_MIC, ES_BAT, ES_STR, ES_MON],
  marcas: [m('WEG', [ES_INV, ES_MON]), m('Growatt', [ES_INV, ES_MIC, ES_BAT, ES_MON]), m('Deye', [ES_INV, ES_MIC, ES_BAT, ES_MON]), m('Huawei', [ES_INV, ES_BAT, ES_MON]), m('Solis', [ES_INV, ES_MON]), m('GoodWe', [ES_INV, ES_BAT, ES_MON]), m('Canadian Solar', [ES_MOD]), m('Jinko Solar', [ES_MOD]), m('Trina Solar', [ES_MOD]), m('JA Solar', [ES_MOD])],
  atendimentos: ['Instalação', 'Manutenção preventiva', 'Manutenção corretiva', 'Inspeção', 'Limpeza', 'Diagnóstico', 'Configuração'],
  servicos: [
    s('Instalação de sistema fotovoltaico', ['Instalação']),
    s('Limpeza de módulos', ['Limpeza', 'Manutenção preventiva'], [ES_MOD]),
    s('Inspeção de conexões', ['Inspeção', 'Manutenção preventiva']),
    s('Diagnóstico de baixa geração', ['Diagnóstico', 'Inspeção']),
    s('Configuração de inversor', ['Configuração', 'Instalação'], [ES_INV, ES_MIC]),
    s('Manutenção de cabeamento', ['Manutenção preventiva', 'Manutenção corretiva']),
    s('Substituição de módulos', ['Manutenção corretiva'], [ES_MOD]),
    s('Substituição de inversor', ['Manutenção corretiva'], [ES_INV, ES_MIC]),
    s('Configuração de monitoramento', ['Configuração', 'Instalação'], [ES_MON, ES_INV, ES_MIC]),
    s('Inspeção de estruturas', ['Inspeção', 'Manutenção preventiva'], [ES_MOD]),
  ],
  produtos: ['Módulo fotovoltaico', 'Inversor', 'Conector MC4', 'Cabo solar', 'Fusível', 'DPS', 'Disjuntor', 'Estrutura de fixação', 'Grampo', 'Terminal', 'Cabo elétrico'],
  checklist: ['Condições dos módulos', 'Condições das estruturas', 'Condições dos cabos e conectores', 'Condições do inversor', 'Verificação de geração'],
};

// ───────────── Segurança eletrônica ─────────────
const SE_CAM = 'Câmeras', SE_DVR = 'DVR', SE_NVR = 'NVR', SE_ALA = 'Alarmes', SE_SEN = 'Sensores', SE_CER = 'Cercas elétricas', SE_INT = 'Interfones', SE_VID = 'Vídeo porteiros', SE_FEC = 'Fechaduras eletrônicas', SE_ACE = 'Controles de acesso';
const seguranca: CategoriaUrbana = {
  nome: 'Segurança eletrônica', icone: 'videocam-outline', cor: '#E11D48', descricao: 'Câmeras, alarmes, cercas, interfones e controle de acesso.',
  tipos: [SE_CAM, SE_DVR, SE_NVR, SE_ALA, SE_SEN, SE_CER, SE_INT, SE_VID, SE_FEC, SE_ACE],
  marcas: [m('Intelbras'), m('Hikvision', [SE_CAM, SE_DVR, SE_NVR, SE_ACE, SE_ALA]), m('Dahua', [SE_CAM, SE_DVR, SE_NVR, SE_ACE]), m('JFL', [SE_ALA, SE_SEN, SE_CER]), m('PPA', [SE_ALA, SE_CER, SE_SEN, SE_ACE]), m('Garen', [SE_CER, SE_ACE, SE_ALA]), m('Control iD', [SE_ACE, SE_FEC])],
  atendimentos: ['Instalação', 'Configuração', 'Manutenção preventiva', 'Manutenção corretiva', 'Diagnóstico', 'Ampliação'],
  servicos: [
    s('Instalação de câmeras', ['Instalação', 'Ampliação'], [SE_CAM]),
    s('Configuração de DVR e NVR', ['Configuração', 'Instalação'], [SE_DVR, SE_NVR]),
    s('Configuração de acesso remoto', ['Configuração'], [SE_CAM, SE_DVR, SE_NVR, SE_ALA]),
    s('Instalação de alarmes', ['Instalação', 'Ampliação'], [SE_ALA, SE_SEN]),
    s('Troca de sensores de segurança', ['Manutenção corretiva'], [SE_SEN, SE_ALA]),
    s('Instalação de interfone', ['Instalação', 'Ampliação'], [SE_INT, SE_VID]),
    s('Instalação de fechadura eletrônica', ['Instalação'], [SE_FEC]),
    s('Manutenção de cerca elétrica', ['Manutenção preventiva', 'Manutenção corretiva'], [SE_CER]),
    s('Diagnóstico de falha de comunicação', ['Diagnóstico', 'Manutenção corretiva']),
    s('Configuração de controle de acesso', ['Configuração', 'Instalação'], [SE_ACE, SE_FEC]),
  ],
  produtos: ['Câmera', 'Gravador DVR/NVR', 'Fonte de alimentação', 'Cabo elétrico', 'Conector', 'Sensor', 'Bateria', 'Sirene', 'Fechadura eletrônica', 'Controle remoto'],
  checklist: ['Condições das câmeras e sensores', 'Condições do cabeamento', 'Gravação e acesso remoto', 'Teste de alarmes e comunicação', 'Teste de funcionamento'],
};

// ───────────── Refrigeração comercial ─────────────
const RC_CAM = 'Câmaras frias', RC_FRE = 'Freezers comerciais', RC_EXP = 'Expositores refrigerados', RC_BAL = 'Balcões refrigerados', RC_REF = 'Refrigeradores comerciais', RC_UNI = 'Unidades condensadoras';
const refrigeracao: CategoriaUrbana = {
  nome: 'Refrigeração comercial', icone: 'thermometer-outline', cor: '#0891B2', descricao: 'Câmaras frias, freezers, balcões e expositores refrigerados.',
  tipos: [RC_CAM, RC_FRE, RC_EXP, RC_BAL, RC_REF, RC_UNI],
  marcas: [m('Metalfrio', [RC_FRE, RC_EXP, RC_BAL, RC_REF]), m('Gelopar', [RC_BAL, RC_EXP, RC_REF, RC_FRE]), m('Fricon', [RC_FRE, RC_REF, RC_EXP]), m('Danfoss', [RC_UNI, RC_CAM]), m('Embraco', [RC_UNI, RC_FRE, RC_REF, RC_BAL, RC_EXP]), m('Elgin', [RC_UNI, RC_CAM]), m('Copeland', [RC_UNI, RC_CAM]), m('Full Gauge', [RC_CAM, RC_UNI, RC_FRE, RC_BAL, RC_EXP])],
  atendimentos: ['Instalação', 'Manutenção preventiva', 'Manutenção corretiva', 'Diagnóstico', 'Higienização', 'Emergência'],
  servicos: [
    s('Diagnóstico de refrigeração', ['Diagnóstico', 'Emergência']),
    s('Substituição de compressor', ['Manutenção corretiva', 'Emergência']),
    s('Limpeza de condensador', ['Higienização', 'Manutenção preventiva']),
    s('Substituição de ventilador', ['Manutenção corretiva']),
    s('Substituição de controlador', ['Manutenção corretiva']),
    s('Correção de vazamento', ['Manutenção corretiva', 'Emergência']),
    s('Teste de estanqueidade', ['Diagnóstico', 'Instalação', 'Manutenção corretiva']),
    s('Carga de fluido refrigerante', ['Instalação', 'Manutenção corretiva']),
    s('Regulagem de temperatura', ['Manutenção preventiva', 'Manutenção corretiva', 'Instalação']),
    s('Manutenção de sistema de degelo', ['Manutenção preventiva', 'Manutenção corretiva']),
  ],
  produtos: ['Compressor', 'Termostato', 'Controlador de temperatura', 'Sensor de temperatura', 'Ventilador', 'Filtro secador', 'Válvula de refrigeração', 'Tubo de cobre', 'Fluido refrigerante'],
  checklist: ['Condições do compressor', 'Condições do condensador e do evaporador', 'Verificação de vazamentos', 'Temperatura de operação', 'Teste de funcionamento'],
};

// ───────────── Manutenção predial ─────────────
const MP_PORTAO = 'Portões', MP_POR = 'Portas prediais', MP_BOM = 'Bombas prediais', MP_FEC = 'Fechaduras prediais', MP_ELE = 'Instalações elétricas prediais', MP_HID = 'Instalações hidráulicas prediais', MP_COM = 'Áreas comuns';
const predial: CategoriaUrbana = {
  nome: 'Manutenção predial', icone: 'business-outline', cor: '#7C3AED', descricao: 'Inspeção e manutenção de portões, bombas, portas, fechaduras e áreas comuns.',
  tipos: [MP_PORTAO, MP_POR, MP_BOM, MP_FEC, MP_ELE, MP_HID, MP_COM],
  marcas: [m('PPA', [MP_PORTAO]), m('Garen', [MP_PORTAO]), m('Rossi', [MP_PORTAO]), m('WEG', [MP_BOM, MP_ELE]), m('Tigre', [MP_HID]), m('Intelbras', [MP_FEC, MP_COM]), m('Soprano', [MP_FEC, MP_POR]), m('Tramontina', [MP_FEC, MP_ELE])],
  atendimentos: ['Inspeção', 'Manutenção preventiva', 'Manutenção corretiva', 'Reparo', 'Instalação', 'Emergência'],
  servicos: [
    s('Inspeção predial', ['Inspeção', 'Manutenção preventiva']),
    s('Manutenção de portões', ['Manutenção preventiva', 'Manutenção corretiva', 'Reparo'], [MP_PORTAO]),
    s('Manutenção de bombas', ['Manutenção preventiva', 'Manutenção corretiva', 'Reparo'], [MP_BOM]),
    s('Reparos em portas', ['Reparo', 'Manutenção corretiva'], [MP_POR]),
    s('Manutenção de fechaduras', ['Manutenção preventiva', 'Manutenção corretiva', 'Reparo'], [MP_FEC, MP_POR]),
    s('Reparos em instalações', ['Reparo', 'Manutenção corretiva', 'Emergência'], [MP_ELE, MP_HID]),
    s('Manutenção de áreas comuns', ['Manutenção preventiva', 'Manutenção corretiva', 'Reparo'], [MP_COM]),
    s('Substituição de componentes prediais', ['Manutenção corretiva', 'Reparo']),
    s('Inspeção preventiva', ['Inspeção', 'Manutenção preventiva']),
    s('Instalação de componentes prediais', ['Instalação']),
  ],
  produtos: ['Rolamento', 'Fechadura', 'Dobradiça', 'Sensor', 'Controle de portão', 'Parafuso', 'Bucha', 'Conexão hidráulica', 'Material de fixação'],
  checklist: ['Inspeção visual', 'Condições de portões e portas', 'Condições das instalações', 'Condições das áreas comuns', 'Teste de funcionamento'],
};

// ───────────── Automação residencial ─────────────
const AU_INT = 'Interruptores inteligentes', AU_REL = 'Relés inteligentes', AU_SEN = 'Sensores de automação', AU_HUB = 'Hubs', AU_CON = 'Controladores', AU_FEC = 'Fechaduras inteligentes', AU_ILU = 'Iluminação inteligente';
const automacao: CategoriaUrbana = {
  nome: 'Automação residencial', icone: 'home-outline', cor: '#16A34A', descricao: 'Dispositivos inteligentes, rotinas, integração e acesso remoto.',
  tipos: [AU_INT, AU_REL, AU_SEN, AU_HUB, AU_CON, AU_FEC, AU_ILU],
  marcas: [m('Sonoff', [AU_INT, AU_REL, AU_SEN, AU_HUB]), m('Shelly', [AU_INT, AU_REL, AU_CON, AU_SEN]), m('Aqara', [AU_SEN, AU_HUB, AU_INT, AU_FEC]), m('Intelbras', [AU_INT, AU_SEN, AU_FEC, AU_HUB, AU_CON]), m('Positivo Casa Inteligente', [AU_INT, AU_SEN, AU_HUB, AU_ILU, AU_CON]), m('TP-Link', [AU_INT, AU_HUB, AU_SEN, AU_ILU]), m('Philips Hue', [AU_ILU, AU_HUB])],
  atendimentos: ['Instalação', 'Configuração', 'Integração', 'Manutenção', 'Diagnóstico', 'Atualização'],
  servicos: [
    s('Instalação de dispositivos inteligentes', ['Instalação']),
    s('Configuração de interruptores', ['Configuração', 'Instalação'], [AU_INT, AU_REL]),
    s('Automação de iluminação', ['Instalação', 'Configuração', 'Integração'], [AU_ILU, AU_INT, AU_REL]),
    s('Integração de sensores', ['Integração', 'Configuração'], [AU_SEN, AU_HUB]),
    s('Configuração de rotinas', ['Configuração', 'Integração']),
    s('Configuração de acesso remoto', ['Configuração']),
    s('Diagnóstico de conectividade', ['Diagnóstico', 'Manutenção']),
    s('Substituição de módulos', ['Manutenção'], [AU_INT, AU_REL, AU_CON]),
    s('Atualização de firmware dos dispositivos', ['Atualização']),
  ],
  produtos: ['Relé inteligente', 'Interruptor inteligente', 'Sensor inteligente', 'Hub', 'Controlador', 'Fonte', 'Conector'],
  checklist: ['Conectividade dos dispositivos', 'Rotinas e cenas configuradas', 'Acesso remoto', 'Condições das instalações', 'Teste de funcionamento'],
};

// ───────────── Pintura e acabamento ─────────────
const PI_INT = 'Paredes internas', PI_EXT = 'Paredes externas', PI_TET = 'Tetos', PI_FAC = 'Fachadas', PI_POR = 'Portas e esquadrias', PI_MET = 'Estruturas metálicas', PI_MAD = 'Superfícies de madeira';
const pintura: CategoriaUrbana = {
  nome: 'Pintura e acabamento', icone: 'brush-outline', cor: '#EA580C', descricao: 'Pintura interna e externa, massas, texturas e impermeabilização.',
  tipos: [PI_INT, PI_EXT, PI_TET, PI_FAC, PI_POR, PI_MET, PI_MAD],
  // Atlas (rolos e pincéis) não é fabricante de superfícies: fica sem vínculo com elas.
  marcas: [m('Suvinil'), m('Coral'), m('Sherwin-Williams'), m('Eucatex'), m('Atlas', []), m('Tigre', [PI_EXT, PI_TET, PI_FAC]), m('Quartzolit', [PI_INT, PI_EXT, PI_TET, PI_FAC])],
  atendimentos: ['Avaliação', 'Preparação', 'Pintura', 'Acabamento', 'Impermeabilização', 'Manutenção'],
  servicos: [
    s('Pintura interna', ['Pintura'], [PI_INT, PI_TET, PI_POR]),
    s('Pintura externa', ['Pintura'], [PI_EXT, PI_FAC, PI_POR]),
    s('Pintura de fachada', ['Pintura'], [PI_FAC]),
    s('Pintura de portas', ['Pintura', 'Acabamento'], [PI_POR, PI_MAD]),
    s('Pintura de estruturas metálicas', ['Pintura', 'Preparação'], [PI_MET]),
    s('Aplicação de massa corrida', ['Preparação'], [PI_INT, PI_TET]),
    s('Aplicação de massa acrílica', ['Preparação'], [PI_EXT, PI_FAC]),
    s('Lixamento', ['Preparação', 'Acabamento']),
    s('Aplicação de selador', ['Preparação']),
    s('Aplicação de textura', ['Acabamento'], [PI_INT, PI_EXT, PI_FAC]),
    s('Impermeabilização', ['Impermeabilização'], [PI_EXT, PI_TET, PI_FAC]),
    s('Retoques e acabamento', ['Acabamento', 'Manutenção']),
    s('Avaliação da superfície', ['Avaliação']),
  ],
  produtos: ['Tinta', 'Massa', 'Selador', 'Fundo preparador', 'Impermeabilizante', 'Lixa', 'Fita de pintura', 'Rolo de pintura', 'Pincel', 'Solvente'],
  checklist: ['Condições da superfície', 'Preparação e lixamento', 'Cobertura e uniformidade', 'Acabamento e retoques', 'Proteção e limpeza do local'],
};

export const CATEGORIAS_URBANAS: CategoriaUrbana[] = [eletricista, ar, gerais, encanador, solar, seguranca, refrigeracao, predial, automacao, pintura];
export const NOMES_URBANAS = CATEGORIAS_URBANAS.map((c) => c.nome);
export const montarSementeUrbano = () => ({ categorias: CATEGORIAS_URBANAS });
