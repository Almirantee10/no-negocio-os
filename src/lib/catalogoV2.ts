// Cadastros padrão das 3 categorias principais, com todos os vínculos já configurados (tipo de equipamento ↔ marcas,
// tipos de atendimento, serviços, acessórios e checklists por etapa). Cópia independente por empresa (RPC cadastros_semear_v2, uma só vez).
import type { Etapa } from './catalogoPadrao';

type Lista = string[];
type Chk = Partial<Record<Etapa, Lista>>;
type Marca = { nome: string; modelos?: Lista; tipos?: Lista };
type Atend = { nome: string; tipos?: Lista };
type Serv = { nome: string; atend: Lista; tipos: Lista };
type Acess = { nome: string; tipos?: Lista };
export type CategoriaV2 = { nome: string; tipos: Lista; marcas: Marca[]; atendimentos: Atend[]; servicos: Serv[]; acessorios: Acess[]; checklists: Record<string, Chk> };

// O item 'Registro fotográfico' foi removido dos checklists: as fotos têm campos próprios (antes/durante/depois).
const ch = (entrada: Lista, diagnostico: Lista, reparo: Lista, qualidade: Lista, entrega: Lista): Chk => ({ entrada: [...entrada], diagnostico, reparo, qualidade, entrega });
const por = (tipos: Lista, c: Chk): Record<string, Chk> => Object.fromEntries(tipos.map((t) => [t, c]));
const D_FIM = ['Orçamento necessário definido'];
const E_FIM = ['Acessórios devolvidos conferidos', 'Cliente orientado sobre o serviço', 'Documento de entrega assinado'];

// ───────────────────────── AGRÍCOLA ─────────────────────────
const GPS = ['Receptor GPS', 'Antena GPS', 'Piloto automático'];
const MON = ['Monitor de plantio', 'Monitor de pulverização', 'Monitor de agricultura de precisão', 'Monitor ISOBUS'];
const ELE = ['Módulo eletrônico', 'Controlador eletrônico', 'Placa eletrônica', 'Joystick'];
const ATU = ['Sensor', 'Motor elétrico', 'Válvula solenoide', 'Atuador elétrico'];
const CHI = ['Chicote elétrico'];
const AGRO_TIPOS = [...GPS.slice(0, 1), GPS[1], ...MON, ...CHI, ELE[0], ELE[1], ELE[2], ATU[0], ELE[3], GPS[2], ATU[1], ATU[2], ATU[3]];

