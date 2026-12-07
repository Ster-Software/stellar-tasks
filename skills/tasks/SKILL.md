---
name: tasks
description: Beheer het lokale taken- en bugbord in Stellar met taken, statussen, prioriteiten, labels, subtaken en reacties. Gebruik bij /tasks, $tasks of een verzoek om het Stellar-takenbord te bekijken of bij te werken.
---

De Taken-extensie bewaart per project het bord in `.stellar/tasks.json`. De zijbalk en het Taken-paneel tonen dezelfde gegevens als de MCP-tools.

Gebruik `tasks_board` voor het bord, `tasks_list` om te zoeken en `tasks_get` voor details. `tasks_create` maakt taken; `tasks_update` neemt een `id` en `patch` met uitsluitend de te wijzigen velden. Er zijn vier vaste kolommen: `backlog`, `todo`, `in_progress` en `done`. De kolommen zijn niet beheersbaar. Prioriteiten zijn `none`, `low`, `medium`, `high`, `urgent`; typen `task`, `bug`, `idea`.

Een subtaak heeft `parentId`; `null` maakt hem los. Het opslaan van een taak start geen agent. `tasks_comment` voegt een reactie toe. `tasks_delete` verwijdert een taak inclusief reacties, maar weigert zolang er subtaken zijn.

Klikken op een kaart opent de infopopup; **…** in de header opent het wijzigmenu met submenus. **+** vraagt de naam via een invoerprompt. Type (taak/bug/idee) kies je met radiokaarten in het submenu. Nieuwe taken krijgen automatisch de beschikbare GitHub CLI-gebruiker als `createdBy`; die maker is alleen-lezen. Zonder GitHub-login blijft die onbekend.

Het wijzigmenu slaat elke keuze direct op. Tekstwijzigingen gaan via invoerprompts, niet via inlinevelden. Nieuwe taken maak je via het bordmenu of de plus bij een kolom; de filterknop zit in het zoekveld.

`tasks_move` verplaatst een taak naar `status` en bewaart de volgorde. Met `beforeId` komt hij vóór die taak in dezelfde doelkolom; zonder `beforeId` of met `null` komt hij onderaan. Het bord toont tijdens slepen een kaartvormige placeholder en schuift de overige kaarten geanimeerd op. Opslaan gebeurt bij loslaten; Escape en loslaten buiten het bord annuleren de preview. De topbar bevat zoeken, type- en prioriteitsfilters, vernieuwen, nieuwe taak en bordopties.

Gebruik de gelezen `revision` bij bijwerken en verwijderen om tussentijdse wijzigingen niet te overschrijven. Bij een conflict lees je de taak opnieuw en pas je de wijziging toe op de actuele gegevens. Het bord hoort bij het project van het aanroepende venster. Een ontbrekend project of beschadigd bestand geeft een fout; beschadigde data worden niet stilzwijgend vervangen.
