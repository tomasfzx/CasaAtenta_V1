# CasaAtenta: explicação do projeto

*Documento de apoio para escrever o relatório e preparar a apresentação.*

---

## 1. O projeto numa frase

O **CasaAtenta** é um sistema IoT discreto que ajuda as famílias a saber se está tudo bem com um familiar idoso que vive sozinho. Funciona **sem câmaras, sem pulseiras e sem botões**: só uns sensores pequenos que aprendem a rotina da pessoa e avisam quando algo foge ao normal.

---

## 2. O problema

- Em 2021 havia **1 027 871 pessoas a viver sozinhas** em Portugal, mais 18% do que dez anos antes (INE, Censos 2021).
- Entre quem tem 80 anos ou mais, **37,8% vive sozinho**, sobretudo no interior.
- Nesse ano, a GNR sinalizou **44 484 idosos** sozinhos, isolados ou em situação vulnerável (operação Censos Sénior 2021).
- Uma queda à noite pode ficar **horas sem que ninguém saiba**.
- As soluções que já existem têm limitações:
  - as pulseiras e os botões de alarme dependem de o idoso se lembrar de os usar;
  - as câmaras invadem a privacidade.

---

## 3. A nossa solução

1. **Instalamos o kit em casa.** É um técnico CasaAtenta que vai a casa: cola os sensores à parede, sem obras, em cerca de meia hora.
2. **Durante 14 dias o sistema só observa.** Aprende a rotina: a que horas a pessoa se levanta, quantas vezes vai à casa de banho de noite, quando sai de casa. Nesta fase só envia alertas graves.
3. **Depois, avisa quando algo não bate certo.** Exemplos: 45 minutos na casa de banho sem sair, a porta da rua aberta às 4 da manhã, uma manhã inteira sem se levantar. A família recebe a notificação no telemóvel e, todas as semanas, um resumo.

**O ponto forte: a luz noturna.** Quando a pessoa se levanta de noite, no escuro, o sistema acende uma luz quente e fraca (18%) no quarto e no corredor, para ela não tropeçar. Apaga-se quando volta para a cama. A maior parte das quedas em casa acontece à noite, a caminho da casa de banho, por isso isto **previne** quedas, além de as detetar.

---

## 4. O que vem no kit

| Qtd. | Equipamento | Para que serve |
|---|---|---|
| 4 | Sensores de movimento e luz (quarto, corredor, casa de banho, sala) | Saber em que divisão há movimento e se está escuro |
| 1 | Sensor de porta (porta da rua) | Saber quando a pessoa sai e volta |
| 1 | Tapete de presença (debaixo do colchão) | Saber se a pessoa está na cama |
| 2 | Luzes de presença (quarto e corredor) | A luz noturna |
| 1 | Gateway CasaAtenta (Raspberry Pi 4 + antena Zigbee) | O "cérebro" que fica em casa |
| +1 | Tomada inteligente na chaleira (opcional) | Dá uma ideia de se a pessoa está a fazer as refeições |

Os sensores funcionam a pilhas, que duram 1 a 2 anos, e a plataforma avisa antes de acabarem. Usámos equipamentos que já existem no mercado em vez de inventar hardware novo: é mais barato e mais fácil de substituir.

---

## 5. Tecnologias usadas (e porquê)

### No sistema real (o que está no relatório)

| Tecnologia | O que é | Porque a escolhemos |
|---|---|---|
| **Zigbee** | Rede sem fios de baixo consumo entre os sensores e o gateway | As pilhas duram anos e a rede é cifrada |
| **Raspberry Pi 4** | Pequeno computador que serve de gateway em casa | Barato, e toma decisões mesmo sem Internet |
| **Zigbee2MQTT** | Programa que traduz as mensagens Zigbee para MQTT | Padrão aberto, funciona com sensores de várias marcas |
| **MQTT** | Protocolo de mensagens leve, muito usado em IoT | Leve e fiável; com **TLS** (porta 8883) as mensagens vão cifradas |
| **Mosquitto** | Servidor (broker) de MQTT | Gratuito e muito usado |
| **Servidor PHP + base de dados MySQL** | Guarda as contas, as casas, o círculo de cuidado, os alertas e o registo de acessos | Simples, gratuito e é o que aprendemos no curso |
| **Notificações push, SMS e e-mail** | Formas de avisar a família | Os alertas graves chegam por todos os canais |

