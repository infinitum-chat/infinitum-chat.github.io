/* Wobbly Neighbours: wat de bewoners zeggen. Alleen tekst; de server kiest wat er gezegd wordt (praat.mjs), het spel vertaalt het. {0} en {1} worden ingevuld.
   hoi = begroeting, vriend = begroeting als jullie elkaar goed kennen, thuis = als je bij ze binnen staat, nacht = 's nachts,
   k = praatjes: [wat ze vragen, [antwoord, wat ze dan zeggen, hoeveel aardiger ze je vinden], ...], roep = als ze naar je toe komen */
export const PRAAT = {
  1: { hoi: ['Goedemorgen! Of middag. Ik bezorg, ik kijk niet op de klok.', 'Ah, een adres op twee benen!'], vriend: ['Mijn favoriete voordeur! O nee, jij bent het zelf.'], thuis: ['Welkom op nummer 8. Ik bezorg hier mijn eigen post.'], k: [
    ['Wat vind jij fijner: brieven of pakketjes?', ['Brieven', 'Precies! In een brief zit iemand zijn hoofd.', 2], ['Pakketjes', 'Ja, tot je er veertig moet sjouwen.', 1]],
    ['Ik heb een pakketje voor nummer 12, maar nummer 12 wiebelt steeds weg. Wat zou jij doen?', ['Erachteraan rennen', 'Op deze dunne poten? Nou ja, vooruit.', 1], ['Wachten', 'Wijs. Alles komt een keer terugwiebelen.', 2]],
    ['Weet je wat ik eet tussen de middag?', ['Vis?', 'Hoe weet jij dat? Heb je in mijn tas gekeken?', 2], ['Postzegels?', 'Eén keer. Ze plakken zo aan je tong.', 1]]] },
  2: { hoi: ['Pas op voor mijn stekels. Ik kan er zelf ook niet bij.', 'Sst, ik luister naar de blaadjes.'], vriend: ['Jou wil ik best knuffelen. Maar voor jou doe ik het niet.'], thuis: ['Dit is mijn schuurtje. Let niet op de kabouters, zij letten op jou.'], k: [
    ['Houd jij van het park?', ['Heel erg', 'Fijn. Dan mag je op mijn bankje.', 2], ['Te veel eenden', 'Zeg dat niet te hard, ze kunnen alles horen.', 1]],
    ['Ik verzamel blaadjes. Zal ik je vertellen welke de mooiste is?', ['Graag!', 'De volgende. Altijd de volgende.', 2], ['Ze zijn toch allemaal hetzelfde?', 'Dat zeggen ze over egels ook.', 0]],
    ['Als het winter is, slaap ik het liefst tot maart. Jij ook?', ['Ja, lekker', 'Dan zetten we twee wekkers.', 2], ['Dan mis je de sneeuw', 'Hmm. Daar heb ik nooit over nagedacht.', 1]]] },
  3: { hoi: ['Miauw. Dat betekent: dit plein is van mij.', 'Je mag hier lopen. Ik heb het goedgekeurd.'], vriend: ['Daar ben je. Ik deed net of ik niet op je wachtte.'], thuis: ['Ga gerust zitten. Niet daar. Daar ook niet.'], k: [
    ['Ik heb dat bloempotje niet omgegooid. Dat deed de wind. Geloof je mij?', ['Natuurlijk', 'Goed zo. Jij begrijpt hoe het hier werkt.', 2], ['Er zit aarde aan je poot', 'Dat is een accessoire.', 1]],
    ['Aai je liever mijn hoofd of mijn buik?', ['Hoofd', 'Correct. Je leeft nog.', 2], ['Buik', 'Dapper. Dom, maar dapper.', 1]],
    ['Zie jij die vogels ook?', ['Welke vogels?', 'Precies. Zo hoort dat.', 1], ['Laat ze met rust!', 'Ik kijk alleen. Met mijn tanden.', 1]]] },
  4: { hoi: ['Kwak! Ik bedoel: dag buur!', 'Heb je het al gehoord? Ik ook niet, vertel!'], vriend: ['Kwak kwak! Dat zeg ik alleen tegen vrienden.'], thuis: ['Kom binnen! Voeten vegen, of natmaken, wat je wilt.'], k: [
    ['De school heet De Knikker, maar niemand mag er knikkeren. Snap jij het?', ['Nee, raar', 'Dank je! Ik roep dit al jaren.', 2], ['Regels zijn regels', 'Jij wordt later vast meester.', 1]],
    ['Zwem jij weleens in de gracht?', ['Nooit', 'Verstandig. Ik weet wat erin ligt.', 1], ['Als het warm is', 'Kom dan bij mij in het bad, dat is schoner.', 2]],
    ['Wie denk jij dat er scheef loopt: ik of de stoep?', ['De stoep', 'Zie je wel! Ik ga de gemeente bellen.', 2], ['Allebei', 'Eerlijk is eerlijk.', 1]]] },
  5: { hoi: ['Ach kind, je hebt weer geen sjaal om.', 'Dag lieverd. Heb je wel gegeten?'], vriend: ['Daar is mijn lievelingsbuur! Niet tegen de anderen zeggen.'], thuis: ['Ga zitten, ik zet thee. Ik zet altijd thee.'], k: [
    ['In mijn tijd hadden we niet eens een doos. Weet je waar wij in sliepen?', ['In een kleinere doos?', 'In een envelop! Met zijn zessen.', 2], ['In een bed?', 'Jij bent te slim voor mijn verhalen.', 1]],
    ['Wil je een koekje? Ze zijn van vorige week. Of vorig jaar.', ['Lekker!', 'Goed zo. Je tanden groeien wel weer aan.', 2], ['Nee, dank u', 'Dan bewaar ik het voor de kat.', 1]],
    ['Zal ik je leren breien?', ['Ja, graag', 'Eén recht, één averecht, en nooit vloeken.', 2], ['Later misschien', 'Dat zei mijn man ook. Hij heeft nu koude oren.', 1]]] },
  6: { hoi: ['Mooi weertje om niks te doen, toch?', 'Hé buur! Ik stond net te staan.'], vriend: ['Mijn beste buur! Hang er even bij.'], thuis: ['Doe of je thuis bent. Maar blijf van mijn flipperkast af.'], k: [
    ['Ik woon scheef. Of de straat staat scheef. Wat denk jij?', ['Jij', 'Dat verklaart mijn soep.', 1], ['De straat', 'Dank je. Dat zeg ik dus al jaren.', 2]],
    ['Zullen we een straatfeest geven?', ['Ja! Met friet', 'Jij snapt feestjes. Ik regel de slingers.', 2], ['Te veel werk', 'Dan vieren we gewoon dat we niks doen.', 1]],
    ['Ik kan mijn auto niet vinden. Heb jij een idee?', ['Je hebt geen auto', 'Klopt! Daarom vind ik hem niet.', 2], ['Kijk eens achter je huis', 'Daar stond hij gisteren ook al niet.', 1]]] },
  7: { hoi: ['Welkom bij De Wiebel! Alles wiebelt hier, behalve de friet.', 'Zeg het maar! Of wijs het aan.'], vriend: ['Voor jou bak ik ze extra krom!'], thuis: ['Thuis kook ik ook. Ik kan gewoon niet stoppen.'], k: [
    ['Mayonaise op de friet, of ernaast?', ['Erop', 'Een avonturier! Mooi.', 1], ['Ernaast', 'Iemand met manieren. Mooi.', 1]],
    ['Die flipperkast is al stuk sinds 1998. Zal ik hem weggooien?', ['Nooit!', 'Gelukkig. Ik sliep er slecht van.', 2], ['Ja, hup', 'Ik doe net of ik dat niet hoorde.', 0]]] },
  8: { hoi: ['Dag! Ik ben Flap. Waar doet het pijn? Nergens? Mooi zo.', 'Ogen open, oren ook. Ja, jij bent gezond.'], vriend: ['Jij ziet er goed uit! Dat zeg ik als zuster én als vriend.'], thuis: ['Thuis heb ik ook pleisters. Overal.'], k: [
    ['Op de bedden springen mag niet. Weet je hoe ik dat weet?', ['Je hebt het getest?', 'Drie keer. Voor de wetenschap.', 2], ['Het staat op een bordje', 'Dat bordje heb ik geschreven. Met één arm.', 1]],
    ['Hoeveel wortels eet jij per dag?', ['Nul', 'Nul?! Ga zitten. Nee, ga liggen.', 0], ['Minstens drie', 'Ik schrijf het op: kerngezond.', 2]]] },
  9: { hoi: ['Vos & Zoon, goedendag! De zoon is er niet. Die heb ik verzonnen.', 'Wat zie jij eruit als iemand met een sleutelbos!'], vriend: ['Mijn beste klant! Ook als je niets koopt. Maar liever wel.'], thuis: ['Zelfs mijn eigen huis staat te koop. Nee hoor. Of wel?'], k: [
    ['Scheve muren, hoe noemen wij dat?', ['Karakter', 'Jij kunt zo bij mij beginnen!', 2], ['Gevaarlijk', 'Sst! Niet waar de klanten bij zijn.', 0]],
    ['Waar droom jij van: een boot of een villa?', ['Een boot', 'Romantisch! En je kunt weg als de buren zeuren.', 1], ['Een villa', 'Ik hoor de Wiebels al rinkelen.', 1], ['Mijn doos is prima', 'Een minimalist. Dat breekt mijn hart.', 1]]] },
  30: { hoi: ['Psst! Heb je iets? Ik koop alles. Behalve eenden.', 'Ringo is de naam, rommel is mijn vak.'], vriend: ['Voor jou houd ik de goede rommel achter!'], thuis: ['Dit is geen rommel, dit is mijn huis. Nou ja, allebei.'], k: [
    ['Wat is het verschil tussen rommel en een schat?', ['De prijs', 'Hahaha! Jij leert snel.', 2], ['Een schat glimt', 'Dan poets ik wat harder.', 1]],
    ['Iemand gooide gisteren een perfecte laars weg. Eentje! Snap jij dat?', ['Waar is de andere?', 'Dat vraag ik dus ook! Zoek je mee?', 2], ['Wat moet je met één laars?', 'Een kleine hoed maken, natuurlijk.', 1]]] }
};
/* voor iedereen hetzelfde */
export const NACHT = ['Kun jij ook niet slapen? Gezellig.', 'Het is laat. Maar jij mag altijd.'];
export const ROEP = ['Hé, jij daar! Heb je even?', 'Wacht even, buur!', 'Psst, ik wil je iets vragen!'];
export const DOEI = ['Tot ziens!', 'Dag buur!', 'Tot wiebels!'];
export const KLUS = {
  vang: ['Ik droom al de hele week van: {0}. Kun jij er eentje voor me regelen?', 'Zou jij iets voor me willen zoeken? Ik heb nodig: {0}.'],
  veel: ['Ik ben iets aan het knutselen. Kun je me {1} keer dit brengen: {0}?'],
  breng: ['Kun jij dit pakketje naar {0} brengen? Ik heb het beloofd, en mijn voeten doen zeer.'],
  zoek: ['Ik ben iets kwijt: {0}. Volgens mij liet ik het vallen in de buurt van {1}. Wil je zoeken?'],
  ja: ['Wat lief van je! Het staat in je telefoon, bij Bewoners.'], nee: ['Geeft niks. Een andere keer.'], hoe: ['En, is het al gelukt met je klusje?'], geef: ['Ja! Precies wat ik zocht. Hier, dit is voor jou.'], pak: ['Een pakketje voor mij? Wat spannend! Dank je wel.'], weg: ['Jammer, maar ik snap het. Ik vraag het iemand anders.'], vol: ['Je tas is vol. Maak eerst even een plekje vrij.']
};
/* antwoorden van de speler */
export const ZEG = { praat: 'Even kletsen', klus: 'Kan ik iets voor je doen?', geef: 'Alsjeblieft! ({0})', pak: 'Ik heb een pakketje voor je', stop: 'Het klusje lukt niet', dag: 'Dag!', ja: 'Doe ik!', nee: 'Nu even niet', verder: 'Verder', friet: 'Heb je nog restjes?', huizen: 'Ik zoek een huis', kopen: 'Ik wil iets kopen', verkopen: 'Ik wil iets verkopen', ziek: 'Wat kost flauwvallen?' };
export const LOS = { geen: 'Ik kan nu even niets bedenken. Kom straks nog eens terug!', al: 'Je bent al voor {0} bezig. Maak dat eerst maar af.', vol: 'Ik heb net gegeten, en jij ook zo te zien. Kom terug als je trek hebt.', op: 'De restjes zijn op. Over een tijdje heb ik weer wat.', friet: 'Hier, een bakje restjes. Ze zijn een beetje krom, net als de buurt.', ziek: 'De eerste {0} keer zijn gratis. Daarna kost het een paar Wiebels. Uitrusten is altijd gratis.', dankje: 'Voor mij? Wat lief! Die zet ik op een mooi plekje.', moe: 'Zo, dat was gezellig. Ik moet weer verder.', huis: 'Loop maar even mee naar mijn lijst!', dank: 'Wat fijn, zo’n goede buur!' };
/* namen van plekken waar iemand iets verliest: [naam, x, y, hoe ver eromheen] */
export const WAAR = [['het park', 133, 102, 11], ['het stadsplein', 62, 92, 9], ['het station', 40, 155, 9], ['de school', 132, 54, 9], ['het Wobbelplein', 178, 161, 9], ['het tulpenveld', 133, 176, 9], ['de kinderboerderij', 16, 184, 8], ['de flats', 180, 90, 9]];
/* hoe goed je iemand kent, van 0 tot 100, in hartjes */
export const HART = [1, 15, 35, 60, 90], hartjes = (v) => HART.filter((n) => (v || 0) >= n).length;
