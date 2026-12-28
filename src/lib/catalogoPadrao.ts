// Catálogo inicial de cadastros (categorias > tipos > acessórios > checklists > marcas > modelos).
// É só ponto de partida: vira cópia independente de cada empresa (RPC cadastros_semear, uma única vez) e nunca é restaurado.
export type Etapa = 'entrada' | 'diagnostico' | 'reparo' | 'qualidade' | 'entrega';
export const ETAPAS: { id: Etapa; rotulo: string }[] = [
  { id: 'entrada', rotulo: 'Recebimento / entrada' }, { id: 'diagnostico', rotulo: 'Diagnóstico' }, { id: 'reparo', rotulo: 'Reparo' },
  { id: 'qualidade', rotulo: 'Testes e qualidade' }, { id: 'entrega', rotulo: 'Entrega / saída' },
];
type Acc = { nome: string };
type Cat = { vinculos?: Record<string, string[]>; nome: string; tipos: string[]; acessorios: Acc[]; base: Partial<Record<Etapa, string[]>>; checklists?: Record<string, Partial<Record<Etapa, string[]>>>; marcas?: { nome: string; modelos?: string[] }[] };

// O item 'Registro fotográfico' foi removido dos checklists: as fotos têm campos próprios (antes/durante/depois).
const DIAG = ['Defeito relatado reproduzido', 'Causa provável identificada', 'Peças necessárias levantadas', 'Necessita de orçamento'];
const REP = ['Reparo executado', 'Peças substituídas registradas', 'Limpeza realizada', 'Teste após o reparo'];
const ENT = ['Equipamento testado e funcionando', 'Acessórios devolvidos conferidos', 'Cliente orientado sobre o serviço', 'Documento de entrega assinado'];
const comum = (entrada: string[], qualidade: string[]) => ({ entrada: [...entrada], diagnostico: DIAG, reparo: REP, qualidade, entrega: ENT });
const marcasOutras = [{ nome: 'Outras' }];

