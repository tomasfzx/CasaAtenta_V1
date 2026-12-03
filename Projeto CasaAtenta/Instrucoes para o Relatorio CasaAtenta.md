# Pedido: escrever o relatório final do projeto CasaAtenta

Preciso que escrevas, neste documento do Word, o **relatório final do nosso projeto CasaAtenta**. Somos um grupo de alunos do CTeSP PWDAM e este é o projeto final da unidade curricular de IoT. O relatório vai ser lido e avaliado por professores (júri).

Abaixo tens: (1) as regras de escrita, (2) a estrutura que o relatório deve ter, (3) toda a informação do projeto e (4) as fontes. Usa **só** esta informação. Se faltar alguma coisa, não inventes: escreve **[PREENCHER: ...]** a dizer o que falta.

---

## 1. Regras de escrita

- **Português de Portugal** (acordo ortográfico atual). Nada de português do Brasil ("tela", "usuário", "arquivo", "celular"): usar "ecrã", "utilizador", "ficheiro", "telemóvel".
- Escrever na **primeira pessoa do plural** ("desenvolvemos", "escolhemos"), como alunos a explicar o seu trabalho.
- **Linguagem simples e direta**, frases curtas. Explicar os termos técnicos da primeira vez que aparecem (ex.: "edge computing, ou seja, as decisões são tomadas em casa, no gateway").
- **Escrever em parágrafos.** Usar listas só quando ajudam mesmo (ex.: lista do kit). Usar tabelas para dados (regras, preços, tabelas da base de dados).
- Evitar o estilo "texto gerado por IA": nada de "Em suma", "Em conclusão, é crucial", "desempenha um papel fundamental", "num mundo cada vez mais", "revolucionário", "robusto", "inovador" repetido, nem travessões (—) a toda a hora. Não exagerar os resultados.
- Ser **honesto**: os sensores foram simulados e o sistema não foi testado com pessoas reais. Não é um dispositivo médico.
- **Formatação Word:**
  - títulos com os estilos "Título 1" e "Título 2", numerados (1., 1.1, ...), para o índice poder ser gerado automaticamente;
  - inserir um **índice automático** depois da capa e do resumo;
  - legendas nas tabelas ("Tabela 1 – ...") e nas figuras ("Figura 1 – ...");
  - onde for preciso uma imagem, deixar um marcador assim: **[FIGURA: captura de ecrã de ...]**, porque somos nós que vamos inserir as imagens;
  - citações no texto no formato (Autor, ano) e bibliografia no fim em formato APA.
- Tamanho: cerca de **20 a 30 páginas** sem contar anexos.

---

## 2. Estrutura do relatório

1. **Capa** – nome da escola [PREENCHER], curso CTeSP PWDAM [PREENCHER: nome completo do curso], unidade curricular [PREENCHER], título "CasaAtenta: Sistema IoT discreto de apoio a idosos que vivem sozinhos", nomes e números dos alunos [PREENCHER], professor(a) [PREENCHER], local e data [PREENCHER].
2. **Resumo** (meia página) e **palavras-chave** (IoT, envelhecimento, Zigbee, MQTT, edge computing, privacidade).
3. **Índice** (automático), índice de figuras e índice de tabelas.
4. **Introdução** – contexto, o problema com os números (secção 3.1 abaixo), objetivos do projeto e organização do relatório.
5. **Estado da arte** – soluções que já existem (teleassistência com botão ou pulseira, câmaras, detetores de queda) e as suas limitações; porque é que a nossa abordagem é diferente. Pode ser escrito com conhecimento geral, mas sem inventar marcas, números ou estudos.
6. **A solução CasaAtenta** – como funciona em 3 passos, a luz noturna, o percurso de um cliente novo (adesão e instalação pelo técnico).
7. **Hardware: o kit** – componentes, modelos reais escolhidos, preços e custo total (secção 3.4).
8. **Arquitetura e tecnologias** – as 6 camadas, o edge computing, a privacidade por desenho, as tecnologias usadas e porquê, os tópicos MQTT (secções 3.5 e 3.6).
9. **Regras de alerta e aprendizagem da rotina** – tabela das regras, z-score, círculo de cuidado e escalamento (secção 3.7).
10. **Protótipo desenvolvido** – o que construímos, porque é simulado, o site, a área de cliente, o simulador, o servidor PHP + MySQL e o modelo de dados (secções 3.8 a 3.10), com marcadores para as capturas de ecrã.
11. **Testes** – o que testámos e o resultado (secção 3.11).
12. **Privacidade, segurança e RGPD** (secção 3.12).
13. **Modelo de negócio** – planos, preços e a relação com o custo do kit (secção 3.13).
14. **Limitações e trabalho futuro** (secção 3.14).
15. **Conclusão** – o que conseguimos, o que aprendemos, o que faríamos a seguir.
16. **Bibliografia** (secção 4).
17. **Anexos** – manual de instalação do protótipo (XAMPP) e contas de teste (secção 3.10).

