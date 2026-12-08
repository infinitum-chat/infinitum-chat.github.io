/* Changelog van de homepage. Nieuwste bovenaan. Voeg een blok toe bovenaan de lijst om een nieuwe versie te tonen.
   tag: 'nieuw' | 'verbeterd' | 'fix' */
export const CHANGELOG = [
  { v: 'v2.2.2', title: 'Infinitum 2.2.2', items: [
    { tag: 'verbeterd', t: 'Een server maken doe je nu met het plusje achter je servers, net als bij Discord. De grote knop onderaan is weg.' },
  ] },
  { v: 'v2.2.1', title: 'Infinitum 2.2.1', items: [
    { tag: 'fix', t: 'Ophangen en weer terugkomen in een gesprek lukt nu elke keer. Vanaf de tweede keer bleef het eerder soms hangen op verbinden.' },
    { tag: 'verbeterd', t: 'Het groene randje om de ander als die praat, staat er nu altijd.' },
    { tag: 'verbeterd', t: 'Net als bij Discord: hangt de ander op, dan verdwijnt die uit het gesprek. Komt die terug, dan staat die er meteen weer bij.' },
    { tag: 'nieuw', t: 'In een gesprek zie je nu ook bij jezelf wat je luistert.' },
    { tag: 'nieuw', t: 'Gesprekken hebben nu dezelfde geluidjes als spraakkanalen: als iemand binnenkomt of weggaat, begint of stopt met scherm delen, en als je je microfoon dempt of aanzet.' },
  ] },
  { v: 'v2.2.0', title: 'Infinitum 2.2.0', items: [
    { tag: 'nieuw', t: 'Maak je een server, dan ga je akkoord dat ons team je server mag controleren op de veiligheidsregels. Heb je al een server, dan krijg je die vraag één keer als je hem opent.' },
    { tag: 'nieuw', t: 'Controleert ons team je server, dan krijg je daar een melding van.' },
    { tag: 'nieuw', t: 'Luistert er iemand van ons team mee in een spraakkanaal, dan zie je een balk en "Moderator" in de lijst, en je krijgt een melding. Dat duurt hooguit 15 minuten.' },
    { tag: 'verbeterd', t: 'Bij een nieuwe post in een ideeënkanaal of een nieuw ticket staat er nu een wit streepje bij het kanaal, net als bij een nieuw bericht.' },
    { tag: 'verbeterd', t: 'Ons team kan servers beter controleren en berichten die de regels breken verwijderen.' },
  ] },
  { v: 'v2.1.0', title: 'Infinitum 2.1.0', items: [
    { tag: 'nieuw', t: 'Bestanden versturen in DM\'s en servers: muziek, video, documenten, zip-bestanden en meer. Kies Bestand uploaden in het plusje naast de typbalk. Met Infinitum+ tot 10 MB per bestand, met Prime tot 20 MB.' },
    { tag: 'nieuw', t: 'Net als bij Discord: sleep foto\'s en bestanden naar het gesprek of plak ze met Ctrl+V. Ze staan eerst als bijlage boven de typbalk, zodat je er nog tekst bij kunt typen of ze weg kunt halen voordat je verstuurt.' },
    { tag: 'nieuw', t: 'Muziek en video die iemand stuurt, kun je meteen in de chat afspelen, zonder eerst te downloaden.' },
    { tag: 'nieuw', t: 'Download je een bestand, dan krijgt het gewoon de naam die het had toen het verstuurd werd.' },
    { tag: 'nieuw', t: 'Bestanden die gevaarlijk kunnen zijn (zoals programma\'s en scripts) krijgen een waarschuwing voordat je ze downloadt.' },
    { tag: 'nieuw', t: 'Verstuurde bestanden worden na 3 dagen vanzelf verwijderd. Op het kaartje zie je hoe lang een bestand nog blijft.' },
    { tag: 'verbeterd', t: 'Linkvoorbeelden werken nu net als bij Discord bij veel meer websites, ook bij X (Twitter), TikTok, Spotify, SoundCloud, Vimeo en Reddit.' },
    { tag: 'fix', t: 'Bij sommige links bleef het voorbeeld weg, ook als de website het wel ondersteunt. Dat is opgelost.' },
    { tag: 'verbeterd', t: 'Ons team kan verstuurde bestanden beter beheren, zodat er geen ongepaste of gevaarlijke bestanden blijven staan.' },
  ] },
  { v: 'v2.0.4', title: 'Infinitum 2.0.4', items: [
    { tag: 'verbeterd', t: 'Het beheerpaneel van ons team is vernieuwd: overzichtelijker, sneller en beter beveiligd.' },
    { tag: 'verbeterd', t: 'Meldingen die je bij ons doet, worden sneller en zorgvuldiger afgehandeld.' },
  ] },
  { v: 'v2.0.3', title: 'Infinitum 2.0.3', items: [
    { tag: 'nieuw', t: 'Bellen zoals Discord: zit je in een gesprek of spraakkanaal, dan staat onderin de zijbalk een klein balkje met wie je verbonden bent, een dempknop en een ophangknop. Klik op de naam om meteen naar het gesprek te gaan. Het versleepbare kaartje is weg.' },
    { tag: 'nieuw', t: 'Ga je naar de chat met degene met wie je belt, dan staat het gesprek bovenin de chat (de helft) met alle knoppen. Daaronder kun je gewoon verder chatten.' },
    { tag: 'nieuw', t: 'Deelt iemand zijn scherm, dan staat de stream groot links en staan jullie twee rechts ernaast.' },
    { tag: 'nieuw', t: 'Op de telefoon staat het balkje van je gesprek bovenaan als je in een andere chat zit.' },
    { tag: 'nieuw', t: 'Hangt de ander op, dan blijf jij nog 5 minuten in het gesprek. De ander kan terugkomen met Deelnemen in de chat of de belknop. Je scherm blijft gewoon gedeeld.' },
    { tag: 'nieuw', t: 'Gesprekken staan nu als regel in de DM: hoe lang jullie belden, of dat het een gemiste oproep was.' },
    { tag: 'verbeterd', t: 'Staat een gesprek in een los venster, dan staat er op de pagina geen extra kaartje meer, alleen het balkje in de zijbalk.' },
    { tag: 'verbeterd', t: 'Vrienden uitnodigen voor een server of spraakkanaal heeft een nieuw menu: met een zoekveld, wie je het laatst sprak bovenaan en wie al in de server zit onderaan.' },
    { tag: 'fix', t: 'Iemand uitnodigen voor een server of spraakkanaal gaf de fout "resource wasn\'t found". Dat werkt weer.' },
  ] },
  { v: 'v2.0.2', title: 'Infinitum 2.0.2', items: [
    { tag: 'verbeterd', t: 'Op een telefoon of tablet geeft Enter nu een nieuwe regel. Versturen doe je met de verstuurknop van Infinitum. Op de computer verstuurt Enter nog gewoon.' },
    { tag: 'verbeterd', t: 'Tik je op de typbalk, dan spring je meteen naar het nieuwste bericht en blijf je daar terwijl het toetsenbord omhoog komt.' },
    { tag: 'verbeterd', t: 'Het toetsenbord blijft open als je verstuurt, op een bericht tikt, lang indrukt of op Reageren tikt. Veeg de chat omlaag om het toetsenbord te sluiten.' },
    { tag: 'fix', t: 'Druk je lang op een bericht terwijl het toetsenbord open is, dan blijft het menu nu helemaal in beeld in plaats van boven uit het scherm te schieten.' },
  ] },
  { v: 'v2.0.1', title: 'Infinitum 2.0.1', items: [
    { tag: 'nieuw', t: 'Een opstartscherm met het Infinitum-logo en een animatie, net als bij Discord. Was je al ingelogd, dan zie je niet meer even het inlogscherm.' },
    { tag: 'verbeterd', t: 'Het opstartscherm blijft staan tot alles echt is ingeladen. Daarna komt de app in één keer tevoorschijn, met je chats meteen op de goede plek en meteen het goede logo (Plus of Prime).' },
    { tag: 'verbeterd', t: 'Kan de app de server even niet bereiken, dan word je niet meer uitgelogd. Het opstartscherm probeert het vanzelf opnieuw, en je kunt ook zelf op Opnieuw proberen of Uitloggen klikken.' },
    { tag: 'verbeterd', t: 'Klik je nog een keer op het tabblad, de server of het onderdeel waar je al in zit, dan schuift alles niet opnieuw in beeld.' },
    { tag: 'verbeterd', t: 'Wissel je tussen DM\'s, Friends en Streakr, dan blijft de chatlijst links gewoon staan. Alleen de pagina rechts komt binnen.' },
    { tag: 'verbeterd', t: 'Klik je nog een keer op DM\'s of Servers, of op de DM of het kanaal waar je al in zit, dan wordt de chat niet opnieuw geladen. Je blijft waar je was en je getypte tekst blijft staan.' },
  ] },
  { v: 'v2.0.0', title: 'Infinitum 2.0.0', items: [
    { tag: 'verbeterd', t: 'De kaart scrolt en zoomt nu vloeiend, zonder flitsen.' },
    { tag: 'verbeterd', t: 'Delen, Locatie, Plaatsen en Meldingen op de kaart hebben tabjes bovenaan, zodat je sneller vindt wat je zoekt.' },
    { tag: 'nieuw', t: 'Klik op een vriend en de kaart zoomt naar hem in; één tik op een leeg stuk kaart haalt de keuze weg. Route opent op de computer Google Maps.' },
    { tag: 'nieuw', t: 'Klik op jezelf op de kaart voor snelle instellingen: bijwerken, wie je ziet, verversen, wissen of stoppen.' },
    { tag: 'nieuw', t: 'Mensen op dezelfde plek staan samen in een groepje (3 foto\'s en een plus). Klik erop voor een lijstje met namen.' },
    { tag: 'nieuw', t: 'Kaartmeldingen hebben een eigen categorie, met een knop Bekijken die naar die vriend inzoomt.' },
    { tag: 'verbeterd', t: 'De oranje cirkels van plaatsen zie je alleen bij Plaatsen, of zet ze aan onder Weergave.' },
  ] },
  { v: 'v1.3.4', title: 'Infinitum 1.3.4', items: [
    { tag: 'nieuw', t: 'DJ-set in een spraakkanaal: draai muziek voor iedereen in het kanaal, in stereo en hoge kwaliteit. Wie erbij komt, staat eerst met de microfoon uit (publiek) en hoort de set meteen; met de schuif zet je de set harder of zachter, of even uit.' },
    { tag: 'nieuw', t: 'De knop "DJ-set" verschijnt vanzelf als rekordbox open staat (in de Mac-desktopapp 1.1.15 of nieuwer, macOS 14.2 of nieuwer). Er is niets te kiezen: het geluid komt automatisch uit rekordbox, zonder BlackHole of Loopback. Zonder rekordbox zie je nergens DJ-knoppen.' },
    { tag: 'nieuw', t: 'Alleen de MASTER-uitgang van je controller (bijv. DDJ-FLX4) gaat naar het publiek; wat je cuet op je koptelefoon hoort niemand.' },
    { tag: 'nieuw', t: 'Laat desgewenst ook je rekordbox-scherm zien, zodat de anderen zien hoe je draait. Het venster van rekordbox wordt vanzelf gekozen.' },
    { tag: 'nieuw', t: 'Waar je de anderen hoort (bijvoorbeeld de koptelefoon van je DDJ-FLX4) kies je bij het starten van je set; het geldt alleen tijdens je set.' },
    { tag: 'nieuw', t: 'Het publiek ziet hoe hard de muziek binnenkomt (de niveaubalk), naast hun eigen volumeschuif.' },
    { tag: 'nieuw', t: 'Linkvoorbeelden: stuur je een link naar een website die dat ondersteunt, dan staat er een kaartje onder je bericht met de titel, een korte beschrijving en een plaatje, net als in Discord. YouTube-video\'s speel je meteen in het kaartje af, en een link naar een plaatje toont het plaatje. Zet een link tussen < en > als je geen voorbeeld wilt.' },
    { tag: 'verbeterd', t: 'Op een profiel staat niet meer "Op telefoon" of "Op pc" als tekst; het bolletje (of telefoontje) bij de status laat dat al zien.' },
  ] },
  { v: 'v1.3.3', title: 'Infinitum 1.3.3', items: [
    { tag: 'nieuw', t: 'Berichten inplannen: typ je bericht nu al en kies wanneer het verstuurd wordt, bijvoorbeeld morgen om 08:00. Het wordt verstuurd, ook als je dan niet online bent. Kan in DM\'s en in servers, via het plusje naast de typbalk.' },
    { tag: 'nieuw', t: 'GIF\'s: zoek en verstuur GIF\'s via het tabblad GIF in de emoji-kiezer. Met het sterretje bewaar je een GIF bij je favorieten, op al je apparaten.' },
    { tag: 'verbeterd', t: 'Het plusje naast de typbalk staat nu ook in DM\'s, met Foto versturen en Bericht inplannen.' },
    { tag: 'nieuw', t: 'Bellen en spraakkanalen in een los venster: zet het hele gesprek (iedereen, de gedeelde schermen en alle knoppen) in een eigen venster dat je op je 2e scherm zet. Met dezelfde wazige achtergrond als de app, in de browser en in de desktopapp.' },
    { tag: 'verbeterd', t: 'Volledig scherm in het losse venster: na 3 seconden verdwijnen alle knopjes en de muis van de stream. Beweeg de muis en ze komen terug.' },
    { tag: 'verbeterd', t: 'Bellen met één persoon: in het losse venster wordt ook jouw eigen profielfoto groen als je praat.' },
    { tag: 'verbeterd', t: 'De knopjes op een stream, in het losse venster en in spraakkanalen hebben nu één stijl.' },
    { tag: 'nieuw', t: 'Desktopapp op de Mac: je kunt nu ook het geluid van je Mac delen als je je scherm deelt (macOS 15 of nieuwer). Werk de app bij naar 1.1.12.' },
    { tag: 'nieuw', t: 'Scherm delen met geluid: de anderen horen zichzelf niet meer terug in jouw stream. Infinitum haalt zijn eigen geluid (de stemmen in het gesprek) uit het geluid van je computer; je game, muziek of video blijft gewoon te horen.' },
    { tag: 'fix', t: 'Een gedeeld scherm wordt niet meer steeds heel even zwart als er iets verandert in het gesprek (iemand komt erbij, praat, of dempt).' },
    { tag: 'nieuw', t: 'Muziek op iemands profiel: met Kopiëren zet je de titel, artiest en het album van het nummer op je klembord.' },
    { tag: 'verbeterd', t: 'Een YouTube-video op iemands profiel heeft geen drie puntjes meer: klikken opent de video meteen.' },
    { tag: 'verbeterd', t: 'Ideeënkanaal: posts die klaar of afgewezen zijn staan onderaan, onder een eigen kopje.' },
    { tag: 'fix', t: 'GUI-schaal: menu\'s, de emojibalk en andere vakjes openen weer precies waar je klikt, ook als de schaal niet op 100% staat.' },
    { tag: 'fix', t: 'iPhone-app: met een andere GUI-schaal schuift de app niet meer in de Dynamic Island en loopt hij weer door tot onderaan. Ook zit de tabbalk dichter bij de onderrand.' },
    { tag: 'fix', t: 'Bij een grote GUI-schaal op de telefoon passen de naam en status in de chatkop weer op één regel.' },
    { tag: 'fix', t: 'Wat je op het ene apparaat leest, staat sneller als gelezen op je andere apparaten, ook als je de app meteen weer wegklikt.' },
    { tag: 'fix', t: 'iPhone-app: geen donkere strook meer over de onderkant van de tabbalk.' },
    { tag: 'fix', t: 'Postskanaal: klik op het oogje ("Gezien door", of onder je eigen reactie) en je ziet wie het gelezen heeft, met profielfoto, net als in de gewone chat.' },
    { tag: 'fix', t: 'Instellingen → Spraak & geluid: "Hoor jezelf" werkt weer. De echo-onderdrukking van de browser zag je eigen stem als echo en filterde hem weg. Tijdens het meeluisteren staat die nu even uit (gebruik een koptelefoon).' },
    { tag: 'fix', t: 'Gesprekken: bovenin staat nog maar één bolletje bij iemand, bij de profielfoto (of een telefoontje als die op de telefoon zit).' },
    { tag: 'nieuw', t: 'Profiel: je ziet nu of iemand op de telefoon of op de pc zit, bijvoorbeeld "Op telefoon".' },
    { tag: 'fix', t: 'De muziek onder je eigen naam (linksboven) gebruikt nu de hele breedte, ook onder de knoppen voor instellingen en uitloggen door, zodat je meer van de titel ziet.' },
    { tag: 'fix', t: 'In de gesprekskop en het profiel staat bij iemands status niet meer "Online", "Inactief", "Niet storen" of "Offline". Dat zie je al aan de kleur van het bolletje.' },
    { tag: 'fix', t: 'DM-lijst: het nummer waar iemand naar luistert krijgt een eigen regel tot de rechterrand, ook onder de streak en het speldje door.' },
    { tag: 'fix', t: 'Profiel bewerken: de kleurtjes, de kleurkiezer en de bannerknop onder de banner zijn terug, en "Wijzig" op je foto is weer goed leesbaar.' },
    { tag: 'fix', t: 'Je eigen nummer linksboven begint nu helemaal links en schuift weer heen en weer als de titel niet past, in plaats van af te breken met "...".' },
    { tag: 'fix', t: 'Apple Music op Windows: de artiest staat er nu zonder het album erachter, en je nummer verdwijnt niet meer steeds terwijl je gewoon luistert (desktopapp 1.1.13).' }
  ] },
  { v: 'v1.2.2', title: 'Infinitum 1.2.2', items: [
    { tag: 'nieuw', t: 'Polls in servers: stel een vraag met 2 tot 10 opties en iedereen in het kanaal kan stemmen. De uitslag werkt live bij.' },
    { tag: 'nieuw', t: 'Polls kunnen anoniem zijn, meerdere keuzes toestaan en vanzelf sluiten. Je kunt je stem achteraf aanpassen of weghalen.' },
    { tag: 'nieuw', t: 'Reageer met elke emoji: het plusje achter de emojibalk opent alle emoji. Je vaakst gebruikte emoji staan vooraan, en er kunnen hooguit 20 verschillende emoji op één bericht.' },
    { tag: 'nieuw', t: 'Het ideeënkanaal werkt als de gewone chat: reageer met emoji (ook op de post), antwoord op een reactie, bewerk je reactie, stuur door of meld een bericht via de rechtermuisknop.' },
    { tag: 'nieuw', t: 'Foto\'s bij een post in het ideeënkanaal, om je idee verder uit te leggen.' },
    { tag: 'nieuw', t: 'Leesbewijzen in het ideeënkanaal: zie wie je post en je reactie gezien heeft.' },
    { tag: 'verbeterd', t: 'Foto versturen en een poll maken zitten achter één plusje naast de typbalk.' },
    { tag: 'verbeterd', t: 'GUI-schaal aanpassen in Instellingen > Weergave, handig op de telefoon.' },
    { tag: 'verbeterd', t: 'Ongelezen berichten: een streep laat zien waar je gebleven was, en de chat opent daar.' },
    { tag: 'verbeterd', t: 'Nieuwe vormgeving voor de voorwaarden, huisregels en het privacybeleid.' },
    { tag: 'verbeterd', t: 'Vriend toevoegen vanaf iemands profiel, en een server in één keer als gelezen markeren.' },
    { tag: 'fix', t: 'In tickets en bij een nieuwe post word je niet meer uit de typbalk gehaald als er iets binnenkomt.' },
    { tag: 'fix', t: 'De volumeschuif bij streams schuift nu omhoog in plaats van naar de zijkant.' }
  ] },
  { v: 'v1.2.1', title: 'Infinitum 1.2.1', items: [
    { tag: 'nieuw', t: 'Ideeënkanaal: plaats een post met je idee, stem met duim omhoog of omlaag en reageer of stel een vraag aan de maker.' },
    { tag: 'nieuw', t: 'Leesbewijzen in supporttickets.' },
    { tag: 'verbeterd', t: 'Reacties op posts die je maakte of waarop je reageerde, zie je bij Servers, net als @vermeldingen.' },
    { tag: 'verbeterd', t: 'Tickets en het ideeënkanaal hebben dezelfde chatwolken en typbalk als de gewone chat, met een rechtermuisknopmenu.' },
    { tag: 'verbeterd', t: 'Op de homepage staat Openen in plaats van Downloaden als je de desktopapp al hebt.' }
  ] },
  { v: 'v1.2', title: 'Infinitum 1.2', items: [
    { tag: 'nieuw', t: 'Kaart: deel je locatie met vrienden, maak eigen plaatsen en krijg een melding als een vriend aankomt.' },
    { tag: 'nieuw', t: 'Kaartthema\'s, waaronder een satellietkaart.' },
    { tag: 'nieuw', t: 'Supporttickets: stel privé een vraag aan het team, ook vanaf de homepage. Elke server kan een eigen ticketkanaal maken.' },
    { tag: 'nieuw', t: 'Dubbelklikken opent overal hetzelfde menu als de rechtermuisknop.' },
    { tag: 'verbeterd', t: 'Werd je genoemd (@) terwijl je offline was? Dan krijg je daar nu een melding van zodra je terug bent.' },
    { tag: 'verbeterd', t: 'De Mac-app vraagt nu zelf om je locatie en vindt die ook.' },
    { tag: 'fix', t: 'De downloadknoppen op de homepage werken weer.' }
  ] },
  { v: 'v1.1', title: 'Infinitum 1.1', items: [
    { tag: 'nieuw', t: 'Infinitum-extensie voor Chrome, Edge en Brave: toon wat je afspeelt op Spotify, Apple Music en YouTube, ook in de browser.' },
    { tag: 'nieuw', t: 'Handleiding op de site, met uitleg over de desktopapp, de extensie en de muziekstatus.' },
    { tag: 'verbeterd', t: 'Een nummer telt voor je muziekbadge pas mee als je er minstens de helft van hebt geluisterd.' },
    { tag: 'verbeterd', t: 'Instellingen > Muziekstatus: extensie downloaden, installatiestappen en of de extensie gevonden is, alles op één plek.' },
    { tag: 'verbeterd', t: 'Muziekstatus laat pauze en voortgang zien, en klikken op een YouTube-nummer opent die video.' }
  ] },
  { v: 'v1.0', title: 'Infinitum 1.0', items: [
    { tag: 'nieuw', t: 'Nieuwe homepage met downloads voor Windows en macOS. De webversie staat nu op /web.' },
    { tag: 'nieuw', t: 'Streaks kun je 3 dagen lang herstellen, ook als je er een dag naast zat.' },
    { tag: 'nieuw', t: 'Welkomstvideo voor nieuwe bezoekers.' },
    { tag: 'nieuw', t: 'Beveiligde beheerpagina met eigen pincode (ook met vingerafdruk).' },
    { tag: 'verbeterd', t: 'Snellere database, dus sneller laden en minder wachten.' },
    { tag: 'verbeterd', t: 'Inloggen met Google in de desktopapp opent je gewone browser.' },
    { tag: 'verbeterd', t: 'Meldingen op de desktop tonen de profielfoto van de afzender.' }
  ] },
  { v: 'v0.37', title: 'Admin en muziekstatus', items: [
    { tag: 'nieuw', t: 'Nieuwe beheerschermen voor moderators.' },
    { tag: 'nieuw', t: 'Muziekstatus via Last.fm (Spotify en Apple Music).' }
  ] },
  { v: 'v0.3x', title: 'Bellen en scherm delen', items: [
    { tag: 'nieuw', t: 'Scherm delen in spraakkanalen, met eigen volume per stream.' },
    { tag: 'nieuw', t: 'Streambron wisselen tijdens het delen, zonder te stoppen.' },
    { tag: 'nieuw', t: 'Spraakkaart met profielfoto’s die groen oplichten als iemand praat.' }
  ] },
  { v: 'v0.1x', title: 'Streakr, foto’s en servers', items: [
    { tag: 'nieuw', t: 'Streakr: stuur dagelijks een foto naar je vrienden en bouw samen een streak op.' },
    { tag: 'nieuw', t: 'Foto’s in originele kwaliteit in chats.' },
    { tag: 'nieuw', t: 'Algemene voorwaarden, privacybeleid, apparaten bekijken en account verwijderen.' },
    { tag: 'nieuw', t: 'Abonnementsaanvragen met stemmen door moderators.' }
  ] },
  { v: 'v0.6', title: 'Servers', items: [
    { tag: 'nieuw', t: 'Servers met kanalen, rollen, rechten en vermeldingen (@everyone, @rol, @naam).' },
    { tag: 'nieuw', t: 'Officiële Infinitum-server met een nieuwskanaal en #support.' }
  ] }
];