const agricola: CategoriaV2 = {
  nome: 'Agrícola',
  tipos: AGRO_TIPOS,
  marcas: [
    { nome: 'John Deere', modelos: ['StarFire 6000', 'StarFire 7000', 'GreenStar 3 2630', 'GreenStar 4600', 'AutoTrac'] },
    { nome: 'HORSCH', tipos: [...MON, ...ELE.slice(0, 2), 'Sensor', 'Chicote elétrico'] },
    { nome: 'Trimble', modelos: ['GFX-750', 'EZ-Pilot', 'NAV-900'], tipos: [...GPS, ...MON] },
    { nome: 'Topcon', modelos: ['X35', 'System 350', 'AGI-4'], tipos: [...GPS, ...MON] },
    { nome: 'Raven', modelos: ['Viper 4', 'Envizio Pro', 'SmarTrax'], tipos: [...GPS, ...MON, 'Controlador eletrônico', 'Módulo eletrônico', 'Válvula solenoide'] },
    { nome: 'Ag Leader', modelos: ['InCommand 1200', 'InCommand 800'], tipos: [...GPS, ...MON, 'Controlador eletrônico', 'Módulo eletrônico'] },
    { nome: 'Case IH', modelos: ['AFS Pro 700', 'AccuGuide'] },
    { nome: 'New Holland', modelos: ['IntelliView IV', 'IntelliSteer'] },
    { nome: 'Precision Planting', modelos: ['20/20', 'vDrive', 'vSet'], tipos: ['Monitor de plantio', 'Monitor de agricultura de precisão', 'Sensor', 'Módulo eletrônico', 'Controlador eletrônico', 'Motor elétrico', 'Atuador elétrico'] },
    { nome: 'Jacto', modelos: ['Uniport', 'Falcon'], tipos: ['Monitor de pulverização', 'Controlador eletrônico', 'Válvula solenoide', 'Sensor', 'Módulo eletrônico', 'Chicote elétrico'] },
    { nome: 'Stara', modelos: ['Topper', 'Hercules'], tipos: [...MON, 'Controlador eletrônico', 'Módulo eletrônico', 'Sensor', 'Válvula solenoide', 'Chicote elétrico'] },
    { nome: 'Bosch', tipos: ['Sensor', 'Módulo eletrônico', 'Controlador eletrônico', 'Placa eletrônica', 'Motor elétrico', 'Válvula solenoide', 'Atuador elétrico', 'Chicote elétrico'] },
    { nome: 'Müller-Elektronik', modelos: ['Touch 800', 'Tellus GO'], tipos: ['Monitor ISOBUS', ...MON.slice(0, 3), 'Controlador eletrônico', 'Joystick', 'Módulo eletrônico'] },
  ],
  atendimentos: [
    { nome: 'Diagnóstico' }, { nome: 'Reparo eletrônico', tipos: [...GPS, ...MON, ...ELE, 'Sensor', 'Atuador elétrico'] },
    { nome: 'Reparo elétrico', tipos: [...CHI, ...ELE, ...ATU] }, { nome: 'Manutenção preventiva' }, { nome: 'Manutenção corretiva' },
    { nome: 'Atualização de software', tipos: [...GPS, ...MON, 'Módulo eletrônico', 'Controlador eletrônico', 'Joystick'] },
    { nome: 'Calibração', tipos: [...GPS, ...MON, 'Sensor', 'Válvula solenoide', 'Controlador eletrônico', 'Atuador elétrico'] },
    { nome: 'Teste de funcionamento' }, { nome: 'Garantia' }, { nome: 'Revisão' },
  ],
  servicos: [
    { nome: 'Reparo de placa eletrônica', atend: ['Reparo eletrônico', 'Manutenção corretiva'], tipos: [...MON, ...ELE, 'Receptor GPS', 'Piloto automático'] },
    { nome: 'Reparo de chicote elétrico', atend: ['Reparo elétrico', 'Manutenção corretiva'], tipos: CHI },
    { nome: 'Substituição de conectores', atend: ['Reparo elétrico', 'Manutenção corretiva'], tipos: [...CHI, ...ELE, ...MON] },
    { nome: 'Substituição de terminais', atend: ['Reparo elétrico', 'Manutenção corretiva'], tipos: [...CHI, 'Módulo eletrônico', 'Controlador eletrônico'] },
    { nome: 'Reparo de comunicação CAN', atend: ['Reparo eletrônico', 'Reparo elétrico', 'Diagnóstico'], tipos: [...CHI, ...MON, ...ELE] },
    { nome: 'Atualização de firmware', atend: ['Atualização de software'], tipos: [...GPS, ...MON, 'Módulo eletrônico', 'Controlador eletrônico', 'Joystick'] },
    { nome: 'Teste de continuidade', atend: ['Teste de funcionamento', 'Diagnóstico', 'Reparo elétrico'], tipos: [...CHI, ...ATU] },
    { nome: 'Teste de alimentação elétrica', atend: ['Teste de funcionamento', 'Diagnóstico'], tipos: AGRO_TIPOS },
    { nome: 'Diagnóstico de sinal GPS', atend: ['Diagnóstico', 'Calibração'], tipos: GPS },
    { nome: 'Reparo de tela', atend: ['Reparo eletrônico', 'Manutenção corretiva'], tipos: MON },
    { nome: 'Substituição de componentes eletrônicos', atend: ['Reparo eletrônico', 'Manutenção corretiva'], tipos: [...MON, ...ELE, ...GPS] },
    { nome: 'Recuperação de circuito eletrônico', atend: ['Reparo eletrônico'], tipos: [...ELE, ...MON, 'Receptor GPS'] },
    { nome: 'Teste de comunicação ISOBUS', atend: ['Teste de funcionamento', 'Diagnóstico'], tipos: ['Monitor ISOBUS', 'Controlador eletrônico', 'Módulo eletrônico', 'Joystick'] },
    { nome: 'Calibração de equipamento agrícola', atend: ['Calibração'], tipos: [...GPS, ...MON, 'Sensor', 'Válvula solenoide', 'Controlador eletrônico', 'Atuador elétrico'] },
    { nome: 'Diagnóstico geral', atend: ['Diagnóstico'], tipos: AGRO_TIPOS },
    { nome: 'Revisão geral', atend: ['Revisão', 'Manutenção preventiva', 'Garantia'], tipos: AGRO_TIPOS },
    { nome: 'Revisão do receptor GPS', atend: ['Revisão'], tipos: ['Receptor GPS', 'Antena GPS'] },
    { nome: 'Revisão de conectores', atend: ['Revisão'], tipos: [...GPS, ...MON, ...ELE, ...CHI] },
    { nome: 'Revisão de alimentação elétrica', atend: ['Revisão'], tipos: [...GPS, ...MON, ...ELE, ...CHI] },
    { nome: 'Revisão de comunicação', atend: ['Revisão'], tipos: [...GPS, ...MON, ...ELE] },
    { nome: 'Revisão do monitor', atend: ['Revisão'], tipos: MON },
    { nome: 'Revisão do chicote elétrico', atend: ['Revisão'], tipos: CHI },
  ],
  acessorios: [
    { nome: 'Cabo de alimentação', tipos: [...GPS, ...MON, ...ELE, ...ATU] },
    { nome: 'Chicote de comunicação', tipos: [...GPS, ...MON, ...ELE.slice(0, 2), 'Joystick'] },
    { nome: 'Antena', tipos: ['Receptor GPS', 'Antena GPS', 'Piloto automático'] },
    { nome: 'Suporte de fixação', tipos: [...GPS.slice(0, 2), ...MON, 'Joystick'] },
    { nome: 'Conectores', tipos: [...CHI, ...ELE, ...MON, ...ATU] },
    { nome: 'Adaptadores', tipos: [...MON, 'Receptor GPS', ...CHI] },
    { nome: 'Cartão de memória', tipos: [...MON, 'Receptor GPS', 'Controlador eletrônico'] },
    { nome: 'Fonte de alimentação', tipos: [...MON, 'Módulo eletrônico', 'Controlador eletrônico', 'Placa eletrônica'] },
    { nome: 'Extensão de chicote', tipos: [...CHI, ...MON, 'Receptor GPS'] },
    { nome: 'Terminais', tipos: [...CHI, 'Módulo eletrônico', 'Controlador eletrônico'] },
  ],
  checklists: {
    ...por(['Receptor GPS', 'Antena GPS'], ch(['Estado da carcaça', 'Integridade dos conectores', 'Presença de oxidação', 'Sinais de umidade', 'Estado dos lacres', 'Número de série', 'Sinais de impacto', 'Teste de alimentação', 'Teste de comunicação', 'Recepção de sinal GPS'],
      ['Alimentação medida', 'Comunicação serial/CAN verificada', 'Sinal GPS e correção verificados', 'Causa provável identificada', ...D_FIM], ['Reparo executado', 'Conectores/placa tratados', 'Peças substituídas registradas', 'Atualização de firmware aplicada'], ['Recepção de sinal GPS após o reparo', 'Teste de comunicação', 'Teste de alimentação', 'Resultado final do teste'], E_FIM)),
    'Piloto automático': ch(['Estado da carcaça', 'Integridade dos conectores', 'Presença de oxidação', 'Sinais de umidade', 'Número de série', 'Sinais de impacto', 'Teste de alimentação', 'Recepção de sinal GPS', 'Estado do motor/volante, se acompanha'],
      ['Alimentação medida', 'Comunicação CAN verificada', 'Direcionamento testado', 'Causa provável identificada', ...D_FIM], ['Reparo executado', 'Peças substituídas registradas', 'Calibração aplicada'], ['Direcionamento após o reparo', 'Recepção de sinal GPS', 'Resultado final do teste'], E_FIM),
    ...por(MON, ch(['Estado da tela', 'Estado da carcaça', 'Funcionamento do touch', 'Integridade dos conectores', 'Presença de oxidação', 'Sinais de umidade', 'Número de série', 'Liga ou não liga'],
      ['Alimentação medida', 'Tela e touch verificados', 'Comunicação (CAN/ISOBUS) verificada', 'Causa provável identificada', ...D_FIM], ['Reparo executado', 'Tela/placa/conectores tratados', 'Peças substituídas registradas', 'Atualização de firmware aplicada'], ['Liga e inicia normalmente', 'Touch e tela', 'Comunicação com os módulos', 'Resultado final do teste'], E_FIM)),
    'Chicote elétrico': ch(['Estado dos conectores', 'Integridade dos terminais', 'Estado do revestimento', 'Fios rompidos', 'Sinais de aquecimento', 'Emendas anteriores', 'Teste de continuidade', 'Teste de isolamento', 'Verificação de pinagem'],
      ['Continuidade por via medida', 'Isolamento medido', 'Pinagem conferida', 'Ponto da falha localizado', ...D_FIM], ['Fios/terminais/conectores substituídos', 'Emendas refeitas e isoladas', 'Revestimento recomposto'], ['Teste de continuidade', 'Teste de isolamento', 'Pinagem conferida', 'Resultado final do teste'], E_FIM),
    ...por(ELE, ch(['Estado da carcaça', 'Integridade dos conectores', 'Presença de oxidação', 'Sinais de umidade', 'Sinais de curto-circuito', 'Estado dos lacres', 'Número de série', 'Teste de alimentação'],
      ['Alimentação medida', 'Comunicação verificada', 'Componentes em curto/queimados identificados', 'Causa provável identificada', ...D_FIM], ['Reparo executado', 'Componentes substituídos registrados', 'Atualização de firmware aplicada'], ['Teste de alimentação', 'Teste de comunicação', 'Resultado final do teste'], E_FIM)),
    ...por(ATU, ch(['Estado da carcaça', 'Integridade dos conectores', 'Presença de oxidação', 'Sinais de umidade', 'Sinais de aquecimento', 'Travamento ou folga mecânica', 'Número de série'],
      ['Alimentação medida', 'Resistência/continuidade medida', 'Acionamento testado', 'Causa provável identificada', ...D_FIM], ['Reparo executado', 'Peças substituídas registradas', 'Conectores tratados'], ['Acionamento após o reparo', 'Sem aquecimento anormal', 'Resultado final do teste'], E_FIM)),
  },
};