export const CATALOGO: Cat[] = [
  { nome: 'Agrícola',
    tipos: ['Receptor GPS', 'Antena GPS', 'Chicote elétrico', 'Monitor de plantio', 'Monitor de pulverização', 'Monitor de colheita', 'Módulo eletrônico', 'Controlador eletrônico', 'Sensor de sementes', 'Sensor de velocidade', 'Sensor de pressão', 'Sensor de nível', 'Placa eletrônica', 'Joystick', 'Piloto automático', 'Motor elétrico', 'Válvula solenoide', 'Atuador elétrico', 'Central eletrônica'],
    acessorios: ['Cabo de alimentação', 'Chicote de comunicação', 'Cabo de comunicação', 'Antena', 'Suporte de fixação', 'Suporte de cabine', 'Conectores', 'Adaptadores', 'Terminais', 'Cabo de extensão', 'Fonte de alimentação', 'Maleta de transporte', 'Parafusos de fixação', 'Cartão de memória', 'Chicote elétrico'].map((nome) => ({ nome })),
    // Cada equipamento tem a sua lista (demais tipos recebem todos os acessórios da categoria como ponto de partida editável).
    vinculos: { 'Receptor GPS': ['Cabo de alimentação', 'Chicote de comunicação', 'Suporte de fixação', 'Antena', 'Maleta de transporte'], 'Monitor de plantio': ['Cabo de alimentação', 'Chicote de comunicação', 'Suporte de cabine', 'Cartão de memória'], 'Chicote elétrico': ['Conectores', 'Adaptadores', 'Terminais', 'Cabo de extensão'] },
    base: comum(['Estado físico da carcaça', 'Integridade dos conectores', 'Presença de oxidação', 'Sinais de umidade', 'Sinais de curto-circuito', 'Lacres violados', 'Identificação do número de série', 'Equipamento liga normalmente', 'Sinais de reparos anteriores'], ['Alimentação elétrica', 'Comunicação eletrônica', 'Estabilidade de funcionamento', 'Resultado final do teste']),
    checklists: {
      'Receptor GPS': comum(['Estado físico da carcaça', 'Integridade dos conectores', 'Presença de oxidação', 'Sinais de umidade', 'Lacres violados', 'Identificação do número de série', 'Estado do suporte de fixação', 'Sinais de impacto', 'Sinais de reparos anteriores'], ['Alimentação elétrica', 'Comunicação CAN', 'Comunicação com o monitor', 'Recepção de sinal GPS', 'Reconhecimento de satélites', 'Precisão do posicionamento', 'Estabilidade de funcionamento', 'Atualização de firmware', 'Resultado final do teste']),
      'Chicote elétrico': comum(['Estado dos conectores', 'Integridade dos terminais', 'Estado do revestimento', 'Presença de fios rompidos', 'Sinais de esmagamento', 'Sinais de aquecimento', 'Presença de oxidação', 'Emendas anteriores', 'Identificação do chicote'], ['Continuidade elétrica', 'Curto-circuito entre condutores', 'Isolamento elétrico', 'Integridade dos terminais', 'Pinagem', 'Comunicação CAN, quando aplicável', 'Teste de funcionamento', 'Resultado final']),
    },
    marcas: [{ nome: 'John Deere', modelos: ['StarFire 6000', 'StarFire 7000'] }, { nome: 'Trimble' }, { nome: 'Raven' }, { nome: 'Topcon' }, { nome: 'Outras' }] },
  { nome: 'Celulares', tipos: ['Smartphone', 'Celular convencional', 'Celular dobrável'],
    acessorios: ['Capinha', 'Película', 'Chip SIM', 'Cartão de memória', 'Carregador', 'Cabo USB', 'Caixa original', 'Fone de ouvido', 'Adaptador de tomada'].map((nome) => ({ nome })),
    base: comum(['Estado da tela', 'Estado da carcaça', 'Estado da tampa traseira', 'Funcionamento do touch', 'Funcionamento dos botões', 'Estado do conector de carregamento', 'Funcionamento das câmeras', 'Sinais de umidade', 'Equipamento liga', 'Identificação do IMEI'], ['Tela e touch', 'Câmeras', 'Áudio (alto-falante e microfone)', 'Carga da bateria', 'Rede e Wi-Fi', 'Resultado final do teste']),
    marcas: [{ nome: 'Apple', modelos: ['iPhone 13', 'iPhone 13 Pro', 'iPhone 13 Pro Max', 'iPhone 14', 'iPhone 14 Plus', 'iPhone 14 Pro', 'iPhone 14 Pro Max', 'iPhone 15', 'iPhone 15 Plus', 'iPhone 15 Pro', 'iPhone 15 Pro Max', 'iPhone 16', 'iPhone 16 Plus', 'iPhone 16 Pro', 'iPhone 16 Pro Max'] },
      { nome: 'Samsung', modelos: ['Galaxy A15', 'Galaxy A35', 'Galaxy A55', 'Galaxy S23', 'Galaxy S24', 'Galaxy S24 Ultra', 'Galaxy Z Flip5', 'Galaxy Z Fold5'] }, { nome: 'Motorola', modelos: ['Moto G', 'Moto E', 'Motorola Edge'] }, { nome: 'Xiaomi' }, { nome: 'Realme' }, { nome: 'Asus' }, { nome: 'Outras' }] },
  { nome: 'Tablets', tipos: ['Tablet', 'iPad', 'Tablet infantil'],
    acessorios: ['Capa', 'Película', 'Carregador', 'Cabo USB', 'Caneta', 'Teclado', 'Caixa original'].map((nome) => ({ nome })),
    base: comum(['Estado da tela', 'Estado da carcaça', 'Funcionamento do touch', 'Funcionamento dos botões', 'Estado do conector de carregamento', 'Sinais de umidade', 'Equipamento liga'], ['Tela e touch', 'Câmeras', 'Áudio', 'Carga da bateria', 'Wi-Fi', 'Resultado final do teste']),
    marcas: [{ nome: 'Apple' }, { nome: 'Samsung' }, { nome: 'Lenovo' }, { nome: 'Multilaser' }, ...marcasOutras] },
  { nome: 'Notebooks', tipos: ['Notebook convencional', 'Notebook gamer', 'Ultrabook', 'MacBook', 'Chromebook'],
    acessorios: ['Carregador', 'Fonte de alimentação', 'Cabo de energia', 'Mouse', 'Bolsa de transporte', 'Adaptador USB', 'Bateria removível'].map((nome) => ({ nome })),
    base: comum(['Estado da tela', 'Estado da carcaça', 'Estado das dobradiças', 'Funcionamento do teclado', 'Funcionamento do touchpad', 'Estado da bateria', 'Estado dos conectores', 'Equipamento liga', 'Sinais de umidade'], ['Tela', 'Teclado e touchpad', 'Portas USB e vídeo', 'Bateria e carga', 'Temperatura sob carga', 'Resultado final do teste']),
    marcas: [{ nome: 'Dell' }, { nome: 'Lenovo' }, { nome: 'Acer' }, { nome: 'HP' }, { nome: 'Asus' }, { nome: 'Apple' }, { nome: 'Samsung' }, ...marcasOutras] },
  { nome: 'Computadores', tipos: ['Computador desktop', 'Computador gamer', 'All-in-one', 'Placa-mãe', 'Placa de vídeo', 'Fonte de alimentação', 'Processador', 'SSD', 'HD'],
    acessorios: ['Teclado', 'Mouse', 'Cabo de alimentação', 'Cabo HDMI', 'Monitor', 'Adaptador Wi-Fi', 'Fonte de alimentação', 'Cabos de conexão'].map((nome) => ({ nome })),
    base: comum(['Estado do gabinete', 'Estado dos conectores', 'Portas frontais', 'Cabos internos', 'Equipamento liga', 'Sinais de umidade', 'Sinais de oxidação'], ['Liga e inicia o sistema', 'Vídeo', 'Memória e armazenamento', 'Temperatura sob carga', 'Resultado final do teste']),
    marcas: [{ nome: 'Dell' }, { nome: 'Lenovo' }, { nome: 'HP' }, { nome: 'Asus' }, { nome: 'Gigabyte' }, ...marcasOutras] },
  { nome: 'Televisores', tipos: ['TV LED', 'TV LCD', 'TV OLED', 'TV QLED', 'Smart TV', 'Placa principal', 'Placa de alimentação', 'Barra de LED'],
    acessorios: ['Controle remoto', 'Cabo de alimentação', 'Cabo HDMI', 'Base de apoio', 'Pés de sustentação', 'Suporte de parede', 'Parafusos', 'Adaptadores'].map((nome) => ({ nome })),
    base: comum(['Estado da tela', 'Estado da carcaça', 'Sinais de impacto', 'Estado dos conectores', 'Estado da base de apoio', 'Equipamento liga', 'Apresenta imagem', 'Apresenta áudio', 'Funcionamento do controle remoto, quando recebido'], ['Imagem', 'Áudio', 'Entradas HDMI e antena', 'Wi-Fi e aplicativos', 'Tempo ligado sem falhas', 'Resultado final do teste']),
    marcas: [{ nome: 'Samsung' }, { nome: 'LG' }, { nome: 'Sony' }, { nome: 'TCL' }, { nome: 'Philco' }, ...marcasOutras] },
  { nome: 'Eletrodomésticos', tipos: ['Geladeira', 'Freezer', 'Máquina de lavar', 'Lava e seca', 'Micro-ondas', 'Forno elétrico', 'Air fryer', 'Aspirador de pó', 'Liquidificador', 'Ar-condicionado'],
    acessorios: ['Cabo de energia', 'Controle remoto', 'Prateleiras', 'Jarra', 'Tampa', 'Manual', 'Mangueiras'].map((nome) => ({ nome })),
    base: comum(['Estado da carcaça', 'Cabo de energia', 'Painel e comandos', 'Sinais de impacto', 'Sinais de umidade', 'Equipamento liga'], ['Liga e funciona', 'Painel e comandos', 'Vazamentos', 'Ruído e vibração', 'Resultado final do teste']),
    marcas: [{ nome: 'Brastemp' }, { nome: 'Electrolux' }, { nome: 'Consul' }, { nome: 'Samsung' }, { nome: 'LG' }, ...marcasOutras] },
  { nome: 'Ferramentas elétricas', tipos: ['Furadeira', 'Parafusadeira', 'Esmerilhadeira', 'Serra circular', 'Serra tico-tico', 'Lixadeira', 'Martelete', 'Soprador térmico'],
    acessorios: ['Bateria', 'Carregador', 'Maleta', 'Mandril', 'Disco', 'Broca', 'Cabo de energia'].map((nome) => ({ nome })),
    base: comum(['Estado da carcaça', 'Cabo de energia', 'Gatilho e comandos', 'Escovas e motor (visual)', 'Sinais de impacto', 'Equipamento liga'], ['Liga e mantém rotação', 'Gatilho e velocidade', 'Ruído e faíscas', 'Aquecimento', 'Resultado final do teste']),
    marcas: [{ nome: 'Bosch' }, { nome: 'Makita' }, { nome: 'DeWalt' }, { nome: 'Black+Decker' }, ...marcasOutras] },
  { nome: 'Equipamentos industriais', tipos: ['Inversor de frequência', 'CLP', 'IHM', 'Fonte chaveada industrial', 'Servo motor', 'Soft-starter', 'Sensor industrial', 'Painel de comando'],
    acessorios: ['Cabo de alimentação', 'Cabo de comunicação', 'Conectores', 'Manual', 'Cartão de memória', 'Suporte de fixação'].map((nome) => ({ nome })),
    base: comum(['Estado da carcaça', 'Integridade dos conectores', 'Placa de identificação legível', 'Sinais de aquecimento', 'Sinais de umidade', 'Equipamento liga'], ['Alimentação', 'Comunicação', 'Entradas e saídas', 'Funcionamento sob carga', 'Resultado final do teste']),
    marcas: [{ nome: 'Siemens' }, { nome: 'WEG' }, { nome: 'Schneider' }, { nome: 'Delta' }, ...marcasOutras] },
  { nome: 'Eletrônicos em geral', tipos: ['Caixa de som', 'Fone de ouvido', 'Console de videogame', 'Câmera', 'Projetor', 'Receptor de TV', 'Drone', 'Smartwatch'],
    acessorios: ['Carregador', 'Cabo USB', 'Fonte de alimentação', 'Controle', 'Bateria', 'Caixa original', 'Cabo de energia'].map((nome) => ({ nome })),
    base: comum(['Estado da carcaça', 'Estado dos conectores', 'Sinais de umidade', 'Equipamento liga'], ['Liga e funciona', 'Áudio ou imagem', 'Carga da bateria', 'Resultado final do teste']),
    marcas: marcasOutras },
  { nome: 'Outros', tipos: ['Outro equipamento'], acessorios: ['Cabo de energia', 'Carregador', 'Manual'].map((nome) => ({ nome })),
    base: comum(['Aparência geral', 'Cabo de energia', 'Equipamento liga'], ['Liga e funciona', 'Resultado final do teste']), marcas: marcasOutras },
];

// Payload enviado à RPC.
export function montarSemente() {
  return { categorias: CATALOGO.map((c) => ({ nome: c.nome, tipos: c.tipos, acessorios: c.acessorios.map((a) => ({ nome: a.nome })), vinculos: c.vinculos ?? {}, base: c.base, checklists: c.checklists ?? {}, marcas: (c.marcas ?? []).map((m) => ({ nome: m.nome, modelos: m.modelos ?? [] })) })) };
}