### No protótipo (o que construímos)

Como não temos os sensores físicos, fizemos a **plataforma completa com sensores simulados**:

- **HTML, CSS e JavaScript** na parte que se vê, sem frameworks nem bibliotecas externas.
- **PHP + MySQL** no servidor, a correr no **XAMPP** (Apache + MySQL + phpMyAdmin).
- Uma **pessoa virtual** (a D. Maria, 82 anos, Viseu) vive numa casa simulada e gera **exatamente as mesmas mensagens** que os sensores Zigbee reais enviariam.
- As palavras-passe são guardadas com `password_hash()` do PHP (bcrypt), nunca em texto.

**Como o JavaScript fala com o PHP:** o JavaScript faz um pedido com `fetch` (ficheiro `js/api.js`) a um ficheiro PHP da pasta `api/`, enviando os dados em JSON. O PHP faz a consulta ao MySQL e responde também em JSON, por exemplo `{"ok": true}` ou `{"ok": false, "erro": "E-mail ou palavra-passe errados."}`.

| Ficheiro PHP | O que faz |
|---|---|
| `ligacao.php` | Liga ao MySQL (PDO) e tem as funções comuns |
| `registar.php`, `entrar.php`, `sair.php`, `sessao.php` | Contas e sessão (`$_SESSION`) |
| `casas.php` | Lista as casas da conta e cria casas novas |
| `contactos.php` | Círculo de cuidado: convidar, alterar, remover |
| `alertas.php` | Guarda os alertas e marca-os como vistos ou resolvidos |
| `acessos.php` | Registo de acessos (RGPD) |
| `exportar.php` | Exporta os dados de uma casa (RGPD) |
| `contacto.php` | Guarda as mensagens do formulário do site |

**Tabelas do MySQL** (ficheiro `basedados.sql`): `utilizadores`, `casas`, `contactos`, `alertas`, `registo_acessos` e `mensagens`.

**Porque é que os sensores e o gateway continuam no JavaScript?** São o "hardware simulado". Quando a página abre, geram 14 dias de dados em poucos segundos, o que seria muito lento se cada mensagem passasse pelo servidor. Por isso o browser faz de "casa" e só o que tem de ficar guardado vai para o MySQL.

**Como pôr a funcionar:** copiar a pasta `casaatenta` para `C:\xampp\htdocs\`, ligar o Apache e o MySQL no XAMPP, importar o `basedados.sql` no phpMyAdmin e abrir `http://localhost/casaatenta/`.

> **Frase importante para a defesa:** "Para ligar sensores reais, bastava trocar o ficheiro que simula a casa pelo Zigbee2MQTT verdadeiro, porque as mensagens e os tópicos MQTT são iguais."

---

## 6. Como funciona por dentro (arquitetura em 6 camadas)

```
 1. PERCEÇÃO   → sensores (no protótipo: pessoa e sensores simulados)
       │  mensagens MQTT, rede local da casa
 2. REDE LOCAL → broker MQTT dentro de casa
       │
 3. EDGE       → gateway em casa: luz noturna, regras, aprendizagem da rotina
       │  só alertas e resumos saem de casa (MQTT sobre TLS)
 4. LIGAÇÃO    → broker MQTT do servidor
       │
 5. SERVIDOR   → PHP + MySQL: guarda os dados e os alertas; avisa o círculo de cuidado
       │
 6. APLICAÇÃO  → site, login e plataforma da família (PT/EN)
```

**Ideias-chave para explicar:**

