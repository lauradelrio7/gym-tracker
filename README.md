# Gym Tracker

Aplicació personal per registrar entrenaments, amb interfície en català i disseny pensat per al mòbil. HTML, CSS i JavaScript estàndard: sense frameworks, npm, servidor d’aplicació ni base de dades.

## Executar en local

Obre `index.html` per explorar l’aplicació. Per tenir un origen estable per a localStorage i provar el mode sense connexió, serveix la carpeta amb un servidor estàtic, per exemple l’extensió Live Server de VS Code. Si tens Python instal·lat:

```sh
python -m http.server 8000
```

Visita `http://localhost:8000`. Mantén el mateix navegador, origen i port per accedir a les mateixes dades. No cal instal·lar dependències del projecte.

## Fitxers

- `index.html`: estructura, navegació i diàleg de confirmació.
- `styles.css`: disseny responsive, targetes i controls tàctils.
- `data.js`: rutines, objectius de cada sèrie i referències inicials.
- `storage.js`: persistència i validació de dades i còpies.
- `app.js`: registre, historial, progrés SVG, recomanacions i còpies de seguretat.
- `manifest.webmanifest`, `icon.svg`: nom, icona i obertura independent des de la pantalla d’inici quan el navegador ho permet.
- `sw.js`: memòria cau per utilitzar l’aplicació sense connexió després de la primera visita amb HTTPS o localhost.
- `tests/`: proves de navegador sense dependències, amb emmagatzematge simulat separat de les dades personals.

## Funcionament

Selecciona Cama 1, Empenta, Cama 2 o Tracció. Els camps comencen en blanc; les dades anteriors es mostren com a referència. Es permeten pesos de 0 kg i decimals com 1,25 i 17,5 (el separador del teclat depèn del navegador). Els botons +/− utilitzen l’increment configurable; toca el valor per editar-lo directament. Els valors escrits poden tenir dues xifres decimals. Els exercicis pendents de substituir no tenen sèries obligatòries.

Selecciona el RIR amb un toc: 0, 1, 2, 3 o 4+. El contorn verd i el punt indiquen l’objectiu; el fons fosc indica la selecció real. 4+ desa el valor 4 com a límit inferior conservador. Les dades anteriors amb RIR superior a 4 es conserven. Quan pes, repeticions i RIR són vàlids, la sèrie es marca com a completada. Pots desmarcar-la o tornar-la a marcar amb ✓. La marca serveix per seguir l’entrenament; finalitzar requereix dades vàlides a totes les sèries actives. La barra inferior mostra les sèries marcades i el botó de finalitzar, i substitueix la navegació habitual mentre registres l’entrenament.

Pots deixar exercicis sencers en blanc o buidar-los amb «Avui no el faig». Cal completar les sèries dels exercicis que registres i fer-ne almenys un. El resum i l’historial mostren els exercicis fets del total disponible, sense comptar els pendents de substituir. Els omesos apareixen com a «No fet aquest dia» i no alteren el progrés. Els pesos poden ser zero; també es poden registrar zero repeticions si una sèrie ha fallat. Les referències inicials no compten com a sessions ni rècords. Els exercicis compartits entre rutines comparteixen historial.

La doble progressió utilitza l’última sessió: només recomana augmentar pes si **totes** les sèries arriben al màxim del rang amb el RIR prescrit o superior. En altres casos recomana mantenir el pes i millorar repeticions o RIR. Si hi ha sèries per sota del mínim en dues sessions consecutives, suggereix considerar una reducció. No modifica automàticament el pes. Els gràfics mostren el pes màxim i les repeticions màximes de cada sessió, independentment; les sèries detallades permeten comparar-los amb context.

## Emmagatzematge i còpies

Tot es desa a `localStorage`, clau `gym-tracker-v1`, amb versió d’esquema 1: sessions, configuració i esborrany en curs. L’esborrany es desa a cada canvi, incloent les marques de sèries completades, i es recupera des de l’inici. Els identificadors interns de rutines i exercicis es mantenen: els noms en català no alteren l’historial. Les còpies i els esborranys anteriors sense marques de sèries continuen sent compatibles. Abans de sortir d’un entrenament es demana confirmació; el navegador gestiona l’avís de tancar/refrescar i pot no mostrar-lo en alguns mòbils.

No hi ha compte ni sincronització. Les dades són pròpies del navegador i origen; es poden perdre si s’esborren dades del navegador, s’utilitza mode privat o es canvia de dispositiu. Exporta periòdicament un JSON des de **Configuració / Dades**. La importació valida estructura, rutines, sèries, identificadors i valors abans de demanar confirmació per substituir les dades. Límit: 20 MB i 20.000 sessions. Si les dades locals estan corruptes, l’aplicació les conserva i bloqueja les escriptures fins a restaurar una còpia vàlida. Un canvi des d’una altra pestanya bloqueja escriptures per evitar sobreescriure dades recents; recarrega per continuar.

## Publicar a GitHub Pages

1. Puja aquests fitxers a un repositori de GitHub, amb `index.html` a l’arrel.
2. A la configuració de Pages del repositori, selecciona publicació des d’una branca, la teva branca principal i la carpeta arrel.
3. Desa la configuració i espera que es publiqui el lloc.
4. Obre l’adreça del lloc al mòbil i utilitza l’opció del navegador per afegir-lo a la pantalla d’inici.

Totes les rutes són relatives i les pantalles utilitzen fragments `#`, de manera que funciona també sota `/nom-del-repositori/` sense configurar redireccions. GitHub Pages aporta HTTPS. La instal·lació i la icona de pantalla d’inici depenen del navegador; alguns navegadors mòbils poden no utilitzar la icona SVG. El primer ús necessita connexió. Quan actualitzis els recursos, incrementa el nom de la memòria cau de `sw.js`; tanca totes les pestanyes de l’aplicació i torna a obrir-la per activar el nou worker.

## Proves

Obre `tests/index.html` amb el servidor local. Les proves utilitzen emmagatzematge en memòria i no modifiquen els entrenaments personals. Cobreixen rutines, sèries opcionals, decimals, zero, validació, persistència, confirmacions, historial, progressió, importació i eliminació. El resultat apareix a la part superior.

A Windows amb Edge també pots executar `powershell -NoProfile -ExecutionPolicy Bypass -File tests/browser-check.ps1` per comprovar la disposició a 320, 390, 768 i 1280 px. Utilitza un perfil separat dins de `.test-browser-layout/` (ignorat per Git) i hi deixa les mesures i una captura a 390 px. Comprova controls d’almenys 44 × 44 px, absència de desbordament, espai sota la barra fixa i recuperació de l’esborrany després d’una recàrrega real.

Comprovacions manuals recomanades abans d’utilitzar-la habitualment: completar una sessió al teu telèfon, exportar/restaurar una còpia, tancar i reprendre un esborrany i provar el mode avió després d’una primera visita. La instal·lació a la pantalla d’inici i el mode sense connexió s’han de comprovar al dispositiu final.
