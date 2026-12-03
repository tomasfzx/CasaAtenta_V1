# CasaAtenta: pesquisa dos sensores e do hardware

*Equipamentos reais necessários para montar o kit CasaAtenta. Os preços foram pesquisados em lojas europeias em dezembro de 2026 e são aproximados: variam com a loja e com promoções.*

---

## 1. Resumo do kit

| Qtd. | Componente | Modelo sugerido | Preço unitário (aprox.) | Subtotal |
|---|---|---|---|---|
| 4 | Sensor de movimento + luz | Aqara Motion Sensor P1 (RTCGQ14LM) | 23 – 25 € | ~96 € |
| 1 | Sensor de porta | Aqara Door and Window Sensor T1 (MCCGQ12LM) | ~17 € | ~17 € |
| 1 | Sensor de presença na cama | Tuya Zigbee bed presence sensor (TS0601), tira de pressão | ~20 € | ~20 € |
| 2 | Luzes de presença | IKEA TRÅDFRI LED E27, white spectrum (Zigbee) | 8 – 16 € | 16 – 32 € |
| 1 | Antena Zigbee (coordenador) | Sonoff Zigbee 3.0 USB Dongle Plus (ZBDongle-E) | ~21 € | ~21 € |
| 1 | Gateway | Raspberry Pi 4 Model B, 2 GB | 58 – 115 € | ~58 € |
| 1 | Acessórios do gateway | Cartão microSD 32 GB, fonte de alimentação oficial e caixa | ~25 € (estimativa) | ~25 € |
| | **Total do kit base** | | | **≈ 255 – 270 €** |
| +1 | Tomada inteligente (opcional) | Nous A1Z, Zigbee com medição de consumo | ~24,50 € | ~24,50 € |
| | **Total com tomada** | | | **≈ 280 – 295 €** |

**Ligação ao modelo de negócio:** o kit custa-nos cerca de **255–295 €**, e no plano Família vendemo-lo por **349 €**. A diferença, cerca de 55–95 €, cobre a deslocação e a meia hora de instalação do técnico. No plano com kit alugado (19,90 €/mês), o kit fica pago em pouco mais de um ano, e quando é devolvido é reutilizado noutra casa.

---

## 2. Cada componente em detalhe

### 2.1 Sensor de movimento e luz: Aqara Motion Sensor P1

- **Para que serve:** deteta movimento em cada divisão (quarto, corredor, casa de banho e sala) e mede a **luminosidade**, o que permite saber se está escuro.
- **Porque este:** junta movimento e luz num só aparelho. Funciona a pilhas, que duram anos, e é Zigbee 3.0.
- **Compatibilidade:** está na lista oficial do **Zigbee2MQTT**, que expõe `occupancy` (movimento), `illuminance` (luz) e `battery` (pilha). São exatamente os campos que o nosso protótipo simula.
- **Preço:** 22,99 € (MediaMarkt NL), 24,99 € (Domadoo FR e Allnet DE).
- **Atenção:** as lojas dizem que "precisa do hub Aqara", mas com o Zigbee2MQTT **não é preciso**: o nosso gateway faz de hub. Alguns utilizadores relatam leituras de luz erradas em certas versões (por exemplo, 65534 lx no escuro). Convém testar e atualizar o Zigbee2MQTT.

### 2.2 Sensor de porta: Aqara Door and Window Sensor T1

- **Para que serve:** sabe quando a porta da rua abre e fecha, ou seja, quando a pessoa sai e volta.
- **Compatibilidade:** está no **Zigbee2MQTT** com o campo `contact` (aberta/fechada) e `battery`.
- **Preço:** 16,90 € (Alza AT), 16,99 € (Domadoo FR e AiO LV).
- **Atenção:**
  - não confundir com o modelo **P2**, que usa Thread e não Zigbee;
  - há relatos de emparelhamento difícil: algumas lojas indicam que é preciso o código de instalação.

### 2.3 Sensor de presença na cama: tira de pressão Zigbee