// ───────────────────────── CELULARES ─────────────────────────
const CEL_ALL = ['Smartphone', 'Celular convencional', 'Smartphone dobrável'];
const CEL_SMART = ['Smartphone', 'Smartphone dobrável'];
const celChk = (extra: Lista = [], semTouch = false): Chk => ch(
  semTouch ? ['Estado da tela', 'Estado da carcaça', 'Estado dos botões', 'Estado do conector de carga', 'Sinais de umidade', 'Sinais de impacto', 'Liga ou não liga', 'Identificação do IMEI', 'Estado da bateria, quando verificável']
    : ['Estado da tela', 'Estado da carcaça', 'Funcionamento do touch', 'Estado dos botões', 'Funcionamento da câmera', 'Estado do conector de carga', 'Sinais de umidade', 'Sinais de impacto', 'Liga ou não liga', 'Identificação do IMEI', 'Estado da bateria, quando verificável', ...extra],
  ['Defeito relatado reproduzido', 'Teste de carga e bateria', 'Tela e touch testados', 'Sinais de oxidação internos verificados', 'Causa provável identificada', ...D_FIM],
  ['Reparo executado', 'Peças substituídas registradas', 'Limpeza interna realizada', 'Software restaurado/atualizado, se necessário'],
  ['Liga e inicia normalmente', 'Tela e touch', 'Câmeras', 'Áudio (alto-falante e microfone)', 'Carregamento', 'Botões e biometria', 'Resultado final do teste'],
  ['Aparelho testado na presença do cliente', 'Dados e contas do cliente conferidos', ...E_FIM]);