---

## 3. Informação do projeto

### 3.1 O problema

- Em 2021 havia **1 027 871 pessoas a viver sozinhas** em Portugal, mais 18% do que dez anos antes (INE, Censos 2021).
- Entre quem tem 80 anos ou mais, **37,8% vive sozinho**, sobretudo no interior (INE, Censos 2021).
- Em 2021, a GNR sinalizou **44 484 idosos** a viver sozinhos, isolados ou em situação vulnerável (GNR, operação Censos Sénior 2021).
- Uma queda durante a noite pode ficar horas sem que ninguém saiba.
- As soluções atuais têm limitações:
  - as pulseiras e os botões de alarme dependem de a pessoa se lembrar de os usar e de carregar no botão;
  - as câmaras invadem a privacidade e muitos idosos não as aceitam.

**Objetivos do projeto:**
1. ajudar a família a saber se está tudo bem, sem invadir a privacidade (sem câmaras nem microfones);
2. prevenir quedas à noite, e não só detetá-las;
3. detetar situações de risco e avisar as pessoas certas a tempo;
4. não depender de a pessoa idosa fazer nada (sem botões, sem pulseiras).

### 3.2 A solução

O CasaAtenta é um sistema IoT discreto: sensores pequenos colados à parede aprendem a rotina da pessoa e avisam a família quando algo foge ao normal.

1. **Instalação:** um técnico nosso vai a casa e instala o kit em cerca de meia hora, sem obras. A família não configura nada.
2. **Aprendizagem (14 dias):** o sistema observa e aprende a rotina (a que horas a pessoa se levanta, quantas vezes vai à casa de banho de noite, quando sai). Nesta fase só envia os alertas críticos.
3. **Acompanhamento:** depois, avisa quando algo não bate certo (ex.: 45 minutos na casa de banho, porta da rua aberta às 4 da manhã, uma manhã inteira sem se levantar). A família recebe notificações no telemóvel e um relatório semanal.

**Luz noturna (o ponto forte):** quando a pessoa se levanta de noite e está escuro, o sistema acende uma luz quente e fraca (18%) no quarto e no corredor, para ela não tropeçar, e apaga-a quando volta para a cama. Como muitas quedas em casa acontecem à noite a caminho da casa de banho, isto ajuda a **prevenir** quedas. Funciona mesmo sem Internet, porque a decisão é tomada em casa.

**Adesão de um cliente novo:** a pessoa cria conta no site, adiciona o familiar em 3 passos (dados da pessoa, código do kit que vem na etiqueta do gateway, consentimento RGPD) e combinamos a visita do técnico. Uma conta pode acompanhar várias pessoas (útil para instituições).

### 3.3 Público-alvo

- Filhos e netos de pessoas idosas que vivem sozinhas.
- IPSS, lares com apoio domiciliário e autarquias.

### 3.4 O kit (hardware real pesquisado)

Usámos equipamento que já existe no mercado, em vez de criar hardware novo: é mais barato e mais fácil de substituir. Todos os modelos são compatíveis com o Zigbee2MQTT, por isso o gateway não depende de nenhuma marca.

