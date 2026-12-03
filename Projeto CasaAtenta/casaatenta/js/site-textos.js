const Lingua = {
  CHAVE: 'casaatenta_lingua',
  atual: localStorage.getItem('casaatenta_lingua') === 'en' ? 'en' : 'pt',
  aoMudar: [],

  EN: {
    'nav.como': 'How it works', 'nav.demo': 'Demo', 'nav.precos': 'Pricing', 'nav.contacto': 'Contact', 'nav.entrar': 'Sign in',
    'hero.h1': 'It is three in the morning. Your mother got up to go to the bathroom.',
    'hero.p1': 'CasaAtenta turns on a dim light in the hallway so she does not trip. If she does not get back to bed, we let you know.',
    'hero.p2': 'No cameras, no wristbands and no buttons to press: just a few small sensors that learn the routine of the house.',
    'hero.btn': 'Watch the demo', 'hero.link': 'or create an account →',
    'tel.estado': 'All is well with Mrs Maria', 'tel.atual': 'Updated at 08:10',
    'tel.l1': 'Got up for the day', 'tel.l2': 'Used the kettle', 'tel.l3': 'Back to bed (8 min)', 'tel.l4': 'Night light turned on',
    'porque.p1': 'In 2021 there were <b>1,027,871 people living alone</b> in Portugal, 18% more than ten years earlier. Among people aged 80 or over, <b>37.8% live alone</b>, mostly in the interior of the country. That same year, the national police (GNR) flagged <b>44,484 older people</b> as alone, isolated or vulnerable.',
    'porque.p2': 'A fall at night can go unnoticed for hours. That is why we started this project.',
    'porque.fonte': 'Sources: INE, 2021 Census · GNR, Censos Sénior 2021',
    'como.h2': 'How it works',
    'como.1h': 'We install the kit at home',
    'como.1p': 'Four motion sensors, one on the front door, a mat under the mattress and two night lights. One of our technicians comes to the home and sticks everything to the wall: no building work, and it takes about half an hour.',
    'como.2h': 'For two weeks, the system only watches',
    'como.2p': 'It learns what time the person usually gets up, how many times they go to the bathroom at night, when they go out for coffee or shopping. During this phase we only alert in serious situations.',
    'como.3h': 'Then it lets you know when something is off',
    'como.3p': 'Forty-five minutes in the bathroom without coming out, the front door open at four in the morning, a whole morning without anyone leaving the bedroom. The family gets a notification on their phone and, on Sundays, a summary of the week.',
    'luz.h3': 'The part we like the most: the light',
    'luz.p1': 'Most falls at home happen at night, on the way to the bathroom. So when the mat detects that the person got out of bed and the sensor says it is dark, we turn on a warm light at 18% in the bedroom and the hallway. It turns off again when they lie down.',
    'luz.p2': 'This decision is made by the gateway, inside the house. If the Internet goes down, the light still turns on.',
    'demo.h2': 'A night at Mrs Maria\'s home',
    'demo.lead': 'Maria is 82 and lives alone in Viseu, Portugal. The video is about one minute long, has sound and is narrated in Portuguese.',
    'demo.depois': 'Want to look inside? <a href="login.html">Sign in to the platform</a> with the demo account of Ana, Maria\'s daughter.',
    'recebe.h2': 'What the family gets',
    'recebe.dt1': 'Alerts when the routine changes',
    'recebe.dd1': 'It is not an alarm that goes off whenever something moves. Each alert compares what is happening with what is normal <em>for that person</em>.',
    'recebe.dt2': 'A care circle',
    'recebe.dd2': 'The daughter, the neighbour, the care institution. If nobody opens a serious alert within 10 minutes, we move on to the next contact.',
    'recebe.dt3': 'A weekly summary',
    'recebe.dd3': 'How they have been sleeping, how often they got up at night, whether they went out, whether they had their meals. It helps to notice slow changes that would otherwise go unnoticed.',
    'casa.h2': 'What stays at home',
    'casa.dt1': 'The raw data',
    'casa.dd1': 'Every movement, room by room, stays on the gateway. Only summaries and alerts reach our platform, encrypted and hosted in the European Union.',
    'casa.dt2': 'The urgent decisions',
    'casa.dd2': 'The light and the safety rules run on the gateway, so they keep working without Internet.',
    'casa.dt3': 'Control',
    'casa.dd3': 'The person knows what is collected and can pause the system. There are no cameras or microphones.',
    'caixa.h2': 'What comes in the box',
    'caixa.p1': 'The sensors run on batteries (they last one to two years, and the platform warns before they run out) and talk to the gateway over Zigbee, a low-power, encrypted wireless network. The gateway plugs into the home router.',
    'caixa.p2': 'We chose parts that already exist on the market instead of inventing new hardware: it is cheaper and easier to replace.',
    'caixa.r1': 'Motion and light sensors <small>bedroom, hallway, bathroom, living room</small>',
    'caixa.r2': 'Door sensor <small>front door</small>',
    'caixa.r3': 'Presence mat <small>goes under the mattress</small>',
    'caixa.r4': 'Night lights <small>bedroom and hallway</small>',
    'caixa.r5': 'CasaAtenta gateway <small>Raspberry Pi 4 + Zigbee antenna</small>',
    'caixa.r6': 'Smart plug, optional <small>on the kettle, it gives us an idea of meals</small>',
    'precos.h2': 'Pricing',
    'precos.lead': 'These are the values we estimated in our business plan. They have not yet been validated with real customers.',
    'p1.h3': 'Family', 'p1.valor': '<b>€12.90</b> per month', 'p1.extra': 'plus €349 for the kit, installed by one of our technicians',
    'p1.txt': 'Alerts by notification, SMS and e-mail, up to five people in the care circle, weekly summary and battery replacement included.',
    'p.criar': 'Create account',
    'p2.h3': 'Family, with a rented kit', 'p2.valor': '<b>€19.90</b> per month', 'p2.extra': 'no upfront cost, 6-month minimum',
    'p2.txt': 'The same service, but the kit is ours. When it is no longer needed, you give it back and we pass it on to another family.',
    'p3.h3': 'Care institutions and councils', 'p3.valor': '<b>Price per person</b>', 'p3.extra': 'with a discount from 10 homes',
    'p3.txt': 'A dashboard with everyone you look after, on-site installation and maintenance, and reports for the care team.',
    'p3.btn': 'Ask for a quote',
    'contacto.h2': 'Talk to us',
    'contacto.p': 'Do you have someone in the family who lives alone, or do you work at a care institution and want to try it with a few people? Write to us.',
    'contacto.hint': 'This is a school project: your message is saved in our database, but it is not sent by e-mail.',
    'contacto.nome': 'Name', 'contacto.tipo': 'You are writing as',
    'contacto.op1': 'Family member', 'contacto.op2': 'Care institution / care home', 'contacto.op3': 'Local council', 'contacto.op4': 'Other',
    'contacto.msg': 'Message', 'contacto.enviar': 'Send',
    'contacto.erro': 'Please fill in your name, a valid e-mail and the message.',
    'contacto.semServidor': 'The message could not be sent. Please try again later.',
    'contacto.ok': 'Thank you! We got your message and will reply soon.',
    'rodape.slogan': 'DISCREET SUPPORT FOR PEOPLE WHO LIVE ALONE',
    'rodape.produto': 'Product', 'rodape.ajuda': 'Help', 'rodape.cliente': 'Customer area',
    'rodape.nota': '© 2026 CasaAtenta · Internet of Things final project · CTeSP PWDAM. CasaAtenta is not a medical device and does not replace emergency services (112).',
    'nav.conta': 'My account',

    'login.titulo': 'Discreet support for people who live alone.',
    'login.l1': 'See that all is well, without calling all the time.',
    'login.l2': 'Get an alert when something is off.',
    'login.l3': 'No cameras and no wristbands.',
    'login.rodape': 'School project · CTeSP PWDAM',
    'login.voltar': '← Back to the website',
    'login.tabEntrar': 'Sign in', 'login.tabRegistar': 'Create account',
    'login.senha': 'Password', 'login.lembrar': 'Keep me signed in', 'login.entrar': 'Sign in',
    'login.nome': 'Full name', 'login.senhaNova': 'Password <span class="hint">(at least 8 characters)</span>',
    'login.aceito': 'I have read and accept the privacy policy (GDPR)', 'login.criar': 'Create account',
    'login.demo': 'Demo accounts', 'login.demoSenha': '(password: demo1234)',
    'login.ana': 'Ana · daughter<small>sees everything</small>', 'login.rui': 'Rui · neighbour<small>alerts only</small>', 'login.ipss': 'Care institution<small>alerts only</small>',
  },

  ERROS_EN: {
    'Indique o nome completo.': 'Please enter your full name.',
    'O e-mail não é válido.': 'The e-mail is not valid.',
    'A palavra-passe tem de ter pelo menos 8 caracteres.': 'The password must have at least 8 characters.',
    'Já existe uma conta com este e-mail.': 'There is already an account with this e-mail.',
    'E-mail ou palavra-passe errados.': 'Wrong e-mail or password.',
    'Preencha o e-mail e a palavra-passe.': 'Please fill in the e-mail and password.',
    'Tem de aceitar a política de privacidade.': 'You must accept the privacy policy.',
    'Sem ligação ao servidor. Confirme que o Apache e o MySQL estão ligados no XAMPP.': 'No connection to the server. Check that Apache and MySQL are running in XAMPP.',
    'Não foi possível ligar à base de dados. O MySQL está ligado no XAMPP e o ficheiro basedados.sql foi importado?': 'Could not connect to the database. Is MySQL running in XAMPP and was basedados.sql imported?',
  },

  t(chave, textoPT) { return this.atual === 'en' && this.EN[chave] ? this.EN[chave] : textoPT; },
  erro(textoPT) { return this.atual === 'en' && this.ERROS_EN[textoPT] ? this.ERROS_EN[textoPT] : textoPT; },

  aplicar() {
    const en = this.atual === 'en';
    document.documentElement.lang = this.atual;
    document.querySelectorAll('[data-t]').forEach(el => {
      if (el.dataset.pt === undefined) el.dataset.pt = el.innerHTML;
      const chave = el.dataset.t;
      if (en && this.EN[chave] === undefined) Debug.aviso('lingua', `falta a tradução de "${chave}"`);
      el.innerHTML = en && this.EN[chave] !== undefined ? this.EN[chave] : el.dataset.pt;
    });
    document.querySelectorAll('[data-lingua]').forEach(b => b.classList.toggle('on', b.dataset.lingua === this.atual));
    for (const f of this.aoMudar) f(this.atual);
  },

  mudar(lingua) {
    this.atual = lingua;
    localStorage.setItem(this.CHAVE, lingua);
    Debug.info('lingua', `língua: ${lingua}`);
    this.aplicar();
  },

  iniciar() {
    document.querySelectorAll('[data-lingua]').forEach(b => b.addEventListener('click', () => this.mudar(b.dataset.lingua)));
    this.aplicar();
  },
};