- **Edge computing.** As decisões urgentes, como a luz e as regras de segurança, são tomadas **em casa**, no gateway. Se a Internet falhar, a luz acende na mesma. Os dados ficam guardados numa fila e são enviados quando a ligação volta.
- **Privacidade por desenho.** Os dados em bruto (cada movimento) ficam em casa. Para o servidor só seguem **alertas e resumos**.
- **Aprendizagem da rotina (z-score).** Para cada hora do dia, o sistema calcula a **média** e o **desvio-padrão** da atividade normal. Se a atividade de hoje estiver muito longe do normal (3 desvios ou mais), gera um aviso de "rotina anormal". Faz isto em separado para os dias úteis e para o fim de semana.

---

## 7. Regras de alerta

| Situação | Quando dispara | Gravidade |
|---|---|---|
| Luz noturna | De noite, cama vazia, escuro e movimento → luz a 18% | ação automática |
| Possível queda na casa de banho | Mais de 45 min na casa de banho, sem movimento noutro sítio e cama vazia | **crítico** |
| Saiu de madrugada e não voltou | Saiu de noite e está fora há mais de 30 min | **crítico** |
| Não se levantou | Ainda na cama 90 min depois da hora habitual **aprendida** | **crítico** |
| Inatividade | Sem movimento em casa há mais de 3 h durante o dia | **crítico** |
| Porta aberta de madrugada | A porta abre entre as 23:30 e as 06:30 | aviso |
| Cama vazia de noite | Levantou-se e não voltou à cama em 40 min | aviso |
| Rotina anormal | Atividade muito diferente do normal (z-score) | aviso |
| Pilha fraca / sensor desligado | Bateria ≤ 15% ou sem comunicar há 2 h | aviso |
| Gateway sem ligação | O servidor não recebe sinal de vida há 15 min | aviso |

**O círculo de cuidado (escalamento).** Um alerta crítico vai primeiro para o **nível 1** (ex.: a filha). Se ninguém responder "Vi" em **10 minutos**, passa para o **nível 2** (o vizinho) e depois para o **nível 3** (a instituição/IPSS).

---

## 8. O que fizemos (funcionalidades da plataforma)

### Site para clientes (`index.html`)
- Explica o problema, como funciona, a luz noturna, o que vem no kit, preços e contacto.
- **Vídeo de demonstração animado** (cerca de 1 minuto), com narração, música, efeitos sonoros e barra de volume.
- Disponível em **português e inglês**.

### Login e contas (`login.html`)
- Entrar e criar conta. Há contas de demonstração (palavra-passe `demo1234`):
  - **Ana** (filha): vê tudo;
  - **Rui** (vizinho): só vê os alertas;
  - **IPSS** (instituição): só vê os alertas.

### Plataforma da família (`plataforma.html`)
- **Início:** estado geral ("Está tudo bem com a D. Maria"), a que horas se levantou, idas noturnas à casa de banho, gráfico "hoje vs. normal" e os últimos acontecimentos.
- **Alertas:** lista de alertas com os botões "Vi" e "Resolvido", e o histórico das notificações.
- **Relatório semanal:** compara esta semana com a anterior, assinala o que mudou e tem um gráfico. Pode ser **descarregado em PDF**.
- **Definições:**
  - círculo de cuidado (convidar e remover pessoas);
  - estado dos dispositivos e das pilhas;
  - ajuste das regras;
  - privacidade (RGPD).
- **Modos da casa:**
  - normal;
  - visita (menos falsos alarmes);
  - ausente (férias, hospital);
  - pausa de privacidade de 4 h.
- **Adicionar pessoa:** um cliente novo regista o seu familiar em 3 passos:
  1. dados da pessoa;
  2. código do kit;
  3. consentimento RGPD.
- **Várias pessoas por conta**, útil para IPSS e lares.

### Simulador (só no protótipo)
- Painel lateral que substitui os sensores reais. Tem:
  - relógio e velocidade da simulação;
  - planta da casa;
  - cenários para testar (levantar de noite, queda na casa de banho, porta de madrugada, cortar a Internet, pilha fraca…);
  - monitor das mensagens MQTT.