| Qtd. | Componente | Modelo | Preço aprox. |
|---|---|---|---|
| 4 | Sensor de movimento e luz (quarto, corredor, casa de banho, sala) | Aqara Motion Sensor P1 (RTCGQ14LM) | 23–25 € cada |
| 1 | Sensor de porta (porta da rua) | Aqara Door and Window Sensor T1 (MCCGQ12LM) | ~17 € |
| 1 | Sensor de presença na cama (tira de pressão) | Tuya Zigbee bed presence sensor (TS0601) | ~20 € |
| 2 | Luzes de presença | IKEA TRÅDFRI LED E27 white spectrum (Zigbee) | 8–16 € cada |
| 1 | Antena Zigbee (coordenador da rede) | Sonoff Zigbee 3.0 USB Dongle Plus (ZBDongle-E) | ~21 € |
| 1 | Gateway | Raspberry Pi 4 Model B, 2 GB | a partir de ~58 € |
| 1 | Acessórios do gateway | microSD 32 GB, fonte oficial, caixa | ~25 € (estimativa) |
| +1 | Tomada inteligente na chaleira (opcional) | Nous A1Z (mede o consumo) | ~24,50 € |

- **Custo do kit:** cerca de **255–270 €** (kit base) ou **280–295 €** com a tomada. Preços pesquisados em lojas europeias em dezembro de 2026; são aproximados.
- Os sensores funcionam a pilhas (duram 1 a 2 anos) e a plataforma avisa quando a pilha está fraca.
- As lâmpadas e a tomada, por estarem ligadas à corrente, funcionam também como repetidores Zigbee e reforçam a rede.
- **Ponto frágil:** em colchões grossos ou de espuma viscoelástica, a tira de pressão pode não detetar a pessoa se ficar debaixo do colchão. A solução é pô-la por cima do colchão, debaixo do lençol, e testá-la durante a instalação.

### 3.5 Arquitetura (6 camadas)

1. **Perceção:** os sensores (no protótipo, uma pessoa e sensores simulados).
2. **Rede local:** rede Zigbee entre os sensores e o gateway; o Zigbee2MQTT traduz as mensagens para MQTT; broker Mosquitto dentro de casa.
3. **Edge (gateway em casa, Raspberry Pi):** luz noturna, regras de alerta, aprendizagem da rotina e uma fila local para quando não há Internet.
4. **Ligação:** só saem de casa alertas, eventos importantes e resumos, por MQTT sobre TLS (porta 8883, cifrado).
5. **Servidor:** PHP + MySQL; guarda contas, casas, círculo de cuidado, alertas e registo de acessos; envia as notificações e faz o escalamento.
6. **Aplicação:** site, login e área de cliente da família (português e inglês).

[FIGURA: diagrama da arquitetura em 6 camadas]

**Ideias-chave:**
- **Edge computing:** as decisões urgentes (luz e regras de segurança) são tomadas em casa. Se a Internet falhar, a luz acende na mesma e os dados ficam numa fila, enviados quando a ligação volta (com as horas originais).
- **Privacidade por desenho:** os dados em bruto (cada movimento, divisão a divisão) ficam no gateway. Para o servidor só seguem alertas, eventos importantes e resumos por hora e por dia.
- **Comandos para casa:** mudar o modo da casa ou as regras gera uma mensagem MQTT retida e com número de versão; se a casa estiver offline, a alteração é aplicada quando voltar a ligar.

### 3.6 Tecnologias e mensagens MQTT

| Tecnologia | Para que serve | Porque a escolhemos |
|---|---|---|
| Zigbee | Rede sem fios entre sensores e gateway | Baixo consumo (pilhas duram anos), rede cifrada |
| Raspberry Pi 4 | Gateway em casa | Barato e decide mesmo sem Internet |
| Zigbee2MQTT | Traduz Zigbee para MQTT | Aberto, funciona com sensores de várias marcas |
| MQTT + Mosquitto | Protocolo e servidor de mensagens | Leve e fiável, muito usado em IoT; TLS na ligação ao servidor |
| PHP + MySQL | Servidor e base de dados | Simples, gratuito, aprendido no curso |
| HTML, CSS, JavaScript | Site e área de cliente | Sem frameworks nem bibliotecas externas |
| XAMPP | Apache + MySQL + phpMyAdmin no computador | Para correr o protótipo |

**Tópicos MQTT na casa** (iguais aos do Zigbee2MQTT real): `zigbee2mqtt/<dispositivo>` com campos como `occupancy` (movimento), `illuminance` (luz), `contact` (porta), `battery`, `power`; comandos para as luzes em `zigbee2mqtt/<luz>/set` com `state`, `brightness` e `color_temp`.