- **Para que serve:** sabe se a pessoa está deitada. É a peça-chave da **luz noturna** e das regras "cama vazia de noite" e "não se levantou".
- **Opções encontradas:**
  - **Tuya TS0601 bed presence sensor**: tira de pressão que vai debaixo do lençol ou do colchão e está no **Zigbee2MQTT**. Cerca de 20 €.
  - **Haozee HZ-PSE-01**: tira de pressão Zigbee 3.0 para cama ou sofá.
  - **Alternativa "faça você mesmo":** um tapete de pressão barato ligado a um sensor de porta ou de inundação Zigbee. É mais barato, mas menos profissional.
- **Atenção (importante para o relatório):** em colchões grossos ou de **espuma viscoelástica** (memory foam), a tira pode não detetar a pessoa se for posta **debaixo do colchão**. Muitos utilizadores resolvem isto pondo-a **por cima do colchão, debaixo do lençol**. É o componente mais "frágil" do kit e deve ser testado em cada cama durante a instalação.

### 2.4 Luzes de presença: IKEA TRÅDFRI white spectrum

- **Para que serve:** é a luz noturna. Acende a 18%, em tom **quente**, quando a pessoa se levanta no escuro.
- **Porque este:** a versão *white spectrum* permite escolher a temperatura da cor (2200 K muito quente, 2700 K quente, 4000 K fria), o que corresponde ao campo `color_temp` que usamos no protótipo. É barata e fácil de encontrar em Portugal.
- **Vantagem extra:** como está sempre ligada à corrente, funciona também como **repetidor Zigbee**, o que reforça a rede em casa.
- **Preço:** varia muito: 7,99 € (IKEA ES), 9,99 € (IKEA DE), 13,99 – 15,99 € (IKEA PT, consoante o modelo).
- **Atenção:** a IKEA lançou uma gama nova (KAJPLATS). Convém confirmar que o modelo comprado funciona com o Zigbee2MQTT, e alguns utilizadores relatam falhas pontuais de resposta.
- **Alternativa:** um candeeiro de presença à tomada com lâmpada Zigbee, se a pessoa não tiver candeeiros no quarto ou no corredor.

### 2.5 Antena Zigbee: Sonoff ZBDongle-E

- **Para que serve:** é o "rádio" que liga o Raspberry Pi à rede Zigbee dos sensores, e faz de **coordenador** da rede.
- **Compatibilidade:** a Sonoff indica que é compatível com o **Zigbee2MQTT** e o Home Assistant. Vem pronta a usar.
- **Preço:** 20,95 € (Pimoroni EU).
- **Capacidade:** entre 30 e 50 dispositivos ligados diretamente, o que é mais do que suficiente: o nosso kit tem 9 ou 10.
- **Dica:** usar um cabo de extensão USB curto para afastar a antena do Raspberry Pi, o que reduz as interferências.

### 2.6 Gateway: Raspberry Pi 4 Model B (2 GB)

- **Para que serve:** é o "cérebro" que fica em casa. Corre o **Mosquitto** (servidor MQTT), o **Zigbee2MQTT** e o nosso programa do gateway (luz noturna, regras e aprendizagem da rotina).
- **Porque 2 GB:** estes programas são leves, por isso não é preciso mais memória.
- **Preço:** muito variável: 57,90 € (Berrybase DE, só a placa), cerca de 97 € (Irlanda) e 115,49 € (kit oficial com acessórios, AiO LV).
- **Acessórios necessários** (estimativa, não pesquisada em detalhe):
  - cartão microSD de 32 GB;
  - fonte de alimentação oficial USB-C;
  - caixa.

### 2.7 Tomada inteligente (opcional): Nous A1Z

- **Para que serve:** ligada à **chaleira**, mede o consumo e assim dá uma ideia de se a pessoa está a fazer as refeições e os chás.
- **Compatibilidade:** indicada como compatível com o **Zigbee2MQTT**. Mede tensão, corrente e potência, o que corresponde aos campos `power` e `energy` do protótipo.
- **Preço:** 24,49 € (1 unidade) ou 34,80 – 39,99 € (pack de 2).
- **Vantagem extra:** como as lâmpadas, também funciona como **repetidor Zigbee**.

---

## 3. Software (tudo gratuito e de código aberto)