const celulares: CategoriaV2 = {
  nome: 'Celulares',
  tipos: CEL_ALL,
  marcas: [
    { nome: 'Apple', tipos: CEL_SMART.slice(0, 1) }, { nome: 'Samsung', tipos: CEL_ALL, modelos: ['Galaxy A15', 'Galaxy A35', 'Galaxy S24', 'Galaxy Z Flip5', 'Galaxy Z Fold5'] },
    { nome: 'Motorola', tipos: CEL_ALL, modelos: ['Moto G', 'Moto E', 'Edge 40', 'Razr 40'] }, { nome: 'Xiaomi', tipos: CEL_SMART.slice(0, 1), modelos: ['Redmi Note 13', 'Redmi 13C', 'Poco X6'] },
    { nome: 'Realme', tipos: CEL_SMART.slice(0, 1), modelos: ['Realme C55', 'Realme 11'] }, { nome: 'ASUS', tipos: CEL_SMART.slice(0, 1), modelos: ['Zenfone 10', 'ROG Phone 8'] },
    { nome: 'Huawei', tipos: CEL_SMART, modelos: ['P60', 'Nova 11', 'Mate X3'] }, { nome: 'LG', tipos: CEL_ALL, modelos: ['K41S', 'K62', 'Velvet'] },
  ],
  atendimentos: [
    { nome: 'Diagnóstico' }, { nome: 'Reparo eletrônico' }, { nome: 'Substituição de componentes' }, { nome: 'Manutenção corretiva' },
    { nome: 'Atualização de software', tipos: CEL_SMART }, { nome: 'Limpeza interna' }, { nome: 'Recuperação de dados', tipos: CEL_SMART }, { nome: 'Garantia' }, { nome: 'Revisão' },
  ],
  servicos: [
    { nome: 'Troca de tela', atend: ['Substituição de componentes', 'Manutenção corretiva', 'Garantia'], tipos: CEL_ALL },
    { nome: 'Troca de bateria', atend: ['Substituição de componentes', 'Manutenção corretiva', 'Garantia'], tipos: CEL_ALL },
    { nome: 'Reparo de placa', atend: ['Reparo eletrônico', 'Manutenção corretiva'], tipos: CEL_ALL },
    { nome: 'Troca de conector de carga', atend: ['Substituição de componentes', 'Reparo eletrônico'], tipos: CEL_ALL },
    { nome: 'Reparo de câmera', atend: ['Reparo eletrônico', 'Substituição de componentes'], tipos: CEL_SMART },
    { nome: 'Troca de alto-falante', atend: ['Substituição de componentes', 'Manutenção corretiva'], tipos: CEL_ALL },
    { nome: 'Troca de microfone', atend: ['Substituição de componentes', 'Manutenção corretiva'], tipos: CEL_ALL },
    { nome: 'Reparo de botões', atend: ['Reparo eletrônico', 'Manutenção corretiva'], tipos: CEL_ALL },
    { nome: 'Limpeza de oxidação', atend: ['Limpeza interna', 'Reparo eletrônico'], tipos: CEL_ALL },
    { nome: 'Atualização de sistema', atend: ['Atualização de software'], tipos: CEL_SMART },
    { nome: 'Restauração de software', atend: ['Atualização de software', 'Recuperação de dados'], tipos: CEL_SMART },
    { nome: 'Reparo de biometria', atend: ['Reparo eletrônico'], tipos: CEL_SMART },
    { nome: 'Recuperação de dados do aparelho', atend: ['Recuperação de dados'], tipos: CEL_SMART },
    { nome: 'Diagnóstico geral (Celulares)', atend: ['Diagnóstico'], tipos: CEL_ALL },
    { nome: 'Revisão geral do aparelho', atend: ['Revisão'], tipos: CEL_ALL },
    { nome: 'Revisão da bateria', atend: ['Revisão'], tipos: CEL_ALL },
    { nome: 'Revisão do conector de carga', atend: ['Revisão'], tipos: CEL_ALL },
  ],
  acessorios: ['Carregador', 'Cabo USB', 'Capinha', 'Película', 'Chip SIM', 'Cartão de memória', 'Caixa original'].map((nome) => ({ nome })),
  checklists: { Smartphone: celChk(), 'Smartphone dobrável': celChk(['Estado da dobradiça', 'Estado da tela interna e externa']), 'Celular convencional': celChk([], true) },
};

