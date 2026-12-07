# Taken voor Stellar

Lokaal taken- en bugbord per project. Open via de activiteitenbalk **Taken** of het commando **Taken: bord openen**.

- Backlog, Te doen, Bezig en Klaar, met versleepbare kaarten en een bewaarde volgorde binnen elke kolom.
- Een compacte topbar zoals de browser: vernieuwen links, het zoekveld in het midden en bordopties rechts.
- De kolomheaders staan boven het verticale scrollgedeelte; bij scrollen verschijnt een scheidingslijn. Horizontaal blijven headers en taken uitgelijnd.
- De filterknop zit in het zoekveld. Nieuwe taken maak je via **…** of de plus bij een kolom; de toolbar heeft geen extra plus.
- Kolommen zijn minimaal 290 px breed. Het type staat naast het taaknummer, en subtaken/reacties hebben een eigen regel op de kaart.
- Vernieuwen geeft bij succes een toast. Zoeken is compact; er is geen aparte filtermeldingsbalk.
- Vier vaste kolommen: Backlog (cirkel met drie puntjes), Te doen (lege cirkel), Bezig en Klaar. Kolombeheer is niet beschikbaar. Taken uit vroegere eigen kolommen worden behouden in Backlog, of in Klaar als hun oude kolom als afgerond was gemarkeerd.
- Tijdens slepen schuift een kaartvormige placeholder direct mee in de lijst. Andere kaarten bewegen kort naar hun nieuwe positie. Opslaan gebeurt pas bij loslaten; Escape en loslaten buiten het bord annuleren. De animatie respecteert de voorkeur voor minder beweging.
- Een rustig bord zonder dubbele titel, buitenste padding of eigen paneelachtergrond. Subtiele lijnen scheiden de kolommen; kaarten hebben een eigen achtergrond en een subtiele hoverkleur.
- Een klik op een kaart opent de infopopup. De knop **…** in de header opent het wijzigmenu met submenus voor de eigenschappen. Taak, bug en idee kies je met radiokaarten.
- Elke wijziging wordt direct opgeslagen; het menu heeft geen Annuleren/Opslaan-knoppen. Naam, omschrijving, labels en reacties worden via Stellars invoerprompts bewerkt. Bij een mislukte wijziging verschijnt een foutmelding.
- **+** vraagt de naam via Stellars eigen invoerprompt en opent daarna de infopopup. Een omschrijving voeg je toe via het wijzigmenu.
- Nieuwe kaarten bewaren de maker van de aangemelde GitHub CLI-gebruiker, inclusief avatar. Zonder GitHub CLI of login blijft de maker onbekend. Bestaande kaarten krijgen niet achteraf een verzonnen maker. Het profiel wordt vijf minuten gecachet; tokens worden niet door de extensie gelezen of opgeslagen.
- Taakdetails, prioriteiten, labels, subtaken en reacties.
- **Reageren** bij Reacties in de infopopup opent een invoerprompt. Nieuwe reacties bewaren hun eigen GitHub-gebruiker en tonen diens naam en avatar, ook in het wijzigmenu. Bestaande reacties houden een onbekende auteur.
- MCP-tools: `tasks_board`, `tasks_list`, `tasks_get`, `tasks_create`, `tasks_update`, `tasks_move`, `tasks_comment`, `tasks_delete`.
- Opslag in `<project>/.stellar/tasks.json`, aangemaakt bij de eerste wijziging.

Koppel deze map via Stellar → Extensies → Map koppelen. Geen npm-afhankelijkheden of eigen server nodig. De code draait in één extensieproces dat alle vensters bedient. Wijzigingen worden uit het actuele bestand gelezen en atomair opgeslagen. De revisiecontrole beschermt tegen verouderde wijzigingen vanuit chats en het paneel. Gelijktijdig schrijven vanuit meerdere Stellar-appinstanties of externe editors wordt niet vergrendeld.

Het bestand kan mee in Git als `.stellar` niet genegeerd wordt; dit geeft versiebeheer, geen automatische samenwerking of synchronisatie. Herlaad het bord na het oplossen van Git-conflicten.

`npm test` controleert opslag, projectisolatie, revisieconflicten, ongeldige invoer en subtaken.

`node scripts/check-ui.mjs` test de invoerprompt, infopopup, het wijzigmenu, submenus, radiokaarten, subtaken, opslag en echte muisdrags in een apart Stellar-venster met een tijdelijk project en profiel. Dit vereist een gebouwde Stellar-checkout naast deze map (of `STELLAR_SOURCE`). Screenshots staan in `design/implemented-board.png` en `design/implemented-menu.png`.