**Tópicos MQTT gateway ↔ servidor:**

| Tópico | Sentido | Conteúdo |
|---|---|---|
| `casaatenta/<casa>/alertas` | → servidor | tipo, gravidade (info/aviso/crítico), parâmetros |
| `casaatenta/<casa>/alertas/fim` | → servidor | a situação normalizou |
| `casaatenta/<casa>/eventos` | → servidor | eventos importantes: levantou-se de noite, luz acendeu, saiu, regressou, chaleira |
| `casaatenta/<casa>/resumo_hora` | → servidor | minutos com movimento nessa hora e o valor normal |
| `casaatenta/<casa>/resumo_dia` | → servidor | idas noturnas, horas na cama, hora de levantar, saídas, chaleira |
| `casaatenta/<casa>/rotina` | → servidor | rotina aprendida por hora (dias úteis e fim de semana) |
| `casaatenta/<casa>/estado` | → servidor | sinal de vida de 5 em 5 minutos (modo, aprendizagem, fila) |
| `casaatenta/<casa>/dispositivos` | → servidor | pilhas, último contacto, sinal |
| `casaatenta/<casa>/modo/set` | → casa | normal / visita / ausente / pausa |
| `casaatenta/<casa>/config/set` | → casa | valores das regras (com número de versão) |

### 3.7 Regras de alerta, aprendizagem e escalamento

| Situação | Quando dispara | Gravidade |
|---|---|---|
| Luz noturna | Entre as 22:00 e as 07:00, cama vazia, luz < 10 lux e movimento no quarto/corredor/casa de banho → luz a 18%, tom quente; apaga 2 min sem movimento ou quando volta à cama | ação automática |
| Possível queda na casa de banho | Última divisão com movimento é a casa de banho há mais de 45 min **e** cama vazia (duas fontes) | crítico |
| Saiu de madrugada e não voltou | Saiu de noite e está fora há mais de 30 min | crítico |
| Não se levantou | Ainda na cama 90 min depois da hora habitual aprendida (antes de aprender: 10:30) | crítico |
| Inatividade | Sem movimento em casa há mais de 3 h durante o dia | crítico |
| Porta aberta de madrugada | A porta abre entre as 23:30 e as 06:30 | aviso |
| Cama vazia de noite | Levantou-se e não voltou à cama em 40 min | aviso |
| Rotina anormal | Atividade muito diferente do normal (z-score) | aviso / info |
| Pilha fraca / sensor desligado | Bateria ≤ 15% ou sem comunicar há 2 h | aviso |
| Gateway sem ligação | O servidor não recebe sinal de vida há 15 min | aviso |

- **Presença em casa:** a porta abre e durante 10 min não há movimento → "saiu"; o primeiro movimento a seguir → "regressou". Enquanto está fora, as regras de queda e inatividade ficam suspensas.
- **Aprendizagem da rotina (z-score):** para cada hora do dia, o gateway calcula a média e o desvio-padrão da atividade (minutos com movimento), separadamente para dias úteis e fim de semana, numa janela das últimas ~20 amostras (adapta-se a mudanças lentas). z = (atividade de hoje − média) / desvio-padrão. De dia, z ≤ −3 indica muito menos atividade do que o normal; de noite, z ≥ +3 indica muito mais. Nos primeiros 14 dias só os alertas críticos são notificados.
- **Círculo de cuidado e escalamento:** cada casa tem contactos em 3 níveis (ex.: 1 = filha, 2 = vizinho, 3 = IPSS). Um alerta crítico vai para o nível 1; se ninguém carregar em "Vi" em 10 minutos, passa para o nível 2 e depois para o nível 3.
- **Notificações por gravidade:** os avisos seguem por push e e-mail; os críticos por todos os canais, incluindo SMS (poupa custos de SMS).
- **Modos da casa:** normal; visita (suprime os alertas que as visitas costumam causar); ausente (férias, hospital); pausa de privacidade de 4 h, que termina sozinha (a luz noturna continua a funcionar).

### 3.8 Protótipo: o que construímos

