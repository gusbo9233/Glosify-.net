import {Contact} from './contact'
import {DocumentLink} from '@/components/document-link'
import type { LegalProps } from "./document"

export function Terms({ contact, text }: LegalProps) {
    return (
        <article className="legal-document">
        <header>
            <h1>Användarvillkor</h1>
            <p>Gäller från 27 augusti 2026</p>
        </header>

        <aside className="legal-language-notice">
            {text["Legal.EnglishGoverns"]}
            <DocumentLink href="/terms/english">Läs den engelska versionen</DocumentLink>.
        </aside>

        <p>Villkoren gäller GlobeGlotters webbapplikation, API:er och Chrome-tilläggen GlobeGlotter Translator och Live Subtitles. GlobeGlotter drivs av <strong>{contact.controllerName}</strong>. Genom att skapa ett konto eller använda tjänsten godkänner du villkoren. Tvingande konsumenträtt enligt den lag som gäller för dig påverkas inte.</p>

        <h2>Konton och behörighet</h2>
        <p>Du ska lämna korrekta kontouppgifter, skydda dina inloggningsuppgifter och omgående rapportera misstänkt obehörig åtkomst. Om du inte själv har rätt att ingå avtalet måste en förälder eller vårdnadshavare godkänna din användning. Du ansvarar för aktivitet genom ditt konto om inte tillämplig lag anger annat.</p>

        <h2>Betatjänsten</h2>
        <p>GlobeGlotter är en språkinlärningstjänst under utveckling. Funktioner, leverantörer, modeller, priser och kreditnivåer kan ändras, och en funktion kan avbrytas eller tillfälligt vara otillgänglig. Betalda AI-funktioner kan stängas när GlobeGlotters konfigurerade månadsbudget är förbrukad och öppnas igen under nästa månadsperiod enligt Europe/Stockholm. GlobeGlotter ändrar inte retroaktivt antalet krediter som redan har köpts.</p>

        <h2>Krediter, provkrediter och betalningar</h2>
        <p>Krediter är förbetalda tjänsteenheter som används för berättigade AI-, tal-, översättnings- och undertextningsåtgärder. De är inte pengar, kan inte överföras mellan konton och saknar kontantvärde utom när återbetalning eller annan rättelse krävs enligt lag. Pris, valuta, antal krediter och tillämpliga skatter visas före betalningen hos Stripe. Stripe behandlar betalningen; GlobeGlotter tar inte emot kortuppgifter.</p>
        <p>Ett berättigat konto som kopplats till Google eller Microsoft kan få {contact.trialGrantCredits} provkrediter en gång. Konton med enbart lösenord och API-registreringar får inga automatiska provkrediter. Provkrediter är en kampanjförmån, kan inte överföras och återbetalas inte. Missbruk, skapande av dubblettkonton, automatisering eller försök att kringgå begränsningar kan leda till att provkrediter tas bort eller kontot begränsas.</p>

        <h2>När krediter förbrukas</h2>
        <p>GlobeGlotter reserverar tillräckligt många krediter innan en mättjänst startas och stämmer av reservationen mot leverantörens rapporterade användning av token, ljud eller tid. Om leverantören inte rapporterar någon debiterbar användning frigör GlobeGlotter normalt reservationen. När leverantören har rapporterat token- eller ljudanvändning förbrukas motsvarande krediter och återställs normalt inte enbart för att ett AI-svar är felaktigt, ofullständigt, blockerat, avbrutet, underkänns vid validering eller på annat sätt inte är användbart för dig. Den bakomliggande datortjänsten har ändå levererats och debiterats.</p>
        <p>Denna kreditregel begränsar inte tvingande konsumenträtt eller rättelse vid en felaktig digital tjänst, en felaktig debitering eller ett fel som GlobeGlotter har orsakat. Om du tror att krediter har dragits felaktigt kontaktar du <Contact contact={contact} text={text}/> och anger ungefärlig tid och vilken funktion som användes, så kan transaktionen granskas.</p>

        <h2>Ångerrätt och återbetalning av köpta krediter</h2>
        <p>Om du är konsument inom EU/EES har du i regel 14 dagars lagstadgad ångerrätt vid distansköp, med de regler och undantag som gäller för digitala tjänster. Genom att välja att använda köpta krediter under perioden begär du att tjänsten ska börja utföras omedelbart. I den utsträckning lagen tillåter kan en återbetalning undanta den andel som redan har levererats, inklusive krediter som förbrukats för leverantörsrapporterad användning. Oanvända köpta krediter återbetalas när tillämplig lag kräver det.</p>
        <p>Återbetalningar, kortreklamationer och betalningstvister kan återkalla motsvarande köpta krediter. Om krediterna redan har använts kan GlobeGlotter dra justeringen från kontots saldo och begränsa ytterligare betald användning tills saldot har reglerats. Inget i villkoren utesluter återbetalning, avhjälpande, omleverans, prisavdrag eller annan rättelse som inte lagligen kan uteslutas.</p>

        <h2>AI-genererat innehåll</h2>
        <p>AI-genererade svar, översättningar, transkriptioner, uttal, quizmaterial, bilder och verktygsförslag är sannolikhetsbaserade och kan vara felaktiga, ofullständiga, partiska, stötande eller olämpliga. Du måste granska resultatet innan du förlitar dig på det eller tillämpar en föreslagen ändring. GlobeGlotter ger inte medicinsk, juridisk, ekonomisk, professionell eller säkerhetsrelaterad rådgivning och resultatet får inte användas som underlag för beslut med stora konsekvenser.</p>
        <p>I den utsträckning lagen tillåter garanterar GlobeGlotter inte att AI-resultat är korrekta, unika, tillgängliga eller lämpliga för ett visst ändamål. Detta begränsar inte ansvar eller rättelse som inte kan uteslutas enligt tillämplig lag.</p>

        <h2>Ditt innehåll</h2>
        <p>Translator behandlar text först när du väljer Översätt. Önskemål får gälla dialekt, stilnivå, ton eller formulering. Sparande är ett separat val och sparade översättningar finns i ditt privata konto tills du raderar dem eller kontot.</p>
        <p>Du behåller de rättigheter du har till innehåll som du tillhandahåller. Du ger GlobeGlotter och dess tjänsteleverantörer en begränsad, icke-exklusiv rätt att lagra, kopiera, överföra, analysera, översätta, omvandla och visa innehållet endast i den utsträckning som behövs för att driva, skydda, stödja och förbättra funktionerna du begär. Du ansvarar för att ha de rättigheter och tillstånd som krävs för att ladda upp, strömma, behandla, publicera eller dela innehåll, inklusive flikljud.</p>
        <p>Innehåll som du avsiktligt publicerar kan ses av andra användare genom den angivna delningsfunktionen. Skicka inte mycket känsliga uppgifter om de inte verkligen behövs för funktionen och du accepterar behandlingen som beskrivs i integritetspolicyn.</p>

        <h2>Tillåten användning</h2>
        <p>Använd inte GlobeGlotter för att bryta mot lag, göra intrång i immateriella rättigheter eller integritet, behandla ljud utan nödvändigt tillstånd, skada, trakassera, utnyttja eller utge dig för att vara andra, sprida skadlig kod, kringgå säkerhets-, kredit-, budget- eller hastighetsgränser, skrapa eller överbelasta tjänsten eller använda genererat innehåll vilseledande. GlobeGlotter kan ta bort innehåll eller stänga av åtkomst när det rimligen behövs för att skydda användare, leverantörer, tjänsten eller lagefterlevnad.</p>

        <h2>Tillgänglighet och ansvar</h2>
        <p>GlobeGlotter använder rimlig omsorg vid tillhandahållandet men lovar inte oavbruten tillgänglighet. Du bör behålla egna kopior av viktigt inlärningsinnehåll. I den utsträckning lagen tillåter ansvarar GlobeGlotter inte för indirekt eller oförutsebar skada, förlust som orsakas av din felaktiga användning eller obehörigt innehåll eller beslut som fattas med stöd av AI-resultat.</p>
        <p>Inget i villkoren utesluter eller begränsar ansvar för uppsåt eller grov vårdslöshet, dödsfall eller personskada som orsakas av vårdslöshet, bedrägeri, tvingande dataskyddsskyldigheter eller annat ansvar eller konsumenträttsligt anspråk som inte lagligen kan uteslutas.</p>

        <h2>Att sluta använda tjänsten</h2>
        <p>Du kan sluta använda GlobeGlotter när som helst, radera innehåll som stöds med kontrollerna i tjänsten och begära kontoradering via <Contact contact={contact} text={text}/>. GlobeGlotter kan stänga av eller avsluta ett konto vid ett väsentligt eller upprepat avtalsbrott, en säkerhetsrisk, utebliven betalning eller ett rättsligt krav. När det är rimligt får du information och möjlighet att rätta problemet.</p>

        <h2>Ändringar av villkoren</h2>
        <p>GlobeGlotter kan uppdatera villkoren på grund av rättsliga ändringar, säkerhet, leverantörer eller förändringar i tjänsten. Väsentliga ändringar publiceras med ett nytt ikraftträdandedatum och meddelas, när det är lämpligt, innan de träder i kraft. Ändringar tar inte bort redan intjänade rättigheter och ändrar inte ett slutfört köp retroaktivt.</p>

        <h2>Lag, tvister och kontakt</h2>
        <p>Villkoren regleras av svensk lag utan att en konsument fråntas tvingande skydd i sitt bosättningsland. Tvister kan tas upp av en domstol som är behörig enligt tillämplig lag. Svenska konsumenter kan också vända sig till <a href="https://www.arn.se/">Allmänna reklamationsnämnden (ARN)</a>.</p>
        <p>Frågor, betalningsärenden, meddelanden om ångerrätt och klagomål kan skickas till <Contact contact={contact} text={text}/>.</p>

        <nav className="legal-links" aria-label="Juridiska sidor">
            <DocumentLink href="/sv-SE/privacy">Integritetspolicy</DocumentLink>
            <DocumentLink href="/sv-SE/support">Support</DocumentLink>
        </nav>
    </article>
    )
}
export const termsTitle = "Användarvillkor"
export const termsDescription = "Villkoren för GlobeGlotter-konton, AI-funktioner, krediter, betalningar och användarinnehåll."

