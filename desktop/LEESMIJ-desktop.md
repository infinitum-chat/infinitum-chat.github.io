# Infinitum voor Windows (.exe) en Mac (.dmg)

De app is een eigen venster dat alleen https://infinitum-chat.github.io/ opent. De website wordt elke keer van GitHub geladen: publiceer je een nieuwe versie van de site, dan staat die meteen ook in de app. Je hoeft de app alleen opnieuw te bouwen als je het omhulsel zelf wilt aanpassen (bijvoorbeeld een nieuwe Electron-versie).

## Wat zit erin
- `desktop/` : de app zelf (Electron). Het adres staat in `desktop/app-config.json`.
- `.github/workflows/desktop-build.yml` : laat GitHub de .exe en .dmg bouwen (staat in dit pakket als map `github-workflow`).

## Let op: de map .github is onzichtbaar
Mappen die met een punt beginnen zijn op Mac (Cmd+Shift+.) en Windows (Beeld -> Verborgen items) standaard verborgen. Daarom staat het bestand in dit pakket in de gewone map `github-workflow`. Maak op GitHub zelf het bestand `.github/workflows/desktop-build.yml` aan (Add file -> Create new file, typ `.github/workflows/desktop-build.yml` als naam, plak de inhoud).

## Inloggen met Google (in je gewone browser)
Klik je in de app op "Inloggen met Google", dan opent `desktop-login.html` in je standaardbrowser. Na het inloggen stuurt de browser je terug naar de app via een `infinitum://`-link. Daarvoor moet de site ook bijgewerkt zijn naar de samengevoegde versie pb60 (map `website`). Zonder die update opent het inloggen nog in een venster in de app.

## Pop-outvenster bij bellen en locatie
- Het knopje bij bellen dat de gespreskaart in een los venster zet, werkt nu ook in de app: Electron heeft de Chrome-functie daarvoor niet, dus de app maakt zelf een klein altijd-bovenaan venster. Sluit je het hoofdvenster, dan gaat het pop-outvenster mee dicht.
- Locatie (kaart): de app staat locatie toe en gebruikt de locatiedienst van het systeem. Op de Mac vraagt macOS er zelf om. Kan het apparaat het niet (bv. Windows zonder locatieservice), dan meldt de app dat dit apparaat locatie niet ondersteunt. Er wordt nooit via het IP-adres gegokt. Windows: Instellingen, Privacy en beveiliging, Locatie.
- De titelbalk toont altijd alleen "Infinitum" en het installatiebestand heet `Infinitum-Setup-<versie>.exe`.

## Pop-out als los venster en streams
- Het pop-outvenster is een los venster met een eigen titelbalk en icoon. Het kan groter, kleiner en echt op volledig scherm (de knop "Volledig scherm" op de stream, of Esc om terug). In volledig scherm is het niet meer altijd bovenaan.
- Scherm delen heeft een nieuw keuzevenster (schermen en vensters apart). Geluid van je computer delen staat standaard uit. Windows kan Infinitum zelf niet uit dat geluid halen: staat het aan, dan hoort de ander ook zichzelf terug.

## Mac: microfoon blijft vragen
Op de Mac onthoudt macOS een toestemming alleen bij een app met een geldige handtekening. De build tekent de app daarom zelf opnieuw (`build/adhoc-sign.js`). Heb je een oudere versie al een keer toestemming gegeven (of geweigerd), dan staat die oude toestemming nog in macOS. Wis hem één keer in Terminal en start de nieuwe app daarna opnieuw:
```
tccutil reset Microphone nl.infinitum.desktop
tccutil reset Camera nl.infinitum.desktop
```
Sleep de app naar Programma's en start hem daar (niet vanuit de .dmg of Downloads). Heb je "Niet toestaan" gekozen, dan opent de app zelf Systeeminstellingen op de juiste plek.

## Installeren (eenmalig)
1. Pak de zip uit en kopieer de mappen `desktop` en `.github` in de hoofdmap van je repo `infinitum-chat.github.io` (naast je bestaande bestanden). Commit en push.
2. Eerst testen: GitHub -> tabblad **Actions** -> **Desktopapp bouwen** -> **Run workflow**. Na een paar minuten staan de .exe en .dmg onder die run bij **Artifacts**.
3. Echte uitgave: maak een tag en push die (het nummer moet gelijk zijn aan `version` in `desktop/package.json`, anders stopt de build met een melding):
   ```
   git tag desktop-v1.0.0
   git push origin desktop-v1.0.0
   ```
   GitHub bouwt alles en zet het openbaar onder **Releases**. Vanaf daar kunnen mensen de .exe en .dmg downloaden. Zet in deze repo verder geen andere Releases, want de updater pakt altijd de nieuwste.
4. Lokaal proberen kan ook: in de map `desktop` `npm install` en daarna `npm start`.

## Updates
- De website werkt zichzelf bij (alles wat je publiceert, nu v1.0.53).
- Windows: de app zoekt bij het starten een nieuwere uitgave in Releases, downloadt die en vraagt of je wilt herstarten.
- Mac: automatisch bijwerken kan alleen met een betaald Apple-certificaat. Zonder dat meldt de app dat er een nieuwe versie is en opent de downloadpagina.

## Waarschuwingen bij installeren (zonder certificaat)
- **Windows:** "Windows heeft uw pc beveiligd" -> Meer informatie -> Toch uitvoeren.
- **Mac:** rechtermuisklik op Infinitum -> Openen. Zegt de Mac dat de app "beschadigd" is, voer dan eenmalig uit in Terminal: `xattr -cr /Applications/Infinitum.app`
Die waarschuwingen verdwijnen alleen met een Apple Developer-account (€99 per jaar) en een Windows-codecertificaat.

## Wat werkt en wat nog niet
- Werkt (verwacht): inloggen met e-mail, chatten, bellen met microfoon en camera (op de Mac vraagt de app zelf toestemming), schermdelen via een eigen keuzevenster (op Windows met geluid), links openen in je gewone browser, rechtermuisknop (plakken, spelling, link/afbeelding), onthouden van venstergrootte, "Geen verbinding"-scherm dat vanzelf opnieuw probeert.
- Meldingen: gewone bureaubladmeldingen werken (Instellingen -> Meldingen) zolang de app draait; klik op een melding opent het gesprek. Echte pushmeldingen van Firebase werken niet in Electron; in de instellingen staat daar dat de browser ze niet ondersteunt.
- Inloggen met Google: de app meldt zich als gewone Chrome en opent het inlogvenster in de app. Google blokkeert dit soms toch; log dan in met e-mail.
- Niets hiervan heb ik kunnen draaien (geen internet in mijn omgeving): alleen de code is op fouten gecontroleerd. Test eerst de build uit stap 2 en probeer inloggen, bellen en schermdelen.


## Downloadnamen
De installers heten altijd `Infinitum-Setup.exe` en `Infinitum.dmg`, zodat de links in Admin -> Downloads (zie LEESMIJ-START.md) bij elke nieuwe uitgave blijven werken. De app opent direct `/web` (de app zelf, niet de homepage).
