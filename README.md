# SOFT-BANK-

Landing page demonstrativa para uma marca fictícia de maquininhas de cartão.
O terminal e o app são maquetes; saldos e taxas são ilustrativos.
Não há contas, pagamentos, contratação ou coleta de dados.

```sh
python3 -m http.server 8080 --bind 127.0.0.1
```

Abra <http://127.0.0.1:8080/soft_bank_premium.html>. Não é necessário build
nem acesso a CDNs. A página funciona sem JavaScript e mantém a maquete
estática sem WebGL 2 ou com a preferência por movimento reduzido.

Em navegadores compatíveis, o terminal em 3D é carregado ao rolar até a
maquete ou mover o ponteiro sobre ela. A versão local do Three.js 0.187.0
foi empacotada com esbuild a partir de `src/Three.js`, usando os símbolos
importados por `assets/terminal.js`. Licença: [MIT](assets/vendor/three.LICENSE.txt).