// ───────────────────────── ELETRODOMÉSTICOS ─────────────────────────
const TV = ['Televisor', 'Smart TV'];
const LAV = ['Lavadora de roupas', 'Lava e seca', 'Secadora', 'Máquina de lavar louças'];
const REF = ['Geladeira', 'Freezer', 'Bebedouro', 'Purificador de água', 'Ar-condicionado'];
const COZ = ['Micro-ondas', 'Forno elétrico', 'Air fryer'];
const PEQ = ['Aspirador de pó', 'Liquidificador', 'Ventilador'];
const ELET_TIPOS = [...TV, ...LAV, 'Geladeira', 'Freezer', ...COZ, ...PEQ.slice(0, 2), 'Bebedouro', 'Purificador de água', 'Ar-condicionado', 'Ventilador'];

const eletro: CategoriaV2 = {
  nome: 'Eletrodomésticos',
  tipos: ELET_TIPOS,
  marcas: [
    { nome: 'Samsung', tipos: [...TV, ...LAV.slice(0, 3), 'Geladeira', 'Freezer', 'Micro-ondas', 'Aspirador de pó', 'Ar-condicionado'] },
    { nome: 'LG', tipos: [...TV, ...LAV, 'Geladeira', 'Freezer', 'Micro-ondas', 'Aspirador de pó', 'Ar-condicionado'] },
    { nome: 'Electrolux', tipos: [...LAV, 'Geladeira', 'Freezer', 'Micro-ondas', 'Forno elétrico', 'Aspirador de pó', 'Bebedouro', 'Purificador de água'] },
    { nome: 'Brastemp', tipos: [...LAV, 'Geladeira', 'Freezer', 'Micro-ondas', 'Purificador de água'] },
    { nome: 'Consul', tipos: [...LAV.slice(0, 2), 'Geladeira', 'Freezer', 'Micro-ondas', 'Bebedouro', 'Purificador de água', 'Ar-condicionado'] },
    { nome: 'Philco', tipos: [...TV, 'Geladeira', ...COZ, ...PEQ, 'Ar-condicionado', 'Lavadora de roupas'] },
    { nome: 'Britânia', tipos: [...TV, ...COZ, ...PEQ] },
    { nome: 'Mondial', tipos: [...COZ, ...PEQ, 'Bebedouro', 'Purificador de água'] },
    { nome: 'Panasonic', tipos: [...TV, 'Micro-ondas', 'Aspirador de pó', 'Ar-condicionado'] },
    { nome: 'Midea', tipos: [...LAV.slice(0, 2), 'Geladeira', 'Freezer', 'Micro-ondas', 'Ar-condicionado', 'Ventilador'] },
    { nome: 'TCL', tipos: [...TV, 'Ar-condicionado'] },
    { nome: 'Philips', tipos: [...TV, 'Air fryer', 'Aspirador de pó', 'Liquidificador'] },
    { nome: 'WAP', tipos: ['Aspirador de pó', 'Purificador de água', 'Bebedouro'] },
  ],
  atendimentos: [
    { nome: 'Diagnóstico' }, { nome: 'Reparo elétrico' }, { nome: 'Reparo eletrônico' },
    { nome: 'Reparo mecânico', tipos: [...LAV, 'Geladeira', 'Freezer', ...PEQ, 'Bebedouro', 'Purificador de água', 'Ar-condicionado'] },
    { nome: 'Manutenção preventiva' }, { nome: 'Manutenção corretiva' }, { nome: 'Substituição de componentes' }, { nome: 'Limpeza' }, { nome: 'Garantia' }, { nome: 'Revisão' }, { nome: 'Teste de funcionamento' },
  ],
  servicos: [
    { nome: 'Reparo de placa eletrônica (Eletrodomésticos)', atend: ['Reparo eletrônico', 'Manutenção corretiva'], tipos: [...TV, ...LAV, 'Geladeira', 'Freezer', ...COZ, 'Ar-condicionado'] },
    { nome: 'Troca de fonte', atend: ['Reparo eletrônico', 'Substituição de componentes', 'Manutenção corretiva'], tipos: TV },
    { nome: 'Troca de barras de LED', atend: ['Substituição de componentes', 'Manutenção corretiva'], tipos: TV },
    { nome: 'Reparo de motor', atend: ['Reparo elétrico', 'Reparo mecânico'], tipos: [...LAV, 'Aspirador de pó', 'Liquidificador', 'Ventilador', 'Ar-condicionado'] },
    { nome: 'Troca de bomba', atend: ['Substituição de componentes', 'Reparo mecânico'], tipos: ['Lavadora de roupas', 'Lava e seca', 'Máquina de lavar louças', 'Bebedouro', 'Purificador de água'] },
    { nome: 'Troca de resistência', atend: ['Substituição de componentes', 'Reparo elétrico'], tipos: ['Lava e seca', 'Secadora', 'Máquina de lavar louças', 'Forno elétrico', 'Air fryer', 'Bebedouro'] },
    { nome: 'Substituição de sensores', atend: ['Substituição de componentes', 'Reparo eletrônico'], tipos: [...LAV, 'Geladeira', 'Freezer', ...COZ, 'Ar-condicionado'] },
    { nome: 'Reparo de chicote interno', atend: ['Reparo elétrico'], tipos: [...TV, ...LAV, 'Geladeira', 'Freezer', ...COZ, 'Ar-condicionado'] },
    { nome: 'Troca de rolamentos', atend: ['Substituição de componentes', 'Reparo mecânico'], tipos: ['Lavadora de roupas', 'Lava e seca', 'Secadora', 'Ventilador'] },
    { nome: 'Troca de correia', atend: ['Substituição de componentes', 'Reparo mecânico'], tipos: ['Lavadora de roupas', 'Lava e seca', 'Secadora', 'Aspirador de pó'] },
    { nome: 'Reparo de sistema de refrigeração', atend: ['Reparo mecânico', 'Manutenção corretiva'], tipos: ['Geladeira', 'Freezer', 'Bebedouro', 'Ar-condicionado'] },
    { nome: 'Substituição de componentes', atend: ['Substituição de componentes', 'Manutenção corretiva', 'Garantia'], tipos: ELET_TIPOS },
    { nome: 'Limpeza interna', atend: ['Limpeza', 'Manutenção preventiva'], tipos: ELET_TIPOS },
    { nome: 'Diagnóstico geral (Eletrodomésticos)', atend: ['Diagnóstico', 'Teste de funcionamento'], tipos: ELET_TIPOS },
    { nome: 'Revisão geral (Eletrodomésticos)', atend: ['Revisão', 'Manutenção preventiva', 'Garantia'], tipos: ELET_TIPOS },
    { nome: 'Revisão de Split', atend: ['Revisão'], tipos: ['Ar-condicionado'] },
    { nome: 'Revisão do sistema de refrigeração', atend: ['Revisão'], tipos: ['Ar-condicionado', 'Geladeira', 'Freezer', 'Bebedouro'] },
    { nome: 'Revisão dos filtros', atend: ['Revisão'], tipos: ['Ar-condicionado', 'Aspirador de pó', 'Purificador de água', 'Bebedouro', 'Air fryer'] },
    { nome: 'Revisão das conexões elétricas', atend: ['Revisão'], tipos: ELET_TIPOS },
    { nome: 'Revisão de motor e correias', atend: ['Revisão'], tipos: [...LAV, 'Ventilador', 'Aspirador de pó'] },
  ],
  acessorios: [
    { nome: 'Controle remoto', tipos: [...TV, 'Ar-condicionado', 'Ventilador'] }, { nome: 'Cabo de alimentação', tipos: ELET_TIPOS },
    { nome: 'Base de apoio', tipos: TV }, { nome: 'Mangueira de entrada', tipos: ['Lavadora de roupas', 'Lava e seca', 'Máquina de lavar louças'] },
    { nome: 'Mangueira de saída', tipos: ['Lavadora de roupas', 'Lava e seca', 'Máquina de lavar louças'] },
    { nome: 'Bandeja', tipos: ['Geladeira', 'Freezer', 'Micro-ondas', 'Forno elétrico', 'Air fryer', 'Bebedouro'] },
    { nome: 'Filtro', tipos: ['Aspirador de pó', 'Purificador de água', 'Bebedouro', 'Air fryer', 'Ar-condicionado'] },
    { nome: 'Cesto', tipos: ['Lavadora de roupas', 'Lava e seca', 'Secadora', 'Máquina de lavar louças', 'Air fryer'] },
    { nome: 'Suporte', tipos: [...TV, 'Ar-condicionado', 'Micro-ondas'] }, { nome: 'Adaptador', tipos: [...TV, 'Aspirador de pó', 'Ar-condicionado'] },
  ],
  checklists: {
    ...por(TV, ch(['Estado da tela', 'Estado da carcaça', 'Sinais de impacto', 'Estado dos conectores', 'Presença da base', 'Presença do controle remoto', 'Liga ou não liga', 'Apresenta imagem', 'Apresenta áudio'],
      ['Alimentação e fonte verificadas', 'Retroiluminação (barras de LED) verificada', 'Placa principal verificada', 'Causa provável identificada', ...D_FIM], ['Reparo executado', 'Peças substituídas registradas', 'Limpeza realizada'], ['Liga normalmente', 'Imagem sem falhas', 'Áudio', 'Entradas HDMI/antena', 'Resultado final do teste'], ['Acessórios devolvidos (base e controle) conferidos', 'Cliente orientado sobre o serviço', 'Documento de entrega assinado'])),
    ...por(LAV, ch(['Estado da estrutura externa', 'Estado do painel', 'Estado da tampa', 'Estado do cesto', 'Estado das mangueiras', 'Presença de vazamentos', 'Funcionamento do motor', 'Funcionamento da centrifugação', 'Funcionamento da drenagem'],
      ['Alimentação e painel verificados', 'Entrada de água e drenagem verificadas', 'Motor, correia e rolamentos verificados', 'Causa provável identificada', ...D_FIM], ['Reparo executado', 'Peças substituídas registradas', 'Mangueiras e vedações conferidas'], ['Ciclo completo realizado', 'Sem vazamentos', 'Centrifugação sem ruído/vibração anormal', 'Resultado final do teste'], E_FIM)),
    ...por(['Geladeira', 'Freezer', 'Bebedouro', 'Purificador de água', 'Ar-condicionado'], ch(['Estado da carcaça', 'Estado do painel e comandos', 'Estado das vedações/portas', 'Cabo de energia', 'Sinais de vazamento', 'Funcionamento do compressor', 'Formação de gelo/refrigeração', 'Ruído e vibração'],
      ['Alimentação e termostato/placa verificados', 'Compressor e ventilador verificados', 'Gás e vazamentos verificados', 'Causa provável identificada', ...D_FIM], ['Reparo executado', 'Peças substituídas registradas', 'Limpeza realizada'], ['Refrigeração dentro do esperado', 'Sem vazamentos', 'Ruído e vibração normais', 'Resultado final do teste'], E_FIM)),
    ...por(COZ, ch(['Estado da carcaça', 'Estado do painel e comandos', 'Estado da porta/tampa', 'Cabo de energia', 'Sinais de aquecimento/queima', 'Presença de bandeja/cesto', 'Equipamento liga'],
      ['Alimentação verificada', 'Resistência/magnétron/placa verificados', 'Sensores e termostato verificados', 'Causa provável identificada', ...D_FIM], ['Reparo executado', 'Peças substituídas registradas', 'Limpeza realizada'], ['Aquece/funciona normalmente', 'Painel e comandos', 'Resultado final do teste'], E_FIM)),
    ...por(PEQ, ch(['Estado da carcaça', 'Cabo de energia', 'Estado dos comandos', 'Presença de filtro/jarra/acessórios', 'Sinais de impacto', 'Equipamento liga'],
      ['Alimentação e chave verificadas', 'Motor e escovas verificados', 'Causa provável identificada', ...D_FIM], ['Reparo executado', 'Peças substituídas registradas', 'Limpeza realizada'], ['Liga e mantém rotação', 'Ruído e faíscas', 'Resultado final do teste'], E_FIM)),
  },
};

export const CATALOGO_V2: CategoriaV2[] = [agricola, celulares, eletro];
export const montarSementeV2 = () => ({ categorias: CATALOGO_V2 });

// Complemento (v3): tipo de atendimento "Revisão" e serviços de revisão específicos por equipamento, para empresas que já receberam a v2.
export const montarSementeV3 = () => ({
  categorias: CATALOGO_V2.map((c) => ({ nome: c.nome, tipos: [] as string[], marcas: [], atendimentos: [{ nome: 'Revisão' }], servicos: c.servicos.filter((x) => x.atend.includes('Revisão')), acessorios: [], checklists: {} })),
});