### Qualidade do código
- **Logs de debug** em todo o código (consola F12). Com `?debug=1` aparece também uma consola de debug na plataforma.
- Ficheiros com nomes simples, um por camada:
  - `casa.js`: sensores;
  - `mqtt.js`: rede;
  - `gateway.js`: edge;
  - `dados.js`: recebe o que o gateway envia e grava no MySQL através do PHP;
  - `api/*.php` + `basedados.sql`: servidor e base de dados;
  - `plataforma.js`: interface.

---

## 9. Privacidade e RGPD

- **Sem câmaras nem microfones.** Só se regista movimento por divisão, a porta, a presença na cama, a luz e, opcionalmente, a chaleira.
- É preciso o **consentimento** da pessoa (ou do seu representante legal).
- **Permissões por papel:** uns veem tudo, outros só recebem os alertas.
- Cada acesso fica **registado**.
- Os dados detalhados são **apagados ao fim de 90 dias**.
- É possível **exportar** os dados (JSON) e pedir o **apagamento**.
- **Não é um dispositivo médico.** Apoia a família, não substitui a teleassistência nem o 112.

---

## 10. Modelo de negócio (preços)

| Plano | Preço | Inclui |
|---|---|---|
| **Família** | 12,90 €/mês + 349 € pelo kit (instalado pelo nosso técnico) | Alertas por push, SMS e e-mail; até 5 pessoas no círculo; resumo semanal; troca de pilhas |
| **Família, kit alugado** | 19,90 €/mês, sem custo inicial (mínimo 6 meses) | O mesmo serviço; o kit é nosso e é recolhido no fim |
| **IPSS, lares e autarquias** | Preço por utente, com desconto a partir de 10 casas | Painel com todos os utentes, instalação e manutenção no local, relatórios |

*Estes valores são estimativas do nosso plano de negócio e ainda não foram validados com clientes reais.*

---

## 11. Melhorias que fizemos face à ideia inicial

1. **Escalamento de alertas:** se a filha não vir o telemóvel, o alerta passa ao vizinho e depois à instituição.
2. **Confirmação por duas fontes** na deteção de quedas, o que reduz os falsos alarmes.
3. **Hora de "não se levantou" personalizada** para cada pessoa, em vez de igual para todos.
4. **Alerta de saída noturna sem regresso**, a pensar em casos de desorientação ou demência.
5. **Pausa de privacidade** que termina sozinha ao fim de 4 h, para ninguém se esquecer de voltar a ligar.
6. **Funcionamento sem Internet** com uma fila local, e deteção de gateway desligado.
7. **Notificações por gravidade:** os SMS só seguem para os alertas críticos, o que poupa custos.
8. **Relatório semanal em PDF.**
9. **Pormenor técnico:** o gateway ignora a luz que ele próprio acendeu, senão "achava" que já não estava escuro.

---

## 12. Limitações (dizer com honestidade)

- Os dados são **simulados**: não testámos com sensores nem com pessoas reais.
- O MQTT e as notificações (push, SMS, e-mail) estão **simulados dentro do browser**. A base de dados MySQL é real, mas corre no nosso computador (XAMPP), não num servidor na Internet com HTTPS.
- Os sensores de movimento não detetam uma pessoa **parada**. Por isso as regras combinam vários sensores e usam a última divisão onde houve movimento.
- Com **mais do que uma pessoa em casa** (por exemplo, um casal), os sensores não sabem quem se mexe. A solução seria um tapete por pessoa e regras adaptadas.

**Trabalho futuro:**
- testar com sensores reais (piloto);
- aplicação móvel nativa;
- painel para instituições;
- validar os preços com clientes.

---

## 13. Sugestão de estrutura para o relatório

