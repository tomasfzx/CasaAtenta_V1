# CasaAtenta

Projeto final de IoT (CTeSP PWDAM). Sistema de sensores discretos que aprende a rotina de quem vive sozinho e avisa a família quando algo não está normal.

Os sensores são simulados no browser. O servidor é feito em PHP com base de dados MySQL.

## Como abrir

1. Copiar a pasta `casaatenta` para `C:\xampp\htdocs\`.
2. No XAMPP, ligar o **Apache** e o **MySQL**.
3. Em `http://localhost/phpmyadmin`, importar o ficheiro `basedados.sql`.
4. Abrir `http://localhost/casaatenta/`.

## Contas de teste

Palavra-passe: `demo1234`

| E-mail | Quem é | Vê |
|---|---|---|
| ana@casaatenta.pt | Filha | tudo |
| rui@casaatenta.pt | Vizinho | só alertas |
| ipss@casaatenta.pt | Instituição | só alertas |

## Pastas e ficheiros

| | |
|---|---|
| `index.html` | Site |
| `login.html` | Entrar e criar conta |
| `plataforma.html` | Área de cliente e simulador |
| `api/` | Ficheiros PHP (login, casas, contactos, alertas...) |
| `basedados.sql` | Tabelas e dados de teste |
| `js/casa.js` | Pessoa e sensores simulados |
| `js/gateway.js` | Regras, luz noturna e aprendizagem da rotina |
| `js/dados.js` | Recebe os dados do gateway e envia para o PHP |
| `js/plataforma.js` | Interface da área de cliente |
| `css/` | Estilos |

Para ver os logs: abrir a plataforma com `?debug=1` e a consola do browser (F12).