Não tínhamos os sensores físicos, por isso construímos a **plataforma completa com sensores simulados**. Uma pessoa virtual (a D. Maria, 82 anos, Viseu) vive numa casa simulada e gera **as mesmas mensagens MQTT, com os mesmos campos**, que os sensores reais enviariam através do Zigbee2MQTT. Para ligar sensores reais, bastaria trocar o módulo que simula a casa pelo Zigbee2MQTT verdadeiro.

- A simulação usa uma semente fixa, por isso a demonstração é sempre igual. Quando a plataforma abre, simula 14 dias de rotina em poucos segundos (o período de aprendizagem) e depois continua em tempo acelerado (velocidade ajustável).
- A pessoa simulada e o gateway correm no browser (JavaScript), porque são o "hardware simulado". O que tem de ficar guardado vai para o MySQL através do PHP.

**Site para clientes:** explica o problema, como funciona, a luz noturna, o kit, os preços e tem formulário de contacto; vídeo de demonstração animado com narração, música e controlo de volume; disponível em português e inglês. [FIGURA: página inicial do site] [FIGURA: secção de preços]

**Login e contas:** entrar e criar conta; contas de teste com perfis diferentes. [FIGURA: página de login]

**Área de cliente:**
- **Início:** estado geral ("Está tudo bem com a D. Maria"), hora a que se levantou, idas noturnas à casa de banho, uso da chaleira, saídas, gráfico de atividade "hoje vs. normal" e os últimos acontecimentos. [FIGURA: separador Início]
- **Alertas:** lista com gravidade e estado, botões "Vi" e "Resolvido", e histórico das notificações enviadas. [FIGURA: separador Alertas com o alerta de queda]
- **Relatório semanal:** compara a última semana com a anterior (idas noturnas, vezes que a luz ajudou, horas de sono, hora de levantar, saídas, chaleira, minutos ativos), assinala o que mudou, mostra um gráfico de 14 dias e pode ser **descarregado em PDF** (o PDF é gerado no próprio browser). [FIGURA: relatório semanal] [FIGURA: PDF descarregado]
- **Definições:** círculo de cuidado (convidar, alterar permissões, remover), dispositivos e pilhas, ajuste das regras, privacidade (exportar dados, apagar histórico, registo de acessos). [FIGURA: círculo de cuidado]
- **Adicionar pessoa:** assistente em 3 passos (dados, código do kit, consentimento). Cada pessoa nova tem uma rotina diferente e começa no dia 1 de 14 da aprendizagem. [FIGURA: assistente "Adicionar pessoa"]

**Simulador (só no protótipo):** painel lateral que substitui os sensores reais, com relógio e velocidade, planta da casa (pessoa, sensores e luzes a acender), estado do gateway e cenários de teste: levantar de noite, queda na casa de banho, "ajuda chegou", saída de madrugada, ficar na cama, pilha fraca, sensor desligado, visita, cortar a Internet. Tem também um monitor das mensagens MQTT. [FIGURA: simulador com a luz noturna acesa] [FIGURA: monitor MQTT]

### 3.9 Servidor PHP + MySQL

O JavaScript faz pedidos HTTP com `fetch` a ficheiros PHP, enviando os dados em JSON. O PHP consulta o MySQL e responde em JSON (ex.: `{"ok": true}` ou `{"ok": false, "erro": "E-mail ou palavra-passe errados."}`).

| Ficheiro PHP | Função |
|---|---|
| `ligacao.php` | Ligação ao MySQL (PDO) e funções comuns (responder, exigir login, verificar acesso à casa, registar acesso) |
| `registar.php`, `entrar.php`, `sair.php`, `sessao.php` | Criar conta, login, logout e saber quem tem sessão (`$_SESSION`) |
| `casas.php` | Listar as casas da conta e criar uma casa nova (verifica se o código do kit já foi usado) |
| `contactos.php` | Círculo de cuidado: convidar, alterar permissão, ativar/desativar, remover |
| `alertas.php` | Guardar os alertas e marcá-los como vistos ou resolvidos (com o nome de quem o fez) |
| `acessos.php` | Registo de acessos (RGPD) |
| `exportar.php` | Exportar os dados de uma casa (RGPD) |
| `contacto.php` | Guardar as mensagens do formulário do site |