export function Privacy({ contact, text }: LegalProps) {
    return (
        <article className="legal-document">
        <header>
            <h1>Integritetspolicy</h1>
            <p>Senast uppdaterad 13 december 2026</p>
        </header>

        <aside className="legal-language-notice">
            {text["Legal.EnglishGoverns"]}
            <DocumentLink href="/privacy/english">Läs den engelska versionen</DocumentLink>.
        </aside>

        <p>Policyn gäller GlobeGlotters webbapplikation, API:er och Chrome-tilläggen GlobeGlotter Translator och Live Subtitles.</p>

        <h2>Personuppgiftsansvarig och kontakt</h2>
        <p><strong>{contact.controllerName}</strong> driver GlobeGlotter och är personuppgiftsansvarig för de personuppgifter som beskrivs här. Kontakta <Contact contact={contact} text={text}/> om du har integritetsfrågor eller vill utöva dina rättigheter.</p>

        <h2>Personuppgifter som GlobeGlotter hanterar</h2>
        <ul>
            <li><strong>Konto- och autentiseringsuppgifter:</strong> e-postadress, internt konto-id, lösenordshash, autentiseringsmetod, säkerhetsuppgifter och identifierare som tas emot när du väljer inloggning med Google eller Microsoft.</li>
            <li><strong>Inlärningsuppgifter:</strong> språk- och visningsinställningar, quiz, ord, meningar, försök, studieresultat för Anki-liknande repetition, uppladdade böcker och extraherad sidtext, sparade översättningar och annat innehåll som du skapar.</li>
            <li><strong>Assistentuppgifter:</strong> chattmeddelanden, vald kontext från quiz, bok, sida eller transkription, AI-genererade svar, feedback, verktygsåtgärder och föreslagna eller genomförda ändringar.</li>
            <li><strong>Uppgifter för livetextning:</strong> flikljud som du uttryckligen skickar, identifierad eller översatt text, språkval, tidsstämplar, sessionsstatus och anslutningsdiagnostik. GlobeGlotter skriver inte live-ljud från flikar till sin egen permanenta lagring.</li>
            <li><strong>Sparade transkriptioner:</strong> när du separat aktiverar transkriptionssparning lagras färdigställd taltext på originalspråket, titlar, tidsstämplar och valt studiespråk. Transkriptionssparning är avstängd som standard.</li>
            <li><strong>Översättningsuppgifter:</strong> källtext, översatt text, valda eller identifierade språk, valfria önskemål om dialekt, stil, ton eller formulering samt tidsstämplar. Resultat lagras i GlobeGlotter endast när du uttryckligen väljer Spara.</li>
            <li><strong>Krediter och betalningar:</strong> kreditsaldo, reservationer och användningstransaktioner. Om betalningar är aktiverade lagrar GlobeGlotter valt paket, belopp, valuta, köpstatus och identifierare för Stripe-betalning, återbetalning eller tvist. Stripe, inte GlobeGlotter, tar emot dina kortuppgifter.</li>
            <li><strong>Tekniska uppgifter och säkerhetsuppgifter:</strong> IP-adress, tid och sökväg för förfrågan, svarsstatus, enhets- eller webbläsaruppgifter som följer med förfrågan, händelser för hastighetsbegränsning, spårning och feldiagnostik.</li>
        </ul>

        <h2>Assistentinnehåll och driftanalys</h2>
        <p>GlobeGlotter lagrar sparade assistentchattar så att du kan återvända till dem. Innehållsinsamling är också för närvarande aktiverad för assistentkörningar. Det innebär att en analyspost kan innehålla hela den effektiva modellförfrågan—inklusive systeminstruktioner, återuppspelad chatthistorik, vald inlärningskontext och verktygsscheman—samt modellsvaret, verktygsargument och verktygsresultat. Kända hemligheter maskeras före lagring, men posterna kan fortfarande innehålla dina promptar och ditt inlärningsinnehåll.</p>
        <p>När Azure Monitor är aktiverat registrerar det driftinformation som modell- och verktygsnamn, antal token, tider, resultat och pseudonyma korrelationsidentifierare. Den är utformad för att inte kopiera fullständiga promptar, svar, verktygsargument, verktygsresultat, flikljud eller undertext till den telemetrin.</p>

        <h2>Hur och varför uppgifterna används</h2>
        <ul>
            <li><strong>För att tillhandahålla tjänsten och fullgöra avtalet:</strong> skapa och skydda ditt konto, spara och synkronisera inlärningsinnehåll, köra quiz-, bok-, Anki-, assistent-, översättnings-, undertextnings-, kredit- och betalningsfunktioner samt hantera supportärenden.</li>
            <li><strong>För berättigade intressen:</strong> förebygga bedrägerier och missbruk, upprätthålla gränser, skydda användare och infrastruktur, diagnostisera fel, mäta tillförlitlighet och kostnader samt förbättra tjänsten. GlobeGlotter väger dessa intressen mot dina rättigheter och begränsar åtkomsten till vad som rimligen behövs.</li>
            <li><strong>För att följa lag:</strong> spara betalnings-, bokförings-, säkerhets-, tvist- och efterlevnadsuppgifter när det krävs.</li>
            <li><strong>Utifrån ditt val:</strong> använda en extern inloggningsleverantör, fånga en vald flik för livetextning, spara en transkription, ladda upp innehåll eller dela innehåll med andra.</li>
        </ul>

        <h2>Leverantörer för AI, tal och översättning</h2>
        <p>Assistentförfrågningar, AI-assisterat inlärningsinnehåll, text som du skickar med GlobeGlotter Translator och valfria översättningsönskemål samt ljud i förbättrad livetextning behandlas direkt av OpenAI. Översättningstext skickas först när du väljer Översätt. Genererat uppläsningsljud lagras i minnet i högst en timme och sparas inte i GlobeGlotters fillagring. ElevenLabs behandlar text när du väljer dess uppläsningsröster och flikljud när Scribe-läget väljs och när en källtranskription begärs i förbättrat läge. Standardloggning för ElevenLabs API är aktiverad, vilket innebär att ElevenLabs kan behålla tjänsteloggar enligt sina tillämpliga villkor och sin lagringspolicy. Föränderliga Scribe-fraser skickas via en skyddad Cloudflare Worker till M2M100 för översättning.</p>
        <p>Chrome fångar bara ljud efter att du startat undertexter för den aktiva fliken. Undertexter är tillfälliga om du inte väljer att spara källtranskriptionen. Google eller Microsoft behandlar autentiseringsuppgifter enligt sin egen policy när du väljer den leverantören.</p>

        <h2>Tjänsteleverantörer, utlämnande och överföringar</h2>
        <p>Vercel är värd för webbplatsen och vidarebefordrar anrop till API:et hos Fly.io. Båda leverantörerna behandlar din IP-adress och de uppgifter du skickar med ett anrop, till exempel inloggningsuppgifter och studiematerial. Microsoft Azure lagrar kontouppgifter, studieresultat, uppladdade filer och säkerhetskopior för produktionstjänsten.</p>
        <p>Beroende på vilka funktioner du använder hanterar Google eller Microsoft inloggning, OpenAI behandlar AI-förfrågningar och förbättrade undertexter, ElevenLabs tillhandahåller uppläsning och Scribe-funktioner, Cloudflare översätter Scribe-undertexter och Stripe hanterar betalningar. Leverantörerna behandlar uppgifter för GlobeGlotters räkning eller som självständigt personuppgiftsansvariga för sina delar av tjänsten.</p>
        <p>Vissa leverantörer kan behandla uppgifter utanför Sverige eller EU/EES. När GlobeGlotter ansvarar för en sådan överföring används en tillämplig laglig överföringsmekanism och avtalsmässiga skyddsåtgärder. Kontakta GlobeGlotter för mer information. Uppgifter kan också lämnas ut när lag kräver det, för att skydda juridiska rättigheter eller tjänstens säkerhet eller som del av en laglig omorganisation. GlobeGlotter säljer inte personuppgifter och använder dem inte för personanpassad reklam.</p>

        <h2>Cookies, lokal lagring och externa resurser</h2>
        <p>Webbapplikationen använder nödvändiga cookies för autentisering, säkerhet, skydd mot förfalskade formuläranrop och språkinställningar. Tilläggen lagrar endast de lokala inställningar, kortlivade tillstånd och autentiseringsuppgifter som behövs. Translator lagrar valda språk och valfria önskemål lokalt, men ingen översättningshistorik i Chrome. GlobeGlotter använder inga annonscookies. Webbplatsen tillhandahåller sina egna typsnitt.</p>

        <h2>Lagring och radering</h2>
        <ul>
            <li>Konto- och inlärningsinnehåll sparas i regel medan kontot är aktivt eller tills du raderar det berörda objektet. Sparade översättningar behålls tills du uttryckligen raderar dem eller kontot. Du kan radera objekt som stöds, exempelvis böcker, chattar, sparade översättningar och transkriptioner, med kontrollerna i tjänsten.</li>
            <li>Begär radering av kontot och återstående kontoinnehåll genom att kontakta <Contact contact={contact} text={text}/>. GlobeGlotter kan behålla begränsade uppgifter när det krävs för bokföring, bedrägeribekämpning, tvisthantering eller en annan rättslig skyldighet.</li>
            <li>Assistentens innehållsposter följer den tillhörande chattens och kontots raderingscykel. När en chatt raderas köas också radering av dess pseudonyma korrelationsposter i Azure Monitor där den funktionen är konfigurerad.</li>
            <li>Målet för lagringstiden i Azure Monitors driftarbetsyta är 30 dagar. Databassäkerhetskopior, leverantörsloggar och raderingsköer upphör enligt sina konfigurerade scheman och kan finnas kvar en tid i återställningskopior.</li>
            <li>Stripe och externa inloggningsleverantörer behåller egna poster enligt sina policyer. Radering hos GlobeGlotter raderar inte en självständig kopia hos dessa leverantörer.</li>
        </ul>

        <h2>Dina rättigheter</h2>
        <p>Med de begränsningar som följer av tillämplig lag kan du begära tillgång, rättelse, radering, begränsning eller dataportabilitet och invända mot behandling som bygger på berättigat intresse. När behandling bygger på samtycke kan du återkalla det utan att tidigare behandling påverkas. GlobeGlotter kan behöva verifiera din identitet innan en begäran genomförs.</p>
        <p>Du kan lämna klagomål till <a href="https://www.imy.se/privatperson/utfora-arenden/lamna-ett-klagomal/">Integritetsskyddsmyndigheten (IMY)</a> eller en annan behörig tillsynsmyndighet.</p>

        <h2>Chrome Web Store Limited Use</h2>
        <p>GlobeGlotters användning och överföring av information från Google API:er följer Chrome Web Store User Data Policy, inklusive kraven för Limited Use. Tilläggsdata används endast för att tillhandahålla och skydda de beskrivna undertextnings- och kontoanslutningsfunktionerna.</p>

        <h2>Ändringar</h2>
        <p>Väsentliga ändringar publiceras här med ett nytt ikraftträdandedatum och meddelas, när det är lämpligt, i tjänsten. Frågor kan skickas till <Contact contact={contact} text={text}/>.</p>

        <nav className="legal-links" aria-label="Juridiska sidor">
            <DocumentLink href="/sv-SE/terms">Användarvillkor</DocumentLink>
            <DocumentLink href="/sv-SE/support">Support</DocumentLink>
        </nav>
    </article>
    )
}
export const privacyTitle = "Integritetspolicy"
export const privacyDescription = "Så hanterar GlobeGlotter och Chrome-tilläggen Translator och Live Subtitles personuppgifter."

export function Support({ contact, text }: LegalProps) {
    return (
        <article className="legal-document">
        <header><h1>GlobeGlotter-support</h1><p>Hjälp med webbappen i betaversion och Chrome-tillägget.</p></header>
        <p>Skicka e-post till <Contact contact={contact} text={text} support/>. Ange ungefärlig tidpunkt, webbläsarversion och felmeddelandet som visades. Skicka inte lösenord, åtkomsttoken, flikljud eller känslig transkriptionstext.</p>
        <p>Använd samma adress för frågor om integritet, radering av transkriptioner eller radering av konto och beskriv tydligt vad du begär. Inloggade användare bör först använda de inbyggda raderingskontrollerna när de finns.</p>
        <nav className="legal-links" aria-label="Juridiska sidor"><DocumentLink href="/sv-SE/privacy">Integritetspolicy</DocumentLink><DocumentLink href="/sv-SE/terms">Användarvillkor</DocumentLink></nav>
    </article>
    )
}
export const supportTitle = "Support"
