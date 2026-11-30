# homeplan

## 1.1.1

### Patch Changes

- [#112](https://github.com/michaelkoelewijn91/Homeplan/pull/112) [`f1175f2`](https://github.com/michaelkoelewijn91/Homeplan/commit/f1175f27a85cec75b205d9f82d7e79a0eefa18ad) Thanks [@michaelkoelewijn91](https://github.com/michaelkoelewijn91)! - Stat-icons poppen in en bewegen mee bij een nieuwe waarde; getallen tellen soepel naar hun nieuwe waarde en tekst schuift in (tegels, sliders, detailvensters, kostenoverzicht en live schatting), met respect voor "minder beweging". De tegels bovenaan de woningscore blijven stil.

- [#109](https://github.com/michaelkoelewijn91/Homeplan/pull/109) [`77272fc`](https://github.com/michaelkoelewijn91/Homeplan/commit/77272fc9486ec0b26a464e78d7016b3118dd1632) Thanks [@michaelkoelewijn91](https://github.com/michaelkoelewijn91)! - Detailvenster op mobiel: inhoud weer netjes gecentreerd (venster schuift niet meer zijwaarts door de veegbare kaartenrij).

- [#111](https://github.com/michaelkoelewijn91/Homeplan/pull/111) [`b6c5151`](https://github.com/michaelkoelewijn91/Homeplan/commit/b6c5151d4394b36240b5035cf19cde0bcde63b41) Thanks [@michaelkoelewijn91](https://github.com/michaelkoelewijn91)! - Woningscore: alle detailvensters in stap 4 (glas, verwarming, ventilatie, koken, douche-wtw, zonnepanelen) in dezelfde vorm als isolatie: donkere samenvatting met kernwaarde en tegels, kaarten met illustratie en 'Onze aanname'.

## 1.1.0

### Minor Changes

- [#107](https://github.com/michaelkoelewijn91/Homeplan/pull/107) [`05783b1`](https://github.com/michaelkoelewijn91/Homeplan/commit/05783b1ee1021a9eaf98f39e9edd2c020af7f6fe) Thanks [@michaelkoelewijn91](https://github.com/michaelkoelewijn91)! - Woningscore: nieuw detailvenster per onderdeel met donkere samenvatting (Rc/U-waarde, niveaumeter, dikte, oppervlak), isolatiekaarten met een doorsnede op schaal en een melding met "Terug naar aanname" als je afwijkt.

## 1.0.7

### Patch Changes

- [#104](https://github.com/michaelkoelewijn91/Homeplan/pull/104) [`105c998`](https://github.com/michaelkoelewijn91/Homeplan/commit/105c99892e0f4f5c2ab3423d592e001d23bc49ef) Thanks [@michaelkoelewijn91](https://github.com/michaelkoelewijn91)! - Add the Hillegom tenant: its municipality config, logo and favicon, Worker envs and deploy scripts.
- Updated dependencies [[`105c998`](https://github.com/michaelkoelewijn91/Homeplan/commit/105c99892e0f4f5c2ab3423d592e001d23bc49ef)]:
  - @sustainability/tenants@1.2.0
  - @sustainability/model@1.0.5

## 1.0.6

### Patch Changes

- [#102](https://github.com/michaelkoelewijn91/Homeplan/pull/102) [`e81352a`](https://github.com/michaelkoelewijn91/Homeplan/commit/e81352a3aa2f45383ff9a12804b72a6f7229b23b) Thanks [@michaelkoelewijn91](https://github.com/michaelkoelewijn91)! - Remove the Zoeterwoude tenant: its municipality config, logo and favicon, Worker envs and deploy scripts.
- Updated dependencies [[`e81352a`](https://github.com/michaelkoelewijn91/Homeplan/commit/e81352a3aa2f45383ff9a12804b72a6f7229b23b)]:
  - @sustainability/tenants@1.1.0
  - @sustainability/model@1.0.4

## 1.0.5

### Patch Changes

- [#100](https://github.com/michaelkoelewijn91/Homeplan/pull/100) [`a3dbfc8`](https://github.com/michaelkoelewijn91/Homeplan/commit/a3dbfc8bac3c9ee5e7d5edaeee61fa5f30815f46) Thanks [@michaelkoelewijn91](https://github.com/michaelkoelewijn91)! - Stat tiles across the home scan get tenant-coloured icon badges and the Bouwperiode card style; zon-op-dak and cost summary follow the tenant colours.

## 1.0.4

### Patch Changes

- [#96](https://github.com/michaelkoelewijn91/Homeplan/pull/96) [`2d3b114`](https://github.com/michaelkoelewijn91/Homeplan/commit/2d3b114027e6cffb17fb951147f4546d41f683dc) Thanks [@michaelkoelewijn91](https://github.com/michaelkoelewijn91)! - Stap 2: Bouwperiode staat nu boven de woninggegevens als kaart in de tenantkleur met een tijdlijn van de bouwperiodes, en de woninggegevens zijn stat-tegels in een lichte tint van de tenantkleur.

## 1.0.3

### Patch Changes

- [#93](https://github.com/michaelkoelewijn91/Homeplan/pull/93) [`078f1f5`](https://github.com/michaelkoelewijn91/Homeplan/commit/078f1f5c93524c060980d68025e28eaf62248db0) Thanks [@michaelkoelewijn91](https://github.com/michaelkoelewijn91)! - Het aantal bewoners in de stap Huishouden staat standaard weer op 2 in plaats van 3.
- Updated dependencies [[`078f1f5`](https://github.com/michaelkoelewijn91/Homeplan/commit/078f1f5c93524c060980d68025e28eaf62248db0)]:
  - @sustainability/model@1.0.3

## 1.0.2

### Patch Changes

- [#89](https://github.com/michaelkoelewijn91/Homeplan/pull/89) [`e8330ea`](https://github.com/michaelkoelewijn91/Homeplan/commit/e8330ea43aa60378c47698bd14d4ac4fad829bc2) Thanks [@michaelkoelewijn91](https://github.com/michaelkoelewijn91)! - Het aantal bewoners in de stap Huishouden staat standaard weer op 3 in plaats van 2.

- [#91](https://github.com/michaelkoelewijn91/Homeplan/pull/91) [`6c30819`](https://github.com/michaelkoelewijn91/Homeplan/commit/6c30819d6fcf8bc5e3001753912c44fd13620507) Thanks [@michaelkoelewijn91](https://github.com/michaelkoelewijn91)! - Every response (pages, `/api` and static assets) now carries an `x-app-version` header with the app version.
- Updated dependencies [[`e8330ea`](https://github.com/michaelkoelewijn91/Homeplan/commit/e8330ea43aa60378c47698bd14d4ac4fad829bc2)]:
  - @sustainability/model@1.0.2

## 1.0.1

### Patch Changes

- [#84](https://github.com/michaelkoelewijn91/Homeplan/pull/84) [`b6adc2b`](https://github.com/michaelkoelewijn91/Homeplan/commit/b6adc2ba6956510de48b75efb92bbfa98be9ef57) Thanks [@michaelkoelewijn91](https://github.com/michaelkoelewijn91)! - Het aantal bewoners in de stap Huishouden staat standaard op 2 in plaats van 3.

- [#81](https://github.com/michaelkoelewijn91/Homeplan/pull/81) [`f0c8532`](https://github.com/michaelkoelewijn91/Homeplan/commit/f0c85328ded649b69bf33b5dee7e70f2681a18f6) Thanks [@michaelkoelewijn91](https://github.com/michaelkoelewijn91)! - Nieuwe kop op de adresstap: "Zie wat er aan jouw woning beter kan."
- Updated dependencies [[`b6adc2b`](https://github.com/michaelkoelewijn91/Homeplan/commit/b6adc2ba6956510de48b75efb92bbfa98be9ef57)]:
  - @sustainability/model@1.0.1