**Modelo de dados (MySQL):**

| Tabela | Campos principais |
|---|---|
| `utilizadores` | id, nome, email (único), senha_hash, criado_em |
| `casas` | id, dono_id, nome, tratamento, idade, localidade, codigo_kit (único), demo, semente, perfil, consentimento_em, criada_em |
| `contactos` | id, casa_id, nome, email, relacao, nivel (1–3), permissao (tudo / só alertas), canais, ativo |
| `alertas` | id, casa_id, codigo, tipo, gravidade, aprendizagem, data_hora, estado (novo/visto/resolvido), visto_por, resolvido_por |
| `registo_acessos` | id, casa_id, utilizador, acao, detalhe, data_hora |
| `mensagens` | id, nome, email, tipo, texto, enviada_em |

Relações: uma casa tem vários contactos, vários alertas e vários registos de acesso (chaves estrangeiras com `casa_id`). Um utilizador vê uma casa se for o dono ou se o seu e-mail estiver no círculo de cuidado dessa casa. [FIGURA: diagrama entidade-relação] [FIGURA: tabelas no phpMyAdmin]

### 3.10 Instalação do protótipo (para o anexo)

1. Copiar a pasta `casaatenta` para `C:\xampp\htdocs\`.
2. No XAMPP Control Panel, ligar o Apache e o MySQL.
3. No phpMyAdmin (`http://localhost/phpmyadmin`), importar o ficheiro `basedados.sql`.
4. Abrir `http://localhost/casaatenta/`.

Contas de teste (palavra-passe `demo1234`): ana@casaatenta.pt (filha, nível 1, vê tudo), rui@casaatenta.pt (vizinho, nível 2, só alertas), ipss@casaatenta.pt (instituição, nível 3, só alertas).

O código tem registos de depuração (logs) na consola do browser; com `?debug=1` no endereço aparece também uma consola de depuração na plataforma.

### 3.11 Testes realizados

| Teste | Resultado |
|---|---|
| Login com conta válida e com palavra-passe errada | Entra / mostra "E-mail ou palavra-passe errados." |
| Criar conta nova | Conta guardada no MySQL, com sessão iniciada |
| Adicionar pessoa com código de kit novo / já usado | Casa criada / recusada ("Este kit já está associado a outra casa.") |
| Cenário "levantar de noite" | A luz do quarto e a do corredor acendem a 18% e apagam ao voltar à cama |
| Cenário "cortar a Internet" + levantar de noite | A luz acende na mesma; a fila local cresce; ao fim de 15 min aparece "Gateway sem ligação"; ao repor, a fila é enviada |
| Cenário "queda na casa de banho" | Alerta crítico aos 45 min; sem resposta, escala para o nível 2 e depois o 3 |
| Marcar alerta como "Vi" e "Resolvido" | Estado e nome de quem o fez guardados na tabela `alertas` e no registo de acessos |
| Convidar, alterar e remover contacto | Alterações guardadas na tabela `contactos` e registadas |
| Entrar com a conta do vizinho | Só aparece o separador Alertas (permissões) |
| Exportar dados | Ficheiro JSON com os dados da casa |
| Descarregar relatório em PDF | Ficheiro PDF válido descarregado |
| Formulário de contacto do site | Mensagem guardada na tabela `mensagens` |

### 3.12 Privacidade, segurança e RGPD

- Sem câmaras nem microfones: só movimento por divisão, porta, presença na cama, luz e, opcionalmente, o consumo da chaleira.
- Consentimento da pessoa (ou do representante legal) registado ao ativar o kit.
- Permissões por papel: uns veem tudo, outros só recebem alertas.
- Registo de acessos: cada ação (ver/resolver alerta, mudar o modo, alterar regras, convidar, exportar) fica registada com quem e quando.
- Retenção: os eventos detalhados são apagados ao fim de 90 dias.
- Direitos do titular: exportar os dados (JSON) e apagar o histórico.
- Minimização: os dados em bruto ficam em casa; só seguem alertas e resumos.
- Segurança: palavras-passe guardadas com `password_hash()` (bcrypt) e verificadas com `password_verify()`; consultas preparadas do PDO (contra SQL injection); cada ficheiro PHP confirma se há sessão e se o utilizador tem acesso àquela casa; no sistema real, MQTT com TLS e site com HTTPS.
- Não é um dispositivo médico nem substitui a teleassistência ou o 112.