| Software | Onde corre | Função |
|---|---|---|
| Raspberry Pi OS Lite | Raspberry Pi | Sistema operativo |
| Mosquitto | Raspberry Pi | Servidor MQTT local (rede da casa) |
| Zigbee2MQTT | Raspberry Pi | Traduz as mensagens Zigbee dos sensores para MQTT |
| Programa do gateway CasaAtenta | Raspberry Pi | Luz noturna, regras e rotina (no protótipo: `gateway.js`) |
| Servidor PHP + MySQL | Servidor | Base de dados, alertas e área de cliente |

**Ponto forte para a defesa:** os nomes dos campos que o protótipo simula (`occupancy`, `illuminance`, `contact`, `battery`, `state`, `brightness`, `color_temp`, `power`) são **os mesmos** que o Zigbee2MQTT real envia para estes modelos. Por isso, passar do simulador para os sensores reais é direto.

---

## 4. Conclusões da pesquisa (para o relatório)

1. **Todo o kit pode ser feito com equipamento comercial** já existente, sem desenvolver hardware próprio.
2. **Custo estimado do kit: cerca de 255 a 295 €**, o que torna viável o preço de venda de 349 € com instalação incluída.
3. **Todos os sensores escolhidos são suportados pelo Zigbee2MQTT**, por isso o gateway não depende de nenhuma marca nem de hubs proprietários (Aqara, IKEA, Tuya).
4. **O ponto mais frágil é o sensor da cama:** depende do tipo de colchão e tem de ser testado na instalação.
5. **Os aparelhos ligados à corrente** (lâmpadas e tomada) reforçam a rede Zigbee como repetidores, o que ajuda em casas maiores ou com paredes grossas.

---

## 5. Fontes consultadas

- Zigbee2MQTT, Aqara RTCGQ14LM (Motion Sensor P1): https://www.zigbee2mqtt.io/devices/RTCGQ14LM.html
- Zigbee2MQTT, Aqara MCCGQ12LM (Door and Window Sensor T1): https://www.zigbee2mqtt.io/devices/MCCGQ12LM.html
- Zigbee2MQTT, TS0601 bed presence sensor: https://www.zigbee2mqtt.io/devices/TS0601_bed_presence_sensor.html
- Domadoo, Aqara Motion Sensor P1: https://www.domadoo.fr/en/peripheriques/6138-xiaomi-aqara-zigbee-30-aqara-motion-sensor-p1-ms-s02-6970504215979.html
- MediaMarkt NL, Aqara Motion Sensor P1: https://www.mediamarkt.nl/en/product/_aqara-motion-sensor-p1-smart-motion-sensor-white-1886303.html
- Domadoo, Aqara Door and Window Sensor T1: https://www.domadoo.fr/en/smart-door-window-sensor/6707-aqara-zigbee-30-door-and-window-sensor-t1-mccgq12lm.html
- Home Assistant Community, sensores de cama Zigbee (experiências com colchões): https://community.home-assistant.io/t/zigbee-bed-occupancy-sensor/213932
- Domadoo, Haozee HZ-PSE-01: https://www.domadoo.fr/en/smart-home-products/10104-haozee-hz-pse-01-zigbee-pressure-temperature-and-humidity-sensor.html
- IKEA Portugal, TRÅDFRI: https://www.ikea.com/pt/en/p/tradfri-led-bulb-e27-806-lumen-smart-wireless-dimmable-colour-and-white-spectrum-globe-70439158
- 4gnews, nova gama IKEA KAJPLATS em Portugal: https://4gnews.pt/ikea-lanca-novo-produto-que-e-perfeito-para-todas-as-casas-portuguesas/
- Sonoff, ZBDongle-E: https://sonoff.tech/en-pt/products/sonoff-zigbee-3-0-usb-dongle-plus-zbdongle-e
- Pimoroni, Sonoff Zigbee 3.0 USB Dongle Plus: https://shop.pimoroni.com/en-eu/products/sonoff-zigbee-3-0-usb-dongle-plus
- Klarna (comparação de preços), Raspberry Pi 4 Model B 2GB: https://www.klarna.com/de/shopping/pl/cl10012/4959271/Single-Board-Computer/Raspberry-Pi-4-Model-B-2GB/
- AiO.lv, kit oficial Raspberry Pi 4 2GB: https://aio.lv/en/product--raspberry-rpi-16491--4820528.md
- AiO.lv, Nous A1Z: https://aio.lv/en/product--nous-a1z-zigbee--10601380.md