1. **Introdução:** o problema e os números (secção 2).
2. **Objetivos:** ajudar as famílias sem invadir a privacidade, prevenir quedas à noite e detetar situações de risco.
3. **Estado da arte:** teleassistência, pulseiras, câmaras e porque é que não chegam.
4. **A solução:** como funciona e a luz noturna (secção 3).
5. **Hardware:** o kit (secção 4).
6. **Arquitetura e tecnologias:** as 6 camadas e as tecnologias usadas (secções 5 e 6).
7. **Regras e aprendizagem da rotina:** a tabela das regras, o z-score e o escalamento (secção 7).
8. **Protótipo desenvolvido:** site, plataforma e simulador, com capturas de ecrã (secção 8).
9. **Privacidade e RGPD** (secção 9).
10. **Modelo de negócio e custos** (secção 10).
11. **Limitações e trabalho futuro** (secção 12).
12. **Conclusão.**

---

## 14. Sugestão para a apresentação (10 diapositivos + demonstração)

| # | Diapositivo | O que dizer |
|---|---|---|
| 1 | Capa | CasaAtenta, logótipo, nomes do grupo |
| 2 | O problema | "São três da manhã. A sua mãe levantou-se para ir à casa de banho…" + os números do INE |
| 3 | A nossa ideia | Sem câmaras, sem pulseiras, sem botões. Aprende a rotina e avisa |
| 4 | Como funciona | Os 3 passos: instalar, observar 14 dias, avisar |
| 5 | A luz noturna | Prevenir a queda, não só detetá-la. Funciona sem Internet |
| 6 | O kit | Os sensores e o gateway |
| 7 | Arquitetura | As 6 camadas, o edge computing e a privacidade por desenho |
| 8 | Alertas e círculo de cuidado | Os níveis 1 → 2 → 3, com 10 minutos entre cada um |
| 9 | **Demonstração ao vivo** | Ver o guião abaixo |
| 10 | Negócio, limitações e futuro | Os 3 planos, o que falta e os próximos passos |

### Guião da demonstração (cerca de 5 min)

1. Abrir o **site** e mostrar um pouco do **vídeo**.
2. **Entrar** com a conta da Ana e mostrar o separador **Início**.
3. Abrir o **Simulador** e escolher o cenário **"Levantar de noite"**: a luz acende e apaga sozinha.
4. **Cortar a Internet** e repetir: a luz acende na mesma (edge computing).
5. Cenário **"Queda na casa de banho"**: aparece o alerta crítico e, sem resposta, passa ao vizinho e à IPSS.
6. Reiniciar com **"declínio"** e abrir o **Relatório**. Descarregar o **PDF**.
7. Sair e entrar com a conta do **Rui**: só vê os alertas (permissões).

### Perguntas que o júri pode fazer

- **"E se a Internet falhar?"** A luz e as regras funcionam no gateway, em casa. Os dados são enviados quando a ligação volta, e se o gateway ficar 15 min sem dar sinal, a família é avisada.
- **"E se a filha não vir o alerta?"** O alerta passa ao vizinho em 10 min e depois à instituição.
- **"E a privacidade?"** Não há câmaras nem microfones, os dados em bruto ficam em casa, há consentimento RGPD e os dados são apagados ao fim de 90 dias.
- **"E se for um casal?"** Um tapete por pessoa na cama e regras focadas nos momentos em que o outro não pode reparar (ver secção 12).
- **"E as visitas, ou um gato?"** Há o modo "Visita", e os alertas graves só disparam quando dois sensores concordam.
- **"Quem instala?"** Um técnico nosso. A família não configura nada.
- **"Porque é que é simulado?"** Não tínhamos os sensores, mas o protótipo usa as mesmas mensagens MQTT que o Zigbee2MQTT real, por isso a ligação ao hardware é direta.
- **"Onde ficam guardados os dados?"** Numa base de dados MySQL. O JavaScript envia os pedidos ao PHP com `fetch`, e o PHP grava ou lê as tabelas (por exemplo, `alertas.php` guarda o alerta e quem o marcou como visto). Podemos mostrar no phpMyAdmin.
- **"E a segurança das palavras-passe e da base de dados?"** As palavras-passe são guardadas com `password_hash()` e verificadas com `password_verify()`. As consultas usam `?` (consultas preparadas do PDO), o que evita SQL injection. Cada ficheiro PHP confirma se há sessão iniciada e se a pessoa tem acesso àquela casa.