### 3.13 Modelo de negócio

| Plano | Preço | Inclui |
|---|---|---|
| Família | 12,90 €/mês + 349 € pelo kit (instalado pelo nosso técnico) | Alertas por push, SMS e e-mail; até 5 pessoas no círculo; relatório semanal; troca de pilhas |
| Família, kit alugado | 19,90 €/mês, sem custo inicial (mínimo 6 meses) | O mesmo serviço; o kit é recolhido no fim e reutilizado |
| IPSS, lares e autarquias | Preço por utente, com desconto a partir de 10 casas | Painel com todos os utentes, instalação e manutenção, relatórios |

O kit custa-nos cerca de 255–295 € e é vendido a 349 €; a diferença cobre a deslocação e a instalação. No aluguer, o kit fica pago em pouco mais de um ano. Estes valores são estimativas e não foram validados com clientes reais.

### 3.14 Limitações e trabalho futuro

**Limitações:**
- Os dados são simulados; não testámos com sensores nem com pessoas reais.
- O MQTT e as notificações (push, SMS, e-mail) estão simulados no browser. A base de dados MySQL é real, mas corre no nosso computador (XAMPP), não num servidor na Internet com HTTPS.
- Os sensores de movimento (PIR) não detetam uma pessoa parada; por isso as regras usam a última divisão com movimento e combinam vários sensores.
- Com mais do que uma pessoa em casa (ex.: um casal), os sensores não sabem quem se mexe; seria preciso um sensor de cama por pessoa e regras adaptadas.
- O sensor de cama depende do tipo de colchão.

**Trabalho futuro:** piloto com sensores reais em algumas casas; servidor na Internet com HTTPS; envio real de notificações; aplicação móvel; painel para instituições; validar os preços com clientes.

---

## 4. Fontes (para a bibliografia, formato APA)

- Instituto Nacional de Estatística. (2022). *Censos 2021: Resultados definitivos*. INE.
- Guarda Nacional Republicana. (2021). *Operação Censos Sénior 2021*. GNR.
- Zigbee2MQTT. (s.d.). *Aqara RTCGQ14LM (Motion Sensor P1)*. https://www.zigbee2mqtt.io/devices/RTCGQ14LM.html
- Zigbee2MQTT. (s.d.). *Aqara MCCGQ12LM (Door and Window Sensor T1)*. https://www.zigbee2mqtt.io/devices/MCCGQ12LM.html
- Zigbee2MQTT. (s.d.). *TS0601 bed presence sensor*. https://www.zigbee2mqtt.io/devices/TS0601_bed_presence_sensor.html
- Sonoff. (s.d.). *Sonoff Zigbee 3.0 USB Dongle Plus (ZBDongle-E)*. https://sonoff.tech/en-pt/products/sonoff-zigbee-3-0-usb-dongle-plus-zbdongle-e
- IKEA Portugal. (s.d.). *TRÅDFRI lâmpada LED E27*. https://www.ikea.com/pt/en/p/tradfri-led-bulb-e27-806-lumen-smart-wireless-dimmable-colour-and-white-spectrum-globe-70439158
- Home Assistant Community. (s.d.). *Zigbee bed occupancy sensor*. https://community.home-assistant.io/t/zigbee-bed-occupancy-sensor/213932
- Domadoo. (s.d.). *Aqara Motion Sensor P1* e *Aqara Door and Window Sensor T1* (preços). https://www.domadoo.fr
- Pimoroni. (s.d.). *Sonoff Zigbee 3.0 USB Dongle Plus* (preço). https://shop.pimoroni.com/en-eu/products/sonoff-zigbee-3-0-usb-dongle-plus
- AiO.lv. (s.d.). *Raspberry Pi 4 2GB* e *Nous A1Z* (preços). https://aio.lv
- [PREENCHER: outras fontes usadas pelo grupo, por exemplo sobre quedas em idosos, teleassistência, MQTT ou RGPD]

Para as fontes com "(s.d.)", acrescentar a data de consulta: [PREENCHER: data].
