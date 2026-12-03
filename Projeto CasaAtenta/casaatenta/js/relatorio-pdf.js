const RelatorioPDF = {
  A4: { w: 595, h: 842 },
  MARGEM: 50,
  CORES: {
    navy: [0.09, 0.192, 0.247], amber: [0.949, 0.651, 0.165], muted: [0.365, 0.42, 0.459],
    linha: [0.902, 0.878, 0.839], verde: [0.184, 0.541, 0.341], vermelho: [0.784, 0.259, 0.231],
  },
  WINANSI: { '€': 0x80, '…': 0x85, '•': 0x95, '–': 0x96, '—': 0x97, '‘': 0x91, '’': 0x92, '“': 0x93, '”': 0x94 },

  ops: [],

  texto(s) {
    let out = '';
    for (const ch of String(s)) {
      let c = this.WINANSI[ch] ?? ch.charCodeAt(0);
      if (c > 255) c = 63;
      const x = String.fromCharCode(c);
      out += (x === '(' || x === ')' || x === '\\') ? '\\' + x : x;
    }
    return out;
  },
  cor(c, contorno) { return c.map(v => v.toFixed(3)).join(' ') + (contorno ? ' RG' : ' rg'); },
  escrever(x, y, txt, { tam = 10, negrito = false, cor = this.CORES.navy } = {}) {
    this.ops.push(`BT /${negrito ? 'F2' : 'F1'} ${tam} Tf ${this.cor(cor)} ${x.toFixed(1)} ${(this.A4.h - y).toFixed(1)} Td (${this.texto(txt)}) Tj ET`);
  },
  retangulo(x, y, w, h, cor) {
    this.ops.push(`${this.cor(cor)} ${x.toFixed(1)} ${(this.A4.h - y - h).toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)} re f`);
  },
  linha(x1, y1, x2, y2, cor, espessura = 0.6) {
    this.ops.push(`${this.cor(cor, true)} ${espessura} w ${x1.toFixed(1)} ${(this.A4.h - y1).toFixed(1)} m ${x2.toFixed(1)} ${(this.A4.h - y2).toFixed(1)} l S`);
  },
  partir(txt, tam, largura) {
    const max = Math.floor(largura / (tam * 0.5));
    const linhas = []; let atual = '';
    for (const p of String(txt).split(' ')) {
      if ((atual + ' ' + p).trim().length > max) { linhas.push(atual); atual = p; } else atual = (atual + ' ' + p).trim();
    }
    if (atual) linhas.push(atual);
    return linhas;
  },

  infoJPEG(b) {
    let i = 2;
    while (i + 9 < b.length) {
      if (b[i] !== 0xFF) return null;
      const m = b[i + 1], len = (b[i + 2] << 8) | b[i + 3];
      if (m >= 0xC0 && m <= 0xCF && m !== 0xC4 && m !== 0xC8 && m !== 0xCC) {
        return { h: (b[i + 5] << 8) | b[i + 6], w: (b[i + 7] << 8) | b[i + 8], comp: b[i + 9] };
      }
      i += 2 + len;
    }
    return null;
  },
  async carregarLogo() {
    try {
      const r = await fetch('img/logotipo.jpg');
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const dados = new Uint8Array(await r.arrayBuffer());
      const info = this.infoJPEG(dados);
      if (!info) throw new Error('JPEG sem informação de tamanho');
      return { dados, ...info };
    } catch (e) {
      Debug.aviso('pdf', `logótipo não incluído (${e.message}), a usar o nome em texto`);
      return null;
    }
  },

  desenhar(d, logo) {
    const C = this.CORES, M = this.MARGEM, largura = this.A4.w - 2 * M;
    this.ops = [];
    let y = 48;

    let xTexto = M + 130;
    if (logo) {
      const lw = 112, lh = lw * logo.h / logo.w;
      this.ops.push(`q ${lw} 0 0 ${lh.toFixed(1)} ${M} ${(this.A4.h - y - lh).toFixed(1)} cm /Im1 Do Q`);
    } else {
      this.escrever(M, y + 30, 'Casa', { tam: 20, negrito: true, cor: C.navy });
      this.escrever(M + 48, y + 30, 'Atenta', { tam: 20, negrito: true, cor: C.amber });
    }
    this.escrever(xTexto, y + 18, d.titulo, { tam: 17, negrito: true });
    this.escrever(xTexto, y + 36, d.info, { tam: 10, cor: C.muted });
    this.escrever(xTexto, y + 51, d.gerado, { tam: 9, cor: C.muted });
    y += 74;
    this.linha(M, y, M + largura, y, C.amber, 2);
    y += 30;

    const titulo = (t, sub) => {
      this.escrever(M, y, t, { tam: 13, negrito: true }); y += 15;
      if (sub) { this.escrever(M, y, sub, { tam: 9, cor: C.muted }); y += 18; } else y += 4;
    };

    if (!d.semDados) {
      titulo(d.flagsTitulo, d.sub);
      if (d.flags.length) d.flags.forEach(f => { this.escrever(M + 4, y, '•  ' + f, { tam: 10.5 }); y += 16; });
      else { this.escrever(M, y, d.semFlags, { tam: 10, cor: C.muted }); y += 16; }
      y += 18;
    } else {
      titulo(d.tabelaTitulo, d.sub);
      this.escrever(M, y, d.semDados, { tam: 10, cor: C.muted }); y += 34;
    }

    titulo(d.graficoTitulo, d.graficoSub);
    const gx = M + 18, gw = largura - 18, gh = 120, gTopo = y;
    const max = Math.max(4, ...d.serie.map(s => s.noites || 0));
    const gy = v => gTopo + gh - gh * v / max;
    for (let v = 0; v <= max; v++) {
      this.linha(gx, gy(v), gx + gw, gy(v), C.linha, 0.5);
      if (v % 2 === 0) this.escrever(M + 4, gy(v) + 3, String(v), { tam: 7, cor: C.muted });
    }
    const bw = gw / d.serie.length;
    d.serie.forEach((s, i) => {
      const x0 = gx + i * bw;
      if (s.noites != null) {
        this.retangulo(x0 + 4, gy(s.noites), bw - 8, gTopo + gh - gy(s.noites), C.navy);
        this.retangulo(x0 + 4, gy(s.luz), (bw - 8) / 2.5, gTopo + gh - gy(s.luz), C.amber);
      }
      this.escrever(x0 + bw / 2 - s.rotulo.length * 1.8, gTopo + gh + 12, s.rotulo, { tam: 7, cor: C.muted });
    });
    y = gTopo + gh + 28;
    this.retangulo(M, y - 7, 8, 8, C.navy); this.escrever(M + 12, y, d.legenda[0], { tam: 8.5, cor: C.muted });
    const x2 = M + 30 + d.legenda[0].length * 4.4;
    this.retangulo(x2, y - 7, 8, 8, C.amber); this.escrever(x2 + 12, y, d.legenda[1], { tam: 8.5, cor: C.muted });
    y += 34;

    if (!d.semDados) {
      titulo(d.tabelaTitulo, null);
      const col = [M, M + 270, M + 355, M + 440];
      d.cabecalhos.forEach((h, i) => this.escrever(col[i], y, h, { tam: 9, negrito: true, cor: C.muted }));
      y += 7; this.linha(M, y, M + largura, y, C.linha, 0.8); y += 15;
      d.linhas.forEach(l => {
        this.escrever(col[0], y, l.nome, { tam: 10 });
        this.escrever(col[1], y, l.cur, { tam: 10, negrito: true });
        this.escrever(col[2], y, l.prev, { tam: 10, cor: C.muted });
        const corVar = l.cls === 'up' ? C.verde : l.cls === 'down' ? C.vermelho : C.muted;
        this.escrever(col[3], y, l.chg.replace(/[▲▼]\s?/g, ''), { tam: 10, negrito: l.cls !== 'neutral', cor: corVar });
        y += 7; this.linha(M, y, M + largura, y, C.linha, 0.4); y += 14;
      });
    }

    const linhasNota = this.partir(d.nota, 8, largura);
    let yn = this.A4.h - 40 - linhasNota.length * 11;
    this.linha(M, yn - 12, M + largura, yn - 12, C.linha, 0.6);
    linhasNota.forEach(t => { this.escrever(M, yn, t, { tam: 8, cor: C.muted }); yn += 11; });

    return this.ops.join('\n');
  },

  montar(conteudo, logo) {
    const bytes = s => { const a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i) & 255; return a; };
    const objetos = [];
    objetos[1] = [bytes('<< /Type /Catalog /Pages 2 0 R >>')];
    objetos[2] = [bytes('<< /Type /Pages /Kids [3 0 R] /Count 1 >>')];
    const imagem = logo ? ' /XObject << /Im1 7 0 R >>' : '';
    objetos[3] = [bytes(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${this.A4.w} ${this.A4.h}] /Resources << /Font << /F1 5 0 R /F2 6 0 R >>${imagem} >> /Contents 4 0 R >>`)];
    const c = bytes(conteudo);
    objetos[4] = [bytes(`<< /Length ${c.length} >>\nstream\n`), c, bytes('\nendstream')];
    objetos[5] = [bytes('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>')];
    objetos[6] = [bytes('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>')];
    if (logo) {
      const espaco = logo.comp === 1 ? '/DeviceGray' : logo.comp === 4 ? '/DeviceCMYK' : '/DeviceRGB';
      objetos[7] = [bytes(`<< /Type /XObject /Subtype /Image /Width ${logo.w} /Height ${logo.h} /ColorSpace ${espaco} /BitsPerComponent 8 /Filter /DCTDecode /Length ${logo.dados.length} >>\nstream\n`), logo.dados, bytes('\nendstream')];
    }

    const partes = [bytes('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n')];
    let pos = partes[0].length;
    const posicoes = [];
    for (let n = 1; n < objetos.length; n++) {
      posicoes[n] = pos;
      for (const p of [bytes(`${n} 0 obj\n`), ...objetos[n], bytes('\nendobj\n')]) { partes.push(p); pos += p.length; }
    }
    let xref = `xref\n0 ${objetos.length}\n0000000000 65535 f \n`;
    for (let n = 1; n < objetos.length; n++) xref += String(posicoes[n]).padStart(10, '0') + ' 00000 n \n';
    xref += `trailer\n<< /Size ${objetos.length} /Root 1 0 R >>\nstartxref\n${pos}\n%%EOF\n`;
    partes.push(bytes(xref));
    return new Blob(partes, { type: 'application/pdf' });
  },

  async descarregar(dados, nomeFicheiro) {
    const logo = await this.carregarLogo();
    const blob = this.montar(this.desenhar(dados, logo), logo);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = nomeFicheiro + '.pdf';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    Debug.info('pdf', `relatório descarregado: ${nomeFicheiro}.pdf (${Math.round(blob.size / 1024)} KB${logo ? ', com logótipo' : ''})`);
    return blob;
  },
};
